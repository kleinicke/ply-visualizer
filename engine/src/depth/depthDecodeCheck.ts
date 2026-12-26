import { findReader, readDepth, registerDefaultReaders } from './DepthRegistry';

/**
 * Design experiment `earlyDepthCheck`: decode the depth raster once before the
 * camera form, so damaged pixel data behind a valid header is reported before
 * anyone types intrinsics. The cost is a second decode of the file (the real
 * conversion decodes again with the chosen settings) and a copy of its bytes.
 */
export async function depthDecodeProblem(
  fileName: string,
  bytes: Uint8Array
): Promise<string | null> {
  if (!findReader(fileName)) {
    registerDefaultReaders();
  }
  if (!findReader(fileName)) {
    return null;
  }
  try {
    const result = await readDepth(fileName, bytes.slice().buffer);
    const { width, height } = result.image;
    if (!(width > 0) || !(height > 0)) {
      return `${fileName} has no pixels to convert (${width} × ${height}).`;
    }
    return null;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return `${fileName} could not be decoded, so it cannot become a point cloud: ${reason}`;
  }
}
