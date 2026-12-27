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
import {
  boundsAroundBox,
  combinePositionBoxes,
  positionBoxPart,
  type PositionBoxPart,
} from '../visualization/positionBounds';
import type { PositionBandSink } from '../visualization/positionBands';
import { narrowestTypeOf, wholeNumbers, type WholeNumbers } from '../utils/scalarFields';
import { markMissingDetail } from './missingDetail';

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
  readonly spacing: number;
  node_ranges(nodes: Uint32Array): Float64Array;
  node_children(nodes: Uint32Array): Int32Array;
  node_cubes(nodes: Uint32Array): Float64Array;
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

/** Longest the page may stand still while a cloud is put together. */
const SLICE_MS = 6;
/** Preuploads started here must not meet a depth conversion's request ids. */
let nextUpload = -1;

/** What later clouds need to know about a node's points without rereading them. */
interface NodeSummary {
  box: PositionBoxPart;
  /** By field; null when some value is not a whole number. */
  fields: Map<string, WholeNumbers | null>;
}

interface Layout {
  nodes: Map<number, { first: number; count: number }>;
  summaries: Map<number, NodeSummary>;
}

function summarize(part: LasRangePart): NodeSummary {
  const fields = new Map<string, WholeNumbers | null>();
  const note = (name: string, values: ScalarArray) => {
    if (values instanceof Float32Array && values.length) {
      fields.set(name, wholeNumbers(values));
    }
  };
  FIELDS.forEach(([name]) => note(name, part[name]));
  part.extra.forEach(([name, values]) => note(name, values));
  return { box: positionBoxPart(part.positions, part.positions.length / 3), fields };
}

export class CopcScan {
  readonly pointCount: number;
  private readonly plan: CopcPlan;
  /** Node id to its place in the current arrays, in points. */
  private loaded: Layout['nodes'] = new Map();
  private summaries: Layout['summaries'] = new Map();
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

  get loadedCount(): number {
    return this.loaded.size;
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
    const data = await this.assemble(first, [], parts);
    if (!data) {
      throw new Error('The scan was closed');
    }
    return data;
  }

