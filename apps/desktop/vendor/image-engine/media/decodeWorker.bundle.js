var Q_ = Object.create;
var vr = Object.defineProperty;
var to = Object.getOwnPropertyDescriptor;
var eo = Object.getOwnPropertyNames;
var ro = Object.getPrototypeOf,
  no = Object.prototype.hasOwnProperty;
var _o = (r, t) => () => (t || r((t = { exports: {} }).exports, t), t.exports);
var oo = (r, t, e, n) => {
  if ((t && typeof t == 'object') || typeof t == 'function')
    for (let o of eo(t))
      !no.call(r, o) &&
        o !== e &&
        vr(r, o, { get: () => t[o], enumerable: !(n = to(t, o)) || n.enumerable });
  return r;
};
var io = (r, t, e) => (
  (e = r != null ? Q_(ro(r)) : {}),
  oo(t || !r || !r.__esModule ? vr(e, 'default', { value: r, enumerable: !0 }) : e, r)
);
var On = _o((Ji, In) => {
  var xo = '#\\?RADIANCE',
    vo = '#.*',
    Ao = 'EXPOSURE=\\s*([0-9]*[.][0-9]*)',
    jo = 'FORMAT=32-bit_rle_rgbe',
    Fo = '-Y ([0-9]+) \\+X ([0-9]+)';
  function ko(r, t, e, n, o, a) {
    var s = new Array(4),
      c = null,
      l,
      f,
      d,
      g = new Array(2),
      p = r.length;
    function m(z) {
      var F = 0;
      do z[F++] = r[n];
      while (++n < p && F < z.length);
      return F;
    }
    function w(z, F, A) {
      var j = 0;
      do z[F + j++] = r[n];
      while (++n < p && j < A);
      return j;
    }
    function R(z, F, A, j) {
      var k = 4 * j,
        P = w(F, A, k);
      if (P < k) throw new Error('Error reading raw pixels: got ' + P + ' bytes, expected ' + k);
    }
    for (; a > 0;) {
      if (m(s) < s.length) throw new Error('Error reading bytes: expected ' + s.length);
      if (s[0] != 2 || s[1] != 2 || (s[2] & 128) != 0) {
        ((t[e++] = s[0]), (t[e++] = s[1]), (t[e++] = s[2]), (t[e++] = s[3]), R(r, t, e, o * a - 1));
        return;
      }
      if ((((s[2] & 255) << 8) | (s[3] & 255)) != o)
        throw new Error(
          'Wrong scanline width ' + (((s[2] & 255) << 8) | (s[3] & 255)) + ', expected ' + o
        );
      (c == null && (c = new Array(4 * o)), (l = 0));
      for (var S = 0; S < 4; S++)
        for (f = (S + 1) * o; l < f;) {
          if (m(g) < g.length) throw new Error('Error reading 2-byte buffer');
          if ((g[0] & 255) > 128) {
            if (((d = (g[0] & 255) - 128), d == 0 || d > f - l))
              throw new Error('Bad scanline data');
            for (; d-- > 0;) c[l++] = g[1];
          } else {
            if (((d = g[0] & 255), d == 0 || d > f - l)) throw new Error('Bad scanline data');
            if (((c[l++] = g[1]), --d > 0)) {
              if (w(c, l, d) < d) throw new Error('Error reading non-run data');
              l += d;
            }
          }
        }
      for (var S = 0; S < o; S++)
        ((t[e + 0] = c[S]),
          (t[e + 1] = c[S + o]),
          (t[e + 2] = c[S + 2 * o]),
          (t[e + 3] = c[S + 3 * o]),
          (e += 4));
      a--;
    }
  }
  function So(r) {
    r instanceof ArrayBuffer && (r = new Uint8Array(r));
    var t = 0,
      e = r.length,
      n = 10;
    function o() {
      var T = '';
      do {
        var I = r[t];
        if (I == n) {
          ++t;
          break;
        }
        T += String.fromCharCode(I);
      } while (++t < e);
      return T;
    }
    for (var a = 0, s = 0, c = 1, l = 1, f = !1, d = 0; d < 20; d++) {
      var g = o(),
        p;
      if (!(p = g.match(xo))) {
        if ((p = g.match(jo))) f = !0;
        else if ((p = g.match(Ao))) c = Number(p[1]);
        else if (!(p = g.match(vo))) {
          if ((p = g.match(Fo))) {
            ((s = Number(p[1])), (a = Number(p[2])));
            break;
          }
        }
      }
    }
    if (!f) throw new Error('File is not run length encoded!');
    var m = new Uint8Array(a * s * 4),
      w = a,
      R = s;
    ko(r, m, 0, t, w, R);
    for (var S = new Float32Array(a * s * 4), z = 0; z < m.length; z += 4) {
      var F = m[z + 0] / 255,
        A = m[z + 1] / 255,
        j = m[z + 2] / 255,
        k = m[z + 3],
        P = Math.pow(2, k - 128);
      ((F *= P), (A *= P), (j *= P));
      var W = z;
      ((S[W + 0] = F), (S[W + 1] = A), (S[W + 2] = j), (S[W + 3] = 1));
    }
    return { shape: [a, s], exposure: c, gamma: l, data: S };
  }
  In.exports = So;
});
typeof globalThis.window > 'u' && (globalThis.window = globalThis);
var _,
  At = null;
function gt() {
  return ((At === null || At.byteLength === 0) && (At = new Uint8Array(_.memory.buffer)), At);
}
function C(r, t) {
  return ((r = r >>> 0), gt().subarray(r / 1, r / 1 + t));
}
var ie = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
ie.decode();
var so = 2146435072,
  $e = 0;
function ao(r, t) {
  return (
    ($e += t),
    $e >= so &&
      ((ie = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), ie.decode(), ($e = t)),
    ie.decode(gt().subarray(r, r + t))
  );
}
function M(r, t) {
  return ((r = r >>> 0), ao(r, t));
}
var jt = null;
function qr() {
  return ((jt === null || jt.byteLength === 0) && (jt = new Uint16Array(_.memory.buffer)), jt);
}
function Ze(r, t) {
  return ((r = r >>> 0), qr().subarray(r / 2, r / 2 + t));
}
var Ft = null;
function Zr() {
  return ((Ft === null || Ft.byteLength === 0) && (Ft = new Float32Array(_.memory.buffer)), Ft);
}
function J(r, t) {
  return ((r = r >>> 0), Zr().subarray(r / 4, r / 4 + t));
}
var u = 0,
  Rt = new TextEncoder();
'encodeInto' in Rt ||
  (Rt.encodeInto = function (r, t) {
    let e = Rt.encode(r);
    return (t.set(e), { read: r.length, written: e.length });
  });
