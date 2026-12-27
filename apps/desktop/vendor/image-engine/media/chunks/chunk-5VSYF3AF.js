import { a as Le } from './chunk-MUAYKGCU.js';
import { a as Fe, b as fe } from './chunk-MKBZVUTJ.js';
import { a as ve } from './chunk-7YTLNMHE.js';
function Ie(e, o) {
  if (typeof o != 'function') return null;
  let t;
  try {
    return (
      (t = o(e)),
      {
        width: t.width,
        height: t.height,
        offsets: t.offsets,
        exposure: t.exposure,
        gamma: t.gamma,
        allTagsJson: t.all_tags_json,
      }
    );
  } catch {
    return null;
  } finally {
    t?.free();
  }
}
function ye(e, o, t, r) {
  return e === 3 && o === 2 && t === 1 && (r === 8 || r === 16);
}
function se(e, o, t = !1) {
  if (
    !e ||
    e.compression !== 1 ||
    e.predictor !== 1 ||
    e.orientation !== 1 ||
    e.planar_configuration !== 1 ||
    (!t && (!e.little_endian || e.tile_width)) ||
    new Uint8Array(Uint16Array.of(1).buffer)[0] !== 1
  )
    return null;
  let r = e.bits_per_sample,
    s = e.sample_format,
    i = e.channels,
    n = e.photometric_interpretation;
  if (!(i === 1 && n === 1) && !ye(i, n, s, r)) return null;
  let a =
    s === 1 && r === 8
      ? Uint8Array
      : s === 1 && r === 16
        ? Uint16Array
        : s === 3 && r === 32
          ? Float32Array
          : null;
  if (!a) return null;
  let { width: l, height: m, offsets: c, counts: u } = e,
    f = e.rows_per_strip,
    h = c[0],
    b = l * m * i,
    p = i * a.BYTES_PER_ELEMENT,
    w = b * a.BYTES_PER_ELEMENT,
    M = e.tile_width || 0,
    S = e.tile_length || 0,
    _ = M ? Math.ceil(l / M) : 1;
  if (
    !l ||
    !m ||
    !f ||
    !Number.isSafeInteger(w) ||
    w > o ||
    u.length !== c.length ||
    c.length !== _ * Math.ceil(m / f)
  )
    return null;
  if (M) {
    let x = M * S * p;
    if (f !== S || !Number.isSafeInteger(x) || x > o) return null;
    for (let d = 0; d < c.length; d++)
      if (u[d] !== x || !Number.isSafeInteger(c[d]) || c[d] < 0 || c[d] > o - x) return null;
  } else {
    let x = l * p;
    if (!Number.isSafeInteger(h) || h < 0 || h + w > o) return null;
    for (let d = 0; d < c.length; d++)
      if (c[d] !== h + d * f * x || u[d] !== Math.min(f, m - d * f) * x) return null;
  }
  return {
    Carrier: a,
    width: l,
    height: m,
    channels: i,
    photo: n,
    bits: r,
    format: s,
    first: h,
    length: b,
    byteLength: w,
    rows: f,
    counts: u,
    offsets: c,
    tileWidth: M,
    tileLength: S,
    pixelBytes: p,
    across: _,
  };
}
function Xe(e, o) {
  let {
      width: t,
      height: r,
      tileWidth: s,
      tileLength: i,
      offsets: n,
      pixelBytes: a,
      across: l,
      byteLength: m,
    } = o,
    c = new Uint8Array(m),
    u = t * a,
    f = s * a;
  for (let h = 0; h < n.length; h++) {
    let b = (h % l) * s,
      p = Math.floor(h / l) * i,
      w = Math.min(s, t - b) * a,
      M = Math.min(i, r - p),
      S = n[h],
      _ = p * u + b * a;
    for (let x = 0; x < M; x++, S += f, _ += u) c.set(new Uint8Array(e, S, w), _);
  }
  return c.buffer;
}
function Re(e, o, t, r, s, i) {
  let n = se(t, e.byteLength, !!i);
  if (!n) return null;
  let {
      Carrier: a,
      width: l,
      height: m,
      channels: c,
      photo: u,
      bits: f,
      format: h,
      first: b,
      length: p,
      byteLength: w,
      rows: M,
      counts: S,
      tileWidth: _,
      tileLength: x,
    } = n,
    d = r(o);
  try {
    if (d.page_count !== 1 || d.photometric_interpretation !== u) return null;
    let A = !t.little_endian && f > 8 ? f / 8 : 0,
      v = !_ && !A && b % a.BYTES_PER_ELEMENT === 0,
      T = v ? new a(e, b, p) : new a(_ ? Xe(e, n) : e.slice(b, b + w));
    (A === 2 || A === 4) && Le(new Uint8Array(T.buffer), A, i);
    let [L, g] = _
      ? ['native TIFF tiles', 'decode-tiff-native-tiles']
      : v
        ? ['native TIFF view', 'decode-tiff-native-view']
        : A
          ? ['TIFF byte swap', 'decode-tiff-byte-swap']
          : ['native TIFF aligned copy', 'decode-tiff-aligned-copy'];
    return {
      pageIndex: 0,
      pageCount: 1,
      width: l,
      height: m,
      channels: c,
      bitsPerSample: f,
      sampleFormat: h,
      sampleKind: f === 8 ? 1 : f === 16 ? 3 : 0,
      compression: 1,
      predictor: 1,
      photometricInterpretation: u,
      planarConfiguration: 1,
      rowsPerStrip: d.rows_per_strip ?? (_ ? m : M),
      stripCount: _ ? 0 : S.length,
      stripByteCountTotal: _ ? 0 : w,
      stripByteCountMax: _ ? 0 : S[0],
      tileWidth: _,
      tileLength: x,
      tileCount: _ ? S.length : 0,
      directDecode: !_,
      data: T,
      rasters: c === 1 ? [T] : [],
      min: NaN,
      max: NaN,
      allTagsJson: d.all_tags_json,
      omeXml: d.ome_xml || void 0,
      geoJson: d.geo_json || void 0,
      pageDirectoryJson: d.page_directory_json || void 0,
      decodedWith: L,
      decodeTimings: [{ name: g, durationMs: performance.now() - s }],
    };
  } finally {
    d.free();
  }
}
function ne(e) {
  return e === 8 ? Uint8Array : e === 16 ? Uint16Array : Float32Array;
}
function Ke(e) {
  return Math.max(1, Math.floor(1048576 / e));
}
async function Ce(e, o, t, r, s, i, n) {
  let a = Math.ceil(e / t),
    l = ne(r),
    m = n?.data ?? new l(a * Math.ceil(o / t)),
    c = e * l.BYTES_PER_ELEMENT,
    u = i?.strips.rows ?? Ke(e),
    f = n?.end ?? Math.ceil(o / u),
    h = 1 / 0,
    b = -1 / 0;
  for (let p = n?.start ?? 0; p < f;) {
    let w = p + 1,
      M,
      S,
      _;
    if (i) {
      let { starts: d, across: A } = i.strips;
      for (; w < f && d[w + 1] - d[p] <= 4 * 1024 * 1024;) w++;
      ((M = d[p] - i.first),
        (S = d[w] - d[p]),
        (_ = Uint32Array.from(i.counts.subarray(p * A, w * A))));
    } else ((M = p * u * c), (S = Math.min(u, o - p * u) * c), (_ = Uint32Array.of(S)));
    let x = await s(M, S, _, p, u);
    try {
      (m.set(x.take_data(), Math.ceil((p * u) / t) * a),
        x.min < h && (h = x.min),
        x.max > b && (b = x.max));
    } finally {
      x.free();
    }
    p = w;
  }
  return { data: m, min: h, max: b };
}
function Ne(e, o, t, r, s, i = 32) {
  return Ce(o, t, r, i, async (n, a, l, m, c) => {
    let u = await s(n, a);
    if (u.length !== a) throw new Error('Short raw TIFF band');
    return e.decode_tiff_preview_range(
      u,
      l,
      m,
      o,
      t,
      1,
      i,
      1,
      c,
      1,
      i === 32 ? 3 : 1,
      !0,
      1,
      1,
      0,
      0,
      1,
      0,
      1,
      r
    );
  });
}
function Ze(e, o, t) {
  let r = !!e?.tile_width;
  if (
    !e ||
    !(r
      ? e.compression === 1 && e.little_endian
      : [8, 32946, 32773, 5e4].includes(e.compression)) ||
    e.predictor !== 1 ||
    e.channels !== 1 ||
    e.orientation !== 1 ||
    e.planar_configuration !== 1 ||
    e.photometric_interpretation !== 1
  )
    return null;
  let { width: s, height: i, rows_per_strip: n, bits_per_sample: a, offsets: l, counts: m } = e,
    c = r ? e.tile_width : 0,
    u = r ? e.tile_length : n,
    f = r ? Math.ceil(s / c) : 1,
    h = ne(a),
    b = c * u * h.BYTES_PER_ELEMENT;
  if (
    !((e.sample_format === 3 && a === 32) || (e.sample_format === 1 && (a === 8 || a === 16))) ||
    !s ||
    !i ||
    !u ||
    u * (r ? f * c : s) > 8e6 ||
    l.length !== f * Math.ceil(i / u) ||
    l.length !== m.length ||
    l[0] < o
  )
    return null;
  let p = l[0],
    w = p;
  for (let _ = 0; _ < m.length; _++)
    if (
      !Number.isSafeInteger(w) ||
      l[_] !== w ||
      !Number.isSafeInteger(m[_]) ||
      m[_] <= 0 ||
      m[_] > 32 * 1024 * 1024 ||
      (r && m[_] !== b) ||
      ((w += m[_]), !Number.isSafeInteger(w) || w > t)
    )
      return null;
  if (w - p < s * i * h.BYTES_PER_ELEMENT * 0.98) return null;
  let M = l.length / f,
    S = new Float64Array(M + 1);
  for (let _ = 0; _ < M; _++) S[_] = l[_ * f];
  return (
    (S[M] = w),
    {
      width: s,
      height: i,
      first: p,
      bits: a,
      byteLength: w - p,
      compression: e.compression,
      sampleFormat: e.sample_format,
      littleEndian: e.little_endian,
      counts: m,
      strips: { starts: S, rows: u, across: f, tileWidth: c },
    }
  );
}
function lt(e, o, t) {
  let r = t.tailOffset ? t.headerBytes : t.needed,
    s = t.tailOffset || o,
    i = se(e, o);
  if (!i) return Ze(e, r, s);
  if (i.channels !== 1 || i.first < r || i.first + i.byteLength > s) return null;
  let { first: n, width: a, height: l, bits: m, byteLength: c } = i;
  return { first: n, width: a, height: l, bits: m, byteLength: c };
}
async function ut(e, o, t, r, s) {
  try {
    let i = e.memory;
    return await Ce(
      o.width,
      o.height,
      t,
      o.bits,
      async (n, a, l, m, c) => {
        let u = e.input_ptr(a);
        return (await r(n, a, () => new Uint8Array(i.buffer, u, a)), e.sample(l, m, c, t));
      },
      'strips' in o ? o : void 0,
      s
    );
  } finally {
    e.free();
  }
}
function Be(e, o, t) {
  let { x: r, y: s, width: i, height: n } = t;
  if (r + i > o || (s + n) * o > e.length)
    throw new Error('TIFF detail crop exceeds decoded block');
  let a = e;
  if (!(e instanceof Float32Array) || i !== o || i * n !== e.length) {
    a = new Float32Array(i * n);
    for (let l = 0; l < n; l++) {
      let m = (s + l) * o + r;
      a.set(e.subarray(m, m + i), l * i);
    }
  }
  return a;
}
function We(e, o, t, r, s) {
  let i = (n, a) => Math.ceil(n / a);
  return s.map(([n, a, l, m]) => {
    let c = i(Math.max(n - e.x, 0), o),
      u = i(Math.max(a - e.y, 0), o),
      f = Math.min(i(n + l - e.x, o), t),
      h = Math.min(i(a + m - e.y, o), r);
    return c >= f || u >= h
      ? null
      : {
          x0: c,
          y0: u,
          x1: f,
          y1: h,
          rect: { x: e.x + c * o, y: e.y + u * o, width: (f - c) * o, height: (h - u) * o },
        };
  });
}
function ze(e, o, t, r, s) {
  if (s.width !== r.x1 - r.x0 || s.height !== r.y1 - r.y0) return !1;
  let i = s.width * t;
  for (let n = 0; n < s.height; n++)
    e.set(s.samples.subarray(n * i, (n + 1) * i), ((r.y0 + n) * o + r.x0) * t);
  return !0;
}
function De(e) {
  let o = Number(e?.width || 0),
    t = Number(e?.height || 0),
    r = Math.max(1, Number(e?.channels || 1)),
    s = Math.max(1, Math.ceil(Number(e?.bits_per_sample || 8) / 8));
  return o * t * r * s;
}
function we(e, o = 8) {
  let t = Math.max(0, Number(e?.strip_count || 0)),
    r = Math.max(0, Math.min(8, Math.floor(o)));
  if (t < 2 || r < 2) return 0;
  if (Number(e?.compression) === 34925) {
    let s = Math.max(2, Math.ceil(De(e) / 2097152));
    return Math.min(t, r, s);
  }
  return Math.min(t, r);
}
function _e(e, o = 1 / 0) {
  let t = Number(e?.strip_count || 0),
    r = Number(e?.width || 0),
    s = Number(e?.height || 0);
  if (
    e?.compression === 32773 ||
    (Number(e?.compression) === 1 &&
      Number(e?.sample_format || 1) === 1 &&
      Number(e?.bits_per_sample || 8) <= 16)
  )
    return !1;
  let i = e?.compression === 7 ? 1024 * 1024 : 512 * 1024;
  if (
    o < i &&
    r * s <= 32 * 1024 * 1024 &&
    e?.channels === 1 &&
    e.bits_per_sample === 8 &&
    e.sample_format === 1 &&
    !e.tile_width &&
    e.orientation === 1 &&
    [5, 7, 8, 32946].includes(e.compression)
  )
    return !1;
  let n = Number(e?.compression),
    a = 16;
  return (
    Number(e?.tile_length || 0) > 0 || n === 34925
      ? (a = 2)
      : De(e) >= 32 * 1024 * 1024 &&
        (n === 5e4
          ? (a = 2)
          : n === 7 && o >= 1024 * 1024
            ? (a = 4)
            : (n === 8 || n === 32946) && o >= 512 * 1024 && (a = o >= 16 * 1024 * 1024 ? 2 : 4)),
    t >= a && r > 0 && s > 0 && r * s >= 2e6 && we(e) >= 2
  );
}
var ge = 8,
  Oe = 4;
