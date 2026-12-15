/**
 * Nearest visible ray hit on a large indexed triangle mesh, for double-click
 * picking (`SelectionManager.selectTriangleMesh`).
 *
 * three.js `Mesh.raycast` tests every triangle and allocates an intersection
 * object (with face, normal and uv) for each hit, then sorts them: about 180 ms
 * per pick on a 4M-triangle mesh. Picking needs only the nearest hit that no
 * clipping plane removes. This module returns exactly that hit, bit for bit:
 *
 * - the same early-outs as `Mesh.raycast` (world bounding sphere, local
 *   bounding box), the same local-space ray, and the same watertight
 *   `Ray.intersectTriangle` arithmetic, operation for operation in f64;
 * - the same world point (`Vector3.applyMatrix4`) and distance
 *   (`Vector3.distanceTo`), and on equal distances the lowest triangle wins,
 *   as the stable sort over three's in-order results does.
 *
 * What it adds is a box per run of `CHUNK_TRIANGLES` consecutive triangles,
 * built once per geometry version. A chunk whose (padded) box the ray misses
 * holds no triangle the ray can hit, so it is skipped; the rest are scanned in
 * index order with no allocation.
 *
 * Only plain meshes take this path: one material, no groups, no morph targets,
 * not skinned or instanced, an unmodified `raycast`, float positions and an
 * integer index. A geometry with a non-finite coordinate stays on three's path
 * too, because three keeps NaN-distance hits whose order its sort leaves
 * undefined. Everything else returns `undefined` and is raycast by three.
 */
import * as THREE from 'three';

/** Triangles per bounding box: about 4,000 boxes for a 4M-triangle mesh. */
export const CHUNK_TRIANGLES = 1024;
/** Smaller meshes are raycast by three; the boxes would not pay for themselves. */
export const FAST_RAYCAST_MIN_TRIANGLES = 1 << 15;

interface TriangleBoxes {
  positionVersion: number;
  indexVersion: number;
  start: number;
  end: number;
  /** min xyz, max xyz per chunk; complete once `next` reaches the chunk count. */
  boxes: Float32Array;
  next: number;
  /** False once a coordinate or index three would read as NaN is seen. */
  finite: boolean;
  scheduled: boolean;
}

const cache = new WeakMap<THREE.BufferGeometry, TriangleBoxes>();

/** Longest a background slice of the box pass may hold the main thread. */
const SLICE_MS = 4;
/** Let a freshly loaded mesh draw its first frames before the pass starts. */
const SETTLE_MS = 250;

export interface TriangleHit {
  /** World-space hit point, as three's `intersection.point`. */
  point: THREE.Vector3;
  /** World-space distance from the ray origin, as three's `intersection.distance`. */
  distance: number;
  /** Index of the triangle's first corner in the index buffer, divided by three. */
  triangle: number;
}

const _sphere = new THREE.Sphere();
const _ray = new THREE.Ray();
const _sphereHitAt = new THREE.Vector3();
const _inverse = new THREE.Matrix4();
const _world = new THREE.Vector3();

function disableFastPath(): boolean {
  return (
    (globalThis as { __PLY_DISABLE_FAST_MESH_PICK__?: boolean }).__PLY_DISABLE_FAST_MESH_PICK__ ===
    true
  );
}

/** The index range three visits, or null when the mesh needs three's path. */
function eligibleRange(mesh: THREE.Mesh): { start: number; end: number } | null {
  const m = mesh as THREE.Mesh & {
    isSkinnedMesh?: boolean;
    isInstancedMesh?: boolean;
    isBatchedMesh?: boolean;
  };
  if (
    m.isSkinnedMesh ||
    m.isInstancedMesh ||
    m.isBatchedMesh ||
    mesh.raycast !== THREE.Mesh.prototype.raycast ||
    !mesh.material ||
    Array.isArray(mesh.material)
  ) {
    return null;
  }
  const geometry = mesh.geometry;
  const index = geometry?.index;
  const position = geometry?.attributes.position as THREE.BufferAttribute | undefined;
  if (
    !index ||
    !position ||
    geometry.groups.length > 0 ||
    geometry.morphAttributes.position ||
    (position as unknown as { isInterleavedBufferAttribute?: boolean })
      .isInterleavedBufferAttribute ||
    !(position.array instanceof Float32Array) ||
    position.itemSize !== 3 ||
    position.normalized ||
    !(index.array instanceof Uint32Array || index.array instanceof Uint16Array) ||
    index.itemSize !== 1
  ) {
    return null;
  }
  const drawRange = geometry.drawRange;
  const start = Math.max(0, drawRange.start);
  const end = Math.min(index.count, drawRange.start + drawRange.count);
  // A partial last triangle would read past the index, which three turns into
  // a NaN hit; leave such ranges to three.
  if (!Number.isInteger(start) || (end - start) % 3 !== 0) {
    return null;
  }
  if ((end - start) / 3 < FAST_RAYCAST_MIN_TRIANGLES) {
    return null;
  }
  return { start, end };
}

