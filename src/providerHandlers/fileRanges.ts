import * as fs from 'node:fs';
import { cutLines } from '../../engine/src/parsers/textRanges';
import { throwIfLoadStopped } from './loadCancellation';

/**
 * Where a parallel decode gets its bytes: a file on disk, of which every
 * worker reads its own ranges, or bytes already in memory.
 *
 * Reading the file first and sharing it kept a file-sized buffer (700 MB for a
 * 700 MB scan) in the extension host for the whole decode, although each
 * worker needs a few megabytes of it at a time. Imported by the decoder
 * workers, so no `vscode` here.
 */
export interface LocalFile {
  path: string;
  size: number;
  /** With `size`, tells a worker that the file is still the planned one. */
  mtimeMs: number;
}

export type DecodeSource = Uint8Array | LocalFile;

export async function localFile(path: string): Promise<LocalFile> {
  const { size, mtimeMs } = await fs.promises.stat(path);
  return { path, size, mtimeMs };
}

export function sourceSize(source: DecodeSource): number {
  return source instanceof Uint8Array ? source.byteLength : source.size;
}

/** The source as a job message carries it: memory every worker can read, or the file's name. */
export function shareSource(source: DecodeSource): DecodeSource {
  return source instanceof Uint8Array ? sharedBytes(source) : source;
}

/**
 * The bytes in shared memory, so every job of the file reads the same copy
 * (posting an ordinary view would clone its whole buffer per job).
 */
export function sharedBytes(bytes: Uint8Array): Uint8Array {
  if (bytes.buffer instanceof SharedArrayBuffer) {
    return bytes;
  }
  const shared = new Uint8Array(new SharedArrayBuffer(bytes.byteLength));
  shared.set(bytes);
  return shared;
}

/** The source's first `count` bytes, or all of them if there are fewer. */
export async function sourceHead(source: DecodeSource, count: number): Promise<Uint8Array> {
  return withReader(source, read => read(0, count));
}

/** The lines from `start` on, cut into `count` slices for as many jobs (`cutLines`). */
export async function cutSourceLines(
  source: DecodeSource,
  start: number,
  count: number
): Promise<Array<[from: number, to: number]>> {
  return withReader(source, read => cutLines(read, start, sourceSize(source), count));
}

/** Runs `use` with reads of up to `length` bytes at a position. */
async function withReader<T>(
  source: DecodeSource,
  use: (read: (at: number, length: number) => Promise<Uint8Array>) => Promise<T>
): Promise<T> {
  if (source instanceof Uint8Array) {
    return use(async (at, length) => source.subarray(at, at + length));
  }
  const handle = await fs.promises.open(source.path, 'r');
  try {
    return await use(async (at, length) => {
      const bytes = new Uint8Array(Math.max(0, Math.min(length, source.size - at)));
      let filled = 0;
      while (filled < bytes.length) {
        const { bytesRead } = await handle.read(bytes, filled, bytes.length - filled, at + filled);
        if (bytesRead === 0) {
          break;
        }
        filled += bytesRead;
      }
      return bytes.subarray(0, filled);
    });
  } finally {
    await handle.close();
  }
}

/** The whole source in shared memory, for the decoders that need all of it. */
export async function wholeSource(source: DecodeSource): Promise<Uint8Array> {
  return source instanceof Uint8Array ? source : readPathShared(source.path);
}

const READ_PARTS = 4;
export const READ_SPLIT_BYTES = 32 * 1024 * 1024;

/**
 * Fill `bytes` with the file in several positional reads at once, which keeps
 * libuv's threads busy: a warm 723 MB archive read in ~40 ms this way against
 * ~110 ms as one read (or fs.readFile).
 */
export async function readConcurrently(
  handle: fs.promises.FileHandle,
  bytes: Uint8Array,
  size: number,
  name: string
): Promise<void> {
  const parts = size >= READ_SPLIT_BYTES ? READ_PARTS : 1;
  const step = Math.ceil(size / parts);
  await Promise.all(
    Array.from({ length: parts }, async (_, part) => {
      let filled = part * step;
      const end = Math.min(size, filled + step);
      while (filled < end) {
        throwIfLoadStopped();
        const { bytesRead } = await handle.read(bytes, filled, end - filled, filled);
        if (bytesRead === 0) {
          throw new Error(`${name} ended early`);
        }
        filled += bytesRead;
      }
    })
  );
}

export async function readPathShared(path: string): Promise<Uint8Array> {
  const handle = await fs.promises.open(path, 'r');
  try {
    const size = (await handle.stat()).size;
    const bytes = new Uint8Array(new SharedArrayBuffer(size));
    await readConcurrently(handle, bytes, size, path);
    return bytes;
  } finally {
    await handle.close();
  }
}

/** The bytes `[start, end)` of a source, valid until the `withRanges` call returns. */
export type ReadRange = (start: number, end: number) => Uint8Array;

/**
 * Runs `use` with synchronous access to ranges of the source (in a worker).
 * Ranges read from a file are freed when it returns: they are garbage by then,
 * but a worker's next range would otherwise be read before they are collected.
 */
export function withRanges<T>(source: DecodeSource, use: (read: ReadRange) => T): T {
  if (source instanceof Uint8Array) {
    return use((start, end) => source.subarray(start, end));
  }
  const fd = fs.openSync(source.path, 'r');
  const buffers: ArrayBuffer[] = [];
  try {
    const now = fs.fstatSync(fd);
    if (now.size !== source.size || now.mtimeMs !== source.mtimeMs) {
      throw new Error(`${source.path} changed while it was being read`);
    }
    return use((start, end) => {
      const bytes = Buffer.allocUnsafeSlow(Math.max(0, end - start));
      buffers.push(bytes.buffer as ArrayBuffer);
      let filled = 0;
      while (filled < bytes.length) {
        const read = fs.readSync(fd, bytes, filled, bytes.length - filled, start + filled);
        if (read === 0) {
          throw new Error(`${source.path} ended early`);
        }
        filled += read;
      }
      return bytes;
    });
  } finally {
    fs.closeSync(fd);
    for (const buffer of buffers) {
      (buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer }).transfer?.(0);
    }
  }
}