function $e(e, o) {
  return o === 1 && e === 8
    ? 'u8'
    : o === 1 && e === 16
      ? 'u16'
      : o === 3 && e === 32
        ? 'f32'
        : null;
}
var me = 16 * 1024 * 1024;
function ae(e) {
  let o = 4096 / e.BYTES_PER_ELEMENT;
  for (let t = 0; t < e.length; t += o) e[t] = 0;
}
var ue = class {
    constructor() {
      this._workers = [];
      this._blobUrl = null;
      this._module = null;
      this._bootPromise = null;
      this._nextId = 1;
    }
    get size() {
      return this._workers.length;
    }
    async ensure(o, t = ge) {
      o && (this._module = o);
      let r = globalThis.navigator?.hardwareConcurrency || 4,
        s = Math.max(2, Math.min(ge, t, r - 1));
      if (this._workers.length >= s) return !0;
      for (; this._bootPromise;) {
        if (!(await this._bootPromise)) return !1;
        if (this.size >= s) return !0;
      }
      return (
        (this._bootPromise = this._boot(s)
          .catch(
            i => (
              console.warn('[StripPool] Could not start workers:', i),
              !this.size &&
                this._blobUrl &&
                (URL.revokeObjectURL(this._blobUrl), (this._blobUrl = null)),
              this.size >= 2
            )
          )
          .finally(() => {
            this._bootPromise = null;
          })),
        this._bootPromise
      );
    }
    async _boot(o) {
      let t = [
        new URL('../stripDecodeWorker.bundle.js', import.meta.url).href,
        new URL('./stripDecodeWorker.bundle.js', import.meta.url).href,
      ];
      if (!this._blobUrl) {
        let i = null;
        for (let n of t)
          try {
            let a = await fetch(n);
            if (a.ok) {
              i = await a.text();
              break;
            }
          } catch {}
        if (!i) throw new Error('stripDecodeWorker.bundle.js not found');
        this._blobUrl = URL.createObjectURL(new Blob([i], { type: 'text/javascript' }));
      }
      if (this._module) return this._spawn(this._module, o);
      if (((this._module = await ve()), this._module)) return this._spawn(this._module, o);
      let r = [
          globalThis.__tiffVisualizerVendorAssets?.wasm,
          new URL('./wasm/tiff-wasm.wasm', import.meta.url).href,
          new URL('../wasm/tiff-wasm.wasm', import.meta.url).href,
        ].filter(i => typeof i == 'string' && i.length > 0),
        s = null;
      for (let i of r)
        try {
          let n = await fetch(i);
          if (n.ok) {
            s = await WebAssembly.compile(await n.arrayBuffer());
            break;
          }
        } catch {}
      if (!s) throw new Error('tiff-wasm.wasm not found for the strip pool');
      return ((this._module = s), this._spawn(s, o));
    }
    async _spawn(o, t) {
      let r = Math.max(0, t - this._workers.length),
        s = await Promise.all(
          Array.from(
            { length: r },
            () =>
              new Promise(i => {
                let n = new Worker(this._blobUrl, { type: 'module' }),
                  a = () => {
                    (clearTimeout(l), n.terminate(), i(null));
                  },
                  l = setTimeout(a, 2e4);
                ((n.onmessage = m => {
                  if (m.data?.type !== 'ready') return;
                  if (m.data.error) {
                    a();
                    return;
                  }
                  clearTimeout(l);
                  let c = { worker: n, pending: new Map() };
                  ((n.onmessage = ({ data: u }) => {
                    let f = c.pending.get(u?.id);
                    f &&
                      (c.pending.delete(u.id),
                      u.error ? f.reject(new Error(u.error)) : f.resolve(u));
                  }),
                    (n.onerror = n.onmessageerror =
                      () => {
                        ((this._workers = this._workers.filter(u => u !== c)), n.terminate());
                        for (let u of c.pending.values())
                          u.reject(new Error('Strip worker failed'));
                        c.pending.clear();
                      }),
                    i(c));
                }),
                  (n.onerror = n.onmessageerror = a));
                try {
                  n.postMessage({ type: 'init', tiffWasmModule: o });
                } catch {
                  a();
                }
              })
          )
        );
      if ((this._workers.push(...s.filter(i => i !== null)), !this._workers.length))
        throw new Error('no strip workers booted');
      return (console.log(`[StripPool] Ready with ${this._workers.length} workers`), !0);
    }
    async run(o, t, r) {
      if (!this.size && !(await this.ensure())) throw new Error('Strip pool unavailable');
      let s = this._workers[r % this._workers.length],
        i = this._nextId++;
      return new Promise((n, a) => {
        s.pending.set(i, { resolve: n, reject: a });
        try {
          s.worker.postMessage({ id: i, ...o }, t);
        } catch (l) {
          (s.pending.delete(i), a(l));
        }
      });
    }
    retire() {
      if (this._bootPromise || this._workers.some(o => o.pending.size)) return !1;
      for (let o of this._workers) o.worker.terminate();
      return ((this._workers = []), !0);
    }
  },
  B = new ue(),
  je = new ue(),
  Je = new ue(),
  le = new WeakMap(),
  Ge = 0;
