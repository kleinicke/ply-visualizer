/** A per-point scalar field: floats, or exact small integers (see `scalarFields`). */
export type ScalarArray = Float32Array | Uint8Array | Uint16Array | Int16Array;
export interface SceneModelData {
  root: import('three').Object3D;
  clips: import('three').AnimationClip[];
  warnings: string[];
  ui: {
    clip: number;
    playing: boolean;
    loop: boolean;
    speed: number;
    time: number;
    duration: number;
  };
  selectClip(index: number): void;
  seek(time: number): void;
  update(delta: number): boolean;
  dispose(): void;
}

// Shared interfaces for the visualizer
export interface SpatialVertex {
  x: number;
  y: number;
  z: number;
  red?: number;
  green?: number;
  blue?: number;
  alpha?: number;
  nx?: number;
  ny?: number;
  nz?: number;
  intensity?: number;
}

export interface SpatialFace {
  indices: number[];
}

/**
 * A depth file's bytes, read again when needed rather than held for the life
 * of the file (see depth/depthBytes.ts). Each `load()` returns a buffer the
 * caller owns. The object's identity names the file across settings changes.
 */
export interface DepthBytes {
  load(): Promise<ArrayBuffer>;
}

export interface DepthSource {
  /** The file itself, or - where the viewer can read it again - a loader. */
  originalData: ArrayBuffer | DepthBytes;
  fileName: string;
  cameraParams: CameraParams;
  depthDimensions: { width: number; height: number };
  colorImageData?: ImageData;
  colorImageName?: string;
}

export interface SpatialData {
  /**
   * Bounds of `positionsArray` computed off the main thread, consumed (and
   * removed) by the geometry builder.
   */
  positionBounds?: import('./visualization/positionBounds').PositionBounds;
  depthSource?: DepthSource;
  isDepthDerived?: boolean;
  depthDimensions?: DepthSource['depthDimensions'];
  /** Browser-owned full scene; never serialized through postMessage. */
  sceneModel?: SceneModelData;
  /**
   * Set on a cloud that holds only part of its scan: the octree the rest is
   * read from as the view needs it (copc/copcStreaming.ts). Owned by the viewer.
   */
  copcScan?: import('./copc/copcScan').CopcScan;
  /**
   * With `copcScan`: per point, 1 + the octree level whose spacing it has to
   * cover because finer points there are not loaded, or 0. Level 0 is
   * `spacing` units wide, each further one half as much.
   */
  pointGaps?: { levels: Uint8Array; spacing: number };
  vertices: SpatialVertex[];
  faces: SpatialFace[];
  format: 'ascii' | 'binary_little_endian' | 'binary_big_endian';
  version: string;
  comments: string[];
  vertexCount: number;
  faceCount: number;
  hasColors: boolean;
  hasNormals: boolean;
  hasIntensity?: boolean;
  /** Unit of the coordinates; 'unspecified' for mesh formats that store none. See utils/lengthUnit.ts. */
  lengthUnit?: import('./utils/lengthUnit').LengthUnit | 'unspecified';
  /** 3D Gaussian Splatting PLY layout: colors synthesized from f_dc_0..2. */
  isGaussianSplat?: boolean;
  /**
   * Where splat mode can re-read the full original PLY (Spark needs header +
   * all SH/scale/rot properties, which point-cloud parsing drops). A webview
   * URI in VS Code; on the standalone page the picked or dropped file itself
   * (read again from disk on demand), else retained bytes.
   */
  splatSource?: { url?: string; bytes?: Uint8Array; blob?: Blob };
  fileName?: string;
  shortPath?: string; // parent/grandparent/filename for tooltip display
  fileIndex?: number;
  fileSizeInBytes?: number;
  /**
   * Something the reader knows the user should hear although the file loaded,
   * such as a file that ends before its declared count. Shown once, as a
   * notice, when the file is displayed.
   */
  loadNotice?: string;
  /** Transform the file itself asks for (a PCD's VIEWPOINT), column-major. */
  initialTransform?: readonly number[];
  positionsArray?: Float32Array;
  colorsArray?: Uint8Array | null;
  /**
   * Set when every vertex's `colorsArray` entry is this one sRGB triple (an
   * OBJ without vertex colours is mid grey). A mesh in "original" colour mode
   * then draws it as its material colour instead of a per-vertex buffer.
   */
  uniformColor?: readonly [number, number, number];
  /** Float32, or snorm16 for a point cloud's unit normals once built (utils/normals.ts). */
  normalsArray?: Float32Array | Int16Array | null;
  /**
   * Triangle indices for meshes on the typed-array path, replacing `faces`.
   * An isosurface is millions of triangles, where an object per face costs
   * more memory than the source volume; when this is set, `faces` stays empty
   * and `faceCount` carries the count.
   */
  indicesArray?: Uint32Array | null;
  /**
   * Vertices of a mesh to draw as points as well, because no triangle uses
   * them (glTF POINTS primitives beside triangles).
   */
  pointIndicesArray?: Uint32Array | null;
  intensityArray?: ScalarArray | null;
  /**
   * Extra per-point fields. Float32, or - for fields whose values are all
   * small whole numbers, such as LAS classification - the narrowest integer
   * type that holds them exactly (`compactScalarFields`).
   */
  scalarFields?: Record<string, ScalarArray>;
  /**
   * Every scalar field of a LAZ opened without some of them, in file order.
   * Those not in `scalarFields` are decoded on demand (`deferredFields.ts`).
   */
  deferredScalarFields?: { sourceId: string; names: string[] };
  useTypedArrays?: boolean;
  /** Full source point count (can differ from vertexCount for filtered invalid records). */
  sourcePointCount?: number;
  /** Source rows deliberately selected before filtering non-finite points. */
  sampledPointCount?: number;
  /** Original browser File or an opaque reference scoped to the VS Code panel. */
  plySampleSource?: { source: File | string; bytesPerPoint: number; value: string };
  /** Original zero-based source record index (depth: row-major raster pixel) for each decoded point. */
  sourcePointIndices?: Uint32Array;
  /** Every source row became a point in order: the row map is the identity. */
  sourceRowsIdentity?: boolean;
  /** Source-space origin subtracted before conversion to float32 GPU positions. */
  sourceOrigin?: [number, number, number];
  /** Format-specific header/scan metadata retained for inspection and export. */
  metadata?: Record<string, unknown>;
}

