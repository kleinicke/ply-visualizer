import type { BufferGeometry } from 'three';
import type { SpatialData } from '../interfaces';
import { loadRegistrationWasm } from '../registration/wasmLoader';
import { knownLengthUnit, plainNumber } from './lengthUnit';

/** Whether a mesh is closed, computed by wasm/pointcloud-parser/src/mesh_check.rs. */
export interface MeshCheck {
  openEdges: number;
  sharedEdges: number;
  flippedEdges: number;
  degenerateTriangles: number;
  surfaceArea: number;
  signedVolume: number;
  closed: boolean;
}

interface WasmMeshCheck {
  open_edges: number;
  shared_edges: number;
  flipped_edges: number;
  degenerate_triangles: number;
  surface_area: number;
  signed_volume: number;
  closed: boolean;
  free(): void;
}

/** glTF scenes hold many separately placed meshes, so there is no one surface to check. */
export function canCheckMesh(data: SpatialData): boolean {
  return data.faceCount > 0 && !data.sceneModel;
}

export async function checkMesh(geometry: BufferGeometry): Promise<MeshCheck> {
  const wasm = (await loadRegistrationWasm()) as unknown as {
    check_mesh(positions: Float32Array, indices: Uint32Array): WasmMeshCheck;
  } | null;
  if (!wasm) {
    throw new Error('The mesh check could not be loaded');
  }
  const index = geometry.index?.array;
  const result = wasm.check_mesh(
    geometry.getAttribute('position').array as Float32Array,
    index instanceof Uint32Array ? index : new Uint32Array(index ?? [])
  );
  try {
    return {
      openEdges: result.open_edges,
      sharedEdges: result.shared_edges,
      flippedEdges: result.flipped_edges,
      degenerateTriangles: result.degenerate_triangles,
      surfaceArea: result.surface_area,
      signedVolume: result.signed_volume,
      closed: result.closed,
    };
  } finally {
    result.free();
  }
}

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** The rows the Info tab shows. A volume only exists for a closed mesh. */
export function describeMeshCheck(
  check: MeshCheck,
  data: SpatialData
): { label: string; value: string }[] {
  const unit = knownLengthUnit(data);
  const measure = (value: number, power: '²' | '³') =>
    `${plainNumber(value)} ${unit ? unit + power : `(file units${power})`}`;
  const problems = [
    check.openEdges && count(check.openEdges, 'open edge', 'open edges'),
    check.sharedEdges &&
      count(
        check.sharedEdges,
        'edge shared by more than two triangles',
        'edges shared by more than two triangles'
      ),
    check.flippedEdges &&
      count(
        check.flippedEdges,
        'edge between triangles facing opposite ways',
        'edges between triangles facing opposite ways'
      ),
  ].filter(Boolean);
  const rows = [
    {
      label: 'Closed',
      value: check.closed ? 'Yes' : `No: ${problems.join(', ') || 'no triangles'}`,
    },
    { label: 'Surface area', value: measure(check.surfaceArea, '²') },
  ];
  if (check.closed) {
    rows.push({
      label: 'Volume',
      value:
        measure(Math.abs(check.signedVolume), '³') +
        (check.signedVolume < 0 ? ', all triangles face inwards' : ''),
    });
  }
  if (check.degenerateTriangles) {
    rows.push({
      label: 'Triangles without area',
      value: check.degenerateTriangles.toLocaleString('en-US'),
    });
  }
  return rows;
}
