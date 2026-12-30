import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { EXTERNAL_HOST, openBytes, PYTHON_FILES, VIZ3D_PYTHON } from './externalHost';

/**
 * A download cut short or a file still being written must not hang the
 * viewer, throw page errors or break later opens. For one file per format,
 * open its first half and first twentieth: the viewer has to settle on either
 * loaded data or its error overlay, and then open a complete file normally.
 * Whether a format keeps the records that are present (text rows, STL and
 * binary PCD) or refuses the file (PLY, NPY) is each reader's documented
 * policy; this spec only requires that the outcome is visible.
 *
 * With JETBRAINS_CLASSPATH or VIZ3D_PYTHON set, each short file is served by
 * the JetBrains plugin's Java host (npm run test:jetbrains:damaged) or a
 * Python session instead; those hosts read files themselves and serve one
 * file, so the follow-up open is skipped.
 */
const repo = path.join(__dirname, '../..');
const FILES = [
  'testfiles/open3d/sample_pointcloud.ply',
  'testfiles/open3d/sample_pointcloud.pcd',
  'testfiles/open3d/sample_pointcloud.pts',
  'testfiles/open3d/sample_pointcloud.xyz',
  'testfiles/open3d/sample_pointcloud.xyzn',
  'testfiles/open3d/sample_pointcloud.xyzrgb',
  'testfiles/open3d/sample_pointcloud_1250x3.npy',
  'engine/test/fixtures/ascii/binary.pcd',
  'engine/test/fixtures/ascii/compressed.pcd',
  'engine/test/fixtures/kitti/mini.bin',
  'engine/test/fixtures/lidar/attributes.las',
  'engine/test/fixtures/lidar/attributes.laz',
  'engine/test/fixtures/lidar/multi-scan.e57',
  'testfiles/open3d/sample_mesh.ply',
  'testfiles/open3d/sample_mesh.obj',
  'testfiles/obj/airboat.obj',
  'testfiles/open3d/sample_mesh.stl',
  'testfiles/open3d/sample_mesh.off',
  'testfiles/open3d/sample_mesh.gltf',
  'testfiles/open3d/sample_mesh.glb',
  'engine/test/fixtures/square.step',
  'testfiles/tif/depth.tif',
  'testfiles/pfm/test_depth.pfm',
  'engine/test/fixtures/sintel.dpt',
  'testfiles/np/test_depth_small.npy',
];

test.describe('truncated files', () => {
  test.describe.configure({ mode: 'parallel' });
  for (const file of FILES) {
    for (const fraction of [0.5, 0.05]) {
      test(`${path.basename(file)} cut to ${fraction * 100}%`, async ({ page }) => {
        test.skip(
          !!VIZ3D_PYTHON && !PYTHON_FILES.test(file),
          'viz3d.show() does not open this format'
        );
        test.setTimeout(60_000);
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        const bytes = fs.readFileSync(path.join(repo, file));
        const short = bytes.subarray(0, Math.max(16, Math.floor(bytes.length * fraction)));
        await openBytes(page, path.basename(file), short);
        await expect
          .poll(
            async () => {
              // Depth images ask for camera parameters first.
              const depthOk = page.locator('#depth-ok');
              if (await depthOk.isVisible().catch(() => false)) {
                await depthOk.click().catch(() => undefined);
              }
              return page.evaluate(() => {
                if ((window as any).visualizer.spatialFiles.length > 0) {
                  return 'loaded';
                }
                // The JetBrains bridge reports a file it could not hand over
                // in its own alert.
                const overlay = document.querySelector(
                  '#error:not(.hidden), [role="alert"]'
                ) as HTMLElement | null;
                return overlay?.innerText.trim() ? 'error' : '';
              });
            },
            { timeout: 30_000, message: 'the viewer settles on data or an error' }
          )
          .not.toBe('');
        expect(errors).toEqual([]);
        if (
          VIZ3D_PYTHON &&
          !(await page.evaluate(() => (window as any).visualizer.spatialFiles.length))
        ) {
          // The Python session's own error names the failure, not just the
          // fact that the scene is incomplete.
          await expect(page.getByText(/Could not load the complete scene: \S/)).toBeVisible();
        }
        if (EXTERNAL_HOST) {
          return;
        }

        await page
          .locator('#hiddenFileInput')
          .setInputFiles(path.join(repo, 'testfiles/open3d/sample_pointcloud.ply'));
        await expect
          .poll(
            () =>
              page.evaluate(() =>
                (window as any).visualizer.spatialFiles.some((d: any) => d.vertexCount === 1250)
              ),
            { timeout: 20_000, message: 'a complete file opens afterwards' }
          )
          .toBe(true);
        expect(errors).toEqual([]);
      });
    }
  }
});
