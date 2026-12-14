var V = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), $t.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), $t.unregister(this), t);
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
    if (e[1]) throw y(e[0]);
  }
  copy_data_as_u16_into(t) {
    let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
    if (e[1]) throw y(e[0]);
  }
  copy_data_as_u8_into(t) {
    let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
    if (e[1]) throw y(e[0]);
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
      let _ = r.decodedarray_format_label(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      let _ = r.decodedarray_metadata_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      let _ = r.decodedarray_source_numeric_type(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  take_data_as_f32() {
    let t = r.decodedarray_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw y(t[2]);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u16() {
    let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (t[3]) throw y(t[2]);
    var e = Ht(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  take_data_as_u8() {
    let t = r.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (t[3]) throw y(t[2]);
    var e = S(t[0], t[1]).slice();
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
Symbol.dispose && (V.prototype[Symbol.dispose] = V.prototype.free);
var mt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), qt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), qt.unregister(this), t);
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
Symbol.dispose && (mt.prototype[Symbol.dispose] = mt.prototype.free);
var yt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), Zt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Zt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_exrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.exrresult_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names_csv() {
    let t, e;
    try {
      let _ = r.exrresult_channel_names_csv(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      let _ = r.exrresult_displayed_channels_csv(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    let _ = r.exrresult_pack_pixels(this.__wbg_ptr, t, e);
    if (_[2]) throw y(_[1]);
    return _[0] >>> 0;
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
Symbol.dispose && (yt.prototype[Symbol.dispose] = yt.prototype.free);
var vt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), Gt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_exrzipplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.exrzipplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_kinds() {
    let t = r.exrzipplanjs_channel_kinds(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get channel_name() {
    let t, e;
    try {
      let _ = r.exrzipplanjs_channel_name(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names() {
    let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
    var e = je(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get counts() {
    let t = r.exrzipplanjs_counts(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get data_y() {
    return r.exrzipplanjs_data_y(this.__wbg_ptr);
  }
  get displayed_names() {
    let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var e = je(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get height() {
    return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = r.exrzipplanjs_offsets(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get selection() {
    let t = r.exrzipplanjs_selection(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_compressed() {
    let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
  }
  get y_coordinates() {
    let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (vt.prototype[Symbol.dispose] = vt.prototype.free);
var $ = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), Qt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Qt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_f32rangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw y(e[1]);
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
Symbol.dispose && ($.prototype[Symbol.dispose] = $.prototype.free);
var xt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), te.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), te.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_hdrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.hdrresult_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (xt.prototype[Symbol.dispose] = xt.prototype.free);
var jt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ee.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ee.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_hdrscanlineplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get width() {
    return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (jt.prototype[Symbol.dispose] = jt.prototype.free);
var kt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), re.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), re.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_histogramresult_free(t, 0);
  }
  get counts() {
    let t = r.histogramresult_counts(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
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
Symbol.dispose && (kt.prototype[Symbol.dispose] = kt.prototype.free);
var Ft = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ne.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ne.unregister(this), t);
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
Symbol.dispose && (Ft.prototype[Symbol.dispose] = Ft.prototype.free);
var At = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), _e.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), _e.unregister(this), t);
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
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.jpegresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (At.prototype[Symbol.dispose] = At.prototype.free);
var zt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), se.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), se.unregister(this), t);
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
    if (t[3]) throw y(t[2]);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return r.labelresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (zt.prototype[Symbol.dispose] = zt.prototype.free);
var St = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), oe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), oe.unregister(this), t);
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
    var e = S(t[0], t[1]).slice();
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
Symbol.dispose && (St.prototype[Symbol.dispose] = St.prototype.free);
var Rt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ie.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_niftidataset_free(t, 0);
  }
  decode(t) {
    let e = Ct(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      _ = h,
      s = r.niftidataset_decode(this.__wbg_ptr, e, _);
    if (s[2]) throw y(s[1]);
    return V.__wrap(s[0]);
  }
  constructor(t) {
    let e = F(t, r.__wbindgen_malloc),
      _ = h,
      s = r.niftidataset_new(e, _);
    if (s[2]) throw y(s[1]);
    return ((this.__wbg_ptr = s[0]), ie.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Rt.prototype[Symbol.dispose] = Rt.prototype.free);
var Ut = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ae.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_numpydataset_free(t, 0);
  }
  decode(t) {
    let e = Ct(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      _ = h,
      s = r.numpydataset_decode(this.__wbg_ptr, e, _);
    if (s[2]) throw y(s[1]);
    return V.__wrap(s[0]);
  }
  constructor(t) {
    let e = F(t, r.__wbindgen_malloc),
      _ = h,
      s = r.numpydataset_new(e, _);
    if (s[2]) throw y(s[1]);
    return ((this.__wbg_ptr = s[0]), ae.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Ut.prototype[Symbol.dispose] = Ut.prototype.free);
var Mt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ce.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ce.unregister(this), t);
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
    var e = Ht(t[0], t[1]).slice();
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
Symbol.dispose && (Mt.prototype[Symbol.dispose] = Mt.prototype.free);
var Tt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), le.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), le.unregister(this), t);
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
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.pngrgba8js_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Tt.prototype[Symbol.dispose] = Tt.prototype.free);
var Et = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), pe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), pe.unregister(this), t);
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
    var e = gt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get row_offsets() {
    let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get targets() {
    let t = r.psdcompositeplanjs_targets(this.__wbg_ptr);
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Et.prototype[Symbol.dispose] = Et.prototype.free);
var X = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), fe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), fe.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rawrangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw y(e[1]);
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
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  take_planes() {
    let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
};
Symbol.dispose && (X.prototype[Symbol.dispose] = X.prototype.free);
var It = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ge.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rgbalayercompositor_free(t, 0);
  }
  add_arithmetic_f32_surface(t, e, _, s) {
    let a = +e,
      o = +_,
      i = +s,
      p = B(t, r.__wbindgen_malloc),
      d = h,
      f = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, p, d, a, o, i);
    if (f[1]) throw y(f[0]);
  }
  add_channels_f32(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = B(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_channels_f64(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = Ve(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_channels_i16(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = J(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_channels_i32(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = M(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_channels_i8(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = F(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_channels_u16(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = J(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_channels_u32(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = M(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_channels_u8(t, e, _, s, a, o, i, p, d) {
    let f = +e,
      c = +_,
      l = +s,
      g = +a,
      u = +o,
      w = +i,
      b = +p,
      v = +d,
      m = F(t, r.__wbindgen_malloc),
      j = h,
      x = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, m, j, f, c, l, g, u, w, b, v);
    if (x[1]) throw y(x[0]);
  }
  add_f32(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = B(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_add_f32(this.__wbg_ptr, b, v, d, f, c, l, g, u, w);
    if (m[1]) throw y(m[0]);
  }
  add_u16(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = J(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_add_u16(this.__wbg_ptr, b, v, d, f, c, l, g, u, w);
    if (m[1]) throw y(m[0]);
  }
  add_u8(t, e, _, s, a, o, i) {
    let p = +e,
      d = +_,
      f = +s,
      c = +a,
      l = +o,
      g = +i,
      u = F(t, r.__wbindgen_malloc),
      w = h,
      b = r.rgbalayercompositor_add_u8(this.__wbg_ptr, u, w, p, d, f, c, l, g);
    if (b[1]) throw y(b[0]);
  }
  apply_brightness_mask_f32_surface(t, e, _, s) {
    let a = +e,
      o = +_,
      i = +s,
      p = B(t, r.__wbindgen_malloc),
      d = h,
      f = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, p, d, a, o, i);
    if (f[1]) throw y(f[0]);
  }
  begin_isolated_f32(t, e, _, s, a, o) {
    let i = +e,
      p = +_,
      d = +s,
      f = +a,
      c = +o,
      l = B(t, r.__wbindgen_malloc),
      g = h,
      u = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, l, g, i, p, d, f, c);
    if (u[1]) throw y(u[0]);
  }
  begin_isolated_u16(t, e, _, s, a, o) {
    let i = +e,
      p = +_,
      d = +s,
      f = +a,
      c = +o,
      l = J(t, r.__wbindgen_malloc),
      g = h,
      u = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, l, g, i, p, d, f, c);
    if (u[1]) throw y(u[0]);
  }
  begin_isolated_u8(t, e, _, s, a) {
    let o = +e,
      i = +_,
      p = +s,
      d = +a,
      f = F(t, r.__wbindgen_malloc),
      c = h,
      l = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, f, c, o, i, p, d);
    if (l[1]) throw y(l[0]);
  }
  get covered_count() {
    return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
  }
  finish_isolated(t, e) {
    let _ = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
    if (_[1]) throw y(_[0]);
  }
  isolated_add_arithmetic_f32_surface(t, e, _, s) {
    let a = +e,
      o = +_,
      i = +s,
      p = B(t, r.__wbindgen_malloc),
      d = h,
      f = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(this.__wbg_ptr, p, d, a, o, i);
    if (f[1]) throw y(f[0]);
  }
  isolated_add_f32_surface(t, e, _, s) {
    let a = +e,
      o = +_,
      i = +s,
      p = B(t, r.__wbindgen_malloc),
      d = h,
      f = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, p, d, a, o, i);
    if (f[1]) throw y(f[0]);
  }
  isolated_apply_alpha_mask_f32(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = B(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
        this.__wbg_ptr,
        b,
        v,
        d,
        f,
        c,
        l,
        g,
        u,
        w
      );
    if (m[1]) throw y(m[0]);
  }
  isolated_apply_alpha_mask_u16(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = J(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
        this.__wbg_ptr,
        b,
        v,
        d,
        f,
        c,
        l,
        g,
        u,
        w
      );
    if (m[1]) throw y(m[0]);
  }
  isolated_apply_alpha_mask_u8(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = F(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
        this.__wbg_ptr,
        b,
        v,
        d,
        f,
        c,
        l,
        g,
        u,
        w
      );
    if (m[1]) throw y(m[0]);
  }
  isolated_apply_direct(t, e, _) {
    let s = +t,
      a = +_,
      o = B(e, r.__wbindgen_malloc),
      i = h,
      p = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, s, o, i, a);
    if (p[1]) throw y(p[0]);
  }
  isolated_apply_hue(t, e, _, s, a) {
    let o = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, _, s, a);
    if (o[1]) throw y(o[0]);
  }
  isolated_apply_lut(t, e) {
    let _ = +e,
      s = B(t, r.__wbindgen_malloc),
      a = h,
      o = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, s, a, _);
    if (o[1]) throw y(o[0]);
  }
  isolated_apply_selective_hue(t, e) {
    let _ = +e,
      s = B(t, r.__wbindgen_malloc),
      a = h,
      o = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, s, a, _);
    if (o[1]) throw y(o[0]);
  }
  isolated_begin_masked_adjustment() {
    let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (t[1]) throw y(t[0]);
  }
  isolated_finish_masked_adjustment_f32(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = B(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
        this.__wbg_ptr,
        b,
        v,
        d,
        f,
        c,
        l,
        g,
        u,
        w
      );
    if (m[1]) throw y(m[0]);
  }
  isolated_finish_masked_adjustment_u16(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = J(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
        this.__wbg_ptr,
        b,
        v,
        d,
        f,
        c,
        l,
        g,
        u,
        w
      );
    if (m[1]) throw y(m[0]);
  }
  isolated_finish_masked_adjustment_u8(t, e, _, s, a, o, i, p) {
    let d = +e,
      f = +_,
      c = +s,
      l = +a,
      g = +o,
      u = +i,
      w = +p,
      b = F(t, r.__wbindgen_malloc),
      v = h,
      m = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
        this.__wbg_ptr,
        b,
        v,
        d,
        f,
        c,
        l,
        g,
        u,
        w
      );
    if (m[1]) throw y(m[0]);
  }
  get max_value() {
    return r.rgbalayercompositor_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return r.rgbalayercompositor_min_value(this.__wbg_ptr);
  }
  constructor(t, e, _) {
    let s = r.rgbalayercompositor_new(t, e, _);
    if (s[2]) throw y(s[1]);
    return ((this.__wbg_ptr = s[0]), ge.register(this, this.__wbg_ptr, this), this);
  }
  take_data() {
    let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_channels(t) {
    let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
    if (e[3]) throw y(e[2]);
    var _ = R(e[0], e[1]).slice();
    return (r.__wbindgen_free(e[0], e[1] * 4, 4), _);
  }
  take_isolated_surface() {
    let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (t[3]) throw y(t[2]);
    var e = R(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (It.prototype[Symbol.dispose] = It.prototype.free);
var Bt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), de.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), de.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_stabilitycurveresult_free(t, 0);
  }
  get area_fractions() {
    let t = r.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get bins() {
    let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get object_counts() {
    let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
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
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (Bt.prototype[Symbol.dispose] = Bt.prototype.free);
var Wt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), we.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), we.unregister(this), t);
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
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.tgaresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Wt.prototype[Symbol.dispose] = Wt.prototype.free);
var Ot = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ue.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ue.unregister(this), t);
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
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get height() {
    return r.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get jpeg_tables() {
    let t = r.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
    var e = S(t[0], t[1]).slice();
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
    var e = H(t[0], t[1]).slice();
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
    return wt.__wrap(t);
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
Symbol.dispose && (Ot.prototype[Symbol.dispose] = Ot.prototype.free);
var wt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), be.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), be.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffpreviewinput_free(t, 0);
  }
  input_ptr(t) {
    let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
    if (e[2]) throw y(e[1]);
    return e[0] >>> 0;
  }
  get memory() {
    return r.tiffpreviewinput_memory(this.__wbg_ptr);
  }
  sample(t, e, _, s) {
    let a = +e,
      o = +_,
      i = +s,
      p = M(t, r.__wbindgen_malloc),
      d = h,
      f = r.tiffpreviewinput_sample(this.__wbg_ptr, p, d, a, o, i);
    if (f[2]) throw y(f[1]);
    return q.__wrap(f[0]);
  }
};
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var q = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), he.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), he.unregister(this), t);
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
Symbol.dispose && (q.prototype[Symbol.dispose] = q.prototype.free);
var Pt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), me.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffregiondecoder_free(t, 0);
  }
  decode(t, e, _, s, a) {
    let o = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, _, s, a);
    if (o[2]) throw y(o[1]);
    return ut.__wrap(o[0]);
  }
  constructor(t) {
    let e = F(t, r.__wbindgen_malloc),
      _ = h,
      s = r.tiffregiondecoder_new(e, _);
    return ((this.__wbg_ptr = s), me.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Pt.prototype[Symbol.dispose] = Pt.prototype.free);
var ut = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ye.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ye.unregister(this), t);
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
Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
var Lt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ve.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ve.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      let _ = r.tiffresult_geo_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = S(t[0], t[1]).slice();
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
      let _ = r.tiffresult_ome_xml(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get page_directory_json() {
    let t, e;
    try {
      let _ = r.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = S(t[0], t[1]).slice();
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
    var e = S(t[0], t[1]).slice();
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
Symbol.dispose && (Lt.prototype[Symbol.dispose] = Lt.prototype.free);
var Nt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), xe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), xe.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffstripmetadatajs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get geo_json() {
    let t, e;
    try {
      let _ = r.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get ome_xml() {
    let t, e;
    try {
      let _ = r.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      let _ = r.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
Symbol.dispose && (Nt.prototype[Symbol.dispose] = Nt.prototype.free);
function ke(n, t, e, _) {
  let s, a, o, i, p, d, f, c;
  try {
    ((s = F(n, r.__wbindgen_malloc)),
      (a = h),
      (o = Ct(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (i = h),
      (p = F(e, r.__wbindgen_malloc)),
      (d = h),
      (f = M(_, r.__wbindgen_malloc)),
      (c = h));
  } catch (g) {
    throw (
      f && r.__wbindgen_free(f, c * 4, 4),
      p && r.__wbindgen_free(p, d * 1, 1),
      o && r.__wbindgen_free(o, i * 1, 1),
      s && r.__wbindgen_free(s, a * 1, 1),
      g
    );
  }
  let l = r.decode_czi_region(s, a, o, i, p, d, f, c);
  if (l[2]) throw y(l[1]);
  return V.__wrap(l[0]);
}
function Fe(n, t, e, _, s, a) {
  let o = +_,
    i,
    p,
    d,
    f,
    c,
    l,
    g,
    u,
    w,
    b;
  try {
    ((i = F(n, r.__wbindgen_malloc)),
      (p = h),
      (d = M(t, r.__wbindgen_malloc)),
      (f = h),
      (c = M(e, r.__wbindgen_malloc)),
      (l = h),
      (g = M(s, r.__wbindgen_malloc)),
      (u = h),
      (w = M(a, r.__wbindgen_malloc)),
      (b = h));
  } catch (m) {
    throw (
      w && r.__wbindgen_free(w, b * 4, 4),
      g && r.__wbindgen_free(g, u * 4, 4),
      c && r.__wbindgen_free(c, l * 4, 4),
      d && r.__wbindgen_free(d, f * 4, 4),
      i && r.__wbindgen_free(i, p * 1, 1),
      m
    );
  }
  let v = r.decode_exr_zip_f32_blocks_selected(i, p, d, f, c, l, o, g, u, w, b);
  if (v[2]) throw y(v[1]);
  return $.__wrap(v[0]);
}
function Ae(n, t, e, _) {
  let s = +_,
    a,
    o,
    i,
    p,
    d,
    f;
  try {
    ((a = F(n, r.__wbindgen_malloc)),
      (o = h),
      (i = M(t, r.__wbindgen_malloc)),
      (p = h),
      (d = M(e, r.__wbindgen_malloc)),
      (f = h));
  } catch (l) {
    throw (
      d && r.__wbindgen_free(d, f * 4, 4),
      i && r.__wbindgen_free(i, p * 4, 4),
      a && r.__wbindgen_free(a, o * 1, 1),
      l
    );
  }
  let c = r.decode_exr_zip_f32_blocks_stats(a, o, i, p, d, f, s);
  if (c[2]) throw y(c[1]);
  return X.__wrap(c[0]);
}
function Xt(n, t, e) {
  let _ = +t,
    s = +e,
    a = F(n, r.__wbindgen_malloc),
    o = h,
    i = r.decode_hdr_rgbe_rows(a, o, _, s);
  if (i[2]) throw y(i[1]);
  return X.__wrap(i[0]);
}
function ze(n, t, e) {
  let _ = +t,
    s = +e,
    a = F(n, r.__wbindgen_malloc),
    o = h,
    i = r.decode_hdr_rows(a, o, _, s);
  if (i[3]) throw y(i[2]);
  var p = R(i[0], i[1]).slice();
  return (r.__wbindgen_free(i[0], i[1] * 4, 4), p);
}
function Se(n, t, e, _, s, a, o, i) {
  let p = +e,
    d = +_,
    f = +a,
    c = +o,
    l = +i,
    g,
    u,
    w,
    b,
    v,
    m;
  try {
    ((g = F(n, r.__wbindgen_malloc)),
      (u = h),
      (w = M(t, r.__wbindgen_malloc)),
      (b = h),
      (v = F(s, r.__wbindgen_malloc)),
      (m = h));
  } catch (I) {
    throw (
      v && r.__wbindgen_free(v, m * 1, 1),
      w && r.__wbindgen_free(w, b * 4, 4),
      g && r.__wbindgen_free(g, u * 1, 1),
      I
    );
  }
  let j = r.decode_psd_composite_rows(g, u, w, b, p, d, v, m, f, c, l);
  if (j[3]) throw y(j[2]);
  var x = S(j[0], j[1]).slice();
  return (r.__wbindgen_free(j[0], j[1] * 1, 1), x);
}
function Re(n, t, e, _, s, a, o, i, p, d, f, c, l, g, u, w, b, v, m) {
  let j = +e,
    x = +_,
    I = +s,
    L = +a,
    N = +o,
    z = +i,
    T = +p,
    A = +d,
    Z = +f,
    G = +c,
    Q = +l,
    tt = +g,
    et = +u,
    rt = +w,
    nt = +b,
    _t = +v,
    st = +m,
    P,
    C,
    U,
    W;
  try {
    ((P = F(n, r.__wbindgen_malloc)), (C = h), (U = M(t, r.__wbindgen_malloc)), (W = h));
  } catch (O) {
    throw (U && r.__wbindgen_free(U, W * 4, 4), P && r.__wbindgen_free(P, C * 1, 1), O);
  }
  let E = r.decode_tiff_float_strip_range_stats(
    P,
    C,
    U,
    W,
    j,
    x,
    I,
    L,
    N,
    z,
    T,
    A,
    Z,
    G,
    Q,
    tt,
    et,
    rt,
    nt,
    _t,
    st
  );
  if (E[2]) throw y(E[1]);
  return $.__wrap(E[0]);
}
function Ue(n, t, e, _, s, a, o, i, p, d, f, c, l, g, u, w, b, v, m, j) {
  let x = +e,
    I = +_,
    L = +s,
    N = +a,
    z = +o,
    T = +i,
    A = +p,
    Z = +d,
    G = +f,
    Q = +c,
    tt = +l,
    et = +g,
    rt = +u,
    nt = +w,
    _t = +b,
    st = +v,
    P = +m,
    C = +j,
    U,
    W,
    E,
    O;
  try {
    ((U = F(n, r.__wbindgen_malloc)), (W = h), (E = M(t, r.__wbindgen_malloc)), (O = h));
  } catch (Dt) {
    throw (E && r.__wbindgen_free(E, O * 4, 4), U && r.__wbindgen_free(U, W * 1, 1), Dt);
  }
  let D = r.decode_tiff_preview_range(
    U,
    W,
    E,
    O,
    x,
    I,
    L,
    N,
    z,
    T,
    A,
    Z,
    G,
    Q,
    tt,
    et,
    rt,
    nt,
    _t,
    st,
    P,
    C
  );
  if (D[2]) throw y(D[1]);
  return q.__wrap(D[0]);
}
function Me(n, t, e, _, s, a, o, i, p, d, f, c, l, g, u, w, b, v, m, j) {
  let x = +e,
    I = +_,
    L = +s,
    N = +a,
    z = +o,
    T = +i,
    A = +p,
    Z = +d,
    G = +f,
    Q = +c,
    tt = +l,
    et = +g,
    rt = +u,
    nt = +w,
    _t = +b,
    st = +v,
    P = +m,
    C = +j,
    U,
    W,
    E,
    O;
  try {
    ((U = F(n, r.__wbindgen_malloc)), (W = h), (E = M(t, r.__wbindgen_malloc)), (O = h));
  } catch (Dt) {
    throw (E && r.__wbindgen_free(E, O * 4, 4), U && r.__wbindgen_free(U, W * 1, 1), Dt);
  }
  let D = r.decode_tiff_strip_range_raw_stats(
    U,
    W,
    E,
    O,
    x,
    I,
    L,
    N,
    z,
    T,
    A,
    Z,
    G,
    Q,
    tt,
    et,
    rt,
    nt,
    _t,
    st,
    P,
    C
  );
  if (D[2]) throw y(D[1]);
  return X.__wrap(D[0]);
}
function De() {
  return {
    __proto__: null,
    './tiff_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, _) {
        new Uint8Array(_.buffer, _.byteOffset, _.byteLength).set(S(t, e));
      },
      __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
        return r.memory;
      },
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
        throw new Error(k(t, e));
      },
      __wbg_error_757e9472f8410341: function (t, e) {
        let _, s;
        try {
          ((_ = t), (s = e), console.error(k(t, e)));
        } finally {
          r.__wbindgen_free(_, s, 1);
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
      __wbg_set_669b50d3c3710b6b: function (t, e, _) {
        t.set(Ht(e, _));
      },
      __wbg_set_d0e2abd6ed08e04c: function (t, e, _) {
        t.set(R(e, _));
      },
      __wbg_set_feb3714f475485ba: function (t, e, _) {
        t.set(S(e, _));
      },
      __wbg_stack_575c4e0918581b9c: function (t, e) {
        let _ = e.stack,
          s = Ct(_, r.__wbindgen_malloc, r.__wbindgen_realloc),
          a = h;
        (Vt().setInt32((t >>> 0) + 4, a, !0), Vt().setInt32((t >>> 0) + 0, s, !0));
      },
      __wbg_subarray_58f388a9247ac0bb: function (t, e, _) {
        return t.subarray(e >>> 0, _ >>> 0);
      },
      __wbg_subarray_5f379e2a5196a620: function (t, e, _) {
        return t.subarray(e >>> 0, _ >>> 0);
      },
      __wbg_subarray_7343a34544ab34ea: function (t, e, _) {
        return t.subarray(e >>> 0, _ >>> 0);
      },
      __wbindgen_generic_0000000000000001: function (t, e) {
        return k(t, e);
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
var $t =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_decodedarray_free(n, 1)),
  qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_demosaicresult_free(n, 1)),
  Zt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_exrresult_free(n, 1)),
  Gt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_exrzipplanjs_free(n, 1)),
  Qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_f32rangeresult_free(n, 1)),
  te =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_hdrresult_free(n, 1)),
  ee =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_hdrscanlineplanjs_free(n, 1)),
  re =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_histogramresult_free(n, 1)),
  ne =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_imagestats_free(n, 1)),
  _e =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_jpegresult_free(n, 1)),
  se =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_labelresult_free(n, 1)),
  oe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_lowbitpngjs_free(n, 1)),
  ie =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_niftidataset_free(n, 1)),
  ae =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_numpydataset_free(n, 1)),
  ce =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_pngresult_free(n, 1)),
  le =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_pngrgba8js_free(n, 1)),
  pe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_psdcompositeplanjs_free(n, 1)),
  fe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_rawrangeresult_free(n, 1)),
  ge =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_rgbalayercompositor_free(n, 1)),
  de =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_stabilitycurveresult_free(n, 1)),
  we =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tgaresult_free(n, 1)),
  ue =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tifffloatstripplanjs_free(n, 1)),
  be =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffpreviewinput_free(n, 1)),
  he =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffpreviewrangeresult_free(n, 1)),
  me =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffregiondecoder_free(n, 1)),
  ye =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffregionjs_free(n, 1)),
  ve =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffresult_free(n, 1)),
  xe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffstripmetadatajs_free(n, 1));
