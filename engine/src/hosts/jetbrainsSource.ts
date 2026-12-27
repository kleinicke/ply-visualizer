/**
 * The JetBrains host serves the one file a viewer shows at `../source`, and
 * `bridge.js` normally delivers it through the page's file input once the
 * viewer is ready. A binary PLY does better: here the page claims the source
 * as soon as the bundle runs and decodes it while it downloads, so the
 * transfer, the decode and the viewer's start-up overlap, and the file never
 * exists as a whole JavaScript buffer (let alone the bridge's `File` copy).
 *
 * `window.jetbrainsSource` is the hand-off: the bridge takes `{ name, bytes }`
 * from it for every other file, and only marks `{ name, handled }` delivered.
 */
import { isJetBrainsHost } from './ideEnvironment';
import { streamBinaryPlyOrCollect, type PlyParseResult } from '../parsers/pointcloudWasm';

/** `bytes` is a whole ArrayBuffer: the bridge leaves it for the viewer to reuse. */
type SourceResult = { name: string; bytes: ArrayBuffer } | { name: string; handled: true };

let claimed: Promise<{
  name: string;
  size: number;
  parsed?: PlyParseResult;
  bytes?: ArrayBuffer;
}> | null = null;

export function claimJetBrainsSource(): void {
  if (!isJetBrainsHost || claimed) {
    return;
  }
  const work = Promise.all([fetch('../source'), fetch('../filename')]).then(
    async ([source, filename]) => {
      if (!source.ok || !filename.ok) {
        throw new Error(`Source HTTP ${source.status}; filename HTTP ${filename.status}`);
      }
      const name = await filename.text();
      const size = Number(source.headers.get('content-length')) || 0;
      if (!/\.ply$/i.test(name)) {
        return { name, size, bytes: await source.arrayBuffer() };
      }
      const result = await streamBinaryPlyOrCollect(source);
      if ('parsed' in result) {
        return { name, size, parsed: result.parsed };
      }
      const { bytes } = result;
      const whole =
        bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
          ? (bytes.buffer as ArrayBuffer)
          : (bytes.slice().buffer as ArrayBuffer);
      return { name, size, bytes: whole };
    }
  );
  claimed = work;
  const forBridge: Promise<SourceResult> = work.then(result =>
    result.parsed
      ? { name: result.name, handled: true }
      : { name: result.name, bytes: result.bytes! }
  );
  forBridge.catch(() => undefined);
  (window as Window & { jetbrainsSource?: Promise<SourceResult> }).jetbrainsSource = forBridge;
}

/** Display the decoded cloud, once the viewer is ready; no-op for other files. */
export async function displayClaimedJetBrainsSource(host: {
  handleUltimateRawBinaryData(message: unknown, preparsed: PlyParseResult): Promise<void>;
}): Promise<void> {
  const result = await claimed?.catch(() => null);
  if (!result?.parsed) {
    return; // the bridge reports failures and delivers everything else
  }
  await host.handleUltimateRawBinaryData(
    {
      fileName: result.name,
      shortPath: result.name,
      fileSizeInBytes: result.size,
      messageType: 'multiSpatialData',
      // Splat mode re-reads the file from here when it is switched on.
      fileUri: new URL('../source', location.href).href,
      parseMode: 'binary-rust-jetbrains-stream',
    },
    result.parsed
  );
}
