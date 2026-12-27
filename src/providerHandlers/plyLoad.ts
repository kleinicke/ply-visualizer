import { isPlyBinary } from '../../engine/src/fileHandler';
import { PlyParser } from '../../engine/src/parsers/plyParser';
import { parseAsciiPlyWasm } from '../wasmPointcloud';
import { sendSpatialDataToWebview, sendUltimateRawBinary } from './binaryTransfer';
import type { LoadContext } from './loadContext';
import { loadTextCloudFromDisk, sendTextCloud } from './textCloudLoad';
import { plyHeaderText, pushablePly, pushPlyRecords } from './plyPush';
import { sendToWebview } from './webviewTransport';

/** PLY: text clouds decode here, binary files in the webview. */
export async function loadPly(context: LoadContext): Promise<void> {
  const head = await context.source.head();
  await (isPlyBinary(head) ? sendBinaryPly(context, head) : sendAsciiPly(context, head));
}

async function sendAsciiPly(context: LoadContext, head: Uint8Array): Promise<void> {
  const { panel, source, adding } = context;
  // The row parsers know no `f_dc_*` columns: they would show a Gaussian splat
  // file as a cloud without colours.
  const splats = new TextDecoder('latin1').decode(head).includes('f_dc_0');
  if (!splats && (await loadTextCloudFromDisk(context, 'ply'))) {
    return;
  }
  const bytes = await source.bytes();
  const cloud = splats ? null : parseAsciiPlyWasm(bytes);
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

async function sendBinaryPly(context: LoadContext, head: Uint8Array): Promise<void> {
  const { host, panel, source, adding, startedAt } = context;
  const parser = new PlyParser();
  const quiet = () => undefined;
  // The head covers any realistic header; else retry on the whole file.
  const { headerInfo } = await parser
    .parseHeaderOnly(head, quiet)
    .catch(async () => parser.parseHeaderOnly(await source.bytes(), quiet));
  if (adding || !source.uri) {
    // The webview may only read the opened document's folder, so the bytes of
    // an added file are posted.
    headerInfo.fileName = source.fileName;
    headerInfo.shortPath = source.shortPath;
    await sendUltimateRawBinary(
      panel,
      headerInfo,
      await source.bytes(),
      adding ? 'addFiles' : 'multiSpatialData',
      line => host.logPerf(line)
    );
    return;
  }
  void sendToWebview(panel, {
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
  const fileSizeInBytes = await source.size();
  // The same 16 KB of header the page's prefetch decision reads
  // (binaryPlyPrefetchUri), so exactly one of the two sends the records.
  const pushed = source.localPath
    ? pushablePly(plyHeaderText(head.subarray(0, 16 * 1024)), fileSizeInBytes)
    : null;
  if (pushed) {
    await pushPlyRecords(panel, source.localPath!, fileUri, pushed);
  }
  await sendToWebview(panel, {
    type: 'ultimateRawBinaryUri',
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
}
