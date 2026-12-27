/**
 * One streamed COPC scan: reads parts of the file, decodes octree nodes on the
 * page's workers and keeps the points of the nodes currently loaded as one
 * ordinary cloud. Which nodes those are is `copcStreaming.ts`'s decision.
 *
 * The cloud's arrays are rebuilt when nodes come or go (`assemble`): kept
 * nodes are copied over from the previous arrays, so a decoded node is held
 * once. Everything downstream - colours, picking, class lists, export - then
 * sees a normal `SpatialData` holding the points shown.
 */
import type { ScalarArray, SpatialData } from '../interfaces';
import { lasColorsAre16Bit, type LasRangePart } from '../parsers/lasAssembly';
import { decodeCopcNodeOnWorkers } from '../parsers/textRangePool';
import { loadRegistrationWasm } from '../registration/wasmLoader';
import { positionBounds } from '../visualization/positionBounds';

/** Where the file's bytes come from: a picked file, or the extension host. */
export interface RangeSource {
  readonly size: number;
  read(start: number, end: number): Promise<Uint8Array>;
  close?(): void;
}

export function blobSource(file: Blob): RangeSource {
  return {
    size: file.size,
    read: async (start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer()),
  };
}

/* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen surface */
interface CopcSelection {
  readonly limited: boolean;
  take_nodes(): Uint32Array;
  take_pages(): Float64Array;
  free(): void;
}
interface CopcTree {
  plan_json(): string;
  add_page(offset: number, bytes: Uint8Array): void;
  node_ranges(nodes: Uint32Array): Float64Array;
  select(
    eye: Float64Array,
    planes: Float64Array,
    pixels: number,
    minGap: number,
    budget: number
  ): CopcSelection;
  free(): void;
}
interface CopcWasm {
  CopcTree: new (head: Uint8Array, fileLen: number) => CopcTree;
}
/* eslint-enable @typescript-eslint/naming-convention */

interface CopcPlan {
  pointCount: number;
  headEnd: number;
  sourceOrigin: [number, number, number];
  gpsOffset: number | null;
  rootPage: [number, number];
  metadata: Record<string, unknown>;
}

/** A camera in the scan's own coordinates (relative to its source origin). */
export interface CopcView {
  eye: Float64Array;
  /** Inward planes, four numbers each; none means everything is in view. */
  planes: Float64Array;
  /** Pixels one unit covers at distance one. */
  pixels: number;
}

export interface CopcNodeSet {
  /** The nodes the view needs, the most visible gaps first. */
  nodes: Uint32Array;
  /** The point budget ran out before the view had all its detail. */
  limited: boolean;
}

/**
 * Refined until neighbouring points are this close on screen. At a whole pixel
 * uneven spacing still leaves holes in a surface that the full scan closes.
 */
const MIN_GAP_PIXELS = 0.5;
/** Points of the first picture: the whole scan, coarsely. */
const OVERVIEW_POINTS = 1_000_000;
/** A header this long holds megabytes of records nobody needs to show points. */
const MAX_HEAD_BYTES = 64 * 1024 * 1024;

const FIELDS = [
  ['intensity', Uint16Array],
  ['classification', Uint8Array],
  ['returnNumber', Uint8Array],
  ['numberOfReturns', Uint8Array],
  ['scanAngle', Float32Array],
  ['gpsTime', Float32Array],
  ['userData', Uint8Array],
  ['pointSourceId', Uint16Array],
] as const;

export class CopcScan {
  readonly pointCount: number;
  private readonly plan: CopcPlan;
  /** Node id to its place in the current arrays, in points. */
  private loaded = new Map<number, { first: number; count: number }>();
  /** How the file means its colours; settled by the first nodes. */
  private sixteenBit: boolean | null = null;
  private closed = false;
  private readonly pagesRead = new Map<number, Promise<void>>();

  private constructor(
    private readonly source: RangeSource,
    readonly fileName: string,
    private readonly tree: CopcTree,
    private readonly head: Uint8Array
  ) {
    this.plan = JSON.parse(tree.plan_json()) as CopcPlan;
    this.pointCount = this.plan.pointCount;
  }

