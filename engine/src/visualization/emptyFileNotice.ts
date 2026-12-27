import type { SpatialData } from '../interfaces';

/**
 * A file that decodes to nothing still gets a row in the file list, over an
 * empty scene. Without a word from the viewer that looks like a rendering
 * fault, so say which files had nothing in them.
 *
 * Entries that carry their content elsewhere (scene models, volumes, splat
 * containers, camera-only captures) are not empty and are left alone.
 */
export function emptyFileNotice(files: readonly SpatialData[]): string | null {
  const names = files
    .filter(
      data =>
        !(data.vertexCount > 0) &&
        !(data.faceCount > 0) &&
        !data.sceneModel &&
        !data.isGaussianSplat &&
        !data.splatSource &&
        !carriesOtherContent(data.metadata)
    )
    .map(data => data.fileName || 'The file');
  if (names.length === 0) {
    return null;
  }
  const hint = 'The file may be empty, cut short, or not the format its extension says.';
  if (names.length === 1) {
    return `${names[0]} contains no points or faces, so there is nothing to display.\n${hint}`;
  }
  return `These files contain no points or faces, so there is nothing to display:\n${names
    .map(name => `• ${name}`)
    .join('\n')}\n${hint.replace('The file', 'A file')}`;
}

function carriesOtherContent(metadata: Record<string, unknown> | undefined): boolean {
  if (!metadata) {
    return false;
  }
  return (
    typeof metadata.volumeSessionId === 'string' ||
    !!metadata.colmapModel ||
    !!(metadata.stonexCameraFrames as unknown[] | undefined)?.length ||
    !!(metadata.e57Images as unknown[] | undefined)?.length
  );
}
