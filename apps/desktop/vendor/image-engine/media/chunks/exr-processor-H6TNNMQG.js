import {
  E as w,
  H as T,
  a as E,
  f as A,
  j as x,
  v as M,
  w as N,
  x as v,
} from './chunk-XF3YXZL7.js';
import './chunk-QXUMA2UH.js';
import './chunk-63O3EI5O.js';
import { c as S, d as I } from './chunk-5WRMZNTB.js';
import { m as C } from './chunk-5VSYF3AF.js';
import './chunk-MUAYKGCU.js';
import './chunk-MKBZVUTJ.js';
import './chunk-7YTLNMHE.js';
import './chunk-BTVPTV4Y.js';
async function F(b, e) {
  if (
    (e && !e.canDecode('exr-zip-plan') && (await e.whenBooting?.()),
    !e?.canDecode('exr-zip-plan') || b.byteLength === 0)
  )
    return { result: null, source: b };
  let t = await e.decode('exr-zip-plan', b),
    a = t?.ok ? t.result : null,
    s =
      a?.source instanceof ArrayBuffer
        ? a.source
        : t?.buffer instanceof ArrayBuffer
          ? t.buffer
          : new ArrayBuffer(0);
  if (!a?.supported) return { result: null, source: s };
  let r = await C({
    width: Number(a.width),
    height: Number(a.height),
    dataY: Number(a.dataY),
    counts: a.counts,
    yCoordinates: a.yCoordinates,
    compressed: a.compressed,
    channelKinds: a.channelKinds instanceof Uint32Array ? a.channelKinds : void 0,
    selection: a.selection instanceof Int32Array ? a.selection : void 0,
  });
  if (!r) return { result: null, source: s };
  (e.retireAfterDecode?.(),
    x.mark('decode-worker(exr)'),
    x.detail('decode-exr-zip-plan', Number(a.planMs || 0)),
    x.detail('decode-exr-zip-workers', r.durationMs));
  let i = String(a.channelName || 'Y'),
    o = Array.isArray(a.channelNames) ? a.channelNames.map(String) : [i],
    d = Array.isArray(a.displayedChannels) ? a.displayedChannels.map(String) : [i];
  return {
    source: new ArrayBuffer(0),
    result: {
      width: Number(a.width),
      height: Number(a.height),
      data: r.data,
      format: r.channels === 1 ? 1028 : 1023,
      type: 1015,
      channelNames: o,
      displayedChannels: d,
      flipY: !1,
      allTagsJson: String(a.allTagsJson || '[]'),
      stats: { min: r.min, max: r.max },
      channels: r.channels,
      decodedWith: `wasm (${r.workers} EXR ZIP workers)`,
      decodeTimings: [
        { name: 'decode-exr-zip-plan', durationMs: Number(a.planMs || 0) },
        { name: 'decode-exr-zip-workers', durationMs: r.durationMs },
      ],
    },
  };
}
var L = class {
  captureDecoded() {
    let e = this.rawExrData;
    if (!e?.data) return null;
    let { width: t, height: a } = e,
      s = this._lastAllTags;
    return {
      width: t,
      height: a,
      restore: () => {
        ((this.rawExrData = e),
          (this._lastAllTags = s),
          (this._cachedStats = void 0),
          (this._isInitialLoad = !0),
          (this._pendingRenderData = {
            width: e.width,
            height: e.height,
            data: e.data,
            channels: e.channels,
            type: e.type,
            format: e.format,
          }));
      },
    };
  }
  resetForNewFile() {
    ((this._isInitialLoad = !0),
      (this._pendingRenderData = null),
      (this.rawExrData = void 0),
      (this._cachedStats = void 0));
  }
  renderWithSettings(e = {}) {
    return this.updateSettings(this.settingsManager.settings, e);
  }
  get activeImage() {
    return {
      stats: this._cachedStats,
      histogram: this._lastRenderHistogram,
      raster: E(this.rawExrData, {
        isFloat: !0,
        typeMax: 1,
        sourceNumericType: this.rawExrData?.type === 1016 ? 'float16' : 'float32',
      }),
      readPixel: (e, t) => {
        let a = this.getPixelValue(e, t);
        return a
          ? Array.from(
              a,
              (s, r) => `${r === 3 && a.length === 4 ? '\u03B1:' : ''}${s.toFixed(6)}`
            ).join(' ')
          : '';
      },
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
      (this._webglRenderer = new T()),
      (this.loadSignal = void 0),
      (this.decodeWorker = null),
      (this._lastDecodeInfo = null));
  }
  clamp(e, t, a) {
    return Math.min(Math.max(e, t), a);
  }
  _getNanColor(e) {
    return A(e);
  }
  async load(e) {
    let t = this.loadSignal;
    try {
      ((this._lastDecodeInfo = null), (this._cachedStats = void 0));
      let a = 1015,
        s = await w.takeSpeculativeDecode(e, t, 'exr'),
        r;
      if (s?.ok) r = s.result;
      else {
        let m = s?.buffer instanceof ArrayBuffer ? s.buffer : await w.fetchArrayBuffer(e, t, 'exr');
        if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
        let u = null;
        try {
          u = await F(m, this.decodeWorker);
        } catch (p) {
          console.warn('[ExrProcessor] Parallel ZIP path failed, using the full decoder:', p);
        }
        if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
        u?.result
          ? (r = u.result)
          : ((m =
              u?.source instanceof ArrayBuffer && u.source.byteLength
                ? u.source
                : m.byteLength
                  ? m
                  : await (await fetch(e, { signal: t })).arrayBuffer()),
            (r = await w.decodeWithFallback(this.decodeWorker, 'exr', m, e, t, async p =>
              (await S())(p, a)
            )));
      }
      if (
        (r.wasmFallbackReason &&
          console.warn(
            '[ExrProcessor] Rust EXR decoder fell back to parse-exr:',
            r.wasmFallbackReason
          ),
        r.decodedWith)
      ) {
        let u = (Array.isArray(r.decodeTimings) ? r.decodeTimings : []).reduce((p, P) => {
          let R = Number(P?.durationMs);
          return p + (Number.isFinite(R) ? R : 0);
        }, 0);
        this._lastDecodeInfo = { engine: String(r.decodedWith), durationMs: u };
      }
      let {
          width: i,
          height: o,
          data: d,
          format: n,
          type: l,
          channelNames: f,
          displayedChannels: h,
        } = r,
        D = r.flipY !== !1;
      this._lastAllTags = I(r.allTagsJson);
      let c,
        _ = i * o;
      Array.isArray(h) && h.length > 0 && d.length === _ * h.length
        ? (c = h.length)
        : n === 1023
          ? (c = 4)
          : n === 1028
            ? (c = 1)
            : (c = d.length / _);
      let y = document.createElement('canvas');
      ((y.width = i), (y.height = o));
      let g = r,
        k =
          g.stats &&
          Number.isFinite(g.stats.min) &&
          Number.isFinite(g.stats.max) &&
          (g.channels === void 0 || g.channels === c)
            ? { min: g.stats.min, max: g.stats.max }
            : void 0;
      if (
        ((this._cachedStats = k),
        (this.rawExrData = {
          width: i,
          height: o,
          data: d,
          channels: c,
          type: l,
          format: n,
          isFloat: !0,
          channelNames: f || [],
          flipY: D,
        }),
        this.vscode && this._isInitialLoad)
      ) {
        (this.vscode.postMessage({
          type: 'formatInfo',
          value: {
            width: i,
            height: o,
            channels: c,
            samplesPerPixel: c,
            bitsPerSample: l === 1016 ? 16 : 32,
            sampleFormat: 3,
            dataType: l === 1016 ? 'float16' : 'float32',
            isHdr: !0,
            formatLabel: 'EXR',
            formatType: 'exr-float',
            isInitialLoad: !0,
            channelNames: f || [],
            displayedChannels: h || [],
          },
        }),
          (this._pendingRenderData = {
            width: i,
            height: o,
            data: d,
            channels: c,
            type: l,
            format: n,
          }));
        let m = new ImageData(1, 1);
        return { canvas: y, imageData: m, exrData: this.rawExrData };
      }
      let W = this.renderExrToCanvas(this.settingsManager.settings);
      return { canvas: y, imageData: W, exrData: this.rawExrData };
    } catch (a) {
      throw (console.error('Error processing EXR:', a), a);
    }
  }
  renderExrToCanvas(e, t = {}) {
    if (((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1), !this.rawExrData))
      throw new Error('No EXR data loaded');
    let { width: a, height: s, data: r, channels: i, flipY: o } = this.rawExrData,
      d = e.normalization?.gammaMode || !1,
      n = this._cachedStats;
    !n &&
      M.needsStats(e) &&
      ((n = N.calculateFloatStats(r, a, s, i)),
      (this._cachedStats = n),
      this.vscode && n && this.vscode.postMessage({ type: 'stats', value: n }),
      e.normalization?.autoNormalize !== !1 &&
        this.settingsManager &&
        this.settingsManager.settings.normalization &&
        ((this.settingsManager.settings.normalization.min = n.min),
        (this.settingsManager.settings.normalization.max = n.max)));
    let l = this._getNanColor(e);
    if (
      t.targetCanvas &&
      this._webglRenderer.canRender({
        data: r,
        width: a,
        height: s,
        channels: i,
        isFloat: !0,
        settings: e,
        collectHistogram: t.collectHistogram === !0,
      }) &&
      this._webglRenderer.render(t.targetCanvas, {
        data: r,
        width: a,
        height: s,
        min: n && Number.isFinite(n.min) ? n.min : 0,
        max: n && Number.isFinite(n.max) ? n.max : 1,
        typeMax: 1,
        settings: e,
        nanColor: l,
        channels: i,
        flipY: o,
      })
    )
      return ((this._lastRenderUsedWebGL = !0), t.placeholderImageData || new ImageData(1, 1));
    let f = { nanColor: l, flipY: o, collectHistogram: t.collectHistogram === !0 },
      h = v.render(r, a, s, i, !0, n || { min: 0, max: 1 }, e, f);
    return ((this._lastRenderHistogram = f.renderHistogramResult || null), h);
  }
  getPixelValue(e, t) {
    if (!this.rawExrData) return null;
    let { width: a, height: s, data: r, channels: i } = this.rawExrData;
    if (e < 0 || e >= a || t < 0 || t >= s) return null;
    let d = ((this.rawExrData.flipY ? s - 1 - t : t) * a + e) * i,
      n = [];
    for (let l = 0; l < i; l++) n.push(r[d + l]);
    return n;
  }
  updateSettings(e, t = {}) {
    if (this._pendingRenderData && this._isInitialLoad) {
      let a = this.renderExrToCanvas(e, t);
      return ((this._isInitialLoad = !1), (this._pendingRenderData = null), a);
    } else if (this.rawExrData) return this.renderExrToCanvas(e, t);
    return null;
  }
};
export { L as ExrProcessor };
