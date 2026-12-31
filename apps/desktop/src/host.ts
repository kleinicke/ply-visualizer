import { companionSegments } from '../../../engine/src/models/companionPath';
import type { Source } from './adapters/native-sample';
import type { SampleInfo } from '../../../engine/src/parsers/plySample';
interface TauriApi {
  core: {
    invoke<T>(
      command: string,
      args?: Record<string, unknown> | Uint8Array,
      options?: { headers: Record<string, string> }
    ): Promise<T>;
  };
  event: {
    listen<T>(event: string, callback: (event: { payload: T }) => void): Promise<() => void>;
  };
}
declare global {
  interface Window {
    __TAURI__?: TauriApi;
  }
}
export const native = window.__TAURI__;
export async function saveExport(name: string, blob: Blob) {
  if (native) {
    void native.core.invoke('diagnostic', { message: `Saving ${name} (${blob.size} bytes)` });
    return native.core.invoke<boolean>('save_export', new Uint8Array(await blob.arrayBuffer()), {
      headers: { 'x-file-name': encodeURIComponent(name) },
    });
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export interface FolderEntry {
  name: string;
  path: string;
  directory: boolean;
  document?: import('./documents').FileRef;
  children?: FolderEntry[];
  expanded?: boolean;
}
export interface Workspace {
  id: string;
  name: string;
  session_key?: string;
}
export async function openWorkspace() {
  return native?.core.invoke<Workspace | null>('open_workspace');
}
export async function listDirectory(workspace: Workspace, relative = '') {
  const entries = await native!.core.invoke<FolderEntry[]>('list_directory', {
    workspace: workspace.id,
    relative,
  });
  for (const entry of entries) {
    if (entry.document) {
      entry.document.path = entry.path;
      entry.document.workspaceKey = workspace.session_key;
    }
  }
  return entries;
}
const fileCache = new Map<string, File>();
const MAX_CACHE = 128 * 1024 * 1024;
export function clearFileCache() {
  fileCache.clear();
}
export function sampleSource(ref: import('./documents').FileRef): Source {
  const { id, revision, size, file } = ref;
  if (file) {
    return { byteLength: file.size, slice: (start, end) => file.slice(start, end).arrayBuffer() };
  }
  if (!revision) {
    throw new Error('Refresh the folder to check the file before sampling.');
  }
  const document = { id, stamp: revision };
  return {
    byteLength: size,
    inspect: () => native!.core.invoke<SampleInfo>('inspect_ply', document),
    async read(limit, signal, progress) {
      const token = crypto.randomUUID();
      const stop = () =>
        void native!.core.invoke('cancel_sample', { token }).catch(() => undefined);
      const unlisten = await native!.event.listen<[string, number]>(
        'ply-progress',
        ({ payload }) => {
          if (payload[0] === token && !signal.aborted) {
            progress(payload[1]);
          }
        }
      );
      try {
        signal.throwIfAborted();
        signal.addEventListener('abort', stop, { once: true });
        return await native!.core.invoke<ArrayBuffer>('sample_ply', { ...document, token, limit });
      } finally {
        signal.removeEventListener('abort', stop);
        unlisten();
      }
    },
  };
}
export async function resolveFile(ref: import('./documents').FileRef): Promise<File> {
  if (ref.file) {
    return ref.file;
  }
  const key = ref.id + ':' + ref.revision;
  const cached = fileCache.get(key);
  if (cached && ref.size === cached.size) {
    fileCache.delete(key);
    fileCache.set(key, cached);
    return cached;
  }
  const bytes = await native!.core.invoke<ArrayBuffer>('read_document', { id: ref.id });
  const file = new File([bytes], ref.name);
  if (file.size > MAX_CACHE) {
    return file;
  }
  fileCache.delete(key);
  let size = Array.from(fileCache.values()).reduce((sum, file) => sum + file.size, 0);
  while (fileCache.size && size + file.size > MAX_CACHE) {
    const key = fileCache.keys().next().value!;
    size -= fileCache.get(key)!.size;
    fileCache.delete(key);
  }
  fileCache.set(key, file);
  return file;
}
/**
 * Reads a glTF buffer, texture or OBJ material next to a natively opened model.
 * The native side resolves it inside the model's folder only.
 */
export function companionReader(ref: import('./documents').FileRef) {
  if (ref.file || !native) {
    return undefined;
  }
  return async (relative: string) => {
    return native.core.invoke<ArrayBuffer>('read_companion', {
      id: ref.id,
      relative: companionSegments(relative).join('/'),
    });
  };
}
export async function openReferences() {
  return native!.core.invoke<import('./documents').FileRef[]>('open_files');
}
export async function pendingReferences() {
  return native!.core.invoke<import('./documents').FileRef[]>('pending_files');
}
export async function readText(ref: import('./documents').FileRef) {
  if (!ref.file) {
    return native!.core.invoke<string>('read_text', { id: ref.id });
  }
  const { textPreview } = await import('./documents');
  return textPreview(new Uint8Array(await ref.file.slice(0, 2 * 1024 * 1024 + 1).arrayBuffer()));
}
