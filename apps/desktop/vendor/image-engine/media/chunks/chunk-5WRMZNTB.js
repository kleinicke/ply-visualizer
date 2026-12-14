import { a as St } from './chunk-7YTLNMHE.js';
var jt = new Map();
function gr() {
  return window.__tiffVisualizerVendorAssets || {};
}
function nt(_) {
  let t = jt.get(_);
  if (t) return t;
  let e = gr(),
    n = e[_];
  if (!n) return Promise.reject(new Error(`No ${_} fallback asset was configured`));
  let o = new Promise((s, i) => {
    let a = document.createElement('script');
    ((a.src = n),
      (a.async = !0),
      e.nonce && (a.nonce = e.nonce),
      a.addEventListener('load', () => s(), { once: !0 }),
      a.addEventListener('error', () => i(new Error(`Failed to load ${_} fallback`)), { once: !0 }),
      document.head.append(a));
  }).catch(s => {
    throw (jt.delete(_), s);
  });
  return (jt.set(_, o), o);
}
async function vr() {
  return (window.GeoTIFF || (await ot(), await nt('geotiff')), window.GeoTIFF);
}
async function ot() {
  return (window.pako || (await nt('pako')), window.pako);
}
async function jr() {
  return (window.UPNG || (await ot(), await nt('upng')), window.UPNG);
}
async function kr() {
  return (window.parseExr || (await nt('parseExr')), window.parseExr);
}
async function Rt(_) {
  let t = globalThis.DecompressionStream;
  if (typeof t == 'function')
    try {
      let n = new Blob([_]).stream().pipeThrough(new t('deflate'));
      return new Uint8Array(await new Response(n).arrayBuffer());
    } catch {}
  return (await ot()).inflate(_);
}
function Et(_) {
  if (!_) return [];
  try {
    let t = JSON.parse(_);
    return Array.isArray(t) ? t : [];
  } catch {
    return [];
  }
}
function Ar(_) {
  let t = _?.find(e => e?.tag === 258 || e?.name === 'BitsPerSample');
  return Number(/\d+/.exec(String(t?.value ?? ''))?.[0] ?? 0);
}
function Sr(_) {
  if (Array.isArray(_))
    for (let t of _) {
      let e = String(t?.name || ''),
        n = /unknown\((\d+)\)/i.exec(e),
        o = t?.tag === 42113 || (!!n && Number(n[1]) === 42113);
      if (!/nodata/i.test(e) && !o) continue;
      let s = parseFloat(String(t.value));
      if (Number.isFinite(s)) return s;
    }
}
function Rr(_) {
  if (Array.isArray(_))
    for (let t of _) {
      let e = String(t?.name || ''),
        n = /unknown\((\d+)\)/i.exec(e),
        o = t?.tag === 338 || (!!n && Number(n[1]) === 338);
      if (!/^extrasamples$/i.test(e) && !o) continue;
      let s = String(t.value)
        .split(/[,\s]+/)
        .map(i => Number(i))
        .filter(i => Number.isFinite(i));
      return s.length === 0
        ? void 0
        : s.some(i => i === 1 || i === 2)
          ? !0
          : s.every(i => i === 0)
            ? !1
            : void 0;
    }
}
function Tt(_) {
  if (_ == null) return '';
  if (Array.isArray(_) || ArrayBuffer.isView(_)) return Array.from(_).join(', ');
  if (typeof _ == 'object')
    try {
      return JSON.stringify(_);
    } catch {
      return String(_);
    }
  return String(_);
}
function Tr(_) {
  let t = [],
    e = _?.fileDirectory || {};
  for (let [o, s] of Object.entries(e)) t.push({ tag: null, name: o, group: 'TIFF', value: Tt(s) });
  let n = null;
  try {
    n = typeof _?.getGeoKeys == 'function' ? _.getGeoKeys() : _?.geoKeys;
  } catch {}
  if (n && typeof n == 'object')
    for (let [o, s] of Object.entries(n))
      t.push({ tag: null, name: o, group: 'GeoKeys', value: Tt(s) });
  return t;
}
function Er(_) {
  if (!(_ instanceof Uint8Array) || _.length < 4 || _[0] !== 255 || _[1] !== 216) return null;
  let t = 2;
  for (; t + 4 <= _.length && _[t] === 255;) {
    let e = _[t + 1];
    if (((t += 2), e === 1 || (e >= 208 && e <= 215))) continue;
    if (e === 217 || e === 218 || t + 2 > _.length) break;
    let n = (_[t] << 8) | _[t + 1],
      o = t + 2,
      s = t + n;
    if (n < 2 || s > _.length) break;
    if (e === 225 && s - o >= 6) {
      let i = [69, 120, 105, 102, 0, 0],
        a = !0;
      for (let d = 0; d < 6; d++)
        if (_[o + d] !== i[d]) {
          a = !1;
          break;
        }
      if (a) return _.subarray(o + 6, s);
    }
    t = s;
  }
  return null;
}
function st(_) {
  let t = '';
  for (let e = 0; e < _.length; e++) t += String.fromCharCode(_[e]);
  return t;
}
async function Or(_) {
  let t = { exifBlob: null, textEntries: [] },
    e = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!(_ instanceof Uint8Array) || _.length < 8) return t;
  for (let s = 0; s < 8; s++) if (_[s] !== e[s]) return t;
  let n = new DataView(_.buffer, _.byteOffset, _.byteLength),
    o = 8;
  for (; o + 12 <= _.length;) {
    let s = n.getUint32(o, !1),
      i = String.fromCharCode(_[o + 4], _[o + 5], _[o + 6], _[o + 7]),
      a = o + 8,
      d = a + s;
    if (d + 4 > _.length) break;
    let p = _.subarray(a, d);
    try {
      if (i === 'tRNS') t.hasTransparency = !0;
      else if (i === 'acTL') t.animated = !0;
      else if (i === 'eXIf') t.exifBlob = p;
      else if (i === 'tEXt') {
        let g = p.indexOf(0);
        g >= 0 && t.textEntries.push({ name: st(p.subarray(0, g)), value: st(p.subarray(g + 1)) });
      } else if (i === 'zTXt') {
        let g = p.indexOf(0);
        if (g >= 0) {
          let f = st(p.subarray(0, g)),
            w = p.subarray(g + 2),
            j = new TextDecoder('utf-8').decode(await Rt(w));
          t.textEntries.push({ name: f, value: j });
        }
      } else if (i === 'iTXt') {
        let g = p.indexOf(0),
          f = st(p.subarray(0, g)),
          w = p[g + 1];
        ((g += 3), (g = p.indexOf(0, g) + 1), (g = p.indexOf(0, g) + 1));
        let T = p.subarray(g),
          P =
            w === 1
              ? new TextDecoder('utf-8').decode(await Rt(T))
              : new TextDecoder('utf-8').decode(T);
        t.textEntries.push({ name: f, value: P });
      } else if (i === 'IEND') break;
    } catch {}
    o = d + 4;
  }
  return t;
}
var r,
  M = null;
