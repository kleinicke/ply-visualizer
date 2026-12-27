import { expect, test, type Page } from '@playwright/test';

/** Whether a model can be printed: is its surface closed, and what does it enclose. */

const CORNERS = [
  [0, 2, 1],
  [1, 2, 3],
  [4, 5, 6],
  [5, 7, 6],
  [0, 1, 4],
  [1, 5, 4],
  [2, 6, 3],
  [3, 6, 7],
  [0, 4, 2],
  [2, 4, 6],
  [1, 3, 5],
  [3, 7, 5],
];

/** A box of 50 x 30 x 20 as an ASCII STL, without its first `skip` triangles. */
function boxStl(skip = 0): string {
  const at = (i: number) => `${(i & 1) * 50} ${((i >> 1) & 1) * 30} ${(i >> 2) * 20}`;
  const facets = CORNERS.slice(skip).map(
    corners =>
      `facet normal 0 0 0\nouter loop\n${corners.map(i => `vertex ${at(i)}`).join('\n')}\nendloop\nendfacet`
  );
  return `solid box\n${facets.join('\n')}\nendsolid box\n`;
}

async function open(page: Page, name: string, text: string, count = 1) {
  await page.locator('#hiddenFileInput').setInputFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(text),
  });
  await page.waitForFunction(n => (window as any).visualizer.spatialFiles.length === n, count);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
});

test('a closed box reports its surface area and volume', async ({ page }) => {
  await open(page, 'box.stl', boxStl());
  await page.locator('[data-tab="info"]').click();
  await page.locator('#check-mesh').click();
  const check = page.locator('#mesh-check');
  await expect(check).toContainText('Closed: Yes');
  await expect(check).toContainText('Surface area: 6200 (file units²)');
  await expect(check).toContainText('Volume: 30000 (file units³)');
  await expect(page.locator('#check-mesh')).toHaveCount(0);

  // A second model is checked on its own; the first keeps its result.
  await open(page, 'hole.stl', boxStl(1), 2);
  await page.locator('#check-mesh').click();
  await expect(check).toContainText('hole.stl');
  await expect(check).toContainText('Closed: No: 3 open edges');
  await expect(check.getByText('Volume')).toHaveCount(1);
});

test('a point cloud offers no mesh check', async ({ page }) => {
  await open(page, 'points.xyz', '0 0 0\n1 0 0\n0 1 0\n');
  await page.locator('[data-tab="info"]').click();
  await expect(page.locator('#check-mesh')).toHaveCount(0);
});
