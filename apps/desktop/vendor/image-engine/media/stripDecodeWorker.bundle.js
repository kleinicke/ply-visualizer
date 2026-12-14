var r,
  V = null;
function N() {
  return ((V === null || V.byteLength === 0) && (V = new Uint8Array(r.memory.buffer)), V);
}
function j(n, t) {
  return ((n = n >>> 0), N().subarray(n / 1, n / 1 + t));
}
var tt = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
tt.decode();
var xe = 2146435072,
  Ft = 0;
function ve(n, t) {
  return (
    (Ft += t),
    Ft >= xe &&
      ((tt = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), tt.decode(), (Ft = t)),
    tt.decode(N().subarray(n, n + t))
  );
}
function y(n, t) {
  return ((n = n >>> 0), ve(n, t));
}
var X = null;
function ne() {
  return ((X === null || X.byteLength === 0) && (X = new Uint16Array(r.memory.buffer)), X);
}
function At(n, t) {
  return ((n = n >>> 0), ne().subarray(n / 2, n / 2 + t));
}
var J = null;
function _e() {
  return ((J === null || J.byteLength === 0) && (J = new Float32Array(r.memory.buffer)), J);
}
function F(n, t) {
  return ((n = n >>> 0), _e().subarray(n / 4, n / 4 + t));
}
var p = 0,
  H = new TextEncoder();
'encodeInto' in H ||
  (H.encodeInto = function (n, t) {
    let e = H.encode(n);
    return (t.set(e), { read: n.length, written: e.length });
  });
