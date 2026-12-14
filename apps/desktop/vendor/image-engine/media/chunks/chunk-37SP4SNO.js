import { b as I } from './chunk-6Y7ET2FH.js';
import { a as y } from './chunk-WWVUOK6O.js';
import { E as h, H as D, a as f, f as p, v as _, w as b, x as R } from './chunk-XF3YXZL7.js';
var S = class {
  captureDecoded() {
    let e = this._lastRaw;
    if (!e?.data) return null;
    let { width: t, height: n } = e,
      r = this._decodedStats;
    return {
      width: t,
      height: n,
      restore: () => {
        ((this._lastRaw = e),
          (this._decodedStats = r),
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
      readPixel: (e, t, n, r) => this.getColorAtPixel(e, t, n, r),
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
      n = await h.takeSpeculativeDecode(e, t, 'pfm'),
      r;
    if (n?.ok) r = n.result;
    else {
      let u = n?.buffer instanceof ArrayBuffer ? n.buffer : await h.fetchArrayBuffer(e, t, 'pfm');
      if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
      r = await h.decodeWithFallback(
        this.decodeWorker,
        'pfm',
        u,
        e,
        t,
        g => I(g) || y(g, { topDown: !0 })
      );
    }
    let { width: a, height: s, channels: d, data: m, stats: l } = r,
      i = m;
    ((this._cachedStats = void 0),
      (this._decodedStats = l),
      (this._lastRaw = { width: a, height: s, data: i, channels: d }));
    let o = document.createElement('canvas');
    if (((o.width = a), (o.height = s), this._isInitialLoad)) {
      (this._postFormatInfo(a, s, d, 'PFM'),
        (this._pendingRenderData = { displayData: i, width: a, height: s, channels: d }));
      let u = new ImageData(1, 1);
      return { canvas: o, imageData: u };
    }
    this._postFormatInfo(a, s, d, 'PFM');
    let c = this._toImageDataFloat(i, a, s, d);
    return (this.vscode.postMessage({ type: 'refresh-status' }), { canvas: o, imageData: c });
  }
  _toImageDataFloat(e, t, n, r = 1, a = {}) {
    ((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1));
    let s = this.settingsManager.settings,
      d = s.normalization?.gammaMode || !1,
      m = a.typeMin ?? 0,
      l = a.typeMax ?? 1,
      i = this._cachedStats;
    !i &&
      _.needsStats(s) &&
      ((i = this._decodedStats || b.calculateFloatStats(e, t, n, r)),
      (this._cachedStats = i),
      this.vscode && i && this.vscode.postMessage({ type: 'stats', value: i }));
    let o = this._getNanColor(s);
    if (
      a.targetCanvas &&
      this._webglRenderer.canRender({
        data: e,
        width: t,
        height: n,
        channels: r,
        isFloat: !0,
        settings: s,
        collectHistogram: a.collectHistogram === !0,
      }) &&
      this._webglRenderer.render(a.targetCanvas, {
        data: e,
        width: t,
        height: n,
        min: i && Number.isFinite(i.min) ? i.min : 0,
        max: i && Number.isFinite(i.max) ? i.max : 1,
        typeMin: m,
        typeMax: l,
        settings: s,
        nanColor: o,
        channels: r,
      })
    )
      return ((this._lastRenderUsedWebGL = !0), a.placeholderImageData || new ImageData(1, 1));
    let c = { nanColor: o, collectHistogram: a.collectHistogram === !0, typeMin: m, typeMax: l },
      u = R.render(e, t, n, r, !0, i || { min: 0, max: 1 }, s, c);
    return ((this._lastRenderHistogram = c.renderHistogramResult || null), u);
  }
  getColorAtPixel(e, t, n, r) {
    if (!this._lastRaw) return '';
    let { width: a, height: s, data: d, channels: m } = this._lastRaw;
    if (a !== n || s !== r) return '';
    let l = t * a + e,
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
        let c = d[o],
          u = d[o + 1],
          g = d[o + 2];
        return `${i(c)} ${i(u)} ${i(g)}`;
      }
    } else {
      let o = d[l];
      return i(o);
    }
    return '';
  }
  _getNanColor(e) {
    return p(e);
  }
  _postFormatInfo(e, t, n, r) {
    this.vscode &&
      this.vscode.postMessage({
        type: 'formatInfo',
        value: {
          width: e,
          height: t,
          compression: '1',
          predictor: 3,
          photometricInterpretation: n === 3 ? 2 : 1,
          planarConfig: 1,
          samplesPerPixel: n,
          bitsPerSample: 32,
          sampleFormat: 3,
          formatLabel: r,
          formatType: 'pfm',
          isInitialLoad: this._isInitialLoad,
        },
      });
  }
  performDeferredRender(e = {}) {
    if (!this._pendingRenderData) return null;
    let { displayData: t, width: n, height: r, channels: a } = this._pendingRenderData;
    ((this._pendingRenderData = null), (this._isInitialLoad = !1));
    let s = this._toImageDataFloat(t, n, r, a, e);
    return (this.vscode.postMessage({ type: 'refresh-status' }), s);
  }
  renderWithSettings(e = {}) {
    if (!this._lastRaw) return null;
    let { width: t, height: n, data: r, channels: a } = this._lastRaw;
    return this._toImageDataFloat(r, t, n, a, e);
  }
  updateSettings(e) {
    (this.settingsManager.updateSettings(e),
      e.normalization?.autoNormalize !==
        this.settingsManager.settings.normalization?.autoNormalize && (this._cachedStats = void 0),
      this.vscode && this.vscode.postMessage({ type: 'settings-updated' }));
  }
  _flipImageVertically(e, t, n, r = 1) {
    let a = new Float32Array(e.length);
    for (let s = 0; s < n; s++)
      for (let d = 0; d < t; d++)
        if (r === 3) {
          let m = (s * t + d) * 3,
            l = ((n - 1 - s) * t + d) * 3;
          ((a[l] = e[m]), (a[l + 1] = e[m + 1]), (a[l + 2] = e[m + 2]));
        } else {
          let m = s * t + d,
            l = (n - 1 - s) * t + d;
          a[l] = e[m];
        }
    return a;
  }
};
export { S as a };
