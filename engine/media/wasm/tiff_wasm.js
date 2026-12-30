let wasm_bindgen = (function(exports) {
    let script_src;
    if (typeof document !== 'undefined' && document.currentScript !== null) {
        script_src = new URL(document.currentScript.src, location.href).toString();
    }

    class ColorRgba {
        static __wrap(ptr) {
            const obj = Object.create(ColorRgba.prototype);
            obj.__wbg_ptr = ptr;
            ColorRgbaFinalization.register(obj, obj.__wbg_ptr, obj);
            return obj;
        }
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            ColorRgbaFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_colorrgba_free(ptr, 0);
        }
        /**
         * One-shot move of the RGBA bytes (width * height * 4).
         * @returns {Uint8Array}
         */
        take_rgba() {
            const ret = wasm.colorrgba_take_rgba(this.__wbg_ptr);
            var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
            return v1;
        }
        /**
         * @returns {number}
         */
        get height() {
            const ret = wasm.__wbg_get_colorrgba_height(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get width() {
            const ret = wasm.__wbg_get_colorrgba_width(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @param {number} arg0
         */
        set height(arg0) {
            wasm.__wbg_set_colorrgba_height(this.__wbg_ptr, arg0);
        }
        /**
         * @param {number} arg0
         */
        set width(arg0) {
            wasm.__wbg_set_colorrgba_width(this.__wbg_ptr, arg0);
        }
    }
    if (Symbol.dispose) ColorRgba.prototype[Symbol.dispose] = ColorRgba.prototype.free;
    exports.ColorRgba = ColorRgba;

    /**
     * One band's depth rows, kept in wasm memory between projections.
     *
     * A depth-parameter change re-projects the same decoded image with new
     * intrinsics. `project_depth_band` takes the rows as an argument, so every
     * change copied each band out of the image, across to its worker and into
     * wasm again - 100 MB per change on a 26-megapixel image. A session holds its
     * rows once; later projections send only the parameters. Wasm memory never
     * shrinks, so keeping them resident costs nothing the last copy had not
     * already claimed.
     */
    class DepthBandSession {
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            DepthBandSessionFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_depthbandsession_free(ptr, 0);
        }
        /**
         * `[min, max, count]` of the session's finite, positive depths
         * (`[inf, -inf, 0]` when there are none). The image's range is the
         * bands' combined, so each band measures its own in parallel instead of
         * one pass over the whole image first; the count bounds the band's
         * points, so the joined output can be laid out before the bands finish.
         * @returns {Float64Array}
         */
        depth_range() {
            const ret = wasm.depthbandsession_depth_range(this.__wbg_ptr);
            var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
            return v1;
        }
        /**
         * @param {Float32Array | number[]} data
         * @param {number} width
         * @param {number} height
         * @param {number} row_offset
         */
        constructor(data, width, height, row_offset) {
            const val2 = +width;
            const val3 = +height;
            const val4 = +row_offset;
            const ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.depthbandsession_new(ptr0, len0, val2, val3, val4);
            this.__wbg_ptr = ret;
            DepthBandSessionFinalization.register(this, this.__wbg_ptr, this);
            return this;
        }
        /**
         * Apply `normalize_depth_fast`'s conversions to the session's rows in
         * place, so a band is normalised by its own worker rather than the whole
         * image on one thread first (and the rows need not cross again).
         * @param {string} kind
         * @param {string} unit
         * @param {number} scale
         * @param {number} depth_scale
         * @param {number} depth_bias
         * @param {number} fx
         * @param {number} baseline
         * @param {number} disparity_offset
         * @param {boolean} has_clamp_min
         * @param {number} clamp_min
         * @param {boolean} has_clamp_max
         * @param {number} clamp_max
         */
        normalize(kind, unit, scale, depth_scale, depth_bias, fx, baseline, disparity_offset, has_clamp_min, clamp_min, has_clamp_max, clamp_max) {
            const val3 = +scale;
            const val4 = +depth_scale;
            const val5 = +depth_bias;
            const val6 = +fx;
            const val7 = +baseline;
            const val8 = +disparity_offset;
            const val9 = +has_clamp_min;
            const val10 = +clamp_min;
            const val11 = +has_clamp_max;
            const val12 = +clamp_max;
            let ptr0, len0, ptr1, len1;
            try {
                ptr0 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passStringToWasm0(unit, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len1 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
                if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
                throw e;
            }
            wasm.depthbandsession_normalize(this.__wbg_ptr, ptr0, len0, ptr1, len1, val3, val4, val5, val6, val7, val8, val9, val10, val11, val12);
        }
        /**
         * `project_depth_band` over the session's rows.
         *
         * # Errors
         *
         * As `project_depth_band`: an unknown camera model or mismatched rows.
         * @param {number} depth_min
         * @param {number} depth_max
         * @param {string} kind
         * @param {string} camera_model
         * @param {string} convention
         * @param {number} fx
         * @param {number} fy
         * @param {number} cx
         * @param {number} cy
         * @param {Float64Array | number[]} coefficients
         * @returns {DepthProjectResult}
         */
        project(depth_min, depth_max, kind, camera_model, convention, fx, fy, cx, cy, coefficients) {
            const val5 = +depth_min;
            const val6 = +depth_max;
            const val7 = +fx;
            const val8 = +fy;
            const val9 = +cx;
            const val10 = +cy;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
            try {
                ptr0 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passStringToWasm0(convention, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
                len3 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 8, 8); }
                if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
                if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
                if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
                throw e;
            }
            const ret = wasm.depthbandsession_project(this.__wbg_ptr, val5, val6, ptr0, len0, ptr1, len1, ptr2, len2, val7, val8, val9, val10, ptr3, len3);
            if (ret[2]) {
                throw takeFromExternrefTable0(ret[1]);
            }
            return DepthProjectResult.__wrap(ret[0]);
        }
        /**
         * `project` over `row_count` of the session's rows from `first_row`: the
         * same points, in the same order, as that stretch of a whole-band call.
         * `pixel_coords` keeps each point's source pixel, which only a colour
         * pass reads: 4 bytes a point that are otherwise copied and thrown away.
         * `image_cy` supplies the original principal point for absolute image rows.
         * Without it, `cy` is relative to the start of the band as in `project`.
         *
         * The kernel's output vectors live in wasm memory, which never shrinks, so
         * a whole-band call left every band worker holding its band's full point
         * output (76 MB of a four-megapixel band) until the pool was released. A
         * caller that projects in row runs and copies each run out keeps that to
         * one run's output.
         *
         * # Errors
         *
         * As `project`.
         * @param {number} first_row
         * @param {number} row_count
         * @param {number} depth_min
         * @param {number} depth_max
         * @param {string} kind
         * @param {string} camera_model
         * @param {string} convention
         * @param {number} fx
         * @param {number} fy
         * @param {number} cx
         * @param {number} cy
         * @param {Float64Array | number[]} coefficients
         * @param {boolean} pixel_coords
         * @param {number | null} [image_cy]
         * @returns {DepthProjectResult}
         */
        project_rows(first_row, row_count, depth_min, depth_max, kind, camera_model, convention, fx, fy, cx, cy, coefficients, pixel_coords, image_cy) {
            const val5 = +first_row;
            const val6 = +row_count;
            const val7 = +depth_min;
            const val8 = +depth_max;
            const val9 = +fx;
            const val10 = +fy;
            const val11 = +cx;
            const val12 = +cy;
            const val13 = +pixel_coords;
            const val14 = +(isLikeNone(image_cy) ? Number.MAX_SAFE_INTEGER : Math.fround(image_cy));
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
            try {
                ptr0 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passStringToWasm0(convention, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
                len3 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 8, 8); }
                if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
                if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
                if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
                throw e;
            }
            const ret = wasm.depthbandsession_project_rows(this.__wbg_ptr, val5, val6, val7, val8, ptr0, len0, ptr1, len1, ptr2, len2, val9, val10, val11, val12, ptr3, len3, val13, val14);
            if (ret[2]) {
                throw takeFromExternrefTable0(ret[1]);
            }
            return DepthProjectResult.__wrap(ret[0]);
        }
    }
    if (Symbol.dispose) DepthBandSession.prototype[Symbol.dispose] = DepthBandSession.prototype.free;
    exports.DepthBandSession = DepthBandSession;

    class DepthProjectResult {
        static __wrap(ptr) {
            const obj = Object.create(DepthProjectResult.prototype);
            obj.__wbg_ptr = ptr;
            DepthProjectResultFinalization.register(obj, obj.__wbg_ptr, obj);
            return obj;
        }
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            DepthProjectResultFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_depthprojectresult_free(ptr, 0);
        }
        /**
         * `positions_ptr` for the colours.
         * @returns {number}
         */
        colors_ptr() {
            const ret = wasm.depthprojectresult_colors_ptr(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {boolean}
         */
        get has_pixel_coords() {
            const ret = wasm.depthprojectresult_has_pixel_coords(this.__wbg_ptr);
            return ret !== 0;
        }
        /**
         * @returns {number}
         */
        get height() {
            const ret = wasm.depthprojectresult_height(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get non_converged_count() {
            const ret = wasm.depthprojectresult_non_converged_count(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * `positions_ptr` for the pixel coordinates.
         * @returns {number}
         */
        pixel_coords_ptr() {
            const ret = wasm.depthprojectresult_pixel_coords_ptr(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get point_count() {
            const ret = wasm.depthprojectresult_point_count(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * Where the positions start in wasm memory (`depth_wasm_memory`), for a
         * caller that copies runs straight into one array: a `take_*` copy per
         * run would leave the band's whole output behind as garbage, and a
         * `&mut [f32]` argument copies the destination in and out again. Valid
         * until the next call into the module.
         * @returns {number}
         */
        positions_ptr() {
            const ret = wasm.depthprojectresult_positions_ptr(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get rejected_count() {
            const ret = wasm.depthprojectresult_rejected_count(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {Uint8Array}
         */
        take_colors() {
            const ret = wasm.depthprojectresult_take_colors(this.__wbg_ptr);
            var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
            return v1;
        }
        /**
         * @returns {Uint16Array}
         */
        take_pixel_coords() {
            const ret = wasm.depthprojectresult_take_pixel_coords(this.__wbg_ptr);
            var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
            return v1;
        }
        /**
         * @returns {Float32Array}
         */
        take_positions() {
            const ret = wasm.depthprojectresult_take_positions(this.__wbg_ptr);
            var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
            return v1;
        }
        /**
         * @returns {Uint32Array}
         */
        take_source_indices() {
            const ret = wasm.depthprojectresult_take_source_indices(this.__wbg_ptr);
            var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
            return v1;
        }
        /**
         * @returns {number}
         */
        get width() {
            const ret = wasm.depthprojectresult_width(this.__wbg_ptr);
            return ret >>> 0;
        }
    }
    if (Symbol.dispose) DepthProjectResult.prototype[Symbol.dispose] = DepthProjectResult.prototype.free;
    exports.DepthProjectResult = DepthProjectResult;

    class DepthRaster {
        static __wrap(ptr) {
            const obj = Object.create(DepthRaster.prototype);
            obj.__wbg_ptr = ptr;
            DepthRasterFinalization.register(obj, obj.__wbg_ptr, obj);
            return obj;
        }
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            DepthRasterFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_depthraster_free(ptr, 0);
        }
        /**
         * @returns {Float32Array}
         */
        take_data() {
            const ret = wasm.depthraster_take_data(this.__wbg_ptr);
            var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
            return v1;
        }
        /**
         * @returns {number}
         */
        get channels() {
            const ret = wasm.__wbg_get_depthraster_channels(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get height() {
            const ret = wasm.__wbg_get_depthraster_height(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * Value scale, independent of byte order. Samples remain unscaled.
         * @returns {number}
         */
        get scale() {
            const ret = wasm.__wbg_get_depthraster_scale(this.__wbg_ptr);
            return ret;
        }
        /**
         * @returns {number}
         */
        get width() {
            const ret = wasm.__wbg_get_depthraster_width(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @param {number} arg0
         */
        set channels(arg0) {
            wasm.__wbg_set_depthraster_channels(this.__wbg_ptr, arg0);
        }
        /**
         * @param {number} arg0
         */
        set height(arg0) {
            wasm.__wbg_set_depthraster_height(this.__wbg_ptr, arg0);
        }
        /**
         * Value scale, independent of byte order. Samples remain unscaled.
         * @param {number} arg0
         */
        set scale(arg0) {
            wasm.__wbg_set_depthraster_scale(this.__wbg_ptr, arg0);
        }
        /**
         * @param {number} arg0
         */
        set width(arg0) {
            wasm.__wbg_set_depthraster_width(this.__wbg_ptr, arg0);
        }
    }
    if (Symbol.dispose) DepthRaster.prototype[Symbol.dispose] = DepthRaster.prototype.free;
    exports.DepthRaster = DepthRaster;

    class ExrResult {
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
    exports.ExrResult = ExrResult;

    /**
     * A ZIP16 scanline EXR's compressed blocks and channel layout, for decoding
     * it in row ranges on several workers (`decode_exr_zip_blocks`). Ported from
     * the image viewer's adapter; undefined for every other EXR layout.
     */
    class ExrZipPlanJs {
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
         * Positions in the original file, in top-down row order.
         * @returns {Uint32Array}
         */
        get offsets() {
            const ret = wasm.exrzipplanjs_offsets(this.__wbg_ptr);
            var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
            return v1;
        }
        /**
         * The displayed channels as indices into the file's channels (-1: absent).
         * @returns {Int32Array}
         */
        get selection() {
            const ret = wasm.exrzipplanjs_selection(this.__wbg_ptr);
            var v1 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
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
    exports.ExrZipPlanJs = ExrZipPlanJs;

    class NormalizeDepthResult {
        static __wrap(ptr) {
            const obj = Object.create(NormalizeDepthResult.prototype);
            obj.__wbg_ptr = ptr;
            NormalizeDepthResultFinalization.register(obj, obj.__wbg_ptr, obj);
            return obj;
        }
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            NormalizeDepthResultFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_normalizedepthresult_free(ptr, 0);
        }
        /**
         * @returns {number}
         */
        get height() {
            const ret = wasm.normalizedepthresult_height(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {string}
         */
        get kind() {
            let deferred1_0;
            let deferred1_1;
            try {
                const ret = wasm.normalizedepthresult_kind(this.__wbg_ptr);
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
        take_data() {
            const ret = wasm.normalizedepthresult_take_data(this.__wbg_ptr);
            var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
            return v1;
        }
        /**
         * @returns {string}
         */
        get unit() {
            let deferred1_0;
            let deferred1_1;
            try {
                const ret = wasm.normalizedepthresult_unit(this.__wbg_ptr);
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
        get width() {
            const ret = wasm.normalizedepthresult_width(this.__wbg_ptr);
            return ret >>> 0;
        }
    }
    if (Symbol.dispose) NormalizeDepthResult.prototype[Symbol.dispose] = NormalizeDepthResult.prototype.free;
    exports.NormalizeDepthResult = NormalizeDepthResult;

    /**
     * A PFM header, for decoding the samples in row runs (`decode_pfm_rows`):
     * decoding the whole file at once leaves this module's memory, which never
     * shrinks, at the file plus its raster for as long as the worker lives.
     */
    class PfmLayout {
        static __wrap(ptr) {
            const obj = Object.create(PfmLayout.prototype);
            obj.__wbg_ptr = ptr;
            PfmLayoutFinalization.register(obj, obj.__wbg_ptr, obj);
            return obj;
        }
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            PfmLayoutFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_pfmlayout_free(ptr, 0);
        }
        /**
         * @returns {number}
         */
        get channels() {
            const ret = wasm.__wbg_get_pfmlayout_channels(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * Byte offset of the first sample.
         * @returns {number}
         */
        get data_offset() {
            const ret = wasm.__wbg_get_pfmlayout_data_offset(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get height() {
            const ret = wasm.__wbg_get_pfmlayout_height(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {boolean}
         */
        get little_endian() {
            const ret = wasm.__wbg_get_pfmlayout_little_endian(this.__wbg_ptr);
            return ret !== 0;
        }
        /**
         * @returns {number}
         */
        get scale() {
            const ret = wasm.__wbg_get_pfmlayout_scale(this.__wbg_ptr);
            return ret;
        }
        /**
         * @returns {number}
         */
        get width() {
            const ret = wasm.__wbg_get_pfmlayout_width(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @param {number} arg0
         */
        set channels(arg0) {
            wasm.__wbg_set_pfmlayout_channels(this.__wbg_ptr, arg0);
        }
        /**
         * Byte offset of the first sample.
         * @param {number} arg0
         */
        set data_offset(arg0) {
            wasm.__wbg_set_pfmlayout_data_offset(this.__wbg_ptr, arg0);
        }
        /**
         * @param {number} arg0
         */
        set height(arg0) {
            wasm.__wbg_set_pfmlayout_height(this.__wbg_ptr, arg0);
        }
        /**
         * @param {boolean} arg0
         */
        set little_endian(arg0) {
            wasm.__wbg_set_pfmlayout_little_endian(this.__wbg_ptr, arg0);
        }
        /**
         * @param {number} arg0
         */
        set scale(arg0) {
            wasm.__wbg_set_pfmlayout_scale(this.__wbg_ptr, arg0);
        }
        /**
         * @param {number} arg0
         */
        set width(arg0) {
            wasm.__wbg_set_pfmlayout_width(this.__wbg_ptr, arg0);
        }
    }
    if (Symbol.dispose) PfmLayout.prototype[Symbol.dispose] = PfmLayout.prototype.free;
    exports.PfmLayout = PfmLayout;

    /**
     * A 1/2/4-bit PNG with its stored values: greyscale keeps the sample itself
     * (0..=15 for 4 bits, not a 0..=255 rescale), a palette expands to its 8-bit
     * RGB(A) entries, and tRNS becomes an alpha channel at the same scale.
     */
    class PngLowResult {
        static __wrap(ptr) {
            const obj = Object.create(PngLowResult.prototype);
            obj.__wbg_ptr = ptr;
            PngLowResultFinalization.register(obj, obj.__wbg_ptr, obj);
            return obj;
        }
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            PngLowResultFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_pnglowresult_free(ptr, 0);
        }
        /**
         * @returns {number}
         */
        get bit_depth() {
            const ret = wasm.pnglowresult_bit_depth(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * Interleaved samples per pixel after expansion.
         * @returns {number}
         */
        get channels() {
            const ret = wasm.pnglowresult_channels(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get color_type() {
            const ret = wasm.pnglowresult_color_type(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get height() {
            const ret = wasm.pnglowresult_height(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * The samples; moved out, so a second call returns an empty array.
         * @returns {Uint8Array}
         */
        take_data() {
            const ret = wasm.pnglowresult_take_data(this.__wbg_ptr);
            var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
            return v1;
        }
        /**
         * @returns {number}
         */
        get width() {
            const ret = wasm.pnglowresult_width(this.__wbg_ptr);
            return ret >>> 0;
        }
    }
    if (Symbol.dispose) PngLowResult.prototype[Symbol.dispose] = PngLowResult.prototype.free;
    exports.PngLowResult = PngLowResult;

    class PngResult {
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
    exports.PngResult = PngResult;

    class TiffResult {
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
         * @returns {boolean}
         */
        get direct_decode() {
            const ret = wasm.tiffresult_direct_decode(this.__wbg_ptr);
            return ret !== 0;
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
    exports.TiffResult = TiffResult;

    /**
     * A TIFF's block table and layout, for decoding it in row ranges on
     * several workers (`decode_tiff_strip_range`). Undefined for files the
     * range decoder does not cover; those take `decode_tiff_fast`.
     */
    class TiffStripPlan {
        static __wrap(ptr) {
            const obj = Object.create(TiffStripPlan.prototype);
            obj.__wbg_ptr = ptr;
            TiffStripPlanFinalization.register(obj, obj.__wbg_ptr, obj);
            return obj;
        }
        __destroy_into_raw() {
            const ptr = this.__wbg_ptr;
            this.__wbg_ptr = 0;
            TiffStripPlanFinalization.unregister(this);
            return ptr;
        }
        free() {
            const ptr = this.__destroy_into_raw();
            wasm.__wbg_tiffstripplan_free(ptr, 0);
        }
        /**
         * @returns {number}
         */
        get bits_per_sample() {
            const ret = wasm.tiffstripplan_bits_per_sample(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * One unit always covers complete image rows. The core orders the
         * blocks by tile column, then component, even for separate planes.
         * A zero result keeps the single-call decoder.
         * @returns {number}
         */
        get blocks_per_band() {
            const ret = wasm.tiffstripplan_blocks_per_band(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get channels() {
            const ret = wasm.tiffstripplan_channels(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get compression() {
            const ret = wasm.tiffstripplan_compression(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * Compressed length of each block.
         * @returns {Float64Array}
         */
        counts() {
            const ret = wasm.tiffstripplan_counts(this.__wbg_ptr);
            var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
            return v1;
        }
        /**
         * The layout as numbers, to rebuild the plan in another worker.
         * @returns {Float64Array}
         */
        fields() {
            const ret = wasm.tiffstripplan_fields(this.__wbg_ptr);
            var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
            return v1;
        }
        /**
         * @returns {number}
         */
        get height() {
            const ret = wasm.tiffstripplan_height(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * Byte offset of each block within the file.
         * @returns {Float64Array}
         */
        offsets() {
            const ret = wasm.tiffstripplan_offsets(this.__wbg_ptr);
            var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
            return v1;
        }
        /**
         * @returns {number}
         */
        get predictor() {
            const ret = wasm.tiffstripplan_predictor(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * Byte offset of an ordinary native depth raster. The plan can come
         * from a compact copy of the directories, so the caller checks the
         * final extent against the original file before constructing a view.
         * @returns {number | undefined}
         */
        get raw_f32_offset() {
            const ret = wasm.tiffstripplan_raw_f32_offset(this.__wbg_ptr);
            return ret === Number.MAX_SAFE_INTEGER ? undefined : ret;
        }
        /**
         * Native little-endian float strips in directory order. The bytes
         * of each strip can be copied unchanged, even if stored out of order.
         * @returns {boolean}
         */
        get raw_f32_strips() {
            const ret = wasm.tiffstripplan_raw_f32_strips(this.__wbg_ptr);
            return ret !== 0;
        }
        /**
         * @returns {number}
         */
        get rows_per_strip() {
            const ret = wasm.tiffstripplan_rows_per_strip(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * @returns {number}
         */
        get sample_format() {
            const ret = wasm.tiffstripplan_sample_format(this.__wbg_ptr);
            return ret >>> 0;
        }
        /**
         * True for a plain chunky, top-left, non-CMYK strip layout: the one shape
         * whose ranges simply stack into the image.
         * @returns {boolean}
         */
        get stackable() {
            const ret = wasm.tiffstripplan_stackable(this.__wbg_ptr);
            return ret !== 0;
        }
        /**
         * @returns {number}
         */
        get width() {
            const ret = wasm.tiffstripplan_width(this.__wbg_ptr);
            return ret >>> 0;
        }
    }
    if (Symbol.dispose) TiffStripPlan.prototype[Symbol.dispose] = TiffStripPlan.prototype.free;
    exports.TiffStripPlan = TiffStripPlan;

    /**
     * Colour points from one E57 photograph, keeping per point the sample seen
     * closest to an image's centre (see `camera_models::colour_points_from_image`).
     * `colors` and `best` carry the state across the file's images and are
     * written back; returns how many points were coloured for the first time.
     * @param {string} camera_model
     * @param {number} fx
     * @param {number} fy
     * @param {number} cx
     * @param {number} cy
     * @param {Float64Array | number[]} transform
     * @param {Float32Array | number[]} positions
     * @param {Uint8Array | number[]} rgba
     * @param {number} width
     * @param {number} height
     * @param {number} scale_x
     * @param {number} scale_y
     * @param {boolean} spherical
     * @param {Uint8Array} colors
     * @param {Float32Array} best
     * @returns {number}
     */
    function camera_colour_points_from_image(camera_model, fx, fy, cx, cy, transform, positions, rgba, width, height, scale_x, scale_y, spherical, colors, best) {
        const val7 = +fx;
        const val8 = +fy;
        const val9 = +cx;
        const val10 = +cy;
        const val11 = +width;
        const val12 = +height;
        const val13 = +scale_x;
        const val14 = +scale_y;
        const val15 = +spherical;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5;
        try {
            ptr0 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF64ToWasm0(transform, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray8ToWasm0(rgba, wasm.__wbindgen_malloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray8ToWasm0(colors, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArrayF32ToWasm0(best, wasm.__wbindgen_malloc);
            len5 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 4, 4); }
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 1, 1); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.camera_colour_points_from_image(ptr0, len0, val7, val8, val9, val10, ptr1, len1, ptr2, len2, ptr3, len3, val11, val12, val13, val14, val15, ptr4, len4, colors, ptr5, len5, best);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    exports.camera_colour_points_from_image = camera_colour_points_from_image;

    /**
     * Project one OpenCV-coordinate ray. Returns
     * `[valid, converged, iterations, u, v]`.
     * @param {string} camera_model
     * @param {number} fx
     * @param {number} fy
     * @param {number} cx
     * @param {number} cy
     * @param {Float64Array | number[]} coefficients
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {Float64Array}
     */
    function camera_project(camera_model, fx, fy, cx, cy, coefficients, x, y, z) {
        const val3 = +fx;
        const val4 = +fy;
        const val5 = +cx;
        const val6 = +cy;
        const val7 = +x;
        const val8 = +y;
        const val9 = +z;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.camera_project(ptr0, len0, val3, val4, val5, val6, ptr1, len1, val7, val8, val9);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v10 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v10;
    }
    exports.camera_project = camera_project;

    /**
     * Project selected 3D points after applying a row-major 4x4 transform.
     *
     * `positions` contains interleaved xyz values and `indices` selects the
     * points to project. The result contains interleaved uv values in index order;
     * rejected points are returned as NaN pairs. `max_normalized_x/y` provide an
     * optional pre-distortion calibration-domain guard (use infinity to disable).
     * @param {string} camera_model
     * @param {number} fx
     * @param {number} fy
     * @param {number} cx
     * @param {number} cy
     * @param {Float64Array | number[]} coefficients
     * @param {Float32Array | number[]} positions
     * @param {Uint32Array | number[]} indices
     * @param {Float64Array | number[]} transform
     * @param {number} max_normalized_x
     * @param {number} max_normalized_y
     * @returns {Float32Array}
     */
    function camera_project_points_indexed(camera_model, fx, fy, cx, cy, coefficients, positions, indices, transform, max_normalized_x, max_normalized_y) {
        const val6 = +fx;
        const val7 = +fy;
        const val8 = +cx;
        const val9 = +cy;
        const val10 = +max_normalized_x;
        const val11 = +max_normalized_y;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
        try {
            ptr0 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(indices, wasm.__wbindgen_malloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF64ToWasm0(transform, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 8, 8); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.camera_project_points_indexed(ptr0, len0, val6, val7, val8, val9, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, val10, val11);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v12 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v12;
    }
    exports.camera_project_points_indexed = camera_project_points_indexed;

    /**
     * Unproject one pixel to a unit OpenCV-coordinate ray. Returns
     * `[valid, converged, iterations, x, y, z]`.
     * @param {string} camera_model
     * @param {number} fx
     * @param {number} fy
     * @param {number} cx
     * @param {number} cy
     * @param {Float64Array | number[]} coefficients
     * @param {number} u
     * @param {number} v
     * @returns {Float64Array}
     */
    function camera_unproject(camera_model, fx, fy, cx, cy, coefficients, u, v) {
        const val3 = +fx;
        const val4 = +fy;
        const val5 = +cx;
        const val6 = +cy;
        const val7 = +u;
        const val8 = +v;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.camera_unproject(ptr0, len0, val3, val4, val5, val6, ptr1, len1, val7, val8);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v9 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v9;
    }
    exports.camera_unproject = camera_unproject;

    /**
     * @param {Uint8Array | number[]} bytes
     * @returns {Float32Array}
     */
    function decode_colmap_depth(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_colmap_depth(ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v2;
    }
    exports.decode_colmap_depth = decode_colmap_depth;

    /**
     * PFM raw samples in top-left raster order; caller explicitly supplies value scale.
     * @param {Uint8Array | number[]} bytes
     * @returns {DepthRaster}
     */
    function decode_depth_pfm(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_depth_pfm(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return DepthRaster.__wrap(ret[0]);
    }
    exports.decode_depth_pfm = decode_depth_pfm;

    /**
     * Every EXR here is a depth source: a channel named `Z`, `depth` or
     * `distance` is decoded alone even beside RGB(A); otherwise the displayed
     * channels, as the image viewer shows them.
     * @param {Uint8Array | number[]} data
     * @returns {ExrResult}
     */
    function decode_exr_fast(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_exr_fast(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ExrResult.__wrap(ret[0]);
    }
    exports.decode_exr_fast = decode_exr_fast;

    /**
     * Blocks `counts` (with `rows` scanlines each) of a ZIP16 EXR, as the
     * interleaved displayed channels `decode_exr_fast` returns for those rows.
     *
     * # Errors
     *
     * Malformed or truncated blocks, or a selection outside the channels.
     * @param {Uint8Array | number[]} blob
     * @param {Uint32Array | number[]} counts
     * @param {Uint32Array | number[]} rows
     * @param {number} width
     * @param {Uint32Array | number[]} kinds
     * @param {Int32Array | number[]} selection
     * @returns {Float32Array}
     */
    function decode_exr_zip_blocks(blob, counts, rows, width, kinds, selection) {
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
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.decode_exr_zip_blocks(ptr0, len0, ptr1, len1, ptr2, len2, val6, ptr3, len3, ptr4, len4);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v7 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v7;
    }
    exports.decode_exr_zip_blocks = decode_exr_zip_blocks;

    /**
     * Decode an EXR or PFM colour image to 8-bit sRGB RGBA for depth colouring.
     * @param {Uint8Array | number[]} bytes
     * @returns {ColorRgba}
     */
    function decode_float_color_rgba(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_float_color_rgba(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ColorRgba.__wrap(ret[0]);
    }
    exports.decode_float_color_rgba = decode_float_color_rgba;

    /**
     * Decode a NetPBM/PAM colour image to 8-bit RGBA for depth colouring.
     * @param {Uint8Array | number[]} bytes
     * @returns {ColorRgba}
     */
    function decode_netpbm_rgba(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_netpbm_rgba(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ColorRgba.__wrap(ret[0]);
    }
    exports.decode_netpbm_rgba = decode_netpbm_rgba;

    /**
     * Consecutive PFM rows as stored (bottom row first) to samples in top-down
     * order: the last of `rows` comes first. The same values `decode_depth_pfm`
     * puts at those rows.
     *
     * # Errors
     * When `rows` is not a whole number of rows.
     * @param {Uint8Array | number[]} rows
     * @param {number} values_per_row
     * @param {boolean} little_endian
     * @returns {Float32Array}
     */
    function decode_pfm_rows(rows, values_per_row, little_endian) {
        const val2 = +values_per_row;
        const val3 = +little_endian;
        const ptr0 = passArray8ToWasm0(rows, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_pfm_rows(ptr0, len0, val2, val3);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v4 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v4;
    }
    exports.decode_pfm_rows = decode_pfm_rows;

    /**
     * @param {Uint8Array | number[]} data
     * @returns {PngResult}
     */
    function decode_png16_fast(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_png16_fast(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PngResult.__wrap(ret[0]);
    }
    exports.decode_png16_fast = decode_png16_fast;

    /**
     * Decode a PNG depth image. `invalid` and `rgb_invalid` are raw values that
     * mark missing pixels (NaN for none); `rgb_mode` is `shift`, `multiply`,
     * `red`, `green` or `blue`. When `allocate` is supplied, a successful decode
     * returns either a whole raster or None after filling the allocated array.
     * @param {Uint8Array | number[]} bytes
     * @param {number} scale
     * @param {number} invalid
     * @param {string} rgb_mode
     * @param {number} rgb_scale
     * @param {number} rgb_invalid
     * @param {Function | null} [allocate]
     * @returns {DepthRaster | undefined}
     */
    function decode_png_depth(bytes, scale, invalid, rgb_mode, rgb_scale, rgb_invalid, allocate) {
        const val3 = +scale;
        const val4 = +invalid;
        const val5 = +rgb_scale;
        const val6 = +rgb_invalid;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(rgb_mode, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.decode_png_depth(ptr0, len0, val3, val4, ptr1, len1, val5, val6, isLikeNone(allocate) ? 0 : addToExternrefTable0(allocate));
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] === 0 ? undefined : DepthRaster.__wrap(ret[0]);
    }
    exports.decode_png_depth = decode_png_depth;

    /**
     * # Errors
     *
     * Malformed PNGs and PNGs that are not 1/2/4-bit.
     * @param {Uint8Array | number[]} data
     * @returns {PngLowResult}
     */
    function decode_png_low_samples(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_png_low_samples(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PngLowResult.__wrap(ret[0]);
    }
    exports.decode_png_low_samples = decode_png_low_samples;

    /**
     * @param {Uint8Array | number[]} data
     * @returns {PngResult}
     */
    function decode_png_samples_fast(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_png_samples_fast(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PngResult.__wrap(ret[0]);
    }
    exports.decode_png_samples_fast = decode_png_samples_fast;

    /**
     * @param {Uint8Array | number[]} data
     * @returns {TiffResult}
     */
    function decode_tiff(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_tiff(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return TiffResult.__wrap(ret[0]);
    }
    exports.decode_tiff = decode_tiff;

    /**
     * Decode a TIFF colour image to 8-bit RGBA for depth colouring.
     * @param {Uint8Array | number[]} bytes
     * @returns {ColorRgba}
     */
    function decode_tiff_color_rgba(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_tiff_color_rgba(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ColorRgba.__wrap(ret[0]);
    }
    exports.decode_tiff_color_rgba = decode_tiff_color_rgba;

    /**
     * @param {Uint8Array | number[]} data
     * @returns {TiffResult}
     */
    function decode_tiff_fast(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_tiff_fast(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return TiffResult.__wrap(ret[0]);
    }
    exports.decode_tiff_fast = decode_tiff_fast;

    /**
     * @param {Uint8Array | number[]} data
     * @param {number} page_index
     * @returns {TiffResult}
     */
    function decode_tiff_page(data, page_index) {
        const val2 = +page_index;
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_tiff_page(ptr0, len0, val2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return TiffResult.__wrap(ret[0]);
    }
    exports.decode_tiff_page = decode_tiff_page;

    /**
     * @param {Uint8Array | number[]} data
     * @param {number} page_index
     * @returns {TiffResult}
     */
    function decode_tiff_page_fast(data, page_index) {
        const val2 = +page_index;
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.decode_tiff_page_fast(ptr0, len0, val2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return TiffResult.__wrap(ret[0]);
    }
    exports.decode_tiff_page_fast = decode_tiff_page_fast;

    /**
     * Decode complete bands starting at `first_strip`, one count per block,
     * as the f32 samples `decode_tiff_fast` produces for those rows. `fields` comes from `TiffStripPlan::fields`.
     * @param {Uint8Array | number[]} blob
     * @param {Uint32Array | number[]} counts
     * @param {number} first_strip
     * @param {Float64Array | number[]} fields
     * @returns {Float32Array}
     */
    function decode_tiff_strip_range(blob, counts, first_strip, fields) {
        const val4 = +first_strip;
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArray8ToWasm0(blob, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(counts, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF64ToWasm0(fields, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.decode_tiff_strip_range(ptr0, len0, ptr1, len1, val4, ptr2, len2);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v5 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v5;
    }
    exports.decode_tiff_strip_range = decode_tiff_strip_range;

    /**
     * The module's memory, which the `*_ptr` getters point into.
     * @returns {any}
     */
    function depth_wasm_memory() {
        const ret = wasm.depth_wasm_memory();
        return ret;
    }
    exports.depth_wasm_memory = depth_wasm_memory;

    /**
     * # Errors
     *
     * A malformed EXR header.
     * @param {Uint8Array} data
     * @returns {ExrZipPlanJs | undefined}
     */
    function exr_zip_plan(data) {
        const ret = wasm.exr_zip_plan(data);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] === 0 ? undefined : ExrZipPlanJs.__wrap(ret[0]);
    }
    exports.exr_zip_plan = exr_zip_plan;

    /**
     * @param {Uint8Array | number[]} data
     * @returns {string}
     */
    function extract_exif_tags(data) {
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
    exports.extract_exif_tags = extract_exif_tags;

    /**
     * @param {Float32Array | number[]} data
     * @param {number} width
     * @param {number} height
     * @param {string} kind
     * @param {string} unit
     * @param {number} scale
     * @param {number} depth_scale
     * @param {number} depth_bias
     * @param {number} fx
     * @param {number} baseline
     * @param {number} disparity_offset
     * @param {boolean} has_clamp_min
     * @param {number} clamp_min
     * @param {boolean} has_clamp_max
     * @param {number} clamp_max
     * @returns {NormalizeDepthResult}
     */
    function normalize_depth_fast(data, width, height, kind, unit, scale, depth_scale, depth_bias, fx, baseline, disparity_offset, has_clamp_min, clamp_min, has_clamp_max, clamp_max) {
        const val4 = +width;
        const val5 = +height;
        const val6 = +scale;
        const val7 = +depth_scale;
        const val8 = +depth_bias;
        const val9 = +fx;
        const val10 = +baseline;
        const val11 = +disparity_offset;
        const val12 = +has_clamp_min;
        const val13 = +clamp_min;
        const val14 = +has_clamp_max;
        const val15 = +clamp_max;
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passStringToWasm0(unit, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.normalize_depth_fast(ptr0, len0, val4, val5, ptr1, len1, ptr2, len2, val6, val7, val8, val9, val10, val11, val12, val13, val14, val15);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return NormalizeDepthResult.__wrap(ret[0]);
    }
    exports.normalize_depth_fast = normalize_depth_fast;

    /**
     * Parse a PFM header exactly as `decode_depth_pfm` does. `header` may be a
     * prefix of the file: the header was wholly inside it if `data_offset` is
     * less than its length.
     *
     * # Errors
     * The header's own errors, as `decode_depth_pfm` reports them.
     * @param {Uint8Array | number[]} header
     * @returns {PfmLayout}
     */
    function pfm_layout(header) {
        const ptr0 = passArray8ToWasm0(header, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.pfm_layout(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PfmLayout.__wrap(ret[0]);
    }
    exports.pfm_layout = pfm_layout;

    /**
     * One horizontal band of an image, projected with the *whole* image's depth
     * range and row offset.
     *
     * Splitting the unprojection across workers is only sound if every band agrees
     * on two things it cannot see from its own rows: the grey ramp's endpoints
     * (which are logarithmic over the full depth range, so a per-band range shows
     * up as banding), and where the band sits in the image (`row_offset`, which
     * the returned pixel coordinates need — the intrinsics are pre-shifted by the
     * caller so the rays themselves are already correct).
     *
     * `depth_min`/`depth_max` come from one pass over the full image; pass
     * non-finite values to fall back to this band's own range.
     * @param {Float32Array | number[]} data
     * @param {number} width
     * @param {number} height
     * @param {number} row_offset
     * @param {number} depth_min
     * @param {number} depth_max
     * @param {string} kind
     * @param {string} camera_model
     * @param {string} convention
     * @param {number} fx
     * @param {number} fy
     * @param {number} cx
     * @param {number} cy
     * @param {Float64Array | number[]} coefficients
     * @returns {DepthProjectResult}
     */
    function project_depth_band(data, width, height, row_offset, depth_min, depth_max, kind, camera_model, convention, fx, fy, cx, cy, coefficients) {
        const val6 = +width;
        const val7 = +height;
        const val8 = +row_offset;
        const val9 = +depth_min;
        const val10 = +depth_max;
        const val11 = +fx;
        const val12 = +fy;
        const val13 = +cx;
        const val14 = +cy;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
        try {
            ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passStringToWasm0(convention, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 8, 8); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.project_depth_band(ptr0, len0, val6, val7, val8, val9, val10, ptr1, len1, ptr2, len2, ptr3, len3, val11, val12, val13, val14, ptr4, len4);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return DepthProjectResult.__wrap(ret[0]);
    }
    exports.project_depth_band = project_depth_band;

    /**
     * @param {Float32Array | number[]} data
     * @param {number} width
     * @param {number} height
     * @param {string} kind
     * @param {string} camera_model
     * @param {string} convention
     * @param {number} fx
     * @param {number} fy
     * @param {number} cx
     * @param {number} cy
     * @param {Float64Array | number[]} coefficients
     * @returns {DepthProjectResult}
     */
    function project_depth_fast(data, width, height, kind, camera_model, convention, fx, fy, cx, cy, coefficients) {
        const val6 = +width;
        const val7 = +height;
        const val8 = +fx;
        const val9 = +fy;
        const val10 = +cx;
        const val11 = +cy;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
        try {
            ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passStringToWasm0(convention, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 8, 8); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.project_depth_fast(ptr0, len0, val6, val7, ptr1, len1, ptr2, len2, ptr3, len3, val8, val9, val10, val11, ptr4, len4);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return DepthProjectResult.__wrap(ret[0]);
    }
    exports.project_depth_fast = project_depth_fast;

    /**
     * @param {Float32Array | number[]} data
     * @param {number} width
     * @param {number} height
     * @param {string} kind
     * @param {string} camera_model
     * @param {string} convention
     * @param {number} fx
     * @param {number} fy
     * @param {number} cx
     * @param {number} cy
     * @param {Float64Array | number[]} coefficients
     * @returns {DepthProjectResult}
     */
    function project_depth_inspection(data, width, height, kind, camera_model, convention, fx, fy, cx, cy, coefficients) {
        const val6 = +width;
        const val7 = +height;
        const val8 = +fx;
        const val9 = +fy;
        const val10 = +cx;
        const val11 = +cy;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
        try {
            ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passStringToWasm0(camera_model, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passStringToWasm0(convention, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF64ToWasm0(coefficients, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 8, 8); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.project_depth_inspection(ptr0, len0, val6, val7, ptr1, len1, ptr2, len2, ptr3, len3, val8, val9, val10, val11, ptr4, len4);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return DepthProjectResult.__wrap(ret[0]);
    }
    exports.project_depth_inspection = project_depth_inspection;

    /**
     * The GDAL_NODATA sentinel of a TIFF's first page, or undefined.
     * @param {Uint8Array | number[]} data
     * @returns {number | undefined}
     */
    function tiff_gdal_nodata(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.tiff_gdal_nodata(ptr0, len0);
        return ret[0] === 0 ? undefined : ret[1];
    }
    exports.tiff_gdal_nodata = tiff_gdal_nodata;

    /**
     * @param {Uint8Array | number[]} data
     * @returns {number}
     */
    function tiff_page_count(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.tiff_page_count(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    exports.tiff_page_count = tiff_page_count;

    /**
     * TIFF depth samples (interleaved f32) to one depth channel. `divisor` brings
     * an integer sample to 8 bits for RGB24 packing (1 for 8-bit, 256 for 16-bit);
     * 0 means the samples are not packable (float or wider than 16 bits), so
     * channel 0 is the depth. Values equal to `nodata` (GDAL_NODATA, NaN for
     * none) become NaN, which projection drops.
     * @param {Float32Array | number[]} data
     * @param {number} width
     * @param {number} height
     * @param {number} channels
     * @param {number} divisor
     * @param {string} rgb_mode
     * @param {number} rgb_scale
     * @param {number} rgb_invalid
     * @param {number} nodata
     * @returns {Float32Array}
     */
    function tiff_samples_depth(data, width, height, channels, divisor, rgb_mode, rgb_scale, rgb_invalid, nodata) {
        const val3 = +width;
        const val4 = +height;
        const val5 = +channels;
        const val6 = +divisor;
        const val7 = +rgb_scale;
        const val8 = +rgb_invalid;
        const val9 = +nodata;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(data, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(rgb_mode, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.tiff_samples_depth(ptr0, len0, val3, val4, val5, val6, ptr1, len1, val7, val8, val9);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v10 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v10;
    }
    exports.tiff_samples_depth = tiff_samples_depth;

    /**
     * @param {Uint8Array | number[]} data
     * @returns {TiffStripPlan | undefined}
     */
    function tiff_strip_plan(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.tiff_strip_plan(ptr0, len0);
        return ret === 0 ? undefined : TiffStripPlan.__wrap(ret);
    }
    exports.tiff_strip_plan = tiff_strip_plan;

    /**
     * A copy of a JPEG or PNG colour image whose Exif orientation no longer
     * turns it, or an empty vector when nothing would turn it.
     *
     * A colour image pairs with a depth map pixel for pixel, and camera models
     * (COLMAP, E57) describe the stored pixels, but the browser applies Exif
     * orientation to JPEG and PNG on every decode path, `createImageBitmap`
     * with `imageOrientation: 'none'` included. A JPEG keeps its Exif with the
     * orientation set to 1; a PNG loses its `eXIf` chunk, whose CRC covers the
     * value.
     * @param {Uint8Array | number[]} bytes
     * @returns {Uint8Array}
     */
    function without_exif_orientation(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.without_exif_orientation(ptr0, len0);
        var v2 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v2;
    }
    exports.without_exif_orientation = without_exif_orientation;
    function __wbg_get_imports() {
        const import0 = {
            __proto__: null,
            __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function(arg0, arg1, arg2) {
                new Uint8Array(arg2.buffer, arg2.byteOffset, arg2.byteLength).set(getArrayU8FromWasm0(arg0, arg1));
            },
            __wbg___wbindgen_memory_17a1178bc3328ea3: function() {
                const ret = wasm.memory;
                return ret;
            },
            __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
                throw new Error(getStringFromWasm0(arg0, arg1));
            },
            __wbg_call_fc92fee6137d452d: function() { return handleError(function (arg0, arg1, arg2, arg3) {
                const ret = arg0.call(arg1, arg2, arg3);
                return ret;
            }, arguments); },
            __wbg_error_757e9472f8410341: function(arg0, arg1) {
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
            __wbg_instanceof_Float32Array_94718abab7dc1d7f: function(arg0) {
                let result;
                try {
                    result = arg0 instanceof Float32Array;
                } catch (_) {
                    result = false;
                }
                const ret = result;
                return ret;
            },
            __wbg_length_186163212ffe79c3: function(arg0) {
                const ret = arg0.length;
                return ret;
            },
            __wbg_length_6e9d2869242cabf3: function(arg0) {
                const ret = arg0.length;
                return ret;
            },
            __wbg_new_bb74001155cb8ca8: function() {
                const ret = new Error();
                return ret;
            },
            __wbg_now_463ac581d2fc7ea3: function() {
                const ret = Date.now();
                return ret;
            },
            __wbg_prototypesetcall_13162965d1fe7aa3: function(arg0, arg1, arg2) {
                Uint8Array.prototype.set.call(getArrayU8FromWasm0(arg0, arg1), arg2);
            },
            __wbg_set_d0e2abd6ed08e04c: function(arg0, arg1, arg2) {
                arg0.set(getArrayF32FromWasm0(arg1, arg2));
            },
            __wbg_stack_575c4e0918581b9c: function(arg0, arg1) {
                const ret = arg1.stack;
                const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                const len1 = WASM_VECTOR_LEN;
                getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
                getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
            },
            __wbg_subarray_58f388a9247ac0bb: function(arg0, arg1, arg2) {
                const ret = arg0.subarray(arg1 >>> 0, arg2 >>> 0);
                return ret;
            },
            __wbg_subarray_7343a34544ab34ea: function(arg0, arg1, arg2) {
                const ret = arg0.subarray(arg1 >>> 0, arg2 >>> 0);
                return ret;
            },
            __wbindgen_generic_0000000000000001: function(arg0) {
                // Cast intrinsic for `F64 -> Externref`.
                const ret = arg0;
                return ret;
            },
            __wbindgen_generic_0000000000000002: function(arg0, arg1) {
                // Cast intrinsic for `Ref(String) -> Externref`.
                const ret = getStringFromWasm0(arg0, arg1);
                return ret;
            },
            __wbindgen_init_externref_table: function() {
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
            "./tiff_wasm_bg.js": import0,
        };
    }

    const ColorRgbaFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_colorrgba_free(ptr, 1));
    const DepthBandSessionFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_depthbandsession_free(ptr, 1));
    const DepthProjectResultFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_depthprojectresult_free(ptr, 1));
    const DepthRasterFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_depthraster_free(ptr, 1));
    const ExrResultFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_exrresult_free(ptr, 1));
    const ExrZipPlanJsFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_exrzipplanjs_free(ptr, 1));
    const NormalizeDepthResultFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_normalizedepthresult_free(ptr, 1));
    const PfmLayoutFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_pfmlayout_free(ptr, 1));
    const PngLowResultFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_pnglowresult_free(ptr, 1));
    const PngResultFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_pngresult_free(ptr, 1));
    const TiffResultFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_tiffresult_free(ptr, 1));
    const TiffStripPlanFinalization = (typeof FinalizationRegistry === 'undefined')
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(ptr => wasm.__wbg_tiffstripplan_free(ptr, 1));

    function addToExternrefTable0(obj) {
        const idx = wasm.__externref_table_alloc();
        wasm.__wbindgen_externrefs.set(idx, obj);
        return idx;
    }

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
        if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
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

    function handleError(f, args) {
        try {
            return f.apply(this, args);
        } catch (e) {
            const idx = addToExternrefTable0(e);
            wasm.__wbindgen_exn_store(idx);
        }
    }

    function isLikeNone(x) {
        return x === undefined || x === null;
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
            getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
            WASM_VECTOR_LEN = buf.length;
            return ptr;
        }

        let len = arg.length;
        let ptr = malloc(len, 1) >>> 0;

        const mem = getUint8ArrayMemory0();

        let offset = 0;

        for (; offset < len; offset++) {
            const code = arg.charCodeAt(offset);
            if (code > 0x7F) break;
            mem[ptr + offset] = code;
        }
        if (offset !== len) {
            if (offset !== 0) {
                arg = arg.slice(offset);
            }
            ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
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
    function decodeText(bytes) {
        return cachedTextDecoder.decode(bytes);
    }

    const cachedTextEncoder = new TextEncoder();

    if (!('encodeInto' in cachedTextEncoder)) {
        cachedTextEncoder.encodeInto = function (arg, view) {
            const buf = cachedTextEncoder.encode(arg);
            view.set(buf);
            return {
                read: arg.length,
                written: buf.length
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
                throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
            }

            if (typeof WebAssembly.instantiateStreaming === 'function') {
                try {
                    return await WebAssembly.instantiateStreaming(module, imports);
                } catch (e) {
                    const validResponse = expectedResponseType(module.type);

                    if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                        console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                    } else { throw e; }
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
                case 'basic': case 'cors': case 'default': return true;
            }
            return false;
        }
    }

    function initSync(module) {
        if (wasm !== undefined) return wasm;


        if (module !== undefined) {
            if (Object.getPrototypeOf(module) === Object.prototype) {
                ({module} = module)
            } else {
                console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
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
            __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
        }
        return __wbg_init_promise;
    }

    async function __wbg_init_once(module_or_path) {

        if (module_or_path !== undefined) {
            if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
                ({module_or_path} = module_or_path)
            } else {
                console.warn('using deprecated parameters for the initialization function; pass a single object instead')
            }
        }

        if (module_or_path === undefined && script_src !== undefined) {
            module_or_path = script_src.replace(/\.js$/, "_bg.wasm");
        }
        const imports = __wbg_get_imports();

        if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
            module_or_path = fetch(module_or_path);
        }

        const { instance, module } = await __wbg_load(await module_or_path, imports);

        return __wbg_finalize_init(instance, module);
    }

    return Object.assign(__wbg_init, { initSync }, exports);
})({ __proto__: null });
