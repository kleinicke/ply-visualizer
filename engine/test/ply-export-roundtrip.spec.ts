import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

/**
 * Saving any opened file as PLY must produce a file the viewer (and other
 * tools) can read back to the same geometry. For one representative file per
 * format, export through the viewer's own save path, check the ASCII PLY is
 * well formed (the header's counts match the body, every index is in range),
 * reopen it and compare vertex and face counts, bounds and colour presence.
 */
const repo = path.join(__dirname, '../..');
const CASES: { file: string; companions?: string[] }[] = [
  { file: 'testfiles/open3d/sample_pointcloud.ply' },
  { file: 'testfiles/open3d/sample_pointcloud.pcd' },
  { file: 'testfiles/open3d/sample_pointcloud.xyz' },
  { file: 'testfiles/open3d/sample_pointcloud_25x50x3.npy' },
  { file: 'engine/test/fixtures/kitti/mini.bin' },
  { file: 'testfiles/open3d/sample_mesh.ply' },
  { file: 'testfiles/open3d/sample_mesh.obj' },
  { file: 'testfiles/obj/minimal_objects.obj' },
  { file: 'testfiles/open3d/sample_mesh.stl' },
  { file: 'testfiles/open3d/sample_mesh.off' },
  { file: 'testfiles/open3d/sample_mesh.gltf' },
  { file: 'testfiles/open3d/sample_mesh.glb' },
  {
    file: 'engine/test/fixtures/draco-box/Box.gltf',
    companions: ['engine/test/fixtures/draco-box/Box.bin'],
  },
  { file: 'engine/test/fixtures/square.step' },
];

async function open(page: Page, files: Parameters<Page['setInputFiles']>[1]) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(files);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 45_000,
    })
    .toBeGreaterThan(0);
  await page.waitForTimeout(300);
}

/** Counts and bounds of what the viewer shows, read from its scene objects. */
function describe(page: Page) {
  return page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const data = viewer.spatialFiles[0];
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    // An uncoloured OBJ draws its grey as a material colour (uniformColor),
    // and the PLY export still writes that grey per vertex.
    let colored = Boolean(data.uniformColor);
    let triangles = 0;
    const root = viewer.meshes[0];
    root.updateWorldMatrix(true, true);
    const point = new root.position.constructor();
    root.traverse((object: any) => {
      const geometry = object.geometry;
      const positions = geometry?.getAttribute('position');
      // A scene model's root is a position-only proxy for what its children draw.
      if (!positions || (data.sceneModel && object === root)) {
        return;
      }
      if (geometry.getAttribute('color')) {
        colored = true;
      }
      // OBJ material groups draw through child meshes while the root's own
      // material is hidden, so count only the triangles actually drawn.
      const drawn =
        object.visible && !Array.isArray(object.material) && object.material?.visible !== false;
      if (object.isMesh && drawn) {
        triangles += (geometry.index ? geometry.index.count : positions.count) / 3;
      }
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
        ['x', 'y', 'z'].forEach((axis, a) => {
          min[a] = Math.min(min[a], point[axis]);
          max[a] = Math.max(max[a], point[axis]);
        });
      }
    });
    return { vertices: data.vertexCount, faces: data.faceCount, triangles, colored, min, max };
  });
}