function jt(n, t, e) {
  if (e === void 0) {
    let c = H.encode(n),
      d = t(c.length, 1) >>> 0;
    return (
      N()
        .subarray(d, d + c.length)
        .set(c),
      (p = c.length),
      d
    );
  }
  let _ = n.length,
    s = t(_, 1) >>> 0,
    o = N(),
    i = 0;
  for (; i < _; i++) {
    let c = n.charCodeAt(i);
    if (c > 127) break;
    o[s + i] = c;
  }
  if (i !== _) {
    (i !== 0 && (n = n.slice(i)), (s = e(s, _, (_ = i + n.length * 3), 1) >>> 0));
    let c = N().subarray(s + i, s + _),
      d = H.encodeInto(n, c);
    ((i += d.written), (s = e(s, _, i, 1) >>> 0));
  }
  return ((p = i), s);
}
var I = null;
function kt() {
  return (
    (I === null ||
      I.buffer.detached === !0 ||
      (I.buffer.detached === void 0 && I.buffer !== r.memory.buffer)) &&
      (I = new DataView(r.memory.buffer)),
    I
  );
}
function R(n, t) {
  let e = t(n.length * 4, 4) >>> 0;
  return (_e().set(n, e / 4), (p = n.length), e);
}
var q = null;
function se() {
  return ((q === null || q.byteLength === 0) && (q = new Float64Array(r.memory.buffer)), q);
}
function O(n, t) {
  return ((n = n >>> 0), se().subarray(n / 8, n / 8 + t));
}
function C(n, t) {
  let e = t(n.length * 2, 2) >>> 0;
  return (ne().set(n, e / 2), (p = n.length), e);
}
function w(n) {
  let t = r.__wbindgen_externrefs.get(n);
  return (r.__externref_table_dealloc(n), t);
}
function x(n, t) {
  let e = t(n.length * 1, 1) >>> 0;
  return (N().set(n, e / 1), (p = n.length), e);
}
var K = null;
function oe() {
  return ((K === null || K.byteLength === 0) && (K = new Uint32Array(r.memory.buffer)), K);
}
function k(n, t) {
  let e = t(n.length * 4, 4) >>> 0;
  return (oe().set(n, e / 4), (p = n.length), e);
}
function ie(n, t, e, _, s, o, i, c, d, g, f, a, l, b, u, h, m, M, U, A) {
  let z = x(n, r.__wbindgen_malloc),
    T = p,
    P = k(t, r.__wbindgen_malloc),
    E = p,
    v = r.decode_tiff_preview_range(
      z,
      T,
      P,
      E,
      e,
      _,
      s,
      o,
      i,
      c,
      d,
      g,
      f,
      a,
      l,
      b,
      u,
      h,
      m,
      M,
      U,
      A
    );
  if (v[2]) throw w(v[1]);
  return Y.__wrap(v[0]);
}
function ae(n, t, e, _, s, o) {
  let i = x(n, r.__wbindgen_malloc),
    c = p,
    d = k(t, r.__wbindgen_malloc),
    g = p,
    f = k(e, r.__wbindgen_malloc),
    a = p,
    l = k(s, r.__wbindgen_malloc),
    b = p,
    u = k(o, r.__wbindgen_malloc),
    h = p,
    m = r.decode_exr_zip_f32_blocks_selected(i, c, d, g, f, a, _, l, b, u, h);
  if (m[2]) throw w(m[1]);
  return D.__wrap(m[0]);
}
function ce(n, t, e, _) {
  let s = x(n, r.__wbindgen_malloc),
    o = p,
    i = k(t, r.__wbindgen_malloc),
    c = p,
    d = k(e, r.__wbindgen_malloc),
    g = p,
    f = r.decode_exr_zip_f32_blocks_stats(s, o, i, c, d, g, _);
  if (f[2]) throw w(f[1]);
  return L.__wrap(f[0]);
}
function le(n, t, e, _, s, o, i, c) {
  let d = x(n, r.__wbindgen_malloc),
    g = p,
    f = k(t, r.__wbindgen_malloc),
    a = p,
    l = x(s, r.__wbindgen_malloc),
    b = p,
    u = r.decode_psd_composite_rows(d, g, f, a, e, _, l, b, o, i, c);
  if (u[3]) throw w(u[2]);
  var h = j(u[0], u[1]).slice();
  return (r.__wbindgen_free(u[0], u[1] * 1, 1), h);
}
function de(n, t, e) {
  let _ = x(n, r.__wbindgen_malloc),
    s = p,
    o = r.decode_hdr_rows(_, s, t, e);
  if (o[3]) throw w(o[2]);
  var i = F(o[0], o[1]).slice();
  return (r.__wbindgen_free(o[0], o[1] * 4, 4), i);
}
function pe(n, t, e) {
  let _ = x(n, r.__wbindgen_malloc),
    s = p,
    o = r.decode_hdr_rgbe_rows(_, s, t, e);
  if (o[2]) throw w(o[1]);
  return L.__wrap(o[0]);
}
function je(n, t) {
  let e = t(n.length * 8, 8) >>> 0;
  return (se().set(n, e / 8), (p = n.length), e);
}
function ge(n, t, e, _, s, o, i, c, d, g, f, a, l, b, u, h, m, M, U) {
  let A = x(n, r.__wbindgen_malloc),
    z = p,
    T = k(t, r.__wbindgen_malloc),
    P = p,
    E = r.decode_tiff_float_strip_range_stats(
      A,
      z,
      T,
      P,
      e,
      _,
      s,
      o,
      i,
      c,
      d,
      g,
      f,
      a,
      l,
      b,
      u,
      h,
      m,
      M,
      U
    );
  if (E[2]) throw w(E[1]);
  return D.__wrap(E[0]);
}
function fe(n, t, e, _, s, o, i, c, d, g, f, a, l, b, u, h, m, M, U, A) {
  let z = x(n, r.__wbindgen_malloc),
    T = p,
    P = k(t, r.__wbindgen_malloc),
    E = p,
    v = r.decode_tiff_strip_range_raw_stats(
      z,
      T,
      P,
      E,
      e,
      _,
      s,
      o,
      i,
      c,
      d,
      g,
      f,
      a,
      l,
      b,
      u,
      h,
      m,
      M,
      U,
      A
    );
  if (v[2]) throw w(v[1]);
  return L.__wrap(v[0]);
}
function we(n, t, e, _) {
  let s = x(n, r.__wbindgen_malloc),
    o = p,
    i = jt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    c = p,
    d = x(e, r.__wbindgen_malloc),
    g = p,
    f = k(_, r.__wbindgen_malloc),
    a = p,
    l = r.decode_czi_region(s, o, i, c, d, g, f, a);
  if (l[2]) throw w(l[1]);
  return B.__wrap(l[0]);
}
function et(n, t) {
  return ((n = n >>> 0), oe().subarray(n / 4, n / 4 + t));
}
var G = null;
function Fe() {
  return ((G === null || G.byteLength === 0) && (G = new Int32Array(r.memory.buffer)), G);
}
function Q(n, t) {
  return ((n = n >>> 0), Fe().subarray(n / 4, n / 4 + t));
}
function Rt(n, t) {
  n = n >>> 0;
  let e = kt(),
    _ = [];
  for (let s = n; s < n + 4 * t; s += 4) _.push(r.__wbindgen_externrefs.get(e.getUint32(s, !0)));
  return (r.__externref_drop_slice(n, t), _);
}
var Ut =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_decodedarray_free(n >>> 0, 1)),
  B = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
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
        let _ = r.decodedarray_format_label(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get metadata_json() {
      let t, e;
      try {
        let _ = r.decodedarray_metadata_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
      if (t[3]) throw w(t[2]);
      var e = j(t[0], t[1]).slice();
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
      if (t[3]) throw w(t[2]);
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u16() {
      let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
      if (t[3]) throw w(t[2]);
      var e = At(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get source_data_offset() {
      return r.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get source_numeric_type() {
      let t, e;
      try {
        let _ = r.decodedarray_source_numeric_type(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    copy_data_as_u8_into(t) {
      let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
      if (e[1]) throw w(e[0]);
    }
    copy_data_as_f32_into(t) {
      let e = r.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
      if (e[1]) throw w(e[0]);
    }
    copy_data_as_u16_into(t) {
      let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
      if (e[1]) throw w(e[0]);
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
Symbol.dispose && (B.prototype[Symbol.dispose] = B.prototype.free);
var Mt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_demosaicresult_free(n >>> 0, 1)),
  rt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Mt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Mt.unregister(this), t);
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
var Tt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_exrresult_free(n >>> 0, 1)),
  nt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Tt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Tt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_exrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.exrresult_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names_csv() {
      let t, e;
      try {
        let _ = r.exrresult_channel_names_csv(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get displayed_channels_csv() {
      let t, e;
      try {
        let _ = r.exrresult_displayed_channels_csv(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
var Et =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_exrzipplanjs_free(n >>> 0, 1)),
  _t = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Et.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Et.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_exrzipplanjs_free(t, 0);
    }
    get channel_name() {
      let t, e;
      try {
        let _ = r.exrzipplanjs_channel_name(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.exrzipplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channel_kinds() {
      let t = r.exrzipplanjs_channel_kinds(this.__wbg_ptr);
      var e = et(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names() {
      let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
      var e = Rt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get y_coordinates() {
      let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var e = Q(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get displayed_names() {
      let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var e = Rt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_compressed() {
      let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
      var e = j(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = r.exrzipplanjs_counts(this.__wbg_ptr);
      var e = et(t[0], t[1]).slice();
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
      var e = Q(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (_t.prototype[Symbol.dispose] = _t.prototype.free);
var Pt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_f32rangeresult_free(n >>> 0, 1)),
  D = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Pt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Pt.unregister(this), t);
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (D.prototype[Symbol.dispose] = D.prototype.free);
var Wt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_hdrresult_free(n >>> 0, 1)),
  st = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Wt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Wt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_hdrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.hdrresult_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    take_data_as_f32() {
      let t = r.hdrresult_take_data_as_f32(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_metadata_as_f64() {
      let t = r.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (st.prototype[Symbol.dispose] = st.prototype.free);
var It =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_hdrscanlineplanjs_free(n >>> 0, 1)),
  ot = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), It.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), It.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_hdrscanlineplanjs_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
      var e = O(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get exposure() {
      return r.demosaicresult_gain_b(this.__wbg_ptr);
    }
  };
Symbol.dispose && (ot.prototype[Symbol.dispose] = ot.prototype.free);
var Ot =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_histogramresult_free(n >>> 0, 1)),
  it = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Ot.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ot.unregister(this), t);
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
      var e = Q(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (it.prototype[Symbol.dispose] = it.prototype.free);
var Bt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_imagestats_free(n >>> 0, 1)),
  at = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Bt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Bt.unregister(this), t);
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
Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
var Lt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_jpegresult_free(n >>> 0, 1)),
  ct = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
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
      var e = j(t[0], t[1]).slice();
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
Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
var Ct =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_labelresult_free(n >>> 0, 1)),
  lt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Ct.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ct.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_labelresult_free(t, 0);
    }
    take_labels_as_i32() {
      let t = r.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw w(t[2]);
      var e = Q(t[0], t[1]).slice();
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
Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
var Nt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_lowbitpngjs_free(n >>> 0, 1)),
  dt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Nt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Nt.unregister(this), t);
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
      var e = j(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
var Dt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_niftidataset_free(n >>> 0, 1)),
  pt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Dt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_niftidataset_free(t, 0);
    }
    constructor(t) {
      let e = x(t, r.__wbindgen_malloc),
        _ = p,
        s = r.niftidataset_new(e, _);
      if (s[2]) throw w(s[1]);
      return ((this.__wbg_ptr = s[0] >>> 0), Dt.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = jt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        _ = p,
        s = r.niftidataset_decode(this.__wbg_ptr, e, _);
      if (s[2]) throw w(s[1]);
      return B.__wrap(s[0]);
    }
  };
Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
var Yt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_numpydataset_free(n >>> 0, 1)),
  gt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Yt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_numpydataset_free(t, 0);
    }
    constructor(t) {
      let e = x(t, r.__wbindgen_malloc),
        _ = p,
        s = r.numpydataset_new(e, _);
      if (s[2]) throw w(s[1]);
      return ((this.__wbg_ptr = s[0] >>> 0), Yt.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = jt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        _ = p,
        s = r.numpydataset_decode(this.__wbg_ptr, e, _);
      if (s[2]) throw w(s[1]);
      return B.__wrap(s[0]);
    }
  };
Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
var Vt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_pngresult_free(n >>> 0, 1)),
  ft = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Vt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Vt.unregister(this), t);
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
      var e = At(t[0], t[1]).slice();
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
var Xt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_pngrgba8js_free(n >>> 0, 1)),
  wt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Xt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Xt.unregister(this), t);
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
      var e = j(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var Jt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_psdcompositeplanjs_free(n >>> 0, 1)),
  ut = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Jt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Jt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get row_counts() {
      let t = r.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var e = et(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get compression() {
      return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get row_offsets() {
      let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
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
      var e = j(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get grayscale() {
      return r.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
  };
Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
var qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_rawrangeresult_free(n >>> 0, 1)),
  L = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), qt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), qt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_rawrangeresult_free(t, 0);
    }
    take_planes() {
      let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
      var e = j(t[0], t[1]).slice();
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
      var e = j(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (L.prototype[Symbol.dispose] = L.prototype.free);
var Kt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_rgbalayercompositor_free(n >>> 0, 1)),
  bt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Kt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_rgbalayercompositor_free(t, 0);
    }
    get covered_count() {
      return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    add_channels_i8(t, e, _, s, o, i, c, d, g) {
      let f = x(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    add_channels_u8(t, e, _, s, o, i, c, d, g) {
      let f = x(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    finish_isolated(t, e) {
      let _ = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
      if (_[1]) throw w(_[0]);
    }
    add_channels_f32(t, e, _, s, o, i, c, d, g) {
      let f = R(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    add_channels_f64(t, e, _, s, o, i, c, d, g) {
      let f = je(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    add_channels_i16(t, e, _, s, o, i, c, d, g) {
      let f = C(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    add_channels_i32(t, e, _, s, o, i, c, d, g) {
      let f = k(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    add_channels_u16(t, e, _, s, o, i, c, d, g) {
      let f = C(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    add_channels_u32(t, e, _, s, o, i, c, d, g) {
      let f = k(t, r.__wbindgen_malloc),
        a = p,
        l = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, f, a, e, _, s, o, i, c, d, g);
      if (l[1]) throw w(l[0]);
    }
    begin_isolated_u8(t, e, _, s, o) {
      let i = x(t, r.__wbindgen_malloc),
        c = p,
        d = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, i, c, e, _, s, o);
      if (d[1]) throw w(d[0]);
    }
    begin_isolated_f32(t, e, _, s, o, i) {
      let c = R(t, r.__wbindgen_malloc),
        d = p,
        g = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, c, d, e, _, s, o, i);
      if (g[1]) throw w(g[0]);
    }
    begin_isolated_u16(t, e, _, s, o, i) {
      let c = C(t, r.__wbindgen_malloc),
        d = p,
        g = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, c, d, e, _, s, o, i);
      if (g[1]) throw w(g[0]);
    }
    isolated_apply_hue(t, e, _, s, o) {
      let i = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, _, s, o);
      if (i[1]) throw w(i[0]);
    }
    isolated_apply_lut(t, e) {
      let _ = R(t, r.__wbindgen_malloc),
        s = p,
        o = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, _, s, e);
      if (o[1]) throw w(o[0]);
    }
    isolated_apply_direct(t, e, _) {
      let s = R(e, r.__wbindgen_malloc),
        o = p,
        i = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, s, o, _);
      if (i[1]) throw w(i[0]);
    }
    take_data_as_channels(t) {
      let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
      if (e[3]) throw w(e[2]);
      var _ = F(e[0], e[1]).slice();
      return (r.__wbindgen_free(e[0], e[1] * 4, 4), _);
    }
    take_isolated_surface() {
      let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
      if (t[3]) throw w(t[2]);
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    isolated_add_f32_surface(t, e, _, s) {
      let o = R(t, r.__wbindgen_malloc),
        i = p,
        c = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, o, i, e, _, s);
      if (c[1]) throw w(c[0]);
    }
    add_arithmetic_f32_surface(t, e, _, s) {
      let o = R(t, r.__wbindgen_malloc),
        i = p,
        c = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, o, i, e, _, s);
      if (c[1]) throw w(c[0]);
    }
    isolated_apply_alpha_mask_u8(t, e, _, s, o, i, c, d) {
      let g = x(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          g,
          f,
          e,
          _,
          s,
          o,
          i,
          c,
          d
        );
      if (a[1]) throw w(a[0]);
    }
    isolated_apply_selective_hue(t, e) {
      let _ = R(t, r.__wbindgen_malloc),
        s = p,
        o = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, _, s, e);
      if (o[1]) throw w(o[0]);
    }
    isolated_apply_alpha_mask_f32(t, e, _, s, o, i, c, d) {
      let g = R(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          g,
          f,
          e,
          _,
          s,
          o,
          i,
          c,
          d
        );
      if (a[1]) throw w(a[0]);
    }
    isolated_apply_alpha_mask_u16(t, e, _, s, o, i, c, d) {
      let g = C(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          g,
          f,
          e,
          _,
          s,
          o,
          i,
          c,
          d
        );
      if (a[1]) throw w(a[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw w(t[0]);
    }
    apply_brightness_mask_f32_surface(t, e, _, s) {
      let o = R(t, r.__wbindgen_malloc),
        i = p,
        c = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, o, i, e, _, s);
      if (c[1]) throw w(c[0]);
    }
    isolated_add_arithmetic_f32_surface(t, e, _, s) {
      let o = R(t, r.__wbindgen_malloc),
        i = p,
        c = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          o,
          i,
          e,
          _,
          s
        );
      if (c[1]) throw w(c[0]);
    }
    isolated_finish_masked_adjustment_u8(t, e, _, s, o, i, c, d) {
      let g = x(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          g,
          f,
          e,
          _,
          s,
          o,
          i,
          c,
          d
        );
      if (a[1]) throw w(a[0]);
    }
    isolated_finish_masked_adjustment_f32(t, e, _, s, o, i, c, d) {
      let g = R(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          g,
          f,
          e,
          _,
          s,
          o,
          i,
          c,
          d
        );
      if (a[1]) throw w(a[0]);
    }
    isolated_finish_masked_adjustment_u16(t, e, _, s, o, i, c, d) {
      let g = C(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          g,
          f,
          e,
          _,
          s,
          o,
          i,
          c,
          d
        );
      if (a[1]) throw w(a[0]);
    }
    constructor(t, e, _) {
      let s = r.rgbalayercompositor_new(t, e, _);
      if (s[2]) throw w(s[1]);
      return ((this.__wbg_ptr = s[0] >>> 0), Kt.register(this, this.__wbg_ptr, this), this);
    }
    add_u8(t, e, _, s, o, i, c) {
      let d = x(t, r.__wbindgen_malloc),
        g = p,
        f = r.rgbalayercompositor_add_u8(this.__wbg_ptr, d, g, e, _, s, o, i, c);
      if (f[1]) throw w(f[0]);
    }
    add_f32(t, e, _, s, o, i, c, d) {
      let g = R(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_add_f32(this.__wbg_ptr, g, f, e, _, s, o, i, c, d);
      if (a[1]) throw w(a[0]);
    }
    add_u16(t, e, _, s, o, i, c, d) {
      let g = C(t, r.__wbindgen_malloc),
        f = p,
        a = r.rgbalayercompositor_add_u16(this.__wbg_ptr, g, f, e, _, s, o, i, c, d);
      if (a[1]) throw w(a[0]);
    }
    get max_value() {
      return r.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return r.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    take_data() {
      let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
var Gt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_stabilitycurveresult_free(n >>> 0, 1)),
  ht = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Gt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_stabilitycurveresult_free(t, 0);
    }
    get object_counts() {
      let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var e = et(t[0], t[1]).slice();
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
      var e = O(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get bins() {
      let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
      var e = Q(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get values() {
      let t = r.stabilitycurveresult_values(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
Symbol.dispose && (ht.prototype[Symbol.dispose] = ht.prototype.free);
var Ht =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tifffloatstripplanjs_free(n >>> 0, 1)),
  mt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Ht.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ht.unregister(this), t);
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
      var e = j(t[0], t[1]).slice();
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
      return Z.__wrap(t);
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
      var e = O(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get height() {
      return r.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = r.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return r.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (mt.prototype[Symbol.dispose] = mt.prototype.free);
var Qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffpreviewinput_free(n >>> 0, 1)),
  Z = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Qt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Qt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffpreviewinput_free(t, 0);
    }
    get memory() {
      return r.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, e, _, s) {
      let o = k(t, r.__wbindgen_malloc),
        i = p,
        c = r.tiffpreviewinput_sample(this.__wbg_ptr, o, i, e, _, s);
      if (c[2]) throw w(c[1]);
      return Y.__wrap(c[0]);
    }
    input_ptr(t) {
      let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (e[2]) throw w(e[1]);
      return e[0] >>> 0;
    }
  };
Symbol.dispose && (Z.prototype[Symbol.dispose] = Z.prototype.free);
var Zt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffpreviewrangeresult_free(n >>> 0, 1)),
  Y = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Zt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Zt.unregister(this), t);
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (Y.prototype[Symbol.dispose] = Y.prototype.free);
var $t =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffregiondecoder_free(n >>> 0, 1)),
  yt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $t.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffregiondecoder_free(t, 0);
    }
    constructor(t) {
      let e = x(t, r.__wbindgen_malloc),
        _ = p,
        s = r.tiffregiondecoder_new(e, _);
      return ((this.__wbg_ptr = s >>> 0), $t.register(this, this.__wbg_ptr, this), this);
    }
    decode(t, e, _, s, o) {
      let i = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, _, s, o);
      if (i[2]) throw w(i[1]);
      return $.__wrap(i[0]);
    }
  };
Symbol.dispose && (yt.prototype[Symbol.dispose] = yt.prototype.free);
var te =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffregionjs_free(n >>> 0, 1)),
  $ = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), te.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), te.unregister(this), t);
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
      var e = F(t[0], t[1]).slice();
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
Symbol.dispose && ($.prototype[Symbol.dispose] = $.prototype.free);
var ee =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffresult_free(n >>> 0, 1)),
  xt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), ee.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ee.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffresult_free(t, 0);
    }
    planes_f32() {
      let t = r.tiffresult_planes_f32(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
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
        let _ = r.tiffresult_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
      var e = j(t[0], t[1]).slice();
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = j(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get timing_stats_ms() {
      return r.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = r.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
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
        let _ = r.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
        let _ = r.tiffresult_ome_xml(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
        let _ = r.tiffresult_geo_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
      var e = j(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get predictor() {
      return r.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (xt.prototype[Symbol.dispose] = xt.prototype.free);
var re =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffstripmetadatajs_free(n >>> 0, 1)),
  vt = class n {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), re.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), re.unregister(this), t);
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
        let _ = r.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
        let _ = r.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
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
        let _ = r.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get geo_json() {
      let t, e;
      try {
        let _ = r.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), y(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
  };
Symbol.dispose && (vt.prototype[Symbol.dispose] = vt.prototype.free);
var ke = new Set(['basic', 'cors', 'default']);
async function Ae(n, t) {
  if (typeof Response == 'function' && n instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(n, t);
      } catch (_) {
        if (n.ok && ke.has(n.type) && n.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            _
          );
        else throw _;
      }
    let e = await n.arrayBuffer();
    return await WebAssembly.instantiate(e, t);
  } else {
    let e = await WebAssembly.instantiate(n, t);
    return e instanceof WebAssembly.Instance ? { instance: e, module: n } : e;
  }
}
function ze() {
  let n = {};
  return (
    (n.wbg = {}),
    (n.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, e, _) {
      new Uint8Array(_.buffer, _.byteOffset, _.byteLength).set(j(t, e));
    }),
    (n.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
      return r.memory;
    }),
    (n.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
      throw new Error(y(t, e));
    }),
    (n.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
      let _, s;
      try {
        ((_ = t), (s = e), console.error(y(t, e)));
      } finally {
        r.__wbindgen_free(_, s, 1);
      }
    }),
    (n.wbg.__wbg_length_4126f257d88ef51e = function (t) {
      return t.length;
    }),
    (n.wbg.__wbg_length_58bec3c3f0487eb5 = function (t) {
      return t.length;
    }),
    (n.wbg.__wbg_length_69bca3cb64fc8748 = function (t) {
      return t.length;
    }),
    (n.wbg.__wbg_new_8a6f238a6ece86ea = function () {
      return new Error();
    }),
    (n.wbg.__wbg_now_793306c526e2e3b6 = function () {
      return Date.now();
    }),
    (n.wbg.__wbg_set_7a75d83ea249c6e0 = function (t, e, _) {
      t.set(At(e, _));
    }),
    (n.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, e, _) {
      t.set(j(e, _));
    }),
    (n.wbg.__wbg_set_eaa55bcb7597ecca = function (t, e, _) {
      t.set(F(e, _));
    }),
    (n.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
      let _ = e.stack,
        s = jt(_, r.__wbindgen_malloc, r.__wbindgen_realloc),
        o = p;
      (kt().setInt32(t + 4, o, !0), kt().setInt32(t + 0, s, !0));
    }),
    (n.wbg.__wbg_subarray_480600f3d6a9f26c = function (t, e, _) {
      return t.subarray(e >>> 0, _ >>> 0);
    }),
    (n.wbg.__wbg_subarray_b24c6237257bcd4d = function (t, e, _) {
      return t.subarray(e >>> 0, _ >>> 0);
    }),
    (n.wbg.__wbg_subarray_e9ae4d887d066081 = function (t, e, _) {
      return t.subarray(e >>> 0, _ >>> 0);
    }),
    (n.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, e) {
      return y(t, e);
    }),
    (n.wbg.__wbindgen_init_externref_table = function () {
      let t = r.__wbindgen_externrefs,
        e = t.grow(4);
      (t.set(0, void 0),
        t.set(e + 0, void 0),
        t.set(e + 1, null),
        t.set(e + 2, !0),
        t.set(e + 3, !1));
    }),
    n
  );
}
function Se(n, t) {
  return (
    (r = n.exports),
    (ue.__wbindgen_wasm_module = t),
    (I = null),
    (J = null),
    (q = null),
    (G = null),
    (X = null),
    (K = null),
    (V = null),
    r.__wbindgen_start(),
    r
  );
}
async function ue(n) {
  if (r !== void 0) return r;
  (typeof n < 'u' &&
    (Object.getPrototypeOf(n) === Object.prototype
      ? ({ module_or_path: n } = n)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    typeof n > 'u' && (n = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = ze();
  (typeof n == 'string' ||
    (typeof Request == 'function' && n instanceof Request) ||
    (typeof URL == 'function' && n instanceof URL)) &&
    (n = fetch(n));
  let { instance: e, module: _ } = await Ae(await n, t);
  return Se(e, _);
}
var be = ue;
function he(n, t, e) {
  let { x: _, y: s, width: o, height: i } = e;
  if (_ + o > t || (s + i) * t > n.length)
    throw new Error('TIFF detail crop exceeds decoded block');
  let c = n;
  if (!(n instanceof Float32Array) || o !== t || o * i !== n.length) {
    c = new Float32Array(o * i);
    for (let d = 0; d < i; d++) {
      let g = (s + d) * t + _;
      c.set(n.subarray(g, g + o), d * o);
    }
  }
  return c;
}
function zt(n, t, e, _, s, o) {
  if (o === 1) return { samples: n, transposed: !1, destinationStart: s, bandWidth: t };
  let i = n.length / (t * _),
    c = o >= 5 && o <= 8,
    d = c ? (o === 6 || o === 7 ? e - s - i : s) : o === 3 || o === 4 ? e - s - i : s,
    g = new n.constructor(n.length);
  for (let f = 0; f < i; f++) {
    let a = s + f;
    for (let l = 0; l < t; l++) {
      let b, u;
      switch (o) {
        case 2:
          ((b = t - 1 - l), (u = a));
          break;
        case 3:
          ((b = t - 1 - l), (u = e - 1 - a));
          break;
        case 4:
          ((b = l), (u = e - 1 - a));
          break;
        case 5:
          ((b = a), (u = l));
          break;
        case 6:
          ((b = e - 1 - a), (u = l));
          break;
        case 7:
          ((b = e - 1 - a), (u = t - 1 - l));
          break;
        case 8:
          ((b = a), (u = t - 1 - l));
          break;
        default:
          ((b = l), (u = a));
      }
      let h = c ? b - d : b,
        m = c ? u : u - d,
        M = (f * t + l) * _,
        U = c ? (m * i + h) * _ : (m * t + h) * _;
      for (let A = 0; A < _; A++) g[U + A] = n[M + A];
    }
  }
  return { samples: g, transposed: c, destinationStart: d, bandWidth: c ? i : t };
}
var St = null;
function Re(n, t) {
  let e = n.length / t,
    _ = new n.constructor(n.length);
  for (let s = 0; s < t; s++) {
    let o = s * e;
    for (let i = 0, c = s; i < e; i++, c += t) _[o + i] = n[c];
  }
  return _;
}
function me(n, t) {
  let e = t.outputChannels || t.channels,
    _ = [n.samples.buffer];
  if (!t.planes || e < 2 || n.transposed) return { message: n, transfer: _ };
  let s = Re(n.samples, e);
  return (_.push(s.buffer), { message: { ...n, planes: s }, transfer: _ });
}
function Ue(n) {
  if (
    !n.raw ||
    n.compression !== 1 ||
    n.predictor !== 1 ||
    !n.littleEndian ||
    n.sampleFormat !== 3 ||
    n.bitsPerSample !== 32 ||
    n.channels !== 1 ||
    n.tileWidth ||
    n.planarConfiguration !== 1 ||
    n.orientation !== 1 ||
    n.photometricInterpretation !== 1 ||
    new Uint8Array(Uint16Array.of(1).buffer)[0] !== 1
  )
    return null;
  let t = new Uint32Array(n.counts),
    e = 0;
  for (let _ = 0; _ < t.length; _++) {
    let s = Math.min(n.rowsPerStrip, n.height - (n.firstStrip + _) * n.rowsPerStrip);
    if (s <= 0 || t[_] !== s * n.width * 4) return null;
    e += t[_];
  }
  return e === n.blob.byteLength ? new Float32Array(n.blob) : null;
}
function ye(n, t, e) {
  let _ = he(t, n.width, n.crop);
  self.postMessage({ id: n.id, samples: _, ms: performance.now() - e }, [_.buffer]);
}
self.onmessage = async n => {
  let t = n.data;
  if (t?.type === 'init') {
    try {
      ((St = be({ module_or_path: t.tiffWasmModule || t.tiffWasmBuffer })),
        await St,
        self.postMessage({ type: 'ready' }));
    } catch (_) {
      self.postMessage({ type: 'ready', error: String(_?.message || _) });
    }
    return;
  }
  let e = t;
  try {
    await St;
    let _ = performance.now();
    if (e.kind === 'tiff-preview') {
      let a = ie(
          new Uint8Array(e.blob),
          new Uint32Array(e.counts),
          e.firstStrip,
          e.width,
          e.height,
          e.channels,
          e.bitsPerSample,
          e.compression,
          e.rowsPerStrip,
          e.predictor,
          e.sampleFormat,
          e.littleEndian,
          e.planarConfiguration || 1,
          e.orientation || 1,
          e.tileWidth || 0,
          e.tileLength || 0,
          e.blocksAcross || 1,
          e.lercAdditionalCompression || 0,
          e.photometricInterpretation || 1,
          e.reduction
        ),
        l = a.min,
        b = a.max,
        u = a.take_data();
      (a.free(),
        self.postMessage({ id: e.id, samples: u, min: l, max: b, ms: performance.now() - _ }, [
          u.buffer,
        ]));
      return;
    }
    if (e.kind === 'czi-tile') {
      let a = we(
          new Uint8Array(e.directory),
          e.optionsJson,
          new Uint8Array(e.blob),
          Uint32Array.of(0)
        ),
        l = a.width,
        b = a.height,
        u = a.channels,
        h = a.take_data_as_f32();
      (a.free(),
        self.postMessage(
          { id: e.id, samples: h, width: l, height: b, channels: u, ms: performance.now() - _ },
          [h.buffer]
        ));
      return;
    }
    if (e.kind === 'hdr-rows') {
      let a = new Uint8Array(e.blob),
        l = e.packed ? pe(a, e.width, e.rows) : null;
      try {
        let b = l ? l.take_data() : de(a, e.width, e.rows);
        self.postMessage(
          { id: e.id, samples: b, min: l?.min, max: l?.max, ms: performance.now() - _ },
          [b.buffer]
        );
      } finally {
        l?.free();
      }
      return;
    }
    if (e.kind === 'psd-rows') {
      let a = le(
        new Uint8Array(e.blob),
        new Uint32Array(e.counts),
        e.width,
        e.rows,
        new Uint8Array(e.targets),
        e.compression,
        e.globalAlpha,
        e.grayscale
      );
      self.postMessage({ id: e.id, rgba: a, ms: performance.now() - _ }, [a.buffer]);
      return;
    }
    if (e.kind === 'exr-zip' && e.selection) {
      let a = ae(
          new Uint8Array(e.blob),
          new Uint32Array(e.counts),
          new Uint32Array(e.rows),
          e.width,
          new Uint32Array(e.kinds),
          new Int32Array(e.selection)
        ),
        l = a.min,
        b = a.max,
        u = a.take_data();
      (a.free(),
        self.postMessage({ id: e.id, samples: u, min: l, max: b, ms: performance.now() - _ }, [
          u.buffer,
        ]));
      return;
    }
    if (e.kind === 'exr-zip') {
      let a = ce(
          new Uint8Array(e.blob),
          new Uint32Array(e.counts),
          new Uint32Array(e.rows),
          e.width
        ),
        l = a.min,
        b = a.max,
        u = a.take_data();
      a.free();
      let h = new Float32Array(u.buffer, u.byteOffset, u.byteLength / 4);
      self.postMessage({ id: e.id, samples: h, min: l, max: b, ms: performance.now() - _ }, [
        u.buffer,
      ]);
      return;
    }
    let s = Ue(e);
    if (s && e.crop) return ye(e, s, _);
    if (e.raw && !s) {
      let a = e.outputChannels || e.channels,
        l = !!e.planes && a > 1 && (e.orientation || 1) === 1,
        b = fe(
          new Uint8Array(e.blob),
          new Uint32Array(e.counts),
          e.firstStrip,
          e.width,
          e.height,
          e.channels,
          e.bitsPerSample,
          e.compression,
          e.rowsPerStrip,
          e.predictor,
          e.sampleFormat,
          e.littleEndian,
          e.planarConfiguration || 1,
          e.orientation || 1,
          e.tileWidth || 0,
          e.tileLength || 0,
          e.blocksAcross || 1,
          e.lercAdditionalCompression || 0,
          e.photometricInterpretation || 1,
          l ? a : 0
        ),
        u = b.has_range,
        h = b.min,
        m = b.max,
        M = b.take_data(),
        U = l ? b.take_planes() : null;
      b.free();
      let A = v =>
          e.bitsPerSample === 8
            ? v
            : e.sampleFormat === 3
              ? new Float32Array(v.buffer, v.byteOffset, v.byteLength / 4)
              : new Uint16Array(v.buffer, v.byteOffset, v.byteLength / 2),
        z = A(M);
      if (e.crop) return ye(e, z, _);
      if (!u) {
        ((h = 1 / 0), (m = -1 / 0));
        let v = !1;
        for (let W = 0; W < z.length; W++) {
          let S = z[W];
          (S < h && (h = S), S > m && (m = S), S !== S && (v = !0));
        }
        if (v || !Number.isFinite(h) || !Number.isFinite(m)) {
          ((h = 1 / 0), (m = -1 / 0));
          for (let W = 0; W < z.length; W++) {
            let S = z[W];
            Number.isFinite(S) && (S < h && (h = S), S > m && (m = S));
          }
        }
      }
      let T = zt(
          z,
          e.width,
          e.height,
          e.outputChannels || e.channels,
          e.firstStrip * e.rowsPerStrip,
          e.orientation || 1
        ),
        { message: P, transfer: E } = U
          ? { message: { ...T, planes: A(U) }, transfer: [T.samples.buffer, U.buffer] }
          : me(T, e);
      self.postMessage({ id: e.id, ...P, min: h, max: m, ms: performance.now() - _ }, E);
      return;
    }
    let o,
      i = 1 / 0,
      c = -1 / 0;
    if (s) {
      o = s;
      for (let a = 0; a < o.length; a++) {
        let l = o[a];
        (l < i && l !== -1 / 0 && (i = l), l > c && l !== 1 / 0 && (c = l));
      }
    } else {
      let a = ge(
        new Uint8Array(e.blob),
        new Uint32Array(e.counts),
        e.firstStrip,
        e.width,
        e.height,
        e.channels,
        e.bitsPerSample,
        e.compression,
        e.rowsPerStrip,
        e.predictor,
        e.sampleFormat,
        e.littleEndian,
        e.planarConfiguration || 1,
        e.orientation || 1,
        e.tileWidth || 0,
        e.tileLength || 0,
        e.blocksAcross || 1,
        e.lercAdditionalCompression || 0,
        e.photometricInterpretation || 1
      );
      try {
        ((i = a.min), (c = a.max), (o = a.take_data()));
      } finally {
        a.free();
      }
    }
    let d = zt(
        o,
        e.width,
        e.height,
        e.outputChannels || e.channels,
        e.firstStrip * e.rowsPerStrip,
        e.orientation || 1
      ),
      { message: g, transfer: f } = me(d, e);
    self.postMessage({ id: e.id, ...g, min: i, max: c, ms: performance.now() - _ }, f);
  } catch (_) {
    self.postMessage({ id: e.id, error: String(_?.message || _) });
  }
};
