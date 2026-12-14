var r,
  O = null;
function S() {
  return ((O === null || O.byteLength === 0) && (O = new Uint8Array(r.memory.buffer)), O);
}
function h(_, t) {
  return ((_ = _ >>> 0), S().subarray(_ / 1, _ / 1 + t));
}
var B = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
B.decode();
var ie = 2146435072,
  gt = 0;
function ae(_, t) {
  return (
    (gt += t),
    gt >= ie &&
      ((B = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), B.decode(), (gt = t)),
    B.decode(S().subarray(_, _ + t))
  );
}
function b(_, t) {
  return ((_ = _ >>> 0), ae(_, t));
}
var W = null;
function ee() {
  return ((W === null || W.byteLength === 0) && (W = new Uint16Array(r.memory.buffer)), W);
}
function bt(_, t) {
  return ((_ = _ >>> 0), ee().subarray(_ / 2, _ / 2 + t));
}
var M = null;
function re() {
  return ((M === null || M.byteLength === 0) && (M = new Float32Array(r.memory.buffer)), M);
}
function y(_, t) {
  return ((_ = _ >>> 0), re().subarray(_ / 4, _ / 4 + t));
}
var l = 0,
  C = new TextEncoder();
'encodeInto' in C ||
  (C.encodeInto = function (_, t) {
    let e = C.encode(_);
    return (t.set(e), { read: _.length, written: e.length });
  });
