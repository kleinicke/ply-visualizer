import { releaseBuffer, sendToWebview } from './webviewTransport';
import { parallelStreamTextFile } from './parallelTextParse';
import { streamParseFile, type WasmPointCloud } from '../wasmPointcloud';
import { rowPartArrays } from '../../engine/src/parsers/textRanges';
import { textCloudKind } from '../../engine/src/utils/perfLog';
import type { LoadContext } from './loadContext';

/**
 * Parse a large local text cloud on the decoder pool and send it to the
 * webview in parts as the slices finish (see engine/src/hosts/pointStream.ts),
 * so the copy into the webview overlaps the parse instead of following it.
 * The closing message is the usual `xyzVariantData` without its arrays.
 *
 * Returns false - having told the webview to drop any parts it received -
 * when the caller should use its sequential path instead.
 */
export async function sendStreamedTextCloud(
  context: LoadContext,
  localPath: string,
  format: string,
  colorMode: string
): Promise<boolean> {
  const { panel, source } = context;
  const streamId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let parts = 0;
  context.pointsSent = 0;
  const summary = await parallelStreamTextFile(localPath, format, colorMode, async part => {
    parts++;
    const count = part.positions.length / 3;
    if (await sendToWebview(panel, { type: 'pointStreamPart', streamId, ...part })) {
      context.pointsSent = (context.pointsSent ?? 0) + count;
    }
    // Delivered, or the panel is gone: free the slice now rather than when the
    // collector next runs. `owned` would only free arrays sent in pieces.
    for (const array of rowPartArrays(part)) {
      releaseBuffer(array.buffer);
    }
  });
  if (!summary) {
    context.pointsSent = undefined;
    if (parts > 0) {
      void sendToWebview(panel, { type: 'pointStreamCancel', streamId });
    }
    return false;
  }
  context.logDecode(textCloudKind(format), summary.vertexCount, [
    'wasm-parallel',
    `${parts} parts`,
  ]);
  await sendToWebview(panel, {
    type: 'pointStreamEnd',
    streamId,
    // This message type is not stamped by the transport; the PERF line needs
    // the load's own epochs.
    message: {
      ...context.fields(await source.size()),
      data: summary,
      variant: format,
      parseMode: 'wasm-parallel',
      postedAt: Date.now(),
    },
  });
  return true;
}

/** Send a text cloud the Rust row parsers decoded in one go. */
export function sendTextCloud(
  context: LoadContext,
  data: WasmPointCloud,
  variant: string,
  parseMode: string,
  fileSizeInBytes: number
): Promise<boolean> {
  context.logDecode(textCloudKind(variant), data.vertexCount, [parseMode]);
  return context.send('xyzVariantData', { data, variant, parseMode }, { fileSizeInBytes });
}

/**
 * Decode a text point cloud while it is still being read: on the decoder
 * threads, each finished part sent on at once, or below that parser's size
 * floor on one thread whose next read overlaps the current parse. Opening a
 * 600 MB file for the first time takes 0.6-1.2 s less than reading it whole.
 *
 * False when the file is not on this machine's disk or not a plain text cloud
 * (binary, a mesh, delimited rows); the caller then reads it whole.
 */
export async function loadTextCloudFromDisk(
  context: LoadContext,
  format: string,
  colorMode = 'auto'
): Promise<boolean> {
  const { localPath } = context.source;
  if (!localPath) {
    return false;
  }
  if (await sendStreamedTextCloud(context, localPath, format, colorMode)) {
    return true;
  }
  const streamed = await streamParseFile(localPath, format, colorMode);
  if (!streamed) {
    return false;
  }
  await sendTextCloud(context, streamed, format, 'wasm-stream', await context.source.size());
  return true;
}
