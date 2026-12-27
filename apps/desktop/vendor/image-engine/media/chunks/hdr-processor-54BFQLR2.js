import { b as m } from './chunk-KEGJ7EXG.js';
import './chunk-HFSYDZK7.js';
import {
  E as f,
  H as W,
  a as b,
  f as w,
  j as g,
  v as I,
  w as A,
  x as S,
} from './chunk-MFXQO4YT.js';
import './chunk-QXUMA2UH.js';
import './chunk-KINXML5M.js';
import './chunk-7IQSHGC6.js';
import { d as R, l as D, m as y } from './chunk-QCRRPQ6Z.js';
import './chunk-3IZB25PJ.js';
import { g as p, h as L } from './chunk-DUX7MWMV.js';
import './chunk-MUAYKGCU.js';
import './chunk-FNCECGTO.js';
import './chunk-7YTLNMHE.js';
import './chunk-AMCIKVG7.js';
var H = 1024 * 1024;
function M(_, e) {
  e.byteLength >= 64 * 1024 * 1024 && _?.retireAfterDecode?.();
}
var k = class {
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
        return b(e, { isFloat: !0, typeMax: 1 });
      },
      readPixel: (t, a, r, i) => this.getColorAtPixel(t, a, r, i),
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
      (this._webglRenderer = new W()),
      (this.loadSignal = void 0),
      (this.decodeWorker = null),
      (this._lastDecodeInfo = null));
  }
  async load(e) {
    let t = this.loadSignal;
    this._lastDecodeInfo = null;
    let a = globalThis.__tiffVisualizerDecoderWarmup;
    a?.imageSourceUri === e &&
      a.speculativeFormat === 'hdr' &&
      !a.speculativeDecodeClaimed &&
      a.speculativeDecodeMetrics?.fileBytes >= 16 * 1024 * 1024 &&
      p();
    let r = await f.takeSpeculativeDecode(e, t, 'hdr'),
      i;
    if (r?.ok && r.result?.deferToParallelHdr && r.sourceBuffer instanceof ArrayBuffer) {
      for (let l of r.result.decodeTimings ?? []) g.detail(l.name, l.durationMs);
      (p(),
        M(this.decodeWorker, r.sourceBuffer),
        (i = await this._decodeParallelOrWhole(r.sourceBuffer, e, t, r.result.hdrPlan)));
    } else if (r?.ok) i = r.result;
    else {
      let l = r?.buffer instanceof ArrayBuffer ? r.buffer : await f.fetchArrayBuffer(e, t, 'hdr');
      if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
      i =
        l.byteLength >= H
          ? await this._planInWorkerThenDecode(l, e, t)
          : await f.decodeWithFallback(this.decodeWorker, 'hdr', l, e, t, m);
    }
    if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
    let n = i.shape[0],
      d = i.shape[1];
    this._lastAllTags = R(i.allTagsJson);
    let s = i.samples || { data: i.data },
      o = 3,
      u = 3;
    ((this._cachedStats = void 0),
      (this._lastRaw = {
        width: n,
        height: d,
        channels: u,
        rgbe: s.rgbe,
        scales: s.scales,
        range: s.range,
        get data() {
          return s.data;
        },
      }));
    let c = document.createElement('canvas');
    if (((c.width = n), (c.height = d), this._isInitialLoad))
      return (
        this._postFormatInfo(n, d, o, 'HDR'),
        (this._pendingRenderData = this._lastRaw),
        { canvas: c, imageData: new ImageData(1, 1) }
      );
    this._postFormatInfo(n, d, o, 'HDR');
    let h = this._toImageDataFloat(this._lastRaw);
    return (
      this.vscode && this.vscode.postMessage({ type: 'refresh-status' }),
      { canvas: c, imageData: h }
    );
  }
  async _planInWorkerThenDecode(e, t, a) {
    let r = this.decodeWorker;
    r && !r.canDecode('hdr') && (await r.whenBooting?.());
    let i = r?.decode('hdr', e, { preferParallelHdr: !0, returnSource: !0 });
    if (!i) return this._decodeParallelOrWhole(e, t, a);
    let n = await i;
    if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
    if (n?.ok && !n.result?.deferToParallelHdr) return n.result;
    let d =
        n?.sourceBuffer instanceof ArrayBuffer && n.sourceBuffer.byteLength
          ? n.sourceBuffer
          : n?.buffer instanceof ArrayBuffer && n.buffer.byteLength
            ? n.buffer
            : await f.fetchArrayBuffer(t, a, 'hdr'),
      s = n?.ok ? (n.result.hdrPlan ?? void 0) : void 0;
    if (!s) return f.decodeWithFallback(r, 'hdr', d, t, a, m);
    for (let o of n.result.decodeTimings ?? []) g.detail(o.name, o.durationMs);
    return (M(r, d), p(), this._decodeParallelOrWhole(d, t, a, s));
  }
  async _decodeParallelOrWhole(e, t, a, r) {
    let i = y() || (await D()),
      n = performance.now();
    if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
    let d =
        typeof WebGL2RenderingContext < 'u' && this.settingsManager.settings.gpuAcceleration !== !1,
      s = await L(e, i, d, r);
    if (a?.aborted) throw new DOMException('Load superseded', 'AbortError');
    if (!s) return f.decodeWithFallback(this.decodeWorker, 'hdr', e, t, a, m);
    g.mark('decode-worker(hdr)');
    for (let c of s.timings) g.detail(c.name, c.durationMs);
    let o = `rust-hdr-wasm (${s.workers} scanline workers)`,
      u = performance.now() - n;
    return (
      (this._lastDecodeInfo = { engine: o, durationMs: u }),
      {
        shape: [s.width, s.height],
        channels: 3,
        exposure: s.exposure,
        gamma: s.gamma,
        samples: s.samples,
        allTagsJson: s.allTagsJson,
        decodedWith: o,
        durationMs: u,
      }
    );
  }
  _toImageDataFloat(e, t = {}) {
    let { width: a, height: r, channels: i, rgbe: n, scales: d } = e;
    ((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1));
    let s = this.settingsManager.settings,
      o = this._cachedStats;
    !o &&
      I.needsStats(s) &&
      ((o = e.range ?? A.calculateFloatStats(e.data, a, r, i)),
      (this._cachedStats = o),
      this.vscode && this.vscode.postMessage({ type: 'stats', value: o }));
    let u = this._getNanColor(s),
      c = i === 3 ? (n ?? e.data) : null;
    if (
      c &&
      t.targetCanvas &&
      this._webglRenderer.canRender({
        data: c,
        rgbeScales: d,
        width: a,
        height: r,
        channels: 3,
        isFloat: !0,
        settings: s,
      }) &&
      this._webglRenderer.render(t.targetCanvas, {
        data: c,
        rgbeScales: d,
        width: a,
        height: r,
        channels: 3,
        isFloat: !0,
        min: o && Number.isFinite(o.min) ? o.min : 0,
        max: o && Number.isFinite(o.max) ? o.max : 1,
        typeMax: 1,
        settings: s,
        nanColor: u,
      })
    )
      return ((this._lastRenderUsedWebGL = !0), t.placeholderImageData || new ImageData(1, 1));
    let h = { nanColor: u, collectHistogram: t.collectHistogram === !0 },
      l = S.render(e.data, a, r, i, !0, o || { min: 0, max: 1 }, s, h);
    return ((this._lastRenderHistogram = h.renderHistogramResult || null), l);
  }
  _getNanColor(e) {
    return w(e);
  }
  getColorAtPixel(e, t, a, r) {
    if (!this._lastRaw) return '';
    let { width: i, height: n, channels: d, rgbe: s, scales: o } = this._lastRaw;
    if (
      i !== a ||
      n !== r ||
      !Number.isInteger(e) ||
      !Number.isInteger(t) ||
      e < 0 ||
      t < 0 ||
      e >= i ||
      t >= n
    )
      return '';
    let u = t * i + e,
      c = l =>
        s && o ? Math.fround(s[u * 4 + l] * o[s[u * 4 + 3]]) : this._lastRaw.data[u * d + l],
      h = l =>
        Number.isNaN(l)
          ? 'NaN'
          : l === 1 / 0
            ? 'Inf'
            : l === -1 / 0
              ? '-Inf'
              : parseFloat(l.toFixed(6)).toString();
    return `${h(c(0))} ${h(c(1))} ${h(c(2))}`;
  }
  _postFormatInfo(e, t, a, r) {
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
          samplesPerPixel: a,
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
    let a = this._toImageDataFloat(t, e);
    return (this.vscode && this.vscode.postMessage({ type: 'refresh-status' }), a);
  }
  renderWithSettings(e = {}) {
    return this._lastRaw ? this._toImageDataFloat(this._lastRaw, e) : null;
  }
};
export { k as HdrProcessor };
