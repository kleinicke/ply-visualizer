import * as vscode from 'vscode';
import * as path from 'node:path';
import { readFile } from 'node:fs/promises';
import type { DatasetProvider, DatasetScene, DatasetMetadata } from './types';
import { MiddleburyProvider } from './middleburyProvider';
import { Eth3dProvider } from './eth3dProvider';
import { parseStereoCalibration } from './calibrationParser';
import { clearDatasetCache } from './stereoProvider';

export class DatasetManager {
  private readonly providers: DatasetProvider[];
  private busy = false;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.providers = [new MiddleburyProvider(context), new Eth3dProvider(context)];
  }

  private canStart(): boolean {
    if (!this.busy) {
      return true;
    }
    void vscode.window.showInformationMessage('A dataset operation is already in progress.');
    return false;
  }

  async showDatasetPicker(): Promise<void> {
    if (!this.canStart()) {
      return;
    }
    this.busy = true;
    try {
      const selectedProvider = await vscode.window.showQuickPick(
        this.providers.map(provider => ({
          label: provider.displayName,
          description: `${provider.name} dataset`,
          provider,
        })),
        {
          placeHolder: 'Select a dataset',
          title: 'Dataset Selection',
        }
      );
      if (selectedProvider) {
        await this.showScenePicker(selectedProvider.provider);
      }
    } catch (error) {
      void vscode.window.showErrorMessage(
        `Failed to load dataset: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      this.busy = false;
    }
  }

  private async showScenePicker(provider: DatasetProvider): Promise<void> {
    const scenes = await provider.getScenes();
    const selected = await vscode.window.showQuickPick(
      scenes.map(scene => ({
        label: `${scene.cached ? '$(check)' : '$(cloud-download)'} ${scene.displayName}`,
        description: scene.cached ? 'Cached locally' : 'Download required',
        detail: scene.name,
        scene,
      })),
      {
        placeHolder: 'Select a scene to load',
        title: `${provider.displayName} Scenes`,
      }
    );
    if (!selected) {
      return;
    }
    const scene = selected.scene;
    const files =
      (await provider.getCachedScene(scene)) ?? (await this.downloadScene(provider, scene));
    if (files) {
      await vscode.commands.executeCommand(
        'vscode.openWith',
        vscode.Uri.file(files.disparityPath),
        'plyViewer.plyEditor'
      );
    }
  }

  private async downloadScene(provider: DatasetProvider, scene: DatasetScene) {
    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `Downloading ${scene.displayName} scene`,
        cancellable: true,
      },
      async (progress, token) => {
        const request = new AbortController();
        const cancelled = token.onCancellationRequested(() => request.abort());
        try {
          if (token.isCancellationRequested) {
            return;
          }
          const files = await provider.downloadScene(
            scene,
            ({ stage, file, total, loaded }) => {
              const percent = total > 0 ? ` (${Math.round((loaded * 100) / total)}%)` : '';
              progress.report({ message: `${stage} ${file}${percent}` });
            },
            request.signal
          );
          return token.isCancellationRequested ? undefined : files;
        } catch (error) {
          if (!token.isCancellationRequested) {
            throw error;
          }
          return;
        } finally {
          cancelled.dispose();
        }
      }
    );
  }

  /** Resolve the companions during the open itself. The editor can begin
   * reading before vscode.openWith returns, including on the very first open.
   * Only the provider's own cached disparity files opt in. */
  async getSceneMetadata(filePath: string): Promise<DatasetMetadata | undefined> {
    if (!/\.pfm$/i.test(filePath)) {
      return undefined;
    }
    for (const provider of this.providers) {
      const scene = provider.sceneForDisparity(filePath);
      if (!scene) {
        continue;
      }
      const parent = path.dirname(filePath);
      const text = await readFile(path.join(parent, scene.files.calibration), 'utf8');
      return {
        sceneName: scene.displayName,
        calibration: parseStereoCalibration(text),
        imagePath: path.join(parent, scene.files.image),
      };
    }
    return undefined;
  }

  async clearAllCache(): Promise<void> {
    if (!this.canStart()) {
      return;
    }
    this.busy = true;
    try {
      const response = await vscode.window.showWarningMessage(
        'Delete all downloaded Middlebury and ETH3D scenes? This cannot be undone.',
        { modal: true },
        'Clear Cache'
      );
      if (response !== 'Clear Cache') {
        return;
      }
      await clearDatasetCache(this.context.globalStorageUri.fsPath);
      void vscode.window.showInformationMessage('Dataset cache cleared.');
    } catch (error) {
      void vscode.window.showErrorMessage(
        `Could not clear the dataset cache: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      this.busy = false;
    }
  }
}
