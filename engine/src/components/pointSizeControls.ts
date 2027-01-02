import type { FileEntry } from '../state/fileEntries';
import type { SpatialData } from '../interfaces';

export const POINT_SIZE_STEP = 0.0001;

/** A fixed range per file. Following the live size compounds every step of a drag. */
export function pointSizeLimit(openingSize: number): number {
  return Math.max(0.1, openingSize * 4);
}

export function hasPointSize(data: SpatialData | null): boolean {
  return !!data && !data.sceneModel && data.metadata?.volumeRenderMode !== 'voxels';
}

/** All Sizes and Shift-drag should affect exactly the rows with a Point Size control. */
export function pointSizeTargets(
  entries: readonly FileEntry[],
  ids?: ReadonlySet<number>
): number[] {
  const targets: number[] = [];
  entries.forEach((entry, index) => {
    if (ids && !ids.has(entry.id)) {
      return;
    }
    if (entry.spatial && !entry.state.splatModeActive && hasPointSize(entry.spatial.data)) {
      targets.push(index);
    }
  });
  return targets;
}
