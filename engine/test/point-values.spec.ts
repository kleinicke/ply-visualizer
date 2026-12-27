import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { classColor, isClassField } from '../src/utils/classColors';
import { formatPosition } from '../src/utils/pickedPoint';

/** What a colour or a double-clicked point stands for is readable in the viewer. */

const CLASSES = [2, 5, 6, 9];
const SIDE = 40;

/** Four squares, one class each, with intensity 10 to 1609. */
function classCloud(intensity = true): Buffer {
  const count = SIDE * SIDE;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      `property uchar classification\nproperty float ${intensity ? 'intensity' : 'height'}\nend_header\n`
  );
  const body = Buffer.alloc(count * 17);
  for (let i = 0; i < count; i++) {
    const x = i % SIDE;
    const y = Math.floor(i / SIDE);
    body.writeFloatLE(x, i * 17);
    body.writeFloatLE(y, i * 17 + 4);
    body.writeFloatLE(0, i * 17 + 8);
    body.writeUInt8(CLASSES[(x < SIDE / 2 ? 0 : 1) + (y < SIDE / 2 ? 0 : 2)], i * 17 + 12);
    body.writeFloatLE(10 + i, i * 17 + 13);
  }
  return Buffer.concat([header, body]);
}

async function openCloud(page: Page, intensity = true) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'classes.ply',
    mimeType: 'application/octet-stream',
    buffer: classCloud(intensity),
  });
  await page.waitForFunction(() => (window as any).visualizer.spatialFiles.length === 1);
}

/** Looks straight down on the cloud and returns where a point is on screen. */
function faceCloud(page: Page, x: number, y: number) {
  return page.evaluate(
    ([x, y]) => {
      const v = (window as any).visualizer;
      v.camera.up.set(0, 1, 0);
      v.camera.position.set(20, 20, 60);
      v.controls.target.set(20, 20, 0);
      v.camera.lookAt(20, 20, 0);
      v.camera.updateMatrixWorld();
      v.updatePointSize(0, 1.4);
      const p = v.camera.position.clone().set(x, y, 0).project(v.camera);
      const rect = v.renderer.domElement.getBoundingClientRect();
      return {
        x: rect.left + ((p.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - p.y) / 2) * rect.height,
      };
    },
    [x, y]
  );
}

test('classes are drawn in the colours the legend names', async ({ page }) => {
  await openCloud(page);
  await page.locator('#color-0').selectOption({ label: 'classification (Classes)' });
  await page.locator('[data-tab="controls"]').click();
  await page.locator('#toggle-legend').click();
  const entries = page.locator('.scene-legend .class-entry');
  await expect(entries).toHaveText(CLASSES.map(String));
  // A PLY's numbers may mean anything, so only LAS classes get names.
  const at = await faceCloud(page, 30, 10);
  for (const gpu of [true, false]) {
    const pixel = await page.evaluate(
      ({ at, gpu }) => {
        const v = (window as any).visualizer;
        v.gpuColormaps = gpu;
        v.onFileColorModeChange(0, 'intensity');
        v.onFileColorModeChange(0, 'scalar:classification:classes');
        v.performRender();
        const gl = v.renderer.getContext();
        const rect = v.renderer.domElement.getBoundingClientRect();
        const ratio = gl.drawingBufferWidth / rect.width;
        const out = new Uint8Array(4);
        gl.readPixels(
          Math.round((at.x - rect.left) * ratio),
          Math.round((rect.bottom - at.y) * ratio),
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          out
        );
        return Array.from(out.slice(0, 3));
      },
      { at, gpu }
    );
    const color = classColor(5);
    [(color >> 16) & 255, (color >> 8) & 255, color & 255].forEach((level, i) =>
      expect(Math.abs(pixel[i] - level), `gpu ${gpu} channel ${i}`).toBeLessThanOrEqual(1)
    );
  }
});

test('a cloud with classes but no colours or intensity starts in class colours', async ({
  page,
}) => {
  await openCloud(page, false);
  await expect(page.locator('#color-0')).toHaveValue('scalar:classification:classes');
  await openCloud(page, true);
  await expect(page.locator('#color-0')).toHaveValue('intensity');
});

test('the legend shows the range of a colour ramp', async ({ page }) => {
  await openCloud(page);
  await page.locator('#color-0').selectOption('intensity-viridis');
  await page.locator('[data-tab="controls"]').click();
  await page.locator('#toggle-legend').click();
  await expect(page.locator('.scene-legend .ramp-ends span')).toHaveText(['10', '1609']);
  await expect(page.locator('.scene-legend .ramp')).toHaveCSS('background-image', /gradient/);
  await page.locator('[data-tab="files"]').click();
  await page.locator('#color-0').selectOption('1');
  await expect(page.locator('.scene-legend .ramp')).toHaveCount(0);
});

