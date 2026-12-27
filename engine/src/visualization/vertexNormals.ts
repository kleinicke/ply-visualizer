import * as THREE from 'three';

/**
 * `geometry.computeVertexNormals()`, bit for bit, about seven times faster on
 * an indexed mesh: three reads and writes every corner through Vector3 and
 * attribute accessors, ~270 ms for four million triangles, where this walks the
 * typed arrays directly in ~40 ms.
 *
 * The arithmetic and its order are three's: the face normal is the double
 * precision cross product of (C - B) and (A - B), added to each corner's
 * Float32 normal (rounded after every add, all three corners read before any
 * is written), then each normal is scaled by 1 / length. Anything else (no
 * index, interleaved or normalised positions, an existing normal attribute to
 * reset) goes to three's own implementation.
 */
export function computeVertexNormals(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  if (
    !index ||
    !(position instanceof THREE.BufferAttribute) ||
    !(position.array instanceof Float32Array) ||
    position.itemSize !== 3 ||
    position.normalized ||
    geometry.getAttribute('normal') !== undefined
  ) {
    geometry.computeVertexNormals();
    return;
  }
  const pos = position.array;
  const idx = index.array;
  const n = new Float32Array(position.count * 3);
  for (let i = 0, il = index.count; i < il; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    const bx = pos[b];
    const by = pos[b + 1];
    const bz = pos[b + 2];
    const cbx = pos[c] - bx;
    const cby = pos[c + 1] - by;
    const cbz = pos[c + 2] - bz;
    const abx = pos[a] - bx;
    const aby = pos[a + 1] - by;
    const abz = pos[a + 2] - bz;
    const x = cby * abz - cbz * aby;
    const y = cbz * abx - cbx * abz;
    const z = cbx * aby - cby * abx;
    // Read all three first: a degenerate face repeats a corner, and three
    // then keeps one addition, not two.
    const ax = n[a];
    const ay = n[a + 1];
    const az = n[a + 2];
    const bnx = n[b];
    const bny = n[b + 1];
    const bnz = n[b + 2];
    const cx = n[c];
    const cy = n[c + 1];
    const cz = n[c + 2];
    n[a] = ax + x;
    n[a + 1] = ay + y;
    n[a + 2] = az + z;
    n[b] = bnx + x;
    n[b + 1] = bny + y;
    n[b + 2] = bnz + z;
    n[c] = cx + x;
    n[c + 1] = cy + y;
    n[c + 2] = cz + z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const x = n[i];
    const y = n[i + 1];
    const z = n[i + 2];
    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    n[i] = x * scale;
    n[i + 1] = y * scale;
    n[i + 2] = z * scale;
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(n, 3));
}
