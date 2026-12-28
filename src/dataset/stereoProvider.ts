import type * as vscode from 'vscode';
import { lstat, mkdir, mkdtemp, open, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pngProblem, pfmProblem } from '../../engine/src/depth/depthSignature';
import { parseStereoCalibration } from './calibrationParser';
import type { CachedSceneFiles, DatasetProvider, DatasetScene } from './types';
import type { Report } from './download';

async function isCacheDirectory(directory: string): Promise<boolean> {
  try {
    if (!(await lstat(directory)).isDirectory()) {
      throw new Error('Expected a dataset cache directory at ' + directory);
    }
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function nonempty(file: string): Promise<boolean> {
  try {
    const info = await lstat(file);
    return info.isFile() && info.size > 0;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

async function present(scene: DatasetScene, directory: string): Promise<boolean> {
  const files = Object.values(scene.files);
  const found = await Promise.all(files.map(file => nonempty(join(directory, file))));
  return found.every(Boolean);
}

async function header(file: string, png = false) {
  const handle = await open(file, 'r');
  try {
    const head = Buffer.alloc(512);
    const { bytesRead } = await handle.read(head, 0, head.length, 0);
    if (png && bytesRead >= 33) {
      // The public stereo image pairs end with the 12-byte PNG IEND
      // chunk. Detect partial cache writes without reading every pixel.
      const size = (await handle.stat()).size;
      const end = Buffer.alloc(12);
      await handle.read(end, 0, end.length, size - end.length);
      if (end.toString('hex') !== '0000000049454e44ae426082') {
        throw new Error('The cached PNG is cut short or missing its IEND chunk.');
      }
    }
    return head.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

async function readScene(scene: DatasetScene, directory: string): Promise<CachedSceneFiles> {
  const calibrationPath = join(directory, scene.files.calibration);
  const disparityPath = join(directory, scene.files.disparity);
  const imagePath = join(directory, scene.files.image);
  // A server can return an HTML error page with HTTP 200. Check the
  // signatures and dimensions before publishing the three files together.
  const [text, pfm, png, stat] = await Promise.all([
    readFile(calibrationPath, 'utf8'),
    header(disparityPath),
    header(imagePath, true),
    lstat(disparityPath),
  ]);
  const calibration = parseStereoCalibration(text);
  const problem =
    pfmProblem(scene.files.disparity, pfm, stat.size, calibration) ??
    pngProblem(scene.files.image, png, calibration);
  if (problem) {
    throw new Error(problem);
  }
  return { calibrationPath, calibration, disparityPath, imagePath };
}

/** Both datasets consist of rectified left images, disparity and calib.txt.
 * Only their directory layouts and delivery (individual files or 7z) differ. */
export abstract class StereoProvider implements DatasetProvider {
  abstract readonly displayName: string;
  protected abstract readonly scenes: DatasetScene[];
  private readonly cache: string;
  private readonly folders: string[];

  constructor(
    context: vscode.ExtensionContext,
    readonly name: string,
    subfolder = ''
  ) {
    const root = join(context.globalStorageUri.fsPath, 'datasets');
    const provider = join(root, name);
    this.cache = join(provider, subfolder);
    this.folders = subfolder ? [root, provider, this.cache] : [root, provider];
  }

  private directory(scene: DatasetScene) {
    return join(this.cache, scene.name);
  }

  sceneForDisparity(filePath: string): DatasetScene | undefined {
    return this.scenes.find(
      scene => join(this.directory(scene), scene.files.disparity) === filePath
    );
  }

  async getScenes(): Promise<DatasetScene[]> {
    return Promise.all(
      this.scenes.map(async scene => ({
        ...scene,
        cached: !!(await this.getCachedScene(scene)),
      }))
    );
  }

  async getCachedScene(scene: DatasetScene): Promise<CachedSceneFiles | null> {
    const directory = this.directory(scene);
    if (!(await present(scene, directory))) {
      return null;
    }
    try {
      return await readScene(scene, directory);
    } catch (error) {
      console.warn(
        `Could not use cached scene ${scene.name}: ${error instanceof Error ? error.message : String(error)}`
      );
      return null;
    }
  }

  async downloadScene(
    selection: DatasetScene,
    report?: Report,
    signal = new AbortController().signal
  ): Promise<CachedSceneFiles> {
    signal.throwIfAborted();
    const scene = this.scenes.find(s => s.name === selection.name);
    if (!scene) {
      throw new Error('Unknown dataset scene');
    }
    // Never let a linked directory redirect a write outside global storage.
    for (const folder of [...this.folders, this.directory(scene)]) {
      if (!(await isCacheDirectory(folder))) {
        break;
      }
    }
    const cached = await this.getCachedScene(scene);
    signal.throwIfAborted();
    if (cached) {
      return cached;
    }
    await mkdir(this.cache, { recursive: true });
    const stage = await mkdtemp(join(this.cache, '.incoming-'));
    try {
      await this.fetchScene(scene, stage, signal, report);
      const result = await this.getCachedScene(scene);
      if (!result) {
        throw new Error(`Missing files for ${scene.displayName}`);
      }
      return result;
    } finally {
      await rm(stage, { recursive: true, force: true });
    }
  }

  protected abstract fetchScene(
    scene: DatasetScene,
    stage: string,
    signal: AbortSignal,
    report?: Report
  ): Promise<void>;

  /** No partial download is ever written over a cached file. Keep unrelated
   * files in existing directories, and publish the disparity map last. */
  protected async install(
    scene: DatasetScene,
    prepared: string,
    signal: AbortSignal
  ): Promise<void> {
    if (!(await present(scene, prepared))) {
      throw new Error(`Incomplete download for ${scene.displayName}`);
    }
    await readScene(scene, prepared);
    signal.throwIfAborted();
    const destination = this.directory(scene);
    if (!(await isCacheDirectory(destination))) {
      await mkdir(destination);
    }
    for (const file of [scene.files.calibration, scene.files.image, scene.files.disparity]) {
      await rename(join(prepared, file), join(destination, file));
    }
  }
}

/** Delete only the two managed caches. Never follow a redirected cache
 * root or remove other content in the extension's storage directory. */
export async function clearDatasetCache(globalStorage: string): Promise<void> {
  const root = join(globalStorage, 'datasets');
  if (!(await isCacheDirectory(root))) {
    return;
  }
  for (const name of ['middlebury', 'eth3d']) {
    await rm(join(root, name), { recursive: true, force: true });
  }
}
