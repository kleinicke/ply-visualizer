import * as path from 'node:path';
import type * as vscode from 'vscode';
import {
  extraFieldName,
  lasRangeTransferables,
  type PackedLasRange,
} from '../../engine/src/parsers/lasAssembly';
import { sendLargeCopc } from './copcSource';
import { reportFallback } from './decodeFallback';
import { isClassFieldName } from '../../engine/src/utils/classColors';
import { sourceSize, type DecodeSource } from './fileRanges';
import {
  decodeLasRanges,
  planLasSplit,
  type LasSplit,
  type ParallelLidarOptions,
} from './parallelLidarParse';
import { releaseBuffer, sendToWebview } from './webviewTransport';

export interface LasStreamFile {
  fileName: string;
  shortPath: string;
  /** Identity for the whole-file PERF line (containerPerf.ts); none when added to a scene. */
  container?: unknown;
}

/**
 * What a LAZ with separately compressed attributes opens with; the rest waits
 * until used. An Extra Bytes field named like classes comes along, because
 * only its values tell whether it has class colours to offer in the menu. The
 * classification itself always does (`getPointCloudColorOptions`).
 */
function openingFields(fields: Map<string, string>): string[] {
  const classes = [...fields].filter(
    ([name, field]) => field.startsWith('extra:') && isClassFieldName(name)
  );
  return ['position', 'color', 'intensity', ...classes.map(([, field]) => field)];
}

/** An opened file whose other attributes the webview may still ask for. */
interface DeferredSource {
  split: LasSplit;
  /** Scalar-field names, in the viewer's order, and what the crate calls them. */
  fields: Map<string, string>;
}

const deferredSources = new WeakMap<vscode.WebviewPanel, Map<string, DeferredSource>>();

/**
 * The scalar fields a complete decode of the file gives, when it can be
 * decoded in parts: a LAZ whose attributes are compressed apart, on disk to
 * be read again. Not one that starts without colours and intensity, which is
 * looked at by its other attributes and opens in class colours: decoding
 * everything at once is faster than reading it twice.
 */
function deferrableFields(split: LasSplit): Map<string, string> | null {
  if (!split.layered || !split.startsMeasured || split.job.source instanceof Uint8Array) {
    return null;
  }
  const standard = [
    'intensity',
    'classification',
    'returnNumber',
    'numberOfReturns',
    'scanAngle',
    ...(split.hasGpsTime ? ['gpsTime'] : []),
    'userData',
    'pointSourceId',
  ];
  return new Map([
    ...standard.map((name): [string, string] => [name, name]),
    ...split.extraFields.map((name, i): [string, string] => [extraFieldName(name), `extra:${i}`]),
  ]);
}

/**
 * Decode the ranges and `send` each as it finishes. When the webview takes
 * longer to copy ranges than the workers to decode them, the workers wait
 * rather than pile the cloud up here.
 */
async function sendRanges(
  split: LasSplit,
  send: (index: number, part: PackedLasRange) => Promise<void>,
  fields?: string[]
): Promise<void> {
  const sending = new Set<Promise<void>>();
  await decodeLasRanges(
    split,
    (index, part) => {
      const sent = send(index, part).finally(() => {
        sending.delete(sent);
        lasRangeTransferables(part).forEach(releaseBuffer);
      });
      sent.catch(() => undefined);
      sending.add(sent);
      return sending.size > split.workers ? Promise.race(sending) : undefined;
    },
    fields
  );
  await Promise.all(sending);
}

/** Answer the webview's request for attributes a file was opened without. */
export async function sendScalarFields(
  panel: vscode.WebviewPanel,
  request: { requestId: string; sourceId: string; fields: string[] }
): Promise<void> {
  const { requestId, sourceId } = request;
  let error: string | undefined;
  try {
    const source = deferredSources.get(panel)?.get(sourceId);
    if (!source) {
      throw new Error('the file is no longer open');
    }
    const fields = request.fields.map(name => {
      const field = source.fields.get(name);
      if (!field) {
        throw new Error(`the file has no ${name}`);
      }
      return field;
    });
    const { ranges } = source.split;
    await sendRanges(
      source.split,
      async (index, lasRange) => {
        const { first: startIndex, count: vertexCount } = ranges[index];
        const message = { type: 'scalarFieldRange', requestId, startIndex, vertexCount, lasRange };
        if (!(await sendToWebview(panel, message))) {
          throw new Error('the webview is closed');
        }
      },
      fields
    );
  } catch (reason) {
    error = reason instanceof Error ? reason.message : String(reason);
  }
  await sendToWebview(panel, { type: 'scalarFieldsDone', requestId, error });
}