  /**
   * The cloud holding the `keep` nodes of `previous` and the decoded `added`
   * ones. Call `commit` once it is displayed. Copying tens of millions of
   * points takes most of a second, so it is done in short slices between
   * frames; `upload` receives the positions as they are placed, so that they
   * need not all reach the GPU in the frame that first shows them.
   *
   * Null when the scan was closed meanwhile, or when the new nodes show that
   * the file's colours were read at the wrong width: everything has to be
   * decoded again, which the caller does by selecting afresh.
   */
  async assemble(
    previous: SpatialData,
    keep: readonly number[],
    added: ReadonlyMap<number, LasRangePart>,
    upload: PositionBandSink | null = null
  ): Promise<SpatialData | null> {
    if (this.closed || !this.settleColors(added)) {
      return null;
    }
    let sliceEnd = performance.now() + SLICE_MS;
    /** Lets the page draw when the slice is used up; false once the scan closed. */
    const proceed = async () => {
      if (performance.now() > sliceEnd) {
        await new Promise(resolve => setTimeout(resolve, 0));
        sliceEnd = performance.now() + SLICE_MS;
      }
      return !this.closed;
    };
    const { loaded, sixteenBit } = this;
    const layout: Layout = { nodes: new Map(), summaries: new Map() };
    let total = 0;
    const place = (node: number, count: number, summary: NodeSummary) => {
      layout.nodes.set(node, { first: total, count });
      layout.summaries.set(node, summary);
      total += count;
    };
    for (const node of keep) {
      place(node, loaded.get(node)!.count, this.summaries.get(node)!);
    }
    for (const [node, part] of added) {
      place(node, part.positions.length / 3, summarize(part));
      if (!(await proceed())) {
        return null;
      }
    }

    // One entry per array of the new cloud: where a node's values come from.
    interface Joined {
      values: ScalarArray;
      width: number;
      old: ScalarArray | null | undefined;
      of: (part: LasRangePart) => ScalarArray;
    }
    // Every node of a file has the same attributes; any one names them.
    const sample = added.values().next().value;
    const summaries = [...layout.summaries.values()];
    const fields = new Map<string, Joined>();
    const field = (name: string, make: new (length: number) => ScalarArray, of: Joined['of']) => {
      const old = previous.scalarFields?.[name];
      if (old || (sample && of(sample).length)) {
        // The type the geometry builder would compact the field to.
        const narrow =
          make === Float32Array ? narrowestTypeOf(summaries.map(s => s.fields.get(name))) : null;
        fields.set(name, { values: new (narrow ?? make)(total), width: 1, old, of });
      }
    };
    FIELDS.forEach(([name, make]) => field(name, make, part => part[name]));
    const extras = new Set([
      ...Object.keys(previous.scalarFields ?? {}).filter(
        name => !FIELDS.some(([known]) => known === name)
      ),
      ...(sample?.extra ?? []).map(([name]) => name),
    ]);
    for (const name of extras) {
      field(
        name,
        Float32Array,
        part => part.extra.find(([other]) => other === name)?.[1] ?? new Float32Array()
      );
    }
    const positions = new Float32Array(total * 3);
    const hasColors = previous.hasColors || !!sample?.colorsHigh.length;
    const colors = hasColors ? new Uint8Array(total * 3) : null;
    const arrays: Joined[] = [
      { values: positions, width: 3, old: previous.positionsArray, of: part => part.positions },
      ...fields.values(),
    ];
    if (colors) {
      arrays.push({
        values: colors,
        width: 3,
        old: previous.colorsArray,
        of: part => (sixteenBit ? part.colorsHigh : part.colorsLow),
      });
    }

    const uploadId = nextUpload--;
    upload?.reserve(uploadId, total, positions);
    let finished = false;
    try {
      for (const [node, { first, count }] of layout.nodes) {
        const part = added.get(node);
        const before = loaded.get(node)?.first ?? 0;
        for (const { values, width, old, of } of arrays) {
          const from = part ? of(part) : old!.subarray(before * width, (before + count) * width);
          if (from.length !== count * width) {
            throw new Error('Parts of the scan disagree about their attributes');
          }
          values.set(from, first * width);
        }
        upload?.band(uploadId, {
          capacity: total,
          at: first,
          vertices: positions.subarray(first * 3, (first + count) * 3),
        });
        if (!(await proceed())) {
          return null;
        }
      }

      const box = combinePositionBoxes(
        summaries.map(summary => summary.box),
        total
      );
      let radius = 0;
      let center: [number, number, number] = [0, 0, 0];
      const nodes = Uint32Array.from(layout.nodes.keys());
      const around = {
        children: this.tree.node_children(nodes),
        cubes: this.tree.node_cubes(nodes),
      };
      const levels = new Uint8Array(total);
      for (const [i, { first, count }] of [...layout.nodes.values()].entries()) {
        const run = positions.subarray(first * 3, (first + count) * 3);
        const bounds = boundsAroundBox(run, count, box.min, box.max);
        center = bounds.center;
        radius = Math.max(radius, bounds.radius);
        markMissingDetail(around, i, positions, first, first + count, levels);
        if (!(await proceed())) {
          return null;
        }
      }
      finished = true;
      this.pending = layout;
      const scalarFields = Object.fromEntries(
        [...fields].map(([name, { values }]) => [name, values])
      );
      return {
        ...previous,
        vertexCount: total,
        hasColors,
        hasIntensity: !!scalarFields.intensity,
        positionsArray: positions,
        positionBounds: { ...box, center, radius, count: total },
        pointGaps: { levels, spacing: this.tree.spacing },
        colorsArray: colors,
        intensityArray: scalarFields.intensity ?? null,
        scalarFields,
        metadata: {
          ...previous.metadata,
          colorEncoding: hasColors ? (sixteenBit ? '16-bit' : '8-bit-in-16-bit') : null,
        },
      };
    } finally {
      upload?.finish(uploadId, finished ? positions : null);
    }
  }

  private pending: Layout | null = null;

  /** The last assembled cloud is the one displayed now. */
  commit(): void {
    if (this.pending) {
      this.loaded = this.pending.nodes;
      this.summaries = this.pending.summaries;
      this.pending = null;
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
      this.loaded = new Map();
      this.summaries = new Map();
      return false;
    }
    return true;
  }
}