function R(n, t) {
  return ((n = n >>> 0), Te().subarray(n / 4, n / 4 + t));
}
function H(n, t) {
  return ((n = n >>> 0), Ee().subarray(n / 8, n / 8 + t));
}
function bt(n, t) {
  return ((n = n >>> 0), Ye().subarray(n / 4, n / 4 + t));
}
function je(n, t) {
  n = n >>> 0;
  let e = Vt(),
    _ = [];
  for (let s = n; s < n + 4 * t; s += 4) _.push(r.__wbindgen_externrefs.get(e.getUint32(s, !0)));
  return (r.__externref_drop_slice(n, t), _);
}
function Ht(n, t) {
  return ((n = n >>> 0), Ie().subarray(n / 2, n / 2 + t));
}
function gt(n, t) {
  return ((n = n >>> 0), Be().subarray(n / 4, n / 4 + t));
}
function S(n, t) {
  return ((n = n >>> 0), K().subarray(n / 1, n / 1 + t));
}
var Y = null;
function Vt() {
  return (
    (Y === null ||
      Y.buffer.detached === !0 ||
      (Y.buffer.detached === void 0 && Y.buffer !== r.memory.buffer)) &&
      (Y = new DataView(r.memory.buffer)),
    Y
  );
}
var it = null;
function Te() {
  return ((it === null || it.byteLength === 0) && (it = new Float32Array(r.memory.buffer)), it);
}
var at = null;
function Ee() {
  return ((at === null || at.byteLength === 0) && (at = new Float64Array(r.memory.buffer)), at);
}
var ct = null;
function Ye() {
  return ((ct === null || ct.byteLength === 0) && (ct = new Int32Array(r.memory.buffer)), ct);
}
function k(n, t) {
  return ((n = n >>> 0), He(K().subarray(n, n + t)));
}
var lt = null;
function Ie() {
  return ((lt === null || lt.byteLength === 0) && (lt = new Uint16Array(r.memory.buffer)), lt);
}
var pt = null;
function Be() {
  return ((pt === null || pt.byteLength === 0) && (pt = new Uint32Array(r.memory.buffer)), pt);
}
var ft = null;
function K() {
  return ((ft === null || ft.byteLength === 0) && (ft = new Uint8Array(r.memory.buffer)), ft);
}
function J(n, t) {
  let e = t(n.length * 2, 2) >>> 0;
  return (Ie().set(n, e / 2), (h = n.length), e);
}
function M(n, t) {
  let e = t(n.length * 4, 4) >>> 0;
  return (Be().set(n, e / 4), (h = n.length), e);
}
function F(n, t) {
  let e = t(n.length * 1, 1) >>> 0;
  return (K().set(n, e / 1), (h = n.length), e);
}
function B(n, t) {
  let e = t(n.length * 4, 4) >>> 0;
  return (Te().set(n, e / 4), (h = n.length), e);
}
function Ve(n, t) {
  let e = t(n.length * 8, 8) >>> 0;
  return (Ee().set(n, e / 8), (h = n.length), e);
}
function Ct(n, t, e) {
  if (e === void 0) {
    let i = dt.encode(n),
      p = t(i.length, 1) >>> 0;
    return (
      K()
        .subarray(p, p + i.length)
        .set(i),
      (h = i.length),
      p
    );
  }
  let _ = n.length,
    s = t(_, 1) >>> 0,
    a = K(),
    o = 0;
  for (; o < _; o++) {
    let i = n.charCodeAt(o);
    if (i > 127) break;
    a[s + o] = i;
  }
  if (o !== _) {
    (o !== 0 && (n = n.slice(o)), (s = e(s, _, (_ = o + n.length * 3), 1) >>> 0));
    let i = K().subarray(s + o, s + _),
      p = dt.encodeInto(n, i);
    ((o += p.written), (s = e(s, _, o, 1) >>> 0));
  }
  return ((h = o), s);
}
function y(n) {
  let t = r.__wbindgen_externrefs.get(n);
  return (r.__externref_table_dealloc(n), t);
}
var ht = new TextDecoder('utf-8', { ignoreBOM: !0 });
ht.decode();
var Xe = 2146435072,
  Yt = 0;
