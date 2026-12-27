/**
 * The Rust screen-space pick loop (`pick_points_screen_space` in the point
 * cloud crate), for `SelectionManager.pickPointScreenSpace`.
 *
 * Picking is synchronous, so the kernel is used only once the crate has
 * loaded; preparing a cloud for picking (or else the first request) starts that
 * load, and the TypeScript loop answers until it is ready. Both produce bit-identical hits (the Rust mirrors the f64
 * arithmetic operation for operation), which `point-picking.spec.ts` checks.
 */
import { loadRegistrationWasm } from '../registration/wasmLoader';

export type PickPointsKernel = (
  positions: Float32Array,
  firstIndex: number,
  mvp: Float64Array,
  world: Float64Array,
  planes: Float64Array,
  params: Float64Array,
  state: Float64Array
) => void;

/** Clouds below this size gain nothing worth a call across the boundary. */
export const PICK_KERNEL_MIN_POINTS = 65536;
/** Points handed to one kernel call, copied into wasm memory per call. */
export const PICK_KERNEL_SLICE = 65536;

let kernel: PickPointsKernel | null = null;
let requested = false;

export function pickPointsKernel(): PickPointsKernel | null {
  if ((globalThis as { __PLY_DISABLE_WASM_PICK__?: boolean }).__PLY_DISABLE_WASM_PICK__) {
    return null;
  }
  if (!kernel && !requested) {
    requested = true;
    loadRegistrationWasm()
      .then(wasm => {
        const fn = (wasm as unknown as { pick_points_screen_space?: unknown } | null)
          ?.pick_points_screen_space;
        if (typeof fn === 'function') {
          kernel = fn as PickPointsKernel;
        }
      })
      .catch(() => undefined);
  }
  return kernel;
}

/** Resolves once the kernel is usable (or its load has failed). */
export async function pickPointsKernelReady(): Promise<boolean> {
  pickPointsKernel();
  const wasm = await loadRegistrationWasm().catch(() => null);
  return (
    typeof (wasm as unknown as { pick_points_screen_space?: unknown } | null)
      ?.pick_points_screen_space === 'function'
  );
}
