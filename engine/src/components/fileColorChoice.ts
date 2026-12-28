import { runWithFileActivity } from '../fileActivity';
import type { FileItemHost } from './fileListTypes';

// A row, Shift, and All Colors can all change the same cloud before the next
// paint. Keep the last compatible request for each file, keyed by stable ID.
// Never retain a row index or a removed file's point buffers across the paint.
const pending = new WeakMap<FileItemHost, Map<number, string>>();

export function requestFileColors(host: FileItemHost, indices: number[], value: string): void {
  if (!indices.length) {
    return;
  }
  const earlier = pending.get(host);
  const choices = earlier ?? new Map<number, string>();
  for (const index of indices) {
    choices.set(host.fileEntries.require(index).id, value);
  }
  if (earlier) {
    return;
  }
  pending.set(host, choices);
  void runWithFileActivity(async () => {
    pending.delete(host);
    const changes: (void | Promise<void>)[] = [];
    for (const [index, entry] of host.fileEntries.all.entries()) {
      const mode = choices.get(entry.id);
      if (mode !== undefined) {
        changes.push(host.onFileColorModeChange(index, mode));
      }
    }
    await Promise.all(changes);
  });
}
