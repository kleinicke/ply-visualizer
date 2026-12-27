import { test, expect } from '@playwright/test';

/**
 * Eye Dome Lighting Auto applies one rule to every format: a visible point
 * cloud whose active colours are a single colour is shaded, as an uncoloured
 * PLY is. Each case is a generated file of bare positions; a mesh stays out.
 */
const N = 400;
const pts: number[][] = [];
for (let i = 0; i < N; i++) {
  const a = i * 0.7,
    r = 1 + (i % 7) * 0.1;
  pts.push([Math.cos(a) * r, Math.sin(a) * r, (i % 13) * 0.05]);
}
const lines = (f: (p: number[]) => string) => pts.map(f).join('\n') + '\n';
function npy(): Buffer {
  const header = `{'descr': '<f4', 'fortran_order': False, 'shape': (${N}, 3), }`;
  let h = header;
  while ((10 + h.length + 1) % 64) h += ' ';
  h += '\n';
  const pre = Buffer.alloc(10);
  pre.write('\x93NUMPY', 0, 'latin1');
  pre[6] = 1;
  pre[7] = 0;
  pre.writeUInt16LE(h.length, 8);
  const body = Buffer.alloc(N * 12);
  pts.forEach((p, i) => p.forEach((v, j) => body.writeFloatLE(v, (i * 3 + j) * 4)));
  return Buffer.concat([pre, Buffer.from(h, 'latin1'), body]);
}
function gltf(binary: boolean): Buffer {
  const pos = Buffer.alloc(N * 12);
  pts.forEach((p, i) => p.forEach((v, j) => pos.writeFloatLE(v, (i * 3 + j) * 4)));
  const min = [0, 1, 2].map(j => Math.min(...pts.map(p => p[j]))),
    max = [0, 1, 2].map(j => Math.max(...pts.map(p => p[j])));
  const json: any = {
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    scene: 0,
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode: 0 }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: N, type: 'VEC3', min, max }],
    bufferViews: [{ buffer: 0, byteLength: pos.length }],
    buffers: [
      {
        byteLength: pos.length,
        ...(binary
          ? {}
          : { uri: 'data:application/octet-stream;base64,' + pos.toString('base64') }),
      },
    ],
  };
  if (!binary) return Buffer.from(JSON.stringify(json));
  let js = Buffer.from(JSON.stringify(json));
  while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]);
  const head = Buffer.alloc(12);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + js.length + 8 + pos.length, 8);
  const c = (len: number, type: string) => {
    const b = Buffer.alloc(8);
    b.writeUInt32LE(len, 0);
    b.write(type, 4);
    return b;
  };
  return Buffer.concat([head, c(js.length, 'JSON'), js, c(pos.length, 'BIN\0'), pos]);
}
const files: [string, Buffer][] = [
  [
    'pts.ply',
    Buffer.from(
      `ply\nformat ascii 1.0\nelement vertex ${N}\nproperty float x\nproperty float y\nproperty float z\nend_header\n` +
        lines(p => p.join(' '))
    ),
  ],
  ['pts.csv', Buffer.from('x,y,z\n' + lines(p => p.join(',')))],
  ['pts.xyz', Buffer.from(lines(p => p.join(' ')))],
  [
    'pts.pcd',
    Buffer.from(
      `# .PCD v0.7\nVERSION 0.7\nFIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH ${N}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS ${N}\nDATA ascii\n` +
        lines(p => p.join(' '))
    ),
  ],
  ['pts.pts', Buffer.from(`${N}\n` + lines(p => p.join(' ')))],
  ['pts.npy', npy()],
  ['pts.obj', Buffer.from(lines(p => 'v ' + p.join(' ')))],
  ['pts.off', Buffer.from(`OFF\n${N} 0 0\n` + lines(p => p.join(' ')))],
  ['pts.gltf', gltf(false)],
  ['pts.glb', gltf(true)],
];

async function eligibleAfterOpening(page, name: string, buffer: Buffer): Promise<number> {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  if (name.endsWith('.csv')) {
    await page.getByRole('button', { name: 'Import', exact: true }).click();
  }
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => (window as any).visualizer.edlMode)).toBe('auto');
  return page.evaluate(() => {
    const viewer = (window as any).visualizer;
    viewer.stopRenderLoop();
    viewer.performRender();
    return viewer.edlPass.eligibleObjectCount;
  });
}

for (const [name, buffer] of files) {
  test(`EDL Auto shades an uncoloured ${name.split('.').pop()!.toUpperCase()} point cloud`, async ({
    page,
  }) => {
    expect(await eligibleAfterOpening(page, name, buffer)).toBe(1);
  });
}

test('EDL Auto leaves an uncoloured OBJ mesh unshaded', async ({ page }) => {
  const mesh = Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n');
  expect(await eligibleAfterOpening(page, 'triangle.obj', mesh)).toBe(0);
});
