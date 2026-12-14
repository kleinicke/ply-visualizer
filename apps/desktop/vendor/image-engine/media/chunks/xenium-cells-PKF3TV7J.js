import { a as p, b as y } from './chunk-2MVLLTBA.js';
import './chunk-LPBIDKCP.js';
import { c as M } from './chunk-UTTAERNS.js';
import { a as x, c as v } from './chunk-A2Z2DIRV.js';
import './chunk-KINXML5M.js';
import './chunk-7IQSHGC6.js';
import './chunk-FNCECGTO.js';
import './chunk-AMCIKVG7.js';
function E(n) {
  return v(n, 0).map(e => ({
    index: e.index,
    width: e.width,
    height: e.height,
    reduction: Math.max(1, e.reduction),
    blockWidth: e.blockWidth,
    blockHeight: e.blockHeight,
  }));
}
function C(n, e, r) {
  if (r === 1 && e === 16) {
    let t = new Uint16Array(n.length);
    for (let o = 0; o < n.length; o++) t[o] = n[o];
    return t;
  }
  if (r === 1 && e === 8) {
    let t = new Uint8Array(n.length);
    for (let o = 0; o < n.length; o++) t[o] = n[o];
    return t;
  }
  return n;
}
async function R() {
  let n = globalThis.__tiffVisualizerVendorAssets?.workers?.['xeniumTileWorker.bundle.js'];
  if (!n) throw new Error('The tile decoder is not available in this page.');
  let e = await fetch(n);
  if (!e.ok) throw new Error(`Could not load the tile decoder (HTTP ${e.status}).`);
  let r = URL.createObjectURL(new Blob([await e.text()], { type: 'text/javascript' })),
    t = new Worker(r, { type: 'module' });
  return (setTimeout(() => URL.revokeObjectURL(r), 3e4), t);
}
var b = class n {
  constructor(e, r, t, o) {
    this.waiting = new Map();
    this.queue = [];
    this.nextId = 1;
    this.busy = !1;
    this.disposed = !1;
    ((this.worker = e),
      (this.levels = r),
      (this.description = t),
      (this.linkedLevels = o),
      (e.onmessage = s => this.settle(s.data)),
      (e.onerror = s => this.failAll(new Error(s.message || 'The tile decoder stopped.'))));
  }
  static async open(e, r, t) {
    let o = await fetch(e, { signal: t });
    if (!o.ok) throw new Error(`Could not read ${e.split('/').pop()} (HTTP ${o.status}).`);
    return n.fromBytes(await o.arrayBuffer(), r);
  }
  static async fromBytes(e, r) {
    let t = await R(),
      o = (s, i = []) =>
        new Promise((a, u) => {
          let l = Math.random(),
            c = d => {
              d.data?.id === l &&
                (t.removeEventListener('message', c),
                d.data.ok ? a(d.data) : u(new Error(String(d.data.error || 'Decoder failed'))));
            };
          (t.addEventListener('message', c), t.postMessage({ id: l, ...s }, i));
        });
    try {
      await o({ type: 'init', module: r });
      let s = await o({ type: 'open', bytes: e }, [e]),
        i = E(x(s.directory));
      if (i.length === 0) throw new Error('The file has no readable image.');
      return new n(t, i, s.description, Number(s.linkedLevels) || 0);
    } catch (s) {
      throw (t.terminate(), s);
    }
  }
  readRegion(e, r, t) {
    let o = this.levels[e];
    return o
      ? new Promise((s, i) => {
          let a = () => i(new DOMException('Region read cancelled', 'AbortError')),
            u = {
              signal: t,
              cancel: a,
              run: async () => {
                if (t?.aborted) return a();
                try {
                  let l = await this.request({ type: 'region', page: o.index, ...r });
                  s({
                    width: l.width,
                    height: l.height,
                    data: C(l.data, l.bitsPerSample, l.sampleFormat),
                  });
                } catch (l) {
                  i(l);
                }
              },
            };
          (this.queue.push(u), this.pump());
        })
      : Promise.reject(new Error(`No level ${e}`));
  }
  async pump() {
    if (!this.busy) {
      this.busy = !0;
      try {
        for (; this.queue.length && !this.disposed;) {
          let e = this.queue.shift();
          if (e.signal?.aborted) {
            e.cancel();
            continue;
          }
          await e.run();
        }
      } finally {
        this.busy = !1;
      }
    }
  }
  request(e) {
    return new Promise((r, t) => {
      let o = this.nextId++;
      (this.waiting.set(o, { resolve: r, reject: t }), this.worker.postMessage({ id: o, ...e }));
    });
  }
  settle(e) {
    let r = this.waiting.get(e?.id);
    r &&
      (this.waiting.delete(e.id),
      e.ok ? r.resolve(e) : r.reject(new Error(String(e.error || 'Decoder failed'))));
  }
  failAll(e) {
    for (let r of this.waiting.values()) r.reject(e);
    this.waiting.clear();
  }
  dispose() {
    this.disposed = !0;
    for (let e of this.queue.splice(0)) e.cancel();
    (this.failAll(new Error('Closed')), this.worker.terminate());
  }
};
var T = 15e7,
  U = 8e6;
