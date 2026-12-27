import {
  a as He,
  c as Ye,
  d as Ze,
  f as ue,
  g as gt,
  i as we,
  j as pt,
  k as bt,
  l as yt,
  m as wt,
} from './chunk-FXPIIU2Y.js';
import { a as me, c as Ve, d as Ke, i as xe, j as Je } from './chunk-A2Z2DIRV.js';
import {
  C as ht,
  D as mt,
  E as We,
  H as Le,
  a as Xe,
  f as qe,
  h as Fe,
  i as Qe,
  j as C,
  o as at,
  s as it,
  t as be,
  u as ye,
  v as ve,
  x as Be,
} from './chunk-XF3YXZL7.js';
import './chunk-QXUMA2UH.js';
import { a as Ie, b as ct, c as dt, e as ke, f as Ne, g as ft } from './chunk-63O3EI5O.js';
import {
  a as Re,
  d as et,
  e as tt,
  f as ge,
  g as pe,
  h as Ce,
  l as K,
  m as J,
  n as rt,
} from './chunk-5WRMZNTB.js';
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
} from './chunk-5VSYF3AF.js';
import './chunk-MUAYKGCU.js';
import { a as nt, b as st, c as ot, e as lt } from './chunk-MKBZVUTJ.js';
import './chunk-7YTLNMHE.js';
import { q as ut } from './chunk-KAAK36HW.js';
import './chunk-BTVPTV4Y.js';
function Rt(P) {
  let { data: e, channels: t, isFloat: r, pivot: s, settings: a, stats: i, nodata: o } = P,
    n = e.slice(),
    c = t === 2 ? 2 : 0;
  for (let f = 0; f < n.length; f++) (c && f % c === 1) || (n[f] = s - e[f]);
  let l = (f, g) => ({ min: g - f.max, max: g - f.min }),
    d = a.normalization,
    m = a.normalizedFloatMode && !r ? 1 : s;
  return {
    data: n,
    settings:
      d?.min !== void 0 && d.max !== void 0 ? { ...a, normalization: { ...d, ...l(d, m) } } : a,
    stats: i && l(i, s),
    nodata: o === void 0 ? void 0 : s - o,
  };
}
async function Xt(P, e, t, r, s) {
  let { width: a, height: i, first: o, byteLength: n, bits: c } = t,
    l = 'strips' in t,
    d = l ? t.strips.rows : St(a),
    m = Math.ceil(i / d),
    f = Math.min(m, P.parallelReads ?? 1, l && t.compression !== 1 ? 2 : 4),
    g = R => (R === m ? n : l ? t.strips.starts[R] - o : R * d * ((a * c) / 8)),
    u = _e(c),
    b = new u(Math.ceil(a / r) * Math.ceil(i / r)),
    y = new AbortController(),
    _ = () => y.abort();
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
  async function N(R) {
    let M = g(R.start),
      W = (await P.stream(o + M, g(R.end) - M, y.signal)).getReader(),
      A = () => {
        W.cancel().catch(() => {});
      };
    y.signal.addEventListener('abort', A, { once: !0 });
    let h = new Uint8Array(0),
      X = async (O, E, ee) => {
        if (O !== M) throw new Error('Noncontiguous TIFF band');
        ((M += E), y.signal.throwIfAborted());
        for (let k = 0; k < E;) {
          if (!h.length) {
            I();
            try {
              let z = await W.read();
              if ((y.signal.throwIfAborted(), z.done)) throw new Error('Short raw raster');
              h = z.value;
            } finally {
              B();
            }
          }
          let U = Math.min(h.length, E - k);
          (ee().set(h.subarray(0, U), k), (h = h.subarray(U)), (k += U));
        }
      };
    B();
    try {
      return (y.signal.throwIfAborted(), await At(e.preview_input(), t, r, X, R));
    } finally {
      (I(), y.signal.removeEventListener('abort', A), A());
    }
  }
  try {
    let R = await Promise.all(
      Array.from({ length: f }, (M, x) =>
        N({ start: Math.floor((x * m) / f), end: Math.floor(((x + 1) * m) / f), data: b })
      )
    );
    return {
      data: b,
      min: Math.min(...R.map(M => M.min)),
      max: Math.max(...R.map(M => M.max)),
      decodeMs: F,
    };
  } catch (R) {
    throw (_(), R);
  } finally {
    s?.removeEventListener('abort', _);
  }
}
async function Ct(P, e, t) {
  let r = P.size,
    s = Math.min(r, 1024 * 1024),
    a = await P.read(0, s, t);
  if (a.length !== s) throw new Error('Short TIFF header');
  let i = await nt(
    { bytes: a, total: r, received: a.length, error: null, whenAvailable: async () => {} },
    l => P.read(l, r - l, t)
  );
  if (!i?.singleImage) return null;
  let o = i.metadata(),
    n = e.tiff_preview_reduction(o);
  if (!n) return null;
  let c = e.tiff_float_strip_plan(o);
  try {
    let l = Tt(c, r, i);
    if (!l) return null;
    let { first: d, width: m, height: f, bits: g } = l,
      u = 'strips' in l ? l.strips : void 0,
      b = u?.tileWidth ? { starts: u.starts, width: u.tileWidth, length: u.rows } : void 0,
      y = !!u && !b,
      _ = e.tiff_preview_header(o);
    if (!_) return null;
    try {
      y && Dt();
      let S = performance.now(),
        D = await Xt(P, c, l, n, t),
        F = performance.now() - S;
      return {
        layout: {
          source: P,
          first: d,
          width: m,
          height: f,
          bits: g,
          tiles: b,
          compressed: y ? { head: o.slice().buffer, wasm: e } : void 0,
        },
        preview: xt(
          _,
          D.data,
          D.min,
          D.max,
          `wasm (file-backed ${y ? 'strip' : b ? 'tile' : 'raw'} preview)`,
          [{ name: y ? 'preview-strips' : b ? 'preview-tiles' : 'preview-raw', durationMs: F }]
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
async function vt(P, e, t) {
  let { source: r, first: s, bits: a } = P,
    { x: i, y: o, width: n, height: c } = e;
  if (
    ![i, o, n, c].every(Number.isSafeInteger) ||
    i < 0 ||
    o < 0 ||
    n < 1 ||
    c < 1 ||
    i + n > P.width ||
    o + c > P.height ||
    (P.tiles ? n * c : (c - 1) * P.width + n) > 8e6
  )
    return null;
  if (P.compressed) {
    let { head: _, wasm: S } = P.compressed;
    return ie(_, S, e, t, { size: r.size, read: (D, F) => r.read(D, F, t) });
  }
  let l = _e(a),
    d = l.BYTES_PER_ELEMENT;
  if (P.tiles) return Ht(P, P.tiles, e, t);
  let m = P.width * d,
    f = n * d,
    g = s + o * m + i * d,
    u = (c - 1) * m + f;
  if ((t?.throwIfAborted(), r.readRows && f <= 128 * 1024 && c <= 8192 && u >= 2 * f * c)) {
    let _ = await r.readRows(g, m, f, c, t);
    if ((t?.throwIfAborted(), _.byteLength !== f * c)) throw new Error('Short TIFF rows');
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
    y = new Uint8Array(b.buffer);
  if (u <= 4 * 1024 * 1024) {
    let _ = await r.read(g, u, t);
    if (_.length !== u) throw new Error('Short TIFF region');
    for (let S = 0; S < c; S++) y.set(_.subarray(S * m, S * m + f), S * f);
  } else {
    let _ = (await r.stream(g, u, t)).getReader(),
      S = 0;
    try {
      for (; S < u;) {
        t?.throwIfAborted();
        let { done: D, value: F } = await _.read();
        if (D) throw new Error('Short TIFF region');
        let B = S + F.length;
        for (let I = Math.floor(S / m); I * m < B; I++) {
          let N = Math.max(S, I * m),
            R = Math.min(B, I * m + f);
          N < R && y.set(F.subarray(N - S, R - S), I * f + N - I * m);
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
async function Ht(P, e, t, r) {
  let { source: s, bits: a } = P,
    { x: i, y: o, width: n, height: c } = t,
    l = _e(a),
    d = l.BYTES_PER_ELEMENT,
    m = e.width * d,
    f = m * e.length,
    g = new l(n * c),
    u = new Uint8Array(g.buffer),
    b = [];
  for (let y = Math.floor(o / e.length); y * e.length < o + c; y++)
    for (let _ = Math.floor(i / e.width); _ * e.width < i + n; _++) {
      let S = Math.max(i, _ * e.width),
        D = Math.min(i + n, (_ + 1) * e.width),
        F = Math.max(o, y * e.length),
        B = Math.min(o + c, (y + 1) * e.length),
        I = (D - S) * d,
        N = e.starts[y] + _ * f + ((F - y * e.length) * e.width + S - _ * e.width) * d,
        R = (B - F - 1) * m + I;
      b.push(
        (async () => {
          let M = await s.read(N, R, r);
          if (M.length !== R) throw new Error('Short TIFF tile');
          for (let x = 0; x < B - F; x++)
            u.set(M.subarray(x * m, x * m + I), ((F - o + x) * n + S - i) * d);
        })()
      );
    }
  return (
    r?.throwIfAborted(),
    await Promise.all(b),
    r?.throwIfAborted(),
    { width: n, height: c, data: g, channels: 1, bitsPerSample: a, sampleFormat: a === 32 ? 3 : 1 }
  );
}
function Se(P) {
  return Array.isArray(P) ? P[0] : P;
}
function Y(P, e) {
  let t = Se(P);
  return t === 3 || t === 2 || e > 16;
}
function q(P, e) {
  return Se(P) === 2 ? -(2 ** (e - 1)) : 0;
}
function Q(P, e) {
  let t = Se(P);
  return t === 3 ? 1 : t === 2 ? Math.pow(2, e - 1) - 1 : Math.pow(2, e) - 1;
}
function ne(P, e) {
  let t = Se(P);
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
function Bt(P, e) {
  return Y(P, e) ? Float32Array : e > 8 ? Uint16Array : Uint8Array;
}
function It(P, e, t, r) {
  if (r === 1) {
    let a = e[0];
    if (a instanceof P && a.length === t) return a;
    let i = new P(t);
    return (i.set(a), i);
  }
  let s = new P(t * r);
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
      d = c.length === n && c.every(u => ArrayBuffer.isView(u)) ? c : void 0,
      m = d ? d.reduce((u, b) => u + b.byteLength, 0) : a.byteLength;
    if (!(m > 0) || m > this._regionSampleCacheMaxBytes) return;
    let f = `${e}:${t}:${r}:${i}:${o}`,
      g = this._regionSampleCache.get(f);
    for (
      g && (this._regionSampleCacheBytes -= g.bytes),
        this._regionSampleCache.delete(f),
        this._regionSampleCache.set(f, {
          pageIndex: e,
          x: t,
          y: r,
          width: i,
          height: o,
          channels: n,
          sampleFormat: Number(s.sampleFormat),
          bitsPerSample: Number(s.bitsPerSample),
          data: d ? void 0 : a,
          planes: d,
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
    for (let [m, f] of this._regionSampleCache)
      f.pageIndex !== e ||
        s < f.x ||
        a < f.y ||
        s >= f.x + f.width ||
        a >= f.y + f.height ||
        (i = { key: m, region: f });
    if (!i) return null;
    (this._regionSampleCache.delete(i.key), this._regionSampleCache.set(i.key, i.region));
    let o = s - i.region.x,
      c = (a - i.region.y) * i.region.width + o,
      l = [];
    for (let m = 0; m < i.region.channels; m++) {
      let f = i.region.planes
        ? i.region.planes[m]?.[c]
        : i.region.data?.[c * i.region.channels + m];
      l.push(Number(f));
    }
    let d = this._formatDeclaredSamples(l, i.region.sampleFormat, i.region.bitsPerSample);
    return d !== null
      ? d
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
    this.omeBinaryOnly = wt(t);
    let r = pt(t);
    if (r) {
      ((this.omeXml = t), (this.omeMetadata = r));
      return;
    }
    let s = (a, i) => Number(this._lastAllTags.find(o => o.tag === a || o.name === i)?.value);
    this.omeMetadata =
      this.omeMetadata ||
      yt(t, s(256, 'ImageWidth'), s(257, 'ImageLength'), this.pageCount, bt(this._lastAllTags));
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
          d = r ?? this.rawTiffData?.ifd?.t258;
        if (d && (Array.isArray(l) ? l[0] : l) !== 3) {
          let m = q(l, d);
          return ((e[0] - m) / (Q(l, d) - m)).toPrecision(4);
        }
      }
      if (e.length < 3 || !s.rgbAs24BitGrayscale) return null;
      let [a, i, o] = e;
      if (i === this._gdalNodata || o === this._gdalNodata) return 'nodata';
      let n = r || this.rawTiffData?.ifd?.t258 || 8;
      return (
        (Y(t ?? this.rawTiffData?.ifd?.t339 ?? 1, n) ? ye(a, i, o) : be(a, i, o, n > 8)) /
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
        d = null,
        m = null,
        f = 0,
        g = null,
        u = null,
        b = 0;
      if (t !== 0) globalThis.__tiffVisualizerDecoderWarmup?.releaseImageStream?.();
      else {
        let w = globalThis.__tiffVisualizerDecoderWarmup,
          T = w?.imageSourceUri === e && !w.speculativeDecodeClaimed ? w.imageStream : null;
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
              (f = T.total),
              c.compression !== 1 && (g = { head: T.rawPreview.head.slice().buffer, size: f })),
            w.releaseImageStream?.(v ? 'decoded' : void 0),
            (l = performance.now() - $),
            a?.aborted)
          )
            throw new DOMException('Load superseded', 'AbortError');
        } else if (
          !w &&
          this._sourceBufferSrc !== e &&
          !(ke(e)?.file && Ne(e)) &&
          (e.startsWith('blob:') || (typeof location < 'u' && e.startsWith(location.origin + '/')))
        ) {
          let $ = performance.now(),
            L = ft(e);
          if (L) {
            let v = J() || (await K());
            try {
              let p = v && (await Ct(L, v, a));
              p && ((d = p.layout), (f = L.size), (c = p.preview), (l = p.decodeMs));
            } catch (p) {
              (a?.throwIfAborted(),
                console.warn('[TIFF] File preview unavailable, using the normal decoder', p));
            }
          }
          if (!d) {
            L && (Pt(), this.decodeWorker?.start());
            let v = (await ct(e, a)) ?? dt(ke(e)?.source, a);
            if (!v) {
              let p = await fetch(e, { signal: a });
              if (!p.ok) throw new Error(`Could not read TIFF (HTTP ${p.status})`);
              let j = Number(p.headers.get('Content-Length') || 0);
              p.body && j >= Ie
                ? (v = ot(p.body, j))
                : ((u = await p.arrayBuffer()), (b = performance.now() - $));
            }
            if (v) {
              let p = await lt(v, async j => {
                if (j.total < Ie) return null;
                let ae = J() || (await K());
                return ae ? $e(j, ae) : null;
              });
              ((u = p.buffer),
                (b = p.readEnd - $),
                (n = p.decoded?.strips ?? null),
                (c = p.decoded?.preview ?? null),
                (l = p.decoded ? p.decodeTailMs : 0));
            }
          }
          if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
        }
      }
      let y = t === 0 ? await We.takeSpeculativeDecode(e, a, 'tiff', n || c ? l : 0) : null,
        _ = globalThis.__tiffVisualizerDecoderWarmup;
      _?.imageSourceUri === e &&
        _.imageStream?.rawPreview &&
        ((_.imageStream.rawPreview = void 0), (_.imageBufferClaimed = !0));
      let S = y?.ok && y.result?.deferToParallelTiff === !0,
        D = y?.ok && !S ? y.result : null;
      n || c
        ? C.note('decode-tiff-bootstrap', 'reused streamed decode')
        : S &&
          C.note(
            'decode-tiff-bootstrap',
            `parallel route (${Number(y.result?.stripCount || 0)} strips)`
          );
      let F,
        B = 0,
        I =
          y?.sourceBuffer instanceof ArrayBuffer
            ? y.sourceBuffer
            : y?.buffer instanceof ArrayBuffer
              ? y.buffer
              : null;
      if (((this._scalarLayout = d), (this._rawFileToken = m), (this._fileStrips = g), m || d))
        ((this._sourceBuffer = null), (this._sourceBufferSrc = e), (F = new ArrayBuffer(0)));
      else if (I?.byteLength) ((this._sourceBuffer = I), (this._sourceBufferSrc = e), (F = I));
      else if (u) ((this._sourceBuffer = u), (this._sourceBufferSrc = e), (F = u), (B = b));
      else if (this._sourceBufferSrc === e && this._sourceBuffer)
        ((F = this._sourceBuffer), C.mark('tiff-source-cache-hit'));
      else {
        let w = performance.now(),
          T = await We.fetchArrayBuffer(e, a, 'tiff');
        ((B = performance.now() - w),
          (this._sourceBuffer = T),
          (this._sourceBufferSrc = e),
          (F = T));
      }
      let N = (f || F.byteLength) / (1024 * 1024);
      if (
        (C.note('fetch-tiff-bytes', `${N.toFixed(1)}MB`),
        B > 0 && C.note('fetch-tiff-arrayBuffer-rate', `${(N / (B / 1e3)).toFixed(0)}MB/s`),
        a?.aborted)
      )
        throw new DOMException('Load superseded', 'AbortError');
      let R = performance.now() - s;
      (console.log(`[TiffProcessor] Fetch time: ${R.toFixed(2)}ms`),
        y ||
          ((u || d) && (n || c)
            ? C.markWithTail('fetch', 'decode-wasm-strip-pool', l)
            : C.mark('fetch')));
      let M = (w, T) =>
        !r || (w <= r.maxAxis && T <= r.maxAxis && w * T <= r.maxArea && w * T * 4 <= r.maxBytes);
      if (r && D && t === 0 && !M(Number(D.width), Number(D.height))) {
        let w = me(D.pageDirectoryJson),
          T = xe(w, 0, r.displayWidth, M, 1, r.pixelBudget);
        T &&
          T.index !== 0 &&
          (console.log(
            `[TiffProcessor] Bootstrap decode is not displayable; reopening at level 1/${T.reduction} (${T.width}x${T.height})`
          ),
          C.note('tiff-open-level', `1/${T.reduction} ${T.width}x${T.height}`),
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
          (await Promise.race([this.decodeWorker.start(), new Promise(w => setTimeout(w, 500))])),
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
          durationMs: Number(y?.bootstrapDecodeDurationMs || 0),
        }),
        Array.isArray(h.decodeTimings))
      )
        for (let T of h.decodeTimings) {
          let $ = Number(T?.durationMs);
          Number.isFinite($) && C.detail(String(T.name || 'decode-worker-detail'), $);
        }
      if (!h && t === 0)
        try {
          let w = J() || (await K()),
            T = w && !n && !c ? await st(new Uint8Array(F)) : null;
          if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
          if (T && r) {
            let L = this._chooseOpenLevel(w, T, r);
            L > 0 && ((t = L), (this.pageIndex = L));
          }
          let $ = n || !w ? 0 : c ? 1 : Number(w.tiff_preview_reduction?.(T) || 0);
          if (w && t === 0 && $ > 0) {
            let L = performance.now() - l,
              v = c ?? (await Mt(F, w));
            if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
            if (v) {
              ((h = v),
                (t = 1),
                (this.pageIndex = 1),
                C.note('tiff-open-level', 'page 1'),
                (o = { engine: v.decodedWith, durationMs: performance.now() - L }),
                C.mark('decode-wasm-strip-pool'));
              for (let p of v.decodeTimings) C.detail(String(p.name), Number(p.durationMs) || 0);
            }
          }
          if (w && t === 0 && $ === 0) {
            let L = performance.now() - l,
              v = n ?? (await Ft(F, T, w));
            if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
            if (v && 'rasters' in v)
              ((h = v),
                (o = { engine: v.decodedWith, durationMs: performance.now() - L }),
                C.mark('decode-wasm-local'));
            else if (v && 'workers' in v) {
              let p = v;
              ((h = {
                pageIndex: 0,
                pageCount: p.pageCount,
                width: p.width,
                height: p.height,
                channels: p.channels,
                bitsPerSample: p.bitsPerSample,
                sampleFormat: p.sampleFormat,
                compression: p.compression,
                predictor: p.predictor,
                photometricInterpretation: p.photometricInterpretation,
                planarConfiguration: p.planarConfiguration,
                rowsPerStrip: p.tileLength ? void 0 : p.rowsPerStrip,
                stripCount: p.tileLength ? void 0 : p.stripCount,
                tileWidth: p.tileWidth,
                tileLength: p.tileLength,
                tileCount: p.tileCount,
                directDecode: !0,
                data: p.data,
                rasters: p.planes,
                min: p.min,
                max: p.max,
                allTagsJson: p.allTagsJson,
                omeXml: p.omeXml,
                geoJson: p.geoJson,
                pageDirectoryJson: p.pageDirectoryJson,
                decodedWith: `wasm (${p.workers} ${p.tileLength ? 'tile-row' : 'strip'} workers${n ? ', streamed' : ''})`,
                decodeTimings: p.timings,
              }),
                (o = { engine: h.decodedWith, durationMs: performance.now() - L }),
                C.mark('decode-wasm-strip-pool'));
              for (let j of p.timings) C.detail(String(j.name), Number(j.durationMs) || 0);
              console.log(
                `[TiffProcessor] Strip-parallel decode: ${o.durationMs.toFixed(2)}ms across ${p.workers} workers`
              );
            }
          }
        } catch (w) {
          if (w?.name === 'AbortError') throw w;
          (console.warn('[TiffProcessor] Strip-parallel decode failed, using the normal path:', w),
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
        let w = performance.now(),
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
            C.note('tiff-open-level', `page ${$}`),
            (t = $),
            (this.pageIndex = $));
          let L = h.decodedWith || 'wasm (worker)';
          if (
            ((o = { engine: L, durationMs: performance.now() - w }),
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
            C.mark(L.startsWith('geotiff.js') ? 'decode-geotiff-worker' : 'decode-wasm-worker'),
            Array.isArray(h.decodeTimings))
          ) {
            let v = 0;
            for (let p of h.decodeTimings) {
              let j = Number(p?.durationMs);
              Number.isFinite(j) &&
                ((v += j), C.detail(String(p.name || 'decode-worker-detail'), j));
            }
            C.detail('decode-worker-transfer+overhead', o.durationMs - v);
          }
        } else
          ((X = !0),
            (E = T?.buffer && T.buffer.byteLength > 0 ? T.buffer : null),
            (O = /\[external-codec:/.test(String(T?.error ?? ''))),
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
          let w = performance.now();
          h = await this._wasmProcessor.decode(E.slice(0), t);
          let T = performance.now() - w;
          ((o = { engine: 'wasm (main thread)', durationMs: T }),
            console.log(`[TiffProcessor] WASM decode time: ${T.toFixed(2)}ms`),
            C.mark('decode-wasm-local'));
        } catch (w) {
          (console.warn('[TiffProcessor] WASM decoding failed, falling back to geotiff.js:', w),
            /\[external-codec:/.test(String(w?.message ?? w)) || (this._wasmAvailable = !1),
            (h = null));
        }
      if ((a?.throwIfAborted(), h))
        try {
          ((this.pageIndex = Number(h.pageIndex ?? t)),
            (this.pageCount = Math.max(1, Number(h.pageCount ?? 1))));
          let w = h.width,
            T = h.height,
            $ = h.channels,
            L = h.bitsPerSample,
            v = h.sampleFormat,
            p;
          if (
            _t($, h.photometricInterpretation, v, L) &&
            (h.data instanceof Uint8Array || h.data instanceof Uint16Array)
          )
            p = [];
          else if (h.rasters) p = h.rasters;
          else if ($ === 1) p = [h.data];
          else {
            p = [];
            let De = h.data.constructor;
            for (let Z = 0; Z < $; Z++) {
              let fe = new De(w * T);
              for (let he = 0; he < w * T; he++) fe[he] = h.data[he * $ + Z];
              p.push(fe);
            }
            C.mark('deinterleave');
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
            getWidth: () => w,
            getHeight: () => T,
            getSamplesPerPixel: () => $,
            getBitsPerSample: () => L,
            getSampleFormat: () => v,
          };
          if (
            ((this.rawTiffData = {
              image: Pe,
              rasters: p,
              ifd: {
                width: w,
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
            this._setOmeXml(h.omeXml || we(this._lastAllTags)),
            (this.geoReference = gt(h.geoJson)),
            (this.rawTiffData.ome = this.omeMetadata),
            (this._gdalNodata = ge(this._lastAllTags)),
            (this._extraSamplesAreAlpha = pe(this._lastAllTags)),
            (this.pageDirectory = me(h.pageDirectoryJson)),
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
            ((this._pendingRenderData = { image: Pe, rasters: p }),
              this.vscode.postMessage({
                type: 'formatInfo',
                value: {
                  width: w,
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
            ((Z.width = w), (Z.height = T));
            let fe = new ImageData(1, 1);
            return { canvas: Z, imageData: fe, tiffData: this.rawTiffData, decodeInfo: o };
          }
          let Me = document.createElement('canvas');
          ((Me.width = w), (Me.height = T));
          let zt = await this.renderTiff(Pe, p),
            jt = performance.now() - s;
          return (
            console.log(`[TiffProcessor] Total WASM processing time: ${jt.toFixed(2)}ms`),
            { canvas: Me, imageData: zt, tiffData: this.rawTiffData, decodeInfo: o }
          );
        } catch (w) {
          (console.warn('[TiffProcessor] WASM decoding failed, falling back to geotiff.js:', w),
            (this._lastWasmFailure = String(w instanceof Error ? w.message : w)),
            (this._wasmAvailable = !1));
        }
      (!E || E.byteLength === 0) &&
        (this._sourceBufferSrc === e && this._sourceBuffer
          ? (E = this._sourceBuffer.slice(0))
          : (E = await (await fetch(e, { signal: a })).arrayBuffer()));
      let U = performance.now(),
        z;
      try {
        z = await (await Re()).fromArrayBuffer(E === this._sourceBuffer ? E.slice(0) : E);
      } catch (w) {
        throw new Error(
          this._lastWasmFailure
            ? `${this._lastWasmFailure} (the geotiff.js fallback also failed: ${w instanceof Error ? w.message : w})`
            : String(w instanceof Error ? w.message : w)
        );
      }
      let V = Math.max(1, await z.getImageCount());
      if ((a?.throwIfAborted(), (this.pageCount = V), t < 0 || t >= this.pageCount))
        throw new Error(`TIFF page index ${t} is out of range (page count: ${this.pageCount})`);
      this.pageIndex = t;
      let G = await z.getImage(t),
        te = t === 0 ? G : await z.getImage(0);
      a?.throwIfAborted();
      let re = String(te?.fileDirectory?.ImageDescription || '');
      this._setOmeXml(re);
      let H = G.getSampleFormat(),
        se = G.getWidth(),
        oe = G.getHeight(),
        le = G.fileDirectory || {},
        Nt = le.Compression || 'Unknown',
        Wt = le.Predictor,
        Ee = le.PhotometricInterpretation,
        Lt = le.PlanarConfiguration,
        Ue = this._getTiffLayoutInfo(G);
      this._logTiffLayout(Ue);
      let ce = document.createElement('canvas');
      ((ce.width = se), (ce.height = oe));
      let de = await G.readRasters({ signal: a });
      a?.throwIfAborted();
      let Ge = performance.now() - U;
      ((o = {
        engine: W ? 'geotiff.js (main thread, 24-bit mode)' : 'geotiff.js (main thread)',
        durationMs: Ge,
      }),
        console.log(`[TiffProcessor] geotiff.js decode time: ${Ge.toFixed(2)}ms`),
        C.mark('decode-geotiff'));
      let Oe = G.getSamplesPerPixel(),
        Te = G.getBitsPerSample(),
        $t = Bt(H, Te),
        Et = It($t, de, se * oe, Oe);
      if (
        (C.mark('interleave-raw'),
        (this.rawTiffData = {
          image: G,
          rasters: de,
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
        (this._lastAllTags = Ce(G)),
        this._setOmeXml(we(this._lastAllTags)),
        (this.rawTiffData.ome = this.omeMetadata),
        (this._gdalNodata = ge(this._lastAllTags)),
        (this._extraSamplesAreAlpha = pe(this._lastAllTags)),
        (this.gdalMetadata = ue(this._lastAllTags)),
        this.selectableBandCount > 1 && (this._lastStatistics = null),
        this.vscode && this._isInitialLoad)
      ) {
        let w = ne(H, Te);
        ((this._pendingRenderData = { image: G, rasters: de }),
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
              samplesPerPixel: G.getSamplesPerPixel(),
              bitsPerSample: G.getBitsPerSample(),
              ...Ue,
              formatType: w,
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
      let Ut = await this.renderTiff(G, de),
        Gt = performance.now() - s;
      return (
        console.log(`[TiffProcessor] Total geotiff.js processing time: ${Gt.toFixed(2)}ms`),
        { canvas: ce, imageData: Ut, tiffData: this.rawTiffData, decodeInfo: o }
      );
    } catch (n) {
      throw (console.error('Error processing TIFF:', n), n);
    }
  }
  async _processRemoteTiff(e, t, r, s) {
    let a = this.loadSignal,
      i = await Re();
    if ((a?.throwIfAborted(), this._remoteTiffUrl !== e || !this._remoteTiff)) {
      ((this.displayBand = 0),
        (this.displayRgbBands = null),
        this._clearRegionSampleCache(),
        this._remoteDecodePool?.destroy?.(),
        (this._remoteDecodePool = null));
      let M = this._remoteTiff;
      ((this._remoteTiff = null), (this._remoteTiffUrl = null), await M?.close?.());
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
      let M = (W, A) =>
          W <= r.maxAxis && A <= r.maxAxis && W * A <= r.maxArea && W * A * 4 <= r.maxBytes,
        x = Je(this.pageDirectory, 0, r.displayWidth, M, r.pixelBudget);
      x && (t = x.index);
    }
    if (t < 0 || t >= this.pageCount)
      throw new Error(`TIFF page index ${t} is out of range (page count: ${this.pageCount})`);
    this.pageIndex = t;
    let c = performance.now(),
      l = await o.getImage(t),
      d = t === 0 ? l : await o.getImage(0);
    (a?.throwIfAborted(), this._setOmeXml(String(d?.fileDirectory?.ImageDescription || '')));
    let m = l.getWidth(),
      f = l.getHeight(),
      g = !!r && m * f > r.pixelBudget,
      u = g ? null : await this._readRemoteRasters(l, { signal: a });
    a?.throwIfAborted();
    let b = { engine: 'geotiff.js (HTTP ranges)', durationMs: performance.now() - c };
    (C.mark('decode-geotiff-ranges'), C.note('tiff-byte-source', 'HTTP Range'));
    let y = l.getSampleFormat(),
      _ = l.getSamplesPerPixel(),
      S = l.getBitsPerSample(),
      D = Bt(y, S),
      F = g ? new D(0) : It(D, u, m * f, _),
      B = l.fileDirectory || {};
    ((this.rawTiffData = {
      image: l,
      rasters: u,
      ifd: {
        width: m,
        height: f,
        t339: Array.isArray(y) ? y[0] : y,
        t277: _,
        t284: 1,
        t258: S,
        t262: B.PhotometricInterpretation,
        pageIndex: t,
        pageCount: this.pageCount,
      },
      data: F,
      progressiveRemote: g,
    }),
      (this._lastAllTags = Ce(l)),
      this._setOmeXml(we(this._lastAllTags)),
      (this.rawTiffData.ome = this.omeMetadata),
      (this._gdalNodata = ge(this._lastAllTags)),
      (this._extraSamplesAreAlpha = pe(this._lastAllTags)),
      (this.gdalMetadata = ue(this._lastAllTags)),
      this.selectableBandCount > 1 && (this._lastStatistics = null));
    try {
      let M = d.getOrigin(),
        x = d.getResolution(),
        W = d.getGeoKeys?.() || {},
        A = Number(W.ProjectedCSTypeGeoKey || 0),
        h = Number(W.GeographicTypeGeoKey || 0);
      this.geoReference = {
        crs: A ? `EPSG:${A}` : h ? `EPSG:${h}` : void 0,
        isGeographic: !A && !!h,
        pixelIsPoint: Number(W.GTRasterTypeGeoKey || 1) === 2,
        unit: !A && h ? 'degree' : 'metre',
        transform: [Number(x[0]), 0, Number(M[0]), 0, Number(x[1]), Number(M[1])],
      };
    } catch {
      this.geoReference = null;
    }
    let I = this._getTiffLayoutInfo(l);
    this._logTiffLayout(I);
    let N = document.createElement('canvas');
    if (((N.width = m), (N.height = f), this.vscode && this._isInitialLoad))
      return (
        (this._pendingRenderData = { image: l, rasters: u, progressiveRemote: g }),
        this.vscode.postMessage({
          type: 'formatInfo',
          value: {
            width: m,
            height: f,
            sampleFormat: y,
            compression: B.Compression || 'Unknown',
            predictor: B.Predictor,
            photometricInterpretation: B.PhotometricInterpretation,
            planarConfig: B.PlanarConfiguration,
            samplesPerPixel: _,
            bitsPerSample: S,
            ...I,
            formatType: ne(y, S),
            isInitialLoad: !0,
            decodedWith: b.engine,
            pageIndex: t,
            pageCount: this.pageCount,
            ...this._omeFormatInfo(),
          },
        }),
        { canvas: N, imageData: new ImageData(1, 1), tiffData: this.rawTiffData, decodeInfo: b }
      );
    if (g)
      return (
        (this._isInitialLoad = !1),
        { canvas: N, imageData: new ImageData(1, 1), tiffData: this.rawTiffData, decodeInfo: b }
      );
    let R = await this.renderTiff(l, u);
    return (
      console.log(
        `[TiffProcessor] HTTP-range TIFF ready in ${(performance.now() - s).toFixed(2)}ms`
      ),
      { canvas: N, imageData: R, tiffData: this.rawTiffData, decodeInfo: b }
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
        d = Number(l.NewSubfileType || 0),
        m = !!(d & 1) || (!!a && n < a.width && c < a.height),
        f = !!(d & 4);
      if (!a || (!m && !f)) {
        ((a = {
          index: i,
          width: n,
          height: c,
          samplesPerPixel: Number(o.getSamplesPerPixel()) || 1,
          subfileType: d,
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
        subfileType: d,
        kind: f ? 'mask' : 'overview',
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
      d =
        c > 1 && this.displayRgbBands
          ? this.displayRgbBands.map(k => t[k])
          : c > 1 && t?.[l]
            ? [t[l]]
            : t,
      m = c > 1 && Array.isArray(o) ? (o[l] ?? o[0]) : o;
    C.mark('raster-copy-skipped');
    let f = d.length === 0 ? this.rawTiffData?.data : void 0,
      g = f ? 3 : d.length,
      u = Array.isArray(m) ? m.includes(3) : m === 3,
      b = u || Y(m, n),
      y =
        !!f ||
        (d.length > 0 &&
          d.every(
            k =>
              ArrayBuffer.isView(k) && !(k instanceof Float32Array) && !(k instanceof Float64Array)
          ));
    if (!b && y) C.mark('finite-scan-skipped');
    else if (!b) {
      e: for (let k = 0; k < d.length; k++)
        for (let U = 0; U < d[k].length; U++)
          if (!Number.isFinite(d[k][U])) {
            b = !0;
            break e;
          }
      C.mark('finite-scan');
    }
    let _ = !!s.rgbAs24BitGrayscale && g >= 3;
    this._lastStatisticsRgb24Mode !== _ && (this._lastStatistics = null);
    let S = this._lastStatistics,
      D = this._gdalNodata;
    if (!S && ve.needsStats(s)) {
      if (_ && g >= 3) {
        let k = (f ?? d[0]) instanceof Uint16Array,
          U = 1 / 0,
          z = -1 / 0;
        for (let V = 0; V < a * i; V++) {
          let G = f ? f[3 * V] : d[0][V],
            te = f ? f[3 * V + 1] : d[1][V],
            re = f ? f[3 * V + 2] : d[2][V];
          if (
            G === D ||
            te === D ||
            re === D ||
            !Number.isFinite(G) ||
            !Number.isFinite(te) ||
            !Number.isFinite(re)
          )
            continue;
          let H = b ? ye(G, te, re) : be(G, te, re, k);
          (H < U && (U = H), H > z && (z = H));
        }
        S = { min: U, max: z };
      } else if (f) S = Fe(f, D);
      else {
        let k = g === 2 ? 1 : Math.min(g, 3),
          U = [];
        for (let z = 0; z < k; z++) U.push(Fe(d[z], D));
        S = Qe(U);
      }
      ((this._lastStatistics = S), (this._lastStatisticsRgb24Mode = _), C.mark('stats'));
    }
    this.vscode && S && this.vscode.postMessage({ type: 'stats', value: S });
    let F = this._getNanColor(s),
      B,
      I = a * i,
      N = c > 1 ? d[0] : this.rawTiffData?.data;
    if (
      N &&
      N.length === I * g &&
      (b
        ? N instanceof Float32Array
        : n > 8
          ? N instanceof Uint16Array
          : N instanceof Uint8Array || N instanceof Uint8ClampedArray)
    )
      ((B = N), C.mark('interleave-skipped'));
    else {
      if (
        (b
          ? (B = new Float32Array(I * g))
          : n > 8
            ? (B = new Uint16Array(I * g))
            : (B = new Uint8Array(I * g)),
        g === 1)
      )
        B.set(d[0]);
      else for (let k = 0; k < I; k++) for (let U = 0; U < g; U++) B[k * g + U] = d[U][k];
      C.mark('interleave');
    }
    let M = _ ? 0 : q(m, n),
      x = _ ? 16777215 : Q(m, n),
      W = u || (b && !Y(m, n)),
      A = { data: B, settings: s, stats: S, nodata: this._gdalNodata },
      h =
        this.rawTiffData?.ifd?.t262 === 0 &&
        tt(this._lastAllTags) > 1 &&
        (!s.displayColormap || s.displayColormap === 'none') &&
        !s.rgbAs24BitGrayscale;
    h && ((A = Rt({ ...A, channels: g, isFloat: u, pivot: M + x })), C.mark('white-is-zero'));
    let X = r.collectHistogram === !0 && !h,
      O = {
        nanColor: F,
        rgbAs24BitGrayscale: s.rgbAs24BitGrayscale,
        typeMin: M,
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
        channels: g,
        isFloat: W,
        settings: A.settings,
        collectHistogram: X,
      }) &&
      this._webglRenderer.render(E, {
        data: A.data,
        width: a,
        height: i,
        isFloat: W,
        min: A.stats && Number.isFinite(A.stats.min) ? A.stats.min : M,
        max: A.stats && Number.isFinite(A.stats.max) ? A.stats.max : x,
        typeMin: M,
        typeMax: x,
        alphaMax: g === 4 && O.extraSamplesAreAlpha !== !1 ? x : void 0,
        settings: A.settings,
        nanColor: F,
        nodataValue: A.nodata,
        channels: g,
      })
    )
      return (
        (this._lastRenderUsedWebGL = !0),
        (this._lastRenderHistogram = null),
        r.placeholderImageData || new ImageData(1, 1)
      );
    let ee = Be.render(A.data, a, i, g, W, A.stats || { min: 0, max: 1 }, A.settings, O);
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
        C.note('tiff-open-level', `1/${i.reduction} ${i.width}x${i.height}`),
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
        d = Math.max(1, Number(o?.blockHeight || 1)),
        f =
          l * d * Math.max(1, Number(o?.samplesPerPixel || 1)) <= 2e6
            ? {
                x: Math.floor(a / l) * l,
                y: Math.floor(i / d) * d,
                width: Math.min(l, Math.max(1, Number(o?.width || a + 1) - Math.floor(a / l) * l)),
                height: Math.min(
                  d,
                  Math.max(1, Number(o?.height || i + 1) - Math.floor(i / d) * d)
                ),
              }
            : { x: a, y: i, width: 1, height: 1 },
        g = await this._decodeRegionRaw(s, f);
      if (n !== this._regionSourceGeneration || !g?.data?.length) return null;
      this._cacheRegionSamples(s, f.x, f.y, g);
      let u = this.readCachedFullResolutionPixel(a, i);
      if (u !== null) return u;
      let b = ((i - f.y) * g.width + a - f.x) * g.channels,
        y = Array.from(g.data.subarray(b, b + g.channels));
      if (y.length !== g.channels) return null;
      let _ = this._formatDeclaredSamples(y, g.sampleFormat, g.bitsPerSample);
      if (_ !== null) return _;
      let S = Number(g.sampleFormat ?? this.rawTiffData?.ifd?.t339);
      return y.map(D => (S === 3 ? D.toPrecision(4) : String(D))).join(' ');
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
        let { head: d, size: m } = this._fileStrips,
          f = J() || (await K()),
          g = await ie(d, f, t, r, { size: m, read: () => ht(n, t, r) });
        return n === this._rawFileToken && !r?.aborted ? g : null;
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
              d = await l(!this._regionWorkerPrimed);
            if (
              (!d?.ok &&
                this._regionWorkerPrimed &&
                ((this._regionWorkerPrimed = !1), (d = await l(!0))),
              d?.ok)
            ) {
              ((this._regionWorkerPrimed = !0), i(d.result));
              return;
            }
          }
          try {
            let l = J() || (await K());
            if (!l || typeof l.decode_tiff_region != 'function') {
              i(null);
              return;
            }
            let d = l.decode_tiff_region(new Uint8Array(n), e, t.x, t.y, t.width, t.height);
            i(ut(d));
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
        d = l.length,
        m = new Float32Array(o * n * d);
      for (let g = 0; g < o * n; g++) for (let u = 0; u < d; u++) m[g * d + u] = Number(l[u][g]);
      let f = s.getSampleFormat();
      return {
        width: o,
        height: n,
        channels: d,
        data: m,
        sourceRasters: l,
        bitsPerSample: Number(s.getBitsPerSample()),
        sampleFormat: Number(Array.isArray(f) ? f[0] : f),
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
      let d = this.settingsManager.settings,
        m = this.rawTiffData?.ifd?.t258 ?? i.bitsPerSample,
        f = this.rawTiffData?.ifd?.t339 ?? i.sampleFormat,
        g = this.selectableBandCount,
        u = g > 1 ? Math.min(c - 1, Math.max(0, this.displayBand)) : 0,
        b = c,
        y = l;
      if (g > 1 && c > 1) {
        let R = this.displayRgbBands || [u];
        ((b = R.length), (y = new Float32Array(o * n * b)));
        for (let M = 0; M < o * n; M++) for (let x = 0; x < b; x++) y[M * b + x] = l[M * c + R[x]];
      }
      let _ = !!d.rgbAs24BitGrayscale && b >= 3,
        S = Y(f, m),
        D = !S && m > 8;
      if (
        (_ !== this._lastStatisticsRgb24Mode && (this._lastStatistics = null),
        !this._lastStatistics && ve.needsStats(d))
      ) {
        let R = b === 2 ? 1 : Math.min(b, 3),
          M = 1 / 0,
          x = -1 / 0;
        for (let W = 0; W < o * n; W++) {
          if (_) {
            let A = W * b,
              h = y[A],
              X = y[A + 1],
              O = y[A + 2];
            if (h === this._gdalNodata || X === this._gdalNodata || O === this._gdalNodata)
              continue;
            let E = S ? ye(h, X, O) : be(h, X, O, D);
            (E < M && (M = E), E > x && (x = E));
            continue;
          }
          for (let A = 0; A < R; A++) {
            let h = y[W * b + A];
            !Number.isFinite(h) || h === this._gdalNodata || (h < M && (M = h), h > x && (x = h));
          }
        }
        Number.isFinite(M) &&
          Number.isFinite(x) &&
          ((this._lastStatistics = { min: M, max: x }),
          (this._lastStatisticsRgb24Mode = _),
          this.vscode?.postMessage?.({ type: 'stats', value: this._lastStatistics }));
      }
      if (r?.aborted) return null;
      let F = _ ? 0 : q(f, m),
        B = _ ? 16777215 : Q(f, m),
        I = (Array.isArray(f) ? f[0] : f) === 3,
        N = {
          data: y,
          width: o,
          height: n,
          channels: b,
          isFloat: I,
          settings: d,
          typeMin: F,
          typeMax: B,
          min: this._lastStatistics?.min ?? 0,
          max: this._lastStatistics?.max ?? 1,
          nanColor: this._getNanColor(d),
          nodataValue: this._gdalNodata,
        };
      if (
        s &&
        b === 1 &&
        (!d.displayColormap || d.displayColormap === 'none') &&
        this._regionWebglRenderer.canRender(N) &&
        (this._regionGpuCanvas || (this._regionGpuCanvas = document.createElement('canvas')),
        this._regionWebglRenderer.render(this._regionGpuCanvas, N))
      ) {
        let R = document.createElement('canvas');
        ((R.width = o), (R.height = n));
        let M = R.getContext('2d');
        if (M)
          return (M.drawImage(this._regionGpuCanvas, 0, 0), (R.dataset.renderBackend = 'webgl'), R);
      }
      return Be.render(y, o, n, b, I, this._lastStatistics || { min: 0, max: 1 }, d, {
        nanColor: this._getNanColor(d),
        uint16Samples: D,
        rgbAs24BitGrayscale: _,
        typeMin: F,
        typeMax: B,
        extraSamplesAreAlpha: g > 1 ? !1 : this._extraSamplesAreAlpha,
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
      d = a.t258,
      m = this.settingsManager.settings,
      f = [];
    if (l === 2) {
      let u = r * s;
      for (let b = 0; b < c; b++) f.push(i[o + b * u]);
    } else for (let u = 0; u < c; u++) f.push(i[o * c + u]);
    if (f.some(u => u === void 0)) return '';
    let g = this._formatDeclaredSamples(f, n, d);
    if (g !== null) return g;
    if (c === 1) {
      let u = i[o];
      return n === 3 ? u.toPrecision(4) : u.toString();
    } else if (c === 2) {
      let u = S => (n === 3 ? S.toPrecision(4) : S.toString()),
        b = this._extraSamplesAreAlpha === !0 ? '\u03B1' : 'C2',
        y,
        _;
      if (l === 2) {
        let S = r * s;
        ((y = i[o]), (_ = i[o + S]));
      } else ((y = i[o * 2]), (_ = i[o * 2 + 1]));
      if (m.normalizedFloatMode && n !== 3) {
        let S = q(n, d),
          D = Q(n, d) - S;
        return `${((y - S) / D).toPrecision(4)} ${b}:${((_ - S) / D).toPrecision(4)}`;
      }
      return `${u(y)} ${b}:${u(_)}`;
    } else if (c >= 3) {
      let u = f.map(b =>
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
