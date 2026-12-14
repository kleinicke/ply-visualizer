import { expect, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Hosts other than the standalone page, for specs that can open a file
 * through them: with JETBRAINS_CLASSPATH set (see
 * jetbrains/scripts/format-matrix.mjs) the JetBrains plugin's real
 * ViewerServer serves the file, as the IDE's JCEF browser loads it; with
 * VIZ3D_PYTHON set, a local `viz3d.show()` session does.
 */
const repo = path.resolve(__dirname, '../..');

export const JETBRAINS_CLASSPATH = process.env.JETBRAINS_CLASSPATH;

export const VIZ3D_PYTHON = process.env.VIZ3D_PYTHON;
/** Extensions viz3d.show() accepts as paths (FORMATS in packages/python/viz3d/session.py). */
/** Whether specs open their files through one of the hosts above. */
export const EXTERNAL_HOST = !!(process.env.JETBRAINS_CLASSPATH || process.env.VIZ3D_PYTHON);
export const PYTHON_FILES =
  /\.(ply|xyz|xyzn|xyzrgb|pcd|pts|obj|stl|off|gltf|glb|step|stp|iges|igs|brep|las|laz|e57)$/i;

/**
 * Starts the JetBrains Java host or a Python session for one file (and its
 * companions); resolves to the viewer URL it prints.
 */
export async function startExternalHost(files: string[]) {
  const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin/java') : 'java';
  const host = JETBRAINS_CLASSPATH
    ? spawn(
        java,
        [
          '-cp',
          JETBRAINS_CLASSPATH,
          path.join(repo, 'jetbrains/scripts/smoke-server.java'),
          files[0],
          'ply',
        ],
        { stdio: ['pipe', 'pipe', 'ignore'] }
      )
    : spawn(VIZ3D_PYTHON!, [path.join(repo, 'packages/python/tests/serve_files.py'), ...files], {
        stdio: ['pipe', 'pipe', 'ignore'],
      });
  const url = await new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Viewer host startup timed out')), 30000);
    host.stdout.once('data', data => {
      clearTimeout(timeout);
      resolve(data.toString().trim());
    });
    host.once('error', error => {
      clearTimeout(timeout);
      reject(error);
    });
  });
  return {
    url,
    stop: () => {
      host.stdin.end('\n');
      host.kill();
    },
  };
}

/**
 * Opens `bytes` as a file called `name`: through the page's file input, or
 * with JETBRAINS_CLASSPATH or VIZ3D_PYTHON set, written to a scratch folder and
 * served by the JetBrains Java host or a Python session (which routes by the name's extension).
 */
export async function openBytes(page: Page, name: string, bytes: Uint8Array) {
  if (EXTERNAL_HOST) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-host-file-'));
    const file = path.join(directory, name);
    fs.writeFileSync(file, bytes);
    const host = await startExternalHost([file]);
    page.on('close', () => {
      host.stop();
      fs.rmSync(directory, { recursive: true, force: true });
    });
    await page.goto(host.url);
    return;
  }
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
}
