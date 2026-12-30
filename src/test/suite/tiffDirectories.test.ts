import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';
import { tiffDirectoryCopy } from '../../../engine/src/depth/readers/tiffDirectories';

const repo = path.resolve(__dirname, '../../../..');

/** The packaged TIFF module, as the webview's no-modules glue exposes it. */
function tiffWasm(): any {
  const globals: Record<string, unknown> = {};
  for (const name of ['TextDecoder', 'TextEncoder', 'WebAssembly', 'URL']) {
    globals[name] = (globalThis as Record<string, unknown>)[name];
  }
  const context = vm.createContext(globals);
  vm.runInContext(
    `${fs.readFileSync(path.join(repo, 'engine/media/wasm/tiff_wasm.js'), 'utf8')}\nthis.wb = wasm_bindgen;`,
    context
  );
  const wasm = (context as any).wb;
  wasm.initSync(
    new WebAssembly.Module(fs.readFileSync(path.join(repo, 'engine/media/wasm/tiff_wasm_bg.wasm')))
  );
  return wasm;
}

/** What the header-only calls make of some bytes. */
function headerAnswers(wasm: any, bytes: Uint8Array) {
  const plan = wasm.tiff_strip_plan(bytes);
  const answers = {
    plan: plan && {
      stackable: plan.stackable,
      blocksPerBand: plan.blocks_per_band,
      rawF32Offset: plan.raw_f32_offset,
      fields: Array.from(plan.fields() as Float64Array),
      offsets: Array.from(plan.offsets() as Float64Array),
      counts: Array.from(plan.counts() as Float64Array),
    },
    nodata: wasm.tiff_gdal_nodata(bytes),
    pages: wasm.tiff_page_count(bytes),
  };
  plan?.free();
  return answers;
}

/**
 * A float TIFF written as libtiff writes it: pixels first, then the
 * directory and its out-of-line values (StripOffsets, StripByteCounts, the
 * GDAL_NODATA text), so a prefix of the file would not do.
 */
function directoryLastTiff(littleEndian: boolean): Uint8Array {
  const width = 64;
  const height = 64;
  const rowsPerStrip = 4;
  const strips = height / rowsPerStrip;
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    littleEndian
      ? pixels.writeFloatLE(1 + i / 1000, i * 4)
      : pixels.writeFloatBE(1 + i / 1000, i * 4);
  }
  const nodata = Buffer.from('-9999\0');
  const entries: Array<[number, number, number, number | 'offsets' | 'counts' | 'nodata']> = [
    [256, 4, 1, width],
    [257, 4, 1, height],
    [258, 3, 1, 32],
    [259, 3, 1, 1],
    [262, 3, 1, 1],
    [273, 4, strips, 'offsets'],
    [277, 3, 1, 1],
    [278, 4, 1, rowsPerStrip],
    [279, 4, strips, 'counts'],
    [339, 3, 1, 3],
    [42113, 2, nodata.length, 'nodata'],
  ];
  const ifdAt = 8 + pixels.length;
  const ifdSize = 2 + entries.length * 12 + 4;
  const offsetsAt = ifdAt + ifdSize;
  const countsAt = offsetsAt + strips * 4;
  const nodataAt = countsAt + strips * 4;
  const file = Buffer.alloc(nodataAt + nodata.length);
  const u16 = (at: number, value: number) =>
    littleEndian ? file.writeUInt16LE(value, at) : file.writeUInt16BE(value, at);
  const u32 = (at: number, value: number) =>
    littleEndian ? file.writeUInt32LE(value, at) : file.writeUInt32BE(value, at);
  file.write(littleEndian ? 'II' : 'MM', 0, 'latin1');
  u16(2, 42);
  u32(4, ifdAt);
  pixels.copy(file, 8);
  u16(ifdAt, entries.length);
  entries.forEach(([tag, type, count, value], index) => {
    const at = ifdAt + 2 + index * 12;
    u16(at, tag);
    u16(at + 2, type);
    u32(at + 4, count);
    const stored =
      value === 'offsets'
        ? offsetsAt
        : value === 'counts'
          ? countsAt
          : value === 'nodata'
            ? nodataAt
            : value;
    if (type === 3) {
      u16(at + 8, stored);
    } else {
      u32(at + 8, stored);
    }
  });
  for (let strip = 0; strip < strips; strip++) {
    u32(offsetsAt + strip * 4, 8 + strip * rowsPerStrip * width * 4);
    u32(countsAt + strip * 4, rowsPerStrip * width * 4);
  }
  nodata.copy(file, nodataAt);
  return new Uint8Array(file);
}

