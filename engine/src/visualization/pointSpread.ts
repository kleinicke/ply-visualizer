import * as THREE from 'three';
import type { SceneDraw } from '../rendering/sceneDepth';
import { denseCore, lowerBound, type DenseCore, type PointPlaces } from './denseCore';

/**
 * Exact spreading of a dense, zoomed-out point cloud over the GPU's tiles.
 *
 * When a multi-million-point cloud shrinks to a few hundred pixels, almost
 * every fragment lands in one or two screen tiles. The GPU shades and
 * depth-tests fragments of the same tile in order, so the draw is bound by a
 * handful of tile processors while the rest idle: on an M1 Pro an 8M-point
 * cloud took ~3x longer at a distant overview than filling the screen.
 *
 * The cloud's draw range is split into contiguous chunks, and chunk `i` is
 * drawn into its own slot of an offscreen atlas by shifting the viewport an
 * integer number of pixels, so the chunks occupy different tiles and run in
 * parallel. A composite pass then reproduces the ordinary depth test per
 * pixel: nearest depth wins, and on equal depth the later chunk wins, which is
 * exactly `LessEqual` over the original draw order. Colour and depth are
 * copied bit for bit from the atlas, so nothing is resampled or decimated.
 *
 * The shift itself is exact only under a condition the planner enforces: the
 * GPU computes a window coordinate as a float, and translating by an integer
 * changes no rounding as long as every coordinate stays inside the same
 * power-of-two range ("binade", where the float spacing is constant). Slots
 * are therefore placed only inside the binade box that already contains the
 * cloud's footprint, on each axis that has room; an axis without room keeps
 * a zero offset, which is trivially exact. Offsets that leave the binade were
 * measured to change a few pixels per frame, and snapping in the shader was
 * never exact, which is why neither is used.
 *
 * A cloud rarely fits a binade box whole: a few stray points far from the rest
 * stretch its bounds over the screen. Such a cloud is split by pixel instead.
 * A rectangle over its dense part (denseCore.ts) is drawn spread as above,
 * keeping only the fragments inside the rectangle; every point that can touch
 * it stays inside the binade box, so those fragments are exact. The rest of
 * the picture comes from an ordinary, unshifted draw whose fragments inside
 * the rectangle are discarded, since the spread draw already holds those.
 * Each pixel is thus produced by exactly one of the two draws, from the same
 * fragments the single draw would have put there. When the rectangle holds
 * the whole dense part, the ordinary draw needs only the stray points;
 * otherwise (the dense part crosses a power of two and is cut there) it runs
 * every point and skips those that lie safely inside the rectangle.
 */

/** Chunks per cloud: past 16, the M1 Pro gained nothing measurable. */
const MAX_CHUNKS = 16;
/** Smaller chunks are not worth an extra draw and a texel fetch per pixel. */
const MIN_CHUNK_POINTS = 131_072;
/** Spreading pays only when many points share each covered pixel. */
const MIN_POINTS_PER_PIXEL = 16;
/** Tile edge slots are aligned to, so two slots never share a tile. */
const TILE = 32;
/**
 * Extra pixels around the projected bounds. The bounds come from doubles in
 * JavaScript and the GPU projects in floats; this absorbs that difference.
 */
const FOOTPRINT_MARGIN = 2;
/** Share of a cloud's points assumed to lie inside its dense box. */
const DENSE_SHARE = 0.9;
/**
 * A rectangle cut out of the dense part makes every vertex run twice, so it
 * needs denser pixels to win that back (measured on an M1
 * Pro with 8M points).
 */
const CUT_MIN_POINTS_PER_PIXEL = 48;
/**
 * Least share of the dense footprint a cut rectangle must keep: the rest
 * still draws contended, on top of the second run (at half, a 1x view went
 * from 13 to 26 ms; at 0.63 one went from 20 to 14 ms).
 */
const CUT_MIN_SHARE = 0.6;
/** Fewer slots than this do not win back the draw around the rectangle. */
const SPLIT_MIN_SLOTS = 4;
/** Frames an unused atlas survives before its GPU memory is released. */
const ATLAS_IDLE_FRAMES = 120;

export interface SpreadAxis {
  /** First covered pixel (inclusive). */
  lo: number;
  /** Last covered pixel (inclusive). */
  hi: number;
  /** Render-target extent along this axis. */
  size: number;
}

/**
 * Integer offsets that keep `[lo, hi]` inside its binade box, one per slot,
 * `step` apart. `[0]` when the axis has no room (or straddles a power of two).
 */
export function axisOffsets(axis: SpreadAxis, step: number): number[] {
  const { lo, hi, size } = axis;
  if (lo < 1 || hi < lo) {
    return [0];
  }
  const low = 2 ** Math.floor(Math.log2(lo));
  const high = Math.min(low * 2, size);
  if (hi >= high) {
    return [0];
  }
  const extent = hi - lo + 1;
  const count = Math.floor((high - low - extent) / step) + 1;
  if (count < 2) {
    return [0];
  }
  return Array.from({ length: count }, (_, index) => low + index * step - lo);
}

