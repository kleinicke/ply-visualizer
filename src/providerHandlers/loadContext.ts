import type * as vscode from 'vscode';
import type { CameraParams } from '../../engine/src/interfaces';
import type { DatasetMetadata } from '../dataset/types';
import type { LoadSource } from './loadSource';
import { throwIfLoadStopped } from './loadCancellation';
import { sendLocalFileToWebview } from './filePieces';
import { sendToWebview } from './webviewTransport';
import { ownBuffer } from './binaryTransfer';

/** What the loaders need from the editor that shows the file. */
export interface LoadHost {
  getShortPath(filePath: string): string;
  logPerf(line: string): void;
  /** Current defaults, before the viewer would need to request them. */
  initialDepthCamera?(fileName: string): CameraParams;
  /** Calibration and images found beside a dataset's depth image. */
  getSceneMetadata?(fsPath: string): Promise<DatasetMetadata | undefined>;
  /** Ties a volume's retained samples to the panel's life. */
  retainVolumeSession?(panel: vscode.WebviewPanel, key: string): void;
}

export interface LoadOptions {
  /** `open` fills a new editor; `add` puts the file beside what it shows. */
  mode: 'open' | 'add';
  /** When the user asked for the file (epoch ms), for the end-to-end PERF line. */
  loadStartedAt: number;
}

type ViewerFields = Record<string, unknown>;

/** One load under way. */
export class LoadContext {
  /** `performance.now()` when the loader took over. */
  readonly startedAt = performance.now();
  readonly adding: boolean;
  readonly loadStartedAt: number;
  /** Progress of a text cloud sent in slices, for the slow-load diagnostic. */
  pointsSent?: number;

  constructor(
    readonly host: LoadHost,
    readonly panel: vscode.WebviewPanel,
    readonly source: LoadSource,
    options: LoadOptions
  ) {
    this.adding = options.mode === 'add';
    this.loadStartedAt = options.loadStartedAt;
  }

  /** What every message that delivers this file says about it. */
  fields(fileSizeInBytes?: number): ViewerFields {
    return {
      fileName: this.source.fileName,
      shortPath: this.source.shortPath,
      ...(fileSizeInBytes === undefined ? {} : { fileSizeInBytes }),
      loadStartedAt: this.loadStartedAt,
      ...(this.adding ? { isAddFile: true } : {}),
    };
  }

  /**
   * Send the file's decoded data (or its bytes) in a message of its own.
   * `owned` frees the buffers once delivered; only for data nothing else reads.
   */
  send(
    type: string,
    fields: ViewerFields,
    { fileSizeInBytes, owned }: { fileSizeInBytes?: number; owned?: boolean } = {}
  ): Promise<boolean> {
    return sendToWebview(
      this.panel,
      { type, ...this.fields(fileSizeInBytes), ...fields },
      { owned }
    );
  }

  /** Files decoded in the viewer can cross from disk in bounded pieces. */
  async sendFile(
    type: string,
    size: number | null,
    fields: ViewerFields = {},
    buffered?: Uint8Array
  ): Promise<void> {
    const { localPath } = this.source;
    let delivered: boolean | undefined;
    if (!buffered && localPath && size !== null) {
      delivered = await sendLocalFileToWebview(
        this.panel,
        { type, ...this.fields(), ...fields },
        localPath,
        size
      );
    }
    if (delivered === undefined) {
      // Dropped bytes may still be read as another file's companion.
      const bytes = buffered ?? (await this.source.bytes());
      delivered = await this.send(
        type,
        { data: ownBuffer(bytes), ...fields },
        { owned: !!this.source.uri }
      );
    }
    if (!delivered) {
      throwIfLoadStopped();
      throw new Error('The viewer did not receive the file.');
    }
  }

  logDecode(tag: string, vertexCount: number, how: string[] = [], since = this.startedAt): void {
    this.host.logPerf(
      `⏱️ PERF[${tag}/ext] load ${(performance.now() - since).toFixed(1)}ms ` +
        `(${[`${vertexCount} pts`, ...how].join(', ')}) for ${this.source.fileName}`
    );
  }
}

/** Identity shared by all scans of one container file, for one end-to-end total. */
export function containerInfo(
  kind: string,
  name: string,
  scanCount: number,
  startedAt: number
): { id: string; kind: string; name: string; scanCount: number; startedAt: number } {
  return { id: `${startedAt}-${name}`, kind, name, scanCount, startedAt };
}

/**
 * Stamp every scan of a container file (E57, X3A) with that identity.
 *
 * Each scan is transferred and displayed independently - and large ones go down
 * the chunked path - so the extension cannot know when the container as a whole
 * is finished. It can only say "this scan is 1 of N, and the file started at T";
 * the webview counts the arrivals and closes the books on the last one.
 */
export function tagContainer(scans: any[], kind: string, name: string, startedAt: number): void {
  const container = containerInfo(kind, name, scans.length, startedAt);
  for (const scan of scans) {
    scan.container = container;
  }
}
