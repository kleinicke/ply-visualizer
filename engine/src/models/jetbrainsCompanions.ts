import type { ModelResource } from './loadSceneModel';

/**
 * JetBrains opens one file per editor. A model's buffers and textures are read
 * from the IDE host, which serves only companion files at or below the
 * model's own folder (`ViewerServer.companion`).
 */
export async function readJetBrainsCompanion(relative: string): Promise<ModelResource> {
  let decoded = relative;
  try {
    decoded = decodeURIComponent(relative);
  } catch {
    // Keep the model's own spelling.
  }
  const segments = decoded.replace(/\\/g, '/').replace(/^\.\//, '').split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..')) {
    throw new Error(`Only files in the model's folder can be read: ${relative}`);
  }
  const response = await fetch(`../companion/${segments.map(encodeURIComponent).join('/')}`);
  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? `Not found next to the model: ${relative}`
        : `HTTP ${response.status}`
    );
  }
  return {
    bytes: new Uint8Array(await response.arrayBuffer()),
    // The loader infers image types from the name when the host has no better one.
    mime:
      response.headers.get('Content-Type')?.replace('application/octet-stream', '') || undefined,
  };
}
