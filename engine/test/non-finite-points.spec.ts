import { expect, test } from '@playwright/test';

/**
 * A single NaN or infinite coordinate used to turn the bounding box, the
 * bounding sphere and the fitted camera into NaN, leaving the whole view
 * blank. Formats that keep such rows (point lists and meshes, whose indices
 * pin every vertex) must still frame the finite points: here (1,2,3) and
 * (7,8,9), so the box centre is (4,5,6).
 */
function npy(rows: number[][]): Buffer {
  let header = `{'descr': '<f4', 'fortran_order': False, 'shape': (${rows.length}, 3), }`;
  header += ' '.repeat(63 - ((10 + header.length) % 64)) + '\n';
  const prefix = Buffer.from([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, 0, 0]);
  prefix.writeUInt16LE(header.length, 8);
  return Buffer.concat([
    prefix,
    Buffer.from(header, 'latin1'),
    Buffer.from(new Float32Array(rows.flat()).buffer),
  ]);
}

function stl(): Buffer {
  const data = Buffer.alloc(84 + 50);
  data.writeUInt32LE(1, 80);
  [0, 0, 1, 1, 2, 3, NaN, 5, 6, 7, 8, 9].forEach((v, i) => data.writeFloatLE(v, 84 + i * 4));
  return data;
}

const files: [string, Buffer][] = [
  ['nan.xyz', Buffer.from('1 2 3\nnan 5 6\n7 8 9\n')],
  ['inf.xyz', Buffer.from('1 2 3\ninf 5 6\n7 8 -inf\n7 8 9\n')],
  ['nan.pts', Buffer.from('3\n1 2 3 10 1 2 3\nnan 5 6 10 1 2 3\n7 8 9 10 1 2 3\n')],
  [
    'nan.npy',
    npy([
      [1, 2, 3],
      [NaN, 5, 6],
      [7, 8, 9],
    ]),
  ],
  ['nan.obj', Buffer.from('v 1 2 3\nv nan 5 6\nv 7 8 9\nf 1 2 3\n')],
  ['nan.off', Buffer.from('OFF\n3 1 0\n1 2 3\nnan 5 6\n7 8 9\n3 0 1 2\n')],
  ['nan.stl', stl()],
];

for (const [name, buffer] of files) {
  test(`${name} frames its finite points`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.fileEntries.all.length), {
        timeout: 15000,
      })
      .toBe(1);
    const state = await page.evaluate(() => {
      const v = (window as any).visualizer;
      const spheres: number[][] = [];
      v.fileEntries.all[0].spatial.object.traverse((o: any) => {
        const sphere = o.geometry?.boundingSphere;
        if (sphere) {
          spheres.push([...sphere.center.toArray(), sphere.radius]);
        }
      });
      return { camera: v.camera.position.toArray(), target: v.controls.target.toArray(), spheres };
    });
    expect(state.spheres.length).toBeGreaterThan(0);
    for (const sphere of state.spheres) {
      expect(sphere.every(Number.isFinite)).toBe(true);
    }
    expect(state.camera.every(Number.isFinite)).toBe(true);
    expect(state.target.map((v: number) => +v.toFixed(3))).toEqual([4, 5, 6]);
    expect(errors).toEqual([]);
  });
}
