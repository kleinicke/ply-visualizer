import { test, expect } from '@playwright/test';

/**
 * Integer intensity and scalar fields are coloured in the point shader from a
 * lookup table (visualization/scalarColormapGpu.ts) instead of a per-point
 * colour attribute built on the CPU. The table holds the CPU route's own
 * colours, so the picture must be the same to the bit: render every mode both
 * ways - square and round points, EDL Auto (which leaves these clouds alone
 * but darkens the flat-coloured one beside them) and EDL All - and compare.
 */

const COLUMNS = 400;
const ROWS = 240;

/** A ground plane receding from the camera, so near points draw as discs. */
function fieldCloud(): Buffer {
  const count = COLUMNS * ROWS;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property float intensity\nproperty uchar classification\n' +
      'property ushort point_source_id\nproperty short scan_angle\n' +
      'property float curvature\nend_header\n'
  );
  const stride = 12 + 4 + 1 + 2 + 2 + 4;
  const body = Buffer.alloc(count * stride);
  let offset = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const i = row * COLUMNS + column;
      body.writeFloatLE((column - COLUMNS / 2) * 0.02, offset);
      body.writeFloatLE(Math.sin(column * 0.05) * 0.1, offset + 4);
      body.writeFloatLE(-row * 0.04, offset + 8);
      // LAS-style integer intensity over a 12-bit range.
      body.writeFloatLE((i * 37) % 4096, offset + 12);
      body.writeUInt8((column + row) % 19, offset + 16);
      body.writeUInt16LE((i * 7919) % 60001, offset + 17);
      body.writeInt16LE(((column * 3 + row) % 181) - 90, offset + 19);
      // Fractional: stays on the CPU route.
      body.writeFloatLE(Math.sin(i * 0.001) * 0.5, offset + 21);
      offset += stride;
    }
  }
  return Buffer.concat([header, body]);
}

/** A flat-coloured cloud beside it, so EDL Auto has something to shade. */
function plainCloud(): Buffer {
  const side = 60;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${side * side}\n` +
      'property float x\nproperty float y\nproperty float z\nend_header\n'
  );
  const body = Buffer.alloc(side * side * 12);
  let offset = 0;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      body.writeFloatLE(-5 + x * 0.03, offset);
      body.writeFloatLE(0.2 + Math.cos(x * 0.3) * 0.05, offset + 4);
      body.writeFloatLE(-1 - y * 0.03, offset + 8);
      offset += 12;
    }
  }
  return Buffer.concat([header, body]);
}

const GPU_MODES = [
  'intensity',
  'intensity-viridis',
  'intensity-colors',
  'scalar:classification:viridis',
  'scalar:point_source_id:colors',
  'scalar:point_source_id:grayscale',
  'scalar:scan_angle:viridis',
];

test('integer fields coloured in the shader match the CPU colours pixel for pixel', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const shaderErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /shader|program/i.test(message.text())) {
      shaderErrors.push(message.text().slice(0, 500));
    }
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles([
    { name: 'fields.ply', mimeType: 'application/octet-stream', buffer: fieldCloud() },
    { name: 'plain.ply', mimeType: 'application/octet-stream', buffer: plainCloud() },
  ]);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 30_000,
    })
    .toBe(2);

  const render = (mode: string, gpu: boolean, edlMode: string, pointSize: number) =>
    page.evaluate(
      ({ mode, gpu, edlMode, pointSize }) => {
        const v = (window as any).visualizer;
        v.stopRenderLoop();
        v.gpuColormaps = gpu;
        v.onFileColorModeChange(0, mode);
        v.updatePointSize(0, pointSize);
        v.updatePointSize(1, pointSize);
        v.edlEnabled = edlMode !== 'off';
        v.edlMode = edlMode;
        v.camera.position.set(0, 1, 2);
        v.camera.lookAt(0, 0, -6);
        v.camera.updateMatrixWorld();
        v.performRender();
        const gl = v.renderer.getContext();
        const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
        gl.readPixels(
          0,
          0,
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels
        );
        const geometry = v.meshes[0].geometry;
        const round = v.meshes[0].children.find(
          (child: any) => child.name === 'adaptive-round-pass'
        );
        const colours = new Set<number>();
        for (let i = 0; i < pixels.length; i += 4) {
          colours.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]);
        }
        // Kept in the page: shipping whole frames to the test is slow.
        const frames = ((window as any).__colormapFrames ??= {});
        frames[gpu ? 'shader' : 'cpu'] = pixels;
        return {
          colours: colours.size,
          hasColor: !!geometry.getAttribute('color'),
          hasScalar: !!geometry.getAttribute('plyScalar'),
          round: !!round?.visible,
        };
      },
      { mode, gpu, edlMode, pointSize }
    );

  for (const [edlMode, pointSize] of [
    ['auto', 0.004],
    ['auto', 0.03],
    ['all', 0.03],
    ['off', 0.03],
  ] as const) {
    for (const mode of GPU_MODES) {
      const shader = await render(mode, true, edlMode, pointSize);
      const cpu = await render(mode, false, edlMode, pointSize);
      const label = `${mode}, EDL ${edlMode}, size ${pointSize}`;
      expect(shader.hasScalar && !shader.hasColor, `${label}: shader route`).toBe(true);
      expect(cpu.hasColor && !cpu.hasScalar, `${label}: CPU route`).toBe(true);
      expect(shader.colours, `${label}: a coloured frame`).toBeGreaterThan(20);
      if (pointSize > 0.01) {
        expect(shader.round, `${label}: round discs drawn`).toBe(true);
      }
      const { differing, worst } = await page.evaluate(() => {
        const { shader, cpu } = (window as any).__colormapFrames;
        let differing = 0;
        let worst = 0;
        for (let i = 0; i < shader.length; i++) {
          const difference = Math.abs(shader[i] - cpu[i]);
          if (difference) {
            differing++;
            worst = Math.max(worst, difference);
          }
        }
        return { differing, worst };
      });
      expect({ label, differing, worst }).toEqual({ label, differing: 0, worst: 0 });
    }
  }

  expect(shaderErrors).toEqual([]);

  // Export writes the shown colours, built on the CPU for a shader-coloured cloud.
  const exported = (gpu: boolean) =>
    page.evaluate(async gpu => {
      const v = (window as any).visualizer;
      v.gpuColormaps = gpu;
      v.onFileColorModeChange(0, 'scalar:point_source_id:viridis');
      const route = v.meshes[0].geometry.getAttribute('plyScalar') ? 'shader' : 'cpu';
      const typescript: string = v.generatePlyFileContent(v.spatialFiles[0], 0);
      const rust: string = v.generatePlyFileContent(v.spatialFiles[0], 0, await v.plyTextWriter());
      return { route, typescript, rust };
    }, gpu);
  const shaderExport = await exported(true);
  const cpuExport = await exported(false);
  expect([shaderExport.route, cpuExport.route]).toEqual(['shader', 'cpu']);
  expect(shaderExport.typescript).toContain('property uchar red');
  expect(shaderExport.typescript === cpuExport.typescript).toBe(true);
  expect(shaderExport.rust === cpuExport.rust).toBe(true);

  // A fractional field keeps the CPU route.
  const fractional = await render('scalar:curvature:viridis', true, 'auto', 0.03);
  expect(fractional.hasColor && !fractional.hasScalar).toBe(true);
});