/**
 * Slot offsets for a footprint, or null when fewer than two fit. Slots sit on
 * tile-aligned steps; when there is room for well over `maxSlots`, the step is
 * doubled so neighbouring slots also land on non-adjacent tiles.
 */
export function planSlots(
  x: SpreadAxis,
  y: SpreadAxis,
  maxSlots: number
): [number, number][] | null {
  const tileStep = (axis: SpreadAxis) => Math.ceil((axis.hi - axis.lo + 1) / TILE) * TILE;
  const grid = (scale: number) => {
    const xs = axisOffsets(x, tileStep(x) * scale);
    const ys = axisOffsets(y, tileStep(y) * scale);
    return ys.flatMap(dy => xs.map(dx => [dx, dy] as [number, number]));
  };
  let slots = grid(1);
  const sparse = grid(2);
  if (sparse.length >= maxSlots) {
    slots = sparse;
  }
  if (slots.length < 2 || maxSlots < 2) {
    return null;
  }
  const count = Math.min(slots.length, maxSlots);
  // Even picks across the grid keep the chosen slots apart.
  return Array.from(
    { length: count },
    (_, index) => slots[Math.floor((index * slots.length) / count)]
  );
}

/**
 * The part of `[lo, hi]` whose points, `margin` pixels of point radius
 * included, stay inside one binade: the longest such piece, or null.
 */
export function binadeSegment(axis: SpreadAxis, margin: number): SpreadAxis | null {
  let best: SpreadAxis | null = null;
  for (let low = 1; low < axis.size; low *= 2) {
    const high = Math.min(low * 2, axis.size);
    const lo = Math.max(axis.lo, low + margin);
    const hi = Math.min(axis.hi, high - 1 - margin);
    if (hi >= lo && (!best || hi - lo > best.hi - best.lo)) {
      best = { lo, hi, size: axis.size };
    }
  }
  return best;
}

export interface RectanglePlan {
  /** The rectangle drawn spread, in pixels (inclusive). */
  x: SpreadAxis;
  y: SpreadAxis;
  slots: [number, number][];
  /** The rectangle is smaller than the footprint it was planned for. */
  cut: boolean;
}

/**
 * The rectangle of a dense footprint to draw spread, with its slots. Slots are
 * planned for the rectangle grown by `margin`, which holds every point able
 * to put a fragment inside it.
 *
 * An axis on which the footprint crosses a power of two has two options: keep
 * the whole extent and never shift along it (a zero offset is always exact),
 * or cut the extent to its longest piece inside one binade and shift that.
 * The plan with the most slots wins; a cut one only when it at least doubles
 * the slots of the best uncut plan, because it costs a second run over every
 * point. A cut must also keep at least `minCutShare` of the footprint's area.
 */
export function planRectangle(
  x: SpreadAxis,
  y: SpreadAxis,
  margin: number,
  maxSlots: number,
  minCutShare = 0
): RectanglePlan | null {
  const length = (axis: SpreadAxis) => axis.hi - axis.lo + 1;
  const grown = (axis: SpreadAxis) => ({
    lo: Math.max(0, axis.lo - margin),
    hi: Math.min(axis.size - 1, axis.hi + margin),
    size: axis.size,
  });
  const same = (a: SpreadAxis, b: SpreadAxis) => a.lo === b.lo && a.hi === b.hi;
  const cutX = binadeSegment(x, margin);
  const cutY = binadeSegment(y, margin);
  let whole: RectanglePlan | null = null;
  let cut: RectanglePlan | null = null;
  for (const planX of [x, cutX]) {
    for (const planY of [y, cutY]) {
      if (!planX || !planY) {
        continue;
      }
      const slots = planSlots(grown(planX), grown(planY), maxSlots);
      if (!slots) {
        continue;
      }
      const isCut = !same(planX, x) || !same(planY, y);
      if (isCut && length(planX) * length(planY) < length(x) * length(y) * minCutShare) {
        continue;
      }
      const plan = { x: planX, y: planY, slots, cut: isCut };
      const best = isCut ? cut : whole;
      if (!best || slots.length > best.slots.length) {
        if (isCut) {
          cut = plan;
        } else {
          whole = plan;
        }
      }
    }
  }
  if (cut && (!whole || cut.slots.length >= whole.slots.length * 2)) {
    return cut;
  }
  return whole;
}

interface Atlas {
  target: THREE.WebGLRenderTarget;
  lastUsed: number;
}

interface SpreadSource {
  /** Largest on-screen point size, or null when this cloud must draw normally. */
  maxPixels: number | null;
  proxies: THREE.Points[];
  scenes: THREE.Scene[];
  /** The draw range hidden while the composite stands in for the draw. */
  hiddenCount: number | null;
  previousBefore: THREE.Object3D['onBeforeRender'];
  previousAfter: THREE.Object3D['onAfterRender'];
  /** The ordinary draw around the spread rectangle; built on first use. */
  hole: HoleDraw | null;
}

interface HoleDraw {
  material: THREE.PointsMaterial;
  /** The source material this one was cloned from, and its version when synced. */
  from: THREE.PointsMaterial;
  fromVersion: number;
  points: THREE.Points;
  scene: THREE.Scene;
  uniforms: {
    uSpreadHole: { value: THREE.Vector4 };
    uSpreadInner: { value: THREE.Vector4 };
    uSpreadSize: { value: THREE.Vector2 };
  };
}

