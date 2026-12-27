/**
 * Keeps large point clouds on the GPU in an order that draws faster.
 *
 * A file's points come in scan, image or random order, so points that follow
 * each other in the vertex buffer can land all over the screen. Sorted by
 * location, neighbours in the buffer are neighbours on screen, and the 64K
 * chunks that chunkCulling.ts skips cover a small part of the cloud each.
 *
 * Only the GPU's copy is reordered. The cloud's own arrays - what picking,
 * selections, exports, colour modes and per-point values read - stay in file
 * order, so a point keeps its number everywhere else. The sorting starts once
 * the cloud has been on screen for a moment, so loading does not wait for it.
 *
 * It works piece by piece: a worker sorts `PIECE_POINTS` consecutive points
 * (wasm `order_points`), and the page then overwrites just that range of every
 * vertex buffer within one task. A range holds the same points before and
 * after, so each frame drawn meanwhile is complete, no second copy of the
 * buffers is needed, and no step holds the page for more than a few
 * milliseconds.
 *
 * three.js still owns the buffers and uploads them in file order: when a cloud
 * gets other colours, or after a lost context. Its upload callback runs before
 * the draw, and the sorted ranges are written again there.
 */
import * as THREE from 'three';
import { CHUNK_POINTS, CHUNKED_MIN_POINTS, chunkBoxes } from './chunkBounds';
import { perfLog } from '../utils/perfLog';
import { pointcloudWasmModule } from '../registration/wasmLoader.browser';
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';
import type { PointOrderReply, PointOrderRequest } from './pointOrderWorker';

/** `shuffled` also mixes the sorted points in small blocks within each chunk. */
export type PointOrderMode = 'off' | 'sorted' | 'shuffled';

declare global {
  interface Window {
    __PLY_POINT_ORDER__?: PointOrderMode;
  }
}

/**
 * Off until it is measured on real GPUs. `?pointOrder=sorted` (standalone
 * page) or `window.__PLY_POINT_ORDER__` turns it on.
 */
export function pointOrderMode(): PointOrderMode {
  if (typeof window === 'undefined') {
    return 'off';
  }
  const value =
    window.__PLY_POINT_ORDER__ ?? new URLSearchParams(window.location.search).get('pointOrder');
  return value === 'sorted' || value === 'shuffled' ? value : 'off';
}

/** Points sorted together; a whole number of culling chunks. */
export const PIECE_POINTS = CHUNK_POINTS * 8;
/** Block size of the shuffled order, from Schütz et al. 2021. */
const SHUFFLE_POINTS = 128;

type Uploaded = THREE.BufferAttribute;

/** An attribute's GL buffer, as last created or filled by three.js. */
interface AttributeState {
  buffer: WebGLBuffer | null;
  /** Points at the front of the buffer already in the new order. */
  sorted: number;
  order: CloudOrder | null;
}

interface CloudOrder {
  geometry: THREE.BufferGeometry;
  position: Uploaded;
  version: number;
  /** The point drawn at each place, for the first `sorted` places. */
  order: Uint32Array;
  sorted: number;
  /** Chunk boxes of the GPU's order. */
  boxes: Float32Array;
  startedAt: number;
  /** Time spent sorting in the worker, and on the page's main thread. */
  sortMs: number;
  pageMs: number;
  longestMs: number;
}

const states = new WeakMap<THREE.BufferAttribute, AttributeState>();

function stateOf(attribute: Uploaded): AttributeState {
  let state = states.get(attribute);
  if (!state) {
    state = { buffer: null, sorted: 0, order: null };
    states.set(attribute, state);
  }
  return state;
}

/** For an attribute whose buffer was filled before this module saw it. */
export function rememberPointBuffer(attribute: Uploaded, buffer: WebGLBuffer): void {
  stateOf(attribute).buffer = buffer;
}

