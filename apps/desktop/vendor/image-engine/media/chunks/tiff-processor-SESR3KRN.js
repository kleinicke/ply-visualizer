import { a as Ct } from './chunk-QX43L5RX.js';
import {
  a as He,
  c as Ye,
  d as Ze,
  f as ue,
  g as gt,
  i as ye,
  j as pt,
  k as bt,
  l as wt,
  m as yt,
} from './chunk-FXPIIU2Y.js';
import {
  C as ht,
  D as mt,
  E as We,
  H as Le,
  a as Xe,
  f as qe,
  h as Fe,
  i as Qe,
  j as R,
  o as at,
  s as it,
  t as be,
  u as we,
  v as ve,
  x as Be,
} from './chunk-MFXQO4YT.js';
import './chunk-QXUMA2UH.js';
import { a as me, c as Ve, d as Ke, i as xe, j as Je } from './chunk-A2Z2DIRV.js';
import { a as Ie, c as ct, d as ft, f as ke, g as Ne, h as dt } from './chunk-KINXML5M.js';
import './chunk-7IQSHGC6.js';
import {
  a as Ce,
  d as et,
  e as tt,
  f as ge,
  g as pe,
  h as Re,
  l as K,
  m as J,
  n as rt,
} from './chunk-QCRRPQ6Z.js';
import { s as ut } from './chunk-3IZB25PJ.js';
import {
  a as _t,
  b as _e,
  c as St,
  d as Tt,
  e as At,
  f as ie,
  g as Pt,
  j as Mt,
  k as Dt,
  l as xt,
  o as $e,
  q as Ft,
} from './chunk-DUX7MWMV.js';
import './chunk-MUAYKGCU.js';
import { a as nt, b as st, c as ot, e as lt } from './chunk-FNCECGTO.js';
import './chunk-7YTLNMHE.js';
import './chunk-AMCIKVG7.js';
async function Xt(M, e, t, r, s) {
  let { width: a, height: i, first: o, byteLength: n, bits: c } = t,
    l = 'strips' in t,
    f = l ? t.strips.rows : St(a),
    m = Math.ceil(i / f),
    d = Math.min(m, M.parallelReads ?? 1, l && t.compression !== 1 ? 2 : 4),
    p = C => (C === m ? n : l ? t.strips.starts[C] - o : C * f * ((a * c) / 8)),
    u = _e(c),
    b = new u(Math.ceil(a / r) * Math.ceil(i / r)),
    w = new AbortController(),
    _ = () => w.abort();
  (s?.throwIfAborted(), s?.addEventListener('abort', _, { once: !0 }));
  let S = 0,
    D = 0,
    F = 0,
    B = () => {
      S++ === 0 && (D = performance.now());
    },
    I = () => {
      --S === 0 && (F += performance.now() - D);
    };
  async function N(C) {
    let P = p(C.start),
      W = (await M.stream(o + P, p(C.end) - P, w.signal)).getReader(),
      A = () => {
        W.cancel().catch(() => {});
      };
    w.signal.addEventListener('abort', A, { once: !0 });
    let h = new Uint8Array(0),
      X = async (O, E, ee) => {
        if (O !== P) throw new Error('Noncontiguous TIFF band');
        ((P += E), w.signal.throwIfAborted());
        for (let k = 0; k < E;) {
          if (!h.length) {
            I();
            try {
              let z = await W.read();
              if ((w.signal.throwIfAborted(), z.done)) throw new Error('Short raw raster');
              h = z.value;
            } finally {
              B();
            }
          }
          let G = Math.min(h.length, E - k);
          (ee().set(h.subarray(0, G), k), (h = h.subarray(G)), (k += G));
        }
      };
    B();
    try {
      return (w.signal.throwIfAborted(), await At(e.preview_input(), t, r, X, C));
    } finally {
      (I(), w.signal.removeEventListener('abort', A), A());
    }
  }
  try {
    let C = await Promise.all(
      Array.from({ length: d }, (P, x) =>
        N({ start: Math.floor((x * m) / d), end: Math.floor(((x + 1) * m) / d), data: b })
      )
    );
    return {
      data: b,
      min: Math.min(...C.map(P => P.min)),
      max: Math.max(...C.map(P => P.max)),
      decodeMs: F,
    };
  } catch (C) {
    throw (_(), C);
  } finally {
    s?.removeEventListener('abort', _);
  }
}
async function Rt(M, e, t) {
  let r = M.size,
    s = Math.min(r, 1024 * 1024),
    a = await M.read(0, s, t);
  if (a.length !== s) throw new Error('Short TIFF header');
  let i = await nt(
    { bytes: a, total: r, received: a.length, error: null, whenAvailable: async () => {} },
    l => M.read(l, r - l, t)
  );
  if (!i?.singleImage) return null;
  let o = i.metadata(),
    n = e.tiff_preview_reduction(o);
  if (!n) return null;
  let c = e.tiff_float_strip_plan(o);
  try {
    let l = Tt(c, r, i);
    if (!l) return null;
    let { first: f, width: m, height: d, bits: p } = l,
      u = 'strips' in l ? l.strips : void 0,
      b = u?.tileWidth ? { starts: u.starts, width: u.tileWidth, length: u.rows } : void 0,
      w = !!u && !b,
      _ = e.tiff_preview_header(o);
    if (!_) return null;
    try {
      w && Dt();
      let S = performance.now(),
        D = await Xt(M, c, l, n, t),
        F = performance.now() - S;
      return {
        layout: {
          source: M,
          first: f,
          width: m,
          height: d,
          bits: p,
          tiles: b,
          compressed: w ? { head: o.slice().buffer, wasm: e } : void 0,
        },
        preview: xt(
          _,
          D.data,
          D.min,
          D.max,
          `wasm (file-backed ${w ? 'strip' : b ? 'tile' : 'raw'} preview)`,
          [{ name: w ? 'preview-strips' : b ? 'preview-tiles' : 'preview-raw', durationMs: F }]
        ),
        decodeMs: D.decodeMs,
      };
    } finally {
      _.free();
    }
  } finally {
    c?.free();
  }
}
async function vt(M, e, t) {
  let { source: r, first: s, bits: a } = M,
    { x: i, y: o, width: n, height: c } = e;
  if (
    ![i, o, n, c].every(Number.isSafeInteger) ||
    i < 0 ||
    o < 0 ||
    n < 1 ||
    c < 1 ||
    i + n > M.width ||
    o + c > M.height ||
    (M.tiles ? n * c : (c - 1) * M.width + n) > 8e6
  )
    return null;
  if (M.compressed) {
    let { head: _, wasm: S } = M.compressed;
    return ie(_, S, e, t, { size: r.size, read: (D, F) => r.read(D, F, t) });
  }
  let l = _e(a),
    f = l.BYTES_PER_ELEMENT;
  if (M.tiles) return Ht(M, M.tiles, e, t);
  let m = M.width * f,
    d = n * f,
    p = s + o * m + i * f,
    u = (c - 1) * m + d;
  if ((t?.throwIfAborted(), r.readRows && d <= 128 * 1024 && c <= 8192 && u >= 2 * d * c)) {
    let _ = await r.readRows(p, m, d, c, t);
    if ((t?.throwIfAborted(), _.byteLength !== d * c)) throw new Error('Short TIFF rows');
    return {
      width: n,
      height: c,
      data: new l(_),
      channels: 1,
      bitsPerSample: a,
      sampleFormat: a === 32 ? 3 : 1,
    };
  }
  let b = new l(n * c),
    w = new Uint8Array(b.buffer);
  if (u <= 4 * 1024 * 1024) {
    let _ = await r.read(p, u, t);
    if (_.length !== u) throw new Error('Short TIFF region');
    for (let S = 0; S < c; S++) w.set(_.subarray(S * m, S * m + d), S * d);
  } else {
    let _ = (await r.stream(p, u, t)).getReader(),
      S = 0;
    try {
      for (; S < u;) {
        t?.throwIfAborted();
        let { done: D, value: F } = await _.read();
        if (D) throw new Error('Short TIFF region');
        let B = S + F.length;
        for (let I = Math.floor(S / m); I * m < B; I++) {
          let N = Math.max(S, I * m),
            C = Math.min(B, I * m + d);
          N < C && w.set(F.subarray(N - S, C - S), I * d + N - I * m);
        }
        S = B;
      }
    } finally {
      _.cancel().catch(() => {});
    }
  }
  return (
    t?.throwIfAborted(),
    { width: n, height: c, data: b, channels: 1, bitsPerSample: a, sampleFormat: a === 32 ? 3 : 1 }
  );
}
async function Ht(M, e, t, r) {
  let { source: s, bits: a } = M,
    { x: i, y: o, width: n, height: c } = t,
    l = _e(a),
    f = l.BYTES_PER_ELEMENT,
    m = e.width * f,
    d = m * e.length,
    p = new l(n * c),
    u = new Uint8Array(p.buffer),
    b = [];
  for (let w = Math.floor(o / e.length); w * e.length < o + c; w++)
    for (let _ = Math.floor(i / e.width); _ * e.width < i + n; _++) {
      let S = Math.max(i, _ * e.width),
        D = Math.min(i + n, (_ + 1) * e.width),
        F = Math.max(o, w * e.length),
        B = Math.min(o + c, (w + 1) * e.length),
        I = (D - S) * f,
        N = e.starts[w] + _ * d + ((F - w * e.length) * e.width + S - _ * e.width) * f,
        C = (B - F - 1) * m + I;
      b.push(
        (async () => {
          let P = await s.read(N, C, r);
          if (P.length !== C) throw new Error('Short TIFF tile');
          for (let x = 0; x < B - F; x++)
            u.set(P.subarray(x * m, x * m + I), ((F - o + x) * n + S - i) * f);
        })()
      );
    }
  return (
    r?.throwIfAborted(),
    await Promise.all(b),
    r?.throwIfAborted(),
    { width: n, height: c, data: p, channels: 1, bitsPerSample: a, sampleFormat: a === 32 ? 3 : 1 }
  );
}
function Se(M) {
  return Array.isArray(M) ? M[0] : M;
}
function Y(M, e) {
  let t = Se(M);
  return t === 3 || t === 2 || e > 16;
}
function q(M, e) {
  return Se(M) === 2 ? -(2 ** (e - 1)) : 0;
}
function Q(M, e) {
  let t = Se(M);
  return t === 3 ? 1 : t === 2 ? Math.pow(2, e - 1) - 1 : Math.pow(2, e) - 1;
}
function ne(M, e) {
  let t = Se(M);
  return t === 3
    ? 'tiff-float'
    : t === 2
      ? 'tiff-int-signed'
      : e === 16
        ? 'tiff-uint16'
        : (e || 0) > 16
          ? 'tiff-int-wide'
          : 'tiff-int';
}
var Vt = 160 * 1024 * 1024;
function Bt(M, e) {
  return Y(M, e) ? Float32Array : e > 8 ? Uint16Array : Uint8Array;
}
function It(M, e, t, r) {
  if (r === 1) {
    let a = e[0];
    if (a instanceof M && a.length === t) return a;
    let i = new M(t);
    return (i.set(a), i);
  }
  let s = new M(t * r);
  for (let a = 0; a < t; a++) for (let i = 0; i < r; i++) s[a * r + i] = e[i][a];
  return s;
}
var kt = class {
  constructor(e, t) {
    this.displayRgbBands = null;
    this._regionWebglRenderer = new Le();
    this._regionGpuCanvas = null;
    this._scalarLayout = null;
    this._rawFileToken = null;
    this._fileStrips = null;
    this._remoteTiff = null;
    this._remoteTiffUrl = null;
    this._remoteDecodePool = null;
    this._regionSourceGeneration = 0;
    this._regionWorkerPrimed = !1;
    this._regionDecodeQueue = Promise.resolve();
    this._regionSampleCache = new Map();
    this._regionRenderKeys = new Map();
    this._regionSampleCacheBytes = 0;
    this._regionSampleCacheMaxBytes = Vt;
    this._lastWasmFailure = '';
    ((this.settingsManager = e),
      (this.vscode = t),
      (this.rawTiffData = null),
      (this._pendingRenderData = null),
      (this._isInitialLoad = !0),
      (this._lastImageData = null),
      (this._lastStatistics = null),
      (this._lastStatisticsRgb24Mode = !1),
      (this._lastRenderHistogram = null),
      (this._lastAllTags = []),
      (this._lastRenderUsedWebGL = !1),
      (this._gdalNodata = void 0),
      (this._extraSamplesAreAlpha = void 0),
      (this.displayBand = 0),
      (this.displayRgbBands = null),
      (this.pageDirectory = []),
      (this.gdalMetadata = null),
      (this._convertedFloatData = null),
      (this.loadSignal = void 0),
      (this.decodeWorker = null),
      (this._wasmProcessor = new rt()),
      (this._webglRenderer = new Le()),
      (this._wasmAvailable = !1),
      (this._wasmInitPromise = null),
      (this.pageIndex = 0),
      (this.pageCount = 1),
      (this._sourceBuffer = null),
      (this._sourceBufferSrc = null),
      (this.omeMetadata = null),
      (this.omeBinaryOnly = null),
      (this.omeXml = null),
      (this.geoReference = null));
  }
  captureDecoded() {
    let e = this.rawTiffData;
    if (!e?.image || !e.rasters) return null;
    let t = {
      rawTiffData: e,
      displayBand: this.displayBand,
      displayRgbBands: this.displayRgbBands,
      _lastStatistics: this._lastStatistics,
      _lastStatisticsRgb24Mode: this._lastStatisticsRgb24Mode,
      _convertedFloatData: this._convertedFloatData,
      pageIndex: this.pageIndex,
      pageCount: this.pageCount,
      pageDirectory: this.pageDirectory,
      geoReference: this.geoReference,
      gdalMetadata: this.gdalMetadata,
      _lastAllTags: this._lastAllTags,
      _gdalNodata: this._gdalNodata,
      _extraSamplesAreAlpha: this._extraSamplesAreAlpha,
      omeMetadata: this.omeMetadata,
      omeBinaryOnly: this.omeBinaryOnly,
      omeXml: this.omeXml,
      _scalarLayout: this._scalarLayout,
      _rawFileToken: this._rawFileToken,
      _fileStrips: this._fileStrips,
      _sourceBuffer: this._sourceBuffer,
      _sourceBufferSrc: this._sourceBufferSrc,
      _remoteTiff: this._remoteTiff,
      _remoteTiffUrl: this._remoteTiffUrl,
      _remoteDecodePool: this._remoteDecodePool,
    };
    return {
      width: e.image.getWidth(),
      height: e.image.getHeight(),
      restore: () => {
        (Object.assign(this, t),
          this._regionSourceGeneration++,
          (this._regionWorkerPrimed = !1),
          this._regionRenderKeys.clear(),
          this._regionSampleCache.clear(),
          (this._regionSampleCacheBytes = 0),
          (this._lastRenderHistogram = null),
          (this._lastRenderUsedWebGL = !1),
          (this._isInitialLoad = !0),
          (this._pendingRenderData = { image: e.image, rasters: e.rasters }));
      },
    };
  }
  resetForNewFile() {
    ((this._isInitialLoad = !0),
      (this._pendingRenderData = null),
      (this.rawTiffData = null),
      (this._lastStatistics = null),
      (this._convertedFloatData = null));
  }
  renderWithSettings(e = {}) {
    let t = this.rawTiffData;
    return t ? this.renderTiffWithSettings(t.image, t.rasters, e) : null;
  }
  get activeImage() {
    let e = this.rawTiffData?.ifd;
    return {
      typeMin: e && q(e.t339, e.t258),
      nodataValue: this._gdalNodata,
      stats: this._lastStatistics,
      histogram: this._lastRenderHistogram,
      planar: this.rawTiffData?.rasters?.length ? this.rawTiffData.rasters : void 0,
      page: this.rawTiffData?.ifd.pageIndex,
      pageCount: this.rawTiffData?.ifd.pageCount,
      raster: this.imageRaster(),
      readPixel: (t, r, s, a) => this.getColorAtPixel(t, r, s, a),
      pixelDisplay: 'tiff',
    };
  }
  imageRaster() {
    let e = this.rawTiffData;
    if (!e || !e.data || !e.ifd) return null;
    let t = e.ifd,
      r = Y(t.t339, t.t258),
      s = Q(t.t339, t.t258),
      a = Array.isArray(t.t339) ? t.t339[0] : t.t339,
      i = Array.isArray(t.t258) ? t.t258[0] : t.t258,
      o =
        a === 3
          ? i <= 16
            ? 'float16'
            : i <= 32
              ? 'float32'
              : 'float64'
          : `${a === 2 ? 'int' : 'uint'}${i <= 8 ? 8 : i <= 16 ? 16 : 32}`;
    return Xe(
      { data: e.data, width: t.width, height: t.height, channels: t.t277 },
      { isFloat: r, typeMax: s, sourceNumericType: o }
    );
  }
  get isRemoteSource() {
    return !!this._remoteTiff && !!this._remoteTiffUrl;
  }
  get isProgressiveRemoteBase() {
    return !!this.rawTiffData?.progressiveRemote;
  }
  _releaseSourceOfSingleImage() {
    this.pageCount === 1 &&
      this.pageDirectory.length <= 1 &&
      this.pageDirectory.every(t => t.reduction === 1 && !t.generated && t.subIfdCount === 0) &&
      !this.hasLocalFilePreview &&
      !this._remoteTiff &&
      (this._sourceBuffer = null);
  }
  get hasLocalFilePreview() {
    return !!this._rawFileToken || !!this._scalarLayout;
  }
  get hasGeneratedPreview() {
    return this.pageDirectory.some(e => e.generated === !0);
  }
  get selectableBandCount() {
    let e = this.rawTiffData?.ifd,
      t = Math.max(1, Number(e?.t277 || 1));
    if (t < 2) return 0;
    let r = Number(e?.t262),
      s = r === 0 || r === 1,
      a = !!this.gdalMetadata?.bands.some(i => i.sample > 0);
    return !s || this._extraSamplesAreAlpha === !0
      ? 0
      : this._extraSamplesAreAlpha === !1 || a
        ? t
        : 0;
  }
  setDisplayBand(e) {
    let t = this.selectableBandCount;
    if (t < 2 || !Number.isFinite(e)) return !1;
    let r = Math.min(t - 1, Math.max(0, Math.floor(e)));
    return r === this.displayBand && !this.displayRgbBands
      ? !1
      : ((this.displayRgbBands = null),
        (this.displayBand = r),
        (this._lastStatistics = null),
        (this._lastRenderHistogram = null),
        !0);
  }
  setDisplayRgbBands(e) {
    let t = this.selectableBandCount;
    return t < 2 ||
      e.some(r => !Number.isInteger(r) || r < 0 || r >= t) ||
      this.displayRgbBands?.every((r, s) => r === e[s])
      ? !1
      : ((this.displayRgbBands = [...e]),
        (this._lastStatistics = null),
        (this._lastRenderHistogram = null),
        !0);
  }
  _clearRegionSampleCache() {
    (this._regionRenderKeys.clear(),
      this._regionSampleCache.clear(),
      (this._regionSampleCacheBytes = 0));
  }
  _cacheRegionSamples(e, t, r, s) {
    let a = s?.data,
      i = Number(s?.width),
      o = Number(s?.height),
      n = Number(s?.channels);
    if (!(a instanceof Float32Array) || !(i > 0) || !(o > 0) || !(n > 0)) return;
    let c = Array.from(s?.sourceRasters || []),
      f = c.length === n && c.every(u => ArrayBuffer.isView(u)) ? c : void 0,
      m = f ? f.reduce((u, b) => u + b.byteLength, 0) : a.byteLength;
    if (!(m > 0) || m > this._regionSampleCacheMaxBytes) return;
    let d = `${e}:${t}:${r}:${i}:${o}`,
      p = this._regionSampleCache.get(d);
    for (
      p && (this._regionSampleCacheBytes -= p.bytes),
        this._regionSampleCache.delete(d),
        this._regionSampleCache.set(d, {
          pageIndex: e,
          x: t,
          y: r,
          width: i,
          height: o,
          channels: n,
          sampleFormat: Number(s.sampleFormat),
          bitsPerSample: Number(s.bitsPerSample),
          data: f ? void 0 : a,
          planes: f,
          bytes: m,
        }),
        this._regionSampleCacheBytes += m;
      this._regionSampleCacheBytes > this._regionSampleCacheMaxBytes;
    ) {
      let u =
        [...this._regionSampleCache.entries()].find(([, b]) => b.pageIndex !== this.pageIndex) ||
        this._regionSampleCache.entries().next().value;
      if (!u) break;
      (this._regionSampleCache.delete(u[0]), (this._regionSampleCacheBytes -= u[1].bytes));
    }
  }
  _retainedRenderRegion(e, t) {
    let r = this._regionRenderKeys.get(`${e}:${t.x}:${t.y}:${t.width}:${t.height}`),
      s = r === void 0 ? void 0 : this._regionSampleCache.get(r);
    return !s?.data || s.pageIndex !== e
      ? null
      : (this._regionSampleCache.delete(r),
        this._regionSampleCache.set(r, s),
        {
          width: s.width,
          height: s.height,
          channels: s.channels,
          sampleFormat: s.sampleFormat,
          bitsPerSample: s.bitsPerSample,
          data: s.data,
        });
  }
  _readCachedPagePixel(e, t, r) {
    if (!Number.isFinite(t) || !Number.isFinite(r)) return null;
    let s = Math.floor(t),
      a = Math.floor(r),
      i = null;
    for (let [m, d] of this._regionSampleCache)
      d.pageIndex !== e ||
        s < d.x ||
        a < d.y ||
        s >= d.x + d.width ||
        a >= d.y + d.height ||
        (i = { key: m, region: d });
    if (!i) return null;
    (this._regionSampleCache.delete(i.key), this._regionSampleCache.set(i.key, i.region));
    let o = s - i.region.x,
      c = (a - i.region.y) * i.region.width + o,
      l = [];
    for (let m = 0; m < i.region.channels; m++) {
      let d = i.region.planes
        ? i.region.planes[m]?.[c]
        : i.region.data?.[c * i.region.channels + m];
      l.push(Number(d));
    }
    let f = this._formatDeclaredSamples(l, i.region.sampleFormat, i.region.bitsPerSample);
    return f !== null
      ? f
      : l.map(m => (i.region.sampleFormat === 3 ? m.toPrecision(4) : String(m))).join(' ');
  }
  readCachedFullResolutionPixel(e, t) {
    let s = this.pageDirectory.find(a => a.index === this.pageIndex)?.parent ?? this.pageIndex;
    return this._readCachedPagePixel(s, e, t);
  }
  readCachedScenePixel(e, t) {
    let r = Ke(this.pageDirectory, this.pageIndex),
      s = Ve(this.pageDirectory, r);
    for (let o of s) {
      let n = Math.max(1, o.reduction),
        c = this._readCachedPagePixel(o.index, Math.floor(e / n), Math.floor(t / n));
      if (c !== null) return { value: c, exact: n === 1 };
    }
    let a = this.pageDirectory.find(o => o.index === this.pageIndex),
      i = this.rawTiffData?.data;
    if (a && i?.length) {
      let o = Math.max(1, a.reduction),
        n = Math.floor(e / o),
        c = Math.floor(t / o);
      if (n >= 0 && c >= 0 && n < a.width && c < a.height) {
        let l = this.getColorAtPixel(n, c, a.width, a.height);
        if (l) return { value: l, exact: o === 1 };
      }
    }
    return null;
  }
  _ensureLocalWasm() {
    return (
      this._wasmInitPromise ||
        (this._wasmInitPromise = this._wasmProcessor
          .init()
          .then(e => ((this._wasmAvailable = e), e))
          .catch(
            e => (
              console.warn('[TiffProcessor] WASM initialization failed:', e),
              (this._wasmAvailable = !1),
              !1
            )
          )),
      this._wasmInitPromise
    );
  }
  clamp(e, t, r) {
    return Math.min(Math.max(e, t), r);
  }
  _setOmeXml(e) {
    let t =
      e || this._lastAllTags.find(a => a.tag === 270 || a.name === 'ImageDescription')?.value || '';
    if (!t) return;
    this.omeBinaryOnly = yt(t);
    let r = pt(t);
    if (r) {
      ((this.omeXml = t), (this.omeMetadata = r));
      return;
    }
    let s = (a, i) => Number(this._lastAllTags.find(o => o.tag === a || o.name === i)?.value);
    this.omeMetadata =
      this.omeMetadata ||
      wt(t, s(256, 'ImageWidth'), s(257, 'ImageLength'), this.pageCount, bt(this._lastAllTags));
  }
  _getNanColor(e) {
    return qe(e);
  }
  _formatDeclaredSamples(e, t, r) {
    if (this._gdalNodata !== void 0 && e[0] === this._gdalNodata) return 'nodata';
    if (!Ze(this.gdalMetadata)) {
      let s = this.settingsManager.settings;
      if (e.length === 1 && s.normalizedFloatMode) {
        let l = t ?? this.rawTiffData?.ifd?.t339 ?? 1,
          f = r ?? this.rawTiffData?.ifd?.t258;
        if (f && (Array.isArray(l) ? l[0] : l) !== 3) {
          let m = q(l, f);
          return ((e[0] - m) / (Q(l, f) - m)).toPrecision(4);
        }
      }
      if (e.length < 3 || !s.rgbAs24BitGrayscale) return null;
      let [a, i, o] = e;
      if (i === this._gdalNodata || o === this._gdalNodata) return 'nodata';
      let n = r || this.rawTiffData?.ifd?.t258 || 8;
      return (
        (Y(t ?? this.rawTiffData?.ifd?.t339 ?? 1, n) ? we(a, i, o) : be(a, i, o, n > 8)) /
        (s.scale24BitFactor || 1e3)
      ).toFixed(3);
    }
    return e
      .map((s, a) => Ye(this.gdalMetadata, a, s))
      .map(s => Number(s.toPrecision(6)).toString())
      .join(' ');
  }
  _getTiffLayoutInfo(e) {
    if (!e) return {};
    if (e.fileDirectory) {
      let t = e.fileDirectory,
        r =
          Array.isArray(t.StripByteCounts) || ArrayBuffer.isView(t.StripByteCounts)
            ? t.StripByteCounts
            : [],
        s = t.TileByteCounts || [],
        a = 0,
        i = 0;
      for (let o of r) {
        let n = Number(o || 0);
        ((a += n), n > i && (i = n));
      }
      return {
        rowsPerStrip: t.RowsPerStrip,
        stripCount: t.StripByteCounts?.length || void 0,
        stripByteCountTotal: r.length ? a : void 0,
        stripByteCountMax: r.length ? i : void 0,
        tileWidth: t.TileWidth,
        tileLength: t.TileLength,
        tileCount: s.length || void 0,
      };
    }
    return {
      rowsPerStrip: e.rowsPerStrip,
      stripCount: e.stripCount,
      stripByteCountTotal: e.stripByteCountTotal,
      stripByteCountMax: e.stripByteCountMax,
      tileWidth: e.tileWidth,
      tileLength: e.tileLength,
      tileCount: e.tileCount,
      directDecode: e.directDecode,
    };
  }
  _logTiffLayout(e) {
    let t = [];
    (e.rowsPerStrip && t.push(`rows/strip=${e.rowsPerStrip}`),
      e.stripCount && t.push(`strips=${e.stripCount}`),
      e.stripByteCountMax && t.push(`maxStripBytes=${e.stripByteCountMax}`),
      e.tileCount && t.push(`tiles=${e.tileCount}`),
      e.tileWidth && e.tileLength && t.push(`tile=${e.tileWidth}x${e.tileLength}`),
      e.directDecode && t.push('direct-uncompressed-path=yes'),
      t.length && console.log(`[TiffProcessor] TIFF layout: ${t.join(', ')}`));
  }
  async load(e, t = 0, r) {
    let s = performance.now();
    ((this._lastStatistics = null),
      (this._convertedFloatData = null),
      (this._lastWasmFailure = ''),
      (this._lastRenderHistogram = null));
    let a = this.loadSignal,
      i = this.settingsManager.settings.remoteTiffUrl;
    if (i) return this._processRemoteTiff(i, t, r, s);
    (this._remoteDecodePool?.destroy?.(),
      (this._remoteDecodePool = null),
      (this._remoteTiff = null),
      (this._remoteTiffUrl = null));
    let o = null;
    try {
      this._sourceBufferSrc !== e &&
        ((this.displayBand = 0),
        (this.displayRgbBands = null),
        this._clearRegionSampleCache(),
        this._regionSourceGeneration++,
        (this._regionWorkerPrimed = !1),
        (this.omeMetadata = null),
        (this.omeBinaryOnly = null),
        (this.omeXml = null),
        (this.geoReference = null),
        (this.pageDirectory = []),
        (this.gdalMetadata = null));
      let n = null,
        c = null,
        l = 0,
        f = null,
        m = null,
        d = 0,
        p = null,
        u = null,
        b = 0;
      if (t !== 0) globalThis.__tiffVisualizerDecoderWarmup?.releaseImageStream?.();
      else {
        let y = globalThis.__tiffVisualizerDecoderWarmup,
          T = y?.imageSourceUri === e && !y.speculativeDecodeClaimed ? y.imageStream : null;
        if (T) {
          let $ = performance.now(),
            L = J() || (await K()),
            v = L ? await $e(T, L) : null;
          if (
            ((n = v?.strips ?? null),
            (c = v?.preview ?? null),
            c &&
              T.rawPreview &&
              ((m = T.rawPreview.token),
              (d = T.total),
              c.compression !== 1 && (p = { head: T.rawPreview.head.slice().buffer, size: d })),
            y.releaseImageStream?.(v ? 'decoded' : void 0),
            (l = performance.now() - $),
            a?.aborted)
          )
            throw new DOMException('Load superseded', 'AbortError');
        } else if (
          !y &&
          this._sourceBufferSrc !== e &&
          !(ke(e)?.file && Ne(e)) &&
          (e.startsWith('blob:') || (typeof location < 'u' && e.startsWith(location.origin + '/')))
        ) {
          let $ = performance.now(),
            L = dt(e);
          if (L) {
            let v = J() || (await K());
            try {
              let g = v && (await Rt(L, v, a));
              g && ((f = g.layout), (d = L.size), (c = g.preview), (l = g.decodeMs));
            } catch (g) {
              (a?.throwIfAborted(),
                console.warn('[TIFF] File preview unavailable, using the normal decoder', g));
            }
          }
          if (!f) {
            L && (Pt(), this.decodeWorker?.start());
            let v = (await ct(e, a)) ?? ft(ke(e)?.source, a);
            if (!v) {
              let g = await fetch(e, { signal: a });
              if (!g.ok) throw new Error(`Could not read TIFF (HTTP ${g.status})`);
              let j = Number(g.headers.get('Content-Length') || 0);
              g.body && j >= Ie
                ? (v = ot(g.body, j))
                : ((u = await g.arrayBuffer()), (b = performance.now() - $));
            }
            if (v) {
              let g = await lt(v, async j => {
                if (j.total < Ie) return null;
                let ae = J() || (await K());
                return ae ? $e(j, ae) : null;
              });
              ((u = g.buffer),
                (b = g.readEnd - $),
                (n = g.decoded?.strips ?? null),
                (c = g.decoded?.preview ?? null),
                (l = g.decoded ? g.decodeTailMs : 0));
            }
          }
          if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
        }
      }
      let w = t === 0 ? await We.takeSpeculativeDecode(e, a, 'tiff', n || c ? l : 0) : null,
        _ = globalThis.__tiffVisualizerDecoderWarmup;
      _?.imageSourceUri === e &&
        _.imageStream?.rawPreview &&
        ((_.imageStream.rawPreview = void 0), (_.imageBufferClaimed = !0));
      let S = w?.ok && w.result?.deferToParallelTiff === !0,
        D = w?.ok && !S ? w.result : null;
      n || c
        ? R.note('decode-tiff-bootstrap', 'reused streamed decode')
        : S &&
          R.note(
            'decode-tiff-bootstrap',
            `parallel route (${Number(w.result?.stripCount || 0)} strips)`
          );
      let F,
        B = 0,
        I =
          w?.sourceBuffer instanceof ArrayBuffer
            ? w.sourceBuffer
            : w?.buffer instanceof ArrayBuffer
              ? w.buffer
              : null;
      if (((this._scalarLayout = f), (this._rawFileToken = m), (this._fileStrips = p), m || f))
        ((this._sourceBuffer = null), (this._sourceBufferSrc = e), (F = new ArrayBuffer(0)));
      else if (I?.byteLength) ((this._sourceBuffer = I), (this._sourceBufferSrc = e), (F = I));
      else if (u) ((this._sourceBuffer = u), (this._sourceBufferSrc = e), (F = u), (B = b));
      else if (this._sourceBufferSrc === e && this._sourceBuffer)
        ((F = this._sourceBuffer), R.mark('tiff-source-cache-hit'));
      else {
        let y = performance.now(),
          T = await We.fetchArrayBuffer(e, a, 'tiff');
        ((B = performance.now() - y),
          (this._sourceBuffer = T),
          (this._sourceBufferSrc = e),
          (F = T));
      }
      let N = (d || F.byteLength) / (1024 * 1024);
      if (
        (R.note('fetch-tiff-bytes', `${N.toFixed(1)}MB`),
        B > 0 && R.note('fetch-tiff-arrayBuffer-rate', `${(N / (B / 1e3)).toFixed(0)}MB/s`),
        a?.aborted)
      )
        throw new DOMException('Load superseded', 'AbortError');
      let C = performance.now() - s;
      (console.log(`[TiffProcessor] Fetch time: ${C.toFixed(2)}ms`),
        w ||
          ((u || f) && (n || c)
            ? R.markWithTail('fetch', 'decode-wasm-strip-pool', l)
            : R.mark('fetch')));
      let P = (y, T) =>
        !r || (y <= r.maxAxis && T <= r.maxAxis && y * T <= r.maxArea && y * T * 4 <= r.maxBytes);
      if (r && D && t === 0 && !P(Number(D.width), Number(D.height))) {
        let y = me(D.pageDirectoryJson),
          T = xe(y, 0, r.displayWidth, P, 1, r.pixelBudget);
        T &&
          T.index !== 0 &&
          (console.log(
            `[TiffProcessor] Bootstrap decode is not displayable; reopening at level 1/${T.reduction} (${T.width}x${T.height})`
          ),
          R.note('tiff-open-level', `1/${T.reduction} ${T.width}x${T.height}`),
          (t = T.index),
          (this.pageIndex = T.index),
          (D = null));
      }
      let W = this.settingsManager.settings.rgbAs24BitGrayscale || !1,
        A = !!Ne(e);
      if (
        (!D &&
          !n &&
          !c &&
          !A &&
          this.decodeWorker &&
          !this.decodeWorker.canDecode('tiff') &&
          (await Promise.race([this.decodeWorker.start(), new Promise(y => setTimeout(y, 500))])),
        a?.aborted)
      )
        throw new DOMException('Load superseded', 'AbortError');
      let h = D,
        X = !1,
        O = !1;
      if (
        h &&
        ((o = {
          engine: h.decodedWith || 'wasm (bootstrap worker)',
          durationMs: Number(w?.bootstrapDecodeDurationMs || 0),
        }),
        Array.isArray(h.decodeTimings))
      )
        for (let T of h.decodeTimings) {
          let $ = Number(T?.durationMs);
          Number.isFinite($) && R.detail(String(T.name || 'decode-worker-detail'), $);
        }
      if (!h && t === 0)
        try {
          let y = J() || (await K()),
            T = y && !n && !c ? await st(new Uint8Array(F)) : null;
          if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
          if (T && r) {
            let L = this._chooseOpenLevel(y, T, r);
            L > 0 && ((t = L), (this.pageIndex = L));
          }
          let $ = n || !y ? 0 : c ? 1 : Number(y.tiff_preview_reduction?.(T) || 0);
          if (y && t === 0 && $ > 0) {
            let L = performance.now() - l,
              v = c ?? (await Mt(F, y));
            if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
            if (v) {
              ((h = v),
                (t = 1),
                (this.pageIndex = 1),
                R.note('tiff-open-level', 'page 1'),
                (o = { engine: v.decodedWith, durationMs: performance.now() - L }),
                R.mark('decode-wasm-strip-pool'));
              for (let g of v.decodeTimings) R.detail(String(g.name), Number(g.durationMs) || 0);
            }
          }
          if (y && t === 0 && $ === 0) {
            let L = performance.now() - l,
              v = n ?? (await Ft(F, T, y));
            if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
            if (v && 'rasters' in v)
              ((h = v),
                (o = { engine: v.decodedWith, durationMs: performance.now() - L }),
                R.mark('decode-wasm-local'));
            else if (v && 'workers' in v) {
              let g = v;
              ((h = {
                pageIndex: 0,
                pageCount: g.pageCount,
                width: g.width,
                height: g.height,
                channels: g.channels,
                bitsPerSample: g.bitsPerSample,
                sampleFormat: g.sampleFormat,
                compression: g.compression,
                predictor: g.predictor,
                photometricInterpretation: g.photometricInterpretation,
                planarConfiguration: g.planarConfiguration,
                rowsPerStrip: g.tileLength ? void 0 : g.rowsPerStrip,
                stripCount: g.tileLength ? void 0 : g.stripCount,
                tileWidth: g.tileWidth,
                tileLength: g.tileLength,
                tileCount: g.tileCount,
                directDecode: !0,
                data: g.data,
                rasters: g.planes,
                min: g.min,
                max: g.max,
                allTagsJson: g.allTagsJson,
                omeXml: g.omeXml,
                geoJson: g.geoJson,
                pageDirectoryJson: g.pageDirectoryJson,
                decodedWith: `wasm (${g.workers} ${g.tileLength ? 'tile-row' : 'strip'} workers${n ? ', streamed' : ''})`,
                decodeTimings: g.timings,
              }),
                (o = { engine: h.decodedWith, durationMs: performance.now() - L }),
                R.mark('decode-wasm-strip-pool'));
              for (let j of g.timings) R.detail(String(j.name), Number(j.durationMs) || 0);
              console.log(
                `[TiffProcessor] Strip-parallel decode: ${o.durationMs.toFixed(2)}ms across ${g.workers} workers`
              );
            }
          }
        } catch (y) {
          if (y?.name === 'AbortError') throw y;
          (console.warn('[TiffProcessor] Strip-parallel decode failed, using the normal path:', y),
            (h = null));
        }
      let E = F;
      h && (E = null);
      let ee =
        !h && this.decodeWorker
          ? A
            ? this.decodeWorker.start()
            : this.decodeWorker.whenBooting?.()
          : null;
      if ((ee && (await ee), a?.throwIfAborted(), !h && this.decodeWorker?.canDecode('tiff'))) {
        let y = performance.now(),
          T = await this.decodeWorker.decode('tiff', F.slice(0), { pageIndex: t });
        if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
        if (T?.ok) {
          ((h = T.result), (E = null));
          let $ = Number(h.pageIndex);
          Number.isFinite($) &&
            $ !== t &&
            (console.log(
              `[TiffProcessor] Opened at level index ${$}: full resolution is either not displayable or larger than is worth decoding for this window`
            ),
            R.note('tiff-open-level', `page ${$}`),
            (t = $),
            (this.pageIndex = $));
          let L = h.decodedWith || 'wasm (worker)';
          if (
            ((o = { engine: L, durationMs: performance.now() - y }),
            console.log(
              `[TiffProcessor] Worker TIFF decode time: ${o.durationMs.toFixed(2)}ms (${L})`
            ),
            h.wasmFallbackReason &&
              (console.warn(
                '[TiffProcessor] Worker used geotiff.js because WASM rejected the TIFF:',
                h.wasmFallbackReason
              ),
              this.vscode?.postMessage({
                type: 'log',
                value: `[TiffProcessor] WASM rejected TIFF; using geotiff.js worker fallback: ${h.wasmFallbackReason}`,
              })),
            R.mark(L.startsWith('geotiff.js') ? 'decode-geotiff-worker' : 'decode-wasm-worker'),
            Array.isArray(h.decodeTimings))
          ) {
            let v = 0;
            for (let g of h.decodeTimings) {
              let j = Number(g?.durationMs);
              Number.isFinite(j) &&
                ((v += j), R.detail(String(g.name || 'decode-worker-detail'), j));
            }
            R.detail('decode-worker-transfer+overhead', o.durationMs - v);
          }
        } else
          ((X = !0),
            (E = T?.buffer && T.buffer.byteLength > 0 ? T.buffer : null),
            (O = /\[external-codec:/.test(String(T?.error ?? ''))),
            !O && T?.error && (this._lastWasmFailure = String(T.error)),
            console.warn(
              O
                ? '[TiffProcessor] Worker decode needs an external codec module:'
                : '[TiffProcessor] Worker decode failed, falling back to geotiff.js:',
              T?.error
            ));
      }
      (!h && (!X || O) && !this.decodeWorker?.canDecode('tiff') && (await this._ensureLocalWasm()),
        O && (await this._ensureLocalWasm()));
      let k = !h && (!X || O) && this._wasmAvailable;
      if (
        (console.log(
          `[TiffProcessor] Decode decision: worker=${!!h}, wasmAvailable=${this._wasmAvailable}, 24BitMode=${W}, willUseWasm=${k}`
        ),
        k && E)
      )
        try {
          let y = performance.now();
          h = await this._wasmProcessor.decode(E.slice(0), t);
          let T = performance.now() - y;
          ((o = { engine: 'wasm (main thread)', durationMs: T }),
            console.log(`[TiffProcessor] WASM decode time: ${T.toFixed(2)}ms`),
            R.mark('decode-wasm-local'));
        } catch (y) {
          (console.warn('[TiffProcessor] WASM decoding failed, falling back to geotiff.js:', y),
            /\[external-codec:/.test(String(y?.message ?? y)) || (this._wasmAvailable = !1),
            (h = null));
        }
      if ((a?.throwIfAborted(), h))
        try {
          ((this.pageIndex = Number(h.pageIndex ?? t)),
            (this.pageCount = Math.max(1, Number(h.pageCount ?? 1))));
          let y = h.width,
            T = h.height,
            $ = h.channels,
            L = h.bitsPerSample,
            v = h.sampleFormat,
            g;
          if (
            _t($, h.photometricInterpretation, v, L) &&
            (h.data instanceof Uint8Array || h.data instanceof Uint16Array)
          )
            g = [];
          else if (h.rasters) g = h.rasters;
          else if ($ === 1) g = [h.data];
          else {
            g = [];
            let De = h.data.constructor;
            for (let Z = 0; Z < $; Z++) {
              let de = new De(y * T);
              for (let he = 0; he < y * T; he++) de[he] = h.data[he * $ + Z];
              g.push(de);
            }
            R.mark('deinterleave');
          }
          let j = h.data,
            ae = h.compression,
            ze = h.predictor,
            Ae = h.photometricInterpretation,
            Ot = h.planarConfiguration;
          at(it(Ae));
          let je = this._getTiffLayoutInfo(h);
          (console.log(
            `[TiffProcessor] Using metadata from WASM: compression=${ae}, predictor=${ze}`
          ),
            this._logTiffLayout(je));
          let Pe = {
            getWidth: () => y,
            getHeight: () => T,
            getSamplesPerPixel: () => $,
            getBitsPerSample: () => L,
            getSampleFormat: () => v,
          };
          if (
            ((this.rawTiffData = {
              image: Pe,
              rasters: g,
              ifd: {
                width: y,
                height: T,
                t339: v,
                t277: $,
                t284: 1,
                t258: L,
                t262: Ae,
                pageIndex: this.pageIndex,
                pageCount: this.pageCount,
              },
              data: j,
            }),
            Number.isFinite(h.min) &&
              Number.isFinite(h.max) &&
              ((this._lastStatistics = { min: h.min, max: h.max }),
              (this._lastStatisticsRgb24Mode = !1)),
            (this._lastAllTags = et(h.allTagsJson)),
            this._setOmeXml(h.omeXml || ye(this._lastAllTags)),
            (this.geoReference = gt(h.geoJson)),
            (this.rawTiffData.ome = this.omeMetadata),
            (this._gdalNodata = ge(this._lastAllTags)),
            (this._extraSamplesAreAlpha = pe(this._lastAllTags)),
            (this.pageDirectory = me(h.pageDirectoryJson)),
            this._releaseSourceOfSingleImage(),
            (this.gdalMetadata = ue(this._lastAllTags)),
            this.selectableBandCount > 1 && (this._lastStatistics = null),
            this._gdalNodata !== void 0 &&
              this._lastStatistics &&
              (this._lastStatistics.min === this._gdalNodata ||
                this._lastStatistics.max === this._gdalNodata) &&
              (this._lastStatistics = null),
            this.vscode && this._isInitialLoad)
          ) {
            let De = ne(v, L);
            ((this._pendingRenderData = { image: Pe, rasters: g }),
              this.vscode.postMessage({
                type: 'formatInfo',
                value: {
                  width: y,
                  height: T,
                  sampleFormat: v,
                  compression: ae,
                  predictor: ze,
                  photometricInterpretation: Ae,
                  planarConfig: Ot,
                  samplesPerPixel: $,
                  bitsPerSample: L,
                  ...je,
                  formatType: De,
                  isInitialLoad: !0,
                  decodedWith: h.decodedWith || 'wasm',
                  pageIndex: this.pageIndex,
                  pageCount: this.pageCount,
                  ...this._omeFormatInfo(),
                },
              }));
            let Z = document.createElement('canvas');
            ((Z.width = y), (Z.height = T));
            let de = new ImageData(1, 1);
            return { canvas: Z, imageData: de, tiffData: this.rawTiffData, decodeInfo: o };
          }
          let Me = document.createElement('canvas');
          ((Me.width = y), (Me.height = T));
          let zt = await this.renderTiff(Pe, g),
            jt = performance.now() - s;
          return (
            console.log(`[TiffProcessor] Total WASM processing time: ${jt.toFixed(2)}ms`),
            { canvas: Me, imageData: zt, tiffData: this.rawTiffData, decodeInfo: o }
          );
        } catch (y) {
          (console.warn('[TiffProcessor] WASM decoding failed, falling back to geotiff.js:', y),
            (this._lastWasmFailure = String(y instanceof Error ? y.message : y)),
            (this._wasmAvailable = !1));
        }
      (!E || E.byteLength === 0) &&
        (this._sourceBufferSrc === e && this._sourceBuffer
          ? (E = this._sourceBuffer.slice(0))
          : (E = await (await fetch(e, { signal: a })).arrayBuffer()));
      let G = performance.now(),
        z;
      try {
        z = await (await Ce()).fromArrayBuffer(E === this._sourceBuffer ? E.slice(0) : E);
      } catch (y) {
        throw new Error(
          this._lastWasmFailure
            ? `${this._lastWasmFailure} (the geotiff.js fallback also failed: ${y instanceof Error ? y.message : y})`
            : String(y instanceof Error ? y.message : y)
        );
      }
      let V = Math.max(1, await z.getImageCount());
      if ((a?.throwIfAborted(), (this.pageCount = V), t < 0 || t >= this.pageCount))
        throw new Error(`TIFF page index ${t} is out of range (page count: ${this.pageCount})`);
      this.pageIndex = t;
      let U = await z.getImage(t),
        te = t === 0 ? U : await z.getImage(0);
      a?.throwIfAborted();
      let re = String(te?.fileDirectory?.ImageDescription || '');
      this._setOmeXml(re);
      let H = U.getSampleFormat(),
        se = U.getWidth(),
        oe = U.getHeight(),
        le = U.fileDirectory || {},
        Nt = le.Compression || 'Unknown',
        Wt = le.Predictor,
        Ee = le.PhotometricInterpretation,
        Lt = le.PlanarConfiguration,
        Ge = this._getTiffLayoutInfo(U);
      this._logTiffLayout(Ge);
      let ce = document.createElement('canvas');
      ((ce.width = se), (ce.height = oe));
      let fe = await U.readRasters({ signal: a });
      a?.throwIfAborted();
      let Ue = performance.now() - G;
      ((o = {
        engine: W ? 'geotiff.js (main thread, 24-bit mode)' : 'geotiff.js (main thread)',
        durationMs: Ue,
      }),
        console.log(`[TiffProcessor] geotiff.js decode time: ${Ue.toFixed(2)}ms`),
        R.mark('decode-geotiff'));
      let Oe = U.getSamplesPerPixel(),
        Te = U.getBitsPerSample(),
        $t = Bt(H, Te),
        Et = It($t, fe, se * oe, Oe);
      if (
        (R.mark('interleave-raw'),
        (this.rawTiffData = {
          image: U,
          rasters: fe,
          ifd: {
            width: se,
            height: oe,
            t339: Array.isArray(H) ? H[0] : H,
            t277: Oe,
            t284: 1,
            t258: Te,
            t262: Ee,
            pageIndex: this.pageIndex,
            pageCount: this.pageCount,
          },
          data: Et,
        }),
        (this._lastAllTags = Re(U)),
        this._setOmeXml(ye(this._lastAllTags)),
        (this.rawTiffData.ome = this.omeMetadata),
        (this._gdalNodata = ge(this._lastAllTags)),
        (this._extraSamplesAreAlpha = pe(this._lastAllTags)),
        (this.gdalMetadata = ue(this._lastAllTags)),
        this.selectableBandCount > 1 && (this._lastStatistics = null),
        this.vscode && this._isInitialLoad)
      ) {
        let y = ne(H, Te);
        ((this._pendingRenderData = { image: U, rasters: fe }),
          this.vscode.postMessage({
            type: 'formatInfo',
            value: {
              width: se,
              height: oe,
              sampleFormat: H,
              compression: Nt,
              predictor: Wt,
              photometricInterpretation: Ee,
              planarConfig: Lt,
              samplesPerPixel: U.getSamplesPerPixel(),
              bitsPerSample: U.getBitsPerSample(),
              ...Ge,
              formatType: y,
              isInitialLoad: !0,
              decodedWith: W ? 'geotiff.js (24-bit mode)' : 'geotiff.js',
              pageIndex: this.pageIndex,
              pageCount: this.pageCount,
              ...this._omeFormatInfo(),
            },
          }));
        let T = new ImageData(1, 1);
        return { canvas: ce, imageData: T, tiffData: this.rawTiffData, decodeInfo: o };
      }
      let Gt = await this.renderTiff(U, fe),
        Ut = performance.now() - s;
      return (
        console.log(`[TiffProcessor] Total geotiff.js processing time: ${Ut.toFixed(2)}ms`),
        { canvas: ce, imageData: Gt, tiffData: this.rawTiffData, decodeInfo: o }
      );
    } catch (n) {
      if (n?.name === 'AbortError') throw n;
      console.error('Error processing TIFF:', n);
      let c = n instanceof Error ? n.message : String(n);
      throw this._lastWasmFailure &&
        !(n instanceof DOMException) &&
        !c.includes(this._lastWasmFailure)
        ? new Error(`${this._lastWasmFailure} (the geotiff.js fallback also failed: ${c})`, {
            cause: n,
          })
        : n;
    }
  }
  async _processRemoteTiff(e, t, r, s) {
    let a = this.loadSignal,
      i = await Ce();
    if ((a?.throwIfAborted(), this._remoteTiffUrl !== e || !this._remoteTiff)) {
      ((this.displayBand = 0),
        (this.displayRgbBands = null),
        this._clearRegionSampleCache(),
        this._remoteDecodePool?.destroy?.(),
        (this._remoteDecodePool = null));
      let P = this._remoteTiff;
      ((this._remoteTiff = null), (this._remoteTiffUrl = null), await P?.close?.());
      let x = J() || (await K());
      a?.throwIfAborted();
      let W = await He(e, i, x, a);
      try {
        a?.throwIfAborted();
        let A = await this._buildRemotePageDirectory(W, a);
        (a?.throwIfAborted(), (this.pageDirectory = A));
      } catch (A) {
        throw (await W.close?.(), A);
      }
      ((this._remoteTiff = W),
        (this._remoteTiffUrl = e),
        (this._remoteDecodePool =
          typeof i.Pool == 'function'
            ? new i.Pool(Math.max(1, Math.min(4, navigator.hardwareConcurrency || 2)))
            : null),
        (this._scalarLayout = null),
        (this._rawFileToken = null),
        (this._fileStrips = null),
        (this._sourceBuffer = null),
        (this._sourceBufferSrc = null),
        this._regionSourceGeneration++,
        (this._regionWorkerPrimed = !1));
    }
    let o = this._remoteTiff;
    o.setLoadSignal?.(a);
    let n = Math.max(1, await o.getImageCount());
    if (
      (a?.throwIfAborted(), (this.pageCount = n), r && t === 0 && this.pageDirectory.length > 1)
    ) {
      let P = (W, A) =>
          W <= r.maxAxis && A <= r.maxAxis && W * A <= r.maxArea && W * A * 4 <= r.maxBytes,
        x = Je(this.pageDirectory, 0, r.displayWidth, P, r.pixelBudget);
      x && (t = x.index);
    }
    if (t < 0 || t >= this.pageCount)
      throw new Error(`TIFF page index ${t} is out of range (page count: ${this.pageCount})`);
    this.pageIndex = t;
    let c = performance.now(),
      l = await o.getImage(t),
      f = t === 0 ? l : await o.getImage(0);
    (a?.throwIfAborted(), this._setOmeXml(String(f?.fileDirectory?.ImageDescription || '')));
    let m = l.getWidth(),
      d = l.getHeight(),
      p = !!r && m * d > r.pixelBudget,
      u = p ? null : await this._readRemoteRasters(l, { signal: a });
    a?.throwIfAborted();
    let b = { engine: 'geotiff.js (HTTP ranges)', durationMs: performance.now() - c };
    (R.mark('decode-geotiff-ranges'), R.note('tiff-byte-source', 'HTTP Range'));
    let w = l.getSampleFormat(),
      _ = l.getSamplesPerPixel(),
      S = l.getBitsPerSample(),
      D = Bt(w, S),
      F = p ? new D(0) : It(D, u, m * d, _),
      B = l.fileDirectory || {};
    ((this.rawTiffData = {
      image: l,
      rasters: u,
      ifd: {
        width: m,
        height: d,
        t339: Array.isArray(w) ? w[0] : w,
        t277: _,
        t284: 1,
        t258: S,
        t262: B.PhotometricInterpretation,
        pageIndex: t,
        pageCount: this.pageCount,
      },
      data: F,
      progressiveRemote: p,
    }),
      (this._lastAllTags = Re(l)),
      this._setOmeXml(ye(this._lastAllTags)),
      (this.rawTiffData.ome = this.omeMetadata),
      (this._gdalNodata = ge(this._lastAllTags)),
      (this._extraSamplesAreAlpha = pe(this._lastAllTags)),
      (this.gdalMetadata = ue(this._lastAllTags)),
      this.selectableBandCount > 1 && (this._lastStatistics = null));
    try {
      let P = f.getOrigin(),
        x = f.getResolution(),
        W = f.getGeoKeys?.() || {},
        A = Number(W.ProjectedCSTypeGeoKey || 0),
        h = Number(W.GeographicTypeGeoKey || 0);
      this.geoReference = {
        crs: A ? `EPSG:${A}` : h ? `EPSG:${h}` : void 0,
        isGeographic: !A && !!h,
        pixelIsPoint: Number(W.GTRasterTypeGeoKey || 1) === 2,
        unit: !A && h ? 'degree' : 'metre',
        transform: [Number(x[0]), 0, Number(P[0]), 0, Number(x[1]), Number(P[1])],
      };
    } catch {
      this.geoReference = null;
    }
    let I = this._getTiffLayoutInfo(l);
    this._logTiffLayout(I);
    let N = document.createElement('canvas');
    if (((N.width = m), (N.height = d), this.vscode && this._isInitialLoad))
      return (
        (this._pendingRenderData = { image: l, rasters: u, progressiveRemote: p }),
        this.vscode.postMessage({
          type: 'formatInfo',
          value: {
            width: m,
            height: d,
            sampleFormat: w,
            compression: B.Compression || 'Unknown',
            predictor: B.Predictor,
            photometricInterpretation: B.PhotometricInterpretation,
            planarConfig: B.PlanarConfiguration,
            samplesPerPixel: _,
            bitsPerSample: S,
            ...I,
            formatType: ne(w, S),
            isInitialLoad: !0,
            decodedWith: b.engine,
            pageIndex: t,
            pageCount: this.pageCount,
            ...this._omeFormatInfo(),
          },
        }),
        { canvas: N, imageData: new ImageData(1, 1), tiffData: this.rawTiffData, decodeInfo: b }
      );
    if (p)
      return (
        (this._isInitialLoad = !1),
        { canvas: N, imageData: new ImageData(1, 1), tiffData: this.rawTiffData, decodeInfo: b }
      );
    let C = await this.renderTiff(l, u);
    return (
      console.log(
        `[TiffProcessor] HTTP-range TIFF ready in ${(performance.now() - s).toFixed(2)}ms`
      ),
      { canvas: N, imageData: C, tiffData: this.rawTiffData, decodeInfo: b }
    );
  }
  async _buildRemotePageDirectory(e, t) {
    let r = Math.max(1, await e.getImageCount()),
      s = [],
      a = null;
    for (let i = 0; i < r; i++) {
      t?.throwIfAborted();
      let o = await e.getImage(i),
        n = Number(o.getWidth()),
        c = Number(o.getHeight()),
        l = o.fileDirectory || {},
        f = Number(l.NewSubfileType || 0),
        m = !!(f & 1) || (!!a && n < a.width && c < a.height),
        d = !!(f & 4);
      if (!a || (!m && !d)) {
        ((a = {
          index: i,
          width: n,
          height: c,
          samplesPerPixel: Number(o.getSamplesPerPixel()) || 1,
          subfileType: f,
          kind: 'image',
          parent: null,
          reduction: 1,
          subIfdCount: Number(l.SubIFDs?.length || 0),
          blockWidth: Number(l.TileWidth || n),
          blockHeight: Number(l.TileLength || l.RowsPerStrip || c),
        }),
          s.push(a));
        continue;
      }
      s.push({
        index: i,
        width: n,
        height: c,
        samplesPerPixel: Number(o.getSamplesPerPixel()) || 1,
        subfileType: f,
        kind: d ? 'mask' : 'overview',
        parent: a.index,
        reduction: Math.max(1, Math.round(a.width / Math.max(1, n))),
        subIfdCount: Number(l.SubIFDs?.length || 0),
        blockWidth: Number(l.TileWidth || n),
        blockHeight: Number(l.TileLength || l.RowsPerStrip || c),
      });
    }
    return s;
  }
  async _readRemoteRasters(e, t) {
    let r = this._remoteDecodePool;
    if (r)
      try {
        return await e.readRasters({ ...t, pool: r });
      } catch (s) {
        if ((t.signal?.throwIfAborted(), s?.name === 'AbortError' || this._remoteDecodePool !== r))
          throw s;
        (console.warn(
          '[TiffProcessor] Remote decode pool unavailable; decoding fetched blocks locally:',
          s
        ),
          this._remoteDecodePool.destroy?.(),
          (this._remoteDecodePool = null));
      }
    return e.readRasters(t);
  }
  _omeFormatInfo() {
    let e = this.omeMetadata;
    return e
      ? {
          isOmeTiff: !0,
          formatLabel: 'OME-TIFF',
          omeSizeC: e.planeSizeC,
          omeSizeZ: e.sizeZ,
          omeSizeT: e.sizeT,
          dimensionOrder: e.dimensionOrder,
          channelNames: e.channels.map(t => t.name),
          physicalSizeX: e.physicalSizeX,
          physicalSizeXUnit: e.physicalSizeXUnit,
          physicalSizeY: e.physicalSizeY,
          physicalSizeYUnit: e.physicalSizeYUnit,
          physicalSizeZ: e.physicalSizeZ,
          physicalSizeZUnit: e.physicalSizeZUnit,
        }
      : {};
  }
  async renderTiffWithSettings(e, t, r = {}) {
    ((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1));
    let s = this.settingsManager.settings,
      a = e.getWidth(),
      i = e.getHeight(),
      o = e.getSampleFormat(),
      n = e.getBitsPerSample(),
      c = this.selectableBandCount,
      l = c > 1 ? Math.min(c - 1, Math.max(0, this.displayBand)) : 0,
      f =
        c > 1 && this.displayRgbBands
          ? this.displayRgbBands.map(k => t[k])
          : c > 1 && t?.[l]
            ? [t[l]]
            : t,
      m = c > 1 && Array.isArray(o) ? (o[l] ?? o[0]) : o;
    R.mark('raster-copy-skipped');
    let d = f.length === 0 ? this.rawTiffData?.data : void 0,
      p = d ? 3 : f.length,
      u = Array.isArray(m) ? m.includes(3) : m === 3,
      b = u || Y(m, n),
      w =
        !!d ||
        (f.length > 0 &&
          f.every(
            k =>
              ArrayBuffer.isView(k) && !(k instanceof Float32Array) && !(k instanceof Float64Array)
          ));
    if (!b && w) R.mark('finite-scan-skipped');
    else if (!b) {
      e: for (let k = 0; k < f.length; k++)
        for (let G = 0; G < f[k].length; G++)
          if (!Number.isFinite(f[k][G])) {
            b = !0;
            break e;
          }
      R.mark('finite-scan');
    }
    let _ = !!s.rgbAs24BitGrayscale && p >= 3;
    this._lastStatisticsRgb24Mode !== _ && (this._lastStatistics = null);
    let S = this._lastStatistics,
      D = this._gdalNodata;
    if (!S && ve.needsStats(s)) {
      if (_ && p >= 3) {
        let k = (d ?? f[0]) instanceof Uint16Array,
          G = 1 / 0,
          z = -1 / 0;
        for (let V = 0; V < a * i; V++) {
          let U = d ? d[3 * V] : f[0][V],
            te = d ? d[3 * V + 1] : f[1][V],
            re = d ? d[3 * V + 2] : f[2][V];
          if (
            U === D ||
            te === D ||
            re === D ||
            !Number.isFinite(U) ||
            !Number.isFinite(te) ||
            !Number.isFinite(re)
          )
            continue;
          let H = b ? we(U, te, re) : be(U, te, re, k);
          (H < G && (G = H), H > z && (z = H));
        }
        S = { min: G, max: z };
      } else if (d) S = Fe(d, D);
      else {
        let k = p === 2 ? 1 : Math.min(p, 3),
          G = [];
        for (let z = 0; z < k; z++) G.push(Fe(f[z], D));
        S = Qe(G);
      }
      ((this._lastStatistics = S), (this._lastStatisticsRgb24Mode = _), R.mark('stats'));
    }
    this.vscode && S && this.vscode.postMessage({ type: 'stats', value: S });
    let F = this._getNanColor(s),
      B,
      I = a * i,
      N = c > 1 ? f[0] : this.rawTiffData?.data;
    if (
      N &&
      N.length === I * p &&
      (b
        ? N instanceof Float32Array
        : n > 8
          ? N instanceof Uint16Array
          : N instanceof Uint8Array || N instanceof Uint8ClampedArray)
    )
      ((B = N), R.mark('interleave-skipped'));
    else {
      if (
        (b
          ? (B = new Float32Array(I * p))
          : n > 8
            ? (B = new Uint16Array(I * p))
            : (B = new Uint8Array(I * p)),
        p === 1)
      )
        B.set(f[0]);
      else for (let k = 0; k < I; k++) for (let G = 0; G < p; G++) B[k * p + G] = f[G][k];
      R.mark('interleave');
    }
    let P = _ ? 0 : q(m, n),
      x = _ ? 16777215 : Q(m, n),
      W = u || (b && !Y(m, n)),
      A = { data: B, settings: s, stats: S, nodata: this._gdalNodata },
      h =
        this.rawTiffData?.ifd?.t262 === 0 &&
        tt(this._lastAllTags) > 1 &&
        (!s.displayColormap || s.displayColormap === 'none') &&
        !s.rgbAs24BitGrayscale;
    h && ((A = Ct({ ...A, channels: p, isFloat: u, pivot: P + x })), R.mark('white-is-zero'));
    let X = r.collectHistogram === !0 && !h,
      O = {
        nanColor: F,
        rgbAs24BitGrayscale: s.rgbAs24BitGrayscale,
        typeMin: P,
        typeMax: x,
        collectHistogram: X,
        extraSamplesAreAlpha: c > 1 ? !1 : this._extraSamplesAreAlpha,
        nodataValue: A.nodata,
      },
      E = r.targetCanvas;
    if (
      E &&
      this._webglRenderer.canRender({
        data: A.data,
        width: a,
        height: i,
        channels: p,
        isFloat: W,
        settings: A.settings,
        collectHistogram: X,
      }) &&
      this._webglRenderer.render(E, {
        data: A.data,
        width: a,
        height: i,
        isFloat: W,
        min: A.stats && Number.isFinite(A.stats.min) ? A.stats.min : P,
        max: A.stats && Number.isFinite(A.stats.max) ? A.stats.max : x,
        typeMin: P,
        typeMax: x,
        alphaMax: p === 4 && O.extraSamplesAreAlpha !== !1 ? x : void 0,
        settings: A.settings,
        nanColor: F,
        nodataValue: A.nodata,
        channels: p,
      })
    )
      return (
        (this._lastRenderUsedWebGL = !0),
        (this._lastRenderHistogram = null),
        r.placeholderImageData || new ImageData(1, 1)
      );
    let ee = Be.render(A.data, a, i, p, W, A.stats || { min: 0, max: 1 }, A.settings, O);
    return ((this._lastRenderHistogram = O.renderHistogramResult || null), ee);
  }
  _chooseOpenLevel(e, t, r) {
    if (typeof e?.tiff_page_directory != 'function') return 0;
    let s = [];
    try {
      s = me(e.tiff_page_directory(t));
    } catch {
      return 0;
    }
    if (s.length < 2) return 0;
    let a = (o, n) =>
        o <= r.maxAxis && n <= r.maxAxis && o * n <= r.maxArea && o * n * 4 <= r.maxBytes,
      i = xe(s, 0, r.displayWidth, a, 1, r.pixelBudget);
    return !i || i.index === 0
      ? 0
      : (console.log(
          `[TiffProcessor] Opening at level 1/${i.reduction} (${i.width}x${i.height}): full resolution is either not displayable or larger than is worth decoding for this window`
        ),
        R.note('tiff-open-level', `1/${i.reduction} ${i.width}x${i.height}`),
        i.index);
  }
  async readStoredPixel(e, t) {
    if (!this._sourceBuffer && !this._remoteTiff && !this.hasLocalFilePreview) return null;
    let r = this.pageDirectory.find(i => i.index === this.pageIndex);
    if (
      !r ||
      r.reduction <= 1 ||
      !Number.isFinite(e) ||
      !Number.isFinite(t) ||
      e < 0 ||
      t < 0 ||
      e >= r.width ||
      t >= r.height
    )
      return null;
    let s = this.pageDirectory.find(i => i.index === (r.parent ?? 0));
    if (!s) return null;
    let a = (i, o) => {
      let n = Math.floor(i) * r.reduction;
      return Math.floor(n + Math.min(r.reduction, o - n) / 2);
    };
    return this.readFullResolutionPixel(a(e, s.width), a(t, s.height));
  }
  async readFullResolutionPixel(e, t) {
    let s = this.pageDirectory.find(l => l.index === this.pageIndex)?.parent ?? this.pageIndex,
      a = Math.floor(e),
      i = Math.floor(t),
      o = this.pageDirectory.find(l => l.index === s);
    if (
      !Number.isFinite(e) ||
      !Number.isFinite(t) ||
      e < 0 ||
      t < 0 ||
      (o && (a >= o.width || i >= o.height))
    )
      return null;
    let n = this._regionSourceGeneration,
      c = this.readCachedFullResolutionPixel(a, i);
    if (c !== null) return c;
    try {
      let l = Math.max(1, Number(o?.blockWidth || 1)),
        f = Math.max(1, Number(o?.blockHeight || 1)),
        d =
          l * f * Math.max(1, Number(o?.samplesPerPixel || 1)) <= 2e6
            ? {
                x: Math.floor(a / l) * l,
                y: Math.floor(i / f) * f,
                width: Math.min(l, Math.max(1, Number(o?.width || a + 1) - Math.floor(a / l) * l)),
                height: Math.min(
                  f,
                  Math.max(1, Number(o?.height || i + 1) - Math.floor(i / f) * f)
                ),
              }
            : { x: a, y: i, width: 1, height: 1 },
        p = await this._decodeRegionRaw(s, d);
      if (n !== this._regionSourceGeneration || !p?.data?.length) return null;
      this._cacheRegionSamples(s, d.x, d.y, p);
      let u = this.readCachedFullResolutionPixel(a, i);
      if (u !== null) return u;
      let b = ((i - d.y) * p.width + a - d.x) * p.channels,
        w = Array.from(p.data.subarray(b, b + p.channels));
      if (w.length !== p.channels) return null;
      let _ = this._formatDeclaredSamples(w, p.sampleFormat, p.bitsPerSample);
      if (_ !== null) return _;
      let S = Number(p.sampleFormat ?? this.rawTiffData?.ifd?.t339);
      return w.map(D => (S === 3 ? D.toPrecision(4) : String(D))).join(' ');
    } catch {
      return null;
    }
  }
  async _decodeRegionRaw(e, t, r) {
    if (this._remoteTiff && this._remoteTiffUrl) {
      let n = this._remoteTiff,
        c = await this._decodeRemoteRegionRaw(e, t, r);
      return n === this._remoteTiff && !r?.aborted ? c : null;
    }
    if (this._scalarLayout && e === 0) {
      let n = this._scalarLayout,
        c = await vt(n, t, r);
      return n === this._scalarLayout && !r?.aborted ? c : null;
    }
    if (this._rawFileToken && e === 0) {
      let n = this._rawFileToken;
      if (this._fileStrips) {
        let { head: f, size: m } = this._fileStrips,
          d = J() || (await K()),
          p = await ie(f, d, t, r, { size: m, read: () => ht(n, t, r) });
        return n === this._rawFileToken && !r?.aborted ? p : null;
      }
      let c = this.rawTiffData?.ifd?.t258 ?? 32,
        l = await mt(n, t, r, c);
      return !l || r?.aborted || n !== this._rawFileToken
        ? null
        : {
            width: t.width,
            height: t.height,
            data: l,
            channels: 1,
            bitsPerSample: c,
            sampleFormat: c === 32 ? 3 : 1,
          };
    }
    let s = this._sourceBuffer,
      a = this._regionSourceGeneration;
    if (s && e === 0 && this.hasGeneratedPreview && !r?.aborted) {
      let n = J() || (await K()),
        c = await ie(s, n, t, r);
      if (r?.aborted || a !== this._regionSourceGeneration || s !== this._sourceBuffer) return null;
      if (c) return c;
    }
    let i = () => {},
      o = new Promise(n => {
        i = n;
      });
    return (
      (this._regionDecodeQueue = this._regionDecodeQueue
        .then(async () => {
          let n = s;
          if (r?.aborted || !n || a !== this._regionSourceGeneration || n !== this._sourceBuffer) {
            i(null);
            return;
          }
          let c = `${this._sourceBufferSrc || 'tiff'}#regions-${this._regionSourceGeneration}`;
          if (
            (this.decodeWorker &&
              !this.decodeWorker.canDecode('tiff-region') &&
              (await Promise.race([
                this.decodeWorker.start(),
                new Promise(l => setTimeout(l, 750)),
              ])),
            r?.aborted || a !== this._regionSourceGeneration)
          ) {
            i(null);
            return;
          }
          if (this.decodeWorker?.canDecode('tiff-region')) {
            let l = async m =>
                this.decodeWorker.decode('tiff-region', m ? n.slice(0) : new ArrayBuffer(0), {
                  pageIndex: e,
                  rect: t,
                  sourceCacheKey: c,
                }),
              f = await l(!this._regionWorkerPrimed);
            if (
              (!f?.ok &&
                this._regionWorkerPrimed &&
                ((this._regionWorkerPrimed = !1), (f = await l(!0))),
              f?.ok)
            ) {
              ((this._regionWorkerPrimed = !0), i(f.result));
              return;
            }
          }
          try {
            let l = J() || (await K());
            if (!l || typeof l.decode_tiff_region != 'function') {
              i(null);
              return;
            }
            let f = l.decode_tiff_region(new Uint8Array(n), e, t.x, t.y, t.width, t.height);
            i(ut(f));
          } catch {
            i(null);
          }
        })
        .catch(() => {
          i(null);
        })),
      o
    );
  }
  async _decodeRemoteRegionRaw(e, t, r) {
    try {
      let s = await this._remoteTiff.getImage(e),
        a = Math.max(0, Math.min(Math.floor(t.x), s.getWidth() - 1)),
        i = Math.max(0, Math.min(Math.floor(t.y), s.getHeight() - 1)),
        o = Math.max(1, Math.min(Math.ceil(t.width), s.getWidth() - a)),
        n = Math.max(1, Math.min(Math.ceil(t.height), s.getHeight() - i));
      if (r?.aborted) return null;
      let l =
          this._regionSampleCache.get(`${e}:${a}:${i}:${o}:${n}`)?.planes ||
          (await this._readRemoteRasters(s, {
            window: [a, i, a + o, i + n],
            signal: r || this.loadSignal,
          })),
        f = l.length,
        m = new Float32Array(o * n * f);
      for (let p = 0; p < o * n; p++) for (let u = 0; u < f; u++) m[p * f + u] = Number(l[u][p]);
      let d = s.getSampleFormat();
      return {
        width: o,
        height: n,
        channels: f,
        data: m,
        sourceRasters: l,
        bitsPerSample: Number(s.getBitsPerSample()),
        sampleFormat: Number(Array.isArray(d) ? d[0] : d),
        blocksDecoded: void 0,
      };
    } catch {
      return null;
    }
  }
  async renderRegion(e, t, r) {
    return this._renderRegion(e, t, r, !1);
  }
  async renderRegionCanvas(e, t, r) {
    return this._renderRegion(e, t, r, !0);
  }
  async _renderRegion(e, t, r, s) {
    if (!this._sourceBuffer && !this._remoteTiff && !this.hasLocalFilePreview) return null;
    try {
      let a = this._regionSourceGeneration,
        i = this._retainedRenderRegion(e, t) || (await this._decodeRegionRaw(e, t, r));
      if (!i || r?.aborted || a !== this._regionSourceGeneration) return null;
      let o = Number(i.width),
        n = Number(i.height),
        c = Number(i.channels),
        l = i.data;
      if (!l.length) return null;
      (this._cacheRegionSamples(e, Math.floor(t.x), Math.floor(t.y), i),
        this._regionSampleCache.has(`${e}:${Math.floor(t.x)}:${Math.floor(t.y)}:${o}:${n}`)
          ? (this._regionRenderKeys.size >= 256 && this._regionRenderKeys.clear(),
            this._regionRenderKeys.set(
              `${e}:${t.x}:${t.y}:${t.width}:${t.height}`,
              `${e}:${Math.floor(t.x)}:${Math.floor(t.y)}:${o}:${n}`
            ))
          : this._regionRenderKeys.delete(`${e}:${t.x}:${t.y}:${t.width}:${t.height}`));
      let f = this.settingsManager.settings,
        m = this.rawTiffData?.ifd?.t258 ?? i.bitsPerSample,
        d = this.rawTiffData?.ifd?.t339 ?? i.sampleFormat,
        p = this.selectableBandCount,
        u = p > 1 ? Math.min(c - 1, Math.max(0, this.displayBand)) : 0,
        b = c,
        w = l;
      if (p > 1 && c > 1) {
        let C = this.displayRgbBands || [u];
        ((b = C.length), (w = new Float32Array(o * n * b)));
        for (let P = 0; P < o * n; P++) for (let x = 0; x < b; x++) w[P * b + x] = l[P * c + C[x]];
      }
      let _ = !!f.rgbAs24BitGrayscale && b >= 3,
        S = Y(d, m),
        D = !S && m > 8;
      if (
        (_ !== this._lastStatisticsRgb24Mode && (this._lastStatistics = null),
        !this._lastStatistics && ve.needsStats(f))
      ) {
        let C = b === 2 ? 1 : Math.min(b, 3),
          P = 1 / 0,
          x = -1 / 0;
        for (let W = 0; W < o * n; W++) {
          if (_) {
            let A = W * b,
              h = w[A],
              X = w[A + 1],
              O = w[A + 2];
            if (h === this._gdalNodata || X === this._gdalNodata || O === this._gdalNodata)
              continue;
            let E = S ? we(h, X, O) : be(h, X, O, D);
            (E < P && (P = E), E > x && (x = E));
            continue;
          }
          for (let A = 0; A < C; A++) {
            let h = w[W * b + A];
            !Number.isFinite(h) || h === this._gdalNodata || (h < P && (P = h), h > x && (x = h));
          }
        }
        Number.isFinite(P) &&
          Number.isFinite(x) &&
          ((this._lastStatistics = { min: P, max: x }),
          (this._lastStatisticsRgb24Mode = _),
          this.vscode?.postMessage?.({ type: 'stats', value: this._lastStatistics }));
      }
      if (r?.aborted) return null;
      let F = _ ? 0 : q(d, m),
        B = _ ? 16777215 : Q(d, m),
        I = (Array.isArray(d) ? d[0] : d) === 3,
        N = {
          data: w,
          width: o,
          height: n,
          channels: b,
          isFloat: I,
          settings: f,
          typeMin: F,
          typeMax: B,
          min: this._lastStatistics?.min ?? 0,
          max: this._lastStatistics?.max ?? 1,
          nanColor: this._getNanColor(f),
          nodataValue: this._gdalNodata,
        };
      if (
        s &&
        b === 1 &&
        (!f.displayColormap || f.displayColormap === 'none') &&
        this._regionWebglRenderer.canRender(N) &&
        (this._regionGpuCanvas || (this._regionGpuCanvas = document.createElement('canvas')),
        this._regionWebglRenderer.render(this._regionGpuCanvas, N))
      ) {
        let C = document.createElement('canvas');
        ((C.width = o), (C.height = n));
        let P = C.getContext('2d');
        if (P)
          return (P.drawImage(this._regionGpuCanvas, 0, 0), (C.dataset.renderBackend = 'webgl'), C);
      }
      return Be.render(w, o, n, b, I, this._lastStatistics || { min: 0, max: 1 }, f, {
        nanColor: this._getNanColor(f),
        uint16Samples: D,
        rgbAs24BitGrayscale: _,
        typeMin: F,
        typeMax: B,
        extraSamplesAreAlpha: p > 1 ? !1 : this._extraSamplesAreAlpha,
        nodataValue: this._gdalNodata,
      });
    } catch {
      return null;
    }
  }
  async renderTiff(e, t, r = {}) {
    return this.renderTiffWithSettings(e, t, r);
  }
  getColorAtPixel(e, t, r, s) {
    if (this._convertedFloatData) {
      let u = t * r + e,
        b = this._convertedFloatData.floatData[u];
      return b === void 0 ? '' : b.toPrecision(6);
    }
    if (
      !this.rawTiffData ||
      !Number.isFinite(e) ||
      !Number.isFinite(t) ||
      e < 0 ||
      t < 0 ||
      e >= r ||
      t >= s
    )
      return '';
    let a = this.rawTiffData.ifd,
      i = this.rawTiffData.data;
    if (!a || !i?.length) return '';
    let o = t * r + e,
      n = a.t339,
      c = a.t277,
      l = a.t284,
      f = a.t258,
      m = this.settingsManager.settings,
      d = [];
    if (l === 2) {
      let u = r * s;
      for (let b = 0; b < c; b++) d.push(i[o + b * u]);
    } else for (let u = 0; u < c; u++) d.push(i[o * c + u]);
    if (d.some(u => u === void 0)) return '';
    let p = this._formatDeclaredSamples(d, n, f);
    if (p !== null) return p;
    if (c === 1) {
      let u = i[o];
      return n === 3 ? u.toPrecision(4) : u.toString();
    } else if (c === 2) {
      let u = S => (n === 3 ? S.toPrecision(4) : S.toString()),
        b = this._extraSamplesAreAlpha === !0 ? '\u03B1' : 'C2',
        w,
        _;
      if (l === 2) {
        let S = r * s;
        ((w = i[o]), (_ = i[o + S]));
      } else ((w = i[o * 2]), (_ = i[o * 2 + 1]));
      if (m.normalizedFloatMode && n !== 3) {
        let S = q(n, f),
          D = Q(n, f) - S;
        return `${((w - S) / D).toPrecision(4)} ${b}:${((_ - S) / D).toPrecision(4)}`;
      }
      return `${u(w)} ${b}:${u(_)}`;
    } else if (c >= 3) {
      let u = d.map(b =>
        n === 3 ? b.toPrecision(4) : n === 2 ? b.toString() : b.toString().padStart(3, '0')
      );
      return n === 3 ? u.join(' ') : u.slice(0, 3).join(' ');
    }
    return '';
  }
  async fastParameterUpdate(e) {
    return null;
  }
  async performDeferredRender(e = {}) {
    let t = performance.now();
    if (!this._pendingRenderData) return null;
    let { image: r, rasters: s, progressiveRemote: a } = this._pendingRenderData;
    if (((this._pendingRenderData = null), (this._isInitialLoad = !1), a))
      return e.placeholderImageData || new ImageData(1, 1);
    let i = await this.renderTiff(r, s, e);
    return (
      console.log(`[TiffProcessor] Deferred render took ${(performance.now() - t).toFixed(2)}ms`),
      i
    );
  }
};
export {
  kt as TiffProcessor,
  ne as tiffFormatTypeFor,
  Y as tiffNeedsFloatCarrier,
  Q as tiffTypeMax,
  q as tiffTypeMin,
};
