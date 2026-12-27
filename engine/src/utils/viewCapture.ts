import * as THREE from 'three';
import type { ViewerRenderer } from '../rendering/viewerRenderer';
import { exportWithStatus } from '../hosts/exportFile';
import { minPointPixels, ROUND_POINT_THRESHOLD_PIXELS } from '../visualization/PointCloudRenderer';
import { getBackgroundCssColor } from '../sceneBrightness';

declare const acquireVsCodeApi: () => any;
const isVSCode = typeof acquireVsCodeApi !== 'undefined';

export interface ViewCaptureHost {
  renderer: ViewerRenderer;
  /** Draws the frame instead of the renderer while Eye Dome Lighting is on. */
  effectComposer?: { setPixelRatio(value: number): void } | null;
  edlPass?: { edlRadius: number } | null;
  camera: THREE.PerspectiveCamera;
  controls: { target: THREE.Vector3 };
  vscode: { postMessage(message: any): void };
  /** Percent grey of the CSS background behind the transparent canvas. */
  backgroundBrightness?: number;
  performRender(): void;
  showStatus(message: string): void;
}

/**
 * Capture the current view as a PNG.
 *
 * The renderer uses preserveDrawingBuffer:false, so the drawing buffer is only
 * valid immediately after a render — render synchronously, then read the
 * canvas in the same task. In VS Code the bytes go to the extension host
 * (webviews can't trigger downloads); in the browser a download is triggered.
 *
 * The WebGL canvas is transparent and the background the user sees is CSS, so
 * the frame is composited onto that colour, as film recording does. Otherwise
 * the PNG has a transparent background that viewers show as white or a checker.
 *
 * `scale` draws the same view with that many times the pixels per side.
 */
export function captureScreenshot(host: ViewCaptureHost, scale = 1): void {
  const dataUrl = scale > 1 ? enlargedFrameDataUrl(host, scale) : frameDataUrl(host);

  const stamp = new Date().toISOString().replace(/[:T]/g, '-').replace(/\..+/, '');
  const fileName = `pointcloud-${stamp}.png`;

  if (isVSCode) {
    host.vscode.postMessage({
      type: 'saveScreenshot',
      dataBase64: dataUrl.slice(dataUrl.indexOf(',') + 1),
      defaultFileName: fileName,
    });
    return;
  }

  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), char =>
    char.charCodeAt(0)
  );
  exportWithStatus(fileName, new Blob([bytes], { type: 'image/png' }), message =>
    host.showStatus(message)
  );
}

function frameDataUrl(host: ViewCaptureHost): string {
  host.performRender();
  return opaqueFrameDataUrl(host);
}

/** Longest side that every WebGL2 device and browser canvas can hold. */
const MAX_CAPTURE_SIDE = 8192;

function enlargedFrameDataUrl(host: ViewCaptureHost, scale: number): string {
  const { renderer, effectComposer, edlPass } = host;
  const canvas = renderer.domElement;
  const pixelRatio = renderer.getPixelRatio();
  const factor = Math.max(
    1,
    Math.min(scale, MAX_CAPTURE_SIDE / Math.max(canvas.width, canvas.height))
  );
  const setRatio = (ratio: number, radiusFactor: number) => {
    renderer.setPixelRatio(ratio);
    effectComposer?.setPixelRatio(ratio);
    // One-pixel points stay as strong as in the window, up to the size from
    // which points are drawn as discs.
    minPointPixels.value =
      radiusFactor > 1 ? Math.min(radiusFactor, ROUND_POINT_THRESHOLD_PIXELS) : 0;
    if (edlPass) {
      // Given in pixels, so the outlines keep their width in the picture.
      edlPass.edlRadius *= radiusFactor;
    }
  };
  setRatio(pixelRatio * factor, factor);
  try {
    return frameDataUrl(host);
  } finally {
    setRatio(pixelRatio, 1 / factor);
    // Resizing the canvas cleared it.
    host.performRender();
  }
}

function opaqueFrameDataUrl(host: ViewCaptureHost): string {
  const source = host.renderer.domElement;
  const output = document.createElement('canvas');
  output.width = source.width;
  output.height = source.height;
  const context = output.getContext('2d');
  if (!context || host.backgroundBrightness === undefined) {
    return source.toDataURL('image/png');
  }
  context.fillStyle = getBackgroundCssColor({
    backgroundBrightness: host.backgroundBrightness,
  } as any);
  context.fillRect(0, 0, output.width, output.height);
  context.drawImage(source, 0, 0);
  return output.toDataURL('image/png');
}

/**
 * Serializable camera state. Position/target/up are world-space; quaternion is
 * redundant with up+lookAt but included so poses round-trip exactly.
 */
export function buildCameraState(host: ViewCaptureHost): object {
  const c = host.camera;
  return {
    position: c.position.toArray(),
    target: host.controls.target.toArray(),
    up: c.up.toArray(),
    quaternion: c.quaternion.toArray(),
    fov: c.fov,
    near: c.near,
    far: c.far,
  };
}

export async function copyCameraStateToClipboard(host: ViewCaptureHost): Promise<void> {
  const json = JSON.stringify(buildCameraState(host), null, 2);
  try {
    await navigator.clipboard.writeText(json);
    host.showStatus('Camera state copied to clipboard.');
  } catch {
    // Clipboard API can be unavailable (permissions, insecure context).
    console.log('Camera state:\n' + json);
    host.showStatus('Clipboard unavailable — camera state logged to console.');
  }
}
