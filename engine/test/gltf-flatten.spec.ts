import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { GltfParser } from '../src/parsers/gltfParser';

/**
 * The flattened glTF reader (host file messages and mesh sequences; opening a
 * document uses GLTFLoader instead). The TypeScript reader it replaced
 * ignored `byteStride`, read RGBA colours with an RGB stride, ignored node
 * transforms and dropped non-indexed triangles, so each of those is pinned.
 */

function glb(json: object, bin: Buffer): Buffer {
  const text = Buffer.from(JSON.stringify(json));
  const jsonChunk = Buffer.alloc(Math.ceil(text.length / 4) * 4, 0x20);
  text.copy(jsonChunk);
  const binChunk = Buffer.alloc(Math.ceil(bin.length / 4) * 4);
  bin.copy(binChunk);
  const out = Buffer.alloc(12 + 8 + jsonChunk.length + 8 + binChunk.length);
  out.write('glTF', 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(jsonChunk.length, 12);
  out.write('JSON', 16);
  jsonChunk.copy(out, 20);
  const at = 20 + jsonChunk.length;
  out.writeUInt32LE(binChunk.length, at);
  out.write('BIN\0', at + 4);
  binChunk.copy(out, at + 8);
  return out;
}

test('interleaved RGBA colours, node transforms and non-indexed triangles', async () => {
  const bin = Buffer.alloc(3 * 16);
  const corners = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
  ];
  const colours = [
    [255, 0, 0, 255],
    [0, 255, 0, 255],
    [0, 0, 255, 128],
  ];
  corners.forEach((corner, i) => {
    corner.forEach((v, k) => bin.writeFloatLE(v, i * 16 + k * 4));
    colours[i].forEach((v, k) => bin.writeUInt8(v, i * 16 + 12 + k));
  });
  const file = glb(
    {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [
        { translation: [10, 0, 0], children: [1] },
        { mesh: 0, scale: [2, 2, 2] },
      ],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 1 } }] }],
      buffers: [{ byteLength: bin.length }],
      bufferViews: [{ buffer: 0, byteLength: bin.length, byteStride: 16 }],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
        {
          bufferView: 0,
          byteOffset: 12,
          componentType: 5121,
          normalized: true,
          count: 3,
          type: 'VEC4',
        },
      ],
    },
    bin
  );

  const mesh = await new GltfParser().parse(new Uint8Array(file));
  expect(mesh.format).toBe('glb');
  expect(Array.from(mesh.positionsArray)).toEqual([10, 0, 0, 12, 0, 0, 10, 2, 0]);
  expect(Array.from(mesh.colorsArray!)).toEqual([255, 0, 0, 0, 255, 0, 0, 0, 255]);
  expect(Array.from(mesh.indicesArray)).toEqual([0, 1, 2]);
});

test('a Draco primitive with an external buffer explains what to do instead', async () => {
  const bytes = fs.readFileSync(path.join(__dirname, 'fixtures/draco-box/Box.gltf'));
  await expect(new GltfParser().parse(new Uint8Array(bytes))).rejects.toThrow(
    /KHR_draco_mesh_compression.*Open the file itself/
  );
});
