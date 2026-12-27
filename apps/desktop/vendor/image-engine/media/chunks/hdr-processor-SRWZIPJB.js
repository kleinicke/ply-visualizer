import {
  E as D,
  H as k,
  a as E,
  f as L,
  j as I,
  v as C,
  w as N,
  x as T,
} from './chunk-XF3YXZL7.js';
import './chunk-QXUMA2UH.js';
import './chunk-63O3EI5O.js';
import { d as H, l as P, m as W } from './chunk-5WRMZNTB.js';
import { g as A, h as B } from './chunk-5VSYF3AF.js';
import './chunk-MUAYKGCU.js';
import './chunk-MKBZVUTJ.js';
import './chunk-7YTLNMHE.js';
import { a as j, b as J } from './chunk-BTVPTV4Y.js';
var O = j((Z, G) => {
  var V = '#\\?RADIANCE',
    $ = '#.*',
    z = 'EXPOSURE=\\s*([0-9]*[.][0-9]*)',
    X = 'FORMAT=32-bit_rle_rgbe',
    Y = '-Y ([0-9]+) \\+X ([0-9]+)';
  function q(p, e, t, o, r, s) {
    var n = new Array(4),
      g = null,
      a,
      l,
      d,
      i = new Array(2),
      u = p.length;
    function h(m) {
      var f = 0;
      do m[f++] = p[o];
      while (++o < u && f < m.length);
      return f;
    }
    function _(m, f, b) {
      var w = 0;
      do m[f + w++] = p[o];
      while (++o < u && w < b);
      return w;
    }
    function F(m, f, b, w) {
      var v = 4 * w,
        R = _(f, b, v);
      if (R < v) throw new Error('Error reading raw pixels: got ' + R + ' bytes, expected ' + v);
    }
    for (; s > 0;) {
      if (h(n) < n.length) throw new Error('Error reading bytes: expected ' + n.length);
      if (n[0] != 2 || n[1] != 2 || (n[2] & 128) != 0) {
        ((e[t++] = n[0]), (e[t++] = n[1]), (e[t++] = n[2]), (e[t++] = n[3]), F(p, e, t, r * s - 1));
        return;
      }
      if ((((n[2] & 255) << 8) | (n[3] & 255)) != r)
        throw new Error(
          'Wrong scanline width ' + (((n[2] & 255) << 8) | (n[3] & 255)) + ', expected ' + r
        );
      (g == null && (g = new Array(4 * r)), (a = 0));
      for (var c = 0; c < 4; c++)
        for (l = (c + 1) * r; a < l;) {
          if (h(i) < i.length) throw new Error('Error reading 2-byte buffer');
          if ((i[0] & 255) > 128) {
            if (((d = (i[0] & 255) - 128), d == 0 || d > l - a))
              throw new Error('Bad scanline data');
            for (; d-- > 0;) g[a++] = i[1];
          } else {
            if (((d = i[0] & 255), d == 0 || d > l - a)) throw new Error('Bad scanline data');
            if (((g[a++] = i[1]), --d > 0)) {
              if (_(g, a, d) < d) throw new Error('Error reading non-run data');
              a += d;
            }
          }
        }
      for (var c = 0; c < r; c++)
        ((e[t + 0] = g[c]),
          (e[t + 1] = g[c + r]),
          (e[t + 2] = g[c + 2 * r]),
          (e[t + 3] = g[c + 3 * r]),
          (t += 4));
      s--;
    }
  }
  function K(p) {
    p instanceof ArrayBuffer && (p = new Uint8Array(p));
    var e = 0,
      t = p.length,
      o = 10;
    function r() {
      var M = '';
      do {
        var x = p[e];
        if (x == o) {
          ++e;
          break;
        }
        M += String.fromCharCode(x);
      } while (++e < t);
      return M;
    }
    for (var s = 0, n = 0, g = 1, a = 1, l = !1, d = 0; d < 20; d++) {
      var i = r(),
        u;
      if (!(u = i.match(V))) {
        if ((u = i.match(X))) l = !0;
        else if ((u = i.match(z))) g = Number(u[1]);
        else if (!(u = i.match($))) {
          if ((u = i.match(Y))) {
            ((n = Number(u[1])), (s = Number(u[2])));
            break;
          }
        }
      }
    }
    if (!l) throw new Error('File is not run length encoded!');
    var h = new Uint8Array(s * n * 4),
      _ = s,
      F = n;
    q(p, h, 0, e, _, F);
    for (var c = new Float32Array(s * n * 4), m = 0; m < h.length; m += 4) {
      var f = h[m + 0] / 255,
        b = h[m + 1] / 255,
        w = h[m + 2] / 255,
        v = h[m + 3],
        R = Math.pow(2, v - 128);
      ((f *= R), (b *= R), (w *= R));
      var y = m;
      ((c[y + 0] = f), (c[y + 1] = b), (c[y + 2] = w), (c[y + 3] = 1));
    }
    return { shape: [s, n], exposure: g, gamma: a, data: c };
  }
  G.exports = K;
});
var S = J(O());
var Q = 1024 * 1024,
  U = class {
    captureDecoded() {
      let e = this._lastRaw;
      if (!e) return null;
      let t = this._lastAllTags;
      return {
        width: e.width,
        height: e.height,
        restore: () => {
          (this.resetForNewFile(),
            (this._lastRaw = e),
            (this._lastAllTags = t),
            (this._pendingRenderData = e));
        },
      };
    }
    resetForNewFile() {
      ((this._isInitialLoad = !0),
        (this._pendingRenderData = null),
        (this._lastRaw = null),
        (this._lastAllTags = []),
        (this._cachedStats = void 0),
        (this._lastRenderHistogram = null),
        (this._lastDecodeInfo = null));
    }
    get activeImage() {
      let e = this._lastRaw;
      return {
        stats: this._cachedStats,
        histogram: this._lastRenderHistogram,
        get raster() {
          return E(e, { isFloat: !0, typeMax: 1 });
        },
        readPixel: (t, o, r, s) => this.getColorAtPixel(t, o, r, s),
        pixelDisplay: 'float',
      };
    }
    constructor(e, t) {
      ((this.settingsManager = e),
        (this.vscode = t),
        (this._lastRaw = null),
        (this._lastAllTags = []),
        (this._pendingRenderData = null),
        (this._isInitialLoad = !0),
        (this._cachedStats = void 0),
        (this._lastRenderHistogram = null),
        (this._lastRenderUsedWebGL = !1),
        (this._webglRenderer = new k()),
        (this.loadSignal = void 0),
        (this.decodeWorker = null),
        (this._lastDecodeInfo = null));
    }
    async load(e) {
      let t = this.loadSignal;
      this._lastDecodeInfo = null;
      let o = globalThis.__tiffVisualizerDecoderWarmup;
      o?.imageSourceUri === e &&
        o.speculativeFormat === 'hdr' &&
        !o.speculativeDecodeClaimed &&
        o.speculativeDecodeMetrics?.fileBytes >= 16 * 1024 * 1024 &&
        A();
      let r = await D.takeSpeculativeDecode(e, t, 'hdr'),
        s;
      if (r?.ok && r.result?.deferToParallelHdr && r.sourceBuffer instanceof ArrayBuffer) {
        for (let h of r.result.decodeTimings ?? []) I.detail(h.name, h.durationMs);
        (A(), (s = await this._decodeParallelOrWhole(r.sourceBuffer, e, t, r.result.hdrPlan)));
      } else if (r?.ok) s = r.result;
      else {
        let h = r?.buffer instanceof ArrayBuffer ? r.buffer : await D.fetchArrayBuffer(e, t, 'hdr');
        if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
        s =
          h.byteLength >= Q
            ? await this._decodeParallelOrWhole(h, e, t)
            : await D.decodeWithFallback(this.decodeWorker, 'hdr', h, e, t, _ => (0, S.default)(_));
      }
      if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
      let n = s.shape[0],
        g = s.shape[1];
      this._lastAllTags = H(s.allTagsJson);
      let a = s.samples || { data: s.data },
        l = 3,
        d = s.channels === 3 ? 3 : 4;
      ((this._cachedStats = void 0),
        (this._lastRaw = {
          width: n,
          height: g,
          channels: d,
          rgbe: a.rgbe,
          scales: a.scales,
          range: a.range,
          get data() {
            return a.data;
          },
        }));
      let i = document.createElement('canvas');
      if (((i.width = n), (i.height = g), this._isInitialLoad))
        return (
          this._postFormatInfo(n, g, l, 'HDR'),
          (this._pendingRenderData = this._lastRaw),
          { canvas: i, imageData: new ImageData(1, 1) }
        );
      this._postFormatInfo(n, g, l, 'HDR');
      let u = this._toImageDataFloat(this._lastRaw);
      return (
        this.vscode && this.vscode.postMessage({ type: 'refresh-status' }),
        { canvas: i, imageData: u }
      );
    }
    async _decodeParallelOrWhole(e, t, o, r) {
      let s = W() || (await P()),
        n = performance.now();
      if (o?.aborted) throw new DOMException('Load superseded', 'AbortError');
      let g =
          typeof WebGL2RenderingContext < 'u' &&
          this.settingsManager.settings.gpuAcceleration !== !1,
        a = await B(e, s, g, r);
      if (o?.aborted) throw new DOMException('Load superseded', 'AbortError');
      if (!a)
        return D.decodeWithFallback(this.decodeWorker, 'hdr', e, t, o, i => (0, S.default)(i));
      I.mark('decode-worker(hdr)');
      for (let i of a.timings) I.detail(i.name, i.durationMs);
      let l = `rust-hdr-wasm (${a.workers} scanline workers)`,
        d = performance.now() - n;
      return (
        (this._lastDecodeInfo = { engine: l, durationMs: d }),
        {
          shape: [a.width, a.height],
          channels: 3,
          exposure: a.exposure,
          gamma: a.gamma,
          samples: a.samples,
          allTagsJson: a.allTagsJson,
          decodedWith: l,
          durationMs: d,
        }
      );
    }
    _toImageDataFloat(e, t = {}) {
      let { width: o, height: r, channels: s, rgbe: n, scales: g } = e;
      ((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1));
      let a = this.settingsManager.settings,
        l = this._cachedStats;
      !l &&
        C.needsStats(a) &&
        ((l = e.range ?? N.calculateFloatStats(e.data, o, r, s)),
        (this._cachedStats = l),
        this.vscode && this.vscode.postMessage({ type: 'stats', value: l }));
      let d = this._getNanColor(a),
        i = s === 3 ? (n ?? e.data) : null;
      if (
        i &&
        t.targetCanvas &&
        this._webglRenderer.canRender({
          data: i,
          rgbeScales: g,
          width: o,
          height: r,
          channels: 3,
          isFloat: !0,
          settings: a,
        }) &&
        this._webglRenderer.render(t.targetCanvas, {
          data: i,
          rgbeScales: g,
          width: o,
          height: r,
          channels: 3,
          isFloat: !0,
          min: l && Number.isFinite(l.min) ? l.min : 0,
          max: l && Number.isFinite(l.max) ? l.max : 1,
          typeMax: 1,
          settings: a,
          nanColor: d,
        })
      )
        return ((this._lastRenderUsedWebGL = !0), t.placeholderImageData || new ImageData(1, 1));
      let u = { nanColor: d, collectHistogram: t.collectHistogram === !0 },
        h = T.render(e.data, o, r, s, !0, l || { min: 0, max: 1 }, a, u);
      return ((this._lastRenderHistogram = u.renderHistogramResult || null), h);
    }
    _getNanColor(e) {
      return L(e);
    }
    getColorAtPixel(e, t, o, r) {
      if (!this._lastRaw) return '';
      let { width: s, height: n, channels: g, rgbe: a, scales: l } = this._lastRaw;
      if (
        s !== o ||
        n !== r ||
        !Number.isInteger(e) ||
        !Number.isInteger(t) ||
        e < 0 ||
        t < 0 ||
        e >= s ||
        t >= n
      )
        return '';
      let d = t * s + e,
        i = h =>
          a && l ? Math.fround(a[d * 4 + h] * l[a[d * 4 + 3]]) : this._lastRaw.data[d * g + h],
        u = h =>
          Number.isNaN(h)
            ? 'NaN'
            : h === 1 / 0
              ? 'Inf'
              : h === -1 / 0
                ? '-Inf'
                : parseFloat(h.toFixed(6)).toString();
      return `${u(i(0))} ${u(i(1))} ${u(i(2))}`;
    }
    _postFormatInfo(e, t, o, r) {
      this.vscode &&
        this.vscode.postMessage({
          type: 'formatInfo',
          value: {
            width: e,
            height: t,
            compression: 'RLE',
            predictor: 1,
            photometricInterpretation: 2,
            planarConfig: 1,
            samplesPerPixel: o,
            bitsPerSample: 32,
            sampleFormat: 3,
            formatLabel: r,
            formatType: 'hdr',
            isInitialLoad: this._isInitialLoad,
          },
        });
    }
    performDeferredRender(e = {}) {
      if (!this._pendingRenderData) return null;
      let t = this._pendingRenderData;
      ((this._pendingRenderData = null), (this._isInitialLoad = !1));
      let o = this._toImageDataFloat(t, e);
      return (this.vscode && this.vscode.postMessage({ type: 'refresh-status' }), o);
    }
    renderWithSettings(e = {}) {
      return this._lastRaw ? this._toImageDataFloat(this._lastRaw, e) : null;
    }
  };
export { U as HdrProcessor };