function xe(e, o, t) {
  return e &&
    e.planar_configuration === 1 &&
    e.orientation === 1 &&
    e.channels === 1 &&
    ((e.bits_per_sample === 32 && e.sample_format === 3) ||
      (e.sample_format === 1 &&
        [8, 16].includes(e.bits_per_sample) &&
        e.photometric_interpretation === 1)) &&
    (e.tile_width || e.width) * (e.tile_length || Math.min(e.rows_per_strip, e.height)) <= 8e6
    ? {
        offsets: o,
        counts: t,
        tables: e.compression === 7 ? e.jpeg_tables : void 0,
        job: {
          width: e.width,
          height: e.height,
          channels: e.channels,
          bitsPerSample: e.bits_per_sample,
          sampleFormat: e.sample_format,
          compression: e.compression,
          predictor: e.predictor,
          rowsPerStrip: e.rows_per_strip,
          littleEndian: e.little_endian,
          tileWidth: e.tile_width,
          tileLength: e.tile_length,
          planarConfiguration: 1,
          orientation: 1,
          photometricInterpretation: e.photometric_interpretation,
          lercAdditionalCompression: e.lerc_additional_compression || 0,
        },
      }
    : null;
}
async function _t(e, o, t, r, s) {
  if (r?.aborted) return null;
  if (!le.has(e)) {
    let d,
      A = null;
    try {
      ((d = o.tiff_float_strip_plan(await fe(new Uint8Array(e)))),
        d && (A = xe(d, d.offsets, d.counts)));
    } catch {
    } finally {
      d?.free();
    }
    le.set(e, A);
  }
  let i = le.get(e);
  if (!i) return null;
  let { job: n, offsets: a, counts: l } = i;
  if (
    ![t.x, t.y, t.width, t.height].every(Number.isSafeInteger) ||
    t.width <= 0 ||
    t.height <= 0 ||
    t.x < 0 ||
    t.y < 0 ||
    t.x + t.width > n.width ||
    t.y + t.height > n.height
  )
    return null;
  let m = n.tileWidth || n.width,
    c = n.tileLength || n.rowsPerStrip,
    u = Math.floor(t.x / m),
    f = Math.floor(t.y / c),
    h = { ...t, x: t.x % m, y: t.y % c };
  if (h.x + h.width > m || (n.tileWidth && h.y + h.height > c)) return null;
  let b = Math.ceil((h.y + h.height) / c);
  if (b > 1 && b * m * c > 8e6) return null;
  let p = f * Math.ceil(n.width / m) + u,
    w = 0;
  for (let d = p; d < p + b; d++) {
    let A = a[d],
      v = l[d];
    if (
      !Number.isSafeInteger(A) ||
      !Number.isSafeInteger(v) ||
      A < 0 ||
      v < 0 ||
      (!v && s) ||
      v > 4294967295 ||
      A + v > (s?.size ?? e.byteLength) ||
      (s && A !== a[p] + w) ||
      ((w += v), (s || b > 1) && w > 64 * 1024 * 1024)
    )
      return null;
  }
  let M = a[p],
    S = l[p],
    _ = ne(n.bitsPerSample),
    x = _.BYTES_PER_ELEMENT;
  if (
    !s &&
    b === 1 &&
    n.compression === 1 &&
    n.predictor === 1 &&
    n.littleEndian &&
    n.photometricInterpretation === 1 &&
    new Uint8Array(Uint16Array.of(1).buffer)[0] === 1 &&
    S === m * (n.tileWidth ? c : Math.min(c, n.height - f * c)) * x
  ) {
    let d = new Uint8Array(e),
      A = new _(t.width * t.height),
      v = new Uint8Array(A.buffer),
      T = t.width * x;
    for (let L = 0; L < t.height; L++) {
      let g = M + ((h.y + L) * m + h.x) * x;
      v.set(d.subarray(g, g + T), L * T);
    }
    return {
      width: t.width,
      height: t.height,
      channels: 1,
      bitsPerSample: n.bitsPerSample,
      sampleFormat: n.sampleFormat,
      blocksDecoded: 1,
      data: A instanceof Float32Array ? A : new Float32Array(A),
    };
  }
  try {
    let d = typeof Worker > 'u' ? null : await Me(n.compression, 4, Je);
    if ((!d && !s) || r?.aborted) return null;
    let A, v;
    if (s) {
      let g = await s.read(M, w);
      if (!g || r?.aborted || g.byteLength !== w || n.tileWidth || i.tables) return null;
      ((A =
        g.byteOffset === 0 && g.buffer instanceof ArrayBuffer && g.buffer.byteLength === w
          ? new Uint8Array(g.buffer)
          : g.slice()),
        (v = Uint32Array.from(l.subarray(p, p + b))));
    } else ({ blob: A, rangeCounts: v } = Ee(new Uint8Array(e), a, l, p, p + b, i.tables));
    let T = n.tileWidth ? { ...n, width: m, height: c, rowsPerStrip: c, blocksAcross: 1 } : n;
    if (!d) {
      let g = o.decode_tiff_preview_range(
        A,
        v,
        f,
        n.width,
        n.height,
        1,
        n.bitsPerSample,
        n.compression,
        n.rowsPerStrip,
        n.predictor,
        n.sampleFormat,
        n.littleEndian,
        1,
        1,
        0,
        0,
        1,
        0,
        n.photometricInterpretation,
        1
      );
      try {
        let P = Be(g.take_data(), n.width, h);
        return {
          width: t.width,
          height: t.height,
          channels: 1,
          bitsPerSample: n.bitsPerSample,
          sampleFormat: n.sampleFormat,
          blocksDecoded: b,
          data: P,
        };
      } finally {
        g.free();
      }
    }
    let L = await d.run(
      { ...T, crop: h, raw: !0, firstStrip: n.tileWidth ? 0 : f, blob: A.buffer, counts: v.buffer },
      [A.buffer, v.buffer],
      Ge++
    );
    return r?.aborted || L.samples?.length !== t.width * t.height * n.channels
      ? null
      : {
          width: t.width,
          height: t.height,
          channels: n.channels,
          bitsPerSample: n.bitsPerSample,
          sampleFormat: n.sampleFormat,
          blocksDecoded: b,
          data: L.samples,
        };
  } catch (d) {
    return (console.warn('[DetailPool] Strip failed, using region decoder:', d), null);
  }
}
var Qe = new Set([34887, 34925, 34712, 33003, 33004, 33005, 34934, 22610]);
async function Me(e, o, t = B) {
  let r = t;
  if (Qe.has(e))
    try {
      let { codecWasmModule: s } = await import('./codec-wasm-wrapper-GIJ65KRK.js'),
        i = await s();
      if (((r = je), !(await r.ensure(i, o)))) return null;
    } catch (s) {
      return (
        console.warn('[StripPool] Extended codec module unavailable, falling back:', s),
        null
      );
    }
  else if (!(await r.ensure(void 0, o))) return null;
  return r.size < 2 ? null : r;
}
function gt() {
  B.ensure();
}
function qe(e, o) {
  if (e instanceof Float32Array) return { data: e };
  let t;
  return {
    rgbe: e,
    scales: o.hdr_exponent_scales(),
    get data() {
      if (!t) {
        let r = new Float32Array((e.length / 4) * 3),
          s = 4 * 1024 * 1024;
        for (let i = 0; i < e.length; i += s)
          r.set(o.expand_hdr_rgbe(e.subarray(i, i + s)), (i / 4) * 3);
        t = r;
      }
      return t;
    },
  };
}
async function At(e, o, t = !1, r) {
  let s = new Uint8Array(e),
    i = performance.now(),
    n = r ?? Ie(s, o?.hdr_scanline_plan);
  if (!n) return null;
  let { width: a, height: l, offsets: m, exposure: c, gamma: u, allTagsJson: f } = n,
    h = r ? [] : [{ name: 'hdr-plan', durationMs: performance.now() - i }];
  if (l < 16 || a * l < 2e6 || !(await B.ensure()) || B.size < 2) return null;
  let b = Math.min(B.size, l),
    p = P => m[P + 1] - m[P] + 0.5 * a * 12,
    w = 0;
  for (let P = 0; P < l; P++) w += p(P);
  let M = w / b,
    S = [],
    _ = 0;
  for (let P = 0; P < b && _ < l; P++) {
    let y = l - (b - P - 1),
      U = _,
      F = 0;
    for (; U < y && (F < M || U === _);) F += p(U++);
    (P === b - 1 && (U = l), S.push({ first: _, last: U }), (_ = U));
  }
  let x = performance.now(),
    d = 1 / 0,
    A = -1 / 0,
    v = t ? 4 : 3,
    T = t ? new Uint8Array(a * l * v) : new Float32Array(a * l * v),
    L = S.map(async (P, y) => {
      let U = s.slice(m[P.first], m[P.last]),
        F = await B.run(
          { kind: 'hdr-rows', packed: t, blob: U.buffer, width: a, rows: P.last - P.first },
          [U.buffer],
          y
        );
      if (
        F.samples.length !== (P.last - P.first) * a * v ||
        F.samples.constructor !== T.constructor
      )
        throw new Error('Invalid HDR worker result');
      (t && ((d = Math.min(d, F.min)), (A = Math.max(A, F.max))),
        T.set(F.samples, P.first * a * v));
    });
  if (T.byteLength >= me) {
    let P = performance.now();
    (ae(T), h.push({ name: 'hdr-prefault', durationMs: performance.now() - P }));
  }
  try {
    await Promise.all(L);
  } catch (P) {
    return (console.warn('[StripPool] HDR scanline decode failed, falling back:', P), null);
  }
  (h.push({ name: 'hdr-workers', durationMs: performance.now() - x }),
    T.byteLength >= 64 * 1024 * 1024 && B.retire());
  let g = qe(T, o);
  return (
    d <= A && (g.range = { min: d, max: A }),
    {
      width: a,
      height: l,
      exposure: c,
      gamma: u,
      allTagsJson: f,
      samples: g,
      workers: S.length,
      timings: h,
    }
  );
}
async function Pt(e, o, t) {
  if (typeof o?.psd_composite_plan != 'function') return null;
  let r = new Uint8Array(e),
    s = performance.now(),
    i;
  try {
    i = o.psd_composite_plan(r);
  } catch {
    return null;
  }
  let n = i.width,
    a = i.height,
    l = i.targets,
    m = i.grayscale,
    c = i.global_alpha,
    u = i.compression,
    f = i.row_offsets,
    h = i.row_counts;
  i.free?.();
  let b = [{ name: 'psd-plan', durationMs: performance.now() - s }];
  if (a < 16 || n * a < 2e6 || !(await B.ensure()) || B.size < 2) return null;
  let p = l.length,
    w = Math.min(B.size, a),
    M = g => {
      let P = 0.5 * n * 4;
      for (let y = 0; y < p; y++) P += h[y * a + g];
      return P;
    },
    S = 0;
  for (let g = 0; g < a; g++) S += M(g);
  let _ = S / w,
    x = [],
    d = 0;
  for (let g = 0; g < w && d < a; g++) {
    let P = a - (w - g - 1),
      y = d,
      U = 0;
    for (; y < P && (U < _ || y === d);) U += M(y++);
    (g === w - 1 && (y = a), x.push({ first: d, last: y }), (d = y));
  }
  let A = performance.now(),
    v = x.map(g => {
      let P = g.last - g.first,
        y = new Uint32Array(p * P),
        U = 0;
      for (let I = 0; I < p; I++)
        for (let C = 0; C < P; C++) {
          let N = h[I * a + g.first + C];
          ((y[I * P + C] = N), (U += N));
        }
      let F = new Uint8Array(U);
      for (let I = 0, C = 0; I < p; I++)
        for (let N = 0; N < P; N++) {
          let j = f[I * a + g.first + N],
            K = y[I * P + N];
          (F.set(r.subarray(j, j + K), C), (C += K));
        }
      return { range: g, rows: P, rangeCounts: y, blob: F };
    });
  (b.push({ name: 'psd-copy-ranges', durationMs: performance.now() - A }), t?.());
  let T = new Uint8ClampedArray(n * a * 4),
    L = 0;
  try {
    await Promise.all(
      v.map(async (g, P) => {
        let y = await B.run(
          {
            kind: 'psd-rows',
            blob: g.blob.buffer,
            counts: g.rangeCounts,
            width: n,
            rows: g.rows,
            targets: l,
            compression: u,
            globalAlpha: c,
            grayscale: m,
          },
          [g.blob.buffer, g.rangeCounts.buffer],
          P
        );
        ((L = Math.max(L, Number(y.ms) || 0)), T.set(y.rgba, g.range.first * n * 4));
      })
    );
  } catch (g) {
    return (console.warn('[StripPool] PSD composite decode failed, falling back:', g), null);
  }
  return (
    b.push({ name: 'psd-workers', durationMs: performance.now() - A }),
    b.push({ name: 'psd-slowest-worker', durationMs: L }),
    { width: n, height: a, data: T, workers: x.length, timings: b }
  );
}
async function et(e, o, t, r) {
  if (typeof o?.tiff_preview_header != 'function' || typeof o?.tiff_float_strip_plan != 'function')
    return null;
  let s = e instanceof Uint8Array ? e : new Uint8Array(e),
    i = performance.now(),
    n = t ? s : await fe(s),
    a = Number(o.tiff_preview_reduction?.(n) || 0);
  if (a <= 0) return null;
  let l, m;
  try {
    try {
      if (((l = o.tiff_float_strip_plan(n)), !l || !l.strip_count)) return null;
      m = o.tiff_preview_header(n);
    } catch {
      return null;
    }
    if (!m) return null;
    if (l.compression === 1 && typeof o.decode_tiff_preview_range == 'function') {
      let c = se(l, t?.total ?? s.byteLength);
      if (c?.channels === 1) return await rt(e, s, l, c, m, o, a, i, t, r);
    }
    return await nt(e, s, l, m, a, i, t, r);
  } finally {
    (l?.free(), m?.free());
  }
}
function tt() {
  let e = globalThis.scheduler;
  return e?.yield
    ? e.yield()
    : new Promise(o => {
        let { port1: t, port2: r } = new MessageChannel();
        ((t.onmessage = () => {
          (t.close(), r.close(), o());
        }),
          r.postMessage(null));
      });
}
async function rt(e, o, t, r, s, i, n, a, l, m) {
  let { first: c, width: u, height: f } = r,
    h = performance.now(),
    b = h,
    p;
  try {
    p = await Ne(
      i,
      u,
      f,
      n,
      async (M, S) => {
        let _ = c + M,
          x = _ + S;
        l && l.received < x
          ? (await l.whenAvailable(x), (b = performance.now()))
          : performance.now() - b >= 6 && (await tt(), (b = performance.now()));
        let d = l ? l.bytes : o;
        if (!d || l?.error) throw new Error('Raw preview source unavailable');
        return d.subarray(_, x);
      },
      r.bits
    );
  } catch (M) {
    return (console.warn('[TIFF] Raw preview failed, falling back:', M), null);
  }
  let w = l?.bytes?.buffer ?? e;
  return (
    w instanceof ArrayBuffer && le.set(w, xe(t, t.offsets, r.counts)),
    m?.(),
    Se(s, p.data, p.min, p.max, 'wasm (bounded raw preview)', [
      { name: 'preview-plan', durationMs: h - a },
      { name: 'preview-raw', durationMs: performance.now() - h },
    ])
  );
}
async function nt(e, o, t, r, s, i, n, a) {
  let l = t.strip_count,
    m = await Me(t.compression, Math.min(ge, l));
  if (!m) return null;
  let c = [{ name: 'preview-plan', durationMs: performance.now() - i }],
    u = t.offsets,
    f = t.counts,
    h = t.blocks_per_unit || 1,
    b = t.tile_width || 0,
    p = t.tile_length || 0,
    w = p > 0 ? p : t.rows_per_strip,
    M = p > 0 ? (t.blocks_across || 1) * b * p : t.width * t.rows_per_strip,
    _ =
      ((t.compression === 8 || t.compression === 32946) && t.predictor === 3 ? 0.07 : 0.5) * M * 4,
    x = R => {
      let $ = _;
      for (let z = 0; z < h; z++) $ += f[R * h + z];
      return $;
    },
    d = Math.min(m.size, l),
    A = Math.min(l, n ? d * Oe : d),
    v = 0;
  for (let R = 0; R < l; R++) v += x(R);
  let T = v / A,
    L = [],
    g = 0;
  for (let R = 0; R < A && g < l; R++) {
    let $ = l - (A - R - 1),
      z = g,
      Z = 0;
    for (; z < $ && (Z < T || z === g);) Z += x(z++);
    (R === A - 1 && (z = l), L.push({ first: g, last: z }), (g = z));
  }
  if (n) {
    for (let R = 0; R < f.length; R++) if (u[R] + f[R] > n.total) return null;
  }
  let P = r.width,
    y = r.height,
    U = ne(t.bits_per_sample),
    F = new U(P * y),
    I = t.compression === 7 ? t.jpeg_tables : void 0,
    C = 0,
    N = 1 / 0,
    j = -1 / 0,
    K = {
      width: t.width,
      height: t.height,
      channels: t.channels,
      bitsPerSample: t.bits_per_sample,
      compression: t.compression,
      rowsPerStrip: t.rows_per_strip,
      predictor: t.predictor,
      sampleFormat: t.sample_format,
      littleEndian: t.little_endian,
      planarConfiguration: t.planar_configuration || 1,
      orientation: t.orientation || 1,
      tileWidth: b,
      tileLength: p,
      blocksAcross: t.blocks_across || 1,
      lercAdditionalCompression: t.lerc_additional_compression || 0,
      photometricInterpretation: t.photometric_interpretation || 1,
      reduction: s,
    },
    ce = performance.now();
  try {
    await Promise.all(
      L.map(async (R, $) => {
        let z = R.first * h,
          Z = R.last * h,
          ie = o;
        if (n) {
          let G = 0;
          for (let Q = z; Q < Z; Q++) G = Math.max(G, u[Q] + f[Q]);
          if ((await n.whenAvailable(G), (ie = n.bytes), ie.byteLength === 0))
            throw new Error('stream bytes were released');
        }
        let { blob: q, rangeCounts: ee } = Ee(ie, u, f, z, Z, I);
        ++C === L.length && a?.();
        let Y = await m.run(
          { kind: 'tiff-preview', blob: q.buffer, counts: ee.buffer, firstStrip: R.first, ...K },
          [q.buffer, ee.buffer],
          $
        );
        (F.set(Y.samples, Math.ceil((R.first * w) / s) * P),
          Y.min < N && (N = Y.min),
          Y.max > j && (j = Y.max));
      })
    );
  } catch (R) {
    return (console.warn('[StripPool] Bounded preview decode failed, falling back:', R), null);
  }
  let oe = n?.bytes?.buffer ?? e;
  return (
    oe instanceof ArrayBuffer && le.set(oe, xe(t, u, f)),
    c.push({ name: 'preview-workers', durationMs: performance.now() - ce }),
    Se(r, F, N, j, `wasm (bounded preview, ${L.length} workers)`, c)
  );
}
function ot() {
  typeof Worker < 'u' && Je.ensure(void 0, 4);
}
function Se(e, o, t, r, s, i) {
  return {
    pageIndex: 1,
    pageCount: 2,
    width: e.width,
    height: e.height,
    channels: 1,
    bitsPerSample: e.bits_per_sample,
    sampleFormat: e.sample_format,
    sampleKind: o instanceof Uint8Array ? 1 : o instanceof Uint16Array ? 3 : 0,
    compression: e.compression,
    predictor: e.predictor,
    photometricInterpretation: e.photometric_interpretation,
    planarConfiguration: e.planar_configuration,
    rowsPerStrip: e.rows_per_strip,
    stripCount: e.strip_count,
    stripByteCountTotal: Number(e.strip_byte_count_total || 0),
    stripByteCountMax: Number(e.strip_byte_count_max || 0),
    tileWidth: e.tile_width,
    tileLength: e.tile_length,
    tileCount: e.tile_count,
    directDecode: e.direct_decode,
    data: o,
    rasters: [o],
    min: t,
    max: r,
    allTagsJson: e.all_tags_json,
    omeXml: e.ome_xml || void 0,
    geoJson: e.geo_json || void 0,
    pageDirectoryJson: e.page_directory_json || void 0,
    decodedWith: s,
    decodeTimings: i,
  };
}
async function xt(e) {
  let { width: o, height: t, dataY: r, counts: s, yCoordinates: i, compressed: n } = e,
    a = e.channelKinds ?? Uint32Array.of(2),
    c =
      a.length === 1 &&
      a[0] === 2 &&
      (!e.selection || (e.selection.length === 1 && e.selection[0] === 0))
        ? null
        : (e.selection ?? Int32Array.of(0)),
    u = Array.from(a).reduce((y, U) => y + (U === 1 ? 2 : 4), 0) * o,
    f = c ? c.length : 1;
  if (
    s.length < 16 ||
    s.length !== i.length ||
    o * t * (e.channelKinds?.length ?? 1) < 2e6 ||
    !(await B.ensure()) ||
    B.size < 2
  )
    return null;
  let h = new Uint32Array(s.length),
    b = new Uint32Array(s.length),
    p = 0;
  for (let y = 0; y < s.length; y++) {
    let U = i[y] - r;
    if (U !== y * 16 || U >= t) return null;
    ((h[y] = Math.min(16, t - U)), (b[y] = p), (p += s[y]));
  }
  if (p !== n.byteLength) return null;
  let w = Math.min(B.size, s.length),
    M = y => s[y] + 0.5 * h[y] * u,
    S = 0;
  for (let y = 0; y < s.length; y++) S += M(y);
  let _ = S / w,
    x = [],
    d = 0;
  for (let y = 0; y < w && d < s.length; y++) {
    let U = w - y,
      F = s.length - (U - 1),
      I = d,
      C = 0;
    for (; I < F && (C < _ || I === d);) C += M(I++);
    (y === w - 1 && (I = s.length), x.push({ first: d, last: I }), (d = I));
  }
  let A = performance.now(),
    v = x.map((y, U) => {
      let F = b[y.first],
        I = y.last - 1,
        C = b[I] + s[I],
        N = n.slice(F, C),
        j = s.slice(y.first, y.last),
        K = h.slice(y.first, y.last);
      return B.run(
        {
          kind: 'exr-zip',
          blob: N.buffer,
          counts: j.buffer,
          rows: K.buffer,
          width: o,
          kinds: c ? Array.from(a) : void 0,
          selection: c ? Array.from(c) : void 0,
        },
        [N.buffer, j.buffer, K.buffer],
        U
      );
    }),
    T = new Float32Array(o * t * f);
  T.byteLength >= me && ae(T);
  let L = 1 / 0,
    g = -1 / 0;
  try {
    await Promise.all(
      v.map(async (y, U) => {
        let F = await y,
          I = i[x[U].first] - r;
        (T.set(F.samples, I * o * f), F.min < L && (L = F.min), F.max > g && (g = F.max));
      })
    );
  } catch (y) {
    return (console.warn('[StripPool] EXR ZIP range failed, falling back:', y), null);
  }
  let P = performance.now() - A;
  return (
    T.byteLength >= 64 * 1024 * 1024 && B.retire(),
    { data: T, min: L, max: g, workers: x.length, durationMs: P, channels: f }
  );
}
async function Mt(e) {
  let { tiles: o, factor: t, width: r, height: s, region: i } = e;
  if (o.length < 2) return null;
  let n = B;
  try {
    if (e.codec) {
      let { codecWasmModule: u } = await import('./codec-wasm-wrapper-GIJ65KRK.js');
      if (((n = je), !(await n.ensure(await u())))) return null;
    } else if (!(await n.ensure())) return null;
  } catch {
    return null;
  }
  if (n.size < 2) return null;
  let a = We(
      i,
      t,
      r,
      s,
      o.map(u => u.rect)
    ),
    l = o.map((u, f) => {
      let h = a[f];
      if (!h) return null;
      let b = { ...e.options, factor: t, rect: h.rect, positions: [u.position] },
        p = u.bytes.slice().buffer;
      return {
        job: h,
        result: n.run(
          { kind: 'czi-tile', directory: e.directory, optionsJson: JSON.stringify(b), blob: p },
          [p],
          f
        ),
      };
    }),
    m = null,
    c = 0;
  try {
    let u = await Promise.all(l.map(f => f?.result ?? null));
    for (let f = 0; f < u.length; f++) {
      let h = u[f],
        b = l[f];
      if (
        !(!h || !b) &&
        (m || ((c = h.channels), (m = new Float32Array(r * s * c))), !ze(m, r, c, b.job, h))
      )
        return null;
    }
  } catch (u) {
    return (console.warn('[StripPool] CZI tile failed, decoding in one worker:', u), null);
  }
  return m ? { data: m, channels: c, workers: Math.min(n.size, o.length) } : null;
}
async function St(e, o, t) {
  try {
    if ((await e.whenAvailable(16), e.rawPreview)) {
      let { head: n, pixels: a, min: l, max: m } = e.rawPreview,
        c = o.tiff_preview_header(n);
      try {
        if (!c) return null;
        c.compression !== 1 && ot();
        let u = ne(c.bits_per_sample),
          f = u.BYTES_PER_ELEMENT;
        if (a.byteLength !== c.width * c.height * f) return null;
        let h =
          a.byteOffset % f || !(a.buffer instanceof ArrayBuffer)
            ? new u(a.slice().buffer)
            : new u(a.buffer, a.byteOffset, a.byteLength / f);
        return { preview: Se(c, h, l ?? 1 / 0, m ?? -1 / 0, 'wasm (local file preview)', []) };
      } finally {
        c?.free();
      }
    }
    let r = await Fe(e);
    if (!r?.singleImage || !e.bytes) return null;
    await e.whenAvailable(r.needed);
    let s = r.metadata();
    if (o?.tiff_preview_reduction?.(s) > 0) {
      let n = await et(s, o, e, t);
      return n ? { preview: n } : null;
    }
    let i = await it(s, o, e, t);
    return i ? { strips: i } : null;
  } catch (r) {
    return (
      console.warn('[StripPool] Streaming decode unavailable, waiting for the whole file:', r),
      null
    );
  } finally {
    t?.();
  }
}
function Ee(e, o, t, r, s, i) {
  let n =
      i && i.length >= 2 && i[i.length - 2] === 255 && i[i.length - 1] === 217
        ? i.subarray(0, i.length - 2)
        : i,
    a = new Uint32Array(s - r),
    l = 0;
  for (let u = r; u < s; u++) {
    if (!t[u]) continue;
    let f = o[u],
      h = n?.length && t[u] >= 2 && e[f] === 255 && e[f + 1] === 216 ? 2 : 0,
      b = t[u] + (n?.length ?? 0) - h;
    if (b > 4294967295) throw new RangeError('TIFF block exceeds worker capacity');
    ((a[u - r] = b), (l += b));
  }
  let m = new Uint8Array(l),
    c = 0;
  for (let u = r; u < s; u++) {
    if (!t[u]) continue;
    n?.length && (m.set(n, c), (c += n.length));
    let f = a[u - r] - (n?.length ?? 0),
      h = o[u] + t[u];
    (m.set(e.subarray(h - f, h), c), (c += f));
  }
  return { blob: m, rangeCounts: a };
}
async function Et(e, o, t) {
  let r = performance.now(),
    s = t.tiff_float_strip_plan?.(o);
  if (!s) return null;
  try {
    let i = Re(e, o, s, t.tiff_strip_metadata, r, t.swap_sample_bytes);
    return i || !_e(s, e.byteLength) ? i : await He(new Uint8Array(e), o, t, s, r);
  } finally {
    s.free();
  }
}
async function it(e, o, t, r) {
  if (!o || typeof o.tiff_float_strip_plan != 'function') return null;
  let s = e instanceof Uint8Array ? e : new Uint8Array(e),
    i = performance.now(),
    n = t ? s : await fe(s),
    a;
  try {
    a = o.tiff_float_strip_plan(n);
  } catch {
    return null;
  }
  if (!a) return null;
  try {
    return !_e(a, t?.total ?? s.byteLength) || (t && se(a, t.total, !!o.swap_sample_bytes))
      ? null
      : await He(s, n, o, a, i, t, r);
  } finally {
    a.free();
  }
}
async function He(e, o, t, r, s, i, n) {
  let a = r.strip_count,
    l = r.width,
    m = r.height,
    c = we(r),
    u = await Me(r.compression, c);
  if (!u) return null;
  let f = Number(r.photometric_interpretation) === 5 ? 3 : r.channels,
    h = r.offsets,
    b = r.counts,
    p = r.rows_per_strip,
    w = r.blocks_per_unit || 1,
    M = r.tile_width || 0,
    S = r.tile_length || 0,
    _ = r.blocks_across || 1,
    x = r.lerc_additional_compression || 0,
    d = E => {
      let J = 0;
      for (let k = 0; k < w; k++) J += b[E * w + k];
      return J;
    },
    A = [{ name: 'strip-plan', durationMs: performance.now() - s }],
    v = performance.now(),
    T;
  try {
    let E = t.tiff_strip_metadata(o);
    try {
      T = {
        photometric_interpretation: E.photometric_interpretation,
        page_count: E.page_count,
        all_tags_json: E.all_tags_json,
        ome_xml: E.ome_xml,
        geo_json: E.geo_json,
        page_directory_json: E.page_directory_json,
      };
    } finally {
      E.free();
    }
    A.push({ name: 'strip-metadata', durationMs: performance.now() - v });
  } catch {
    return null;
  }
  let L = Math.min(u.size, a, c),
    P = (S > 0 ? _ * M * S : l * p) * r.channels * Math.max(1, r.bits_per_sample / 8),
    y = E => d(E) + 0.5 * P,
    U = 0;
  for (let E = 0; E < a; E++) U += y(E);
  let F = Math.min(a, i ? L * Oe : L),
    I = U / F,
    C = [],
    N = 0;
  for (let E = 0; E < F && N < a; E++) {
    let J = 0,
      k = N,
      V = a - (F - E - 1);
    for (; k < V && (J < I || k === N);) ((J += y(k)), k++);
    (E === F - 1 && (k = a), C.push({ first: N, last: k }), (N = k));
  }
  if (i) {
    for (let E = 0; E < b.length; E++) if (h[E] + b[E] > i.total) return null;
  }
  let j = $e(r.bits_per_sample, r.sample_format),
    K = Number(r.compression) === 7 ? r.jpeg_tables : null,
    ce = Number(r.orientation || 1),
    oe =
      Number(r.compression) === 7 && T?.photometric_interpretation === 6
        ? 2
        : (T?.photometric_interpretation ?? 1),
    R = f > 1 && !(ce >= 5 && ce <= 8) && !ye(f, oe, r.sample_format, r.bits_per_sample),
    $ = {
      width: l,
      height: m,
      channels: r.channels,
      outputChannels: f,
      bitsPerSample: r.bits_per_sample,
      compression: r.compression,
      rowsPerStrip: p,
      predictor: r.predictor,
      sampleFormat: r.sample_format,
      littleEndian: r.little_endian,
      planarConfiguration: r.planar_configuration || 1,
      orientation: r.orientation || 1,
      tileWidth: M,
      tileLength: S,
      blocksAcross: _,
      lercAdditionalCompression: x,
      photometricInterpretation: r.photometric_interpretation || 1,
      planes: R,
    },
    z = performance.now(),
    Z = 0,
    ie = C.map(async (E, J) => {
      let k = E.first * w,
        V = E.last * w,
        W = e;
      if (i) {
        let O = 0;
        for (let re = k; re < V; re++) O = Math.max(O, h[re] + b[re]);
        if ((await i.whenAvailable(O), (W = i.bytes), W.byteLength === 0))
          throw new Error('stream bytes were released');
      }
      let { blob: X, rangeCounts: D } = Ee(W, h, b, k, V, K);
      return (
        ++Z === C.length && n?.(),
        u.run(
          { raw: !!j, blob: X.buffer, counts: D.buffer, firstStrip: E.first, ...$ },
          [X.buffer, D.buffer],
          J
        )
      );
    }),
    q = Number(r.orientation || 1),
    ee = q >= 5 && q <= 8,
    Y = ee ? m : l,
    G = ee ? l : m,
    Q = Y * G * f,
    H = j === 'u8' ? new Uint8Array(Q) : j === 'u16' ? new Uint16Array(Q) : new Float32Array(Q),
    Ye = Y * G,
    te = R ? Array.from({ length: f }, () => new H.constructor(Ye)) : void 0;
  if (Z === C.length && H.byteLength >= me && Number(r.compression) !== 1) {
    let E = performance.now();
    if ((ae(H), te)) for (let J of te) ae(J);
    A.push({ name: 'strip-prefault', durationMs: performance.now() - E });
  }
  let Te = [],
    ke = !1,
    he = 0;
  if (Z < C.length && !ee && H.byteLength >= me && Number(r.compression) !== 1) {
    let E = 4194304 / H.BYTES_PER_ELEMENT,
      J = [H, ...(te || [])];
    (async () => {
      for (let k of J) {
        let V = k === H ? 1 : f;
        for (let W = 0; W < k.length && !ke; W += E) {
          let X = Math.min(k.length, W + E);
          if (!Te.some(([D, O]) => D < X * V && O > W * V)) {
            let D = performance.now();
            (ae(k.subarray(W, X)), (he += performance.now() - D));
          }
          await new Promise(D => setTimeout(D, 0));
        }
      }
    })();
  }
  let de = 1 / 0,
    pe = -1 / 0,
    Ue = 0,
    be = 0;
  try {
    await Promise.all(
      ie.map(async (E, J) => {
        let k = await E,
          V = performance.now();
        if (((be = Math.max(be, Number(k.ms) || 0)), k.transposed)) {
          let W = Number(k.bandWidth),
            X = Number(k.destinationStart);
          for (let D = 0; D < G; D++) {
            let O = D * W * f,
              re = (D * Y + X) * f;
            H.set(k.samples.subarray(O, O + W * f), re);
          }
        } else {
          let W = Number(k.destinationStart) * l * f;
          if ((Te.push([W, W + k.samples.length]), H.set(k.samples, W), te)) {
            let X = k.samples.length / f,
              D = Number(k.destinationStart) * l;
            for (let O = 0; O < f; O++) te[O].set(k.planes.subarray(O * X, (O + 1) * X), D);
          }
        }
        ((Ue += performance.now() - V), k.min < de && (de = k.min), k.max > pe && (pe = k.max));
      })
    );
  } catch (E) {
    return (console.warn('[StripPool] Range decode failed, falling back:', E), null);
  } finally {
    ke = !0;
  }
  return (
    he > 0 && A.push({ name: 'strip-prefault-streamed', durationMs: he }),
    A.push({ name: 'strip-workers', durationMs: performance.now() - z }),
    A.push({ name: 'strip-slowest-worker', durationMs: be }),
    A.push({ name: 'strip-assemble', durationMs: Ue }),
    q !== 1 && A.push({ name: 'orientation-fused', durationMs: 0 }),
    H.byteLength >= 64 * 1024 * 1024 &&
      u.retire() &&
      A.push({ name: 'strip-pool-retired', durationMs: 0 }),
    {
      tileWidth: M,
      tileLength: S,
      tileCount: M > 0 ? b.length : 0,
      width: Y,
      height: G,
      channels: f,
      bitsPerSample: r.bits_per_sample,
      sampleFormat: r.sample_format,
      compression: r.compression,
      predictor: r.predictor,
      planarConfiguration: r.planar_configuration || 1,
      rowsPerStrip: p,
      stripCount: a,
      photometricInterpretation: oe,
      pageCount: T?.page_count ?? 1,
      allTagsJson: T?.all_tags_json ?? '[]',
      omeXml: T?.ome_xml || void 0,
      geoJson: T?.geo_json || void 0,
      pageDirectoryJson: T?.page_directory_json || void 0,
      data: H,
      planes: te,
      min: de,
      max: pe,
      workers: C.length,
      timings: A,
    }
  );
}
export {
  ye as a,
  ne as b,
  Ke as c,
  lt as d,
  ut as e,
  _t as f,
  gt as g,
  At as h,
  Pt as i,
  et as j,
  ot as k,
  Se as l,
  xt as m,
  Mt as n,
  St as o,
  Ee as p,
  Et as q,
  it as r,
};
