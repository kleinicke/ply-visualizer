/**
 * Eye Dome Lighting (EDL) Post-Processing Pass for Three.js
 *
 * Adapted from the EDL shader code by Christian Boucheny used in
 * CloudCompare and Potree. EDL is a non-photorealistic shading technique
 * that enhances depth perception by darkening silhouettes and depth
 * discontinuities.
 *
 * Usage:
 *   const edlPass = new EDLPass(scene, camera, width, height);
 *   composer.addPass(edlPass);
 *   edlPass.enabled = true;  // toggle on/off
 *   edlPass.edlStrength = 1.0;
 *   edlPass.edlRadius = 1.0;
 */

import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/** 8-direction neighbor kernel for depth sampling */
const NEIGHBOR_OFFSETS: [number, number][] = [
  [0, 1], // N
  [1, 1], // NE
  [1, 0], // E
  [1, -1], // SE
  [0, -1], // S
  [-1, -1], // SW
  [-1, 0], // W
  [-1, 1], // NW
];

const EDLVertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const EDLFragmentShader = /* glsl */ `
// Eye Dome Lighting fragment shader
// Adapted from Christian Boucheny's EDL implementation (CloudCompare/Potree)

uniform sampler2D tDiffuse;     // Color buffer from scene render
uniform sampler2D tDepth;       // Depth buffer from scene render
uniform sampler2D tEdlDepth;    // Visible depth of Auto-mode eligible point clouds
uniform bool selective;
uniform bool reversedDepth;
uniform float screenWidth;
uniform float screenHeight;
uniform float edlStrength;
uniform float radius;
uniform float cameraNear;
uniform float cameraFar;
uniform float responseScale;
uniform float emptyPixelBoost;
uniform float secondRingWeight;

// 8-direction neighbor offsets
uniform vec2 neighbours[8];

varying vec2 vUv;

/**
 * Linearize depth from the depth buffer.
 * The hardware depth buffer uses a hyperbolic distribution;
 * we recover camera-space distance for meaningful comparisons.
 */
float getLinearDepth(vec2 coord) {
  float fragDepth = texture2D(tDepth, coord).r;
  // If depth is essentially at the far plane, treat as "no geometry"
  if (reversedDepth) {
    if (fragDepth <= 0.0) return 0.0;
    return cameraNear / (fragDepth + (1.0 - fragDepth) * (cameraNear / cameraFar));
  }
  if (fragDepth >= 1.0) return 0.0;
  // Convert hyperbolic depth to linear
  float viewZ = (cameraNear * cameraFar) / (cameraFar - fragDepth * (cameraFar - cameraNear));
  return viewZ;
}

/**
 * Compute the EDL response for a pixel.
 * Compares the log2-depth of the current pixel against its neighbors.
 * Large depth differences indicate edges/silhouettes and produce a high response.
 */
float edlResponse(float depth) {
  vec2 texelSize = radius / vec2(screenWidth, screenHeight);

  float sum = 0.0;
  float secondRingSum = 0.0;

  for (int i = 0; i < 8; i++) {
    vec2 baseOffset = texelSize * neighbours[i];
    vec2 neighbourCoord = vUv + baseOffset;
    float neighbourDepth = getLinearDepth(neighbourCoord);

    if (neighbourDepth > 0.0) {
      if (depth <= 0.0) {
        // Current pixel has no geometry but neighbor does — strong edge
        sum += emptyPixelBoost;
      } else {
        // Compare log2 depths for scale-invariant edge detection
        sum += max(0.0, log2(depth) - log2(neighbourDepth));
      }
    }

    if (secondRingWeight > 0.0) {
      vec2 secondRingCoord = vUv + baseOffset * 2.0;
      float secondRingDepth = getLinearDepth(secondRingCoord);
      if (secondRingDepth > 0.0) {
        if (depth <= 0.0) {
          secondRingSum += emptyPixelBoost;
        } else {
          secondRingSum += max(0.0, log2(depth) - log2(secondRingDepth));
        }
      }
    }
  }

  float base = sum / 8.0;
  if (secondRingWeight > 0.0) {
    float ring2 = secondRingSum / 8.0;
    // Multi-scale response with normalization to avoid globally darker output.
    return (base + ring2 * secondRingWeight) / (1.0 + secondRingWeight);
  }
  return base;
}

void main() {
  vec4 color = texture2D(tDiffuse, vUv);
  float rawDepth = texture2D(tDepth, vUv).r;
  float depth = getLinearDepth(vUv);
  float shade = 1.0;

  if (depth > 0.0) {
    bool shadePixel = true;
    if (selective) {
      float edlDepth = texture2D(tEdlDepth, vUv).r;
      // Both depth textures render the same scene and camera. The small epsilon
      // tolerates texture precision without allowing an eligible cloud hidden
      // behind a coloured cloud to darken the foreground pixel.
      shadePixel = reversedDepth
        ? edlDepth > 0.0 && abs(edlDepth - rawDepth) <= max(abs(edlDepth), abs(rawDepth)) * 0.000001
        : edlDepth < 1.0 && abs(edlDepth - rawDepth) <= 0.000001;
    }
    if (shadePixel) {
      float response = edlResponse(depth);
      // Exponential falloff produces natural-looking shadows.
      shade = exp(-response * responseScale * edlStrength);
    }
  }

  gl_FragColor = vec4(color.rgb * shade, color.a);
  // The scene's depth, so overlays drawn onto the screen after this pass
  // (gaussian splats) are still hidden behind closer geometry. They draw with
  // the standard depth convention, so a reversed depth is turned back.
  gl_FragDepth = reversedDepth ? 1.0 - rawDepth : rawDepth;
  // The scene render target is linear and deliberately bypasses the renderer's
  // output transform. Apply the same tone mapping and display colour conversion
  // here that a direct renderer.render() performs. Without these chunks, even
  // pixels excluded by Auto changed colour merely by passing through EDL.
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface EDLPassOptions {
  strength?: number;
  radius?: number;
  secondRingWeight?: number;
}

/**
 * Eye Dome Lighting post-processing pass.
 *
 * Renders the scene to an off-screen target with depth, then applies
 * the EDL shader as a full-screen effect that darkens edges where
 * depth changes sharply.
 */
export class EDLPass extends Pass {
  /** Controls the intensity of edge darkening (0 = off, 5 = very strong) */
  public edlStrength: number;
  /** Controls the sampling radius in pixels (1 = tight, 5 = broad halos) */
  public edlRadius: number;
  /** Weight of the second-ring neighborhood in Advanced EDL mode. */
  public secondRingWeight: number;

  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private edlMaterial: THREE.ShaderMaterial;
  private fsQuad: FullScreenQuad;
  private renderTarget: THREE.WebGLRenderTarget;
  private edlDepthTarget: THREE.WebGLRenderTarget;
  private selective = false;
  private eligibleObjects = new Set<THREE.Object3D>();
  private overlayObjects: THREE.Object3D[] = [];
  private eligibleRoots = 0;
  private _width: number;
  private _height: number;

  constructor(
    scene: THREE.Scene,
    camera: THREE.Camera,
    width: number,
    height: number,
    options: EDLPassOptions = {}
  ) {
    super();

    this.scene = scene;
    this.camera = camera;
    this.edlStrength = options.strength ?? 1.0;
    this.edlRadius = options.radius ?? 1.4;
    this.secondRingWeight = options.secondRingWeight ?? 0.0;
    this._width = width;
    this._height = height;

    // Create render target with attached depth texture
    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.HalfFloatType,
    });
    // Attach a depth texture so we can read depth in the EDL shader
    this.renderTarget.depthTexture = new THREE.DepthTexture(width, height);
    this.renderTarget.depthTexture.type = THREE.FloatType;

    // Auto mode needs to know whether the frontmost pixel belongs to a
    // uniformly coloured point cloud. Rendering only those clouds into a
    // second depth texture preserves the full scene depth for edge detection
    // while giving the composite shader a precise per-pixel eligibility mask.
    this.edlDepthTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.UnsignedByteType,
    });
    this.edlDepthTarget.depthTexture = new THREE.DepthTexture(width, height);
    this.edlDepthTarget.depthTexture.type = THREE.FloatType;

    // Build uniform neighbor array
    const neighbourUniforms = NEIGHBOR_OFFSETS.map(([x, y]) => new THREE.Vector2(x, y));

    // Create the EDL shader material
    this.edlMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        tEdlDepth: { value: null },
        selective: { value: false },
        reversedDepth: { value: false },
        screenWidth: { value: width },
        screenHeight: { value: height },
        edlStrength: { value: this.edlStrength },
        radius: { value: this.edlRadius },
        responseScale: { value: 300.0 },
        emptyPixelBoost: { value: 100.0 },
        secondRingWeight: { value: this.secondRingWeight },
        cameraNear: { value: 0.001 },
        cameraFar: { value: 10000000 },
        neighbours: { value: neighbourUniforms },
      },
      vertexShader: EDLVertexShader,
      fragmentShader: EDLFragmentShader,
      // Writes the scene depth (gl_FragDepth) for the overlay draw; Always
      // so the quad itself is never rejected.
      depthWrite: true,
      depthTest: true,
      depthFunc: THREE.AlwaysDepth,
    });

    this.fsQuad = new FullScreenQuad(this.edlMaterial);
  }

  /**
   * Objects drawn straight onto the screen after the EDL composite instead of
   * into the linear scene target: Spark's gaussian splats. Spark writes
   * display (sRGB) colour and blends in that space, the way splats are
   * trained; through the linear target the composite encoded them a second
   * time, washing them out and bending their alpha falloff.
   */
  setOverlayObjects(objects: readonly THREE.Object3D[]): void {
    this.overlayObjects = objects.filter(object => object.visible);
  }

  /** Configure whether this frame shades all geometry or only these point clouds. */
  setEligibleObjects(objects: Iterable<THREE.Object3D> | null): void {
    this.selective = objects !== null;
    // A cloud draws its larger points through child objects (the round pass of
    // AdaptivePointRenderer); without them, Auto never shaded a zoomed-in cloud.
    this.eligibleObjects = new Set();
    this.eligibleRoots = 0;
    for (const object of objects ?? []) {
      this.eligibleRoots++;
      object.traverse(child => this.eligibleObjects.add(child));
    }
  }

  /** The target the scene is drawn into; programs compiled for it match EDL frames. */
  get sceneRenderTarget(): THREE.WebGLRenderTarget {
    return this.renderTarget;
  }

  /** Exposed for diagnostics and browser regressions without exposing the set itself. */
  get eligibleObjectCount(): number {
    return this.eligibleRoots;
  }

  get isSelective(): boolean {
    return this.selective;
  }

  /**
   * Render the EDL effect.
   * 1. Render the scene to our render target (capturing color + depth)
   * 2. Apply the EDL shader as a full-screen post-process
   */
  render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    _readBuffer: THREE.WebGLRenderTarget
    /*, deltaTime?: number, maskActive?: boolean */
  ): void {
    // Scope the convention to EDL's existing draws. Picking, WebGPU visibility,
    // and subsequent direct renders must see the original camera projection.
    const reverse = renderer.extensions.has('EXT_clip_control');
    const camera = this.camera as THREE.PerspectiveCamera & { _reversedDepth: boolean };
    const previousCameraDepth = camera.reversedDepth;
    const previousRendererDepth = renderer.state.buffers.depth.getReversed();
    this.edlMaterial.uniforms.reversedDepth.value = reverse;
    // Overlays need the screen (sRGB output) and the depth the composite
    // writes there; when this pass feeds another one, they stay in the scene.
    const overlays = this.renderToScreen ? this.overlayObjects : [];
    for (const object of overlays) {
      object.visible = false;
    }
    try {
      if (reverse !== previousRendererDepth) {
        renderer.state.buffers.depth.setReversed(reverse);
      }
      if (reverse !== previousCameraDepth) {
        camera._reversedDepth = reverse;
        camera.updateProjectionMatrix();
      }
      this.renderScene(renderer);
    } finally {
      for (const object of overlays) {
        object.visible = true;
      }
      if (camera.reversedDepth !== previousCameraDepth) {
        camera._reversedDepth = previousCameraDepth;
        camera.updateProjectionMatrix();
      }
      if (renderer.state.buffers.depth.getReversed() !== previousRendererDepth) {
        renderer.state.buffers.depth.setReversed(previousRendererDepth);
      }
    }
    // The composite and the overlays run with the standard depth convention:
    // in reversed mode three swaps depth functions (Always becomes Never),
    // and Spark projects splats itself the standard way, as on the direct
    // (non-EDL) path. The composite turns a reversed scene depth back.
    this.composite(renderer, writeBuffer);
    if (overlays.length) {
      this.renderOverlays(renderer, overlays);
    }
  }

  /** Draws only `overlays` onto the screen, over the composite, depth-tested. */
  private renderOverlays(renderer: THREE.WebGLRenderer, overlays: THREE.Object3D[]): void {
    const keep = new Set<THREE.Object3D>();
    for (const object of overlays) {
      object.traverse(child => keep.add(child));
    }
    const hidden: THREE.Object3D[] = [];
    this.scene.traverseVisible(object => {
      const renderable =
        object instanceof THREE.Points ||
        object instanceof THREE.Mesh ||
        object instanceof THREE.Line ||
        object instanceof THREE.Sprite;
      if (renderable && !keep.has(object)) {
        hidden.push(object);
      }
    });
    const background = this.scene.background;
    const autoClear = renderer.autoClear;
    for (const object of hidden) {
      object.visible = false;
    }
    this.scene.background = null;
    renderer.autoClear = false;
    try {
      renderer.setRenderTarget(null);
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.autoClear = autoClear;
      this.scene.background = background;
      for (const object of hidden) {
        object.visible = true;
      }
    }
  }

  private renderScene(renderer: THREE.WebGLRenderer): void {
    // Step 1: Render scene to our render target (captures color + depth)
    renderer.setRenderTarget(this.renderTarget);
    renderer.render(this.scene, this.camera);

    // The mask render only differs from the scene render when something
    // visible is ineligible. A lone uniform cloud is the common Auto case, and
    // drawing it twice cost ~45% of the frame.
    let selective = this.selective;
    if (selective) {
      const ineligible: THREE.Object3D[] = [];
      this.scene.traverseVisible(object => {
        const renderable =
          object instanceof THREE.Points ||
          object instanceof THREE.Mesh ||
          object instanceof THREE.Line ||
          object instanceof THREE.Sprite;
        if (renderable && !this.eligibleObjects.has(object)) {
          ineligible.push(object);
        }
      });
      selective = ineligible.length > 0;
      if (selective) {
        for (const object of ineligible) {
          object.visible = false;
        }
        try {
          renderer.setRenderTarget(this.edlDepthTarget);
          renderer.render(this.scene, this.camera);
        } finally {
          for (const object of ineligible) {
            object.visible = true;
          }
        }
      }
    }
    this.selectiveThisFrame = selective;
  }

  private selectiveThisFrame = false;

  private composite(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget): void {
    const selective = this.selectiveThisFrame;
    // Step 2: Update EDL uniforms
    const cam = this.camera as THREE.PerspectiveCamera;
    this.edlMaterial.uniforms.tDiffuse.value = this.renderTarget.texture;
    this.edlMaterial.uniforms.tDepth.value = this.renderTarget.depthTexture;
    this.edlMaterial.uniforms.tEdlDepth.value = this.edlDepthTarget.depthTexture;
    this.edlMaterial.uniforms.selective.value = selective;
    this.edlMaterial.uniforms.edlStrength.value = this.edlStrength;
    this.edlMaterial.uniforms.radius.value = this.edlRadius;
    this.edlMaterial.uniforms.responseScale.value = 300.0;
    this.edlMaterial.uniforms.emptyPixelBoost.value = 100.0;
    this.edlMaterial.uniforms.secondRingWeight.value = this.secondRingWeight;
    this.edlMaterial.uniforms.screenWidth.value = this._width;
    this.edlMaterial.uniforms.screenHeight.value = this._height;

    if (cam.near !== undefined) {
      this.edlMaterial.uniforms.cameraNear.value = cam.near;
    }
    if (cam.far !== undefined) {
      this.edlMaterial.uniforms.cameraFar.value = cam.far;
    }

    // Step 3: Render the full-screen quad with EDL shader
    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
    }
    this.fsQuad.render(renderer);
  }

  /**
   * Update the render target size (call on window resize).
   */
  setSize(width: number, height: number): void {
    this._width = width;
    this._height = height;
    this.renderTarget.setSize(width, height);
    this.edlDepthTarget.setSize(width, height);
  }

  /**
   * Clean up GPU resources.
   */
  dispose(): void {
    this.renderTarget.dispose();
    this.edlDepthTarget.dispose();
    this.edlMaterial.dispose();
    this.fsQuad.dispose();
  }
}
