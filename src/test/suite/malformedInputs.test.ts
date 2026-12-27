import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Corrupt and truncated files must be decode errors, never WebAssembly traps.
 *
 * A trap (a Rust panic, or an allocation the 32-bit memory cannot hold)
 * leaves the shared instance unusable for every later file, and a corrupt
 * count that is merely reserved leaves that memory behind for good, since
 * WebAssembly memory never shrinks. Each case mutates a small fixture the way
 * a damaged download or a hostile header would: truncation, flipped bytes,
 * 32-bit words overwritten with extreme values, and header numbers replaced.
 * The mutations are seeded, so a failure names a reproducible input.
 */

const ROOT = path.resolve(__dirname, '../../../..');
const MUTATIONS = 80;
/** Growth from one input beyond what any of these fixtures needs: a corrupt count reserved. */
const GROWTH_LIMIT = 256 * 1024 * 1024;

type Wasm = Record<string, (...args: unknown[]) => unknown>;

function loadWasm(): Wasm {
  // A fresh instance per load: after a trap the old one cannot be trusted.
  const modulePath = path.join(ROOT, 'wasm/pointcloud-parser/pkg/pointcloud_parser.js');
  delete require.cache[require.resolve(modulePath)];
  return require(modulePath) as Wasm;
}

/** WebAssembly memory counts as external memory, and only grows. */
function externalBytes(): number {
  return process.memoryUsage().external;
}

function freeResult(value: unknown): void {
  const free = (value as { free?: () => void } | null)?.free;
  if (typeof free === 'function') {
    free.call(value);
  }
}

const DECODERS: Record<string, (wasm: Wasm, data: Uint8Array) => unknown> = {
  ply: (w, d) => w.parse_ply(d),
  stl: (w, d) => w.parse_stl(d),
  obj: (w, d) => w.parse_obj(d),
  off: (w, d) => w.parse_off(d),
  xyz: (w, d) => w.parse_xyz(d, 'xyz', 'auto'),
  pcd: (w, d) => w.parse_pcd(d),
  las: (w, d) => w.parse_las(d, 'fixture.las'),
  laz: (w, d) => {
    JSON.parse(w.las_range_plan(d, 3) as string);
    return w.parse_las(d, 'fixture.laz');
  },
  e57: (w, d) => {
    w.e57_scan_plan(d, 3);
    return w.parse_e57(d, 'fixture.e57');
  },
  nrrd: (w, d) => w.parse_nrrd(d, new Uint8Array(0)),
  npy: (w, d) => {
    w.npy_inspect(d);
    return w.npy_read(d, '');
  },
  npz: (w, d) => {
    const arrays = JSON.parse(w.npy_inspect(d) as string) as { name: string }[];
    return w.npy_read(d, arrays[0]?.name ?? '');
  },
};

/** Small inputs covering every Rust decoder; generated ones need no fixture file. */
function fixtures(): { name: string; ext: string; bytes: Uint8Array }[] {
  const file = (relative: string) => {
    const bytes = new Uint8Array(fs.readFileSync(path.join(ROOT, relative)));
    return { name: path.basename(relative), ext: path.extname(relative).slice(1), bytes };
  };
  const binaryPly = Buffer.concat([
    Buffer.from(
      'ply\nformat binary_little_endian 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n'
    ),
    Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]).buffer),
    Buffer.from([3]),
    Buffer.from(new Int32Array([0, 1, 2]).buffer),
  ]);
  const binaryPcd = Buffer.concat([
    Buffer.from(
      'VERSION .7\nFIELDS x y z rgb\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\nWIDTH 4\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS 4\nDATA binary\n'
    ),
    Buffer.from(new Float32Array(16).fill(0.5).buffer),
  ]);
  const nrrd = Buffer.concat([
    Buffer.from(
      'NRRD0004\ntype: float\ndimension: 3\nsizes: 4 3 2\nendian: little\nencoding: raw\nspace directions: (1,0,0) (0,1,0) (0,0,1)\n\n'
    ),
    Buffer.from(new Float32Array(24).map((_, i) => i).buffer),
  ]);
  return [
    { name: 'binary.ply', ext: 'ply', bytes: new Uint8Array(binaryPly) },
    { name: 'binary.pcd', ext: 'pcd', bytes: new Uint8Array(binaryPcd) },
    { name: 'raw.nrrd', ext: 'nrrd', bytes: new Uint8Array(nrrd) },
    file('testfiles/open3d/sample_mesh.off'),
    file('testfiles/stl/test_tetrahedron_binary.stl'),
    file('testfiles/stl/test_triangle_ascii.stl'),
    file('testfiles/obj/minimal_objects.obj'),
    file('engine/test/fixtures/lidar/attributes.las'),
    file('engine/test/fixtures/lidar/attributes.laz'),
    file('engine/test/fixtures/lidar/multi-scan.e57'),
    file('engine/test/fixtures/npy/grid_points.npy'),
    file('engine/test/fixtures/npy/big_endian_depth.npy'),
    file('engine/test/fixtures/npy/compressed_depth.npz'),
  ];
}

