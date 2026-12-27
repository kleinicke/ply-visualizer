import * as THREE from 'three';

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

  constructor() {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMaterial);
    quad.frustumCulled = false;
    this.compositeScene.add(quad);
    this.compositeScene.matrixWorldAutoUpdate = false;
  }

  /** Begin a frame: count it and retire atlases nobody drew into lately. */
  beginFrame(): void {
    this.frame++;
    this.lastChunks = 0;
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
      // The attributes and their GL buffers belong to the source.
      for (const name of Object.keys(proxy.geometry.attributes)) {
        proxy.geometry.deleteAttribute(name);
      }
      proxy.geometry.setIndex(null);
      proxy.geometry.dispose();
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

    const footprint = projectFootprint(source, camera, width, height, maxPixels);
    if (!footprint) {
      return false;
    }
    const [x, y] = footprint;
    const geometry = source.geometry;
    const total = geometry.index ? geometry.index.count : geometry.getAttribute('position').count;
    const start = Math.max(0, geometry.drawRange.start);
    const end = Math.min(total, start + geometry.drawRange.count);
    const points = end - start;
    const pixels = (x.hi - x.lo + 1) * (y.hi - y.lo + 1);
    if (points < pixels * MIN_POINTS_PER_PIXEL) {
      return false;
    }
    const slots = planSlots(x, y, Math.min(MAX_CHUNKS, Math.floor(points / MIN_CHUNK_POINTS)));
    if (!slots) {
      return false;
    }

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
    return true;
  }

  private ensureProxies(
    source: THREE.Points,
    entry: SpreadSource,
    count: number,
    scene: THREE.Scene
  ): void {
    while (entry.proxies.length < count) {
      const geometry = new THREE.BufferGeometry();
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
   * canvas, three's XR flag makes it encode colour for display (sRGB output
   * and tone mapping) as it does for the canvas, and the explicit RGBA8 format
   * keeps that encoding from being applied a second time on store.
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
    const key = `${width}x${height}|${colorType}|${depthType}|${colorSpace}|${internalFormat}|${target ? 'rt' : 'canvas'}`;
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
      if (!target) {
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

/**
 * Only a plain opaque draw can be reproduced by a nearest-depth merge:
 * blending, alpha tests, coverage tricks or a non-default depth test would
 * make the result depend on more than the winning fragment.
 */
function qualifies(source: THREE.Points, material: THREE.PointsMaterial): boolean {
  const colour = source.geometry.getAttribute('color');
  return (
    material.visible &&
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

function plainTarget(target: THREE.WebGLRenderTarget): boolean {
  return (
    !(target as THREE.WebGLRenderTarget & { isWebGLCubeRenderTarget?: boolean })
      .isWebGLCubeRenderTarget &&
    !(target as THREE.WebGLRenderTarget & { isXRRenderTarget?: boolean }).isXRRenderTarget &&
    target.samples === 0 &&
    target.textures.length === 1 &&
    target.depthBuffer &&
    !target.stencilBuffer &&
    target.texture.format === THREE.RGBAFormat &&
    target.depth === 1
  );
}

/**
 * The cloud's covered pixels on each axis, from its projected bounding box
 * widened by half the largest point and a rounding margin. Null when a box
 * corner is behind the camera or nothing lands on the target.
 */
function projectFootprint(
  source: THREE.Points,
  camera: THREE.Camera,
  width: number,
  height: number,
  maxPixels: number
): [SpreadAxis, SpreadAxis] | null {
  const geometry = source.geometry;
  if (!geometry.boundingBox) {
    geometry.computeBoundingBox();
  }
  const box = geometry.boundingBox;
  if (!box || box.isEmpty()) {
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
  const margin = Math.ceil(maxPixels / 2) + FOOTPRINT_MARGIN;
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

/** Point `target` at the source's attribute objects; no data is copied. */
function shareChunkAttributes(target: THREE.BufferGeometry, source: THREE.BufferGeometry): void {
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
  if (target.index !== source.index) {
    target.setIndex(source.index);
  }
}
