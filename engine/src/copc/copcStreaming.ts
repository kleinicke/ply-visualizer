/**
 * Keeps streamed COPC scans at the detail the camera needs.
 *
 * Once the camera rests, the octree nodes the view needs are chosen
 * (`CopcTree::select` in the crate) and the missing ones decoded, coarse and
 * near ones first. They are shown in a few larger steps rather than one by
 * one, since each step rebuilds the cloud's arrays. Nodes the view no longer
 * needs stay loaded while the point budget has room, so turning back is
 * instant; the ones unused for longest go first.
 */
import * as THREE from 'three';
import type { FileEntry, FileEntryRegistry } from '../state/fileEntries';
import type { SpatialData } from '../interfaces';
import type { LasRangePart } from '../parsers/lasAssembly';
import { copcDecodeSlots } from '../parsers/textRangePool';
import { copcState } from '../state/copc.svelte';
import { hiddenClasses, setHiddenClasses } from '../utils/hiddenClasses';
import { scalarRange, setScalarRange } from '../utils/scalarRange';
import { loadsStopping } from '../utils/loadStop';
import type { ViewerLifetime } from '../utils/viewerLifetime';
import {
  replaceSpatialGeometry,
  type GeometryReplacementHost,
} from '../visualization/replaceSpatialGeometry';
import type { PositionBandSink } from '../visualization/positionPreupload';
import { viewerDefaultsState } from '../state/viewerDefaults.svelte';
import type { CopcScan, CopcView } from './copcScan';

export interface CopcStreamingHost extends GeometryReplacementHost {
  camera: THREE.PerspectiveCamera;
  renderer: { domElement: HTMLCanvasElement };
  fileEntries: FileEntryRegistry;
  lifetime: ViewerLifetime;
  positionPreupload: PositionBandSink | null;
  requestRender(): void;
  updateFileList(): void;
  updateFileStats(): void;
  showError(message: string, kind?: 'error' | 'notice'): void;
}

/** How often the camera is looked at. */
const TICK_MS = 150;
/** While the camera keeps moving, the nodes to load are still chosen this often. */
const MOVING_SELECT_MS = 1_000;
/** A step is shown once this many points are ready, or half of what is shown. */
const STEP_POINTS = 1_000_000;

interface Streamed {
  entryId: number;
  scan: CopcScan;
  /** The camera at the last tick, and the one the nodes were chosen for. */
  seen: string;
  chosenFor: string;
  chosenAt: number;
  choosing: boolean;
  wanted: Uint32Array;
  limited: boolean;
  /** When each loaded node was last wanted, for eviction. */
  usedAt: Map<number, number>;
  queue: number[];
  decoding: Set<number>;
  decoded: Map<number, LasRangePart>;
  /** Decoded nodes on their way into the cloud (`showStep`). */
  building: Map<number, LasRangePart> | null;
  /** Nodes that could not be read; not asked for again. */
  failed: Set<number>;
  /** The user was told that parts could not be read. */
  reported: boolean;
}

export class CopcStreaming {
  private readonly streams = new Map<number, Streamed>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private registered = false;
  private ticks = 0;
  private fixedBudget: number | null = null;

  constructor(private readonly host: CopcStreamingHost) {}

  /** Points a scan may hold at once; set only by tests and benchmarks. */
  get pointBudget(): number {
    return this.fixedBudget ?? viewerDefaultsState.copcMillionPoints * 1e6;
  }
  set pointBudget(points: number) {
    this.fixedBudget = points;
  }

