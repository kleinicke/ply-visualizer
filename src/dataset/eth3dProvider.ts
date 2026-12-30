import type * as vscode from 'vscode';
import { mkdir, readdir, rename } from 'node:fs/promises';
import { join } from 'node:path';
import type { DatasetScene } from './types';
import { StereoProvider } from './stereoProvider';
import { downloadFile, together, type Download, type Report } from './download';
import { unpackArchive } from './unpackArchive';

export class Eth3dProvider extends StereoProvider {
  readonly displayName = 'ETH3D Two-View Stereo';
  constructor(
    context: vscode.ExtensionContext,
    private readonly download: Download = downloadFile
  ) {
    super(context, 'eth3d', 'two_view_training');
  }

  protected readonly scenes: DatasetScene[] = [
    ['delivery_area_1l', 'Delivery Area 1L'],
    ['delivery_area_1s', 'Delivery Area 1S'],
    ['delivery_area_2l', 'Delivery Area 2L'],
    ['delivery_area_2s', 'Delivery Area 2S'],
    ['delivery_area_3l', 'Delivery Area 3L'],
    ['delivery_area_3s', 'Delivery Area 3S'],
    ['electro_1l', 'Electro 1L'],
    ['electro_1s', 'Electro 1S'],
    ['electro_2l', 'Electro 2L'],
    ['electro_2s', 'Electro 2S'],
    ['electro_3l', 'Electro 3L'],
    ['electro_3s', 'Electro 3S'],
    ['facade_1s', 'Facade 1S'],
    ['forest_1s', 'Forest 1S'],
    ['forest_2s', 'Forest 2S'],
    ['playground_1l', 'Playground 1L'],
    ['playground_1s', 'Playground 1S'],
    ['playground_2l', 'Playground 2L'],
    ['playground_2s', 'Playground 2S'],
    ['playground_3l', 'Playground 3L'],
    ['playground_3s', 'Playground 3S'],
    ['terrace_1s', 'Terrace 1S'],
    ['terrace_2s', 'Terrace 2S'],
    ['terrains_1l', 'Terrains 1L'],
    ['terrains_1s', 'Terrains 1S'],
    ['terrains_2l', 'Terrains 2L'],
    ['terrains_2s', 'Terrains 2S'],
  ].map(([name, displayName]) => ({
    name,
    displayName,
    cached: false,
    files: { calibration: 'calib.txt', disparity: 'disp0GT.pfm', image: 'im0.png' },
  }));

  protected async fetchScene(
    selected: DatasetScene,
    stage: string,
    signal: AbortSignal,
    report?: Report
  ): Promise<void> {
    // The image and ground-truth archives are independent. Unpack each
    // as soon as it arrives, off the extension host, in its own directory.
    const [images, depth] = await together(
      ['two_view_training', 'two_view_training_gt'].map(name => async (stop: AbortSignal) => {
        const file = name + '.7z';
        const archive = join(stage, file);
        const output = join(stage, name);
        await this.download(`https://www.eth3d.net/data/${file}`, archive, stop, report);
        report?.({ file, stage: 'extracting', loaded: 0, total: 0 });
        await mkdir(output);
        await unpackArchive(archive, output, stop);
        // Some archives contain a wrapper directory, others the scenes
        // themselves. Both ground-truth layouts occur in local caches.
        const entries = await readdir(output);
        const top = entries.find(entry => entry === 'two_view_training' || entry === name);
        return top ? join(output, top) : output;
      }),
      signal
    );
    const available = new Set(await readdir(images));
    const depths = new Set(await readdir(depth));
    const complete = (scene: DatasetScene) => available.has(scene.name) && depths.has(scene.name);
    if (!complete(selected)) {
      throw new Error(`ETH3D archives do not include ${selected.displayName}`);
    }
    // Each archive covers the full set. Reuse the files by renaming on
    // the same volume, avoiding a second copy of both extracted trees.
    report?.({ file: 'ETH3D', stage: 'merging', loaded: 0, total: 0 });
    for (const scene of [selected, ...this.scenes.filter(s => s !== selected && complete(s))]) {
      signal.throwIfAborted();
      if (scene !== selected && (await this.getCachedScene(scene))) {
        continue;
      }
      const file = scene.files.disparity;
      const directory = join(images, scene.name);
      await rename(join(depth, scene.name, file), join(directory, file));
      await this.install(scene, directory, signal);
    }
  }
}
