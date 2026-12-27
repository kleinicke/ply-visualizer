import { expect, test } from '@playwright/test';
import path from 'node:path';
import zlib from 'node:zlib';
import { EXTERNAL_HOST, openBytes, PYTHON_FILES, VIZ3D_PYTHON } from './externalHost';

/**
 * Damaged headers that declare billions of records, or enormous depth images,
 * over a few bytes of data must settle on an error (or on the records that
 * are really present) without reserving gigabytes, and the next file must
 * open normally. With JETBRAINS_CLASSPATH or VIZ3D_PYTHON set, the JetBrains
 * Java host or a Python session serves each file instead and the follow-up
 * open is skipped.
 */
const repo = path.join(__dirname, '../..');
const body = (bytes: number) => Buffer.alloc(bytes, 1);

function tiff(width: number, height: number, compression = 1, data = Buffer.alloc(64)): Buffer {
  const entries: [number, number, number][] = [
    [256, 4, width],
    [257, 4, height],
    [258, 3, 32],
    [259, 3, compression],
    [262, 3, 1],
    [273, 4, 0],
    [277, 3, 1],
    [278, 4, height],
    [279, 4, data.length],
    [339, 3, 3],
  ];
  const dataOffset = 8 + 2 + entries.length * 12 + 4;
  const ifd = Buffer.alloc(2 + entries.length * 12 + 4);
  ifd.writeUInt16LE(entries.length, 0);
  entries.forEach(([tag, type, value], i) => {
    const at = 2 + i * 12;
    ifd.writeUInt16LE(tag, at);
    ifd.writeUInt16LE(type, at + 2);
    ifd.writeUInt32LE(1, at + 4);
    if (type === 3) {
      ifd.writeUInt16LE(value, at + 8);
    } else {
      ifd.writeUInt32LE(tag === 273 ? dataOffset : value, at + 8);
    }
  });
  return Buffer.concat([Buffer.from([0x49, 0x49, 42, 0, 8, 0, 0, 0]), ifd, data]);
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const chunk = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(zlib.crc32(chunk) >>> 0);
  return Buffer.concat([length, chunk, crc]);
}

function npy(shape: string): Buffer {
  let header = `{'descr': '<f4', 'fortran_order': False, 'shape': ${shape}, }`;
  header += ' '.repeat(63 - ((10 + header.length) % 64)) + '\n';
  const prefix = Buffer.from([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, 0, 0]);
  prefix.writeUInt16LE(header.length, 8);
  return Buffer.concat([prefix, Buffer.from(header, 'latin1'), body(240)]);
}

function stl(declared: number): Buffer {
  const header = Buffer.alloc(84);
  header.writeUInt32LE(declared, 80);
  return Buffer.concat([header, body(50 * 4)]);
}

const FILES: Record<string, Buffer> = {
  'huge-binary.ply': Buffer.concat([
    Buffer.from(
      'ply\nformat binary_little_endian 1.0\nelement vertex 2000000000\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
    ),
    body(120),
  ]),
  'huge-ascii.ply': Buffer.from(
    'ply\nformat ascii 1.0\nelement vertex 2000000000\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 0 0\n0 1 0\n'
  ),
  'huge-faces.ply': Buffer.concat([
    Buffer.from(
      'ply\nformat binary_little_endian 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nelement face 2000000000\nproperty list uchar int vertex_indices\nend_header\n'
    ),
    Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer),
    Buffer.from([3, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0]),
  ]),
  'huge-count.stl': stl(0xffffffff),
  'huge-points.pcd': Buffer.concat([
    Buffer.from(
      'VERSION .7\nFIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 2000000000\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS 2000000000\nDATA binary\n'
    ),
    body(120),
  ]),
  'huge-points.npy': npy('(2000000000, 3)'),
  'huge-counts.off': Buffer.from('OFF\n2000000000 2000000000 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n'),
  'huge-depth.tif': tiff(60000, 60000),
  'huge-depth-deflate.tif': tiff(60000, 60000, 8, zlib.deflateSync(Buffer.alloc(1 << 20))),
  'huge-depth.pfm': Buffer.concat([Buffer.from('Pf\n100000 100000\n-1.0\n'), body(64)]),
  'huge-depth.npy': npy('(70000, 70000)'),
  'huge-depth.dpt': Buffer.concat([Buffer.from('PIEH'), Buffer.alloc(8, 0x7f), body(64)]),
  'huge-depth.png': Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', Buffer.from([0, 0, 0xc3, 0x50, 0, 0, 0xc3, 0x50, 16, 0, 0, 0, 0])),
    pngChunk('IDAT', zlib.deflateSync(Buffer.alloc(8 << 20), { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]),
  // A first chunk length with the top bit set, read as a signed int, sent
  // the depth reader's chunk walk to a negative offset it crawled back from
  // twelve bytes at a time.
  'corrupt-chunk-depth.png': Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x80, 0, 0x05, 0x90]),
    Buffer.from('Ix\xe4R', 'latin1'),
    body(600),
  ]),
};