function boxesEntry(geometry: THREE.BufferGeometry, start: number, end: number): TriangleBoxes {
  const index = geometry.index!;
  const position = geometry.attributes.position as THREE.BufferAttribute;
  let entry = cache.get(geometry);
  if (
    !entry ||
    entry.positionVersion !== position.version ||
    entry.indexVersion !== index.version ||
    entry.start !== start ||
    entry.end !== end
  ) {
    entry = {
      positionVersion: position.version,
      indexVersion: index.version,
      start,
      end,
      boxes: new Float32Array(Math.ceil((end - start) / 3 / CHUNK_TRIANGLES) * 6),
      next: 0,
      finite: true,
      scheduled: false,
    };
    cache.set(geometry, entry);
  }
  return entry;
}

/** Fill boxes from `entry.next` until done or `deadline` (performance.now()). */
function buildBoxes(geometry: THREE.BufferGeometry, entry: TriangleBoxes, deadline: number): void {
  const indices = geometry.index!.array as Uint32Array | Uint16Array;
  const position = geometry.attributes.position as THREE.BufferAttribute;
  const positions = position.array as Float32Array;
  const vertexCount = position.count;
  const boxes = entry.boxes;
  const chunks = boxes.length / 6;
  while (entry.finite && entry.next < chunks) {
    const first = entry.start + entry.next * CHUNK_TRIANGLES * 3;
    const last = Math.min(entry.end, first + CHUNK_TRIANGLES * 3);
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let i = first; i < last; i++) {
      const o = indices[i] * 3;
      const x = positions[o];
      const y = positions[o + 1];
      const z = positions[o + 2];
      // x - x is NaN for NaN, for either infinity and for an index past the
      // end (undefined), all of which three turns into NaN hits.
      if (x - x !== 0 || y - y !== 0 || z - z !== 0 || indices[i] >= vertexCount) {
        entry.finite = false;
        return;
      }
      if (x < minX) {
        minX = x;
      }
      if (x > maxX) {
        maxX = x;
      }
      if (y < minY) {
        minY = y;
      }
      if (y > maxY) {
        maxY = y;
      }
      if (z < minZ) {
        minZ = z;
      }
      if (z > maxZ) {
        maxZ = z;
      }
    }
    const o = entry.next * 6;
    boxes[o] = minX;
    boxes[o + 1] = minY;
    boxes[o + 2] = minZ;
    boxes[o + 3] = maxX;
    boxes[o + 4] = maxY;
    boxes[o + 5] = maxZ;
    entry.next++;
    if (performance.now() >= deadline) {
      return;
    }
  }
}

/**
 * Start building a mesh's boxes in short background slices, so the first pick
 * does not pay for them (about 60 ms on a 4M-triangle mesh). Picking finishes
 * whatever is left synchronously. Ineligible meshes are ignored.
 */
export function prepareTriangleRaycast(mesh: THREE.Mesh): void {
  const range = eligibleRange(mesh);
  if (!range) {
    return;
  }
  const geometry = mesh.geometry;
  const entry = boxesEntry(geometry, range.start, range.end);
  const step = (delay: number) => {
    entry.scheduled = true;
    setTimeout(() => {
      entry.scheduled = false;
      // Replaced or edited meanwhile: a later pick starts again.
      if (cache.get(geometry) !== entry || !entry.finite) {
        return;
      }
      buildBoxes(geometry, entry, performance.now() + SLICE_MS);
      if (entry.finite && entry.next < entry.boxes.length / 6) {
        step(0);
      }
    }, delay);
  };
  if (!entry.scheduled && entry.next < entry.boxes.length / 6) {
    step(SETTLE_MS);
  }
}

/**
 * The nearest hit of `raycaster` on `mesh`'s own triangles (not its children)
 * that no clipping plane removes; `null` when there is none, and `undefined`
 * when the mesh is not eligible and must be raycast by three instead.
 *
 * The caller checks `mesh.layers` as three's `intersectObject` does.
 */
