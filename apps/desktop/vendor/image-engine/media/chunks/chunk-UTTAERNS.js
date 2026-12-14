var A = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Lt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Lt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_decodedarray_free(t, 0);
  }
  get bits_per_sample() {
    return r.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get can_reuse_source() {
    return r.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
  }
  get channels() {
    return r.decodedarray_channels(this.__wbg_ptr) >>> 0;
  }
  copy_data_as_f32_into(t) {
    let e = r.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
    if (e[1]) throw c(e[0]);
  }
  copy_data_as_u16_into(t) {
    let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
    if (e[1]) throw c(e[0]);
  }
  copy_data_as_u8_into(t) {
    let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
    if (e[1]) throw c(e[0]);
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
  discard_data() {
    r.decodedarray_discard_data(this.__wbg_ptr);
  }
  get format_label() {
    let t, e;
    try {
      let n = r.decodedarray_format_label(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get height() {
    return r.decodedarray_height(this.__wbg_ptr) >>> 0;
  }
  get metadata_json() {
    let t, e;
    try {
      let n = r.decodedarray_metadata_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get non_finite_count() {
    return r.decodedarray_non_finite_count(this.__wbg_ptr);
  }
  get sample_format() {
    return r.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return r.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get source_data_offset() {
    return r.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
  }
  get source_numeric_type() {
    let t, e;
    try {
      let n = r.decodedarray_source_numeric_type(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  take_data_as_f32() {
    let t = r.decodedarray_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw c(t[2]);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u16() {
    let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (t[3]) throw c(t[2]);
    var e = Ct(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  take_data_as_u8() {
    let t = r.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (t[3]) throw c(t[2]);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get type_max() {
    return r.decodedarray_type_max(this.__wbg_ptr);
  }
  get type_min() {
    return r.decodedarray_type_min(this.__wbg_ptr);
  }
  get valid_count() {
    return r.decodedarray_valid_count(this.__wbg_ptr);
  }
  get width() {
    return r.decodedarray_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (A.prototype[Symbol.dispose] = A.prototype.free);
var Z = class _ {
  static __wrap(t) {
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
  get channels() {
    return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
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
  take_data() {
    let t = r.demosaicresult_take_data(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Z.prototype[Symbol.dispose] = Z.prototype.free);
var tt = class _ {
  static __wrap(t) {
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
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names_csv() {
    let t, e;
    try {
      let n = r.exrresult_channel_names_csv(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channels() {
    return r.exrresult_channels(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return r.exrresult_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return r.exrresult_data_min(this.__wbg_ptr);
  }
  get data_type() {
    return r.exrresult_data_type(this.__wbg_ptr) >>> 0;
  }
  get displayed_channels_csv() {
    let t, e;
    try {
      let n = r.exrresult_displayed_channels_csv(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get format() {
    return r.exrresult_format(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return r.exrresult_height(this.__wbg_ptr) >>> 0;
  }
  get memory() {
    return r.exrresult_memory(this.__wbg_ptr);
  }
  pack_pixels(t, e) {
    let n = r.exrresult_pack_pixels(this.__wbg_ptr, t, e);
    if (n[2]) throw c(n[1]);
    return n[0] >>> 0;
  }
  get planar() {
    return r.exrresult_planar(this.__wbg_ptr) !== 0;
  }
  take_data_as_f32() {
    let t = r.exrresult_take_data_as_f32(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get timing_pack_ms() {
    return r.exrresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_read_ms() {
    return r.exrresult_timing_read_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return r.exrresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return r.exrresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (tt.prototype[Symbol.dispose] = tt.prototype.free);
var et = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Vt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Vt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_exrzipplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = r.exrzipplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_kinds() {
    let t = r.exrzipplanjs_channel_kinds(this.__wbg_ptr);
    var e = q(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get channel_name() {
    let t, e;
    try {
      let n = r.exrzipplanjs_channel_name(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names() {
    let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
    var e = ge(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get counts() {
    let t = r.exrzipplanjs_counts(this.__wbg_ptr);
    var e = q(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get data_y() {
    return r.exrzipplanjs_data_y(this.__wbg_ptr);
  }
  get displayed_names() {
    let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var e = ge(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get height() {
    return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = r.exrzipplanjs_offsets(this.__wbg_ptr);
    var e = q(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get selection() {
    let t = r.exrzipplanjs_selection(this.__wbg_ptr);
    var e = G(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_compressed() {
    let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
  }
  get y_coordinates() {
    let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var e = G(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (et.prototype[Symbol.dispose] = et.prototype.free);
var rt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Bt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Bt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_f32rangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw c(e[1]);
    return e[0] >>> 0;
  }
  get max() {
    return r.f32rangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return r.f32rangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = r.f32rangeresult_take_data(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
var _t = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), $t.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), $t.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_hdrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = r.hdrresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channels() {
    return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = r.hdrresult_take_data_as_f32(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_metadata_as_f64() {
    let t = r.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (_t.prototype[Symbol.dispose] = _t.prototype.free);
var nt = class _ {
  static __wrap(t) {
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
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get exposure() {
    return r.hdrscanlineplanjs_exposure(this.__wbg_ptr);
  }
  get gamma() {
    return r.hdrscanlineplanjs_gamma(this.__wbg_ptr);
  }
  get height() {
    return r.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = r.hdrscanlineplanjs_offsets(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get width() {
    return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
var st = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), qt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), qt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_histogramresult_free(t, 0);
  }
  get counts() {
    let t = r.histogramresult_counts(this.__wbg_ptr);
    var e = G(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get max() {
    return r.histogramresult_max(this.__wbg_ptr);
  }
  get min() {
    return r.histogramresult_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return r.histogramresult_non_finite_count(this.__wbg_ptr) >>> 0;
  }
  get total() {
    return r.histogramresult_total(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (st.prototype[Symbol.dispose] = st.prototype.free);
var ot = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Xt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Xt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_imagestats_free(t, 0);
  }
  get max() {
    return r.imagestats_max(this.__wbg_ptr);
  }
  get mean() {
    return r.imagestats_mean(this.__wbg_ptr);
  }
  get min() {
    return r.imagestats_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return r.imagestats_non_finite_count(this.__wbg_ptr);
  }
  get std() {
    return r.imagestats_std(this.__wbg_ptr);
  }
  get total_count() {
    return r.imagestats_total_count(this.__wbg_ptr);
  }
  get valid_count() {
    return r.imagestats_valid_count(this.__wbg_ptr);
  }
};
Symbol.dispose && (ot.prototype[Symbol.dispose] = ot.prototype.free);
var it = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Ht.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ht.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_jpegresult_free(t, 0);
  }
  get channels() {
    return r.jpegresult_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return r.jpegresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u8() {
    let t = r.jpegresult_take_data_as_u8(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.jpegresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (it.prototype[Symbol.dispose] = it.prototype.free);
var at = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Jt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Jt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_labelresult_free(t, 0);
  }
  get count() {
    return r.labelresult_count(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return r.labelresult_height(this.__wbg_ptr) >>> 0;
  }
  take_labels_as_i32() {
    let t = r.labelresult_take_labels_as_i32(this.__wbg_ptr);
    if (t[3]) throw c(t[2]);
    var e = G(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return r.labelresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
var ct = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Yt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Yt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_lowbitpngjs_free(t, 0);
  }
  get bit_depth() {
    return r.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return r.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return r.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return r.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = r.lowbitpngjs_take_data(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  set bit_depth(t) {
    r.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
  }
  set color_type(t) {
    r.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
  }
  set height(t) {
    r.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
  }
  set width(t) {
    r.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
  }
};
Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
var lt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_niftidataset_free(t, 0);
  }
  decode(t) {
    let e = xt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      n = g,
      s = r.niftidataset_decode(this.__wbg_ptr, e, n);
    if (s[2]) throw c(s[1]);
    return A.__wrap(s[0]);
  }
  constructor(t) {
    let e = z(t, r.__wbindgen_malloc),
      n = g,
      s = r.niftidataset_new(e, n);
    if (s[2]) throw c(s[1]);
    return ((this.__wbg_ptr = s[0]), Gt.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
var pt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Kt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_numpydataset_free(t, 0);
  }
  decode(t) {
    let e = xt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      n = g,
      s = r.numpydataset_decode(this.__wbg_ptr, e, n);
    if (s[2]) throw c(s[1]);
    return A.__wrap(s[0]);
  }
  constructor(t) {
    let e = z(t, r.__wbindgen_malloc),
      n = g,
      s = r.numpydataset_new(e, n);
    if (s[2]) throw c(s[1]);
    return ((this.__wbg_ptr = s[0]), Kt.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
var gt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Qt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Qt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_pngresult_free(t, 0);
  }
  get bit_depth() {
    return r.pngresult_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return r.pngresult_channels(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return r.pngresult_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return r.pngresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u16() {
    let t = r.pngresult_take_data_as_u16(this.__wbg_ptr);
    var e = Ct(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  get timing_convert_ms() {
    return r.pngresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return r.pngresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_read_info_ms() {
    return r.pngresult_timing_read_info_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return r.pngresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return r.pngresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
var dt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Zt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Zt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_pngrgba8js_free(t, 0);
  }
  get height() {
    return r.pngrgba8js_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = r.pngrgba8js_take_data(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.pngrgba8js_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
var ft = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), te.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), te.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_psdcompositeplanjs_free(t, 0);
  }
  get compression() {
    return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get global_alpha() {
    return r.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
  }
  get grayscale() {
    return r.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
  }
  get height() {
    return r.psdcompositeplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get row_counts() {
    let t = r.psdcompositeplanjs_row_counts(this.__wbg_ptr);
    var e = q(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get row_offsets() {
    let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get targets() {
    let t = r.psdcompositeplanjs_targets(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
var wt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), ee.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ee.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rawrangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw c(e[1]);
    return e[0] >>> 0;
  }
  get has_range() {
    return r.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
  }
  get max() {
    return r.rawrangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return r.rawrangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = r.rawrangeresult_take_data(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  take_planes() {
    let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
};
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var bt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), re.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rgbalayercompositor_free(t, 0);
  }
  add_arithmetic_f32_surface(t, e, n, s) {
    let i = +e,
      o = +n,
      a = +s,
      l = S(t, r.__wbindgen_malloc),
      d = g,
      p = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, l, d, i, o, a);
    if (p[1]) throw c(p[0]);
  }
  add_channels_f32(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = S(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_channels_f64(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = ye(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_channels_i16(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = E(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_channels_i32(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = kt(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_channels_i8(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = z(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_channels_u16(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = E(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_channels_u32(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = kt(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_channels_u8(t, e, n, s, i, o, a, l, d) {
    let p = +e,
      w = +n,
      f = +s,
      h = +i,
      b = +o,
      y = +a,
      m = +l,
      v = +d,
      u = z(t, r.__wbindgen_malloc),
      k = g,
      x = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, u, k, p, w, f, h, b, y, m, v);
    if (x[1]) throw c(x[0]);
  }
  add_f32(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = S(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_add_f32(this.__wbg_ptr, m, v, d, p, w, f, h, b, y);
    if (u[1]) throw c(u[0]);
  }
  add_u16(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = E(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_add_u16(this.__wbg_ptr, m, v, d, p, w, f, h, b, y);
    if (u[1]) throw c(u[0]);
  }
  add_u8(t, e, n, s, i, o, a) {
    let l = +e,
      d = +n,
      p = +s,
      w = +i,
      f = +o,
      h = +a,
      b = z(t, r.__wbindgen_malloc),
      y = g,
      m = r.rgbalayercompositor_add_u8(this.__wbg_ptr, b, y, l, d, p, w, f, h);
    if (m[1]) throw c(m[0]);
  }
  apply_brightness_mask_f32_surface(t, e, n, s) {
    let i = +e,
      o = +n,
      a = +s,
      l = S(t, r.__wbindgen_malloc),
      d = g,
      p = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, l, d, i, o, a);
    if (p[1]) throw c(p[0]);
  }
  begin_isolated_f32(t, e, n, s, i, o) {
    let a = +e,
      l = +n,
      d = +s,
      p = +i,
      w = +o,
      f = S(t, r.__wbindgen_malloc),
      h = g,
      b = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, f, h, a, l, d, p, w);
    if (b[1]) throw c(b[0]);
  }
  begin_isolated_u16(t, e, n, s, i, o) {
    let a = +e,
      l = +n,
      d = +s,
      p = +i,
      w = +o,
      f = E(t, r.__wbindgen_malloc),
      h = g,
      b = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, f, h, a, l, d, p, w);
    if (b[1]) throw c(b[0]);
  }
  begin_isolated_u8(t, e, n, s, i) {
    let o = +e,
      a = +n,
      l = +s,
      d = +i,
      p = z(t, r.__wbindgen_malloc),
      w = g,
      f = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, p, w, o, a, l, d);
    if (f[1]) throw c(f[0]);
  }
  get covered_count() {
    return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
  }
  finish_isolated(t, e) {
    let n = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
    if (n[1]) throw c(n[0]);
  }
  isolated_add_arithmetic_f32_surface(t, e, n, s) {
    let i = +e,
      o = +n,
      a = +s,
      l = S(t, r.__wbindgen_malloc),
      d = g,
      p = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(this.__wbg_ptr, l, d, i, o, a);
    if (p[1]) throw c(p[0]);
  }
  isolated_add_f32_surface(t, e, n, s) {
    let i = +e,
      o = +n,
      a = +s,
      l = S(t, r.__wbindgen_malloc),
      d = g,
      p = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, l, d, i, o, a);
    if (p[1]) throw c(p[0]);
  }
  isolated_apply_alpha_mask_f32(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = S(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
        this.__wbg_ptr,
        m,
        v,
        d,
        p,
        w,
        f,
        h,
        b,
        y
      );
    if (u[1]) throw c(u[0]);
  }
  isolated_apply_alpha_mask_u16(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = E(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
        this.__wbg_ptr,
        m,
        v,
        d,
        p,
        w,
        f,
        h,
        b,
        y
      );
    if (u[1]) throw c(u[0]);
  }
  isolated_apply_alpha_mask_u8(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = z(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
        this.__wbg_ptr,
        m,
        v,
        d,
        p,
        w,
        f,
        h,
        b,
        y
      );
    if (u[1]) throw c(u[0]);
  }
  isolated_apply_direct(t, e, n) {
    let s = +t,
      i = +n,
      o = S(e, r.__wbindgen_malloc),
      a = g,
      l = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, s, o, a, i);
    if (l[1]) throw c(l[0]);
  }
  isolated_apply_hue(t, e, n, s, i) {
    let o = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, s, i);
    if (o[1]) throw c(o[0]);
  }
  isolated_apply_lut(t, e) {
    let n = +e,
      s = S(t, r.__wbindgen_malloc),
      i = g,
      o = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, s, i, n);
    if (o[1]) throw c(o[0]);
  }
  isolated_apply_selective_hue(t, e) {
    let n = +e,
      s = S(t, r.__wbindgen_malloc),
      i = g,
      o = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, s, i, n);
    if (o[1]) throw c(o[0]);
  }
  isolated_begin_masked_adjustment() {
    let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (t[1]) throw c(t[0]);
  }
  isolated_finish_masked_adjustment_f32(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = S(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
        this.__wbg_ptr,
        m,
        v,
        d,
        p,
        w,
        f,
        h,
        b,
        y
      );
    if (u[1]) throw c(u[0]);
  }
  isolated_finish_masked_adjustment_u16(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = E(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
        this.__wbg_ptr,
        m,
        v,
        d,
        p,
        w,
        f,
        h,
        b,
        y
      );
    if (u[1]) throw c(u[0]);
  }
  isolated_finish_masked_adjustment_u8(t, e, n, s, i, o, a, l) {
    let d = +e,
      p = +n,
      w = +s,
      f = +i,
      h = +o,
      b = +a,
      y = +l,
      m = z(t, r.__wbindgen_malloc),
      v = g,
      u = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
        this.__wbg_ptr,
        m,
        v,
        d,
        p,
        w,
        f,
        h,
        b,
        y
      );
    if (u[1]) throw c(u[0]);
  }
  get max_value() {
    return r.rgbalayercompositor_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return r.rgbalayercompositor_min_value(this.__wbg_ptr);
  }
  constructor(t, e, n) {
    let s = r.rgbalayercompositor_new(t, e, n);
    if (s[2]) throw c(s[1]);
    return ((this.__wbg_ptr = s[0]), re.register(this, this.__wbg_ptr, this), this);
  }
  take_data() {
    let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_channels(t) {
    let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
    if (e[3]) throw c(e[2]);
    var n = R(e[0], e[1]).slice();
    return (r.__wbindgen_free(e[0], e[1] * 4, 4), n);
  }
  take_isolated_surface() {
    let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (t[3]) throw c(t[2]);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
var ut = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), _e.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), _e.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_stabilitycurveresult_free(t, 0);
  }
  get area_fractions() {
    let t = r.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get bins() {
    let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
    var e = G(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get object_counts() {
    let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var e = q(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get plateau_width() {
    return r.stabilitycurveresult_plateau_width(this.__wbg_ptr);
  }
  get suggested_bin() {
    return r.stabilitycurveresult_suggested_bin(this.__wbg_ptr);
  }
  get values() {
    let t = r.stabilitycurveresult_values(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
var ht = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), ne.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ne.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tgaresult_free(t, 0);
  }
  get has_alpha() {
    return r.tgaresult_has_alpha(this.__wbg_ptr) !== 0;
  }
  get height() {
    return r.tgaresult_height(this.__wbg_ptr) >>> 0;
  }
  get is_grey() {
    return r.tgaresult_is_grey(this.__wbg_ptr) !== 0;
  }
  get pixel_depth() {
    return r.tgaresult_pixel_depth(this.__wbg_ptr) >>> 0;
  }
  get run_length() {
    return r.tgaresult_run_length(this.__wbg_ptr) !== 0;
  }
  take_rgba() {
    let t = r.tgaresult_take_rgba(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.tgaresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ht.prototype[Symbol.dispose] = ht.prototype.free);
var mt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), se.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), se.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tifffloatstripplanjs_free(t, 0);
  }
  get bits_per_sample() {
    return r.tifffloatstripplanjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get block_count() {
    return r.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
  }
  get blocks_across() {
    return r.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
  }
  get blocks_per_unit() {
    return r.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return r.tifffloatstripplanjs_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return r.tifffloatstripplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get counts() {
    let t = r.tifffloatstripplanjs_counts(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get height() {
    return r.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get jpeg_tables() {
    let t = r.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get lerc_additional_compression() {
    return r.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
  }
  get little_endian() {
    return r.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
  }
  get offsets() {
    let t = r.tifffloatstripplanjs_offsets(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get orientation() {
    return r.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
  }
  get photometric_interpretation() {
    return r.tifffloatstripplanjs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return r.tifffloatstripplanjs_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  get predictor() {
    return r.tifffloatstripplanjs_predictor(this.__wbg_ptr) >>> 0;
  }
  preview_input() {
    let t = r.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
    return H.__wrap(t);
  }
  get rows_per_strip() {
    return r.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return r.tifffloatstripplanjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  get strip_count() {
    return r.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return r.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return r.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return r.tifffloatstripplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (mt.prototype[Symbol.dispose] = mt.prototype.free);
var H = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), oe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), oe.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffpreviewinput_free(t, 0);
  }
  input_ptr(t) {
    let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
    if (e[2]) throw c(e[1]);
    return e[0] >>> 0;
  }
  get memory() {
    return r.tiffpreviewinput_memory(this.__wbg_ptr);
  }
  sample(t, e, n, s) {
    let i = +e,
      o = +n,
      a = +s,
      l = kt(t, r.__wbindgen_malloc),
      d = g,
      p = r.tiffpreviewinput_sample(this.__wbg_ptr, l, d, i, o, a);
    if (p[2]) throw c(p[1]);
    return J.__wrap(p[0]);
  }
};
Symbol.dispose && (H.prototype[Symbol.dispose] = H.prototype.free);
var J = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), ie.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ie.unregister(this), t);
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
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (J.prototype[Symbol.dispose] = J.prototype.free);
var yt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ae.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffregiondecoder_free(t, 0);
  }
  decode(t, e, n, s, i) {
    let o = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, s, i);
    if (o[2]) throw c(o[1]);
    return Y.__wrap(o[0]);
  }
  constructor(t) {
    let e = z(t, r.__wbindgen_malloc),
      n = g,
      s = r.tiffregiondecoder_new(e, n);
    return ((this.__wbg_ptr = s), ae.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (yt.prototype[Symbol.dispose] = yt.prototype.free);
var Y = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), ce.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ce.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffregionjs_free(t, 0);
  }
  get bits_per_sample() {
    return r.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get blocks_decoded() {
    return r.tiffregionjs_blocks_decoded(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return r.tiffregionjs_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return r.tiffregionjs_height(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return r.tiffregionjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = r.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return r.tiffregionjs_width(this.__wbg_ptr) >>> 0;
  }
  get x() {
    return r.tiffregionjs_x(this.__wbg_ptr) >>> 0;
  }
  get y() {
    return r.tiffregionjs_y(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Y.prototype[Symbol.dispose] = Y.prototype.free);
var O = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), le.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), le.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = r.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get bits_per_sample() {
    return r.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return r.tiffresult_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return r.tiffresult_compression(this.__wbg_ptr) >>> 0;
  }
  get data_len() {
    return r.tiffresult_data_len(this.__wbg_ptr) >>> 0;
  }
  get direct_decode() {
    return r.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
  }
  get geo_json() {
    let t, e;
    try {
      let n = r.tiffresult_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get_data_as_f32() {
    let t = r.tiffresult_get_data_as_f32(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get_data_bytes() {
    let t = r.tiffresult_get_data_bytes(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get height() {
    return r.tiffresult_height(this.__wbg_ptr) >>> 0;
  }
  get max_value() {
    return r.tiffresult_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return r.tiffresult_min_value(this.__wbg_ptr);
  }
  get ome_xml() {
    let t, e;
    try {
      let n = r.tiffresult_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get page_directory_json() {
    let t, e;
    try {
      let n = r.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get photometric_interpretation() {
    return r.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return r.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  planes_f32() {
    let t = r.tiffresult_planes_f32(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  planes_u8() {
    let t = r.tiffresult_planes_u8(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get predictor() {
    return r.tiffresult_predictor(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return r.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return r.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return r.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get strip_byte_count_max() {
    return r.tiffresult_strip_byte_count_max(this.__wbg_ptr);
  }
  get strip_byte_count_total() {
    return r.tiffresult_strip_byte_count_total(this.__wbg_ptr);
  }
  get strip_count() {
    return r.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = r.tiffresult_take_data_as_f32(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u8() {
    let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get tile_count() {
    return r.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return r.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return r.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
  }
  get timing_convert_ms() {
    return r.tiffresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return r.tiffresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_metadata_ms() {
    return r.tiffresult_timing_metadata_ms(this.__wbg_ptr);
  }
  get timing_pack_ms() {
    return r.tiffresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_stats_ms() {
    return r.tiffresult_timing_stats_ms(this.__wbg_ptr);
  }
  get width() {
    return r.tiffresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (O.prototype[Symbol.dispose] = O.prototype.free);
var vt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), pe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), pe.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffstripmetadatajs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = r.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get geo_json() {
    let t, e;
    try {
      let n = r.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get ome_xml() {
    let t, e;
    try {
      let n = r.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get page_count() {
    return r.tiffstripmetadatajs_page_count(this.__wbg_ptr) >>> 0;
  }
  get page_directory_json() {
    let t, e;
    try {
      let n = r.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), j(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get photometric_interpretation() {
    return r.tiffstripmetadatajs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return r.tiffstripmetadatajs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (vt.prototype[Symbol.dispose] = vt.prototype.free);
function Ft(_, t) {
  let e, n, s, i;
  try {
    ((e = z(_, r.__wbindgen_malloc)),
      (n = g),
      (s = xt(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (i = g));
  } catch (a) {
    throw (s && r.__wbindgen_free(s, i * 1, 1), e && r.__wbindgen_free(e, n * 1, 1), a);
  }
  let o = r.decode_czi_fast(e, n, s, i);
  if (o[2]) throw c(o[1]);
  return A.__wrap(o[0]);
}
function Rt(_, t) {
  let e = +t,
    n = z(_, r.__wbindgen_malloc),
    s = g,
    i = r.decode_dicom_fast(n, s, e);
  if (i[2]) throw c(i[1]);
  return A.__wrap(i[0]);
}
function St(_) {
  let t = z(_, r.__wbindgen_malloc),
    e = g,
    n = r.decode_jpeg2000_fast(t, e);
  if (n[2]) throw c(n[1]);
  return A.__wrap(n[0]);
}
function At(_) {
  let t = z(_, r.__wbindgen_malloc),
    e = g,
    n = r.decode_jpeg_lossless_fast(t, e);
  if (n[2]) throw c(n[1]);
  return A.__wrap(n[0]);
}
function Wt(_) {
  let t = z(_, r.__wbindgen_malloc),
    e = g,
    n = r.decode_jpegxr_fast(t, e);
  if (n[2]) throw c(n[1]);
  return A.__wrap(n[0]);
}
function Ot(_) {
  let t = z(_, r.__wbindgen_malloc),
    e = g,
    n = r.decode_tiff(t, e);
  if (n[2]) throw c(n[1]);
  return O.__wrap(n[0]);
}
function Mt(_) {
  let t = z(_, r.__wbindgen_malloc),
    e = g,
    n = r.decode_tiff_fast(t, e);
  if (n[2]) throw c(n[1]);
  return O.__wrap(n[0]);
}
function Tt(_, t) {
  let e = +t,
    n = z(_, r.__wbindgen_malloc),
    s = g,
    i = r.decode_tiff_page(n, s, e);
  if (i[2]) throw c(i[1]);
  return O.__wrap(i[0]);
}
function Ut(_, t) {
  let e = +t,
    n = z(_, r.__wbindgen_malloc),
    s = g,
    i = r.decode_tiff_page_fast(n, s, e);
  if (i[2]) throw c(i[1]);
  return O.__wrap(i[0]);
}
function Et(_) {
  let t = z(_, r.__wbindgen_malloc),
    e = g,
    n = r.tiff_page_count(t, e);
  if (n[2]) throw c(n[1]);
  return n[0] >>> 0;
}
function he() {
  return {
    __proto__: null,
    './tiff_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, n) {
        new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(F(t, e));
      },
      __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
        return r.memory;
      },
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
        throw new Error(j(t, e));
      },
      __wbg_error_757e9472f8410341: function (t, e) {
        let n, s;
        try {
          ((n = t), (s = e), console.error(j(t, e)));
        } finally {
          r.__wbindgen_free(n, s, 1);
        }
      },
      __wbg_length_186163212ffe79c3: function (t) {
        return t.length;
      },
      __wbg_length_2bed110acaa683b2: function (t) {
        return t.length;
      },
      __wbg_length_6e9d2869242cabf3: function (t) {
        return t.length;
      },
      __wbg_new_bb74001155cb8ca8: function () {
        return new Error();
      },
      __wbg_now_463ac581d2fc7ea3: function () {
        return Date.now();
      },
      __wbg_set_669b50d3c3710b6b: function (t, e, n) {
        t.set(Ct(e, n));
      },
      __wbg_set_d0e2abd6ed08e04c: function (t, e, n) {
        t.set(R(e, n));
      },
      __wbg_set_feb3714f475485ba: function (t, e, n) {
        t.set(F(e, n));
      },
      __wbg_stack_575c4e0918581b9c: function (t, e) {
        let n = e.stack,
          s = xt(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
          i = g;
        (zt().setInt32((t >>> 0) + 4, i, !0), zt().setInt32((t >>> 0) + 0, s, !0));
      },
      __wbg_subarray_58f388a9247ac0bb: function (t, e, n) {
        return t.subarray(e >>> 0, n >>> 0);
      },
      __wbg_subarray_5f379e2a5196a620: function (t, e, n) {
        return t.subarray(e >>> 0, n >>> 0);
      },
      __wbg_subarray_7343a34544ab34ea: function (t, e, n) {
        return t.subarray(e >>> 0, n >>> 0);
      },
      __wbindgen_generic_0000000000000001: function (t, e) {
        return j(t, e);
      },
      __wbindgen_init_externref_table: function () {
        let t = r.__wbindgen_externrefs;
        (t.set(0, void 0),
          t.set(1024, void 0),
          t.set(1025, null),
          t.set(1026, !0),
          t.set(1027, !1));
      },
    },
  };
}
var Lt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_decodedarray_free(_, 1)),
  Dt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_demosaicresult_free(_, 1)),
  Pt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrresult_free(_, 1)),
  Vt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrzipplanjs_free(_, 1)),
  Bt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_f32rangeresult_free(_, 1)),
  $t =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrresult_free(_, 1)),
  Nt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrscanlineplanjs_free(_, 1)),
  qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_histogramresult_free(_, 1)),
  Xt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_imagestats_free(_, 1)),
  Ht =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_jpegresult_free(_, 1)),
  Jt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_labelresult_free(_, 1)),
  Yt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_lowbitpngjs_free(_, 1)),
  Gt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_niftidataset_free(_, 1)),
  Kt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_numpydataset_free(_, 1)),
  Qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngresult_free(_, 1)),
  Zt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngrgba8js_free(_, 1)),
  te =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_psdcompositeplanjs_free(_, 1)),
  ee =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rawrangeresult_free(_, 1)),
  re =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rgbalayercompositor_free(_, 1)),
  _e =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_stabilitycurveresult_free(_, 1)),
  ne =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tgaresult_free(_, 1)),
  se =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tifffloatstripplanjs_free(_, 1)),
  oe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewinput_free(_, 1)),
  ie =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewrangeresult_free(_, 1)),
  ae =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregiondecoder_free(_, 1)),
  ce =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregionjs_free(_, 1)),
  le =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffresult_free(_, 1)),
  pe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffstripmetadatajs_free(_, 1));
function R(_, t) {
  return ((_ = _ >>> 0), de().subarray(_ / 4, _ / 4 + t));
}
function U(_, t) {
  return ((_ = _ >>> 0), fe().subarray(_ / 8, _ / 8 + t));
}
function G(_, t) {
  return ((_ = _ >>> 0), me().subarray(_ / 4, _ / 4 + t));
}
function ge(_, t) {
  _ = _ >>> 0;
  let e = zt(),
    n = [];
  for (let s = _; s < _ + 4 * t; s += 4) n.push(r.__wbindgen_externrefs.get(e.getUint32(s, !0)));
  return (r.__externref_drop_slice(_, t), n);
}
function Ct(_, t) {
  return ((_ = _ >>> 0), we().subarray(_ / 2, _ / 2 + t));
}
function q(_, t) {
  return ((_ = _ >>> 0), be().subarray(_ / 4, _ / 4 + t));
}
function F(_, t) {
  return ((_ = _ >>> 0), C().subarray(_ / 1, _ / 1 + t));
}
var T = null;
function zt() {
  return (
    (T === null ||
      T.buffer.detached === !0 ||
      (T.buffer.detached === void 0 && T.buffer !== r.memory.buffer)) &&
      (T = new DataView(r.memory.buffer)),
    T
  );
}
var D = null;
function de() {
  return ((D === null || D.byteLength === 0) && (D = new Float32Array(r.memory.buffer)), D);
}
var P = null;
function fe() {
  return ((P === null || P.byteLength === 0) && (P = new Float64Array(r.memory.buffer)), P);
}
var V = null;
function me() {
  return ((V === null || V.byteLength === 0) && (V = new Int32Array(r.memory.buffer)), V);
}
function j(_, t) {
  return ((_ = _ >>> 0), xe(C().subarray(_, _ + t)));
}
var B = null;
function we() {
  return ((B === null || B.byteLength === 0) && (B = new Uint16Array(r.memory.buffer)), B);
}
var $ = null;
function be() {
  return (($ === null || $.byteLength === 0) && ($ = new Uint32Array(r.memory.buffer)), $);
}
var N = null;
function C() {
  return ((N === null || N.byteLength === 0) && (N = new Uint8Array(r.memory.buffer)), N);
}
function E(_, t) {
  let e = t(_.length * 2, 2) >>> 0;
  return (we().set(_, e / 2), (g = _.length), e);
}
function kt(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (be().set(_, e / 4), (g = _.length), e);
}
function z(_, t) {
  let e = t(_.length * 1, 1) >>> 0;
  return (C().set(_, e / 1), (g = _.length), e);
}
function S(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (de().set(_, e / 4), (g = _.length), e);
}
function ye(_, t) {
  let e = t(_.length * 8, 8) >>> 0;
  return (fe().set(_, e / 8), (g = _.length), e);
}
function xt(_, t, e) {
  if (e === void 0) {
    let a = X.encode(_),
      l = t(a.length, 1) >>> 0;
    return (
      C()
        .subarray(l, l + a.length)
        .set(a),
      (g = a.length),
      l
    );
  }
  let n = _.length,
    s = t(n, 1) >>> 0,
    i = C(),
    o = 0;
  for (; o < n; o++) {
    let a = _.charCodeAt(o);
    if (a > 127) break;
    i[s + o] = a;
  }
  if (o !== n) {
    (o !== 0 && (_ = _.slice(o)), (s = e(s, n, (n = o + _.length * 3), 1) >>> 0));
    let a = C().subarray(s + o, s + n),
      l = X.encodeInto(_, a);
    ((o += l.written), (s = e(s, n, o, 1) >>> 0));
  }
  return ((g = o), s);
}
function c(_) {
  let t = r.__wbindgen_externrefs.get(_);
  return (r.__externref_table_dealloc(_), t);
}
var Q = new TextDecoder('utf-8', { ignoreBOM: !0 });
Q.decode();
var ve = 2146435072,
  jt = 0;
function xe(_) {
  return (
    (jt += _.length),
    jt >= ve && ((Q = new TextDecoder('utf-8', { ignoreBOM: !0 })), Q.decode(), (jt = _.length)),
    Q.decode(_)
  );
}
var X = new TextEncoder();
'encodeInto' in X ||
  (X.encodeInto = function (_, t) {
    let e = X.encode(_);
    return (t.set(e), { read: _.length, written: e.length });
  });
var g = 0,
  je,
  ze,
  r;
function ke(_, t) {
  return (
    (ze = _),
    (r = _.exports),
    (je = t),
    (T = null),
    (D = null),
    (P = null),
    (V = null),
    (B = null),
    ($ = null),
    (N = null),
    r.__wbindgen_start(),
    r
  );
}
async function Fe(_, t) {
  if (typeof Response == 'function' && _ instanceof Response) {
    if (!_.ok)
      throw new Error(`failed to fetch Wasm: ${_.status} ${_.statusText} fetching '${_.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(_, t);
      } catch (s) {
        if (e(_.type) && _.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            s
          );
        else throw s;
      }
    let n = await _.arrayBuffer();
    return await WebAssembly.instantiate(n, t);
  } else {
    let n = await WebAssembly.instantiate(_, t);
    return n instanceof WebAssembly.Instance ? { instance: n, module: _ } : n;
  }
  function e(n) {
    switch (n) {
      case 'basic':
      case 'cors':
      case 'default':
        return !0;
    }
    return !1;
  }
}
var L;
async function It(_) {
  return r !== void 0
    ? r
    : (L === void 0 &&
        ((L = Re(_)),
        L.catch(() => {
          L = void 0;
        })),
      L);
}
async function Re(_) {
  (_ !== void 0 &&
    (Object.getPrototypeOf(_) === Object.prototype
      ? ({ module_or_path: _ } = _)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    _ === void 0 && (_ = new URL('wasm/codec-wasm.wasm', import.meta.url)));
  let t = he();
  (typeof _ == 'string' ||
    (typeof Request == 'function' && _ instanceof Request) ||
    (typeof URL == 'function' && _ instanceof URL)) &&
    (_ = fetch(_));
  let { instance: e, module: n } = await Fe(await _, t);
  return ke(e, n);
}
var M = null,
  W = null,
  K = null,
  I = null;
function Se() {
  return [
    globalThis.__tiffVisualizerVendorAssets?.codecWasm,
    new URL('./wasm/codec-wasm.wasm', import.meta.url).href,
    new URL('../wasm/codec-wasm.wasm', import.meta.url).href,
  ].filter(_ => typeof _ == 'string' && _.length > 0);
}
async function ue() {
  return (
    K ||
    I ||
    ((I = (async () => {
      let _ = null;
      for (let e of Se())
        try {
          let n = await fetch(e);
          if (!n.ok) throw new Error(`HTTP ${n.status}`);
          return ((K = await WebAssembly.compile(await n.arrayBuffer())), K);
        } catch (n) {
          _ = n;
        }
      let t = _ instanceof Error ? _.message : String(_);
      throw new Error(`Unable to load the extended codec decoder (${t})`);
    })().catch(_ => {
      throw ((I = null), _);
    })),
    I)
  );
}
async function Te() {
  if (M) return M;
  if (W) return W;
  W = (async () => (
    await It({ module_or_path: await ue() }),
    (M = {
      decode_tiff: Ot,
      decode_tiff_fast: Mt,
      decode_tiff_page: Tt,
      decode_tiff_page_fast: Ut,
      tiff_page_count: Et,
      decode_dicom_fast: Rt,
      decode_czi_fast: Ft,
      decode_jpegxr_fast: Wt,
      decode_jpeg2000_fast: St,
      decode_jpeg_lossless_fast: At,
    }),
    M
  ))();
  try {
    return await W;
  } catch (_) {
    throw ((W = null), _);
  }
}
async function Ue() {
  return ue();
}
async function Ee(_) {
  return (
    (K = _),
    (I = Promise.resolve(_)),
    M ||
      (W ||
        (W = (async () => (
          await It({ module_or_path: _ }),
          (M = {
            decode_tiff: Ot,
            decode_tiff_fast: Mt,
            decode_tiff_page: Tt,
            decode_tiff_page_fast: Ut,
            tiff_page_count: Et,
            decode_dicom_fast: Rt,
            decode_czi_fast: Ft,
            decode_jpegxr_fast: Wt,
            decode_jpeg2000_fast: St,
            decode_jpeg_lossless_fast: At,
          }),
          M
        ))().catch(t => {
          throw ((W = null), t);
        })),
      W)
  );
}
export { Se as a, Te as b, Ue as c, Ee as d };
