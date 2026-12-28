import * as assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import { join, basename } from 'node:path';
import type * as vscode from 'vscode';
import { downloadFile, type Download } from '../../dataset/download';
import { MiddleburyProvider } from '../../dataset/middleburyProvider';
import { Eth3dProvider } from '../../dataset/eth3dProvider';
import { clearDatasetCache } from '../../dataset/stereoProvider';
import { unpackArchive } from '../../dataset/unpackArchive';

// Synthetic 3×2 stereo scene. Each archive uses its own wrapper directory.
// The images archive holds calib.txt and im0.png, the other disp0GT.pfm.
const images =
  'N3q8ryccAAQkgh1zOgEAAAAAAAAjAAAAAAAAAOdmbXLgALAAi10AMZhJ+iCrCT+uzdQWdSWLvHPaY0ZTlx0izWJ0To190OYR' +
  '7VN9i/7QPZAQwF09kpkBFvOexmLWa8aH2FvdJ3fj7yIgkUf2pj2/y7MyPQq7Az0etYqWLJiv3coUR9ySGAC3I38o1AYirR61' +
  'ie4SkcbvdmZA8dSoMonsiaM0hHgmgIYtX5jE2WIE4BRIAAAAAIEzB64P1TATOdZsKR9IHZq1t2KjQAcnEg9UECLnGiZooj7z' +
  'UUAed4FZ6O7QkC0Fz1HyoASxh4O5Ta0vFeu2qAGwtE2gOYELALUEpEKvUTpEyQGLdP/71kYSRz0nvjUAwgqEfKAJIry0mv7m' +
  'gARtyapF0JZzz6ftMzkVgRx+tquxNtWBOryTUvRnJhOA+MsvncednCIxKe5gH05ncplmdKVB5AAAABcGgJMBCYCnAAcLAQAB' +
  'IwMBAQVdABAAAAyBZgoBPnA0TAAA';
const depth =
  'N3q8ryccAASYnIEAsAAAAAAAAAAiAAAAAAAAAKrJxZ/gACEAFF0AKBl9QzA8niDxZhhmoYPUvyo2AAAAAACBMweuD8/Hr2gP' +
  '6+qcvzY9/oOu8aLnTL0AUkmcNKSVCPYXscS8XpXGe800+yM1+mDxJhphm2APEwDbTd2bzyaIeGXE/5iDPvOftvp8JslCavTj' +
  'uqxaB0hUl+cclxmdp/KPg1rB4i7mVjCaLZjBiFjioiRBoAcv4AsVTJFIgzvN8sP3vM33vDRjX3sq3mUJ0AAAABcGHAEJgJQA' +
  'BwsBAAEjAwEBBV0AEAAADIEiCgGHBVz3AAA=';

