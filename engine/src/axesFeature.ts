import type { ViewerLifetime } from './utils/viewerLifetime';
import type { SceneDraw } from './rendering/sceneDepth';
import * as THREE from 'three';
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface AxesFeatureHost {
  lifetime: ViewerLifetime;
  navigation: import('./flyNavigation').FlyNavigation;
  controls: { target: THREE.Vector3; update(): void } & Partial<{
    addEventListener(event: string, handler: any): void;
  }>;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  axesPermanentlyVisible: boolean;
  axesGroup?: THREE.Group;
  requestRender(): void;
  updateAxesButtonState(): void;
  updateRotationOriginButtonState(): void;
  showUpVectorFeedback(upVector: THREE.Vector3): void;
  updateAxesForUpVector(upVector: THREE.Vector3): void;
  showUpVectorIndicator(upVector: THREE.Vector3): void;
}

export function setupAxesVisibility(host: AxesFeatureHost): () => void {
  // Track interaction state for axes visibility
  let axesHideTimeout: ReturnType<typeof setTimeout> | null = null;

  const showAxes = () => {
    const axesGroup = host.axesGroup;
    const axesPermanentlyVisible = (host as any).axesPermanentlyVisible;

    if (axesGroup && !axesPermanentlyVisible) {
      axesGroup.visible = true;

      if (axesHideTimeout) {
        clearTimeout(axesHideTimeout);
        axesHideTimeout = null;
      }
    }
  };

  const hideAxesAfterDelay = () => {
    if (axesHideTimeout) {
      clearTimeout(axesHideTimeout);
    }

    axesHideTimeout = setTimeout(() => {
      const axesGroup = host.axesGroup;
      const axesPermanentlyVisible = (host as any).axesPermanentlyVisible;

      if (axesGroup && !axesPermanentlyVisible) {
        axesGroup.visible = false;
        host.requestRender();
      }
      axesHideTimeout = null;
    }, 500);
  };

  const controls = host.controls as OrbitControls;
  const changed = () => host.requestRender();
  host.navigation.addEventListener('start', showAxes);
  host.navigation.addEventListener('end', hideAxesAfterDelay);
  controls.addEventListener('start', showAxes);
  controls.addEventListener('end', hideAxesAfterDelay);
  controls.addEventListener('change', changed);

  // Initialize button state
  host.updateAxesButtonState();
  // Only mark rotation-origin button active if target is exactly at origin right now
  host.updateRotationOriginButtonState();
  return () => {
    if (axesHideTimeout !== null) {
      clearTimeout(axesHideTimeout);
    }
    // The next control scheme reuses this group but has its own hide timer.
    const axesGroup = host.axesGroup;
    if (axesGroup && !host.axesPermanentlyVisible) {
      axesGroup.visible = false;
    }
    host.navigation.removeEventListener('start', showAxes);
    host.navigation.removeEventListener('end', hideAxesAfterDelay);
    controls.removeEventListener('start', showAxes);
    controls.removeEventListener('end', hideAxesAfterDelay);
    controls.removeEventListener('change', changed);
  };
}

export function addAxesHelper(host: AxesFeatureHost): void {
  // Create a group to hold axes and labels
  const axesGroup = new THREE.Group();

  // Create coordinate axes helper (X=red, Y=green, Z=blue)
  const axesHelper = new THREE.AxesHelper(1); // Size of 1 unit
  axesGroup.add(axesHelper);

  // Create text labels for each axis
  createAxisLabels(host, axesGroup);

  // Scale the axes based on the scene size once we have objects
  // For now, use a reasonable default size
  axesGroup.scale.setScalar(0.5);

  // Position at the rotation center (initially at origin)
  axesGroup.position.copy(host.controls.target);

  // Initially hide the axes
  axesGroup.visible = false;

  // Add to scene
  host.scene.add(axesGroup);

  // Store reference for updating position and size
  host.axesGroup = axesGroup;
  (host as any).axesHelper = axesHelper;
}

