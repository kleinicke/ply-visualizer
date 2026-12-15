import * as THREE from 'three';
import { RotationCenterManager } from './RotationCenterManager';
import type { EDLPass } from './postprocessing/EDLPass';

export interface RotationCenterFeatureHost {
  controls: { target: THREE.Vector3; update(): void } & Partial<{
    removeEventListener(event: string, handler: any): void;
    addEventListener(event: string, handler: any): void;
  }>;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  rotationCenterManager: RotationCenterManager;
  requestRender(): void;
}

interface RotationCenterFeedback {
  sphere: THREE.Mesh;
  timeout: ReturnType<typeof setTimeout> | null;
}

const feedbackByHost = new WeakMap<RotationCenterFeatureHost, RotationCenterFeedback>();

/**
 * One marker sphere per viewer, kept for its lifetime: a material disposed
 * after every pick also released its shader program, and the first pick of a
 * viewer compiled it in the frame that showed the new rotation centre.
 */
const markerByHost = new WeakMap<
  RotationCenterFeatureHost,
  { geometry: THREE.SphereGeometry; material: THREE.MeshBasicMaterial }
>();

function feedbackMarker(host: RotationCenterFeatureHost): THREE.Mesh {
  let marker = markerByHost.get(host);
  if (!marker) {
    marker = {
      geometry: new THREE.SphereGeometry(0.01, 8, 6),
      material: new THREE.MeshBasicMaterial({
        color: 0xff0000,
        transparent: true,
        opacity: 0.8,
      }),
    };
    markerByHost.set(host, marker);
  }
  const sphere = new THREE.Mesh(marker.geometry, marker.material);
  sphere.name = 'rotation-center-feedback';
  return sphere;
}

/**
 * Compile the marker's program in an idle moment after the viewer starts, as
 * `precompileAxes` does for the axes, so the first double-click does not.
 */
export function precompileRotationCenterFeedback(
  renderer: THREE.WebGLRenderer,
  host: RotationCenterFeatureHost,
  edl: Pick<EDLPass, 'sceneRenderTarget' | 'asScene'> | null
): void {
  const sphere = feedbackMarker(host);
  const previous = renderer.getRenderTarget();
  const compile = (target: THREE.WebGLRenderTarget | null) => {
    renderer.setRenderTarget(target);
    renderer.compile(sphere, host.camera, host.scene);
  };
  try {
    compile(null);
    edl?.asScene(renderer, () => compile(edl.sceneRenderTarget));
  } catch (error) {
    console.warn('Rotation centre marker precompile failed:', error);
  } finally {
    renderer.setRenderTarget(previous);
  }
}

/** Viewer disposal: remove the marker and release its GPU resources. */
export function disposeRotationCenterFeedback(host: RotationCenterFeatureHost): void {
  removeRotationCenterFeedback(host);
  const marker = markerByHost.get(host);
  marker?.geometry.dispose();
  marker?.material.dispose();
  markerByHost.delete(host);
}

export function removeRotationCenterFeedback(
  host: RotationCenterFeatureHost,
  expectedFeedback?: RotationCenterFeedback
): void {
  const feedback = feedbackByHost.get(host);
  if (!feedback || (expectedFeedback && feedback !== expectedFeedback)) {
    return;
  }

  if (feedback.timeout !== null) {
    clearTimeout(feedback.timeout);
  }
  host.scene.remove(feedback.sphere);
  feedbackByHost.delete(host);
}

export function setRotationCenterToOrigin(host: RotationCenterFeatureHost): void {
  // Temporarily remove change listener to prevent continuous rendering
  const changeHandler = () => host.requestRender();
  if (host.controls) {
    (host.controls as any).removeEventListener('change', changeHandler);
  }

  // Set rotation center (target) to origin (0, 0, 0)
  host.controls.target.set(0, 0, 0);
  host.controls.update();

  // Update axes position to the new rotation center
  const axesGroup = (host as any).axesGroup;
  if (axesGroup) {
    axesGroup.position.copy(host.controls.target);
  }

  // Re-add change listener
  if (host.controls) {
    (host.controls as any).addEventListener('change', changeHandler);
  }

  // Show axes temporarily to indicate new rotation center
  const showAxesTemporarily = (host as any).showAxesTemporarily;
  if (showAxesTemporarily) {
    showAxesTemporarily();
  }

  // Single render request for the rotation center change
  host.requestRender();

  updateRotationOriginButtonState(host);
}

export function setRotationCenter(host: RotationCenterFeatureHost, point: THREE.Vector3): void {
  const axesGroup = (host as any).axesGroup;

  host.rotationCenterManager.setRotationCenter(
    point,
    host.camera,
    host.controls as any,
    axesGroup,
    {
      updateRotationOriginButtonState: () => updateRotationOriginButtonState(host),
      showAxesTemporarily: (host as any).showAxesTemporarily,
      requestRender: () => host.requestRender(),
    }
  );

  // Visual feedback
  showRotationCenterFeedback(host, host.controls.target);
}

export function showRotationCenterFeedback(
  host: RotationCenterFeatureHost,
  point: THREE.Vector3
): void {
  // Safari can emit a compatibility double-click after our touch double-tap,
  // and consecutive asynchronous picks can complete close together. Keep the
  // feedback as a singleton so these paths can never leave two red markers.
  removeRotationCenterFeedback(host);

  // Create a temporary visual indicator at the rotation center
  const sphere = feedbackMarker(host);
  sphere.position.copy(point);

  host.scene.add(sphere);

  // Remove the indicator after 2 seconds
  const feedback: RotationCenterFeedback = {
    sphere,
    timeout: null,
  };
  feedback.timeout = setTimeout(() => {
    removeRotationCenterFeedback(host, feedback);
    host.requestRender();
  }, 2000);
  feedbackByHost.set(host, feedback);
}

export function updateRotationOriginButtonState(host: RotationCenterFeatureHost): void {
  const btn = document.getElementById('set-rotation-origin');
  if (!btn) {
    return;
  }
  const t = host.controls?.target;
  const atOrigin = !!t && Math.abs(t.x) < 1e-9 && Math.abs(t.y) < 1e-9 && Math.abs(t.z) < 1e-9;
  if (atOrigin) {
    btn.classList.add('active');
  } else {
    btn.classList.remove('active');
  }
}
