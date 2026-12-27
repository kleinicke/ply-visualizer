import { createHash, randomUUID, webcrypto } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { crc32 } from 'node:zlib';
import type { DecodeSource, LocalFile } from './fileRanges';
import { throwIfLoadStopped } from './loadCancellation';

/**
 * Decoded LAZ and E57 files on disk, so that opening one again skips the
 * decoder. Off unless the user gives it a size (`plyViewer.decodedCache.maxSizeGB`).
 *
 * An entry is found by the *content* of the source file: SHA-256 over its
 * blocks, with its name and the decoder's version. A changed file therefore
 * never shows old points, whatever its timestamps say, and no list of
 * file system quirks (copies that keep the date, coarse clocks, network
 * drives) has to be complete. Reading and hashing the source costs a small
 * part of decoding it.
 *
 * Nothing here may break or delay a load: every failure means "decode as
 * usual", and an entry that cannot be written as fast as the file decodes is
 * given up.
 */

/** Raise when the layout below or what callers store changes. */
const FORMAT = 1;
const MAGIC = Buffer.from('PLYCACH1');
const EXTENSION = '.plycache';
const TEMPORARY = '.plycache-tmp';
/** Smaller files decode before a cache would help. */
const MIN_SOURCE_BYTES = 4 * 1024 * 1024;
const HASH_BLOCK = 8 * 1024 * 1024;
const HASH_LANES = 4;
/** Entries nobody opened for this long are deleted. */
export const UNUSED_DAYS = 30;
const DAY_MS = 86_400_000;
/** Bytes waiting for the disk beyond which an entry is given up. */
const MAX_PENDING_BYTES = 512 * 1024 * 1024;
/** Never fill the disk further than this. */
const MIN_FREE_BYTES = 2 * 1024 ** 3;
/** A file written this recently could change again within one clock tick. */
const SETTLED_MS = 2_000;

export interface DecodedCacheOptions {
  directory: string;
  maxBytes: number;
  /** Identifies the decoders; entries of another version are never read. */
  version: string;
  /** Files smaller than this are left alone. */
  minSourceBytes?: number;
  log?: (line: string) => void;
}

let options: DecodedCacheOptions | null = null;

/** Set where and how much to keep, or null to neither read nor write. */
export function configureDecodedCache(next: DecodedCacheOptions | null): void {
  options = next && next.maxBytes > 0 ? next : null;
}

const ARRAY_TYPES = {
  Uint8Array,
  Uint16Array,
  Int16Array,
  Uint32Array,
  Int32Array,
  Float32Array,
  Float64Array,
};
type ArrayName = keyof typeof ARRAY_TYPES;
type StoredArray = InstanceType<(typeof ARRAY_TYPES)[ArrayName]>;

/** Stands for a typed array in an entry's JSON. */
interface ArrayRef {
  cachedArray: number;
}
interface Blob {
  type: ArrayName;
  offset: number;
  bytes: number;
  crc: number;
}
interface Index {
  key: string;
  parts: unknown[];
  blobs: Blob[];
}

/** `value` as JSON can hold it, its typed arrays replaced by what `store` returns. */
function detachArrays(value: unknown, store: (array: StoredArray) => ArrayRef): unknown {
  if (ArrayBuffer.isView(value)) {
    if (!(value.constructor.name in ARRAY_TYPES)) {
      throw new Error(`cannot store a ${value.constructor.name}`);
    }
    return store(value as StoredArray);
  }
  if (Array.isArray(value)) {
    return value.map(item => detachArrays(item, store));
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, detachArrays(item, store)])
    );
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new Error('cannot store a non-finite number');
  }
  return value;
}

function attachArrays(value: unknown, arrays: Map<number, StoredArray>): unknown {
  if (Array.isArray(value)) {
    return value.map(item => attachArrays(item, arrays));
  }
  if (value && typeof value === 'object') {
    const ref = (value as Partial<ArrayRef>).cachedArray;
    if (typeof ref === 'number') {
      return arrays.get(ref);
    }
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, attachArrays(item, arrays)])
    );
  }
  return value;
}