function He(n) {
  return (
    (Yt += n.length),
    Yt >= Xe && ((ht = new TextDecoder('utf-8', { ignoreBOM: !0 })), ht.decode(), (Yt = n.length)),
    ht.decode(n)
  );
}
var dt = new TextEncoder();
'encodeInto' in dt ||
  (dt.encodeInto = function (n, t) {
    let e = dt.encode(n);
    return (t.set(e), { read: n.length, written: e.length });
  });
var h = 0,
  Je,
  Ke,
  r;
function $e(n, t) {
  return (
    (Ke = n),
    (r = n.exports),
    (Je = t),
    (Y = null),
    (it = null),
    (at = null),
    (ct = null),
    (lt = null),
    (pt = null),
    (ft = null),
    r.__wbindgen_start(),
    r
  );
}
async function qe(n, t) {
  if (typeof Response == 'function' && n instanceof Response) {
    if (!n.ok)
      throw new Error(`failed to fetch Wasm: ${n.status} ${n.statusText} fetching '${n.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(n, t);
      } catch (s) {
        if (e(n.type) && n.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            s
          );
        else throw s;
      }
    let _ = await n.arrayBuffer();
    return await WebAssembly.instantiate(_, t);
  } else {
    let _ = await WebAssembly.instantiate(n, t);
    return _ instanceof WebAssembly.Instance ? { instance: _, module: n } : _;
  }
  function e(_) {
    switch (_) {
      case 'basic':
      case 'cors':
      case 'default':
        return !0;
    }
    return !1;
  }
}
var ot;
async function We(n) {
  return r !== void 0
    ? r
    : (ot === void 0 &&
        ((ot = Ze(n)),
        ot.catch(() => {
          ot = void 0;
        })),
      ot);
}
async function Ze(n) {
  (n !== void 0 &&
    (Object.getPrototypeOf(n) === Object.prototype
      ? ({ module_or_path: n } = n)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    n === void 0 && (n = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = De();
  (typeof n == 'string' ||
    (typeof Request == 'function' && n instanceof Request) ||
    (typeof URL == 'function' && n instanceof URL)) &&
    (n = fetch(n));
  let { instance: e, module: _ } = await qe(await n, t);
  return $e(e, _);
}
function Oe(n, t, e) {
  let { x: _, y: s, width: a, height: o } = e;
  if (_ + a > t || (s + o) * t > n.length)
    throw new Error('TIFF detail crop exceeds decoded block');
  let i = n;
  if (!(n instanceof Float32Array) || a !== t || a * o !== n.length) {
    i = new Float32Array(a * o);
    for (let p = 0; p < o; p++) {
      let d = (s + p) * t + _;
      i.set(n.subarray(d, d + a), p * a);
    }
  }
  return i;
}
function Jt(n, t, e, _, s, a) {
  if (a === 1) return { samples: n, transposed: !1, destinationStart: s, bandWidth: t };
  let o = n.length / (t * _),
    i = a >= 5 && a <= 8,
    p = i ? (a === 6 || a === 7 ? e - s - o : s) : a === 3 || a === 4 ? e - s - o : s,
    d = new n.constructor(n.length);
  for (let f = 0; f < o; f++) {
    let c = s + f;
    for (let l = 0; l < t; l++) {
      let g, u;
      switch (a) {
        case 2:
          ((g = t - 1 - l), (u = c));
          break;
        case 3:
          ((g = t - 1 - l), (u = e - 1 - c));
          break;
        case 4:
          ((g = l), (u = e - 1 - c));
          break;
        case 5:
          ((g = c), (u = l));
          break;
        case 6:
          ((g = e - 1 - c), (u = l));
          break;
        case 7:
          ((g = e - 1 - c), (u = t - 1 - l));
          break;
        case 8:
          ((g = c), (u = t - 1 - l));
          break;
        default:
          ((g = l), (u = c));
      }
      let w = i ? g - p : g,
        b = i ? u : u - p,
        v = (f * t + l) * _,
        m = i ? (b * o + w) * _ : (b * t + w) * _;
      for (let j = 0; j < _; j++) d[m + j] = n[v + j];
    }
  }
  return { samples: d, transposed: i, destinationStart: p, bandWidth: i ? o : t };
}
var Kt = null;
function Ge(n, t) {
  let e = n.length / t,
    _ = new n.constructor(n.length);
  for (let s = 0; s < t; s++) {
    let a = s * e;
    for (let o = 0, i = s; o < e; o++, i += t) _[a + o] = n[i];
  }
  return _;
}
var Ne = 64,
  Ce = 4 * 1024 * 1024;
function Qe(n) {
  let t = new Uint8Array(n.blob),
    e = new Uint32Array(n.counts),
    _ = new Uint32Array(n.rows),
    s = Number(n.width),
    a = n.selection ? new Uint32Array(n.kinds) : null,
    o = n.selection ? new Int32Array(n.selection) : null,
    i = s * (o ? o.length : 1),
    p = 0;
  for (let w of _) p += w;
  let d = new Float32Array(p * i),
    f = 1 / 0,
    c = -1 / 0,
    l = 0,
    g = 0,
    u = 0;
  for (; l < e.length;) {
    let w = l,
      b = 0,
      v = 0;
    do ((b += e[w]), (v += _[w]), w++);
    while (w < e.length && v < Ne && v * i * 4 < Ce);
    let m = t.subarray(g, g + b),
      j = d.subarray(u * i, (u + v) * i),
      x = o
        ? Fe(m, e.subarray(l, w), _.subarray(l, w), s, a, o)
        : Ae(m, e.subarray(l, w), _.subarray(l, w), s);
    try {
      if (
        (o
          ? x.copy_data_into(j)
          : x.copy_data_into(new Uint8Array(j.buffer, j.byteOffset, j.byteLength)) / 4) !== j.length
      )
        throw new Error('EXR ZIP chunk decoded to an unexpected size');
      (x.min < f && (f = x.min), x.max > c && (c = x.max));
    } finally {
      x.free();
    }
    ((g += b), (u += v), (l = w));
  }
  return { samples: d, min: f, max: c };
}
function tr(n) {
  let t = new Uint8Array(n.blob),
    e = new Float64Array(n.rowOffsets),
    _ = Number(n.width),
    s = Number(n.rows);
  if (e.length !== s + 1 || e[s] !== t.length) throw new Error('Invalid HDR row offsets');
  let a = _ * 4,
    o = Math.max(1, Math.min(Ne, Math.floor(Ce / a))),
    i = new Uint8Array(s * a),
    p = 1 / 0,
    d = -1 / 0;
  for (let f = 0; f < s; f += o) {
    let c = Math.min(s, f + o),
      l = Xt(t.subarray(e[f], e[c]), _, c - f);
    try {
      if (l.copy_data_into(i.subarray(f * a, c * a)) !== (c - f) * a)
        throw new Error('HDR chunk decoded to an unexpected size');
      (l.min < p && (p = l.min), l.max > d && (d = l.max));
    } finally {
      l.free();
    }
  }
  return { samples: i, min: p, max: d };
}
function Pe(n, t) {
  let e = t.outputChannels || t.channels,
    _ = [n.samples.buffer];
  if (!t.planes || e < 2 || n.transposed) return { message: n, transfer: _ };
  let s = Ge(n.samples, e);
  return (_.push(s.buffer), { message: { ...n, planes: s }, transfer: _ });
}
function er(n) {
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
function Le(n, t, e) {
  let _ = Oe(t, n.width, n.crop);
  self.postMessage({ id: n.id, samples: _, ms: performance.now() - e }, [_.buffer]);
}
self.onmessage = async n => {
  let t = n.data;
  if (t?.type === 'init') {
    try {
      ((Kt = We({ module_or_path: t.tiffWasmModule || t.tiffWasmBuffer })),
        await Kt,
        self.postMessage({ type: 'ready' }));
    } catch (_) {
      self.postMessage({ type: 'ready', error: String(_?.message || _) });
    }
    return;
  }
  let e = t;
  try {
    await Kt;
    let _ = performance.now();
    if (e.kind === 'tiff-preview') {
      let c = Ue(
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
        l = c.min,
        g = c.max,
        u = c.take_data();
      (c.free(),
        self.postMessage({ id: e.id, samples: u, min: l, max: g, ms: performance.now() - _ }, [
          u.buffer,
        ]));
      return;
    }
    if (e.kind === 'czi-tile') {
      let c = ke(
          new Uint8Array(e.directory),
          e.optionsJson,
          new Uint8Array(e.blob),
          Uint32Array.of(0)
        ),
        l = c.width,
        g = c.height,
        u = c.channels,
        w = c.take_data_as_f32();
      (c.free(),
        self.postMessage(
          { id: e.id, samples: w, width: l, height: g, channels: u, ms: performance.now() - _ },
          [w.buffer]
        ));
      return;
    }
    if (e.kind === 'hdr-rows' && e.packed && e.rowOffsets) {
      let { samples: c, min: l, max: g } = tr(e);
      self.postMessage({ id: e.id, samples: c, min: l, max: g, ms: performance.now() - _ }, [
        c.buffer,
      ]);
      return;
    }
    if (e.kind === 'hdr-rows') {
      let c = new Uint8Array(e.blob),
        l = e.packed ? Xt(c, e.width, e.rows) : null;
      try {
        let g = l ? l.take_data() : ze(c, e.width, e.rows);
        self.postMessage(
          { id: e.id, samples: g, min: l?.min, max: l?.max, ms: performance.now() - _ },
          [g.buffer]
        );
      } finally {
        l?.free();
      }
      return;
    }
    if (e.kind === 'psd-rows') {
      let c = Se(
        new Uint8Array(e.blob),
        new Uint32Array(e.counts),
        e.width,
        e.rows,
        new Uint8Array(e.targets),
        e.compression,
        e.globalAlpha,
        e.grayscale
      );
      self.postMessage({ id: e.id, rgba: c, ms: performance.now() - _ }, [c.buffer]);
      return;
    }
    if (e.kind === 'exr-zip') {
      let { samples: c, min: l, max: g } = Qe(e);
      self.postMessage({ id: e.id, samples: c, min: l, max: g, ms: performance.now() - _ }, [
        c.buffer,
      ]);
      return;
    }
    let s = er(e);
    if (s && e.crop) return Le(e, s, _);
    if (e.raw && !s) {
      let c = e.outputChannels || e.channels,
        l = !!e.planes && c > 1 && (e.orientation || 1) === 1,
        g = Me(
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
          l ? c : 0
        ),
        u = g.has_range,
        w = g.min,
        b = g.max,
        v = g.take_data(),
        m = l ? g.take_planes() : null;
      g.free();
      let j = z =>
          e.bitsPerSample === 8
            ? z
            : e.sampleFormat === 3
              ? new Float32Array(z.buffer, z.byteOffset, z.byteLength / 4)
              : new Uint16Array(z.buffer, z.byteOffset, z.byteLength / 2),
        x = j(v);
      if (e.crop) return Le(e, x, _);
      if (!u) {
        ((w = 1 / 0), (b = -1 / 0));
        let z = !1;
        for (let T = 0; T < x.length; T++) {
          let A = x[T];
          (A < w && (w = A), A > b && (b = A), A !== A && (z = !0));
        }
        if (z || !Number.isFinite(w) || !Number.isFinite(b)) {
          ((w = 1 / 0), (b = -1 / 0));
          for (let T = 0; T < x.length; T++) {
            let A = x[T];
            Number.isFinite(A) && (A < w && (w = A), A > b && (b = A));
          }
        }
      }
      let I = Jt(
          x,
          e.width,
          e.height,
          e.outputChannels || e.channels,
          e.firstStrip * e.rowsPerStrip,
          e.orientation || 1
        ),
        { message: L, transfer: N } = m
          ? { message: { ...I, planes: j(m) }, transfer: [I.samples.buffer, m.buffer] }
          : Pe(I, e);
      self.postMessage({ id: e.id, ...L, min: w, max: b, ms: performance.now() - _ }, N);
      return;
    }
    let a,
      o = 1 / 0,
      i = -1 / 0;
    if (s) {
      a = s;
      for (let c = 0; c < a.length; c++) {
        let l = a[c];
        (l < o && l !== -1 / 0 && (o = l), l > i && l !== 1 / 0 && (i = l));
      }
    } else {
      let c = Re(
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
        ((o = c.min), (i = c.max), (a = c.take_data()));
      } finally {
        c.free();
      }
    }
    let p = Jt(
        a,
        e.width,
        e.height,
        e.outputChannels || e.channels,
        e.firstStrip * e.rowsPerStrip,
        e.orientation || 1
      ),
      { message: d, transfer: f } = Pe(p, e);
    self.postMessage({ id: e.id, ...d, min: o, max: i, ms: performance.now() - _ }, f);
  } catch (_) {
    self.postMessage({ id: e.id, error: String(_?.message || _) });
  } finally {
    rr(e?.blob);
  }
};
function rr(n) {
  n instanceof ArrayBuffer && !n.detached && n.byteLength > 0 && n.transfer?.(0);
}