const COMPOSITE_VERTEX = /* glsl */ `
uniform vec4 uRect;
void main() {
  gl_Position = vec4(mix(uRect.xy, uRect.zw, uv), 0.0, 1.0);
}
`;

const COMPOSITE_FRAGMENT = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform ivec2 uOffsets[${MAX_CHUNKS}];
uniform int uCount;
uniform bool uReversed;
void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  float best = uReversed ? -1.0 : 2.0;
  vec4 colour = vec4(0.0);
  bool found = false;
  for (int i = 0; i < ${MAX_CHUNKS}; i++) {
    if (i >= uCount) {
      break;
    }
    ivec2 texel = pixel + uOffsets[i];
    vec4 texelColour = texelFetch(tColor, texel, 0);
    // Opaque point materials always write alpha 1; the clear is alpha 0.
    if (texelColour.a == 0.0) {
      continue;
    }
    float depth = texelFetch(tDepth, texel, 0).r;
    // Later chunks were drawn later: on a tie they win, as LessEqual does.
    if (uReversed ? depth >= best : depth <= best) {
      best = depth;
      colour = texelColour;
      found = true;
    }
  }
  if (!found) {
    discard;
  }
  gl_FragColor = colour;
  gl_FragDepth = best;
}
`;

const scratchMatrix = new THREE.Matrix4();
const scratchCorner = new THREE.Vector4();
const scratchViewport = new THREE.Vector4();
const scratchSize = new THREE.Vector2();
const scratchClear = new THREE.Color();

/**
 * Stands in for the draw of qualifying clouds during the viewer's main render.
 *
 * Each cloud gets an `onBeforeRender` hook, so the substitute runs at the
 * cloud's place in three's draw order, into whatever target is being drawn
 * (the canvas, or EDL's float targets), with that frame's camera. Nested
 * `renderer.render` calls draw the chunks and the composite; three supports
 * this (its Reflector does the same).
 */
export class PointSpreadPass {
  /** Set only around the viewer's main render; picking and captures draw normally. */
  active = false;
  /** Off draws every cloud the ordinary way; used to compare the two in tests. */
  enabled = true;
  /** Chunks drawn by the latest spread draw, 0 when none ran (diagnostics, tests). */
  lastChunks = 0;
  /** Whether the latest spread draw covered only the cloud's dense rectangle. */
  lastSplit = false;
  /** Diagnostic: estimated points per pixel of the last spread rectangle. */
  lastDensity = 0;
  /** Diagnostic: the last split cut its rectangle out of the dense part. */
  lastCut = false;
  /** Restricts the plans considered, to compare them in benchmarks and tests. */
  planMode: 'auto' | 'whole' | 'split' = 'auto';
  private frame = 0;
  private nested = false;
  private readonly sources = new Map<THREE.Points, SpreadSource>();
  private readonly atlases = new Map<string, Atlas>();
  private readonly compositeMaterial = new THREE.ShaderMaterial({
    vertexShader: COMPOSITE_VERTEX,
    fragmentShader: COMPOSITE_FRAGMENT,
    uniforms: {
      uRect: { value: new THREE.Vector4() },
      tColor: { value: null },
      tDepth: { value: null },
      uOffsets: { value: new Int32Array(MAX_CHUNKS * 2) },
      uCount: { value: 0 },
      uReversed: { value: false },
    },
    blending: THREE.NoBlending,
    depthTest: true,
    depthWrite: true,
    depthFunc: THREE.LessEqualDepth,
    toneMapped: false,
  });
  private readonly compositeScene = new THREE.Scene();
  private readonly compositeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /** `requestRender` is asked for a frame once a cloud's dense core is known. */
  constructor(
    private readonly requestRender: () => void = () => {},
    /** Which point the GPU's buffers hold at each place, if not the array's (`PointOrder`). */
    private readonly places: (position: THREE.BufferAttribute) => PointPlaces | null = () => null
  ) {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMaterial);
    quad.frustumCulled = false;
    this.compositeScene.add(quad);
    this.compositeScene.matrixWorldAutoUpdate = false;
  }

  /** Begin a frame: count it and retire atlases nobody drew into lately. */
  beginFrame(): void {
    this.frame++;
    this.lastChunks = 0;
    this.lastSplit = false;
    this.lastCut = false;
    for (const [key, atlas] of this.atlases) {
      if (this.frame - atlas.lastUsed > ATLAS_IDLE_FRAMES) {
        atlas.target.dispose();
        this.atlases.delete(key);
      }
    }
  }

  /**
   * Declare a cloud for this frame. `maxPixels` is the largest point size it
   * can draw at; null keeps the cloud on its ordinary draw.
   */
  update(source: THREE.Points, maxPixels: number | null): void {
    let entry = this.sources.get(source);
    if (!entry) {
      if (maxPixels === null) {
        return;
      }
      entry = this.attach(source);
    }
    entry.maxPixels = Number.isFinite(maxPixels) ? maxPixels : null;
  }

  release(source: THREE.Points): void {
    const entry = this.sources.get(source);
    if (!entry) {
      return;
    }
    source.onBeforeRender = entry.previousBefore;
    source.onAfterRender = entry.previousAfter;
    for (const proxy of entry.proxies) {
      releaseSharedGeometry(proxy.geometry);
    }
    if (entry.hole) {
      releaseSharedGeometry(entry.hole.points.geometry, true);
      entry.hole.material.dispose();
    }
    this.sources.delete(source);
  }

  /** Clouds this pass is attached to, so the owner can release removed ones. */
  attached(): IterableIterator<THREE.Points> {
    return this.sources.keys();
  }

  dispose(): void {
    for (const source of [...this.sources.keys()]) {
      this.release(source);
    }
    for (const atlas of this.atlases.values()) {
      atlas.target.dispose();
    }
    this.atlases.clear();
    this.compositeMaterial.dispose();
    (this.compositeScene.children[0] as THREE.Mesh).geometry.dispose();
  }

  private attach(source: THREE.Points): SpreadSource {
    const entry: SpreadSource = {
      maxPixels: null,
      proxies: [],
      scenes: [],
      hiddenCount: null,
      previousBefore: source.onBeforeRender,
      previousAfter: source.onAfterRender,
      hole: null,
    };
    source.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
      entry.previousBefore.call(source, renderer, scene, camera, geometry, material, group);
      if (this.active && this.enabled && !this.nested && material === source.material && !group) {
        if (this.drawSpread(source, entry, renderer, scene, camera)) {
          entry.hiddenCount = source.geometry.drawRange.count;
          source.geometry.drawRange.count = 0;
        }
      }
    };
    source.onAfterRender = (renderer, scene, camera, geometry, material, group) => {
      if (entry.hiddenCount !== null) {
        source.geometry.drawRange.count = entry.hiddenCount;
        entry.hiddenCount = null;
      }
      entry.previousAfter.call(source, renderer, scene, camera, geometry, material, group);
    };
    this.sources.set(source, entry);
    return entry;
  }

  private drawSpread(
    source: THREE.Points,
    entry: SpreadSource,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera
  ): boolean {
    const material = source.material as THREE.PointsMaterial;
    const maxPixels = entry.maxPixels;
    if (maxPixels === null || !qualifies(source, material)) {
      return false;
    }
    const target = renderer.getRenderTarget();
    if (target && !plainTarget(target)) {
      return false;
    }
    if (!target && renderer.getContext().getContextAttributes()?.antialias) {
      return false;
    }
    const [width, height] = target
      ? [target.width, target.height]
      : renderer.getDrawingBufferSize(scratchSize).toArray();
    renderer.getCurrentViewport(scratchViewport);
    if (
      scratchViewport.x !== 0 ||
      scratchViewport.y !== 0 ||
      scratchViewport.z !== width ||
      scratchViewport.w !== height ||
      (target ? target.scissorTest : renderer.getScissorTest())
    ) {
      return false;
    }

    const geometry = source.geometry;
    const total = geometry.index ? geometry.index.count : geometry.getAttribute('position').count;
    const start = Math.max(0, geometry.drawRange.start);
    const end = Math.min(total, start + geometry.drawRange.count);
    const points = end - start;
    const maxSlots = Math.min(MAX_CHUNKS, Math.floor(points / MIN_CHUNK_POINTS));
    if (maxSlots < 2) {
      return false;
    }
    const margin = Math.ceil(maxPixels / 2) + FOOTPRINT_MARGIN;
    const mode = this.planMode;
    const whole =
      mode === 'split' ? null : planWhole(source, camera, width, height, margin, points, maxSlots);
    const core =
      mode === 'whole' || (whole && whole.slots.length >= maxSlots)
        ? null
        : this.core(geometry, start, end);
    const split = core && planSplit(core, source, camera, width, height, margin, points, maxSlots);
    // The split adds a draw around the rectangle, so it must spread much
    // further than the whole cloud would to pay for it.
    const plan = split && (!whole || split.slots.length >= whole.slots.length * 3) ? split : whole;
    if (!plan) {
      return false;
    }
    const { x, y, slots, rest } = plan;

    const atlas = this.atlas(renderer, target, width, height);
    this.ensureProxies(source, entry, slots.length, scene);
    this.nested = true;
    const previousTarget = target;
    const previousFace = renderer.getActiveCubeFace();
    const previousMip = renderer.getActiveMipmapLevel();
    const autoClear = renderer.autoClear;
    const autoReset = renderer.info.autoReset;
    const shadows = renderer.shadowMap.enabled;
    renderer.getClearColor(scratchClear);
    const clearAlpha = renderer.getClearAlpha();
    try {
      renderer.autoClear = false;
      renderer.info.autoReset = false;
      renderer.shadowMap.enabled = false;

      atlas.scissorTest = false;
      atlas.viewport.set(0, 0, width, height);
      renderer.setRenderTarget(atlas);
      renderer.setClearColor(0x000000, 0);
      // Clearing the whole target lets a tiler skip loading old contents.
      renderer.clear(true, true, false);

      atlas.scissorTest = true;
      for (let index = 0; index < slots.length; index++) {
        const [dx, dy] = slots[index];
        const proxy = entry.proxies[index];
        proxy.material = material;
        proxy.matrixWorld.copy(source.matrixWorld);
        proxy.layers.mask = source.layers.mask;
        proxy.renderOrder = source.renderOrder;
        const from = start + Math.floor((index * points) / slots.length);
        const to = start + Math.floor(((index + 1) * points) / slots.length);
        proxy.geometry.setDrawRange(from, to - from);
        shareChunkAttributes(proxy.geometry, geometry);
        const proxyScene = entry.scenes[index];
        proxyScene.fog = scene.fog;
        atlas.viewport.set(dx, dy, width, height);
        atlas.scissor.set(x.lo + dx, y.lo + dy, x.hi - x.lo + 1, y.hi - y.lo + 1);
        renderer.setRenderTarget(atlas);
        renderer.render(proxyScene, camera);
      }
      atlas.scissorTest = false;
      atlas.viewport.set(0, 0, width, height);

      if (rest) {
        // Everything outside the rectangle, drawn the ordinary way.
        const hole = this.holeDraw(source, entry, material);
        hole.uniforms.uSpreadHole.value.set(x.lo, y.lo, x.hi + 1, y.hi + 1);
        hole.uniforms.uSpreadSize.value.set(width, height);
        if (rest === 'all') {
          // Points this far inside the rectangle have every fragment in it.
          hole.uniforms.uSpreadInner.value.set(
            x.lo + margin,
            y.lo + margin,
            x.hi + 1 - margin,
            y.hi + 1 - margin
          );
          shareChunkAttributes(hole.points.geometry, geometry);
          hole.points.geometry.setDrawRange(start, points);
        } else {
          hole.uniforms.uSpreadInner.value.set(0, 0, 0, 0);
          shareChunkAttributes(hole.points.geometry, geometry, rest);
          const first = lowerBound(rest.array, start);
          hole.points.geometry.setDrawRange(first, lowerBound(rest.array, end) - first);
        }
        hole.points.matrixWorld.copy(source.matrixWorld);
        hole.points.layers.mask = source.layers.mask;
        hole.scene.fog = scene.fog;
        renderer.setRenderTarget(previousTarget, previousFace, previousMip);
        renderer.render(hole.scene, camera);
      }

      const uniforms = this.compositeMaterial.uniforms;
      uniforms.tColor.value = atlas.texture;
      uniforms.tDepth.value = atlas.depthTexture;
      uniforms.uCount.value = slots.length;
      uniforms.uReversed.value = renderer.state.buffers.depth.getReversed();
      slots.forEach(([dx, dy], index) => uniforms.uOffsets.value.set([dx, dy], index * 2));
      uniforms.uRect.value.set(
        (x.lo / width) * 2 - 1,
        (y.lo / height) * 2 - 1,
        ((x.hi + 1) / width) * 2 - 1,
        ((y.hi + 1) / height) * 2 - 1
      );
      renderer.setRenderTarget(previousTarget, previousFace, previousMip);
      renderer.render(this.compositeScene, this.compositeCamera);
    } finally {
      renderer.setClearColor(scratchClear, clearAlpha);
      renderer.setRenderTarget(previousTarget, previousFace, previousMip);
      renderer.autoClear = autoClear;
      renderer.info.autoReset = autoReset;
      renderer.shadowMap.enabled = shadows;
      this.nested = false;
    }
    this.lastChunks = slots.length;
    this.lastSplit = rest !== null;
    this.lastDensity = plan.density;
    this.lastCut = rest === 'all';
    return true;
  }

  /**
   * The first spread draw of a cloud compiled two programs (the composite and
   * the draw around the rectangle) in the middle of a zoom-out or orbit. The
   * owner calls this in an idle moment after a cloud is added; it
   * starts those compiles for every target the spread can draw into (the
   * scene's own and EDL's, each under its depth convention). compile() draws
   * nothing, so the image is unchanged.
   */
  prewarm(
    renderer: THREE.WebGLRenderer,
    sources: readonly THREE.Points[],
    scene: THREE.Scene,
    camera: THREE.Camera,
    draws: readonly SceneDraw[]
  ): void {
    const programs = renderer.info.programs;
    const before = programs?.length ?? 0;
    for (const source of sources) {
      // Even at maximum zoom-out the spread needs at least two chunks.
      // Use the full buffer size, since a streamed draw range can grow.
      const geometry = source.geometry;
      const count = geometry.index?.count ?? geometry.getAttribute('position').count;
      if (count >= 2 * MIN_CHUNK_POINTS) {
        this.prewarmSource(renderer, source, scene, camera, draws);
      }
    }
    // An idle viewer may have no next frame to submit these links before
    // a depth edit disposes the programs. Chromium can then query a deleted
    // program. Submit once per batch without waiting for compilation.
    if (programs && programs.length > before) {
      renderer.getContext().flush();
    }
  }

  private prewarmSource(
    renderer: THREE.WebGLRenderer,
    source: THREE.Points,
    scene: THREE.Scene,
    camera: THREE.Camera,
    draws: readonly SceneDraw[]
  ): void {
    const material = source.material as THREE.PointsMaterial;
    if (!(material instanceof THREE.PointsMaterial) || !qualifies(source, material, false)) {
      return;
    }
    // Attached with no size: the hooks draw normally until the cloud spreads.
    const entry = this.sources.get(source) ?? this.attach(source);
    const hole = this.holeDraw(source, entry, material);
    shareChunkAttributes(hole.points.geometry, source.geometry);
    hole.scene.fog = scene.fog;
    const previous = renderer.getRenderTarget();
    const compile = (target: THREE.WebGLRenderTarget | null) => {
      renderer.setRenderTarget(target);
      // Its own scene, without the main scene's lights, as drawSpread renders it.
      renderer.compile(hole.scene, camera);
      renderer.compile(this.compositeScene, this.compositeCamera);
    };
    try {
      for (const draw of draws) {
        const target = draw.sceneRenderTarget;
        if (
          target ? plainTarget(target) : !renderer.getContext().getContextAttributes()?.antialias
        ) {
          draw.asScene(renderer, () => compile(target));
        }
      }
    } catch (error) {
      // Purely an optimisation: the first spread draw compiles them as before.
      console.warn('Point spread precompile failed:', error);
    } finally {
      renderer.setRenderTarget(previous);
    }
  }

  /**
   * The dense core of a cloud drawn whole and unindexed; null until it is
   * known, and for any other draw.
   */
  private core(geometry: THREE.BufferGeometry, start: number, end: number): DenseCore | null {
    const position = geometry.getAttribute('position');
    if (geometry.index || !(position instanceof THREE.BufferAttribute) || end <= start) {
      return null;
    }
    return denseCore(position, this.requestRender, this.places(position));
  }

  /** The draw around the rectangle, kept in step with the cloud's own material. */
  private holeDraw(
    source: THREE.Points,
    entry: SpreadSource,
    material: THREE.PointsMaterial
  ): HoleDraw {
    let hole = entry.hole;
    if (hole && hole.from !== material) {
      releaseSharedGeometry(hole.points.geometry, true);
      hole.material.dispose();
      hole = null;
    }
    if (!hole) {
      const uniforms = {
        uSpreadHole: { value: new THREE.Vector4() },
        uSpreadInner: { value: new THREE.Vector4() },
        uSpreadSize: { value: new THREE.Vector2() },
      };
      const clone = material.clone();
      clone.onBeforeCompile = (shader, renderer) => {
        // The cloud's own hooks first (colour decode, the size band), read at
        // compile time so a later change of them is picked up.
        material.onBeforeCompile.call(material, shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform vec4 uSpreadInner;\nuniform vec2 uSpreadSize;'
          )
          .replace(
            '#include <logdepthbuf_vertex>',
            `if (gl_Position.w > 0.0) {
  vec2 spreadWindow = (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uSpreadSize;
  if (all(greaterThan(spreadWindow, uSpreadInner.xy)) && all(lessThan(spreadWindow, uSpreadInner.zw))) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
}
#include <logdepthbuf_vertex>`
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec4 uSpreadHole;')
          .replace(
            /void\s+main\s*\(\s*\)\s*\{/,
            `void main() {
if (all(greaterThanEqual(gl_FragCoord.xy, uSpreadHole.xy)) && all(lessThan(gl_FragCoord.xy, uSpreadHole.zw))) discard;`
          );
      };
      clone.customProgramCacheKey = () => `${material.customProgramCacheKey()}|spread-hole`;
      const points = new THREE.Points(unsortedGeometry(), clone);
      points.name = 'point-spread-rest';
      points.frustumCulled = false;
      points.matrixAutoUpdate = false;
      points.matrixWorldAutoUpdate = false;
      const holeScene = new THREE.Scene();
      holeScene.matrixWorldAutoUpdate = false;
      holeScene.add(points);
      hole = {
        material: clone,
        from: material,
        fromVersion: material.version,
        points,
        scene: holeScene,
        uniforms,
      };
      entry.hole = hole;
    }
    if (syncPointsMaterial(hole.material, material) || hole.fromVersion !== material.version) {
      hole.fromVersion = material.version;
      hole.material.needsUpdate = true;
    }
    hole.points.renderOrder = source.renderOrder;
    return hole;
  }

  private ensureProxies(
    source: THREE.Points,
    entry: SpreadSource,
    count: number,
    scene: THREE.Scene
  ): void {
    while (entry.proxies.length < count) {
      const geometry = unsortedGeometry();
      const proxy = new THREE.Points(geometry, source.material);
      proxy.name = 'point-spread-chunk';
      proxy.frustumCulled = false;
      proxy.matrixAutoUpdate = false;
      proxy.matrixWorldAutoUpdate = false;
      const proxyScene = new THREE.Scene();
      proxyScene.matrixWorldAutoUpdate = false;
      proxyScene.fog = scene.fog;
      proxyScene.add(proxy);
      entry.proxies.push(proxy);
      entry.scenes.push(proxyScene);
    }
  }

  /**
   * An offscreen target that stores colour and depth exactly as the target
   * being drawn would: same size, texel type and depth precision. For the
   * canvas, and for SceneDepthPass's stand-in for it, three's XR flag makes it
   * encode colour for display (sRGB output and tone mapping) as it does for
   * the canvas, and the explicit RGBA8 format keeps that encoding from being
   * applied a second time on store.
   */
  private atlas(
    renderer: THREE.WebGLRenderer,
    target: THREE.WebGLRenderTarget | null,
    width: number,
    height: number
  ): THREE.WebGLRenderTarget {
    const colorType = target ? target.texture.type : THREE.UnsignedByteType;
    const depthType = target?.depthTexture?.type ?? THREE.UnsignedIntType;
    const colorSpace = target ? target.texture.colorSpace : renderer.outputColorSpace;
    const internalFormat = target ? target.texture.internalFormat : 'RGBA8';
    const encoded = !target || isDisplayEncoded(target);
    const key = `${width}x${height}|${colorType}|${depthType}|${colorSpace}|${internalFormat}|${encoded ? 'canvas' : 'rt'}`;
    let atlas = this.atlases.get(key);
    if (!atlas) {
      const created = new THREE.WebGLRenderTarget(width, height, {
        type: colorType,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        generateMipmaps: false,
        depthBuffer: true,
        stencilBuffer: false,
        colorSpace: (target ? colorSpace : renderer.outputColorSpace) as THREE.ColorSpace,
        internalFormat,
      });
      created.depthTexture = new THREE.DepthTexture(width, height, depthType);
      created.depthTexture.minFilter = THREE.NearestFilter;
      created.depthTexture.magFilter = THREE.NearestFilter;
      if (encoded) {
        (created as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget =
          true;
      }
      atlas = { target: created, lastUsed: this.frame };
      this.atlases.set(key, atlas);
    }
    atlas.lastUsed = this.frame;
    return atlas.target;
  }
}

