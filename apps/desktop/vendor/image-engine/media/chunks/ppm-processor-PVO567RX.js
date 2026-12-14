import { a as v } from './chunk-6BF5LBXS.js';
import './chunk-LPBIDKCP.js';
import { d as x } from './chunk-KEGJ7EXG.js';
import './chunk-HFSYDZK7.js';
import {
  E as b,
  H as A,
  a as R,
  j as D,
  t as I,
  v as S,
  w as _,
  x as w,
} from './chunk-MFXQO4YT.js';
import './chunk-QXUMA2UH.js';
import './chunk-KINXML5M.js';
import './chunk-7IQSHGC6.js';
import './chunk-QCRRPQ6Z.js';
import './chunk-3IZB25PJ.js';
import './chunk-MUAYKGCU.js';
import './chunk-FNCECGTO.js';
import './chunk-7YTLNMHE.js';
import './chunk-AMCIKVG7.js';
var z = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1,
  M = class {
    captureDecoded() {
      let e = this._lastRaw;
      if (!e?.data) return null;
      let { width: n, height: s } = e,
        i = this._decodedStats;
      return {
        width: n,
        height: s,
        restore: () => {
          ((this._lastRaw = e),
            (this._decodedStats = i),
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
        readPixel: (e, n, s, i) => this.getColorAtPixel(e, n, s, i),
        pixelDisplay: 'byte',
      };
    }
    constructor(e, n) {
      ((this.settingsManager = e),
        (this.vscode = n),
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
      let n = this.loadSignal,
        s = await b.takeSpeculativeDecode(e, n, 'ppm'),
        i;
      if (s?.ok) i = s.result;
      else {
        let c = s?.buffer instanceof ArrayBuffer ? s.buffer : await b.fetchArrayBuffer(e, n, 'ppm');
        if (n?.aborted) throw new DOMException('Load superseded', 'AbortError');
        let f = new Uint8Array(c, 0, Math.min(2, c.byteLength)),
          F = f.length === 2 && f[0] === 80 && f[1] === 53 ? null : this.decodeWorker;
        i = await b.decodeWithFallback(F, 'ppm', c, e, n, y => v(y) || x(y));
      }
      let {
          width: a,
          height: o,
          channels: t,
          data: l,
          numericDomain: d,
          formatLabel: g,
          stats: p,
        } = i,
        u = d.typeMax,
        m = l;
      ((this._cachedStats = void 0),
        (this._cachedStatsRgb24Mode = !1),
        (this._decodedStats = p),
        (this._lastRaw = { width: a, height: o, data: m, maxval: u, channels: t, format: g }));
      let r = document.createElement('canvas');
      if (((r.width = a), (r.height = o), this._isInitialLoad)) {
        (this._postFormatInfo(a, o, t, g, u),
          (this._pendingRenderData = {
            displayData: m,
            width: a,
            height: o,
            maxval: u,
            channels: t,
          }));
        let c = new ImageData(1, 1);
        return { canvas: r, imageData: c };
      }
      this._postFormatInfo(a, o, t, g, u);
      let h = this._toImageDataWithNormalization(m, a, o, u, t);
      return (this.vscode.postMessage({ type: 'refresh-status' }), { canvas: r, imageData: h });
    }
    _toImageDataWithNormalization(e, n, s, i, a = 1, o = {}) {
      this._lastRenderUsedWebGL = !1;
      let t = this.settingsManager.settings,
        l = (t.rgbAs24BitGrayscale ?? !1) && a === 3;
      this._cachedStatsRgb24Mode !== l && (this._cachedStats = void 0);
      let d = this._cachedStats;
      !d &&
        S.needsStats(t) &&
        (l
          ? (d = _.calculateIntegerStats(e, n, s, a, !0))
          : (d = this._decodedStats || _.calculateIntegerStats(e, n, s, a, !1)),
        (this._cachedStats = d),
        (this._cachedStatsRgb24Mode = l),
        this.vscode && d && this.vscode.postMessage({ type: 'stats', value: d }));
      let g = { rgbAs24BitGrayscale: l, typeMax: l ? 16777215 : i },
        p = l ? 16777215 : i;
      return o.targetCanvas &&
        this._webglRenderer.canRender({
          data: e,
          width: n,
          height: s,
          channels: a,
          isFloat: !1,
          settings: t,
        }) &&
        this._webglRenderer.render(o.targetCanvas, {
          data: e,
          width: n,
          height: s,
          channels: a,
          isFloat: !1,
          min: d && Number.isFinite(d.min) ? d.min : 0,
          max: d && Number.isFinite(d.max) ? d.max : p,
          typeMax: p,
          alphaMax: a === 4 ? i : void 0,
          settings: t,
          nanColor: { r: 0, g: 0, b: 0 },
        })
        ? ((this._lastRenderUsedWebGL = !0), o.placeholderImageData || new ImageData(1, 1))
        : w.render(e, n, s, a, !1, d, t, g);
    }
    renderWithSettings(e = {}) {
      if (!this._lastRaw) return null;
      let { width: n, height: s, data: i, maxval: a, channels: o } = this._lastRaw;
      return this._toImageDataWithNormalization(i, n, s, a, o, e);
    }
    getColorAtPixel(e, n, s, i) {
      if (!this._lastRaw) return '';
      let { width: a, height: o, data: t, channels: l, maxval: d } = this._lastRaw;
      if (a !== s || o !== i) return '';
      let g = this.settingsManager.settings,
        p = (g.rgbAs24BitGrayscale ?? !1) && l === 3,
        u = g.normalizedFloatMode,
        m = n * a + e;
      if (p) {
        let r = m * 3;
        if (r >= 0 && r + 2 < t.length) {
          let h = I(t[r], t[r + 1], t[r + 2], t instanceof Uint16Array),
            c = g.scale24BitFactor || 1e3;
          return (h / c).toFixed(3);
        }
      } else if (l >= 3) {
        let r = m * l;
        if (r >= 0 && r + l - 1 < t.length) {
          let h = t[r],
            c = t[r + 1],
            f = t[r + 2];
          return l === 4 ? `${h} ${c} ${f} \u03B1:${(t[r + 3] / d).toFixed(2)}` : `${h} ${c} ${f}`;
        }
      } else if (l === 2) {
        let r = m * 2;
        if (r >= 0 && r + 1 < t.length) {
          let h = t[r];
          return `${u ? (h / d).toPrecision(4) : h.toString()} \u03B1:${(t[r + 1] / d).toFixed(2)}`;
        }
      } else if (m >= 0 && m < t.length) {
        let r = t[m];
        return u ? (r / d).toPrecision(4) : r.toString();
      }
      return '';
    }
    _flipImageVertically(e, n, s) {
      let i = new e.constructor(e.length);
      for (let a = 0; a < s; a++)
        for (let o = 0; o < n; o++) {
          let t = a * n + o,
            l = (s - 1 - a) * n + o;
          i[l] = e[t];
        }
      return i;
    }
    _postFormatInfo(e, n, s, i, a) {
      this.vscode &&
        this.vscode.postMessage({
          type: 'formatInfo',
          value: {
            width: e,
            height: n,
            compression: 'None',
            predictor: 1,
            photometricInterpretation: s >= 3 ? 2 : 1,
            planarConfig: 1,
            samplesPerPixel: s,
            bitsPerSample: a > 255 ? 16 : 8,
            sampleFormat: 1,
            formatLabel: i,
            maxval: a,
            formatType: 'ppm',
            isInitialLoad: this._isInitialLoad,
          },
        });
    }
    performDeferredRender(e = {}) {
      if (!this._pendingRenderData) return null;
      let { displayData: n, width: s, height: i, maxval: a, channels: o } = this._pendingRenderData;
      ((this._pendingRenderData = null),
        (this._isInitialLoad = !1),
        D.mark('ppm-deferred-render-start'));
      let t = this._toImageDataWithNormalization(n, s, i, a, o, e);
      return (this.vscode.postMessage({ type: 'refresh-status' }), t);
    }
  };
export { M as PpmProcessor };
