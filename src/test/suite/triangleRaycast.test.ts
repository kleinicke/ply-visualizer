import * as assert from 'assert';
import * as THREE from 'three';
import {
  FAST_RAYCAST_MIN_TRIANGLES,
  prepareTriangleRaycast,
  raycastTriangleMesh,
} from '../../../engine/src/utils/triangleRaycast';

/** A small deterministic generator, so failures reproduce. */
function random(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

/**
 * A wavy height-field grid (the shape of a scanned surface) followed by a few
 * thousand random triangles, a duplicated triangle (an exact distance tie) and
 * degenerate ones, so every branch of the triangle test is exercised.
 */
function buildMesh(seed: number, indexArray: typeof Uint16Array | typeof Uint32Array): THREE.Mesh {
  const next = random(seed);
  const side = indexArray === Uint16Array ? 180 : 140;
  const grid = side * side;
  const extra = 6000;
  const positions = new Float32Array((grid + extra * 3) * 3);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const o = (y * side + x) * 3;
      positions[o] = x / side - 0.5;
      positions[o + 1] = y / side - 0.5;
      positions[o + 2] = 0.05 * Math.sin(x * 0.3) * Math.cos(y * 0.2) + 0.002 * next();
    }
  }
  for (let i = grid * 3; i < positions.length; i++) {
    positions[i] = next() - 0.5;
  }
  const indices: number[] = [];
  for (let y = 0; y + 1 < side; y++) {
    for (let x = 0; x + 1 < side; x++) {
      const a = y * side + x;
      indices.push(a, a + 1, a + side, a + 1, a + side + 1, a + side);
    }
  }
  for (let t = 0; t < extra; t++) {
    const v = grid + t * 3;
    indices.push(v, v + 1, v + 2);
  }
  // An exact tie: the same triangle twice. The lower one must win.
  indices.push(indices[30], indices[31], indices[32]);
  // Degenerate: a repeated corner, and all three the same.
  indices.push(5, 5, 6, 7, 7, 7);
  assert.ok(indices.length / 3 >= FAST_RAYCAST_MIN_TRIANGLES);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(new indexArray(indices), 1));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.position.set(next() * 4 - 2, next() * 4 - 2, next() * 4 - 2);
  mesh.rotation.set(next() * 6, next() * 6, next() * 6);
  mesh.scale.set(0.5 + next() * 3, 0.5 + next() * 3, 0.5 + next() * 3);
  mesh.updateMatrixWorld(true);
  return mesh;
}

/** What `SelectionManager.selectTriangleMesh` took from three: the first unclipped hit. */
function reference(
  mesh: THREE.Mesh,
  raycaster: THREE.Raycaster,
  planes: THREE.Plane[]
): THREE.Intersection | null {
  (globalThis as { __PLY_DISABLE_FAST_MESH_PICK__?: boolean }).__PLY_DISABLE_FAST_MESH_PICK__ =
    true;
  try {
    return (
      raycaster
        .intersectObject(mesh, false)
        .find(hit => !planes.some(plane => plane.distanceToPoint(hit.point) < 0)) ?? null
    );
  } finally {
    delete (globalThis as { __PLY_DISABLE_FAST_MESH_PICK__?: boolean })
      .__PLY_DISABLE_FAST_MESH_PICK__;
  }
}

function aimAt(mesh: THREE.Mesh, next: () => number, raycaster: THREE.Raycaster): void {
  const target = new THREE.Vector3(next() - 0.5, next() - 0.5, (next() - 0.5) * 0.2).applyMatrix4(
    mesh.matrixWorld
  );
  const origin = new THREE.Vector3(next() - 0.5, next() - 0.5, next() - 0.5)
    .normalize()
    .multiplyScalar(3 + next() * 8)
    .add(target);
  raycaster.set(origin, target.clone().sub(origin).normalize());
}

