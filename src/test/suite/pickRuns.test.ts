import * as assert from 'assert';
import * as THREE from 'three';
import {
  BOX_POINTS,
  CHUNKED_MIN_POINTS,
  pointBounds,
  retainChunkBounds,
  whenPointBounds,
} from '../../../engine/src/visualization/chunkBounds';
import { visitPickRuns, type PickView } from '../../../engine/src/utils/pickRuns';

const WIDTH = 1200;
const HEIGHT = 800;
const POINT_SIZE = 0.05;

/** The selection radius of an attenuated point: it shrinks with depth. */
function radiusAt(depth: number): number {
  const size = (POINT_SIZE * HEIGHT * 0.5) / Math.max(depth, 0.001);
  return Math.min(150, size * 0.5 + 3 + Math.min(20, size * 0.2));
}

/** The front-most rule of `SelectionManager.pickPointScreenSpace`. */
function pick(position: THREE.BufferAttribute, view: PickView, withBounds: boolean) {
  const p = position.array as Float32Array;
  const m = view.mvp;
  let index = -1;
  let depth = Infinity;
  let distance = Infinity;
  let scanned = 0;
  visitPickRuns(
    withBounds ? pointBounds(position) : null,
    position.count,
    view,
    () => depth,
    (start, end, maxRadiusSq) => {
      scanned += end - start;
      for (let i = start; i < end; i++) {
        const x = p[i * 3];
        const y = p[i * 3 + 1];
        const z = p[i * 3 + 2];
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (!(w >= 1e-6)) {
          continue;
        }
        const dx =
          (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5) * view.width - view.mouseX;
        const dy =
          (((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * -0.5 + 0.5) * view.height - view.mouseY;
        const d = dx * dx + dy * dy;
        if (!(d <= maxRadiusSq) || d > view.radiusAt(w) ** 2 || w > depth) {
          continue;
        }
        if (w === depth && (d > distance || (d === distance && i > index))) {
          continue;
        }
        index = i;
        depth = w;
        distance = d;
      }
    }
  );
  return { hit: `${index}@${depth}`, index, scanned };
}

/** A wavy ground scanned line by line, or the same points in random order. */
function cloud(shuffled: boolean): THREE.BufferAttribute {
  const count = CHUNKED_MIN_POINTS + 3 * BOX_POINTS + 17;
  const positions = new Float32Array(count * 3);
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const x = (i % 4500) / 45 - 50;
    const y = Math.floor(i / 4500) * 0.8 - 50;
    positions.set([x, y, 3 * Math.sin(x / 7) + (random() < 0.2 ? random() * 6 : 0)], i * 3);
  }
  // Exact duplicates tie in depth and distance: the lowest index must win.
  positions.copyWithin(300_000 * 3, 200_000 * 3, 210_000 * 3);
  // One box without any finite point, and a few invalid points: an infinite one
  // leaves its box unbounded, so that box is always scanned.
  positions.fill(NaN, 7 * BOX_POINTS * 3, 8 * BOX_POINTS * 3);
  for (let i = 0; i < count; i += 49_999) {
    positions[i * 3 + 1] = i % 2 ? NaN : Infinity;
  }
  if (shuffled) {
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      for (let axis = 0; axis < 3; axis++) {
        const value = positions[i * 3 + axis];
        positions[i * 3 + axis] = positions[j * 3 + axis];
        positions[j * 3 + axis] = value;
      }
    }
  }
  return new THREE.BufferAttribute(positions, 3);
}

suite('Pick runs', function () {
  this.timeout(60000);

  for (const shuffled of [false, true]) {
    test(`give the full scan's hit for points in ${shuffled ? 'random' : 'scan'} order`, async () => {
      const position = cloud(shuffled);
      retainChunkBounds(new Set([position]));
      assert.strictEqual(await whenPointBounds(position), true);
      const camera = new THREE.PerspectiveCamera(60, WIDTH / HEIGHT, 0.01, 1000);
      let hits = 0;
      let share = 0;
      let views = 0;
      // From above, at a slant, close to the ground and inside the cloud.
      for (const from of [
        [0, 0, 90],
        [40, -90, 40],
        [0, -49, 6],
        [3, 2, 1],
      ]) {
        camera.position.set(from[0], from[1], from[2]);
        camera.up.set(0, 1, 0.1);
        camera.lookAt(2, 10, 0);
        camera.updateMatrixWorld();
        const mvp = new THREE.Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse
        ).elements;
        for (let click = 0; click < 12; click++) {
          const view: PickView = {
            mvp,
            width: WIDTH,
            height: HEIGHT,
            mouseX: ((click * 397) % WIDTH) + 0.5,
            mouseY: ((click * 263) % HEIGHT) + 0.25,
            radiusAt,
          };
          const full = pick(position, view, false);
          const bounded = pick(position, view, true);
          assert.strictEqual(bounded.hit, full.hit, `from ${from} click ${click}`);
          hits += full.index >= 0 ? 1 : 0;
          share += bounded.scanned / full.scanned;
          views++;
        }
      }
      assert.ok(hits > 15, `only ${hits} hits`);
      if (!shuffled) {
        assert.ok(share / views < 0.2, `scanned ${((share / views) * 100).toFixed(1)}% of points`);
      }
    });
  }

  test('bounds given up for a cloud that is not drawn settle their waiters', async () => {
    const position = new THREE.BufferAttribute(new Float32Array(CHUNKED_MIN_POINTS * 3), 3);
    retainChunkBounds(new Set());
    assert.strictEqual(await whenPointBounds(position), false);
    // Drawn again, a new request completes them.
    retainChunkBounds(new Set([position]));
    assert.strictEqual(await whenPointBounds(position), true);
    // An edit while they are rebuilt makes the running work obsolete.
    position.needsUpdate = true;
    const obsolete = whenPointBounds(position);
    position.needsUpdate = true;
    assert.strictEqual(await whenPointBounds(position), true);
    assert.strictEqual(await obsolete, false);
  });
});
