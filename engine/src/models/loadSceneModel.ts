import { experimentOn } from '../experiments';
import { gltfProblem } from './gltfProblem';
import * as THREE from 'three';
import { readRemoteModelResource } from './remoteModelResource';
import { SceneModel, modelSpatialData } from './sceneModel';
import { cadFormatForExtension, type CadDecoder } from './cadTypes';

export interface ModelResource {
  bytes: Uint8Array<ArrayBuffer>;
  mime?: string;
}
export interface ModelSource {
  bytes: Uint8Array<ArrayBuffer>;
  fileName: string;
  baseUrl?: string;
  readResource?: (relative: string) => Promise<ModelResource>;
  files?: File[];
  /** Receives each of `files` that the model reads as a buffer or texture. */
  consumed?: Set<File>;
  decodeCad?: CadDecoder;
}

/** Preload declared resources so loaders can use ordinary browser blob URLs in
 * both hosts. This is also how remote VS Code assets avoid browser CORS. */
async function prepareResources(source: ModelSource, manager: THREE.LoadingManager) {
  const urls = new Map<string, string>();
  const warnings: string[] = [];
  const resourceErrors = new Map<string, string>();
  const normalize = (name: string) => {
    try {
      name = decodeURIComponent(name);
    } catch {}
    return name.replace(/\\/g, '/').replace(/^\.\//, '').toLowerCase();
  };
  const references = new Set<string>();
  let json: any;
  // Only the text formats below scan the whole file; a GLB or other binary
  // model would otherwise be decoded into a string as large as the file.
  const text = () => new TextDecoder().decode(source.bytes);
  if (/\.gltf$/i.test(source.fileName)) {
    json = JSON.parse(text());
  } else if (/\.glb$/i.test(source.fileName)) {
    const view = new DataView(
      source.bytes.buffer,
      source.bytes.byteOffset,
      source.bytes.byteLength
    );
    const length = view.getUint32(12, true);
    json = JSON.parse(new TextDecoder().decode(source.bytes.subarray(20, 20 + length)));
  }
  // The inline MCP host deliberately forbids workers, including blob workers.
  // Three's Draco decoder requires one, so report the limitation before it can
  // hang waiting for a worker that the host's CSP will not start.
  if (
    document.documentElement.dataset.mcpApp === 'true' &&
    json?.meshes?.some((mesh: any) =>
      mesh.primitives?.some((primitive: any) => primitive.extensions?.KHR_draco_mesh_compression)
    )
  ) {
    throw new Error('Draco-compressed glTF is not supported in the inline MCP viewer.');
  }
  if (json) {
    for (const entry of [...(json.buffers || []), ...(json.images || [])]) {
      if (entry.uri && !entry.uri.startsWith('data:')) {
        references.add(entry.uri);
      }
    }
  } else if (/\.dae$/i.test(source.fileName)) {
    const doc = new DOMParser().parseFromString(text(), 'application/xml');
    for (const entry of doc.querySelectorAll('library_images image init_from')) {
      const value = entry.textContent?.trim();
      if (value) {
        references.add(value);
      }
    }
  } else if (/\.(fbx|3ds|wrl)$/i.test(source.fileName)) {
    // FBX/3DS store external texture filenames as strings even in binary files.
    // WRL ImageTexture URLs are quoted strings and use the same resolver.
    // Keep basename matching for old DOS/absolute exporter paths.
    for (const match of text().matchAll(/[\w .\-/\\:]+\.(?:png|jpe?g|tga|bmp|webp|gif)/gi)) {
      const name = match[0].trim().replace(/^.*?([A-Za-z]:[\\/])/, '$1');
      if (name.length < 512) {
        references.add(name);
      }
    }
  }
  const read = async (relative: string): Promise<ModelResource> => {
    const exact = source.files?.find(
      file => normalize(file.webkitRelativePath || file.name) === normalize(relative)
    );
    const basename = normalize(relative).split('/').pop();
    const candidates = source.files?.filter(file => normalize(file.name) === basename) || [];
    const file = exact || (candidates.length === 1 ? candidates[0] : undefined);
    if (file) {
      source.consumed?.add(file);
      return { bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type };
    }
    if (source.readResource) {
      return source.readResource(relative);
    }
    if (!source.baseUrl) {
      throw new Error(`Select the model together with its supporting file: ${relative}`);
    }
    return readRemoteModelResource(relative, source.baseUrl);
  };
  await Promise.all(
    [...references].map(async name => {
      try {
        const resource = await read(name);
        const type =
          resource.mime ||
          (/\.png$/i.test(name)
            ? 'image/png'
            : /\.jpe?g$/i.test(name)
              ? 'image/jpeg'
              : /\.gif$/i.test(name)
                ? 'image/gif'
                : 'application/octet-stream');
        urls.set(normalize(name), URL.createObjectURL(new Blob([resource.bytes], { type })));
      } catch (error) {
        resourceErrors.set(
          normalize(name),
          `${name}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    })
  );
  manager.setURLModifier(url => {
    if (/^(data|blob):/.test(url)) {
      return url;
    }
    const normalized = normalize(url);
    const found =
      urls.get(normalized) ||
      [...urls].find(
        ([name]) =>
          normalized.endsWith('/' + name) || normalized.split('/').pop() === name.split('/').pop()
      )?.[1];
    // Do not silently fetch unresolved local paths from the website's origin.
    if (found) {
      return found;
    }
    const warning = resourceErrors.get(normalized) || `Missing model resource: ${url}`;
    if (!warnings.includes(warning)) {
      warnings.push(warning);
    }
    return 'data:application/octet-stream;base64,';
  });
  manager.onError = url =>
    warnings.push(
      `Could not load model resource: ${url.startsWith('blob:') ? 'texture or buffer' : url}`
    );
  return { warnings, release: revokeAll(urls) };
}

/**
 * Built outside `prepareResources`: a closure made there shares its context
 * with `read`, which captures the model source, and the scene model keeps
 * `release` for its lifetime, so the whole file stayed in memory with it.
 */
function revokeAll(urls: Map<string, string>): () => void {
  return () => {
    for (const url of urls.values()) {
      URL.revokeObjectURL(url);
    }
  };
}

export async function loadSceneModel(source: ModelSource) {
  if (experimentOn('clearModelErrors')) {
    const problem = gltfProblem(source.fileName, source.bytes);
    if (problem) {
      throw new Error(problem);
    }
  }
  const manager = new THREE.LoadingManager();
  const resources = await prepareResources(source, manager);
  // Texture loaders finish after synchronous FBX/DAE/3DS parsing. Hold the file
  // open until their loading manager settles so screenshots and errors are final.
  let resolveTextures: () => void;
  const textures = new Promise<void>(resolve => {
    resolveTextures = resolve;
  });
  manager.onLoad = () => resolveTextures();
  manager.itemStart('scene-model');
  try {
    let root: THREE.Object3D;
    let clips: THREE.AnimationClip[] = [];
    const extension = source.fileName.split('.').pop()!.toLowerCase();
    if (extension === 'gltf' || extension === 'glb') {
      const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
      ]);
      // Use a separate manager: the model's URL modifier only permits its
      // declared companion files, while Draco's bundled decoder is our asset.
      // The glTF-only decoder: smaller than the general one, and with explicit
      // URLs DRACOLoader never needs its asm.js fallback. Both webpack configs
      // stop DRACOLoader.js from emitting those defaults (`url: false`).
      const draco = new DRACOLoader().setDecoderPath({
        js: new URL('three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js', import.meta.url)
          .href,
        wasm: new URL('three/examples/jsm/libs/draco/gltf/draco_decoder.wasm', import.meta.url)
          .href,
      });
      let gltf;
      try {
        gltf = await new GLTFLoader(manager)
          .setDRACOLoader(draco)
          .parseAsync(source.bytes.buffer, '');
      } finally {
        // Parsing has finished using the decoder; release its workers and blob URL.
        draco.dispose();
      }
      root = gltf.scene;
      root.userData.units = 'meter'; // Fixed by the glTF specification.
      clips = gltf.animations;
    } else if (extension === 'fbx') {
      const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
      root = new FBXLoader(manager).parse(source.bytes.buffer, '');
      // Centimetres per file unit; the loader leaves the coordinates as stored.
      root.userData.units = { 0.1: 'millimeter', 1: 'centimeter', 100: 'meter' }[
        root.userData.unitScaleFactor as number
      ];
      clips = root.animations;
    } else if (extension === 'dae') {
      const { ColladaLoader } = await import('three/examples/jsm/loaders/ColladaLoader.js');
      const collada = new ColladaLoader(manager).parse(new TextDecoder().decode(source.bytes), '');
      if (!collada) {
        throw new Error('Invalid Collada document');
      }
      root = collada.scene;
      root.userData.units = 'meter'; // The loader applies the document's unit.
      clips = root.animations;
    } else if (extension === '3ds') {
      const { TDSLoader } = await import('three/examples/jsm/loaders/TDSLoader.js');
      root = new TDSLoader(manager).parse(source.bytes.buffer, '');
    } else if (extension === '3mf') {
      const { ThreeMFLoader } = await import('three/examples/jsm/loaders/3MFLoader.js');
      root = new ThreeMFLoader(manager).parse(source.bytes.slice().buffer);
    } else if (extension === 'amf') {
      const { AMFLoader } = await import('three/examples/jsm/loaders/AMFLoader.js');
      let bytes = source.bytes;
      if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
        const { unzipSync } = await import('three/examples/jsm/libs/fflate.module.js');
        const files = unzipSync(bytes);
        const entry = Object.keys(files).find(name => /\.amf$/i.test(name));
        if (!entry) {
          throw new Error('AMF archive contains no AMF document.');
        }
        bytes = new Uint8Array(files[entry]);
      }
      const document = new DOMParser().parseFromString(
        new TextDecoder().decode(bytes),
        'application/xml'
      );
      if (
        document.querySelector('parsererror') ||
        document.documentElement.localName.toLowerCase() !== 'amf'
      ) {
        throw new Error('Invalid AMF document.');
      }
      root = new AMFLoader(manager).parse(bytes.slice().buffer);
      root.userData.units = 'millimeter'; // The loader converts the document's unit.
      if (document.getElementsByTagName('constellation').length) {
        resources.warnings.push('AMF object arrangements (constellations) are not supported.');
      }
    } else if (extension === 'wrl') {
      const { VRMLLoader } = await import('three/examples/jsm/loaders/VRMLLoader.js');
      root = new VRMLLoader(manager).parse(new TextDecoder().decode(source.bytes), '');
      // VRMLLoader represents a world background with 10,000-unit spheres.
      // They must not enter model bounds: otherwise the actual object becomes
      // a speck inside the fitted sky. Retain the viewer's own background.
      const backgrounds: THREE.Object3D[] = [];
      root.traverse(object => {
        if (object.renderOrder === -Infinity) {
          backgrounds.push(object);
        }
      });
      for (const background of backgrounds) {
        background.removeFromParent();
        background.traverse(object => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach(material => material.dispose());
          }
        });
      }
    } else if (cadFormatForExtension(extension)) {
      const { loadCadModel } = await import('./loadCadModel');
      root = await loadCadModel(source.bytes, cadFormatForExtension(extension)!, source.decodeCad);
    } else {
      throw new Error(`Unsupported scene format: ${extension}`);
    }
    manager.itemEnd('scene-model');
    await textures;
    return modelSpatialData(
      new SceneModel(root, clips, resources.warnings, resources.release),
      source.fileName,
      source.bytes.byteLength
    );
  } catch (error) {
    resources.release();
    throw error;
  }
}
