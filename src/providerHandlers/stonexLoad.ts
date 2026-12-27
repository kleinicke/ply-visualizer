import * as path from 'path';
import type * as vscode from 'vscode';
import { StonexX3aParser } from '../../engine/src/parsers/stonexX3aParser';
import { narrowStonexFrames } from '../../engine/src/visualization/stonexColorCorrection';
import { stonexCameraProjector } from '../wasmPointcloud';
import { sendSpatialDataToWebview } from './binaryTransfer';
import { containerInfo, tagContainer, type LoadContext } from './loadContext';
import {
  colourStationsOnPool,
  colourStonexScansInParallel,
  decodeStonexScansInParallel,
} from './parallelStonexColour';
import { sendToWebview } from './webviewTransport';

interface StonexPhaseReport {
  totalMs: number;
  points: number;
  scans: number;
  frames: number;
  archiveBytes: number;
  phases: Array<{ name: string; ms: number }>;
  marshalMs?: number;
  projectMs?: number;
  sampleMs?: number;
  candidateTotal?: number;
  pixelsInFrame?: number;
  samplesTaken?: number;
}

/**
 * Prints the parse breakdown next to the existing PERF lines.
 *
 * Deliberately verbose while the colour path is being worked on. Timings alone
 * proved too easy to misread - a phase can be slow because it did more work
 * rather than because it is slow per unit of work - so the counts and the
 * derived rates travel with them, and one run can be compared against another
 * on a machine that is not perfectly quiet.
 */
/**
 * Break a parse down into its phases in the Output channel.
 *
 * Exported because the recolour pipeline re-parses the whole archive and that
 * re-parse was a black box: the pipeline line reported it as one `reload`
 * number computed by subtraction, which is the least informative shape a
 * measurement can have. Same report, different tag, so the two parses stay
 * distinguishable in the log.
 */
export function logStonexPhases(
  host: { logPerf(line: string): void },
  scan: { metadata?: Record<string, unknown> } | undefined,
  fileName: string,
  tag = 'x3a/phases'
): void {
  const report = scan?.metadata?.stonexParsePhases as StonexPhaseReport | undefined;
  if (!report) {
    return;
  }
  const seconds = (ms: number) => (ms / 1000).toFixed(2);
  const share = (ms: number) => `${((ms / report.totalMs) * 100).toFixed(0)}%`;
  host.logPerf(
    `⏱️ PERF[${tag}] ${fileName} · total ${seconds(report.totalMs)}s · ` +
      `${(report.points / 1e6).toFixed(1)}M pts · ${report.scans} scans · ${report.frames} frames · ` +
      `${(report.archiveBytes / 1e6).toFixed(0)} MB`
  );
  for (const phase of report.phases) {
    if (phase.ms >= 1) {
      host.logPerf(
        `⏱️ PERF[${tag.replace(/s$/, '')}]   ${phase.name}: ${seconds(phase.ms)}s (${share(phase.ms)})`
      );
    }
  }
  if (report.projectMs !== undefined) {
    const candidates = report.candidateTotal ?? 0;
    const perMillion = (ms: number) =>
      candidates > 0 ? `${((ms * 1e6) / candidates).toFixed(1)}ms/M` : 'n/a';
    host.logPerf(
      `⏱️ PERF[x3a/colour]   candidates ${(candidates / 1e6).toFixed(1)}M · ` +
        `in-frame ${((report.pixelsInFrame ?? 0) / 1e6).toFixed(1)}M · ` +
        `sampled ${((report.samplesTaken ?? 0) / 1e6).toFixed(1)}M`
    );
    host.logPerf(
      `⏱️ PERF[x3a/colour]   marshal ${seconds(report.marshalMs ?? 0)}s (${perMillion(report.marshalMs ?? 0)}) · ` +
        `rust-project ${seconds(report.projectMs)}s (${perMillion(report.projectMs)}) · ` +
        `js-sample ${seconds(report.sampleMs ?? 0)}s (${perMillion(report.sampleMs ?? 0)})`
    );
  }
}

/** Sends colour separately after geometry is visible, bounded so Electron does
 * not silently drop a single hundreds-of-megabytes structured clone. */
