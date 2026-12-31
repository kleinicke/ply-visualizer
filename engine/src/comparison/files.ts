import type { FileEntry } from '../state/fileEntries';
import type { SceneFile } from './groups';
import { smartAbbreviate } from './shortNames';

/** Labels can change. Matching always uses the source record. */
export function sourceFile(entry: FileEntry): SceneFile {
  const name =
    entry.spatial?.data.fileName ||
    entry.pose?.meta.fileName ||
    entry.camera?.name ||
    'File ' + entry.id;
  const path = (entry.spatial?.data.shortPath || name).replace(/\\/g, '/');
  return { id: entry.id, name, path };
}

export function fileLabels(
  entries: readonly FileEntry[],
  paths: boolean,
  compact: boolean
): Map<number, string> {
  const names =
    compact || paths
      ? entries.map(entry => {
          const file = sourceFile(entry);
          return paths ? file.path : file.name;
        })
      : [];
  const shortened = compact ? smartAbbreviate(names) : names;
  const labels = new Map<number, string>();
  entries.forEach((entry, index) => {
    const label = entry.state.alias || (paths || compact ? shortened[index] : '');
    if (label) {
      labels.set(entry.id, label);
    }
  });
  return labels;
}

export function listOrder(entries: readonly FileEntry[]): FileEntry[] {
  return [...entries].sort(
    (a, b) =>
      (a.state.listOrder ?? Number.MAX_SAFE_INTEGER) -
      (b.state.listOrder ?? Number.MAX_SAFE_INTEGER)
  );
}

export function selectedRange(
  order: readonly number[],
  anchor: number | null,
  id: number
): number[] {
  const a = anchor === null ? -1 : order.indexOf(anchor),
    b = order.indexOf(id);
  return a < 0 || b < 0 ? [id] : order.slice(Math.min(a, b), Math.max(a, b) + 1);
}