function arrayRefs(value: unknown, found = new Set<number>()): Set<number> {
  if (value && typeof value === 'object') {
    const ref = (value as Partial<ArrayRef>).cachedArray;
    if (typeof ref === 'number') {
      found.add(ref);
    } else {
      Object.values(value).forEach(item => arrayRefs(item, found));
    }
  }
  return found;
}

function bytesOf(array: ArrayBufferView): Uint8Array {
  return new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
}

async function readFully(
  handle: fs.promises.FileHandle,
  into: Uint8Array,
  position: number
): Promise<void> {
  let filled = 0;
  while (filled < into.length) {
    const { bytesRead } = await handle.read(into, filled, into.length - filled, position + filled);
    if (bytesRead === 0) {
      throw new Error('the file ended early');
    }
    filled += bytesRead;
  }
}

/** What tells that a file was not touched between two looks at it. */
async function fingerprint(file: string): Promise<string> {
  const { size, mtimeNs, ctimeNs, ino, dev } = await fs.promises.stat(file, { bigint: true });
  return [size, mtimeNs, ctimeNs, ino, dev].join(':');
}

/** SHA-256 over the SHA-256 of every block, so blocks can be hashed at once. */
async function hashFile(source: LocalFile): Promise<string> {
  const handle = await fs.promises.open(source.path, 'r');
  try {
    const digests = new Array<Uint8Array>(Math.ceil(source.size / HASH_BLOCK));
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(HASH_LANES, digests.length) }, async () => {
        const block = new Uint8Array(HASH_BLOCK);
        while (next < digests.length) {
          throwIfLoadStopped();
          const index = next++;
          const start = index * HASH_BLOCK;
          const bytes = block.subarray(0, Math.min(HASH_BLOCK, source.size - start));
          await readFully(handle, bytes, start);
          digests[index] = new Uint8Array(await webcrypto.subtle.digest('SHA-256', bytes));
        }
      })
    );
    const hash = createHash('sha256');
    digests.forEach(digest => hash.update(digest));
    return hash.digest('hex');
  } finally {
    await handle.close();
  }
}

/** Entry names start with the source's size: most lookups miss on that alone. */
function sizePrefix(source: LocalFile): string {
  return `${source.size.toString(36)}-`;
}

async function keyOf(source: LocalFile, version: string): Promise<string> {
  const content = await hashFile(source);
  const name = path.basename(source.path);
  return createHash('sha256')
    .update(JSON.stringify([FORMAT, version, name, source.size, content]))
    .digest('hex');
}

/** An entry being read. Close it when done. */
export class DecodedEntry {
  private constructor(
    private readonly handle: fs.promises.FileHandle,
    private readonly file: string,
    private readonly index: Index
  ) {}

  static async open(file: string, key: string): Promise<DecodedEntry> {
    const handle = await fs.promises.open(file, 'r');
    try {
      const { size } = await handle.stat();
      // The entry ends with: index, its length, its SHA-256, the magic bytes.
      const tail = new Uint8Array(48);
      if (size < tail.length) {
        throw new Error('it is incomplete');
      }
      await readFully(handle, tail, size - tail.length);
      const length = Number(Buffer.from(tail.buffer).readBigUInt64LE(0));
      if (!MAGIC.equals(tail.subarray(40)) || length > size - tail.length) {
        throw new Error('it is incomplete');
      }
      const json = new Uint8Array(length);
      await readFully(handle, json, size - tail.length - length);
      if (!createHash('sha256').update(json).digest().equals(tail.subarray(8, 40))) {
        throw new Error('its index is damaged');
      }
      const index = JSON.parse(Buffer.from(json).toString()) as Index;
      if (index.key !== key) {
        throw new Error('it belongs to another file');
      }
      return new DecodedEntry(handle, file, index);
    } catch (error) {
      await handle.close();
      throw error;
    }
  }

