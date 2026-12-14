import * as assert from 'assert';
import { NrrdParser, type VolumeData } from '../../../engine/src/parsers/nrrdParser';
import { setVolumeDecoder } from '../../../engine/src/visualization/volumeWasm';
import { sampleRange, volumeHistogram } from '../../../engine/src/visualization/isosurface';
import { volumeSliceRanges } from '../../../engine/src/visualization/volumePresentation';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';
import { decodeNrrdOnPool } from '../../providerHandlers/volumeDecodePool';

/** A raw float NRRD over the pool's 1 MB floor, with NaN and infinite samples. */
function volumeFile(extraHeader: string[]): Uint8Array {
  const n = 70;
  const samples = new Float32Array(n * n * n);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.sin(i / 311) * 500 + (i % 13);
  }
  samples[17] = Number.NaN;
  samples[n * n * 5 + 3] = Number.NaN;
  samples[n * n * 9] = Number.POSITIVE_INFINITY;
  const header = new TextEncoder().encode(
    [
      'NRRD0004',
      'type: float',
      'dimension: 3',
      `sizes: ${n} ${n} ${n}`,
      'encoding: raw',
      'endian: little',
      ...extraHeader,
      '',
      '',
    ].join('\n')
  );
  const out = new Uint8Array(header.length + samples.byteLength);
  out.set(header);
  out.set(new Uint8Array(samples.buffer), header.length);
  return out;
}

async function parseBoth(file: Uint8Array): Promise<[VolumeData, VolumeData]> {
  setVolumeDecoder(decodeNrrdOnPool);
  try {
    const onPool = await new NrrdParser().parse(file, 'pool.nrrd');
    setVolumeDecoder(null);
    const here = await new NrrdParser().parse(file, 'here.nrrd');
    return [onPool, here];
  } finally {
    setVolumeDecoder(null);
  }
}

suite('NRRD decode on the extension host worker pool', () => {
  suiteTeardown(() => releaseParseWorkers());

  test('carries the statistics the extension host would measure', async () => {
    const [onPool, here] = await parseBoth(volumeFile([]));
    assert.ok(onPool.histogram && onPool.sliceRanges, 'the worker measured the volume');
    assert.strictEqual(here.histogram, undefined);
    assert.deepStrictEqual(onPool.samples, here.samples);
    assert.deepStrictEqual(sampleRange(onPool), sampleRange(here));
    assert.deepStrictEqual(volumeHistogram(onPool), volumeHistogram(here));
    assert.deepStrictEqual(volumeSliceRanges(onPool), volumeSliceRanges(here));
    // A different bin count is measured, not taken from the cache.
    assert.deepStrictEqual(volumeHistogram(onPool, 64), volumeHistogram(here, 64));
  });

  test('a declared range still wins over the measured one', async () => {
    const [onPool, here] = await parseBoth(volumeFile(['min: -1000', 'max: 3000']));
    assert.deepStrictEqual(sampleRange(onPool), { min: -1000, max: 3000 });
    assert.deepStrictEqual(volumeHistogram(onPool), volumeHistogram(here));
    assert.deepStrictEqual(volumeSliceRanges(onPool), volumeSliceRanges(here));
  });
});
