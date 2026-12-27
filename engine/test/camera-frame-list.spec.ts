import { test, expect } from '@playwright/test';
import path from 'path';

/**
 * Per-camera list under a camera profile entry. Camera profiles, X3A archives
 * and E57 images all build one profile group holding `camera_*` child groups,
 * so this covers the shared listing and look-through path; the JSON profile is
 * the only source small enough to load in a browser test.
 */
test.describe('Individual camera list', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles(path.resolve('../testfiles/json/camera_profile.json'));
    await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  });

  test('stays collapsed until opened, then lists every camera', async ({ page }) => {
    const disclosure = page.getByRole('button', { name: /Individual cameras/ });
    await expect(disclosure).toHaveText(/Individual cameras \(19\)/);
    await expect(page.getByRole('button', { name: 'View' })).toHaveCount(0);

    await disclosure.click();
    await expect(page.getByRole('button', { name: 'View' })).toHaveCount(19);
  });

  test('expanding a camera shows its translation', async ({ page }) => {
    await page.getByRole('button', { name: /Individual cameras/ }).click();
    await page.getByRole('button', { name: /l_00/ }).click();

    const details = page.locator('.camera-frame-details').first();
    await expect(details).toContainText('Translation');
    await expect(details).toContainText('Rotation');
  });

  test('View moves the viewer camera onto the camera centre', async ({ page }) => {
    await page.getByRole('button', { name: /Individual cameras/ }).click();

    const expected = await page.evaluate(() => {
      const visualizer = (window as any).visualizer;
      const group = visualizer.cameraGroups[0].children.find((child: any) =>
        child.name.startsWith('camera_')
      );
      group.updateWorldMatrix(true, false);
      const m = group.matrixWorld.elements;
      return [m[12], m[13], m[14]];
    });

    await page.getByRole('button', { name: 'View' }).first().click();

    const actual = await page.evaluate(() => (window as any).visualizer.camera.position.toArray());
    for (let axis = 0; axis < 3; axis++) {
      expect(actual[axis]).toBeCloseTo(expected[axis], 5);
    }
  });

  test('View pivots on the optical centre so rotating keeps the viewpoint', async ({ page }) => {
    await page.getByRole('button', { name: /Individual cameras/ }).click();
    await page.getByRole('button', { name: 'View' }).first().click();

    // The rotation centre sits on the camera itself, not on the image plane
    // metres ahead of it, so orbiting turns the view in place.
    const distance = await page.evaluate(() => {
      const visualizer = (window as any).visualizer;
      return visualizer.camera.position.distanceTo(visualizer.controls.target);
    });
    expect(distance).toBeLessThan(0.001);

    const eye = () =>
      page.evaluate(() => {
        const camera = (window as any).visualizer.camera;
        return {
          position: camera.position.toArray(),
          direction: camera.getWorldDirection(camera.up.clone().set(0, 0, 0)).toArray(),
        };
      });
    const before = await eye();

    const canvas = (await page.locator('#three-canvas').boundingBox())!;
    await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
    await page.mouse.down();
    await page.mouse.move(canvas.x + canvas.width / 2 + 120, canvas.y + canvas.height / 2 + 60, {
      steps: 12,
    });
    await page.mouse.up();
    const after = await eye();

    const moved = Math.hypot(
      ...before.position.map((value: number, axis: number) => value - after.position[axis])
    );
    const turned = Math.hypot(
      ...before.direction.map((value: number, axis: number) => value - after.direction[axis])
    );
    expect(moved).toBeLessThan(0.01);
    expect(turned).toBeGreaterThan(0.01);
  });

  test('Shift-click isolates one camera image and repeats to restore all', async ({ page }) => {
    // The lightweight JSON profile has no textures. Give its first three
    // shared frame groups plane-shaped children before opening the list; the
    // interaction under test is source-independent CameraFrameList behavior.
    await page.evaluate(() => {
      const groups = (window as any).visualizer.cameraGroups[0].children.slice(0, 3);
      for (const group of groups) {
        const plane = group.children[0].clone();
        plane.name = 'cameraImagePlane';
        plane.visible = true;
        group.add(plane);
      }
    });
    await page.getByRole('button', { name: /Individual cameras/ }).click();

    const images = page.locator('.camera-frame-row input[type="checkbox"]');
    await expect(images).toHaveCount(3);
    for (let index = 0; index < 3; index++) {
      await expect(images.nth(index)).toBeChecked();
    }

    await images.nth(1).click({ modifiers: ['Shift'] });
    await expect(images.nth(0)).not.toBeChecked();
    await expect(images.nth(1)).toBeChecked();
    await expect(images.nth(2)).not.toBeChecked();

    await images.nth(1).click({ modifiers: ['Shift'] });
    await expect(images.nth(0)).toBeChecked();
    await expect(images.nth(1)).toBeChecked();
    await expect(images.nth(2)).toBeChecked();
  });
});