  get partCount(): number {
    return this.index.parts.length;
  }

  /** The value given to `DecodedWriter.add` as number `at`, its arrays in buffers of their own. */
  async part<T>(at: number): Promise<T> {
    const value = this.index.parts[at];
    const arrays = new Map<number, StoredArray>();
    await Promise.all(
      [...arrayRefs(value)].map(async ref => {
        const { type, offset, bytes, crc } = this.index.blobs[ref];
        const data = new Uint8Array(new ArrayBuffer(bytes));
        await readFully(this.handle, data, offset);
        if (crc32(data) !== crc) {
          throw new Error('its data is damaged');
        }
        arrays.set(ref, new ARRAY_TYPES[type](data.buffer));
      })
    );
    return attachArrays(value, arrays) as T;
  }

  close(): Promise<void> {
    return this.handle.close();
  }

  /** Delete an entry that turned out damaged. */
  async discard(reason: unknown): Promise<void> {
    await this.close().catch(() => undefined);
    await fs.promises.rm(this.file, { force: true }).catch(() => undefined);
    options?.log?.(`⚠️ Decoded cache: dropped an entry, ${messageOf(reason)}`);
  }
}

const unfinished = new Set<Promise<void>>();

function track(work: Promise<void>): Promise<void> {
  unfinished.add(work);
  void work.then(() => unfinished.delete(work));
  return work;
}

/** Resolves once every entry begun so far is stored or dropped (tests). */
export async function decodedCacheSettled(): Promise<void> {
  while (unfinished.size) {
    await Promise.all(unfinished);
  }
}

/** An entry being written while its file loads. */
export class DecodedWriter {
  private readonly blobs: Blob[] = [];
  private readonly parts: unknown[] = [];
  private readonly refs = new Map<ArrayBufferView, ArrayRef>();
  private end = 0;
  private pending = 0;
  private failure: unknown = null;
  private handle: Promise<fs.promises.FileHandle> | null = null;
  private readonly writes = new Set<Promise<void>>();
  private readonly temporary: string;

  constructor(
    private readonly settings: DecodedCacheOptions,
    private readonly source: LocalFile,
    /** The source's fingerprint from before its first byte was read. */
    private readonly before: string,
    /** Called once the file has loaded: hashing it earlier would compete with the decoder. */
    private readonly key: () => Promise<string>
  ) {
    this.temporary = path.join(settings.directory, `${randomUUID()}${TEMPORARY}`);
  }

  /**
   * Store `value` as part number `at`. Resolves, never rejects, once its
   * arrays are no longer needed; the caller must leave them alone until then.
   */
  async add(at: number, value: unknown): Promise<void> {
    if (this.failure) {
      return;
    }
    const mine: Array<Promise<void>> = [];
    try {
      this.parts[at] = detachArrays(value, array => {
        const known = this.refs.get(array);
        if (known) {
          return known;
        }
        const bytes = bytesOf(array);
        const ref: ArrayRef = { cachedArray: this.blobs.length };
        const offset = this.end;
        this.end += bytes.length;
        this.refs.set(array, ref);
        this.blobs.push({
          type: array.constructor.name as ArrayName,
          offset,
          bytes: bytes.length,
          crc: 0,
        });
        mine.push(this.write(bytes, offset, this.blobs.at(-1)!));
        return ref;
      });
      if (this.end > this.settings.maxBytes) {
        throw new Error('it is larger than the whole cache may be');
      }
      if (this.pending > MAX_PENDING_BYTES) {
        throw new Error('the disk is too slow');
      }
    } catch (error) {
      this.fail(error);
    }
    await Promise.all(mine);
  }

