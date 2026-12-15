import { test, expect } from '@playwright/test';

// A plain cloud with no colours: Eye Dome Lighting's Auto mode draws it.
function plainCloud(): Buffer {
  const count = 4096;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\nend_header\n'
  );
  const body = Buffer.alloc(count * 12);
  for (let index = 0; index < count; index++) {
    const angle = index * 0.01;
    body.writeFloatLE(Math.cos(angle) * (1 + index / count), index * 12);
    body.writeFloatLE(Math.sin(angle) * (1 + index / count), index * 12 + 4);
    body.writeFloatLE(index / count - 0.5, index * 12 + 8);
  }
  return Buffer.concat([header, body]);
}

// The axes appear only while dragging. Their shaders are compiled in the
// background after startup, for the canvas and for EDL's target, under EDL's
// depth convention; a program first created on the drag means a cold compile
// that freezes the first interaction for a few hundred milliseconds.
for (const edl of ['auto', 'off'] as const) {
  test(`the first drag compiles no shaders (EDL ${edl})`, async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await page.locator('#hiddenFileInput').setInputFiles({
      name: 'plain.ply',
      mimeType: 'application/octet-stream',
      buffer: plainCloud(),
    });
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
      .toBe(1);
    await page.evaluate(mode => {
      const v = (window as any).visualizer;
      v.edlMode = mode;
      v.edlEnabled = mode !== 'off';
      v.requestRender();
    }, edl);
    // Let the idle-time precompile and a settled frame happen.
    await page.waitForTimeout(2500);
    const programs = () =>
      page.evaluate(() => (window as any).visualizer.renderer.info.programs.length as number);
    const before = await programs();

    const box = (await page.locator('#three-canvas').boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let step = 1; step <= 20; step++) {
      await page.mouse.move(x + step * 8, y + step * 3);
    }
    await page.waitForTimeout(200);
    const during = await programs();
    await page.mouse.up();

    expect(during).toBe(before);
  });
}
