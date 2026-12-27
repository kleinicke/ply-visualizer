typeof globalThis.window > 'u' && (globalThis.window = globalThis);
var P = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Rr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Rr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_decodedarray_free(t, 0);
  }
  get bits_per_sample() {
    return _.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get can_reuse_source() {
    return _.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
  }
  get channels() {
    return _.decodedarray_channels(this.__wbg_ptr) >>> 0;
  }
  copy_data_as_f32_into(t) {
    let e = _.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
    if (e[1]) throw A(e[0]);
  }
  copy_data_as_u16_into(t) {
    let e = _.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
    if (e[1]) throw A(e[0]);
  }
  copy_data_as_u8_into(t) {
    let e = _.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
    if (e[1]) throw A(e[0]);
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
  discard_data() {
    _.decodedarray_discard_data(this.__wbg_ptr);
  }
  get format_label() {
    let t, e;
    try {
      let n = _.decodedarray_format_label(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get height() {
    return _.decodedarray_height(this.__wbg_ptr) >>> 0;
  }
  get metadata_json() {
    let t, e;
    try {
      let n = _.decodedarray_metadata_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get non_finite_count() {
    return _.decodedarray_non_finite_count(this.__wbg_ptr);
  }
  get sample_format() {
    return _.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return _.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get source_data_offset() {
    return _.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
  }
  get source_numeric_type() {
    let t, e;
    try {
      let n = _.decodedarray_source_numeric_type(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  take_data_as_f32() {
    let t = _.decodedarray_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw A(t[2]);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u16() {
    let t = _.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (t[3]) throw A(t[2]);
    var e = pr(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  take_data_as_u8() {
    let t = _.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (t[3]) throw A(t[2]);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get type_max() {
    return _.decodedarray_type_max(this.__wbg_ptr);
  }
  get type_min() {
    return _.decodedarray_type_min(this.__wbg_ptr);
  }
  get valid_count() {
    return _.decodedarray_valid_count(this.__wbg_ptr);
  }
  get width() {
    return _.decodedarray_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (P.prototype[Symbol.dispose] = P.prototype.free);
var we = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Tr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Tr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_demosaicresult_free(t, 0);
  }
  get channels() {
    return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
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
  take_data() {
    let t = _.demosaicresult_take_data(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (we.prototype[Symbol.dispose] = we.prototype.free);
var wt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Wr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Wr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_exrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = _.exrresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names_csv() {
    let t, e;
    try {
      let n = _.exrresult_channel_names_csv(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get channels() {
    return _.exrresult_channels(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return _.exrresult_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return _.exrresult_data_min(this.__wbg_ptr);
  }
  get data_type() {
    return _.exrresult_data_type(this.__wbg_ptr) >>> 0;
  }
  get displayed_channels_csv() {
    let t, e;
    try {
      let n = _.exrresult_displayed_channels_csv(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get format() {
    return _.exrresult_format(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return _.exrresult_height(this.__wbg_ptr) >>> 0;
  }
  get memory() {
    return _.exrresult_memory(this.__wbg_ptr);
  }
  pack_pixels(t, e) {
    let n = _.exrresult_pack_pixels(this.__wbg_ptr, t, e);
    if (n[2]) throw A(n[1]);
    return n[0] >>> 0;
  }
  get planar() {
    return _.exrresult_planar(this.__wbg_ptr) !== 0;
  }
  take_data_as_f32() {
    let t = _.exrresult_take_data_as_f32(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get timing_pack_ms() {
    return _.exrresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_read_ms() {
    return _.exrresult_timing_read_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return _.exrresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return _.exrresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var Pt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Mr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Mr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_exrzipplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = _.exrzipplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get channel_kinds() {
    let t = _.exrzipplanjs_channel_kinds(this.__wbg_ptr);
    var e = Et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get channel_name() {
    let t, e;
    try {
      let n = _.exrzipplanjs_channel_name(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names() {
    let t = _.exrzipplanjs_channel_names(this.__wbg_ptr);
    var e = nn(t[0], t[1]);
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get counts() {
    let t = _.exrzipplanjs_counts(this.__wbg_ptr);
    var e = Et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get data_y() {
    return _.exrzipplanjs_data_y(this.__wbg_ptr);
  }
  get displayed_names() {
    let t = _.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var e = nn(t[0], t[1]);
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get height() {
    return _.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = _.exrzipplanjs_offsets(this.__wbg_ptr);
    var e = Et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get selection() {
    let t = _.exrzipplanjs_selection(this.__wbg_ptr);
    var e = Xt(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_compressed() {
    let t = _.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return _.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
  }
  get y_coordinates() {
    let t = _.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var e = Xt(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (Pt.prototype[Symbol.dispose] = Pt.prototype.free);
var be = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Ur.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ur.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_f32rangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = _.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw A(e[1]);
    return e[0] >>> 0;
  }
  get max() {
    return _.f32rangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return _.f32rangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = _.f32rangeresult_take_data(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (be.prototype[Symbol.dispose] = be.prototype.free);
var It = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Er.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Er.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_hdrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = _.hdrresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get channels() {
    return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = _.hdrresult_take_data_as_f32(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_metadata_as_f64() {
    let t = _.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
    var e = et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (It.prototype[Symbol.dispose] = It.prototype.free);
var Lt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Nr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Nr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_hdrscanlineplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = _.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get exposure() {
    return _.hdrscanlineplanjs_exposure(this.__wbg_ptr);
  }
  get gamma() {
    return _.hdrscanlineplanjs_gamma(this.__wbg_ptr);
  }
  get height() {
    return _.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = _.hdrscanlineplanjs_offsets(this.__wbg_ptr);
    var e = et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get width() {
    return _.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Lt.prototype[Symbol.dispose] = Lt.prototype.free);
var he = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Pr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Pr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_histogramresult_free(t, 0);
  }
  get counts() {
    let t = _.histogramresult_counts(this.__wbg_ptr);
    var e = Xt(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get max() {
    return _.histogramresult_max(this.__wbg_ptr);
  }
  get min() {
    return _.histogramresult_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return _.histogramresult_non_finite_count(this.__wbg_ptr) >>> 0;
  }
  get total() {
    return _.histogramresult_total(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (he.prototype[Symbol.dispose] = he.prototype.free);
var me = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Ir.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ir.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_imagestats_free(t, 0);
  }
  get max() {
    return _.imagestats_max(this.__wbg_ptr);
  }
  get mean() {
    return _.imagestats_mean(this.__wbg_ptr);
  }
  get min() {
    return _.imagestats_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return _.imagestats_non_finite_count(this.__wbg_ptr);
  }
  get std() {
    return _.imagestats_std(this.__wbg_ptr);
  }
  get total_count() {
    return _.imagestats_total_count(this.__wbg_ptr);
  }
  get valid_count() {
    return _.imagestats_valid_count(this.__wbg_ptr);
  }
};
Symbol.dispose && (me.prototype[Symbol.dispose] = me.prototype.free);
var ye = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Lr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Lr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_jpegresult_free(t, 0);
  }
  get channels() {
    return _.jpegresult_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return _.jpegresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u8() {
    let t = _.jpegresult_take_data_as_u8(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return _.jpegresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ye.prototype[Symbol.dispose] = ye.prototype.free);
var ve = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Or.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Or.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_labelresult_free(t, 0);
  }
  get count() {
    return _.labelresult_count(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return _.labelresult_height(this.__wbg_ptr) >>> 0;
  }
  take_labels_as_i32() {
    let t = _.labelresult_take_labels_as_i32(this.__wbg_ptr);
    if (t[3]) throw A(t[2]);
    var e = Xt(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return _.labelresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ve.prototype[Symbol.dispose] = ve.prototype.free);
var xe = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Br.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Br.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_lowbitpngjs_free(t, 0);
  }
  get bit_depth() {
    return _.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return _.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return _.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return _.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = _.lowbitpngjs_take_data(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  set bit_depth(t) {
    _.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
  }
  set color_type(t) {
    _.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
  }
  set height(t) {
    _.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
  }
  set width(t) {
    _.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
  }
};
Symbol.dispose && (xe.prototype[Symbol.dispose] = xe.prototype.free);
var bt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Dr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_niftidataset_free(t, 0);
  }
  decode(t) {
    let e = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
      n = m,
      o = _.niftidataset_decode(this.__wbg_ptr, e, n);
    if (o[2]) throw A(o[1]);
    return P.__wrap(o[0]);
  }
  constructor(t) {
    let e = R(t, _.__wbindgen_malloc),
      n = m,
      o = _.niftidataset_new(e, n);
    if (o[2]) throw A(o[1]);
    return ((this.__wbg_ptr = o[0]), Dr.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
var ht = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Cr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_numpydataset_free(t, 0);
  }
  decode(t) {
    let e = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
      n = m,
      o = _.numpydataset_decode(this.__wbg_ptr, e, n);
    if (o[2]) throw A(o[1]);
    return P.__wrap(o[0]);
  }
  constructor(t) {
    let e = R(t, _.__wbindgen_malloc),
      n = m,
      o = _.numpydataset_new(e, n);
    if (o[2]) throw A(o[1]);
    return ((this.__wbg_ptr = o[0]), Cr.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (ht.prototype[Symbol.dispose] = ht.prototype.free);
var Ot = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Jr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Jr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_pngresult_free(t, 0);
  }
  get bit_depth() {
    return _.pngresult_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return _.pngresult_channels(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return _.pngresult_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return _.pngresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u16() {
    let t = _.pngresult_take_data_as_u16(this.__wbg_ptr);
    var e = pr(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  get timing_convert_ms() {
    return _.pngresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return _.pngresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_read_info_ms() {
    return _.pngresult_timing_read_info_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return _.pngresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return _.pngresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Ot.prototype[Symbol.dispose] = Ot.prototype.free);
var Ae = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Hr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Hr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_pngrgba8js_free(t, 0);
  }
  get height() {
    return _.pngrgba8js_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = _.pngrgba8js_take_data(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return _.pngrgba8js_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Ae.prototype[Symbol.dispose] = Ae.prototype.free);
var je = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Xr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Xr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_psdcompositeplanjs_free(t, 0);
  }
  get compression() {
    return _.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get global_alpha() {
    return _.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
  }
  get grayscale() {
    return _.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
  }
  get height() {
    return _.psdcompositeplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get row_counts() {
    let t = _.psdcompositeplanjs_row_counts(this.__wbg_ptr);
    var e = Et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get row_offsets() {
    let t = _.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var e = et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get targets() {
    let t = _.psdcompositeplanjs_targets(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return _.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (je.prototype[Symbol.dispose] = je.prototype.free);
var Fe = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Yr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Yr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_rawrangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = _.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw A(e[1]);
    return e[0] >>> 0;
  }
  get has_range() {
    return _.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
  }
  get max() {
    return _.rawrangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return _.rawrangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = _.rawrangeresult_take_data(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  take_planes() {
    let t = _.rawrangeresult_take_planes(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
};
Symbol.dispose && (Fe.prototype[Symbol.dispose] = Fe.prototype.free);
var ke = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), $r.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_rgbalayercompositor_free(t, 0);
  }
  add_arithmetic_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = q(t, _.__wbindgen_malloc),
      d = m,
      f = _.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw A(f[0]);
  }
  add_channels_f32(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = q(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_channels_f64(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = Yt(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_channels_i16(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = ct(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_channels_i32(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = ot(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_channels_i8(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = R(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_channels_u16(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = ct(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_channels_u32(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = ot(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_channels_u8(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = R(t, _.__wbindgen_malloc),
      F = m,
      x = _.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw A(x[0]);
  }
  add_f32(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = q(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_add_f32(this.__wbg_ptr, y, v, d, f, p, u, w, g, b);
    if (h[1]) throw A(h[0]);
  }
  add_u16(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = ct(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_add_u16(this.__wbg_ptr, y, v, d, f, p, u, w, g, b);
    if (h[1]) throw A(h[0]);
  }
  add_u8(t, e, n, o, a, i, c) {
    let l = +e,
      d = +n,
      f = +o,
      p = +a,
      u = +i,
      w = +c,
      g = R(t, _.__wbindgen_malloc),
      b = m,
      y = _.rgbalayercompositor_add_u8(this.__wbg_ptr, g, b, l, d, f, p, u, w);
    if (y[1]) throw A(y[0]);
  }
  apply_brightness_mask_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = q(t, _.__wbindgen_malloc),
      d = m,
      f = _.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw A(f[0]);
  }
  begin_isolated_f32(t, e, n, o, a, i) {
    let c = +e,
      l = +n,
      d = +o,
      f = +a,
      p = +i,
      u = q(t, _.__wbindgen_malloc),
      w = m,
      g = _.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, u, w, c, l, d, f, p);
    if (g[1]) throw A(g[0]);
  }
  begin_isolated_u16(t, e, n, o, a, i) {
    let c = +e,
      l = +n,
      d = +o,
      f = +a,
      p = +i,
      u = ct(t, _.__wbindgen_malloc),
      w = m,
      g = _.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, u, w, c, l, d, f, p);
    if (g[1]) throw A(g[0]);
  }
  begin_isolated_u8(t, e, n, o, a) {
    let i = +e,
      c = +n,
      l = +o,
      d = +a,
      f = R(t, _.__wbindgen_malloc),
      p = m,
      u = _.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, f, p, i, c, l, d);
    if (u[1]) throw A(u[0]);
  }
  get covered_count() {
    return _.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
  }
  finish_isolated(t, e) {
    let n = _.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
    if (n[1]) throw A(n[0]);
  }
  isolated_add_arithmetic_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = q(t, _.__wbindgen_malloc),
      d = m,
      f = _.rgbalayercompositor_isolated_add_arithmetic_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw A(f[0]);
  }
  isolated_add_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = q(t, _.__wbindgen_malloc),
      d = m,
      f = _.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw A(f[0]);
  }
  isolated_apply_alpha_mask_f32(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = q(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_isolated_apply_alpha_mask_f32(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw A(h[0]);
  }
  isolated_apply_alpha_mask_u16(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = ct(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_isolated_apply_alpha_mask_u16(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw A(h[0]);
  }
  isolated_apply_alpha_mask_u8(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = R(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_isolated_apply_alpha_mask_u8(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw A(h[0]);
  }
  isolated_apply_direct(t, e, n) {
    let o = +t,
      a = +n,
      i = q(e, _.__wbindgen_malloc),
      c = m,
      l = _.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, o, i, c, a);
    if (l[1]) throw A(l[0]);
  }
  isolated_apply_hue(t, e, n, o, a) {
    let i = _.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, o, a);
    if (i[1]) throw A(i[0]);
  }
  isolated_apply_lut(t, e) {
    let n = +e,
      o = q(t, _.__wbindgen_malloc),
      a = m,
      i = _.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, o, a, n);
    if (i[1]) throw A(i[0]);
  }
  isolated_apply_selective_hue(t, e) {
    let n = +e,
      o = q(t, _.__wbindgen_malloc),
      a = m,
      i = _.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, o, a, n);
    if (i[1]) throw A(i[0]);
  }
  isolated_begin_masked_adjustment() {
    let t = _.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (t[1]) throw A(t[0]);
  }
  isolated_finish_masked_adjustment_f32(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = q(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw A(h[0]);
  }
  isolated_finish_masked_adjustment_u16(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = ct(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw A(h[0]);
  }
  isolated_finish_masked_adjustment_u8(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = R(t, _.__wbindgen_malloc),
      v = m,
      h = _.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw A(h[0]);
  }
  get max_value() {
    return _.rgbalayercompositor_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return _.rgbalayercompositor_min_value(this.__wbg_ptr);
  }
  constructor(t, e, n) {
    let o = _.rgbalayercompositor_new(t, e, n);
    if (o[2]) throw A(o[1]);
    return ((this.__wbg_ptr = o[0]), $r.register(this, this.__wbg_ptr, this), this);
  }
  take_data() {
    let t = _.rgbalayercompositor_take_data(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_channels(t) {
    let e = _.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
    if (e[3]) throw A(e[2]);
    var n = X(e[0], e[1]).slice();
    return (_.__wbindgen_free(e[0], e[1] * 4, 4), n);
  }
  take_isolated_surface() {
    let t = _.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (t[3]) throw A(t[2]);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (ke.prototype[Symbol.dispose] = ke.prototype.free);
var Se = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Vr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Vr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_stabilitycurveresult_free(t, 0);
  }
  get area_fractions() {
    let t = _.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var e = et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get bins() {
    let t = _.stabilitycurveresult_bins(this.__wbg_ptr);
    var e = Xt(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get object_counts() {
    let t = _.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var e = Et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get plateau_width() {
    return _.stabilitycurveresult_plateau_width(this.__wbg_ptr);
  }
  get suggested_bin() {
    return _.stabilitycurveresult_suggested_bin(this.__wbg_ptr);
  }
  get values() {
    let t = _.stabilitycurveresult_values(this.__wbg_ptr);
    var e = et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (Se.prototype[Symbol.dispose] = Se.prototype.free);
var Bt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Gr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Gr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_tgaresult_free(t, 0);
  }
  get has_alpha() {
    return _.tgaresult_has_alpha(this.__wbg_ptr) !== 0;
  }
  get height() {
    return _.tgaresult_height(this.__wbg_ptr) >>> 0;
  }
  get is_grey() {
    return _.tgaresult_is_grey(this.__wbg_ptr) !== 0;
  }
  get pixel_depth() {
    return _.tgaresult_pixel_depth(this.__wbg_ptr) >>> 0;
  }
  get run_length() {
    return _.tgaresult_run_length(this.__wbg_ptr) !== 0;
  }
  take_rgba() {
    let t = _.tgaresult_take_rgba(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return _.tgaresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Bt.prototype[Symbol.dispose] = Bt.prototype.free);
var Dt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Kr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Kr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_tifffloatstripplanjs_free(t, 0);
  }
  get bits_per_sample() {
    return _.tifffloatstripplanjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get block_count() {
    return _.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
  }
  get blocks_across() {
    return _.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
  }
  get blocks_per_unit() {
    return _.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return _.tifffloatstripplanjs_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return _.tifffloatstripplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get counts() {
    let t = _.tifffloatstripplanjs_counts(this.__wbg_ptr);
    var e = et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get height() {
    return _.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get jpeg_tables() {
    let t = _.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get lerc_additional_compression() {
    return _.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
  }
  get little_endian() {
    return _.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
  }
  get offsets() {
    let t = _.tifffloatstripplanjs_offsets(this.__wbg_ptr);
    var e = et(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get orientation() {
    return _.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
  }
  get photometric_interpretation() {
    return _.tifffloatstripplanjs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return _.tifffloatstripplanjs_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  get predictor() {
    return _.tifffloatstripplanjs_predictor(this.__wbg_ptr) >>> 0;
  }
  preview_input() {
    let t = _.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
    return Ct.__wrap(t);
  }
  get rows_per_strip() {
    return _.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return _.tifffloatstripplanjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  get strip_count() {
    return _.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return _.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return _.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return _.tifffloatstripplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Dt.prototype[Symbol.dispose] = Dt.prototype.free);
var Ct = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), qr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), qr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_tiffpreviewinput_free(t, 0);
  }
  input_ptr(t) {
    let e = _.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
    if (e[2]) throw A(e[1]);
    return e[0] >>> 0;
  }
  get memory() {
    return _.tiffpreviewinput_memory(this.__wbg_ptr);
  }
  sample(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = ot(t, _.__wbindgen_malloc),
      d = m,
      f = _.tiffpreviewinput_sample(this.__wbg_ptr, l, d, a, i, c);
    if (f[2]) throw A(f[1]);
    return Jt.__wrap(f[0]);
  }
};
Symbol.dispose && (Ct.prototype[Symbol.dispose] = Ct.prototype.free);
var Jt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Zr.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Zr.unregister(this), t);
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
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (Jt.prototype[Symbol.dispose] = Jt.prototype.free);
var mt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Qr.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_tiffregiondecoder_free(t, 0);
  }
  decode(t, e, n, o, a) {
    let i = _.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, o, a);
    if (i[2]) throw A(i[1]);
    return yt.__wrap(i[0]);
  }
  constructor(t) {
    let e = R(t, _.__wbindgen_malloc),
      n = m,
      o = _.tiffregiondecoder_new(e, n);
    return ((this.__wbg_ptr = o), Qr.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (mt.prototype[Symbol.dispose] = mt.prototype.free);
var yt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), tn.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), tn.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_tiffregionjs_free(t, 0);
  }
  get bits_per_sample() {
    return _.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get blocks_decoded() {
    return _.tiffregionjs_blocks_decoded(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return _.tiffregionjs_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return _.tiffregionjs_height(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return _.tiffregionjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = _.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return _.tiffregionjs_width(this.__wbg_ptr) >>> 0;
  }
  get x() {
    return _.tiffregionjs_x(this.__wbg_ptr) >>> 0;
  }
  get y() {
    return _.tiffregionjs_y(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (yt.prototype[Symbol.dispose] = yt.prototype.free);
var nt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), en.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), en.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = _.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get bits_per_sample() {
    return _.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return _.tiffresult_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return _.tiffresult_compression(this.__wbg_ptr) >>> 0;
  }
  get data_len() {
    return _.tiffresult_data_len(this.__wbg_ptr) >>> 0;
  }
  get direct_decode() {
    return _.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
  }
  get geo_json() {
    let t, e;
    try {
      let n = _.tiffresult_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get_data_as_f32() {
    let t = _.tiffresult_get_data_as_f32(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get_data_bytes() {
    let t = _.tiffresult_get_data_bytes(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get height() {
    return _.tiffresult_height(this.__wbg_ptr) >>> 0;
  }
  get max_value() {
    return _.tiffresult_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return _.tiffresult_min_value(this.__wbg_ptr);
  }
  get ome_xml() {
    let t, e;
    try {
      let n = _.tiffresult_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get page_directory_json() {
    let t, e;
    try {
      let n = _.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get photometric_interpretation() {
    return _.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return _.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  planes_f32() {
    let t = _.tiffresult_planes_f32(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  planes_u8() {
    let t = _.tiffresult_planes_u8(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get predictor() {
    return _.tiffresult_predictor(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return _.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return _.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return _.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get strip_byte_count_max() {
    return _.tiffresult_strip_byte_count_max(this.__wbg_ptr);
  }
  get strip_byte_count_total() {
    return _.tiffresult_strip_byte_count_total(this.__wbg_ptr);
  }
  get strip_count() {
    return _.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = _.tiffresult_take_data_as_f32(this.__wbg_ptr);
    var e = X(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u8() {
    let t = _.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var e = B(t[0], t[1]).slice();
    return (_.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get tile_count() {
    return _.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return _.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return _.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
  }
  get timing_convert_ms() {
    return _.tiffresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return _.tiffresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_metadata_ms() {
    return _.tiffresult_timing_metadata_ms(this.__wbg_ptr);
  }
  get timing_pack_ms() {
    return _.tiffresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_stats_ms() {
    return _.tiffresult_timing_stats_ms(this.__wbg_ptr);
  }
  get width() {
    return _.tiffresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
var Ht = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), rn.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), rn.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    _.__wbg_tiffstripmetadatajs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = _.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get geo_json() {
    let t, e;
    try {
      let n = _.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get ome_xml() {
    let t, e;
    try {
      let n = _.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get page_count() {
    return _.tiffstripmetadatajs_page_count(this.__wbg_ptr) >>> 0;
  }
  get page_directory_json() {
    let t, e;
    try {
      let n = _.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), E(n[0], n[1]));
    } finally {
      _.__wbindgen_free(t, e, 1);
    }
  }
  get photometric_interpretation() {
    return _.tiffstripmetadatajs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return _.tiffstripmetadatajs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Ht.prototype[Symbol.dispose] = Ht.prototype.free);
function _n(r, t, e) {
  let n, o;
  try {
    let c, l, d, f, p, u;
    try {
      ((c = R(r, _.__wbindgen_malloc)),
        (l = m),
        (d = R(t, _.__wbindgen_malloc)),
        (f = m),
        (p = D(e, _.__wbindgen_malloc, _.__wbindgen_realloc)),
        (u = m));
    } catch (g) {
      throw (
        p && _.__wbindgen_free(p, u * 1, 1),
        d && _.__wbindgen_free(d, f * 1, 1),
        c && _.__wbindgen_free(c, l * 1, 1),
        g
      );
    }
    let w = _.czi_layout(c, l, d, f, p, u);
    var a = w[0],
      i = w[1];
    if (w[3]) throw ((a = 0), (i = 0), A(w[2]));
    return ((n = a), (o = i), E(a, i));
  } finally {
    _.__wbindgen_free(n, o, 1);
  }
}
function on(r, t) {
  let e, n;
  try {
    let i, c, l, d;
    try {
      ((i = R(r, _.__wbindgen_malloc)),
        (c = m),
        (l = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc)),
        (d = m));
    } catch (p) {
      throw (l && _.__wbindgen_free(l, d * 1, 1), i && _.__wbindgen_free(i, c * 1, 1), p);
    }
    let f = _.czi_region_plan(i, c, l, d);
    var o = f[0],
      a = f[1];
    if (f[3]) throw ((o = 0), (a = 0), A(f[2]));
    return ((e = o), (n = a), E(o, a));
  } finally {
    _.__wbindgen_free(e, n, 1);
  }
}
function sn(r, t) {
  let e, n, o, a;
  try {
    ((e = R(r, _.__wbindgen_malloc)),
      (n = m),
      (o = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (a = m));
  } catch (c) {
    throw (o && _.__wbindgen_free(o, a * 1, 1), e && _.__wbindgen_free(e, n * 1, 1), c);
  }
  let i = _.decode_czi_fast(e, n, o, a);
  if (i[2]) throw A(i[1]);
  return P.__wrap(i[0]);
}
function an(r, t, e, n) {
  let o, a, i, c, l, d, f, p;
  try {
    ((o = R(r, _.__wbindgen_malloc)),
      (a = m),
      (i = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (c = m),
      (l = R(e, _.__wbindgen_malloc)),
      (d = m),
      (f = ot(n, _.__wbindgen_malloc)),
      (p = m));
  } catch (w) {
    throw (
      f && _.__wbindgen_free(f, p * 4, 4),
      l && _.__wbindgen_free(l, d * 1, 1),
      i && _.__wbindgen_free(i, c * 1, 1),
      o && _.__wbindgen_free(o, a * 1, 1),
      w
    );
  }
  let u = _.decode_czi_region(o, a, i, c, l, d, f, p);
  if (u[2]) throw A(u[1]);
  return P.__wrap(u[0]);
}
function cn(r, t) {
  let e = +t,
    n = R(r, _.__wbindgen_malloc),
    o = m,
    a = _.decode_dicom_fast(n, o, e);
  if (a[2]) throw A(a[1]);
  return P.__wrap(a[0]);
}
function sr(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_exr_fast(t, e);
  if (n[2]) throw A(n[1]);
  return wt.__wrap(n[0]);
}
function ir(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_exr_planar_fast(t, e);
  if (n[2]) throw A(n[1]);
  return wt.__wrap(n[0]);
}
function ln(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_fits_fast(t, e);
  if (n[2]) throw A(n[1]);
  return P.__wrap(n[0]);
}
function ar(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_hdr_fast(t, e);
  if (n[2]) throw A(n[1]);
  return It.__wrap(n[0]);
}
function fn(r, t) {
  let e, n, o, a;
  try {
    ((e = R(r, _.__wbindgen_malloc)),
      (n = m),
      (o = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (a = m));
  } catch (c) {
    throw (o && _.__wbindgen_free(o, a * 1, 1), e && _.__wbindgen_free(e, n * 1, 1), c);
  }
  let i = _.decode_lif_fast(e, n, o, a);
  if (i[2]) throw A(i[1]);
  return P.__wrap(i[0]);
}
function dn(r, t, e, n, o) {
  let a = +n,
    i,
    c,
    l,
    d,
    f,
    p,
    u,
    w;
  try {
    ((i = R(r, _.__wbindgen_malloc)),
      (c = m),
      (l = Yt(t, _.__wbindgen_malloc)),
      (d = m),
      (f = ot(e, _.__wbindgen_malloc)),
      (p = m),
      (u = D(o, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (w = m));
  } catch (b) {
    throw (
      u && _.__wbindgen_free(u, w * 1, 1),
      f && _.__wbindgen_free(f, p * 4, 4),
      l && _.__wbindgen_free(l, d * 8, 8),
      i && _.__wbindgen_free(i, c * 1, 1),
      b
    );
  }
  let g = _.decode_lif_ranged(i, c, l, d, f, p, a, u, w);
  if (g[2]) throw A(g[1]);
  return P.__wrap(g[0]);
}
function gn(r, t) {
  let e, n, o, a;
  try {
    ((e = R(r, _.__wbindgen_malloc)),
      (n = m),
      (o = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (a = m));
  } catch (c) {
    throw (o && _.__wbindgen_free(o, a * 1, 1), e && _.__wbindgen_free(e, n * 1, 1), c);
  }
  let i = _.decode_nd2_fast(e, n, o, a);
  if (i[2]) throw A(i[1]);
  return P.__wrap(i[0]);
}
function pn(r, t, e, n, o) {
  let a = +n,
    i,
    c,
    l,
    d,
    f,
    p,
    u,
    w;
  try {
    ((i = R(r, _.__wbindgen_malloc)),
      (c = m),
      (l = Yt(t, _.__wbindgen_malloc)),
      (d = m),
      (f = ot(e, _.__wbindgen_malloc)),
      (p = m),
      (u = D(o, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (w = m));
  } catch (b) {
    throw (
      u && _.__wbindgen_free(u, w * 1, 1),
      f && _.__wbindgen_free(f, p * 4, 4),
      l && _.__wbindgen_free(l, d * 8, 8),
      i && _.__wbindgen_free(i, c * 1, 1),
      b
    );
  }
  let g = _.decode_nd2_ranged(i, c, l, d, f, p, a, u, w);
  if (g[2]) throw A(g[1]);
  return P.__wrap(g[0]);
}
function un(r, t) {
  let e, n, o, a;
  try {
    ((e = R(r, _.__wbindgen_malloc)),
      (n = m),
      (o = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (a = m));
  } catch (c) {
    throw (o && _.__wbindgen_free(o, a * 1, 1), e && _.__wbindgen_free(e, n * 1, 1), c);
  }
  let i = _.decode_netcdf_fast(e, n, o, a);
  if (i[2]) throw A(i[1]);
  return P.__wrap(i[0]);
}
function wn(r, t, e, n, o) {
  let a = +n,
    i,
    c,
    l,
    d,
    f,
    p,
    u,
    w;
  try {
    ((i = R(r, _.__wbindgen_malloc)),
      (c = m),
      (l = Yt(t, _.__wbindgen_malloc)),
      (d = m),
      (f = ot(e, _.__wbindgen_malloc)),
      (p = m),
      (u = D(o, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (w = m));
  } catch (b) {
    throw (
      u && _.__wbindgen_free(u, w * 1, 1),
      f && _.__wbindgen_free(f, p * 4, 4),
      l && _.__wbindgen_free(l, d * 8, 8),
      i && _.__wbindgen_free(i, c * 1, 1),
      b
    );
  }
  let g = _.decode_nifti_ranged(i, c, l, d, f, p, a, u, w);
  if (g[2]) throw A(g[1]);
  return P.__wrap(g[0]);
}
function bn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_npy_display_fast(t, e);
  if (n[2]) throw A(n[1]);
  return P.__wrap(n[0]);
}
function hn(r, t, e, n, o) {
  let a = +n,
    i,
    c,
    l,
    d,
    f,
    p,
    u,
    w;
  try {
    ((i = R(r, _.__wbindgen_malloc)),
      (c = m),
      (l = Yt(t, _.__wbindgen_malloc)),
      (d = m),
      (f = ot(e, _.__wbindgen_malloc)),
      (p = m),
      (u = D(o, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (w = m));
  } catch (b) {
    throw (
      u && _.__wbindgen_free(u, w * 1, 1),
      f && _.__wbindgen_free(f, p * 4, 4),
      l && _.__wbindgen_free(l, d * 8, 8),
      i && _.__wbindgen_free(i, c * 1, 1),
      b
    );
  }
  let g = _.decode_npy_ranged(i, c, l, d, f, p, a, u, w);
  if (g[2]) throw A(g[1]);
  return P.__wrap(g[0]);
}
function mn(r, t) {
  let e = +t,
    n = R(r, _.__wbindgen_malloc),
    o = m,
    a = _.decode_pfm_display_fast(n, o, e);
  if (a[2]) throw A(a[1]);
  return P.__wrap(a[0]);
}
function cr(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_png16_fast(t, e);
  if (n[2]) throw A(n[1]);
  return Ot.__wrap(n[0]);
}
function yn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_ppm_display_fast(t, e);
  if (n[2]) throw A(n[1]);
  return P.__wrap(n[0]);
}
function vn(r, t) {
  let e, n, o, a;
  try {
    ((e = R(r, _.__wbindgen_malloc)),
      (n = m),
      (o = D(t, _.__wbindgen_malloc, _.__wbindgen_realloc)),
      (a = m));
  } catch (c) {
    throw (o && _.__wbindgen_free(o, a * 1, 1), e && _.__wbindgen_free(e, n * 1, 1), c);
  }
  let i = _.decode_sdt_fast(e, n, o, a);
  if (i[2]) throw A(i[1]);
  return P.__wrap(i[0]);
}
function xn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_sgi_fast(t, e);
  if (n[2]) throw A(n[1]);
  return P.__wrap(n[0]);
}
function An(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_tga_rgba(t, e);
  if (n[2]) throw A(n[1]);
  return Bt.__wrap(n[0]);
}
function jn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_tiff(t, e);
  if (n[2]) throw A(n[1]);
  return nt.__wrap(n[0]);
}
function Fn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_tiff_fast(t, e);
  if (n[2]) throw A(n[1]);
  return nt.__wrap(n[0]);
}
function kn(r, t) {
  let e = +t,
    n = R(r, _.__wbindgen_malloc),
    o = m,
    a = _.decode_tiff_page(n, o, e);
  if (a[2]) throw A(a[1]);
  return nt.__wrap(a[0]);
}
function Sn(r, t) {
  let e = +t,
    n = R(r, _.__wbindgen_malloc),
    o = m,
    a = _.decode_tiff_page_fast(n, o, e);
  if (a[2]) throw A(a[1]);
  return nt.__wrap(a[0]);
}
function zn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.decode_tiff_preview(t, e);
  if (n[2]) throw A(n[1]);
  return nt.__wrap(n[0]);
}
function Rn(r, t, e, n, o, a) {
  let i = +t,
    c = +e,
    l = +n,
    d = +o,
    f = +a,
    p = R(r, _.__wbindgen_malloc),
    u = m,
    w = _.decode_tiff_region(p, u, i, c, l, d, f);
  if (w[2]) throw A(w[1]);
  return yt.__wrap(w[0]);
}
function lr(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.exr_zip_f32_plan(t, e);
  if (n[2]) throw A(n[1]);
  return n[0] === 0 ? void 0 : Pt.__wrap(n[0]);
}
function Tn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.hdr_scanline_plan(t, e);
  if (n[2]) throw A(n[1]);
  return Lt.__wrap(n[0]);
}
function Wn(r) {
  let t = q(r, _.__wbindgen_malloc),
    e = m,
    n = _.scalar_range_f32(t, e);
  var o = et(n[0], n[1]).slice();
  return (_.__wbindgen_free(n[0], n[1] * 8, 8), o);
}
function Mn(r) {
  let t = ct(r, _.__wbindgen_malloc),
    e = m,
    n = _.scalar_range_u16(t, e);
  var o = et(n[0], n[1]).slice();
  return (_.__wbindgen_free(n[0], n[1] * 8, 8), o);
}
function Un(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.scalar_range_u8(t, e);
  var o = et(n[0], n[1]).slice();
  return (_.__wbindgen_free(n[0], n[1] * 8, 8), o);
}
function En(r, t) {
  let e = +t;
  var n = R(r, _.__wbindgen_malloc),
    o = m;
  _.swap_sample_bytes(n, o, r, e);
}
function fr(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.tiff_float_strip_plan(t, e);
  return n === 0 ? void 0 : Dt.__wrap(n);
}
function Nn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.tiff_page_count(t, e);
  if (n[2]) throw A(n[1]);
  return n[0] >>> 0;
}
function dr(r) {
  let t, e;
  try {
    let n = R(r, _.__wbindgen_malloc),
      o = m,
      a = _.tiff_page_directory(n, o);
    return ((t = a[0]), (e = a[1]), E(a[0], a[1]));
  } finally {
    _.__wbindgen_free(t, e, 1);
  }
}
function gr(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m;
  return _.tiff_preview_reduction(t, e) >>> 0;
}
function Pn(r) {
  let t = R(r, _.__wbindgen_malloc),
    e = m,
    n = _.tiff_strip_metadata(t, e);
  if (n[2]) throw A(n[1]);
  return Ht.__wrap(n[0]);
}
function io() {
  return {
    __proto__: null,
    './tiff_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, n) {
        new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(B(t, e));
      },
      __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
        return _.memory;
      },
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
        throw new Error(E(t, e));
      },
      __wbg_error_757e9472f8410341: function (t, e) {
        let n, o;
        try {
          ((n = t), (o = e), console.error(E(t, e)));
        } finally {
          _.__wbindgen_free(n, o, 1);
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
        t.set(pr(e, n));
      },
      __wbg_set_d0e2abd6ed08e04c: function (t, e, n) {
        t.set(X(e, n));
      },
      __wbg_set_feb3714f475485ba: function (t, e, n) {
        t.set(B(e, n));
      },
      __wbg_stack_575c4e0918581b9c: function (t, e) {
        let n = e.stack,
          o = D(n, _.__wbindgen_malloc, _.__wbindgen_realloc),
          a = m;
        (or().setInt32((t >>> 0) + 4, a, !0), or().setInt32((t >>> 0) + 0, o, !0));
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
        return E(t, e);
      },
      __wbindgen_init_externref_table: function () {
        let t = _.__wbindgen_externrefs;
        (t.set(0, void 0),
          t.set(1024, void 0),
          t.set(1025, null),
          t.set(1026, !0),
          t.set(1027, !1));
      },
    },
  };
}
var Rr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_decodedarray_free(r, 1)),
  Tr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_demosaicresult_free(r, 1)),
  Wr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_exrresult_free(r, 1)),
  Mr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_exrzipplanjs_free(r, 1)),
  Ur =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_f32rangeresult_free(r, 1)),
  Er =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_hdrresult_free(r, 1)),
  Nr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_hdrscanlineplanjs_free(r, 1)),
  Pr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_histogramresult_free(r, 1)),
  Ir =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_imagestats_free(r, 1)),
  Lr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_jpegresult_free(r, 1)),
  Or =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_labelresult_free(r, 1)),
  Br =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_lowbitpngjs_free(r, 1)),
  Dr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_niftidataset_free(r, 1)),
  Cr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_numpydataset_free(r, 1)),
  Jr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_pngresult_free(r, 1)),
  Hr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_pngrgba8js_free(r, 1)),
  Xr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_psdcompositeplanjs_free(r, 1)),
  Yr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_rawrangeresult_free(r, 1)),
  $r =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_rgbalayercompositor_free(r, 1)),
  Vr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_stabilitycurveresult_free(r, 1)),
  Gr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tgaresult_free(r, 1)),
  Kr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tifffloatstripplanjs_free(r, 1)),
  qr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffpreviewinput_free(r, 1)),
  Zr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffpreviewrangeresult_free(r, 1)),
  Qr =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffregiondecoder_free(r, 1)),
  tn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffregionjs_free(r, 1)),
  en =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffresult_free(r, 1)),
  rn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => _.__wbg_tiffstripmetadatajs_free(r, 1));
function X(r, t) {
  return ((r = r >>> 0), In().subarray(r / 4, r / 4 + t));
}
function et(r, t) {
  return ((r = r >>> 0), Ln().subarray(r / 8, r / 8 + t));
}
function Xt(r, t) {
  return ((r = r >>> 0), ao().subarray(r / 4, r / 4 + t));
}
function nn(r, t) {
  r = r >>> 0;
  let e = or(),
    n = [];
  for (let o = r; o < r + 4 * t; o += 4) n.push(_.__wbindgen_externrefs.get(e.getUint32(o, !0)));
  return (_.__externref_drop_slice(r, t), n);
}
function pr(r, t) {
  return ((r = r >>> 0), On().subarray(r / 2, r / 2 + t));
}
function Et(r, t) {
  return ((r = r >>> 0), Bn().subarray(r / 4, r / 4 + t));
}
function B(r, t) {
  return ((r = r >>> 0), ut().subarray(r / 1, r / 1 + t));
}
var at = null;
function or() {
  return (
    (at === null ||
      at.buffer.detached === !0 ||
      (at.buffer.detached === void 0 && at.buffer !== _.memory.buffer)) &&
      (at = new DataView(_.memory.buffer)),
    at
  );
}
var zt = null;
function In() {
  return ((zt === null || zt.byteLength === 0) && (zt = new Float32Array(_.memory.buffer)), zt);
}
var Rt = null;
function Ln() {
  return ((Rt === null || Rt.byteLength === 0) && (Rt = new Float64Array(_.memory.buffer)), Rt);
}
var Tt = null;
function ao() {
  return ((Tt === null || Tt.byteLength === 0) && (Tt = new Int32Array(_.memory.buffer)), Tt);
}
function E(r, t) {
  return ((r = r >>> 0), lo(ut().subarray(r, r + t)));
}
var Wt = null;
function On() {
  return ((Wt === null || Wt.byteLength === 0) && (Wt = new Uint16Array(_.memory.buffer)), Wt);
}
var Mt = null;
function Bn() {
  return ((Mt === null || Mt.byteLength === 0) && (Mt = new Uint32Array(_.memory.buffer)), Mt);
}
var Ut = null;
function ut() {
  return ((Ut === null || Ut.byteLength === 0) && (Ut = new Uint8Array(_.memory.buffer)), Ut);
}
function ct(r, t) {
  let e = t(r.length * 2, 2) >>> 0;
  return (On().set(r, e / 2), (m = r.length), e);
}
function ot(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (Bn().set(r, e / 4), (m = r.length), e);
}
function R(r, t) {
  let e = t(r.length * 1, 1) >>> 0;
  return (ut().set(r, e / 1), (m = r.length), e);
}
function q(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (In().set(r, e / 4), (m = r.length), e);
}
function Yt(r, t) {
  let e = t(r.length * 8, 8) >>> 0;
  return (Ln().set(r, e / 8), (m = r.length), e);
}
function D(r, t, e) {
  if (e === void 0) {
    let c = Nt.encode(r),
      l = t(c.length, 1) >>> 0;
    return (
      ut()
        .subarray(l, l + c.length)
        .set(c),
      (m = c.length),
      l
    );
  }
  let n = r.length,
    o = t(n, 1) >>> 0,
    a = ut(),
    i = 0;
  for (; i < n; i++) {
    let c = r.charCodeAt(i);
    if (c > 127) break;
    a[o + i] = c;
  }
  if (i !== n) {
    (i !== 0 && (r = r.slice(i)), (o = e(o, n, (n = i + r.length * 3), 1) >>> 0));
    let c = ut().subarray(o + i, o + n),
      l = Nt.encodeInto(r, c);
    ((i += l.written), (o = e(o, n, i, 1) >>> 0));
  }
  return ((m = i), o);
}
function A(r) {
  let t = _.__wbindgen_externrefs.get(r);
  return (_.__externref_table_dealloc(r), t);
}
var ue = new TextDecoder('utf-8', { ignoreBOM: !0 });
ue.decode();
var co = 2146435072,
  _r = 0;
function lo(r) {
  return (
    (_r += r.length),
    _r >= co && ((ue = new TextDecoder('utf-8', { ignoreBOM: !0 })), ue.decode(), (_r = r.length)),
    ue.decode(r)
  );
}
var Nt = new TextEncoder();
'encodeInto' in Nt ||
  (Nt.encodeInto = function (r, t) {
    let e = Nt.encode(r);
    return (t.set(e), { read: r.length, written: e.length });
  });
var m = 0,
  fo,
  go,
  _;
function po(r, t) {
  return (
    (go = r),
    (_ = r.exports),
    (fo = t),
    (at = null),
    (zt = null),
    (Rt = null),
    (Tt = null),
    (Wt = null),
    (Mt = null),
    (Ut = null),
    _.__wbindgen_start(),
    _
  );
}
async function uo(r, t) {
  if (typeof Response == 'function' && r instanceof Response) {
    if (!r.ok)
      throw new Error(`failed to fetch Wasm: ${r.status} ${r.statusText} fetching '${r.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(r, t);
      } catch (o) {
        if (e(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            o
          );
        else throw o;
      }
    let n = await r.arrayBuffer();
    return await WebAssembly.instantiate(n, t);
  } else {
    let n = await WebAssembly.instantiate(r, t);
    return n instanceof WebAssembly.Instance ? { instance: n, module: r } : n;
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
var St;
async function ur(r) {
  return _ !== void 0
    ? _
    : (St === void 0 &&
        ((St = wo(r)),
        St.catch(() => {
          St = void 0;
        })),
      St);
}
async function wo(r) {
  (r !== void 0 &&
    (Object.getPrototypeOf(r) === Object.prototype
      ? ({ module_or_path: r } = r)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    r === void 0 && (r = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = io();
  (typeof r == 'string' ||
    (typeof Request == 'function' && r instanceof Request) ||
    (typeof URL == 'function' && r instanceof URL)) &&
    (r = fetch(r));
  let { instance: e, module: n } = await uo(await r, t);
  return po(e, n);
}
function Dn(r) {
  let t = 524288 / r.BYTES_PER_ELEMENT,
    e = r instanceof Float32Array ? 1 / 0 : r instanceof Uint16Array ? 65535 : 255,
    n = 1 / 0,
    o = -1 / 0,
    a = 0;
  for (let i = 0; i < r.length; i += t) {
    let c = r.subarray(i, i + t),
      [l, d, f] = c instanceof Float32Array ? Wn(c) : c instanceof Uint16Array ? Mn(c) : Un(c);
    if ((l < n && (n = l), d > o && (o = d), (a += f), n === 0 && o === e)) break;
  }
  return { min: n, max: o, validCount: r.length - a, nonFiniteCount: a };
}
function bo(r) {
  return Array.isArray(r) ? r[0] : r;
}
function Cn(r, t) {
  let e = bo(r);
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
function Jn(r, t, e) {
  for (let o = 0; o < r.length; o += 524288) e(r.subarray(o, o + 524288), t);
}
function wr(r, t, e, n) {
  return r === 3 && t === 2 && e === 1 && (n === 8 || n === 16);
}
function ho(r, t, e = !1) {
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
    i = r.photometric_interpretation;
  if (!(a === 1 && i === 1) && !wr(a, i, o, n)) return null;
  let c =
    o === 1 && n === 8
      ? Uint8Array
      : o === 1 && n === 16
        ? Uint16Array
        : o === 3 && n === 32
          ? Float32Array
          : null;
  if (!c) return null;
  let { width: l, height: d, offsets: f, counts: p } = r,
    u = r.rows_per_strip,
    w = f[0],
    g = l * d * a,
    b = a * c.BYTES_PER_ELEMENT,
    y = g * c.BYTES_PER_ELEMENT,
    v = r.tile_width || 0,
    h = r.tile_length || 0,
    F = v ? Math.ceil(l / v) : 1;
  if (
    !l ||
    !d ||
    !u ||
    !Number.isSafeInteger(y) ||
    y > t ||
    p.length !== f.length ||
    f.length !== F * Math.ceil(d / u)
  )
    return null;
  if (v) {
    let x = v * h * b;
    if (u !== h || !Number.isSafeInteger(x) || x > t) return null;
    for (let k = 0; k < f.length; k++)
      if (p[k] !== x || !Number.isSafeInteger(f[k]) || f[k] < 0 || f[k] > t - x) return null;
  } else {
    let x = l * b;
    if (!Number.isSafeInteger(w) || w < 0 || w + y > t) return null;
    for (let k = 0; k < f.length; k++)
      if (f[k] !== w + k * u * x || p[k] !== Math.min(u, d - k * u) * x) return null;
  }
  return {
    Carrier: c,
    width: l,
    height: d,
    channels: a,
    photo: i,
    bits: n,
    format: o,
    first: w,
    length: g,
    byteLength: y,
    rows: u,
    counts: p,
    offsets: f,
    tileWidth: v,
    tileLength: h,
    pixelBytes: b,
    across: F,
  };
}
function mo(r, t) {
  let {
      width: e,
      height: n,
      tileWidth: o,
      tileLength: a,
      offsets: i,
      pixelBytes: c,
      across: l,
      byteLength: d,
    } = t,
    f = new Uint8Array(d),
    p = e * c,
    u = o * c;
  for (let w = 0; w < i.length; w++) {
    let g = (w % l) * o,
      b = Math.floor(w / l) * a,
      y = Math.min(o, e - g) * c,
      v = Math.min(a, n - b),
      h = i[w],
      F = b * p + g * c;
    for (let x = 0; x < v; x++, h += u, F += p) f.set(new Uint8Array(r, h, y), F);
  }
  return f.buffer;
}
function Hn(r, t, e, n, o, a) {
  let i = ho(e, r.byteLength, !!a);
  if (!i) return null;
  let {
      Carrier: c,
      width: l,
      height: d,
      channels: f,
      photo: p,
      bits: u,
      format: w,
      first: g,
      length: b,
      byteLength: y,
      rows: v,
      counts: h,
      tileWidth: F,
      tileLength: x,
    } = i,
    k = n(t);
  try {
    if (k.page_count !== 1 || k.photometric_interpretation !== p) return null;
    let W = !e.little_endian && u > 8 ? u / 8 : 0,
      M = !F && !W && g % c.BYTES_PER_ELEMENT === 0,
      T = M ? new c(r, g, b) : new c(F ? mo(r, i) : r.slice(g, g + y));
    (W === 2 || W === 4) && Jn(new Uint8Array(T.buffer), W, a);
    let [L, U] = F
      ? ['native TIFF tiles', 'decode-tiff-native-tiles']
      : M
        ? ['native TIFF view', 'decode-tiff-native-view']
        : W
          ? ['TIFF byte swap', 'decode-tiff-byte-swap']
          : ['native TIFF aligned copy', 'decode-tiff-aligned-copy'];
    return {
      pageIndex: 0,
      pageCount: 1,
      width: l,
      height: d,
      channels: f,
      bitsPerSample: u,
      sampleFormat: w,
      sampleKind: u === 8 ? 1 : u === 16 ? 3 : 0,
      compression: 1,
      predictor: 1,
      photometricInterpretation: p,
      planarConfiguration: 1,
      rowsPerStrip: k.rows_per_strip ?? (F ? d : v),
      stripCount: F ? 0 : h.length,
      stripByteCountTotal: F ? 0 : y,
      stripByteCountMax: F ? 0 : h[0],
      tileWidth: F,
      tileLength: x,
      tileCount: F ? h.length : 0,
      directDecode: !F,
      data: T,
      rasters: f === 1 ? [T] : [],
      min: NaN,
      max: NaN,
      allTagsJson: k.all_tags_json,
      omeXml: k.ome_xml || void 0,
      geoJson: k.geo_json || void 0,
      pageDirectoryJson: k.page_directory_json || void 0,
      decodedWith: L,
      decodeTimings: [{ name: U, durationMs: performance.now() - o }],
    };
  } finally {
    k.free();
  }
}
var Xn = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4, 0, 0, 8, 8, 8],
  Yn = new Set([330, 34665, 34853, 40965]);
async function yo(r, t) {
  let e = r.total;
  if (e < 16) return null;
  await r.whenAvailable(16);
  let n = r.bytes;
  if (!n) return null;
  let o = new DataView(n.buffer, n.byteOffset, n.byteLength),
    a = o.getUint16(0);
  if (a !== 18761 && a !== 19789) return null;
  let i = a === 18761,
    c = o.getUint16(2, i),
    l = c === 43;
  if ((!l && c !== 42) || (l && (o.getUint16(4, i) !== 8 || o.getUint16(6, i) !== 0))) return null;
  let d = M => {
      if (!l) return o.getUint32(M, i);
      let T = o.getBigUint64(M, i);
      return T > BigInt(Number.MAX_SAFE_INTEGER) ? Number.POSITIVE_INFINITY : Number(T);
    },
    f = d(l ? 8 : 4),
    p = l ? 8 : 2,
    u = l ? 20 : 12,
    w = l ? 8 : 4;
  if (f < (l ? 16 : 8) || f + p > e) return null;
  let g = t && f >= n.length ? f : 0;
  if (g && e - g > 4 * 1024 * 1024) return null;
  let b = g ? await t(g) : n;
  g && (o = new DataView(b.buffer, b.byteOffset, b.byteLength));
  let y = f - g;
  if (y + p > b.length) return null;
  g || (await r.whenAvailable(f + p));
  let v = l ? d(y) : o.getUint16(y, i);
  if (!Number.isFinite(v) || v === 0 || v > 4096) return null;
  let h = f + p + v * u + w;
  if (h > e || h - g > b.length) return null;
  g || (await r.whenAvailable(h));
  let F = h,
    x = !0,
    k = f >= 512 * 1024 ? [] : null;
  for (let M = 0; M < v; M++) {
    let T = y + p + M * u,
      L = o.getUint16(T, i),
      U = o.getUint16(T + 2, i),
      tt = l ? d(T + 4) : o.getUint32(T + 4, i),
      O = Xn[U] || 0;
    if (!O || !Number.isFinite(tt)) return null;
    (Yn.has(L) || U === 13 || U === 18) && (x = !1);
    let K = tt * O;
    if (K > w) {
      let kt = T + (l ? 12 : 8),
        it = d(kt);
      (it < h && (k = null), k?.push(kt + g));
      let pt = it + K;
      if (!Number.isFinite(pt) || pt > e) return null;
      F = Math.max(F, pt);
    }
  }
  return F - g > b.length || (g && !k) || (d(h - g - w) !== 0 && (x = !1), g && !x)
    ? null
    : {
        needed: F,
        singleImage: x,
        metadata: () => {
          if (!x || !k || F - f > 4 * 1024 * 1024) return n.subarray(0, F);
          let M = l ? 16 : 8,
            T = f - M,
            L = new Uint8Array(F - T);
          (L.set(n.subarray(0, M)), L.set(b.subarray(y, F - g), M));
          let U = new DataView(L.buffer),
            tt = (O, K) => {
              l ? U.setBigUint64(O, BigInt(K), i) : U.setUint32(O, K, i);
            };
          tt(l ? 8 : 4, M);
          for (let O of k) tt(O - T, d(O - g) - T);
          return L;
        },
        tailOffset: g,
        headerBytes: l ? 16 : 8,
      };
}
async function br(r) {
  let t = await yo({
    bytes: r,
    total: r.length,
    received: r.length,
    error: null,
    whenAvailable: () => Promise.resolve(),
  });
  return t?.singleImage ? t.metadata() : (t && Ao(r)) || r;
}
var vo = 64 * 1024 * 1024,
  xo = 1 << 20;
function Ao(r) {
  let t = r.length;
  if (t < 16) return null;
  let e = new DataView(r.buffer, r.byteOffset, r.byteLength),
    n = e.getUint16(0);
  if (n !== 18761 && n !== 19789) return null;
  let o = n === 18761,
    a = e.getUint16(2, o),
    i = a === 43;
  if (!i && a !== 42) return null;
  let c = i ? 16 : 8,
    l = i ? 8 : 2,
    d = i ? 20 : 12,
    f = i ? 8 : 4,
    p = k => {
      if (!i) return e.getUint32(k, o);
      let W = e.getBigUint64(k, o);
      return W > BigInt(Number.MAX_SAFE_INTEGER) ? Number.POSITIVE_INFINITY : Number(W);
    },
    u = k => (k + 7) & -8,
    w = [],
    g = new Set(),
    b = c;
  for (let k = p(i ? 8 : 4); k !== 0;) {
    if (!Number.isFinite(k) || k < c || k + l > t || g.has(k) || w.length >= xo) return null;
    g.add(k);
    let W = i ? p(k) : e.getUint16(k, o);
    if (!Number.isFinite(W) || W === 0 || W > 4096) return null;
    let M = l + W * d + f;
    if (k + M > t) return null;
    let T = [];
    for (let L = 0; L < W; L++) {
      let U = k + l + L * d,
        tt = e.getUint16(U, o),
        O = e.getUint16(U + 2, o),
        K = i ? p(U + 4) : e.getUint32(U + 4, o),
        kt = Xn[O] || 0;
      if (!kt || !Number.isFinite(K) || Yn.has(tt) || O === 13 || O === 18) return null;
      let it = K * kt;
      if (it > f) {
        let pt = U + (i ? 12 : 8),
          nr = p(pt);
        if (!Number.isFinite(nr) || nr + it > t) return null;
        (T.push({ pointer: pt, start: nr, length: it }), (b += u(it)));
      }
    }
    if ((w.push({ offset: k, length: M, values: T }), (b += u(M)), b > vo)) return null;
    k = p(k + M - f);
  }
  if (w.length < 2 || b > t / 2) return null;
  let y = new Uint8Array(b),
    v = new DataView(y.buffer),
    h = (k, W) => {
      i ? v.setBigUint64(k, BigInt(W), o) : v.setUint32(k, W, o);
    };
  y.set(r.subarray(0, c));
  let F = [],
    x = c;
  for (let k of w)
    (F.push(x), y.set(r.subarray(k.offset, k.offset + k.length), x), (x += u(k.length)));
  return (
    h(i ? 8 : 4, F[0]),
    w.forEach((k, W) => {
      let M = F[W];
      h(M + k.length - f, W + 1 < F.length ? F[W + 1] : 0);
      for (let T of k.values)
        (y.set(r.subarray(T.start, T.start + T.length), x),
          h(M + (T.pointer - k.offset), x),
          (x += u(T.length)));
    }),
    y
  );
}
var Js = 1024 * 1024;
function $n(r, t) {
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
var qt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Vn.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Vn.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    j.__wbg_jxldecoded_free(t, 0);
  }
  get bits_per_sample() {
    return j.jxldecoded_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return j.jxldecoded_channels(this.__wbg_ptr) >>> 0;
  }
  get data_len() {
    return j.jxldecoded_data_len(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return j.jxldecoded_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return j.jxldecoded_data_min(this.__wbg_ptr);
  }
  get format_label() {
    let t, e;
    try {
      let n = j.jxldecoded_format_label(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), rt(n[0], n[1]));
    } finally {
      j.__wbindgen_free(t, e, 1);
    }
  }
  get height() {
    return j.jxldecoded_height(this.__wbg_ptr) >>> 0;
  }
  get metadata_json() {
    let t, e;
    try {
      let n = j.jxldecoded_metadata_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), rt(n[0], n[1]));
    } finally {
      j.__wbindgen_free(t, e, 1);
    }
  }
  get non_finite_count() {
    return j.jxldecoded_non_finite_count(this.__wbg_ptr);
  }
  get sample_format() {
    return j.jxldecoded_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return j.jxldecoded_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get source_numeric_type() {
    let t, e;
    try {
      let n = j.jxldecoded_source_numeric_type(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), rt(n[0], n[1]));
    } finally {
      j.__wbindgen_free(t, e, 1);
    }
  }
  take_data_as_f32() {
    let t = j.jxldecoded_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw Zn(t[2]);
    var e = mr(t[0], t[1]).slice();
    return (j.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get type_max() {
    return j.jxldecoded_type_max(this.__wbg_ptr);
  }
  get type_min() {
    return j.jxldecoded_type_min(this.__wbg_ptr);
  }
  get valid_count() {
    return j.jxldecoded_valid_count(this.__wbg_ptr);
  }
  get width() {
    return j.jxldecoded_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (qt.prototype[Symbol.dispose] = qt.prototype.free);
var Re = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), Gn.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Gn.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    j.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = j.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), rt(n[0], n[1]));
    } finally {
      j.__wbindgen_free(t, e, 1);
    }
  }
  get bits_per_sample() {
    return j.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return j.tiffresult_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return j.tiffresult_compression(this.__wbg_ptr) >>> 0;
  }
  get data_len() {
    return j.tiffresult_data_len(this.__wbg_ptr) >>> 0;
  }
  get direct_decode() {
    return j.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
  }
  get geo_json() {
    let t, e;
    try {
      let n = j.tiffresult_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), rt(n[0], n[1]));
    } finally {
      j.__wbindgen_free(t, e, 1);
    }
  }
  get_data_as_f32() {
    let t = j.tiffresult_get_data_as_f32(this.__wbg_ptr);
    var e = mr(t[0], t[1]).slice();
    return (j.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get height() {
    return j.tiffresult_height(this.__wbg_ptr) >>> 0;
  }
  get max_value() {
    return j.tiffresult_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return j.tiffresult_min_value(this.__wbg_ptr);
  }
  get ome_xml() {
    let t, e;
    try {
      let n = j.tiffresult_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), rt(n[0], n[1]));
    } finally {
      j.__wbindgen_free(t, e, 1);
    }
  }
  get page_directory_json() {
    let t, e;
    try {
      let n = j.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), rt(n[0], n[1]));
    } finally {
      j.__wbindgen_free(t, e, 1);
    }
  }
  get photometric_interpretation() {
    return j.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return j.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  get predictor() {
    return j.tiffresult_predictor(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return j.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return j.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return j.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get strip_byte_count_max() {
    return j.tiffresult_strip_byte_count_max(this.__wbg_ptr);
  }
  get strip_byte_count_total() {
    return j.tiffresult_strip_byte_count_total(this.__wbg_ptr);
  }
  get strip_count() {
    return j.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = j.tiffresult_take_data_as_f32(this.__wbg_ptr);
    var e = mr(t[0], t[1]).slice();
    return (j.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u8() {
    let t = j.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var e = Fo(t[0], t[1]).slice();
    return (j.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get tile_count() {
    return j.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return j.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return j.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return j.tiffresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Re.prototype[Symbol.dispose] = Re.prototype.free);
function qn(r) {
  let t = So(r, j.__wbindgen_malloc),
    e = Zt,
    n = j.decode_jxl_fast(t, e);
  if (n[2]) throw Zn(n[1]);
  return qt.__wrap(n[0]);
}
function jo() {
  return {
    __proto__: null,
    './jxl_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
        throw new Error(rt(t, e));
      },
      __wbg_error_757e9472f8410341: function (t, e) {
        let n, o;
        try {
          ((n = t), (o = e), console.error(rt(t, e)));
        } finally {
          j.__wbindgen_free(n, o, 1);
        }
      },
      __wbg_new_bb74001155cb8ca8: function () {
        return new Error();
      },
      __wbg_now_463ac581d2fc7ea3: function () {
        return Date.now();
      },
      __wbg_stack_575c4e0918581b9c: function (t, e) {
        let n = e.stack,
          o = zo(n, j.__wbindgen_malloc, j.__wbindgen_realloc),
          a = Zt;
        (Kn().setInt32((t >>> 0) + 4, a, !0), Kn().setInt32((t >>> 0) + 0, o, !0));
      },
      __wbindgen_generic_0000000000000001: function (t, e) {
        return rt(t, e);
      },
      __wbindgen_init_externref_table: function () {
        let t = j.__wbindgen_externrefs;
        (t.set(0, void 0),
          t.set(1024, void 0),
          t.set(1025, null),
          t.set(1026, !0),
          t.set(1027, !1));
      },
    },
  };
}
var Vn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => j.__wbg_jxldecoded_free(r, 1)),
  Gn =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => j.__wbg_tiffresult_free(r, 1));
function mr(r, t) {
  return ((r = r >>> 0), ko().subarray(r / 4, r / 4 + t));
}
function Fo(r, t) {
  return ((r = r >>> 0), vt().subarray(r / 1, r / 1 + t));
}
var lt = null;
function Kn() {
  return (
    (lt === null ||
      lt.buffer.detached === !0 ||
      (lt.buffer.detached === void 0 && lt.buffer !== j.memory.buffer)) &&
      (lt = new DataView(j.memory.buffer)),
    lt
  );
}
var Vt = null;
function ko() {
  return ((Vt === null || Vt.byteLength === 0) && (Vt = new Float32Array(j.memory.buffer)), Vt);
}
function rt(r, t) {
  return ((r = r >>> 0), To(vt().subarray(r, r + t)));
}
var Gt = null;
function vt() {
  return ((Gt === null || Gt.byteLength === 0) && (Gt = new Uint8Array(j.memory.buffer)), Gt);
}
function So(r, t) {
  let e = t(r.length * 1, 1) >>> 0;
  return (vt().set(r, e / 1), (Zt = r.length), e);
}
function zo(r, t, e) {
  if (e === void 0) {
    let c = Kt.encode(r),
      l = t(c.length, 1) >>> 0;
    return (
      vt()
        .subarray(l, l + c.length)
        .set(c),
      (Zt = c.length),
      l
    );
  }
  let n = r.length,
    o = t(n, 1) >>> 0,
    a = vt(),
    i = 0;
  for (; i < n; i++) {
    let c = r.charCodeAt(i);
    if (c > 127) break;
    a[o + i] = c;
  }
  if (i !== n) {
    (i !== 0 && (r = r.slice(i)), (o = e(o, n, (n = i + r.length * 3), 1) >>> 0));
    let c = vt().subarray(o + i, o + n),
      l = Kt.encodeInto(r, c);
    ((i += l.written), (o = e(o, n, i, 1) >>> 0));
  }
  return ((Zt = i), o);
}
function Zn(r) {
  let t = j.__wbindgen_externrefs.get(r);
  return (j.__externref_table_dealloc(r), t);
}
var ze = new TextDecoder('utf-8', { ignoreBOM: !0 });
ze.decode();
var Ro = 2146435072,
  hr = 0;
function To(r) {
  return (
    (hr += r.length),
    hr >= Ro && ((ze = new TextDecoder('utf-8', { ignoreBOM: !0 })), ze.decode(), (hr = r.length)),
    ze.decode(r)
  );
}
var Kt = new TextEncoder();
'encodeInto' in Kt ||
  (Kt.encodeInto = function (r, t) {
    let e = Kt.encode(r);
    return (t.set(e), { read: r.length, written: e.length });
  });
var Zt = 0,
  Wo,
  Mo,
  j;
function Uo(r, t) {
  return (
    (Mo = r),
    (j = r.exports),
    (Wo = t),
    (lt = null),
    (Vt = null),
    (Gt = null),
    j.__wbindgen_start(),
    j
  );
}
async function Eo(r, t) {
  if (typeof Response == 'function' && r instanceof Response) {
    if (!r.ok)
      throw new Error(`failed to fetch Wasm: ${r.status} ${r.statusText} fetching '${r.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(r, t);
      } catch (o) {
        if (e(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            o
          );
        else throw o;
      }
    let n = await r.arrayBuffer();
    return await WebAssembly.instantiate(n, t);
  } else {
    let n = await WebAssembly.instantiate(r, t);
    return n instanceof WebAssembly.Instance ? { instance: n, module: r } : n;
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
var $t;
async function Qn(r) {
  return j !== void 0
    ? j
    : ($t === void 0 &&
        (($t = No(r)),
        $t.catch(() => {
          $t = void 0;
        })),
      $t);
}
async function No(r) {
  (r !== void 0 &&
    (Object.getPrototypeOf(r) === Object.prototype
      ? ({ module_or_path: r } = r)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    r === void 0 && (r = new URL('wasm/jxl-wasm.wasm', import.meta.url)));
  let t = jo();
  (typeof r == 'string' ||
    (typeof Request == 'function' && r instanceof Request) ||
    (typeof URL == 'function' && r instanceof URL)) &&
    (r = fetch(r));
  let { instance: e, module: n } = await Eo(await r, t);
  return Uo(e, n);
}
var dt = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), t_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), t_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_decodedarray_free(t, 0);
  }
  get bits_per_sample() {
    return s.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get can_reuse_source() {
    return s.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
  }
  get channels() {
    return s.decodedarray_channels(this.__wbg_ptr) >>> 0;
  }
  copy_data_as_f32_into(t) {
    let e = s.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
    if (e[1]) throw S(e[0]);
  }
  copy_data_as_u16_into(t) {
    let e = s.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
    if (e[1]) throw S(e[0]);
  }
  copy_data_as_u8_into(t) {
    let e = s.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
    if (e[1]) throw S(e[0]);
  }
  get data_len() {
    return s.decodedarray_data_len(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return s.decodedarray_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return s.decodedarray_data_min(this.__wbg_ptr);
  }
  discard_data() {
    s.decodedarray_discard_data(this.__wbg_ptr);
  }
  get format_label() {
    let t, e;
    try {
      let n = s.decodedarray_format_label(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get height() {
    return s.decodedarray_height(this.__wbg_ptr) >>> 0;
  }
  get metadata_json() {
    let t, e;
    try {
      let n = s.decodedarray_metadata_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get non_finite_count() {
    return s.decodedarray_non_finite_count(this.__wbg_ptr);
  }
  get sample_format() {
    return s.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return s.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get source_data_offset() {
    return s.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
  }
  get source_numeric_type() {
    let t, e;
    try {
      let n = s.decodedarray_source_numeric_type(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  take_data_as_f32() {
    let t = s.decodedarray_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw S(t[2]);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u16() {
    let t = s.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (t[3]) throw S(t[2]);
    var e = xr(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  take_data_as_u8() {
    let t = s.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (t[3]) throw S(t[2]);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get type_max() {
    return s.decodedarray_type_max(this.__wbg_ptr);
  }
  get type_min() {
    return s.decodedarray_type_min(this.__wbg_ptr);
  }
  get valid_count() {
    return s.decodedarray_valid_count(this.__wbg_ptr);
  }
  get width() {
    return s.decodedarray_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
var We = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), e_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), e_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_demosaicresult_free(t, 0);
  }
  get channels() {
    return s.demosaicresult_channels(this.__wbg_ptr) >>> 0;
  }
  get gain_b() {
    return s.demosaicresult_gain_b(this.__wbg_ptr);
  }
  get gain_g() {
    return s.demosaicresult_gain_g(this.__wbg_ptr);
  }
  get gain_r() {
    return s.demosaicresult_gain_r(this.__wbg_ptr);
  }
  get height() {
    return s.demosaicresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = s.demosaicresult_take_data(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return s.demosaicresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (We.prototype[Symbol.dispose] = We.prototype.free);
var Me = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), r_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), r_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_exrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = s.exrresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names_csv() {
    let t, e;
    try {
      let n = s.exrresult_channel_names_csv(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get channels() {
    return s.exrresult_channels(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return s.exrresult_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return s.exrresult_data_min(this.__wbg_ptr);
  }
  get data_type() {
    return s.exrresult_data_type(this.__wbg_ptr) >>> 0;
  }
  get displayed_channels_csv() {
    let t, e;
    try {
      let n = s.exrresult_displayed_channels_csv(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get format() {
    return s.exrresult_format(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return s.exrresult_height(this.__wbg_ptr) >>> 0;
  }
  get memory() {
    return s.exrresult_memory(this.__wbg_ptr);
  }
  pack_pixels(t, e) {
    let n = s.exrresult_pack_pixels(this.__wbg_ptr, t, e);
    if (n[2]) throw S(n[1]);
    return n[0] >>> 0;
  }
  get planar() {
    return s.exrresult_planar(this.__wbg_ptr) !== 0;
  }
  take_data_as_f32() {
    let t = s.exrresult_take_data_as_f32(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get timing_pack_ms() {
    return s.exrresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_read_ms() {
    return s.exrresult_timing_read_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return s.exrresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return s.exrresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Me.prototype[Symbol.dispose] = Me.prototype.free);
var Ue = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), n_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), n_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_exrzipplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = s.exrzipplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get channel_kinds() {
    let t = s.exrzipplanjs_channel_kinds(this.__wbg_ptr);
    var e = se(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get channel_name() {
    let t, e;
    try {
      let n = s.exrzipplanjs_channel_name(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names() {
    let t = s.exrzipplanjs_channel_names(this.__wbg_ptr);
    var e = z_(t[0], t[1]);
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get counts() {
    let t = s.exrzipplanjs_counts(this.__wbg_ptr);
    var e = se(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get data_y() {
    return s.exrzipplanjs_data_y(this.__wbg_ptr);
  }
  get displayed_names() {
    let t = s.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var e = z_(t[0], t[1]);
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get height() {
    return s.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = s.exrzipplanjs_offsets(this.__wbg_ptr);
    var e = se(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get selection() {
    let t = s.exrzipplanjs_selection(this.__wbg_ptr);
    var e = fe(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_compressed() {
    let t = s.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return s.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
  }
  get y_coordinates() {
    let t = s.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var e = fe(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (Ue.prototype[Symbol.dispose] = Ue.prototype.free);
var Ee = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), __.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), __.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_f32rangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = s.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw S(e[1]);
    return e[0] >>> 0;
  }
  get max() {
    return s.f32rangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return s.f32rangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = s.f32rangeresult_take_data(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (Ee.prototype[Symbol.dispose] = Ee.prototype.free);
var Ne = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), o_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), o_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_hdrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = s.hdrresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get channels() {
    return s.hdrresult_channels(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = s.hdrresult_take_data_as_f32(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_metadata_as_f64() {
    let t = s.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (Ne.prototype[Symbol.dispose] = Ne.prototype.free);
var Pe = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), s_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), s_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_hdrscanlineplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = s.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get exposure() {
    return s.hdrscanlineplanjs_exposure(this.__wbg_ptr);
  }
  get gamma() {
    return s.hdrscanlineplanjs_gamma(this.__wbg_ptr);
  }
  get height() {
    return s.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = s.hdrscanlineplanjs_offsets(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get width() {
    return s.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Pe.prototype[Symbol.dispose] = Pe.prototype.free);
var Ie = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), i_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), i_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_histogramresult_free(t, 0);
  }
  get counts() {
    let t = s.histogramresult_counts(this.__wbg_ptr);
    var e = fe(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get max() {
    return s.histogramresult_max(this.__wbg_ptr);
  }
  get min() {
    return s.histogramresult_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return s.histogramresult_non_finite_count(this.__wbg_ptr) >>> 0;
  }
  get total() {
    return s.histogramresult_total(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Ie.prototype[Symbol.dispose] = Ie.prototype.free);
var Le = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), a_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), a_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_imagestats_free(t, 0);
  }
  get max() {
    return s.imagestats_max(this.__wbg_ptr);
  }
  get mean() {
    return s.imagestats_mean(this.__wbg_ptr);
  }
  get min() {
    return s.imagestats_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return s.imagestats_non_finite_count(this.__wbg_ptr);
  }
  get std() {
    return s.imagestats_std(this.__wbg_ptr);
  }
  get total_count() {
    return s.imagestats_total_count(this.__wbg_ptr);
  }
  get valid_count() {
    return s.imagestats_valid_count(this.__wbg_ptr);
  }
};
Symbol.dispose && (Le.prototype[Symbol.dispose] = Le.prototype.free);
var Oe = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), c_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), c_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_jpegresult_free(t, 0);
  }
  get channels() {
    return s.jpegresult_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return s.jpegresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u8() {
    let t = s.jpegresult_take_data_as_u8(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return s.jpegresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Oe.prototype[Symbol.dispose] = Oe.prototype.free);
var Be = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), l_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), l_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_labelresult_free(t, 0);
  }
  get count() {
    return s.labelresult_count(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return s.labelresult_height(this.__wbg_ptr) >>> 0;
  }
  take_labels_as_i32() {
    let t = s.labelresult_take_labels_as_i32(this.__wbg_ptr);
    if (t[3]) throw S(t[2]);
    var e = fe(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return s.labelresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Be.prototype[Symbol.dispose] = Be.prototype.free);
var De = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), f_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), f_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_lowbitpngjs_free(t, 0);
  }
  get bit_depth() {
    return s.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return s.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return s.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return s.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = s.lowbitpngjs_take_data(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  set bit_depth(t) {
    s.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
  }
  set color_type(t) {
    s.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
  }
  set height(t) {
    s.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
  }
  set width(t) {
    s.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
  }
};
Symbol.dispose && (De.prototype[Symbol.dispose] = De.prototype.free);
var Ce = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), d_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_niftidataset_free(t, 0);
  }
  decode(t) {
    let e = jt(t, s.__wbindgen_malloc, s.__wbindgen_realloc),
      n = z,
      o = s.niftidataset_decode(this.__wbg_ptr, e, n);
    if (o[2]) throw S(o[1]);
    return dt.__wrap(o[0]);
  }
  constructor(t) {
    let e = Y(t, s.__wbindgen_malloc),
      n = z,
      o = s.niftidataset_new(e, n);
    if (o[2]) throw S(o[1]);
    return ((this.__wbg_ptr = o[0]), d_.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Ce.prototype[Symbol.dispose] = Ce.prototype.free);
var Je = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), g_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_numpydataset_free(t, 0);
  }
  decode(t) {
    let e = jt(t, s.__wbindgen_malloc, s.__wbindgen_realloc),
      n = z,
      o = s.numpydataset_decode(this.__wbg_ptr, e, n);
    if (o[2]) throw S(o[1]);
    return dt.__wrap(o[0]);
  }
  constructor(t) {
    let e = Y(t, s.__wbindgen_malloc),
      n = z,
      o = s.numpydataset_new(e, n);
    if (o[2]) throw S(o[1]);
    return ((this.__wbg_ptr = o[0]), g_.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Je.prototype[Symbol.dispose] = Je.prototype.free);
var He = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), p_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), p_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_pngresult_free(t, 0);
  }
  get bit_depth() {
    return s.pngresult_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return s.pngresult_channels(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return s.pngresult_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return s.pngresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u16() {
    let t = s.pngresult_take_data_as_u16(this.__wbg_ptr);
    var e = xr(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  get timing_convert_ms() {
    return s.pngresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return s.pngresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_read_info_ms() {
    return s.pngresult_timing_read_info_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return s.pngresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return s.pngresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (He.prototype[Symbol.dispose] = He.prototype.free);
var Xe = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), u_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), u_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_pngrgba8js_free(t, 0);
  }
  get height() {
    return s.pngrgba8js_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = s.pngrgba8js_take_data(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return s.pngrgba8js_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Xe.prototype[Symbol.dispose] = Xe.prototype.free);
var Ye = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), w_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), w_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_psdcompositeplanjs_free(t, 0);
  }
  get compression() {
    return s.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get global_alpha() {
    return s.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
  }
  get grayscale() {
    return s.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
  }
  get height() {
    return s.psdcompositeplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get row_counts() {
    let t = s.psdcompositeplanjs_row_counts(this.__wbg_ptr);
    var e = se(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get row_offsets() {
    let t = s.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get targets() {
    let t = s.psdcompositeplanjs_targets(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return s.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Ye.prototype[Symbol.dispose] = Ye.prototype.free);
var $e = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), b_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), b_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_rawrangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = s.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw S(e[1]);
    return e[0] >>> 0;
  }
  get has_range() {
    return s.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
  }
  get max() {
    return s.rawrangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return s.rawrangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = s.rawrangeresult_take_data(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  take_planes() {
    let t = s.rawrangeresult_take_planes(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
};
Symbol.dispose && ($e.prototype[Symbol.dispose] = $e.prototype.free);
var Ve = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), h_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_rgbalayercompositor_free(t, 0);
  }
  add_arithmetic_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = Z(t, s.__wbindgen_malloc),
      d = z,
      f = s.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw S(f[0]);
  }
  add_channels_f32(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = Z(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_channels_f64(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = Lo(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_channels_i16(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = xt(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_channels_i32(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = er(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_channels_i8(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = Y(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_channels_u16(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = xt(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_channels_u32(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = er(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_channels_u8(t, e, n, o, a, i, c, l, d) {
    let f = +e,
      p = +n,
      u = +o,
      w = +a,
      g = +i,
      b = +c,
      y = +l,
      v = +d,
      h = Y(t, s.__wbindgen_malloc),
      F = z,
      x = s.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, h, F, f, p, u, w, g, b, y, v);
    if (x[1]) throw S(x[0]);
  }
  add_f32(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = Z(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_add_f32(this.__wbg_ptr, y, v, d, f, p, u, w, g, b);
    if (h[1]) throw S(h[0]);
  }
  add_u16(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = xt(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_add_u16(this.__wbg_ptr, y, v, d, f, p, u, w, g, b);
    if (h[1]) throw S(h[0]);
  }
  add_u8(t, e, n, o, a, i, c) {
    let l = +e,
      d = +n,
      f = +o,
      p = +a,
      u = +i,
      w = +c,
      g = Y(t, s.__wbindgen_malloc),
      b = z,
      y = s.rgbalayercompositor_add_u8(this.__wbg_ptr, g, b, l, d, f, p, u, w);
    if (y[1]) throw S(y[0]);
  }
  apply_brightness_mask_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = Z(t, s.__wbindgen_malloc),
      d = z,
      f = s.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw S(f[0]);
  }
  begin_isolated_f32(t, e, n, o, a, i) {
    let c = +e,
      l = +n,
      d = +o,
      f = +a,
      p = +i,
      u = Z(t, s.__wbindgen_malloc),
      w = z,
      g = s.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, u, w, c, l, d, f, p);
    if (g[1]) throw S(g[0]);
  }
  begin_isolated_u16(t, e, n, o, a, i) {
    let c = +e,
      l = +n,
      d = +o,
      f = +a,
      p = +i,
      u = xt(t, s.__wbindgen_malloc),
      w = z,
      g = s.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, u, w, c, l, d, f, p);
    if (g[1]) throw S(g[0]);
  }
  begin_isolated_u8(t, e, n, o, a) {
    let i = +e,
      c = +n,
      l = +o,
      d = +a,
      f = Y(t, s.__wbindgen_malloc),
      p = z,
      u = s.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, f, p, i, c, l, d);
    if (u[1]) throw S(u[0]);
  }
  get covered_count() {
    return s.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
  }
  finish_isolated(t, e) {
    let n = s.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
    if (n[1]) throw S(n[0]);
  }
  isolated_add_arithmetic_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = Z(t, s.__wbindgen_malloc),
      d = z,
      f = s.rgbalayercompositor_isolated_add_arithmetic_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw S(f[0]);
  }
  isolated_add_f32_surface(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = Z(t, s.__wbindgen_malloc),
      d = z,
      f = s.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, l, d, a, i, c);
    if (f[1]) throw S(f[0]);
  }
  isolated_apply_alpha_mask_f32(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = Z(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_isolated_apply_alpha_mask_f32(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw S(h[0]);
  }
  isolated_apply_alpha_mask_u16(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = xt(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_isolated_apply_alpha_mask_u16(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw S(h[0]);
  }
  isolated_apply_alpha_mask_u8(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = Y(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_isolated_apply_alpha_mask_u8(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw S(h[0]);
  }
  isolated_apply_direct(t, e, n) {
    let o = +t,
      a = +n,
      i = Z(e, s.__wbindgen_malloc),
      c = z,
      l = s.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, o, i, c, a);
    if (l[1]) throw S(l[0]);
  }
  isolated_apply_hue(t, e, n, o, a) {
    let i = s.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, o, a);
    if (i[1]) throw S(i[0]);
  }
  isolated_apply_lut(t, e) {
    let n = +e,
      o = Z(t, s.__wbindgen_malloc),
      a = z,
      i = s.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, o, a, n);
    if (i[1]) throw S(i[0]);
  }
  isolated_apply_selective_hue(t, e) {
    let n = +e,
      o = Z(t, s.__wbindgen_malloc),
      a = z,
      i = s.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, o, a, n);
    if (i[1]) throw S(i[0]);
  }
  isolated_begin_masked_adjustment() {
    let t = s.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (t[1]) throw S(t[0]);
  }
  isolated_finish_masked_adjustment_f32(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = Z(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw S(h[0]);
  }
  isolated_finish_masked_adjustment_u16(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = xt(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw S(h[0]);
  }
  isolated_finish_masked_adjustment_u8(t, e, n, o, a, i, c, l) {
    let d = +e,
      f = +n,
      p = +o,
      u = +a,
      w = +i,
      g = +c,
      b = +l,
      y = Y(t, s.__wbindgen_malloc),
      v = z,
      h = s.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
        this.__wbg_ptr,
        y,
        v,
        d,
        f,
        p,
        u,
        w,
        g,
        b
      );
    if (h[1]) throw S(h[0]);
  }
  get max_value() {
    return s.rgbalayercompositor_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return s.rgbalayercompositor_min_value(this.__wbg_ptr);
  }
  constructor(t, e, n) {
    let o = s.rgbalayercompositor_new(t, e, n);
    if (o[2]) throw S(o[1]);
    return ((this.__wbg_ptr = o[0]), h_.register(this, this.__wbg_ptr, this), this);
  }
  take_data() {
    let t = s.rgbalayercompositor_take_data(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_channels(t) {
    let e = s.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
    if (e[3]) throw S(e[2]);
    var n = $(e[0], e[1]).slice();
    return (s.__wbindgen_free(e[0], e[1] * 4, 4), n);
  }
  take_isolated_surface() {
    let t = s.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (t[3]) throw S(t[2]);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (Ve.prototype[Symbol.dispose] = Ve.prototype.free);
var Ge = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), m_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), m_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_stabilitycurveresult_free(t, 0);
  }
  get area_fractions() {
    let t = s.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get bins() {
    let t = s.stabilitycurveresult_bins(this.__wbg_ptr);
    var e = fe(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get object_counts() {
    let t = s.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var e = se(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get plateau_width() {
    return s.stabilitycurveresult_plateau_width(this.__wbg_ptr);
  }
  get suggested_bin() {
    return s.stabilitycurveresult_suggested_bin(this.__wbg_ptr);
  }
  get values() {
    let t = s.stabilitycurveresult_values(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (Ge.prototype[Symbol.dispose] = Ge.prototype.free);
var Ke = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), y_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), y_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tgaresult_free(t, 0);
  }
  get has_alpha() {
    return s.tgaresult_has_alpha(this.__wbg_ptr) !== 0;
  }
  get height() {
    return s.tgaresult_height(this.__wbg_ptr) >>> 0;
  }
  get is_grey() {
    return s.tgaresult_is_grey(this.__wbg_ptr) !== 0;
  }
  get pixel_depth() {
    return s.tgaresult_pixel_depth(this.__wbg_ptr) >>> 0;
  }
  get run_length() {
    return s.tgaresult_run_length(this.__wbg_ptr) !== 0;
  }
  take_rgba() {
    let t = s.tgaresult_take_rgba(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return s.tgaresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Ke.prototype[Symbol.dispose] = Ke.prototype.free);
var qe = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), v_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), v_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tifffloatstripplanjs_free(t, 0);
  }
  get bits_per_sample() {
    return s.tifffloatstripplanjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get block_count() {
    return s.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
  }
  get blocks_across() {
    return s.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
  }
  get blocks_per_unit() {
    return s.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return s.tifffloatstripplanjs_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return s.tifffloatstripplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get counts() {
    let t = s.tifffloatstripplanjs_counts(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get height() {
    return s.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get jpeg_tables() {
    let t = s.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get lerc_additional_compression() {
    return s.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
  }
  get little_endian() {
    return s.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
  }
  get offsets() {
    let t = s.tifffloatstripplanjs_offsets(this.__wbg_ptr);
    var e = gt(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get orientation() {
    return s.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
  }
  get photometric_interpretation() {
    return s.tifffloatstripplanjs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return s.tifffloatstripplanjs_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  get predictor() {
    return s.tifffloatstripplanjs_predictor(this.__wbg_ptr) >>> 0;
  }
  preview_input() {
    let t = s.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
    return ae.__wrap(t);
  }
  get rows_per_strip() {
    return s.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return s.tifffloatstripplanjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  get strip_count() {
    return s.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return s.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return s.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return s.tifffloatstripplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (qe.prototype[Symbol.dispose] = qe.prototype.free);
var ae = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), x_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), x_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tiffpreviewinput_free(t, 0);
  }
  input_ptr(t) {
    let e = s.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
    if (e[2]) throw S(e[1]);
    return e[0] >>> 0;
  }
  get memory() {
    return s.tiffpreviewinput_memory(this.__wbg_ptr);
  }
  sample(t, e, n, o) {
    let a = +e,
      i = +n,
      c = +o,
      l = er(t, s.__wbindgen_malloc),
      d = z,
      f = s.tiffpreviewinput_sample(this.__wbg_ptr, l, d, a, i, c);
    if (f[2]) throw S(f[1]);
    return ce.__wrap(f[0]);
  }
};
Symbol.dispose && (ae.prototype[Symbol.dispose] = ae.prototype.free);
var ce = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), A_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), A_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tiffpreviewrangeresult_free(t, 0);
  }
  get max() {
    return s.tiffpreviewrangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return s.tiffpreviewrangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = s.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (ce.prototype[Symbol.dispose] = ce.prototype.free);
var Ze = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), j_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tiffregiondecoder_free(t, 0);
  }
  decode(t, e, n, o, a) {
    let i = s.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, o, a);
    if (i[2]) throw S(i[1]);
    return le.__wrap(i[0]);
  }
  constructor(t) {
    let e = Y(t, s.__wbindgen_malloc),
      n = z,
      o = s.tiffregiondecoder_new(e, n);
    return ((this.__wbg_ptr = o), j_.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Ze.prototype[Symbol.dispose] = Ze.prototype.free);
var le = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), F_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), F_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tiffregionjs_free(t, 0);
  }
  get bits_per_sample() {
    return s.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get blocks_decoded() {
    return s.tiffregionjs_blocks_decoded(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return s.tiffregionjs_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return s.tiffregionjs_height(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return s.tiffregionjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = s.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return s.tiffregionjs_width(this.__wbg_ptr) >>> 0;
  }
  get x() {
    return s.tiffregionjs_x(this.__wbg_ptr) >>> 0;
  }
  get y() {
    return s.tiffregionjs_y(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (le.prototype[Symbol.dispose] = le.prototype.free);
var Qe = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), k_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), k_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = s.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get bits_per_sample() {
    return s.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return s.tiffresult_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return s.tiffresult_compression(this.__wbg_ptr) >>> 0;
  }
  get data_len() {
    return s.tiffresult_data_len(this.__wbg_ptr) >>> 0;
  }
  get direct_decode() {
    return s.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
  }
  get geo_json() {
    let t, e;
    try {
      let n = s.tiffresult_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get_data_as_f32() {
    let t = s.tiffresult_get_data_as_f32(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get_data_bytes() {
    let t = s.tiffresult_get_data_bytes(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get height() {
    return s.tiffresult_height(this.__wbg_ptr) >>> 0;
  }
  get max_value() {
    return s.tiffresult_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return s.tiffresult_min_value(this.__wbg_ptr);
  }
  get ome_xml() {
    let t, e;
    try {
      let n = s.tiffresult_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get page_directory_json() {
    let t, e;
    try {
      let n = s.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get photometric_interpretation() {
    return s.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return s.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  planes_f32() {
    let t = s.tiffresult_planes_f32(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  planes_u8() {
    let t = s.tiffresult_planes_u8(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get predictor() {
    return s.tiffresult_predictor(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return s.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return s.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return s.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get strip_byte_count_max() {
    return s.tiffresult_strip_byte_count_max(this.__wbg_ptr);
  }
  get strip_byte_count_total() {
    return s.tiffresult_strip_byte_count_total(this.__wbg_ptr);
  }
  get strip_count() {
    return s.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = s.tiffresult_take_data_as_f32(this.__wbg_ptr);
    var e = $(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u8() {
    let t = s.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var e = C(t[0], t[1]).slice();
    return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get tile_count() {
    return s.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return s.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return s.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
  }
  get timing_convert_ms() {
    return s.tiffresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return s.tiffresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_metadata_ms() {
    return s.tiffresult_timing_metadata_ms(this.__wbg_ptr);
  }
  get timing_pack_ms() {
    return s.tiffresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_stats_ms() {
    return s.tiffresult_timing_stats_ms(this.__wbg_ptr);
  }
  get width() {
    return s.tiffresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Qe.prototype[Symbol.dispose] = Qe.prototype.free);
var tr = class r {
  static __wrap(t) {
    let e = Object.create(r.prototype);
    return ((e.__wbg_ptr = t), S_.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), S_.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    s.__wbg_tiffstripmetadatajs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let n = s.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get geo_json() {
    let t, e;
    try {
      let n = s.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get ome_xml() {
    let t, e;
    try {
      let n = s.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get page_count() {
    return s.tiffstripmetadatajs_page_count(this.__wbg_ptr) >>> 0;
  }
  get page_directory_json() {
    let t, e;
    try {
      let n = s.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (e = n[1]), N(n[0], n[1]));
    } finally {
      s.__wbindgen_free(t, e, 1);
    }
  }
  get photometric_interpretation() {
    return s.tiffstripmetadatajs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return s.tiffstripmetadatajs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (tr.prototype[Symbol.dispose] = tr.prototype.free);
function R_(r, t, e) {
  let n, o;
  try {
    let c, l, d, f, p, u;
    try {
      ((c = Y(r, s.__wbindgen_malloc)),
        (l = z),
        (d = Y(t, s.__wbindgen_malloc)),
        (f = z),
        (p = jt(e, s.__wbindgen_malloc, s.__wbindgen_realloc)),
        (u = z));
    } catch (g) {
      throw (
        p && s.__wbindgen_free(p, u * 1, 1),
        d && s.__wbindgen_free(d, f * 1, 1),
        c && s.__wbindgen_free(c, l * 1, 1),
        g
      );
    }
    let w = s.czi_layout(c, l, d, f, p, u);
    var a = w[0],
      i = w[1];
    if (w[3]) throw ((a = 0), (i = 0), S(w[2]));
    return ((n = a), (o = i), N(a, i));
  } finally {
    s.__wbindgen_free(n, o, 1);
  }
}
function T_(r, t) {
  let e, n;
  try {
    let i, c, l, d;
    try {
      ((i = Y(r, s.__wbindgen_malloc)),
        (c = z),
        (l = jt(t, s.__wbindgen_malloc, s.__wbindgen_realloc)),
        (d = z));
    } catch (p) {
      throw (l && s.__wbindgen_free(l, d * 1, 1), i && s.__wbindgen_free(i, c * 1, 1), p);
    }
    let f = s.czi_region_plan(i, c, l, d);
    var o = f[0],
      a = f[1];
    if (f[3]) throw ((o = 0), (a = 0), S(f[2]));
    return ((e = o), (n = a), N(o, a));
  } finally {
    s.__wbindgen_free(e, n, 1);
  }
}
function W_(r, t, e, n) {
  let o, a, i, c, l, d, f, p;
  try {
    ((o = Y(r, s.__wbindgen_malloc)),
      (a = z),
      (i = jt(t, s.__wbindgen_malloc, s.__wbindgen_realloc)),
      (c = z),
      (l = Y(e, s.__wbindgen_malloc)),
      (d = z),
      (f = er(n, s.__wbindgen_malloc)),
      (p = z));
  } catch (w) {
    throw (
      f && s.__wbindgen_free(f, p * 4, 4),
      l && s.__wbindgen_free(l, d * 1, 1),
      i && s.__wbindgen_free(i, c * 1, 1),
      o && s.__wbindgen_free(o, a * 1, 1),
      w
    );
  }
  let u = s.decode_czi_region(o, a, i, c, l, d, f, p);
  if (u[2]) throw S(u[1]);
  return dt.__wrap(u[0]);
}
function Po() {
  return {
    __proto__: null,
    './tiff_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, n) {
        new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(C(t, e));
      },
      __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
        return s.memory;
      },
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
        throw new Error(N(t, e));
      },
      __wbg_error_757e9472f8410341: function (t, e) {
        let n, o;
        try {
          ((n = t), (o = e), console.error(N(t, e)));
        } finally {
          s.__wbindgen_free(n, o, 1);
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
        t.set(xr(e, n));
      },
      __wbg_set_d0e2abd6ed08e04c: function (t, e, n) {
        t.set($(e, n));
      },
      __wbg_set_feb3714f475485ba: function (t, e, n) {
        t.set(C(e, n));
      },
      __wbg_stack_575c4e0918581b9c: function (t, e) {
        let n = e.stack,
          o = jt(n, s.__wbindgen_malloc, s.__wbindgen_realloc),
          a = z;
        (vr().setInt32((t >>> 0) + 4, a, !0), vr().setInt32((t >>> 0) + 0, o, !0));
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
        return N(t, e);
      },
      __wbindgen_init_externref_table: function () {
        let t = s.__wbindgen_externrefs;
        (t.set(0, void 0),
          t.set(1024, void 0),
          t.set(1025, null),
          t.set(1026, !0),
          t.set(1027, !1));
      },
    },
  };
}
var t_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_decodedarray_free(r, 1)),
  e_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_demosaicresult_free(r, 1)),
  r_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_exrresult_free(r, 1)),
  n_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_exrzipplanjs_free(r, 1)),
  __ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_f32rangeresult_free(r, 1)),
  o_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_hdrresult_free(r, 1)),
  s_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_hdrscanlineplanjs_free(r, 1)),
  i_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_histogramresult_free(r, 1)),
  a_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_imagestats_free(r, 1)),
  c_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_jpegresult_free(r, 1)),
  l_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_labelresult_free(r, 1)),
  f_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_lowbitpngjs_free(r, 1)),
  d_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_niftidataset_free(r, 1)),
  g_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_numpydataset_free(r, 1)),
  p_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_pngresult_free(r, 1)),
  u_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_pngrgba8js_free(r, 1)),
  w_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_psdcompositeplanjs_free(r, 1)),
  b_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_rawrangeresult_free(r, 1)),
  h_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_rgbalayercompositor_free(r, 1)),
  m_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_stabilitycurveresult_free(r, 1)),
  y_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tgaresult_free(r, 1)),
  v_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tifffloatstripplanjs_free(r, 1)),
  x_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tiffpreviewinput_free(r, 1)),
  A_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tiffpreviewrangeresult_free(r, 1)),
  j_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tiffregiondecoder_free(r, 1)),
  F_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tiffregionjs_free(r, 1)),
  k_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tiffresult_free(r, 1)),
  S_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(r => s.__wbg_tiffstripmetadatajs_free(r, 1));
function $(r, t) {
  return ((r = r >>> 0), M_().subarray(r / 4, r / 4 + t));
}
function gt(r, t) {
  return ((r = r >>> 0), U_().subarray(r / 8, r / 8 + t));
}
function fe(r, t) {
  return ((r = r >>> 0), Io().subarray(r / 4, r / 4 + t));
}
function z_(r, t) {
  r = r >>> 0;
  let e = vr(),
    n = [];
  for (let o = r; o < r + 4 * t; o += 4) n.push(s.__wbindgen_externrefs.get(e.getUint32(o, !0)));
  return (s.__externref_drop_slice(r, t), n);
}
function xr(r, t) {
  return ((r = r >>> 0), E_().subarray(r / 2, r / 2 + t));
}
function se(r, t) {
  return ((r = r >>> 0), N_().subarray(r / 4, r / 4 + t));
}
function C(r, t) {
  return ((r = r >>> 0), At().subarray(r / 1, r / 1 + t));
}
var ft = null;
function vr() {
  return (
    (ft === null ||
      ft.buffer.detached === !0 ||
      (ft.buffer.detached === void 0 && ft.buffer !== s.memory.buffer)) &&
      (ft = new DataView(s.memory.buffer)),
    ft
  );
}
var te = null;
function M_() {
  return ((te === null || te.byteLength === 0) && (te = new Float32Array(s.memory.buffer)), te);
}
var ee = null;
function U_() {
  return ((ee === null || ee.byteLength === 0) && (ee = new Float64Array(s.memory.buffer)), ee);
}
var re = null;
function Io() {
  return ((re === null || re.byteLength === 0) && (re = new Int32Array(s.memory.buffer)), re);
}
function N(r, t) {
  return ((r = r >>> 0), Bo(At().subarray(r, r + t)));
}
var ne = null;
function E_() {
  return ((ne === null || ne.byteLength === 0) && (ne = new Uint16Array(s.memory.buffer)), ne);
}
var _e = null;
function N_() {
  return ((_e === null || _e.byteLength === 0) && (_e = new Uint32Array(s.memory.buffer)), _e);
}
var oe = null;
function At() {
  return ((oe === null || oe.byteLength === 0) && (oe = new Uint8Array(s.memory.buffer)), oe);
}
function xt(r, t) {
  let e = t(r.length * 2, 2) >>> 0;
  return (E_().set(r, e / 2), (z = r.length), e);
}
function er(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (N_().set(r, e / 4), (z = r.length), e);
}
function Y(r, t) {
  let e = t(r.length * 1, 1) >>> 0;
  return (At().set(r, e / 1), (z = r.length), e);
}
function Z(r, t) {
  let e = t(r.length * 4, 4) >>> 0;
  return (M_().set(r, e / 4), (z = r.length), e);
}
function Lo(r, t) {
  let e = t(r.length * 8, 8) >>> 0;
  return (U_().set(r, e / 8), (z = r.length), e);
}
function jt(r, t, e) {
  if (e === void 0) {
    let c = ie.encode(r),
      l = t(c.length, 1) >>> 0;
    return (
      At()
        .subarray(l, l + c.length)
        .set(c),
      (z = c.length),
      l
    );
  }
  let n = r.length,
    o = t(n, 1) >>> 0,
    a = At(),
    i = 0;
  for (; i < n; i++) {
    let c = r.charCodeAt(i);
    if (c > 127) break;
    a[o + i] = c;
  }
  if (i !== n) {
    (i !== 0 && (r = r.slice(i)), (o = e(o, n, (n = i + r.length * 3), 1) >>> 0));
    let c = At().subarray(o + i, o + n),
      l = ie.encodeInto(r, c);
    ((i += l.written), (o = e(o, n, i, 1) >>> 0));
  }
  return ((z = i), o);
}
function S(r) {
  let t = s.__wbindgen_externrefs.get(r);
  return (s.__externref_table_dealloc(r), t);
}
var Te = new TextDecoder('utf-8', { ignoreBOM: !0 });
Te.decode();
var Oo = 2146435072,
  yr = 0;
function Bo(r) {
  return (
    (yr += r.length),
    yr >= Oo && ((Te = new TextDecoder('utf-8', { ignoreBOM: !0 })), Te.decode(), (yr = r.length)),
    Te.decode(r)
  );
}
var ie = new TextEncoder();
'encodeInto' in ie ||
  (ie.encodeInto = function (r, t) {
    let e = ie.encode(r);
    return (t.set(e), { read: r.length, written: e.length });
  });
var z = 0,
  Do,
  Co,
  s;
function Jo(r, t) {
  return (
    (Co = r),
    (s = r.exports),
    (Do = t),
    (ft = null),
    (te = null),
    (ee = null),
    (re = null),
    (ne = null),
    (_e = null),
    (oe = null),
    s.__wbindgen_start(),
    s
  );
}
async function Ho(r, t) {
  if (typeof Response == 'function' && r instanceof Response) {
    if (!r.ok)
      throw new Error(`failed to fetch Wasm: ${r.status} ${r.statusText} fetching '${r.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(r, t);
      } catch (o) {
        if (e(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            o
          );
        else throw o;
      }
    let n = await r.arrayBuffer();
    return await WebAssembly.instantiate(n, t);
  } else {
    let n = await WebAssembly.instantiate(r, t);
    return n instanceof WebAssembly.Instance ? { instance: n, module: r } : n;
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
var Qt;
async function P_(r) {
  return s !== void 0
    ? s
    : (Qt === void 0 &&
        ((Qt = Xo(r)),
        Qt.catch(() => {
          Qt = void 0;
        })),
      Qt);
}
async function Xo(r) {
  (r !== void 0 &&
    (Object.getPrototypeOf(r) === Object.prototype
      ? ({ module_or_path: r } = r)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    r === void 0 && (r = new URL('wasm/codec-wasm.wasm', import.meta.url)));
  let t = Po();
  (typeof r == 'string' ||
    (typeof Request == 'function' && r instanceof Request) ||
    (typeof URL == 'function' && r instanceof URL)) &&
    (r = fetch(r));
  let { instance: e, module: n } = await Ho(await r, t);
  return Jo(e, n);
}
function Yo(r, t) {
  return `rust-${r}-wasm (${t === 'worker' ? 'worker' : 'main thread'})`;
}
function $o(r, t) {
  return [{ name: `decode-${r}-rust`, durationMs: performance.now() - t }];
}
function Vo(r, t) {
  let e = Number(r.data_len || 0),
    n = e * (r.sample_kind === 1 ? 1 : r.sample_kind === 0 ? 4 : 2);
  if (
    (t && t.byteLength - n > Math.max(n / 8, 1 << 20) && (t = void 0),
    t && Number.isSafeInteger(e) && e >= 0)
  ) {
    let o = Number(r.source_data_offset || 0);
    if (
      r.can_reuse_source === !0 &&
      r.sample_kind === 0 &&
      Number.isSafeInteger(o) &&
      o >= 0 &&
      o % 4 === 0 &&
      o + e * 4 <= t.byteLength &&
      typeof r.discard_data == 'function'
    ) {
      let a = new Float32Array(t, o, e);
      return (r.discard_data(), a);
    }
    switch (r.sample_kind) {
      case 1:
        if (t.byteLength >= e && typeof r.copy_data_as_u8_into == 'function') {
          let a = new Uint8Array(t, 0, e);
          return (r.copy_data_as_u8_into(a), a);
        }
        break;
      case 2:
        if (t.byteLength >= e * 2 && typeof r.copy_data_as_u16_into == 'function') {
          let a = new Uint16Array(t, 0, e);
          return (r.copy_data_as_u16_into(a), a);
        }
        break;
      case 3:
        if (t.byteLength >= e * 2 && typeof r.copy_data_as_u8_into == 'function') {
          let a = new Uint8Array(t, 0, e * 2);
          return (r.copy_data_as_u8_into(a), new Uint16Array(t, 0, e));
        }
        break;
      default:
        if (t.byteLength >= e * 4 && typeof r.copy_data_as_f32_into == 'function') {
          let a = new Float32Array(t, 0, e);
          return (r.copy_data_as_f32_into(a), a);
        }
    }
  }
  switch (r.sample_kind) {
    case 1:
      return r.take_data_as_u8();
    case 2:
      return r.take_data_as_u16();
    case 3: {
      let o = r.take_data_as_u8();
      return new Uint16Array(o.buffer, o.byteOffset, o.byteLength / 2);
    }
    default:
      return r.take_data_as_f32();
  }
}
function J(r, t, e, n, o = !0, a) {
  let i = Vo(r, a),
    c = JSON.parse(r.metadata_json);
  return {
    width: r.width,
    height: r.height,
    channels: r.channels,
    data: i,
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
    decodeTimings: $o(t, n),
  };
}
function I_(r, t, e, n = !0) {
  let o = performance.now(),
    a = r(new Uint8Array(t), n);
  return J(a, 'pfm', e, o, !1, t);
}
function L_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return J(o, 'ppm', e, n, !1, t);
}
function O_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return J(o, 'npy', e, n, !0, t);
}
function B_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return J(o, 'jxl', e, n);
}
function D_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  return J(o, 'fits', e, n, !0, t);
}
function C_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return J(a, 'netcdf', n, o, !0, t);
}
function J_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), e >>> 0);
  return J(a, 'dicom', n, o);
}
function H_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return J(a, 'czi', n, o);
}
function de(r, t, e, n, o) {
  let a = performance.now(),
    { rangedOffsets: i, rangedLengths: c, fileSize: l, ...d } = n || {},
    f = r(
      new Uint8Array(e),
      new Float64Array(i || []),
      new Uint32Array(c || []),
      Number(l) || 0,
      JSON.stringify(d)
    );
  return J(f, t, o, a);
}
function X_(r, t, e, n, o, a) {
  let i = performance.now(),
    c = r(t, JSON.stringify(e || {}), new Uint8Array(n), o);
  return J(c, 'czi', a, i);
}
function Y_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return J(a, 'nd2', n, o);
}
function $_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return J(a, 'lif', n, o);
}
function V_(r, t, e, n) {
  let o = performance.now(),
    a = r(new Uint8Array(t), JSON.stringify(e || {}));
  return J(a, 'sdt', n, o);
}
function G_(r, t, e) {
  let n = [],
    o = performance.now(),
    a = r(new Uint8Array(t));
  try {
    let i = performance.now();
    (n.push({ name: 'decode-hdr-rust', durationMs: i - o }), (o = i));
    let c = a.take_data_as_f32(),
      l = a.take_metadata_as_f64();
    ((i = performance.now()), n.push({ name: 'decode-hdr-transfer-f32', durationMs: i - o }));
    let [d = 0, f = 0, p = 1, u = 1, w = NaN, g = NaN, b = NaN] = l;
    return (
      Number.isFinite(w) && n.push({ name: 'decode-hdr-header', durationMs: w }),
      Number.isFinite(g) && n.push({ name: 'decode-hdr-rle', durationMs: g }),
      Number.isFinite(b) && n.push({ name: 'decode-hdr-to-f32', durationMs: b }),
      {
        shape: [d, f],
        channels: a.channels,
        exposure: p,
        gamma: u,
        data: c,
        allTagsJson: a.all_tags_json,
        decodedWith: `rust-hdr-wasm (${e})`,
        decodeTimings: n,
      }
    );
  } finally {
    a.free();
  }
}
function K_(r, t, e) {
  let n = performance.now(),
    o = r(new Uint8Array(t));
  try {
    let a = o.take_rgba();
    return {
      width: o.width,
      height: o.height,
      data: new Uint8ClampedArray(a.buffer, a.byteOffset, a.byteLength),
      originalBitDepth: o.pixel_depth,
      originalIsGrey: o.is_grey,
      hasEncoding: o.run_length,
      hasAlpha: o.has_alpha,
      decodedWith: `rust-tga-wasm (${e})`,
      decodeTimings: [{ name: 'decode-tga-rust', durationMs: performance.now() - n }],
    };
  } finally {
    o.free();
  }
}
function q_(r, t, e) {
  let n = performance.now();
  return J(r(new Uint8Array(t)), 'sgi', e, n, !0, t);
}
function Z_(r, t, e) {
  let n = performance.now();
  return J(r(JSON.stringify(t)), t.niftiDataset ? 'nifti' : 'npy', e, n);
}
function Q_(r) {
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
function to(r) {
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
    let o = Math.max(2, Math.ceil(to(r) / 2097152));
    return Math.min(e, n, o);
  }
  return Math.min(e, n);
}
function eo(r, t = 1 / 0) {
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
  let i = Number(r?.compression),
    c = 16;
  return (
    Number(r?.tile_length || 0) > 0 || i === 34925
      ? (c = 2)
      : to(r) >= 32 * 1024 * 1024 &&
        (i === 5e4
          ? (c = 2)
          : i === 7 && t >= 1024 * 1024
            ? (c = 4)
            : (i === 8 || i === 32946) && t >= 512 * 1024 && (c = t >= 16 * 1024 * 1024 ? 2 : 4)),
    e >= c && n > 0 && o > 0 && n * o >= 2e6 && Go(r) >= 2
  );
}
function ro(r) {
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
function no(r, t) {
  if (!Array.isArray(r)) return [];
  let e = r.find(o => o.index === t && o.kind === 'image');
  if (!e) return [];
  let n = r
    .filter(o => o.kind === 'overview' && o.parent === e.index)
    .sort((o, a) => a.width - o.width);
  return [e, ...n];
}
function Ko(r, t, e, n = 1) {
  let o = no(r, t);
  if (o.length === 0) return null;
  if (!Number.isFinite(e) || e <= 0) return o[0];
  let a = e * n,
    i = o[0];
  for (let c of o) c.width >= a && (i = c);
  return i;
}
var qo = 4e7;
function _o(r, t, e, n, o = 1, a = qo) {
  let i = no(r, t);
  if (i.length === 0) return null;
  let c = i[0];
  if (n(c.width, c.height) && c.width * c.height <= a) return c;
  let l = Ko(r, t, e, o) ?? c,
    d = Math.max(0, i.indexOf(l));
  for (let f of i.slice(d)) if (n(f.width, f.height)) return f;
  return null;
}
var Q = !1,
  G = null,
  st = 3e3,
  Ar = null,
  rr = null,
  ts = 15e3;
function _t(r, t, e) {
  return Promise.race([r, new Promise((n, o) => setTimeout(() => o(new Error(e)), t))]);
}
async function es(r, t) {
  if (r instanceof WebAssembly.Module || r?.byteLength)
    try {
      (await _t(ur({ module_or_path: r }), st, 'TIFF WASM byte initialization timed out'),
        (Q = !0));
      return;
    } catch (e) {
      console.warn('[DecodeWorker] TIFF WASM byte initialization failed', e);
    }
  for (let e of t || [])
    try {
      (await _t(ur({ module_or_path: e }), st, 'TIFF WASM URL initialization timed out'), (Q = !0));
      return;
    } catch (n) {
      console.warn('[DecodeWorker] TIFF WASM init failed for', e, n);
    }
}
async function rs() {
  if (!Ar)
    throw new Error(
      'Cannot decode JPEG XL: its WASM module was not delivered to the decode worker.'
    );
  (rr ||
    (rr = (async () => {
      try {
        await _t(Qn({ module_or_path: Ar }), ts, 'JPEG XL WASM initialization timed out');
      } catch (r) {
        throw ((rr = null), r);
      }
    })()),
    await rr);
}
function ns(r, t) {
  if (!t || typeof dr != 'function') return 0;
  let e;
  try {
    e = ro(dr(r));
  } catch {
    return 0;
  }
  if (e.length < 2) return 0;
  let n = (a, i) =>
      a <= t.maxAxis && i <= t.maxAxis && a * i <= t.maxArea && a * i * 4 <= t.maxBytes,
    o = _o(e, 0, t.displayWidth, n, 1, t.pixelBudget);
  return o ? o.index : 0;
}
function _s(r, t = 0, e, n = new Uint8Array(r)) {
  if (!Q) throw new Error('TIFF WASM decoder not initialized');
  let o = Nn,
    a = Sn,
    i = kn,
    c = Fn,
    l = jn,
    d = [],
    f = performance.now(),
    p = new Uint8Array(r);
  t === 0 && e && (t = ns(n, e));
  let u = (t === 0 || t === 1) && gr(n) > 0,
    w = u ? 2 : typeof o == 'function' ? o(n) : 1;
  if (t < 0 || t >= w) throw new Error(`TIFF page index ${t} is out of range (page count: ${w})`);
  u && (t = 1);
  let g = u
      ? zn(p)
      : t > 0 && typeof a == 'function'
        ? a(p, t)
        : t > 0 && typeof i == 'function'
          ? i(p, t)
          : typeof c == 'function'
            ? c(p)
            : l(p),
    b = performance.now();
  (d.push({ name: 'decode-wasm-rust', durationMs: b - f }),
    Number.isFinite(g.timing_metadata_ms) &&
      d.push({ name: 'decode-rust-metadata', durationMs: g.timing_metadata_ms }),
    Number.isFinite(g.timing_decode_ms) &&
      d.push({ name: 'decode-rust-read-image', durationMs: g.timing_decode_ms }),
    Number.isFinite(g.timing_convert_ms) &&
      d.push({ name: 'decode-rust-convert-pack', durationMs: g.timing_convert_ms }),
    Number.isFinite(g.timing_stats_ms) &&
      d.push({ name: 'decode-rust-stats', durationMs: g.timing_stats_ms }),
    Number.isFinite(g.timing_pack_ms) &&
      d.push({ name: 'decode-rust-pack', durationMs: g.timing_pack_ms }),
    g.direct_decode && d.push({ name: 'decode-rust-direct', durationMs: 1 }),
    (f = b));
  let y = g.width,
    v = g.height,
    h = g.channels,
    F = Number(g.sample_kind ?? 0),
    x = null,
    k =
      wr(h, g.photometric_interpretation, g.sample_format, g.bits_per_sample) &&
      (F === 1 || F === 3);
  h > 1 &&
    !k &&
    ((F === 1 || F === 3) && typeof g.planes_u8 == 'function'
      ? (x = g.planes_u8())
      : F === 0 && typeof g.planes_f32 == 'function' && (x = g.planes_f32()),
    x && x.length === 0 && (x = null));
  let W;
  if ((F === 1 || F === 3) && typeof g.take_data_as_u8 == 'function') {
    let U = g.take_data_as_u8();
    W = F === 3 ? new Uint16Array(U.buffer, U.byteOffset, U.byteLength / 2) : U;
  } else W = typeof g.take_data_as_f32 == 'function' ? g.take_data_as_f32() : g.get_data_as_f32();
  ((b = performance.now()),
    d.push({
      name: `decode-wasm-take-${F === 1 ? 'u8' : F === 3 ? 'u16' : 'f32'}`,
      durationMs: b - f,
    }),
    (f = b));
  let M = [],
    T = y * v,
    L = x && (F === 3 ? new Uint16Array(x.buffer, x.byteOffset, x.byteLength / 2) : x);
  if (h === 1) M.push(W);
  else if (L && L.length === T * h)
    for (let U = 0; U < h; U++) M.push(L.subarray(U * T, (U + 1) * T));
  else if (!k) {
    let U = W.constructor;
    for (let tt = 0; tt < h; tt++) {
      let O = new U(T);
      for (let K = 0; K < T; K++) O[K] = W[K * h + tt];
      M.push(O);
    }
  }
  return (
    (b = performance.now()),
    d.push({ name: 'decode-wasm-deinterleave', durationMs: b - f }),
    {
      pageIndex: t,
      pageCount: w,
      width: y,
      height: v,
      channels: h,
      bitsPerSample: g.bits_per_sample,
      sampleFormat: g.sample_format,
      sampleKind: F,
      compression: g.compression,
      predictor: g.predictor,
      photometricInterpretation: g.photometric_interpretation,
      planarConfiguration: g.planar_configuration,
      rowsPerStrip: g.rows_per_strip,
      stripCount: g.strip_count,
      stripByteCountTotal: Number(g.strip_byte_count_total || 0),
      stripByteCountMax: Number(g.strip_byte_count_max || 0),
      tileWidth: g.tile_width,
      tileLength: g.tile_length,
      tileCount: g.tile_count,
      directDecode: g.direct_decode,
      data: W,
      rasters: M,
      min: g.min_value,
      max: g.max_value,
      allTagsJson: g.all_tags_json,
      omeXml: g.ome_xml || void 0,
      geoJson: g.geo_json || void 0,
      pageDirectoryJson: g.page_directory_json || void 0,
      decodedWith: u ? 'wasm (bounded preview)' : 'wasm (worker)',
      decodeTimings: d,
    }
  );
}
async function so(r, t = 0, e, n) {
  G &&
    (await _t(G, st, 'TIFF WASM init wait timed out').catch(o =>
      console.warn('[DecodeWorker]', o)
    ));
  try {
    return _s(r, t, e, n ?? (await br(new Uint8Array(r))));
  } catch (o) {
    let a = String((o instanceof Error ? o.message : o) || 'WASM decode failed');
    throw new Error(a);
  }
}
async function os(r, t) {
  await I('TIFF region');
  let e = t.rect || {},
    n = t.sourceCacheKey ? String(t.sourceCacheKey) : '',
    o = null;
  if (n) {
    if (H?.key !== n) {
      if ((H?.decoder.free(), (H = null), !r.byteLength))
        throw new Error('TIFF region source is not cached in the decode worker');
      H = { key: n, decoder: new mt(new Uint8Array(r)) };
    }
    o = H.decoder;
  }
  let a = o
    ? o.decode(
        Number(t.pageIndex || 0),
        Number(e.x || 0),
        Number(e.y || 0),
        Number(e.width || 0),
        Number(e.height || 0)
      )
    : Rn(
        new Uint8Array(r),
        Number(t.pageIndex || 0),
        Number(e.x || 0),
        Number(e.y || 0),
        Number(e.width || 0),
        Number(e.height || 0)
      );
  return Q_(a);
}
function ss(r) {
  let t = new TextDecoder('latin1').decode(new Uint8Array(r, 0, Math.min(r.byteLength, 8192))),
    e = /^-Y (\d+) \+X (\d+)\s*$/m.exec(t);
  if (!e) return !1;
  let n = Number(e[1]),
    o = Number(e[2]);
  return n >= 16 && o * n >= 2e6;
}
async function is(r, t = 0, e) {
  let n = await br(new Uint8Array(r));
  if (
    t === 0 &&
    (G &&
      (await _t(G, st, 'TIFF WASM init wait timed out').catch(o =>
        console.warn('[DecodeWorker]', o)
      )),
    Q && typeof fr == 'function')
  ) {
    let o = performance.now(),
      a;
    try {
      a = fr(n);
      let i = eo(a, r.byteLength),
        c = (!i || a?.compression === 1) && gr(n) > 0;
      if (!c) {
        let l = Hn(r, n, a, Pn, o, En);
        if (l) {
          if (e?.includes(Cn(l.sampleFormat, l.bitsPerSample))) {
            let d = performance.now(),
              { min: f, max: p } = Dn(l.data);
            ((l.min = f),
              (l.max = p),
              l.decodeTimings.push({
                name: 'decode-tiff-wasm-range',
                durationMs: performance.now() - d,
              }));
          }
          return { ...l, decodedWith: l.decodedWith + ' (worker)' };
        }
      }
      if (c || i)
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
  return so(r, t, void 0, n);
}
function as(r) {
  if (!Q || typeof sr != 'function') throw new Error('EXR WASM decoder not initialized');
  let t = [],
    e = performance.now(),
    n = typeof ir == 'function' ? ir(new Uint8Array(r)) : sr(new Uint8Array(r)),
    o = performance.now();
  (t.push({ name: 'decode-exr-rust', durationMs: o - e }),
    Number.isFinite(n.timing_read_ms) &&
      t.push({ name: 'decode-exr-read-image', durationMs: n.timing_read_ms }),
    Number.isFinite(n.timing_pack_ms) &&
      t.push({ name: 'decode-exr-pack', durationMs: n.timing_pack_ms }),
    (e = o));
  let a = n.planar ? cs(n) : n.take_data_as_f32();
  ((o = performance.now()), t.push({ name: 'decode-exr-to-f32', durationMs: o - e }));
  let i = String(n.channel_names_csv || '')
      .split(',')
      .filter(Boolean),
    c = String(n.displayed_channels_csv || '')
      .split(',')
      .filter(Boolean),
    l = {
      width: n.width,
      height: n.height,
      data: a,
      format: n.format,
      type: n.data_type,
      channelNames: i,
      displayedChannels: c,
      shape: [n.width, n.height],
      flipY: !1,
      allTagsJson: n.all_tags_json,
      stats: { min: n.data_min, max: n.data_max },
      channels: n.channels,
      decodedWith: 'rust-exr-wasm (worker)',
      decodeTimings: t,
    };
  return (n.free?.(), l);
}
var oo = 256 * 1024;
function cs(r) {
  let t = r.channels,
    e = r.width * r.height,
    n = new Float32Array(e * t);
  for (let o = 0; o < e; o += oo) {
    let a = Math.min(oo, e - o),
      i = r.pack_pixels(o, a);
    n.set(new Float32Array(r.memory.buffer, i, a * t), o * t);
  }
  return n;
}
async function ls(r) {
  G && (await _t(G, st, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t)));
  try {
    return as(r);
  } catch (t) {
    let e = String((t instanceof Error ? t.message : t) || 'WASM EXR decode failed');
    throw new Error(e);
  }
}
function fs(r) {
  if (!Q || typeof lr != 'function') throw new Error('EXR ZIP planner is not initialized');
  let t = performance.now(),
    e = lr(new Uint8Array(r));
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
        offsets: e.offsets,
        compressed: e.take_compressed(),
        planMs: performance.now() - t,
      }
    : { supported: !1, source: r };
}
async function ds(r) {
  if (
    (G &&
      (await _t(G, st, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t))),
    !Q || typeof ar != 'function')
  )
    throw new Error('HDR WASM decoder not initialized');
  return G_(ar, r, 'worker');
}
function gs(r) {
  if (!Q || typeof cr != 'function') throw new Error('PNG WASM decoder not initialized');
  let t = [],
    e = performance.now(),
    n = cr(new Uint8Array(r)),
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
async function ps(r) {
  G && (await _t(G, st, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t)));
  try {
    return gs(r);
  } catch (t) {
    let e = String((t instanceof Error ? t.message : t) || 'WASM PNG decode failed');
    throw new Error(e);
  }
}
async function I(r) {
  if (
    (G &&
      (await _t(G, st, 'WASM init wait timed out').catch(t => console.warn('[DecodeWorker]', t))),
    !Q)
  )
    throw new Error(
      `Cannot decode ${r}: the Rust/WASM decoder failed to initialize. ${r} is decoded exclusively by WebAssembly in this extension.`
    );
}
async function us(r) {
  return (await I('PFM'), I_(mn, r, 'worker'));
}
async function ws(r) {
  return (await I('NetPBM'), L_(yn, r, 'worker'));
}
async function bs(r) {
  return (await I('NPY'), O_(bn, r, 'worker'));
}
async function hs(r) {
  return (await rs(), B_(qn, r, 'worker'));
}
async function ms(r) {
  throw new Error(
    '[external-codec:JPEG XR] a .jxr file needs the JPEG XR decoder, which is not in this build'
  );
}
async function ys(r) {
  throw new Error(
    '[external-codec:JPEG 2000] a .jp2 file needs the JPEG 2000 decoder, which is not in this build'
  );
}
async function vs(r) {
  return (await I('FITS'), D_(ln, r, 'worker'));
}
async function xs(r, t) {
  return (await I('NetCDF'), C_(un, r, t, 'worker'));
}
async function As(r, t) {
  return (await I('DICOM'), J_(cn, r, t, 'worker'));
}
async function js(r, t) {
  return (await I('ND2'), Y_(gn, r, t, 'worker'));
}
async function Fs(r, t) {
  return (await I('LIF'), $_(fn, r, t, 'worker'));
}
async function ks(r, t) {
  return (await I('SDT'), V_(vn, r, t, 'worker'));
}
async function Ss(r, t) {
  return (await I('CZI'), H_(sn, r, t, 'worker'));
}
var jr = null,
  ge = null,
  Ft = new Map();
async function zs() {
  if (!ge) {
    if (!jr) throw new Error('The heavy-codec module was not provided to the decode worker');
    ((ge = P_({ module_or_path: jr }).then(() => {})),
      ge.catch(() => {
        ge = null;
      }));
  }
  await ge;
}
async function kr(r) {
  return r.codec
    ? (await zs(), { layout: R_, plan: T_, region: W_ })
    : (await I('CZI'), { layout: _n, plan: on, region: an });
}
function Sr(r) {
  let t = String(r.key || '');
  if (r.directory instanceof ArrayBuffer)
    for (
      Ft.delete(t),
        Ft.set(t, {
          directory: new Uint8Array(r.directory),
          metadata:
            r.metadata instanceof ArrayBuffer ? new Uint8Array(r.metadata) : new Uint8Array(0),
        });
      Ft.size > 4;
    )
      Ft.delete(Ft.keys().next().value);
  let e = Ft.get(t);
  if (!e) throw new Error('CZI directory is not cached in the decode worker');
  return e;
}
function zr(r) {
  let { key: t, directory: e, metadata: n, codec: o, offsets: a, ...i } = r;
  return i;
}
async function Rs(r) {
  let { directory: t, metadata: e } = Sr(r),
    n = await kr(r);
  return JSON.parse(n.layout(t, e, JSON.stringify(zr(r))));
}
async function Ts(r) {
  let { directory: t } = Sr(r),
    e = await kr(r);
  return JSON.parse(e.plan(t, JSON.stringify(zr(r))));
}
async function Ws(r, t) {
  let { directory: e } = Sr(t),
    n = await kr(t);
  return X_(n.region, e, zr(t), r, new Uint32Array(t.offsets || []), 'worker');
}
async function Ms(r, t, e = {}) {
  switch (r) {
    case 'tiff':
      return e.preferParallelTiff
        ? is(t, Number(e.pageIndex || 0), e.rangeFormats)
        : so(t, Number(e.pageIndex || 0), e.levelHint);
    case 'tiff-region':
      return os(t, e);
    case 'exr':
      return ls(t);
    case 'exr-zip-plan':
      return fs(t);
    case 'npy':
      if (e?.numpyDataset) {
        (!V || V.key !== e.sourceCacheKey) &&
          (V?.decoder.free(),
          (V = {
            key: e.sourceCacheKey,
            decoder: e.niftiDataset ? new bt(new Uint8Array(t)) : new ht(new Uint8Array(t)),
          }));
        let n = Z_(a => V.decoder.decode(a), e, 'worker'),
          o = n?.metadata?.selectors;
        return (
          !e.niftiDataset &&
            Array.isArray(o) &&
            o.length === 0 &&
            (n.metadata.arrays?.length ?? 1) <= 1 &&
            (V.decoder.free(), (V = null), (n.sourceRetained = !1)),
          n
        );
      }
      return bs(t);
    case 'pfm':
      return us(t);
    case 'ppm':
      return ws(t);
    case 'png16':
      return ps(t);
    case 'hdr':
      if (e?.preferParallelHdr && ss(t)) {
        let n = performance.now(),
          o = Q && e.returnSource ? $n(new Uint8Array(t), Tn) : null;
        return {
          deferToParallelHdr: !0,
          hdrPlan: o,
          decodeTimings: o ? [{ name: 'hdr-plan-worker', durationMs: performance.now() - n }] : [],
        };
      }
      return ds(t);
    case 'jxl':
      return hs(t);
    case 'jxr':
      return ms(t);
    case 'jp2':
      return ys(t);
    case 'fits':
      return vs(t);
    case 'dicom':
      return As(t, Number(e.frameIndex || 0));
    case 'netcdf':
      return xs(t, e);
    case 'czi':
      return Ss(t, e);
    case 'czi-layout':
      return Rs(e);
    case 'czi-plan':
      return Ts(e);
    case 'czi-region':
      return Ws(t, e);
    case 'npy-ranged':
      return (await I('NumPy'), de(hn, 'npy', t, e, 'worker'));
    case 'nifti-ranged':
      return (await I('NIfTI'), de(wn, 'nifti', t, e, 'worker'));
    case 'nd2-ranged':
      return (await I('ND2'), de(pn, 'nd2', t, e, 'worker'));
    case 'lif-ranged':
      return (await I('LIF'), de(dn, 'lif', t, e, 'worker'));
    case 'nd2':
      return js(t, e);
    case 'lif':
      return Fs(t, e);
    case 'tga':
      return (await I('TGA'), K_(An, t, 'worker'));
    case 'sgi':
      return (await I('SGI RGB'), q_(xn, t, 'worker'));
    case 'sdt':
      return ks(t, e);
    default:
      throw new Error(`Unknown decode format: ${r}`);
  }
}
function Fr(r, t = new Set(), e = 0) {
  if (r == null || e > 4) return [...t];
  if (r instanceof ArrayBuffer) t.add(r);
  else if (ArrayBuffer.isView(r)) r.buffer instanceof ArrayBuffer && t.add(r.buffer);
  else if (Array.isArray(r)) for (let n of r) Fr(n, t, e + 1);
  else if (typeof r == 'object' && r.constructor === Object)
    for (let n of Object.keys(r)) Fr(r[n], t, e + 1);
  return [...t];
}
var V = null,
  pe = null,
  H = null;
self.onmessage = async r => {
  let t = r.data;
  if (t.type === 'jxl-module') {
    Ar = t.jxlModule;
    return;
  }
  if (t.type === 'codec-module') {
    jr = t.codecModule;
    return;
  }
  if (t.type === 'init') {
    ((G = es(t.tiffWasmModule || t.tiffWasmBuffer, t.tiffWasmUrls)),
      await G,
      self.postMessage({ type: 'ready', caps: { tiff: Q, tiffWasm: Q } }));
    return;
  }
  let { id: e, format: n, buffer: o, options: a } = t,
    i = a?.sourceCacheKey ? String(a.sourceCacheKey) : '',
    c = !1;
  try {
    let l = o;
    V &&
      (n !== 'npy' || !a?.numpyDataset || V.key !== i || o?.byteLength) &&
      (V.decoder.free(), (V = null));
    let d = n === 'npy' && a?.numpyDataset && V?.key === i,
      f = n === 'tiff-region' && !!i && H?.key === i;
    if (i && n !== 'tiff-region' && !a?.numpyDataset) {
      if (
        (H?.key !== i && (H?.decoder.free(), (H = null)),
        !l?.byteLength && pe?.key === i
          ? ((l = pe.buffer), (c = !0))
          : l?.byteLength && (pe = { key: i, buffer: l }),
        !l?.byteLength)
      )
        throw new Error('Source bytes are not cached in the decode worker');
    } else if (
      i &&
      (a?.numpyDataset && H && (H.decoder.free(), (H = null)),
      (pe = null),
      !l?.byteLength && !f && !d)
    )
      throw new Error('Source bytes are not cached in the decode worker');
    let p = await Ms(n, l, a),
      u = Fr(p),
      w = !!i && p?.sourceRetained !== !1,
      g = (o?.byteLength ?? 0) >= 64 * 1024 * 1024,
      b = !w && (u.some(h => h.byteLength >= 64 * 1024 * 1024) || (!!i && g)),
      y = !w && !b && g,
      v = !!a?.returnSource && !i && !c && o?.byteLength > 0 && (n === 'tiff' || !u.includes(o));
    (v && !u.includes(o) && u.push(o),
      self.postMessage(
        {
          id: e,
          ok: !0,
          result: p,
          sourceCached: w,
          retireWorker: b,
          retireWhenIdle: y,
          ...(v ? { sourceBuffer: o } : {}),
        },
        u
      ));
  } catch (l) {
    let d = String((l instanceof Error ? l.message : l) || 'decode failed');
    i &&
      (V?.decoder.free(), (V = null), (pe = null), H?.key === i && (H.decoder.free(), (H = null)));
    try {
      c || !o?.byteLength
        ? self.postMessage({ id: e, ok: !1, error: d })
        : self.postMessage({ id: e, ok: !1, error: d, buffer: o }, [o]);
    } catch {
      self.postMessage({ id: e, ok: !1, error: d });
    }
  }
};