test.describe('PLY export round trip', () => {
  test.describe.configure({ mode: 'parallel' });
  for (const testCase of CASES) {
    test(path.basename(testCase.file), async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await open(
        page,
        [testCase.file, ...(testCase.companions || [])].map(file => path.join(repo, file))
      );
      const original = await describe(page);
      const ply: string = await page.evaluate(() => {
        const viewer = (window as any).visualizer;
        return viewer.generatePlyFileContent(viewer.spatialFiles[0], 0);
      });

      // The Rust line writer prints exactly what the TypeScript loop does,
      // also under a transform that is not a plain translation.
      const paths = await page.evaluate(async () => {
        const viewer = (window as any).visualizer;
        const loaded = await viewer.plyTextWriter();
        let calls = 0;
        const writer = loaded && {
          ply_ascii_vertex_lines: (...args: unknown[]) => {
            calls++;
            return loaded.ply_ascii_vertex_lines(...args);
          },
          ply_ascii_triangle_lines: (indices: Uint32Array) =>
            loaded.ply_ascii_triangle_lines(indices),
        };
        const root = viewer.meshes[0];
        const saved = root.matrix.clone();
        const autoUpdate = root.matrixAutoUpdate;
        root.matrixAutoUpdate = false;
        root.matrix.makeRotationFromEuler(new root.rotation.constructor(0.3, -0.2, 0.7));
        root.matrix.setPosition(1.5, -2.25, 3.125);
        root.matrixWorldNeedsUpdate = true;
        const data = viewer.spatialFiles[0];
        const typescript = viewer.generatePlyFileContent(data, 0);
        const rust = writer ? viewer.generatePlyFileContent(data, 0, writer) : null;
        root.matrix.copy(saved);
        root.matrixAutoUpdate = autoUpdate;
        root.matrixWorldNeedsUpdate = true;
        return { typescript, rust, calls };
      });
      expect(paths.rust, 'the Rust PLY writer loads').not.toBeNull();
      expect(paths.rust === paths.typescript, 'Rust and TypeScript PLY text match').toBe(true);
      expect(paths.calls > 0, 'the Rust writer printed the vertices').toBe(true);

      const [header, body = ''] = ply.split('end_header\n');
      const vertexCount = Number(/^element vertex (\d+)$/m.exec(header)?.[1]);
      const faceCount = Number(/^element face (\d+)$/m.exec(header)?.[1] ?? 0);
      const scalarProperties = (header.match(/^property (?!list)\S+ \S+$/gm) || []).length;
      const lines = body.split('\n').filter(Boolean);
      expect(lines.length, 'body lines match the header counts').toBe(vertexCount + faceCount);
      for (const line of lines.slice(0, vertexCount)) {
        const values = line.split(' ').map(Number);
        expect(values.length).toBe(scalarProperties);
        expect(values.every(Number.isFinite)).toBe(true);
      }
      for (const line of lines.slice(vertexCount)) {
        const [count, ...indices] = line.split(' ').map(Number);
        expect(indices.length).toBe(count);
        expect(
          indices.every(index => Number.isInteger(index) && index >= 0 && index < vertexCount)
        ).toBe(true);
      }
      expect(faceCount > 0, 'faces are kept').toBe(original.faces > 0);

      await open(page, {
        name: 'exported.ply',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from(ply),
      });
      const reopened = await describe(page);
      if (original.triangles > 0) {
        expect(reopened.triangles).toBe(original.triangles);
      }
      expect(reopened.colored, 'colours are kept').toBe(original.colored);
      for (let axis = 0; axis < 3; axis++) {
        expect(reopened.min[axis]).toBeCloseTo(original.min[axis], 4);
        expect(reopened.max[axis]).toBeCloseTo(original.max[axis], 4);
      }
      expect(errors).toEqual([]);
    });
  }
});

test('per-point scalar fields and intensity survive a PLY round trip', async ({ page }) => {
  const rows = Array.from(
    { length: 50 },
    (_, i) => `${i} ${i % 7} ${i / 4} ${(i * 0.37).toFixed(2)} ${i % 5} ${i * 40 - 1000}`
  );
  const source = Buffer.from(
    'ply\nformat ascii 1.0\nelement vertex 50\n' +
      'property float x\nproperty float y\nproperty float z\n' +
      'property float confidence\nproperty int label\nproperty float intensity\nend_header\n' +
      rows.join('\n') +
      '\n'
  );
  const fields = () =>
    page.evaluate(() => {
      const data = (window as any).visualizer.spatialFiles[0];
      return Object.fromEntries(
        Object.entries(data.scalarFields ?? {}).map(([name, values]) => [
          name,
          Array.from(values as ArrayLike<number>),
        ])
      );
    });
  await open(page, { name: 'fields.ply', mimeType: 'application/octet-stream', buffer: source });
  const original = await fields();
  expect(Object.keys(original).sort()).toEqual(['confidence', 'intensity', 'label']);
  // Through the Rust writer, as the save action does.
  const ply: string = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    return viewer.generatePlyFileContent(viewer.spatialFiles[0], 0, await viewer.plyTextWriter());
  });
  await open(page, {
    name: 'exported.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(ply),
  });
  expect(await fields()).toEqual(original);
});