  private write(bytes: Uint8Array, offset: number, blob: Blob): Promise<void> {
    this.pending += bytes.length;
    const written = (async () => {
      try {
        this.handle ??= createTemporary(this.settings.directory, this.temporary);
        const handle = await this.handle;
        if (this.failure) {
          return;
        }
        blob.crc = crc32(bytes);
        await writeFully(handle, bytes, offset);
      } catch (error) {
        this.fail(error);
      } finally {
        this.pending -= bytes.length;
      }
    })();
    this.writes.add(written);
    void written.then(() => this.writes.delete(written));
    return written;
  }

  private fail(error: unknown): void {
    if (this.failure === null) {
      this.failure = error ?? new Error('unknown');
    }
  }

  /** Finish the entry once the load has succeeded. Never rejects. */
  commit(): Promise<void> {
    return track(this.finish());
  }

  private async finish(): Promise<void> {
    try {
      await Promise.all(this.writes);
      if (this.failure || !this.handle) {
        throw this.failure ?? new Error('nothing was stored');
      }
      const key = await this.key();
      const index: Index = { key, parts: this.parts, blobs: this.blobs };
      const json = Buffer.from(JSON.stringify(index));
      const tail = Buffer.alloc(48);
      tail.writeBigUInt64LE(BigInt(json.length), 0);
      createHash('sha256').update(json).digest().copy(tail, 8);
      MAGIC.copy(tail, 40);
      const handle = await this.handle;
      await writeFully(handle, Buffer.concat([json, tail]), this.end);
      // Renamed before its bytes are on the disk, a power cut could leave a
      // complete-looking entry of zeros.
      await handle.sync();
      await handle.close();
      this.handle = null;
      if ((await fingerprint(this.source.path)) !== this.before) {
        throw new Error('the file changed while it was being read');
      }
      const size = this.end + json.length + tail.length;
      await trimDecodedCache(this.settings, size);
      if (!options) {
        throw new Error('the cache was switched off');
      }
      const file = path.join(
        this.settings.directory,
        `${sizePrefix(this.source)}${key}${EXTENSION}`
      );
      await fs.promises.rename(this.temporary, file);
      this.settings.log?.(
        `💾 Decoded cache: kept ${path.basename(this.source.path)} (${megabytes(size)} MB)`
      );
    } catch (error) {
      this.settings.log?.(
        `💾 Decoded cache: did not keep ${path.basename(this.source.path)}, ${messageOf(error)}`
      );
      await this.remove(error);
    }
  }

  /** Drop what was written, after a failed or stopped load. Never rejects. */
  abort(reason: unknown = new Error('the load failed')): Promise<void> {
    return track(this.remove(reason));
  }

  private async remove(reason: unknown): Promise<void> {
    this.fail(reason);
    await Promise.all(this.writes);
    if (this.handle) {
      await this.handle.then(handle => handle.close()).catch(() => undefined);
      this.handle = null;
    }
    await fs.promises.rm(this.temporary, { force: true }).catch(() => undefined);
  }
}

async function createTemporary(directory: string, file: string): Promise<fs.promises.FileHandle> {
  await fs.promises.mkdir(directory, { recursive: true });
  // Readable by this user only, as the source file may be.
  return fs.promises.open(file, 'wx', 0o600);
}

async function writeFully(
  handle: fs.promises.FileHandle,
  bytes: Uint8Array,
  position: number
): Promise<void> {
  let done = 0;
  while (done < bytes.length) {
    const { bytesWritten } = await handle.write(bytes, done, bytes.length - done, position + done);
    done += bytesWritten;
  }
}

/** Either an entry to read, or a writer to fill while decoding. */
export type DecodedLookup =
  { entry: DecodedEntry; writer?: undefined } | { entry?: undefined; writer: DecodedWriter };