  static async open(source: RangeSource, fileName: string): Promise<CopcScan> {
    const wasm = (await loadRegistrationWasm()) as unknown as CopcWasm | null;
    if (!wasm) {
      throw new Error('The decoder could not start');
    }
    const start = await source.read(0, Math.min(source.size, 100));
    const headEnd = new DataView(start.buffer, start.byteOffset, start.byteLength).getUint32(
      96,
      true
    );
    if (headEnd > Math.min(source.size, MAX_HEAD_BYTES)) {
      throw new Error('The file header is damaged');
    }
    const head = await source.read(0, headEnd);
    const scan = new CopcScan(source, fileName, new wasm.CopcTree(head, source.size), head);
    try {
      await scan.readPages(scan.plan.rootPage);
      return scan;
    } catch (error) {
      scan.close();
      throw error;
    }
  }

  close(): void {
    if (!this.closed) {
      this.closed = true;
      this.tree.free();
      this.source.close?.();
    }
  }

  isLoaded(node: number): boolean {
    return this.loaded.has(node);
  }

  get loadedNodes(): IterableIterator<number> {
    return this.loaded.keys();
  }

  get loadedPoints(): number {
    let points = 0;
    for (const { count } of this.loaded.values()) {
      points += count;
    }
    return points;
  }

  /** The nodes for a view, reading the parts of the octree it reaches first. */
  async select(view: CopcView, budget: number): Promise<CopcNodeSet> {
    for (;;) {
      if (this.closed) {
        return { nodes: new Uint32Array(), limited: false };
      }
      const selection = this.tree.select(
        view.eye,
        view.planes,
        view.pixels,
        MIN_GAP_PIXELS,
        budget
      );
      const pages = selection.take_pages();
      const result = { nodes: selection.take_nodes(), limited: selection.limited };
      selection.free();
      if (pages.length === 0) {
        return result;
      }
      await this.readPages(pages);
    }
  }

  private async readPages(pages: ArrayLike<number>): Promise<void> {
    const reads: Promise<void>[] = [];
    for (let i = 0; i < pages.length; i += 2) {
      const at = pages[i];
      const end = at + pages[i + 1];
      let read = this.pagesRead.get(at);
      if (!read) {
        read = this.source.read(at, end).then(
          bytes => {
            if (!this.closed) {
              this.tree.add_page(at, bytes);
            }
          },
          error => {
            this.pagesRead.delete(at);
            throw error;
          }
        );
        this.pagesRead.set(at, read);
      }
      reads.push(read);
    }
    await Promise.all(reads);
  }

  pointsOf(nodes: Uint32Array): number[] {
    const ranges = this.tree.node_ranges(nodes);
    return Array.from(nodes, (_, i) => ranges[i * 3 + 2]);
  }

  async decode(node: number): Promise<LasRangePart> {
    const [at, size, points] = this.tree.node_ranges(Uint32Array.of(node));
    const body = await this.source.read(at, at + size);
    const part = await decodeCopcNodeOnWorkers(
      this.head,
      body,
      points,
      this.plan.gpsOffset ?? Number.NaN
    );
    if (part.positions.length !== points * 3) {
      throw new Error('A part of the scan holds fewer points than it declares');
    }
    return part;
  }

  /** A coarse picture of the whole scan, to show and to place the camera by. */
  async overview(points = OVERVIEW_POINTS): Promise<SpatialData> {
    const { nodes } = await this.select(
      { eye: new Float64Array(3), planes: new Float64Array(), pixels: Infinity },
      points
    );
    const parts = new Map<number, LasRangePart>();
    let failure: unknown;
    await Promise.all(
      Array.from(nodes, async node => {
        try {
          parts.set(node, await this.decode(node));
        } catch (error) {
          failure ??= error;
        }
      })
    );
    // One damaged node does not hide the rest: the first view asks for it
    // again, and reports it then.
    if (parts.size === 0) {
      throw failure ?? new Error('The scan holds no points');
    }
    const first: SpatialData = {
      vertices: [],
      faces: [],
      format: 'binary_little_endian',
      version: '1.0',
      comments: ['Imported from COPC'],
      vertexCount: 0,
      sourcePointCount: this.pointCount,
      faceCount: 0,
      hasColors: false,
      hasNormals: false,
      fileName: this.fileName,
      fileSizeInBytes: this.source.size,
      useTypedArrays: true,
      sourceOrigin: [...this.plan.sourceOrigin],
      metadata: { ...this.plan.metadata, gpsTimeOffset: this.plan.gpsOffset },
      copcScan: this,
    };
    return this.assemble(first, [], parts)!;
  }

