import { expect, test } from '@playwright/test';
import { autoConnectKnn, normalizePose } from '../src/pose';

test('auto-connected joints keep their two nearest neighbours, ties to the lower index', () => {
  // A 3x1 row plus a far point: 0-1 and 1-2 tie for joint 1. These are the
  // edges the sort-based version produced, in its order.
  const joints = [
    { x: 0, y: 0, z: 0 },
    { x: 1, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 },
    { x: 10, y: 0, z: 0 },
  ];
  expect(autoConnectKnn(joints, 1)).toEqual([
    [0, 1],
    [1, 2],
    [2, 3],
  ]);
  expect(autoConnectKnn(joints, 2)).toEqual([
    [0, 1],
    [0, 2],
    [1, 2],
    [2, 3],
    [1, 3],
  ]);
  expect(autoConnectKnn([], 2)).toEqual([]);
});

test('a long JSON point list is connected without sorting every distance', () => {
  const points = Array.from({ length: 4000 }, (_, i) => [i % 63, Math.floor(i / 63), i % 7]);
  const started = Date.now();
  const pose = normalizePose({ points });
  expect(pose.joints).toHaveLength(4000);
  expect(pose.edges.length).toBeGreaterThan(3999);
  // The full sort per joint took several seconds here.
  expect(Date.now() - started).toBeLessThan(1500);
});

test('skeleton lists with entries that are not pairs keep the readable ones', () => {
  const pose = normalizePose({
    joints: [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 1, z: 1 },
    ],
    edges: [null, [0, 1], 'x', [1]],
  });
  expect(pose.edges).toEqual([[0, 1]]);
});