suite('TIFF directory copy for header-only wasm calls', () => {
  const wasm = tiffWasm();

  test('the plan, GDAL_NODATA and page count are those of the whole file', () => {
    const committed = [
      'testfiles/tif/depth.tif',
      'apps/desktop/test/fixtures/multipage_description_only.tif',
      ...fs
        .readdirSync(path.join(repo, 'test-samples'))
        .filter(name => name.endsWith('.tif'))
        .map(name => `test-samples/${name}`),
      ...fs
        .readdirSync(path.join(repo, 'crates/image-decoders/tests/data'))
        .filter(name => name.endsWith('.tif'))
        .map(name => `crates/image-decoders/tests/data/${name}`),
    ];
    const cases: Array<[string, Uint8Array]> = [
      ...committed.map((name): [string, Uint8Array] => [
        name,
        new Uint8Array(fs.readFileSync(path.join(repo, name))),
      ]),
      ['directory last, little-endian', directoryLastTiff(true)],
      ['directory last, big-endian', directoryLastTiff(false)],
    ];
    let plans = 0;
    for (const [name, bytes] of cases) {
      const copy = tiffDirectoryCopy(bytes);
      assert.ok(copy, `${name}: directories copied`);
      assert.ok(copy.length < bytes.length, `${name}: the copy is smaller`);
      const whole = headerAnswers(wasm, bytes);
      assert.deepStrictEqual(headerAnswers(wasm, copy), whole, name);
      plans += whole.plan ? 1 : 0;
    }
    // Strip and tile plans, BigTIFF and multi-page files are all among them.
    assert.ok(plans >= 10, `only ${plans} files had a plan`);
    const last = headerAnswers(wasm, directoryLastTiff(true));
    assert.strictEqual(last.nodata, -9999);
    assert.strictEqual(last.plan?.counts.length, 16);
  });

  test('LZMA, LERC and WebP bands preserve samples and missing depths', () => {
    const read = (name: string) =>
      new Uint8Array(fs.readFileSync(path.join(repo, 'test-samples', name + '.tif')));
    const decode = (bytes: Uint8Array) => {
      const result = wasm.decode_tiff_fast(bytes);
      try {
        return result.take_data_as_f32() as Float32Array;
      } finally {
        result.free();
      }
    };
    for (const [file, reference] of [
      ['lzma_pred3_f32', 'codec_ref_f32'],
      ['lzma_tiled_pred2_u16', 'codec_ref_u16'],
      ['lerc_zstd_u16', 'codec_ref_u16'],
      ['lerc_masked_f32', 'lerc_masked_ref_f32'],
      ['lerc_tiled_f32', 'codec_ref_f32'],
      ['webp_rgb', ''],
    ]) {
      const bytes = read(file);
      const expected = decode(bytes);
      if (reference) {
        assert.deepStrictEqual(expected, decode(read(reference)), file);
      } else {
        assert.strictEqual(expected.length, 160 * 120 * 3);
      }
      const plan = headerAnswers(wasm, bytes).plan;
      assert.ok(plan?.blocksPerBand, file);
      const blocks = plan.counts.map((count: number, i: number) => {
        const at = plan.offsets[i];
        return bytes.subarray(at, at + count);
      });
      let offset = 0;
      for (let start = 0, band = 0; start < blocks.length; start += plan.blocksPerBand, band++) {
        const end = start + plan.blocksPerBand;
        const samples = wasm.decode_tiff_strip_range(
          Buffer.concat(blocks.slice(start, end)),
          Uint32Array.from(plan.counts.slice(start, end)),
          band,
          Float64Array.from(plan.fields)
        );
        assert.deepStrictEqual(
          samples,
          expected.subarray(offset, offset + samples.length),
          file + ' in bands'
        );
        offset += samples.length;
      }
      assert.strictEqual(offset, expected.length, file);
      if (file === 'lerc_masked_f32') {
        assert.strictEqual(expected.filter(Number.isNaN).length, 200);
      }
    }
  });

  test('the camera reads the depth part of EXR and rejects a cut plane', () => {
    const read = (name: string) =>
      new Uint8Array(fs.readFileSync(path.join(repo, 'test-samples', name)));
    const bytes = read('exr_multipart_aovs.exr');
    const result = wasm.decode_exr_fast(bytes);
    const plan = wasm.exr_zip_plan(bytes);
    try {
      assert.strictEqual(result.displayed_channels_csv, 'Z');
      assert.deepStrictEqual(Array.from(plan.displayed_names), ['Z']);
      const samples = result.take_data_as_f32();
      assert.strictEqual(samples.length, 48);
      for (let i = 0; i < samples.length; i++) {
        assert.ok(Object.is(samples[i], i === 3 ? NaN : 50 + i / 4));
      }
    } finally {
      result.free();
      plan?.free();
    }
    const cut = read('exr_zip_rgbaz_f32.exr').subarray(0, -1);
    assert.ok(!wasm.exr_zip_plan(cut));
    assert.throws(() => wasm.decode_exr_fast(cut));
    const pfm = Buffer.concat([Buffer.from('Pf\n2 2\n-1\n'), Buffer.alloc(12)]);
    assert.throws(() => wasm.decode_depth_pfm(pfm), /incomplete/i);
  });

  test('a missing TIFF strip never becomes a row of measurements', () => {
    const bytes = directoryLastTiff(true);
    const view = new DataView(bytes.buffer);
    const ifd = view.getUint32(4, true);
    for (let i = 0; i < view.getUint16(ifd, true); i++) {
      const field = ifd + 2 + i * 12;
      if (view.getUint16(field, true) === 273) {
        const offsets = view.getUint32(field + 8, true);
        view.setUint32(offsets + 4, bytes.length, true);
      }
    }
    assert.throws(() => wasm.decode_tiff_fast(bytes));
  });

  test('a direct depth raster requires contiguous complete native strips', () => {
    const file = directoryLastTiff(true);
    const plan = headerAnswers(wasm, file).plan;
    assert.strictEqual(plan.blocksPerBand, 1);
    assert.strictEqual(plan.rawF32Offset, 8);
    assert.strictEqual(headerAnswers(wasm, directoryLastTiff(false)).plan.rawF32Offset, undefined);

    // Gaps in the offsets or a short final strip must go through the decoder.
    for (const tag of [273, 279]) {
      const bad = file.slice();
      const view = new DataView(bad.buffer);
      const ifd = view.getUint32(4, true);
      const count = view.getUint16(ifd, true);
      for (let i = 0; i < count; i++) {
        const at = ifd + 2 + i * 12;
        if (view.getUint16(at, true) === tag) {
          const last = view.getUint32(at + 8, true) + (view.getUint32(at + 4, true) - 1) * 4;
          view.setUint32(last, view.getUint32(last, true) + (tag === 273 ? 2 : -4), true);
        }
      }
      assert.strictEqual(headerAnswers(wasm, bad).plan?.rawF32Offset, undefined);
    }
  });

  test('files the walk cannot vouch for are left whole', () => {
    const file = directoryLastTiff(true);
    const cyclic = file.slice();
    const view = new DataView(cyclic.buffer);
    const ifdAt = view.getUint32(4, true);
    const count = view.getUint16(ifdAt, true);
    view.setUint32(ifdAt + 2 + count * 12, ifdAt, true);
    assert.strictEqual(tiffDirectoryCopy(cyclic), null, 'a directory chain that loops');

    const outside = file.slice();
    new DataView(outside.buffer).setUint32(4, outside.length, true);
    assert.strictEqual(tiffDirectoryCopy(outside), null, 'a directory past the end');

    const unknownType = file.slice();
    new DataView(unknownType.buffer).setUint16(ifdAt + 2 + 2, 99, true);
    assert.strictEqual(tiffDirectoryCopy(unknownType), null, 'an unknown field type');

    assert.strictEqual(tiffDirectoryCopy(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9])), null);
  });
});