  /**
   * The cloud holding the `keep` nodes of `previous` and the decoded `added`
   * ones. Call `commit` once it is displayed. Null when the new nodes
   * show that the file's colours were read at the wrong width: everything has
   * to be decoded again, which the caller does by selecting afresh.
   */
  assemble(
    previous: SpatialData,
    keep: readonly number[],
    added: ReadonlyMap<number, LasRangePart>
  ): SpatialData | null {
    const colorsKnown = this.settleColors(added);
    if (!colorsKnown) {
      return null;
    }
    const layout = new Map<number, { first: number; count: number }>();
    let total = 0;
    const place = (node: number, count: number) => {
      layout.set(node, { first: total, count });
      total += count;
    };
    for (const node of keep) {
      place(node, this.loaded.get(node)!.count);
    }
    for (const [node, part] of added) {
      place(node, part.positions.length / 3);
    }

    const join = <T extends ScalarArray>(
      make: new (length: number) => T,
      width: number,
      old: ScalarArray | null | undefined,
      of: (part: LasRangePart) => ScalarArray
    ): T => {
      const joined = new make(total * width);
      for (const [node, { first, count }] of layout) {
        const part = added.get(node);
        const from = part
          ? of(part)
          : old!.subarray(
              this.loaded.get(node)!.first * width,
              (this.loaded.get(node)!.first + count) * width
            );
        if (from.length !== count * width) {
          throw new Error('Parts of the scan disagree about their attributes');
        }
        joined.set(from, first * width);
      }
      return joined;
    };

    // Every node of a file has the same attributes; any one names them.
    const sample = added.values().next().value;
    const has = (name: string, values?: ArrayLike<number>) =>
      previous.scalarFields?.[name] !== undefined || !!values?.length;
    const scalarFields: Record<string, ScalarArray> = {};
    for (const [name, make] of FIELDS) {
      if (has(name, sample?.[name])) {
        scalarFields[name] = join<ScalarArray>(
          make,
          1,
          previous.scalarFields?.[name],
          part => part[name]
        );
      }
    }
    const extras = new Set([
      ...Object.keys(previous.scalarFields ?? {}).filter(
        name => !FIELDS.some(([field]) => field === name)
      ),
      ...(sample?.extra ?? []).map(([name]) => name),
    ]);
    for (const name of extras) {
      scalarFields[name] = join(
        Float32Array,
        1,
        previous.scalarFields?.[name],
        part => part.extra.find(([other]) => other === name)?.[1] ?? new Float32Array()
      );
    }
    const hasColors = previous.hasColors || !!sample?.colorsHigh.length;
    const positions = join(Float32Array, 3, previous.positionsArray, part => part.positions);
    this.pendingLayout = layout;
    return {
      ...previous,
      vertexCount: total,
      hasColors,
      hasIntensity: !!scalarFields.intensity,
      positionsArray: positions,
      positionBounds: positionBounds(positions, total),
      colorsArray: hasColors
        ? join(Uint8Array, 3, previous.colorsArray, part =>
            this.sixteenBit ? part.colorsHigh : part.colorsLow
          )
        : null,
      intensityArray: scalarFields.intensity ?? null,
      scalarFields,
      metadata: {
        ...previous.metadata,
        colorEncoding: hasColors ? (this.sixteenBit ? '16-bit' : '8-bit-in-16-bit') : null,
      },
    };
  }

  private pendingLayout: Map<number, { first: number; count: number }> | null = null;

  /** The last assembled cloud is the one displayed now. */
  commit(): void {
    if (this.pendingLayout) {
      this.loaded = this.pendingLayout;
      this.pendingLayout = null;
    }
  }

  /**
   * LAS stores 8-bit colours in 16-bit fields in two ways, and only the values
   * tell which. The first nodes sample the whole scan, so they settle it; false
   * when a later node proves that wrong, with everything loaded forgotten.
   */
  private settleColors(added: ReadonlyMap<number, LasRangePart>): boolean {
    let max = 0;
    let above = 0;
    let channels = 0;
    for (const part of added.values()) {
      max = Math.max(max, part.maxColor);
      above += part.colorChannelsAboveByte;
      channels += part.colorsHigh.length;
    }
    if (channels === 0) {
      return true;
    }
    if (this.sixteenBit === null) {
      this.sixteenBit = lasColorsAre16Bit(max, above, channels);
    } else if (!this.sixteenBit && max > 4095) {
      this.sixteenBit = true;
      this.loaded.clear();
      return false;
    }
    return true;
  }
}
