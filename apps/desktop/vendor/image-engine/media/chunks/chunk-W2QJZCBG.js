import { a as g } from './chunk-MHVHS6X2.js';
import { c as l } from './chunk-2MVLLTBA.js';
import { E as m, a as d, j as h } from './chunk-MFXQO4YT.js';
var u = class extends g {
  constructor(e, i, t) {
    super(e, i);
    this.metadata = {};
    this._workerCachedSource = '';
    this.numericDomain = {
      bitsPerSample: 32,
      sampleFormat: 3,
      typeMin: 0,
      typeMax: 1,
      sourceNumericType: 'float32',
    };
    this._rangedFile = null;
    this._rangedTried = '';
    this.config = t;
  }
  captureDecoded() {
    if (this.config.workerFormat !== 'dicom' || !this._lastRaw?.data) return null;
    let e = {
        image: this._lastRaw,
        metadata: { ...this.metadata },
        numericDomain: { ...this.numericDomain },
      },
      { width: i, height: t } = e.image,
      a = this._decodedStats;
    return {
      width: i,
      height: t,
      restore: () => {
        let n = e.image;
        n?.data &&
          ((this._lastRaw = n),
          (this.metadata = e.metadata),
          (this.numericDomain = e.numericDomain),
          (this._decodedStats = a),
          (this._cachedStats = void 0),
          (this._isInitialLoad = !0),
          (this._pendingRenderData = {
            displayData: n.data,
            width: n.width,
            height: n.height,
            channels: n.channels,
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
      typeMin: this.numericDomain.typeMin,
      raster: d(this._lastRaw, {
        isFloat: !0,
        typeMax: this.numericDomain.typeMax,
        sourceNumericType: this.numericDomain.sourceNumericType,
      }),
      readPixel: (e, i, t, a) => this.getColorAtPixel(e, i, t, a),
      pixelDisplay: 'float',
    };
  }
  async load(e, i = {}) {
    let t = this.loadSignal;
    if (this.config.ranged && this.decodeWorker) {
      let r = await this._loadRanged(e, i);
      if (r) return this._adoptDecoded(r);
    }
    let a = this.config.cacheSourceInWorker ? e : '',
      o =
        !!a &&
        this._workerCachedSource === a &&
        !!this.decodeWorker?.canDecode(this.config.workerFormat)
          ? new ArrayBuffer(0)
          : await m.fetchArrayBuffer(e, t, this.config.workerFormat);
    if (t?.aborted) throw new DOMException('Load superseded', 'AbortError');
    let c = a ? { ...i, sourceCacheKey: a } : i,
      s;
    try {
      s = await m.decodeWithFallback(
        this.decodeWorker,
        this.config.workerFormat,
        o,
        e,
        t,
        (r, f) => this.config.parse(r, f),
        c
      );
    } catch (r) {
      throw ((this._workerCachedSource = ''), r);
    }
    return ((this._workerCachedSource = a), this._adoptDecoded(s));
  }
  async _loadRanged(e, i) {
    let t = this.loadSignal,
      a = this.decodeWorker,
      n = a.whenBooting?.();
    if ((n && (await n), !a.canDecode(`${this.config.ranged}-ranged`))) return null;
    this._rangedTried !== e && ((this._rangedTried = e), (this._rangedFile = await l.open(e, t)));
    let o = this._rangedFile;
    if (!o) return null;
    let c = performance.now(),
      s = o.bytesRead;
    try {
      let r = await o.decode(a, this.config.ranged, i, t);
      return (
        h.detail(`${this.config.ranged}-ranged-read+decode`, performance.now() - c),
        h.note(
          `${this.config.ranged}-ranged-bytes`,
          `${((o.bytesRead - s) / 1048576).toFixed(1)}MB of ${(o.size / 1048576).toFixed(0)}MB in ${o.lastRoundTrips} reads`
        ),
        (this._workerCachedSource = ''),
        r
      );
    } catch (r) {
      if (t?.aborted || (r instanceof DOMException && r.name === 'AbortError')) throw r;
      return (
        console.warn(`[${this.config.formatLabel}] ranged read failed, reading the file whole:`, r),
        (this._rangedFile = null),
        null
      );
    }
  }
  _adoptDecoded(e, i) {
    ((this._cachedStats = void 0),
      (this._decodedStats = e.stats),
      (this.metadata = e.metadata || {}),
      (this.numericDomain = e.numericDomain),
      (this._lastRaw = { width: e.width, height: e.height, data: e.data, channels: e.channels }));
    let t = document.createElement('canvas');
    if (
      ((t.width = e.width),
      (t.height = e.height),
      this._postScientificFormatInfo(i ? { ...e, ...i } : e),
      this._isInitialLoad)
    )
      return (
        (this._pendingRenderData = {
          displayData: e.data,
          width: e.width,
          height: e.height,
          channels: e.channels,
        }),
        { canvas: t, imageData: new ImageData(1, 1) }
      );
    let a = this._toImageDataFloat(e.data, e.width, e.height, e.channels, {
      typeMin: this.numericDomain.typeMin,
      typeMax: this.numericDomain.typeMax,
    });
    return (this.vscode.postMessage({ type: 'refresh-status' }), { canvas: t, imageData: a });
  }
  _postScientificFormatInfo(e) {
    let i = e.metadata || this.metadata;
    this.vscode.postMessage({
      type: 'formatInfo',
      value: {
        width: e.width,
        height: e.height,
        compression: 'none',
        photometricInterpretation: e.channels >= 3 ? 2 : 1,
        planarConfig: 1,
        samplesPerPixel: e.channels,
        bitsPerSample: this.numericDomain.bitsPerSample,
        sampleFormat: this.numericDomain.sampleFormat,
        typeMin: this.numericDomain.typeMin,
        typeMax: this.numericDomain.typeMax,
        sourceNumericType: this.numericDomain.sourceNumericType,
        floatCarrier: !0,
        formatLabel: this.config.formatLabel,
        formatType: this.config.formatTypeFor?.(this.numericDomain) ?? this.config.formatType,
        isInitialLoad: this._isInitialLoad,
        ...i,
      },
    });
  }
  _displayMirror(e, i) {
    if (this.metadata?.photometric !== 'MONOCHROME1') return null;
    let t = this.settingsManager.settings.displayColormap;
    return (t && t !== 'none') || !Number.isFinite(e) || !Number.isFinite(i) || i <= e
      ? null
      : { pivot: e + i, isFloat: this.numericDomain.sampleFormat === 3 };
  }
  renderWithSettings(e = {}) {
    if (!this._lastRaw) return null;
    let { width: i, height: t, data: a, channels: n } = this._lastRaw;
    return this._toImageDataFloat(a, i, t, n, this._withNumericDomain(e));
  }
  _withNumericDomain(e) {
    return { ...e, typeMin: this.numericDomain.typeMin, typeMax: this.numericDomain.typeMax };
  }
  performDeferredRender(e = {}) {
    return super.performDeferredRender(this._withNumericDomain(e));
  }
};
export { u as a };
