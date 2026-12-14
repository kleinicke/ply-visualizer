/* @ts-self-types="./tiff_wasm.d.ts" */

export class DecodedArray {
  static __wrap(ptr) {
    const obj = Object.create(DecodedArray.prototype);
    obj.__wbg_ptr = ptr;
    DecodedArrayFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    DecodedArrayFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_decodedarray_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get bits_per_sample() {
    const ret = wasm.decodedarray_bits_per_sample(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {boolean}
   */
  get can_reuse_source() {
    const ret = wasm.decodedarray_can_reuse_source(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.decodedarray_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Consume the decoded carrier while copying it directly into a
   * JavaScript-owned buffer. Unlike returning `Vec<T>`, wasm-bindgen does
   * not allocate a second JS typed array here; callers can reuse the source
   * ArrayBuffer that was already transferred into the decode worker.
   * @param {Float32Array} target
   */
  copy_data_as_f32_into(target) {
    const ret = wasm.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, target);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint16Array} target
   */
  copy_data_as_u16_into(target) {
    const ret = wasm.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, target);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint8Array} target
   */
  copy_data_as_u8_into(target) {
    const ret = wasm.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, target);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @returns {number}
   */
  get data_len() {
    const ret = wasm.decodedarray_data_len(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get data_max() {
    const ret = wasm.decodedarray_data_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get data_min() {
    const ret = wasm.decodedarray_data_min(this.__wbg_ptr);
    return ret;
  }
  discard_data() {
    wasm.decodedarray_discard_data(this.__wbg_ptr);
  }
  /**
   * @returns {string}
   */
  get format_label() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.decodedarray_format_label(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.decodedarray_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {string}
   */
  get metadata_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.decodedarray_metadata_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get non_finite_count() {
    const ret = wasm.decodedarray_non_finite_count(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get sample_format() {
    const ret = wasm.decodedarray_sample_format(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get sample_kind() {
    const ret = wasm.decodedarray_sample_kind(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get source_data_offset() {
    const ret = wasm.decodedarray_source_data_offset(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {string}
   */
  get source_numeric_type() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.decodedarray_source_numeric_type(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {Float32Array}
   */
  take_data_as_f32() {
    const ret = wasm.decodedarray_take_data_as_f32(this.__wbg_ptr);
    if (ret[3]) {
      throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {Uint16Array}
   */
  take_data_as_u16() {
    const ret = wasm.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (ret[3]) {
      throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
    return v1;
  }
  /**
   * @returns {Uint8Array}
   */
  take_data_as_u8() {
    const ret = wasm.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (ret[3]) {
      throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get type_max() {
    const ret = wasm.decodedarray_type_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get type_min() {
    const ret = wasm.decodedarray_type_min(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get valid_count() {
    const ret = wasm.decodedarray_valid_count(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.decodedarray_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) DecodedArray.prototype[Symbol.dispose] = DecodedArray.prototype.free;

export class DemosaicResult {
  static __wrap(ptr) {
    const obj = Object.create(DemosaicResult.prototype);
    obj.__wbg_ptr = ptr;
    DemosaicResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    DemosaicResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_demosaicresult_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.demosaicresult_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get gain_b() {
    const ret = wasm.demosaicresult_gain_b(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get gain_g() {
    const ret = wasm.demosaicresult_gain_g(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get gain_r() {
    const ret = wasm.demosaicresult_gain_r(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.demosaicresult_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Float32Array}
   */
  take_data() {
    const ret = wasm.demosaicresult_take_data(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.demosaicresult_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) DemosaicResult.prototype[Symbol.dispose] = DemosaicResult.prototype.free;

export class ExrResult {
  static __wrap(ptr) {
    const obj = Object.create(ExrResult.prototype);
    obj.__wbg_ptr = ptr;
    ExrResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    ExrResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_exrresult_free(ptr, 0);
  }
  /**
   * @returns {string}
   */
  get all_tags_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.exrresult_all_tags_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {string}
   */
  get channel_names_csv() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.exrresult_channel_names_csv(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.exrresult_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get data_max() {
    const ret = wasm.exrresult_data_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get data_min() {
    const ret = wasm.exrresult_data_min(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get data_type() {
    const ret = wasm.exrresult_data_type(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {string}
   */
  get displayed_channels_csv() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.exrresult_displayed_channels_csv(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get format() {
    const ret = wasm.exrresult_format(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.exrresult_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * The module's memory, which `pack_pixels` points into.
   * @returns {any}
   */
  get memory() {
    const ret = wasm.exrresult_memory(this.__wbg_ptr);
    return ret;
  }
  /**
   * Interleave `count` pixels from `first_pixel` of a planar result
   * (`decode_exr_planar_fast`) and return where they start in `memory`.
   * The caller must copy them out before any other call into the module.
   * @param {number} first_pixel
   * @param {number} count
   * @returns {number}
   */
  pack_pixels(first_pixel, count) {
    const ret = wasm.exrresult_pack_pixels(this.__wbg_ptr, first_pixel, count);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return ret[0] >>> 0;
  }
  /**
   * Whether `pack_pixels` serves this result (`decode_exr_planar_fast` of a
   * multi-channel image); otherwise `take_data_as_f32` holds the samples.
   * @returns {boolean}
   */
  get planar() {
    const ret = wasm.exrresult_planar(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {Float32Array}
   */
  take_data_as_f32() {
    const ret = wasm.exrresult_take_data_as_f32(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get timing_pack_ms() {
    const ret = wasm.exrresult_timing_pack_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_read_ms() {
    const ret = wasm.exrresult_timing_read_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_total_ms() {
    const ret = wasm.exrresult_timing_total_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.exrresult_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) ExrResult.prototype[Symbol.dispose] = ExrResult.prototype.free;

/**
 * Metadata plus the independently compressed scanline blocks for the common
 * single-channel Float32 ZIP16 EXR layout. `None` means the caller must use
 * the full compatibility decoder.
 */
export class ExrZipPlanJs {
  static __wrap(ptr) {
    const obj = Object.create(ExrZipPlanJs.prototype);
    obj.__wbg_ptr = ptr;
    ExrZipPlanJsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    ExrZipPlanJsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_exrzipplanjs_free(ptr, 0);
  }
  /**
   * @returns {string}
   */
  get all_tags_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.exrzipplanjs_all_tags_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * Each channel's pixel type: 0 u32, 1 half, 2 float.
   * @returns {Uint32Array}
   */
  get channel_kinds() {
    const ret = wasm.exrzipplanjs_channel_kinds(this.__wbg_ptr);
    var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {string}
   */
  get channel_name() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.exrzipplanjs_channel_name(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * Every channel, in the file's (block) order.
   * @returns {string[]}
   */
  get channel_names() {
    const ret = wasm.exrzipplanjs_channel_names(this.__wbg_ptr);
    var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {Uint32Array}
   */
  get counts() {
    const ret = wasm.exrzipplanjs_counts(this.__wbg_ptr);
    var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get data_y() {
    const ret = wasm.exrzipplanjs_data_y(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {string[]}
   */
  get displayed_names() {
    const ret = wasm.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.exrzipplanjs_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Each block's start in the planned file; empty when the blocks were
   * joined into `take_compressed` instead.
   * @returns {Uint32Array}
   */
  get offsets() {
    const ret = wasm.exrzipplanjs_offsets(this.__wbg_ptr);
    var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * The displayed channels as indices into `channel_names` (-1: shown as 1.0).
   * @returns {Int32Array}
   */
  get selection() {
    const ret = wasm.exrzipplanjs_selection(this.__wbg_ptr);
    var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * Move the compressed payload into JavaScript without retaining a second
   * copy in the plan object.
   * @returns {Uint8Array}
   */
  take_compressed() {
    const ret = wasm.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.exrzipplanjs_width(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Int32Array}
   */
  get y_coordinates() {
    const ret = wasm.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
}
if (Symbol.dispose) ExrZipPlanJs.prototype[Symbol.dispose] = ExrZipPlanJs.prototype.free;

/**
 * f32 samples and their finite min/max: displayed EXR ZIP16 channels, or a
 * converted TIFF strip range.
 */
export class F32RangeResult {
  static __wrap(ptr) {
    const obj = Object.create(F32RangeResult.prototype);
    obj.__wbg_ptr = ptr;
    F32RangeResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    F32RangeResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_f32rangeresult_free(ptr, 0);
  }
  /**
   * Moves the samples into the start of a JavaScript-owned array instead
   * of allocating a new one, so a worker can assemble its range in place.
   *
   * # Errors
   *
   * The target is shorter than the samples.
   * @param {Float32Array} target
   * @returns {number}
   */
  copy_data_into(target) {
    const ret = wasm.f32rangeresult_copy_data_into(this.__wbg_ptr, target);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return ret[0] >>> 0;
  }
  /**
   * @returns {number}
   */
  get max() {
    const ret = wasm.f32rangeresult_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get min() {
    const ret = wasm.f32rangeresult_min(this.__wbg_ptr);
    return ret;
  }
  /**
   * The samples; moved out, so a second call returns an empty array.
   * @returns {Float32Array}
   */
  take_data() {
    const ret = wasm.f32rangeresult_take_data(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
}
if (Symbol.dispose) F32RangeResult.prototype[Symbol.dispose] = F32RangeResult.prototype.free;

export class HdrResult {
  static __wrap(ptr) {
    const obj = Object.create(HdrResult.prototype);
    obj.__wbg_ptr = ptr;
    HdrResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    HdrResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_hdrresult_free(ptr, 0);
  }
  /**
   * @returns {string}
   */
  get all_tags_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.hdrresult_all_tags_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.hdrresult_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Float32Array}
   */
  take_data_as_f32() {
    const ret = wasm.hdrresult_take_data_as_f32(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {Float64Array}
   */
  take_metadata_as_f64() {
    const ret = wasm.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
    var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v1;
  }
}
if (Symbol.dispose) HdrResult.prototype[Symbol.dispose] = HdrResult.prototype.free;

/**
 * Scanline offsets of an HDR file, for the parallel decode.
 */
export class HdrScanlinePlanJs {
  static __wrap(ptr) {
    const obj = Object.create(HdrScanlinePlanJs.prototype);
    obj.__wbg_ptr = ptr;
    HdrScanlinePlanJsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    HdrScanlinePlanJsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_hdrscanlineplanjs_free(ptr, 0);
  }
  /**
   * @returns {string}
   */
  get all_tags_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get exposure() {
    const ret = wasm.hdrscanlineplanjs_exposure(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get gamma() {
    const ret = wasm.hdrscanlineplanjs_gamma(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.hdrscanlineplanjs_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * `height + 1` scanline start offsets (the last is the end).
   * @returns {Float64Array}
   */
  get offsets() {
    const ret = wasm.hdrscanlineplanjs_offsets(this.__wbg_ptr);
    var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.hdrscanlineplanjs_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) HdrScanlinePlanJs.prototype[Symbol.dispose] = HdrScanlinePlanJs.prototype.free;

/**
 * A 256-bin histogram of a scalar plane. Small enough that getters clone
 * rather than following the one-shot `take_*` convention used for
 * full-resolution rasters.
 */
export class HistogramResult {
  static __wrap(ptr) {
    const obj = Object.create(HistogramResult.prototype);
    obj.__wbg_ptr = ptr;
    HistogramResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    HistogramResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_histogramresult_free(ptr, 0);
  }
  /**
   * @returns {Int32Array}
   */
  get counts() {
    const ret = wasm.histogramresult_counts(this.__wbg_ptr);
    var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get max() {
    const ret = wasm.histogramresult_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get min() {
    const ret = wasm.histogramresult_min(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get non_finite_count() {
    const ret = wasm.histogramresult_non_finite_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get total() {
    const ret = wasm.histogramresult_total(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) HistogramResult.prototype[Symbol.dispose] = HistogramResult.prototype.free;

/**
 * Result of `compute_image_stats_f32/u8/u16`, ported from
 * `ImageStatsCalculator` in `media/modules/normalization-helper.ts`. Unlike
 * `DecodedArray`, this is small (7 numbers) so it uses plain getters —
 * no one-shot `take_*` contract needed.
 */
export class ImageStats {
  static __wrap(ptr) {
    const obj = Object.create(ImageStats.prototype);
    obj.__wbg_ptr = ptr;
    ImageStatsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    ImageStatsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_imagestats_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get max() {
    const ret = wasm.imagestats_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get mean() {
    const ret = wasm.imagestats_mean(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get min() {
    const ret = wasm.imagestats_min(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get non_finite_count() {
    const ret = wasm.imagestats_non_finite_count(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get std() {
    const ret = wasm.imagestats_std(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get total_count() {
    const ret = wasm.imagestats_total_count(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get valid_count() {
    const ret = wasm.imagestats_valid_count(this.__wbg_ptr);
    return ret;
  }
}
if (Symbol.dispose) ImageStats.prototype[Symbol.dispose] = ImageStats.prototype.free;

export class JpegResult {
  static __wrap(ptr) {
    const obj = Object.create(JpegResult.prototype);
    obj.__wbg_ptr = ptr;
    JpegResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    JpegResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_jpegresult_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.jpegresult_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.jpegresult_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Uint8Array}
   */
  take_data_as_u8() {
    const ret = wasm.jpegresult_take_data_as_u8(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.jpegresult_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) JpegResult.prototype[Symbol.dispose] = JpegResult.prototype.free;

/**
 * Connected-component labelling result.
 *
 * `take_labels_as_i32` follows the same one-shot convention as
 * `DecodedArray`: a full-resolution label image is large, so it is moved out
 * rather than copied, and a second call fails loudly instead of returning an
 * empty array.
 */
export class LabelResult {
  static __wrap(ptr) {
    const obj = Object.create(LabelResult.prototype);
    obj.__wbg_ptr = ptr;
    LabelResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    LabelResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_labelresult_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get count() {
    const ret = wasm.labelresult_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.labelresult_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Moves the label image out. One-shot; see `DecodedArray::take_data_as_f32`.
   * @returns {Int32Array}
   */
  take_labels_as_i32() {
    const ret = wasm.labelresult_take_labels_as_i32(this.__wbg_ptr);
    if (ret[3]) {
      throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.labelresult_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) LabelResult.prototype[Symbol.dispose] = LabelResult.prototype.free;

export class LowBitPngJs {
  static __wrap(ptr) {
    const obj = Object.create(LowBitPngJs.prototype);
    obj.__wbg_ptr = ptr;
    LowBitPngJsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    LowBitPngJsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_lowbitpngjs_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get bit_depth() {
    const ret = wasm.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get color_type() {
    const ret = wasm.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.__wbg_get_lowbitpngjs_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.__wbg_get_lowbitpngjs_width(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Uint8Array}
   */
  take_data() {
    const ret = wasm.lowbitpngjs_take_data(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @param {number} arg0
   */
  set bit_depth(arg0) {
    wasm.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, arg0);
  }
  /**
   * @param {number} arg0
   */
  set color_type(arg0) {
    wasm.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, arg0);
  }
  /**
   * @param {number} arg0
   */
  set height(arg0) {
    wasm.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, arg0);
  }
  /**
   * @param {number} arg0
   */
  set width(arg0) {
    wasm.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, arg0);
  }
}
if (Symbol.dispose) LowBitPngJs.prototype[Symbol.dispose] = LowBitPngJs.prototype.free;

/**
 * Persistent NIfTI source. Take ownership of wasm-bindgen's input allocation
 * so a raw volume does not need a second full-size copy in linear memory.
 */
export class NiftiDataset {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    NiftiDatasetFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_niftidataset_free(ptr, 0);
  }
  /**
   * @param {string} options_json
   * @returns {DecodedArray}
   */
  decode(options_json) {
    const ptr0 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.niftidataset_decode(this.__wbg_ptr, ptr0, len0);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return DecodedArray.__wrap(ret[0]);
  }
  /**
   * @param {Uint8Array | number[]} data
   */
  constructor(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.niftidataset_new(ptr0, len0);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    this.__wbg_ptr = ret[0];
    NiftiDatasetFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
}
if (Symbol.dispose) NiftiDataset.prototype[Symbol.dispose] = NiftiDataset.prototype.free;

/**
 * Persistent NumPy source: index once, inflate the active member once.
 */
export class NumpyDataset {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    NumpyDatasetFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_numpydataset_free(ptr, 0);
  }
  /**
   * @param {string} options_json
   * @returns {DecodedArray}
   */
  decode(options_json) {
    const ptr0 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.numpydataset_decode(this.__wbg_ptr, ptr0, len0);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return DecodedArray.__wrap(ret[0]);
  }
  /**
   * @param {Uint8Array | number[]} data
   */
  constructor(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.numpydataset_new(ptr0, len0);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    this.__wbg_ptr = ret[0];
    NumpyDatasetFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
}
if (Symbol.dispose) NumpyDataset.prototype[Symbol.dispose] = NumpyDataset.prototype.free;

export class PngResult {
  static __wrap(ptr) {
    const obj = Object.create(PngResult.prototype);
    obj.__wbg_ptr = ptr;
    PngResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    PngResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_pngresult_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get bit_depth() {
    const ret = wasm.pngresult_bit_depth(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.pngresult_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get color_type() {
    const ret = wasm.pngresult_color_type(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.pngresult_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Uint16Array}
   */
  take_data_as_u16() {
    const ret = wasm.pngresult_take_data_as_u16(this.__wbg_ptr);
    var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
    return v1;
  }
  /**
   * @returns {number}
   */
  get timing_convert_ms() {
    const ret = wasm.pngresult_timing_convert_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_decode_ms() {
    const ret = wasm.pngresult_timing_decode_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_read_info_ms() {
    const ret = wasm.pngresult_timing_read_info_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_total_ms() {
    const ret = wasm.pngresult_timing_total_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.pngresult_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) PngResult.prototype[Symbol.dispose] = PngResult.prototype.free;

/**
 * A PNG decoded to 8-bit RGBA.
 */
export class PngRgba8Js {
  static __wrap(ptr) {
    const obj = Object.create(PngRgba8Js.prototype);
    obj.__wbg_ptr = ptr;
    PngRgba8JsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    PngRgba8JsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_pngrgba8js_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.pngrgba8js_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * The RGBA bytes; moved out, so a second call returns an empty array.
   * @returns {Uint8Array}
   */
  take_data() {
    const ret = wasm.pngrgba8js_take_data(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.pngrgba8js_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) PngRgba8Js.prototype[Symbol.dispose] = PngRgba8Js.prototype.free;

/**
 * Composite row offsets of an 8-bit RGB or grayscale Photoshop document, for the
 * parallel decode.
 */
export class PsdCompositePlanJs {
  static __wrap(ptr) {
    const obj = Object.create(PsdCompositePlanJs.prototype);
    obj.__wbg_ptr = ptr;
    PsdCompositePlanJsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    PsdCompositePlanJsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_psdcompositeplanjs_free(ptr, 0);
  }
  /**
   * 0 raw, 1 PackBits.
   * @returns {number}
   */
  get compression() {
    const ret = wasm.psdcompositeplanjs_compression(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {boolean}
   */
  get global_alpha() {
    const ret = wasm.psdcompositeplanjs_global_alpha(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {boolean}
   */
  get grayscale() {
    const ret = wasm.psdcompositeplanjs_grayscale(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.psdcompositeplanjs_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Uint32Array}
   */
  get row_counts() {
    const ret = wasm.psdcompositeplanjs_row_counts(this.__wbg_ptr);
    var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * `channels * height` row starts, channel-major.
   * @returns {Float64Array}
   */
  get row_offsets() {
    const ret = wasm.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v1;
  }
  /**
   * The output byte (0-3) each planned channel lands in.
   * @returns {Uint8Array}
   */
  get targets() {
    const ret = wasm.psdcompositeplanjs_targets(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.psdcompositeplanjs_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose)
  PsdCompositePlanJs.prototype[Symbol.dispose] = PsdCompositePlanJs.prototype.free;

/**
 * A decoded range's native little-endian sample bytes, their min/max and,
 * optionally, its channel planes (TIFF strips, HDR rows and EXR ZIP blocks).
 */
export class RawRangeResult {
  static __wrap(ptr) {
    const obj = Object.create(RawRangeResult.prototype);
    obj.__wbg_ptr = ptr;
    RawRangeResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RawRangeResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rawrangeresult_free(ptr, 0);
  }
  /**
   * One-shot like `take_data`, but into the start of a JavaScript-owned
   * array, so a worker can assemble its range in place. Returns the byte
   * count.
   *
   * # Errors
   *
   * The target is shorter than the bytes.
   * @param {Uint8Array} target
   * @returns {number}
   */
  copy_data_into(target) {
    const ret = wasm.rawrangeresult_copy_data_into(this.__wbg_ptr, target);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return ret[0] >>> 0;
  }
  /**
   * False when the carrier has no Rust-side scan; the caller then scans.
   * @returns {boolean}
   */
  get has_range() {
    const ret = wasm.rawrangeresult_has_range(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {number}
   */
  get max() {
    const ret = wasm.rawrangeresult_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get min() {
    const ret = wasm.rawrangeresult_min(this.__wbg_ptr);
    return ret;
  }
  /**
   * One-shot: the bytes are moved out.
   * @returns {Uint8Array}
   */
  take_data() {
    const ret = wasm.rawrangeresult_take_data(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * One-shot: the channel planes, plane after plane, when they were asked
   * for (`output_channels` > 1); empty otherwise.
   * @returns {Uint8Array}
   */
  take_planes() {
    const ret = wasm.rawrangeresult_take_planes(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
}
if (Symbol.dispose) RawRangeResult.prototype[Symbol.dispose] = RawRangeResult.prototype.free;

/**
 * Persistent full-resolution RGBA compositor used by the layer worker.
 *
 * Keeping the accumulation buffer in WASM is important: only each source
 * layer crosses the JS/WASM boundary once and only the finished composite is
 * copied back. The TypeScript compositor remains the correctness fallback for
 * hierarchy, masks, adjustments, arithmetic modes, and non-RGBA stacks.
 */
export class RgbaLayerCompositor {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RgbaLayerCompositorFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rgbalayercompositor_free(ptr, 0);
  }
  /**
   * @param {Float32Array | number[]} source
   * @param {number} source_type_max
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_arithmetic_f32_surface(source, source_type_max, opacity, blend_mode) {
    const val2 = +source_type_max;
    const val3 = +opacity;
    const val4 = +blend_mode;
    const ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_arithmetic_f32_surface(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_f32(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_f32(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float64Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_f64(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArrayF64ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_f64(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Int16Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_i16(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArray16ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_i16(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Int32Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_i32(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArray32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_i32(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Int8Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_i8(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArray8ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_i8(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint16Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_u16(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArray16ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_u16(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint32Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_u32(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArray32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_u32(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint8Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_channels_u8(
    source,
    width,
    height,
    channels,
    source_type_max,
    offset_x,
    offset_y,
    opacity,
    blend_mode
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +source_type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +opacity;
    const val9 = +blend_mode;
    const ptr0 = passArray8ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_channels_u8(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8,
      val9
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_f32(source, width, height, source_type_max, offset_x, offset_y, opacity, blend_mode) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +source_type_max;
    const val5 = +offset_x;
    const val6 = +offset_y;
    const val7 = +opacity;
    const val8 = +blend_mode;
    const ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_f32(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint16Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_u16(source, width, height, source_type_max, offset_x, offset_y, opacity, blend_mode) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +source_type_max;
    const val5 = +offset_x;
    const val6 = +offset_y;
    const val7 = +opacity;
    const val8 = +blend_mode;
    const ptr0 = passArray16ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_u16(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint8Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {number} opacity
   * @param {number} blend_mode
   */
  add_u8(source, width, height, offset_x, offset_y, opacity, blend_mode) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +offset_x;
    const val5 = +offset_y;
    const val6 = +opacity;
    const val7 = +blend_mode;
    const ptr0 = passArray8ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_add_u8(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} source
   * @param {number} source_type_max
   * @param {number} condition
   * @param {number} threshold
   */
  apply_brightness_mask_f32_surface(source, source_type_max, condition, threshold) {
    const val2 = +source_type_max;
    const val3 = +condition;
    const val4 = +threshold;
    const ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_apply_brightness_mask_f32_surface(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   */
  begin_isolated_f32(source, width, height, source_type_max, offset_x, offset_y) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +source_type_max;
    const val5 = +offset_x;
    const val6 = +offset_y;
    const ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_begin_isolated_f32(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint16Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} source_type_max
   * @param {number} offset_x
   * @param {number} offset_y
   */
  begin_isolated_u16(source, width, height, source_type_max, offset_x, offset_y) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +source_type_max;
    const val5 = +offset_x;
    const val6 = +offset_y;
    const ptr0 = passArray16ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_begin_isolated_u16(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Start an isolated clipping surface from one 8-bit RGBA raster. Filters
   * modify this straight-colour surface before its original blend mode and
   * opacity are applied to the main document.
   * @param {Uint8Array | number[]} source
   * @param {number} width
   * @param {number} height
   * @param {number} offset_x
   * @param {number} offset_y
   */
  begin_isolated_u8(source, width, height, offset_x, offset_y) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +offset_x;
    const val5 = +offset_y;
    const ptr0 = passArray8ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_begin_isolated_u8(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @returns {number}
   */
  get covered_count() {
    const ret = wasm.rgbalayercompositor_covered_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @param {number} opacity
   * @param {number} blend_mode
   */
  finish_isolated(opacity, blend_mode) {
    const ret = wasm.rgbalayercompositor_finish_isolated(this.__wbg_ptr, opacity, blend_mode);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} source
   * @param {number} source_type_max
   * @param {number} opacity
   * @param {number} blend_mode
   */
  isolated_add_arithmetic_f32_surface(source, source_type_max, opacity, blend_mode) {
    const val2 = +source_type_max;
    const val3 = +opacity;
    const val4 = +blend_mode;
    const ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} source
   * @param {number} source_type_max
   * @param {number} opacity
   * @param {number} blend_mode
   */
  isolated_add_f32_surface(source, source_type_max, opacity, blend_mode) {
    const val2 = +source_type_max;
    const val3 = +opacity;
    const val4 = +blend_mode;
    const ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_add_f32_surface(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} mask
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {boolean} invert
   */
  isolated_apply_alpha_mask_f32(
    mask,
    width,
    height,
    channels,
    type_max,
    offset_x,
    offset_y,
    invert
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +invert;
    const ptr0 = passArrayF32ToWasm0(mask, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_apply_alpha_mask_f32(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint16Array | number[]} mask
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {boolean} invert
   */
  isolated_apply_alpha_mask_u16(
    mask,
    width,
    height,
    channels,
    type_max,
    offset_x,
    offset_y,
    invert
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +invert;
    const ptr0 = passArray16ToWasm0(mask, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_apply_alpha_mask_u16(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint8Array | number[]} mask
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {boolean} invert
   */
  isolated_apply_alpha_mask_u8(
    mask,
    width,
    height,
    channels,
    type_max,
    offset_x,
    offset_y,
    invert
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +invert;
    const ptr0 = passArray8ToWasm0(mask, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_apply_alpha_mask_u8(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Apply the remaining pixel-local document adjustments. The operation
   * codes and compact parameter layouts are defined by the layer worker:
   * 2 brightness/contrast, 3 exposure, 4 invert, 5 channel mixer,
   * 6 color balance, 7 black & white, 8 threshold, 9 posterize,
   * 10 gradient-map LUT.
   * @param {number} operation
   * @param {Float32Array | number[]} parameters
   * @param {number} amount
   */
  isolated_apply_direct(operation, parameters, amount) {
    const val2 = +operation;
    const val3 = +amount;
    const ptr0 = passArrayF32ToWasm0(parameters, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_apply_direct(
      this.__wbg_ptr,
      val2,
      ptr0,
      len0,
      val3
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {number} hue_degrees
   * @param {number} saturation_delta
   * @param {number} lightness_delta
   * @param {boolean} colorize
   * @param {number} amount
   */
  isolated_apply_hue(hue_degrees, saturation_delta, lightness_delta, colorize, amount) {
    const ret = wasm.rgbalayercompositor_isolated_apply_hue(
      this.__wbg_ptr,
      hue_degrees,
      saturation_delta,
      lightness_delta,
      colorize,
      amount
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Apply three 256-entry channel LUTs to the active isolated surface.
   * Values in the LUT use the compositor's native value range.
   * @param {Float32Array | number[]} tables
   * @param {number} amount
   */
  isolated_apply_lut(tables, amount) {
    const val2 = +amount;
    const ptr0 = passArrayF32ToWasm0(tables, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, ptr0, len0, val2);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * Apply master plus six selective hue/saturation ranges. `parameters`
   * contains master H/S/L followed by six records of
   * a/b/c/d/H/S/L for red, yellow, green, cyan, blue, and magenta.
   * @param {Float32Array | number[]} parameters
   * @param {number} amount
   */
  isolated_apply_selective_hue(parameters, amount) {
    const val2 = +amount;
    const ptr0 = passArrayF32ToWasm0(parameters, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_apply_selective_hue(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  isolated_begin_masked_adjustment() {
    const ret = wasm.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Float32Array | number[]} mask
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {boolean} invert
   */
  isolated_finish_masked_adjustment_f32(
    mask,
    width,
    height,
    channels,
    type_max,
    offset_x,
    offset_y,
    invert
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +invert;
    const ptr0 = passArrayF32ToWasm0(mask, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint16Array | number[]} mask
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {boolean} invert
   */
  isolated_finish_masked_adjustment_u16(
    mask,
    width,
    height,
    channels,
    type_max,
    offset_x,
    offset_y,
    invert
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +invert;
    const ptr0 = passArray16ToWasm0(mask, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @param {Uint8Array | number[]} mask
   * @param {number} width
   * @param {number} height
   * @param {number} channels
   * @param {number} type_max
   * @param {number} offset_x
   * @param {number} offset_y
   * @param {boolean} invert
   */
  isolated_finish_masked_adjustment_u8(
    mask,
    width,
    height,
    channels,
    type_max,
    offset_x,
    offset_y,
    invert
  ) {
    const val2 = +width;
    const val3 = +height;
    const val4 = +channels;
    const val5 = +type_max;
    const val6 = +offset_x;
    const val7 = +offset_y;
    const val8 = +invert;
    const ptr0 = passArray8ToWasm0(mask, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
      this.__wbg_ptr,
      ptr0,
      len0,
      val2,
      val3,
      val4,
      val5,
      val6,
      val7,
      val8
    );
    if (ret[1]) {
      throw takeFromExternrefTable0(ret[0]);
    }
  }
  /**
   * @returns {number}
   */
  get max_value() {
    const ret = wasm.rgbalayercompositor_max_value(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get min_value() {
    const ret = wasm.rgbalayercompositor_min_value(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {number} width
   * @param {number} height
   * @param {number} type_max
   */
  constructor(width, height, type_max) {
    const ret = wasm.rgbalayercompositor_new(width, height, type_max);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    this.__wbg_ptr = ret[0];
    RgbaLayerCompositorFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @returns {Float32Array}
   */
  take_data() {
    const ret = wasm.rgbalayercompositor_take_data(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @param {number} channels
   * @returns {Float32Array}
   */
  take_data_as_channels(channels) {
    const ret = wasm.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, channels);
    if (ret[3]) {
      throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {Float32Array}
   */
  take_isolated_surface() {
    const ret = wasm.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (ret[3]) {
      throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
}
if (Symbol.dispose)
  RgbaLayerCompositor.prototype[Symbol.dispose] = RgbaLayerCompositor.prototype.free;

/**
 * Object count / area-fraction as a function of threshold, for the stability
 * curve UI. Small result (default 64 points), so getters clone.
 */
export class StabilityCurveResult {
  static __wrap(ptr) {
    const obj = Object.create(StabilityCurveResult.prototype);
    obj.__wbg_ptr = ptr;
    StabilityCurveResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    StabilityCurveResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_stabilitycurveresult_free(ptr, 0);
  }
  /**
   * @returns {Float64Array}
   */
  get area_fractions() {
    const ret = wasm.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v1;
  }
  /**
   * @returns {Int32Array}
   */
  get bins() {
    const ret = wasm.stabilitycurveresult_bins(this.__wbg_ptr);
    var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {Uint32Array}
   */
  get object_counts() {
    const ret = wasm.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get plateau_width() {
    const ret = wasm.stabilitycurveresult_plateau_width(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get suggested_bin() {
    const ret = wasm.stabilitycurveresult_suggested_bin(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {Float64Array}
   */
  get values() {
    const ret = wasm.stabilitycurveresult_values(this.__wbg_ptr);
    var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v1;
  }
}
if (Symbol.dispose)
  StabilityCurveResult.prototype[Symbol.dispose] = StabilityCurveResult.prototype.free;

/**
 * A TGA decoded to top-down RGBA8, with what the file declared.
 */
export class TgaResult {
  static __wrap(ptr) {
    const obj = Object.create(TgaResult.prototype);
    obj.__wbg_ptr = ptr;
    TgaResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TgaResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tgaresult_free(ptr, 0);
  }
  /**
   * @returns {boolean}
   */
  get has_alpha() {
    const ret = wasm.tgaresult_has_alpha(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.tgaresult_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {boolean}
   */
  get is_grey() {
    const ret = wasm.tgaresult_is_grey(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * @returns {number}
   */
  get pixel_depth() {
    const ret = wasm.tgaresult_pixel_depth(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {boolean}
   */
  get run_length() {
    const ret = wasm.tgaresult_run_length(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * One-shot move of the RGBA8 raster.
   * @returns {Uint8Array}
   */
  take_rgba() {
    const ret = wasm.tgaresult_take_rgba(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.tgaresult_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) TgaResult.prototype[Symbol.dispose] = TgaResult.prototype.free;

export class TiffFloatStripPlanJs {
  static __wrap(ptr) {
    const obj = Object.create(TiffFloatStripPlanJs.prototype);
    obj.__wbg_ptr = ptr;
    TiffFloatStripPlanJsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TiffFloatStripPlanJsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tifffloatstripplanjs_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get bits_per_sample() {
    const ret = wasm.tifffloatstripplanjs_bits_per_sample(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Blocks in the file, which is what `offsets`/`counts` list.
   * @returns {number}
   */
  get block_count() {
    const ret = wasm.tifffloatstripplanjs_block_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get blocks_across() {
    const ret = wasm.tifffloatstripplanjs_blocks_across(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * All plane blocks across one full-width band.
   * @returns {number}
   */
  get blocks_per_unit() {
    const ret = wasm.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.tifffloatstripplanjs_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get compression() {
    const ret = wasm.tifffloatstripplanjs_compression(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Float64Array}
   */
  get counts() {
    const ret = wasm.tifffloatstripplanjs_counts(this.__wbg_ptr);
    var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v1;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.tifffloatstripplanjs_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * `JPEGTables` to complete each JPEG block with before decoding it; empty
   * when there are none or the file is not JPEG-compressed.
   * @returns {Uint8Array}
   */
  get jpeg_tables() {
    const ret = wasm.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get lerc_additional_compression() {
    const ret = wasm.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {boolean}
   */
  get little_endian() {
    const ret = wasm.tifffloatstripplanjs_little_endian(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * Strip byte offsets as f64 (exact for any offset below 2^53, which covers
   * BigTIFF in practice and avoids BigInt64Array plumbing on the JS side).
   * @returns {Float64Array}
   */
  get offsets() {
    const ret = wasm.tifffloatstripplanjs_offsets(this.__wbg_ptr);
    var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v1;
  }
  /**
   * @returns {number}
   */
  get orientation() {
    const ret = wasm.tifffloatstripplanjs_orientation(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get photometric_interpretation() {
    const ret = wasm.tifffloatstripplanjs_photometric_interpretation(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get planar_configuration() {
    const ret = wasm.tifffloatstripplanjs_planar_configuration(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get predictor() {
    const ret = wasm.tifffloatstripplanjs_predictor(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {TiffPreviewInput}
   */
  preview_input() {
    const ret = wasm.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
    return TiffPreviewInput.__wrap(ret);
  }
  /**
   * @returns {number}
   */
  get rows_per_strip() {
    const ret = wasm.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get sample_format() {
    const ret = wasm.tifffloatstripplanjs_sample_format(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Units of work, NOT blocks: tile rows for a tiled file.
   * @returns {number}
   */
  get strip_count() {
    const ret = wasm.tifffloatstripplanjs_strip_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get tile_length() {
    const ret = wasm.tifffloatstripplanjs_tile_length(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get tile_width() {
    const ret = wasm.tifffloatstripplanjs_tile_width(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.tifffloatstripplanjs_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose)
  TiffFloatStripPlanJs.prototype[Symbol.dispose] = TiffFloatStripPlanJs.prototype.free;

/**
 * Owned scratch for one file-backed TIFF band. The host writes directly
 * into the current memory buffer at the offset returned by input_ptr.
 */
export class TiffPreviewInput {
  static __wrap(ptr) {
    const obj = Object.create(TiffPreviewInput.prototype);
    obj.__wbg_ptr = ptr;
    TiffPreviewInputFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TiffPreviewInputFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tiffpreviewinput_free(ptr, 0);
  }
  /**
   * The caller must discard its view before any other WASM call.
   * @param {number} length
   * @returns {number}
   */
  input_ptr(length) {
    const ret = wasm.tiffpreviewinput_input_ptr(this.__wbg_ptr, length);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return ret[0] >>> 0;
  }
  /**
   * @returns {any}
   */
  get memory() {
    const ret = wasm.tiffpreviewinput_memory(this.__wbg_ptr);
    return ret;
  }
  /**
   * @param {Uint32Array | number[]} counts
   * @param {number} first
   * @param {number} rows
   * @param {number} step
   * @returns {TiffPreviewRangeResult}
   */
  sample(counts, first, rows, step) {
    const val2 = +first;
    const val3 = +rows;
    const val4 = +step;
    const ptr0 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.tiffpreviewinput_sample(this.__wbg_ptr, ptr0, len0, val2, val3, val4);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return TiffPreviewRangeResult.__wrap(ret[0]);
  }
}
if (Symbol.dispose) TiffPreviewInput.prototype[Symbol.dispose] = TiffPreviewInput.prototype.free;

/**
 * One strip range's preview rows and the finite range of its samples.
 */
export class TiffPreviewRangeResult {
  static __wrap(ptr) {
    const obj = Object.create(TiffPreviewRangeResult.prototype);
    obj.__wbg_ptr = ptr;
    TiffPreviewRangeResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TiffPreviewRangeResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tiffpreviewrangeresult_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get max() {
    const ret = wasm.tiffpreviewrangeresult_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get min() {
    const ret = wasm.tiffpreviewrangeresult_min(this.__wbg_ptr);
    return ret;
  }
  /**
   * One-shot: the preview samples are moved out.
   * @returns {Float32Array}
   */
  take_data() {
    const ret = wasm.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
}
if (Symbol.dispose)
  TiffPreviewRangeResult.prototype[Symbol.dispose] = TiffPreviewRangeResult.prototype.free;

/**
 * A TIFF source retained inside WebAssembly for repeated viewport reads.
 *
 * Taking ownership of the binding's Vec avoids a second full-source copy.
 * The retained source also reuses the current page's parsed block index.
 */
export class TiffRegionDecoder {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TiffRegionDecoderFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tiffregiondecoder_free(ptr, 0);
  }
  /**
   * @param {number} page_index
   * @param {number} x
   * @param {number} y
   * @param {number} width
   * @param {number} height
   * @returns {TiffRegionJs}
   */
  decode(page_index, x, y, width, height) {
    const ret = wasm.tiffregiondecoder_decode(this.__wbg_ptr, page_index, x, y, width, height);
    if (ret[2]) {
      throw takeFromExternrefTable0(ret[1]);
    }
    return TiffRegionJs.__wrap(ret[0]);
  }
  /**
   * @param {Uint8Array | number[]} data
   */
  constructor(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.tiffregiondecoder_new(ptr0, len0);
    this.__wbg_ptr = ret;
    TiffRegionDecoderFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
}
if (Symbol.dispose) TiffRegionDecoder.prototype[Symbol.dispose] = TiffRegionDecoder.prototype.free;

/**
 * One rectangle of one page, decoded on its own.
 *
 * The cost follows the rectangle rather than the image, which is what lets a
 * viewport of a gigapixel scene be shown at full resolution. Returns an error
 * for layouts that are only decoded whole; the caller falls back to
 * `decode_tiff_page`.
 */
export class TiffRegionJs {
  static __wrap(ptr) {
    const obj = Object.create(TiffRegionJs.prototype);
    obj.__wbg_ptr = ptr;
    TiffRegionJsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TiffRegionJsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tiffregionjs_free(ptr, 0);
  }
  /**
   * @returns {number}
   */
  get bits_per_sample() {
    const ret = wasm.tiffregionjs_bits_per_sample(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Strips or tiles actually read. The number a caller watches to confirm
   * the cost is following the window and not the file.
   * @returns {number}
   */
  get blocks_decoded() {
    const ret = wasm.tiffregionjs_blocks_decoded(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.tiffregionjs_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.tiffregionjs_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get sample_format() {
    const ret = wasm.tiffregionjs_sample_format(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Moves the samples out; a second call returns an empty array, as with the
   * other decode results.
   * @returns {Float32Array}
   */
  take_data_as_f32() {
    const ret = wasm.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.tiffregionjs_width(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get x() {
    const ret = wasm.tiffregionjs_x(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get y() {
    const ret = wasm.tiffregionjs_y(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) TiffRegionJs.prototype[Symbol.dispose] = TiffRegionJs.prototype.free;

export class TiffResult {
  static __wrap(ptr) {
    const obj = Object.create(TiffResult.prototype);
    obj.__wbg_ptr = ptr;
    TiffResultFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TiffResultFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tiffresult_free(ptr, 0);
  }
  /**
   * @returns {string}
   */
  get all_tags_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffresult_all_tags_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get bits_per_sample() {
    const ret = wasm.tiffresult_bits_per_sample(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get channels() {
    const ret = wasm.tiffresult_channels(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get compression() {
    const ret = wasm.tiffresult_compression(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get data_len() {
    const ret = wasm.tiffresult_data_len(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {boolean}
   */
  get direct_decode() {
    const ret = wasm.tiffresult_direct_decode(this.__wbg_ptr);
    return ret !== 0;
  }
  /**
   * GeoTIFF georeferencing as JSON — the unpacked key directory's CRS plus
   * the raster-to-model transform. Empty for a TIFF that carries none.
   * @returns {string}
   */
  get geo_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffresult_geo_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {Float32Array}
   */
  get_data_as_f32() {
    const ret = wasm.tiffresult_get_data_as_f32(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {Uint8Array}
   */
  get_data_bytes() {
    const ret = wasm.tiffresult_get_data_bytes(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get height() {
    const ret = wasm.tiffresult_height(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get max_value() {
    const ret = wasm.tiffresult_max_value(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get min_value() {
    const ret = wasm.tiffresult_min_value(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {string}
   */
  get ome_xml() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffresult_ome_xml(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * What the file's other images are — pages, pyramid overviews, or masks —
   * as JSON. Empty for a file with no readable directory. See
   * `formats::tiff::pages`.
   * @returns {string}
   */
  get page_directory_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffresult_page_directory_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get photometric_interpretation() {
    const ret = wasm.tiffresult_photometric_interpretation(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get planar_configuration() {
    const ret = wasm.tiffresult_planar_configuration(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * Channel planes of an f32 result (empty when not applicable). Read
   * before taking the data.
   * @returns {Float32Array}
   */
  planes_f32() {
    const ret = wasm.tiffresult_planes_f32(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * Channel planes of a u8/u16 result as bytes (empty when not applicable).
   * Read before taking the data.
   * @returns {Uint8Array}
   */
  planes_u8() {
    const ret = wasm.tiffresult_planes_u8(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get predictor() {
    const ret = wasm.tiffresult_predictor(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get rows_per_strip() {
    const ret = wasm.tiffresult_rows_per_strip(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get sample_format() {
    const ret = wasm.tiffresult_sample_format(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get sample_kind() {
    const ret = wasm.tiffresult_sample_kind(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get strip_byte_count_max() {
    const ret = wasm.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get strip_byte_count_total() {
    const ret = wasm.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get strip_count() {
    const ret = wasm.tiffresult_strip_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {Float32Array}
   */
  take_data_as_f32() {
    const ret = wasm.tiffresult_take_data_as_f32(this.__wbg_ptr);
    var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
  }
  /**
   * @returns {Uint8Array}
   */
  take_data_as_u8() {
    const ret = wasm.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
  }
  /**
   * @returns {number}
   */
  get tile_count() {
    const ret = wasm.tiffresult_tile_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get tile_length() {
    const ret = wasm.tiffresult_tile_length(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get tile_width() {
    const ret = wasm.tiffresult_tile_width(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get timing_convert_ms() {
    const ret = wasm.tiffresult_timing_convert_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_decode_ms() {
    const ret = wasm.tiffresult_timing_decode_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_metadata_ms() {
    const ret = wasm.tiffresult_timing_metadata_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_pack_ms() {
    const ret = wasm.tiffresult_timing_pack_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get timing_stats_ms() {
    const ret = wasm.tiffresult_timing_stats_ms(this.__wbg_ptr);
    return ret;
  }
  /**
   * @returns {number}
   */
  get width() {
    const ret = wasm.tiffresult_width(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose) TiffResult.prototype[Symbol.dispose] = TiffResult.prototype.free;

export class TiffStripMetadataJs {
  static __wrap(ptr) {
    const obj = Object.create(TiffStripMetadataJs.prototype);
    obj.__wbg_ptr = ptr;
    TiffStripMetadataJsFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    TiffStripMetadataJsFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_tiffstripmetadatajs_free(ptr, 0);
  }
  /**
   * @returns {string}
   */
  get all_tags_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {string}
   */
  get geo_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {string}
   */
  get ome_xml() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get page_count() {
    const ret = wasm.tiffstripmetadatajs_page_count(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {string}
   */
  get page_directory_json() {
    let deferred1_0;
    let deferred1_1;
    try {
      const ret = wasm.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
      deferred1_0 = ret[0];
      deferred1_1 = ret[1];
      return getStringFromWasm0(ret[0], ret[1]);
    } finally {
      wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
  }
  /**
   * @returns {number}
   */
  get photometric_interpretation() {
    const ret = wasm.tiffstripmetadatajs_photometric_interpretation(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * @returns {number}
   */
  get rows_per_strip() {
    const ret = wasm.tiffstripmetadatajs_rows_per_strip(this.__wbg_ptr);
    return ret >>> 0;
  }
}
if (Symbol.dispose)
  TiffStripMetadataJs.prototype[Symbol.dispose] = TiffStripMetadataJs.prototype.free;

/**
 * Apply one auto-threshold method to a 256-bin histogram. Returns a bin
 * index, or -1 on failure. Unknown method names fall back to Otsu.
 * @param {Int32Array | number[]} counts
 * @param {string} method
 * @returns {number}
 */
export function auto_threshold_bin_fast(counts, method) {
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(method, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 4, 4);
    }
    throw e;
  }
  const ret = wasm.auto_threshold_bin_fast(ptr0, len0, ptr1, len1);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return ret[0];
}

/**
 * Build the 256-bin histogram of a scalar plane. `step` subsamples for
 * interactive use (pass 1 for the full plane).
 * @param {Float32Array | number[]} plane
 * @param {number} step
 * @returns {HistogramResult}
 */
export function build_histogram_fast(plane, step) {
  const val2 = +step;
  const ptr0 = passArrayF32ToWasm0(plane, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.build_histogram_fast(ptr0, len0, val2);
  return HistogramResult.__wrap(ret);
}

/**
 * Min/max/mean/std/valid & non-finite counts over a float32 raster, ported
 * from `ImageStatsCalculator.calculateFloatStats` (`extended = false`) and
 * `.calculateExtendedStats` (`extended = true`) in
 * `media/modules/normalization-helper.ts`. `extended` only changes the
 * "no valid samples" min/max fallback (+/-Infinity vs NaN) — every other
 * field is always computed. See `pipeline::stats::compute_image_stats_f32_impl`
 * for the exact non-finite-handling semantics this must stay bit-identical
 * to (CLAUDE.md's `!Number.isFinite()` rule).
 * @param {Float32Array | number[]} data
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {boolean} extended
 * @returns {ImageStats}
 */
export function compute_image_stats_f32(data, width, height, channels, extended) {
  const val2 = +width;
  const val3 = +height;
  const val4 = +channels;
  const val5 = +extended;
  const ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.compute_image_stats_f32(ptr0, len0, val2, val3, val4, val5);
  return ImageStats.__wrap(ret);
}

/**
 * Min/max/mean/std over a uint16 raster. See `compute_image_stats_u8`.
 * @param {Uint16Array | number[]} data
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {boolean} rgb_as_24bit
 * @returns {ImageStats}
 */
export function compute_image_stats_u16(data, width, height, channels, rgb_as_24bit) {
  const val2 = +width;
  const val3 = +height;
  const val4 = +channels;
  const val5 = +rgb_as_24bit;
  const ptr0 = passArray16ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.compute_image_stats_u16(ptr0, len0, val2, val3, val4, val5);
  return ImageStats.__wrap(ret);
}

/**
 * Min/max/mean/std over a uint8 raster, ported from
 * `ImageStatsCalculator.calculateIntegerStats`. `rgb_as_24bit` packs the
 * first three channels into one 24-bit value (see
 * `pipeline::stats::compute_image_stats_uint_impl`); it only takes effect
 * when `channels >= 3`, matching the TS guard.
 * @param {Uint8Array | number[]} data
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {boolean} rgb_as_24bit
 * @returns {ImageStats}
 */
export function compute_image_stats_u8(data, width, height, channels, rgb_as_24bit) {
  const val2 = +width;
  const val3 = +height;
  const val4 = +channels;
  const val5 = +rgb_as_24bit;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.compute_image_stats_u8(ptr0, len0, val2, val3, val4, val5);
  return ImageStats.__wrap(ret);
}

/**
 * @param {Float32Array | number[]} plane
 * @param {number} width
 * @param {number} height
 * @param {number} histogram_min
 * @param {number} histogram_max
 * @param {number} samples
 * @param {number} max_pixels
 * @param {boolean} dark_background
 * @returns {StabilityCurveResult}
 */
export function compute_stability_curve_fast(
  plane,
  width,
  height,
  histogram_min,
  histogram_max,
  samples,
  max_pixels,
  dark_background
) {
  const val2 = +width;
  const val3 = +height;
  const val4 = +histogram_min;
  const val5 = +histogram_max;
  const val6 = +samples;
  const val7 = +max_pixels;
  const val8 = +dark_background;
  const ptr0 = passArrayF32ToWasm0(plane, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.compute_stability_curve_fast(
    ptr0,
    len0,
    val2,
    val3,
    val4,
    val5,
    val6,
    val7,
    val8
  );
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return StabilityCurveResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} head
 * @returns {string}
 */
export function czi_header(head) {
  let deferred3_0;
  let deferred3_1;
  try {
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.czi_header(ptr0, len0);
    var ptr2 = ret[0];
    var len2 = ret[1];
    if (ret[3]) {
      ptr2 = 0;
      len2 = 0;
      throw takeFromExternrefTable0(ret[2]);
    }
    deferred3_0 = ptr2;
    deferred3_1 = len2;
    return getStringFromWasm0(ptr2, len2);
  } finally {
    wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
  }
}

/**
 * @param {Uint8Array | number[]} directory
 * @param {Uint8Array | number[]} metadata
 * @param {string} options_json
 * @returns {string}
 */
export function czi_layout(directory, metadata, options_json) {
  let deferred5_0;
  let deferred5_1;
  try {
    let ptr0, len0, ptr1, len1, ptr2, len2;
    try {
      ptr0 = passArray8ToWasm0(directory, wasm.__wbindgen_malloc);
      len0 = WASM_VECTOR_LEN;
      ptr1 = passArray8ToWasm0(metadata, wasm.__wbindgen_malloc);
      len1 = WASM_VECTOR_LEN;
      ptr2 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      len2 = WASM_VECTOR_LEN;
    } catch (e) {
      if (ptr2) {
        wasm.__wbindgen_free(ptr2, len2 * 1, 1);
      }
      if (ptr1) {
        wasm.__wbindgen_free(ptr1, len1 * 1, 1);
      }
      if (ptr0) {
        wasm.__wbindgen_free(ptr0, len0 * 1, 1);
      }
      throw e;
    }
    const ret = wasm.czi_layout(ptr0, len0, ptr1, len1, ptr2, len2);
    var ptr4 = ret[0];
    var len4 = ret[1];
    if (ret[3]) {
      ptr4 = 0;
      len4 = 0;
      throw takeFromExternrefTable0(ret[2]);
    }
    deferred5_0 = ptr4;
    deferred5_1 = len4;
    return getStringFromWasm0(ptr4, len4);
  } finally {
    wasm.__wbindgen_free(deferred5_0, deferred5_1, 1);
  }
}

/**
 * @param {Uint8Array | number[]} directory
 * @param {string} options_json
 * @returns {string}
 */
export function czi_region_plan(directory, options_json) {
  let deferred4_0;
  let deferred4_1;
  try {
    let ptr0, len0, ptr1, len1;
    try {
      ptr0 = passArray8ToWasm0(directory, wasm.__wbindgen_malloc);
      len0 = WASM_VECTOR_LEN;
      ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      len1 = WASM_VECTOR_LEN;
    } catch (e) {
      if (ptr1) {
        wasm.__wbindgen_free(ptr1, len1 * 1, 1);
      }
      if (ptr0) {
        wasm.__wbindgen_free(ptr0, len0 * 1, 1);
      }
      throw e;
    }
    const ret = wasm.czi_region_plan(ptr0, len0, ptr1, len1);
    var ptr3 = ret[0];
    var len3 = ret[1];
    if (ret[3]) {
      ptr3 = 0;
      len3 = 0;
      throw takeFromExternrefTable0(ret[2]);
    }
    deferred4_0 = ptr3;
    deferred4_1 = len3;
    return getStringFromWasm0(ptr3, len3);
  } finally {
    wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
  }
}

/**
 * @param {Uint8Array | number[]} data
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_czi_fast(data, options_json) {
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_czi_fast(ptr0, len0, ptr1, len1);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} directory
 * @param {string} options_json
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} offsets
 * @returns {DecodedArray}
 */
export function decode_czi_region(directory, options_json, blob, offsets) {
  let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
  try {
    ptr0 = passArray8ToWasm0(directory, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
    ptr3 = passArray32ToWasm0(offsets, wasm.__wbindgen_malloc);
    len3 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr3) {
      wasm.__wbindgen_free(ptr3, len3 * 4, 4);
    }
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 1, 1);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_czi_region(ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {number} frame_index
 * @returns {DecodedArray}
 */
export function decode_dicom_fast(data, frame_index) {
  const val2 = +frame_index;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_dicom_fast(ptr0, len0, val2);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {ExrResult}
 */
export function decode_exr_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_exr_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return ExrResult.__wrap(ret[0]);
}

/**
 * `decode_exr_fast` that leaves a multi-channel image planar, for the
 * caller to interleave in bands with `pack_pixels`.
 * @param {Uint8Array | number[]} data
 * @returns {ExrResult}
 */
export function decode_exr_planar_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_exr_planar_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return ExrResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {Uint32Array | number[]} rows
 * @param {number} width
 * @returns {Uint8Array}
 */
export function decode_exr_zip_f32_blocks(blob, counts, rows, width) {
  const val4 = +width;
  let ptr0, len0, ptr1, len1, ptr2, len2;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray32ToWasm0(rows, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 4, 4);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_exr_zip_f32_blocks(ptr0, len0, ptr1, len1, ptr2, len2, val4);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v5 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
  return v5;
}

/**
 * # Errors
 *
 * Malformed or truncated blocks, or a selection outside the channels.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {Uint32Array | number[]} rows
 * @param {number} width
 * @param {Uint32Array | number[]} kinds
 * @param {Int32Array | number[]} selection
 * @returns {F32RangeResult}
 */
export function decode_exr_zip_f32_blocks_selected(blob, counts, rows, width, kinds, selection) {
  const val6 = +width;
  let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray32ToWasm0(rows, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
    ptr3 = passArray32ToWasm0(kinds, wasm.__wbindgen_malloc);
    len3 = WASM_VECTOR_LEN;
    ptr4 = passArray32ToWasm0(selection, wasm.__wbindgen_malloc);
    len4 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr4) {
      wasm.__wbindgen_free(ptr4, len4 * 4, 4);
    }
    if (ptr3) {
      wasm.__wbindgen_free(ptr3, len3 * 4, 4);
    }
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 4, 4);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_exr_zip_f32_blocks_selected(
    ptr0,
    len0,
    ptr1,
    len1,
    ptr2,
    len2,
    val6,
    ptr3,
    len3,
    ptr4,
    len4
  );
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return F32RangeResult.__wrap(ret[0]);
}

/**
 * # Errors
 *
 * Malformed or truncated blocks, as a JavaScript string.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {Uint32Array | number[]} rows
 * @param {number} width
 * @returns {RawRangeResult}
 */
export function decode_exr_zip_f32_blocks_stats(blob, counts, rows, width) {
  const val4 = +width;
  let ptr0, len0, ptr1, len1, ptr2, len2;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray32ToWasm0(rows, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 4, 4);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_exr_zip_f32_blocks_stats(ptr0, len0, ptr1, len1, ptr2, len2, val4);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return RawRangeResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_fits_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_fits_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {HdrResult}
 */
export function decode_hdr_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_hdr_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return HdrResult.__wrap(ret[0]);
}

/**
 * # Errors
 *
 * Malformed or truncated scanlines.
 * @param {Uint8Array | number[]} blob
 * @param {number} width
 * @param {number} rows
 * @returns {RawRangeResult}
 */
export function decode_hdr_rgbe_rows(blob, width, rows) {
  const val2 = +width;
  const val3 = +rows;
  const ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_hdr_rgbe_rows(ptr0, len0, val2, val3);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return RawRangeResult.__wrap(ret[0]);
}

/**
 * # Errors
 *
 * Malformed or truncated scanlines.
 * @param {Uint8Array | number[]} blob
 * @param {number} width
 * @param {number} rows
 * @returns {Float32Array}
 */
export function decode_hdr_rows(blob, width, rows) {
  const val2 = +width;
  const val3 = +rows;
  const ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_hdr_rows(ptr0, len0, val2, val3);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v4 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
  return v4;
}

/**
 * Standalone JPEG 2000 (`.jp2`, `.jpf`, `.jpx`, `.j2k`, `.j2c`, `.jpc`). The
 * TIFF path decodes the same codestream under compression 34712; this reads
 * the geometry and precision off the codestream itself, there being no TIFF
 * tags to describe them.
 *
 * Present only in the codec module, for the same reason as JPEG XR above: no
 * format in the core build needs the JPEG 2000 decoder.
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_jpeg2000_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_jpeg2000_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {JpegResult}
 */
export function decode_jpeg_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_jpeg_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return JpegResult.__wrap(ret[0]);
}

/**
 * Standalone lossless JPEG. The core build reports `[external-codec:…]`;
 * the heavy-codec build decodes it.
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_jpeg_lossless_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_jpeg_lossless_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * Standalone JPEG XR (`.jxr`, `.wdp`, `.hdp`). The TIFF path decodes the same
 * codestream under compression 34934; this reads the pixel format off the
 * codestream itself, there being no TIFF tags to describe it.
 *
 * Present only in the codec module: the decoder is 189 KiB and no other
 * format in the core build needs it.
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_jpegxr_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_jpegxr_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_lif_fast(data, options_json) {
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_lif_fast(ptr0, len0, ptr1, len1);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} blob
 * @param {Float64Array | number[]} offsets
 * @param {Uint32Array | number[]} lengths
 * @param {number} file_size
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_lif_ranged(blob, offsets, lengths, file_size, options_json) {
  const val5 = +file_size;
  let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArrayF64ToWasm0(offsets, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray32ToWasm0(lengths, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
    ptr3 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len3 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr3) {
      wasm.__wbindgen_free(ptr3, len3 * 1, 1);
    }
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 4, 4);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 8, 8);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_lif_ranged(ptr0, len0, ptr1, len1, ptr2, len2, val5, ptr3, len3);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_nd2_fast(data, options_json) {
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_nd2_fast(ptr0, len0, ptr1, len1);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} blob
 * @param {Float64Array | number[]} offsets
 * @param {Uint32Array | number[]} lengths
 * @param {number} file_size
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_nd2_ranged(blob, offsets, lengths, file_size, options_json) {
  const val5 = +file_size;
  let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArrayF64ToWasm0(offsets, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray32ToWasm0(lengths, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
    ptr3 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len3 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr3) {
      wasm.__wbindgen_free(ptr3, len3 * 1, 1);
    }
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 4, 4);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 8, 8);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_nd2_ranged(ptr0, len0, ptr1, len1, ptr2, len2, val5, ptr3, len3);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_netcdf_fast(data, options_json) {
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_netcdf_fast(ptr0, len0, ptr1, len1);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} blob
 * @param {Float64Array | number[]} offsets
 * @param {Uint32Array | number[]} lengths
 * @param {number} file_size
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_nifti_ranged(blob, offsets, lengths, file_size, options_json) {
  const val5 = +file_size;
  let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArrayF64ToWasm0(offsets, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray32ToWasm0(lengths, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
    ptr3 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len3 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr3) {
      wasm.__wbindgen_free(ptr3, len3 * 1, 1);
    }
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 4, 4);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 8, 8);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_nifti_ranged(ptr0, len0, ptr1, len1, ptr2, len2, val5, ptr3, len3);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_npy_display_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_npy_display_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_npy_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_npy_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} blob
 * @param {Float64Array | number[]} offsets
 * @param {Uint32Array | number[]} lengths
 * @param {number} file_size
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_npy_ranged(blob, offsets, lengths, file_size, options_json) {
  const val5 = +file_size;
  let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArrayF64ToWasm0(offsets, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray32ToWasm0(lengths, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
    ptr3 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len3 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr3) {
      wasm.__wbindgen_free(ptr3, len3 * 1, 1);
    }
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 4, 4);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 8, 8);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_npy_ranged(ptr0, len0, ptr1, len1, ptr2, len2, val5, ptr3, len3);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_numpy_selected(data, options_json) {
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_numpy_selected(ptr0, len0, ptr1, len1);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {boolean} top_down
 * @returns {DecodedArray}
 */
export function decode_pfm_display_fast(data, top_down) {
  const val2 = +top_down;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_pfm_display_fast(ptr0, len0, val2);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {boolean} top_down
 * @returns {DecodedArray}
 */
export function decode_pfm_fast(data, top_down) {
  const val2 = +top_down;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_pfm_fast(ptr0, len0, val2);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {PngResult}
 */
export function decode_png16_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_png16_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return PngResult.__wrap(ret[0]);
}

/**
 * # Errors
 * Returns an error for invalid images or a PNG with a depth above four.
 * @param {Uint8Array | number[]} data
 * @returns {LowBitPngJs}
 */
export function decode_png_low(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_png_low(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return LowBitPngJs.__wrap(ret[0]);
}

/**
 * # Errors
 *
 * Malformed PNGs, animated PNGs, and grayscale or interlaced images below
 * 8 bits.
 * @param {Uint8Array | number[]} data
 * @returns {PngRgba8Js}
 */
export function decode_png_rgba8(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_png_rgba8(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return PngRgba8Js.__wrap(ret[0]);
}

/**
 * [`decode_png16_fast`] that also takes 8-bit samples, for a PNG whose
 * stored values a browser decode would colour-manage.
 * @param {Uint8Array | number[]} data
 * @returns {PngResult}
 */
export function decode_png_samples_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_png_samples_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return PngResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_ppm_display_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_ppm_display_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_ppm_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_ppm_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * # Errors
 *
 * Counts that do not match the blob, or a row that does not fill the width.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {number} width
 * @param {number} rows
 * @param {Uint8Array | number[]} targets
 * @param {number} compression
 * @param {boolean} global_alpha
 * @param {boolean} grayscale
 * @returns {Uint8Array}
 */
export function decode_psd_composite_rows(
  blob,
  counts,
  width,
  rows,
  targets,
  compression,
  global_alpha,
  grayscale
) {
  const val4 = +width;
  const val5 = +rows;
  const val6 = +compression;
  const val7 = +global_alpha;
  const val8 = +grayscale;
  let ptr0, len0, ptr1, len1, ptr2, len2;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passArray8ToWasm0(targets, wasm.__wbindgen_malloc);
    len2 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 1, 1);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_psd_composite_rows(
    ptr0,
    len0,
    ptr1,
    len1,
    val4,
    val5,
    ptr2,
    len2,
    val6,
    val7,
    val8
  );
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v9 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
  return v9;
}

/**
 * @param {Uint8Array | number[]} data
 * @param {string} options_json
 * @returns {DecodedArray}
 */
export function decode_sdt_fast(data, options_json) {
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_sdt_fast(ptr0, len0, ptr1, len1);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {DecodedArray}
 */
export function decode_sgi_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_sgi_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DecodedArray.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {TgaResult}
 */
export function decode_tga_rgba(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_tga_rgba(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TgaResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {TiffResult}
 */
export function decode_tiff(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_tiff(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {TiffResult}
 */
export function decode_tiff_fast(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_tiff_fast(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffResult.__wrap(ret[0]);
}

/**
 * Decode the units `[first_strip, first_strip + counts.len() / blocks_per_unit)`.
 *
 * `blob` is those units' blocks' compressed bytes concatenated in order;
 * `counts` their individual lengths, one entry per BLOCK. The geometry
 * arguments come from the plan; `tile_width`/`tile_length` are zero for a
 * stripped file, in which case a unit is one strip.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {number} first_strip
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {number} bits_per_sample
 * @param {number} compression
 * @param {number} rows_per_strip
 * @param {number} predictor
 * @param {number} sample_format
 * @param {boolean} little_endian
 * @param {number} planar_configuration
 * @param {number} orientation
 * @param {number} tile_width
 * @param {number} tile_length
 * @param {number} blocks_across
 * @param {number} lerc_additional_compression
 * @param {number} photometric_interpretation
 * @returns {Float32Array}
 */
export function decode_tiff_float_strip_range(
  blob,
  counts,
  first_strip,
  width,
  height,
  channels,
  bits_per_sample,
  compression,
  rows_per_strip,
  predictor,
  sample_format,
  little_endian,
  planar_configuration,
  orientation,
  tile_width,
  tile_length,
  blocks_across,
  lerc_additional_compression,
  photometric_interpretation
) {
  const val3 = +first_strip;
  const val4 = +width;
  const val5 = +height;
  const val6 = +channels;
  const val7 = +bits_per_sample;
  const val8 = +compression;
  const val9 = +rows_per_strip;
  const val10 = +predictor;
  const val11 = +sample_format;
  const val12 = +little_endian;
  const val13 = +planar_configuration;
  const val14 = +orientation;
  const val15 = +tile_width;
  const val16 = +tile_length;
  const val17 = +blocks_across;
  const val18 = +lerc_additional_compression;
  const val19 = +photometric_interpretation;
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_tiff_float_strip_range(
    ptr0,
    len0,
    ptr1,
    len1,
    val3,
    val4,
    val5,
    val6,
    val7,
    val8,
    val9,
    val10,
    val11,
    val12,
    val13,
    val14,
    val15,
    val16,
    val17,
    val18,
    val19
  );
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v20 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
  return v20;
}

/**
 * `decode_tiff_float_strip_range` with the finite min/max of the returned
 * samples computed in Rust.
 *
 * # Errors
 *
 * A malformed or truncated strip range, as a JavaScript string.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {number} first_strip
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {number} bits_per_sample
 * @param {number} compression
 * @param {number} rows_per_strip
 * @param {number} predictor
 * @param {number} sample_format
 * @param {boolean} little_endian
 * @param {number} planar_configuration
 * @param {number} orientation
 * @param {number} tile_width
 * @param {number} tile_length
 * @param {number} blocks_across
 * @param {number} lerc_additional_compression
 * @param {number} photometric_interpretation
 * @returns {F32RangeResult}
 */
export function decode_tiff_float_strip_range_stats(
  blob,
  counts,
  first_strip,
  width,
  height,
  channels,
  bits_per_sample,
  compression,
  rows_per_strip,
  predictor,
  sample_format,
  little_endian,
  planar_configuration,
  orientation,
  tile_width,
  tile_length,
  blocks_across,
  lerc_additional_compression,
  photometric_interpretation
) {
  const val3 = +first_strip;
  const val4 = +width;
  const val5 = +height;
  const val6 = +channels;
  const val7 = +bits_per_sample;
  const val8 = +compression;
  const val9 = +rows_per_strip;
  const val10 = +predictor;
  const val11 = +sample_format;
  const val12 = +little_endian;
  const val13 = +planar_configuration;
  const val14 = +orientation;
  const val15 = +tile_width;
  const val16 = +tile_length;
  const val17 = +blocks_across;
  const val18 = +lerc_additional_compression;
  const val19 = +photometric_interpretation;
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_tiff_float_strip_range_stats(
    ptr0,
    len0,
    ptr1,
    len1,
    val3,
    val4,
    val5,
    val6,
    val7,
    val8,
    val9,
    val10,
    val11,
    val12,
    val13,
    val14,
    val15,
    val16,
    val17,
    val18,
    val19
  );
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return F32RangeResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {number} page_index
 * @returns {TiffResult}
 */
export function decode_tiff_page(data, page_index) {
  const val2 = +page_index;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_tiff_page(ptr0, len0, val2);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {number} page_index
 * @returns {TiffResult}
 */
export function decode_tiff_page_fast(data, page_index) {
  const val2 = +page_index;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_tiff_page_fast(ptr0, len0, val2);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {TiffResult}
 */
export function decode_tiff_preview(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_tiff_preview(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffResult.__wrap(ret[0]);
}

/**
 * The bounded preview rows of one strip range, decoded unit by unit.
 *
 * # Errors
 *
 * A malformed or truncated range, as a JavaScript string.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {number} first_strip
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {number} bits_per_sample
 * @param {number} compression
 * @param {number} rows_per_strip
 * @param {number} predictor
 * @param {number} sample_format
 * @param {boolean} little_endian
 * @param {number} planar_configuration
 * @param {number} orientation
 * @param {number} tile_width
 * @param {number} tile_length
 * @param {number} blocks_across
 * @param {number} lerc_additional_compression
 * @param {number} photometric_interpretation
 * @param {number} reduction
 * @returns {TiffPreviewRangeResult}
 */
export function decode_tiff_preview_range(
  blob,
  counts,
  first_strip,
  width,
  height,
  channels,
  bits_per_sample,
  compression,
  rows_per_strip,
  predictor,
  sample_format,
  little_endian,
  planar_configuration,
  orientation,
  tile_width,
  tile_length,
  blocks_across,
  lerc_additional_compression,
  photometric_interpretation,
  reduction
) {
  const val3 = +first_strip;
  const val4 = +width;
  const val5 = +height;
  const val6 = +channels;
  const val7 = +bits_per_sample;
  const val8 = +compression;
  const val9 = +rows_per_strip;
  const val10 = +predictor;
  const val11 = +sample_format;
  const val12 = +little_endian;
  const val13 = +planar_configuration;
  const val14 = +orientation;
  const val15 = +tile_width;
  const val16 = +tile_length;
  const val17 = +blocks_across;
  const val18 = +lerc_additional_compression;
  const val19 = +photometric_interpretation;
  const val20 = +reduction;
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_tiff_preview_range(
    ptr0,
    len0,
    ptr1,
    len1,
    val3,
    val4,
    val5,
    val6,
    val7,
    val8,
    val9,
    val10,
    val11,
    val12,
    val13,
    val14,
    val15,
    val16,
    val17,
    val18,
    val19,
    val20
  );
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffPreviewRangeResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @param {number} page_index
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 * @returns {TiffRegionJs}
 */
export function decode_tiff_region(data, page_index, x, y, width, height) {
  const val2 = +page_index;
  const val3 = +x;
  const val4 = +y;
  const val5 = +width;
  const val6 = +height;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.decode_tiff_region(ptr0, len0, val2, val3, val4, val5, val6);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffRegionJs.__wrap(ret[0]);
}

/**
 * Like `decode_tiff_float_strip_range`, but returns native little-endian
 * sample bytes so the caller can wrap them in the carrier type its pipeline
 * expects with no conversion pass.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {number} first_strip
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {number} bits_per_sample
 * @param {number} compression
 * @param {number} rows_per_strip
 * @param {number} predictor
 * @param {number} sample_format
 * @param {boolean} little_endian
 * @param {number} planar_configuration
 * @param {number} orientation
 * @param {number} tile_width
 * @param {number} tile_length
 * @param {number} blocks_across
 * @param {number} lerc_additional_compression
 * @param {number} photometric_interpretation
 * @returns {Uint8Array}
 */
export function decode_tiff_strip_range_raw(
  blob,
  counts,
  first_strip,
  width,
  height,
  channels,
  bits_per_sample,
  compression,
  rows_per_strip,
  predictor,
  sample_format,
  little_endian,
  planar_configuration,
  orientation,
  tile_width,
  tile_length,
  blocks_across,
  lerc_additional_compression,
  photometric_interpretation
) {
  const val3 = +first_strip;
  const val4 = +width;
  const val5 = +height;
  const val6 = +channels;
  const val7 = +bits_per_sample;
  const val8 = +compression;
  const val9 = +rows_per_strip;
  const val10 = +predictor;
  const val11 = +sample_format;
  const val12 = +little_endian;
  const val13 = +planar_configuration;
  const val14 = +orientation;
  const val15 = +tile_width;
  const val16 = +tile_length;
  const val17 = +blocks_across;
  const val18 = +lerc_additional_compression;
  const val19 = +photometric_interpretation;
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_tiff_strip_range_raw(
    ptr0,
    len0,
    ptr1,
    len1,
    val3,
    val4,
    val5,
    val6,
    val7,
    val8,
    val9,
    val10,
    val11,
    val12,
    val13,
    val14,
    val15,
    val16,
    val17,
    val18,
    val19
  );
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v20 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
  return v20;
}

/**
 * `decode_tiff_strip_range_raw` with the range's min/max computed in Rust and,
 * when `output_channels` > 1, the channel planes split out as well. Pass 0 or
 * 1 to skip the planes.
 *
 * # Errors
 *
 * A malformed or truncated strip range, as a JavaScript string.
 * @param {Uint8Array | number[]} blob
 * @param {Uint32Array | number[]} counts
 * @param {number} first_strip
 * @param {number} width
 * @param {number} height
 * @param {number} channels
 * @param {number} bits_per_sample
 * @param {number} compression
 * @param {number} rows_per_strip
 * @param {number} predictor
 * @param {number} sample_format
 * @param {boolean} little_endian
 * @param {number} planar_configuration
 * @param {number} orientation
 * @param {number} tile_width
 * @param {number} tile_length
 * @param {number} blocks_across
 * @param {number} lerc_additional_compression
 * @param {number} photometric_interpretation
 * @param {number} output_channels
 * @returns {RawRangeResult}
 */
export function decode_tiff_strip_range_raw_stats(
  blob,
  counts,
  first_strip,
  width,
  height,
  channels,
  bits_per_sample,
  compression,
  rows_per_strip,
  predictor,
  sample_format,
  little_endian,
  planar_configuration,
  orientation,
  tile_width,
  tile_length,
  blocks_across,
  lerc_additional_compression,
  photometric_interpretation,
  output_channels
) {
  const val3 = +first_strip;
  const val4 = +width;
  const val5 = +height;
  const val6 = +channels;
  const val7 = +bits_per_sample;
  const val8 = +compression;
  const val9 = +rows_per_strip;
  const val10 = +predictor;
  const val11 = +sample_format;
  const val12 = +little_endian;
  const val13 = +planar_configuration;
  const val14 = +orientation;
  const val15 = +tile_width;
  const val16 = +tile_length;
  const val17 = +blocks_across;
  const val18 = +lerc_additional_compression;
  const val19 = +photometric_interpretation;
  const val20 = +output_channels;
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 4, 4);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 1, 1);
    }
    throw e;
  }
  const ret = wasm.decode_tiff_strip_range_raw_stats(
    ptr0,
    len0,
    ptr1,
    len1,
    val3,
    val4,
    val5,
    val6,
    val7,
    val8,
    val9,
    val10,
    val11,
    val12,
    val13,
    val14,
    val15,
    val16,
    val17,
    val18,
    val19,
    val20
  );
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return RawRangeResult.__wrap(ret[0]);
}

/**
 * @param {Float32Array | number[]} data
 * @param {number} width
 * @param {number} height
 * @param {string} pattern
 * @param {string} algorithm
 * @param {number} offset_x
 * @param {number} offset_y
 * @param {number} black
 * @param {number} white
 * @param {boolean} auto_wb
 * @param {number} gain_r
 * @param {number} gain_g
 * @param {number} gain_b
 * @returns {DemosaicResult}
 */
export function demosaic(
  data,
  width,
  height,
  pattern,
  algorithm,
  offset_x,
  offset_y,
  black,
  white,
  auto_wb,
  gain_r,
  gain_g,
  gain_b
) {
  const val4 = +width;
  const val5 = +height;
  const val6 = +offset_x;
  const val7 = +offset_y;
  const val8 = +black;
  const val9 = +white;
  const val10 = +auto_wb;
  const val11 = +gain_r;
  const val12 = +gain_g;
  const val13 = +gain_b;
  let ptr0, len0, ptr1, len1, ptr2, len2;
  try {
    ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(pattern, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
    ptr2 = passStringToWasm0(algorithm, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len2 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr2) {
      wasm.__wbindgen_free(ptr2, len2 * 1, 1);
    }
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 4, 4);
    }
    throw e;
  }
  const ret = wasm.demosaic(
    ptr0,
    len0,
    val4,
    val5,
    ptr1,
    len1,
    ptr2,
    len2,
    val6,
    val7,
    val8,
    val9,
    val10,
    val11,
    val12,
    val13
  );
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return DemosaicResult.__wrap(ret[0]);
}

/**
 * SQUARED Euclidean distance from each set pixel to the nearest background
 * pixel — the same convention the TypeScript used, so callers that compare
 * against a squared radius keep working unchanged.
 * @param {Uint8Array | number[]} mask
 * @param {number} width
 * @param {number} height
 * @returns {Float64Array}
 */
export function distance_transform_fast(mask, width, height) {
  const val2 = +width;
  const val3 = +height;
  const ptr0 = passArray8ToWasm0(mask, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.distance_transform_fast(ptr0, len0, val2, val3);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v4 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v4;
}

/**
 * # Errors
 *
 * Incomplete pixels or oversized output.
 * @param {Uint8Array | number[]} bytes
 * @returns {Float32Array}
 */
export function expand_hdr_rgbe(bytes) {
  const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.expand_hdr_rgbe(ptr0, len0);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v2 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
  return v2;
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {ExrZipPlanJs | undefined}
 */
export function exr_zip_f32_plan(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.exr_zip_f32_plan(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return ret[0] === 0 ? undefined : ExrZipPlanJs.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {string}
 */
export function extract_exif_tags(data) {
  let deferred2_0;
  let deferred2_1;
  try {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.extract_exif_tags(ptr0, len0);
    deferred2_0 = ret[0];
    deferred2_1 = ret[1];
    return getStringFromWasm0(ret[0], ret[1]);
  } finally {
    wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
  }
}

/**
 * Fills enclosed holes in a binary mask. Returns a mask of the same size.
 * @param {Uint8Array | number[]} mask
 * @param {number} width
 * @param {number} height
 * @returns {Uint8Array}
 */
export function fill_mask_holes_fast(mask, width, height) {
  const val2 = +width;
  const val3 = +height;
  const ptr0 = passArray8ToWasm0(mask, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.fill_mask_holes_fast(ptr0, len0, val2, val3);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v4 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
  return v4;
}

/**
 * Separable Gaussian blur. Non-finite samples are skipped and the weights
 * renormalised, so a NaN neighbour is ignored rather than darkening the result.
 * @param {Float32Array | number[]} plane
 * @param {number} width
 * @param {number} height
 * @param {number} sigma
 * @returns {Float32Array}
 */
export function gaussian_blur_fast(plane, width, height, sigma) {
  const val2 = +width;
  const val3 = +height;
  const val4 = +sigma;
  const ptr0 = passArrayF32ToWasm0(plane, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.gaussian_blur_fast(ptr0, len0, val2, val3, val4);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v5 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
  return v5;
}

/**
 * Binary mask from a global value window.
 * @param {Float32Array | number[]} plane
 * @param {number} low
 * @param {number} high
 * @returns {Uint8Array}
 */
export function global_threshold_mask_fast(plane, low, high) {
  const val2 = +low;
  const val3 = +high;
  const ptr0 = passArrayF32ToWasm0(plane, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.global_threshold_mask_fast(ptr0, len0, val2, val3);
  var v4 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
  return v4;
}

/**
 * @returns {Float32Array}
 */
export function hdr_exponent_scales() {
  const ret = wasm.hdr_exponent_scales();
  var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
  return v1;
}

/**
 * # Errors
 *
 * The same header and RLE errors as `decode_hdr_fast`.
 * @param {Uint8Array | number[]} data
 * @returns {HdrScanlinePlanJs}
 */
export function hdr_scanline_plan(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.hdr_scanline_plan(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return HdrScanlinePlanJs.__wrap(ret[0]);
}

/**
 * Labels connected runs of non-zero mask entries. `connectivity` is 4 or 8.
 * @param {Uint8Array | number[]} mask
 * @param {number} width
 * @param {number} height
 * @param {number} connectivity
 * @returns {LabelResult}
 */
export function label_components_fast(mask, width, height, connectivity) {
  const val2 = +width;
  const val3 = +height;
  const val4 = +connectivity;
  const ptr0 = passArray8ToWasm0(mask, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.label_components_fast(ptr0, len0, val2, val3, val4);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return LabelResult.__wrap(ret[0]);
}

/**
 * Any global auto-threshold method applied per neighbourhood, bilinearly
 * interpolated between tiles. `min_contrast` uses NaN to mean "use the
 * method's default (0.25)".
 * @param {Float32Array | number[]} plane
 * @param {number} width
 * @param {number} height
 * @param {string} method
 * @param {number} radius
 * @param {boolean} dark_background
 * @param {number} min_contrast
 * @returns {Uint8Array}
 */
export function local_auto_threshold_mask_fast(
  plane,
  width,
  height,
  method,
  radius,
  dark_background,
  min_contrast
) {
  const val3 = +width;
  const val4 = +height;
  const val5 = +radius;
  const val6 = +dark_background;
  const val7 = +min_contrast;
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArrayF32ToWasm0(plane, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(method, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 4, 4);
    }
    throw e;
  }
  const ret = wasm.local_auto_threshold_mask_fast(
    ptr0,
    len0,
    val3,
    val4,
    ptr1,
    len1,
    val5,
    val6,
    val7
  );
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v8 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
  return v8;
}

/**
 * Per-pixel local threshold surface (Sauvola/Niblack/Phansalkar/mean/median).
 * `r` and `offset` use NaN to mean "use the method's default", matching the
 * TypeScript's optional `r?`/`offset?` fields.
 * @param {Float32Array | number[]} plane
 * @param {number} width
 * @param {number} height
 * @param {string} method
 * @param {number} radius
 * @param {number} k
 * @param {number} r
 * @param {number} offset
 * @param {boolean} dark_background
 * @returns {Uint8Array}
 */
export function local_threshold_mask_fast(
  plane,
  width,
  height,
  method,
  radius,
  k,
  r,
  offset,
  dark_background
) {
  const val3 = +width;
  const val4 = +height;
  const val5 = +radius;
  const val6 = +k;
  const val7 = +r;
  const val8 = +offset;
  const val9 = +dark_background;
  let ptr0, len0, ptr1, len1;
  try {
    ptr0 = passArrayF32ToWasm0(plane, wasm.__wbindgen_malloc);
    len0 = WASM_VECTOR_LEN;
    ptr1 = passStringToWasm0(method, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    len1 = WASM_VECTOR_LEN;
  } catch (e) {
    if (ptr1) {
      wasm.__wbindgen_free(ptr1, len1 * 1, 1);
    }
    if (ptr0) {
      wasm.__wbindgen_free(ptr0, len0 * 4, 4);
    }
    throw e;
  }
  const ret = wasm.local_threshold_mask_fast(
    ptr0,
    len0,
    val3,
    val4,
    ptr1,
    len1,
    val5,
    val6,
    val7,
    val8,
    val9
  );
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v10 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
  return v10;
}

/**
 * # Errors
 *
 * Not an 8-bit RGB or grayscale PSD/PSB with a raw or `PackBits` composite,
 * or truncated.
 * @param {Uint8Array | number[]} data
 * @returns {PsdCompositePlanJs}
 */
export function psd_composite_plan(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.psd_composite_plan(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return PsdCompositePlanJs.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} header
 * @returns {string}
 */
export function remote_tiff_header(header) {
  let deferred3_0;
  let deferred3_1;
  try {
    const ptr0 = passArray8ToWasm0(header, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.remote_tiff_header(ptr0, len0);
    var ptr2 = ret[0];
    var len2 = ret[1];
    if (ret[3]) {
      ptr2 = 0;
      len2 = 0;
      throw takeFromExternrefTable0(ret[2]);
    }
    deferred3_0 = ptr2;
    deferred3_1 = len2;
    return getStringFromWasm0(ptr2, len2);
  } finally {
    wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
  }
}

/**
 * @param {Uint8Array | number[]} header
 * @param {Uint8Array | number[]} data
 * @param {number} offset
 * @returns {string}
 */
export function remote_tiff_ifd(header, data, offset) {
  let deferred5_0;
  let deferred5_1;
  try {
    const val3 = +offset;
    let ptr0, len0, ptr1, len1;
    try {
      ptr0 = passArray8ToWasm0(header, wasm.__wbindgen_malloc);
      len0 = WASM_VECTOR_LEN;
      ptr1 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
      len1 = WASM_VECTOR_LEN;
    } catch (e) {
      if (ptr1) {
        wasm.__wbindgen_free(ptr1, len1 * 1, 1);
      }
      if (ptr0) {
        wasm.__wbindgen_free(ptr0, len0 * 1, 1);
      }
      throw e;
    }
    const ret = wasm.remote_tiff_ifd(ptr0, len0, ptr1, len1, val3);
    var ptr4 = ret[0];
    var len4 = ret[1];
    if (ret[3]) {
      ptr4 = 0;
      len4 = 0;
      throw takeFromExternrefTable0(ret[2]);
    }
    deferred5_0 = ptr4;
    deferred5_1 = len4;
    return getStringFromWasm0(ptr4, len4);
  } finally {
    wasm.__wbindgen_free(deferred5_0, deferred5_1, 1);
  }
}

/**
 * @param {Uint8Array | number[]} data
 * @param {number} item_bytes
 * @param {boolean} little
 * @returns {Float64Array}
 */
export function remote_tiff_index_values(data, item_bytes, little) {
  const val2 = +item_bytes;
  const val3 = +little;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.remote_tiff_index_values(ptr0, len0, val2, val3);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v4 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v4;
}

/**
 * Range-only scans for bounded chunks of a native scalar raster. Each chunk
 * uses a bounded copy in linear memory and needs no dataset object.
 * Counts are exact for the entire wasm32 address space.
 * @param {Float32Array | number[]} data
 * @returns {Float64Array}
 */
export function scalar_range_f32(data) {
  const ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.scalar_range_f32(ptr0, len0);
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}

/**
 * @param {Uint16Array | number[]} data
 * @returns {Float64Array}
 */
export function scalar_range_u16(data) {
  const ptr0 = passArray16ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.scalar_range_u16(ptr0, len0);
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {Float64Array}
 */
export function scalar_range_u8(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.scalar_range_u8(ptr0, len0);
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}

/**
 * Background subtraction by morphological opening.
 * @param {Float32Array | number[]} plane
 * @param {number} width
 * @param {number} height
 * @param {number} radius
 * @param {boolean} light_background
 * @returns {Float32Array}
 */
export function subtract_background_fast(plane, width, height, radius, light_background) {
  const val2 = +width;
  const val3 = +height;
  const val4 = +radius;
  const val5 = +light_background;
  const ptr0 = passArrayF32ToWasm0(plane, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.subtract_background_fast(ptr0, len0, val2, val3, val4, val5);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v6 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
  return v6;
}

/**
 * Swap byte order in a bounded chunk of TIFF or NetPBM samples.
 * @param {Uint8Array} data
 * @param {number} width
 */
export function swap_sample_bytes(data, width) {
  const val2 = +width;
  var ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  var len0 = WASM_VECTOR_LEN;
  wasm.swap_sample_bytes(ptr0, len0, data, val2);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {TiffFloatStripPlanJs | undefined}
 */
export function tiff_float_strip_plan(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.tiff_float_strip_plan(ptr0, len0);
  return ret === 0 ? undefined : TiffFloatStripPlanJs.__wrap(ret);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {number}
 */
export function tiff_page_count(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.tiff_page_count(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return ret[0] >>> 0;
}

/**
 * Classify every image in a TIFF's IFD chain without decoding pixels. Used
 * when a page directory is wanted for a file that was not decoded through
 * this module (or before deciding which page to decode).
 * @param {Uint8Array | number[]} data
 * @returns {string}
 */
export function tiff_page_directory(data) {
  let deferred2_0;
  let deferred2_1;
  try {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.tiff_page_directory(ptr0, len0);
    deferred2_0 = ret[0];
    deferred2_1 = ret[1];
    return getStringFromWasm0(ret[0], ret[1]);
  } finally {
    wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
  }
}

/**
 * `decode_tiff_preview` without pixels or range, for the strip pool.
 *
 * # Errors
 *
 * A TIFF with no bounded preview route.
 * @param {Uint8Array | number[]} data
 * @returns {TiffResult}
 */
export function tiff_preview_header(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.tiff_preview_header(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffResult.__wrap(ret[0]);
}

/**
 * @param {Uint8Array | number[]} data
 * @returns {number}
 */
export function tiff_preview_reduction(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.tiff_preview_reduction(ptr0, len0);
  return ret >>> 0;
}

/**
 * Whether a page can be served a region at a time, without decoding anything.
 * @param {Uint8Array | number[]} data
 * @param {number} page_index
 * @returns {boolean}
 */
export function tiff_region_decode_available(data, page_index) {
  const val2 = +page_index;
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.tiff_region_decode_available(ptr0, len0, val2);
  return ret !== 0;
}

/**
 * Tags and page count for a strip-parallel decode. Parses the IFD only — the
 * pixels come from `decode_tiff_float_strip_range` on the worker pool.
 * @param {Uint8Array | number[]} data
 * @returns {TiffStripMetadataJs}
 */
export function tiff_strip_metadata(data) {
  const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.tiff_strip_metadata(ptr0, len0);
  if (ret[2]) {
    throw takeFromExternrefTable0(ret[1]);
  }
  return TiffStripMetadataJs.__wrap(ret[0]);
}
function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (arg0, arg1, arg2) {
      new Uint8Array(arg2.buffer, arg2.byteOffset, arg2.byteLength).set(
        getArrayU8FromWasm0(arg0, arg1)
      );
    },
    __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
      const ret = wasm.memory;
      return ret;
    },
    __wbg___wbindgen_throw_4c88d8bf264fd984: function (arg0, arg1) {
      throw new Error(getStringFromWasm0(arg0, arg1));
    },
    __wbg_error_757e9472f8410341: function (arg0, arg1) {
      let deferred0_0;
      let deferred0_1;
      try {
        deferred0_0 = arg0;
        deferred0_1 = arg1;
        console.error(getStringFromWasm0(arg0, arg1));
      } finally {
        wasm.__wbindgen_free(deferred0_0, deferred0_1, 1);
      }
    },
    __wbg_length_186163212ffe79c3: function (arg0) {
      const ret = arg0.length;
      return ret;
    },
    __wbg_length_2bed110acaa683b2: function (arg0) {
      const ret = arg0.length;
      return ret;
    },
    __wbg_length_6e9d2869242cabf3: function (arg0) {
      const ret = arg0.length;
      return ret;
    },
    __wbg_new_bb74001155cb8ca8: function () {
      const ret = new Error();
      return ret;
    },
    __wbg_now_463ac581d2fc7ea3: function () {
      const ret = Date.now();
      return ret;
    },
    __wbg_set_669b50d3c3710b6b: function (arg0, arg1, arg2) {
      arg0.set(getArrayU16FromWasm0(arg1, arg2));
    },
    __wbg_set_d0e2abd6ed08e04c: function (arg0, arg1, arg2) {
      arg0.set(getArrayF32FromWasm0(arg1, arg2));
    },
    __wbg_set_feb3714f475485ba: function (arg0, arg1, arg2) {
      arg0.set(getArrayU8FromWasm0(arg1, arg2));
    },
    __wbg_stack_575c4e0918581b9c: function (arg0, arg1) {
      const ret = arg1.stack;
      const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
      const len1 = WASM_VECTOR_LEN;
      getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
      getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
    },
    __wbg_subarray_58f388a9247ac0bb: function (arg0, arg1, arg2) {
      const ret = arg0.subarray(arg1 >>> 0, arg2 >>> 0);
      return ret;
    },
    __wbg_subarray_5f379e2a5196a620: function (arg0, arg1, arg2) {
      const ret = arg0.subarray(arg1 >>> 0, arg2 >>> 0);
      return ret;
    },
    __wbg_subarray_7343a34544ab34ea: function (arg0, arg1, arg2) {
      const ret = arg0.subarray(arg1 >>> 0, arg2 >>> 0);
      return ret;
    },
    __wbindgen_generic_0000000000000001: function (arg0, arg1) {
      // Cast intrinsic for `Ref(String) -> Externref`.
      const ret = getStringFromWasm0(arg0, arg1);
      return ret;
    },
    __wbindgen_init_externref_table: function () {
      const table = wasm.__wbindgen_externrefs;
      table.set(0, undefined);
      table.set(1024, undefined);
      table.set(1025, null);
      table.set(1026, true);
      table.set(1027, false);
    },
  };
  return {
    __proto__: null,
    './tiff_wasm_bg.js': import0,
  };
}

const DecodedArrayFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_decodedarray_free(ptr, 1));
const DemosaicResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_demosaicresult_free(ptr, 1));
const ExrResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_exrresult_free(ptr, 1));
const ExrZipPlanJsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_exrzipplanjs_free(ptr, 1));
const F32RangeResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_f32rangeresult_free(ptr, 1));
const HdrResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_hdrresult_free(ptr, 1));
const HdrScanlinePlanJsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_hdrscanlineplanjs_free(ptr, 1));
const HistogramResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_histogramresult_free(ptr, 1));
const ImageStatsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_imagestats_free(ptr, 1));
const JpegResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_jpegresult_free(ptr, 1));
const LabelResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_labelresult_free(ptr, 1));
const LowBitPngJsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_lowbitpngjs_free(ptr, 1));
const NiftiDatasetFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_niftidataset_free(ptr, 1));
const NumpyDatasetFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_numpydataset_free(ptr, 1));
const PngResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pngresult_free(ptr, 1));
const PngRgba8JsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pngrgba8js_free(ptr, 1));
const PsdCompositePlanJsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_psdcompositeplanjs_free(ptr, 1));
const RawRangeResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_rawrangeresult_free(ptr, 1));
const RgbaLayerCompositorFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_rgbalayercompositor_free(ptr, 1));
const StabilityCurveResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stabilitycurveresult_free(ptr, 1));
const TgaResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tgaresult_free(ptr, 1));
const TiffFloatStripPlanJsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tifffloatstripplanjs_free(ptr, 1));
const TiffPreviewInputFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tiffpreviewinput_free(ptr, 1));
const TiffPreviewRangeResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tiffpreviewrangeresult_free(ptr, 1));
const TiffRegionDecoderFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tiffregiondecoder_free(ptr, 1));
const TiffRegionJsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tiffregionjs_free(ptr, 1));
const TiffResultFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tiffresult_free(ptr, 1));
const TiffStripMetadataJsFinalization =
  typeof FinalizationRegistry === 'undefined'
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_tiffstripmetadatajs_free(ptr, 1));

function getArrayF32FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayF64FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

function getArrayI32FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getInt32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayJsValueFromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  const mem = getDataViewMemory0();
  const result = [];
  for (let i = ptr; i < ptr + 4 * len; i += 4) {
    result.push(wasm.__wbindgen_externrefs.get(mem.getUint32(i, true)));
  }
  wasm.__externref_drop_slice(ptr, len);
  return result;
}

function getArrayU16FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint16ArrayMemory0().subarray(ptr / 2, ptr / 2 + len);
}

function getArrayU32FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU8FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
  if (
    cachedDataViewMemory0 === null ||
    cachedDataViewMemory0.buffer.detached === true ||
    (cachedDataViewMemory0.buffer.detached === undefined &&
      cachedDataViewMemory0.buffer !== wasm.memory.buffer)
  ) {
    cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
  }
  return cachedDataViewMemory0;
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
  if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
    cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
  }
  return cachedFloat32ArrayMemory0;
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
  if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
    cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
  }
  return cachedFloat64ArrayMemory0;
}

let cachedInt32ArrayMemory0 = null;
function getInt32ArrayMemory0() {
  if (cachedInt32ArrayMemory0 === null || cachedInt32ArrayMemory0.byteLength === 0) {
    cachedInt32ArrayMemory0 = new Int32Array(wasm.memory.buffer);
  }
  return cachedInt32ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint16ArrayMemory0 = null;
function getUint16ArrayMemory0() {
  if (cachedUint16ArrayMemory0 === null || cachedUint16ArrayMemory0.byteLength === 0) {
    cachedUint16ArrayMemory0 = new Uint16Array(wasm.memory.buffer);
  }
  return cachedUint16ArrayMemory0;
}

let cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
  if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
    cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
  }
  return cachedUint32ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
  if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
    cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
  }
  return cachedUint8ArrayMemory0;
}

function passArray16ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 2, 2) >>> 0;
  getUint16ArrayMemory0().set(arg, ptr / 2);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}

function passArray32ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 4, 4) >>> 0;
  getUint32ArrayMemory0().set(arg, ptr / 4);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}

function passArray8ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 1, 1) >>> 0;
  getUint8ArrayMemory0().set(arg, ptr / 1);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}

function passArrayF32ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 4, 4) >>> 0;
  getFloat32ArrayMemory0().set(arg, ptr / 4);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}

function passArrayF64ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 8, 8) >>> 0;
  getFloat64ArrayMemory0().set(arg, ptr / 8);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
  if (realloc === undefined) {
    const buf = cachedTextEncoder.encode(arg);
    const ptr = malloc(buf.length, 1) >>> 0;
    getUint8ArrayMemory0()
      .subarray(ptr, ptr + buf.length)
      .set(buf);
    WASM_VECTOR_LEN = buf.length;
    return ptr;
  }

  let len = arg.length;
  let ptr = malloc(len, 1) >>> 0;

  const mem = getUint8ArrayMemory0();

  let offset = 0;

  for (; offset < len; offset++) {
    const code = arg.charCodeAt(offset);
    if (code > 0x7f) break;
    mem[ptr + offset] = code;
  }
  if (offset !== len) {
    if (offset !== 0) {
      arg = arg.slice(offset);
    }
    ptr = realloc(ptr, len, (len = offset + arg.length * 3), 1) >>> 0;
    const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
    const ret = cachedTextEncoder.encodeInto(arg, view);

    offset += ret.written;
    ptr = realloc(ptr, len, offset, 1) >>> 0;
  }

  WASM_VECTOR_LEN = offset;
  return ptr;
}

function takeFromExternrefTable0(idx) {
  const value = wasm.__wbindgen_externrefs.get(idx);
  wasm.__externref_table_dealloc(idx);
  return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
  numBytesDecoded += bytes.length;
  if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
    cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
    cachedTextDecoder.decode();
    numBytesDecoded = bytes.length;
  }
  return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
  cachedTextEncoder.encodeInto = function (arg, view) {
    const buf = cachedTextEncoder.encode(arg);
    view.set(buf);
    return {
      read: arg.length,
      written: buf.length,
    };
  };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
  wasmInstance = instance;
  wasm = instance.exports;
  wasmModule = module;
  cachedDataViewMemory0 = null;
  cachedFloat32ArrayMemory0 = null;
  cachedFloat64ArrayMemory0 = null;
  cachedInt32ArrayMemory0 = null;
  cachedUint16ArrayMemory0 = null;
  cachedUint32ArrayMemory0 = null;
  cachedUint8ArrayMemory0 = null;
  wasm.__wbindgen_start();
  return wasm;
}

async function __wbg_load(module, imports) {
  if (typeof Response === 'function' && module instanceof Response) {
    if (!module.ok) {
      throw new Error(
        `failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`
      );
    }

    if (typeof WebAssembly.instantiateStreaming === 'function') {
      try {
        return await WebAssembly.instantiateStreaming(module, imports);
      } catch (e) {
        const validResponse = expectedResponseType(module.type);

        if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            e
          );
        } else {
          throw e;
        }
      }
    }

    const bytes = await module.arrayBuffer();
    return await WebAssembly.instantiate(bytes, imports);
  } else {
    const instance = await WebAssembly.instantiate(module, imports);

    if (instance instanceof WebAssembly.Instance) {
      return { instance, module };
    } else {
      return instance;
    }
  }

  function expectedResponseType(type) {
    switch (type) {
      case 'basic':
      case 'cors':
      case 'default':
        return true;
    }
    return false;
  }
}

function initSync(module) {
  if (wasm !== undefined) return wasm;

  if (module !== undefined) {
    if (Object.getPrototypeOf(module) === Object.prototype) {
      ({ module } = module);
    } else {
      console.warn('using deprecated parameters for `initSync()`; pass a single object instead');
    }
  }

  const imports = __wbg_get_imports();
  if (!(module instanceof WebAssembly.Module)) {
    module = new WebAssembly.Module(module);
  }
  const instance = new WebAssembly.Instance(module, imports);
  return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
  if (wasm !== undefined) return wasm;
  if (__wbg_init_promise === undefined) {
    __wbg_init_promise = __wbg_init_once(module_or_path);
    __wbg_init_promise.catch(() => {
      __wbg_init_promise = undefined;
    });
  }
  return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {
  if (module_or_path !== undefined) {
    if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
      ({ module_or_path } = module_or_path);
    } else {
      console.warn(
        'using deprecated parameters for the initialization function; pass a single object instead'
      );
    }
  }

  if (module_or_path === undefined) {
    module_or_path = new URL('wasm/codec-wasm.wasm', import.meta.url);
  }
  const imports = __wbg_get_imports();

  if (
    typeof module_or_path === 'string' ||
    (typeof Request === 'function' && module_or_path instanceof Request) ||
    (typeof URL === 'function' && module_or_path instanceof URL)
  ) {
    module_or_path = fetch(module_or_path);
  }

  const { instance, module } = await __wbg_load(await module_or_path, imports);

  return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