suite('Stereo dataset cache', () => {
  let root: string;
  let context: vscode.ExtensionContext;
  setup(async () => {
    root = await fs.mkdtemp(join(os.tmpdir(), 'visualizer-dataset-'));
    context = { globalStorageUri: { fsPath: root } } as unknown as vscode.ExtensionContext;
  });
  teardown(async () => {
    await fs.rm(root, { force: true, recursive: true });
  });

  test('ETH3D repairs the requested scene even when another scene is present', async function () {
    this.timeout(15000);
    const training = join(root, 'datasets', 'eth3d', 'two_view_training');
    const other = join(training, 'delivery_area_1l');
    await fs.mkdir(other, { recursive: true });
    for (const name of ['calib.txt', 'im0.png', 'disp0GT.pfm']) {
      await fs.writeFile(join(other, name), 'unrelated');
    }
    const calls: string[] = [];
    const provider = new Eth3dProvider(context, async (url, to, signal, report) => {
      calls.push(basename(url));
      const data = url.endsWith('_gt.7z') ? depth : images;
      await downloadFile('data:application/octet-stream;base64,' + data, to, signal, report);
    });
    const scene = (await provider.getScenes()).find(s => s.name === 'terrace_1s')!;
    const pair = await provider.downloadScene(scene);
    assert.equal(pair.calibration.baseline, 20);
    const listed = await provider.getScenes();
    assert.equal(listed.find(s => s.name === 'terrace_1s')?.cached, true);
    assert.equal(listed.find(s => s.name === 'delivery_area_1l')?.cached, false);
    assert.equal(pair.calibration.doffs, 2);
    assert.equal(pair.disparityPath, join(training, 'terrace_1s', 'disp0GT.pfm'));
    assert.equal((await fs.readFile(pair.disparityPath)).readFloatLE(10), 8);
    assert.equal((await fs.readFile(pair.imagePath)).readUInt32BE(), 0x89504e47);
    assert.equal(await fs.readFile(join(other, 'im0.png'), 'utf8'), 'unrelated');
    assert.deepEqual(await provider.downloadScene(scene), pair);
    assert.deepEqual(calls.sort(), ['two_view_training.7z', 'two_view_training_gt.7z']);
    assert.deepEqual((await fs.readdir(training)).sort(), ['delivery_area_1l', 'terrace_1s']);
  });

  test('a web error page, a wrong calibration and a short PFM never publish a scene', async function () {
    this.timeout(15000);
    const controller = new AbortController();
    const staging = join(root, 'source');
    await fs.mkdir(staging);
    for (const [name, data] of [
      ['images', images],
      ['depth', depth],
    ]) {
      const archive = join(root, name + '.7z');
      await fs.writeFile(archive, Buffer.from(data, 'base64'));
      await unpackArchive(archive, staging, controller.signal);
    }
    const input = {
      'im0.png': await fs.readFile(join(staging, 'two_view_training', 'terrace_1s', 'im0.png')),
      'calib.txt': await fs.readFile(join(staging, 'two_view_training', 'terrace_1s', 'calib.txt')),
      'disp0.pfm': await fs.readFile(
        join(staging, 'two_view_training_gt', 'terrace_1s', 'disp0GT.pfm')
      ),
    };
    let variant = input;
    const provider = new MiddleburyProvider(context, async (url, to) => {
      await fs.writeFile(to, variant[basename(url) as keyof typeof input]);
    });
    const scene = (await provider.getScenes())[0];
    variant = { ...input, 'im0.png': Buffer.from('<html>file unavailable</html>') };
    await assert.rejects(provider.downloadScene(scene), /valid PNG/);
    variant = { ...input, 'im0.png': input['im0.png'].subarray(0, -1) };
    await assert.rejects(provider.downloadScene(scene), /cut short/);
    variant = { ...input, 'disp0.pfm': Buffer.from('Pf\n3 2\n') };
    await assert.rejects(provider.downloadScene(scene), /PFM/);
    variant = {
      ...input,
      'calib.txt': Buffer.from(input['calib.txt'].toString().replace('height=2', 'height=3')),
    };
    await assert.rejects(provider.downloadScene(scene), /dimensions/);
    variant = { ...input, 'disp0.pfm': input['disp0.pfm'].subarray(0, -1) };
    await assert.rejects(provider.downloadScene(scene), /cut short/);
    assert.deepEqual(await fs.readdir(join(root, 'datasets', 'middlebury')), []);
    variant = input;
    const cached = await provider.downloadScene(scene);
    assert.deepEqual(await fs.readFile(cached.disparityPath), input['disp0.pfm']);
  });

  test('a linked cache folder cannot redirect a download', async function () {
    const target = join(root, 'outside');
    await fs.mkdir(target);
    const base = join(root, 'datasets', 'middlebury');
    await fs.mkdir(base, { recursive: true });
    const provider = new MiddleburyProvider(context, async () => {
      assert.fail('linked destinations should fail before the download');
    });
    const scene = (await provider.getScenes())[0];
    const linked = join(base, scene.name);
    await fs.symlink(target, linked, 'junction');
    await assert.rejects(provider.downloadScene(scene), /cache directory/);
    await fs.unlink(linked);
    await fs.rmdir(base);
    await fs.symlink(target, base, 'junction');
    await assert.rejects(provider.downloadScene(scene), /cache directory/);
    assert.deepEqual(await fs.readdir(target), []);
  });

  test('a failed file cancels its siblings and leaves the previous cache alone', async function () {
    this.timeout(5000);
    const dir = join(root, 'datasets', 'middlebury', 'Playroom-perfect');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(join(dir, 'calib.txt'), 'preserve');
    const stopped: string[] = [];
    const fail: Download = async (url, to, signal) => {
      if (url.endsWith('/im0.png')) {
        throw new Error('test download failed');
      }
      await fs.writeFile(to, 'incomplete file');
      if (!signal.aborted) {
        await new Promise<void>(resolve =>
          signal.addEventListener('abort', () => resolve(), { once: true })
        );
      }
      stopped.push(basename(to));
      signal.throwIfAborted();
    };
    const provider = new MiddleburyProvider(context, fail);
    const scene = (await provider.getScenes()).find(s => s.name === 'Playroom-perfect')!;
    await assert.rejects(provider.downloadScene(scene), /test download failed/);
    assert.deepEqual(stopped.sort(), ['calib.txt', 'disp0.pfm']);
    assert.deepEqual(await fs.readdir(dir), ['calib.txt']);
    assert.equal(await fs.readFile(join(dir, 'calib.txt'), 'utf8'), 'preserve');
    assert.deepEqual(await fs.readdir(join(root, 'datasets', 'middlebury')), ['Playroom-perfect']);
  });

  test('cancelling while unpacking stops the archive worker', async function () {
    this.timeout(5000);
    const archive = join(root, 'example.7z');
    await fs.writeFile(archive, Buffer.from(images, 'base64'));
    const stop = new AbortController();
    const run = unpackArchive(archive, root, stop.signal);
    stop.abort();
    await assert.rejects(run, { name: 'AbortError' });
  });

  test('clearing cached downloads keeps other data and refuses a redirected root', async () => {
    const datasets = join(root, 'datasets');
    for (const dir of ['eth3d', 'middlebury', 'other']) {
      await fs.mkdir(join(datasets, dir), { recursive: true });
      await fs.writeFile(join(datasets, dir, 'file'), 'content');
    }
    await clearDatasetCache(root);
    assert.deepEqual(await fs.readdir(datasets), ['other']);
    await fs.rename(datasets, join(root, 'saved'));
    await fs.symlink(join(root, 'saved'), datasets, 'junction');
    await assert.rejects(clearDatasetCache(root), /directory/);
    assert.equal(await fs.readFile(join(root, 'saved', 'other', 'file'), 'utf8'), 'content');
  });
});