function pt(_, t, e) {
  if (e === void 0) {
    let a = C.encode(_),
      d = t(a.length, 1) >>> 0;
    return (
      S()
        .subarray(d, d + a.length)
        .set(a),
      (l = a.length),
      d
    );
  }
  let n = _.length,
    s = t(n, 1) >>> 0,
    i = S(),
    o = 0;
  for (; o < n; o++) {
    let a = _.charCodeAt(o);
    if (a > 127) break;
    i[s + o] = a;
  }
  if (o !== n) {
    (o !== 0 && (_ = _.slice(o)), (s = e(s, n, (n = o + _.length * 3), 1) >>> 0));
    let a = S().subarray(s + o, s + n),
      d = C.encodeInto(_, a);
    ((o += d.written), (s = e(s, n, o, 1) >>> 0));
  }
  return ((l = o), s);
}
var k = null;
function ft() {
  return (
    (k === null ||
      k.buffer.detached === !0 ||
      (k.buffer.detached === void 0 && k.buffer !== r.memory.buffer)) &&
      (k = new DataView(r.memory.buffer)),
    k
  );
}
function m(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (re().set(_, e / 4), (l = _.length), e);
}
var E = null;
function _e() {
  return ((E === null || E.byteLength === 0) && (E = new Float64Array(r.memory.buffer)), E);
}
function F(_, t) {
  return ((_ = _ >>> 0), _e().subarray(_ / 8, _ / 8 + t));
}
function R(_, t) {
  let e = t(_.length * 2, 2) >>> 0;
  return (ee().set(_, e / 2), (l = _.length), e);
}
function c(_) {
  let t = r.__wbindgen_externrefs.get(_);
  return (r.__externref_table_dealloc(_), t);
}
function u(_, t) {
  let e = t(_.length * 1, 1) >>> 0;
  return (S().set(_, e / 1), (l = _.length), e);
}
var T = null;
function ne() {
  return ((T === null || T.byteLength === 0) && (T = new Uint32Array(r.memory.buffer)), T);
}
function wt(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (ne().set(_, e / 4), (l = _.length), e);
}
function ut(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = l,
    n = r.decode_tiff_fast(t, e);
  if (n[2]) throw c(n[1]);
  return j.__wrap(n[0]);
}
function ht(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = l,
    s = r.decode_tiff_page_fast(e, n, t);
  if (s[2]) throw c(s[1]);
  return j.__wrap(s[0]);
}
function yt(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = l,
    n = r.decode_jpegxr_fast(t, e);
  if (n[2]) throw c(n[1]);
  return x.__wrap(n[0]);
}
function mt(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = l,
    n = r.decode_jpeg2000_fast(t, e);
  if (n[2]) throw c(n[1]);
  return x.__wrap(n[0]);
}
function xt(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = l,
    s = r.decode_dicom_fast(e, n, t);
  if (s[2]) throw c(s[1]);
  return x.__wrap(s[0]);
}
function vt(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = l,
    s = pt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
    i = l,
    o = r.decode_czi_fast(e, n, s, i);
  if (o[2]) throw c(o[1]);
  return x.__wrap(o[0]);
}
function ce(_, t) {
  let e = t(_.length * 8, 8) >>> 0;
  return (_e().set(_, e / 8), (l = _.length), e);
}
function jt(_, t) {
  let e = u(_, r.__wbindgen_malloc),
    n = l,
    s = r.decode_tiff_page(e, n, t);
  if (s[2]) throw c(s[1]);
  return j.__wrap(s[0]);
}
function zt(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = l,
    n = r.decode_tiff(t, e);
  if (n[2]) throw c(n[1]);
  return j.__wrap(n[0]);
}
function kt(_) {
  let t = u(_, r.__wbindgen_malloc),
    e = l,
    n = r.tiff_page_count(t, e);
  if (n[2]) throw c(n[1]);
  return n[0] >>> 0;
}
function N(_, t) {
  return ((_ = _ >>> 0), ne().subarray(_ / 4, _ / 4 + t));
}
var U = null;
function le() {
  return ((U === null || U.byteLength === 0) && (U = new Int32Array(r.memory.buffer)), U);
}
function P(_, t) {
  return ((_ = _ >>> 0), le().subarray(_ / 4, _ / 4 + t));
}
function Rt(_, t) {
  _ = _ >>> 0;
  let e = ft(),
    n = [];
  for (let s = _; s < _ + 4 * t; s += 4) n.push(r.__wbindgen_externrefs.get(e.getUint32(s, !0)));
  return (r.__externref_drop_slice(_, t), n);
}
var St =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_decodedarray_free(_ >>> 0, 1)),
  x = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), St.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), St.unregister(this), t);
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
      if (t[3]) throw c(t[2]);
      var e = h(t[0], t[1]).slice();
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
      if (t[3]) throw c(t[2]);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u16() {
      let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
      if (t[3]) throw c(t[2]);
      var e = bt(t[0], t[1]).slice();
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
      if (e[1]) throw c(e[0]);
    }
    copy_data_as_f32_into(t) {
      let e = r.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
      if (e[1]) throw c(e[0]);
    }
    copy_data_as_u16_into(t) {
      let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
      if (e[1]) throw c(e[0]);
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
var At =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_demosaicresult_free(_ >>> 0, 1)),
  X = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), At.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), At.unregister(this), t);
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
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (X.prototype[Symbol.dispose] = X.prototype.free);
var Ot =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrresult_free(_ >>> 0, 1)),
  q = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Ot.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ot.unregister(this), t);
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
      var e = y(t[0], t[1]).slice();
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
Symbol.dispose && (q.prototype[Symbol.dispose] = q.prototype.free);
var Wt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrzipplanjs_free(_ >>> 0, 1)),
  Y = class _ {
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
      var e = N(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_names() {
      let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
      var e = Rt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get y_coordinates() {
      let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var e = P(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get displayed_names() {
      let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var e = Rt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_compressed() {
      let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
      var e = h(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = r.exrzipplanjs_counts(this.__wbg_ptr);
      var e = N(t[0], t[1]).slice();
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
      var e = P(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (Y.prototype[Symbol.dispose] = Y.prototype.free);
var Mt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_f32rangeresult_free(_ >>> 0, 1)),
  $ = class _ {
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
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && ($.prototype[Symbol.dispose] = $.prototype.free);
var Et =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrresult_free(_ >>> 0, 1)),
  H = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Et.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Et.unregister(this), t);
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
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_metadata_as_f64() {
      let t = r.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (H.prototype[Symbol.dispose] = H.prototype.free);
var Tt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrscanlineplanjs_free(_ >>> 0, 1)),
  J = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Tt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Tt.unregister(this), t);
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get exposure() {
      return r.demosaicresult_gain_b(this.__wbg_ptr);
    }
  };
Symbol.dispose && (J.prototype[Symbol.dispose] = J.prototype.free);
var Ut =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_histogramresult_free(_ >>> 0, 1)),
  G = class _ {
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
      var e = P(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (G.prototype[Symbol.dispose] = G.prototype.free);
var Ct =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_imagestats_free(_ >>> 0, 1)),
  K = class _ {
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
Symbol.dispose && (K.prototype[Symbol.dispose] = K.prototype.free);
var Pt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_jpegresult_free(_ >>> 0, 1)),
  Q = class _ {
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
      r.__wbg_jpegresult_free(t, 0);
    }
    take_data_as_u8() {
      let t = r.jpegresult_take_data_as_u8(this.__wbg_ptr);
      var e = h(t[0], t[1]).slice();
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
Symbol.dispose && (Q.prototype[Symbol.dispose] = Q.prototype.free);
var Dt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_labelresult_free(_ >>> 0, 1)),
  Z = class _ {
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
      r.__wbg_labelresult_free(t, 0);
    }
    take_labels_as_i32() {
      let t = r.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw c(t[2]);
      var e = P(t[0], t[1]).slice();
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
Symbol.dispose && (Z.prototype[Symbol.dispose] = Z.prototype.free);
var It =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_lowbitpngjs_free(_ >>> 0, 1)),
  tt = class _ {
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
      var e = h(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (tt.prototype[Symbol.dispose] = tt.prototype.free);
var Lt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_niftidataset_free(_ >>> 0, 1)),
  et = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Lt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_niftidataset_free(t, 0);
    }
    constructor(t) {
      let e = u(t, r.__wbindgen_malloc),
        n = l,
        s = r.niftidataset_new(e, n);
      if (s[2]) throw c(s[1]);
      return ((this.__wbg_ptr = s[0] >>> 0), Lt.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = pt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        n = l,
        s = r.niftidataset_decode(this.__wbg_ptr, e, n);
      if (s[2]) throw c(s[1]);
      return x.__wrap(s[0]);
    }
  };
Symbol.dispose && (et.prototype[Symbol.dispose] = et.prototype.free);
var Vt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_numpydataset_free(_ >>> 0, 1)),
  rt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Vt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_numpydataset_free(t, 0);
    }
    constructor(t) {
      let e = u(t, r.__wbindgen_malloc),
        n = l,
        s = r.numpydataset_new(e, n);
      if (s[2]) throw c(s[1]);
      return ((this.__wbg_ptr = s[0] >>> 0), Vt.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let e = pt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        n = l,
        s = r.numpydataset_decode(this.__wbg_ptr, e, n);
      if (s[2]) throw c(s[1]);
      return x.__wrap(s[0]);
    }
  };
Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
var Bt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngresult_free(_ >>> 0, 1)),
  _t = class _ {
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
      var e = bt(t[0], t[1]).slice();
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
Symbol.dispose && (_t.prototype[Symbol.dispose] = _t.prototype.free);
var Nt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngrgba8js_free(_ >>> 0, 1)),
  nt = class _ {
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
      var e = h(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
var Xt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_psdcompositeplanjs_free(_ >>> 0, 1)),
  st = class _ {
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
      r.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get row_counts() {
      let t = r.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var e = N(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get compression() {
      return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get row_offsets() {
      let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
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
      var e = h(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get grayscale() {
      return r.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
  };
Symbol.dispose && (st.prototype[Symbol.dispose] = st.prototype.free);
var qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rawrangeresult_free(_ >>> 0, 1)),
  ot = class _ {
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
      r.__wbg_rawrangeresult_free(t, 0);
    }
    take_planes() {
      let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
      var e = h(t[0], t[1]).slice();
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
      var e = h(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
Symbol.dispose && (ot.prototype[Symbol.dispose] = ot.prototype.free);
var Yt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rgbalayercompositor_free(_ >>> 0, 1)),
  it = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Yt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_rgbalayercompositor_free(t, 0);
    }
    get covered_count() {
      return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    add_channels_i8(t, e, n, s, i, o, a, d, p) {
      let f = u(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    add_channels_u8(t, e, n, s, i, o, a, d, p) {
      let f = u(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    finish_isolated(t, e) {
      let n = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
      if (n[1]) throw c(n[0]);
    }
    add_channels_f32(t, e, n, s, i, o, a, d, p) {
      let f = m(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    add_channels_f64(t, e, n, s, i, o, a, d, p) {
      let f = ce(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    add_channels_i16(t, e, n, s, i, o, a, d, p) {
      let f = R(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    add_channels_i32(t, e, n, s, i, o, a, d, p) {
      let f = wt(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    add_channels_u16(t, e, n, s, i, o, a, d, p) {
      let f = R(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    add_channels_u32(t, e, n, s, i, o, a, d, p) {
      let f = wt(t, r.__wbindgen_malloc),
        g = l,
        w = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, f, g, e, n, s, i, o, a, d, p);
      if (w[1]) throw c(w[0]);
    }
    begin_isolated_u8(t, e, n, s, i) {
      let o = u(t, r.__wbindgen_malloc),
        a = l,
        d = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, o, a, e, n, s, i);
      if (d[1]) throw c(d[0]);
    }
    begin_isolated_f32(t, e, n, s, i, o) {
      let a = m(t, r.__wbindgen_malloc),
        d = l,
        p = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, a, d, e, n, s, i, o);
      if (p[1]) throw c(p[0]);
    }
    begin_isolated_u16(t, e, n, s, i, o) {
      let a = R(t, r.__wbindgen_malloc),
        d = l,
        p = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, a, d, e, n, s, i, o);
      if (p[1]) throw c(p[0]);
    }
    isolated_apply_hue(t, e, n, s, i) {
      let o = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, s, i);
      if (o[1]) throw c(o[0]);
    }
    isolated_apply_lut(t, e) {
      let n = m(t, r.__wbindgen_malloc),
        s = l,
        i = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, n, s, e);
      if (i[1]) throw c(i[0]);
    }
    isolated_apply_direct(t, e, n) {
      let s = m(e, r.__wbindgen_malloc),
        i = l,
        o = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, s, i, n);
      if (o[1]) throw c(o[0]);
    }
    take_data_as_channels(t) {
      let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
      if (e[3]) throw c(e[2]);
      var n = y(e[0], e[1]).slice();
      return (r.__wbindgen_free(e[0], e[1] * 4, 4), n);
    }
    take_isolated_surface() {
      let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
      if (t[3]) throw c(t[2]);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    isolated_add_f32_surface(t, e, n, s) {
      let i = m(t, r.__wbindgen_malloc),
        o = l,
        a = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, i, o, e, n, s);
      if (a[1]) throw c(a[0]);
    }
    add_arithmetic_f32_surface(t, e, n, s) {
      let i = m(t, r.__wbindgen_malloc),
        o = l,
        a = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, i, o, e, n, s);
      if (a[1]) throw c(a[0]);
    }
    isolated_apply_alpha_mask_u8(t, e, n, s, i, o, a, d) {
      let p = u(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          p,
          f,
          e,
          n,
          s,
          i,
          o,
          a,
          d
        );
      if (g[1]) throw c(g[0]);
    }
    isolated_apply_selective_hue(t, e) {
      let n = m(t, r.__wbindgen_malloc),
        s = l,
        i = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, n, s, e);
      if (i[1]) throw c(i[0]);
    }
    isolated_apply_alpha_mask_f32(t, e, n, s, i, o, a, d) {
      let p = m(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          p,
          f,
          e,
          n,
          s,
          i,
          o,
          a,
          d
        );
      if (g[1]) throw c(g[0]);
    }
    isolated_apply_alpha_mask_u16(t, e, n, s, i, o, a, d) {
      let p = R(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          p,
          f,
          e,
          n,
          s,
          i,
          o,
          a,
          d
        );
      if (g[1]) throw c(g[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw c(t[0]);
    }
    apply_brightness_mask_f32_surface(t, e, n, s) {
      let i = m(t, r.__wbindgen_malloc),
        o = l,
        a = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, i, o, e, n, s);
      if (a[1]) throw c(a[0]);
    }
    isolated_add_arithmetic_f32_surface(t, e, n, s) {
      let i = m(t, r.__wbindgen_malloc),
        o = l,
        a = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          i,
          o,
          e,
          n,
          s
        );
      if (a[1]) throw c(a[0]);
    }
    isolated_finish_masked_adjustment_u8(t, e, n, s, i, o, a, d) {
      let p = u(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          p,
          f,
          e,
          n,
          s,
          i,
          o,
          a,
          d
        );
      if (g[1]) throw c(g[0]);
    }
    isolated_finish_masked_adjustment_f32(t, e, n, s, i, o, a, d) {
      let p = m(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          p,
          f,
          e,
          n,
          s,
          i,
          o,
          a,
          d
        );
      if (g[1]) throw c(g[0]);
    }
    isolated_finish_masked_adjustment_u16(t, e, n, s, i, o, a, d) {
      let p = R(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          p,
          f,
          e,
          n,
          s,
          i,
          o,
          a,
          d
        );
      if (g[1]) throw c(g[0]);
    }
    constructor(t, e, n) {
      let s = r.rgbalayercompositor_new(t, e, n);
      if (s[2]) throw c(s[1]);
      return ((this.__wbg_ptr = s[0] >>> 0), Yt.register(this, this.__wbg_ptr, this), this);
    }
    add_u8(t, e, n, s, i, o, a) {
      let d = u(t, r.__wbindgen_malloc),
        p = l,
        f = r.rgbalayercompositor_add_u8(this.__wbg_ptr, d, p, e, n, s, i, o, a);
      if (f[1]) throw c(f[0]);
    }
    add_f32(t, e, n, s, i, o, a, d) {
      let p = m(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_add_f32(this.__wbg_ptr, p, f, e, n, s, i, o, a, d);
      if (g[1]) throw c(g[0]);
    }
    add_u16(t, e, n, s, i, o, a, d) {
      let p = R(t, r.__wbindgen_malloc),
        f = l,
        g = r.rgbalayercompositor_add_u16(this.__wbg_ptr, p, f, e, n, s, i, o, a, d);
      if (g[1]) throw c(g[0]);
    }
    get max_value() {
      return r.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return r.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    take_data() {
      let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (it.prototype[Symbol.dispose] = it.prototype.free);
var $t =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_stabilitycurveresult_free(_ >>> 0, 1)),
  at = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), $t.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $t.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_stabilitycurveresult_free(t, 0);
    }
    get object_counts() {
      let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var e = N(t[0], t[1]).slice();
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get bins() {
      let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
      var e = P(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get values() {
      let t = r.stabilitycurveresult_values(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
var Ht =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tifffloatstripplanjs_free(_ >>> 0, 1)),
  ct = class _ {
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
      var e = h(t[0], t[1]).slice();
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
      return D.__wrap(t);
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
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get height() {
      return r.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = r.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var e = F(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get channels() {
      return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return r.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
var Jt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewinput_free(_ >>> 0, 1)),
  D = class _ {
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
      r.__wbg_tiffpreviewinput_free(t, 0);
    }
    get memory() {
      return r.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, e, n, s) {
      let i = wt(t, r.__wbindgen_malloc),
        o = l,
        a = r.tiffpreviewinput_sample(this.__wbg_ptr, i, o, e, n, s);
      if (a[2]) throw c(a[1]);
      return I.__wrap(a[0]);
    }
    input_ptr(t) {
      let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (e[2]) throw c(e[1]);
      return e[0] >>> 0;
    }
  };
Symbol.dispose && (D.prototype[Symbol.dispose] = D.prototype.free);
var Gt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewrangeresult_free(_ >>> 0, 1)),
  I = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Gt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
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
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
Symbol.dispose && (I.prototype[Symbol.dispose] = I.prototype.free);
var Kt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregiondecoder_free(_ >>> 0, 1)),
  lt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Kt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffregiondecoder_free(t, 0);
    }
    constructor(t) {
      let e = u(t, r.__wbindgen_malloc),
        n = l,
        s = r.tiffregiondecoder_new(e, n);
      return ((this.__wbg_ptr = s >>> 0), Kt.register(this, this.__wbg_ptr, this), this);
    }
    decode(t, e, n, s, i) {
      let o = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, s, i);
      if (o[2]) throw c(o[1]);
      return L.__wrap(o[0]);
    }
  };
Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
var Qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregionjs_free(_ >>> 0, 1)),
  L = class _ {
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
      var e = y(t[0], t[1]).slice();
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
Symbol.dispose && (L.prototype[Symbol.dispose] = L.prototype.free);
var Zt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffresult_free(_ >>> 0, 1)),
  j = class _ {
    static __wrap(t) {
      t = t >>> 0;
      let e = Object.create(_.prototype);
      return ((e.__wbg_ptr = t), Zt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Zt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffresult_free(t, 0);
    }
    planes_f32() {
      let t = r.tiffresult_planes_f32(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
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
      var e = h(t[0], t[1]).slice();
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
      var e = y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = h(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get timing_stats_ms() {
      return r.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = r.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = y(t[0], t[1]).slice();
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
      var e = h(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get predictor() {
      return r.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (j.prototype[Symbol.dispose] = j.prototype.free);
var te =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffstripmetadatajs_free(_ >>> 0, 1)),
  dt = class _ {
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
Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
var de = new Set(['basic', 'cors', 'default']);
async function pe(_, t) {
  if (typeof Response == 'function' && _ instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(_, t);
      } catch (n) {
        if (_.ok && de.has(_.type) && _.headers.get('Content-Type') !== 'application/wasm')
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
function ge() {
  let _ = {};
  return (
    (_.wbg = {}),
    (_.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, e, n) {
      new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(h(t, e));
    }),
    (_.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
      return r.memory;
    }),
    (_.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
      throw new Error(b(t, e));
    }),
    (_.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
      let n, s;
      try {
        ((n = t), (s = e), console.error(b(t, e)));
      } finally {
        r.__wbindgen_free(n, s, 1);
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
      t.set(bt(e, n));
    }),
    (_.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, e, n) {
      t.set(h(e, n));
    }),
    (_.wbg.__wbg_set_eaa55bcb7597ecca = function (t, e, n) {
      t.set(y(e, n));
    }),
    (_.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
      let n = e.stack,
        s = pt(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
        i = l;
      (ft().setInt32(t + 4, i, !0), ft().setInt32(t + 0, s, !0));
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
function fe(_, t) {
  return (
    (r = _.exports),
    (se.__wbindgen_wasm_module = t),
    (k = null),
    (M = null),
    (E = null),
    (U = null),
    (W = null),
    (T = null),
    (O = null),
    r.__wbindgen_start(),
    r
  );
}
async function se(_) {
  if (r !== void 0) return r;
  (typeof _ < 'u' &&
    (Object.getPrototypeOf(_) === Object.prototype
      ? ({ module_or_path: _ } = _)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    typeof _ > 'u' && (_ = new URL('wasm/codec-wasm.wasm', import.meta.url)));
  let t = ge();
  (typeof _ == 'string' ||
    (typeof Request == 'function' && _ instanceof Request) ||
    (typeof URL == 'function' && _ instanceof URL)) &&
    (_ = fetch(_));
  let { instance: e, module: n } = await pe(await _, t);
  return fe(e, n);
}
var Ft = se;
var we = /\[external-codec:([^\]]+)\]/;
function ye(_) {
  let t = _ instanceof Error ? _.message : String(_ ?? '');
  return we.exec(t)?.[1] ?? null;
}
var z = null,
  v = null,
  V = null,
  A = null;
function be() {
  return [
    globalThis.__tiffVisualizerVendorAssets?.codecWasm,
    new URL('./wasm/codec-wasm.wasm', import.meta.url).href,
    new URL('../wasm/codec-wasm.wasm', import.meta.url).href,
  ].filter(_ => typeof _ == 'string' && _.length > 0);
}
async function oe() {
  return (
    V ||
    A ||
    ((A = (async () => {
      let _ = null;
      for (let e of be())
        try {
          let n = await fetch(e);
          if (!n.ok) throw new Error(`HTTP ${n.status}`);
          return ((V = await WebAssembly.compile(await n.arrayBuffer())), V);
        } catch (n) {
          _ = n;
        }
      let t = _ instanceof Error ? _.message : String(_);
      throw new Error(`Unable to load the extended codec decoder (${t})`);
    })().catch(_ => {
      throw ((A = null), _);
    })),
    A)
  );
}
async function me() {
  if (z) return z;
  if (v) return v;
  v = (async () => (
    await Ft({ module_or_path: await oe() }),
    (z = {
      decode_tiff: zt,
      decode_tiff_fast: ut,
      decode_tiff_page: jt,
      decode_tiff_page_fast: ht,
      tiff_page_count: kt,
      decode_dicom_fast: xt,
      decode_czi_fast: vt,
      decode_jpegxr_fast: yt,
      decode_jpeg2000_fast: mt,
    }),
    z
  ))();
  try {
    return await v;
  } catch (_) {
    throw ((v = null), _);
  }
}
async function xe() {
  return oe();
}
async function ve(_) {
  return (
    (V = _),
    (A = Promise.resolve(_)),
    z ||
      (v ||
        (v = (async () => (
          await Ft({ module_or_path: _ }),
          (z = {
            decode_tiff: zt,
            decode_tiff_fast: ut,
            decode_tiff_page: jt,
            decode_tiff_page_fast: ht,
            tiff_page_count: kt,
            decode_dicom_fast: xt,
            decode_czi_fast: vt,
            decode_jpegxr_fast: yt,
            decode_jpeg2000_fast: mt,
          }),
          z
        ))().catch(t => {
          throw ((v = null), t);
        })),
      v)
  );
}
export { ye as a, be as b, me as c, xe as d, ve as e };
