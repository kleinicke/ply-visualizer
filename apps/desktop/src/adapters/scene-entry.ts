import '../../../../engine/src/hosts/embeddedViewer';
import { captureView, restoreView } from '../../../../engine/src/comparison/view';
import {
  inspectPlySample,
  parsePointLimit,
  readPlySample,
  sampleInstructions,
  sampleSummary,
  type SampleInfo,
} from '../../../../engine/src/parsers/plySample';
import { nativeSample, type Source } from './native-sample';
import { handleBrowserFiles } from '../../../../engine/src/browserFileDragDrop';
import { uiState } from '../../../../engine/src/state/ui.svelte';
import { Box3, Quaternion, Vector3 } from 'three';
const host = () => (window as any).visualizer;
const viewer = () => (window as any).embeddedViewer;
let queue = Promise.resolve();
let generation = 0;
// Source order belongs to the document and survives a restart. File names
// can repeat and the native document handles change each time the app opens.
const slots = new WeakMap<object, string>();
let removed = new Set<string>();
interface Sample {
  name: string;
  source: Source;
  limit: string;
  signal: AbortSignal;
  progress(fraction: number): void;
}

async function showSample(file: Sample) {
  const limit = parsePointLimit(file.limit);
  if (!limit) {
    throw new Error(sampleInstructions);
  }
  const data =
    'inspect' in file.source
      ? await nativeSample(file.source, limit, file.signal, file.progress)
      : await readPlySample(file.source, limit, file.signal, file.progress);
  file.signal.throwIfAborted();
  data.fileName = file.name;
  data.shortPath = file.name;
  data.fileSizeInBytes = file.source.byteLength;
  await host().displayFiles([data]);
}