async function P(n) {
  let e = await b.fromBytes(n, await M());
  try {
    let { width: r, height: t } = e.levels[0];
    if (r * t > T)
      throw new Error(
        `The mask is ${r} \xD7 ${t} pixels; masks over ${(T / 1e6).toFixed(0)} megapixels are not supported.`
      );
    let o = Math.max(1, Math.floor(U / r)),
      s = null;
    for (let i = 0; i < t; i += o) {
      let a = await e.readRegion(0, { x: 0, y: i, width: r, height: Math.min(o, t - i) });
      if (a.data.length !== a.width * a.height)
        throw new Error('The image has more than one value per pixel, so it is not a label mask.');
      if (
        (s ??
          (s =
            a.data instanceof Uint8Array
              ? new Uint8Array(r * t)
              : a.data instanceof Uint16Array
                ? new Uint16Array(r * t)
                : new Uint32Array(r * t)),
        a.data instanceof Float32Array)
      ) {
        let u = s;
        for (let l = 0; l < a.data.length; l++) {
          let c = a.data[l];
          if (!Number.isFinite(c))
            throw new Error(
              'The mask contains non-finite values. Labels must be whole numbers, with 0 for background.'
            );
          if (c >= 2 ** 24)
            throw new Error(
              'Mask labels must be below 16,777,216 with this decoder. Relabel the mask and its matching table with smaller IDs before importing.'
            );
          if (!(c > 0)) {
            if (c < 0)
              throw new Error(
                'The image has negative values, so it is not a label mask (whole numbers, 0 for background).'
              );
            continue;
          }
          if (c !== Math.floor(c) || c > 4294967295)
            throw new Error(
              'The image has fractional values, so it is not a label mask (whole numbers, 0 for background).'
            );
          u[i * r + l] = c;
        }
      } else s.set(a.data, i * r);
    }
    if (!s) throw new Error('The image has no pixels.');
    return { data: s, width: r, height: t };
  } finally {
    e.dispose();
  }
}
async function k() {
  let n = globalThis.__tiffVisualizerVendorAssets?.workers?.['xeniumCellsWorker.bundle.js'];
  if (!n) throw new Error('The cell loader is not available in this build.');
  let e = await fetch(n);
  if (!e.ok) throw new Error(`Could not load the cell loader (${e.status}).`);
  let r = URL.createObjectURL(new Blob([await e.text()], { type: 'text/javascript' })),
    t = new Worker(r, { type: 'module' });
  return (URL.revokeObjectURL(r), t);
}
async function _() {
  let n = globalThis.__tiffVisualizerVendorAssets?.workers?.['xeniumCellsWorker.bundle.js'];
  if (!n) throw new Error('The cell loader is not available in this build.');
  let e = await fetch(n);
  if (!e.ok) throw new Error(`Could not load the cell loader (${e.status}).`);
  let r = URL.createObjectURL(new Blob([await e.text()], { type: 'text/javascript' }));
  return { worker: new Worker(r, { type: 'module' }), url: r };
}
function B() {
  let n = globalThis.__tiffVisualizerDecoderWorkers;
  if (typeof n == 'number' && Number.isFinite(n)) return Math.max(0, Math.min(32, Math.floor(n)));
  let e = typeof navigator > 'u' ? 0 : navigator.hardwareConcurrency || 0,
    r = Math.min(8, e - 2);
  return r >= 2 ? r : 0;
}
async function g() {
  let n = globalThis.__tiffVisualizerVendorAssets?.transcriptsWasm;
  if (!n || globalThis.__tiffVisualizerNativeDecoder === !1) return null;
  try {
    let e = await fetch(n);
    return e.ok ? await WebAssembly.compile(await e.arrayBuffer()) : null;
  } catch {
    return null;
  }
}
async function f(n, e) {
  let r = await fetch(n, { signal: e });
  if (!r.ok)
    throw new Error(`Could not read ${decodeURIComponent(n.split('/').pop() ?? n)} (${r.status})`);
  return r.arrayBuffer();
}
async function J(n, e, r) {
  let [t, o, s, i] = await Promise.all([
      f(n.cells, r),
      f(n.cellBoundaries, r),
      n.nucleusBoundaries ? f(n.nucleusBoundaries, r).catch(() => {}) : Promise.resolve(void 0),
      g(),
    ]),
    a = await k();
  try {
    return await new Promise((u, l) => {
      let c = () => l(new Error('Cancelled'));
      if (r?.aborted) {
        c();
        return;
      }
      (r?.addEventListener('abort', c, { once: !0 }),
        (a.onerror = m => l(new Error(m.message || 'The cell loader failed.'))),
        (a.onmessage = m => {
          let h = m.data;
          if (!h?.ok) {
            l(new Error(String(h?.error ?? 'The cells could not be read.')));
            return;
          }
          let w = new Map();
          (h.table.ids.forEach((S, L) => w.set(S, L)),
            u({ table: { ...h.table, rowOfId: w }, cells: h.cells, nuclei: h.nuclei }));
        }));
      let d = [t, o, ...(s ? [s] : [])];
      a.postMessage(
        {
          id: 1,
          type: 'load',
          cells: t,
          cellBoundaries: o,
          nucleusBoundaries: s,
          pixelSizeUm: e,
          wasm: i,
        },
        d
      );
    });
  } finally {
    a.terminate();
  }
}
var W = 0.8,
  j = n => /\.tiff?$/i.test(n ?? '');