interface SpreadPlan {
  x: SpreadAxis;
  y: SpreadAxis;
  slots: [number, number][];
  /**
   * What is drawn around the rectangle: nothing (it holds the whole cloud),
   * the stray points with these indices, or every point.
   */
  rest: THREE.BufferAttribute | 'all' | null;
  /** Points per pixel of the spread rectangle, estimated. */
  density: number;
}

/** The whole cloud inside one binade box: a single spread draw replaces it. */
function planWhole(
  source: THREE.Points,
  camera: THREE.Camera,
  width: number,
  height: number,
  margin: number,
  points: number,
  maxSlots: number
): SpreadPlan | null {
  const box =
    source.geometry.boundingBox ??
    (source.geometry.computeBoundingBox(), source.geometry.boundingBox);
  const footprint = box && projectFootprint(box, source, camera, width, height, margin);
  if (!footprint) {
    return null;
  }
  const [x, y] = footprint;
  const pixels = (x.hi - x.lo + 1) * (y.hi - y.lo + 1);
  if (points < pixels * MIN_POINTS_PER_PIXEL) {
    return null;
  }
  const slots = planSlots(x, y, maxSlots);
  return slots ? { x, y, slots, rest: null, density: points / pixels } : null;
}

/**
 * The cloud's dense part inside a binade box. The dense box's footprint holds
 * every fragment of every point in the box (a box projects inside its
 * corners), so a rectangle that keeps all of it leaves only the stray points
 * to draw around it.
 */
