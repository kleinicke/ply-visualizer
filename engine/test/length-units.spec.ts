import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Distances and model dimensions carry a unit only when the file has one.
 * Every distance used to read as metres: a 50 mm STL cube was "50.000 m".
 */

const CORNERS = [
  [0, 0, 0],
  [50, 0, 0],
  [0, 30, 0],
  [0, 0, 20],
];

function stl(): string {
  const facet = (...ids: number[]) =>
    `facet normal 0 0 0\nouter loop\n${ids.map(i => `vertex ${CORNERS[i].join(' ')}`).join('\n')}\nendloop\nendfacet`;
  return `solid part\n${[facet(0, 2, 1), facet(0, 1, 3), facet(0, 3, 2), facet(1, 2, 3)].join('\n')}\nendsolid part\n`;
}

function gltf(): string {
  const positions = Buffer.from(new Float32Array(CORNERS.slice(0, 3).flat()).buffer);
  return JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: 'VEC3',
        min: [0, 0, 0],
        max: [50, 30, 0],
      },
    ],
    bufferViews: [{ buffer: 0, byteLength: positions.length }],
    buffers: [
      {
        byteLength: positions.length,
        uri: `data:application/octet-stream;base64,${positions.toString('base64')}`,
      },
    ],
  });
}

async function open(page: Page, name: string, text: string | Buffer, count: number) {
  await page.locator('#hiddenFileInput').setInputFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(text as string),
  });
  await page.waitForFunction(
    count => (window as any).visualizer?.spatialFiles.length === count,
    count
  );
}

/** Measures 50 units along X and returns the 3D label and the panel's total. */
async function measure(page: Page): Promise<string[]> {
  await page.evaluate(() => {
    const v = (window as any).visualizer;
    const origin = v.camera.position.clone().set(0, 0, 0);
    v.measurementManager.addPathPoint(origin);
    v.measurementManager.addPathPoint(origin.clone().setX(50));
  });
  return labels(page);
}

async function labels(page: Page): Promise<string[]> {
  await page.click('[data-tab="controls"]');
  return [
    await page.locator('.measurement-path-label').innerText(),
    (await page.locator('#measurement-path-info').innerText()).match(/Total: (.*)/)![1],
  ];
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).visualizer);
});

test('an STL reads in plain file units', async ({ page }) => {
  await open(page, 'part.stl', stl(), 1);
  await page.click('[data-tab="info"]');
  await expect(page.locator('#model-dimensions')).toHaveText(
    'Dimensions: 50 × 30 × 20 (file units)'
  );
  expect(await measure(page)).toEqual(['50', '50']);
});

test('a glTF reads in metres, which its format fixes', async ({ page }) => {
  await open(page, 'model.gltf', gltf(), 1);
  await page.click('[data-tab="info"]');
  await expect(page.locator('#model-dimensions')).toHaveText('Dimensions: 50 × 30 × 0 m');
  expect(await measure(page)).toEqual(['50.000 m', '50.000 m']);
});

test('existing labels follow the unit when files of another unit join', async ({ page }) => {
  await open(page, 'scan.xyz', '0 0 0\n50 0 0\n0 30 0\n', 1);
  expect(await measure(page)).toEqual(['50.000 m', '50.000 m']);
  await page.click('[data-tab="files"]');
  await open(page, 'part.stl', stl(), 2);
  expect(await labels(page)).toEqual(['50', '50']);
});

/** The committed LAS cloud with a coordinate system record naming `unit`. */
function lasIn(unit: string): Buffer {
  const las = readFileSync(join(__dirname, 'fixtures', 'lidar', 'attributes.las'));
  const wkt = Buffer.from(
    `PROJCS["Fixture",GEOGCS["NAD83",UNIT["degree",0.0174532925199433]],PROJECTION["Lambert_Conformal_Conic_2SP"],${unit}]\0`
  );
  const record = Buffer.alloc(54);
  record.write('LASF_Projection', 2);
  record.writeUInt16LE(2112, 18);
  record.writeUInt16LE(wkt.length, 20);
  const start = las.readUInt16LE(94);
  const header = Buffer.from(las.subarray(0, start));
  header.writeUInt32LE(las.readUInt32LE(96) + record.length + wkt.length, 96);
  header.writeUInt32LE(las.readUInt32LE(100) + 1, 100);
  header.writeUInt16LE(header.readUInt16LE(6) | 16, 6);
  return Buffer.concat([header, record, wkt, las.subarray(start)]);
}

test('a LAS file in US survey feet reads in feet and keeps that unit', async ({ page }) => {
  await open(page, 'survey.las', lasIn('UNIT["US survey foot",0.3048006096012192]'), 1);
  expect(await measure(page)).toEqual(['50 US ft', '50 US ft']);
  await expect(page.locator('#length-unit-of-file')).toHaveText('US ft (named by the file)');
  await expect(page.locator('#length-unit')).toHaveCount(0);
  // The default is for files that name no unit.
  await page.click('[data-tab="info"]');
  await page.locator('#default-length-unit').selectOption('mm');
  await expect(page.locator('#model-dimensions')).toContainText('US ft');
});

test('the unit of a file that names none can be switched and made the default', async ({
  page,
}) => {
  await open(page, 'part.stl', stl(), 1);
  expect(await measure(page)).toEqual(['50', '50']);
  await page.locator('#length-unit').selectOption('mm');
  expect(await labels(page)).toEqual(['50 mm', '50 mm']);
  await page.click('[data-tab="info"]');
  await expect(page.locator('#model-dimensions')).toHaveText('Dimensions: 50 × 30 × 20 mm');
  // The switch is for this view; the default is chosen here.
  await expect(page.locator('#default-length-unit')).toHaveValue('automatic');
  await page.locator('#default-length-unit').selectOption('ft');
  expect(await labels(page)).toEqual(['50 ft', '50 ft']);

  await page.reload();
  await page.waitForFunction(() => (window as any).visualizer);
  await open(page, 'scan.xyz', '0 0 0\n50 0 0\n0 30 0\n', 1);
  expect(await measure(page)).toEqual(['50 ft', '50 ft']);
  await page.locator('#length-unit').selectOption('none');
  expect(await labels(page)).toEqual(['50', '50']);
});
