// Measurement-path UI state, written by MeasurementManager and the host,
// read by the Measurements section of ControlsTabTop.svelte.
//
// Plain JS on purpose - see files.svelte.js for why (svelte-loader compiles
// .svelte.js/.svelte.ts via Svelte's compileModule, which parses without
// TypeScript support as of svelte@5.56).
export const measurementState = $state(
  /**
   * @type {{
   *   pathPointCount: number;
   *   pathClosed: boolean;
   *   pathCount: number;
   *   pathStartMode: 'center' | 'free' | null;
   *   pickingEnabled: boolean;
   *   segmentLengths: number[];
   *   segmentOffsets: [number, number, number][];
   *   totalLength: number;
   *   unit: import('../utils/lengthUnit').LengthUnit | null;
   * }}
   */ ({
    pathPointCount: 0,
    pathClosed: false,
    pathCount: 0,
    pathStartMode: 'center',
    pickingEnabled: false,
    segmentLengths: [],
    segmentOffsets: [],
    totalLength: 0,
    unit: 'm',
  })
);