export function raycastTriangleMesh(
  mesh: THREE.Mesh,
  raycaster: THREE.Raycaster,
  clippingPlanes: readonly THREE.Plane[] = []
): TriangleHit | null | undefined {
  if (disableFastPath()) {
    return undefined;
  }
  const range = eligibleRange(mesh);
  if (!range) {
    return undefined;
  }
  const geometry = mesh.geometry;
  const entry = boxesEntry(geometry, range.start, range.end);
  if (!entry.finite) {
    return undefined;
  }
  const matrixWorld = mesh.matrixWorld;

  // Mesh.raycast's early-outs, verbatim.
  if (geometry.boundingSphere === null) {
    geometry.computeBoundingSphere();
  }
  _sphere.copy(geometry.boundingSphere!);
  _sphere.applyMatrix4(matrixWorld);
  _ray.copy(raycaster.ray).recast(raycaster.near);
  if (_sphere.containsPoint(_ray.origin) === false) {
    if (_ray.intersectSphere(_sphere, _sphereHitAt) === null) {
      return null;
    }
    if (_ray.origin.distanceToSquared(_sphereHitAt) > (raycaster.far - raycaster.near) ** 2) {
      return null;
    }
  }
  _inverse.copy(matrixWorld).invert();
  _ray.copy(raycaster.ray).applyMatrix4(_inverse);
  if (geometry.boundingBox !== null && _ray.intersectsBox(geometry.boundingBox) === false) {
    return null;
  }

  // Whatever the background pass has not built yet. A mesh found to hold a
  // non-finite coordinate here goes to three, whose early-outs above are the
  // same ones, so returning undefined after them changes nothing.
  buildBoxes(geometry, entry, Infinity);
  if (!entry.finite) {
    return undefined;
  }
  const boxes = entry.boxes;

  const material = mesh.material as THREE.Material;
  // checkIntersection: BackSide tests (c, b, a) with culling, FrontSide
  // (a, b, c) with culling, DoubleSide (a, b, c) without.
  const reverse = material.side === THREE.BackSide;
  const backfaceCulling = material.side === THREE.BackSide || material.side === THREE.FrontSide;

  const ox = _ray.origin.x;
  const oy = _ray.origin.y;
  const oz = _ray.origin.z;
  const dx = _ray.direction.x;
  const dy = _ray.direction.y;
  const dz = _ray.direction.z;

  // Ray.intersectTriangle's axis permutation depends on the ray only.
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  const adz = Math.abs(dz);
  let kx: number;
  let ky: number;
  let kz: number;
  let dkx: number;
  let dky: number;
  let dkz: number;
  if (adx >= ady && adx >= adz) {
    kz = 0;
    dkz = dx;
    if (dx >= 0) {
      kx = 1;
      ky = 2;
    } else {
      kx = 2;
      ky = 1;
    }
  } else if (ady >= adz) {
    kz = 1;
    dkz = dy;
    if (dy >= 0) {
      kx = 2;
      ky = 0;
    } else {
      kx = 0;
      ky = 2;
    }
  } else {
    kz = 2;
    dkz = dz;
    if (dz >= 0) {
      kx = 0;
      ky = 1;
    } else {
      kx = 1;
      ky = 0;
    }
  }
  if (dkz === 0) {
    return null; // a zero direction has no maximal axis and cannot intersect
  }
  const direction = [dx, dy, dz];
  const origin = [ox, oy, oz];
  dkx = direction[kx];
  dky = direction[ky];
  const okx = origin[kx];
  const oky = origin[ky];
  const okz = origin[kz];
  const sx = dkx / dkz;
  const sy = dky / dkz;
  const sz = 1 / dkz;

  // Slab test per chunk. The box is padded so rounding in either test can
  // never drop a chunk holding a triangle the exact test would hit; a NaN
  // anywhere keeps the chunk.
  const invDx = 1 / dx;
  const invDy = 1 / dy;
  const invDz = 1 / dz;
  const originScale = Math.max(Math.abs(ox), Math.abs(oy), Math.abs(oz));

  const indices = geometry.index!.array as Uint32Array | Uint16Array;
  const positions = (geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
  const e = matrixWorld.elements;
  const worldOrigin = raycaster.ray.origin;
  const wox = worldOrigin.x;
  const woy = worldOrigin.y;
  const woz = worldOrigin.z;
  const near = raycaster.near;
  const far = raycaster.far;

  let bestDistance = Infinity;
  let bestTriangle = -1;
  let bestX = 0;
  let bestY = 0;
  let bestZ = 0;

  const chunks = boxes.length / 6;
  for (let chunk = 0; chunk < chunks; chunk++) {
    const b = chunk * 6;
    const scale =
      Math.max(
        originScale,
        Math.abs(boxes[b]),
        Math.abs(boxes[b + 1]),
        Math.abs(boxes[b + 2]),
        Math.abs(boxes[b + 3]),
        Math.abs(boxes[b + 4]),
        Math.abs(boxes[b + 5])
      ) *
        1e-7 +
      1e-30;
    const tx1 = (boxes[b] - scale - ox) * invDx;
    const tx2 = (boxes[b + 3] + scale - ox) * invDx;
    const ty1 = (boxes[b + 1] - scale - oy) * invDy;
    const ty2 = (boxes[b + 4] + scale - oy) * invDy;
    const tz1 = (boxes[b + 2] - scale - oz) * invDz;
    const tz2 = (boxes[b + 5] + scale - oz) * invDz;
    const tNear = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2), Math.min(tz1, tz2));
    const tFar = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2), Math.max(tz1, tz2));
    if (tFar < tNear || tFar < 0) {
      continue;
    }

    const first = range.start + chunk * CHUNK_TRIANGLES * 3;
    const last = Math.min(range.end, first + CHUNK_TRIANGLES * 3);
    for (let i = first; i < last; i += 3) {
      const ia = (reverse ? indices[i + 2] : indices[i]) * 3;
      const ib = indices[i + 1] * 3;
      const ic = (reverse ? indices[i] : indices[i + 2]) * 3;

      // Vertices relative to the ray origin, read already permuted.
      const akx = positions[ia + kx] - okx;
      const aky = positions[ia + ky] - oky;
      const akz = positions[ia + kz] - okz;
      const bkx = positions[ib + kx] - okx;
      const bky = positions[ib + ky] - oky;
      const bkz = positions[ib + kz] - okz;
      const ckx = positions[ic + kx] - okx;
      const cky = positions[ic + ky] - oky;
      const ckz = positions[ic + kz] - okz;

      const ax = akx - sx * akz;
      const ay = aky - sy * akz;
      const bx = bkx - sx * bkz;
      const by = bky - sy * bkz;
      const cx = ckx - sx * ckz;
      const cy = cky - sy * ckz;

      const u = cx * by - cy * bx;
      const v = ax * cy - ay * cx;
      const w = bx * ay - by * ax;
      if (backfaceCulling) {
        if (u < 0 || v < 0 || w < 0) {
          continue;
        }
      } else if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) {
        continue;
      }
      const det = u + v + w;
      if (det === 0) {
        continue;
      }
      const tScaled = sz * (u * akz + v * bkz + w * ckz);
      if (det > 0 ? tScaled < 0 : tScaled > 0) {
        continue;
      }

      // Ray.at, then checkIntersection's world point and distance.
      const t = tScaled / det;
      const lx = ox + dx * t;
      const ly = oy + dy * t;
      const lz = oz + dz * t;
      const iw = 1 / (e[3] * lx + e[7] * ly + e[11] * lz + e[15]);
      const px = (e[0] * lx + e[4] * ly + e[8] * lz + e[12]) * iw;
      const py = (e[1] * lx + e[5] * ly + e[9] * lz + e[13]) * iw;
      const pz = (e[2] * lx + e[6] * ly + e[10] * lz + e[14]) * iw;
      const ddx = wox - px;
      const ddy = woy - py;
      const ddz = woz - pz;
      const distance = Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz);
      if (distance < near || distance > far || !(distance < bestDistance)) {
        continue;
      }
      if (clippingPlanes.length > 0) {
        _world.set(px, py, pz);
        if (clippingPlanes.some(plane => plane.distanceToPoint(_world) < 0)) {
          continue;
        }
      }
      bestDistance = distance;
      bestTriangle = (i - range.start) / 3;
      bestX = px;
      bestY = py;
      bestZ = pz;
    }
  }

  if (bestTriangle < 0) {
    return null;
  }
  return {
    point: new THREE.Vector3(bestX, bestY, bestZ),
    distance: bestDistance,
    triangle: bestTriangle,
  };
}