/** Drop disposal listeners that would retain the old renderer across restores.
 * The objects and CPU-side data stay in the scene for the new context. */
export function releaseAxesBindings(axesGroup: THREE.Group | undefined): void {
  axesGroup?.traverse(child => {
    if (child instanceof THREE.AxesHelper) {
      child.dispose();
    } else if (child instanceof THREE.Sprite) {
      child.geometry.dispose();
      child.material.map?.dispose();
      child.material.dispose();
    }
  });
}

/**
 * A driver can defer work until the first draw even after renderer.compile().
 * Draw just the pivot into tiny private targets, once per WebGL context. This
 * also uploads the labels without showing them or redrawing the cloud.
 */
export function precompileAxes(
  renderer: THREE.WebGLRenderer,
  host: Pick<AxesFeatureHost, 'camera' | 'scene' | 'axesGroup'>,
  draws: readonly SceneDraw[]
): void {
  const axesGroup = host.axesGroup;
  if (!axesGroup) {
    return;
  }
  // The clone shares geometry, materials and textures. Match the lights too:
  // Three includes them in the program key even for these unlit materials.
  const pivot = axesGroup.clone();
  pivot.visible = true;
  pivot.traverse(child => (child.frustumCulled = false));
  for (const child of host.scene.children) {
    if (child instanceof THREE.Light) {
      pivot.add(child.clone(false));
    }
  }
  const previous = renderer.getRenderTarget();
  try {
    for (const draw of draws) {
      draw.asScene(renderer, () => {
        const target = draw.sceneRenderTarget;
        const scratch = target?.clone() ?? new THREE.WebGLRenderTarget();
        scratch.setSize(32, 32);
        // As in SceneDepthPass, encode canvas colours in the shader. Cloning
        // a render target does not copy Three's XR flag. EDL stays linear.
        const canvas = !target || ('isXRRenderTarget' in target && target.isXRRenderTarget);
        if (canvas) {
          Object.assign(scratch, { isXRRenderTarget: true });
          scratch.texture.colorSpace = renderer.outputColorSpace;
        }
        try {
          renderer.setRenderTarget(scratch);
          renderer.render(pivot, host.camera);
          if (canvas && target) {
            // Match the discarded depth attachment of the scene's final blit.
            const gl = renderer.getContext() as WebGL2RenderingContext;
            gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
          }
        } finally {
          renderer.setRenderTarget(previous);
          scratch.dispose();
        }
      });
    }
  } catch (error) {
    // Purely an optimisation: the first drag compiles them as before.
    console.warn('Axes shader precompile failed:', error);
  }
}

export function createAxisLabels(host: AxesFeatureHost, axesGroup: THREE.Group): void {
  // Function to create text texture (creates new canvas for each call)
  const createTextTexture = (text: string, color: string) => {
    // Create separate canvas for each texture
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    canvas.width = 256;
    canvas.height = 256;

    // Set text properties
    context.font = 'Bold 48px Arial';
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    // Draw text
    context.fillText(text, canvas.width / 2, canvas.height / 2);

    // Create texture
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  };

  // Create materials for each axis label (each gets its own canvas)
  const xTexture = createTextTexture('X', '#ff0000');
  const yTexture = createTextTexture('Y', '#00ff00');
  const zTexture = createTextTexture('Z', '#0080ff');

  const labelMaterial = (texture: THREE.Texture) =>
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.1,
    });

  // Create sprite labels
  const xLabel = new THREE.Sprite(labelMaterial(xTexture));
  const yLabel = new THREE.Sprite(labelMaterial(yTexture));
  const zLabel = new THREE.Sprite(labelMaterial(zTexture));

  // Scale labels appropriately
  const labelScale = 0.3;
  xLabel.scale.set(labelScale, labelScale, labelScale);
  yLabel.scale.set(labelScale, labelScale, labelScale);
  zLabel.scale.set(labelScale, labelScale, labelScale);

  // Position labels at the end of each axis (will be scaled with the group)
  xLabel.position.set(1.2, 0, 0); // X-axis end
  yLabel.position.set(0, 1.2, 0); // Y-axis end
  zLabel.position.set(0, 0, 1.2); // Z-axis end

  // Add labels to the group
  axesGroup.add(xLabel);
  axesGroup.add(yLabel);
  axesGroup.add(zLabel);

  // Store references for potential updates
  (host as any).axisLabels = { x: xLabel, y: yLabel, z: zLabel };
}