function planSplit(
  core: DenseCore,
  source: THREE.Points,
  camera: THREE.Camera,
  width: number,
  height: number,
  margin: number,
  points: number,
  maxSlots: number
): SpreadPlan | null {
  const footprint = projectFootprint(core.box, source, camera, width, height, margin);
  if (!footprint) {
    return null;
  }
  const area = (x: SpreadAxis, y: SpreadAxis) => (x.hi - x.lo + 1) * (y.hi - y.lo + 1);
  const plan = planRectangle(footprint[0], footprint[1], margin, maxSlots, CUT_MIN_SHARE);
  if (!plan) {
    return null;
  }
  if (plan.slots.length < SPLIT_MIN_SLOTS) {
    return null;
  }
  const pixels = area(plan.x, plan.y);
  const inside = points * DENSE_SHARE * (pixels / area(footprint[0], footprint[1]));
  if (plan.cut) {
    if (inside < pixels * CUT_MIN_POINTS_PER_PIXEL) {
      return null;
    }
    return { x: plan.x, y: plan.y, slots: plan.slots, rest: 'all', density: inside / pixels };
  }
  if (inside < pixels * MIN_POINTS_PER_PIXEL) {
    return null;
  }
  return { x: plan.x, y: plan.y, slots: plan.slots, rest: core.outliers, density: inside / pixels };
}