test('the value range of a colour ramp can be set, on the GPU as on the CPU', async ({ page }) => {
  await openCloud(page);
  await page.locator('#color-0').selectOption('intensity');
  const low = page.getByLabel('Smallest value on the color scale');
  const high = page.getByLabel('Largest value on the color scale');
  await expect(low).toHaveValue('10');
  await expect(high).toHaveValue('1609');
  const at = await faceCloud(page, 8, 12);
  const grey = (gpu: boolean) =>
    page.evaluate(
      ({ at, gpu }) => {
        const v = (window as any).visualizer;
        v.gpuColormaps = gpu;
        v.onFileColorModeChange(0, 'intensity');
        v.performRender();
        const gl = v.renderer.getContext();
        const rect = v.renderer.domElement.getBoundingClientRect();
        const ratio = gl.drawingBufferWidth / rect.width;
        const out = new Uint8Array(4);
        gl.readPixels(
          Math.round((at.x - rect.left) * ratio),
          Math.round((rect.bottom - at.y) * ratio),
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          out
        );
        return out[0];
      },
      { at, gpu }
    );
  const before = await grey(true);
  // The point under test holds 498; with the range ending there it is white.
  await high.fill('498');
  await high.press('Enter');
  await expect(high).toHaveValue('498');
  expect(before).toBeLessThan(200);
  expect(await grey(true)).toBe(255);
  expect(await grey(false)).toBe(255);

  // An impossible range is refused and the field shows the old value again.
  await low.fill('600');
  await low.press('Enter');
  await expect(low).toHaveValue('10');

  await page.getByRole('button', { name: '2-98%' }).click();
  await expect(low).toHaveValue('42');
  await expect(high).toHaveValue('1577');
  await page.getByRole('button', { name: 'Full' }).click();
  await expect(high).toHaveValue('1609');
  expect(await grey(true)).toBe(before);
});

test('double-clicking a point lists what the file stores for it', async ({ page }) => {
  await openCloud(page);
  // A georeferenced cloud is drawn near the origin and named where it really is.
  await page.evaluate(() => {
    (window as any).visualizer.spatialFiles[0].sourceOrigin = [500000, 4000000, 100];
  });
  const at = await faceCloud(page, 8, 12);
  await page.mouse.dblclick(at.x, at.y);
  await page.locator('[data-tab="info"]').click();
  const picked = page.locator('#picked-point');
  await expect(picked).toContainText(`Point ${(12 * SIDE + 8).toLocaleString('en-US')}`);
  await expect(picked).toContainText('X: 500008');
  await expect(picked).toContainText('Y: 4000012');
  await expect(picked).toContainText('Z: 100');
  await expect(picked).toContainText(`Intensity: ${10 + 12 * SIDE + 8}`);
  await expect(picked).toContainText('classification: 2');
  await page.locator('[data-tab="files"]').click();
  await page.locator('.remove-file').first().click();
  await expect(picked).toHaveCount(0);
});

test('measured segments show their length along each axis', async ({ page }) => {
  await openCloud(page);
  await page.evaluate(() => {
    const v = (window as any).visualizer;
    const point = v.camera.position.clone();
    v.measurementManager.addPathPoint(point.clone().set(1, 2, 3));
    v.measurementManager.addPathPoint(point.clone().set(4, -2, 3));
  });
  await page.locator('[data-tab="controls"]').click();
  await expect(page.locator('#measurement-path-info')).toContainText(/X 3,\s+Y -4,\s+Z 0/);
});

test('positions keep the digits the file has and no more', () => {
  expect(formatPosition([0.1, 0, -2.5].map(Math.fround), null)).toEqual(['0.1', '0', '-2.5']);
  expect(formatPosition([12.345, 1, 2].map(Math.fround), [500000, 0, 0])).toEqual([
    '500012.345',
    '1',
    '2',
  ]);
  expect(formatPosition([1e-5, 2e-5, 0].map(Math.fround), null)[0]).toBe('0.00001');
});

test('only whole-number fields named like a class are offered as classes', () => {
  expect(isClassField('classification', new Uint8Array(1))).toBe(true);
  expect(isClassField('semantic_label', new Uint16Array(1))).toBe(true);
  expect(isClassField('label_confidence', new Float32Array(1))).toBe(false);
  expect(isClassField('scan_angle', new Int16Array(1))).toBe(false);
  expect(new Set(Array.from({ length: 200 }, (_, i) => classColor(i))).size).toBe(200);
});

