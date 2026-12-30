import { isPlyBinary } from '../../engine/src/fileHandler';
import { readPlyHead } from '../../engine/src/parsers/plyHeader';
import { PlyParser } from '../../engine/src/parsers/plyParser';
import { parseAsciiPlyRows } from '../wasmPointcloud';
import { sendSpatialDataToWebview } from './binaryTransfer';
import { sourceHead, sourceSize } from './fileRanges';
import type { LoadContext } from './loadContext';
import { loadTextCloudFromDisk, sendTextCloud } from './textCloudLoad';
import { plyHeaderText, pushablePly, pushPlyAddition, pushPlyRecords } from './plyPush';
import { postLoadStatus, sendToWebview } from './webviewTransport';

/** PLY: text clouds decode here, binary files in the webview. */
export async function loadPly(context: LoadContext): Promise<void> {
  const source = context.source.localPath
    ? await context.source.ranges()
    : await context.source.bytes();
  const buffered = source instanceof Uint8Array ? source : undefined;
  const size = sourceSize(source);
  const { head, headerEnd } = await readPlyHead(size, length => sourceHead(source, length));
  if (!isPlyBinary(head)) {
    return sendAsciiPly(context, buffered);
  }
  if (headerEnd < 0) {
    throw new Error('Invalid PLY file: missing end_header line in the first MiB');
  }
  await sendBinaryPly(context, head, headerEnd, size, buffered);
}

/** The webview cannot read a different folder. A file added to a scene
 * and a failed URI fetch use the same bounded file transfer as other
 * viewer decoders. Include the header and any splat data for Spark. */
export function postPlyFile(
  context: LoadContext,
  size: number,
  buffered?: Uint8Array
): Promise<void> {
  return context.sendFile(
    'ultimateRawBinaryData',
    size,
    {
      fileSizeInBytes: size,
      messageType: context.adding ? 'addFiles' : 'multiSpatialData',
    },
    buffered
  );
}

async function sendAsciiPly(context: LoadContext, buffered?: Uint8Array): Promise<void> {
  const { panel, source, adding } = context;
  if (await loadTextCloudFromDisk(context, 'ply')) {
    return;
  }
  const bytes = buffered ?? (await source.bytes());
  // On this machine's disk its rows have just been tried.
  const cloud = source.localPath ? null : parseAsciiPlyRows(bytes);
  if (cloud) {
    await sendTextCloud(context, cloud, 'ply', 'wasm', bytes.byteLength);
    return;
  }
  // Meshes and Gaussian splats.
  const data = await new PlyParser().parse(bytes, () => undefined);
  context.logDecode('ply', data.vertexCount);
  Object.assign(data, context.fields(bytes.byteLength));
  if (data.isGaussianSplat) {
    // Splat mode reads the full file again: an opened one through its URI; the
    // webview may not read the folder of one added later.
    data.splatSource =
      source.uri && !adding
        ? { url: panel.webview.asWebviewUri(source.uri).toString() }
        : { bytes };
  }
  await sendSpatialDataToWebview(panel, [data], adding ? 'addFiles' : 'multiSpatialData');
}

async function sendBinaryPly(
  context: LoadContext,
  head: Uint8Array,
  headerEnd: number,
  fileSizeInBytes: number,
  buffered?: Uint8Array
): Promise<void> {
  const { panel, source, startedAt, adding } = context;
  if (adding || !source.uri) {
    if (adding && (await pushPlyAddition(context, head.subarray(0, headerEnd), fileSizeInBytes))) {
      return;
    }
    return postPlyFile(context, fileSizeInBytes, buffered);
  }
  const parser = new PlyParser();
  const quiet = () => undefined;
  const { headerInfo } = await parser.parseHeaderOnly(head, quiet);
  postLoadStatus(panel, {
    type: 'timing',
    phase: 'parse',
    kind: 'ply',
    format: headerInfo.format,
    ms: +(performance.now() - startedAt).toFixed(1),
  });
  // Transfer-via-fetch: only the header facts and a URI go out, and the webview
  // fetches the bytes, which avoids a structured clone of the whole file. If
  // the fetch fails it asks for them ('plyFetchFailed').
  const fileUri = panel.webview.asWebviewUri(source.uri).toString();
  // The same 16 KB of header the page's prefetch decision reads
  // (binaryPlyStartup), so exactly one of the two sends the records.
  const pushed = source.localPath
    ? pushablePly(plyHeaderText(head.subarray(0, 16 * 1024)), fileSizeInBytes)
    : null;
  const discardPrefetch = pushed
    ? !(await pushPlyRecords(panel, source.localPath!, fileUri, pushed))
    : false;
  const delivered = await sendToWebview(panel, {
    type: 'ultimateRawBinaryUri',
    discardPrefetch,
    messageType: 'multiSpatialData',
    postedAt: Date.now(),
    ...context.fields(fileSizeInBytes),
    fileUri,
    docUri: source.uri.toString(),
    vertexCount: headerInfo.vertexCount,
    faceCount: headerInfo.faceCount,
    hasColors: headerInfo.hasColors,
    hasNormals: headerInfo.hasNormals,
    hasIntensity: headerInfo.hasIntensity,
    format: headerInfo.format,
    comments: headerInfo.comments,
    littleEndian: headerInfo.format === 'binary_little_endian',
  });
  if (!delivered) {
    throw new Error('The viewer did not receive the file.');
  }
}
