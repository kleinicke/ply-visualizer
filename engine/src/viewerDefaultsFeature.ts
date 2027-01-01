import * as THREE from 'three';
import { fitDistance } from './cameraFit';
import type { ControlType } from './controlSchemeSwitcher';
import type { EDLMode } from './edl';
import {
  BUILT_IN_DEFAULTS,
  normalizeViewerDefaults,
  type ViewerDefaults,
} from './hosts/viewerDefaults';
import { loadBrowserViewerDefaults } from './hosts/browserPreferences';
import type { ScreenAnchorController } from './screenAnchor';
import type { FileEntry, FileEntryRegistry } from './state/fileEntries';
import { measurementState } from './state/measurement.svelte';
import { viewerState } from './state/viewer.svelte';
import { viewerDefaultsState } from './state/viewerDefaults.svelte';
import { fitExtent } from './utils/fitExtent';
import { DEFAULT_POINT_SIZE } from './visualization/PointCloudRenderer';
import { boundsAreOutlierDominated, robustPointBounds } from './visualization/robustBounds';

export interface ViewerDefaultsHost {
  camera: THREE.PerspectiveCamera;
  renderer: { domElement: HTMLCanvasElement };
  screenAnchor: ScreenAnchorController | null;
  fileEntries: FileEntryRegistry;
  vscode: { postMessage(message: unknown): void };
  controlType: ControlType;
  edlMode: EDLMode;
  edlEnabled: boolean;
  backgroundBrightness: number;
  convertSrgbToLinear: boolean;
  useLinearColorSpace: boolean;
  initializeControls(): void;
  setEDLMode(mode: EDLMode): void;
  applyBackgroundBrightness(): void;
  toggleGammaCorrection(): void;
  setOpenGLCameraConvention(): void;
  setOpenCVCameraConvention(): void;
  setUpVector(up: THREE.Vector3): void;
  updatePointSize(fileIndex: number, size: number): void;
  requestRender(): void;
  setLengthUnit(choice: ViewerDefaults['lengthUnit']): void;
}

/**
 * Read the saved defaults and seed the viewer's fields with them. Runs before
 * the renderer and controls are created, so each starts in its default state
 * rather than being switched afterwards.
 */
export function initViewerDefaults(host: ViewerDefaultsHost, inVSCode: boolean): void {
  const saved = inVSCode
    ? normalizeViewerDefaults(
        (window as Window & { __PLY_VIEWER_DEFAULTS__?: unknown }).__PLY_VIEWER_DEFAULTS__
      )
    : loadBrowserViewerDefaults();
  Object.assign(viewerDefaultsState, saved);
  host.controlType = saved.controls;
  host.edlMode = saved.eyeDomeLighting;
  host.edlEnabled = saved.eyeDomeLighting !== 'off';
  viewerState.edlMode = host.edlMode;
  viewerState.edlEnabled = host.edlEnabled;
  host.backgroundBrightness = saved.background;
  viewerState.backgroundBrightness = saved.background;
  host.convertSrgbToLinear = !saved.gammaCorrection;
  host.useLinearColorSpace = saved.gammaCorrection;
  measurementState.unitChoice = saved.lengthUnit;
}

/** A chosen Y convention, unless the files define their own vertical axis. */
export function defaultViewConvention(
  lastUsed: 'opencv' | 'opengl' | undefined
): 'opencv' | 'opengl' | undefined {
  switch (viewerDefaultsState.orientation) {
    case 'y-up':
      return 'opengl';
    case 'y-down':
      return 'opencv';
    case 'z-up':
      return undefined;
    default:
      return lastUsed;
  }
}

/** Measured once: a slider asks for every step, and sampling a huge cloud takes a while. */
const extents = new WeakMap<THREE.BufferGeometry, number>();

function cloudExtent(entry: FileEntry): number {
  const { data, object } = entry.spatial!;
  const geometry = object.geometry as THREE.BufferGeometry;
  const known = extents.get(geometry);
  if (known !== undefined) {
    return known;
  }
  if (!geometry.boundingBox) {
    geometry.computeBoundingBox();
  }
  let box = geometry.boundingBox!;
  // The same stray-point rule as the first camera fit.
  const robust = data.positionsArray ? robustPointBounds(data.positionsArray) : null;
  if (robust && boundsAreOutlierDominated(box, robust)) {
    box = robust;
  }
  const extent = fitExtent(box.getSize(new THREE.Vector3()), box.getCenter(new THREE.Vector3()));
  extents.set(geometry, extent);
  return extent;
}

/** World size at which one point covers `pixels` with the whole cloud in view. */
function sizeForPixels(host: ViewerDefaultsHost, entry: FileEntry, pixels: number): number {
  // Use the area the camera already fitted. Measuring a pending file row
  // here can move the projection when a file is added to an existing scene.
  const safeFraction = host.screenAnchor?.getFitFractions() ?? { width: 1, height: 1 };
  // An editor opened in the background has no height yet.
  const height = host.renderer.domElement.clientHeight || 800;
  return (2 * pixels * fitDistance(host.camera, cloudExtent(entry), safeFraction)) / height;
}

function isPointCloud(entry: FileEntry): boolean {
  return entry.spatial!.object instanceof THREE.Points && !entry.spatial!.data.sceneModel;
}

/** Open clouds whose own size differs from the one they would open with now. */
export function cloudsWithOwnSize(host: ViewerDefaultsHost): FileEntry[] {
  return host.fileEntries
    .ofKind('spatial')
    .filter(entry => isPointCloud(entry) && entry.state.pointSize !== entry.state.openingPointSize);
}

