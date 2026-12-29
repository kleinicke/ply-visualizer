import { preferenceStorage } from './hosts/preferenceStorage';
import { mount, unmount } from 'svelte';
import { CameraParams } from './interfaces';
import { loadSignal, loadsStopping } from './utils/loadStop';
import { depthFailureText } from './depth/depthDecodeError';
import DepthCameraParamsDialog from './components/DepthCameraParamsDialog.svelte';

import {
  discardPendingDepth,
  type DepthConversionPipelineHost,
} from './depth/depthConversionPipeline';

export interface DepthCameraParamsHost extends Pick<
  DepthConversionPipelineHost,
  'pendingDepthFiles' | 'forgetDepthSource' | 'showError'
> {
  processDepthWithParams(requestId: string, cameraParams: CameraParams): Promise<void>;
}

export async function promptForCameraParameters(
  fileName: string,
  initial: CameraParams
): Promise<CameraParams | null> {
  if (loadsStopping()) {
    return null;
  }
  return new Promise(resolve => {
    const target = document.createElement('div');
    document.body.appendChild(target);

    const component = mount(DepthCameraParamsDialog, {
      target,
      props: {
        fileName,
        initial,
        onSubmit: (params: CameraParams) => close(params),
        onCancel: () => close(null),
      },
    });
    const cancel = () => close(null);
    loadSignal().addEventListener('abort', cancel);
    function close(params: CameraParams | null): void {
      loadSignal().removeEventListener('abort', cancel);
      unmount(component);
      target.remove();
      resolve(params);
    }
  });
}

export function saveCameraParams(params: CameraParams): void {
  try {
    preferenceStorage().setItem('SpatialVisualizerCameraParams', JSON.stringify(params));
    console.log('Camera parameters saved for future use');
  } catch (error) {
    console.warn('Failed to save camera parameters:', error);
  }
}

export async function handleCameraParams(host: DepthCameraParamsHost, message: any): Promise<void> {
  const { requestId } = message;
  // A second reply, or one for a load that has been stopped, is stale.
  const pending = host.pendingDepthFiles.get(requestId);
  if (!pending || pending.processing) {
    return;
  }
  try {
    console.log('Processing Depth with camera params:', message);

    const cameraParams: CameraParams = {
      cameraModel: message.cameraModel,
      fx: message.fx,
      fy: message.fy,
      cx: message.cx, // Will be calculated from image dimensions if not provided
      cy: message.cy, // Will be calculated from image dimensions if not provided
      depthType: message.depthType || 'euclidean', // Default to euclidean for backward compatibility
      baseline: message.baseline,
      pngScaleFactor: /\.png$/i.test(pending.fileName) ? message.pngScaleFactor : undefined,
      coefficients: message.coefficients,
      imageRectified: message.imageRectified,
      depthScale: message.depthScale,
      depthBias: message.depthBias,
      rgb24ConversionMode: message.rgb24ConversionMode,
      rgb24ScaleFactor: message.rgb24ScaleFactor,
      rgb24InvalidValue: message.rgb24InvalidValue,
      convention: message.convention || 'opengl', // Default to OpenGL convention
    };

    // Save camera parameters for future use
    saveCameraParams(cameraParams);
    console.log('✅ Camera parameters saved for future Depth files');

    // Process the depth file (could be TIF or PFM)
    await host.processDepthWithParams(requestId, cameraParams);
  } catch (error) {
    if (!discardPendingDepth(host, requestId)) {
      return;
    }
    console.error('Error processing Depth with camera params:', error);
    host.showError(depthFailureText('Depth conversion failed', error));
  }
}

function dismissRequest(host: DepthCameraParamsHost, requestId?: string, error?: string): void {
  // A legacy host might omit the ID. Only a single outstanding request
  // is unambiguous. Never clear another file on a late or duplicate reply.
  const id =
    requestId ??
    (host.pendingDepthFiles.size === 1 ? host.pendingDepthFiles.keys().next().value : undefined);
  const name = id && discardPendingDepth(host, id);
  if (name) {
    host.showError(
      error === undefined
        ? `Depth conversion cancelled for ${name}`
        : `Camera parameter error for ${name}: ${error}`
    );
  }
}

export function handleCameraParamsCancelled(host: DepthCameraParamsHost, requestId?: string): void {
  dismissRequest(host, requestId);
}

export function handleCameraParamsError(
  host: DepthCameraParamsHost,
  error: string,
  requestId?: string
): void {
  dismissRequest(host, requestId, error);
}