function E() {
  return ((M === null || M.byteLength === 0) && (M = new Uint8Array(r.memory.buffer)), M);
}
function y(_, t) {
  return ((_ = _ >>> 0), E().subarray(_ / 1, _ / 1 + t));
}
var it = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
it.decode();
var fr = 2146435072,
  kt = 0;
function ur(_, t) {
  return (
    (kt += t),
    kt >= fr &&
      ((it = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), it.decode(), (kt = t)),
    it.decode(E().subarray(_, _ + t))
  );
}
function b(_, t) {
  return ((_ = _ >>> 0), ur(_, t));
}
var B = null;
function se() {
  return ((B === null || B.byteLength === 0) && (B = new Uint16Array(r.memory.buffer)), B);
}
function zt(_, t) {
  return ((_ = _ >>> 0), se().subarray(_ / 2, _ / 2 + t));
}
var N = null;
function ie() {
  return ((N === null || N.byteLength === 0) && (N = new Float32Array(r.memory.buffer)), N);
}
function m(_, t) {
  return ((_ = _ >>> 0), ie().subarray(_ / 4, _ / 4 + t));
}
var c = 0,
  I = new TextEncoder();
'encodeInto' in I ||
  (I.encodeInto = function (_, t) {
    let e = I.encode(_);
    return (t.set(e), { read: _.length, written: e.length });
  });
