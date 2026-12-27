import { reportFallback } from './decodeFallback';
import * as path from 'node:path';
import type * as vscode from 'vscode';
import { lasRangeTransferables } from '../../engine/src/parsers/lasAssembly';
import { sourceSize, type DecodeSource } from './fileRanges';
import { decodeLasRanges, planLasSplit, type ParallelLidarOptions } from './parallelLidarParse';
import { releaseBuffer, sendToWebview } from './webviewTransport';

export interface LasStreamFile {
  fileName: string;
  shortPath: string;
  /** Identity for the whole-file PERF line (containerPerf.ts); none when added to a scene. */
  container?: unknown;
}

/**
 * Decode a large LAS or LAZ on the pool and send each point range to the
 * webview as it finishes, so the copy overlaps the decode instead of
 * following it, and the extension host never holds the joined cloud. The
 * webview joins the ranges (`LasAssembly`, as the website does) and shows the
 * cloud only once it is complete.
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
    const sending = new Set<Promise<void>>();
    let received = 0;
    const header = send({
      type: 'startLargeFile',
      shortPath,
      totalVertices: plan.pointCount,
      totalChunks,
      lasRanges: true,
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
    await decodeLasRanges(plan, (index, part) => {
      const vertexCount = part.positions.length / 3;
      received += vertexCount;
      const sent = header
        .then(() =>
          send({
            type: 'largeFileChunk',
            chunkIndex: index,
            startIndex: plan.ranges[index].first,
            vertexCount,
            totalChunks,
            lasRange: part,
          })
        )
        .finally(() => {
          sending.delete(sent);
          lasRangeTransferables(part).forEach(releaseBuffer);
        });
      sent.catch(() => undefined);
      sending.add(sent);
      // When the webview takes longer to copy ranges than the workers to
      // decode them, wait rather than pile the cloud up here.
      return sending.size > plan.workers ? Promise.race(sending) : undefined;
    });
    await header;
    await Promise.all(sending);
    if (received !== plan.pointCount) {
      throw new Error(`LAS ranges hold ${received} of ${plan.pointCount} points`);
    }
    await send({ type: 'largeFileComplete', messageType: 'multiSpatialData' });
    return plan.pointCount;
  } catch (error) {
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
