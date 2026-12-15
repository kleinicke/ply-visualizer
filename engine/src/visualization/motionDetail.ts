import * as THREE from 'three';

/**
 * Thins point clouds while the camera moves on a machine without a GPU.
 *
 * A software rasterizer (SwiftShader) spends about 150 ns per point however
 * small it is drawn, so a 2M-point cloud turns at 3 frames a second and an
 * 8M-point one at less than one: the view cannot be steered. While the camera
 * is moving this draws every k-th point instead, keeping the frame near
 * `MOTION_POINT_BUDGET` points, and the complete cloud returns in the first
 * frame after the camera rests. Nothing is thinned on a GPU, in captures,
 * recordings or any frame that was not caused by camera movement, so every
 * picture that is kept or measured is the complete one.
 *
 * Each cloud gets child `Points` objects that share its attributes (and so
 * its GL buffers) and add only an index of every k-th vertex. For a thinned
 * frame the cloud's own draw range is emptied and the children are shown; the
 * frame's end puts everything back. The children reuse the cloud's square and
 * round-disc materials, so sizes, colours and Eye Dome Lighting eligibility
 * follow the cloud without being mirrored here.
 */

/** Points drawn per moving frame, across all clouds: ~40 ms on four cores. */
export const MOTION_POINT_BUDGET = 250_000;
/** A camera at rest this long gets its complete frame back. */
export const MOTION_SETTLE_MS = 160;

const ROUND_PASS_NAME = 'adaptive-round-pass';

interface MotionDetailHost {
  meshes: readonly THREE.Object3D[];
  requestRender(): void;
}

interface ThinnedView {
  stride: number;
  vertexCount: number;
  geometry: THREE.BufferGeometry;
  square: THREE.Points;
  round: THREE.Points;
}

interface Suspended {
  source: THREE.Points;
  start: number;
  count: number;
  roundPass: THREE.Object3D | null;
  view: ThinnedView;
}

export class MotionDetail {
  /** Off until the viewer finds a software rasterizer (or a test turns it on). */
  enabled = false;
  private lastMovedAt = -Infinity;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly views = new Map<THREE.Points, ThinnedView>();
  private suspended: Suspended[] = [];

  constructor(private readonly host: MotionDetailHost) {}

  /** The camera changed in this loop tick. */
  noteCameraMoved(now: number): void {
    if (!this.enabled) {
      return;
    }
    this.lastMovedAt = now;
    if (this.settleTimer !== null) {
      clearTimeout(this.settleTimer);
    }
    // The frame that follows the last movement was thinned; replace it.
    this.settleTimer = setTimeout(() => {
      this.settleTimer = null;
      this.host.requestRender();
    }, MOTION_SETTLE_MS);
  }

  /** True while frames from the render loop should be thinned. */
  get moving(): boolean {
    return this.enabled && performance.now() - this.lastMovedAt < MOTION_SETTLE_MS;
  }

  /**
   * Swap the visible clouds for their thinned stand-ins. Returns false (and
   * changes nothing) when the scene is already within the budget. Pair every
   * true result with `endFrame()`.
   */
  beginFrame(): boolean {
    const sources = this.thinnable();
    const total = sources.reduce((sum, source) => sum + drawnPoints(source.geometry), 0);
    this.retain(new Set(sources));
    const stride = Math.ceil(total / MOTION_POINT_BUDGET);
    if (stride < 2) {
      return false;
    }
    for (const source of sources) {
      const position = source.geometry.getAttribute('position');
      const view = this.viewFor(source, stride, position.count);
      shareAttributes(view.geometry, source.geometry);
      const { start, count } = source.geometry.drawRange;
      const end = Math.min(position.count, start + count);
      const first = Math.ceil(start / stride);
      const last = Math.ceil(end / stride);
      view.geometry.setDrawRange(first, Math.max(0, last - first));

      const roundPass = source.children.find(child => child.name === ROUND_PASS_NAME) ?? null;
      view.square.material = source.material;
      view.square.frustumCulled = source.frustumCulled;
      view.square.visible = true;
      view.round.frustumCulled = source.frustumCulled;
      view.round.visible = !!roundPass?.visible;
      if (roundPass instanceof THREE.Points) {
        view.round.material = roundPass.material;
      }
      this.suspended.push({
        source,
        start,
        count,
        roundPass: roundPass?.visible ? roundPass : null,
        view,
      });
      source.geometry.setDrawRange(start, 0);
      if (roundPass?.visible) {
        roundPass.visible = false;
      }
    }
    return true;
  }

