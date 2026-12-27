import type { FileEntryRegistry } from './state/fileEntries';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { EDLPass } from './postprocessing/EDLPass';
import { viewerState } from './state/viewer.svelte';
import { SpatialData } from './interfaces';
import { shouldUseVertexColors } from './colorMode';

export type EDLMode = 'auto' | 'all' | 'off';

const EDL_MODE_ORDER: readonly EDLMode[] = ['auto', 'all', 'off'];

export interface EDLHost {
  /**
   * Null on the WebGPU backend. EDL is an EffectComposer pass with raw GLSL and
   * has no WebGPU implementation, so the whole feature switches itself off
   * rather than half-working. See docs/WEBGPU_READINESS.md.
   */
  webglRenderer: THREE.WebGLRenderer | null;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  edlEnabled: boolean;
  edlMode: EDLMode;
  edlStrength: number;
  edlRadius: number;
  edlSecondRingWeight: number;
  effectComposer: EffectComposer | null;
  edlPass: EDLPass | null;
  requestRender(): void;
  showStatus(message: string): void;
  fileEntries: FileEntryRegistry;
}

export function initEDLComposer(host: EDLHost): void {
  const container = document.getElementById('viewer-container');
  if (!container) {
    return;
  }
  if (!host.webglRenderer) {
    host.edlEnabled = false;
    host.edlMode = 'off';
    viewerState.edlEnabled = false;
    viewerState.edlMode = 'off';
    console.log('🔦 EDL unavailable: the WebGPU backend has no EDL implementation');
    return;
  }

  const width = container.clientWidth;
  const height = container.clientHeight;

  // EffectComposer manages the post-processing pipeline
  host.effectComposer = new EffectComposer(host.webglRenderer);

  // EDLPass handles both scene rendering and the EDL effect in one pass
  host.edlPass = new EDLPass(host.scene, host.camera, width, height, {
    strength: host.edlStrength,
    radius: host.edlRadius,
    secondRingWeight: host.edlSecondRingWeight,
  });
  host.edlPass.renderToScreen = true;
  host.effectComposer.addPass(host.edlPass);

  console.log('🔦 EDL post-processing pipeline initialized');
}

/**
 * Cycle Eye Dome Lighting through Auto, All and Off.
 */
export function toggleEDL(host: EDLHost): void {
  if (!host.effectComposer) {
    host.showStatus('Eye Dome Lighting is not available on the WebGPU backend');
    return;
  }
  const current = EDL_MODE_ORDER.indexOf(host.edlMode);
  setEDLMode(host, EDL_MODE_ORDER[(current + 1) % EDL_MODE_ORDER.length]);
}

export function setEDLMode(host: EDLHost, mode: EDLMode): void {
  if (!host.effectComposer) {
    host.showStatus('Eye Dome Lighting is not available on the WebGPU backend');
    return;
  }
  host.edlMode = mode;
  host.edlEnabled = host.edlMode !== 'off';
  viewerState.edlEnabled = host.edlEnabled;
  viewerState.edlMode = host.edlMode;
  updateEDLButtonState(host);
  updateEDLSettingsVisibility(host);
  host.requestRender();
  const label = host.edlMode === 'auto' ? 'AUTO (uniform colours)' : host.edlMode.toUpperCase();
  host.showStatus(`Eye Dome Lighting: ${label}`);
  console.log(`🔦 EDL ${label}`);
}

/**
 * Visible point clouds whose active colour mode is a single colour. This is
 * the one rule for every format that Auto applies; a user's mode choice (All
 * or Off) overrides it. Per-point RGB, projected/recoloured, intensity and
 * scalar colour modes are deliberately excluded even if the source file also
 * offers a flat mode. Meshes are never shaded in Auto.
 */
export function getAutoEDLPointClouds(host: EDLHost): THREE.Object3D[] {
  const eligible: THREE.Object3D[] = [];
  for (const entry of host.fileEntries.ofKind('spatial')) {
    const { object, data } = entry.spatial!;
    if (entry.state.visible === false || !object.visible) {
      continue;
    }
    const colorMode = entry.state.colorMode ?? 'assigned';
    if (object instanceof THREE.Points) {
      if (hasUniformPointColor(data, colorMode)) {
        eligible.push(object);
      }
      continue;
    }
    // Scene models (glTF/GLB) may hold point primitives beside their meshes.
    // Those without per-vertex colours are shaded like an uncoloured PLY.
    object.traverse(child => {
      if (child instanceof THREE.Points && child.visible && !child.geometry.getAttribute('color')) {
        eligible.push(child);
      }
    });
  }
  return eligible;
}

/**
 * Whether a point cloud's active colours are one colour. Files of bare
 * positions that a reader fills with one grey per point (an OBJ of `v` lines
 * keeps `uniformColor`) count as uniform, so they get the same shading as an
 * uncoloured PLY.
 */
function hasUniformPointColor(data: SpatialData, colorMode: string): boolean {
  if (!shouldUseVertexColors(data, colorMode)) {
    return true;
  }
  return colorMode === 'original' && !!data.uniformColor && !((data.faceCount || 0) > 0);
}

/** Prepare the pass for this frame and report whether it should run at all. */
export function prepareEDLFrame(host: EDLHost): boolean {
  if (!host.edlEnabled || host.edlMode === 'off' || !host.effectComposer || !host.edlPass) {
    return false;
  }
  if (host.edlMode === 'all') {
    host.edlPass.setEligibleObjects(null);
    return true;
  }
  const eligible = getAutoEDLPointClouds(host);
  host.edlPass.setEligibleObjects(eligible);
  return eligible.length > 0;
}

/**
 * Update EDL button active state.
 */
export function updateEDLButtonState(host: EDLHost): void {
  const btn = document.getElementById('toggle-edl');
  if (btn) {
    if (host.edlMode !== 'off') {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  }
}

/**
 * Show/hide the EDL strength and radius sliders.
 */
export function updateEDLSettingsVisibility(host: EDLHost): void {
  const settings = document.getElementById('edl-settings');
  if (settings) {
    settings.style.display = host.edlMode !== 'off' ? 'block' : 'none';
  }
}