  private start(): void {
    if (this.timer !== undefined) {
      return;
    }
    if (!this.registered) {
      this.registered = true;
      this.host.lifetime.add(() => [...this.streams.keys()].forEach(id => this.end(id)));
    }
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  /** Follow the camera for a displayed entry whose data came from a `CopcScan`. */
  track(entry: FileEntry): void {
    const scan = entry.spatial?.data.copcScan;
    if (!scan || this.streams.has(entry.id)) {
      return;
    }
    scan.commit();
    this.streams.set(entry.id, {
      entryId: entry.id,
      scan,
      seen: '',
      chosenFor: '',
      chosenAt: 0,
      choosing: false,
      wanted: new Uint32Array(),
      limited: false,
      usedAt: new Map(),
      queue: [],
      decoding: new Set(),
      decoded: new Map(),
      building: null,
      failed: new Set(),
      reported: false,
    });
    this.publish(this.streams.get(entry.id)!, 'loading');
    this.start();
  }

  private end(id: number): void {
    this.streams.get(id)?.scan.close();
    this.streams.delete(id);
    delete copcState.byEntry[id];
    if (this.streams.size === 0) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  private entryOf(stream: Streamed): FileEntry | null {
    const entry = this.host.fileEntries.get(stream.entryId);
    return entry?.spatial?.data.copcScan === stream.scan ? entry : null;
  }

  private tick(): void {
    // Stopping other files' loads ends the shared decode workers.
    if (loadsStopping()) {
      return;
    }
    this.ticks++;
    for (const stream of [...this.streams.values()]) {
      const entry = this.entryOf(stream);
      if (!entry) {
        this.end(stream.entryId);
        continue;
      }
      const canvas = this.host.renderer.domElement;
      if (!entry.state.visible || document.hidden || !canvas.height) {
        continue;
      }
      const seen = this.cameraKey(entry, canvas);
      const resting = seen === stream.seen;
      stream.seen = seen;
      const due = resting || performance.now() - stream.chosenAt > MOVING_SELECT_MS;
      if (seen !== stream.chosenFor && due && !stream.choosing) {
        void this.choose(stream, entry, seen);
      }
      // Rebuilding the arrays would interrupt a camera move.
      if (resting) {
        void this.showStep(stream, entry);
      }
    }
  }

  private cameraKey(entry: FileEntry, canvas: HTMLCanvasElement): string {
    const { camera } = this.host;
    return [
      ...camera.matrixWorld.elements,
      camera.projectionMatrix.elements[0],
      camera.projectionMatrix.elements[5],
      canvas.height,
      ...entry.spatial!.object.matrixWorld.elements,
      this.pointBudget,
    ].join();
  }

  private viewOf(entry: FileEntry): CopcView {
    const { camera, renderer } = this.host;
    const { matrixWorld } = entry.spatial!.object;
    const eye = new THREE.Vector3()
      .setFromMatrixPosition(camera.matrixWorld)
      .applyMatrix4(matrixWorld.clone().invert());
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4()
        .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        .multiply(matrixWorld)
    );
    // The four sides; near and far follow the cloud and would cut nothing.
    const planes = frustum.planes
      .slice(0, 4)
      .flatMap(({ normal, constant }) => [normal.x, normal.y, normal.z, constant]);
    return {
      eye: Float64Array.of(eye.x, eye.y, eye.z),
      planes: Float64Array.from(planes),
      pixels: (camera.projectionMatrix.elements[5] * renderer.domElement.height) / 2,
    };
  }

  private async choose(stream: Streamed, entry: FileEntry, key: string): Promise<void> {
    stream.choosing = true;
    stream.chosenAt = performance.now();
    try {
      const { nodes, limited } = await stream.scan.select(this.viewOf(entry), this.pointBudget);
      if (!this.streams.has(stream.entryId)) {
        return;
      }
      stream.chosenFor = key;
      stream.wanted = nodes;
      stream.limited = limited;
      const wanted = new Set(nodes);
      for (const node of nodes) {
        stream.usedAt.set(node, this.ticks);
      }
      for (const node of stream.decoded.keys()) {
        if (!wanted.has(node)) {
          stream.decoded.delete(node);
        }
      }
      stream.queue = [...nodes].filter(
        node =>
          !stream.scan.isLoaded(node) &&
          !stream.decoding.has(node) &&
          !stream.decoded.has(node) &&
          !stream.building?.has(node) &&
          !stream.failed.has(node)
      );
      this.feed(stream);
      this.publish(stream);
    } catch (error) {
      if (this.stopped(stream)) {
        return;
      }
      // Not chosen again for this camera; another view may avoid the problem.
      stream.chosenFor = key;
      this.reportFailure(stream, error);
    } finally {
      stream.choosing = false;
    }
  }

  private feed(stream: Streamed): void {
    while (stream.queue.length && stream.decoding.size < copcDecodeSlots()) {
      const node = stream.queue.shift()!;
      stream.decoding.add(node);
      stream.scan
        .decode(node)
        .then(
          part => {
            // Left behind by a camera move: the next view decodes what it needs.
            if (stream.wanted.includes(node)) {
              stream.decoded.set(node, part);
            }
          },
          error => {
            if (this.stopped(stream)) {
              return;
            }
            stream.failed.add(node);
            this.reportFailure(stream, error);
          }
        )
        .finally(() => {
          stream.decoding.delete(node);
          if (this.streams.has(stream.entryId)) {
            this.feed(stream);
          }
        });
    }
  }

  /** Interrupted by a stop of other loads: the view is chosen again afterwards. */
  private stopped(stream: Streamed): boolean {
    if (!loadsStopping()) {
      return false;
    }
    stream.chosenFor = '';
    stream.queue = [];
    return true;
  }

  private reportFailure(stream: Streamed, error: unknown): void {
    if (!this.streams.has(stream.entryId)) {
      return;
    }
    console.warn(`[copc] ${stream.scan.fileName}:`, error);
    if (!stream.reported) {
      stream.reported = true;
      const reason = error instanceof Error ? error.message : String(error);
      this.host.showError(
        `Some of ${stream.scan.fileName} could not be read, so parts of it may show less detail: ${reason}`
      );
    }
  }

  private async showStep(stream: Streamed, entry: FileEntry): Promise<void> {
    const { scan } = stream;
    if (stream.building) {
      return;
    }
    const working = stream.queue.length + stream.decoding.size > 0;
    let added = 0;
    for (const part of stream.decoded.values()) {
      added += part.positions.length / 3;
    }
    let keep: number[] | null = null;
    if (added === 0) {
      if (working || stream.choosing) {
        return;
      }
      // A lower limit may have been chosen since the last step.
      keep = scan.loadedPoints > this.pointBudget ? this.kept(stream, 0) : null;
      if (!keep || keep.length === scan.loadedCount) {
        this.publish(stream);
        return;
      }
    } else if (working && added < Math.max(STEP_POINTS, scan.loadedPoints / 2)) {
      return;
    }
    const startedAt = performance.now();
    const previous = entry.spatial!.data;
    const parts = stream.decoded;
    stream.building = parts;
    stream.decoded = new Map();
    let data: SpatialData | null = null;
    try {
      data = await scan.assemble(
        previous,
        keep ?? this.kept(stream, added),
        parts,
        this.host.positionPreupload
      );
    } catch (error) {
      this.reportFailure(stream, error);
      parts.forEach((_, node) => stream.failed.add(node));
    } finally {
      stream.building = null;
    }
    if (!data || this.entryOf(stream)?.spatial?.data !== previous) {
      // Closed, or displayed anew meanwhile: the next tick chooses again.
      stream.chosenFor = '';
      return;
    }
    // What the user set for a field belongs to the field, not to its array.
    for (const [name, values] of Object.entries(data.scalarFields ?? {})) {
      const before = previous.scalarFields?.[name];
      if (before) {
        setScalarRange(values, scalarRange(before));
        setHiddenClasses(values, hiddenClasses(before) ?? new Set());
      }
    }
    const shownAt = performance.now();
    replaceSpatialGeometry(this.host, entry, data, this.host.fileEntries.indexOf(entry.id));
    scan.commit();
    for (const node of stream.usedAt.keys()) {
      if (!scan.isLoaded(node)) {
        stream.usedAt.delete(node);
      }
    }
    this.host.updateFileStats();
    this.host.updateFileList();
    this.publish(stream);
    this.host.requestRender();
    const now = performance.now();
    console.log(
      `⏱️ PERF[copc/step ${scan.fileName}] build ${(now - startedAt).toFixed(0)}ms in slices, then ${(now - shownAt).toFixed(0)}ms  (+${added.toLocaleString('en-US')} pts, ${data.vertexCount.toLocaleString('en-US')} shown)`
    );
  }

  /** The loaded nodes to keep beside `added` new points: wanted ones, then the latest used. */
  private kept(stream: Streamed, added: number): number[] {
    const wanted = new Set(stream.wanted);
    const nodes = [...stream.scan.loadedNodes];
    const counts = stream.scan.pointsOf(Uint32Array.from(nodes));
    const order = nodes.map((node, i) => ({
      node,
      points: counts[i],
      used: wanted.has(node) ? Infinity : (stream.usedAt.get(node) ?? 0),
    }));
    order.sort((a, b) => (a.used === b.used ? 0 : b.used - a.used));
    let room = this.pointBudget - added;
    const kept: number[] = [];
    for (const { node, points, used } of order) {
      if (used === Infinity || points <= room) {
        kept.push(node);
        room -= points;
      }
    }
    return kept;
  }

  private publish(stream: Streamed, status?: 'loading'): void {
    const working =
      !!stream.building || stream.queue.length + stream.decoding.size + stream.decoded.size > 0;
    const next = {
      shown: this.entryOf(stream)?.spatial?.data.vertexCount ?? 0,
      total: stream.scan.pointCount,
      status:
        status ??
        (working || !stream.chosenFor
          ? ('loading' as const)
          : stream.limited
            ? ('limited' as const)
            : ('complete' as const)),
    };
    const now = copcState.byEntry[stream.entryId];
    if (now?.shown !== next.shown || now.status !== next.status) {
      copcState.byEntry[stream.entryId] = next;
    }
  }
}
