import { a as k, c as v } from './chunk-2MVLLTBA.js';
import './chunk-LPBIDKCP.js';
import { q as N } from './chunk-KEGJ7EXG.js';
import './chunk-HFSYDZK7.js';
import {
  E as b,
  H as A,
  a as I,
  f as S,
  j as R,
  t as M,
  u as F,
  v as w,
  w as _,
  x,
} from './chunk-MFXQO4YT.js';
import './chunk-QXUMA2UH.js';
import './chunk-KINXML5M.js';
import './chunk-7IQSHGC6.js';
import './chunk-QCRRPQ6Z.js';
import './chunk-3IZB25PJ.js';
import './chunk-FNCECGTO.js';
import './chunk-7YTLNMHE.js';
import './chunk-AMCIKVG7.js';
var L = class {
  constructor(e, a) {
    this.config = { formatLabel: 'NPY/NPZ' };
    this.metadata = {};
    this._workerCachedSource = '';
    ((this.settingsManager = e),
      (this.vscode = a),
      (this._lastRaw = null),
      (this._pendingRenderData = null),
      (this._isInitialLoad = !0),
      (this._cachedStats = void 0),
      (this._cachedStatsRgb24Mode = !1),
      (this._decodedStats = void 0),
      (this._lastRenderHistogram = null),
      (this._lastRenderUsedWebGL = !1),
      (this._webglRenderer = new A()),
      (this.loadSignal = void 0),
      (this.decodeWorker = null));
  }
  captureDecoded() {
    let e = this._lastRaw;
    if (!e || this.metadata?.selectors?.length) return null;
    let a = this.metadata || {},
      t = this._decodedStats;
    return {
      width: e.width,
      height: e.height,
      restore: () => {
        ((this._lastRaw = e),
          (this.metadata = a),
          (this._decodedStats = t),
          (this._cachedStats = void 0),
          (this._cachedStatsRgb24Mode = !1),
          (this._isInitialLoad = !0),
          (this._pendingRenderData = { data: e.data, width: e.width, height: e.height }));
      },
    };
  }
  resetForNewFile() {
    ((this._rangedFile = void 0),
      (this._workerCachedSource = ''),
      (this.metadata = {}),
      (this._isInitialLoad = !0),
      (this._pendingRenderData = null),
      (this._lastRaw = null));
  }
  get activeImage() {
    return {
      stats: this._cachedStats,
      histogram: this._lastRenderHistogram,
      typeMin: this._lastRaw?.numericDomain?.typeMin,
      raster: I(
        this._lastRaw,
        this._lastRaw?.numericDomain
          ? {
              isFloat: this._lastRaw.numericDomain.sampleFormat === 3,
              typeMax: this._lastRaw.numericDomain.typeMax,
              sourceNumericType: this._lastRaw.numericDomain.sourceNumericType,
            }
          : W(this._lastRaw?.dtype)
      ),
      readPixel: (e, a, t, i) => this.getColorAtPixel(e, a, t, i),
      pixelDisplay: 'float',
    };
  }
  async _decode(e, a, t) {
    let i = w.needsStats(this.settingsManager.settings);
    if ((a.rawNifti || a.rangedNpy) && this.decodeWorker && this._workerCachedSource !== e) {
      let m = a.rawNifti ? 'nifti' : 'npy',
        o = this._rangedFile?.src === e ? this._rangedFile : void 0,
        g = o?.bytesRead || 0;
      try {
        let u = o || (await v.openArray(e, m, t));
        if (
          u &&
          (await this.decodeWorker.start(),
          t?.throwIfAborted(),
          this.decodeWorker.canDecode(`${m}-ranged`))
        ) {
          let d = await u.decode(this.decodeWorker, m, { ...a, computeStats: i }, t);
          return (
            (this._rangedFile = u),
            (this._workerCachedSource = ''),
            R.note(`${m}-ranged-bytes`, String(u.bytesRead - g)),
            R.markWithTail(`fetch(${m})`, `decode-worker(${m})`, u.lastWorkerMs),
            d
          );
        }
      } catch (u) {
        if (t?.aborted || !(u instanceof k)) throw u;
      }
    }
    let n = await b.takeSpeculativeDecode(e, t, 'npy'),
      c = this._workerCachedSource === e && this.decodeWorker?.canDecode('npy'),
      r =
        n?.ok || c
          ? new ArrayBuffer(0)
          : n?.buffer instanceof ArrayBuffer
            ? n.buffer
            : await b.fetchArrayBuffer(e, t, 'npy');
    if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
    let h = { ...a, numpyDataset: !0, sourceCacheKey: e, computeStats: i },
      l;
    try {
      l = n?.ok
        ? n.result
        : await b.decodeWithFallback(this.decodeWorker, 'npy', r, e, t, (m, o) => N(m, o), h);
    } catch (m) {
      throw ((this._workerCachedSource = ''), m);
    }
    if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
    return (
      (this._workerCachedSource =
        l.sourceRetained !== !1 && (l.metadata?.arrays || a.niftiDataset) ? e : ''),
      l
    );
  }
  async load(e, a = {}) {
    let t = this.loadSignal;
    ((this._cachedStats = void 0), (this._cachedStatsRgb24Mode = !1));
    let i = await this._decode(e, a, t);
    (t?.throwIfAborted(), (this.metadata = i.metadata || {}));
    let { data: n, width: c, height: r, metadata: h, numericDomain: l, channels: m, stats: o } = i,
      g = (h && h.dtype) || '',
      u = this._lastRaw?.numericDomain;
    (u &&
      (u.sampleFormat !== l.sampleFormat || u.bitsPerSample !== l.bitsPerSample) &&
      (this._isInitialLoad = !0),
      (this._lastRaw = { width: c, height: r, data: n, dtype: g, numericDomain: l, channels: m }),
      (this._decodedStats = o));
    let d = document.createElement('canvas');
    if (
      ((d.width = c),
      (d.height = r),
      this._postFormatInfo(c, r, a.niftiDataset ? 'NIfTI' : 'NPY/NPZ'),
      this._isInitialLoad)
    ) {
      this._pendingRenderData = { data: n, width: c, height: r };
      let f = new ImageData(1, 1);
      return { canvas: d, imageData: f };
    }
    let s = this._toImageDataFloat(n, c, r);
    return (this.vscode.postMessage({ type: 'refresh-status' }), { canvas: d, imageData: s });
  }
  _toImageDataFloat(e, a, t, i = {}) {
    ((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1));
    let n = this._lastRaw?.channels || 1,
      c = this.settingsManager.settings,
      r = (c.rgbAs24BitGrayscale ?? !1) && n === 3,
      h = this._lastRaw?.numericDomain,
      l = (h?.sampleFormat ?? 3) === 3,
      m = c.normalization?.gammaMode || !1;
    this._cachedStatsRgb24Mode !== r && (this._cachedStats = void 0);
    let o = this._cachedStats;
    !o &&
      w.needsStats(c) &&
      (r
        ? (o = _.calculateIntegerStats(e, a, t, n, !0))
        : (o =
            this._decodedStats ||
            (e instanceof Float32Array
              ? _.calculateFloatStats(e, a, t, n)
              : _.calculateIntegerStats(e, a, t, n, !1))),
      (this._cachedStats = o),
      (this._cachedStatsRgb24Mode = r),
      this.vscode && o && this.vscode.postMessage({ type: 'stats', value: o }));
    let g = this._getNanColor(c),
      u = r ? 16777215 : l ? void 0 : h?.typeMax,
      d = u ?? 1,
      s = r || l ? 0 : (h?.typeMin ?? 0);
    if (
      i.targetCanvas &&
      this._webglRenderer.canRender({
        data: e,
        width: a,
        height: t,
        channels: n,
        isFloat: l,
        settings: c,
        collectHistogram: i.collectHistogram === !0,
      }) &&
      this._webglRenderer.render(i.targetCanvas, {
        data: e,
        width: a,
        height: t,
        min: o && Number.isFinite(o.min) ? o.min : s,
        max: o && Number.isFinite(o.max) ? o.max : d,
        typeMin: s,
        typeMax: d,
        alphaMax: n === 4 ? d : void 0,
        settings: c,
        nanColor: g,
        channels: n,
        isFloat: l,
      })
    )
      return ((this._lastRenderUsedWebGL = !0), i.placeholderImageData || new ImageData(1, 1));
    let f = {
        nanColor: g,
        rgbAs24BitGrayscale: r,
        flipY: !1,
        typeMin: s,
        typeMax: u,
        collectHistogram: i.collectHistogram === !0,
      },
      p = x.render(e, a, t, n, l, o || { min: 0, max: 1 }, c, f);
    return ((this._lastRenderHistogram = f.renderHistogramResult || null), p);
  }
  renderWithSettings(e = {}) {
    if (!this._lastRaw) return null;
    let { width: a, height: t, data: i } = this._lastRaw;
    return this._toImageDataFloat(i, a, t, e);
  }
  getColorAtPixel(e, a, t, i) {
    if (!this._lastRaw) return '';
    let { width: n, height: c, data: r, channels: h, numericDomain: l } = this._lastRaw;
    if (n !== t || c !== i) return '';
    let m = a * n + e,
      o = this.settingsManager.settings,
      g = (o.rgbAs24BitGrayscale ?? !1) && h === 3,
      u = o.normalizedFloatMode,
      d = s =>
        Number.isNaN(s)
          ? 'NaN'
          : s === 1 / 0
            ? 'Inf'
            : s === -1 / 0
              ? '-Inf'
              : parseFloat(s.toFixed(6)).toString();
    if (g) {
      let s = m * 3,
        f =
          r instanceof Float32Array
            ? F(r[s], r[s + 1], r[s + 2])
            : M(r[s], r[s + 1], r[s + 2], r instanceof Uint16Array),
        p = o.scale24BitFactor || 1e3;
      return (f / p).toFixed(3);
    } else if (h === 3) {
      let s = m * 3,
        f = r[s + 0],
        p = r[s + 1],
        y = r[s + 2];
      return `${d(f)} ${d(p)} ${d(y)}`;
    } else if (h === 4) {
      let s = m * 4,
        f = r[s + 0],
        p = r[s + 1],
        y = r[s + 2],
        C = r[s + 3];
      return `${d(f)} ${d(p)} ${d(y)} \u03B1:${d(C)}`;
    } else {
      let s = r[m];
      if (u && l && l.sampleFormat !== 3 && Number.isFinite(s)) {
        let { typeMin: f, typeMax: p } = l;
        return d((s - f) / (p - f));
      }
      return d(s);
    }
    return '';
  }
  _postFormatInfo(e, a, t) {
    if (!this.vscode) return;
    let i = this._lastRaw?.numericDomain,
      n = i?.bitsPerSample ?? 32,
      c = i?.sampleFormat ?? 3,
      r = this._lastRaw?.channels || 1,
      h = 'npy';
    (c === 3 ? (h = 'npy-float') : (c === 1 || c === 2) && (h = 'npy-uint'),
      this.vscode.postMessage({
        type: 'formatInfo',
        value: {
          width: e,
          height: a,
          compression: '1',
          predictor: 3,
          photometricInterpretation: r >= 3 ? 2 : 1,
          planarConfig: 1,
          samplesPerPixel: r,
          bitsPerSample: n,
          sampleFormat: c,
          ...this.metadata,
          typeMin: i?.typeMin,
          typeMax: i?.typeMax,
          floatCarrier: this._lastRaw?.data instanceof Float32Array,
          formatLabel: t,
          formatType: h,
          isInitialLoad: this._isInitialLoad,
        },
      }));
  }
  performDeferredRender(e = {}) {
    if (!this._pendingRenderData) return null;
    let { data: a, width: t, height: i } = this._pendingRenderData;
    ((this._pendingRenderData = null), (this._isInitialLoad = !1));
    let n = this._toImageDataFloat(a, t, i, e);
    return (this.vscode.postMessage({ type: 'refresh-status' }), n);
  }
  _getNanColor(e) {
    return S(e);
  }
};
function W(D) {
  let e = String(D || '').toLowerCase(),
    a = e.match(/^[<>=|]?([fiu])(\d+)$/),
    t = a ? Number(a[2]) * 8 : parseInt(e.replace(/\D/g, ''), 10) || 8;
  if (e.includes('f'))
    return {
      isFloat: !0,
      typeMax: 1,
      sourceNumericType: t <= 16 ? 'float16' : t <= 32 ? 'float32' : 'float64',
    };
  let n = `${(a ? a[1] === 'i' : e.includes('i') && !e.includes('u')) ? 'int' : 'uint'}${t <= 8 ? 8 : t <= 16 ? 16 : 32}`;
  return { isFloat: !1, typeMax: t >= 16 ? 65535 : 255, sourceNumericType: n };
}
export { L as NpyProcessor };