/**
 * Image-plane visibility needs a source that actually embeds imagery; the E57
 * fixture is the smallest one available, so this runs separately from the
 * lightweight camera-profile cases above.
 */
test.describe('Per-camera image visibility', () => {
  test('checkboxes follow the profile-wide image toggle', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles(path.resolve('../testfiles/lidar/e57/Station018.e57'));

    const showImages = page.locator('[id^="camera-show-images-"]');
    await expect(showImages).toHaveCount(1, { timeout: 90_000 });

    // Images decode asynchronously; open the list first and wait for the frame
    // to exist so the toggle below acts on a plane that is already in place.
    await page.getByRole('button', { name: /Individual cameras/ }).click();
    const rows = page.locator('.camera-frame-row input[type="checkbox"]');
    await expect(rows).toHaveCount(1, { timeout: 90_000 });
    await expect(rows.first()).not.toBeChecked();

    await showImages.check();
    await expect(rows.first()).toBeChecked();

    // Hiding every plane from the profile toggle must clear the rows too. They
    // used to keep reporting whatever this list had last set itself.
    await showImages.uncheck();
    await expect(rows.first()).not.toBeChecked();

    await showImages.check();
    await expect(rows.first()).toBeChecked();
  });

  /**
   * Halving the 8976x4488 panorama with a canvas drawImage ran on the main
   * thread at the canvas's next flush: a 120-220 ms frame about half a second
   * after the scan appeared, mid-orbit for anyone who started turning at once.
   * It is now decoded and scaled in a worker, and copied into the plane's
   * canvas only when the plane is first drawn.
   */
  test('E57 image previews decode off the page and fill on first draw', async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      let pageDecodes = 0;
      (window as any).__pageImageDecodes = () => pageDecodes;
      const original = window.createImageBitmap.bind(window);
      (window as any).createImageBitmap = (source: any, ...rest: any[]) => {
        if (source instanceof Blob && source.type.startsWith('image/')) {
          pageDecodes++;
        }
        return (original as any)(source, ...rest);
      };
    });
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles(path.resolve('../testfiles/lidar/e57/Station018.e57'));
    await page.getByRole('button', { name: /Individual cameras/ }).click({ timeout: 90_000 });
    await expect(page.locator('.camera-frame-row')).toHaveCount(1, { timeout: 90_000 });
    expect(await page.evaluate(() => (window as any).__pageImageDecodes())).toBe(0);

    // The plane's canvas is blank until the plane is drawn.
    const centrePixel = () =>
      page.evaluate(() => {
        let canvas: HTMLCanvasElement | null = null;
        (window as any).visualizer.scene.traverse((object: any) => {
          if (object.name === 'cameraImagePlane') {
            canvas = object.material.map.image;
          }
        });
        const target = canvas as HTMLCanvasElement | null;
        if (!target) {
          return null;
        }
        const pixel = target
          .getContext('2d')!
          .getImageData(target.width >> 1, target.height >> 1, 1, 1).data;
        return { width: target.width, height: target.height, rgba: [...pixel] };
      });
    expect(await centrePixel()).toEqual({ width: 4488, height: 2244, rgba: [0, 0, 0, 0] });

    await page.locator('[id^="camera-show-images-"]').check();
    await expect.poll(async () => (await centrePixel())?.rgba[3], { timeout: 10_000 }).toBe(255);

    // Every byte matches the previous page path: a full decode on the page,
    // then a halving drawImage into the preview canvas.
    const comparison = await page.evaluate(async () => {
      let canvas: HTMLCanvasElement | null = null;
      let image: any = null;
      (window as any).visualizer.scene.traverse((object: any) => {
        if (object.name === 'cameraImagePlane') {
          canvas = object.material.map.image;
        }
        if (object.userData?.e57Images?.length) {
          image = object.userData.e57Images[0];
        }
      });
      const target = canvas as unknown as HTMLCanvasElement;
      const actual = target.getContext('2d')!.getImageData(0, 0, target.width, target.height).data;
      const bitmap = await createImageBitmap(new Blob([image.data], { type: image.mimeType }));
      const width = Math.max(1, Math.round(bitmap.width * 0.5));
      const height = Math.max(1, Math.round(bitmap.height * 0.5));
      const reference = document.createElement('canvas');
      reference.width = width;
      reference.height = height;
      const context = reference.getContext('2d', { willReadFrequently: !!image.mask })!;
      context.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      const expected = context.getImageData(0, 0, width, height).data;
      let differing = 0;
      for (let i = 0; i < expected.length; i++) {
        differing += actual[i] === expected[i] ? 0 : 1;
      }
      return { size: [width, height], hasMask: !!image.mask, differing };
    });
    expect(comparison).toEqual({ size: [4488, 2244], hasMask: false, differing: 0 });
  });
});