function O(r, t, e) {
  if (e === void 0) {
    let c = Rt.encode(r),
      l = t(c.length, 1) >>> 0;
    return (
      gt()
        .subarray(l, l + c.length)
        .set(c),
      (u = c.length),
      l
    );
  }
  let n = r.length,
    o = t(n, 1) >>> 0,
    a = gt(),
    s = 0;
  for (; s < n; s++) {
    let c = r.charCodeAt(s);
    if (c > 127) break;
    a[o + s] = c;
  }
  if (s !== n) {
    (s !== 0 && (r = r.slice(s)), (o = e(o, n, (n = s + r.length * 3), 1) >>> 0));
    let c = gt().subarray(o + s, o + n),
      l = Rt.encodeInto(r, c);
    ((s += l.written), (o = e(o, n, s, 1) >>> 0));
  }
  return ((u = s), o);
}
var st = null;
function qe() {
  return (
    (st === null ||
      st.buffer.detached === !0 ||
      (st.buffer.detached === void 0 && st.buffer !== _.memory.buffer)) &&
      (st = new DataView(_.memory.buffer)),
    st
  );
}
function K(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (Zr().set(r, e / 4), (u = r.length), e);
}
var kt = null;
function Qr() {
  return ((kt === null || kt.byteLength === 0) && (kt = new Float64Array(_.memory.buffer)), kt);
}
function tt(r, t) {
  return ((r = r >>> 0), Qr().subarray(r / 8, r / 8 + t));
}
function tn(r) {
  let t = K(r, _.__wbindgen_malloc),
    e = u,
    n = _.scalar_range_f32(t, e);
  var o = tt(n[0], n[1]).slice();
  return (_.__wbindgen_free(n[0], n[1] * 8, 8), o);
}
function at(r, t) {
  let e = t(r.length * 2, 2) >>> 0;
  return (qr().set(r, e / 2), (u = r.length), e);
}
function en(r) {
  let t = at(r, _.__wbindgen_malloc),
    e = u,
    n = _.scalar_range_u16(t, e);
  var o = tt(n[0], n[1]).slice();
  return (_.__wbindgen_free(n[0], n[1] * 8, 8), o);
}
function b(r) {
  let t = _.__wbindgen_externrefs.get(r);
  return (_.__externref_table_dealloc(r), t);
}
function v(r, t) {
  let e = t(r.length * 1, 1) >>> 0;
  return (gt().set(r, e / 1), (u = r.length), e);
}
function rn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.scalar_range_u8(t, e);
  var o = tt(n[0], n[1]).slice();
  return (_.__wbindgen_free(n[0], n[1] * 8, 8), o);
}
var St = null;
function nn() {
  return ((St === null || St.byteLength === 0) && (St = new Uint32Array(_.memory.buffer)), St);
}
function ot(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (nn().set(r, e / 4), (u = r.length), e);
}
function Qe(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_png16_fast(t, e);
  if (n[2]) throw b(n[1]);
  return Pt.__wrap(n[0]);
}
function _n(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_tiff_fast(t, e);
  if (n[2]) throw b(n[1]);
  return nt.__wrap(n[0]);
}
function on(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = _.decode_tiff_page_fast(e, n, t);
  if (o[2]) throw b(o[1]);
  return nt.__wrap(o[0]);
}
function tr(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_exr_fast(t, e);
  if (n[2]) throw b(n[1]);
  return Wt.__wrap(n[0]);
}
function er(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.exr_zip_f32_plan(t, e);
  if (n[2]) throw b(n[1]);
  return n[0] === 0 ? void 0 : Mt.__wrap(n[0]);
}
function sn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_ppm_display_fast(t, e);
  if (n[2]) throw b(n[1]);
  return U.__wrap(n[0]);
}
function an(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_npy_display_fast(t, e);
  if (n[2]) throw b(n[1]);
  return U.__wrap(n[0]);
}
function cn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_fits_fast(t, e);
  if (n[2]) throw b(n[1]);
  return U.__wrap(n[0]);
}
function ln(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
    a = u,
    s = _.decode_netcdf_fast(e, n, o, a);
  if (s[2]) throw b(s[1]);
  return U.__wrap(s[0]);
}
function dn(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = _.decode_dicom_fast(e, n, t);
  if (o[2]) throw b(o[1]);
  return U.__wrap(o[0]);
}
function fn(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
    a = u,
    s = _.decode_czi_fast(e, n, o, a);
  if (s[2]) throw b(s[1]);
  return U.__wrap(s[0]);
}
function gn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.hdr_scanline_plan(t, e);
  if (n[2]) throw b(n[1]);
  return Ut.__wrap(n[0]);
}
function rr(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_hdr_fast(t, e);
  if (n[2]) throw b(n[1]);
  return Et.__wrap(n[0]);
}
function pn(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = _.decode_pfm_display_fast(e, n, t);
  if (o[2]) throw b(o[1]);
  return U.__wrap(o[0]);
}
function Dt(r, t) {
  let e = t(r.length * 8, 8) >>> 0;
  return (Qr().set(r, e / 8), (u = r.length), e);
}
function un(r, t, e, n, o) {
  let a = v(r, _.__wbindgen_malloc),
    s = u,
    c = Dt(t, _.__wbindgen_malloc),
    l = u,
    f = ot(e, _.__wbindgen_malloc),
    d = u,
    g = O(o, _.__wbindgen_malloc, _.__wbindgen_realloc),
    p = u,
    m = _.decode_npy_ranged(a, s, c, l, f, d, n, g, p);
  if (m[2]) throw b(m[1]);
  return U.__wrap(m[0]);
}
function wn(r, t, e, n, o) {
  let a = v(r, _.__wbindgen_malloc),
    s = u,
    c = Dt(t, _.__wbindgen_malloc),
    l = u,
    f = ot(e, _.__wbindgen_malloc),
    d = u,
    g = O(o, _.__wbindgen_malloc, _.__wbindgen_realloc),
    p = u,
    m = _.decode_nifti_ranged(a, s, c, l, f, d, n, g, p);
  if (m[2]) throw b(m[1]);
  return U.__wrap(m[0]);
}
function bn(r, t, e, n, o) {
  let a = v(r, _.__wbindgen_malloc),
    s = u,
    c = Dt(t, _.__wbindgen_malloc),
    l = u,
    f = ot(e, _.__wbindgen_malloc),
    d = u,
    g = O(o, _.__wbindgen_malloc, _.__wbindgen_realloc),
    p = u,
    m = _.decode_nd2_ranged(a, s, c, l, f, d, n, g, p);
  if (m[2]) throw b(m[1]);
  return U.__wrap(m[0]);
}
function hn(r, t, e, n, o) {
  let a = v(r, _.__wbindgen_malloc),
    s = u,
    c = Dt(t, _.__wbindgen_malloc),
    l = u,
    f = ot(e, _.__wbindgen_malloc),
    d = u,
    g = O(o, _.__wbindgen_malloc, _.__wbindgen_realloc),
    p = u,
    m = _.decode_lif_ranged(a, s, c, l, f, d, n, g, p);
  if (m[2]) throw b(m[1]);
  return U.__wrap(m[0]);
}
function nr(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.tiff_float_strip_plan(t, e);
  return n === 0 ? void 0 : Nt.__wrap(n);
}
function mn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.tiff_strip_metadata(t, e);
  if (n[2]) throw b(n[1]);
  return Ot.__wrap(n[0]);
}
function yn(r, t, e) {
  let n, o;
  try {
    let c = v(r, _.__wbindgen_malloc),
      l = u,
      f = v(t, _.__wbindgen_malloc),
      d = u,
      g = O(e, _.__wbindgen_malloc, _.__wbindgen_realloc),
      p = u,
      m = _.czi_layout(c, l, f, d, g, p);
    var a = m[0],
      s = m[1];
    if (m[3]) throw ((a = 0), (s = 0), b(m[2]));
    return ((n = a), (o = s), M(a, s));
  } finally {
    _.__wbindgen_free(n, o, 1);
  }
}
function xn(r, t) {
  let e, n;
  try {
    let s = v(r, _.__wbindgen_malloc),
      c = u,
      l = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
      f = u,
      d = _.czi_region_plan(s, c, l, f);
    var o = d[0],
      a = d[1];
    if (d[3]) throw ((o = 0), (a = 0), b(d[2]));
    return ((e = o), (n = a), M(o, a));
  } finally {
    _.__wbindgen_free(e, n, 1);
  }
}
function vn(r, t, e, n) {
  let o = v(r, _.__wbindgen_malloc),
    a = u,
    s = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
    c = u,
    l = v(e, _.__wbindgen_malloc),
    f = u,
    d = ot(n, _.__wbindgen_malloc),
    g = u,
    p = _.decode_czi_region(o, a, s, c, l, f, d, g);
  if (p[2]) throw b(p[1]);
  return U.__wrap(p[0]);
}
function An(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
    a = u,
    s = _.decode_nd2_fast(e, n, o, a);
  if (s[2]) throw b(s[1]);
  return U.__wrap(s[0]);
}
function jn(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
    a = u,
    s = _.decode_lif_fast(e, n, o, a);
  if (s[2]) throw b(s[1]);
  return U.__wrap(s[0]);
}
function Fn(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
    a = u,
    s = _.decode_sdt_fast(e, n, o, a);
  if (s[2]) throw b(s[1]);
  return U.__wrap(s[0]);
}
function kn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_sgi_fast(t, e);
  if (n[2]) throw b(n[1]);
  return U.__wrap(n[0]);
}
function Sn(r, t) {
  var e = v(r, _.__wbindgen_malloc),
    n = u;
  _.swap_sample_bytes(e, n, r, t);
}
function zn(r, t, e, n, o, a) {
  let s = v(r, _.__wbindgen_malloc),
    c = u,
    l = _.decode_tiff_region(s, c, t, e, n, o, a);
  if (l[2]) throw b(l[1]);
  return bt.__wrap(l[0]);
}
function _r(r) {
  let t, e;
  try {
    let n = v(r, _.__wbindgen_malloc),
      o = u,
      a = _.tiff_page_directory(n, o);
    return ((t = a[0]), (e = a[1]), M(a[0], a[1]));
  } finally {
    _.__wbindgen_free(t, e, 1);
  }
}
function Rn(r, t) {
  let e = v(r, _.__wbindgen_malloc),
    n = u,
    o = _.decode_tiff_page(e, n, t);
  if (o[2]) throw b(o[1]);
  return nt.__wrap(o[0]);
}
function or(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u;
  return _.tiff_preview_reduction(t, e) >>> 0;
}
function Tn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_tiff_preview(t, e);
  if (n[2]) throw b(n[1]);
  return nt.__wrap(n[0]);
}
function Wn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.decode_tiff(t, e);
  if (n[2]) throw b(n[1]);
  return nt.__wrap(n[0]);
}
function Mn(r) {
  let t = v(r, _.__wbindgen_malloc),
    e = u,
    n = _.tiff_page_count(t, e);
  if (n[2]) throw b(n[1]);
  return n[0] >>> 0;
}
function se(r, t) {
  return ((r = r >>> 0), nn().subarray(r / 4, r / 4 + t));
}
var zt = null;
function co() {
  return ((zt === null || zt.byteLength === 0) && (zt = new Int32Array(_.memory.buffer)), zt);
}
function Tt(r, t) {
  return ((r = r >>> 0), co().subarray(r / 4, r / 4 + t));
}
function Ar(r, t) {
  r = r >>> 0;
  let e = qe(),
    n = [];
  for (let o = r; o < r + 4 * t; o += 4) n.push(_.__wbindgen_externrefs.get(e.getUint32(o, !0)));
  return (_.__externref_drop_slice(r, t), n);
}
var jr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_decodedarray_free(r >>> 0, 1)),
  U = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), jr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), jr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_decodedarray_free(t, 0);
    }
    get sample_kind() {
      return _.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get valid_count() {
      return _.decodedarray_valid_count(this.__wbg_ptr);
    }
    discard_data() {
      _.decodedarray_discard_data(this.__wbg_ptr);
    }
    get format_label() {
      let t, e;
      try {
        let n = _.decodedarray_format_label(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get metadata_json() {
      let t, e;
      try {
        let n = _.decodedarray_metadata_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get sample_format() {
      return _.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return _.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u8() {
      let t = _.decodedarray_take_data_as_u8(this.__wbg_ptr);
      if (t[3]) throw b(t[2]);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get can_reuse_source() {
      return _.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
    }
    get non_finite_count() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = _.decodedarray_take_data_as_f32(this.__wbg_ptr);
      if (t[3]) throw b(t[2]);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u16() {
      let t = _.decodedarray_take_data_as_u16(this.__wbg_ptr);
      if (t[3]) throw b(t[2]);
      var e = Ze(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get source_data_offset() {
      return _.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get source_numeric_type() {
      let t, e;
      try {
        let n = _.decodedarray_source_numeric_type(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    copy_data_as_u8_into(t) {
      let e = _.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
      if (e[1]) throw b(e[0]);
    }
    copy_data_as_f32_into(t) {
      let e = _.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
      if (e[1]) throw b(e[0]);
    }
    copy_data_as_u16_into(t) {
      let e = _.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
      if (e[1]) throw b(e[0]);
    }
    get width() {
      return _.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return _.decodedarray_data_len(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    get type_max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get type_min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (U.prototype[Symbol.dispose] = U.prototype.free);
var Fr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_demosaicresult_free(r >>> 0, 1)),
  ae = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Fr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Fr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_demosaicresult_free(t, 0);
    }
    get width() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get gain_b() {
      return _.demosaicresult_gain_b(this.__wbg_ptr);
    }
    get gain_g() {
      return _.demosaicresult_gain_g(this.__wbg_ptr);
    }
    get gain_r() {
      return _.demosaicresult_gain_r(this.__wbg_ptr);
    }
    get height() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = _.demosaicresult_take_data(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (ae.prototype[Symbol.dispose] = ae.prototype.free);
var kr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_exrresult_free(r >>> 0, 1)),
  Wt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), kr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), kr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_exrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = _.exrresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get timing_pack_ms() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_read_ms() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = _.exrresult_take_data_as_f32(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names_csv() {
      let t, e;
      try {
        let n = _.exrresult_channel_names_csv(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get displayed_channels_csv() {
      let t, e;
      try {
        let n = _.exrresult_displayed_channels_csv(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get width() {
      return _.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get format() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get data_min() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_type() {
      return _.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Wt.prototype[Symbol.dispose] = Wt.prototype.free);
var Sr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_exrzipplanjs_free(r >>> 0, 1)),
  Mt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Sr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Sr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_exrzipplanjs_free(t, 0);
    }
    get channel_name() {
      let t, e;
      try {
        let n = _.exrzipplanjs_channel_name(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = _.exrzipplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get channel_kinds() {
      let t = _.exrzipplanjs_channel_kinds(this.__wbg_ptr);
      var e = se(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names() {
      let t = _.exrzipplanjs_channel_names(this.__wbg_ptr);
      var e = Ar(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get y_coordinates() {
      let t = _.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var e = Tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get displayed_names() {
      let t = _.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var e = Ar(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_compressed() {
      let t = _.exrzipplanjs_take_compressed(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return _.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = _.exrzipplanjs_counts(this.__wbg_ptr);
      var e = se(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get data_y() {
      return _.exrzipplanjs_data_y(this.__wbg_ptr);
    }
    get height() {
      return _.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get selection() {
      let t = _.exrzipplanjs_selection(this.__wbg_ptr);
      var e = Tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (Mt.prototype[Symbol.dispose] = Mt.prototype.free);
var zr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_f32rangeresult_free(r >>> 0, 1)),
  ce = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), zr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), zr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_f32rangeresult_free(t, 0);
    }
    get max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    take_data() {
      let t = _.f32rangeresult_take_data(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (ce.prototype[Symbol.dispose] = ce.prototype.free);
var Rr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_hdrresult_free(r >>> 0, 1)),
  Et = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Rr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Rr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_hdrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = _.hdrresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    take_data_as_f32() {
      let t = _.hdrresult_take_data_as_f32(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_metadata_as_f64() {
      let t = _.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
      var e = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Et.prototype[Symbol.dispose] = Et.prototype.free);
var Tr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_hdrscanlineplanjs_free(r >>> 0, 1)),
  Ut = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Tr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Tr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_hdrscanlineplanjs_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = _.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get gamma() {
      return _.hdrscanlineplanjs_gamma(this.__wbg_ptr);
    }
    get width() {
      return _.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = _.hdrscanlineplanjs_offsets(this.__wbg_ptr);
      var e = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get exposure() {
      return _.demosaicresult_gain_b(this.__wbg_ptr);
    }
  };
Symbol.dispose && (Ut.prototype[Symbol.dispose] = Ut.prototype.free);
var Wr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_histogramresult_free(r >>> 0, 1)),
  le = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Wr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Wr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_histogramresult_free(t, 0);
    }
    get non_finite_count() {
      return _.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get total() {
      return _.histogramresult_total(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = _.histogramresult_counts(this.__wbg_ptr);
      var e = Tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (le.prototype[Symbol.dispose] = le.prototype.free);
var Mr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_imagestats_free(r >>> 0, 1)),
  de = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Mr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Mr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_imagestats_free(t, 0);
    }
    get total_count() {
      return _.imagestats_total_count(this.__wbg_ptr);
    }
    get valid_count() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get non_finite_count() {
      return _.decodedarray_valid_count(this.__wbg_ptr);
    }
    get max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get std() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get mean() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (de.prototype[Symbol.dispose] = de.prototype.free);
var Er =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_jpegresult_free(r >>> 0, 1)),
  fe = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Er.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Er.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_jpegresult_free(t, 0);
    }
    take_data_as_u8() {
      let t = _.jpegresult_take_data_as_u8(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (fe.prototype[Symbol.dispose] = fe.prototype.free);
var Ur =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_labelresult_free(r >>> 0, 1)),
  ge = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ur.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ur.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_labelresult_free(t, 0);
    }
    take_labels_as_i32() {
      let t = _.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw b(t[2]);
      var e = Tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get count() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (ge.prototype[Symbol.dispose] = ge.prototype.free);
var Pr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_lowbitpngjs_free(r >>> 0, 1)),
  pe = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Pr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Pr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_lowbitpngjs_free(t, 0);
    }
    get width() {
      return _.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
    }
    set width(t) {
      _.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
    }
    get height() {
      return _.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
    }
    set height(t) {
      _.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
    }
    get bit_depth() {
      return _.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
    }
    set bit_depth(t) {
      _.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
    }
    get color_type() {
      return _.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
    }
    set color_type(t) {
      _.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
    }
    take_data() {
      let t = _.lowbitpngjs_take_data(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (pe.prototype[Symbol.dispose] = pe.prototype.free);
var Nr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_niftidataset_free(r >>> 0, 1)),
  pt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Nr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_niftidataset_free(t, 0);
    }
    constructor(t) {
      let e = v(t, _.__wbindgen_malloc),
        n = u,
        o = _.niftidataset_new(e, n);
      if (o[2]) throw b(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), Nr.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
        n = u,
        o = _.niftidataset_decode(this.__wbg_ptr, e, n);
      if (o[2]) throw b(o[1]);
      return U.__wrap(o[0]);
    }
  };
Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
var Lr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_numpydataset_free(r >>> 0, 1)),
  ut = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Lr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_numpydataset_free(t, 0);
    }
    constructor(t) {
      let e = v(t, _.__wbindgen_malloc),
        n = u,
        o = _.numpydataset_new(e, n);
      if (o[2]) throw b(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), Lr.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = O(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
        n = u,
        o = _.numpydataset_decode(this.__wbg_ptr, e, n);
      if (o[2]) throw b(o[1]);
      return U.__wrap(o[0]);
    }
  };
Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
var Ir =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_pngresult_free(r >>> 0, 1)),
  Pt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ir.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ir.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_pngresult_free(t, 0);
    }
    get color_type() {
      return _.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get timing_total_ms() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    take_data_as_u16() {
      let t = _.pngresult_take_data_as_u16(this.__wbg_ptr);
      var e = Ze(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get timing_decode_ms() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    get timing_read_info_ms() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get width() {
      return _.pngresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get bit_depth() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Pt.prototype[Symbol.dispose] = Pt.prototype.free);
var Or =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_pngrgba8js_free(r >>> 0, 1)),
  ue = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Or.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Or.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_pngrgba8js_free(t, 0);
    }
    get width() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = _.pngrgba8js_take_data(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (ue.prototype[Symbol.dispose] = ue.prototype.free);
var Dr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_psdcompositeplanjs_free(r >>> 0, 1)),
  we = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Dr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Dr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get row_counts() {
      let t = _.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var e = se(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get compression() {
      return _.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get row_offsets() {
      let t = _.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var e = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get global_alpha() {
      return _.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
    }
    get width() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get targets() {
      let t = _.psdcompositeplanjs_targets(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get grayscale() {
      return _.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
  };
Symbol.dispose && (we.prototype[Symbol.dispose] = we.prototype.free);
var Br =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_rawrangeresult_free(r >>> 0, 1)),
  be = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Br.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Br.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_rawrangeresult_free(t, 0);
    }
    take_planes() {
      let t = _.rawrangeresult_take_planes(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get max() {
      return _.rawrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return _.rawrangeresult_min(this.__wbg_ptr);
    }
    get has_range() {
      return _.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
    }
    take_data() {
      let t = _.rawrangeresult_take_data(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (be.prototype[Symbol.dispose] = be.prototype.free);
var Cr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_rgbalayercompositor_free(r >>> 0, 1)),
  he = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Cr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_rgbalayercompositor_free(t, 0);
    }
    get covered_count() {
      return _.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    add_channels_i8(t, e, n, o, a, s, c, l, f) {
      let d = v(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    add_channels_u8(t, e, n, o, a, s, c, l, f) {
      let d = v(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    finish_isolated(t, e) {
      let n = _.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
      if (n[1]) throw b(n[0]);
    }
    add_channels_f32(t, e, n, o, a, s, c, l, f) {
      let d = K(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    add_channels_f64(t, e, n, o, a, s, c, l, f) {
      let d = Dt(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    add_channels_i16(t, e, n, o, a, s, c, l, f) {
      let d = at(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    add_channels_i32(t, e, n, o, a, s, c, l, f) {
      let d = ot(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    add_channels_u16(t, e, n, o, a, s, c, l, f) {
      let d = at(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    add_channels_u32(t, e, n, o, a, s, c, l, f) {
      let d = ot(t, _.__wbindgen_malloc),
        g = u,
        p = _.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw b(p[0]);
    }
    begin_isolated_u8(t, e, n, o, a) {
      let s = v(t, _.__wbindgen_malloc),
        c = u,
        l = _.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, s, c, e, n, o, a);
      if (l[1]) throw b(l[0]);
    }
    begin_isolated_f32(t, e, n, o, a, s) {
      let c = K(t, _.__wbindgen_malloc),
        l = u,
        f = _.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, c, l, e, n, o, a, s);
      if (f[1]) throw b(f[0]);
    }
    begin_isolated_u16(t, e, n, o, a, s) {
      let c = at(t, _.__wbindgen_malloc),
        l = u,
        f = _.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, c, l, e, n, o, a, s);
      if (f[1]) throw b(f[0]);
    }
    isolated_apply_hue(t, e, n, o, a) {
      let s = _.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, o, a);
      if (s[1]) throw b(s[0]);
    }
    isolated_apply_lut(t, e) {
      let n = K(t, _.__wbindgen_malloc),
        o = u,
        a = _.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, n, o, e);
      if (a[1]) throw b(a[0]);
    }
    isolated_apply_direct(t, e, n) {
      let o = K(e, _.__wbindgen_malloc),
        a = u,
        s = _.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, o, a, n);
      if (s[1]) throw b(s[0]);
    }
    take_data_as_channels(t) {
      let e = _.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
      if (e[3]) throw b(e[2]);
      var n = J(e[0], e[1]).slice();
      return (_.__wbindgen_free(e[0], e[1] * 4, 4), n);
    }
    take_isolated_surface() {
      let t = _.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
      if (t[3]) throw b(t[2]);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    isolated_add_f32_surface(t, e, n, o) {
      let a = K(t, _.__wbindgen_malloc),
        s = u,
        c = _.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, a, s, e, n, o);
      if (c[1]) throw b(c[0]);
    }
    add_arithmetic_f32_surface(t, e, n, o) {
      let a = K(t, _.__wbindgen_malloc),
        s = u,
        c = _.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, a, s, e, n, o);
      if (c[1]) throw b(c[0]);
    }
    isolated_apply_alpha_mask_u8(t, e, n, o, a, s, c, l) {
      let f = v(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw b(g[0]);
    }
    isolated_apply_selective_hue(t, e) {
      let n = K(t, _.__wbindgen_malloc),
        o = u,
        a = _.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, n, o, e);
      if (a[1]) throw b(a[0]);
    }
    isolated_apply_alpha_mask_f32(t, e, n, o, a, s, c, l) {
      let f = K(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw b(g[0]);
    }
    isolated_apply_alpha_mask_u16(t, e, n, o, a, s, c, l) {
      let f = at(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw b(g[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = _.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw b(t[0]);
    }
    apply_brightness_mask_f32_surface(t, e, n, o) {
      let a = K(t, _.__wbindgen_malloc),
        s = u,
        c = _.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, a, s, e, n, o);
      if (c[1]) throw b(c[0]);
    }
    isolated_add_arithmetic_f32_surface(t, e, n, o) {
      let a = K(t, _.__wbindgen_malloc),
        s = u,
        c = _.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          a,
          s,
          e,
          n,
          o
        );
      if (c[1]) throw b(c[0]);
    }
    isolated_finish_masked_adjustment_u8(t, e, n, o, a, s, c, l) {
      let f = v(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw b(g[0]);
    }
    isolated_finish_masked_adjustment_f32(t, e, n, o, a, s, c, l) {
      let f = K(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw b(g[0]);
    }
    isolated_finish_masked_adjustment_u16(t, e, n, o, a, s, c, l) {
      let f = at(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw b(g[0]);
    }
    constructor(t, e, n) {
      let o = _.rgbalayercompositor_new(t, e, n);
      if (o[2]) throw b(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), Cr.register(this, this.__wbg_ptr, this), this);
    }
    add_u8(t, e, n, o, a, s, c) {
      let l = v(t, _.__wbindgen_malloc),
        f = u,
        d = _.rgbalayercompositor_add_u8(this.__wbg_ptr, l, f, e, n, o, a, s, c);
      if (d[1]) throw b(d[0]);
    }
    add_f32(t, e, n, o, a, s, c, l) {
      let f = K(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_add_f32(this.__wbg_ptr, f, d, e, n, o, a, s, c, l);
      if (g[1]) throw b(g[0]);
    }
    add_u16(t, e, n, o, a, s, c, l) {
      let f = at(t, _.__wbindgen_malloc),
        d = u,
        g = _.rgbalayercompositor_add_u16(this.__wbg_ptr, f, d, e, n, o, a, s, c, l);
      if (g[1]) throw b(g[0]);
    }
    get max_value() {
      return _.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return _.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    take_data() {
      let t = _.rgbalayercompositor_take_data(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (he.prototype[Symbol.dispose] = he.prototype.free);
var Jr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_stabilitycurveresult_free(r >>> 0, 1)),
  me = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Jr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Jr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_stabilitycurveresult_free(t, 0);
    }
    get object_counts() {
      let t = _.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var e = se(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get plateau_width() {
      return _.stabilitycurveresult_plateau_width(this.__wbg_ptr);
    }
    get suggested_bin() {
      return _.exrresult_height(this.__wbg_ptr);
    }
    get area_fractions() {
      let t = _.stabilitycurveresult_area_fractions(this.__wbg_ptr);
      var e = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get bins() {
      let t = _.stabilitycurveresult_bins(this.__wbg_ptr);
      var e = Tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get values() {
      let t = _.stabilitycurveresult_values(this.__wbg_ptr);
      var e = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
Symbol.dispose && (me.prototype[Symbol.dispose] = me.prototype.free);
var Hr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tifffloatstripplanjs_free(r >>> 0, 1)),
  Nt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Hr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Hr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tifffloatstripplanjs_free(t, 0);
    }
    get tile_width() {
      return _.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get block_count() {
      return _.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return _.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get jpeg_tables() {
      let t = _.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get orientation() {
      return _.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return _.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return _.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
    }
    get blocks_across() {
      return _.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get little_endian() {
      return _.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
    }
    preview_input() {
      let t = _.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
      return Lt.__wrap(t);
    }
    get sample_format() {
      return _.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return _.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get blocks_per_unit() {
      return _.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return _.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get photometric_interpretation() {
      return _.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get lerc_additional_compression() {
      return _.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = _.tifffloatstripplanjs_counts(this.__wbg_ptr);
      var e = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get height() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = _.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var e = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return _.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Nt.prototype[Symbol.dispose] = Nt.prototype.free);
var Xr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffpreviewinput_free(r >>> 0, 1)),
  Lt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Xr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Xr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffpreviewinput_free(t, 0);
    }
    get memory() {
      return _.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, e, n, o) {
      let a = ot(t, _.__wbindgen_malloc),
        s = u,
        c = _.tiffpreviewinput_sample(this.__wbg_ptr, a, s, e, n, o);
      if (c[2]) throw b(c[1]);
      return It.__wrap(c[0]);
    }
    input_ptr(t) {
      let e = _.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (e[2]) throw b(e[1]);
      return e[0] >>> 0;
    }
  };
Symbol.dispose && (Lt.prototype[Symbol.dispose] = Lt.prototype.free);
var Yr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffpreviewrangeresult_free(r >>> 0, 1)),
  It = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Yr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Yr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffpreviewrangeresult_free(t, 0);
    }
    get max() {
      return _.tiffpreviewrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return _.tiffpreviewrangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = _.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (It.prototype[Symbol.dispose] = It.prototype.free);
var Vr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffregiondecoder_free(r >>> 0, 1)),
  wt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Vr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffregiondecoder_free(t, 0);
    }
    constructor(t) {
      let e = v(t, _.__wbindgen_malloc),
        n = u,
        o = _.tiffregiondecoder_new(e, n);
      return ((this.__wbg_ptr = o >>> 0), Vr.register(this, this.__wbg_ptr, this), this);
    }
    decode(t, e, n, o, a) {
      let s = _.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, o, a);
      if (s[2]) throw b(s[1]);
      return bt.__wrap(s[0]);
    }
  };
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var Kr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffregionjs_free(r >>> 0, 1)),
  bt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Kr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Kr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffregionjs_free(t, 0);
    }
    get sample_format() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get blocks_decoded() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return _.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = _.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get x() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get y() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
var Gr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffresult_free(r >>> 0, 1)),
  nt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Gr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Gr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffresult_free(t, 0);
    }
    planes_f32() {
      let t = _.tiffresult_planes_f32(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get tile_count() {
      return _.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return _.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return _.tiffresult_compression(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return _.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return _.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return _.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = _.tiffresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get direct_decode() {
      return _.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
    }
    get sample_format() {
      return _.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
    }
    get_data_bytes() {
      let t = _.tiffresult_get_data_bytes(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get rows_per_strip() {
      return _.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get timing_pack_ms() {
      return _.tiffresult_timing_pack_ms(this.__wbg_ptr);
    }
    get bits_per_sample() {
      return _.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get_data_as_f32() {
      let t = _.tiffresult_get_data_as_f32(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = _.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get timing_stats_ms() {
      return _.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = _.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get timing_decode_ms() {
      return _.decodedarray_valid_count(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return _.imagestats_total_count(this.__wbg_ptr);
    }
    get timing_metadata_ms() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get page_directory_json() {
      let t, e;
      try {
        let n = _.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get planar_configuration() {
      return _.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    get strip_byte_count_max() {
      return _.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    }
    get strip_byte_count_total() {
      return _.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    }
    get photometric_interpretation() {
      return _.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, e;
      try {
        let n = _.tiffresult_ome_xml(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get channels() {
      return _.tiffresult_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return _.tiffresult_data_len(this.__wbg_ptr) >>> 0;
    }
    get geo_json() {
      let t, e;
      try {
        let n = _.tiffresult_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get max_value() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get min_value() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    planes_u8() {
      let t = _.tiffresult_planes_u8(this.__wbg_ptr);
      var e = C(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get predictor() {
      return _.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
var $r =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffstripmetadatajs_free(r >>> 0, 1)),
  Ot = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), $r.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $r.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffstripmetadatajs_free(t, 0);
    }
    get page_count() {
      return _.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = _.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get rows_per_strip() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get page_directory_json() {
      let t, e;
      try {
        let n = _.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get photometric_interpretation() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, e;
      try {
        let n = _.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
    get geo_json() {
      let t, e;
      try {
        let n = _.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), M(n[0], n[1]));
      } finally {
        _.__wbindgen_free(t, e, 1);
      }
    }
  };
Symbol.dispose && (Ot.prototype[Symbol.dispose] = Ot.prototype.free);
var lo = new Set(['basic', 'cors', 'default']);
async function fo(r, t) {
  if (typeof Response == 'function' && r instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(r, t);
      } catch (n) {
        if (r.ok && lo.has(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            n
          );
        else throw n;
      }
    let e = await r.arrayBuffer();
    return await WebAssembly.instantiate(e, t);
  } else {
    let e = await WebAssembly.instantiate(r, t);
    return e instanceof WebAssembly.Instance ? { instance: e, module: r } : e;
  }
}
function go() {
  let r = {};
  return (
    (r.wbg = {}),
    (r.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, e, n) {
      new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(C(t, e));
    }),
    (r.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
      return _.memory;
    }),
    (r.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
      throw new Error(M(t, e));
    }),
    (r.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
      let n, o;
      try {
        ((n = t), (o = e), console.error(M(t, e)));
      } finally {
        _.__wbindgen_free(n, o, 1);
      }
    }),
    (r.wbg.__wbg_length_4126f257d88ef51e = function (t) {
      return t.length;
    }),
    (r.wbg.__wbg_length_58bec3c3f0487eb5 = function (t) {
      return t.length;
    }),
    (r.wbg.__wbg_length_69bca3cb64fc8748 = function (t) {
      return t.length;
    }),
    (r.wbg.__wbg_new_8a6f238a6ece86ea = function () {
      return new Error();
    }),
    (r.wbg.__wbg_now_793306c526e2e3b6 = function () {
      return Date.now();
    }),
    (r.wbg.__wbg_set_7a75d83ea249c6e0 = function (t, e, n) {
      t.set(Ze(e, n));
    }),
    (r.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, e, n) {
      t.set(C(e, n));
    }),
    (r.wbg.__wbg_set_eaa55bcb7597ecca = function (t, e, n) {
      t.set(J(e, n));
    }),
    (r.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
      let n = e.stack,
        o = O(n, _.__wbindgen_malloc, _.__wbindgen_realloc),
        a = u;
      (qe().setInt32(t + 4, a, !0), qe().setInt32(t + 0, o, !0));
    }),
    (r.wbg.__wbg_subarray_480600f3d6a9f26c = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (r.wbg.__wbg_subarray_b24c6237257bcd4d = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (r.wbg.__wbg_subarray_e9ae4d887d066081 = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (r.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, e) {
      return M(t, e);
    }),
    (r.wbg.__wbindgen_init_externref_table = function () {
      let t = _.__wbindgen_externrefs,
        e = t.grow(4);
      (t.set(0, void 0),
        t.set(e + 0, void 0),
        t.set(e + 1, null),
        t.set(e + 2, !0),
        t.set(e + 3, !1));
    }),
    r
  );
}
function po(r, t) {
  return (
    (_ = r.exports),
    (En.__wbindgen_wasm_module = t),
    (st = null),
    (Ft = null),
    (kt = null),
    (zt = null),
    (jt = null),
    (St = null),
    (At = null),
    _.__wbindgen_start(),
    _
  );
}
async function En(r) {
  if (_ !== void 0) return _;
  (typeof r < 'u' &&
    (Object.getPrototypeOf(r) === Object.prototype
      ? ({ module_or_path: r } = r)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    typeof r > 'u' && (r = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = go();
  (typeof r == 'string' ||
    (typeof Request == 'function' && r instanceof Request) ||
    (typeof URL == 'function' && r instanceof URL)) &&
    (r = fetch(r));
  let { instance: e, module: n } = await fo(await r, t);
  return po(e, n);
}
var ir = En;
function Un(r) {
  let t = 524288 / r.BYTES_PER_ELEMENT,
    e = r instanceof Float32Array ? 1 / 0 : r instanceof Uint16Array ? 65535 : 255,
    n = 1 / 0,
    o = -1 / 0,
    a = 0;
  for (let s = 0; s < r.length; s += t) {
    let c = r.subarray(s, s + t),
      [l, f, d] = c instanceof Float32Array ? tn(c) : c instanceof Uint16Array ? en(c) : rn(c);
    if ((l < n && (n = l), f > o && (o = f), (a += d), n === 0 && o === e)) break;
  }
  return { min: n, max: o, validCount: r.length - a, nonFiniteCount: a };
}
function uo(r) {
  return Array.isArray(r) ? r[0] : r;
}
function Pn(r, t) {
  let e = uo(r);
  return e === 3
    ? 'tiff-float'
    : e === 2
      ? 'tiff-int-signed'
      : t === 16
        ? 'tiff-uint16'
        : (t || 0) > 16
          ? 'tiff-int-wide'
          : 'tiff-int';
}
function Nn(r, t, e) {
  for (let o = 0; o < r.length; o += 524288) e(r.subarray(o, o + 524288), t);
}
function sr(r, t, e, n) {
  return r === 3 && t === 2 && e === 1 && (n === 8 || n === 16);
}
function wo(r, t, e = !1) {
  if (
    !r ||
    r.compression !== 1 ||
    r.predictor !== 1 ||
    r.orientation !== 1 ||
    r.planar_configuration !== 1 ||
    (!e && (!r.little_endian || r.tile_width)) ||
    new Uint8Array(Uint16Array.of(1).buffer)[0] !== 1
  )
    return null;
  let n = r.bits_per_sample,
    o = r.sample_format,
    a = r.channels,
    s = r.photometric_interpretation;
  if (!(a === 1 && s === 1) && !sr(a, s, o, n)) return null;
  let c =
    o === 1 && n === 8
      ? Uint8Array
      : o === 1 && n === 16
        ? Uint16Array
        : o === 3 && n === 32
          ? Float32Array
          : null;
  if (!c) return null;
  let { width: l, height: f, offsets: d, counts: g } = r,
    p = r.rows_per_strip,
    m = d[0],
    w = l * f * a,
    R = a * c.BYTES_PER_ELEMENT,
    S = w * c.BYTES_PER_ELEMENT,
    z = r.tile_width || 0,
    F = r.tile_length || 0,
    A = z ? Math.ceil(l / z) : 1;
  if (
    !l ||
    !f ||
    !p ||
    !Number.isSafeInteger(S) ||
    S > t ||
    g.length !== d.length ||
    d.length !== A * Math.ceil(f / p)
  )
    return null;
  if (z) {
    let j = z * F * R;
    if (p !== F || !Number.isSafeInteger(j) || j > t) return null;
    for (let k = 0; k < d.length; k++)
      if (g[k] !== j || !Number.isSafeInteger(d[k]) || d[k] < 0 || d[k] > t - j) return null;
  } else {
    let j = l * R;
    if (!Number.isSafeInteger(m) || m < 0 || m + S > t) return null;
    for (let k = 0; k < d.length; k++)
      if (d[k] !== m + k * p * j || g[k] !== Math.min(p, f - k * p) * j) return null;
  }
  return {
    Carrier: c,
    width: l,
    height: f,
    channels: a,
    photo: s,
    bits: n,
    format: o,
    first: m,
    length: w,
    byteLength: S,
    rows: p,
    counts: g,
    offsets: d,
    tileWidth: z,
    tileLength: F,
    pixelBytes: R,
    across: A,
  };
}
function bo(r, t) {
  let {
      width: e,
      height: n,
      tileWidth: o,
      tileLength: a,
      offsets: s,
      pixelBytes: c,
      across: l,
      byteLength: f,
    } = t,
    d = new Uint8Array(f),
    g = e * c,
    p = o * c;
  for (let m = 0; m < s.length; m++) {
    let w = (m % l) * o,
      R = Math.floor(m / l) * a,
      S = Math.min(o, e - w) * c,
      z = Math.min(a, n - R),
      F = s[m],
      A = R * g + w * c;
    for (let j = 0; j < z; j++, F += p, A += g) d.set(new Uint8Array(r, F, S), A);
  }
  return d.buffer;
}
function Ln(r, t, e, n, o, a) {
  let s = wo(e, r.byteLength, !!a);
  if (!s) return null;
  let {
      Carrier: c,
      width: l,
      height: f,
      channels: d,
      photo: g,
      bits: p,
      format: m,
      first: w,
      length: R,
      byteLength: S,
      rows: z,
      counts: F,
      tileWidth: A,
      tileLength: j,
    } = s,
    k = n(t);
  try {
    if (k.page_count !== 1 || k.photometric_interpretation !== g) return null;
    let P = !e.little_endian && p > 8 ? p / 8 : 0,
      W = !A && !P && w % c.BYTES_PER_ELEMENT === 0,
      T = W ? new c(r, w, R) : new c(A ? bo(r, s) : r.slice(w, w + S));
    (P === 2 || P === 4) && Nn(new Uint8Array(T.buffer), P, a);
    let [I, N] = A
      ? ['native TIFF tiles', 'decode-tiff-native-tiles']
      : W
        ? ['native TIFF view', 'decode-tiff-native-view']
        : P
          ? ['TIFF byte swap', 'decode-tiff-byte-swap']
          : ['native TIFF aligned copy', 'decode-tiff-aligned-copy'];
    return {
      pageIndex: 0,
      pageCount: 1,
      width: l,
      height: f,
      channels: d,
      bitsPerSample: p,
      sampleFormat: m,
      sampleKind: p === 8 ? 1 : p === 16 ? 3 : 0,
      compression: 1,
      predictor: 1,
      photometricInterpretation: g,
      planarConfiguration: 1,
      rowsPerStrip: k.rows_per_strip ?? (A ? f : z),
      stripCount: A ? 0 : F.length,
      stripByteCountTotal: A ? 0 : S,
      stripByteCountMax: A ? 0 : F[0],
      tileWidth: A,
      tileLength: j,
      tileCount: A ? F.length : 0,
      directDecode: !A,
      data: T,
      rasters: d === 1 ? [T] : [],
      min: NaN,
      max: NaN,
      allTagsJson: k.all_tags_json,
      omeXml: k.ome_xml || void 0,
      geoJson: k.geo_json || void 0,
      pageDirectoryJson: k.page_directory_json || void 0,
      decodedWith: I,
      decodeTimings: [{ name: N, durationMs: performance.now() - o }],
    };
  } finally {
    k.free();
  }
}
var ho = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4, 0, 0, 8, 8, 8],
  mo = new Set([330, 34665, 34853, 40965]);
async function yo(r, t) {
  let e = r.total;
  if (e < 16) return null;
  await r.whenAvailable(16);
  let n = r.bytes;
  if (!n) return null;
  let o = new DataView(n.buffer, n.byteOffset, n.byteLength),
    a = o.getUint16(0);
  if (a !== 18761 && a !== 19789) return null;
  let s = a === 18761,
    c = o.getUint16(2, s),
    l = c === 43;
  if ((!l && c !== 42) || (l && (o.getUint16(4, s) !== 8 || o.getUint16(6, s) !== 0))) return null;
  let f = W => {
      if (!l) return o.getUint32(W, s);
      let T = o.getBigUint64(W, s);
      return T > BigInt(Number.MAX_SAFE_INTEGER) ? Number.POSITIVE_INFINITY : Number(T);
    },
    d = f(l ? 8 : 4),
    g = l ? 8 : 2,
    p = l ? 20 : 12,
    m = l ? 8 : 4;
  if (d < (l ? 16 : 8) || d + g > e) return null;
  let w = t && d >= n.length ? d : 0;
  if (w && e - w > 4 * 1024 * 1024) return null;
  let R = w ? await t(w) : n;
  w && (o = new DataView(R.buffer, R.byteOffset, R.byteLength));
  let S = d - w;
  if (S + g > R.length) return null;
  w || (await r.whenAvailable(d + g));
  let z = l ? f(S) : o.getUint16(S, s);
  if (!Number.isFinite(z) || z === 0 || z > 4096) return null;
  let F = d + g + z * p + m;
  if (F > e || F - w > R.length) return null;
  w || (await r.whenAvailable(F));
  let A = F,
    j = !0,
    k = d >= 512 * 1024 ? [] : null;
  for (let W = 0; W < z; W++) {
    let T = S + g + W * p,
      I = o.getUint16(T, s),
      N = o.getUint16(T + 2, s),
      rt = l ? f(T + 4) : o.getUint32(T + 4, s),
      Z = ho[N] || 0;
    if (!Z || !Number.isFinite(rt)) return null;
    (mo.has(I) || N === 13 || N === 18) && (j = !1);
    let Q = rt * Z;
    if (Q > m) {
      let yr = T + (l ? 12 : 8),
        xr = f(yr);
      (xr < F && (k = null), k?.push(yr + w));
      let Ge = xr + Q;
      if (!Number.isFinite(Ge) || Ge > e) return null;
      A = Math.max(A, Ge);
    }
  }
  return A - w > R.length || (w && !k) || (f(F - w - m) !== 0 && (j = !1), w && !j)
    ? null
    : {
        needed: A,
        singleImage: j,
        metadata: () => {
          if (!j || !k || A - d > 4 * 1024 * 1024) return n.subarray(0, A);
          let W = l ? 16 : 8,
            T = d - W,
            I = new Uint8Array(A - T);
          (I.set(n.subarray(0, W)), I.set(R.subarray(S, A - w), W));
          let N = new DataView(I.buffer),
            rt = (Z, Q) => {
              l ? N.setBigUint64(Z, BigInt(Q), s) : N.setUint32(Z, Q, s);
            };
          rt(l ? 8 : 4, W);
          for (let Z of k) rt(Z - T, f(Z - w) - T);
          return I;
        },
        tailOffset: w,
        headerBytes: l ? 16 : 8,
      };
}
async function ar(r) {
  let t = await yo({
    bytes: r,
    total: r.length,
    received: r.length,
    error: null,
    whenAvailable: () => Promise.resolve(),
  });
  return t?.singleImage ? t.metadata() : r;
}
var q_ = io(On());
function Dn(r, t) {
  if (typeof t != 'function') return null;
  let e;
  try {
    return (
      (e = t(r)),
      {
        width: e.width,
        height: e.height,
        offsets: e.offsets,
        exposure: e.exposure,
        gamma: e.gamma,
        allTagsJson: e.all_tags_json,
      }
    );
  } catch {
    return null;
  } finally {
    e?.free();
  }
}
var h,
  Bt = null;
function ht() {
  return ((Bt === null || Bt.byteLength === 0) && (Bt = new Uint8Array(h.memory.buffer)), Bt);
}
var ye = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
ye.decode();
var zo = 2146435072,
  cr = 0;
function Ro(r, t) {
  return (
    (cr += t),
    cr >= zo &&
      ((ye = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), ye.decode(), (cr = t)),
    ye.decode(ht().subarray(r, r + t))
  );
}
function et(r, t) {
  return ((r = r >>> 0), Ro(r, t));
}
var Ht = 0,
  Jt = new TextEncoder();
'encodeInto' in Jt ||
  (Jt.encodeInto = function (r, t) {
    let e = Jt.encode(r);
    return (t.set(e), { read: r.length, written: e.length });
  });
function To(r, t, e) {
  if (e === void 0) {
    let c = Jt.encode(r),
      l = t(c.length, 1) >>> 0;
    return (
      ht()
        .subarray(l, l + c.length)
        .set(c),
      (Ht = c.length),
      l
    );
  }
  let n = r.length,
    o = t(n, 1) >>> 0,
    a = ht(),
    s = 0;
  for (; s < n; s++) {
    let c = r.charCodeAt(s);
    if (c > 127) break;
    a[o + s] = c;
  }
  if (s !== n) {
    (s !== 0 && (r = r.slice(s)), (o = e(o, n, (n = s + r.length * 3), 1) >>> 0));
    let c = ht().subarray(o + s, o + n),
      l = Jt.encodeInto(r, c);
    ((s += l.written), (o = e(o, n, s, 1) >>> 0));
  }
  return ((Ht = s), o);
}
var ct = null;
function Bn() {
  return (
    (ct === null ||
      ct.buffer.detached === !0 ||
      (ct.buffer.detached === void 0 && ct.buffer !== h.memory.buffer)) &&
      (ct = new DataView(h.memory.buffer)),
    ct
  );
}
function Wo(r, t) {
  let e = t(r.length * 1, 1) >>> 0;
  return (ht().set(r, e / 1), (Ht = r.length), e);
}
function Hn(r) {
  let t = h.__wbindgen_externrefs.get(r);
  return (h.__externref_table_dealloc(r), t);
}
function Xn(r) {
  let t = Wo(r, h.__wbindgen_malloc),
    e = Ht,
    n = h.decode_jxl_fast(t, e);
  if (n[2]) throw Hn(n[1]);
  return Xt.__wrap(n[0]);
}
var Ct = null;
function Mo() {
  return ((Ct === null || Ct.byteLength === 0) && (Ct = new Float32Array(h.memory.buffer)), Ct);
}
function lr(r, t) {
  return ((r = r >>> 0), Mo().subarray(r / 4, r / 4 + t));
}
function Eo(r, t) {
  return ((r = r >>> 0), ht().subarray(r / 1, r / 1 + t));
}
var Cn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => h.__wbg_jxldecoded_free(r >>> 0, 1)),
  Xt = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Cn.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Cn.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      h.__wbg_jxldecoded_free(t, 0);
    }
    get sample_kind() {
      return h.jxldecoded_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get valid_count() {
      return h.jxldecoded_valid_count(this.__wbg_ptr);
    }
    get format_label() {
      let t, e;
      try {
        let n = h.jxldecoded_format_label(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), et(n[0], n[1]));
      } finally {
        h.__wbindgen_free(t, e, 1);
      }
    }
    get metadata_json() {
      let t, e;
      try {
        let n = h.jxldecoded_metadata_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), et(n[0], n[1]));
      } finally {
        h.__wbindgen_free(t, e, 1);
      }
    }
    get sample_format() {
      return h.jxldecoded_sample_format(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return h.jxldecoded_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get non_finite_count() {
      return h.jxldecoded_non_finite_count(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = h.jxldecoded_take_data_as_f32(this.__wbg_ptr);
      if (t[3]) throw Hn(t[2]);
      var e = lr(t[0], t[1]).slice();
      return (h.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get source_numeric_type() {
      let t, e;
      try {
        let n = h.jxldecoded_source_numeric_type(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), et(n[0], n[1]));
      } finally {
        h.__wbindgen_free(t, e, 1);
      }
    }
    get width() {
      return h.jxldecoded_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return h.jxldecoded_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return h.jxldecoded_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return h.jxldecoded_data_len(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return h.jxldecoded_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return h.jxldecoded_data_min(this.__wbg_ptr);
    }
    get type_max() {
      return h.jxldecoded_type_max(this.__wbg_ptr);
    }
    get type_min() {
      return h.jxldecoded_type_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (Xt.prototype[Symbol.dispose] = Xt.prototype.free);
var Jn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => h.__wbg_tiffresult_free(r >>> 0, 1)),
  xe = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Jn.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Jn.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      h.__wbg_tiffresult_free(t, 0);
    }
    get tile_count() {
      return h.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return h.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return h.tiffresult_compression(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return h.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return h.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return h.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = h.tiffresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), et(n[0], n[1]));
      } finally {
        h.__wbindgen_free(t, e, 1);
      }
    }
    get direct_decode() {
      return h.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
    }
    get sample_format() {
      return h.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return h.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return h.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get_data_as_f32() {
      let t = h.tiffresult_get_data_as_f32(this.__wbg_ptr);
      var e = lr(t[0], t[1]).slice();
      return (h.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = h.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = Eo(t[0], t[1]).slice();
      return (h.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    take_data_as_f32() {
      let t = h.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = lr(t[0], t[1]).slice();
      return (h.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get page_directory_json() {
      let t, e;
      try {
        let n = h.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), et(n[0], n[1]));
      } finally {
        h.__wbindgen_free(t, e, 1);
      }
    }
    get planar_configuration() {
      return h.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    get strip_byte_count_max() {
      return h.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    }
    get strip_byte_count_total() {
      return h.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    }
    get photometric_interpretation() {
      return h.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return h.tiffresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return h.tiffresult_height(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, e;
      try {
        let n = h.tiffresult_ome_xml(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), et(n[0], n[1]));
      } finally {
        h.__wbindgen_free(t, e, 1);
      }
    }
    get channels() {
      return h.tiffresult_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return h.tiffresult_data_len(this.__wbg_ptr) >>> 0;
    }
    get geo_json() {
      let t, e;
      try {
        let n = h.tiffresult_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), et(n[0], n[1]));
      } finally {
        h.__wbindgen_free(t, e, 1);
      }
    }
    get max_value() {
      return h.jxldecoded_data_max(this.__wbg_ptr);
    }
    get min_value() {
      return h.jxldecoded_data_min(this.__wbg_ptr);
    }
    get predictor() {
      return h.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (xe.prototype[Symbol.dispose] = xe.prototype.free);
var Uo = new Set(['basic', 'cors', 'default']);
async function Po(r, t) {
  if (typeof Response == 'function' && r instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(r, t);
      } catch (n) {
        if (r.ok && Uo.has(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            n
          );
        else throw n;
      }
    let e = await r.arrayBuffer();
    return await WebAssembly.instantiate(e, t);
  } else {
    let e = await WebAssembly.instantiate(r, t);
    return e instanceof WebAssembly.Instance ? { instance: e, module: r } : e;
  }
}
function No() {
  let r = {};
  return (
    (r.wbg = {}),
    (r.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
      throw new Error(et(t, e));
    }),
    (r.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
      let n, o;
      try {
        ((n = t), (o = e), console.error(et(t, e)));
      } finally {
        h.__wbindgen_free(n, o, 1);
      }
    }),
    (r.wbg.__wbg_new_8a6f238a6ece86ea = function () {
      return new Error();
    }),
    (r.wbg.__wbg_now_793306c526e2e3b6 = function () {
      return Date.now();
    }),
    (r.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
      let n = e.stack,
        o = To(n, h.__wbindgen_malloc, h.__wbindgen_realloc),
        a = Ht;
      (Bn().setInt32(t + 4, a, !0), Bn().setInt32(t + 0, o, !0));
    }),
    (r.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, e) {
      return et(t, e);
    }),
    (r.wbg.__wbindgen_init_externref_table = function () {
      let t = h.__wbindgen_externrefs,
        e = t.grow(4);
      (t.set(0, void 0),
        t.set(e + 0, void 0),
        t.set(e + 1, null),
        t.set(e + 2, !0),
        t.set(e + 3, !1));
    }),
    r
  );
}
function Lo(r, t) {
  return (
    (h = r.exports),
    (Yn.__wbindgen_wasm_module = t),
    (ct = null),
    (Ct = null),
    (Bt = null),
    h.__wbindgen_start(),
    h
  );
}
async function Yn(r) {
  if (h !== void 0) return h;
  (typeof r < 'u' &&
    (Object.getPrototypeOf(r) === Object.prototype
      ? ({ module_or_path: r } = r)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    typeof r > 'u' && (r = new URL('wasm/jxl-wasm.wasm', import.meta.url)));
  let t = No();
  (typeof r == 'string' ||
    (typeof Request == 'function' && r instanceof Request) ||
    (typeof URL == 'function' && r instanceof URL)) &&
    (r = fetch(r));
  let { instance: e, module: n } = await Po(await r, t);
  return Lo(e, n);
}
var Vn = Yn;
var i,
  Yt = null;
function yt() {
  return ((Yt === null || Yt.byteLength === 0) && (Yt = new Uint8Array(i.memory.buffer)), Yt);
}
function X(r, t) {
  return ((r = r >>> 0), yt().subarray(r / 1, r / 1 + t));
}
var ve = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
ve.decode();
var Io = 2146435072,
  dr = 0;
function Oo(r, t) {
  return (
    (dr += t),
    dr >= Io &&
      ((ve = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), ve.decode(), (dr = t)),
    ve.decode(yt().subarray(r, r + t))
  );
}
function E(r, t) {
  return ((r = r >>> 0), Oo(r, t));
}
var Vt = null;
function v_() {
  return ((Vt === null || Vt.byteLength === 0) && (Vt = new Uint16Array(i.memory.buffer)), Vt);
}
function gr(r, t) {
  return ((r = r >>> 0), v_().subarray(r / 2, r / 2 + t));
}
var Kt = null;
function A_() {
  return ((Kt === null || Kt.byteLength === 0) && (Kt = new Float32Array(i.memory.buffer)), Kt);
}
function Y(r, t) {
  return ((r = r >>> 0), A_().subarray(r / 4, r / 4 + t));
}
var x = 0,
  Zt = new TextEncoder();
'encodeInto' in Zt ||
  (Zt.encodeInto = function (r, t) {
    let e = Zt.encode(r);
    return (t.set(e), { read: r.length, written: e.length });
  });
function xt(r, t, e) {
  if (e === void 0) {
    let c = Zt.encode(r),
      l = t(c.length, 1) >>> 0;
    return (
      yt()
        .subarray(l, l + c.length)
        .set(c),
      (x = c.length),
      l
    );
  }
  let n = r.length,
    o = t(n, 1) >>> 0,
    a = yt(),
    s = 0;
  for (; s < n; s++) {
    let c = r.charCodeAt(s);
    if (c > 127) break;
    a[o + s] = c;
  }
  if (s !== n) {
    (s !== 0 && (r = r.slice(s)), (o = e(o, n, (n = s + r.length * 3), 1) >>> 0));
    let c = yt().subarray(o + s, o + n),
      l = Zt.encodeInto(r, c);
    ((s += l.written), (o = e(o, n, s, 1) >>> 0));
  }
  return ((x = s), o);
}
var lt = null;
function fr() {
  return (
    (lt === null ||
      lt.buffer.detached === !0 ||
      (lt.buffer.detached === void 0 && lt.buffer !== i.memory.buffer)) &&
      (lt = new DataView(i.memory.buffer)),
    lt
  );
}
function G(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (A_().set(r, e / 4), (x = r.length), e);
}
var Gt = null;
function j_() {
  return ((Gt === null || Gt.byteLength === 0) && (Gt = new Float64Array(i.memory.buffer)), Gt);
}
function dt(r, t) {
  return ((r = r >>> 0), j_().subarray(r / 8, r / 8 + t));
}
function mt(r, t) {
  let e = t(r.length * 2, 2) >>> 0;
  return (v_().set(r, e / 2), (x = r.length), e);
}
function y(r) {
  let t = i.__wbindgen_externrefs.get(r);
  return (i.__externref_table_dealloc(r), t);
}
function H(r, t) {
  let e = t(r.length * 1, 1) >>> 0;
  return (yt().set(r, e / 1), (x = r.length), e);
}
var $t = null;
function F_() {
  return (($t === null || $t.byteLength === 0) && ($t = new Uint32Array(i.memory.buffer)), $t);
}
function Ae(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (F_().set(r, e / 4), (x = r.length), e);
}
function Do(r, t) {
  let e = t(r.length * 8, 8) >>> 0;
  return (j_().set(r, e / 8), (x = r.length), e);
}
function k_(r, t, e) {
  let n, o;
  try {
    let c = H(r, i.__wbindgen_malloc),
      l = x,
      f = H(t, i.__wbindgen_malloc),
      d = x,
      g = xt(e, i.__wbindgen_malloc, i.__wbindgen_realloc),
      p = x,
      m = i.czi_layout(c, l, f, d, g, p);
    var a = m[0],
      s = m[1];
    if (m[3]) throw ((a = 0), (s = 0), y(m[2]));
    return ((n = a), (o = s), E(a, s));
  } finally {
    i.__wbindgen_free(n, o, 1);
  }
}
function S_(r, t) {
  let e, n;
  try {
    let s = H(r, i.__wbindgen_malloc),
      c = x,
      l = xt(t, i.__wbindgen_malloc, i.__wbindgen_realloc),
      f = x,
      d = i.czi_region_plan(s, c, l, f);
    var o = d[0],
      a = d[1];
    if (d[3]) throw ((o = 0), (a = 0), y(d[2]));
    return ((e = o), (n = a), E(o, a));
  } finally {
    i.__wbindgen_free(e, n, 1);
  }
}
function z_(r, t, e, n) {
  let o = H(r, i.__wbindgen_malloc),
    a = x,
    s = xt(t, i.__wbindgen_malloc, i.__wbindgen_realloc),
    c = x,
    l = H(e, i.__wbindgen_malloc),
    f = x,
    d = Ae(n, i.__wbindgen_malloc),
    g = x,
    p = i.decode_czi_region(o, a, s, c, l, f, d, g);
  if (p[2]) throw y(p[1]);
  return ft.__wrap(p[0]);
}
function je(r, t) {
  return ((r = r >>> 0), F_().subarray(r / 4, r / 4 + t));
}
var qt = null;
function Bo() {
  return ((qt === null || qt.byteLength === 0) && (qt = new Int32Array(i.memory.buffer)), qt);
}
function Qt(r, t) {
  return ((r = r >>> 0), Bo().subarray(r / 4, r / 4 + t));
}
function Kn(r, t) {
  r = r >>> 0;
  let e = fr(),
    n = [];
  for (let o = r; o < r + 4 * t; o += 4) n.push(i.__wbindgen_externrefs.get(e.getUint32(o, !0)));
  return (i.__externref_drop_slice(r, t), n);
}
var Gn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_decodedarray_free(r >>> 0, 1)),
  ft = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Gn.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Gn.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_decodedarray_free(t, 0);
    }
    get sample_kind() {
      return i.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get valid_count() {
      return i.decodedarray_valid_count(this.__wbg_ptr);
    }
    discard_data() {
      i.decodedarray_discard_data(this.__wbg_ptr);
    }
    get format_label() {
      let t, e;
      try {
        let n = i.decodedarray_format_label(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get metadata_json() {
      let t, e;
      try {
        let n = i.decodedarray_metadata_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get sample_format() {
      return i.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return i.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u8() {
      let t = i.decodedarray_take_data_as_u8(this.__wbg_ptr);
      if (t[3]) throw y(t[2]);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get can_reuse_source() {
      return i.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
    }
    get non_finite_count() {
      return i.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = i.decodedarray_take_data_as_f32(this.__wbg_ptr);
      if (t[3]) throw y(t[2]);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u16() {
      let t = i.decodedarray_take_data_as_u16(this.__wbg_ptr);
      if (t[3]) throw y(t[2]);
      var e = gr(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get source_data_offset() {
      return i.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get source_numeric_type() {
      let t, e;
      try {
        let n = i.decodedarray_source_numeric_type(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    copy_data_as_u8_into(t) {
      let e = i.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
      if (e[1]) throw y(e[0]);
    }
    copy_data_as_f32_into(t) {
      let e = i.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
      if (e[1]) throw y(e[0]);
    }
    copy_data_as_u16_into(t) {
      let e = i.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
      if (e[1]) throw y(e[0]);
    }
    get width() {
      return i.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return i.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return i.decodedarray_data_len(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return i.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return i.decodedarray_data_min(this.__wbg_ptr);
    }
    get type_max() {
      return i.decodedarray_type_max(this.__wbg_ptr);
    }
    get type_min() {
      return i.decodedarray_type_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
var $n =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_demosaicresult_free(r >>> 0, 1)),
  Fe = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), $n.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $n.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_demosaicresult_free(t, 0);
    }
    get width() {
      return i.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get gain_b() {
      return i.demosaicresult_gain_b(this.__wbg_ptr);
    }
    get gain_g() {
      return i.demosaicresult_gain_g(this.__wbg_ptr);
    }
    get gain_r() {
      return i.demosaicresult_gain_r(this.__wbg_ptr);
    }
    get height() {
      return i.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return i.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = i.demosaicresult_take_data(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (Fe.prototype[Symbol.dispose] = Fe.prototype.free);
var qn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_exrresult_free(r >>> 0, 1)),
  ke = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), qn.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), qn.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_exrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = i.exrresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get timing_pack_ms() {
      return i.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_read_ms() {
      return i.decodedarray_type_min(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return i.decodedarray_data_min(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = i.exrresult_take_data_as_f32(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names_csv() {
      let t, e;
      try {
        let n = i.exrresult_channel_names_csv(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get displayed_channels_csv() {
      let t, e;
      try {
        let n = i.exrresult_displayed_channels_csv(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get width() {
      return i.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get format() {
      return i.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return i.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return i.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get data_min() {
      return i.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_type() {
      return i.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (ke.prototype[Symbol.dispose] = ke.prototype.free);
var Zn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_exrzipplanjs_free(r >>> 0, 1)),
  Se = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Zn.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Zn.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_exrzipplanjs_free(t, 0);
    }
    get channel_name() {
      let t, e;
      try {
        let n = i.exrzipplanjs_channel_name(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = i.exrzipplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get channel_kinds() {
      let t = i.exrzipplanjs_channel_kinds(this.__wbg_ptr);
      var e = je(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names() {
      let t = i.exrzipplanjs_channel_names(this.__wbg_ptr);
      var e = Kn(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get y_coordinates() {
      let t = i.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var e = Qt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get displayed_names() {
      let t = i.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var e = Kn(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_compressed() {
      let t = i.exrzipplanjs_take_compressed(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return i.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = i.exrzipplanjs_counts(this.__wbg_ptr);
      var e = je(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get data_y() {
      return i.exrzipplanjs_data_y(this.__wbg_ptr);
    }
    get height() {
      return i.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get selection() {
      let t = i.exrzipplanjs_selection(this.__wbg_ptr);
      var e = Qt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (Se.prototype[Symbol.dispose] = Se.prototype.free);
var Qn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_f32rangeresult_free(r >>> 0, 1)),
  ze = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Qn.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Qn.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_f32rangeresult_free(t, 0);
    }
    get max() {
      return i.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return i.decodedarray_type_min(this.__wbg_ptr);
    }
    take_data() {
      let t = i.f32rangeresult_take_data(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (ze.prototype[Symbol.dispose] = ze.prototype.free);
var t_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_hdrresult_free(r >>> 0, 1)),
  Re = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), t_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), t_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_hdrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = i.hdrresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    take_data_as_f32() {
      let t = i.hdrresult_take_data_as_f32(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_metadata_as_f64() {
      let t = i.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
      var e = dt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return i.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Re.prototype[Symbol.dispose] = Re.prototype.free);
var e_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_hdrscanlineplanjs_free(r >>> 0, 1)),
  Te = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), e_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), e_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_hdrscanlineplanjs_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = i.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get gamma() {
      return i.hdrscanlineplanjs_gamma(this.__wbg_ptr);
    }
    get width() {
      return i.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = i.hdrscanlineplanjs_offsets(this.__wbg_ptr);
      var e = dt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get exposure() {
      return i.demosaicresult_gain_b(this.__wbg_ptr);
    }
  };
Symbol.dispose && (Te.prototype[Symbol.dispose] = Te.prototype.free);
var r_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_histogramresult_free(r >>> 0, 1)),
  We = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), r_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), r_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_histogramresult_free(t, 0);
    }
    get non_finite_count() {
      return i.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get max() {
      return i.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return i.decodedarray_type_min(this.__wbg_ptr);
    }
    get total() {
      return i.histogramresult_total(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = i.histogramresult_counts(this.__wbg_ptr);
      var e = Qt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (We.prototype[Symbol.dispose] = We.prototype.free);
var n_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_imagestats_free(r >>> 0, 1)),
  Me = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), n_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), n_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_imagestats_free(t, 0);
    }
    get total_count() {
      return i.imagestats_total_count(this.__wbg_ptr);
    }
    get valid_count() {
      return i.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get non_finite_count() {
      return i.decodedarray_valid_count(this.__wbg_ptr);
    }
    get max() {
      return i.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return i.decodedarray_type_min(this.__wbg_ptr);
    }
    get std() {
      return i.decodedarray_data_max(this.__wbg_ptr);
    }
    get mean() {
      return i.decodedarray_data_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (Me.prototype[Symbol.dispose] = Me.prototype.free);
var __ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_jpegresult_free(r >>> 0, 1)),
  Ee = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), __.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), __.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_jpegresult_free(t, 0);
    }
    take_data_as_u8() {
      let t = i.jpegresult_take_data_as_u8(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return i.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return i.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Ee.prototype[Symbol.dispose] = Ee.prototype.free);
var o_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_labelresult_free(r >>> 0, 1)),
  Ue = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), o_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), o_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_labelresult_free(t, 0);
    }
    take_labels_as_i32() {
      let t = i.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw y(t[2]);
      var e = Qt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get count() {
      return i.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return i.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Ue.prototype[Symbol.dispose] = Ue.prototype.free);
var i_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_lowbitpngjs_free(r >>> 0, 1)),
  Pe = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), i_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), i_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_lowbitpngjs_free(t, 0);
    }
    get width() {
      return i.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
    }
    set width(t) {
      i.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
    }
    get height() {
      return i.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
    }
    set height(t) {
      i.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
    }
    get bit_depth() {
      return i.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
    }
    set bit_depth(t) {
      i.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
    }
    get color_type() {
      return i.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
    }
    set color_type(t) {
      i.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
    }
    take_data() {
      let t = i.lowbitpngjs_take_data(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (Pe.prototype[Symbol.dispose] = Pe.prototype.free);
var s_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_niftidataset_free(r >>> 0, 1)),
  Ne = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), s_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_niftidataset_free(t, 0);
    }
    constructor(t) {
      let e = H(t, i.__wbindgen_malloc),
        n = x,
        o = i.niftidataset_new(e, n);
      if (o[2]) throw y(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), s_.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = xt(t, i.__wbindgen_malloc, i.__wbindgen_realloc),
        n = x,
        o = i.niftidataset_decode(this.__wbg_ptr, e, n);
      if (o[2]) throw y(o[1]);
      return ft.__wrap(o[0]);
    }
  };
Symbol.dispose && (Ne.prototype[Symbol.dispose] = Ne.prototype.free);
var a_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_numpydataset_free(r >>> 0, 1)),
  Le = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), a_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_numpydataset_free(t, 0);
    }
    constructor(t) {
      let e = H(t, i.__wbindgen_malloc),
        n = x,
        o = i.numpydataset_new(e, n);
      if (o[2]) throw y(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), a_.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = xt(t, i.__wbindgen_malloc, i.__wbindgen_realloc),
        n = x,
        o = i.numpydataset_decode(this.__wbg_ptr, e, n);
      if (o[2]) throw y(o[1]);
      return ft.__wrap(o[0]);
    }
  };
Symbol.dispose && (Le.prototype[Symbol.dispose] = Le.prototype.free);
var c_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_pngresult_free(r >>> 0, 1)),
  Ie = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), c_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), c_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_pngresult_free(t, 0);
    }
    get color_type() {
      return i.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get timing_total_ms() {
      return i.decodedarray_data_max(this.__wbg_ptr);
    }
    take_data_as_u16() {
      let t = i.pngresult_take_data_as_u16(this.__wbg_ptr);
      var e = gr(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get timing_decode_ms() {
      return i.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return i.decodedarray_data_min(this.__wbg_ptr);
    }
    get timing_read_info_ms() {
      return i.decodedarray_type_min(this.__wbg_ptr);
    }
    get width() {
      return i.pngresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return i.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get bit_depth() {
      return i.exrresult_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Ie.prototype[Symbol.dispose] = Ie.prototype.free);
var l_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_pngrgba8js_free(r >>> 0, 1)),
  Oe = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), l_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), l_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_pngrgba8js_free(t, 0);
    }
    get width() {
      return i.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = i.pngrgba8js_take_data(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (Oe.prototype[Symbol.dispose] = Oe.prototype.free);
var d_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_psdcompositeplanjs_free(r >>> 0, 1)),
  De = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), d_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), d_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get row_counts() {
      let t = i.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var e = je(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get compression() {
      return i.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get row_offsets() {
      let t = i.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var e = dt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get global_alpha() {
      return i.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
    }
    get width() {
      return i.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get targets() {
      let t = i.psdcompositeplanjs_targets(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get grayscale() {
      return i.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
  };
Symbol.dispose && (De.prototype[Symbol.dispose] = De.prototype.free);
var f_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_rawrangeresult_free(r >>> 0, 1)),
  Be = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), f_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), f_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_rawrangeresult_free(t, 0);
    }
    take_planes() {
      let t = i.rawrangeresult_take_planes(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get max() {
      return i.rawrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return i.rawrangeresult_min(this.__wbg_ptr);
    }
    get has_range() {
      return i.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
    }
    take_data() {
      let t = i.rawrangeresult_take_data(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (Be.prototype[Symbol.dispose] = Be.prototype.free);
var g_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_rgbalayercompositor_free(r >>> 0, 1)),
  Ce = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), g_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_rgbalayercompositor_free(t, 0);
    }
    get covered_count() {
      return i.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    add_channels_i8(t, e, n, o, a, s, c, l, f) {
      let d = H(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    add_channels_u8(t, e, n, o, a, s, c, l, f) {
      let d = H(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    finish_isolated(t, e) {
      let n = i.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
      if (n[1]) throw y(n[0]);
    }
    add_channels_f32(t, e, n, o, a, s, c, l, f) {
      let d = G(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    add_channels_f64(t, e, n, o, a, s, c, l, f) {
      let d = Do(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    add_channels_i16(t, e, n, o, a, s, c, l, f) {
      let d = mt(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    add_channels_i32(t, e, n, o, a, s, c, l, f) {
      let d = Ae(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    add_channels_u16(t, e, n, o, a, s, c, l, f) {
      let d = mt(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    add_channels_u32(t, e, n, o, a, s, c, l, f) {
      let d = Ae(t, i.__wbindgen_malloc),
        g = x,
        p = i.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, d, g, e, n, o, a, s, c, l, f);
      if (p[1]) throw y(p[0]);
    }
    begin_isolated_u8(t, e, n, o, a) {
      let s = H(t, i.__wbindgen_malloc),
        c = x,
        l = i.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, s, c, e, n, o, a);
      if (l[1]) throw y(l[0]);
    }
    begin_isolated_f32(t, e, n, o, a, s) {
      let c = G(t, i.__wbindgen_malloc),
        l = x,
        f = i.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, c, l, e, n, o, a, s);
      if (f[1]) throw y(f[0]);
    }
    begin_isolated_u16(t, e, n, o, a, s) {
      let c = mt(t, i.__wbindgen_malloc),
        l = x,
        f = i.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, c, l, e, n, o, a, s);
      if (f[1]) throw y(f[0]);
    }
    isolated_apply_hue(t, e, n, o, a) {
      let s = i.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, o, a);
      if (s[1]) throw y(s[0]);
    }
    isolated_apply_lut(t, e) {
      let n = G(t, i.__wbindgen_malloc),
        o = x,
        a = i.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, n, o, e);
      if (a[1]) throw y(a[0]);
    }
    isolated_apply_direct(t, e, n) {
      let o = G(e, i.__wbindgen_malloc),
        a = x,
        s = i.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, o, a, n);
      if (s[1]) throw y(s[0]);
    }
    take_data_as_channels(t) {
      let e = i.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
      if (e[3]) throw y(e[2]);
      var n = Y(e[0], e[1]).slice();
      return (i.__wbindgen_free(e[0], e[1] * 4, 4), n);
    }
    take_isolated_surface() {
      let t = i.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
      if (t[3]) throw y(t[2]);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    isolated_add_f32_surface(t, e, n, o) {
      let a = G(t, i.__wbindgen_malloc),
        s = x,
        c = i.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, a, s, e, n, o);
      if (c[1]) throw y(c[0]);
    }
    add_arithmetic_f32_surface(t, e, n, o) {
      let a = G(t, i.__wbindgen_malloc),
        s = x,
        c = i.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, a, s, e, n, o);
      if (c[1]) throw y(c[0]);
    }
    isolated_apply_alpha_mask_u8(t, e, n, o, a, s, c, l) {
      let f = H(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw y(g[0]);
    }
    isolated_apply_selective_hue(t, e) {
      let n = G(t, i.__wbindgen_malloc),
        o = x,
        a = i.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, n, o, e);
      if (a[1]) throw y(a[0]);
    }
    isolated_apply_alpha_mask_f32(t, e, n, o, a, s, c, l) {
      let f = G(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw y(g[0]);
    }
    isolated_apply_alpha_mask_u16(t, e, n, o, a, s, c, l) {
      let f = mt(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw y(g[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = i.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw y(t[0]);
    }
    apply_brightness_mask_f32_surface(t, e, n, o) {
      let a = G(t, i.__wbindgen_malloc),
        s = x,
        c = i.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, a, s, e, n, o);
      if (c[1]) throw y(c[0]);
    }
    isolated_add_arithmetic_f32_surface(t, e, n, o) {
      let a = G(t, i.__wbindgen_malloc),
        s = x,
        c = i.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          a,
          s,
          e,
          n,
          o
        );
      if (c[1]) throw y(c[0]);
    }
    isolated_finish_masked_adjustment_u8(t, e, n, o, a, s, c, l) {
      let f = H(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw y(g[0]);
    }
    isolated_finish_masked_adjustment_f32(t, e, n, o, a, s, c, l) {
      let f = G(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw y(g[0]);
    }
    isolated_finish_masked_adjustment_u16(t, e, n, o, a, s, c, l) {
      let f = mt(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          f,
          d,
          e,
          n,
          o,
          a,
          s,
          c,
          l
        );
      if (g[1]) throw y(g[0]);
    }
    constructor(t, e, n) {
      let o = i.rgbalayercompositor_new(t, e, n);
      if (o[2]) throw y(o[1]);
      return ((this.__wbg_ptr = o[0] >>> 0), g_.register(this, this.__wbg_ptr, this), this);
    }
    add_u8(t, e, n, o, a, s, c) {
      let l = H(t, i.__wbindgen_malloc),
        f = x,
        d = i.rgbalayercompositor_add_u8(this.__wbg_ptr, l, f, e, n, o, a, s, c);
      if (d[1]) throw y(d[0]);
    }
    add_f32(t, e, n, o, a, s, c, l) {
      let f = G(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_add_f32(this.__wbg_ptr, f, d, e, n, o, a, s, c, l);
      if (g[1]) throw y(g[0]);
    }
    add_u16(t, e, n, o, a, s, c, l) {
      let f = mt(t, i.__wbindgen_malloc),
        d = x,
        g = i.rgbalayercompositor_add_u16(this.__wbg_ptr, f, d, e, n, o, a, s, c, l);
      if (g[1]) throw y(g[0]);
    }
    get max_value() {
      return i.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return i.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    take_data() {
      let t = i.rgbalayercompositor_take_data(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (Ce.prototype[Symbol.dispose] = Ce.prototype.free);
var p_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_stabilitycurveresult_free(r >>> 0, 1)),
  Je = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), p_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), p_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_stabilitycurveresult_free(t, 0);
    }
    get object_counts() {
      let t = i.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var e = je(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get plateau_width() {
      return i.stabilitycurveresult_plateau_width(this.__wbg_ptr);
    }
    get suggested_bin() {
      return i.exrresult_height(this.__wbg_ptr);
    }
    get area_fractions() {
      let t = i.stabilitycurveresult_area_fractions(this.__wbg_ptr);
      var e = dt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get bins() {
      let t = i.stabilitycurveresult_bins(this.__wbg_ptr);
      var e = Qt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get values() {
      let t = i.stabilitycurveresult_values(this.__wbg_ptr);
      var e = dt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
Symbol.dispose && (Je.prototype[Symbol.dispose] = Je.prototype.free);
var u_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_tifffloatstripplanjs_free(r >>> 0, 1)),
  He = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), u_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), u_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_tifffloatstripplanjs_free(t, 0);
    }
    get tile_width() {
      return i.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get block_count() {
      return i.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return i.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get jpeg_tables() {
      let t = i.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get orientation() {
      return i.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return i.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return i.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
    }
    get blocks_across() {
      return i.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get little_endian() {
      return i.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
    }
    preview_input() {
      let t = i.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
      return te.__wrap(t);
    }
    get sample_format() {
      return i.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return i.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return i.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get blocks_per_unit() {
      return i.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return i.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get photometric_interpretation() {
      return i.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get lerc_additional_compression() {
      return i.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return i.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = i.tifffloatstripplanjs_counts(this.__wbg_ptr);
      var e = dt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get height() {
      return i.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = i.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var e = dt(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return i.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return i.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (He.prototype[Symbol.dispose] = He.prototype.free);
var w_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_tiffpreviewinput_free(r >>> 0, 1)),
  te = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), w_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), w_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_tiffpreviewinput_free(t, 0);
    }
    get memory() {
      return i.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, e, n, o) {
      let a = Ae(t, i.__wbindgen_malloc),
        s = x,
        c = i.tiffpreviewinput_sample(this.__wbg_ptr, a, s, e, n, o);
      if (c[2]) throw y(c[1]);
      return ee.__wrap(c[0]);
    }
    input_ptr(t) {
      let e = i.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (e[2]) throw y(e[1]);
      return e[0] >>> 0;
    }
  };
Symbol.dispose && (te.prototype[Symbol.dispose] = te.prototype.free);
var b_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_tiffpreviewrangeresult_free(r >>> 0, 1)),
  ee = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), b_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), b_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_tiffpreviewrangeresult_free(t, 0);
    }
    get max() {
      return i.tiffpreviewrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return i.tiffpreviewrangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = i.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (ee.prototype[Symbol.dispose] = ee.prototype.free);
var h_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_tiffregiondecoder_free(r >>> 0, 1)),
  Xe = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), h_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_tiffregiondecoder_free(t, 0);
    }
    constructor(t) {
      let e = H(t, i.__wbindgen_malloc),
        n = x,
        o = i.tiffregiondecoder_new(e, n);
      return ((this.__wbg_ptr = o >>> 0), h_.register(this, this.__wbg_ptr, this), this);
    }
    decode(t, e, n, o, a) {
      let s = i.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, o, a);
      if (s[2]) throw y(s[1]);
      return re.__wrap(s[0]);
    }
  };
Symbol.dispose && (Xe.prototype[Symbol.dispose] = Xe.prototype.free);
var m_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_tiffregionjs_free(r >>> 0, 1)),
  re = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), m_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), m_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_tiffregionjs_free(t, 0);
    }
    get sample_format() {
      return i.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get blocks_decoded() {
      return i.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return i.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = i.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get x() {
      return i.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get y() {
      return i.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return i.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return i.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (re.prototype[Symbol.dispose] = re.prototype.free);
var y_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_tiffresult_free(r >>> 0, 1)),
  Ye = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), y_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), y_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_tiffresult_free(t, 0);
    }
    planes_f32() {
      let t = i.tiffresult_planes_f32(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get tile_count() {
      return i.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return i.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return i.tiffresult_compression(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return i.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return i.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return i.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = i.tiffresult_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get direct_decode() {
      return i.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
    }
    get sample_format() {
      return i.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
    }
    get_data_bytes() {
      let t = i.tiffresult_get_data_bytes(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get rows_per_strip() {
      return i.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get timing_pack_ms() {
      return i.tiffresult_timing_pack_ms(this.__wbg_ptr);
    }
    get bits_per_sample() {
      return i.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get_data_as_f32() {
      let t = i.tiffresult_get_data_as_f32(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = i.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get timing_stats_ms() {
      return i.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = i.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get timing_decode_ms() {
      return i.decodedarray_valid_count(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return i.imagestats_total_count(this.__wbg_ptr);
    }
    get timing_metadata_ms() {
      return i.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get page_directory_json() {
      let t, e;
      try {
        let n = i.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get planar_configuration() {
      return i.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    get strip_byte_count_max() {
      return i.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    }
    get strip_byte_count_total() {
      return i.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    }
    get photometric_interpretation() {
      return i.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return i.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return i.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, e;
      try {
        let n = i.tiffresult_ome_xml(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get channels() {
      return i.tiffresult_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return i.tiffresult_data_len(this.__wbg_ptr) >>> 0;
    }
    get geo_json() {
      let t, e;
      try {
        let n = i.tiffresult_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get max_value() {
      return i.decodedarray_data_max(this.__wbg_ptr);
    }
    get min_value() {
      return i.decodedarray_data_min(this.__wbg_ptr);
    }
    planes_u8() {
      let t = i.tiffresult_planes_u8(this.__wbg_ptr);
      var e = X(t[0], t[1]).slice();
      return (i.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get predictor() {
      return i.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Ye.prototype[Symbol.dispose] = Ye.prototype.free);
var x_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => i.__wbg_tiffstripmetadatajs_free(r >>> 0, 1)),
  Ve = class r {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), x_.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), x_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      i.__wbg_tiffstripmetadatajs_free(t, 0);
    }
    get page_count() {
      return i.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, e;
      try {
        let n = i.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get rows_per_strip() {
      return i.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get page_directory_json() {
      let t, e;
      try {
        let n = i.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get photometric_interpretation() {
      return i.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, e;
      try {
        let n = i.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
    get geo_json() {
      let t, e;
      try {
        let n = i.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
      } finally {
        i.__wbindgen_free(t, e, 1);
      }
    }
  };
Symbol.dispose && (Ve.prototype[Symbol.dispose] = Ve.prototype.free);
var Co = new Set(['basic', 'cors', 'default']);
async function Jo(r, t) {
  if (typeof Response == 'function' && r instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(r, t);
      } catch (n) {
        if (r.ok && Co.has(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            n
          );
        else throw n;
      }
    let e = await r.arrayBuffer();
    return await WebAssembly.instantiate(e, t);
  } else {
    let e = await WebAssembly.instantiate(r, t);
    return e instanceof WebAssembly.Instance ? { instance: e, module: r } : e;
  }
}
function Ho() {
  let r = {};
  return (
    (r.wbg = {}),
    (r.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, e, n) {
      new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(X(t, e));
    }),
    (r.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
      return i.memory;
    }),
    (r.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
      throw new Error(E(t, e));
    }),
    (r.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
      let n, o;
      try {
        ((n = t), (o = e), console.error(E(t, e)));
      } finally {
        i.__wbindgen_free(n, o, 1);
      }
    }),
    (r.wbg.__wbg_length_4126f257d88ef51e = function (t) {
      return t.length;
    }),
    (r.wbg.__wbg_length_58bec3c3f0487eb5 = function (t) {
      return t.length;
    }),
    (r.wbg.__wbg_length_69bca3cb64fc8748 = function (t) {
      return t.length;
    }),
    (r.wbg.__wbg_new_8a6f238a6ece86ea = function () {
      return new Error();
    }),
    (r.wbg.__wbg_now_793306c526e2e3b6 = function () {
      return Date.now();
    }),
    (r.wbg.__wbg_set_7a75d83ea249c6e0 = function (t, e, n) {
      t.set(gr(e, n));
    }),
    (r.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, e, n) {
      t.set(X(e, n));
    }),
    (r.wbg.__wbg_set_eaa55bcb7597ecca = function (t, e, n) {
      t.set(Y(e, n));
    }),
    (r.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
      let n = e.stack,
        o = xt(n, i.__wbindgen_malloc, i.__wbindgen_realloc),
        a = x;
      (fr().setInt32(t + 4, a, !0), fr().setInt32(t + 0, o, !0));
    }),
    (r.wbg.__wbg_subarray_480600f3d6a9f26c = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (r.wbg.__wbg_subarray_b24c6237257bcd4d = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (r.wbg.__wbg_subarray_e9ae4d887d066081 = function (t, e, n) {
      return t.subarray(e >>> 0, n >>> 0);
    }),
    (r.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, e) {
      return E(t, e);
    }),
    (r.wbg.__wbindgen_init_externref_table = function () {
      let t = i.__wbindgen_externrefs,
        e = t.grow(4);
      (t.set(0, void 0),
        t.set(e + 0, void 0),
        t.set(e + 1, null),
        t.set(e + 2, !0),
        t.set(e + 3, !1));
    }),
    r
  );
}
function Xo(r, t) {
  return (
    (i = r.exports),
    (R_.__wbindgen_wasm_module = t),
    (lt = null),
    (Kt = null),
    (Gt = null),
    (qt = null),
    (Vt = null),
    ($t = null),
    (Yt = null),
    i.__wbindgen_start(),
    i
  );
}
async function R_(r) {
  if (i !== void 0) return i;
  (typeof r < 'u' &&
    (Object.getPrototypeOf(r) === Object.prototype
      ? ({ module_or_path: r } = r)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    typeof r > 'u' && (r = new URL('wasm/codec-wasm.wasm', import.meta.url)));
  let t = Ho();
  (typeof r == 'string' ||
    (typeof Request == 'function' && r instanceof Request) ||
    (typeof URL == 'function' && r instanceof URL)) &&
    (r = fetch(r));
  let { instance: e, module: n } = await Jo(await r, t);
  return Xo(e, n);
}
var T_ = R_;
function Yo(r, t) {
  return `rust-${r}-wasm (${t === 'worker' ? 'worker' : 'main thread'})`;
}
function Vo(r, t) {
  return [{ name: `decode-${r}-rust`, durationMs: performance.now() - t }];
}
function Ko(r, t) {
  let e = Number(r.data_len || 0);
  if (t && Number.isSafeInteger(e) && e >= 0) {
    let n = Number(r.source_data_offset || 0);
    if (
      r.can_reuse_source === !0 &&
      r.sample_kind === 0 &&
      Number.isSafeInteger(n) &&
      n >= 0 &&
      n % 4 === 0 &&
      n + e * 4 <= t.byteLength &&
      typeof r.discard_data == 'function'
    ) {
      let o = new Float32Array(t, n, e);
      return (r.discard_data(), o);
    }
    switch (r.sample_kind) {
      case 1:
        if (t.byteLength >= e && typeof r.copy_data_as_u8_into == 'function') {
          let o = new Uint8Array(t, 0, e);
          return (r.copy_data_as_u8_into(o), o);
        }
        break;
      case 2:
        if (t.byteLength >= e * 2 && typeof r.copy_data_as_u16_into == 'function') {
          let o = new Uint16Array(t, 0, e);
          return (r.copy_data_as_u16_into(o), o);
        }
        break;
      case 3:
        if (t.byteLength >= e * 2 && typeof r.copy_data_as_u8_into == 'function') {
          let o = new Uint8Array(t, 0, e * 2);
          return (r.copy_data_as_u8_into(o), new Uint16Array(t, 0, e));
        }
        break;
      default:
        if (t.byteLength >= e * 4 && typeof r.copy_data_as_f32_into == 'function') {
          let o = new Float32Array(t, 0, e);
          return (r.copy_data_as_f32_into(o), o);
        }
    }
  }
  switch (r.sample_kind) {
    case 1:
      return r.take_data_as_u8();
    case 2:
      return r.take_data_as_u16();
    case 3: {
      let n = r.take_data_as_u8();
      return new Uint16Array(n.buffer, n.byteOffset, n.byteLength / 2);
    }
    default:
      return r.take_data_as_f32();
  }
}
function D(r, t, e, n, o = !0, a) {
  let s = Ko(r, a),
    c = JSON.parse(r.metadata_json);
  return {
    width: r.width,
    height: r.height,
    channels: r.channels,
    data: s,
    metadata: c,
    numericDomain: {
      bitsPerSample: r.bits_per_sample,
      sampleFormat: r.sample_format,
      typeMin: r.type_min,
      typeMax: r.type_max,
      sourceNumericType: r.source_numeric_type,
    },
    stats: o ? { min: r.data_min, max: r.data_max } : void 0,
    nonFiniteCount: r.non_finite_count,
    validCount: r.valid_count,
    formatLabel: r.format_label,
    decodedWith: Yo(t, e),
    decodeTimings: Vo(t, n),
  };
}
function W_(r, t, e, n = !0) {
  let o = performance.now(),
    a = r(new Uint8Array(t), n);
  return D(a, 'pfm', e, o, !1, t);
}
function M_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return D(o, 'ppm', e, n, !1, t);
}
function E_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return D(o, 'npy', e, n, !0, t);
}
function U_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return D(o, 'jxl', e, n);
}
function P_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return D(o, 'fits', e, n);
}
function N_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return D(a, 'netcdf', n, o);
}
function L_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), e >>> 0);
  return D(a, 'dicom', n, o);
}
function I_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return D(a, 'czi', n, o);
}
function ne(r, t, e, n, o) {
  let a = performance.now(),
    { rangedOffsets: s, rangedLengths: c, fileSize: l, ...f } = n || {},
    d = r(
      new Uint8Array(e),
      new Float64Array(s || []),
      new Uint32Array(c || []),
      Number(l) || 0,
      JSON.stringify(f)
    );
  return D(d, t, o, a);
}
function O_(r, t, e, n, o, a) {
  let s = performance.now(),
    c = r(t, JSON.stringify(e || {}), new Uint8Array(n), o);
  return D(c, 'czi', a, s);
}
function D_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return D(a, 'nd2', n, o);
}
function B_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return D(a, 'lif', n, o);
}
function C_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return D(a, 'sdt', n, o);
}
function J_(r, t, e) {
  let n = performance.now();
  return D(r(new Uint8Array(t)), 'sgi', e, n);
}
function H_(r, t, e) {
  let n = performance.now();
  return D(r(JSON.stringify(t)), t.niftiDataset ? 'nifti' : 'npy', e, n);
}
function X_(r) {
  try {
    return {
      width: Number(r.width),
      height: Number(r.height),
      channels: Number(r.channels),
      bitsPerSample: Number(r.bits_per_sample),
      sampleFormat: Number(r.sample_format),
      blocksDecoded: Number(r.blocks_decoded),
      data: r.take_data_as_f32(),
    };
  } finally {
    r.free();
  }
}
function Y_(r) {
  let t = Number(r?.width || 0),
    e = Number(r?.height || 0),
    n = Math.max(1, Number(r?.channels || 1)),
    o = Math.max(1, Math.ceil(Number(r?.bits_per_sample || 8) / 8));
  return t * e * n * o;
}
function Go(r, t = 8) {
  let e = Math.max(0, Number(r?.strip_count || 0)),
    n = Math.max(0, Math.min(8, Math.floor(t)));
  if (e < 2 || n < 2) return 0;
  if (Number(r?.compression) === 34925) {
    let o = Math.max(2, Math.ceil(Y_(r) / 2097152));
    return Math.min(e, n, o);
  }
  return Math.min(e, n);
}
function V_(r, t = 1 / 0) {
  let e = Number(r?.strip_count || 0),
    n = Number(r?.width || 0),
    o = Number(r?.height || 0);
  if (
    r?.compression === 32773 ||
    (Number(r?.compression) === 1 &&
      Number(r?.sample_format || 1) === 1 &&
      Number(r?.bits_per_sample || 8) <= 16)
  )
    return !1;
  let a = r?.compression === 7 ? 1024 * 1024 : 512 * 1024;
  if (
    t < a &&
    n * o <= 32 * 1024 * 1024 &&
    r?.channels === 1 &&
    r.bits_per_sample === 8 &&
    r.sample_format === 1 &&
    !r.tile_width &&
    r.orientation === 1 &&
    [5, 7, 8, 32946].includes(r.compression)
  )
    return !1;
  let s = Number(r?.compression),
    c = 16;
  return (
    Number(r?.tile_length || 0) > 0 || s === 34925
      ? (c = 2)
      : Y_(r) >= 32 * 1024 * 1024 &&
        (s === 5e4
          ? (c = 2)
          : s === 7 && t >= 1024 * 1024
            ? (c = 4)
            : (s === 8 || s === 32946) && t >= 512 * 1024 && (c = t >= 16 * 1024 * 1024 ? 2 : 4)),
    e >= c && n > 0 && o > 0 && n * o >= 2e6 && Go(r) >= 2
  );
}
function K_(r) {
  if (!r) return [];
  let t;
  try {
    t = JSON.parse(r);
  } catch {
    return [];
  }
  return Array.isArray(t)
    ? t
        .filter(e => !!e && typeof e == 'object')
        .map(e => ({
          index: Number(e.index) || 0,
          ...(e.generated === !0 ? { generated: !0 } : {}),
          ...(e.lineArt === !0 ? { lineArt: !0 } : {}),
          width: Number(e.width) || 0,
          height: Number(e.height) || 0,
          samplesPerPixel: Number(e.samplesPerPixel) || 1,
          subfileType: Number(e.subfileType) || 0,
          kind: e.kind === 'overview' || e.kind === 'mask' ? e.kind : 'image',
          parent: e.parent === null || e.parent === void 0 ? null : Number(e.parent),
          reduction: Math.max(1, Number(e.reduction) || 1),
          subIfdCount: Number(e.subIfdCount) || 0,
          blockWidth: Math.max(1, Number(e.blockWidth) || Number(e.width) || 1),
          blockHeight: Math.max(1, Number(e.blockHeight) || Number(e.height) || 1),
        }))
    : [];
}
function G_(r, t) {
  if (!Array.isArray(r)) return [];
  let e = r.find(o => o.index === t && o.kind === 'image');
  if (!e) return [];
  let n = r
    .filter(o => o.kind === 'overview' && o.parent === e.index)
    .sort((o, a) => a.width - o.width);
  return [e, ...n];
}
function $o(r, t, e, n = 1) {
  let o = G_(r, t);
  if (o.length === 0) return null;
  if (!Number.isFinite(e) || e <= 0) return o[0];
  let a = e * n,
    s = o[0];
  for (let c of o) c.width >= a && (s = c);
  return s;
}
var qo = 4e7;
function $_(r, t, e, n, o = 1, a = qo) {
  let s = G_(r, t);
  if (s.length === 0) return null;
  let c = s[0];
  if (n(c.width, c.height) && c.width * c.height <= a) return c;
  let l = $o(r, t, e, o) ?? c,
    f = Math.max(0, s.indexOf(l));
  for (let d of s.slice(f)) if (n(d.width, d.height)) return d;
  return null;
}
var q = !1,
  V = null,
  it = 3e3,
  pr = null,
  Ke = null,
  ti = 15e3;
function _t(r, t, e) {
  return Promise.race([r, new Promise((n, o) => setTimeout(() => o(new Error(e)), t))]);
}
async function ei(r, t) {
  if (r instanceof WebAssembly.Module || r?.byteLength)
    try {
      (await _t(ir({ module_or_path: r }), it, 'TIFF WASM byte initialization timed out'),
        (q = !0));
      return;
    } catch (e) {
      console.warn('[DecodeWorker] TIFF WASM byte initialization failed', e);
    }
  for (let e of t || [])
    try {
      (await _t(ir({ module_or_path: e }), it, 'TIFF WASM URL initialization timed out'), (q = !0));
      return;
    } catch (n) {
      console.warn('[DecodeWorker] TIFF WASM init failed for', e, n);
    }
}
async function ri() {
  if (!pr)
    throw new Error(
      'Cannot decode JPEG XL: its WASM module was not delivered to the decode worker.'
    );
  (Ke ||
    (Ke = (async () => {
      try {
        await _t(Vn({ module_or_path: pr }), ti, 'JPEG XL WASM initialization timed out');
      } catch (r) {
        throw ((Ke = null), r);
      }
    })()),
    await Ke);
}
function ni(r, t) {
  if (!t || typeof _r != 'function') return 0;
  let e;
  try {
    e = K_(_r(r));
  } catch {
    return 0;
  }
  if (e.length < 2) return 0;
  let n = (a, s) =>
      a <= t.maxAxis && s <= t.maxAxis && a * s <= t.maxArea && a * s * 4 <= t.maxBytes,
    o = $_(e, 0, t.displayWidth, n, 1, t.pixelBudget);
  return o ? o.index : 0;
}
function _i(r, t = 0, e, n = new Uint8Array(r)) {
  if (!q) throw new Error('TIFF WASM decoder not initialized');
  let o = Mn,
    a = on,
    s = Rn,
    c = _n,
    l = Wn,
    f = [],
    d = performance.now(),
    g = new Uint8Array(r);
  t === 0 && e && (t = ni(n, e));
  let p = (t === 0 || t === 1) && or(n) > 0,
    m = p ? 2 : typeof o == 'function' ? o(n) : 1;
  if (t < 0 || t >= m) throw new Error(`TIFF page index ${t} is out of range (page count: ${m})`);
  p && (t = 1);
  let w = p
      ? Tn(g)
      : t > 0 && typeof a == 'function'
        ? a(g, t)
        : t > 0 && typeof s == 'function'
          ? s(g, t)
          : typeof c == 'function'
            ? c(g)
            : l(g),
    R = performance.now();
  (f.push({ name: 'decode-wasm-rust', durationMs: R - d }),
    Number.isFinite(w.timing_metadata_ms) &&
      f.push({ name: 'decode-rust-metadata', durationMs: w.timing_metadata_ms }),
    Number.isFinite(w.timing_decode_ms) &&
      f.push({ name: 'decode-rust-read-image', durationMs: w.timing_decode_ms }),
    Number.isFinite(w.timing_convert_ms) &&
      f.push({ name: 'decode-rust-convert-pack', durationMs: w.timing_convert_ms }),
    Number.isFinite(w.timing_stats_ms) &&
      f.push({ name: 'decode-rust-stats', durationMs: w.timing_stats_ms }),
    Number.isFinite(w.timing_pack_ms) &&
      f.push({ name: 'decode-rust-pack', durationMs: w.timing_pack_ms }),
    w.direct_decode && f.push({ name: 'decode-rust-direct', durationMs: 1 }),
    (d = R));
  let S = w.width,
    z = w.height,
    F = w.channels,
    A = Number(w.sample_kind ?? 0),
    j = null,
    k =
      sr(F, w.photometric_interpretation, w.sample_format, w.bits_per_sample) &&
      (A === 1 || A === 3);
  F > 1 &&
    !k &&
    ((A === 1 || A === 3) && typeof w.planes_u8 == 'function'
      ? (j = w.planes_u8())
      : A === 0 && typeof w.planes_f32 == 'function' && (j = w.planes_f32()),
    j && j.length === 0 && (j = null));
  let P;
  if ((A === 1 || A === 3) && typeof w.take_data_as_u8 == 'function') {
    let N = w.take_data_as_u8();
    P = A === 3 ? new Uint16Array(N.buffer, N.byteOffset, N.byteLength / 2) : N;
  } else P = typeof w.take_data_as_f32 == 'function' ? w.take_data_as_f32() : w.get_data_as_f32();
  ((R = performance.now()),
    f.push({
      name: `decode-wasm-take-${A === 1 ? 'u8' : A === 3 ? 'u16' : 'f32'}`,
      durationMs: R - d,
    }),
    (d = R));
  let W = [],
    T = S * z,
    I = j && (A === 3 ? new Uint16Array(j.buffer, j.byteOffset, j.byteLength / 2) : j);
  if (F === 1) W.push(P);
  else if (I && I.length === T * F)
    for (let N = 0; N < F; N++) W.push(I.subarray(N * T, (N + 1) * T));
  else if (!k) {
    let N = P.constructor;
    for (let rt = 0; rt < F; rt++) {
      let Z = new N(T);
      for (let Q = 0; Q < T; Q++) Z[Q] = P[Q * F + rt];
      W.push(Z);
    }
  }
  return (
    (R = performance.now()),
    f.push({ name: 'decode-wasm-deinterleave', durationMs: R - d }),
    {
      pageIndex: t,
      pageCount: m,
      width: S,
      height: z,
      channels: F,
      bitsPerSample: w.bits_per_sample,
      sampleFormat: w.sample_format,
      sampleKind: A,
      compression: w.compression,
      predictor: w.predictor,
      photometricInterpretation: w.photometric_interpretation,
      planarConfiguration: w.planar_configuration,
      rowsPerStrip: w.rows_per_strip,
      stripCount: w.strip_count,
      stripByteCountTotal: Number(w.strip_byte_count_total || 0),
      stripByteCountMax: Number(w.strip_byte_count_max || 0),
      tileWidth: w.tile_width,
      tileLength: w.tile_length,
      tileCount: w.tile_count,
      directDecode: w.direct_decode,
      data: P,
      rasters: W,
      min: w.min_value,
      max: w.max_value,
      allTagsJson: w.all_tags_json,
      omeXml: w.ome_xml || void 0,
      geoJson: w.geo_json || void 0,
      pageDirectoryJson: w.page_directory_json || void 0,
      decodedWith: p ? 'wasm (bounded preview)' : 'wasm (worker)',
      decodeTimings: f,
    }
  );
}
async function Z_(r, t = 0, e, n) {
  V &&
    (await _t(V, it, 'TIFF WASM init wait timed out').catch(o =>
      console.warn('[DecodeWorker]', o)
    ));
  try {
    return _i(r, t, e, n ?? (await ar(new Uint8Array(r))));
  } catch (o) {
    let a = String((o instanceof Error ? o.message : o) || 'WASM decode failed');
    throw new Error(a);
  }
}
async function oi(r, t) {
  await L('TIFF region');
  let e = t.rect || {},
    n = t.sourceCacheKey ? String(t.sourceCacheKey) : '',
    o = null;
  if (n) {
    if (B?.key !== n) {
      if ((B?.decoder.free(), (B = null), !r.byteLength))
        throw new Error('TIFF region source is not cached in the decode worker');
      B = { key: n, decoder: new wt(new Uint8Array(r)) };
    }
    o = B.decoder;
  }
  let a = o
    ? o.decode(
        Number(t.pageIndex || 0),
        Number(e.x || 0),
        Number(e.y || 0),
        Number(e.width || 0),
        Number(e.height || 0)
      )
    : zn(
        new Uint8Array(r),
        Number(t.pageIndex || 0),
        Number(e.x || 0),
        Number(e.y || 0),
        Number(e.width || 0),
        Number(e.height || 0)
      );
  return X_(a);
}
function ii(r) {
  let t = new TextDecoder('latin1').decode(new Uint8Array(r, 0, Math.min(r.byteLength, 8192))),
    e = /^-Y (\d+) \+X (\d+)\s*$/m.exec(t);
  if (!e) return !1;
  let n = Number(e[1]),
    o = Number(e[2]);
  return n >= 16 && o * n >= 2e6;
}
async function si(r, t = 0, e) {
  let n = await ar(new Uint8Array(r));
  if (
    t === 0 &&
    (V &&
      (await _t(V, it, 'TIFF WASM init wait timed out').catch(o =>
        console.warn('[DecodeWorker]', o)
      )),
    q && typeof nr == 'function')
  ) {
    let o = performance.now(),
      a;
    try {
      a = nr(n);
      let s = V_(a, r.byteLength),
        c = (!s || a?.compression === 1) && or(n) > 0;
      if (!c) {
        let l = Ln(r, n, a, mn, o, Sn);
        if (l) {
          if (e?.includes(Pn(l.sampleFormat, l.bitsPerSample))) {
            let f = performance.now(),
              { min: d, max: g } = Un(l.data);
            ((l.min = d),
              (l.max = g),
              l.decodeTimings.push({
                name: 'decode-tiff-wasm-range',
                durationMs: performance.now() - f,
              }));
          }
          return { ...l, decodedWith: l.decodedWith + ' (worker)' };
        }
      }
      if (c || s)
        return {
          deferToParallelTiff: !0,
          width: Number(a?.width || 0),
          height: Number(a?.height || 0),
          stripCount: Number(a?.strip_count || 0),
          decodeTimings: [{ name: 'decode-tiff-route-plan', durationMs: performance.now() - o }],
        };
    } catch {
    } finally {
      a?.free();
    }
  }
  return Z_(r, t, void 0, n);
}
function ai(r) {
  if (!q || typeof tr != 'function') throw new Error('EXR WASM decoder not initialized');
  let t = [],
    e = performance.now(),
    n = tr(new Uint8Array(r)),
    o = performance.now();
  (t.push({ name: 'decode-exr-rust', durationMs: o - e }),
    Number.isFinite(n.timing_read_ms) &&
      t.push({ name: 'decode-exr-read-image', durationMs: n.timing_read_ms }),
    Number.isFinite(n.timing_pack_ms) &&
      t.push({ name: 'decode-exr-pack', durationMs: n.timing_pack_ms }),
    (e = o));
  let a = n.take_data_as_f32();
  ((o = performance.now()), t.push({ name: 'decode-exr-to-f32', durationMs: o - e }));
  let s = String(n.channel_names_csv || '')
      .split(',')
      .filter(Boolean),
    c = String(n.displayed_channels_csv || '')
      .split(',')
      .filter(Boolean);
  return {
    width: n.width,
    height: n.height,
    data: a,
    format: n.format,
    type: n.data_type,
    channelNames: s,
    displayedChannels: c,
    shape: [n.width, n.height],
    flipY: !1,
    allTagsJson: n.all_tags_json,
    stats: { min: n.data_min, max: n.data_max },
    channels: n.channels,
    decodedWith: 'rust-exr-wasm (worker)',
    decodeTimings: t,
  };
}
async function ci(r) {
  V && (await _t(V, it, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t)));
  try {
    return ai(r);
  } catch (t) {
    let e = String((t instanceof Error ? t.message : t) || 'WASM EXR decode failed');
    throw new Error(e);
  }
}
function li(r) {
  if (!q || typeof er != 'function') throw new Error('EXR ZIP planner is not initialized');
  let t = performance.now(),
    e = er(new Uint8Array(r));
  return e
    ? {
        supported: !0,
        source: r,
        width: e.width,
        height: e.height,
        dataY: e.data_y,
        channelName: e.channel_name,
        channelNames: Array.from(e.channel_names),
        channelKinds: e.channel_kinds,
        selection: e.selection,
        displayedChannels: Array.from(e.displayed_names),
        counts: e.counts,
        yCoordinates: e.y_coordinates,
        allTagsJson: e.all_tags_json,
        compressed: e.take_compressed(),
        planMs: performance.now() - t,
      }
    : { supported: !1, source: r };
}
function di(r) {
  if (!q || typeof rr != 'function') throw new Error('HDR WASM decoder not initialized');
  let t = [],
    e = performance.now(),
    n = rr(new Uint8Array(r));
  try {
    let o = performance.now();
    (t.push({ name: 'decode-hdr-rust', durationMs: o - e }), (e = o));
    let a = n.take_data_as_f32(),
      s = n.take_metadata_as_f64();
    ((o = performance.now()), t.push({ name: 'decode-hdr-transfer-f32', durationMs: o - e }));
    let [c = 0, l = 0, f = 1, d = 1, g = NaN, p = NaN, m = NaN] = s;
    return (
      Number.isFinite(g) && t.push({ name: 'decode-hdr-header', durationMs: g }),
      Number.isFinite(p) && t.push({ name: 'decode-hdr-rle', durationMs: p }),
      Number.isFinite(m) && t.push({ name: 'decode-hdr-to-f32', durationMs: m }),
      {
        shape: [c, l],
        channels: n.channels,
        exposure: f,
        gamma: d,
        data: a,
        allTagsJson: n.all_tags_json,
        decodedWith: 'rust-hdr-wasm (worker)',
        decodeTimings: t,
      }
    );
  } finally {
    n.free();
  }
}
function fi(r, t = '') {
  let e = performance.now(),
    n = (0, q_.default)(r);
  return (
    (n.decodedWith = 'parse-hdr (worker)'),
    t && (n.wasmFallbackReason = t),
    (n.decodeTimings = [{ name: 'decode-hdr-parse-hdr', durationMs: performance.now() - e }]),
    n
  );
}
async function gi(r) {
  V && (await _t(V, it, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t)));
  try {
    return di(r);
  } catch (t) {
    let e = String((t instanceof Error ? t.message : t) || 'WASM HDR decode failed');
    return (
      console.warn('[DecodeWorker] HDR WASM decode failed, using parse-hdr in worker:', e),
      fi(r, e)
    );
  }
}
function pi(r) {
  if (!q || typeof Qe != 'function') throw new Error('PNG WASM decoder not initialized');
  let t = [],
    e = performance.now(),
    n = Qe(new Uint8Array(r)),
    o = performance.now();
  (t.push({ name: 'decode-png16-rust', durationMs: o - e }),
    Number.isFinite(n.timing_read_info_ms) &&
      t.push({ name: 'decode-png16-rust-info', durationMs: n.timing_read_info_ms }),
    Number.isFinite(n.timing_decode_ms) &&
      t.push({ name: 'decode-png16-rust-frame', durationMs: n.timing_decode_ms }),
    Number.isFinite(n.timing_convert_ms) &&
      t.push({ name: 'decode-png16-rust-to-u16', durationMs: n.timing_convert_ms }),
    (e = o));
  let a = n.take_data_as_u16();
  return (
    (o = performance.now()),
    t.push({ name: 'decode-png16-rust-transfer-u16', durationMs: o - e }),
    {
      width: n.width,
      height: n.height,
      depth: n.bit_depth,
      ctype: n.color_type,
      decodedData: a,
      decodedWith: 'rust-png-wasm (worker)',
      decodeTimings: t,
    }
  );
}
async function ui(r) {
  V && (await _t(V, it, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t)));
  try {
    return pi(r);
  } catch (t) {
    let e = String((t instanceof Error ? t.message : t) || 'WASM PNG decode failed');
    throw new Error(e);
  }
}
async function L(r) {
  if (
    (V &&
      (await _t(V, it, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t))),
    !q)
  )
    throw new Error(
      `Cannot decode ${r}: the Rust/WASM decoder failed to initialize. ${r} is decoded exclusively by WebAssembly in this extension.`
    );
}
async function wi(r) {
  return (await L('PFM'), W_(pn, r, 'worker'));
}
async function bi(r) {
  return (await L('NetPBM'), M_(sn, r, 'worker'));
}
async function hi(r) {
  return (await L('NPY'), E_(an, r, 'worker'));
}
async function mi(r) {
  return (await ri(), U_(Xn, r, 'worker'));
}
async function yi(r) {
  throw new Error(
    '[external-codec:JPEG XR] a .jxr file needs the JPEG XR decoder, which is not in this build'
  );
}
async function xi(r) {
  throw new Error(
    '[external-codec:JPEG 2000] a .jp2 file needs the JPEG 2000 decoder, which is not in this build'
  );
}
async function vi(r) {
  return (await L('FITS'), P_(cn, r, 'worker'));
}
async function Ai(r, t) {
  return (await L('NetCDF'), N_(ln, r, t, 'worker'));
}
async function ji(r, t) {
  return (await L('DICOM'), L_(dn, r, t, 'worker'));
}
async function Fi(r, t) {
  return (await L('ND2'), D_(An, r, t, 'worker'));
}
async function ki(r, t) {
  return (await L('LIF'), B_(jn, r, t, 'worker'));
}
async function Si(r, t) {
  return (await L('SDT'), C_(Fn, r, t, 'worker'));
}
async function zi(r, t) {
  return (await L('CZI'), I_(fn, r, t, 'worker'));
}
var ur = null,
  _e = null,
  vt = new Map();
async function Ri() {
  if (!_e) {
    if (!ur) throw new Error('The heavy-codec module was not provided to the decode worker');
    ((_e = T_({ module_or_path: ur }).then(() => {})),
      _e.catch(() => {
        _e = null;
      }));
  }
  await _e;
}
async function br(r) {
  return r.codec
    ? (await Ri(), { layout: k_, plan: S_, region: z_ })
    : (await L('CZI'), { layout: yn, plan: xn, region: vn });
}
function hr(r) {
  let t = String(r.key || '');
  if (r.directory instanceof ArrayBuffer)
    for (
      vt.delete(t),
        vt.set(t, {
          directory: new Uint8Array(r.directory),
          metadata:
            r.metadata instanceof ArrayBuffer ? new Uint8Array(r.metadata) : new Uint8Array(0),
        });
      vt.size > 4;
    )
      vt.delete(vt.keys().next().value);
  let e = vt.get(t);
  if (!e) throw new Error('CZI directory is not cached in the decode worker');
  return e;
}
function mr(r) {
  let { key: t, directory: e, metadata: n, codec: o, offsets: a, ...s } = r;
  return s;
}
async function Ti(r) {
  let { directory: t, metadata: e } = hr(r),
    n = await br(r);
  return JSON.parse(n.layout(t, e, JSON.stringify(mr(r))));
}
async function Wi(r) {
  let { directory: t } = hr(r),
    e = await br(r);
  return JSON.parse(e.plan(t, JSON.stringify(mr(r))));
}
async function Mi(r, t) {
  let { directory: e } = hr(t),
    n = await br(t);
  return O_(n.region, e, mr(t), r, new Uint32Array(t.offsets || []), 'worker');
}
async function Ei(r, t, e = {}) {
  switch (r) {
    case 'tiff':
      return e.preferParallelTiff
        ? si(t, Number(e.pageIndex || 0), e.rangeFormats)
        : Z_(t, Number(e.pageIndex || 0), e.levelHint);
    case 'tiff-region':
      return oi(t, e);
    case 'exr':
      return ci(t);
    case 'exr-zip-plan':
      return li(t);
    case 'npy':
      return e?.numpyDataset
        ? ((!$ || $.key !== e.sourceCacheKey) &&
            ($?.decoder.free(),
            ($ = {
              key: e.sourceCacheKey,
              decoder: e.niftiDataset ? new pt(new Uint8Array(t)) : new ut(new Uint8Array(t)),
            })),
          H_(n => $.decoder.decode(n), e, 'worker'))
        : hi(t);
    case 'pfm':
      return wi(t);
    case 'ppm':
      return bi(t);
    case 'png16':
      return ui(t);
    case 'hdr':
      if (e?.preferParallelHdr && ii(t)) {
        let n = performance.now(),
          o = q && e.returnSource ? Dn(new Uint8Array(t), gn) : null;
        return {
          deferToParallelHdr: !0,
          hdrPlan: o,
          decodeTimings: o ? [{ name: 'hdr-plan-worker', durationMs: performance.now() - n }] : [],
        };
      }
      return gi(t);
    case 'jxl':
      return mi(t);
    case 'jxr':
      return yi(t);
    case 'jp2':
      return xi(t);
    case 'fits':
      return vi(t);
    case 'dicom':
      return ji(t, Number(e.frameIndex || 0));
    case 'netcdf':
      return Ai(t, e);
    case 'czi':
      return zi(t, e);
    case 'czi-layout':
      return Ti(e);
    case 'czi-plan':
      return Wi(e);
    case 'czi-region':
      return Mi(t, e);
    case 'npy-ranged':
      return (await L('NumPy'), ne(un, 'npy', t, e, 'worker'));
    case 'nifti-ranged':
      return (await L('NIfTI'), ne(wn, 'nifti', t, e, 'worker'));
    case 'nd2-ranged':
      return (await L('ND2'), ne(bn, 'nd2', t, e, 'worker'));
    case 'lif-ranged':
      return (await L('LIF'), ne(hn, 'lif', t, e, 'worker'));
    case 'nd2':
      return Fi(t, e);
    case 'lif':
      return ki(t, e);
    case 'sgi':
      return (await L('SGI RGB'), J_(kn, t, 'worker'));
    case 'sdt':
      return Si(t, e);
    default:
      throw new Error(`Unknown decode format: ${r}`);
  }
}
function wr(r, t = new Set(), e = 0) {
  if (r == null || e > 4) return [...t];
  if (r instanceof ArrayBuffer) t.add(r);
  else if (ArrayBuffer.isView(r)) r.buffer instanceof ArrayBuffer && t.add(r.buffer);
  else if (Array.isArray(r)) for (let n of r) wr(n, t, e + 1);
  else if (typeof r == 'object' && r.constructor === Object)
    for (let n of Object.keys(r)) wr(r[n], t, e + 1);
  return [...t];
}
var $ = null,
  oe = null,
  B = null;
self.onmessage = async r => {
  let t = r.data;
  if (t.type === 'jxl-module') {
    pr = t.jxlModule;
    return;
  }
  if (t.type === 'codec-module') {
    ur = t.codecModule;
    return;
  }
  if (t.type === 'init') {
    ((V = ei(t.tiffWasmModule || t.tiffWasmBuffer, t.tiffWasmUrls)),
      await V,
      self.postMessage({ type: 'ready', caps: { tiff: q, tiffWasm: q } }));
    return;
  }
  let { id: e, format: n, buffer: o, options: a } = t,
    s = a?.sourceCacheKey ? String(a.sourceCacheKey) : '',
    c = !1;
  try {
    let l = o;
    $ &&
      (n !== 'npy' || !a?.numpyDataset || $.key !== s || o?.byteLength) &&
      ($.decoder.free(), ($ = null));
    let f = n === 'npy' && a?.numpyDataset && $?.key === s,
      d = n === 'tiff-region' && !!s && B?.key === s;
    if (s && n !== 'tiff-region' && !a?.numpyDataset) {
      if (
        (B?.key !== s && (B?.decoder.free(), (B = null)),
        !l?.byteLength && oe?.key === s
          ? ((l = oe.buffer), (c = !0))
          : l?.byteLength && (oe = { key: s, buffer: l }),
        !l?.byteLength)
      )
        throw new Error('Source bytes are not cached in the decode worker');
    } else if (
      s &&
      (a?.numpyDataset && B && (B.decoder.free(), (B = null)),
      (oe = null),
      !l?.byteLength && !d && !f)
    )
      throw new Error('Source bytes are not cached in the decode worker');
    let g = await Ei(n, l, a),
      p = wr(g),
      m = !s && p.some(R => R.byteLength >= 64 * 1024 * 1024),
      w = !!a?.returnSource && !s && !c && o?.byteLength > 0 && (n === 'tiff' || !p.includes(o));
    (w && !p.includes(o) && p.push(o),
      self.postMessage(
        {
          id: e,
          ok: !0,
          result: g,
          sourceCached: !!s,
          retireWorker: m,
          ...(w ? { sourceBuffer: o } : {}),
        },
        p
      ));
  } catch (l) {
    let f = String((l instanceof Error ? l.message : l) || 'decode failed');
    s &&
      ($?.decoder.free(), ($ = null), (oe = null), B?.key === s && (B.decoder.free(), (B = null)));
    try {
      c || !o?.byteLength
        ? self.postMessage({ id: e, ok: !1, error: f })
        : self.postMessage({ id: e, ok: !1, error: f, buffer: o }, [o]);
    } catch {
      self.postMessage({ id: e, ok: !1, error: f });
    }
  }
};
