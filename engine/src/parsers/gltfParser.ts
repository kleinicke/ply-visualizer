/**
 * glTF / GLB flattened into one mesh, for the paths that need plain geometry
 * from bytes: host file messages decoded in the viewer and mesh sequences.
 * Opening a glTF document renders it as a full scene through Three.js's
 * `GLTFLoader` instead (`models/loadSceneModel.ts`).
 *
 * The decoding is Rust (`wasm/pointcloud-parser/src/gltf.rs`): node
 * transforms, interleaved buffers, normalized and sparse accessors, strips and
 * fans, and RGB or RGBA `COLOR_0`. The TypeScript reader it replaces ignored
 * all of those and built one object per vertex.
 */

import { parseGltfWasm, type GltfMesh } from './pointcloudWasm';

export type GltfData = GltfMesh;

export class GltfParser {
  async parse(data: Uint8Array, timingCallback?: (message: string) => void): Promise<GltfData> {
    const startTime = performance.now();
    const mesh = await parseGltfWasm(data);
    if (mesh.skipped.length > 0) {
      console.warn(`GLTF: skipped ${mesh.skipped.join(', ')}`);
    }
    timingCallback?.(
      `✅ GLTF: ${mesh.vertexCount} vertices, ${mesh.triangleCount} triangles in ${(
        performance.now() - startTime
      ).toFixed(1)}ms`
    );
    return mesh;
  }
}
