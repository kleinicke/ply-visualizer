/**
 * Whether a LAS/LAZ file is COPC and should be streamed. Shared with the
 * extension host, so free of DOM, three.js and wasm imports.
 *
 * COPC is a LAZ file whose chunks form an octree, so the detail a view needs
 * can be read without the rest. Files that open whole keep doing so: a scan
 * streams only when it could not be shown otherwise, or when the user chose
 * streaming for large scans (`streamCopc` in the viewer defaults).
 */
import type { SpatialData } from '../interfaces';
import { lasHeaderPointCount } from '../parsers/lasAssembly';

/** The LAS 1.4 header, the header of the COPC info record and its body. */
export const COPC_HEAD_BYTES = 375 + 54 + 160;

/** What the joined cloud may hold: `MAX_JOINED_CLOUD_BYTES` / `LAS_JOINED_BYTES_PER_POINT` in the crate. */
export const MAX_WHOLE_POINTS = Math.floor((8 * 1024 ** 3) / 34);

/** With streaming switched on, smaller scans still open whole. */
export const STREAM_CHOICE_POINTS = 20_000_000;

export function isCopcHead(head: Uint8Array): boolean {
  const text = (at: number, value: string) =>
    [...value].every((char, i) => head[at + i] === char.charCodeAt(0));
  return (
    head.length >= COPC_HEAD_BYTES &&
    text(0, 'LASF') &&
    text(377, 'copc\0') &&
    head[393] === 1 &&
    head[394] === 0
  );
}

/** The file's point count when it is a COPC scan to stream, else null. */
export function streamedCopcPoints(head: Uint8Array, chosen: boolean): number | null {
  if (!isCopcHead(head)) {
    return null;
  }
  const points = lasHeaderPointCount(head);
  return points > (chosen ? STREAM_CHOICE_POINTS : MAX_WHOLE_POINTS) ? points : null;
}

/** The points of `data` are only those shown of a larger scan. */
export function isPartialScan(data: SpatialData): boolean {
  return !!data.copcScan && data.vertexCount < data.copcScan.pointCount;
}
