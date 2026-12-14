/**
 * Splits a model's relative resource reference (a glTF `uri`, an OBJ `mtllib`
 * or texture name) into folder segments. Hosts that read companions from disk
 * accept only files at or below the model's own folder, so absolute paths,
 * `.` and `..` are refused here before anything is requested. Each host checks
 * the resolved path again.
 */
export function companionSegments(relative: string): string[] {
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
  return segments;
}
