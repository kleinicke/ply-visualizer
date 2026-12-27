import { a as v } from './chunk-6Y7ET2FH.js';
import { b as x } from './chunk-WWVUOK6O.js';
import './chunk-LPBIDKCP.js';
import './chunk-XRCIYAHC.js';
import {
  E as b,
  H as A,
  a as R,
  j as D,
  t as I,
  v as S,
  w as _,
  x as w,
} from './chunk-XF3YXZL7.js';
import './chunk-QXUMA2UH.js';
import './chunk-63O3EI5O.js';
import './chunk-5WRMZNTB.js';
import './chunk-MUAYKGCU.js';
import './chunk-MKBZVUTJ.js';
import './chunk-7YTLNMHE.js';
import './chunk-KAAK36HW.js';
import './chunk-BTVPTV4Y.js';
var G = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1,
  M = class {
    captureDecoded() {
      let e = this._lastRaw;
      if (!e?.data) return null;
      let { width: t, height: s } = e,
        r = this._decodedStats;
      return {
        width: t,
        height: s,
        restore: () => {
          ((this._lastRaw = e),
            (this._decodedStats = r),
            (this._cachedStats = void 0),
            (this._cachedStatsRgb24Mode = !1),
            (this._isInitialLoad = !0),
            (this._pendingRenderData = {
              displayData: e.data,
              width: e.width,
              height: e.height,
              maxval: e.maxval,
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
        raster: R(this._lastRaw, { isFloat: !1, typeMax: this._lastRaw?.maxval || 255 }),
        readPixel: (e, t, s, r) => this.getColorAtPixel(e, t, s, r),
        pixelDisplay: 'byte',
      };
    }
    constructor(e, t) {
      ((this.settingsManager = e),
        (this.vscode = t),
        (this._lastRaw = null),
        (this._pendingRenderData = null),
        (this._isInitialLoad = !0),
        (this._cachedStats = void 0),
        (this._cachedStatsRgb24Mode = !1),
        (this._decodedStats = void 0),
        (this._lastRenderUsedWebGL = !1),
        (this._webglRenderer = new A()),
        (this.loadSignal = void 0),
        (this.decodeWorker = null));
    }
    async load(e) {
      let t = this.loadSignal,
        s = await b.takeSpeculativeDecode(e, t, 'ppm'),
        r;
      if (s?.ok) r = s.result;
      else {
        let h = s?.buffer instanceof ArrayBuffer ? s.buffer : await b.fetchArrayBuffer(e, t, 'ppm');
        if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
        let p = new Uint8Array(h, 0, Math.min(2, h.byteLength)),
          L = p.length === 2 && p[0] === 80 && p[1] === 53 ? null : this.decodeWorker;
        r = await b.decodeWithFallback(L, 'ppm', h, e, t, y => v(y) || x(y));
      }
      let {
          width: a,
          height: i,
          channels: n,
          data: l,
          numericDomain: d,
          formatLabel: c,
          stats: u,
        } = r,
        g = d.typeMax,
        m = l;
      ((this._cachedStats = void 0),
        (this._cachedStatsRgb24Mode = !1),
        (this._decodedStats = u),
        (this._lastRaw = { width: a, height: i, data: m, maxval: g, channels: n, format: c }));
      let o = document.createElement('canvas');
      if (((o.width = a), (o.height = i), this._isInitialLoad)) {
        (this._postFormatInfo(a, i, n, c, g),
          (this._pendingRenderData = {
            displayData: m,
            width: a,
            height: i,
            maxval: g,
            channels: n,
          }));
        let h = new ImageData(1, 1);
        return { canvas: o, imageData: h };
      }
      this._postFormatInfo(a, i, n, c, g);
      let f = this._toImageDataWithNormalization(m, a, i, g, n);
      return (this.vscode.postMessage({ type: 'refresh-status' }), { canvas: o, imageData: f });
    }
    _toImageDataWithNormalization(e, t, s, r, a = 1, i = {}) {
      this._lastRenderUsedWebGL = !1;
      let n = this.settingsManager.settings,
        l = (n.rgbAs24BitGrayscale ?? !1) && a === 3;
      this._cachedStatsRgb24Mode !== l && (this._cachedStats = void 0);
      let d = this._cachedStats;
      !d &&
        S.needsStats(n) &&
        (l
          ? (d = _.calculateIntegerStats(e, t, s, a, !0))
          : (d = this._decodedStats || _.calculateIntegerStats(e, t, s, a, !1)),
        (this._cachedStats = d),
        (this._cachedStatsRgb24Mode = l),
        this.vscode && d && this.vscode.postMessage({ type: 'stats', value: d }));
      let c = { rgbAs24BitGrayscale: l, typeMax: l ? 16777215 : r },
        u = l ? 16777215 : r;
      return i.targetCanvas &&
        this._webglRenderer.canRender({
          data: e,
          width: t,
          height: s,
          channels: a,
          isFloat: !1,
          settings: n,
        }) &&
        this._webglRenderer.render(i.targetCanvas, {
          data: e,
          width: t,
          height: s,
          channels: a,
          isFloat: !1,
          min: d && Number.isFinite(d.min) ? d.min : 0,
          max: d && Number.isFinite(d.max) ? d.max : u,
          typeMax: u,
          settings: n,
          nanColor: { r: 0, g: 0, b: 0 },
        })
        ? ((this._lastRenderUsedWebGL = !0), i.placeholderImageData || new ImageData(1, 1))
        : w.render(e, t, s, a, !1, d, n, c);
    }
    renderWithSettings(e = {}) {
      if (!this._lastRaw) return null;
      let { width: t, height: s, data: r, maxval: a, channels: i } = this._lastRaw;
      return this._toImageDataWithNormalization(r, t, s, a, i, e);
    }
    getColorAtPixel(e, t, s, r) {
      if (!this._lastRaw) return '';
      let { width: a, height: i, data: n, channels: l, maxval: d } = this._lastRaw;
      if (a !== s || i !== r) return '';
      let c = this.settingsManager.settings,
        u = (c.rgbAs24BitGrayscale ?? !1) && l === 3,
        g = c.normalizedFloatMode,
        m = t * a + e;
      if (u) {
        let o = m * 3;
        if (o >= 0 && o + 2 < n.length) {
          let f = I(n[o], n[o + 1], n[o + 2], n instanceof Uint16Array),
            h = c.scale24BitFactor || 1e3;
          return (f / h).toFixed(3);
        }
      } else if (l === 3) {
        let o = m * 3;
        if (o >= 0 && o + 2 < n.length) {
          let f = n[o],
            h = n[o + 1],
            p = n[o + 2];
          return `${f} ${h} ${p}`;
        }
      } else if (m >= 0 && m < n.length) {
        let o = n[m];
        return g ? (o / d).toPrecision(4) : o.toString();
      }
      return '';
    }
    _flipImageVertically(e, t, s) {
      let r = new e.constructor(e.length);
      for (let a = 0; a < s; a++)
        for (let i = 0; i < t; i++) {
          let n = a * t + i,
            l = (s - 1 - a) * t + i;
          r[l] = e[n];
        }
      return r;
    }
    _postFormatInfo(e, t, s, r, a) {
      this.vscode &&
        this.vscode.postMessage({
          type: 'formatInfo',
          value: {
            width: e,
            height: t,
            compression: 'None',
            predictor: 1,
            photometricInterpretation: s === 3 ? 2 : 1,
            planarConfig: 1,
            samplesPerPixel: s,
            bitsPerSample: a > 255 ? 16 : 8,
            sampleFormat: 1,
            formatLabel: r,
            maxval: a,
            formatType: 'ppm',
            isInitialLoad: this._isInitialLoad,
          },
        });
    }
    performDeferredRender(e = {}) {
      if (!this._pendingRenderData) return null;
      let { displayData: t, width: s, height: r, maxval: a, channels: i } = this._pendingRenderData;
      ((this._pendingRenderData = null),
        (this._isInitialLoad = !1),
        D.mark('ppm-deferred-render-start'));
      let n = this._toImageDataWithNormalization(t, s, r, a, i, e);
      return (this.vscode.postMessage({ type: 'refresh-status' }), n);
    }
  };
export { M as PpmProcessor };