suite('Triangle mesh raycast for picking', () => {
  for (const indexArray of [Uint16Array, Uint32Array]) {
    for (const side of [THREE.DoubleSide, THREE.FrontSide, THREE.BackSide]) {
      test(`matches three exactly (${indexArray.name}, side ${side})`, () => {
        const mesh = buildMesh(side * 7 + indexArray.BYTES_PER_ELEMENT, indexArray);
        (mesh.material as THREE.Material).side = side;
        const next = random(99 + side);
        const raycaster = new THREE.Raycaster();
        let hits = 0;
        for (let i = 0; i < 150; i++) {
          aimAt(mesh, next, raycaster);
          const planes =
            i % 3 === 0
              ? [
                  new THREE.Plane(
                    new THREE.Vector3(next() - 0.5, next() - 0.5, next() - 0.5).normalize(),
                    next() - 0.5
                  ).applyMatrix4(mesh.matrixWorld),
                ]
              : [];
          const expected = reference(mesh, raycaster, planes);
          const actual = raycastTriangleMesh(mesh, raycaster, planes);
          assert.notStrictEqual(actual, undefined, 'the mesh takes the fast path');
          if (!expected) {
            assert.strictEqual(actual, null, `ray ${i}: three found no hit`);
            continue;
          }
          hits++;
          assert.ok(actual, `ray ${i}: three hit face ${expected.faceIndex}`);
          assert.strictEqual(actual.distance, expected.distance, `ray ${i} distance`);
          assert.deepStrictEqual(actual.point.toArray(), expected.point.toArray(), `ray ${i}`);
          assert.strictEqual(actual.triangle, expected.faceIndex, `ray ${i} triangle`);
        }
        assert.ok(hits > 60, `enough rays hit the mesh (${hits})`);
      });
    }
  }

  test('boxes built in the background give the same hits as boxes built on demand', async () => {
    const mesh = buildMesh(11, Uint32Array);
    prepareTriangleRaycast(mesh);
    // Let the background pass run partway or fully; picking completes the rest.
    await new Promise(resolve => setTimeout(resolve, 300));
    const next = random(23);
    const raycaster = new THREE.Raycaster();
    for (let i = 0; i < 40; i++) {
      aimAt(mesh, next, raycaster);
      const expected = reference(mesh, raycaster, []);
      const actual = raycastTriangleMesh(mesh, raycaster, []);
      assert.strictEqual(
        actual?.point.toArray().join() ?? null,
        expected?.point.toArray().join() ?? null
      );
    }
  });

  test('the lower of two identical triangles wins the tie', () => {
    const mesh = buildMesh(3, Uint32Array);
    const index = mesh.geometry.index!;
    const last = index.count / 3 - 3; // the duplicated triangle
    const corner = (k: number) =>
      new THREE.Vector3()
        .fromBufferAttribute(mesh.geometry.getAttribute('position') as THREE.BufferAttribute, k)
        .applyMatrix4(mesh.matrixWorld);
    const centre = corner(index.getX(30))
      .add(corner(index.getX(31)))
      .add(corner(index.getX(32)))
      .divideScalar(3);
    const raycaster = new THREE.Raycaster();
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
    raycaster.set(centre.clone().addScaledVector(normal, 1e-3), normal.clone().negate());
    const expected = reference(mesh, raycaster, []);
    const actual = raycastTriangleMesh(mesh, raycaster, []);
    assert.ok(expected && actual);
    assert.strictEqual(actual.triangle, expected.faceIndex);
    assert.strictEqual(actual.triangle, 10, 'not the duplicate at the end');
    assert.ok(last > 10);
  });

  test('honours the draw range and falls back where three must decide', () => {
    const mesh = buildMesh(5, Uint32Array);
    const next = random(17);
    const raycaster = new THREE.Raycaster();
    mesh.geometry.setDrawRange(3 * 4000, 3 * 36000);
    for (let i = 0; i < 60; i++) {
      aimAt(mesh, next, raycaster);
      const expected = reference(mesh, raycaster, []);
      const actual = raycastTriangleMesh(mesh, raycaster, []);
      assert.strictEqual(
        actual?.point.toArray().join() ?? null,
        expected?.point.toArray().join() ?? null
      );
    }
    mesh.geometry.setDrawRange(1, Infinity);
    assert.strictEqual(raycastTriangleMesh(mesh, raycaster, []), undefined, 'partial triangle');
    mesh.geometry.setDrawRange(0, Infinity);

    const positions = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    positions.setX(0, NaN);
    positions.needsUpdate = true;
    assert.strictEqual(raycastTriangleMesh(mesh, raycaster, []), undefined, 'NaN coordinate');
    positions.setX(0, 0);
    positions.needsUpdate = true;
    assert.notStrictEqual(raycastTriangleMesh(mesh, raycaster, []), undefined, 'edit re-checked');

    mesh.geometry.addGroup(0, 30, 0);
    assert.strictEqual(raycastTriangleMesh(mesh, raycaster, []), undefined, 'groups');
  });
});