export class PointOrder {
  /** Points sorted together; benchmarks set it to compare sizes. */
  piecePoints = PIECE_POINTS;
  /** Kept with the attribute: a cloud taken off the scene can come back. */
  private readonly clouds = new WeakMap<THREE.BufferAttribute, CloudOrder>();
  /** The clouds the latest frame could draw; only these are sorted. */
  private active = new Set<CloudOrder>();
  private readonly hooked = new WeakSet<THREE.BufferAttribute>();
  private readonly gl: WebGL2RenderingContext;
  private worker: Worker | null = null;
  private starting = false;
  private failed = false;
  private disposed = false;
  private requests = 0;
  /** A piece's arrays, sent to the worker and back for one piece after another. */
  private spare: { positions: Float32Array; order: Uint32Array } | null = null;
  private pending: { id: number; cloud: CloudOrder; count: number } | null = null;

  constructor(
    renderer: THREE.WebGLRenderer,
    readonly mode: PointOrderMode
  ) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.gl.canvas.addEventListener('webglcontextlost', this.forgetBuffers);
  }

  /** Called before each frame with the clouds it may draw. */
  update(sources: Iterable<THREE.Points>): void {
    if (this.mode === 'off' || this.disposed) {
      return;
    }
    const active = new Set<CloudOrder>();
    for (const { geometry } of sources) {
      const position = geometry.getAttribute('position') as THREE.BufferAttribute;
      if (!this.clouds.has(position) && !sortable(geometry, position)) {
        continue;
      }
      for (const attribute of Object.values(geometry.attributes)) {
        this.hook(attribute as Uploaded);
      }
      let cloud = this.clouds.get(position);
      if (!cloud) {
        // Also the wait for the cloud to settle: chunkBounds.ts starts late,
        // and gives up on a cloud that is replaced.
        const boxes = chunkBoxes(position);
        if (!boxes) {
          continue;
        }
        cloud = {
          geometry,
          position,
          version: position.version,
          order: new Uint32Array(position.count),
          sorted: 0,
          boxes: boxes.slice(),
          startedAt: performance.now(),
          sortMs: 0,
          pageMs: 0,
          longestMs: 0,
        };
        this.clouds.set(position, cloud);
        geometry.addEventListener('dispose', () => forgetBuffers(geometry));
      }
      active.add(cloud);
      for (const attribute of Object.values(geometry.attributes) as Uploaded[]) {
        const state = stateOf(attribute);
        state.order = cloud;
        // An attribute put back after others were shown in its place.
        this.write(attribute, state);
      }
    }
    this.active = active;
    this.next();
  }

  /** Chunk boxes matching the GPU's order, or null while it is the file's. */
  boxes(position: THREE.BufferAttribute): Float32Array | null {
    const cloud = this.clouds.get(position);
    return cloud && cloud.sorted > 0 && cloud.version === position.version ? cloud.boxes : null;
  }

  /**
   * The point drawn at each place of the GPU's buffers: null while that is the
   * file's order, and undefined while the cloud is partly sorted.
   */
  order(position: THREE.BufferAttribute): Uint32Array | null | undefined {
    const cloud = this.clouds.get(position);
    if (!cloud || cloud.sorted === 0) {
      return null;
    }
    return cloud.sorted === position.count && cloud.version === position.version
      ? cloud.order
      : undefined;
  }

  dispose(): void {
    this.disposed = true;
    this.gl.canvas.removeEventListener('webglcontextlost', this.forgetBuffers);
    this.active.clear();
    this.stopWorker();
  }

  private readonly forgetBuffers = () => {
    // three.js makes new buffers after the context is restored.
    for (const { geometry } of this.active) {
      forgetBuffers(geometry);
    }
  };

  private hook(attribute: Uploaded): void {
    if (this.hooked.has(attribute)) {
      return;
    }
    this.hooked.add(attribute);
    // Runs right after three.js filled the buffer, while it is still bound.
    attribute.onUpload(() => {
      const state = stateOf(attribute);
      state.buffer = this.gl.getParameter(this.gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
      state.sorted = 0;
      const cloud = state.order;
      if (cloud && cloud.position === attribute && cloud.version !== attribute.version) {
        this.restart(cloud);
      }
      this.write(attribute, state);
    });
  }

  /** The points moved: the order and its boxes are void, so sort anew. */
  private restart(cloud: CloudOrder): void {
    this.clouds.delete(cloud.position);
    this.active.delete(cloud);
    cloud.sorted = 0;
    for (const attribute of Object.values(cloud.geometry.attributes) as Uploaded[]) {
      const state = stateOf(attribute);
      if (state.sorted > 0 && state.buffer) {
        this.upload(state.buffer, 0, attribute.array as Float32Array);
      }
      state.sorted = 0;
      state.order = null;
    }
  }

  /** Bring the attribute's buffer up to the order its cloud has reached. */
  private write(attribute: Uploaded, state: AttributeState): void {
    const cloud = state.order;
    if (!cloud || !state.buffer || cloud.version !== cloud.position.version) {
      return;
    }
    while (state.sorted < cloud.sorted) {
      const start = state.sorted;
      const end = Math.min(cloud.sorted, start + PIECE_POINTS);
      this.upload(
        state.buffer,
        start * attribute.itemSize,
        gather(attribute, cloud.order, start, end)
      );
      state.sorted = end;
    }
  }

  private upload(buffer: WebGLBuffer, at: number, data: Float32Array): void {
    const gl = this.gl;
    const previous = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, at * data.BYTES_PER_ELEMENT, data);
    gl.bindBuffer(gl.ARRAY_BUFFER, previous);
  }

  private next(): void {
    if (this.pending || this.failed || this.disposed) {
      return;
    }
    const cloud = [...this.active].find(
      ({ sorted, position, version }) => sorted < position.count && version === position.version
    );
    if (!cloud) {
      this.stopWorker();
      return;
    }
    if (!this.worker) {
      void this.startWorker();
      return;
    }
    const started = performance.now();
    const count = Math.min(this.piecePoints, cloud.position.count - cloud.sorted);
    const { positions, order } =
      this.spare?.order.length === count
        ? this.spare
        : { positions: new Float32Array(count * 3), order: new Uint32Array(count) };
    this.spare = null;
    positions.set(
      (cloud.position.array as Float32Array).subarray(cloud.sorted * 3, (cloud.sorted + count) * 3)
    );
    this.pending = { id: ++this.requests, cloud, count };
    this.worker.postMessage(
      {
        id: this.pending.id,
        positions,
        order,
        chunk: CHUNK_POINTS,
        shuffle: this.mode === 'shuffled' ? SHUFFLE_POINTS : 0,
      } satisfies PointOrderRequest,
      [positions.buffer, order.buffer]
    );
    this.spent(cloud, started);
  }

  private accept(reply: PointOrderReply): void {
    const pending = this.pending;
    if (!pending || pending.id !== reply.id) {
      return;
    }
    this.pending = null;
    const { cloud, count } = pending;
    // Dropped when the cloud was removed or its points edited meanwhile.
    if (this.active.has(cloud) && cloud.version === cloud.position.version && !this.disposed) {
      const started = performance.now();
      const base = cloud.sorted;
      const { order } = reply;
      for (let i = 0; i < count; i++) {
        cloud.order[base + i] = order[i] + base;
      }
      cloud.boxes.set(reply.boxes, (base / CHUNK_POINTS) * 6);
      cloud.sorted += count;
      cloud.sortMs += reply.sortMs;
      const position = stateOf(cloud.position);
      if (position.buffer && position.sorted === base) {
        this.upload(position.buffer, base * 3, reply.positions);
        position.sorted = cloud.sorted;
      }
      for (const attribute of Object.values(cloud.geometry.attributes) as Uploaded[]) {
        const state = stateOf(attribute);
        if (state.order === cloud) {
          this.write(attribute, state);
        }
      }
      this.spent(cloud, started);
      if (cloud.sorted === cloud.position.count) {
        perfLog(
          `⏱️ PERF[points/${this.mode}] sort ${cloud.sortMs.toFixed(1)}ms in the background · ` +
            `page ${cloud.pageMs.toFixed(1)}ms, at most ${cloud.longestMs.toFixed(1)}ms at once | ` +
            `total ${(performance.now() - cloud.startedAt).toFixed(1)}ms  ` +
            `(${cloud.position.count.toLocaleString('en-US')} pts)`
        );
      }
    }
    this.spare = { positions: reply.positions, order: reply.order };
    // A task of its own, so input and frames get their turn in between.
    setTimeout(() => this.next(), 0);
  }

  private spent(cloud: CloudOrder, started: number): void {
    const ms = performance.now() - started;
    cloud.pageMs += ms;
    cloud.longestMs = Math.max(cloud.longestMs, ms);
  }

  private async startWorker(): Promise<void> {
    if (this.starting) {
      return;
    }
    this.starting = true;
    try {
      const module = await pointcloudWasmModule();
      if (!module) {
        throw new Error('the WebAssembly module is not available');
      }
      const worker = await spawnWorker(
        new WorkerScript(new URL('./pointOrderWorker.ts', import.meta.url))
      );
      if (this.disposed) {
        worker.terminate();
        return;
      }
      worker.onmessage = (event: MessageEvent<PointOrderReply>) => this.accept(event.data);
      worker.onerror = event => {
        event.preventDefault();
        this.giveUp(event.message);
      };
      worker.postMessage({ module });
      this.worker = worker;
    } catch (error) {
      this.giveUp(error);
    } finally {
      this.starting = false;
    }
    this.next();
  }

  /** Clouds keep the order they have, which always draws correctly. */
  private giveUp(reason: unknown): void {
    console.warn('Points stay in file order; sorting them failed:', reason);
    this.failed = true;
    this.pending = null;
    this.stopWorker();
  }

  /** Ended when idle: a worker's wasm memory never shrinks. */
  private stopWorker(): void {
    this.worker?.terminate();
    this.worker = null;
    this.spare = null;
    scratch = null;
  }
}

