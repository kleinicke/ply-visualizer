import { b as F } from './chunk-6BF5LBXS.js';
import { a as I } from './chunk-KEGJ7EXG.js';
import { a as S } from './chunk-QX43L5RX.js';
import { E as p, H as D, a as f, f as _, v as b, w as y, x as R } from './chunk-MFXQO4YT.js';
var w = class {
  captureDecoded() {
    let e = this._lastRaw;
    if (!e?.data) return null;
    let { width: t, height: a } = e,
      s = this._decodedStats;
    return {
      width: t,
      height: a,
      restore: () => {
        ((this._lastRaw = e),
          (this._decodedStats = s),
          (this._cachedStats = void 0),
          (this._isInitialLoad = !0),
          (this._pendingRenderData = {
            displayData: e.data,
            width: e.width,
            height: e.height,
            channels: e.channels,
          }));
      },
    };
  }
  resetForNewFile() {
    ((this._isInitialLoad = !0), (this._pendingRenderData = null), (this._lastRaw = null));
  }
  get activeImage() {
    return {
      stats: this._cachedStats,
      histogram: this._lastRenderHistogram,
      raster: f(this._lastRaw, { isFloat: !0, typeMax: 1 }),
      readPixel: (e, t, a, s) => this.getColorAtPixel(e, t, a, s),
      pixelDisplay: 'float',
    };
  }
  constructor(e, t) {
    ((this.settingsManager = e),
      (this.vscode = t),
      (this._lastRaw = null),
      (this._pendingRenderData = null),
      (this._isInitialLoad = !0),
      (this._cachedStats = void 0),
      (this._decodedStats = void 0),
      (this._lastRenderHistogram = null),
      (this._lastRenderUsedWebGL = !1),
      (this._webglRenderer = new D()),
      (this.loadSignal = void 0),
      (this.decodeWorker = null));
  }
  async load(e) {
    let t = this.loadSignal,
      a = await p.takeSpeculativeDecode(e, t, 'pfm'),
      s;
    if (a?.ok) s = a.result;
    else {
      let u = a?.buffer instanceof ArrayBuffer ? a.buffer : await p.fetchArrayBuffer(e, t, 'pfm');
      if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
      s = await p.decodeWithFallback(
        this.decodeWorker,
        'pfm',
        u,
        e,
        t,
        c => F(c) || I(c, { topDown: !0 })
      );
    }
    let { width: n, height: r, channels: d, data: m, stats: l } = s,
      i = m;
    ((this._cachedStats = void 0),
      (this._decodedStats = l),
      (this._lastRaw = { width: n, height: r, data: i, channels: d }));
    let o = document.createElement('canvas');
    if (((o.width = n), (o.height = r), this._isInitialLoad)) {
      (this._postFormatInfo(n, r, d, 'PFM'),
        (this._pendingRenderData = { displayData: i, width: n, height: r, channels: d }));
      let u = new ImageData(1, 1);
      return { canvas: o, imageData: u };
    }
    this._postFormatInfo(n, r, d, 'PFM');
    let g = this._toImageDataFloat(i, n, r, d);
    return (this.vscode.postMessage({ type: 'refresh-status' }), { canvas: o, imageData: g });
  }
  _toImageDataFloat(e, t, a, s = 1, n = {}) {
    ((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1));
    let r = this.settingsManager.settings,
      d = r.normalization?.gammaMode || !1,
      m = n.typeMin ?? 0,
      l = n.typeMax ?? 1,
      i = this._cachedStats;
    !i &&
      b.needsStats(r) &&
      ((i = this._decodedStats || y.calculateFloatStats(e, t, a, s)),
      (this._cachedStats = i),
      this.vscode && i && this.vscode.postMessage({ type: 'stats', value: i }));
    let o = this._displayMirror(m, l);
    if (o) {
      let h = S({
        data: e,
        channels: s,
        isFloat: o.isFloat,
        pivot: o.pivot,
        settings: r,
        stats: i ?? null,
        nodata: void 0,
      });
      ((e = h.data), (r = h.settings), (i = h.stats ?? void 0));
    }
    let g = n.collectHistogram === !0 && !o,
      u = this._getNanColor(r);
    if (
      n.targetCanvas &&
      this._webglRenderer.canRender({
        data: e,
        width: t,
        height: a,
        channels: s,
        isFloat: !0,
        settings: r,
        collectHistogram: g,
      }) &&
      this._webglRenderer.render(n.targetCanvas, {
        data: e,
        width: t,
        height: a,
        min: i && Number.isFinite(i.min) ? i.min : 0,
        max: i && Number.isFinite(i.max) ? i.max : 1,
        typeMin: m,
        typeMax: l,
        settings: r,
        nanColor: u,
        channels: s,
      })
    )
      return ((this._lastRenderUsedWebGL = !0), n.placeholderImageData || new ImageData(1, 1));
    let c = { nanColor: u, collectHistogram: g, typeMin: m, typeMax: l },
      M = R.render(e, t, a, s, !0, i || { min: 0, max: 1 }, r, c);
    return ((this._lastRenderHistogram = c.renderHistogramResult || null), M);
  }
  _displayMirror(e, t) {
    return null;
  }
  getColorAtPixel(e, t, a, s) {
    if (!this._lastRaw) return '';
    let { width: n, height: r, data: d, channels: m } = this._lastRaw;
    if (n !== a || r !== s) return '';
    let l = t * n + e,
      i = o =>
        Number.isNaN(o)
          ? 'NaN'
          : o === 1 / 0
            ? 'Inf'
            : o === -1 / 0
              ? '-Inf'
              : parseFloat(o.toFixed(6)).toString();
    if (m === 3) {
      let o = l * 3;
      if (o >= 0 && o + 2 < d.length) {
        let g = d[o],
          u = d[o + 1],
          c = d[o + 2];
        return `${i(g)} ${i(u)} ${i(c)}`;
      }
    } else {
      let o = d[l];
      return i(o);
    }
    return '';
  }
  _getNanColor(e) {
    return _(e);
  }
  _postFormatInfo(e, t, a, s) {
    this.vscode &&
      this.vscode.postMessage({
        type: 'formatInfo',
        value: {
          width: e,
          height: t,
          compression: '1',
          predictor: 3,
          photometricInterpretation: a === 3 ? 2 : 1,
          planarConfig: 1,
          samplesPerPixel: a,
          bitsPerSample: 32,
          sampleFormat: 3,
          formatLabel: s,
          formatType: 'pfm',
          isInitialLoad: this._isInitialLoad,
        },
      });
  }
  performDeferredRender(e = {}) {
    if (!this._pendingRenderData) return null;
    let { displayData: t, width: a, height: s, channels: n } = this._pendingRenderData;
    ((this._pendingRenderData = null), (this._isInitialLoad = !1));
    let r = this._toImageDataFloat(t, a, s, n, e);
    return (this.vscode.postMessage({ type: 'refresh-status' }), r);
  }
  renderWithSettings(e = {}) {
    if (!this._lastRaw) return null;
    let { width: t, height: a, data: s, channels: n } = this._lastRaw;
    return this._toImageDataFloat(s, t, a, n, e);
  }
  updateSettings(e) {
    (this.settingsManager.updateSettings(e),
      e.normalization?.autoNormalize !==
        this.settingsManager.settings.normalization?.autoNormalize && (this._cachedStats = void 0),
      this.vscode && this.vscode.postMessage({ type: 'settings-updated' }));
  }
  _flipImageVertically(e, t, a, s = 1) {
    let n = new Float32Array(e.length);
    for (let r = 0; r < a; r++)
      for (let d = 0; d < t; d++)
        if (s === 3) {
          let m = (r * t + d) * 3,
            l = ((a - 1 - r) * t + d) * 3;
          ((n[l] = e[m]), (n[l + 1] = e[m + 1]), (n[l + 2] = e[m + 2]));
        } else {
          let m = r * t + d,
            l = (a - 1 - r) * t + d;
          n[l] = e[m];
        }
    return n;
  }
};
export { w as a };
