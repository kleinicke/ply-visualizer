import { expect, test } from '@playwright/test';
import path from 'node:path';

/**
 * Every control needs a name a screen reader can announce and a keyboard
 * user can reach. Icon-only buttons and the bare value fields beside sliders
 * had none; the welcome text's "+ Add Point Cloud" was a styled <strong>.
 */
const cloud = path.resolve(__dirname, '../../testfiles/open3d/sample_pointcloud.ply');
const mesh = path.resolve(__dirname, '../../testfiles/open3d/sample_mesh.obj');

test('the welcome text opens the file picker from the keyboard', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  const link = page.locator('#welcome-add-cloud');
  await expect(link).toHaveRole('button');
  await expect(page.locator('#welcome-message')).toContainText('drop files anywhere');
  await link.focus();
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await chooser;
});

test('mounted inputs and buttons all have an accessible name', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles([cloud, mesh]);
  await expect(page.locator('#file-list .file-item')).toHaveCount(2);
  // Mount the transform section, whose axis buttons are single letters.
  await page.locator('#file-list .transform-toggle').first().click();

  const unnamed = await page.evaluate(() => {
    const labelled = (el: Element): string => {
      const id = el.getAttribute('id');
      const label =
        (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) || el.closest('label');
      return (
        el.getAttribute('aria-label') ||
        el.getAttribute('aria-labelledby') ||
        label?.textContent?.trim() ||
        el.getAttribute('title') ||
        ''
      );
    };
    const missing: string[] = [];
    for (const el of document.querySelectorAll('input, select, textarea')) {
      const type = (el as HTMLInputElement).type;
      if (type === 'hidden' || type === 'file') {
        continue;
      }
      if (!labelled(el)) {
        missing.push(`${el.tagName.toLowerCase()}#${el.id}.${el.className}`);
      }
    }
    for (const el of document.querySelectorAll('button')) {
      // Text of one or two characters is a glyph or a letter, not a name.
      const text = (el.textContent ?? '').trim();
      if (text.length <= 2 && !el.getAttribute('aria-label') && !el.getAttribute('title')) {
        missing.push(`button#${el.id}.${el.className} "${text}"`);
      }
    }
    return missing;
  });
  expect(unnamed).toEqual([]);
});
