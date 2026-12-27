import * as THREE from 'three';

/**
 * A place the scene is drawn into, with the depth convention it is drawn
 * under. Programs are keyed on both, so precompiles go through it as well.
 */
export interface SceneDraw {
  /** Null for the canvas. */
  readonly sceneRenderTarget: THREE.WebGLRenderTarget | null;
  asScene(renderer: THREE.WebGLRenderer, draw: () => void): void;
}

/**
 * Run `draw` with reversed depth where the browser offers it. Scoped to one
 * draw: picking, WebGPU visibility and later direct renders must see the
 * original camera projection. `draw` is told whether depth is reversed.
 */
export function withReversedDepth(
  renderer: THREE.WebGLRenderer,
  sceneCamera: THREE.Camera,
  draw: (reversed: boolean) => void
): void {
  const reverse = supportsReversedDepth(renderer);
  const camera = sceneCamera as THREE.PerspectiveCamera & { _reversedDepth: boolean };
  const depth = renderer.state.buffers.depth;
  const previousCameraDepth = camera.reversedDepth;
  const previousRendererDepth = depth.getReversed();
  try {
    if (reverse !== previousRendererDepth) {
      depth.setReversed(reverse);
    }
    if (reverse !== previousCameraDepth) {
      camera._reversedDepth = reverse;
      camera.updateProjectionMatrix();
    }
    draw(reverse);
  } finally {
    if (camera.reversedDepth !== previousCameraDepth) {
      camera._reversedDepth = previousCameraDepth;
      camera.updateProjectionMatrix();
    }
    if (depth.getReversed() !== previousRendererDepth) {
      depth.setReversed(previousRendererDepth);
    }
  }
}

function supportsReversedDepth(renderer: THREE.WebGLRenderer): boolean {
  return renderer.extensions.has('EXT_clip_control');
}

/**
 * Draws the scene with a depth buffer that keeps its precision at a distance.
 *
 * The canvas has a 24-bit integer depth buffer, and the clip range is fixed at
 * 0.001 to 10,000,000 so nothing is ever cut off. Together they tell points at
 * 100 units apart only when they differ by about 0.6, at 1,000 units by about
 * 60; closer ones showed in file order, and which ones did changed as the
 * camera moved. Reversed depth in a float buffer resolves about one part in
 * ten million at every distance, but a canvas cannot have a float depth
 * buffer. So the scene is drawn into a target of the canvas's size and colour
 * format, and the finished pixels are copied over unchanged.
 */
export class SceneDepthPass implements SceneDraw {
  private target: THREE.WebGLRenderTarget | null = null;
  private readonly size = new THREE.Vector2();

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera
  ) {}

  /**
   * Without reversed depth a float buffer gains nothing. An antialiased canvas
   * cannot be copied into, and a scissored one is drawn in parts.
   */
  private get available(): boolean {
    return (
      supportsReversedDepth(this.renderer) &&
      !this.renderer.getContext().getContextAttributes()?.antialias &&
      !this.renderer.getScissorTest()
    );
  }

  get sceneRenderTarget(): THREE.WebGLRenderTarget | null {
    return this.available ? this.sizedTarget() : null;
  }

  asScene(renderer: THREE.WebGLRenderer, draw: () => void): void {
    if (this.available) {
      withReversedDepth(renderer, this.camera, draw);
    } else {
      draw();
    }
  }

  render(): void {
    const { renderer, scene, camera } = this;
    const target = this.sceneRenderTarget;
    if (!target) {
      renderer.render(scene, camera);
      return;
    }
    try {
      renderer.setRenderTarget(target);
      this.asScene(renderer, () => renderer.render(scene, camera));
      this.copyToCanvas(target);
    } finally {
      renderer.setRenderTarget(null);
    }
  }

  dispose(): void {
    this.target?.dispose();
    this.target = null;
  }

  private sizedTarget(): THREE.WebGLRenderTarget {
    const { x: width, y: height } = this.renderer.getDrawingBufferSize(this.size);
    if (!this.target) {
      this.target = new THREE.WebGLRenderTarget(width, height, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        generateMipmaps: false,
        stencilBuffer: false,
        colorSpace: this.renderer.outputColorSpace as THREE.ColorSpace,
        internalFormat: 'RGBA8',
        depthTexture: new THREE.DepthTexture(width, height, THREE.FloatType),
      });
      // Three's XR flag makes shaders encode colour (sRGB, tone mapping) as
      // they do for the canvas, so blending gives the same bytes too.
      (this.target as THREE.WebGLRenderTarget & { isXRRenderTarget: boolean }).isXRRenderTarget =
        true;
    }
    this.target.setSize(width, height);
    return this.target;
  }

  private copyToCanvas(target: THREE.WebGLRenderTarget): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const { state } = this.renderer;
    const { width, height } = target;
    // Binds the canvas for drawing and applies its (disabled) scissor.
    this.renderer.setRenderTarget(null);
    const framebuffer = (
      this.renderer.properties.get(target) as { __webglFramebuffer?: WebGLFramebuffer }
    ).__webglFramebuffer;
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer ?? null);
    // The depth is not needed again; tile-based GPUs then skip storing it.
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }
}
