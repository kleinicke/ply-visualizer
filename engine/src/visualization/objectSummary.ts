/**
 * The Info tab's count of what is loaded, by what each object is. The list
 * used to call every file a "Pointcloud", meshes included.
 */
export function objectSummary(
  files: readonly { faceCount: number }[],
  poseGroupCount: number,
  cameraGroupCount: number
): string {
  const meshes = files.filter(file => file.faceCount > 0).length;
  const parts = [
    count(files.length - meshes, 'point cloud'),
    count(meshes, 'mesh', 'meshes'),
    count(poseGroupCount, 'pose set'),
    count(cameraGroupCount, 'camera set'),
  ].filter(part => part !== null);
  return parts.join(', ');
}

function count(n: number, singular: string, plural = `${singular}s`): string | null {
  return n > 0 ? `${n} ${n === 1 ? singular : plural}` : null;
}