/** Deterministic linear congruential generator, so a failure is reproducible. */
function random(seed: number): (n: number) => number {
  let state = seed;
  return n => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return n > 0 ? state % n : 0;
  };
}

const EXTREME_WORDS = [0xffffffff, 0x7fffffff, 0x80000000, 0x10000000];
const EXTREME_NUMBERS = ['4294967295', '2147483648', '18446744073709551616', '99999999999', '-1'];

function mutate(source: Uint8Array, index: number, rnd: (n: number) => number): Uint8Array {
  const data = source.slice();
  switch (index % 5) {
    case 0:
      return data.slice(0, rnd(data.length));
    case 1:
      for (let k = 0; k <= rnd(8); k++) {
        data[rnd(data.length)] = rnd(256);
      }
      return data;
    case 2: {
      const at = rnd(Math.max(1, data.length - 4));
      new DataView(data.buffer).setUint32(at, EXTREME_WORDS[rnd(EXTREME_WORDS.length)], true);
      return data;
    }
    case 3: {
      // Replace one number in the text header, where sizes and counts live.
      const text = Buffer.from(data.subarray(0, 4096)).toString('latin1');
      const numbers = [...text.matchAll(/\d+/g)];
      if (numbers.length === 0) {
        return data.slice(0, rnd(data.length));
      }
      const hit = numbers[rnd(numbers.length)];
      const start = hit.index ?? 0;
      return new Uint8Array(
        Buffer.concat([
          Buffer.from(data.subarray(0, start)),
          Buffer.from(EXTREME_NUMBERS[rnd(EXTREME_NUMBERS.length)]),
          Buffer.from(data.subarray(start + hit[0].length)),
        ])
      );
    }
    default:
      return data.slice(0, rnd(Math.min(data.length, 1024)));
  }
}

suite('Malformed inputs', () => {
  test('corrupt and truncated files are decode errors, not WebAssembly traps', function () {
    this.timeout(120_000);
    let wasm = loadWasm();
    const problems: string[] = [];
    for (const fixture of fixtures()) {
      const decode = DECODERS[fixture.ext];
      assert.ok(decode, `no decoder for ${fixture.name}`);
      freeResult(decode(wasm, fixture.bytes));
      const rnd = random(fixture.bytes.length);
      for (let i = 0; i < MUTATIONS; i++) {
        const input = mutate(fixture.bytes, i, rnd);
        const before = externalBytes();
        try {
          freeResult(decode(wasm, input));
        } catch (error) {
          if (error instanceof WebAssembly.RuntimeError) {
            problems.push(`${fixture.name} mutation ${i}: trap (${error.message})`);
            wasm = loadWasm();
            continue;
          }
        }
        const grown = externalBytes() - before;
        if (grown > GROWTH_LIMIT) {
          problems.push(`${fixture.name} mutation ${i}: memory grew by ${grown >> 20} MB`);
          wasm = loadWasm();
        }
      }
    }
    assert.deepStrictEqual(problems, []);
  });
});