/** Look a file up; null when the cache is off or has no use for this file. */
export async function lookupDecoded(source: DecodeSource): Promise<DecodedLookup | null> {
  const settings = options;
  if (
    !settings ||
    source instanceof Uint8Array ||
    source.size < (settings.minSourceBytes ?? MIN_SOURCE_BYTES)
  ) {
    return null;
  }
  try {
    const before = await fingerprint(source.path);
    const names = await entryNames(settings.directory);
    let known: Promise<string> | undefined;
    const key = () => (known ??= keyOf(source, settings.version));
    // Without an entry for a file of this size there is nothing to look up,
    // and decoding starts at once.
    if (names.some(name => name.startsWith(sizePrefix(source)))) {
      const name = `${sizePrefix(source)}${await key()}${EXTENSION}`;
      if (names.includes(name)) {
        const file = path.join(settings.directory, name);
        try {
          const entry = await DecodedEntry.open(file, await key());
          // The date of an entry is when it was last used (trimDecodedCache).
          const now = new Date();
          await fs.promises.utimes(file, now, now).catch(() => undefined);
          return { entry };
        } catch (error) {
          settings.log?.(`⚠️ Decoded cache: dropped an entry, ${messageOf(error)}`);
          await fs.promises.rm(file, { force: true }).catch(() => undefined);
        }
      }
    }
    if (Date.now() - source.mtimeMs < SETTLED_MS || !(await hasRoom(settings))) {
      return null;
    }
    return { writer: new DecodedWriter(settings, source, before, key) };
  } catch (error) {
    settings.log?.(`⚠️ Decoded cache: not used, ${messageOf(error)}`);
    return null;
  }
}

async function hasRoom(settings: DecodedCacheOptions): Promise<boolean> {
  await fs.promises.mkdir(settings.directory, { recursive: true });
  const { bavail, bsize } = await fs.promises.statfs(settings.directory);
  return bavail * bsize > MIN_FREE_BYTES;
}

async function entryNames(directory: string): Promise<string[]> {
  try {
    return await fs.promises.readdir(directory);
  } catch {
    return [];
  }
}

/**
 * Delete entries unused for `UNUSED_DAYS`, those left half-written by a window
 * that was closed, and then the longest unused until `incoming` more bytes fit.
 */
export async function trimDecodedCache(
  settings: Pick<DecodedCacheOptions, 'directory' | 'maxBytes'>,
  incoming = 0
): Promise<void> {
  const now = Date.now();
  const kept: Array<{ file: string; size: number; used: number }> = [];
  for (const name of await entryNames(settings.directory)) {
    const file = path.join(settings.directory, name);
    const temporary = name.endsWith(TEMPORARY);
    if (!temporary && !name.endsWith(EXTENSION)) {
      continue;
    }
    // Another window may delete it first.
    const stat = await fs.promises.stat(file).catch(() => null);
    if (!stat) {
      continue;
    }
    const age = now - stat.mtimeMs;
    if (age > (temporary ? 1 : UNUSED_DAYS) * DAY_MS) {
      await fs.promises.rm(file, { force: true }).catch(() => undefined);
    } else if (!temporary) {
      kept.push({ file, size: stat.size, used: stat.mtimeMs });
    }
  }
  kept.sort((a, b) => a.used - b.used);
  let total = kept.reduce((sum, { size }) => sum + size, incoming);
  for (const { file, size } of kept) {
    if (total <= settings.maxBytes) {
      break;
    }
    // Windows refuses while another window reads it; the next trim gets it.
    await fs.promises.rm(file, { force: true }).then(
      () => (total -= size),
      () => undefined
    );
  }
}

/** Delete everything the cache holds; the number of bytes freed. */
export async function clearDecodedCache(directory: string): Promise<number> {
  let freed = 0;
  for (const name of await entryNames(directory)) {
    if (name.endsWith(EXTENSION) || name.endsWith(TEMPORARY)) {
      const file = path.join(directory, name);
      const size = (await fs.promises.stat(file).catch(() => null))?.size ?? 0;
      await fs.promises.rm(file, { force: true }).then(
        () => (freed += size),
        () => undefined
      );
    }
  }
  return freed;
}

export function megabytes(bytes: number): string {
  return (bytes / 1e6).toFixed(0);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