const scene = {
  async samplePlan(sources: Source[], signal: AbortSignal) {
    await viewer().ready();
    const info: SampleInfo[] = [];
    for (const source of sources) {
      signal.throwIfAborted();
      info.push(
        'inspect' in source ? await source.inspect() : await inspectPlySample(source, signal)
      );
    }
    return {
      instructions: sampleInstructions,
      full: sampleSummary(info),
      estimate(text: string) {
        const choice = parsePointLimit(text);
        return choice ? sampleSummary(info, choice) : '';
      },
    };
  },
  async open(
    file: File | Sample,
    source: number,
    append = false,
    preserveCamera = false,
    readCompanion?: (relative: string) => Promise<ArrayBuffer>
  ) {
    const request = ++generation;
    const job = queue.then(async () => {
      if (request !== generation) {
        return false;
      }
      await viewer().ready();
      const saved = preserveCamera && host().spatialFiles.length ? captureView(host()) : null;
      if (!append) {
        host().comparison.exit();
        removed = new Set();
        while (host().spatialFiles.length) {
          host().removeFileByIndex(host().spatialFiles.length - 1);
        }
      }
      const before = new Set(host().spatialFiles);
      if ('source' in file) {
        await showSample(file);
      } else {
        // Open through the engine pipeline without the embedding helper's retained
        // document map: workspace previews must release replaced geometry.
        // Files arrive from the workspace window. Rewrap them in this frame so the
        // buffers they produce pass this realm's `instanceof ArrayBuffer` checks
        // (three's GLTFLoader treats a foreign buffer as parsed JSON).
        file = new File([file], file.name, { type: file.type, lastModified: file.lastModified });
        const input = document.getElementById('hiddenFileInput') as HTMLInputElement;
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
        // The reader lives in the workspace window; copy its bytes into this frame.
        await handleBrowserFiles(
          host(),
          [file],
          readCompanion
            ? async relative => ({ bytes: new Uint8Array(await readCompanion(relative)) })
            : undefined
        );
      }
      const added = host().spatialFiles.filter((data: object) => !before.has(data));
      added.forEach((data: object, index: number) => slots.set(data, `${source}/${index}`));
      if (saved) {
        restoreView(host(), saved);
        host().requestRender();
      } else if (added.length && !append) {
        scene.fit();
      }
      return request === generation && added.length > 0;
    });
    queue = job.then(
      () => {},
      () => {}
    );
    return job;
  },
  snapshot() {
    const h = host();
    return {
      objects:
        h?.spatialFiles.map((data: any, index: number) => ({
          id: String(index),
          name: data.fileName || `Object ${index + 1}`,
          source: Number(slots.get(data)?.split('/')[0]),
          count: data.vertexCount,
          sourceCount: data.sourcePointCount,
          faces: data.faceCount,
          visible: h.fileEntries.require(index).state.visible !== false,
          size: h.fileEntries.require(index).state.pointSize || 0.001,
          colors: data.hasColors,
          colorMode: h.fileEntries.require(index).state.colorMode,
        })) || [],
      fps: uiState.perfStatsText,
    };
  },
  capture() {
    const h = host();
    const camera = captureView(h);
    return {
      objects: h.spatialFiles.map((data: object, index: number) => {
        const { state } = h.fileEntries.require(index);
        return {
          slot: slots.get(data),
          visible: state.beforeComparison ?? state.visible,
          size: state.pointSize,
          colorMode: state.colorMode,
        };
      }),
      removed: [...removed],
      camera: {
        position: camera.position.toArray(),
        quaternion: camera.quaternion.toArray(),
        up: camera.up.toArray(),
        target: camera.target.toArray(),
        zoom: camera.zoom,
        fov: camera.fov,
      },
    };
  },
  restore(saved: any) {
    const h = host();
    const objects = new Map<string, any>(saved.objects?.map((o: any) => [o.slot, o]));
    removed = new Set(saved.removed);
    for (let index = h.spatialFiles.length - 1; index >= 0; index--) {
      const slot = slots.get(h.spatialFiles[index]);
      if (!slot) {
        continue;
      }
      if (removed.has(slot)) {
        h.removeFileByIndex(index);
        continue;
      }
      const object = objects.get(slot);
      if (!object) {
        continue;
      }
      if ((h.fileEntries.require(index).state.visible !== false) !== object.visible) {
        scene.visibility(index);
      }
      if (object.size > 0) {
        scene.size(index, object.size);
      }
      if (object.colorMode && object.colorMode !== h.fileEntries.require(index).state.colorMode) {
        scene.color(index, object.colorMode);
      }
    }
    if (saved.camera) {
      const { position, quaternion, up, target, zoom, fov } = saved.camera;
      restoreView(h, {
        position: new Vector3().fromArray(position),
        quaternion: new Quaternion().fromArray(quaternion),
        up: new Vector3().fromArray(up),
        target: new Vector3().fromArray(target),
        zoom,
        fov,
      });
      h.requestRender();
    }
  },
  isolate(index: number) {
    host().soloPointCloud(index);
  },
  visibility(index: number) {
    const h = host();
    if (h.comparison.state.open) {
      h.comparison.toggle(h.fileEntries.require(index).id);
    } else {
      h.setFileEntryVisibility(index, h.fileEntries.require(index).state.visible === false);
    }
  },
  remove(index: number) {
    const slot = slots.get(host().spatialFiles[index]);
    if (slot) {
      removed.add(slot);
    }
    host().removeFileByIndex(index);
  },
  size(index: number, value: number) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error('Point size must be positive.');
    }
    host().updatePointSize(index, value);
  },
  color(index: number, value: string) {
    host().onFileColorModeChange(index, value);
  },
  fit() {
    const h = host();
    h.fitCameraToAllObjects();
    // An explicit composition must include every object. The engine's robust
    // single-cloud framing can classify a much larger second mesh as outliers.
    if (h.spatialFiles.length > 1) {
      const bounds = new Box3();
      for (const mesh of h.meshes) {
        bounds.expandByObject(mesh);
      }
      if (!bounds.isEmpty()) {
        const center = bounds.getCenter(new Vector3());
        const radius = bounds.getSize(new Vector3()).length() / 2;
        const vertical = (h.camera.fov * Math.PI) / 180;
        const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * h.camera.aspect);
        const distance = (radius / Math.sin(Math.min(vertical, horizontal) / 2)) * 1.15;
        const direction = h.camera.getWorldDirection(new Vector3());
        h.camera.position.copy(center).addScaledVector(direction, -distance);
        h.controls.target.copy(center);
        h.camera.lookAt(center);
        h.controls.update();
      }
    }
    h.requestRender();
  },
  measure() {
    host().measurementManager?.togglePickMode();
  },
  clearMeasurements() {
    host().measurementManager?.clearAll();
  },
  async exportPng() {
    const canvas = host().renderer.domElement as HTMLCanvasElement;
    host().renderer.render(host().scene, host().camera);
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Screenshot failed'))))
    );
  },
  configureExport(save: (name: string, blob: Blob) => Promise<boolean>) {
    viewer().configureExport(save);
  },
};
(window as any).desktopScene = scene;
export type SceneAdapter = typeof scene;
