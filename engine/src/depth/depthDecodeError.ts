import { errorText } from '../utils/errorText';

/**
 * A depth image whose pixels cannot be read. The message is a whole sentence
 * that names the file, so it is shown as it is.
 */
export class DepthDecodeError extends Error {
  constructor(fileName: string, cause: unknown) {
    super(
      `${fileName} could not be decoded, so it cannot become a point cloud: ${errorText(cause)}`
    );
    this.name = 'DepthDecodeError';
  }
}

/** What to show for a failed conversion: `prefix: reason`, or the decode error's own sentence. */
export function depthFailureText(prefix: string, error: unknown): string {
  return error instanceof DepthDecodeError ? error.message : `${prefix}: ${errorText(error)}`;
}