export function useDefaultSizeEverywhere(host: ViewerDefaultsHost): void {
  for (const entry of cloudsWithOwnSize(host)) {
    host.updatePointSize(host.fileEntries.indexOf(entry.id), entry.state.openingPointSize);
  }
  host.requestRender();
}

/**
 * The default in the other unit, looking the same on the first open cloud, or
 * null when no cloud is open to compare with.
 */
export function defaultSizeIn(host: ViewerDefaultsHost, unit: 'pixels' | 'scene'): number | null {
  const entry = host.fileEntries.ofKind('spatial').find(isPointCloud);
  if (!entry) {
    return null;
  }
  const onePixel = sizeForPixels(host, entry, 1);
  const { pointSizeMode, pointSize } = viewerDefaultsState;
  if (pointSizeMode === 'automatic') {
    return unit === 'scene' ? entry.state.openingPointSize : 1;
  }
  const sceneSize = pointSizeMode === 'pixels' ? pointSize * onePixel : pointSize;
  return unit === 'scene' ? sceneSize : sceneSize / onePixel;
}

function openingPointSize(host: ViewerDefaultsHost, entry: FileEntry): number {
  const { data } = entry.spatial!;
  const { pointSizeMode, pointSize } = viewerDefaultsState;
  const isCloud = isPointCloud(entry);
  if (isCloud && pointSizeMode === 'scene') {
    return pointSize;
  }
  // A size the format states for its own data beats a guess from the screen.
  const recommended = data.metadata?.recommendedPointSize;
  if (typeof recommended === 'number' && recommended > 0) {
    return recommended;
  }
  return isCloud && pointSizeMode === 'pixels'
    ? sizeForPixels(host, entry, pointSize)
    : DEFAULT_POINT_SIZE;
}

/** Give a newly built entry its opening size; resetting its slider returns to it. */
export function applyOpeningPointSize(host: ViewerDefaultsHost, entry: FileEntry): void {
  const size = openingPointSize(host, entry);
  entry.state.openingPointSize = size;
  entry.state.pointSize = size;
  const { object } = entry.spatial!;
  if (object instanceof THREE.Points && object.material instanceof THREE.PointsMaterial) {
    object.material.size = size;
  }
}

/** The first fit can choose a different screen area once the file panel is
 * populated. Keep a pixel default in sync until the user moves the camera. */
export function syncFittedPointSizes(host: ViewerDefaultsHost): void {
  if (viewerDefaultsState.pointSizeMode === 'pixels') {
    refreshOpeningPointSizes(host, true);
  }
}

/** Recompute what each file would open with, optionally resizing untouched clouds. */
function refreshOpeningPointSizes(host: ViewerDefaultsHost, resizeUntouched: boolean): void {
  host.fileEntries.all.forEach((entry, index) => {
    if (!entry.spatial) {
      return;
    }
    const untouched = entry.state.pointSize === entry.state.openingPointSize;
    entry.state.openingPointSize = openingPointSize(host, entry);
    if (resizeUntouched && untouched && entry.state.pointSize !== entry.state.openingPointSize) {
      host.updatePointSize(index, entry.state.openingPointSize);
    }
  });
}

/** Another editor or the VS Code settings page changed the defaults. */
export function receiveViewerDefaults(host: ViewerDefaultsHost, raw: unknown): void {
  Object.assign(viewerDefaultsState, normalizeViewerDefaults(raw));
  refreshOpeningPointSizes(host, false);
}

/**
 * Save changed defaults and show them in the open view as well. Point sizes
 * set by hand stay as they are.
 */
export function changeViewerDefaults(
  host: ViewerDefaultsHost,
  changes: Partial<ViewerDefaults>,
  applyToView = true,
  /** False while a slider is being dragged: shown, but stored only on release. */
  save = true
): void {
  Object.assign(
    viewerDefaultsState,
    normalizeViewerDefaults({ ...viewerDefaultsState, ...changes })
  );
  if (save) {
    host.vscode.postMessage({
      type: 'saveViewerDefaults',
      // Send only the edited controls. The point size and unit travel together.
      defaults:
        'pointSize' in changes || 'pointSizeMode' in changes
          ? {
              ...changes,
              pointSize: viewerDefaultsState.pointSize,
              pointSizeMode: viewerDefaultsState.pointSizeMode,
            }
          : { ...changes },
    });
  }
  if ('pointSize' in changes || 'pointSizeMode' in changes) {
    refreshOpeningPointSizes(host, applyToView);
  }
  if (!applyToView) {
    return;
  }
  const now = viewerDefaultsState;
  if ('controls' in changes && host.controlType !== now.controls) {
    host.controlType = now.controls;
    host.initializeControls();
  }
  if ('eyeDomeLighting' in changes) {
    host.setEDLMode(now.eyeDomeLighting);
  }
  if ('background' in changes) {
    host.backgroundBrightness = now.background;
    viewerState.backgroundBrightness = now.background;
    host.applyBackgroundBrightness();
  }
  if ('gammaCorrection' in changes && host.convertSrgbToLinear === now.gammaCorrection) {
    host.toggleGammaCorrection();
  }
  if ('lengthUnit' in changes) {
    host.setLengthUnit(now.lengthUnit);
  }
  if ('orientation' in changes) {
    if (now.orientation === 'y-up') {
      host.setOpenGLCameraConvention();
    } else if (now.orientation === 'y-down') {
      host.setOpenCVCameraConvention();
    } else if (now.orientation === 'z-up') {
      host.setUpVector(new THREE.Vector3(0, 0, 1));
    }
  }
  host.requestRender();
}

export function resetViewerDefaults(host: ViewerDefaultsHost): void {
  changeViewerDefaults(host, { ...BUILT_IN_DEFAULTS });
}
