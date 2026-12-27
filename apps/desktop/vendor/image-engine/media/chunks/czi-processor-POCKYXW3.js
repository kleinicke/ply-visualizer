import { a as L } from './chunk-W2QJZCBG.js';
import './chunk-MHVHS6X2.js';
import './chunk-6BF5LBXS.js';
import { b as _ } from './chunk-2MVLLTBA.js';
import './chunk-LPBIDKCP.js';
import './chunk-KEGJ7EXG.js';
import './chunk-HFSYDZK7.js';
import './chunk-QX43L5RX.js';
import { j as M, v, x as E } from './chunk-MFXQO4YT.js';
import './chunk-QXUMA2UH.js';
import './chunk-KINXML5M.js';
import './chunk-7IQSHGC6.js';
import './chunk-QCRRPQ6Z.js';
import './chunk-3IZB25PJ.js';
import { n as P } from './chunk-DUX7MWMV.js';
import './chunk-MUAYKGCU.js';
import './chunk-FNCECGTO.js';
import './chunk-7YTLNMHE.js';
import './chunk-AMCIKVG7.js';
var k = 512,
  N = 256 * 1024,
  F = 4 * 1024 * 1024,
  O = 6;
function B(f) {
  if (f.length < 32) return f.length;
  let o = Number(new DataView(f.buffer, f.byteOffset, f.byteLength).getBigInt64(24, !0));
  return 32 + Math.max(0, o);
}
var R = class f {
  constructor(o, i, t, e, r, n) {
    this._layouts = new Map();
    this.bytesRead = 0;
    ((this.src = o),
      (this.size = i),
      (this.directory = t),
      (this.metadata = e),
      (this.boundaries = r),
      (this._worker = n));
  }
  static async open(o, i, t) {
    try {
      let e = i?.whenBooting?.();
      if ((e && (await e), !i?.canDecode('czi-layout'))) return null;
      let { bytes: r, total: n } = await _(o, 0, k, t);
      if (!(n > 0) || r.length < 112) return null;
      let a = new DataView(r.buffer, r.byteOffset, r.byteLength);
      if (new TextDecoder().decode(r.subarray(0, 10)) !== 'ZISRAWFILE' || a.getInt32(80, !0) !== 0)
        return null;
      let s = Number(a.getBigInt64(84, !0)),
        m = Number(a.getBigInt64(92, !0)),
        b = Number(a.getBigInt64(104, !0));
      if (!(s > 0 && s < n)) return null;
      let d = r.length,
        y = async g => {
          let c = (await _(o, g, Math.min(N, n - g), t)).bytes;
          d += c.length;
          let p = Math.min(B(c), n - g);
          if (p <= c.length) return c.subarray(0, p);
          let x = (await _(o, g + c.length, p - c.length, t)).bytes;
          d += x.length;
          let C = new Uint8Array(p);
          return (C.set(c), C.set(x, c.length), C);
        },
        [u, w] = await Promise.all([
          y(s),
          m > 0 && m < n ? y(m) : Promise.resolve(new Uint8Array(0)),
        ]),
        h = g => g.slice().buffer,
        l = new f(
          o,
          n,
          h(u),
          h(w),
          [s, m, b].filter(g => g > 0),
          i
        );
      return ((l.bytesRead = d), l);
    } catch (e) {
      if (t?.aborted) throw e;
      return null;
    }
  }
  async _request(o, i, t) {
    let e = await this._worker.decode(o, i, {
      ...t,
      key: this.src,
      directory: this.directory,
      metadata: this.metadata,
    });
    if (!e?.ok) throw new Error(String(e?.error || `CZI ${o} failed`));
    return e.result;
  }
  async layout(o) {
    let i = JSON.stringify(o || {}),
      t = this._layouts.get(i);
    if (t) return t;
    let e = await this._request('czi-layout', new ArrayBuffer(0), { indices: o });
    return (this._layouts.set(i, e), e);
  }
  async region(o, i) {
    let t = await this.layout(o.indices),
      e = {
        indices: o.indices,
        factor: Math.max(1, Math.round(o.factor)),
        ...(o.rect ? { rect: o.rect } : {}),
        fileSize: this.size,
        boundaries: this.boundaries,
        codec: t.needsJpegXr,
      },
      r = await this._request('czi-plan', new ArrayBuffer(0), e);
    if (i?.aborted) throw new DOMException('Load superseded', 'AbortError');
    let n = r.ranges,
      a = new Array(n.length),
      s = 0,
      m = async () => {
        for (; s < n.length;) {
          let h = s++,
            [l, g] = n[h],
            c = (await _(this.src, l, Math.min(g, F), i)).bytes,
            p = Math.min(B(c), g),
            x = c.subarray(0, Math.min(p, c.length));
          if (p > c.length) {
            let C = (await _(this.src, l + c.length, p - c.length, i)).bytes,
              A = new Uint8Array(p);
            (A.set(c), A.set(C, c.length), (x = A));
          }
          a[h] = x;
        }
      };
    if ((await Promise.all(Array.from({ length: Math.min(O, n.length) }, m)), i?.aborted))
      throw new DOMException('Load superseded', 'AbortError');
    let b = a.reduce((h, l) => h + l.length, 0);
    if (((this.bytesRead += b), o.parallel && a.length > 1)) {
      let h = (g, c) => Math.min(Math.max(0, Math.floor(g)), c),
        l = await P({
          directory: this.directory,
          options: { indices: o.indices, fileSize: this.size, boundaries: this.boundaries },
          codec: t.needsJpegXr,
          region: { x: h(o.rect?.x ?? 0, t.width), y: h(o.rect?.y ?? 0, t.height) },
          factor: e.factor,
          width: r.width,
          height: r.height,
          tiles: a.map((g, c) => ({ position: n[c][0], bytes: g, rect: r.rects[c] })),
        });
      if (i?.aborted) throw new DOMException('Load superseded', 'AbortError');
      if (l)
        return {
          width: r.width,
          height: r.height,
          channels: l.channels,
          data: l.data,
          sourceFactor: r.sourceFactor,
          workers: l.workers,
        };
    }
    let d = new Uint8Array(b),
      y = new Uint32Array(a.length),
      u = 0;
    a.forEach((h, l) => {
      ((y[l] = u), d.set(h, u), (u += h.length));
    });
    let w = await this._request('czi-region', d.buffer, { ...e, offsets: Array.from(y) });
    return ((w.sourceFactor = r.sourceFactor), w);
  }
};
var T = 5e7,
  I = 8e6,
  D = 96 * 1024 * 1024,
  S = 256,
  z = class extends L {
    constructor() {
      super(...arguments);
      this._source = null;
      this._sourceTried = '';
      this._indices = {};
      this._layout = null;
      this._regionCache = new Map();
      this._regionCacheBytes = 0;
      this._sceneGeneration = 0;
      this.pageDirectory = [];
      this.pageIndex = 0;
      this.isRemoteSource = !1;
      this.isProgressiveRemoteBase = !1;
      this.hasGeneratedPreview = !1;
      this._lastStatistics = null;
    }
    get isScene() {
      return this.pageDirectory.length > 1;
    }
    resetForNewFile() {
      (super.resetForNewFile(), this._clearScene());
    }
    _clearScene() {
      ((this.pageDirectory = []),
        (this.pageIndex = 0),
        (this._lastStatistics = null),
        this._regionCache.clear(),
        (this._regionCacheBytes = 0),
        this._sceneGeneration++);
    }
    async load(i, t = {}) {
      let e = this.loadSignal;
      this._sourceTried !== i &&
        ((this._sourceTried = i), (this._source = await R.open(i, this.decodeWorker, e)));
      let r = this._source;
      if (e?.aborted) throw new DOMException('Load superseded', 'AbortError');
      if (!r) return (this._clearScene(), super.load(i, t));
      try {
        return await this._loadCziRanged(r, t);
      } catch (n) {
        if (e?.aborted || (n instanceof DOMException && n.name === 'AbortError')) throw n;
        return (
          console.warn('[CZI] ranged read failed, reading the file whole:', n),
          (this._source = null),
          this._clearScene(),
          super.load(i, t)
        );
      }
    }
    async _loadCziRanged(i, t) {
      let e = this.loadSignal,
        r = { ...(t.indices || {}) },
        n = performance.now(),
        a = await i.layout(r),
        s = JSON.parse(a.metadataJson || '{}'),
        m = a.factors?.length ? a.factors : [1],
        d = a.width * a.height > T ? U(a.width, a.height, m) : [1],
        y = d.find(h => (a.width / h) * (a.height / h) <= I) ?? d[d.length - 1],
        u = await i.region({ indices: r, factor: y }, e);
      if (e?.aborted) throw new DOMException('Load superseded', 'AbortError');
      (M.detail('czi-ranged-read+decode', performance.now() - n),
        M.note(
          'czi-ranged-bytes',
          `${(i.bytesRead / 1048576).toFixed(1)}MB of ${(i.size / 1048576).toFixed(0)}MB`
        ),
        this._clearScene(),
        (this._indices = r),
        (this._layout = a),
        (this._workerCachedSource = ''),
        d.length > 1 &&
          ((this.pageDirectory = d.map((h, l) => ({
            index: l,
            width: Math.ceil(a.width / h),
            height: Math.ceil(a.height / h),
            samplesPerPixel: a.channels,
            subfileType: l === 0 ? 0 : 1,
            kind: l === 0 ? 'image' : 'overview',
            parent: l === 0 ? null : 0,
            reduction: h,
            subIfdCount: 0,
            blockWidth: 512,
            blockHeight: 512,
          }))),
          (this.pageIndex = d.indexOf(y)),
          (s.pyramidLevels = d.length),
          (s.displayedLevelReduction = y)),
        (u.metadata = { ...s, ...(u.metadata || {}) }));
      let w = this._adoptDecoded(u, { width: a.width, height: a.height });
      return (
        this.isScene &&
          ((this._lastStatistics = this._decodedStats ? { ...this._decodedStats } : null),
          this._cacheRegion(this.pageIndex, 0, 0, u.width, u.height, u.channels, u.data)),
        w
      );
    }
    _cacheRegion(i, t, e, r, n, a, s) {
      let m = s.byteLength;
      if (!(m > 0) || m > D) return;
      let b = `${i}:${t}:${e}:${r}:${n}`,
        d = this._regionCache.get(b);
      for (
        d && (this._regionCacheBytes -= d.bytes),
          this._regionCache.delete(b),
          this._regionCache.set(b, {
            level: i,
            x: t,
            y: e,
            width: r,
            height: n,
            channels: a,
            data: s,
            bytes: m,
          }),
          this._regionCacheBytes += m;
        this._regionCacheBytes > D;
      ) {
        let y = [...this._regionCache.entries()].find(([, u]) => u.level !== this.pageIndex);
        if (!y) break;
        (this._regionCache.delete(y[0]), (this._regionCacheBytes -= y[1].bytes));
      }
    }
    _formatSamples(i) {
      let t = this.numericDomain.sampleFormat !== 3;
      return i.map(e => (Number.isNaN(e) ? 'NaN' : t ? String(e) : e.toPrecision(4))).join(' ');
    }
    _readCached(i, t, e) {
      for (let [r, n] of this._regionCache) {
        if (n.level !== i || t < n.x || e < n.y || t >= n.x + n.width || e >= n.y + n.height)
          continue;
        (this._regionCache.delete(r), this._regionCache.set(r, n));
        let a = ((e - n.y) * n.width + (t - n.x)) * n.channels;
        return this._formatSamples(Array.from(n.data.subarray(a, a + n.channels)));
      }
      return null;
    }
    readCachedScenePixel(i, t) {
      for (let e of this.pageDirectory) {
        let r = Math.max(1, e.reduction),
          n = this._readCached(e.index, Math.floor(i / r), Math.floor(t / r));
        if (n !== null) return { value: n, exact: r === 1 };
      }
      return null;
    }
    async readFullResolutionPixel(i, t) {
      let e = Math.floor(i),
        r = Math.floor(t),
        n = this._readCached(0, e, r);
      if (n !== null) return n;
      let a = this.pageDirectory[0];
      if (!a || e < 0 || r < 0 || e >= a.width || r >= a.height) return null;
      let s = { x: Math.floor(e / S) * S, y: Math.floor(r / S) * S, width: 0, height: 0 };
      return (
        (s.width = Math.min(S, a.width - s.x)),
        (s.height = Math.min(S, a.height - s.y)),
        (await this._decodeLevelRegion(0, s)) ? this._readCached(0, e, r) : null
      );
    }
    async readStoredPixel(i, t) {
      let e = this.pageDirectory[this.pageIndex]?.reduction ?? 1;
      return this.isScene ? this.readFullResolutionPixel(i * e, t * e) : null;
    }
    async _decodeLevelRegion(i, t, e) {
      let r = this.pageDirectory[i];
      if (!this._source || !r) return null;
      let n = this._sceneGeneration,
        a = Math.max(1, r.reduction),
        s = await this._source.region(
          {
            indices: this._indices,
            factor: a,
            rect: { x: t.x * a, y: t.y * a, width: t.width * a, height: t.height * a },
            parallel: !0,
          },
          e
        );
      return n !== this._sceneGeneration || e?.aborted || !s?.data?.length
        ? null
        : (this._cacheRegion(i, t.x, t.y, s.width, s.height, s.channels, s.data), s);
    }
    async renderRegion(i, t, e) {
      try {
        let r = await this._decodeLevelRegion(i, t, e);
        if (!r || e?.aborted) return null;
        let n = this.settingsManager.settings,
          a = this._cachedStats || this._decodedStats || this._lastStatistics || void 0;
        return E.render(
          r.data,
          r.width,
          r.height,
          r.channels,
          !0,
          v.needsStats(n) && a ? a : a || { min: 0, max: 1 },
          n,
          {
            nanColor: this._getNanColor(n),
            typeMin: this.numericDomain.typeMin,
            typeMax: this.numericDomain.typeMax,
          }
        );
      } catch (r) {
        return (e?.aborted || console.warn('[CZI] region decode failed:', r), null);
      }
    }
    async renderRegionCanvas(i, t, e) {
      return this.renderRegion(i, t, e);
    }
  };
function U(f, o, i) {
  let t = [...new Set([1, ...i])].sort((r, n) => r - n),
    e = t[t.length - 1];
  for (; (f / e) * (o / e) > I;) ((e *= 2), t.push(e));
  return t;
}
export { z as CziProcessor };
