import type { FileItemHost } from '../components/fileListTypes';
import { getRenderModeOptions } from '../renderModeOptions';
import type { FileEntry } from '../state/fileEntries';

export function modeActive(host: FileItemHost, fileIndex: number, mode: string): boolean {
  const { state, spatial } = host.fileEntries.require(fileIndex);
  switch (mode) {
    case 'points':
      return spatial && host.splatMode?.canEnable(spatial.data)
        ? !host.splatMode.isActive(fileIndex)
        : state.pointsVisible;
    case 'splat':
      return !!host.splatMode?.isActive(fileIndex);
    case 'mesh':
    case 'solid':
      return state.solidVisible;
    case 'wireframe':
      return state.wireframeVisible;
    case 'normals':
      return state.normalsVisible;
    default:
      return false;
  }
}

export function editIndices(host: FileItemHost, entries: readonly FileEntry[]): number[] {
  const ids = host.comparison.editIds;
  return entries.flatMap((entry, index) => (!ids || ids.has(entry.id) ? [index] : []));
}

export interface BatchMode {
  mode: string;
  label: string;
  indices: number[];
  active: number;
}

export function batchModes(host: FileItemHost, entries: readonly FileEntry[]): BatchMode[] {
  const choices = new Map<string, BatchMode>();
  for (const index of editIndices(host, entries)) {
    const data = entries[index].spatial?.data;
    if (!data) {
      continue;
    }
    for (const { mode, label } of getRenderModeOptions(host, data)) {
      let choice = choices.get(mode);
      if (!choice) {
        choice = { mode, label: label.slice(label.indexOf(' ') + 1), indices: [], active: 0 };
        choices.set(mode, choice);
      }
      choice.indices.push(index);
      if (modeActive(host, index, mode)) {
        choice.active++;
      }
    }
  }
  return [...choices.values()];
}

export function setMode(
  host: FileItemHost,
  indices: readonly number[],
  mode: string,
  active: boolean
): void {
  for (const index of indices) {
    if (modeActive(host, index, mode) !== active) {
      host.toggleUniversalRenderMode(index, mode);
    }
  }
}