export function toggleAxesVisibility(host: AxesFeatureHost): void {
  const axesGroup = host.axesGroup;
  if (!axesGroup) {
    return;
  }

  // Flip persistent visibility flag
  host.axesPermanentlyVisible = !host.axesPermanentlyVisible;

  // Apply visibility immediately
  axesGroup.visible = host.axesPermanentlyVisible;

  // When permanently visible, keep axes shown regardless of idle timeout in setupAxesVisibility
  // When turned off, allow setupAxesVisibility handlers to hide them after interactions

  // The axes shortcut and agents switch the axes too; the button names what it does next.
  host.updateAxesButtonState();
  host.requestRender();
}

export function updateAxesButtonState(host: AxesFeatureHost): void {
  const toggleBtn = document.getElementById('toggle-axes');
  if (!toggleBtn) {
    return;
  }
  // Active (blue) when axes are permanently visible
  if (host.axesPermanentlyVisible) {
    toggleBtn.classList.add('active');
    toggleBtn.innerHTML = 'Hide Axes <span class="button-shortcut">Shift+X</span>';
  } else {
    toggleBtn.classList.remove('active');
    toggleBtn.innerHTML = 'Show Axes <span class="button-shortcut">Shift+X</span>';
  }
}

export function setUpVector(host: AxesFeatureHost, upVector: THREE.Vector3): void {
  // Normalize the up vector
  upVector.normalize();

  // Set the camera's up vector
  host.camera.up.copy(upVector);
  // Controls that track their own up (TurntableControls) reapply it to the
  // camera while rotating, which would undo this on the first drag.
  (host.controls as { worldUp?: THREE.Vector3 }).worldUp?.copy(upVector);

  // Force the camera to look at the current target with the new up vector
  host.camera.lookAt(host.controls.target);

  // Update the controls (works for both TrackballControls and OrbitControls)
  host.controls.update();

  // Show feedback
  host.showUpVectorFeedback(upVector);

  // Update axes helper to match the new up vector
  host.updateAxesForUpVector(upVector);

  // Show visual indicator
  host.showUpVectorIndicator(upVector);
}

export function showUpVectorFeedback(_host: AxesFeatureHost, _upVector: THREE.Vector3): void {
  // Placeholder for future feedback UI; axis name resolution intentionally omitted.
}

export function updateAxesForUpVector(host: AxesFeatureHost, _upVector: THREE.Vector3): void {
  // Update the axes helper orientation to match the new up vector
  const axesGroup = host.axesGroup;
  if (axesGroup) {
    // Simple approach: just update the axes to reflect the current coordinate system
  }
}

export function showUpVectorIndicator(host: AxesFeatureHost, upVector: THREE.Vector3): void {
  // Create a temporary arrow indicator showing the up direction
  const origin = new THREE.Vector3(0, 0, 0);
  const direction = upVector.clone();
  const length = 2;
  const color = 0xffff00; // Yellow

  const arrowHelper = new THREE.ArrowHelper(
    direction,
    origin,
    length,
    color,
    length * 0.2,
    length * 0.1
  );
  host.scene.add(arrowHelper);

  // Remove after 2 seconds
  const timer = setTimeout(() => {
    host.scene.remove(arrowHelper);
    arrowHelper.dispose();
    host.requestRender();
  }, 2000);
  host.lifetime.add(() => clearTimeout(timer));
}
