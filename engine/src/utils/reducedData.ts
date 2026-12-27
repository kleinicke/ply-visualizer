/**
 * Whether the browser asks pages to save data: Data Saver is on, or the link
 * is 2G. Optional prefetches (the website's idle decoder download, about
 * 580 KB) skip themselves then; the work happens on demand instead.
 */
export function prefersReducedData(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection;
  return connection?.saveData === true || /(^|-)2g$/.test(connection?.effectiveType ?? '');
}
