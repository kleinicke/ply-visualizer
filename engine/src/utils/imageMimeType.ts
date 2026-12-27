const MIME_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  bmp: 'image/bmp',
  gif: 'image/gif',
  tif: 'image/tiff',
  tiff: 'image/tiff',
};

/** MIME type for a colour image, by file name; undefined when the name does not say. */
export function imageMimeType(fileName: string): string | undefined {
  return MIME_TYPES[fileName.split('.').pop()!.toLowerCase()];
}