/**
 * Decode a large LAS or LAZ on the pool and send each point range to the
 * webview as it finishes, so the copy overlaps the decode instead of
 * following it, and the extension host never holds the joined cloud. The
 * webview joins the ranges (`LasAssembly`, as the website does) and shows the
 * cloud only once it is complete.
 *
 * A LAZ of point formats 6-10 with colours or intensity opens with the fields
 * `openingFields` names.
 * Its other attributes are only named; the webview asks for them when one is
 * used (`sendScalarFields`).
 *
 * A COPC scan too large for that is opened as a stream instead (copcSource.ts).
 *
 * Returns the point count, or null - having told the webview to drop what it
 * received - when the file should be decoded whole instead. Throws when the
 * webview no longer takes messages.
 */
export async function sendStreamedLas(
  panel: vscode.WebviewPanel,
  source: DecodeSource,
  file: LasStreamFile,
  options: ParallelLidarOptions = {}
): Promise<number | null> {
  const { fileName, shortPath, container } = file;
  const copcPoints = await sendLargeCopc(panel, source, file);
  if (copcPoints !== null) {
    return copcPoints;
  }
  const transferId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let started = false;
  let undelivered: Error | null = null;
  const send = async (message: { type: string; [key: string]: unknown }) => {
    if (undelivered) {
      throw undelivered;
    }
    if (!(await sendToWebview(panel, { transferId, fileName, ...message }))) {
      undelivered ??= new Error(`The webview rejected ${message.type} for ${fileName}`);
      throw undelivered;
    }
  };
  try {
    const plan = await planLasSplit(source, options);
    if (!plan) {
      return null;
    }
    started = true;
    const totalChunks = plan.ranges.length;
    let received = 0;
    const fields = deferrableFields(plan);
    if (fields) {
      let sources = deferredSources.get(panel);
      if (!sources) {
        sources = new Map();
        deferredSources.set(panel, sources);
      }
      sources.set(transferId, { split: plan, fields });
    }
    const header = send({
      type: 'startLargeFile',
      shortPath,
      totalVertices: plan.pointCount,
      totalChunks,
      lasRanges: true,
      deferredScalarFields: fields
        ? { sourceId: transferId, names: [...fields.keys()] }
        : undefined,
      useTypedArrays: true,
      hasColors: false,
      hasNormals: false,
      format: 'binary_little_endian',
      comments: [`Imported from ${path.extname(fileName).slice(1).toUpperCase()}`],
      messageType: 'multiSpatialData',
      sourcePointCount: plan.pointCount,
      sourceOrigin: plan.sourceOrigin,
      metadata: { ...plan.metadata, colorEncoding: null, gpsTimeOffset: plan.gpsOffset },
      fileSizeInBytes: sourceSize(source),
      container,
    });
    // Reported by the ranges' sends and the wait below.
    header.catch(() => undefined);
    await sendRanges(
      plan,
      async (index, part) => {
        const vertexCount = part.positions.length / 3;
        received += vertexCount;
        await header;
        await send({
          type: 'largeFileChunk',
          chunkIndex: index,
          startIndex: plan.ranges[index].first,
          vertexCount,
          totalChunks,
          lasRange: part,
        });
      },
      fields ? openingFields(fields) : undefined
    );
    await header;
    if (received !== plan.pointCount) {
      throw new Error(`LAS ranges hold ${received} of ${plan.pointCount} points`);
    }
    await send({ type: 'largeFileComplete', messageType: 'multiSpatialData' });
    return plan.pointCount;
  } catch (error) {
    deferredSources.get(panel)?.delete(transferId);
    if (undelivered) {
      throw undelivered;
    }
    if (started) {
      await sendToWebview(panel, { type: 'cancelLargeFile', transferId, fileName });
    }
    reportFallback('Parallel LAS decode', 'one worker', error, fileName);
    return null;
  }
}
