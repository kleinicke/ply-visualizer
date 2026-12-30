import type * as vscode from 'vscode';
import { join } from 'node:path';
import type { DatasetScene } from './types';
import { StereoProvider } from './stereoProvider';
import { downloadFile, together, type Download, type Report } from './download';

export class MiddleburyProvider extends StereoProvider {
  readonly displayName = 'Middlebury Stereo 2014';
  constructor(
    context: vscode.ExtensionContext,
    private readonly download: Download = downloadFile
  ) {
    super(context, 'middlebury');
  }

  protected readonly scenes: DatasetScene[] = [
    'Adirondack',
    'Backpack',
    'Bicycle1',
    'Cable',
    'Classroom1',
    'Couch',
    'Flowers',
    'Jadeplant',
    'Mask',
    'Motorcycle',
    'Piano',
    'Pipes',
    'Playroom',
    'Playtable',
    'Recycle',
    'Shelves',
    'Shopvac',
    'Sticks',
    'Storage',
    'Sword1',
    'Sword2',
    'Umbrella',
    'Vintage',
  ].map(displayName => ({
    name: `${displayName}-perfect`,
    displayName,
    cached: false,
    files: { calibration: 'calib.txt', disparity: 'disp0.pfm', image: 'im0.png' },
  }));

  protected async fetchScene(
    scene: DatasetScene,
    stage: string,
    signal: AbortSignal,
    report?: Report
  ): Promise<void> {
    const url = `https://vision.middlebury.edu/stereo/data/scenes2014/datasets/${scene.name}`;
    const requests = Object.values(scene.files).map(
      file => (stop: AbortSignal) =>
        this.download(`${url}/${file}`, join(stage, file), stop, report)
    );
    await together(requests, signal);
    await this.install(scene, stage, signal);
  }
}