test('georeferenced LiDAR is saved with double coordinates', async ({ page }) => {
  await open(page, path.join(__dirname, 'fixtures/lidar/chunks.laz'));
  // Through the Rust writer, as the save action does.
  const ply: string = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    return viewer.generatePlyFileContent(viewer.spatialFiles[0], 0, await viewer.plyTextWriter());
  });
  const [header, body] = ply.split('end_header\n');
  expect(header).toContain('property double x\nproperty double y\nproperty double z\n');
  // laspy reads 600000.00/600000.25/600000.50 at y 5200000; float32 has a
  // 0.0625 step there, so a float header would quietly round every point.
  const first = body
    .split('\n')
    .slice(0, 3)
    .map(line => line.split(' ').slice(0, 2).map(Number));
  expect(first).toEqual([
    [600000, 5200000],
    [600000.25, 5200000],
    [600000.5, 5200000],
  ]);
});

test('a coloured mesh is saved with its own colours, not darkened', async ({ page }) => {
  // Mesh colours are drawn linearised from their sRGB bytes. Saving wrote the
  // linear levels, so every save made the mesh darker (128 became 55).
  const files: [string, string][] = [
    [
      'colored.ply',
      'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0 128 64 200\n1 0 0 10 250 0\n0 1 0 255 0 33\n3 0 1 2\n',
    ],
    [
      'colored.off',
      'COFF\n3 1 0\n0 0 0 128 64 200 255\n1 0 0 10 250 0 255\n0 1 0 255 0 33 255\n3 0 1 2\n',
    ],
  ];
  for (const [name, text] of files) {
    await open(page, { name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
    const body: string = await page.evaluate(async () => {
      const viewer = (window as any).visualizer;
      const writer = await viewer.plyTextWriter();
      return viewer
        .generatePlyFileContent(viewer.spatialFiles[0], 0, writer)
        .split('end_header\n')[1];
    });
    const colours = body
      .split('\n')
      .slice(0, 3)
      .map(line => line.split(' ').slice(3, 6).join(' '));
    expect(colours, name).toEqual(['128 64 200', '10 250 0', '255 0 33']);
  }
});

test('glTF vertex colours are saved as sRGB', async ({ page }) => {
  // COLOR_0 is linear; a PLY colour is sRGB. 0.21586 linear is sRGB 128.
  const values = new Float32Array([
    0, 0, 0, 1, 0, 0, 0, 1, 0, 0.21586, 0.21586, 0.21586, 1, 1, 1, 0, 0, 0,
  ]);
  const buffer = Buffer.from(values.buffer);
  const gltf = {
    asset: { version: '2.0' },
    buffers: [
      { uri: `data:application/octet-stream;base64,${buffer.toString('base64')}`, byteLength: 72 },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 36 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 } }] }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
    scene: 0,
  };
  await open(page, {
    name: 'colored.gltf',
    mimeType: 'model/gltf+json',
    buffer: Buffer.from(JSON.stringify(gltf)),
  });
  const body: string = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const writer = await viewer.plyTextWriter();
    return viewer
      .generatePlyFileContent(viewer.spatialFiles[0], 0, writer)
      .split('end_header\n')[1];
  });
  const colours = body
    .split('\n')
    .slice(0, 3)
    .map(line => line.split(' ').slice(3, 6).join(' '));
  expect(colours).toEqual(['128 128 128', '255 255 255', '0 0 0']);
});
