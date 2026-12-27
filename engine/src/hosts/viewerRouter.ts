import { readViewerMessage, type ViewerMessage, type MessageOf } from './viewerProtocol';
import { takeInbox } from './viewerInbox';
import { receiveTransportMessage } from './transportPieces';
import type { FileEntryRegistry } from '../state/fileEntries';
import { uiState } from '../state/ui.svelte';
import { awaitingHostStop } from '../stopLoadingFeature';
import { loadsSettled, loadsStopping, trackLoad } from '../utils/loadStop';
export type ViewerRoutes = {
  [K in ViewerMessage['type']]: (message: MessageOf<K>) => void | Promise<void>;
};
const BACKGROUND_CHANGE_MESSAGES = new Set([
  'stonexColorReady',
  'spatialData',
  'multiSpatialData',
  'copcOpen',
  'sceneModelData',
  'splatContainerUri',
  'ultimateRawBinaryData',
  'ultimateRawBinaryUri',
  'directTypedArrayData',
  'binarySpatialData',
  'addFiles',
  'startLargeFile',
  'largeFileChunk',
  'largeFileComplete',
  'depthData',
  'objData',
  'stlData',
  'xyzData',
  'fileData',
  'browserFiles',
  'pcdData',
  'ptsData',
  'kittiBinData',
  'offData',
  'gltfData',
  'volumeData',
  'colmapModelFiles',
  'colmapImages',
  'npyData',
  'xyzVariantData',
  'pointStreamEnd',
  'poseData',
]);
/** The other messages of a load, which end with it when the user stops it. */
const LOAD_MESSAGES = new Set([
  ...BACKGROUND_CHANGE_MESSAGES,
  'startLoading',
  'loadingError',
  'backgroundOperationComplete',
  'plyBytesStart',
  'plyBytesChunk',
  'plyBytesEnd',
  'pointStreamPart',
  'pointStreamCancel',
  'cancelLargeFile',
]);

export async function dispatchViewerMessage(
  registry: FileEntryRegistry,
  routes: ViewerRoutes,
  value: unknown
): Promise<void> {
  let message = readViewerMessage(value);
  if (!message) {
    return;
  }
  if (loadsStopping() && LOAD_MESSAGES.has(message.type)) {
    if (awaitingHostStop()) {
      return;
    }
    await loadsSettled();
  }
  if (message.entryId !== undefined) {
    const index = registry.indexOf(message.entryId);
    if (index < 0) {
      return;
    }
    message = { ...message, fileIndex: index };
  }
  const tracks = BACKGROUND_CHANGE_MESSAGES.has(message.type);
  if (tracks) {
    uiState.backgroundChanges++;
  }
  try {
    // The key and payload share the same discriminant; indexing a mapped union
    // otherwise produces an impossible intersection of all payload types.
    const route = routes[message.type] as (message: ViewerMessage) => void | Promise<void>;
    await (tracks ? trackLoad(Promise.resolve(route(message))) : route(message));
  } finally {
    if (tracks) {
      uiState.backgroundChanges = Math.max(0, uiState.backgroundChanges - 1);
    }
  }
}
export function listenForViewerMessages(
  registry: FileEntryRegistry,
  routes: ViewerRoutes,
  onError: (message: string) => void
): () => void {
  const dispatch = (data: unknown) => {
    // Pieces of a large buffer are assembled here, before routing.
    const received = receiveTransportMessage(data);
    if (!received) {
      return;
    }
    void dispatchViewerMessage(registry, routes, received.message).catch(error =>
      onError(error instanceof Error ? error.message : String(error))
    );
  };
  const listener = (event: MessageEvent<unknown>) => dispatch(event.data);
  // Messages the host posted while the viewer booted, in order, before any
  // that arrive from here on (see viewerInbox.ts).
  const early = takeInbox();
  window.addEventListener('message', listener);
  for (const data of early) {
    dispatch(data);
  }
  return () => window.removeEventListener('message', listener);
}
