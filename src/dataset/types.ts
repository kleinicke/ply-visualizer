import type { CalibTxtData } from '../../engine/src/depth/CalibTxtParser';

export interface DatasetMetadata {
  sceneName: string;
  calibration: CalibTxtData;
  imagePath: string;
}

export interface DatasetScene {
  name: string;
  displayName: string;
  cached: boolean;
  files: {
    calibration: string;
    disparity: string;
    image: string;
  };
}

export interface DatasetProvider {
  name: string;
  displayName: string;
  getScenes(): Promise<DatasetScene[]>;
  sceneForDisparity(filePath: string): DatasetScene | undefined;
  downloadScene(
    scene: DatasetScene,
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<CachedSceneFiles>;
  getCachedScene(scene: DatasetScene): Promise<CachedSceneFiles | null>;
}

export interface CachedSceneFiles {
  calibrationPath: string;
  disparityPath: string;
  imagePath: string;
  calibration: CalibTxtData;
}

export interface DownloadProgress {
  file: string;
  loaded: number;
  total: number;
  stage: 'downloading' | 'parsing' | 'complete' | 'extracting' | 'merging' | 'cleanup';
}