test('single classes can be hidden, and then cannot be picked either', async ({ page }) => {
  await openCloud(page, false);
  const at = await faceCloud(page, 30, 10);
  const drawn = () =>
    page.evaluate(at => {
      const v = (window as any).visualizer;
      v.performRender();
      const gl = v.renderer.getContext();
      const rect = v.renderer.domElement.getBoundingClientRect();
      const ratio = gl.drawingBufferWidth / rect.width;
      const out = new Uint8Array(4);
      const [x, y] = [(at.x - rect.left) * ratio, (rect.bottom - at.y) * ratio];
      gl.readPixels(Math.round(x), Math.round(y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
      return out[3] > 0;
    }, at);
  expect(await drawn()).toBe(true);

  await page.locator('.class-list summary').click();
  const box = (value: number) => page.locator('.class-list label', { hasText: `${value}` });
  await box(5).click();
  await expect(page.locator('.class-list summary')).toHaveText('Show classes: 3 of 4');
  expect(await drawn()).toBe(false);
  await page.mouse.dblclick(at.x, at.y);
  await page.locator('[data-tab="info"]').click();
  await expect(page.locator('#picked-point')).toHaveCount(0);

  // Shift-click shows one class alone, and again all of them.
  await page.locator('[data-tab="files"]').click();
  await box(5).click({ modifiers: ['Shift'] });
  await expect(page.locator('.class-list summary')).toHaveText('Show classes: 1 of 4');
  expect(await drawn()).toBe(true);
  await expect(page.locator('.class-list input:checked')).toHaveCount(1);
  await box(5).click({ modifiers: ['Shift'] });
  await expect(page.locator('.class-list input:checked')).toHaveCount(4);
  await page.mouse.dblclick(at.x, at.y);
  await page.locator('[data-tab="info"]').click();
  await expect(page.locator('#picked-point')).toContainText('classification: 5');
});

test('a LAS file without colours starts in class colours, or in intensity without classes', async ({
  page,
}) => {
  const las = fs.readFileSync(path.join(__dirname, 'fixtures/lidar/attributes.las'));
  // Point format 1 is the file's format 3 without its colours.
  las.writeUInt8(1, 104);
  const start = las.readUInt32LE(96);
  const record = las.readUInt16LE(105);
  const count = Math.floor((las.length - start) / record);
  const classify = (even: number, odd: number) => {
    for (let i = 0; i < count; i++) {
      las.writeUInt8(i % 2 ? odd : even, start + i * record + 15);
    }
  };
  const open = async (bytes: Buffer) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles({ name: 'scan.las', mimeType: 'application/octet-stream', buffer: bytes });
    await expect(page.locator('#color-0')).toBeVisible({ timeout: 30_000 });
    return page.evaluate(() => {
      const v = (window as any).visualizer;
      return { mode: v.fileEntries.all[0].state.colorMode, rgb: v.spatialFiles[0].hasColors };
    });
  };
  las.writeUInt16LE(7, start + 12);
  classify(2, 2);
  expect(await open(las)).toEqual({ mode: 'intensity', rgb: false });
  // 0 and 1 both mean "not classified".
  classify(0, 1);
  expect(await open(las)).toEqual({ mode: 'intensity', rgb: false });
  classify(6, 2);
  expect(await open(las)).toEqual({ mode: 'scalar:classification:classes', rgb: false });
  for (let i = 0; i < count; i++) {
    las.writeUInt16LE(0, start + i * record + 12);
  }
  expect(await open(las)).toEqual({ mode: 'scalar:classification:classes', rgb: false });
});

test('a LAS file that was never coloured does not open black', async ({ page }) => {
  const las = fs.readFileSync(path.join(__dirname, 'fixtures/lidar/attributes.las'));
  const start = las.readUInt32LE(96);
  const record = las.readUInt16LE(105);
  const count = Math.floor((las.length - start) / record);
  const open = async () => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles({ name: 'scan.las', mimeType: 'application/octet-stream', buffer: las });
    await expect(page.locator('#color-0')).toBeVisible({ timeout: 30_000 });
  };
  await open();
  await expect(page.locator('#color-0')).toHaveValue('original');

  for (let i = 0; i < count; i++) {
    // Point format 3 keeps its colours in the last three 16-bit fields.
    las.fill(0, start + i * record + 28, start + i * record + 34);
    las.writeUInt16LE(100 + i, start + i * record + 12);
    las.writeUInt8(2, start + i * record + 15);
  }
  await open();
  await expect(page.locator('#color-0')).toHaveValue('intensity');
  await page.locator('#color-0').selectOption('original');
  await expect(page.locator('#color-0')).toHaveValue('original');

  for (let i = 0; i < count; i++) {
    las.writeUInt8(i % 2 ? 2 : 6, start + i * record + 15);
  }
  await open();
  await expect(page.locator('#color-0')).toHaveValue('scalar:classification:classes');
});
