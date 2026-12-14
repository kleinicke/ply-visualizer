import { a as Ie } from './chunk-MUAYKGCU.js';
import { a as ve, b as me } from './chunk-FNCECGTO.js';
import { a as Le } from './chunk-7YTLNMHE.js';
function G(e) {
  let o = e?.buffer;
  !e ||
    !o ||
    typeof o.transfer != 'function' ||
    o.detached ||
    e.byteOffset !== 0 ||
    e.byteLength !== o.byteLength ||
    o.transfer(0);
}
function Re(e, o) {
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
function we(e, o, t, r) {
  return e === 3 && o === 2 && t === 1 && (r === 8 || r === 16);
}
function le(e, o, t = !1) {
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
  if (!(i === 1 && n === 1) && !we(i, n, s, r)) return null;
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
    d = c[0],
    b = l * m * i,
    p = i * a.BYTES_PER_ELEMENT,
    A = b * a.BYTES_PER_ELEMENT,
    x = e.tile_width || 0,
    S = e.tile_length || 0,
    w = x ? Math.ceil(l / x) : 1;
  if (
    !l ||
    !m ||
    !f ||
    !Number.isSafeInteger(A) ||
    A > o ||
    u.length !== c.length ||
    c.length !== w * Math.ceil(m / f)
  )
    return null;
  if (x) {
    let M = x * S * p;
    if (f !== S || !Number.isSafeInteger(M) || M > o) return null;
    for (let h = 0; h < c.length; h++)
      if (u[h] !== M || !Number.isSafeInteger(c[h]) || c[h] < 0 || c[h] > o - M) return null;
  } else {
    let M = l * p;
    if (!Number.isSafeInteger(d) || d < 0 || d + A > o) return null;
    for (let h = 0; h < c.length; h++)
      if (c[h] !== d + h * f * M || u[h] !== Math.min(f, m - h * f) * M) return null;
  }
  return {
    Carrier: a,
    width: l,
    height: m,
    channels: i,
    photo: n,
    bits: r,
    format: s,
    first: d,
    length: b,
    byteLength: A,
    rows: f,
    counts: u,
    offsets: c,
    tileWidth: x,
    tileLength: S,
    pixelBytes: p,
    across: w,
  };
}
function Ke(e, o) {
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
  for (let d = 0; d < n.length; d++) {
    let b = (d % l) * s,
      p = Math.floor(d / l) * i,
      A = Math.min(s, t - b) * a,
      x = Math.min(i, r - p),
      S = n[d],
      w = p * u + b * a;
    for (let M = 0; M < x; M++, S += f, w += u) c.set(new Uint8Array(e, S, A), w);
  }
  return c.buffer;
}
function Ce(e, o, t, r, s, i) {
  let n = le(t, e.byteLength, !!i);
  if (!n) return null;
  let {
      Carrier: a,
      width: l,
      height: m,
      channels: c,
      photo: u,
      bits: f,
      format: d,
      first: b,
      length: p,
      byteLength: A,
      rows: x,
      counts: S,
      tileWidth: w,
      tileLength: M,
    } = n,
    h = r(o);
  try {
    if (h.page_count !== 1 || h.photometric_interpretation !== u) return null;
    let _ = !t.little_endian && f > 8 ? f / 8 : 0,
      F = !w && !_ && b % a.BYTES_PER_ELEMENT === 0,
      L = F ? new a(e, b, p) : new a(w ? Ke(e, n) : e.slice(b, b + A));
    (_ === 2 || _ === 4) && Ie(new Uint8Array(L.buffer), _, i);
    let [v, g] = w
      ? ['native TIFF tiles', 'decode-tiff-native-tiles']
      : F
        ? ['native TIFF view', 'decode-tiff-native-view']
        : _
          ? ['TIFF byte swap', 'decode-tiff-byte-swap']
          : ['native TIFF aligned copy', 'decode-tiff-aligned-copy'];
    return {
      pageIndex: 0,
      pageCount: 1,
      width: l,
      height: m,
      channels: c,
      bitsPerSample: f,
      sampleFormat: d,
      sampleKind: f === 8 ? 1 : f === 16 ? 3 : 0,
      compression: 1,
      predictor: 1,
      photometricInterpretation: u,
      planarConfiguration: 1,
      rowsPerStrip: h.rows_per_strip ?? (w ? m : x),
      stripCount: w ? 0 : S.length,
      stripByteCountTotal: w ? 0 : A,
      stripByteCountMax: w ? 0 : S[0],
      tileWidth: w,
      tileLength: M,
      tileCount: w ? S.length : 0,
      directDecode: !w,
      data: L,
      rasters: c === 1 ? [L] : [],
      min: NaN,
      max: NaN,
      allTagsJson: h.all_tags_json,
      omeXml: h.ome_xml || void 0,
      geoJson: h.geo_json || void 0,
      pageDirectoryJson: h.page_directory_json || void 0,
      decodedWith: v,
      decodeTimings: [{ name: g, durationMs: performance.now() - s }],
    };
  } finally {
    h.free();
  }
}
function se(e) {
  return e === 8 ? Uint8Array : e === 16 ? Uint16Array : Float32Array;
}
function Ze(e) {
  return Math.max(1, Math.floor(1048576 / e));
}
async function Ne(e, o, t, r, s, i, n) {
  let a = Math.ceil(e / t),
    l = se(r),
    m = n?.data ?? new l(a * Math.ceil(o / t)),
    c = e * l.BYTES_PER_ELEMENT,
    u = i?.strips.rows ?? Ze(e),
    f = n?.end ?? Math.ceil(o / u),
    d = 1 / 0,
    b = -1 / 0;
  for (let p = n?.start ?? 0; p < f;) {
    let A = p + 1,
      x,
      S,
      w;
    if (i) {
      let { starts: h, across: _ } = i.strips;
      for (; A < f && h[A + 1] - h[p] <= 4 * 1024 * 1024;) A++;
      ((x = h[p] - i.first),
        (S = h[A] - h[p]),
        (w = Uint32Array.from(i.counts.subarray(p * _, A * _))));
    } else ((x = p * u * c), (S = Math.min(u, o - p * u) * c), (w = Uint32Array.of(S)));
    let M = await s(x, S, w, p, u);
    try {
      let h = M.take_data();
      (m.set(h, Math.ceil((p * u) / t) * a),
        G(h),
        M.min < d && (d = M.min),
        M.max > b && (b = M.max));
    } finally {
      M.free();
    }
    p = A;
  }
  return { data: m, min: d, max: b };
}
function Be(e, o, t, r, s, i = 32) {
  return Ne(o, t, r, i, async (n, a, l, m, c) => {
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
function Ve(e, o, t) {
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
    d = se(a),
    b = c * u * d.BYTES_PER_ELEMENT;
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
    A = p;
  for (let w = 0; w < m.length; w++)
    if (
      !Number.isSafeInteger(A) ||
      l[w] !== A ||
      !Number.isSafeInteger(m[w]) ||
      m[w] <= 0 ||
      m[w] > 32 * 1024 * 1024 ||
      (r && m[w] !== b) ||
      ((A += m[w]), !Number.isSafeInteger(A) || A > t)
    )
      return null;
  if (A - p < s * i * d.BYTES_PER_ELEMENT * 0.98) return null;
  let x = l.length / f,
    S = new Float64Array(x + 1);
  for (let w = 0; w < x; w++) S[w] = l[w * f];
  return (
    (S[x] = A),
    {
      width: s,
      height: i,
      first: p,
      bits: a,
      byteLength: A - p,
      compression: e.compression,
      sampleFormat: e.sample_format,
      littleEndian: e.little_endian,
      counts: m,
      strips: { starts: S, rows: u, across: f, tileWidth: c },
    }
  );
}
function ft(e, o, t) {
  let r = t.tailOffset ? t.headerBytes : t.needed,
    s = t.tailOffset || o,
    i = le(e, o);
  if (!i) return Ve(e, r, s);
  if (i.channels !== 1 || i.first < r || i.first + i.byteLength > s) return null;
  let { first: n, width: a, height: l, bits: m, byteLength: c } = i;
  return { first: n, width: a, height: l, bits: m, byteLength: c };
}
async function mt(e, o, t, r, s) {
  try {
    let i = e.memory;
    return await Ne(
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
function We(e, o, t) {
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
function ze(e, o, t, r, s) {
  let i = (n, a) => Math.ceil(n / a);
  return s.map(([n, a, l, m]) => {
    let c = i(Math.max(n - e.x, 0), o),
      u = i(Math.max(a - e.y, 0), o),
      f = Math.min(i(n + l - e.x, o), t),
      d = Math.min(i(a + m - e.y, o), r);
    return c >= f || u >= d
      ? null
      : {
          x0: c,
          y0: u,
          x1: f,
          y1: d,
          rect: { x: e.x + c * o, y: e.y + u * o, width: (f - c) * o, height: (d - u) * o },
        };
  });
}
function De(e, o, t, r, s) {
  if (s.width !== r.x1 - r.x0 || s.height !== r.y1 - r.y0) return !1;
  let i = s.width * t;
  for (let n = 0; n < s.height; n++)
    e.set(s.samples.subarray(n * i, (n + 1) * i), ((r.y0 + n) * o + r.x0) * t);
  return !0;
}
function Oe(e) {
  let o = Number(e?.width || 0),
    t = Number(e?.height || 0),
    r = Math.max(1, Number(e?.channels || 1)),
    s = Math.max(1, Math.ceil(Number(e?.bits_per_sample || 8) / 8));
  return o * t * r * s;
}
function _e(e, o = 8) {
  let t = Math.max(0, Number(e?.strip_count || 0)),
    r = Math.max(0, Math.min(8, Math.floor(o)));
  if (t < 2 || r < 2) return 0;
  if (Number(e?.compression) === 34925) {
    let s = Math.max(2, Math.ceil(Oe(e) / 2097152));
    return Math.min(t, r, s);
  }
  return Math.min(t, r);
}
function ge(e, o = 1 / 0) {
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
      : Oe(e) >= 32 * 1024 * 1024 &&
        (n === 5e4
          ? (a = 2)
          : n === 7 && o >= 1024 * 1024
            ? (a = 4)
            : (n === 8 || n === 32946) && o >= 512 * 1024 && (a = o >= 16 * 1024 * 1024 ? 2 : 4)),
    t >= a && r > 0 && s > 0 && r * s >= 2e6 && _e(e) >= 2
  );
}
var Ae = 8,
  je = 4;
function Ge(e, o) {
  return o === 1 && e === 8
    ? 'u8'
    : o === 1 && e === 16
      ? 'u16'
      : o === 3 && e === 32
        ? 'f32'
        : null;
}
var he = 16 * 1024 * 1024;
function ue(e) {
  let o = 4096 / e.BYTES_PER_ELEMENT;
  for (let t = 0; t < e.length; t += o) e[t] = 0;
}
var fe = class {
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
    async ensure(o, t = Ae) {
      o && (this._module = o);
      let r = globalThis.navigator?.hardwareConcurrency || 4,
        s = Math.max(2, Math.min(Ae, t, r - 1));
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
      if (((this._module = await Le()), this._module)) return this._spawn(this._module, o);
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
  B = new fe(),
  Je = new fe(),
  He = new fe(),
  ce = new WeakMap(),
  Qe = 0;
function Me(e, o, t) {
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
async function xt(e, o, t, r, s) {
  if (r?.aborted) return null;
  if (!ce.has(e)) {
    let h,
      _ = null;
    try {
      ((h = o.tiff_float_strip_plan(await me(new Uint8Array(e)))),
        h && (_ = Me(h, h.offsets, h.counts)));
    } catch {
    } finally {
      h?.free();
    }
    ce.set(e, _);
  }
  let i = ce.get(e);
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
    d = { ...t, x: t.x % m, y: t.y % c };
  if (d.x + d.width > m || (n.tileWidth && d.y + d.height > c)) return null;
  let b = Math.ceil((d.y + d.height) / c);
  if (b > 1 && b * m * c > 8e6) return null;
  let p = f * Math.ceil(n.width / m) + u,
    A = 0;
  for (let h = p; h < p + b; h++) {
    let _ = a[h],
      F = l[h];
    if (
      !Number.isSafeInteger(_) ||
      !Number.isSafeInteger(F) ||
      _ < 0 ||
      F < 0 ||
      (!F && s) ||
      F > 4294967295 ||
      _ + F > (s?.size ?? e.byteLength) ||
      (s && _ !== a[p] + A) ||
      ((A += F), (s || b > 1) && A > 64 * 1024 * 1024)
    )
      return null;
  }
  let x = a[p],
    S = l[p],
    w = se(n.bitsPerSample),
    M = w.BYTES_PER_ELEMENT;
  if (
    !s &&
    b === 1 &&
    n.compression === 1 &&
    n.predictor === 1 &&
    n.littleEndian &&
    n.photometricInterpretation === 1 &&
    new Uint8Array(Uint16Array.of(1).buffer)[0] === 1 &&
    S === m * (n.tileWidth ? c : Math.min(c, n.height - f * c)) * M
  ) {
    let h = new Uint8Array(e),
      _ = new w(t.width * t.height),
      F = new Uint8Array(_.buffer),
      L = t.width * M;
    for (let v = 0; v < t.height; v++) {
      let g = x + ((d.y + v) * m + d.x) * M;
      F.set(h.subarray(g, g + L), v * L);
    }
    return {
      width: t.width,
      height: t.height,
      channels: 1,
      bitsPerSample: n.bitsPerSample,
      sampleFormat: n.sampleFormat,
      blocksDecoded: 1,
      data: _ instanceof Float32Array ? _ : new Float32Array(_),
    };
  }
  try {
    let h = typeof Worker > 'u' ? null : await Se(n.compression, 4, He);
    if ((!h && !s) || r?.aborted) return null;
    let _, F;
    if (s) {
      let g = await s.read(x, A);
      if (!g || r?.aborted || g.byteLength !== A || n.tileWidth || i.tables) return null;
      ((_ =
        g.byteOffset === 0 && g.buffer instanceof ArrayBuffer && g.buffer.byteLength === A
          ? new Uint8Array(g.buffer)
          : g.slice()),
        (F = Uint32Array.from(l.subarray(p, p + b))));
    } else ({ blob: _, rangeCounts: F } = Te(new Uint8Array(e), a, l, p, p + b, i.tables));
    let L = n.tileWidth ? { ...n, width: m, height: c, rowsPerStrip: c, blocksAcross: 1 } : n;
    if (!h) {
      let g = o.decode_tiff_preview_range(
        _,
        F,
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
        let P = We(g.take_data(), n.width, d);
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
    let v = await h.run(
      { ...L, crop: d, raw: !0, firstStrip: n.tileWidth ? 0 : f, blob: _.buffer, counts: F.buffer },
      [_.buffer, F.buffer],
      Qe++
    );
    return r?.aborted || v.samples?.length !== t.width * t.height * n.channels
      ? null
      : {
          width: t.width,
          height: t.height,
          channels: n.channels,
          bitsPerSample: n.bitsPerSample,
          sampleFormat: n.sampleFormat,
          blocksDecoded: b,
          data: v.samples,
        };
  } catch (h) {
    return (console.warn('[DetailPool] Strip failed, using region decoder:', h), null);
  }
}
var qe = new Set([34887, 34925, 34712, 33003, 33004, 33005, 34934, 22610]);
async function Se(e, o, t = B) {
  let r = t;
  if (qe.has(e))
    try {
      let { codecWasmModule: s } = await import('./codec-wasm-wrapper-7K72M2NK.js'),
        i = await s();
      if (((r = Je), !(await r.ensure(i, o)))) return null;
    } catch (s) {
      return (
        console.warn('[StripPool] Extended codec module unavailable, falling back:', s),
        null
      );
    }
  else if (!(await r.ensure(void 0, o))) return null;
  return r.size < 2 ? null : r;
}
function Mt() {
  B.ensure();
}
function et(e, o) {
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
async function St(e, o, t = !1, r) {
  let s = new Uint8Array(e),
    i = performance.now(),
    n = r ?? Re(s, o?.hdr_scanline_plan);
  if (!n) return null;
  let { width: a, height: l, offsets: m, exposure: c, gamma: u, allTagsJson: f } = n,
    d = r ? [] : [{ name: 'hdr-plan', durationMs: performance.now() - i }];
  if (l < 16 || a * l < 2e6 || !(await B.ensure()) || B.size < 2) return null;
  let b = Math.min(B.size, l),
    p = P => m[P + 1] - m[P] + 0.5 * a * 12,
    A = 0;
  for (let P = 0; P < l; P++) A += p(P);
  let x = A / b,
    S = [],
    w = 0;
  for (let P = 0; P < b && w < l; P++) {
    let I = l - (b - P - 1),
      y = w,
      R = 0;
    for (; y < I && (R < x || y === w);) R += p(y++);
    (P === b - 1 && (y = l), S.push({ first: w, last: y }), (w = y));
  }
  let M = performance.now(),
    h = 1 / 0,
    _ = -1 / 0,
    F = t ? 4 : 3,
    L = t ? new Uint8Array(a * l * F) : new Float32Array(a * l * F),
    v = S.map(async (P, I) => {
      let y = s.slice(m[P.first], m[P.last]),
        R = new Float64Array(P.last - P.first + 1);
      for (let U = P.first; U <= P.last; U++) R[U - P.first] = m[U] - m[P.first];
      let k = await B.run(
        {
          kind: 'hdr-rows',
          packed: t,
          blob: y.buffer,
          width: a,
          rows: P.last - P.first,
          rowOffsets: R.buffer,
        },
        [y.buffer, R.buffer],
        I
      );
      if (
        k.samples.length !== (P.last - P.first) * a * F ||
        k.samples.constructor !== L.constructor
      )
        throw new Error('Invalid HDR worker result');
      (t && ((h = Math.min(h, k.min)), (_ = Math.max(_, k.max))),
        L.set(k.samples, P.first * a * F),
        G(k.samples));
    });
  if (L.byteLength >= he) {
    let P = performance.now();
    (ue(L), d.push({ name: 'hdr-prefault', durationMs: performance.now() - P }));
  }
  try {
    await Promise.all(v);
  } catch (P) {
    return (console.warn('[StripPool] HDR scanline decode failed, falling back:', P), null);
  }
  (d.push({ name: 'hdr-workers', durationMs: performance.now() - M }),
    L.byteLength >= 64 * 1024 * 1024 && B.retire());
  let g = et(L, o);
  return (
    h <= _ && (g.range = { min: h, max: _ }),
    {
      width: a,
      height: l,
      exposure: c,
      gamma: u,
      allTagsJson: f,
      samples: g,
      workers: S.length,
      timings: d,
    }
  );
}
async function Et(e, o, t) {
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
    d = i.row_counts;
  i.free?.();
  let b = [{ name: 'psd-plan', durationMs: performance.now() - s }];
  if (a < 16 || n * a < 2e6 || !(await B.ensure()) || B.size < 2) return null;
  let p = l.length,
    A = Math.min(B.size, a),
    x = g => {
      let P = 0.5 * n * 4;
      for (let I = 0; I < p; I++) P += d[I * a + g];
      return P;
    },
    S = 0;
  for (let g = 0; g < a; g++) S += x(g);
  let w = S / A,
    M = [],
    h = 0;
  for (let g = 0; g < A && h < a; g++) {
    let P = a - (A - g - 1),
      I = h,
      y = 0;
    for (; I < P && (y < w || I === h);) y += x(I++);
    (g === A - 1 && (I = a), M.push({ first: h, last: I }), (h = I));
  }
  let _ = performance.now(),
    F = M.map(g => {
      let P = g.last - g.first,
        I = new Uint32Array(p * P),
        y = 0;
      for (let k = 0; k < p; k++)
        for (let U = 0; U < P; U++) {
          let N = d[k * a + g.first + U];
          ((I[k * P + U] = N), (y += N));
        }
      let R = new Uint8Array(y);
      for (let k = 0, U = 0; k < p; k++)
        for (let N = 0; N < P; N++) {
          let W = f[k * a + g.first + N],
            Z = I[k * P + N];
          (R.set(r.subarray(W, W + Z), U), (U += Z));
        }
      return { range: g, rows: P, rangeCounts: I, blob: R };
    });
  (b.push({ name: 'psd-copy-ranges', durationMs: performance.now() - _ }), t?.());
  let L = new Uint8ClampedArray(n * a * 4),
    v = 0;
  try {
    await Promise.all(
      F.map(async (g, P) => {
        let I = await B.run(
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
        ((v = Math.max(v, Number(I.ms) || 0)), L.set(I.rgba, g.range.first * n * 4), G(I.rgba));
      })
    );
  } catch (g) {
    return (console.warn('[StripPool] PSD composite decode failed, falling back:', g), null);
  }
  return (
    b.push({ name: 'psd-workers', durationMs: performance.now() - _ }),
    b.push({ name: 'psd-slowest-worker', durationMs: v }),
    { width: n, height: a, data: L, workers: M.length, timings: b }
  );
}
async function tt(e, o, t, r) {
  if (typeof o?.tiff_preview_header != 'function' || typeof o?.tiff_float_strip_plan != 'function')
    return null;
  let s = e instanceof Uint8Array ? e : new Uint8Array(e),
    i = performance.now(),
    n = t ? s : await me(s),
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
      let c = le(l, t?.total ?? s.byteLength);
      if (c?.channels === 1) return await nt(e, s, l, c, m, o, a, i, t, r);
    }
    return await ot(e, s, l, m, a, i, t, r);
  } finally {
    (l?.free(), m?.free());
  }
}
function rt() {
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
async function nt(e, o, t, r, s, i, n, a, l, m) {
  let { first: c, width: u, height: f } = r,
    d = performance.now(),
    b = d,
    p;
  try {
    p = await Be(
      i,
      u,
      f,
      n,
      async (x, S) => {
        let w = c + x,
          M = w + S;
        l && l.received < M
          ? (await l.whenAvailable(M), (b = performance.now()))
          : performance.now() - b >= 6 && (await rt(), (b = performance.now()));
        let h = l ? l.bytes : o;
        if (!h || l?.error) throw new Error('Raw preview source unavailable');
        return h.subarray(w, M);
      },
      r.bits
    );
  } catch (x) {
    return (console.warn('[TIFF] Raw preview failed, falling back:', x), null);
  }
  let A = l?.bytes?.buffer ?? e;
  return (
    A instanceof ArrayBuffer && ce.set(A, Me(t, t.offsets, r.counts)),
    m?.(),
    Ee(s, p.data, p.min, p.max, 'wasm (bounded raw preview)', [
      { name: 'preview-plan', durationMs: d - a },
      { name: 'preview-raw', durationMs: performance.now() - d },
    ])
  );
}
async function ot(e, o, t, r, s, i, n, a) {
  let l = t.strip_count,
    m = await Se(t.compression, Math.min(Ae, l));
  if (!m) return null;
  let c = [{ name: 'preview-plan', durationMs: performance.now() - i }],
    u = t.offsets,
    f = t.counts,
    d = t.blocks_per_unit || 1,
    b = t.tile_width || 0,
    p = t.tile_length || 0,
    A = p > 0 ? p : t.rows_per_strip,
    x = p > 0 ? (t.blocks_across || 1) * b * p : t.width * t.rows_per_strip,
    w =
      ((t.compression === 8 || t.compression === 32946) && t.predictor === 3 ? 0.07 : 0.5) * x * 4,
    M = C => {
      let Q = w;
      for (let D = 0; D < d; D++) Q += f[C * d + D];
      return Q;
    },
    h = Math.min(m.size, l),
    _ = Math.min(l, n ? h * je : h),
    F = 0;
  for (let C = 0; C < l; C++) F += M(C);
  let L = F / _,
    v = [],
    g = 0;
  for (let C = 0; C < _ && g < l; C++) {
    let Q = l - (_ - C - 1),
      D = g,
      V = 0;
    for (; D < Q && (V < L || D === g);) V += M(D++);
    (C === _ - 1 && (D = l), v.push({ first: g, last: D }), (g = D));
  }
  if (n) {
    for (let C = 0; C < f.length; C++) if (u[C] + f[C] > n.total) return null;
  }
  let P = r.width,
    I = r.height,
    y = se(t.bits_per_sample),
    R = new y(P * I),
    k = t.compression === 7 ? t.jpeg_tables : void 0,
    U = 0,
    N = 1 / 0,
    W = -1 / 0,
    Z = {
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
    te = performance.now();
  try {
    await Promise.all(
      v.map(async (C, Q) => {
        let D = C.first * d,
          V = C.last * d,
          ae = o;
        if (n) {
          let q = 0;
          for (let ee = D; ee < V; ee++) q = Math.max(q, u[ee] + f[ee]);
          if ((await n.whenAvailable(q), (ae = n.bytes), ae.byteLength === 0))
            throw new Error('stream bytes were released');
        }
        let { blob: re, rangeCounts: ne } = Te(ae, u, f, D, V, k);
        ++U === v.length && a?.();
        let Y = await m.run(
          { kind: 'tiff-preview', blob: re.buffer, counts: ne.buffer, firstStrip: C.first, ...Z },
          [re.buffer, ne.buffer],
          Q
        );
        (R.set(Y.samples, Math.ceil((C.first * A) / s) * P),
          G(Y.samples),
          Y.min < N && (N = Y.min),
          Y.max > W && (W = Y.max));
      })
    );
  } catch (C) {
    return (console.warn('[StripPool] Bounded preview decode failed, falling back:', C), null);
  }
  let H = n?.bytes?.buffer ?? e;
  return (
    H instanceof ArrayBuffer && ce.set(H, Me(t, u, f)),
    c.push({ name: 'preview-workers', durationMs: performance.now() - te }),
    Ee(r, R, N, W, `wasm (bounded preview, ${v.length} workers)`, c)
  );
}
function it() {
  typeof Worker < 'u' && He.ensure(void 0, 4);
}
function Ee(e, o, t, r, s, i) {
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
async function Tt(e) {
  let { width: o, height: t, dataY: r, counts: s, yCoordinates: i } = e,
    n = e.compressed,
    a = e.offsets?.length ? e.offsets : null,
    l = e.channelKinds ?? Uint32Array.of(2),
    u =
      l.length === 1 &&
      l[0] === 2 &&
      (!e.selection || (e.selection.length === 1 && e.selection[0] === 0))
        ? null
        : (e.selection ?? Int32Array.of(0)),
    f = Array.from(l).reduce((y, R) => y + (R === 1 ? 2 : 4), 0) * o,
    d = u ? u.length : 1;
  if (
    s.length < 16 ||
    s.length !== i.length ||
    o * t * (e.channelKinds?.length ?? 1) < 2e6 ||
    !(await B.ensure()) ||
    B.size < 2
  )
    return null;
  let b = new Uint32Array(s.length),
    p = new Uint32Array(s.length),
    A = 0;
  for (let y = 0; y < s.length; y++) {
    let R = i[y] - r;
    if (R !== y * 16 || R >= t) return null;
    ((b[y] = Math.min(16, t - R)), (p[y] = A), (A += s[y]));
  }
  if (a) {
    if (a.length !== s.length) return null;
    for (let y = 0; y < s.length; y++) if (a[y] + s[y] > n.byteLength) return null;
  } else if (A !== n.byteLength) return null;
  let x = Math.min(B.size, s.length),
    S = y => s[y] + 0.5 * b[y] * f,
    w = 0;
  for (let y = 0; y < s.length; y++) w += S(y);
  let M = w / x,
    h = [],
    _ = 0;
  for (let y = 0; y < x && _ < s.length; y++) {
    let R = x - y,
      k = s.length - (R - 1),
      U = _,
      N = 0;
    for (; U < k && (N < M || U === _);) N += S(U++);
    (y === x - 1 && (U = s.length), h.push({ first: _, last: U }), (_ = U));
  }
  let F = performance.now(),
    L = h.map((y, R) => {
      let k = p[y.first],
        U = y.last - 1,
        N = p[U] + s[U],
        W;
      if (a) {
        W = new Uint8Array(N - k);
        for (let H = y.first; H <= U; H++) {
          let C = a[H];
          W.set(n.subarray(C, C + s[H]), p[H] - k);
        }
      } else W = n.slice(k, N);
      let Z = s.slice(y.first, y.last),
        te = b.slice(y.first, y.last);
      return B.run(
        {
          kind: 'exr-zip',
          blob: W.buffer,
          counts: Z.buffer,
          rows: te.buffer,
          width: o,
          kinds: u ? Array.from(l) : void 0,
          selection: u ? Array.from(u) : void 0,
        },
        [W.buffer, Z.buffer, te.buffer],
        R
      );
    });
  n = e.compressed = new Uint8Array(0);
  let v = new Float32Array(o * t * d);
  v.byteLength >= he && ue(v);
  let g = 1 / 0,
    P = -1 / 0;
  try {
    await Promise.all(
      L.map(async (y, R) => {
        let k = await y,
          U = i[h[R].first] - r;
        (v.set(k.samples, U * o * d),
          G(k.samples),
          k.min < g && (g = k.min),
          k.max > P && (P = k.max));
      })
    );
  } catch (y) {
    return (console.warn('[StripPool] EXR ZIP range failed, falling back:', y), null);
  }
  let I = performance.now() - F;
  return (
    v.byteLength >= 64 * 1024 * 1024 && B.retire(),
    { data: v, min: g, max: P, workers: h.length, durationMs: I, channels: d }
  );
}
async function Ut(e) {
  let { tiles: o, factor: t, width: r, height: s, region: i } = e;
  if (o.length < 2) return null;
  let n = B;
  try {
    if (e.codec) {
      let { codecWasmModule: u } = await import('./codec-wasm-wrapper-7K72M2NK.js');
      if (((n = Je), !(await n.ensure(await u())))) return null;
    } else if (!(await n.ensure())) return null;
  } catch {
    return null;
  }
  if (n.size < 2) return null;
  let a = ze(
      i,
      t,
      r,
      s,
      o.map(u => u.rect)
    ),
    l = o.map((u, f) => {
      let d = a[f];
      if (!d) return null;
      let b = { ...e.options, factor: t, rect: d.rect, positions: [u.position] },
        p = u.bytes.slice().buffer;
      return {
        job: d,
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
      let d = u[f],
        b = l[f];
      if (
        !(!d || !b) &&
        (m || ((c = d.channels), (m = new Float32Array(r * s * c))), !De(m, r, c, b.job, d))
      )
        return null;
    }
  } catch (u) {
    return (console.warn('[StripPool] CZI tile failed, decoding in one worker:', u), null);
  }
  return m ? { data: m, channels: c, workers: Math.min(n.size, o.length) } : null;
}
async function kt(e, o, t) {
  try {
    if ((await e.whenAvailable(16), e.rawPreview)) {
      let { head: n, pixels: a, min: l, max: m } = e.rawPreview,
        c = o.tiff_preview_header(n);
      try {
        if (!c) return null;
        c.compression !== 1 && it();
        let u = se(c.bits_per_sample),
          f = u.BYTES_PER_ELEMENT;
        if (a.byteLength !== c.width * c.height * f) return null;
        let d =
          a.byteOffset % f || !(a.buffer instanceof ArrayBuffer)
            ? new u(a.slice().buffer)
            : new u(a.buffer, a.byteOffset, a.byteLength / f);
        return { preview: Ee(c, d, l ?? 1 / 0, m ?? -1 / 0, 'wasm (local file preview)', []) };
      } finally {
        c?.free();
      }
    }
    let r = await ve(e);
    if (!r?.singleImage || !e.bytes) return null;
    await e.whenAvailable(r.needed);
    let s = r.metadata();
    if (o?.tiff_preview_reduction?.(s) > 0) {
      let n = await tt(s, o, e, t);
      return n ? { preview: n } : null;
    }
    let i = await st(s, o, e, t);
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
function Te(e, o, t, r, s, i) {
  let n =
      i && i.length >= 2 && i[i.length - 2] === 255 && i[i.length - 1] === 217
        ? i.subarray(0, i.length - 2)
        : i,
    a = new Uint32Array(s - r),
    l = 0;
  for (let u = r; u < s; u++) {
    if (!t[u]) continue;
    let f = o[u],
      d = n?.length && t[u] >= 2 && e[f] === 255 && e[f + 1] === 216 ? 2 : 0,
      b = t[u] + (n?.length ?? 0) - d;
    if (b > 4294967295) throw new RangeError('TIFF block exceeds worker capacity');
    ((a[u - r] = b), (l += b));
  }
  let m = new Uint8Array(l),
    c = 0;
  for (let u = r; u < s; u++) {
    if (!t[u]) continue;
    n?.length && (m.set(n, c), (c += n.length));
    let f = a[u - r] - (n?.length ?? 0),
      d = o[u] + t[u];
    (m.set(e.subarray(d - f, d), c), (c += f));
  }
  return { blob: m, rangeCounts: a };
}
async function Ft(e, o, t) {
  let r = performance.now(),
    s = t.tiff_float_strip_plan?.(o);
  if (!s) return null;
  try {
    let i = Ce(e, o, s, t.tiff_strip_metadata, r, t.swap_sample_bytes);
    return i || !ge(s, e.byteLength) ? i : await Ye(new Uint8Array(e), o, t, s, r);
  } finally {
    s.free();
  }
}
async function st(e, o, t, r) {
  if (!o || typeof o.tiff_float_strip_plan != 'function') return null;
  let s = e instanceof Uint8Array ? e : new Uint8Array(e),
    i = performance.now(),
    n = t ? s : await me(s),
    a;
  try {
    a = o.tiff_float_strip_plan(n);
  } catch {
    return null;
  }
  if (!a) return null;
  try {
    return !ge(a, t?.total ?? s.byteLength) || (t && le(a, t.total, !!o.swap_sample_bytes))
      ? null
      : await Ye(s, n, o, a, i, t, r);
  } finally {
    a.free();
  }
}
async function Ye(e, o, t, r, s, i, n) {
  let a = r.strip_count,
    l = r.width,
    m = r.height,
    c = _e(r),
    u = await Se(r.compression, c);
  if (!u) return null;
  let f = Number(r.photometric_interpretation) === 5 ? 3 : r.channels,
    d = r.offsets,
    b = r.counts,
    p = r.rows_per_strip,
    A = r.blocks_per_unit || 1,
    x = r.tile_width || 0,
    S = r.tile_length || 0,
    w = r.blocks_across || 1,
    M = r.lerc_additional_compression || 0,
    h = E => {
      let J = 0;
      for (let T = 0; T < A; T++) J += b[E * A + T];
      return J;
    },
    _ = [{ name: 'strip-plan', durationMs: performance.now() - s }],
    F = performance.now(),
    L;
  try {
    let E = t.tiff_strip_metadata(o);
    try {
      L = {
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
    _.push({ name: 'strip-metadata', durationMs: performance.now() - F });
  } catch {
    return null;
  }
  let v = Math.min(u.size, a, c),
    P = (S > 0 ? w * x * S : l * p) * r.channels * Math.max(1, r.bits_per_sample / 8),
    I = E => h(E) + 0.5 * P,
    y = 0;
  for (let E = 0; E < a; E++) y += I(E);
  let R = Math.min(a, i ? v * je : v),
    k = y / R,
    U = [],
    N = 0;
  for (let E = 0; E < R && N < a; E++) {
    let J = 0,
      T = N,
      $ = a - (R - E - 1);
    for (; T < $ && (J < k || T === N);) ((J += I(T)), T++);
    (E === R - 1 && (T = a), U.push({ first: N, last: T }), (N = T));
  }
  if (i) {
    for (let E = 0; E < b.length; E++) if (d[E] + b[E] > i.total) return null;
  }
  let W = Ge(r.bits_per_sample, r.sample_format),
    Z = Number(r.compression) === 7 ? r.jpeg_tables : null,
    te = Number(r.orientation || 1),
    H =
      Number(r.compression) === 7 && L?.photometric_interpretation === 6
        ? 2
        : (L?.photometric_interpretation ?? 1),
    C = f > 1 && !(te >= 5 && te <= 8) && !we(f, H, r.sample_format, r.bits_per_sample),
    Q = {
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
      tileWidth: x,
      tileLength: S,
      blocksAcross: w,
      lercAdditionalCompression: M,
      photometricInterpretation: r.photometric_interpretation || 1,
      planes: C,
    },
    D = performance.now(),
    V = 0,
    ae = U.map(async (E, J) => {
      let T = E.first * A,
        $ = E.last * A,
        z = e;
      if (i) {
        let j = 0;
        for (let ie = T; ie < $; ie++) j = Math.max(j, d[ie] + b[ie]);
        if ((await i.whenAvailable(j), (z = i.bytes), z.byteLength === 0))
          throw new Error('stream bytes were released');
      }
      let { blob: K, rangeCounts: O } = Te(z, d, b, T, $, Z);
      return (
        ++V === U.length && n?.(),
        u.run(
          { raw: !!W, blob: K.buffer, counts: O.buffer, firstStrip: E.first, ...Q },
          [K.buffer, O.buffer],
          J
        )
      );
    }),
    re = Number(r.orientation || 1),
    ne = re >= 5 && re <= 8,
    Y = ne ? m : l,
    q = ne ? l : m,
    ee = Y * q * f,
    X = W === 'u8' ? new Uint8Array(ee) : W === 'u16' ? new Uint16Array(ee) : new Float32Array(ee),
    Xe = Y * q,
    oe = C ? Array.from({ length: f }, () => new X.constructor(Xe)) : void 0;
  if (V === U.length && X.byteLength >= he && Number(r.compression) !== 1) {
    let E = performance.now();
    if ((ue(X), oe)) for (let J of oe) ue(J);
    _.push({ name: 'strip-prefault', durationMs: performance.now() - E });
  }
  let Ue = [],
    ke = !1,
    de = 0;
  if (V < U.length && !ne && X.byteLength >= he && Number(r.compression) !== 1) {
    let E = 4194304 / X.BYTES_PER_ELEMENT,
      J = [X, ...(oe || [])];
    (async () => {
      for (let T of J) {
        let $ = T === X ? 1 : f;
        for (let z = 0; z < T.length && !ke; z += E) {
          let K = Math.min(T.length, z + E);
          if (!Ue.some(([O, j]) => O < K * $ && j > z * $)) {
            let O = performance.now();
            (ue(T.subarray(z, K)), (de += performance.now() - O));
          }
          await new Promise(O => setTimeout(O, 0));
        }
      }
    })();
  }
  let pe = 1 / 0,
    be = -1 / 0,
    Fe = 0,
    ye = 0;
  try {
    await Promise.all(
      ae.map(async (E, J) => {
        let T = await E,
          $ = performance.now();
        if (((ye = Math.max(ye, Number(T.ms) || 0)), T.transposed)) {
          let z = Number(T.bandWidth),
            K = Number(T.destinationStart);
          for (let O = 0; O < q; O++) {
            let j = O * z * f,
              ie = (O * Y + K) * f;
            X.set(T.samples.subarray(j, j + z * f), ie);
          }
        } else {
          let z = Number(T.destinationStart) * l * f;
          if ((Ue.push([z, z + T.samples.length]), X.set(T.samples, z), oe)) {
            let K = T.samples.length / f,
              O = Number(T.destinationStart) * l;
            for (let j = 0; j < f; j++) oe[j].set(T.planes.subarray(j * K, (j + 1) * K), O);
          }
        }
        (G(T.samples),
          G(T.planes),
          (Fe += performance.now() - $),
          T.min < pe && (pe = T.min),
          T.max > be && (be = T.max));
      })
    );
  } catch (E) {
    return (console.warn('[StripPool] Range decode failed, falling back:', E), null);
  } finally {
    ke = !0;
  }
  return (
    de > 0 && _.push({ name: 'strip-prefault-streamed', durationMs: de }),
    _.push({ name: 'strip-workers', durationMs: performance.now() - D }),
    _.push({ name: 'strip-slowest-worker', durationMs: ye }),
    _.push({ name: 'strip-assemble', durationMs: Fe }),
    re !== 1 && _.push({ name: 'orientation-fused', durationMs: 0 }),
    X.byteLength >= 64 * 1024 * 1024 &&
      u.retire() &&
      _.push({ name: 'strip-pool-retired', durationMs: 0 }),
    {
      tileWidth: x,
      tileLength: S,
      tileCount: x > 0 ? b.length : 0,
      width: Y,
      height: q,
      channels: f,
      bitsPerSample: r.bits_per_sample,
      sampleFormat: r.sample_format,
      compression: r.compression,
      predictor: r.predictor,
      planarConfiguration: r.planar_configuration || 1,
      rowsPerStrip: p,
      stripCount: a,
      photometricInterpretation: H,
      pageCount: L?.page_count ?? 1,
      allTagsJson: L?.all_tags_json ?? '[]',
      omeXml: L?.ome_xml || void 0,
      geoJson: L?.geo_json || void 0,
      pageDirectoryJson: L?.page_directory_json || void 0,
      data: X,
      planes: oe,
      min: pe,
      max: be,
      workers: U.length,
      timings: _,
    }
  );
}
export {
  we as a,
  se as b,
  Ze as c,
  ft as d,
  mt as e,
  xt as f,
  Mt as g,
  St as h,
  Et as i,
  tt as j,
  it as k,
  Ee as l,
  Tt as m,
  Ut as n,
  kt as o,
  Te as p,
  Ft as q,
  st as r,
};