test.describe('damaged headers', () => {
  test.describe.configure({ mode: 'parallel' });
  for (const [name, bytes] of Object.entries(FILES)) {
    test(name, async ({ page }) => {
      test.skip(
        !!VIZ3D_PYTHON && !PYTHON_FILES.test(name),
        'viz3d.show() does not open this format'
      );
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('crash', () => errors.push('page crashed'));
      await openBytes(page, name, bytes);
      let outcome = '';
      await expect
        .poll(
          async () => {
            const depthOk = page.locator('#depth-ok');
            if (await depthOk.isVisible().catch(() => false)) {
              await depthOk.click().catch(() => undefined);
            }
            outcome = await page.evaluate(() => {
              const files = (window as any).visualizer.spatialFiles;
              if (files.length > 0) {
                return `loaded ${files[0].vertexCount}`;
              }
              // The JetBrains bridge reports a file it could not hand over
              // in its own alert.
              const overlay = document.querySelector(
                '#error:not(.hidden), [role="alert"]'
              ) as HTMLElement | null;
              return overlay?.innerText.trim() ? `error ${overlay.innerText.trim()}` : '';
            });
            return outcome;
          },
          { timeout: 60_000, message: 'the viewer settles on data or an error' }
        )
        .not.toBe('');
      console.log(`${name}: ${outcome.slice(0, 200).replace(/\s+/g, ' ')}`);
      if (VIZ3D_PYTHON && outcome.startsWith('error')) {
        // The Python session's own error names the failure, not just the
        // fact that the scene is incomplete.
        await expect(page.getByText(/Could not load the complete scene: \S/)).toBeVisible();
      }
      // The message names the damage rather than the allocation it caused.
      expect(outcome).not.toMatch(/allocation failed|out of memory|invalid array length/i);
      if (outcome.startsWith('loaded')) {
        // Only records that are really present may be shown.
        expect(Number(outcome.split(' ')[1])).toBeLessThanOrEqual(100);
      }

      if (EXTERNAL_HOST) {
        expect(errors).toEqual([]);
        return;
      }

      await page
        .locator('#hiddenFileInput')
        .setInputFiles(path.join(repo, 'testfiles/open3d/sample_pointcloud.ply'));
      await expect
        .poll(
          () =>
            page.evaluate(() =>
              (window as any).visualizer.spatialFiles.some((d: any) => d.vertexCount === 1250)
            ),
          { timeout: 20_000, message: 'a complete file opens afterwards' }
        )
        .toBe(true);
      const heapMb = await page.evaluate(
        () => ((performance as any).memory?.usedJSHeapSize ?? 0) / 2 ** 20
      );
      console.log(`${name}: heap ${heapMb.toFixed(0)} MB`);
      expect(heapMb).toBeLessThan(512);
      expect(errors).toEqual([]);
    });
  }
});
