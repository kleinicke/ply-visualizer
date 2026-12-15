import * as assert from 'assert';
import * as THREE from 'three';
import { computeVertexNormals } from '../../../engine/src/visualization/vertexNormals';

/** A small deterministic generator, so failures reproduce. */
function random(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function mesh(
  vertices: number,
  faces: number,
  IndexArray: typeof Uint16Array | typeof Uint32Array
): THREE.BufferGeometry {
  const next = random(vertices * 31 + faces);
  const positions = new Float32Array(vertices * 3).map(() => (next() - 0.5) * 1000);
  const indices = new IndexArray(faces * 3).map(() => Math.floor(next() * vertices));
  // Degenerate faces that repeat a corner, and one with all three the same.
  indices.set([1, 1, 2, 3, 4, 3, 5, 5, 5], 0);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

function bits(geometry: THREE.BufferGeometry): Uint32Array {
  const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
  return new Uint32Array((normal.array as Float32Array).slice().buffer);
}

suite('Vertex normals', () => {
  for (const [label, IndexArray] of [
    ['32-bit', Uint32Array],
    ['16-bit', Uint16Array],
  ] as const) {
    test(`match three bit for bit with a ${label} index`, () => {
      const expected = mesh(500, 3000, IndexArray);
      expected.computeVertexNormals();
      const actual = mesh(500, 3000, IndexArray);
      computeVertexNormals(actual);
      assert.deepStrictEqual(bits(actual), bits(expected));
    });
  }

  test('defer to three for a mesh without an index', () => {
    const geometry = mesh(30, 10, Uint32Array);
    geometry.setIndex(null);
    computeVertexNormals(geometry);
    const expected = mesh(30, 10, Uint32Array);
    expected.setIndex(null);
    expected.computeVertexNormals();
    assert.deepStrictEqual(bits(geometry), bits(expected));
  });
});