async function sendStonexColors(
  webviewPanel: vscode.WebviewPanel,
  scans: any[],
  container: Record<string, unknown>
): Promise<void> {
  // Raw RGB + u16 frame id is 5 MB per million points. Staying comfortably
  // below Electron's unreliable huge-message range while avoiding hundreds of
  // tiny sequential colour messages on large archives.
  const pointsPerChunk = 1_000_000;
  // Posted but unconfirmed; a second overlaps slicing with the previous copy.
  const inFlight: Promise<void>[] = [];
  for (const scan of scans) {
    const rawColors = scan.metadata.stonexRawColors as Uint8Array | null;
    const frameIndices = scan.metadata.stonexFrameIndices as Uint16Array | null;
    if (!rawColors) {
      continue;
    }
    for (let pointOffset = 0; pointOffset < scan.vertexCount; pointOffset += pointsPerChunk) {
      const pointEnd = Math.min(scan.vertexCount, pointOffset + pointsPerChunk);
      const final = pointEnd === scan.vertexCount;
      if (inFlight.length >= 2) {
        await inFlight.shift();
      }
      const frames = frameIndices?.subarray(pointOffset, pointEnd);
      const sent = sendToWebview(webviewPanel, {
        type: 'stonexColorReady',
        updates: [
          {
            scanName: scan.metadata.embeddedScanName,
            pointOffset,
            totalPoints: scan.vertexCount,
            final,
            // Raw RGB is enough: the webview already owns the correction
            // kernel and derives its display array on the closing chunk. This
            // avoids shipping two three-byte colour arrays per point.
            colors: rawColors.slice(pointOffset * 3, pointEnd * 3),
            colorsAreRaw: true,
            // One byte a point when the archive has fewer than 255 frames.
            frameIndices: frames ? (narrowStonexFrames(frames) ?? frames.slice()) : null,
            colorCalibration: final ? scan.metadata.stonexColorCalibration : undefined,
            photographicallyColoredPoints: final
              ? scan.metadata.photographicallyColoredPoints
              : undefined,
            cameraFrames: final ? scan.metadata.stonexCameraFrames : undefined,
            container: final ? container : undefined,
          },
        ],
      }).then(delivered => {
        if (!delivered) {
          throw new Error(`The webview rejected colour for ${scan.fileName}`);
        }
      });
      sent.catch(() => undefined);
      inFlight.push(sent);
    }
  }
  // Settles every send, so a rejected one cannot go unobserved.
  const results = await Promise.allSettled(inFlight);
  const failed = results.find(result => result.status === 'rejected');
  if (failed) {
    throw (failed as PromiseRejectedResult).reason;
  }
}

/**
 * Load an X3A archive. Opening one shows its geometry first and its colours as
 * they are decoded. Added to a scene it arrives complete: the colour updates
 * find their cloud by scan name, which another archive there may share.
 */
export async function loadStonexArchive(context: LoadContext): Promise<void> {
  const { host, panel, source, adding } = context;
  const name = source.fileName;
  // Shared memory lets the decoder pool read each scan record in place.
  const bytes = await source.shared();
  const readMs = performance.now() - context.startedAt;
  const parseStart = performance.now();
  const decorate = (scans: any[]) => {
    for (const scan of scans) {
      scan.shortPath = source.shortPath;
      scan.fileSizeInBytes = scan.metadata?.embeddedMemberSize ?? bytes.byteLength;
    }
  };
  const colorContainer = {
    ...containerInfo('x3a', name, 0, context.loadStartedAt),
    id: `${context.loadStartedAt}-${name}-colour`,
  };
  let geometrySent = false;
  const showGeometry = async (geometry: any[]) => {
    decorate(geometry);
    tagContainer(geometry, 'x3a/geometry', name, context.loadStartedAt);
    geometrySent = true;
    await sendSpatialDataToWebview(panel, geometry, 'multiSpatialData', line => host.logPerf(line));
  };
  const parsed: any[] = await new StonexX3aParser(
    stonexCameraProjector,
    colourStonexScansInParallel,
    decodeStonexScansInParallel,
    colourStationsOnPool
  ).parseAll(bytes, name, () => undefined, undefined, adding ? undefined : showGeometry);
  decorate(parsed);
  host.logPerf(
    `⏱️ PERF[x3a/ext] read ${readMs.toFixed(1)}ms, parse ${(performance.now() - parseStart).toFixed(1)}ms ` +
      `(${parsed.reduce((sum, scan) => sum + scan.vertexCount, 0)} pts in ${parsed.length} scans) for ${name}`
  );
  logStonexPhases(host, parsed[0], name);
  if (adding) {
    await sendSpatialDataToWebview(panel, parsed, 'addFiles');
  } else if (geometrySent) {
    // Every parsed scan with photographic colour sends one closing update.
    colorContainer.scanCount = parsed.filter(scan => scan.colorsArray).length;
    await sendStonexColors(panel, parsed, colorContainer);
  } else {
    tagContainer(parsed, 'x3a', name, context.loadStartedAt);
    await sendSpatialDataToWebview(panel, parsed, 'multiSpatialData');
  }
}
