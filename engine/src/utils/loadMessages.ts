/**
 * Wording for a file that could not be shown, shared by every host: the
 * standalone page, the webview, and the VS Code extension host (which posts
 * `loadingError`). One sentence per case, always naming the file.
 */

/** A 0-byte file is a failed copy or download, never a scene. */
export function emptyFileMessage(names: readonly string[]): string {
  return (
    `${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} empty (0 bytes). ` +
    'Check that the file was saved or copied completely.'
  );
}

/** "Failed to load NAME: reason", falling back to the format when no name is known. */
export function loadFailureMessage(
  fileName: string | undefined,
  reason: string,
  fileType?: string
): string {
  const subject = fileName || `the ${fileType || 'point cloud'} file`;
  return `Failed to load ${subject}: ${reason}`;
}

/** What a host's `loadingError` message says in the viewer. */
export function loadingErrorMessage(message: {
  fileName?: string;
  fileType?: string;
  error?: string;
  empty?: boolean;
}): string {
  if (message.empty && message.fileName) {
    return emptyFileMessage([message.fileName]);
  }
  return loadFailureMessage(message.fileName, message.error || 'Unknown error', message.fileType);
}
