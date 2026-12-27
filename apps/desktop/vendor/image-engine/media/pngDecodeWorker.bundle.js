function ae(_, t) {
  return `rust-${_}-wasm (${t === 'worker' ? 'worker' : 'main thread'})`;
}
function At(_, t, e, n) {
  let s = performance.now(),
    o = t(new Uint8Array(_));
  try {
    let i = e ? o.take_data() : o.take_data_as_u16();
    return {
      width: o.width,
      height: o.height,
      depth: o.bit_depth,
      ctype: o.color_type,
      decodedData: i,
      decodedWith: ae('png', n),
      decodeTimings: [
        {
          name: e ? 'decode-png-low-rust' : 'decode-png16-rust',
          durationMs: performance.now() - s,
        },
      ],
    };
  } finally {
    o.free();
  }
}
var O = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), kt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), kt.unregister(this), t);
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
    if (e[1]) throw p(e[0]);
  }
  copy_data_as_u16_into(t) {
    let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
    if (e[1]) throw p(e[0]);
  }
  copy_data_as_u8_into(t) {
    let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
    if (e[1]) throw p(e[0]);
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
    if (t[3]) throw p(t[2]);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u16() {
    let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (t[3]) throw p(t[2]);
    var e = xt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  take_data_as_u8() {
    let t = r.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (t[3]) throw p(t[2]);
    var e = k(t[0], t[1]).slice();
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
Symbol.dispose && (O.prototype[Symbol.dispose] = O.prototype.free);
var K = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Ft.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ft.unregister(this), t);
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
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (K.prototype[Symbol.dispose] = K.prototype.free);
var Q = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), zt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), zt.unregister(this), t);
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
    if (n[2]) throw p(n[1]);
    return n[0] >>> 0;
  }
  get planar() {
    return r.exrresult_planar(this.__wbg_ptr) !== 0;
  }
  take_data_as_f32() {
    let t = r.exrresult_take_data_as_f32(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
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
Symbol.dispose && (Q.prototype[Symbol.dispose] = Q.prototype.free);
var Z = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), St.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), St.unregister(this), t);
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
    var e = E(t[0], t[1]).slice();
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
    var e = Zt(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get counts() {
    let t = r.exrzipplanjs_counts(this.__wbg_ptr);
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get data_y() {
    return r.exrzipplanjs_data_y(this.__wbg_ptr);
  }
  get displayed_names() {
    let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var e = Zt(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get height() {
    return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = r.exrzipplanjs_offsets(this.__wbg_ptr);
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get selection() {
    let t = r.exrzipplanjs_selection(this.__wbg_ptr);
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_compressed() {
    let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var e = k(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
  }
  get y_coordinates() {
    let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (Z.prototype[Symbol.dispose] = Z.prototype.free);
var tt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Rt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Rt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_f32rangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw p(e[1]);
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
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (tt.prototype[Symbol.dispose] = tt.prototype.free);
var et = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Ut.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ut.unregister(this), t);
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
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_metadata_as_f64() {
    let t = r.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (et.prototype[Symbol.dispose] = et.prototype.free);
var rt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Wt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Wt.unregister(this), t);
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
Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
var nt = class _ {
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
    r.__wbg_histogramresult_free(t, 0);
  }
  get counts() {
    let t = r.histogramresult_counts(this.__wbg_ptr);
    var e = H(t[0], t[1]).slice();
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
Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
var _t = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Ot.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ot.unregister(this), t);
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
Symbol.dispose && (_t.prototype[Symbol.dispose] = _t.prototype.free);
var st = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Mt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Mt.unregister(this), t);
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
    var e = k(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.jpegresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (st.prototype[Symbol.dispose] = st.prototype.free);
var ot = class _ {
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
    if (t[3]) throw p(t[2]);
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return r.labelresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ot.prototype[Symbol.dispose] = ot.prototype.free);
var $ = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Ct.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ct.unregister(this), t);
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
    var e = k(t[0], t[1]).slice();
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
Symbol.dispose && ($.prototype[Symbol.dispose] = $.prototype.free);
var it = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Tt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_niftidataset_free(t, 0);
  }
  decode(t) {
    let e = jt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      n = d,
      s = r.niftidataset_decode(this.__wbg_ptr, e, n);
    if (s[2]) throw p(s[1]);
    return O.__wrap(s[0]);
  }
  constructor(t) {
    let e = S(t, r.__wbindgen_malloc),
      n = d,
      s = r.niftidataset_new(e, n);
    if (s[2]) throw p(s[1]);
    return ((this.__wbg_ptr = s[0]), Tt.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (it.prototype[Symbol.dispose] = it.prototype.free);
var at = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Lt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_numpydataset_free(t, 0);
  }
  decode(t) {
    let e = jt(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      n = d,
      s = r.numpydataset_decode(this.__wbg_ptr, e, n);
    if (s[2]) throw p(s[1]);
    return O.__wrap(s[0]);
  }
  constructor(t) {
    let e = S(t, r.__wbindgen_malloc),
      n = d,
      s = r.numpydataset_new(e, n);
    if (s[2]) throw p(s[1]);
    return ((this.__wbg_ptr = s[0]), Lt.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
var M = class _ {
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
    var e = xt(t[0], t[1]).slice();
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
Symbol.dispose && (M.prototype[Symbol.dispose] = M.prototype.free);
var ct = class _ {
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
    r.__wbg_pngrgba8js_free(t, 0);
  }
  get height() {
    return r.pngrgba8js_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = r.pngrgba8js_take_data(this.__wbg_ptr);
    var e = k(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.pngrgba8js_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
var lt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), It.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), It.unregister(this), t);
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
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get row_offsets() {
    let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get targets() {
    let t = r.psdcompositeplanjs_targets(this.__wbg_ptr);
    var e = k(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
var pt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Et.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Et.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rawrangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw p(e[1]);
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
    var e = k(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  take_planes() {
    let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
    var e = k(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
};
Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
var gt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Pt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rgbalayercompositor_free(t, 0);
  }
  add_arithmetic_f32_surface(t, e, n, s) {
    let o = +e,
      i = +n,
      a = +s,
      c = z(t, r.__wbindgen_malloc),
      g = d,
      l = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, c, g, o, i, a);
    if (l[1]) throw p(l[0]);
  }
  add_channels_f32(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = z(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_channels_f64(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = pe(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_channels_i16(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = W(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_channels_i32(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = vt(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_channels_i8(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = S(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_channels_u16(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = W(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_channels_u32(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = vt(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_channels_u8(t, e, n, s, o, i, a, c, g) {
    let l = +e,
      w = +n,
      f = +s,
      h = +o,
      b = +i,
      m = +a,
      y = +c,
      v = +g,
      u = S(t, r.__wbindgen_malloc),
      A = d,
      x = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, u, A, l, w, f, h, b, m, y, v);
    if (x[1]) throw p(x[0]);
  }
  add_f32(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = z(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_add_f32(this.__wbg_ptr, y, v, g, l, w, f, h, b, m);
    if (u[1]) throw p(u[0]);
  }
  add_u16(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = W(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_add_u16(this.__wbg_ptr, y, v, g, l, w, f, h, b, m);
    if (u[1]) throw p(u[0]);
  }
  add_u8(t, e, n, s, o, i, a) {
    let c = +e,
      g = +n,
      l = +s,
      w = +o,
      f = +i,
      h = +a,
      b = S(t, r.__wbindgen_malloc),
      m = d,
      y = r.rgbalayercompositor_add_u8(this.__wbg_ptr, b, m, c, g, l, w, f, h);
    if (y[1]) throw p(y[0]);
  }
  apply_brightness_mask_f32_surface(t, e, n, s) {
    let o = +e,
      i = +n,
      a = +s,
      c = z(t, r.__wbindgen_malloc),
      g = d,
      l = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, c, g, o, i, a);
    if (l[1]) throw p(l[0]);
  }
  begin_isolated_f32(t, e, n, s, o, i) {
    let a = +e,
      c = +n,
      g = +s,
      l = +o,
      w = +i,
      f = z(t, r.__wbindgen_malloc),
      h = d,
      b = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, f, h, a, c, g, l, w);
    if (b[1]) throw p(b[0]);
  }
  begin_isolated_u16(t, e, n, s, o, i) {
    let a = +e,
      c = +n,
      g = +s,
      l = +o,
      w = +i,
      f = W(t, r.__wbindgen_malloc),
      h = d,
      b = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, f, h, a, c, g, l, w);
    if (b[1]) throw p(b[0]);
  }
  begin_isolated_u8(t, e, n, s, o) {
    let i = +e,
      a = +n,
      c = +s,
      g = +o,
      l = S(t, r.__wbindgen_malloc),
      w = d,
      f = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, l, w, i, a, c, g);
    if (f[1]) throw p(f[0]);
  }
  get covered_count() {
    return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
  }
  finish_isolated(t, e) {
    let n = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
    if (n[1]) throw p(n[0]);
  }
  isolated_add_arithmetic_f32_surface(t, e, n, s) {
    let o = +e,
      i = +n,
      a = +s,
      c = z(t, r.__wbindgen_malloc),
      g = d,
      l = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(this.__wbg_ptr, c, g, o, i, a);
    if (l[1]) throw p(l[0]);
  }
  isolated_add_f32_surface(t, e, n, s) {
    let o = +e,
      i = +n,
      a = +s,
      c = z(t, r.__wbindgen_malloc),
      g = d,
      l = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, c, g, o, i, a);
    if (l[1]) throw p(l[0]);
  }
  isolated_apply_alpha_mask_f32(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = z(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
        this.__wbg_ptr,
        y,
        v,
        g,
        l,
        w,
        f,
        h,
        b,
        m
      );
    if (u[1]) throw p(u[0]);
  }
  isolated_apply_alpha_mask_u16(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = W(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
        this.__wbg_ptr,
        y,
        v,
        g,
        l,
        w,
        f,
        h,
        b,
        m
      );
    if (u[1]) throw p(u[0]);
  }
  isolated_apply_alpha_mask_u8(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = S(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
        this.__wbg_ptr,
        y,
        v,
        g,
        l,
        w,
        f,
        h,
        b,
        m
      );
    if (u[1]) throw p(u[0]);
  }
  isolated_apply_direct(t, e, n) {
    let s = +t,
      o = +n,
      i = z(e, r.__wbindgen_malloc),
      a = d,
      c = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, s, i, a, o);
    if (c[1]) throw p(c[0]);
  }
  isolated_apply_hue(t, e, n, s, o) {
    let i = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, s, o);
    if (i[1]) throw p(i[0]);
  }
  isolated_apply_lut(t, e) {
    let n = +e,
      s = z(t, r.__wbindgen_malloc),
      o = d,
      i = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, s, o, n);
    if (i[1]) throw p(i[0]);
  }
  isolated_apply_selective_hue(t, e) {
    let n = +e,
      s = z(t, r.__wbindgen_malloc),
      o = d,
      i = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, s, o, n);
    if (i[1]) throw p(i[0]);
  }
  isolated_begin_masked_adjustment() {
    let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (t[1]) throw p(t[0]);
  }
  isolated_finish_masked_adjustment_f32(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = z(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
        this.__wbg_ptr,
        y,
        v,
        g,
        l,
        w,
        f,
        h,
        b,
        m
      );
    if (u[1]) throw p(u[0]);
  }
  isolated_finish_masked_adjustment_u16(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = W(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
        this.__wbg_ptr,
        y,
        v,
        g,
        l,
        w,
        f,
        h,
        b,
        m
      );
    if (u[1]) throw p(u[0]);
  }
  isolated_finish_masked_adjustment_u8(t, e, n, s, o, i, a, c) {
    let g = +e,
      l = +n,
      w = +s,
      f = +o,
      h = +i,
      b = +a,
      m = +c,
      y = S(t, r.__wbindgen_malloc),
      v = d,
      u = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
        this.__wbg_ptr,
        y,
        v,
        g,
        l,
        w,
        f,
        h,
        b,
        m
      );
    if (u[1]) throw p(u[0]);
  }
  get max_value() {
    return r.rgbalayercompositor_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return r.rgbalayercompositor_min_value(this.__wbg_ptr);
  }
  constructor(t, e, n) {
    let s = r.rgbalayercompositor_new(t, e, n);
    if (s[2]) throw p(s[1]);
    return ((this.__wbg_ptr = s[0]), Pt.register(this, this.__wbg_ptr, this), this);
  }
  take_data() {
    let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_channels(t) {
    let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
    if (e[3]) throw p(e[2]);
    var n = F(e[0], e[1]).slice();
    return (r.__wbindgen_free(e[0], e[1] * 4, 4), n);
  }
  take_isolated_surface() {
    let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (t[3]) throw p(t[2]);
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
var dt = class _ {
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
    r.__wbg_stabilitycurveresult_free(t, 0);
  }
  get area_fractions() {
    let t = r.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var e = U(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get bins() {
    let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
    var e = H(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get object_counts() {
    let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var e = E(t[0], t[1]).slice();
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
Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
var ft = class _ {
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
    var e = k(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.tgaresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
var wt = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Gt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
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
    var e = k(t[0], t[1]).slice();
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
    return V.__wrap(t);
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
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var V = class _ {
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
    r.__wbg_tiffpreviewinput_free(t, 0);
  }
  input_ptr(t) {
    let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
    if (e[2]) throw p(e[1]);
    return e[0] >>> 0;
  }
  get memory() {
    return r.tiffpreviewinput_memory(this.__wbg_ptr);
  }
  sample(t, e, n, s) {
    let o = +e,
      i = +n,
      a = +s,
      c = vt(t, r.__wbindgen_malloc),
      g = d,
      l = r.tiffpreviewinput_sample(this.__wbg_ptr, c, g, o, i, a);
    if (l[2]) throw p(l[1]);
    return G.__wrap(l[0]);
  }
};
Symbol.dispose && (V.prototype[Symbol.dispose] = V.prototype.free);
var G = class _ {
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
Symbol.dispose && (G.prototype[Symbol.dispose] = G.prototype.free);
var bt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Xt.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffregiondecoder_free(t, 0);
  }
  decode(t, e, n, s, o) {
    let i = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, s, o);
    if (i[2]) throw p(i[1]);
    return q.__wrap(i[0]);
  }
  constructor(t) {
    let e = S(t, r.__wbindgen_malloc),
      n = d,
      s = r.tiffregiondecoder_new(e, n);
    return ((this.__wbg_ptr = s), Xt.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
var q = class _ {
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
    var e = F(t[0], t[1]).slice();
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
Symbol.dispose && (q.prototype[Symbol.dispose] = q.prototype.free);
var ut = class _ {
  static __wrap(t) {
    let e = Object.create(_.prototype);
    return ((e.__wbg_ptr = t), Kt.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Kt.unregister(this), t);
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
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get_data_bytes() {
    let t = r.tiffresult_get_data_bytes(this.__wbg_ptr);
    var e = k(t[0], t[1]).slice();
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
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  planes_u8() {
    let t = r.tiffresult_planes_u8(this.__wbg_ptr);
    var e = k(t[0], t[1]).slice();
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
    var e = F(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u8() {
    let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var e = k(t[0], t[1]).slice();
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
Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
var ht = class _ {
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
Symbol.dispose && (ht.prototype[Symbol.dispose] = ht.prototype.free);
function te(_) {
  let t = S(_, r.__wbindgen_malloc),
    e = d,
    n = r.decode_png16_fast(t, e);
  if (n[2]) throw p(n[1]);
  return M.__wrap(n[0]);
}
function ee(_) {
  let t = S(_, r.__wbindgen_malloc),
    e = d,
    n = r.decode_png_low(t, e);
  if (n[2]) throw p(n[1]);
  return $.__wrap(n[0]);
}
function re(_) {
  let t = S(_, r.__wbindgen_malloc),
    e = d,
    n = r.decode_png_samples_fast(t, e);
  if (n[2]) throw p(n[1]);
  return M.__wrap(n[0]);
}
function ce() {
  return {
    __proto__: null,
    './tiff_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, n) {
        new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(k(t, e));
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
        t.set(xt(e, n));
      },
      __wbg_set_d0e2abd6ed08e04c: function (t, e, n) {
        t.set(F(e, n));
      },
      __wbg_set_feb3714f475485ba: function (t, e, n) {
        t.set(k(e, n));
      },
      __wbg_stack_575c4e0918581b9c: function (t, e) {
        let n = e.stack,
          s = jt(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
          o = d;
        (mt().setInt32((t >>> 0) + 4, o, !0), mt().setInt32((t >>> 0) + 0, s, !0));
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
var kt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_decodedarray_free(_, 1)),
  Ft =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_demosaicresult_free(_, 1)),
  zt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrresult_free(_, 1)),
  St =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_exrzipplanjs_free(_, 1)),
  Rt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_f32rangeresult_free(_, 1)),
  Ut =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrresult_free(_, 1)),
  Wt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_hdrscanlineplanjs_free(_, 1)),
  Dt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_histogramresult_free(_, 1)),
  Ot =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_imagestats_free(_, 1)),
  Mt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_jpegresult_free(_, 1)),
  Nt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_labelresult_free(_, 1)),
  Ct =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_lowbitpngjs_free(_, 1)),
  Tt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_niftidataset_free(_, 1)),
  Lt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_numpydataset_free(_, 1)),
  Jt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngresult_free(_, 1)),
  Bt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_pngrgba8js_free(_, 1)),
  It =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_psdcompositeplanjs_free(_, 1)),
  Et =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rawrangeresult_free(_, 1)),
  Pt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_rgbalayercompositor_free(_, 1)),
  $t =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_stabilitycurveresult_free(_, 1)),
  Vt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tgaresult_free(_, 1)),
  Gt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tifffloatstripplanjs_free(_, 1)),
  qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewinput_free(_, 1)),
  Ht =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffpreviewrangeresult_free(_, 1)),
  Xt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregiondecoder_free(_, 1)),
  Yt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffregionjs_free(_, 1)),
  Kt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffresult_free(_, 1)),
  Qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(_ => r.__wbg_tiffstripmetadatajs_free(_, 1));
function F(_, t) {
  return ((_ = _ >>> 0), ne().subarray(_ / 4, _ / 4 + t));
}
function U(_, t) {
  return ((_ = _ >>> 0), _e().subarray(_ / 8, _ / 8 + t));
}
function H(_, t) {
  return ((_ = _ >>> 0), le().subarray(_ / 4, _ / 4 + t));
}
function Zt(_, t) {
  _ = _ >>> 0;
  let e = mt(),
    n = [];
  for (let s = _; s < _ + 4 * t; s += 4) n.push(r.__wbindgen_externrefs.get(e.getUint32(s, !0)));
  return (r.__externref_drop_slice(_, t), n);
}
function xt(_, t) {
  return ((_ = _ >>> 0), se().subarray(_ / 2, _ / 2 + t));
}
function E(_, t) {
  return ((_ = _ >>> 0), oe().subarray(_ / 4, _ / 4 + t));
}
function k(_, t) {
  return ((_ = _ >>> 0), D().subarray(_ / 1, _ / 1 + t));
}
var R = null;
function mt() {
  return (
    (R === null ||
      R.buffer.detached === !0 ||
      (R.buffer.detached === void 0 && R.buffer !== r.memory.buffer)) &&
      (R = new DataView(r.memory.buffer)),
    R
  );
}
var C = null;
function ne() {
  return ((C === null || C.byteLength === 0) && (C = new Float32Array(r.memory.buffer)), C);
}
var T = null;
function _e() {
  return ((T === null || T.byteLength === 0) && (T = new Float64Array(r.memory.buffer)), T);
}
var L = null;
function le() {
  return ((L === null || L.byteLength === 0) && (L = new Int32Array(r.memory.buffer)), L);
}
function j(_, t) {
  return ((_ = _ >>> 0), de(D().subarray(_, _ + t)));
}
var J = null;
function se() {
  return ((J === null || J.byteLength === 0) && (J = new Uint16Array(r.memory.buffer)), J);
}
var B = null;
function oe() {
  return ((B === null || B.byteLength === 0) && (B = new Uint32Array(r.memory.buffer)), B);
}
var I = null;
function D() {
  return ((I === null || I.byteLength === 0) && (I = new Uint8Array(r.memory.buffer)), I);
}
function W(_, t) {
  let e = t(_.length * 2, 2) >>> 0;
  return (se().set(_, e / 2), (d = _.length), e);
}
function vt(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (oe().set(_, e / 4), (d = _.length), e);
}
function S(_, t) {
  let e = t(_.length * 1, 1) >>> 0;
  return (D().set(_, e / 1), (d = _.length), e);
}
function z(_, t) {
  let e = t(_.length * 4, 4) >>> 0;
  return (ne().set(_, e / 4), (d = _.length), e);
}
function pe(_, t) {
  let e = t(_.length * 8, 8) >>> 0;
  return (_e().set(_, e / 8), (d = _.length), e);
}
function jt(_, t, e) {
  if (e === void 0) {
    let a = P.encode(_),
      c = t(a.length, 1) >>> 0;
    return (
      D()
        .subarray(c, c + a.length)
        .set(a),
      (d = a.length),
      c
    );
  }
  let n = _.length,
    s = t(n, 1) >>> 0,
    o = D(),
    i = 0;
  for (; i < n; i++) {
    let a = _.charCodeAt(i);
    if (a > 127) break;
    o[s + i] = a;
  }
  if (i !== n) {
    (i !== 0 && (_ = _.slice(i)), (s = e(s, n, (n = i + _.length * 3), 1) >>> 0));
    let a = D().subarray(s + i, s + n),
      c = P.encodeInto(_, a);
    ((i += c.written), (s = e(s, n, i, 1) >>> 0));
  }
  return ((d = i), s);
}
function p(_) {
  let t = r.__wbindgen_externrefs.get(_);
  return (r.__externref_table_dealloc(_), t);
}
var Y = new TextDecoder('utf-8', { ignoreBOM: !0 });
Y.decode();
var ge = 2146435072,
  yt = 0;
function de(_) {
  return (
    (yt += _.length),
    yt >= ge && ((Y = new TextDecoder('utf-8', { ignoreBOM: !0 })), Y.decode(), (yt = _.length)),
    Y.decode(_)
  );
}
var P = new TextEncoder();
'encodeInto' in P ||
  (P.encodeInto = function (_, t) {
    let e = P.encode(_);
    return (t.set(e), { read: _.length, written: e.length });
  });
var d = 0,
  fe,
  we,
  r;
function be(_, t) {
  return (
    (we = _),
    (r = _.exports),
    (fe = t),
    (R = null),
    (C = null),
    (T = null),
    (L = null),
    (J = null),
    (B = null),
    (I = null),
    r.__wbindgen_start(),
    r
  );
}
async function ue(_, t) {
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
var N;
async function ie(_) {
  return r !== void 0
    ? r
    : (N === void 0 &&
        ((N = he(_)),
        N.catch(() => {
          N = void 0;
        })),
      N);
}
async function he(_) {
  (_ !== void 0 &&
    (Object.getPrototypeOf(_) === Object.prototype
      ? ({ module_or_path: _ } = _)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    _ === void 0 && (_ = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = ce();
  (typeof _ == 'string' ||
    (typeof Request == 'function' && _ instanceof Request) ||
    (typeof URL == 'function' && _ instanceof URL)) &&
    (_ = fetch(_));
  let { instance: e, module: n } = await ue(await _, t);
  return be(e, n);
}
var X = !1;
self.onmessage = async _ => {
  let t = _.data;
  if (t.type === 'init') {
    try {
      (await ie({ module_or_path: t.tiffWasmModule || t.tiffWasmBuffer }), (X = !0));
    } catch (o) {
      console.warn(
        '[PngDecodeWorker] WASM unavailable; the webview will load its fallback on demand:',
        o
      );
    }
    self.postMessage({ type: 'ready', caps: { png16: X, png8: X, 'png-low': X } });
    return;
  }
  let { id: e, format: n, buffer: s } = t;
  if (n !== 'png16' && n !== 'png8' && n !== 'png-low') {
    self.postMessage({ id: e, ok: !1, error: `Unsupported PNG worker format: ${n}`, buffer: s }, [
      s,
    ]);
    return;
  }
  try {
    if (!X) throw new Error('PNG WASM decoder not initialized');
    let o = n === 'png-low',
      a = At(s, o ? ee : n === 'png8' ? re : te, o, 'worker'),
      c = [];
    a.decodedData?.buffer instanceof ArrayBuffer && c.push(a.decodedData.buffer);
    let g = c.some(l => l.byteLength >= 64 * 1024 * 1024);
    self.postMessage({ id: e, ok: !0, result: a, retireWorker: g }, c);
  } catch (o) {
    self.postMessage({ id: e, ok: !1, error: String(o?.message || o), buffer: s }, [s]);
  }
};