/** three.js deleted the buffers, or is about to; it makes new ones to draw again. */
function forgetBuffers(geometry: THREE.BufferGeometry): void {
  for (const attribute of Object.values(geometry.attributes) as Uploaded[]) {
    stateOf(attribute).buffer = null;
  }
}

/** A large cloud drawn whole and straight from its buffers. */
function sortable(
  geometry: THREE.BufferGeometry,
  position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined
): position is THREE.BufferAttribute {
  return (
    position instanceof THREE.BufferAttribute &&
    position.array instanceof Float32Array &&
    position.itemSize === 3 &&
    !position.normalized &&
    position.count >= CHUNKED_MIN_POINTS &&
    !geometry.index &&
    geometry.drawRange.start === 0 &&
    geometry.drawRange.count >= position.count &&
    Object.values(geometry.attributes).every(
      attribute => attribute instanceof THREE.BufferAttribute && attribute.count >= position.count
    )
  );
}

/** Memory `gather` returns its values in, until the next call. */
let scratch: ArrayBuffer | null = null;

/** The attribute's values for places `[start, end)` of the new order. */
function gather(
  attribute: THREE.BufferAttribute,
  order: Uint32Array,
  start: number,
  end: number
): Float32Array {
  // Every attribute array is a typed array; Float32Array stands for them all.
  const source = attribute.array as Float32Array;
  const size = attribute.itemSize;
  const length = (end - start) * size;
  if (!scratch || scratch.byteLength < length * source.BYTES_PER_ELEMENT) {
    scratch = new ArrayBuffer(length * source.BYTES_PER_ELEMENT);
  }
  const out = new (source.constructor as Float32ArrayConstructor)(scratch, 0, length);
  if (size === 3) {
    for (let place = start, o = 0; place < end; place++, o += 3) {
      const at = order[place] * 3;
      out[o] = source[at];
      out[o + 1] = source[at + 1];
      out[o + 2] = source[at + 2];
    }
    return out;
  }
  for (let place = start, o = 0; place < end; place++) {
    const at = order[place] * size;
    for (let item = 0; item < size; item++) {
      out[o++] = source[at + item];
    }
  }
  return out;
}
