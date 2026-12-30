import { DepthReader, DepthReaderResult } from './types';
import { NpyReader } from './readers/NpyReader';
import { PfmReader } from './readers/PfmReader';
import { readDpt } from './readers/dpt';
import { PngReader } from './readers/PngReader';
import { TifReader } from './readers/TifReader';
import { ExrReader } from './readers/ExrReader';

const readers: DepthReader[] = [];
let defaultsRegistered = false;

export function registerReader(reader: DepthReader): void {
  readers.push(reader);
}

export function registerDefaultReaders(): void {
  // A worker can process a long sequence. Install the defaults just once.
  if (defaultsRegistered) {
    return;
  }
  defaultsRegistered = true;
  registerReader(new PfmReader());
  registerReader({
    canRead: name => /\.dpt$/i.test(name),
    async read(bytes) {
      const image = readDpt(bytes);
      return {
        image,
        meta: {
          kind: 'depth',
          unit: 'meter',
          scale: 1,
          decodeInfo: `DPT ${image.width}×${image.height} float32`,
        },
      };
    },
  });
  registerReader(new TifReader());
  registerReader(new NpyReader());
  registerReader(new PngReader());
  registerReader(new ExrReader());

  // RGB24-packed depth is not a reader of its own: TifReader and PngReader
  // detect it at runtime and unpack it in Rust (png_depth.rs).
}

export function findReader(filename: string, mimeType?: string): DepthReader | undefined {
  // Search from the END to prioritize most recently registered readers
  // This allows custom-configured readers to override default readers
  for (let i = readers.length - 1; i >= 0; i--) {
    if (readers[i].canRead(filename, mimeType)) {
      return readers[i];
    }
  }
  return undefined;
}

/** A reader configured for a particular file stays local to this call. */
export async function readDepth(
  filename: string,
  buf: ArrayBuffer,
  reader = findReader(filename)
): Promise<DepthReaderResult> {
  if (!reader) {
    throw new Error(`No depth reader registered for ${filename}`);
  }
  console.log(`[DepthRegistry] Selected reader for ${filename}: ${reader.constructor.name}`);
  return reader.read(buf);
}

// For testing purposes - clear all registered readers
export function clearReaders(): void {
  readers.length = 0;
  defaultsRegistered = false;
}
