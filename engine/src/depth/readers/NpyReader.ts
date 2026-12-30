import { DepthReader, DepthReaderResult, DepthImage, DepthMetadata, DepthKind } from '../types';
import { inspectNpyWasm, readNpyWasm, type NpyArrayInfo } from '../../parsers/pointcloudWasm';

/**
 * NumPy depth images: a `.npy` array, or one array out of a `.npz` archive.
 *
 * Reading is Rust (`wasm/pointcloud-parser/src/npy.rs`), shared with the
 * point-cloud parser - the two used to carry separate copies of the same header
 * parser, and this one could only read *stored* zip entries, so anything
 * written by `numpy.savez_compressed` came back empty.
 *
 * What stays here is interpretation: which array of an archive to show, and
 * whether its name suggests depth, disparity or inverse depth. That is
 * presentation policy, and it changes with every dataset that turns up.
 */

/** Archive keys that usually hold the depth map, in the order they are tried. */
const PREFERRED_ARRAYS = ['depth', 'disparity', 'distance', 'z', 'range'];

export class NpyReader implements DepthReader {
  canRead(filename: string): boolean {
    return filename.toLowerCase().endsWith('.npy') || filename.toLowerCase().endsWith('.npz');
  }

  async read(arrayBuffer: ArrayBuffer): Promise<DepthReaderResult> {
    const bytes = new Uint8Array(arrayBuffer);
    const arrays = await inspectNpyWasm(bytes);
    const isArchive = arrays.length > 1 || (arrays.length === 1 && arrays[0].name !== '');

    return isArchive ? this.readArchive(bytes, arrays) : this.readSingleArray(bytes, arrays[0]);
  }

  /** A plain `.npy`; see `depthLayout` for the shapes it accepts. */
  private async readSingleArray(
    bytes: Uint8Array,
    info: NpyArrayInfo | undefined
  ): Promise<DepthReaderResult> {
    if (!info) {
      // Inspection only says that the header was unreadable; a read reports
      // why (an unsupported dtype, a short body), which is what the user needs.
      await readNpyWasm(bytes);
      throw new Error('Not a readable NPY file.');
    }
    const layout = depthLayout(info.shape);
    if (typeof layout === 'string') {
      throw new Error(layout);
    }
    const { height, width, channels } = layout;
    const array = await readNpyWasm(bytes, '', { borrow: true });
    const selectedChannel = 0;
    const data = extractChannel(array.values, layout, selectedChannel);

    const image: DepthImage = { width, height, data };
    const meta: DepthMetadata = {
      kind: 'depth',
      unit: 'meter',
      scale: 1.0,
      // Multi-channel data cannot be shown without saying which channel.
      requiresConfiguration: channels > 1,
      selectedChannel,
    };
    return { image, meta };
  }

  /** An `.npz`: several named arrays, one of which is the depth map. */
  private async readArchive(bytes: Uint8Array, arrays: NpyArrayInfo[]): Promise<DepthReaderResult> {
    if (arrays.length === 0) {
      throw new Error(
        'NPZ file contains no readable arrays. Expected format: NPZ archive containing at least one 2D NumPy array with depth data (float32/float64 preferred).'
      );
    }

    const availableArrays: { [key: string]: { shape: number[]; dtype: string } } = {};
    for (const array of arrays) {
      availableArrays[array.name] = { shape: array.shape, dtype: array.dtype };
    }

    const selected =
      PREFERRED_ARRAYS.map(name => arrays.find(array => array.name === name)).find(Boolean) ??
      arrays.find(array => isPlane(array.shape));

    if (!selected) {
      const listing = arrays
        .map(array => `  - "${array.name}": ${array.shape.join('x')} (${array.dtype})`)
        .join('\n');
      throw new Error(
        `NPZ file contains no suitable 2D arrays for depth data.\n\nAvailable arrays:\n${listing}\n\nExpected format: 2D NumPy array with shape (height, width) containing depth/disparity values.`
      );
    }
    const layout = depthLayout(selected.shape);
    if (typeof layout === 'string') {
      throw new Error(`Selected array "${selected.name}": ${layout}`);
    }
    const { height, width } = layout;
    const array = await readNpyWasm(bytes, selected.name);
    const image: DepthImage = { width, height, data: extractChannel(array.values, layout, 0) };

    // The name is the only clue an archive gives about what its numbers mean.
    let kind: DepthKind = 'depth';
    if (selected.name.toLowerCase().includes('disparity')) {
      kind = 'disparity';
    } else if (selected.name.toLowerCase().includes('inv')) {
      kind = 'inverse_depth';
    }

    const meta: DepthMetadata = {
      kind,
      unit: 'meter',
      scale: 1.0,
      availableArrays,
      // With more than one array the choice is the user's to confirm.
      requiresConfiguration: arrays.length > 1 || layout.channels > 1,
      selectedArray: selected.name,
      selectedChannel: 0,
    };
    return { image, meta };
  }
}

/** Where a depth raster sits in an array: its size and channel order. */
export interface DepthLayout {
  height: number;
  width: number;
  channels: number;
  /** Channels are whole planes (C, H, W) rather than interleaved (H, W, C). */
  planar: boolean;
}

/**
 * Read a depth raster's layout from an array shape, or say why it is not one.
 * Singleton axes are dropped first, so a PyTorch-style (1, H, W) or
 * (1, 1, H, W) tensor and an (H, W, 1) image are plain (H, W) maps. A 3D
 * shape is (H, W, C) when its last axis has at most 4 entries, otherwise
 * (C, H, W) when its first does.
 */
export function depthLayout(shape: number[]): DepthLayout | string {
  const described = `[${shape.join(', ')}]`;
  const axes = shape.length > 2 ? shape.filter(size => size !== 1) : shape.slice();
  while (shape.length > 2 && axes.length < 2) {
    axes.unshift(1);
  }
  if (axes.length === 2) {
    return { height: axes[0], width: axes[1], channels: 1, planar: false };
  }
  if (axes.length === 3 && axes[2] <= 4) {
    return { height: axes[0], width: axes[1], channels: axes[2], planar: false };
  }
  if (axes.length === 3 && axes[0] <= 4) {
    return { height: axes[1], width: axes[2], channels: axes[0], planar: true };
  }
  return axes.length === 3
    ? `Too many channels in shape ${described}. Expected (height, width), (height, width, channels) or (channels, height, width) with at most 4 channels.`
    : `Expected a 2D or 3D array, got shape ${described}.\n\nExpected formats:\n- 2D: (height, width) for single-channel depth\n- 3D: (height, width, channels) or (channels, height, width), channels ≤ 4`;
}

function isPlane(shape: number[]): boolean {
  const layout = depthLayout(shape);
  return typeof layout !== 'string' && layout.channels === 1;
}

/** One channel as a plane; a single-channel array passes through. */
function extractChannel(values: Float32Array, layout: DepthLayout, channel: number): Float32Array {
  const pixels = layout.width * layout.height;
  if (layout.channels === 1) {
    return values;
  }
  if (layout.planar) {
    return values.slice(channel * pixels, (channel + 1) * pixels);
  }
  const plane = new Float32Array(pixels);
  for (let i = 0; i < pixels; i++) {
    plane[i] = values[i * layout.channels + channel];
  }
  return plane;
}