/**
 * Copy what a draw depends on from one point material to its stand-in.
 * Returns whether a change needs the stand-in's program rebuilt.
 */
function syncPointsMaterial(to: THREE.PointsMaterial, from: THREE.PointsMaterial): boolean {
  to.size = from.size;
  to.color.copy(from.color);
  to.opacity = from.opacity;
  to.map = from.map;
  to.alphaMap = from.alphaMap;
  to.alphaTest = from.alphaTest;
  let changed = false;
  for (const key of [
    'transparent',
    'blending',
    'depthTest',
    'depthWrite',
    'depthFunc',
    'colorWrite',
    'fog',
    'vertexColors',
    'sizeAttenuation',
    'toneMapped',
    'premultipliedAlpha',
    'dithering',
    'alphaHash',
    'alphaToCoverage',
  ] as const) {
    if (to[key] !== from[key]) {
      (to as unknown as Record<string, unknown>)[key] = from[key];
      changed = true;
    }
  }
  return changed;
}

/**
 * Detach a stand-in geometry from the attributes and GL buffers it borrowed.
 * An index it owns (`ownsIndex`) is released with it.
 */
function releaseSharedGeometry(geometry: THREE.BufferGeometry, ownsIndex = false): void {
  for (const name of Object.keys(geometry.attributes)) {
    geometry.deleteAttribute(name);
  }
  if (!ownsIndex) {
    geometry.setIndex(null);
  }
  geometry.dispose();
}

