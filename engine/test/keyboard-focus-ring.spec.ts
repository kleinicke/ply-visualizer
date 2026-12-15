import { expect, test, type Locator } from '@playwright/test';

/**
 * Buttons keep focus after a click so shortcuts keep working. Keyboard users
 * see a ring once Tab moves focus; a mouse click followed by a shortcut key
 * must not light the clicked button up.
 */
const outline = (button: Locator) =>
  button.evaluate(el => {
    const style = getComputedStyle(el);
    return style.outlineStyle === 'none' ? 'none' : `${style.outlineWidth} ${style.outlineStyle}`;
  });

test('buttons show a focus ring after Tab and not after a click', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  const addFile = page.locator('#add-file');
  await expect(addFile).toHaveText('+ Add File');

  await addFile.focus();
  await addFile.dispatchEvent('pointerdown');
  // A shortcut key after a click would make Chromium treat the button as
  // :focus-visible; the ring must still stay off.
  await page.keyboard.press('Shift');
  await expect(addFile).toBeFocused();
  expect(await outline(addFile)).toBe('none');

  // Tab through the page until "+ Add File" has focus; it gets a ring.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < 80 && !(await addFile.evaluate(el => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(addFile).toBeFocused();
  expect(await outline(addFile)).toBe('2px solid');

  // Back to the mouse: the ring goes away.
  await addFile.click({ trial: false, force: true, noWaitAfter: true, button: 'right' });
  expect(await outline(addFile)).toBe('none');
});
