import type { CameraModel } from './types';
import {
  looksLikeBinary,
  parseColmapCameras,
  type ColmapCamera as ColmapModelCamera,
} from '../formats/colmap/colmapModel';

export interface ColmapCamera {
  id: number;
  model: string;
  width: number;
  height: number;
  fx: number;
  fy?: number;
  cx: number;
  cy: number;
  k1?: number;
  k2?: number;
  k3?: number;
  k4?: number;
  p1?: number;
  p2?: number;
  name: string;
  cameraModel: CameraModel;
  coefficients: number[];
}

export interface ColmapCalibrationResult {
  cameras: Record<string, ColmapCamera>;
}

/**
 * How each COLMAP model maps onto the viewer's camera models. Parameters are
 * in COLMAP's order; `focal` names the focal entries, the rest follow `cx, cy`.
 *
 * COLMAP's radial fisheye models distort the angle as theta * (1 + k theta^2 +
 * ...), which is OpenCV's fisheye polynomial with the higher terms zero, and
 * SIMPLE_FISHEYE/FISHEYE are the undistorted equidistant projection.
 * FULL_OPENCV's k1 k2 p1 p2 k3 k4 k5 k6 is already OpenCV's 8-term order.
 */
const MODEL_MAPPING: Record<
  string,
  { focalCount: 1 | 2; cameraModel: CameraModel; coefficients: (extra: number[]) => number[] }
> = {
  SIMPLE_PINHOLE: { focalCount: 1, cameraModel: 'pinhole-ideal', coefficients: () => [] },
  PINHOLE: { focalCount: 2, cameraModel: 'pinhole-ideal', coefficients: () => [] },
  SIMPLE_RADIAL: {
    focalCount: 1,
    cameraModel: 'pinhole-opencv',
    coefficients: ([k]) => [k, 0, 0, 0, 0],
  },
  RADIAL: {
    focalCount: 1,
    cameraModel: 'pinhole-opencv',
    coefficients: ([k1, k2]) => [k1, k2, 0, 0, 0],
  },
  OPENCV: {
    focalCount: 2,
    cameraModel: 'pinhole-opencv',
    coefficients: ([k1, k2, p1, p2]) => [k1, k2, p1, p2, 0],
  },
  FULL_OPENCV: {
    focalCount: 2,
    cameraModel: 'pinhole-opencv',
    coefficients: extra => extra.slice(0, 8),
  },
  OPENCV_FISHEYE: {
    focalCount: 2,
    cameraModel: 'fisheye-opencv',
    coefficients: extra => extra.slice(0, 4),
  },
  SIMPLE_RADIAL_FISHEYE: {
    focalCount: 1,
    cameraModel: 'fisheye-opencv',
    coefficients: ([k]) => [k, 0, 0, 0],
  },
  RADIAL_FISHEYE: {
    focalCount: 1,
    cameraModel: 'fisheye-opencv',
    coefficients: ([k1, k2]) => [k1, k2, 0, 0],
  },
  SIMPLE_FISHEYE: { focalCount: 1, cameraModel: 'fisheye-equidistant', coefficients: () => [] },
  FISHEYE: { focalCount: 2, cameraModel: 'fisheye-equidistant', coefficients: () => [] },
};

/** The COLMAP camera models a depth image can be projected with. */
export const SUPPORTED_COLMAP_MODELS = Object.keys(MODEL_MAPPING);

/**
 * COLMAP `cameras.txt` / `cameras.bin` as depth calibration.
 *
 * Decoding is the Rust crate's (`wasm/pointcloud-parser/src/colmap.rs`), the
 * same reader the sparse-model loader uses, so the text and binary encodings
 * and every COLMAP model parse identically. Models without an equivalent
 * viewer projection (FOV, thin prism, division, EUCM, equirectangular) are
 * named in the error rather than silently approximated.
 */
export class ColmapParser {
  static async parse(bytes: Uint8Array | string): Promise<ColmapCalibrationResult> {
    const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
    const parsed = await parseColmapCameras(data);
    const cameras: Record<string, ColmapCamera> = {};
    const unsupported: string[] = [];
    for (const camera of [...parsed.values()].sort((a, b) => a.id - b.id)) {
      const converted = this.convert(camera);
      if (converted) {
        cameras[converted.name] = converted;
      } else {
        unsupported.push(`camera ${camera.id} (${camera.model})`);
      }
    }
    if (unsupported.length) {
      console.warn(`COLMAP cameras without a matching projection: ${unsupported.join(', ')}`);
    }
    if (Object.keys(cameras).length === 0) {
      throw new Error(
        unsupported.length
          ? `No usable cameras in the COLMAP file: ${unsupported.join(', ')} cannot be projected. Supported models: ${SUPPORTED_COLMAP_MODELS.join(', ')}`
          : 'No valid cameras found in COLMAP file'
      );
    }
    return { cameras };
  }

  private static convert(camera: ColmapModelCamera): ColmapCamera | null {
    const mapping = MODEL_MAPPING[camera.model];
    if (!mapping) {
      return null;
    }
    const p = camera.params;
    const fx = p[0];
    const fy = mapping.focalCount === 2 ? p[1] : p[0];
    const cx = p[mapping.focalCount];
    const cy = p[mapping.focalCount + 1];
    const extra = p.slice(mapping.focalCount + 2);
    const coefficients = mapping.coefficients(extra);
    const result: ColmapCamera = {
      id: camera.id,
      model: camera.model.toLowerCase(),
      width: camera.width,
      height: camera.height,
      fx,
      fy,
      cx,
      cy,
      name: `camera_${camera.id}`,
      cameraModel: mapping.cameraModel,
      coefficients,
    };
    // Named terms for the info panel, in the viewer model's own order.
    if (mapping.cameraModel === 'pinhole-opencv') {
      [result.k1, result.k2, result.p1, result.p2] = coefficients;
      if (coefficients.length > 4 && coefficients[4] !== 0) {
        result.k3 = coefficients[4];
      }
    } else if (mapping.cameraModel === 'fisheye-opencv') {
      [result.k1, result.k2, result.k3, result.k4] = coefficients;
    }
    return result;
  }

  /**
   * Convert to 3D Visualizer camera format
   */
  static toCameraFormat(result: ColmapCalibrationResult): { cameras: Record<string, any> } {
    const cameras: Record<string, any> = {};

    for (const [name, cam] of Object.entries(result.cameras)) {
      cameras[name] = {
        name: cam.name,
        fx: cam.fx,
        fy: cam.fy || cam.fx,
        cx: cam.cx,
        cy: cam.cy,
        camera_model: cam.cameraModel,
        coefficients: cam.coefficients,
        source_camera_model: cam.model,
        k1: cam.k1,
        k2: cam.k2,
        k3: cam.k3,
        k4: cam.k4,
        p1: cam.p1,
        p2: cam.p2,
        width: cam.width,
        height: cam.height,
      };
    }

    return { cameras };
  }

  /** True for the binary `cameras.bin` layout (a little-endian u64 count). */
  static isBinary(bytes: Uint8Array): boolean {
    return looksLikeBinary(bytes);
  }

  /**
   * Validate COLMAP text format: a line of `ID MODEL WIDTH HEIGHT PARAMS...`
   * with a known model name.
   */
  static validate(content: string): boolean {
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('#') || trimmed.length === 0) {
        continue;
      }
      const parts = trimmed.split(/\s+/);
      return parts.length >= 5 && /^\d+$/.test(parts[0]) && /^[A-Z_]+$/.test(parts[1]);
    }
    return false;
  }
}
