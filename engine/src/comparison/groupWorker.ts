import { groupFiles, type SceneFile } from './groups';

// Custom patterns run outside the UI thread, with a time limit in the caller.
self.onmessage = ({ data }: MessageEvent<{ files: SceneFile[]; pattern: string }>) => {
  try {
    const groups = groupFiles(data.files, 'pattern', new RegExp(data.pattern, 'du'));
    self.postMessage({ groups });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
