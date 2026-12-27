import { E as w, H as k, a as S, f as I, j as x, v, w as T, x as C } from './chunk-MFXQO4YT.js';
import './chunk-QXUMA2UH.js';
import './chunk-KINXML5M.js';
import './chunk-7IQSHGC6.js';
import { c as M, d as N } from './chunk-QCRRPQ6Z.js';
import { m as F } from './chunk-DUX7MWMV.js';
import './chunk-MUAYKGCU.js';
import './chunk-FNCECGTO.js';
import './chunk-7YTLNMHE.js';
import './chunk-AMCIKVG7.js';
async function L(g, a) {
  if (
    (a && !a.canDecode('exr-zip-plan') && (await a.whenBooting?.()),
    !a?.canDecode('exr-zip-plan') || g.byteLength === 0)
  )
    return { result: null, source: g };
  let t = await a.decode('exr-zip-plan', g),
    e = t?.ok ? t.result : null,
    s =
      e?.source instanceof ArrayBuffer
        ? e.source
        : t?.buffer instanceof ArrayBuffer
          ? t.buffer
          : new ArrayBuffer(0);
  if (!e?.supported) return { result: null, source: s };
  let r = e.offsets instanceof Uint32Array && e.offsets.length > 0,
    l = {
      width: Number(e.width),
      height: Number(e.height),
      dataY: Number(e.dataY),
      counts: e.counts,
      yCoordinates: e.yCoordinates,
      compressed: r ? new Uint8Array(s) : e.compressed,
      offsets: r ? e.offsets : void 0,
      channelKinds: e.channelKinds instanceof Uint32Array ? e.channelKinds : void 0,
      selection: e.selection instanceof Int32Array ? e.selection : void 0,
    };
  ((e.source = null), (e.compressed = null), r && (s = null));
  let i = await F(l);
  if (!i) {
    let m = r ? l.compressed.buffer : s;
    return { result: null, source: m.byteLength ? m : new ArrayBuffer(0) };
  }
  ((s = null),
    a.retireAfterDecode?.(),
    x.mark('decode-worker(exr)'),
    x.detail('decode-exr-zip-plan', Number(e.planMs || 0)),
    x.detail('decode-exr-zip-workers', i.durationMs));
  let d = String(e.channelName || 'Y'),
    o = Array.isArray(e.channelNames) ? e.channelNames.map(String) : [d],
    n = Array.isArray(e.displayedChannels) ? e.displayedChannels.map(String) : [d];
  return {
    source: new ArrayBuffer(0),
    result: {
      width: Number(e.width),
      height: Number(e.height),
      data: i.data,
      format: i.channels === 1 ? 1028 : 1023,
      type: H(e.channelKinds, e.selection) ? 1016 : 1015,
      channelNames: o,
      displayedChannels: n,
      flipY: !1,
      allTagsJson: String(e.allTagsJson || '[]'),
      stats: { min: i.min, max: i.max },
      channels: i.channels,
      decodedWith: `wasm (${i.workers} EXR ZIP workers)`,
      decodeTimings: [
        { name: 'decode-exr-zip-plan', durationMs: Number(e.planMs || 0) },
        { name: 'decode-exr-zip-workers', durationMs: i.durationMs },
      ],
    },
  };
}
function H(g, a) {
  if (!(g instanceof Uint32Array) || !(a instanceof Int32Array)) return !1;
  let t = Array.from(a).filter(e => e >= 0);
  return t.length > 0 && t.every(e => g[e] === 1);
}
var P = class {
  captureDecoded() {
    let a = this.rawExrData;
    if (!a?.data) return null;
    let { width: t, height: e } = a,
      s = this._lastAllTags;
    return {
      width: t,
      height: e,
      restore: () => {
        ((this.rawExrData = a),
          (this._lastAllTags = s),
          (this._cachedStats = void 0),
          (this._isInitialLoad = !0),
          (this._pendingRenderData = {
            width: a.width,
            height: a.height,
            data: a.data,
            channels: a.channels,
            type: a.type,
            format: a.format,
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
  renderWithSettings(a = {}) {
    return this.updateSettings(this.settingsManager.settings, a);
  }
  get activeImage() {
    return {
      stats: this._cachedStats,
      histogram: this._lastRenderHistogram,
      raster: S(this.rawExrData, {
        isFloat: !0,
        typeMax: 1,
        sourceNumericType: this.rawExrData?.type === 1016 ? 'float16' : 'float32',
      }),
      readPixel: (a, t) => {
        let e = this.getPixelValue(a, t);
        return e
          ? Array.from(
              e,
              (s, r) => `${r === 3 && e.length === 4 ? '\u03B1:' : ''}${s.toFixed(6)}`
            ).join(' ')
          : '';
      },
      pixelDisplay: 'float',
      impliedAlpha: this.rawExrData?.impliedAlpha ? 1 : void 0,
    };
  }
  constructor(a, t) {
    ((this.settingsManager = a),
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
  clamp(a, t, e) {
    return Math.min(Math.max(a, t), e);
  }
  _getNanColor(a) {
    return I(a);
  }
  async load(a) {
    let t = this.loadSignal;
    try {
      ((this._lastDecodeInfo = null), (this._cachedStats = void 0));
      let e = 1015,
        s = await w.takeSpeculativeDecode(a, t, 'exr'),
        r;
      if (s?.ok) r = s.result;
      else {
        let u = s?.buffer instanceof ArrayBuffer ? s.buffer : await w.fetchArrayBuffer(a, t, 'exr');
        if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
        let f = null;
        try {
          f = await L(u, this.decodeWorker);
        } catch (y) {
          console.warn('[ExrProcessor] Parallel ZIP path failed, using the full decoder:', y);
        }
        if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
        f?.result
          ? (r = f.result)
          : ((u =
              f?.source instanceof ArrayBuffer && f.source.byteLength
                ? f.source
                : u.byteLength
                  ? u
                  : await (await fetch(a, { signal: t })).arrayBuffer()),
            (r = await w.decodeWithFallback(this.decodeWorker, 'exr', u, a, t, async y =>
              (await M())(y, e)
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
        let f = (Array.isArray(r.decodeTimings) ? r.decodeTimings : []).reduce((y, z) => {
          let R = Number(z?.durationMs);
          return y + (Number.isFinite(R) ? R : 0);
        }, 0);
        this._lastDecodeInfo = { engine: String(r.decodedWith), durationMs: f };
      }
      let {
          width: l,
          height: i,
          data: d,
          format: o,
          type: n,
          channelNames: m,
          displayedChannels: h,
        } = r,
        D = r.flipY !== !1;
      this._lastAllTags = N(r.allTagsJson);
      let c,
        A = l * i;
      Array.isArray(h) && h.length > 0 && d.length === A * h.length
        ? (c = h.length)
        : o === 1023
          ? (c = 4)
          : o === 1028
            ? (c = 1)
            : (c = d.length / A);
      let E = o === 1023 && c === 3,
        _ = E ? 4 : c,
        b = document.createElement('canvas');
      ((b.width = l), (b.height = i));
      let p = r,
        W =
          p.stats &&
          Number.isFinite(p.stats.min) &&
          Number.isFinite(p.stats.max) &&
          (p.channels === void 0 || p.channels === c)
            ? { min: p.stats.min, max: p.stats.max }
            : void 0;
      if (
        ((this._cachedStats = W),
        (this.rawExrData = {
          width: l,
          height: i,
          data: d,
          channels: c,
          type: n,
          format: o,
          isFloat: !0,
          channelNames: m || [],
          flipY: D,
          impliedAlpha: E,
        }),
        this.vscode && this._isInitialLoad)
      ) {
        (this.vscode.postMessage({
          type: 'formatInfo',
          value: {
            width: l,
            height: i,
            channels: _,
            samplesPerPixel: _,
            bitsPerSample: n === 1016 ? 16 : 32,
            sampleFormat: 3,
            dataType: n === 1016 ? 'float16' : 'float32',
            isHdr: !0,
            formatLabel: 'EXR',
            formatType: 'exr-float',
            isInitialLoad: !0,
            channelNames: m || [],
            displayedChannels: h || [],
          },
        }),
          (this._pendingRenderData = {
            width: l,
            height: i,
            data: d,
            channels: c,
            type: n,
            format: o,
          }));
        let u = new ImageData(1, 1);
        return { canvas: b, imageData: u, exrData: this.rawExrData };
      }
      let B = this.renderExrToCanvas(this.settingsManager.settings);
      return { canvas: b, imageData: B, exrData: this.rawExrData };
    } catch (e) {
      throw (e?.name !== 'AbortError' && console.error('Error processing EXR:', e), e);
    }
  }
  renderExrToCanvas(a, t = {}) {
    if (((this._lastRenderHistogram = null), (this._lastRenderUsedWebGL = !1), !this.rawExrData))
      throw new Error('No EXR data loaded');
    let { width: e, height: s, data: r, channels: l, flipY: i, impliedAlpha: d } = this.rawExrData,
      o = a.normalization?.gammaMode || !1,
      n = this._cachedStats;
    !n &&
      v.needsStats(a) &&
      ((n = T.calculateFloatStats(r, e, s, l)),
      (this._cachedStats = n),
      this.vscode && n && this.vscode.postMessage({ type: 'stats', value: n }),
      a.normalization?.autoNormalize !== !1 &&
        this.settingsManager &&
        this.settingsManager.settings.normalization &&
        ((this.settingsManager.settings.normalization.min = n.min),
        (this.settingsManager.settings.normalization.max = n.max)));
    let m = this._getNanColor(a);
    if (
      t.targetCanvas &&
      this._webglRenderer.canRender({
        data: r,
        width: e,
        height: s,
        channels: l,
        isFloat: !0,
        settings: a,
        collectHistogram: t.collectHistogram === !0,
      }) &&
      this._webglRenderer.render(t.targetCanvas, {
        data: r,
        width: e,
        height: s,
        min: n && Number.isFinite(n.min) ? n.min : 0,
        max: n && Number.isFinite(n.max) ? n.max : 1,
        typeMax: 1,
        alphaMax: l === 4 || d ? 1 : void 0,
        settings: a,
        nanColor: m,
        channels: l,
        flipY: i,
      })
    )
      return ((this._lastRenderUsedWebGL = !0), t.placeholderImageData || new ImageData(1, 1));
    let h = { nanColor: m, flipY: i, collectHistogram: t.collectHistogram === !0 },
      D = C.render(r, e, s, l, !0, n || { min: 0, max: 1 }, a, h);
    return ((this._lastRenderHistogram = h.renderHistogramResult || null), D);
  }
  getPixelValue(a, t) {
    if (!this.rawExrData) return null;
    let { width: e, height: s, data: r, channels: l } = this.rawExrData;
    if (a < 0 || a >= e || t < 0 || t >= s) return null;
    let d = ((this.rawExrData.flipY ? s - 1 - t : t) * e + a) * l,
      o = [];
    for (let n = 0; n < l; n++) o.push(r[d + n]);
    return (this.rawExrData.impliedAlpha && o.push(1), o);
  }
  updateSettings(a, t = {}) {
    if (this._pendingRenderData && this._isInitialLoad) {
      let e = this.renderExrToCanvas(a, t);
      return ((this._isInitialLoad = !1), (this._pendingRenderData = null), e);
    } else if (this.rawExrData) return this.renderExrToCanvas(a, t);
    return null;
  }
};
export { P as ExrProcessor };