function v(_, t, e) {
  if (e === void 0) {
    let a = I.encode(_),
      d = t(a.length, 1) >>> 0;
    return (
      E()
        .subarray(d, d + a.length)
        .set(a),
      (c = a.length),
      d
    );
  }
  let n = _.length,
    o = t(n, 1) >>> 0,
    s = E(),
    i = 0;
  for (; i < n; i++) {
    let a = _.charCodeAt(i);
    if (a > 127) break;
    s[o + i] = a;
  }
  if (i !== n) {
    (i !== 0 && (_ = _.slice(i)), (o = e(o, n, (n = i + _.length * 3), 1) >>> 0));
    let a = E().subarray(o + i, o + n),
      d = I.encodeInto(_, a);
    ((i += d.written), (o = e(o, n, i, 1) >>> 0));
  }
  return ((c = i), o);
}
var z = null;
function Ft() {
  return (
    (z === null ||
      z.buffer.detached === !0 ||
      (z.buffer.detached === void 0 && z.buffer !== r.memory.buffer)) &&
      (z = new DataView(r.memory.buffer)),
    z
  );
}
function h(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (ie().set(_, e / 4), (c = _.length), e);
}
function ae(_, t, e, n, o) {
  let s = h(_, r.__wbindgen_malloc),
    i = c,
    a = r.compute_image_stats_f32(s, i, t, e, n, o);
  return S.__wrap(a);
}
var C = null;
function ce() {
  return ((C === null || C.byteLength === 0) && (C = new Float64Array(r.memory.buffer)), C);
}
function k(_, t) {
  return ((_ = _ >>> 0), ce().subarray(_ / 8, _ / 8 + t));
}
function A(_, t) {
  let e = t(_.length * 2, 2) >>> 0;
  return (se().set(_, e / 2), (c = _.length), e);
}
function le(_, t, e) {
  let n = h(_, r.__wbindgen_malloc),
    o = c,
    s = r.global_threshold_mask_fast(n, o, t, e);
  var i = y(s[0], s[1]).slice();
  return (r.__wbindgen_free(s[0], s[1] * 1, 1), i);
}
function l(_) {
  let t = r.__wbindgen_externrefs.get(_);
  return (r.__externref_table_dealloc(_), t);
}
function de(_, t, e, n, o, s, i, a, d) {
  let p = h(_, r.__wbindgen_malloc),
    g = c,
    f = v(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
    w = c,
    j = r.local_threshold_mask_fast(p, g, t, e, f, w, o, s, i, a, d);
  if (j[3]) throw l(j[2]);
  var R = y(j[0], j[1]).slice();
  return (r.__wbindgen_free(j[0], j[1] * 1, 1), R);
}
function pe(_, t, e, n, o, s, i) {
  let a = h(_, r.__wbindgen_malloc),
    d = c,
    p = v(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
    g = c,
    f = r.local_auto_threshold_mask_fast(a, d, t, e, p, g, o, s, i);
  if (f[3]) throw l(f[2]);
  var w = y(f[0], f[1]).slice();
  return (r.__wbindgen_free(f[0], f[1] * 1, 1), w);
}
function ge(_, t, e, n, o, s, i, a) {
  let d = h(_, r.__wbindgen_malloc),
    p = c,
    g = r.compute_stability_curve_fast(d, p, t, e, n, o, s, i, a);
  if (g[2]) throw l(g[1]);
  return Q.__wrap(g[0]);
}
function u(_, t) {
  let e = t(_.length * 1, 1) >>> 0;
  return (E().set(_, e / 1), (c = _.length), e);
}
function fe(_, t, e) {
  let n = u(_, r.__wbindgen_malloc),
    o = c,
    s = r.fill_mask_holes_fast(n, o, t, e);
  if (s[3]) throw l(s[2]);
  var i = y(s[0], s[1]).slice();
  return (r.__wbindgen_free(s[0], s[1] * 1, 1), i);
}
function ue(_, t, e) {
  let n = u(_, r.__wbindgen_malloc),
    o = c,
    s = r.distance_transform_fast(n, o, t, e);
  if (s[3]) throw l(s[2]);
  var i = k(s[0], s[1]).slice();
  return (r.__wbindgen_free(s[0], s[1] * 8, 8), i);
}
function we(_, t, e, n) {
  let o = h(_, r.__wbindgen_malloc),
    s = c,
    i = r.gaussian_blur_fast(o, s, t, e, n);
  if (i[3]) throw l(i[2]);
  var a = m(i[0], i[1]).slice();
  return (r.__wbindgen_free(i[0], i[1] * 4, 4), a);
}
function be(_, t, e, n, o) {
  let s = h(_, r.__wbindgen_malloc),
    i = c,
    a = r.subtract_background_fast(s, i, t, e, n, o);
  if (a[3]) throw l(a[2]);
  var d = m(a[0], a[1]).slice();
  return (r.__wbindgen_free(a[0], a[1] * 4, 4), d);
}
function he(_, t, e, n, o) {
  let s = u(_, r.__wbindgen_malloc),
    i = c,
    a = r.compute_image_stats_u8(s, i, t, e, n, o);
  return S.__wrap(a);
}
function ye(_, t, e, n, o) {
  let s = A(_, r.__wbindgen_malloc),
    i = c,
    a = r.compute_image_stats_u16(s, i, t, e, n, o);
  return S.__wrap(a);
}
function me(_, t, e, n) {
  let o = u(_, r.__wbindgen_malloc),
    s = c,
    i = r.label_components_fast(o, s, t, e, n);
  if (i[2]) throw l(i[1]);
  return Y.__wrap(i[0]);
}
function xe(_, t) {
  let e = h(_, r.__wbindgen_malloc),
    n = c,
    o = r.build_histogram_fast(e, n, t);
  return q.__wrap(o);
}
var V = null;
function ve() {
  return ((V === null || V.byteLength === 0) && (V = new Uint32Array(r.memory.buffer)), V);
}
function J(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (ve().set(_, e / 4), (c = _.length), e);
}
function je(_, t) {
  let e = J(_, r.__wbindgen_malloc),
    n = c,
    o = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    s = c,
    i = r.auto_threshold_bin_fast(e, n, o, s);
  if (i[2]) throw l(i[1]);
  return i[0];
}
function ke(_, t, e, n, o, s, i, a, d, p, g, f, w, j, R, T, P, mt, xt, W) {
  let cr = u(_, r.__wbindgen_malloc),
    lr = c,
    dr = J(t, r.__wbindgen_malloc),
    pr = c,
    vt = r.decode_tiff_preview_range(
      cr,
      lr,
      dr,
      pr,
      e,
      n,
      o,
      s,
      i,
      a,
      d,
      p,
      g,
      f,
      w,
      j,
      R,
      T,
      P,
      mt,
      xt,
      W
    );
  if (vt[2]) throw l(vt[1]);
  return U.__wrap(vt[0]);
}
function Fe(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.decode_png_low(t, e);
  if (n[2]) throw l(n[1]);
  return Z.__wrap(n[0]);
}
function ze(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.exr_zip_f32_plan(t, e);
  if (n[2]) throw l(n[1]);
  return n[0] === 0 ? void 0 : X.__wrap(n[0]);
}
function Ae(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.psd_composite_plan(t, e);
  if (n[2]) throw l(n[1]);
  return H.__wrap(n[0]);
}
function Se(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.decode_ppm_display_fast(t, e);
  if (n[2]) throw l(n[1]);
  return x.__wrap(n[0]);
}
function Re(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.decode_npy_display_fast(t, e);
  if (n[2]) throw l(n[1]);
  return x.__wrap(n[0]);
}
function Te(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.decode_fits_fast(t, e);
  if (n[2]) throw l(n[1]);
  return x.__wrap(n[0]);
}
function Ee(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    s = c,
    i = r.decode_netcdf_fast(e, n, o, s);
  if (i[2]) throw l(i[1]);
  return x.__wrap(i[0]);
}
function Oe(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = r.decode_dicom_fast(e, n, t);
  if (o[2]) throw l(o[1]);
  return x.__wrap(o[0]);
}
function Ue(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    s = c,
    i = r.decode_czi_fast(e, n, o, s);
  if (i[2]) throw l(i[1]);
  return x.__wrap(i[0]);
}
function De(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.hdr_scanline_plan(t, e);
  if (n[2]) throw l(n[1]);
  return K.__wrap(n[0]);
}
function Pe(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.expand_hdr_rgbe(t, e);
  if (n[3]) throw l(n[2]);
  var o = m(n[0], n[1]).slice();
  return (r.__wbindgen_free(n[0], n[1] * 4, 4), o);
}
function We() {
  let _ = r.hdr_exponent_scales();
  var t = m(_[0], _[1]).slice();
  return (r.__wbindgen_free(_[0], _[1] * 4, 4), t);
}
function Me(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = r.decode_pfm_display_fast(e, n, t);
  if (o[2]) throw l(o[1]);
  return x.__wrap(o[0]);
}
function wr(_, t) {
  let e = t(_.length * 8, 8) >>> 0;
  return (ce().set(_, e / 8), (c = _.length), e);
}
function Be(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.tiff_float_strip_plan(t, e);
  return n === 0 ? void 0 : tt.__wrap(n);
}
function Ne(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.tiff_strip_metadata(t, e);
  if (n[2]) throw l(n[1]);
  return rt.__wrap(n[0]);
}
function Ce(_) {
  let t, e;
  try {
    let s = u(_, r.__wbindgen_malloc),
      i = c,
      a = r.remote_tiff_header(s, i);
    var n = a[0],
      o = a[1];
    if (a[3]) throw ((n = 0), (o = 0), l(a[2]));
    return ((t = n), (e = o), b(n, o));
  } finally {
    r.__wbindgen_free(t, e, 1);
  }
}
function Ve(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    s = c,
    i = r.decode_nd2_fast(e, n, o, s);
  if (i[2]) throw l(i[1]);
  return x.__wrap(i[0]);
}
function Le(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    s = c,
    i = r.decode_lif_fast(e, n, o, s);
  if (i[2]) throw l(i[1]);
  return x.__wrap(i[0]);
}
function Ie(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    s = c,
    i = r.decode_sdt_fast(e, n, o, s);
  if (i[2]) throw l(i[1]);
  return x.__wrap(i[0]);
}
function Je(_, t, e) {
  let n, o;
  try {
    let a = u(_, r.__wbindgen_malloc),
      d = c,
      p = u(t, r.__wbindgen_malloc),
      g = c,
      f = r.remote_tiff_ifd(a, d, p, g, e);
    var s = f[0],
      i = f[1];
    if (f[3]) throw ((s = 0), (i = 0), l(f[2]));
    return ((n = s), (o = i), b(s, i));
  } finally {
    r.__wbindgen_free(n, o, 1);
  }
}
function Ge(_, t, e) {
  let n = u(_, r.__wbindgen_malloc),
    o = c,
    s = r.remote_tiff_index_values(n, o, t, e);
  if (s[3]) throw l(s[2]);
  var i = k(s[0], s[1]).slice();
  return (r.__wbindgen_free(s[0], s[1] * 8, 8), i);
}
function $e(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.decode_sgi_fast(t, e);
  if (n[2]) throw l(n[1]);
  return x.__wrap(n[0]);
}
function Xe(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    s = c,
    i = r.decode_numpy_selected(e, n, o, s);
  if (i[2]) throw l(i[1]);
  return x.__wrap(i[0]);
}
function Ke(_, t) {
  var e = u(_, r.__wbindgen_malloc),
    n = c;
  r.swap_sample_bytes(e, n, _, t);
}
function qe(_, t, e, n, o, s) {
  let i = u(_, r.__wbindgen_malloc),
    a = c,
    d = r.decode_tiff_region(i, a, t, e, n, o, s);
  if (d[2]) throw l(d[1]);
  return D.__wrap(d[0]);
}
function Ye(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c;
  return r.tiff_region_decode_available(e, n, t) !== 0;
}
function Ze(_) {
  let t, e;
  try {
    let n = u(_, r.__wbindgen_malloc),
      o = c,
      s = r.tiff_page_directory(n, o);
    return ((t = s[0]), (e = s[1]), b(s[0], s[1]));
  } finally {
    r.__wbindgen_free(t, e, 1);
  }
}
function He(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = c,
    o = r.decode_tiff_page(e, n, t);
  if (o[2]) throw l(o[1]);
  return F.__wrap(o[0]);
}
function Qe(_) {
  let t, e;
  try {
    let n = u(_, r.__wbindgen_malloc),
      o = c,
      s = r.extract_exif_tags(n, o);
    return ((t = s[0]), (e = s[1]), b(s[0], s[1]));
  } finally {
    r.__wbindgen_free(t, e, 1);
  }
}
function tr(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c;
  return r.tiff_preview_reduction(t, e) >>> 0;
}
function er(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.decode_tiff_preview(t, e);
  if (n[2]) throw l(n[1]);
  return F.__wrap(n[0]);
}
function rr(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.tiff_preview_header(t, e);
  if (n[2]) throw l(n[1]);
  return F.__wrap(n[0]);
}
function _r(_, t, e, n, o, s, i, a, d, p, g, f, w) {
  let j = h(_, r.__wbindgen_malloc),
    R = c,
    T = v(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
    P = c,
    mt = v(o, r.__wbindgen_malloc, r.__wbindgen_realloc),
    xt = c,
    W = r.demosaic(j, R, t, e, T, P, mt, xt, s, i, a, d, p, g, f, w);
  if (W[2]) throw l(W[1]);
  return $.__wrap(W[0]);
}
function nr(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.decode_tiff(t, e);
  if (n[2]) throw l(n[1]);
  return F.__wrap(n[0]);
}
function or(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = c,
    n = r.tiff_page_count(t, e);
  if (n[2]) throw l(n[1]);
  return n[0] >>> 0;
}
function at(_, t) {
  return ((_ = _ >>> 0), ve().subarray(_ / 4, _ / 4 + t));
}
var L = null;
function br() {
  return ((L === null || L.byteLength === 0) && (L = new Int32Array(r.memory.buffer)), L);
}
function G(_, t) {
  return ((_ = _ >>> 0), br().subarray(_ / 4, _ / 4 + t));
}
function Ot(_, t) {
  _ = _ >>> 0;
  let e = Ft(),
    n = [];
  for (let o = _; o < _ + 4 * t; o += 4) n.push(r.__wbindgen_externrefs.get(e.getUint32(o, !0)));
  return (r.__externref_drop_slice(_, t), n);
}
var Ut =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_decodedarray_free(_ >>> 0, 1)),
  x = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Ut.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ut.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_decodedarray_free(t, 0);
    }
    get sample_kind() {
      return r.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get valid_count() {
      return r.decodedarray_valid_count(this.__wbg_ptr);
    }
    discard_data() {
      r.decodedarray_discard_data(this.__wbg_ptr);
    }
    get format_label() {
      let t, e;
      try {
        let n = r.decodedarray_format_label(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get metadata_json() {
      let t, e;
      try {
        let n = r.decodedarray_metadata_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get sample_format() {
      return r.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return r.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u8() {
      let t = r.decodedarray_take_data_as_u8(this.__wbg_ptr);
      if (t[3]) throw l(t[2]);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get can_reuse_source() {
      return r.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
    }
    get non_finite_count() {
      return r.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = r.decodedarray_take_data_as_f32(this.__wbg_ptr);
      if (t[3]) throw l(t[2]);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u16() {
      let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
      if (t[3]) throw l(t[2]);
      var e = zt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get source_data_offset() {
      return r.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get source_numeric_type() {
      let t, e;
      try {
        let n = r.decodedarray_source_numeric_type(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    copy_data_as_u8_into(t) {
      let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
      if (e[1]) throw l(e[0]);
    }
    copy_data_as_f32_into(t) {
      let e = r.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
      if (e[1]) throw l(e[0]);
    }
    copy_data_as_u16_into(t) {
      let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
      if (e[1]) throw l(e[0]);
    }
    get width() {
      return r.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return r.decodedarray_data_len(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return r.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return r.decodedarray_data_min(this.__wbg_ptr);
    }
    get type_max() {
      return r.decodedarray_type_max(this.__wbg_ptr);
    }
    get type_min() {
      return r.decodedarray_type_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (x.prototype[Symbol.dispose] = x.prototype.free);
var Dt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_demosaicresult_free(_ >>> 0, 1)),
  $ = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Dt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Dt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_demosaicresult_free(t, 0);
    }
    get width() {
      return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get gain_b() {
      return r.demosaicresult_gain_b(this.__wbg_ptr);
    }
    get gain_g() {
      return r.demosaicresult_gain_g(this.__wbg_ptr);
    }
    get gain_r() {
      return r.demosaicresult_gain_r(this.__wbg_ptr);
    }
    get height() {
      return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = r.demosaicresult_take_data(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && ($.prototype[Symbol.dispose] = $.prototype.free);
var Pt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrresult_free(_ >>> 0, 1)),
  ct = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Pt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Pt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_exrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = r.exrresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get timing_pack_ms() {
      return r.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_read_ms() {
      return r.decodedarray_type_min(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return r.decodedarray_data_min(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = r.exrresult_take_data_as_f32(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names_csv() {
      let t, e;
      try {
        let n = r.exrresult_channel_names_csv(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get displayed_channels_csv() {
      let t, e;
      try {
        let n = r.exrresult_displayed_channels_csv(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get width() {
      return r.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get format() {
      return r.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return r.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get data_min() {
      return r.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_type() {
      return r.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
var Wt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrzipplanjs_free(_ >>> 0, 1)),
  X = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Wt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Wt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_exrzipplanjs_free(t, 0);
    }
    get channel_name() {
      let t, e;
      try {
        let n = r.exrzipplanjs_channel_name(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = r.exrzipplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channel_kinds() {
      let t = r.exrzipplanjs_channel_kinds(this.__wbg_ptr);
      var e = at(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names() {
      let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
      var e = Ot(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get y_coordinates() {
      let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var e = G(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get displayed_names() {
      let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var e = Ot(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_compressed() {
      let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = r.exrzipplanjs_counts(this.__wbg_ptr);
      var e = at(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get data_y() {
      return r.exrzipplanjs_data_y(this.__wbg_ptr);
    }
    get height() {
      return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get selection() {
      let t = r.exrzipplanjs_selection(this.__wbg_ptr);
      var e = G(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (X.prototype[Symbol.dispose] = X.prototype.free);
var Mt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_f32rangeresult_free(_ >>> 0, 1)),
  lt = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Mt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Mt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_f32rangeresult_free(t, 0);
    }
    get max() {
      return r.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return r.decodedarray_type_min(this.__wbg_ptr);
    }
    take_data() {
      let t = r.f32rangeresult_take_data(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
var Bt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrresult_free(_ >>> 0, 1)),
  dt = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Bt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Bt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_hdrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = r.hdrresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    take_data_as_f32() {
      let t = r.hdrresult_take_data_as_f32(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_metadata_as_f64() {
      let t = r.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
      var e = k(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
var Nt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrscanlineplanjs_free(_ >>> 0, 1)),
  K = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Nt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Nt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_hdrscanlineplanjs_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = r.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get gamma() {
      return r.hdrscanlineplanjs_gamma(this.__wbg_ptr);
    }
    get width() {
      return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = r.hdrscanlineplanjs_offsets(this.__wbg_ptr);
      var e = k(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get exposure() {
      return r.demosaicresult_gain_b(this.__wbg_ptr);
    }
  };
Symbol.dispose && (K.prototype[Symbol.dispose] = K.prototype.free);
var Ct =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_histogramresult_free(_ >>> 0, 1)),
  q = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Ct.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ct.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_histogramresult_free(t, 0);
    }
    get non_finite_count() {
      return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get max() {
      return r.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return r.decodedarray_type_min(this.__wbg_ptr);
    }
    get total() {
      return r.histogramresult_total(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = r.histogramresult_counts(this.__wbg_ptr);
      var e = G(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (q.prototype[Symbol.dispose] = q.prototype.free);
var Vt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_imagestats_free(_ >>> 0, 1)),
  S = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Vt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Vt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_imagestats_free(t, 0);
    }
    get total_count() {
      return r.imagestats_total_count(this.__wbg_ptr);
    }
    get valid_count() {
      return r.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get non_finite_count() {
      return r.decodedarray_valid_count(this.__wbg_ptr);
    }
    get max() {
      return r.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return r.decodedarray_type_min(this.__wbg_ptr);
    }
    get std() {
      return r.decodedarray_data_max(this.__wbg_ptr);
    }
    get mean() {
      return r.decodedarray_data_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (S.prototype[Symbol.dispose] = S.prototype.free);
var Lt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_jpegresult_free(_ >>> 0, 1)),
  pt = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Lt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Lt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_jpegresult_free(t, 0);
    }
    take_data_as_u8() {
      let t = r.jpegresult_take_data_as_u8(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
var It =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_labelresult_free(_ >>> 0, 1)),
  Y = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), It.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), It.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_labelresult_free(t, 0);
    }
    take_labels_as_i32() {
      let t = r.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw l(t[2]);
      var e = G(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get count() {
      return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Y.prototype[Symbol.dispose] = Y.prototype.free);
var Jt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_lowbitpngjs_free(_ >>> 0, 1)),
  Z = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Jt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Jt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_lowbitpngjs_free(t, 0);
    }
    get width() {
      return r.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
    }
    set width(t) {
      r.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
    }
    get height() {
      return r.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
    }
    set height(t) {
      r.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
    }
    get bit_depth() {
      return r.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
    }
    set bit_depth(t) {
      r.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
    }
    get color_type() {
      return r.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
    }
    set color_type(t) {
      r.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
    }
    take_data() {
      let t = r.lowbitpngjs_take_data(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (Z.prototype[Symbol.dispose] = Z.prototype.free);
var Gt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_niftidataset_free(_ >>> 0, 1)),
  O = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_niftidataset_free(t, 0);
    }
    constructor(t) {
      let e = u(t, r.__wbindgen_malloc),
        n = c,
        o = r.niftidataset_new(e, n);
      if (o[2]) throw l(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), Gt.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        n = c,
        o = r.niftidataset_decode(this.__wbg_ptr, e, n);
      if (o[2]) throw l(o[1]);
      return x.__wrap(o[0]);
    }
  };
Symbol.dispose && (O.prototype[Symbol.dispose] = O.prototype.free);
var $t =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_numpydataset_free(_ >>> 0, 1)),
  gt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $t.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_numpydataset_free(t, 0);
    }
    constructor(t) {
      let e = u(t, r.__wbindgen_malloc),
        n = c,
        o = r.numpydataset_new(e, n);
      if (o[2]) throw l(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), $t.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = v(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        n = c,
        o = r.numpydataset_decode(this.__wbg_ptr, e, n);
      if (o[2]) throw l(o[1]);
      return x.__wrap(o[0]);
    }
  };
Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
var Xt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngresult_free(_ >>> 0, 1)),
  ft = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Xt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Xt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_pngresult_free(t, 0);
    }
    get color_type() {
      return r.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get timing_total_ms() {
      return r.decodedarray_data_max(this.__wbg_ptr);
    }
    take_data_as_u16() {
      let t = r.pngresult_take_data_as_u16(this.__wbg_ptr);
      var e = zt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get timing_decode_ms() {
      return r.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return r.decodedarray_data_min(this.__wbg_ptr);
    }
    get timing_read_info_ms() {
      return r.decodedarray_type_min(this.__wbg_ptr);
    }
    get width() {
      return r.pngresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get bit_depth() {
      return r.exrresult_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
var Kt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngrgba8js_free(_ >>> 0, 1)),
  ut = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Kt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Kt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_pngrgba8js_free(t, 0);
    }
    get width() {
      return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = r.pngrgba8js_take_data(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
var qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_psdcompositeplanjs_free(_ >>> 0, 1)),
  H = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), qt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), qt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get row_counts() {
      let t = r.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var e = at(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get compression() {
      return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get row_offsets() {
      let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var e = k(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get global_alpha() {
      return r.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
    }
    get width() {
      return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get targets() {
      let t = r.psdcompositeplanjs_targets(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get grayscale() {
      return r.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
  };
Symbol.dispose && (H.prototype[Symbol.dispose] = H.prototype.free);
var Yt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rawrangeresult_free(_ >>> 0, 1)),
  wt = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Yt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Yt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_rawrangeresult_free(t, 0);
    }
    take_planes() {
      let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get max() {
      return r.rawrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return r.rawrangeresult_min(this.__wbg_ptr);
    }
    get has_range() {
      return r.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
    }
    take_data() {
      let t = r.rawrangeresult_take_data(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var Zt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rgbalayercompositor_free(_ >>> 0, 1)),
  bt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Zt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_rgbalayercompositor_free(t, 0);
    }
    get covered_count() {
      return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    add_channels_i8(t, e, n, o, s, i, a, d, p) {
      let g = u(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    add_channels_u8(t, e, n, o, s, i, a, d, p) {
      let g = u(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    finish_isolated(t, e) {
      let n = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
      if (n[1]) throw l(n[0]);
    }
    add_channels_f32(t, e, n, o, s, i, a, d, p) {
      let g = h(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    add_channels_f64(t, e, n, o, s, i, a, d, p) {
      let g = wr(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    add_channels_i16(t, e, n, o, s, i, a, d, p) {
      let g = A(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    add_channels_i32(t, e, n, o, s, i, a, d, p) {
      let g = J(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    add_channels_u16(t, e, n, o, s, i, a, d, p) {
      let g = A(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    add_channels_u32(t, e, n, o, s, i, a, d, p) {
      let g = J(t, r.__wbindgen_malloc),
        f = c,
        w = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, g, f, e, n, o, s, i, a, d, p);
      if (w[1]) throw l(w[0]);
    }
    begin_isolated_u8(t, e, n, o, s) {
      let i = u(t, r.__wbindgen_malloc),
        a = c,
        d = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, i, a, e, n, o, s);
      if (d[1]) throw l(d[0]);
    }
    begin_isolated_f32(t, e, n, o, s, i) {
      let a = h(t, r.__wbindgen_malloc),
        d = c,
        p = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, a, d, e, n, o, s, i);
      if (p[1]) throw l(p[0]);
    }
    begin_isolated_u16(t, e, n, o, s, i) {
      let a = A(t, r.__wbindgen_malloc),
        d = c,
        p = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, a, d, e, n, o, s, i);
      if (p[1]) throw l(p[0]);
    }
    isolated_apply_hue(t, e, n, o, s) {
      let i = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, o, s);
      if (i[1]) throw l(i[0]);
    }
    isolated_apply_lut(t, e) {
      let n = h(t, r.__wbindgen_malloc),
        o = c,
        s = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, n, o, e);
      if (s[1]) throw l(s[0]);
    }
    isolated_apply_direct(t, e, n) {
      let o = h(e, r.__wbindgen_malloc),
        s = c,
        i = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, o, s, n);
      if (i[1]) throw l(i[0]);
    }
    take_data_as_channels(t) {
      let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
      if (e[3]) throw l(e[2]);
      var n = m(e[0], e[1]).slice();
      return (r.__wbindgen_free(e[0], e[1] * 4, 4), n);
    }
    take_isolated_surface() {
      let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
      if (t[3]) throw l(t[2]);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    isolated_add_f32_surface(t, e, n, o) {
      let s = h(t, r.__wbindgen_malloc),
        i = c,
        a = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, s, i, e, n, o);
      if (a[1]) throw l(a[0]);
    }
    add_arithmetic_f32_surface(t, e, n, o) {
      let s = h(t, r.__wbindgen_malloc),
        i = c,
        a = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, s, i, e, n, o);
      if (a[1]) throw l(a[0]);
    }
    isolated_apply_alpha_mask_u8(t, e, n, o, s, i, a, d) {
      let p = u(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          p,
          g,
          e,
          n,
          o,
          s,
          i,
          a,
          d
        );
      if (f[1]) throw l(f[0]);
    }
    isolated_apply_selective_hue(t, e) {
      let n = h(t, r.__wbindgen_malloc),
        o = c,
        s = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, n, o, e);
      if (s[1]) throw l(s[0]);
    }
    isolated_apply_alpha_mask_f32(t, e, n, o, s, i, a, d) {
      let p = h(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          p,
          g,
          e,
          n,
          o,
          s,
          i,
          a,
          d
        );
      if (f[1]) throw l(f[0]);
    }
    isolated_apply_alpha_mask_u16(t, e, n, o, s, i, a, d) {
      let p = A(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          p,
          g,
          e,
          n,
          o,
          s,
          i,
          a,
          d
        );
      if (f[1]) throw l(f[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw l(t[0]);
    }
    apply_brightness_mask_f32_surface(t, e, n, o) {
      let s = h(t, r.__wbindgen_malloc),
        i = c,
        a = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, s, i, e, n, o);
      if (a[1]) throw l(a[0]);
    }
    isolated_add_arithmetic_f32_surface(t, e, n, o) {
      let s = h(t, r.__wbindgen_malloc),
        i = c,
        a = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          s,
          i,
          e,
          n,
          o
        );
      if (a[1]) throw l(a[0]);
    }
    isolated_finish_masked_adjustment_u8(t, e, n, o, s, i, a, d) {
      let p = u(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          p,
          g,
          e,
          n,
          o,
          s,
          i,
          a,
          d
        );
      if (f[1]) throw l(f[0]);
    }
    isolated_finish_masked_adjustment_f32(t, e, n, o, s, i, a, d) {
      let p = h(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          p,
          g,
          e,
          n,
          o,
          s,
          i,
          a,
          d
        );
      if (f[1]) throw l(f[0]);
    }
    isolated_finish_masked_adjustment_u16(t, e, n, o, s, i, a, d) {
      let p = A(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          p,
          g,
          e,
          n,
          o,
          s,
          i,
          a,
          d
        );
      if (f[1]) throw l(f[0]);
    }
    constructor(t, e, n) {
      let o = r.rgbalayercompositor_new(t, e, n);
      if (o[2]) throw l(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), Zt.register(this, this.__wbg_ptr, this), this);
    }
    add_u8(t, e, n, o, s, i, a) {
      let d = u(t, r.__wbindgen_malloc),
        p = c,
        g = r.rgbalayercompositor_add_u8(this.__wbg_ptr, d, p, e, n, o, s, i, a);
      if (g[1]) throw l(g[0]);
    }
    add_f32(t, e, n, o, s, i, a, d) {
      let p = h(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_add_f32(this.__wbg_ptr, p, g, e, n, o, s, i, a, d);
      if (f[1]) throw l(f[0]);
    }
    add_u16(t, e, n, o, s, i, a, d) {
      let p = A(t, r.__wbindgen_malloc),
        g = c,
        f = r.rgbalayercompositor_add_u16(this.__wbg_ptr, p, g, e, n, o, s, i, a, d);
      if (f[1]) throw l(f[0]);
    }
    get max_value() {
      return r.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return r.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    take_data() {
      let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
var Ht =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_stabilitycurveresult_free(_ >>> 0, 1)),
  Q = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Ht.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ht.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_stabilitycurveresult_free(t, 0);
    }
    get object_counts() {
      let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var e = at(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get plateau_width() {
      return r.stabilitycurveresult_plateau_width(this.__wbg_ptr);
    }
    get suggested_bin() {
      return r.exrresult_height(this.__wbg_ptr);
    }
    get area_fractions() {
      let t = r.stabilitycurveresult_area_fractions(this.__wbg_ptr);
      var e = k(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get bins() {
      let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
      var e = G(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get values() {
      let t = r.stabilitycurveresult_values(this.__wbg_ptr);
      var e = k(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
Symbol.dispose && (Q.prototype[Symbol.dispose] = Q.prototype.free);
var Qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tifffloatstripplanjs_free(_ >>> 0, 1)),
  tt = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Qt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Qt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tifffloatstripplanjs_free(t, 0);
    }
    get tile_width() {
      return r.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get block_count() {
      return r.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return r.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get jpeg_tables() {
      let t = r.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get orientation() {
      return r.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return r.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return r.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
    }
    get blocks_across() {
      return r.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get little_endian() {
      return r.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
    }
    preview_input() {
      let t = r.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
      return et.__wrap(t);
    }
    get sample_format() {
      return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return r.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return r.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get blocks_per_unit() {
      return r.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return r.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get photometric_interpretation() {
      return r.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get lerc_additional_compression() {
      return r.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = r.tifffloatstripplanjs_counts(this.__wbg_ptr);
      var e = k(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get height() {
      return r.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = r.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var e = k(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return r.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (tt.prototype[Symbol.dispose] = tt.prototype.free);
var te =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewinput_free(_ >>> 0, 1)),
  et = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), te.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), te.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffpreviewinput_free(t, 0);
    }
    get memory() {
      return r.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, e, n, o) {
      let s = J(t, r.__wbindgen_malloc),
        i = c,
        a = r.tiffpreviewinput_sample(this.__wbg_ptr, s, i, e, n, o);
      if (a[2]) throw l(a[1]);
      return U.__wrap(a[0]);
    }
    input_ptr(t) {
      let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (e[2]) throw l(e[1]);
      return e[0] >>> 0;
    }
  };
Symbol.dispose && (et.prototype[Symbol.dispose] = et.prototype.free);
var ee =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewrangeresult_free(_ >>> 0, 1)),
  U = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), ee.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ee.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffpreviewrangeresult_free(t, 0);
    }
    get max() {
      return r.tiffpreviewrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return r.tiffpreviewrangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = r.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (U.prototype[Symbol.dispose] = U.prototype.free);
var re =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregiondecoder_free(_ >>> 0, 1)),
  ht = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), re.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffregiondecoder_free(t, 0);
    }
    constructor(t) {
      let e = u(t, r.__wbindgen_malloc),
        n = c,
        o = r.tiffregiondecoder_new(e, n);
      return ((this.__wbg_ptr = o >>> 0), re.register(this, this.__wbg_ptr, this), this);
    }
    decode(t, e, n, o, s) {
      let i = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, o, s);
      if (i[2]) throw l(i[1]);
      return D.__wrap(i[0]);
    }
  };
Symbol.dispose && (ht.prototype[Symbol.dispose] = ht.prototype.free);
var _e =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregionjs_free(_ >>> 0, 1)),
  D = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), _e.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), _e.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffregionjs_free(t, 0);
    }
    get sample_format() {
      return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get blocks_decoded() {
      return r.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return r.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = r.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get x() {
      return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get y() {
      return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (D.prototype[Symbol.dispose] = D.prototype.free);
var ne =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffresult_free(_ >>> 0, 1)),
  F = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), ne.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ne.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffresult_free(t, 0);
    }
    planes_f32() {
      let t = r.tiffresult_planes_f32(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get tile_count() {
      return r.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return r.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return r.tiffresult_compression(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return r.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return r.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return r.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = r.tiffresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get direct_decode() {
      return r.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
    }
    get sample_format() {
      return r.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
    }
    get_data_bytes() {
      let t = r.tiffresult_get_data_bytes(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get rows_per_strip() {
      return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get timing_pack_ms() {
      return r.tiffresult_timing_pack_ms(this.__wbg_ptr);
    }
    get bits_per_sample() {
      return r.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get_data_as_f32() {
      let t = r.tiffresult_get_data_as_f32(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get timing_stats_ms() {
      return r.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = r.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = m(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get timing_decode_ms() {
      return r.decodedarray_valid_count(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return r.imagestats_total_count(this.__wbg_ptr);
    }
    get timing_metadata_ms() {
      return r.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get page_directory_json() {
      let t, e;
      try {
        let n = r.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get planar_configuration() {
      return r.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    get strip_byte_count_max() {
      return r.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    }
    get strip_byte_count_total() {
      return r.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    }
    get photometric_interpretation() {
      return r.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return r.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, e;
      try {
        let n = r.tiffresult_ome_xml(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channels() {
      return r.tiffresult_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return r.tiffresult_data_len(this.__wbg_ptr) >>> 0;
    }
    get geo_json() {
      let t, e;
      try {
        let n = r.tiffresult_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get max_value() {
      return r.decodedarray_data_max(this.__wbg_ptr);
    }
    get min_value() {
      return r.decodedarray_data_min(this.__wbg_ptr);
    }
    planes_u8() {
      let t = r.tiffresult_planes_u8(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get predictor() {
      return r.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (F.prototype[Symbol.dispose] = F.prototype.free);
var oe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffstripmetadatajs_free(_ >>> 0, 1)),
  rt = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), oe.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), oe.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffstripmetadatajs_free(t, 0);
    }
    get page_count() {
      return r.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = r.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get rows_per_strip() {
      return r.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get page_directory_json() {
      let t, e;
      try {
        let n = r.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get photometric_interpretation() {
      return r.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, e;
      try {
        let n = r.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get geo_json() {
      let t, e;
      try {
        let n = r.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), b(n[0], n[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
  };
Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
var hr = new Set(['basic', 'cors', 'default']);
async function yr(_, t) {
  if (typeof Response == 'function' && _ instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(_, t);
      } catch (n) {
        if (_.ok && hr.has(_.type) && _.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            n
          );
        else throw n;
      }
    let e = await _.arrayBuffer();
    return await WebAssembly.instantiate(e, t);
  } else {
    let e = await WebAssembly.instantiate(_, t);
    return e instanceof WebAssembly.Instance ? { instance: e, module: _ } : e;
  }
}
function mr() {
  let _ = {};
  return (
    (_.wbg = {}),
    (_.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, e, n) {
      new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(y(t, e));
    }),
    (_.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
      return r.memory;
    }),
    (_.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
      throw new Error(b(t, e));
    }),
    (_.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
      let n, o;
      try {
        ((n = t), (o = e), console.error(b(t, e)));
      } finally {
        r.__wbindgen_free(n, o, 1);
      }
    }),
    (_.wbg.__wbg_length_4126f257d88ef51e = function (t) {
      return t.length;
    }),
    (_.wbg.__wbg_length_58bec3c3f0487eb5 = function (t) {
      return t.length;
    }),
    (_.wbg.__wbg_length_69bca3cb64fc8748 = function (t) {
      return t.length;
    }),
    (_.wbg.__wbg_new_8a6f238a6ece86ea = function () {
      return new Error();
    }),
    (_.wbg.__wbg_now_793306c526e2e3b6 = function () {
      return Date.now();
    }),
    (_.wbg.__wbg_set_7a75d83ea249c6e0 = function (t, e, n) {
      t.set(zt(e, n));
    }),
    (_.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, e, n) {
      t.set(y(e, n));
    }),
    (_.wbg.__wbg_set_eaa55bcb7597ecca = function (t, e, n) {
      t.set(m(e, n));
    }),
    (_.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
      let n = e.stack,
        o = v(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
        s = c;
      (Ft().setInt32(t + 4, s, !0), Ft().setInt32(t + 0, o, !0));
    }),
    (_.wbg.__wbg_subarray_480600f3d6a9f26c = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (_.wbg.__wbg_subarray_b24c6237257bcd4d = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (_.wbg.__wbg_subarray_e9ae4d887d066081 = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (_.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, e) {
      return b(t, e);
    }),
    (_.wbg.__wbindgen_init_externref_table = function () {
      let t = r.__wbindgen_externrefs,
        e = t.grow(4);
      (t.set(0, void 0),
        t.set(e + 0, void 0),
        t.set(e + 1, null),
        t.set(e + 2, !0),
        t.set(e + 3, !1));
    }),
    _
  );
}
function xr(_, t) {
  return (
    (r = _.exports),
    (sr.__wbindgen_wasm_module = t),
    (z = null),
    (N = null),
    (C = null),
    (L = null),
    (B = null),
    (V = null),
    (M = null),
    r.__wbindgen_start(),
    r
  );
}
async function sr(_) {
  if (r !== void 0) return r;
  (typeof _ < 'u' &&
    (Object.getPrototypeOf(_) === Object.prototype
      ? ({ module_or_path: _ } = _)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    typeof _ > 'u' && (_ = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = mr();
  (typeof _ == 'string' ||
    (typeof Request == 'function' && _ instanceof Request) ||
    (typeof URL == 'function' && _ instanceof URL)) &&
    (_ = fetch(_));
  let { instance: e, module: n } = await yr(await _, t);
  return xr(e, n);
}
var ir = sr;
var _t = null,
  yt = null;
async function At() {
  return (
    _t ||
    yt ||
    ((yt = (async () => {
      try {
        let _ = (await St()) ?? void 0;
        if (!_) {
          let t = globalThis.__tiffVisualizerVendorAssets?.wasm;
          if (t) {
            let e = await fetch(t);
            if (!e.ok) throw new Error(`TIFF WASM fetch failed (${e.status})`);
            _ = await e.arrayBuffer();
          }
        }
        return (
          await ir(_ ? { module_or_path: _ } : void 0),
          (_t = {
            decode_tiff: nr,
            decode_tiff_page: He,
            tiff_page_count: or,
            tiff_page_directory: Ze,
            extract_exif_tags: Qe,
            demosaic: _r,
            decode_png_low: Fe,
            decode_tiff_region: qe,
            tiff_region_decode_available: Ye,
            decode_tiff_preview: er,
            tiff_preview_reduction: tr,
            remote_tiff_header: Ce,
            remote_tiff_ifd: Je,
            remote_tiff_index_values: Ge,
            decode_sgi_fast: $e,
            decode_pfm_display_fast: Me,
            decode_ppm_display_fast: Se,
            decode_npy_display_fast: Re,
            decode_numpy_selected: Xe,
            NiftiDataset: O,
            decode_fits_fast: Te,
            decode_netcdf_fast: Ee,
            decode_dicom_fast: Oe,
            decode_czi_fast: Ue,
            decode_nd2_fast: Ve,
            decode_lif_fast: Le,
            decode_sdt_fast: Ie,
            compute_image_stats_f32: ae,
            compute_image_stats_u8: he,
            compute_image_stats_u16: ye,
            label_components_fast: me,
            fill_mask_holes_fast: fe,
            distance_transform_fast: ue,
            gaussian_blur_fast: we,
            subtract_background_fast: be,
            build_histogram_fast: xe,
            auto_threshold_bin_fast: je,
            global_threshold_mask_fast: le,
            local_threshold_mask_fast: de,
            local_auto_threshold_mask_fast: pe,
            compute_stability_curve_fast: ge,
            tiff_float_strip_plan: Be,
            tiff_strip_metadata: Ne,
            swap_sample_bytes: Ke,
            exr_zip_f32_plan: ze,
            hdr_scanline_plan: De,
            expand_hdr_rgbe: Pe,
            hdr_exponent_scales: We,
            psd_composite_plan: Ae,
            tiff_preview_header: rr,
            decode_tiff_preview_range: ke,
          }),
          _t
        );
      } catch (_) {
        let t = typeof process < 'u' && !!process.versions?.node;
        return (
          console.warn(
            t
              ? `[tiff-wasm-wrapper] WASM self-initialization is unavailable under Node (expected); pass explicit bytes to init(). ${_}`
              : `Failed to load WASM module, will use geotiff.js fallback: ${_}`
          ),
          null
        );
      }
    })()),
    yt)
  );
}
async function Nr() {
  return At();
}
function Cr() {
  return _t;
}
var ar = class {
  constructor() {
    this.wasm = null;
  }
  async init() {
    return ((this.wasm = await At()), this.wasm !== null);
  }
  isAvailable() {
    return this.wasm !== null;
  }
  async decode(t, e = 0) {
    if (!this.wasm) throw new Error('WASM not initialized. Call init() first.');
    try {
      return this._decodeWith(this.wasm, t, e);
    } catch (n) {
      let { externalCodecName: o, initCodecDecoder: s } =
          await import('./codec-wasm-wrapper-GIJ65KRK.js'),
        i = o(n);
      if (!i) throw n;
      if (i === 'JPEG XL') {
        let { initJxlDecoder: a } = await import('./jxl-wasm-wrapper-IIT7MD6Y.js');
        return this._decodeWith(await a(), t, e);
      }
      return this._decodeWith(await s(), t, e);
    }
  }
  _decodeWith(t, e, n) {
    let o = new Uint8Array(e),
      s = (n === 0 || n === 1) && t.tiff_preview_reduction?.(o) > 0,
      i = s ? 2 : typeof t.tiff_page_count == 'function' ? t.tiff_page_count(o) : 1;
    if (n < 0 || n >= i) throw new Error(`TIFF page index ${n} is out of range (page count: ${i})`);
    s && (n = 1);
    let a = s
        ? t.decode_tiff_preview(o)
        : n > 0 && typeof t.decode_tiff_page == 'function'
          ? t.decode_tiff_page(o, n)
          : t.decode_tiff(o),
      d = Number(a.sample_kind ?? 0),
      p;
    if ((d === 1 || d === 3) && typeof a.take_data_as_u8 == 'function') {
      let f = a.take_data_as_u8();
      p = d === 3 ? new Uint16Array(f.buffer, f.byteOffset, f.byteLength / 2) : f;
    } else
      p =
        typeof a.take_data_as_f32 == 'function'
          ? a.take_data_as_f32()
          : new Float32Array(a.get_data_as_f32());
    return {
      pageIndex: n,
      pageCount: i,
      width: a.width,
      height: a.height,
      channels: a.channels,
      bitsPerSample: a.bits_per_sample,
      sampleFormat: a.sample_format,
      sampleKind: d,
      compression: a.compression,
      predictor: a.predictor,
      photometricInterpretation: a.photometric_interpretation,
      planarConfiguration: a.planar_configuration,
      rowsPerStrip: a.rows_per_strip,
      stripCount: a.strip_count,
      stripByteCountTotal: Number(a.strip_byte_count_total || 0),
      stripByteCountMax: Number(a.strip_byte_count_max || 0),
      tileWidth: a.tile_width,
      tileLength: a.tile_length,
      tileCount: a.tile_count,
      directDecode: a.direct_decode,
      data: p,
      min: a.min_value,
      max: a.max_value,
      allTagsJson: a.all_tags_json,
      omeXml: a.ome_xml || void 0,
      geoJson: a.geo_json || void 0,
      pageDirectoryJson: a.page_directory_json || void 0,
    };
  }
};
async function Vr(_) {
  let t = await At();
  if (!t || typeof t.extract_exif_tags != 'function') return [];
  try {
    return Et(t.extract_exif_tags(_));
  } catch (e) {
    return (console.warn('[extractExifTagsFromBlob] Failed to parse embedded Exif blob:', e), []);
  }
}
export {
  vr as a,
  jr as b,
  kr as c,
  Et as d,
  Ar as e,
  Sr as f,
  Rr as g,
  Tr as h,
  Er as i,
  Or as j,
  At as k,
  Nr as l,
  Cr as m,
  ar as n,
  Vr as o,
};