export interface E57EmbeddedImage {
  format: 'E57 image';
  imageIndex: number;
  representation: 'pinhole' | 'spherical' | 'cylindrical' | 'visual-reference';
  projectable: boolean;
  cameraModel?: 'e57-pinhole' | 'e57-spherical' | 'e57-cylindrical';
  mimeType: 'image/png' | 'image/jpeg';
  width: number;
  height: number;
  fx?: number;
  fy?: number;
  cx?: number;
  cy?: number;
  guid?: string;
  associatedPointcloudGuid?: string;
  name?: string;
  description?: string;
  sensorVendor?: string;
  sensorModel?: string;
  sensorSerial?: string;
  /** E57 local-image to file coordinates: tx,ty,tz,qw,qx,qy,qz. */
  pose: [number, number, number, number, number, number, number];
  sourceOrigin: [number, number, number];
  hasMask: boolean;
  /** Original encoded JPEG/PNG. Decode only while displaying/coloring this image. */
  data: Uint8Array;
  /** Original encoded PNG validity mask, when present. */
  mask?: Uint8Array;
}

export interface CameraParams {
  cameraModel:
    | 'pinhole-ideal'
    | 'pinhole-opencv'
    | 'fisheye-equidistant'
    | 'fisheye-opencv'
    | 'fisheye-kb3'
    | 'fisheye624';
  fx: number; // Focal length in x direction (pixels)
  fy?: number; // Focal length in y direction (pixels) - optional, defaults to fx if not provided
  cx?: number; // Principal point x-coordinate (pixels) - optional, auto-calculated from image dimensions if not provided
  cy?: number; // Principal point y-coordinate (pixels) - optional, auto-calculated from image dimensions if not provided
  depthType: 'euclidean' | 'orthogonal' | 'disparity' | 'inverse_depth';
  baseline?: number; // Required for disparity mode
  disparityOffset?: number; // Offset added to disparity values (default 0, not saved to defaults)
  depthScale?: number; // Scale factor for depth values (for depth from mono networks)
  depthBias?: number; // Bias offset for depth values (for depth from mono networks)
  convention?: 'opengl' | 'opencv'; // Coordinate convention
  pngScaleFactor?: number; // PNG stored steps per metre: metres = stored / this (1000 = mm); see depth/pngScale.ts
  /** Exact model-specific coefficient order; see depth/cameraModels.ts. */
  coefficients?: number[];
  /** Set for already-undistorted/rectified input pixels. */
  imageRectified?: boolean;
  // RGB24 depth image parameters
  rgb24ScaleFactor?: number; // For RGB24 depth images: divisor to convert packed RGB values to meters (e.g., 1000 for mm)
  /**
   * How to extract/combine depth from RGB channels:
   * - 'shift': Pack as (R<<16 | G<<8 | B) - standard 24-bit packing
   * - 'multiply': Use formula R*255*255 + G*255 + B (from famous paper misimplementation)
   * - 'red', 'green', 'blue': Use only that channel
   */
  rgb24ConversionMode?: 'shift' | 'multiply' | 'red' | 'green' | 'blue';
  rgb24InvalidValue?: number; // RGB value representing invalid/missing pixels (e.g., 0 for black)
  // Pinhole OpenCV distortion parameters (k1, k2, p1, p2, k3)
  k1?: number; // Radial distortion coefficient
  k2?: number; // Radial distortion coefficient
  p1?: number; // Tangential distortion coefficient
  p2?: number; // Tangential distortion coefficient
  k3?: number; // Radial distortion coefficient
  // Fisheye OpenCV distortion parameters (k1, k2, k3, k4)
  k4?: number; // Fisheye radial distortion coefficient
  // Legacy flattened fields retained for OpenCV calibration compatibility.
  k5?: number;
}