  endFrame(): void {
    for (const { source, start, count, roundPass, view } of this.suspended) {
      source.geometry.setDrawRange(start, count);
      if (roundPass) {
        roundPass.visible = true;
      }
      view.square.visible = false;
      view.round.visible = false;
    }
    this.suspended = [];
  }

  dispose(): void {
    if (this.settleTimer !== null) {
      clearTimeout(this.settleTimer);
      this.settleTimer = null;
    }
    this.retain(new Set());
  }

  /** Visible, unindexed point clouds: an index of every k-th vertex fits those. */
  private thinnable(): THREE.Points[] {
    return this.host.meshes.filter(
      (mesh): mesh is THREE.Points =>
        mesh instanceof THREE.Points &&
        mesh.visible &&
        mesh.material instanceof THREE.PointsMaterial &&
        !mesh.geometry.index &&
        mesh.geometry.getAttribute('position') instanceof THREE.BufferAttribute
    );
  }

  private viewFor(source: THREE.Points, stride: number, vertexCount: number): ThinnedView {
    let view = this.views.get(source);
    if (view && (view.stride !== stride || view.vertexCount !== vertexCount)) {
      this.release(source, view);
      view = undefined;
    }
    if (!view) {
      const geometry = new THREE.BufferGeometry();
      const index = new Uint32Array(Math.ceil(vertexCount / stride));
      for (let i = 0; i < index.length; i++) {
        index[i] = i * stride;
      }
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
      const make = (name: string) => {
        const points = new THREE.Points(geometry, source.material);
        points.name = name;
        points.visible = false;
        // Picking reads the cloud itself, never its stand-ins.
        points.raycast = () => {};
        source.add(points);
        return points;
      };
      view = {
        stride,
        vertexCount,
        geometry,
        square: make('motion-detail-square'),
        round: make('motion-detail-round'),
      };
      this.views.set(source, view);
    }
    return view;
  }

  private retain(sources: Set<THREE.Points>): void {
    for (const [source, view] of this.views) {
      if (!sources.has(source)) {
        this.release(source, view);
      }
    }
  }

  private release(source: THREE.Points, view: ThinnedView): void {
    source.remove(view.square, view.round);
    // The attributes' GL buffers belong to the cloud; only the index is ours.
    for (const name of Object.keys(view.geometry.attributes)) {
      view.geometry.deleteAttribute(name);
    }
    view.geometry.dispose();
    this.views.delete(source);
  }
}

/** Points the geometry draws: its draw range, which defaults to "everything". */
function drawnPoints(geometry: THREE.BufferGeometry): number {
  const { start, count } = geometry.drawRange;
  return Math.max(0, Math.min(geometry.getAttribute('position').count - start, count));
}

/** Point `target` at the source's attribute objects and bounds; no data is copied. */
function shareAttributes(target: THREE.BufferGeometry, source: THREE.BufferGeometry): void {
  for (const name of Object.keys(source.attributes)) {
    if (target.attributes[name] !== source.attributes[name]) {
      target.setAttribute(name, source.attributes[name]);
    }
  }
  for (const name of Object.keys(target.attributes)) {
    if (!(name in source.attributes)) {
      target.deleteAttribute(name);
    }
  }
  target.boundingSphere = source.boundingSphere;
  target.boundingBox = source.boundingBox;
}