async function F(n, e, r) {
  if (n.kind === 'table')
    throw new Error(
      'A mask image gives outlines, not a table of measurements. Add it as a cell set.'
    );
  let [t, o] = await Promise.all([
    Promise.resolve(n.bytes?.slice(0) ?? (n.src ? f(n.src) : null)),
    g(),
  ]);
  if (!t) throw new Error('There is nothing to read.');
  let s = await P(t),
    i = r.maskScale?.(s.width, s.height) ?? 1,
    a = await k();
  try {
    return await new Promise((u, l) => {
      ((a.onerror = c => l(new Error(c.message || 'The cell loader failed.'))),
        (a.onmessage = c => {
          let d = c.data;
          if (!d?.ok) {
            l(new Error(String(d?.error ?? 'The mask could not be read.')));
            return;
          }
          let m = new Map();
          (d.table.ids.forEach((h, w) => m.set(h, w)),
            u({ kind: 'boundaries', table: { ...d.table, rowOfId: m }, cells: d.cells }));
        }),
        a.postMessage(
          {
            id: 1,
            type: 'mask',
            data: s.data.buffer,
            bytes: s.data.BYTES_PER_ELEMENT,
            width: s.width,
            height: s.height,
            scale: i,
            pixelSizeUm: e,
            epsilon: W,
            wasm: o,
          },
          [s.data.buffer]
        ));
    });
  } finally {
    a.terminate();
  }
}
async function K(n, e, r = {}) {
  if (j(n.name)) return F(n, e, r);
  let [t, o] = await Promise.all([
    Promise.resolve(n.bytes?.slice(0) ?? (n.src ? f(n.src) : null)),
    g(),
  ]);
  if (!t) throw new Error('There is nothing to read.');
  let s = await k();
  try {
    return await new Promise((i, a) => {
      ((s.onerror = u => a(new Error(u.message || 'The cell loader failed.'))),
        (s.onmessage = u => {
          let l = u.data;
          if (!l?.ok) {
            a(new Error(String(l?.error ?? 'The file could not be read.')));
            return;
          }
          let c = new Map();
          l.table.ids.forEach((m, h) => c.set(m, h));
          let d = { ...l.table, rowOfId: c };
          i(
            l.kind === 'boundaries'
              ? { kind: 'boundaries', table: d, cells: l.cells }
              : { kind: 'table', table: d }
          );
        }),
        s.postMessage(
          {
            id: 1,
            type: 'source',
            buffer: t,
            kind: n.kind,
            pixelSizeUm: e,
            wasm: o,
            idColumns: r.idColumns ?? [],
          },
          [t]
        ));
    });
  } finally {
    s.terminate();
  }
}
var A = class {
  constructor(e, r) {
    this.src = e;
    this.pixelSizeUm = r;
    this.worker = null;
    this.workerUrl = null;
    this.queue = Promise.resolve();
    this.whole = null;
    this.ranged = !0;
    this.waiting = new Map();
    this.counter = 0;
  }
  async slice(e, r) {
    if (this.ranged)
      try {
        let { bytes: t } = await y(this.src, e, r - e);
        return t.buffer.slice(t.byteOffset, t.byteOffset + t.byteLength);
      } catch (t) {
        if (!(t instanceof p)) throw t;
        this.ranged = !1;
      }
    return (this.whole ?? (this.whole = f(this.src)), (await this.whole).slice(e, r));
  }
  async size() {
    try {
      return (await y(this.src, 0, 1)).total;
    } catch (e) {
      if (!(e instanceof p)) throw e;
      return (
        (this.ranged = !1),
        this.whole ?? (this.whole = f(this.src)),
        (await this.whole).byteLength
      );
    }
  }
  async start() {
    if (this.worker) return this.worker;
    let { worker: e, url: r } = await _();
    return (
      (this.workerUrl = r),
      (e.onerror = t => this.fail(new Error(t.message || 'The transcript loader failed.'))),
      (e.onmessage = t => {
        let o = t.data;
        if (o?.type === 'range') {
          this.slice(o.start, o.end).then(
            i => e.postMessage({ type: 'rangeData', rid: o.rid, buffer: i }, [i]),
            i =>
              e.postMessage({
                type: 'rangeData',
                rid: o.rid,
                error: i instanceof Error ? i.message : String(i),
              })
          );
          return;
        }
        let s = this.waiting.get(o?.id);
        if (s) {
          if (o.type === 'progress') {
            s.progress?.(o.done, o.total);
            return;
          }
          (this.waiting.delete(o.id),
            o.ok
              ? s.resolve(o)
              : s.reject(new Error(String(o.error ?? 'The transcripts could not be read.'))));
        }
      }),
      (this.worker = e),
      e
    );
  }
  fail(e) {
    for (let r of this.waiting.values()) r.reject(e);
    this.waiting.clear();
  }
  request(e, r) {
    let t = async () => {
        let s = await this.start();
        return new Promise((i, a) => {
          let u = ++this.counter;
          (this.waiting.set(u, { resolve: i, reject: a, progress: r }),
            s.postMessage({ ...e, id: u }));
        });
      },
      o = this.queue.then(t, t);
    return ((this.queue = o.catch(() => {})), o);
  }
  async open(e) {
    await this.start();
    let [r, t] = await Promise.all([this.size(), g()]);
    return (
      await this.request(
        {
          type: 'txOpen',
          size: r,
          pixelSizeUm: this.pixelSizeUm,
          workerUrl: this.workerUrl,
          poolSize: B(),
          wasm: t,
        },
        e
      )
    ).index;
  }
  async genes(e, r) {
    return new Map((await this.request({ type: 'txGenes', names: e }, r)).genes);
  }
  dispose() {
    (this.worker?.terminate(),
      (this.worker = null),
      this.workerUrl && (URL.revokeObjectURL(this.workerUrl), (this.workerUrl = null)),
      this.fail(new Error('Closed')));
  }
};
export { A as TranscriptSource, j as isMaskFile, K as loadCellSource, J as loadXeniumCells };