/**
 * Only a plain opaque draw can be reproduced by a nearest-depth merge:
 * blending, alpha tests, coverage tricks or a non-default depth test would
 * make the result depend on more than the winning fragment.
 */
function qualifies(source: THREE.Points, material: THREE.PointsMaterial, drawn = true): boolean {
  const colour = source.geometry.getAttribute('color');
  return (
    (material.visible || !drawn) &&
    !material.transparent &&
    material.opacity === 1 &&
    material.blending === THREE.NormalBlending &&
    material.depthTest &&
    material.depthWrite &&
    material.colorWrite &&
    material.depthFunc === THREE.LessEqualDepth &&
    !material.alphaToCoverage &&
    !material.alphaHash &&
    material.alphaTest === 0 &&
    !material.polygonOffset &&
    !material.stencilWrite &&
    !(material.clippingPlanes && material.clippingPlanes.length > 0) &&
    !(material.vertexColors && colour && colour.itemSize === 4) &&
    !Array.isArray(source.material)
  );
}

/** Three's shaders write display-encoded colour into such a target. */
function isDisplayEncoded(target: THREE.WebGLRenderTarget): boolean {
  return (
    (target as THREE.WebGLRenderTarget & { isXRRenderTarget?: boolean }).isXRRenderTarget === true
  );
}