export interface DepthConversionResult {
  /** Dimensions of the depth raster before invalid pixels were removed. */
  width?: number;
  height?: number;
  vertices: Float32Array;
  /** RGB colors - Uint8Array [0-255] for 8-bit images, Float32Array [0-1] for HDR */
  colors?: Float32Array | Uint8Array;
  /** Original 2D pixel coordinates (u,v) for each point - length = pointCount * 2. Uint16Array for memory efficiency. */
  pixelCoords?: Float32Array | Uint16Array;
  pointCount: number;
  projectionDiagnostics?: { rejectedCount: number; nonConvergedCount: number };
  /**
   * Phase timings measured wherever the conversion actually ran (worker or main
   * thread), so the caller can fold them into the one PERF line for the load
   * rather than emitting separate ones. See utils/perfLog.ts.
   */
  /** Bounds of `vertices`, computed where they were produced (the worker). */
  positionBounds?: import('./visualization/positionBounds').PositionBounds;
  /** `robustPointExtents(vertices)`, also taken in the worker; see robustBounds.ts. */
  robustExtents?: import('./visualization/robustBounds').RobustExtents | null;
  timings?: {
    decodeMs: number;
    projectMs: number;
    /** True when the decode was served from the worker's decoded-image cache. */
    decodeCached?: boolean;
    /** Decoded layout description from the reader (DepthMetadata.decodeInfo). */
    info?: string;
    /** Where the conversion ran, and in how many projection bands. */
    thread?: 'worker' | 'main';
    bands?: number;
    /** The projection's own breakdown (normalize, range, split, bands, join). */
    phases?: string;
  };
}

/** Parser output before the point-only loader supplies mesh/PLY defaults. */
export type PointDataPayload = Pick<SpatialData, 'vertexCount' | 'hasColors' | 'hasNormals'> &
  Partial<Omit<SpatialData, 'format'>> & { format?: string };