function plainTarget(target: THREE.WebGLRenderTarget): boolean {
  return (
    !(target as THREE.WebGLRenderTarget & { isWebGLCubeRenderTarget?: boolean })
      .isWebGLCubeRenderTarget &&
    target.samples === 0 &&
    target.textures.length === 1 &&
    target.depthBuffer &&
    !target.stencilBuffer &&
    target.texture.format === THREE.RGBAFormat &&
    target.depth === 1
  );
}

/**
 * The pixels a box of the cloud covers on each axis, widened by `margin`
 * (half the largest point and a rounding allowance). Null when a box corner is
 * behind the camera or nothing lands on the target.
 */
function projectFootprint(
  box: THREE.Box3,
  source: THREE.Points,
  camera: THREE.Camera,
  width: number,
  height: number,
  margin: number
): [SpreadAxis, SpreadAxis] | null {
  if (box.isEmpty()) {
    return null;
  }
  scratchMatrix
    .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    .multiply(source.matrixWorld);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let corner = 0; corner < 8; corner++) {
    scratchCorner
      .set(
        corner & 1 ? box.max.x : box.min.x,
        corner & 2 ? box.max.y : box.min.y,
        corner & 4 ? box.max.z : box.min.z,
        1
      )
      .applyMatrix4(scratchMatrix);
    if (!(scratchCorner.w > 0)) {
      return null;
    }
    const px = (scratchCorner.x / scratchCorner.w + 1) * 0.5 * width;
    const py = (scratchCorner.y / scratchCorner.w + 1) * 0.5 * height;
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
  }
  const x = {
    lo: Math.max(0, Math.floor(minX) - margin),
    hi: Math.min(width - 1, Math.floor(maxX) + margin),
    size: width,
  };
  const y = {
    lo: Math.max(0, Math.floor(minY) - margin),
    hi: Math.min(height - 1, Math.floor(maxY) + margin),
    size: height,
  };
  if (!Number.isFinite(x.lo + x.hi + y.lo + y.hi) || x.hi < x.lo || y.hi < y.lo) {
    return null;
  }
  return [x, y];
}

/**
 * A geometry for a draw that is alone in its scene. three sorts a scene's
 * objects by their bounding sphere and computes a missing one from every
 * position: ~100 ms per proxy on a 7M-point cloud, paid on the first spread
 * draw. Nothing is sorted against it, so an empty sphere stands in.
 */
function unsortedGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.boundingSphere = new THREE.Sphere();
  return geometry;
}

/** Point `target` at the source's attribute objects (and `index`); no data is copied. */
function shareChunkAttributes(
  target: THREE.BufferGeometry,
  source: THREE.BufferGeometry,
  index: THREE.BufferAttribute | null = source.index
): void {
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
  if (target.index !== index) {
    target.setIndex(index);
  }
}
