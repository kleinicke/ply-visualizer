/* @ts-self-types="./pointcloud_parser.d.ts" */

/**
 * The nodes a view needs, coarse and near ones first.
 */
class CopcSelection {
    static __wrap(ptr) {
        const obj = Object.create(CopcSelection.prototype);
        obj.__wbg_ptr = ptr;
        CopcSelectionFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        CopcSelectionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_copcselection_free(ptr, 0);
    }
    /**
     * Whether the point budget cut the selection short of the view's detail.
     * @returns {boolean}
     */
    get limited() {
        const ret = wasm.copcselection_limited(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {Uint32Array}
     */
    take_nodes() {
        const ret = wasm.copcselection_take_nodes(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Hierarchy pages to read for this view, as (offset, size) pairs.
     * @returns {Float64Array}
     */
    take_pages() {
        const ret = wasm.copcselection_take_pages(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
}
if (Symbol.dispose) CopcSelection.prototype[Symbol.dispose] = CopcSelection.prototype.free;
exports.CopcSelection = CopcSelection;

/**
 * The octree of one COPC file, as far as its hierarchy pages have been read.
 */
class CopcTree {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        CopcTreeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_copctree_free(ptr, 0);
    }
    /**
     * Add one hierarchy page, read from `offset`.
     *
     * # Errors
     * Fails on entries no octree could hold.
     * @param {number} offset
     * @param {Uint8Array | number[]} bytes
     */
    add_page(offset, bytes) {
        const val2 = +offset;
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.copctree_add_page(this.__wbg_ptr, val2, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * Open a file from its first bytes, up to the point data.
     *
     * # Errors
     * Fails when the file is not COPC, or its header is damaged.
     * @param {Uint8Array | number[]} head
     * @param {number} file_len
     */
    constructor(head, file_len) {
        const val2 = +file_len;
        const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.copctree_new(ptr0, len0, val2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        CopcTreeFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * For each of the loaded `nodes` its level, then its eight children: the
     * child's place in `nodes`, -1 when the file has nothing there, or -2 when
     * it has points that are not loaded.
     * @param {Uint32Array | number[]} nodes
     * @returns {Int32Array}
     */
    node_children(nodes) {
        const ptr0 = passArray32ToWasm0(nodes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.copctree_node_children(this.__wbg_ptr, ptr0, len0);
        var v2 = getArrayI32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v2;
    }
    /**
     * Lower corner and size of each node's cube, four numbers each.
     * @param {Uint32Array | number[]} nodes
     * @returns {Float64Array}
     */
    node_cubes(nodes) {
        const ptr0 = passArray32ToWasm0(nodes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.copctree_node_cubes(this.__wbg_ptr, ptr0, len0);
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * Byte offset, byte size and point count of each of the `nodes`.
     * @param {Uint32Array | number[]} nodes
     * @returns {Float64Array}
     */
    node_ranges(nodes) {
        const ptr0 = passArray32ToWasm0(nodes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.copctree_node_ranges(this.__wbg_ptr, ptr0, len0);
        var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v2;
    }
    /**
     * What the reader needs to know about the file, as JSON (`CopcPlan`).
     *
     * # Errors
     * Never in practice; the plan is plain data.
     * @returns {string}
     */
    plan_json() {
        let deferred2_0;
        let deferred2_1;
        try {
            const ret = wasm.copctree_plan_json(this.__wbg_ptr);
            var ptr1 = ret[0];
            var len1 = ret[1];
            if (ret[3]) {
                ptr1 = 0; len1 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred2_0 = ptr1;
            deferred2_1 = len1;
            return getStringFromWasm0(ptr1, len1);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * The nodes to show from `eye` through the frustum `planes` (six inward
     * planes, four numbers each), both relative to the source origin.
     * `pixels` is how many pixels one unit covers at distance one; detail is
     * refined until points lie `min_gap` pixels apart or `budget` is reached.
     * @param {Float64Array | number[]} eye
     * @param {Float64Array | number[]} planes
     * @param {number} pixels
     * @param {number} min_gap
     * @param {number} budget
     * @returns {CopcSelection}
     */
    select(eye, planes, pixels, min_gap, budget) {
        const val3 = +pixels;
        const val4 = +min_gap;
        const val5 = +budget;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF64ToWasm0(eye, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF64ToWasm0(planes, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 8, 8); }
            throw e;
        }
        const ret = wasm.copctree_select(this.__wbg_ptr, ptr0, len0, ptr1, len1, val3, val4, val5);
        return CopcSelection.__wrap(ret);
    }
    /**
     * Points of the root lie this far apart; each level halves it.
     * @returns {number}
     */
    get spacing() {
        const ret = wasm.copctree_spacing(this.__wbg_ptr);
        return ret;
    }
}
if (Symbol.dispose) CopcTree.prototype[Symbol.dispose] = CopcTree.prototype.free;
exports.CopcTree = CopcTree;

/**
 * An embedded E57 JPEG/PNG representation and its optional PNG validity mask.
 * Encoded bytes are kept encoded across the WASM boundary so callers can
 * decode one image at a time instead of retaining every full-resolution RGB
 * buffer.
 */
class E57ImageResult {
    static __wrap(ptr) {
        const obj = Object.create(E57ImageResult.prototype);
        obj.__wbg_ptr = ptr;
        E57ImageResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        E57ImageResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_e57imageresult_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    get metadata_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.e57imageresult_metadata_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {Uint8Array}
     */
    take_data() {
        const ret = wasm.e57imageresult_take_data(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_mask() {
        const ret = wasm.e57imageresult_take_mask(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
}
if (Symbol.dispose) E57ImageResult.prototype[Symbol.dispose] = E57ImageResult.prototype.free;
exports.E57ImageResult = E57ImageResult;

/**
 * One scan decoded on its own, with the errors it produced.
 */
class E57ScanJobResult {
    static __wrap(ptr) {
        const obj = Object.create(E57ScanJobResult.prototype);
        obj.__wbg_ptr = ptr;
        E57ScanJobResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        E57ScanJobResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_e57scanjobresult_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    get errors_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.e57scanjobresult_errors_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * The decoded scan; `undefined` when the scan could not be decoded.
     * @returns {LidarScanResult | undefined}
     */
    take_scan() {
        const ret = wasm.e57scanjobresult_take_scan(this.__wbg_ptr);
        return ret === 0 ? undefined : LidarScanResult.__wrap(ret);
    }
}
if (Symbol.dispose) E57ScanJobResult.prototype[Symbol.dispose] = E57ScanJobResult.prototype.free;
exports.E57ScanJobResult = E57ScanJobResult;

/**
 * A triangle mesh, ready for a `BufferGeometry`.
 */
class IsosurfaceMesh {
    static __wrap(ptr) {
        const obj = Object.create(IsosurfaceMesh.prototype);
        obj.__wbg_ptr = ptr;
        IsosurfaceMeshFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        IsosurfaceMeshFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_isosurfacemesh_free(ptr, 0);
    }
    /**
     * The decimation actually used, so callers can report what they rendered.
     * @returns {Uint32Array}
     */
    get step() {
        const ret = wasm.isosurfacemesh_step(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_gradient_magnitudes() {
        const ret = wasm.isosurfacemesh_take_gradient_magnitudes(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_indices() {
        const ret = wasm.isosurfacemesh_take_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_normals() {
        const ret = wasm.isosurfacemesh_take_normals(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.isosurfacemesh_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get triangle_count() {
        const ret = wasm.isosurfacemesh_triangle_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.isosurfacemesh_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) IsosurfaceMesh.prototype[Symbol.dispose] = IsosurfaceMesh.prototype.free;
exports.IsosurfaceMesh = IsosurfaceMesh;

/**
 * One range of a LAS/LAZ file, decoded. Colours stay 16-bit: whether they
 * are 8-bit-in-16-bit is a decision over the whole file (see
 * [`las_colors_are_16_bit`]).
 */
class LasRangeResult {
    static __wrap(ptr) {
        const obj = Object.create(LasRangeResult.prototype);
        obj.__wbg_ptr = ptr;
        LasRangeResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        LasRangeResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_lasrangeresult_free(ptr, 0);
    }
    /**
     * @returns {Float32Array}
     */
    bounds() {
        const ret = wasm.lasrangeresult_bounds(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get color_channels_above_byte() {
        const ret = wasm.lasrangeresult_color_channels_above_byte(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The names of the file's Extra Bytes dimensions, as a JSON array.
     * @returns {string}
     */
    get extra_field_names_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.lasrangeresult_extra_field_names_json(this.__wbg_ptr);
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
    get max_color() {
        const ret = wasm.lasrangeresult_max_color(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {Uint8Array}
     */
    take_classification() {
        const ret = wasm.lasrangeresult_take_classification(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The colours read as true 16-bit values, as bytes.
     * @returns {Uint8Array}
     */
    take_colors_high() {
        const ret = wasm.lasrangeresult_take_colors_high(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The colours read as 8-bit values in 16-bit fields. Empty when this
     * range alone settles that the file's colours are 16-bit.
     * @returns {Uint8Array}
     */
    take_colors_low() {
        const ret = wasm.lasrangeresult_take_colors_low(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * The values of Extra Bytes dimension `index`; empty once taken.
     * @param {number} index
     * @returns {Float32Array}
     */
    take_extra_field(index) {
        const ret = wasm.lasrangeresult_take_extra_field(this.__wbg_ptr, index);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_gps_time() {
        const ret = wasm.lasrangeresult_take_gps_time(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint16Array}
     */
    take_intensity() {
        const ret = wasm.lasrangeresult_take_intensity(this.__wbg_ptr);
        var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_number_of_returns() {
        const ret = wasm.lasrangeresult_take_number_of_returns(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint16Array}
     */
    take_point_source_id() {
        const ret = wasm.lasrangeresult_take_point_source_id(this.__wbg_ptr);
        var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.lasrangeresult_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_return_number() {
        const ret = wasm.lasrangeresult_take_return_number(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_scan_angle() {
        const ret = wasm.lasrangeresult_take_scan_angle(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_user_data() {
        const ret = wasm.lasrangeresult_take_user_data(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
}
if (Symbol.dispose) LasRangeResult.prototype[Symbol.dispose] = LasRangeResult.prototype.free;
exports.LasRangeResult = LasRangeResult;

class LidarCollectionResult {
    static __wrap(ptr) {
        const obj = Object.create(LidarCollectionResult.prototype);
        obj.__wbg_ptr = ptr;
        LidarCollectionResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        LidarCollectionResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_lidarcollectionresult_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    get errors_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.lidarcollectionresult_errors_json(this.__wbg_ptr);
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
    get image_count() {
        const ret = wasm.lidarcollectionresult_image_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get scan_count() {
        const ret = wasm.lidarcollectionresult_scan_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} index
     * @returns {E57ImageResult}
     */
    take_image(index) {
        const ret = wasm.lidarcollectionresult_take_image(this.__wbg_ptr, index);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return E57ImageResult.__wrap(ret[0]);
    }
    /**
     * @param {number} index
     * @returns {LidarScanResult}
     */
    take_scan(index) {
        const ret = wasm.lidarcollectionresult_take_scan(this.__wbg_ptr, index);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return LidarScanResult.__wrap(ret[0]);
    }
}
if (Symbol.dispose) LidarCollectionResult.prototype[Symbol.dispose] = LidarCollectionResult.prototype.free;
exports.LidarCollectionResult = LidarCollectionResult;

/**
 * A single decoded LAS/LAZ cloud or E57 scan. Buffers are moved to JS with
 * `take_*`, avoiding an additional Rust-side clone at the WASM boundary.
 */
class LidarScanResult {
    static __wrap(ptr) {
        const obj = Object.create(LidarScanResult.prototype);
        obj.__wbg_ptr = ptr;
        LidarScanResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        LidarScanResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_lidarscanresult_free(ptr, 0);
    }
    /**
     * @returns {Float32Array}
     */
    bbox() {
        const ret = wasm.lidarscanresult_bbox(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The names of the file's Extra Bytes dimensions, as a JSON array.
     * @returns {string}
     */
    get extra_field_names_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.lidarscanresult_extra_field_names_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {boolean}
     */
    get has_colors() {
        const ret = wasm.lidarscanresult_has_colors(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    get metadata_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.lidarscanresult_metadata_json(this.__wbg_ptr);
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
    get name() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.lidarscanresult_name(this.__wbg_ptr);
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
    get source_count() {
        const ret = wasm.lidarscanresult_source_count(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {Float64Array}
     */
    source_origin() {
        const ret = wasm.lidarscanresult_source_origin(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_classification() {
        const ret = wasm.lidarscanresult_take_classification(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.lidarscanresult_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_column_index() {
        const ret = wasm.lidarscanresult_take_column_index(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * The values of Extra Bytes dimension `index`; empty once taken.
     * @param {number} index
     * @returns {Float32Array}
     */
    take_extra_field(index) {
        const ret = wasm.lidarscanresult_take_extra_field(this.__wbg_ptr, index);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_gps_time() {
        const ret = wasm.lidarscanresult_take_gps_time(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.lidarscanresult_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_number_of_returns() {
        const ret = wasm.lidarscanresult_take_number_of_returns(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_point_source_id() {
        const ret = wasm.lidarscanresult_take_point_source_id(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.lidarscanresult_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_return_number() {
        const ret = wasm.lidarscanresult_take_return_number(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_row_index() {
        const ret = wasm.lidarscanresult_take_row_index(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_scan_angle() {
        const ret = wasm.lidarscanresult_take_scan_angle(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_user_data() {
        const ret = wasm.lidarscanresult_take_user_data(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.lidarscanresult_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) LidarScanResult.prototype[Symbol.dispose] = LidarScanResult.prototype.free;
exports.LidarScanResult = LidarScanResult;

class MeshCheck {
    static __wrap(ptr) {
        const obj = Object.create(MeshCheck.prototype);
        obj.__wbg_ptr = ptr;
        MeshCheckFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        MeshCheckFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_meshcheck_free(ptr, 0);
    }
    /**
     * @returns {boolean}
     */
    get closed() {
        const ret = wasm.__wbg_get_meshcheck_closed(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Triangles with two equal corners, or a corner that is not a number; they are left out.
     * @returns {number}
     */
    get degenerate_triangles() {
        const ret = wasm.__wbg_get_meshcheck_degenerate_triangles(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Edges whose two triangles face opposite sides.
     * @returns {number}
     */
    get flipped_edges() {
        const ret = wasm.__wbg_get_meshcheck_flipped_edges(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Edges with a triangle on one side only.
     * @returns {number}
     */
    get open_edges() {
        const ret = wasm.__wbg_get_meshcheck_open_edges(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Edges shared by three or more triangles.
     * @returns {number}
     */
    get shared_edges() {
        const ret = wasm.__wbg_get_meshcheck_shared_edges(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Negative when the triangles face inwards; meaningful only for a closed mesh.
     * @returns {number}
     */
    get signed_volume() {
        const ret = wasm.__wbg_get_meshcheck_signed_volume(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {number}
     */
    get surface_area() {
        const ret = wasm.__wbg_get_meshcheck_surface_area(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {boolean} arg0
     */
    set closed(arg0) {
        wasm.__wbg_set_meshcheck_closed(this.__wbg_ptr, arg0);
    }
    /**
     * Triangles with two equal corners, or a corner that is not a number; they are left out.
     * @param {number} arg0
     */
    set degenerate_triangles(arg0) {
        wasm.__wbg_set_meshcheck_degenerate_triangles(this.__wbg_ptr, arg0);
    }
    /**
     * Edges whose two triangles face opposite sides.
     * @param {number} arg0
     */
    set flipped_edges(arg0) {
        wasm.__wbg_set_meshcheck_flipped_edges(this.__wbg_ptr, arg0);
    }
    /**
     * Edges with a triangle on one side only.
     * @param {number} arg0
     */
    set open_edges(arg0) {
        wasm.__wbg_set_meshcheck_open_edges(this.__wbg_ptr, arg0);
    }
    /**
     * Edges shared by three or more triangles.
     * @param {number} arg0
     */
    set shared_edges(arg0) {
        wasm.__wbg_set_meshcheck_shared_edges(this.__wbg_ptr, arg0);
    }
    /**
     * Negative when the triangles face inwards; meaningful only for a closed mesh.
     * @param {number} arg0
     */
    set signed_volume(arg0) {
        wasm.__wbg_set_meshcheck_signed_volume(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set surface_area(arg0) {
        wasm.__wbg_set_meshcheck_surface_area(this.__wbg_ptr, arg0);
    }
}
if (Symbol.dispose) MeshCheck.prototype[Symbol.dispose] = MeshCheck.prototype.free;
exports.MeshCheck = MeshCheck;

/**
 * A parsed triangle mesh. Buffers are moved out with the `take_*` methods.
 */
class MeshResult {
    static __wrap(ptr) {
        const obj = Object.create(MeshResult.prototype);
        obj.__wbg_ptr = ptr;
        MeshResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        MeshResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_meshresult_free(ptr, 0);
    }
    /**
     * @returns {boolean}
     */
    get has_colors() {
        const ret = wasm.meshresult_has_colors(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_normals() {
        const ret = wasm.meshresult_has_normals(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    get metadata_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.meshresult_metadata_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.meshresult_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_indices() {
        const ret = wasm.meshresult_take_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_normals() {
        const ret = wasm.meshresult_take_normals(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Vertices to draw as points beside the triangles.
     * @returns {Uint32Array}
     */
    take_point_indices() {
        const ret = wasm.meshresult_take_point_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.meshresult_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get triangle_count() {
        const ret = wasm.meshresult_triangle_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.meshresult_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) MeshResult.prototype[Symbol.dispose] = MeshResult.prototype.free;
exports.MeshResult = MeshResult;

/**
 * One array, decoded to f32.
 */
class NpyArrayResult {
    static __wrap(ptr) {
        const obj = Object.create(NpyArrayResult.prototype);
        obj.__wbg_ptr = ptr;
        NpyArrayResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        NpyArrayResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_npyarrayresult_free(ptr, 0);
    }
    /**
     * The NumPy descr string, e.g. `<f4`.
     * @returns {string}
     */
    get dtype() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.npyarrayresult_dtype(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Empty for a plain `.npy`; the archive key for a member of an `.npz`.
     * @returns {string}
     */
    get name() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.npyarrayresult_name(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {Uint32Array}
     */
    get shape() {
        const ret = wasm.npyarrayresult_shape(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * RGB bytes per point; empty unless a record array has colour fields.
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.npyarrayresult_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * Intensity per point; empty unless a record array has that field.
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.npyarrayresult_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_values() {
        const ret = wasm.npyarrayresult_take_values(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) NpyArrayResult.prototype[Symbol.dispose] = NpyArrayResult.prototype.free;
exports.NpyArrayResult = NpyArrayResult;

/**
 * A NumPy image as 8-bit RGBA, for colouring a depth file.
 */
class NpyColorRgba {
    static __wrap(ptr) {
        const obj = Object.create(NpyColorRgba.prototype);
        obj.__wbg_ptr = ptr;
        NpyColorRgbaFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        NpyColorRgbaFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_npycolorrgba_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get height() {
        const ret = wasm.__wbg_get_npycolorrgba_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get width() {
        const ret = wasm.__wbg_get_npycolorrgba_width(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * One-shot move of the RGBA bytes (width * height * 4).
     * @returns {Uint8Array}
     */
    take_rgba() {
        const ret = wasm.npycolorrgba_take_rgba(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @param {number} arg0
     */
    set height(arg0) {
        wasm.__wbg_set_npycolorrgba_height(this.__wbg_ptr, arg0);
    }
    /**
     * @param {number} arg0
     */
    set width(arg0) {
        wasm.__wbg_set_npycolorrgba_width(this.__wbg_ptr, arg0);
    }
}
if (Symbol.dispose) NpyColorRgba.prototype[Symbol.dispose] = NpyColorRgba.prototype.free;
exports.NpyColorRgba = NpyColorRgba;

/**
 * Columns of an `(N, 4)` or `(N, 6)` point array beyond x, y and z.
 */
class NpyPointColumns {
    static __wrap(ptr) {
        const obj = Object.create(NpyPointColumns.prototype);
        obj.__wbg_ptr = ptr;
        NpyPointColumnsFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        NpyPointColumnsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_npypointcolumns_free(ptr, 0);
    }
    /**
     * RGB bytes per point; empty for four columns.
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.npypointcolumns_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * Intensity per point; empty for six columns.
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.npypointcolumns_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.npypointcolumns_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) NpyPointColumns.prototype[Symbol.dispose] = NpyPointColumns.prototype.free;
exports.NpyPointColumns = NpyPointColumns;

/**
 * A decoded volume, handed to JS as f32 samples plus its header facts.
 */
class NrrdVolume {
    static __wrap(ptr) {
        const obj = Object.create(NrrdVolume.prototype);
        obj.__wbg_ptr = ptr;
        NrrdVolumeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        NrrdVolumeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_nrrdvolume_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get channels() {
        const ret = wasm.nrrdvolume_channels(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    get ijk_to_world() {
        const ret = wasm.nrrdvolume_ijk_to_world(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * Header facts as JSON: every field, plus the units and range the viewer
     * reads back out of them.
     * @returns {string}
     */
    get metadata_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.nrrdvolume_metadata_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {Uint32Array}
     */
    get sizes() {
        const ret = wasm.nrrdvolume_sizes(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_samples() {
        const ret = wasm.nrrdvolume_take_samples(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) NrrdVolume.prototype[Symbol.dispose] = NrrdVolume.prototype.free;
exports.NrrdVolume = NrrdVolume;

/**
 * A parsed OBJ. Buffers are moved out with the `take_*` methods.
 */
class ObjResult {
    static __wrap(ptr) {
        const obj = Object.create(ObjResult.prototype);
        obj.__wbg_ptr = ptr;
        ObjResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ObjResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_objresult_free(ptr, 0);
    }
    /**
     * @returns {string}
     */
    get current_material() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.objresult_current_material(this.__wbg_ptr);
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
    get face_count() {
        const ret = wasm.objresult_face_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Whether any vertex carried a colour.
     * @returns {boolean}
     */
    get has_colors() {
        const ret = wasm.objresult_has_colors(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    get material_file() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.objresult_material_file(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {string[]}
     */
    get material_names() {
        const ret = wasm.objresult_material_names(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get normal_count() {
        const ret = wasm.objresult_normal_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * 8-bit RGB per vertex: 0-1 colours are scaled, 0-255 colours kept.
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.objresult_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_face_materials() {
        const ret = wasm.objresult_take_face_materials(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_face_sizes() {
        const ret = wasm.objresult_take_face_sizes(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_indices() {
        const ret = wasm.objresult_take_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_line_indices() {
        const ret = wasm.objresult_take_line_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_line_materials() {
        const ret = wasm.objresult_take_line_materials(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_normals() {
        const ret = wasm.objresult_take_normals(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_point_indices() {
        const ret = wasm.objresult_take_point_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_point_materials() {
        const ret = wasm.objresult_take_point_materials(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.objresult_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get texcoord_count() {
        const ret = wasm.objresult_texcoord_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.objresult_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) ObjResult.prototype[Symbol.dispose] = ObjResult.prototype.free;
exports.ObjResult = ObjResult;

/**
 * An OBJ fed in pieces: the same result as [`parse_obj`] without the whole
 * file in wasm memory, which never shrinks. Only a line split across two
 * pieces is copied.
 */
class ObjStream {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ObjStreamFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_objstream_free(ptr, 0);
    }
    /**
     * The parsed file.
     *
     * # Errors
     * As [`parse_obj`], for the file's last line.
     * @returns {ObjResult}
     */
    finish() {
        const ptr = this.__destroy_into_raw();
        const ret = wasm.objstream_finish(ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ObjResult.__wrap(ret[0]);
    }
    /**
     * A stream for a file of `total_len` bytes (sizes the first allocation).
     * @param {number} total_len
     */
    constructor(total_len) {
        const ret = wasm.objstream_new(total_len);
        this.__wbg_ptr = ret;
        ObjStreamFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * The next bytes of the file.
     *
     * # Errors
     * As [`parse_obj`], at the line that fails.
     * @param {Uint8Array | number[]} bytes
     */
    push(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.objstream_push(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
}
if (Symbol.dispose) ObjStream.prototype[Symbol.dispose] = ObjStream.prototype.free;
exports.ObjStream = ObjStream;

/**
 * The ranges of a text OFF joined, in file order, into the [`parse_off`]
 * mesh. Made by [`off_merge`].
 */
class OffMerge {
    static __wrap(ptr) {
        const obj = Object.create(OffMerge.prototype);
        obj.__wbg_ptr = ptr;
        OffMergeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        OffMergeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_offmerge_free(ptr, 0);
    }
    /**
     * The next range's buffers, as [`OffPart`] gave them.
     *
     * # Errors
     * When `comments_json` is not a JSON list of strings.
     * @param {Float32Array | number[]} positions
     * @param {Float32Array | number[]} normals
     * @param {Float64Array | number[]} color_tokens
     * @param {Uint32Array | number[]} indices
     * @param {Float64Array | number[]} triangle_colors
     * @param {number} flags
     * @param {string} comments_json
     */
    add_part(positions, normals, color_tokens, indices, triangle_colors, flags, comments_json) {
        const val7 = +flags;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(normals, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF64ToWasm0(color_tokens, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(indices, wasm.__wbindgen_malloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF64ToWasm0(triangle_colors, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passStringToWasm0(comments_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len5 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 1, 1); }
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 8, 8); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.offmerge_add_part(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, val7, ptr5, len5);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The joined mesh.
     *
     * # Errors
     * As [`parse_off`].
     * @returns {MeshResult}
     */
    finish() {
        const ptr = this.__destroy_into_raw();
        const ret = wasm.offmerge_finish(ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return MeshResult.__wrap(ret[0]);
    }
}
if (Symbol.dispose) OffMerge.prototype[Symbol.dispose] = OffMerge.prototype.free;
exports.OffMerge = OffMerge;

/**
 * One range of a text OFF ([`off_parse_range`]), for [`OffMerge`]. Vertex
 * and face colours are kept as written, since their scale is decided over
 * the whole file.
 */
class OffPart {
    static __wrap(ptr) {
        const obj = Object.create(OffPart.prototype);
        obj.__wbg_ptr = ptr;
        OffPartFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        OffPartFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_offpart_free(ptr, 0);
    }
    /**
     * Comments the range read (only rows near the header keep them), as JSON.
     * @returns {string}
     */
    get comments_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.offpart_comments_json(this.__wbg_ptr);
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
    get flags() {
        const ret = wasm.offpart_flags(this.__wbg_ptr);
        return ret;
    }
    /**
     * @returns {Float64Array}
     */
    take_color_tokens() {
        const ret = wasm.offpart_take_color_tokens(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_indices() {
        const ret = wasm.offpart_take_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_normals() {
        const ret = wasm.offpart_take_normals(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.offpart_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float64Array}
     */
    take_triangle_colors() {
        const ret = wasm.offpart_take_triangle_colors(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
}
if (Symbol.dispose) OffPart.prototype[Symbol.dispose] = OffPart.prototype.free;
exports.OffPart = OffPart;

/**
 * A text OFF pushed in pieces: the same mesh as [`parse_off`] without a copy
 * of the whole file in WebAssembly memory. Made by [`off_stream`].
 */
class OffStream {
    static __wrap(ptr) {
        const obj = Object.create(OffStream.prototype);
        obj.__wbg_ptr = ptr;
        OffStreamFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        OffStreamFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_offstream_free(ptr, 0);
    }
    /**
     * The parsed mesh.
     *
     * # Errors
     * As [`parse_off`].
     * @returns {MeshResult}
     */
    finish() {
        const ptr = this.__destroy_into_raw();
        const ret = wasm.offstream_finish(ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return MeshResult.__wrap(ret[0]);
    }
    /**
     * The next bytes of the file.
     *
     * # Errors
     * As [`parse_off`], at the line that fails.
     * @param {Uint8Array | number[]} bytes
     */
    push(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.offstream_push(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
}
if (Symbol.dispose) OffStream.prototype[Symbol.dispose] = OffStream.prototype.free;
exports.OffStream = OffStream;

/**
 * Parsed PLY, handed to JS. Large buffers move out with the `take_*` methods.
 */
class PlyResult {
    static __wrap(ptr) {
        const obj = Object.create(PlyResult.prototype);
        obj.__wbg_ptr = ptr;
        PlyResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PlyResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_plyresult_free(ptr, 0);
    }
    /**
     * [min_x, min_y, min_z, max_x, max_y, max_z]
     * @returns {Float32Array}
     */
    bbox() {
        const ret = wasm.plyresult_bbox(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get face_count() {
        const ret = wasm.plyresult_face_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    get has_colors() {
        const ret = wasm.plyresult_has_colors(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_intensity() {
        const ret = wasm.plyresult_has_intensity(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_normals() {
        const ret = wasm.plyresult_has_normals(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get is_gaussian_splat() {
        const ret = wasm.plyresult_is_gaussian_splat(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Header facts as JSON: format, version and comments.
     * @returns {string}
     */
    get metadata_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.plyresult_metadata_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Scalar-field names, in the order `take_scalar_at` expects.
     * @returns {string[]}
     */
    get scalar_field_names() {
        const ret = wasm.plyresult_scalar_field_names(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.plyresult_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_face_indices() {
        const ret = wasm.plyresult_take_face_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Vertices per face, parallel to the runs in `take_face_indices`.
     * @returns {Uint32Array}
     */
    take_face_sizes() {
        const ret = wasm.plyresult_take_face_sizes(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.plyresult_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_normals() {
        const ret = wasm.plyresult_take_normals(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.plyresult_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_sample_indices() {
        const ret = wasm.plyresult_take_sample_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @param {number} index
     * @returns {Float32Array}
     */
    take_scalar_at(index) {
        const ret = wasm.plyresult_take_scalar_at(this.__wbg_ptr, index);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.plyresult_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) PlyResult.prototype[Symbol.dispose] = PlyResult.prototype.free;
exports.PlyResult = PlyResult;

/**
 * A reader accepts the header once and then arbitrary consecutive body slices.
 * It keeps one partial record, selected attributes and original vertex numbers.
 */
class PlySampleReader {
    static __wrap(ptr) {
        const obj = Object.create(PlySampleReader.prototype);
        obj.__wbg_ptr = ptr;
        PlySampleReaderFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PlySampleReaderFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_plysamplereader_free(ptr, 0);
    }
    /**
     * @returns {PlyResult}
     */
    finish() {
        const ptr = this.__destroy_into_raw();
        const ret = wasm.plysamplereader_finish(ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PlyResult.__wrap(ret[0]);
    }
    /**
     * Minimum retained attributes and vertex buffers, excluding sample IDs,
     * decoder scratch, transfer buffers, renderer and driver overhead.
     * @returns {number}
     */
    get minimum_bytes_per_point() {
        const ret = wasm.plysamplereader_minimum_bytes_per_point(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Pass a maximum of zero for a header-only query.
     * @param {Uint8Array | number[]} header
     * @param {number} maximum
     * @returns {PlySampleReader}
     */
    static open(header, maximum) {
        const val2 = +maximum;
        const ptr0 = passArray8ToWasm0(header, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.plysamplereader_open(ptr0, len0, val2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PlySampleReader.__wrap(ret[0]);
    }
    /**
     * @param {Uint8Array | number[]} data
     */
    push(data) {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.plysamplereader_push(this.__wbg_ptr, ptr0, len0);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * @returns {number}
     */
    get record_bytes() {
        const ret = wasm.plysamplereader_record_bytes(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.plysamplereader_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) PlySampleReader.prototype[Symbol.dispose] = PlySampleReader.prototype.free;
exports.PlySampleReader = PlySampleReader;

/**
 * A binary point cloud decoded while it is still arriving.
 *
 * `parse_ply_at` needs the whole file in wasm memory before it starts, so a
 * 341 MB cloud sat in the heap next to its own decoded arrays - about twice
 * the file - and wasm memory never shrinks, so the page kept that high-water
 * mark for its whole life. On a machine already in swap that was the
 * difference between four and nineteen seconds. This takes the vertex records
 * a chunk at a time, as the fetch delivers them, into a scratch buffer, and
 * decodes them with the same loops into chunk-sized outputs that the caller
 * copies straight into the final arrays. The decode then overlaps the
 * transfer, and the heap stays a few megabytes.
 *
 * Only fixed-stride binary vertex records with no faces qualify; anything
 * else (ASCII, meshes, list properties) returns `None` from `open` and goes
 * through `parse_ply_at`.
 */
class PlyVertexStream {
    static __wrap(ptr) {
        const obj = Object.create(PlyVertexStream.prototype);
        obj.__wbg_ptr = ptr;
        PlyVertexStreamFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PlyVertexStreamFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_plyvertexstream_free(ptr, 0);
    }
    /**
     * The alternative colours for the last chunk, until some sample exceeds
     * the default range. A null pointer means we have switched permanently.
     * The caller can then discard the old scale for earlier chunks as well.
     * @returns {number}
     */
    alternate_colors_ptr() {
        const ret = wasm.plyvertexstream_alternate_colors_ptr(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * [min_x, min_y, min_z, max_x, max_y, max_z] over everything decoded.
     * @returns {Float32Array}
     */
    bbox() {
        const ret = wasm.plyvertexstream_bbox(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * Records the scratch buffer holds; feed at most this many per `decode`.
     * @returns {number}
     */
    get chunk_records() {
        const ret = wasm.plyvertexstream_chunk_records(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    colors_ptr() {
        const ret = wasm.plyvertexstream_colors_ptr(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get data_start() {
        const ret = wasm.plyvertexstream_data_start(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Decode the first `records` records of the scratch buffer; returns how
     * many were decoded (never more than the header declared). The outputs
     * are then readable at the `*_ptr` addresses, `records` vertices long.
     * @param {number} records
     * @returns {number}
     */
    decode(records) {
        const ret = wasm.plyvertexstream_decode(this.__wbg_ptr, records);
        return ret >>> 0;
    }
    /**
     * Vertices decoded so far.
     * @returns {number}
     */
    get decoded() {
        const ret = wasm.plyvertexstream_decoded(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The first vertex (1-based) with a non-finite coordinate, or 0.
     * @returns {number}
     */
    get first_non_finite() {
        const ret = wasm.plyvertexstream_first_non_finite(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    get has_color_scale() {
        const ret = wasm.plyvertexstream_has_color_scale(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_colors() {
        const ret = wasm.plyvertexstream_has_colors(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_intensity() {
        const ret = wasm.plyvertexstream_has_intensity(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_normals() {
        const ret = wasm.plyvertexstream_has_normals(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Where the caller writes the next records: room for `chunk_records`.
     * Valid until the next call into the module.
     * @returns {number}
     */
    input_ptr() {
        const ret = wasm.plyvertexstream_input_ptr(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    intensity_ptr() {
        const ret = wasm.plyvertexstream_intensity_ptr(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    get is_gaussian_splat() {
        const ret = wasm.plyvertexstream_is_gaussian_splat(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    get metadata_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.plyvertexstream_metadata_json(this.__wbg_ptr);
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
    normals_ptr() {
        const ret = wasm.plyvertexstream_normals_ptr(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * `head` is the start of the file, through `end_header`. Undefined when
     * the file cannot be streamed (see the type).
     * @param {Uint8Array | number[]} head
     * @returns {PlyVertexStream | undefined}
     */
    static open(head) {
        const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.plyvertexstream_open(ptr0, len0);
        return ret === 0 ? undefined : PlyVertexStream.__wrap(ret);
    }
    /**
     * When a later record can affect the colour scale, a caller must keep
     * both encodings until the scale is decided across all its streams.
     * @param {Uint8Array | number[]} head
     * @returns {PlyVertexStream | undefined}
     */
    static open_with_color_scale(head) {
        const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.plyvertexstream_open_with_color_scale(ptr0, len0);
        return ret === 0 ? undefined : PlyVertexStream.__wrap(ret);
    }
    /**
     * @returns {number}
     */
    positions_ptr() {
        const ret = wasm.plyvertexstream_positions_ptr(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {string[]}
     */
    get scalar_field_names() {
        const ret = wasm.plyvertexstream_scalar_field_names(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @param {number} index
     * @returns {number}
     */
    scalar_ptr(index) {
        const ret = wasm.plyvertexstream_scalar_ptr(this.__wbg_ptr, index);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get stride() {
        const ret = wasm.plyvertexstream_stride(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.plyvertexstream_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) PlyVertexStream.prototype[Symbol.dispose] = PlyVertexStream.prototype.free;
exports.PlyVertexStream = PlyVertexStream;

/**
 * Parsed point cloud, returned to JS. Large buffers are moved out with the
 * `take_*` methods (no clone) the way wasm-bindgen marshals `Vec<T>`.
 */
class PointCloudResult {
    static __wrap(ptr) {
        const obj = Object.create(PointCloudResult.prototype);
        obj.__wbg_ptr = ptr;
        PointCloudResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PointCloudResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_pointcloudresult_free(ptr, 0);
    }
    /**
     * [min_x, min_y, min_z, max_x, max_y, max_z]
     * @returns {Float32Array}
     */
    bbox() {
        const ret = wasm.pointcloudresult_bbox(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {boolean}
     */
    get has_colors() {
        const ret = wasm.pointcloudresult_has_colors(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_intensity() {
        const ret = wasm.pointcloudresult_has_intensity(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    get has_normals() {
        const ret = wasm.pointcloudresult_has_normals(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    get metadata_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.pointcloudresult_metadata_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {boolean}
     */
    get ply_byte_colors() {
        const ret = wasm.pointcloudresult_ply_byte_colors(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string[]}
     */
    get scalar_field_names() {
        const ret = wasm.pointcloudresult_scalar_field_names(this.__wbg_ptr);
        var v1 = getArrayJsValueFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get skipped_rows() {
        const ret = wasm.pointcloudresult_skipped_rows(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get source_count() {
        const ret = wasm.pointcloudresult_source_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    get source_rows_identity() {
        const ret = wasm.pointcloudresult_source_rows_identity(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.pointcloudresult_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.pointcloudresult_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_normals() {
        const ret = wasm.pointcloudresult_take_normals(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.pointcloudresult_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @param {number} index
     * @returns {Float32Array}
     */
    take_scalar_at(index) {
        const ret = wasm.pointcloudresult_take_scalar_at(this.__wbg_ptr, index);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_source_indices() {
        const ret = wasm.pointcloudresult_take_source_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.pointcloudresult_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) PointCloudResult.prototype[Symbol.dispose] = PointCloudResult.prototype.free;
exports.PointCloudResult = PointCloudResult;

/**
 * Column-major 4x4 pose plus a JSON stats blob, for every stage.
 */
class RegistrationResult {
    static __wrap(ptr) {
        const obj = Object.create(RegistrationResult.prototype);
        obj.__wbg_ptr = ptr;
        RegistrationResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        RegistrationResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_registrationresult_free(ptr, 0);
    }
    /**
     * @returns {Float64Array}
     */
    get matrix() {
        const ret = wasm.registrationresult_matrix(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {string}
     */
    get stats() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.registrationresult_stats(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
}
if (Symbol.dispose) RegistrationResult.prototype[Symbol.dispose] = RegistrationResult.prototype.free;
exports.RegistrationResult = RegistrationResult;

/**
 * Joins the parts of a binary STL welded by [`stl_part_stream`], in file
 * order, into exactly the mesh [`parse_stl`] makes of the whole file, once
 * [`StlVertexRange`] has found their repeated vertices: `firsts` gives each
 * vertex of the parts, in flat order, 0 when it is new or the flat number
 * plus one of the vertex it repeats. No key is hashed here.
 *
 * Welding a part numbers its vertices in first-seen order, and keeps the
 * actual coordinates, normal and colour of each vertex's first corner in
 * the part. The whole file's vertices are first seen in the first part that
 * has them, in that part's order, so re-welding each part's vertex list in
 * turn - as if each vertex were a corner - reproduces the whole file's
 * vertex list, and the vertex each one welds to is its part's
 * local-to-global renumbering.
 *
 * Colours: the sequential welder greys the vertices before its first
 * coloured facet and every vertex an uncoloured facet introduces. A
 * coloured part already holds that grey for such vertices, and an
 * uncoloured part's vertices weld uncoloured, so they turn grey in the same
 * places.
 *
 * Colour splits (see [`stl_split_key`]): a coloured part holds one vertex
 * per colour at a shared corner, all with one weld key, so the hash ranges
 * answer each of them with the corner's first vertex in the file. Where
 * that vertex's colour differs, the part's vertex becomes the merged
 * vertex's copy of its colour, the first time that colour is seen there -
 * the split the sequential welder makes at the same corner.
 */
class StlFirstsMerge {
    static __wrap(ptr) {
        const obj = Object.create(StlFirstsMerge.prototype);
        obj.__wbg_ptr = ptr;
        StlFirstsMergeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StlFirstsMergeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stlfirstsmerge_free(ptr, 0);
    }
    /**
     * The next part's welded buffers and its stretch of `firsts`; `colors`
     * is empty for a part without a coloured facet.
     * @param {Float32Array | number[]} positions
     * @param {Float32Array | number[]} normals
     * @param {Uint8Array | number[]} colors
     * @param {Uint32Array | number[]} indices
     * @param {Uint32Array | number[]} firsts
     */
    add_part(positions, normals, colors, indices, firsts) {
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(normals, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray8ToWasm0(colors, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(indices, wasm.__wbindgen_malloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray32ToWasm0(firsts, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.stlfirstsmerge_add_part(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4);
        if (ret[1]) {
            throw takeFromExternrefTable0(ret[0]);
        }
    }
    /**
     * The welded mesh of the whole file.
     * @returns {MeshResult}
     */
    finish() {
        const ptr = this.__destroy_into_raw();
        const ret = wasm.stlfirstsmerge_finish(ptr);
        return MeshResult.__wrap(ret);
    }
}
if (Symbol.dispose) StlFirstsMerge.prototype[Symbol.dispose] = StlFirstsMerge.prototype.free;
exports.StlFirstsMerge = StlFirstsMerge;

/**
 * A binary STL fed in pieces: the same mesh as [`parse_stl`] without the whole
 * file in wasm memory, which never shrinks. A 200 MB file was a 200 MB copy
 * beside the welded mesh it decodes to.
 */
class StlStream {
    static __wrap(ptr) {
        const obj = Object.create(StlStream.prototype);
        obj.__wbg_ptr = ptr;
        StlStreamFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StlStreamFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stlstream_free(ptr, 0);
    }
    /**
     * The welded mesh of the facets pushed.
     * @returns {MeshResult}
     */
    finish() {
        const ptr = this.__destroy_into_raw();
        const ret = wasm.stlstream_finish(ptr);
        return MeshResult.__wrap(ret);
    }
    /**
     * The next bytes of the file after its header.
     * @param {Uint8Array | number[]} bytes
     */
    push(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.stlstream_push(this.__wbg_ptr, ptr0, len0);
    }
}
if (Symbol.dispose) StlStream.prototype[Symbol.dispose] = StlStream.prototype.free;
exports.StlStream = StlStream;

/**
 * One hash range of the vertices of a binary STL's welded parts, deduplicated
 * across the parts: re-welding the parts' vertex lists in file order (see
 * [`StlFirstsMerge`]), split by key so that several threads share it. A
 * part's vertices are already unique within the part, so a vertex repeats
 * one in an earlier part or none - except a coloured part's colour copies
 * of a corner (see [`stl_split_key`]), which repeat the part's first vertex
 * there, and which the merge tells apart by colour.
 *
 * Every range scans the parts' vertices in file order - part by part, each
 * part in its own order - and keeps only the keys in its range. The flat
 * numbering of that order is what [`StlFirstsMerge`] reads: a vertex that
 * repeats an earlier one is answered with the earlier one's flat number, so
 * its first occurrence, which is the vertex the sequential merge would give
 * it, is known without a shared table.
 */
class StlVertexRange {
    static __wrap(ptr) {
        const obj = Object.create(StlVertexRange.prototype);
        obj.__wbg_ptr = ptr;
        StlVertexRangeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StlVertexRangeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stlvertexrange_free(ptr, 0);
    }
    /**
     * The next vertices in file order, as xyz triples (any number of whole
     * vertices at a time). Returns a pair for each of them in this range
     * that repeats an earlier vertex: its flat number, and the earlier
     * vertex's flat number plus one.
     * @param {Float32Array | number[]} positions
     * @returns {Uint32Array}
     */
    scan(positions) {
        const ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.stlvertexrange_scan(this.__wbg_ptr, ptr0, len0);
        var v2 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v2;
    }
    /**
     * `scan` for vertices known to be in this range, each with its flat
     * number (`flats`, rising in file order across calls), as
     * [`stl_vertex_buckets`] hands a part's range of them over: the other
     * ranges' vertices are not read at all. Not to be mixed with `scan`.
     * @param {Float32Array | number[]} positions
     * @param {Uint32Array | number[]} flats
     * @returns {Uint32Array}
     */
    scan_numbered(positions, flats) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(flats, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.stlvertexrange_scan_numbered(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v3 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v3;
    }
}
if (Symbol.dispose) StlVertexRange.prototype[Symbol.dispose] = StlVertexRange.prototype.free;
exports.StlVertexRange = StlVertexRange;

class StonexColourResult {
    static __wrap(ptr) {
        const obj = Object.create(StonexColourResult.prototype);
        obj.__wbg_ptr = ptr;
        StonexColourResultFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StonexColourResultFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stonexcolourresult_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get candidate_total() {
        const ret = wasm.stonexcolourresult_candidate_total(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get coloured_points() {
        const ret = wasm.stonexcolourresult_coloured_points(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    get pixels_in_frame() {
        const ret = wasm.stonexcolourresult_pixels_in_frame(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Uint8Array}
     */
    take_colours() {
        const ret = wasm.stonexcolourresult_take_colours(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint16Array}
     */
    take_frame_indices() {
        const ret = wasm.stonexcolourresult_take_frame_indices(this.__wbg_ptr);
        var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
        return v1;
    }
}
if (Symbol.dispose) StonexColourResult.prototype[Symbol.dispose] = StonexColourResult.prototype.free;
exports.StonexColourResult = StonexColourResult;

/**
 * Holds an archive's frames for the length of a parse.
 *
 * The pixels and the decoded panoramas live here rather than in each call:
 * they are shared by every scan, and rebuilding them per scan meant a
 * six-scan archive demosaicing its ten frames sixty times and copying the
 * pixel buffer six times over. Created once, coloured scan by scan, dropped at
 * the end.
 */
class StonexColourSession {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StonexColourSessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stonexcoloursession_free(ptr, 0);
    }
    /**
     * Colours one scan from the frames named in `active_frames`.
     *
     * Returned frame indices address this session's frame list, which is the
     * archive's own ordering, so no remapping is needed on the way out.
     * @param {Float32Array | number[]} positions
     * @param {Float64Array | number[]} column_azimuths
     * @param {Uint32Array | number[]} points_per_column
     * @param {Uint32Array | number[]} active_frames
     * @returns {StonexColourResult}
     */
    colour_scan(positions, column_azimuths, points_per_column, active_frames) {
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF64ToWasm0(column_azimuths, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray32ToWasm0(points_per_column, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(active_frames, wasm.__wbindgen_malloc);
            len3 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.stonexcoloursession_colour_scan(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3);
        return StonexColourResult.__wrap(ret);
    }
    /**
     * Builds the camera-panel thumbnail from the same decoded image used for
     * point colouring. Keeping this here avoids demosaicing every frame again
     * in JavaScript after the colour-pass timer has stopped.
     * @param {number} frame_index
     * @param {number} preview_scale
     * @returns {StonexPreview}
     */
    frame_preview(frame_index, preview_scale) {
        const ret = wasm.stonexcoloursession_frame_preview(this.__wbg_ptr, frame_index, preview_scale);
        return StonexPreview.__wrap(ret);
    }
    /**
     * `pixels` holds every frame's raw plane; each descriptor points into it.
     * Takes `pixels` by value: a `&[u8]` is copied into wasm memory for the
     * call and then copied again to retain it, which is 300 MB of duplication
     * on a large archive. Owning it costs one copy instead of two, and the
     * caller can drop its own reference immediately afterwards.
     * @param {Uint8Array | number[]} pixels
     * @param {string} frames_json
     */
    constructor(pixels, frames_json) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(frames_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.stonexcoloursession_new(ptr0, len0, ptr1, len1);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        StonexColourSessionFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
}
if (Symbol.dispose) StonexColourSession.prototype[Symbol.dispose] = StonexColourSession.prototype.free;
exports.StonexColourSession = StonexColourSession;

class StonexPreview {
    static __wrap(ptr) {
        const obj = Object.create(StonexPreview.prototype);
        obj.__wbg_ptr = ptr;
        StonexPreviewFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StonexPreviewFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stonexpreview_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get height() {
        const ret = wasm.stonexpreview_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Uint8Array}
     */
    take_rgba() {
        const ret = wasm.stonexpreview_take_rgba(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {number}
     */
    get width() {
        const ret = wasm.stonexpreview_width(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) StonexPreview.prototype[Symbol.dispose] = StonexPreview.prototype.free;
exports.StonexPreview = StonexPreview;

/**
 * Decoded frame for JS: interleaved RGB at `CAMERA_RGB_SCALE`.
 */
class StonexRgbImage {
    static __wrap(ptr) {
        const obj = Object.create(StonexRgbImage.prototype);
        obj.__wbg_ptr = ptr;
        StonexRgbImageFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StonexRgbImageFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stonexrgbimage_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get height() {
        const ret = wasm.stonexrgbimage_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Uint8Array}
     */
    take_data() {
        const ret = wasm.stonexrgbimage_take_data(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {number}
     */
    get width() {
        const ret = wasm.stonexrgbimage_width(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) StonexRgbImage.prototype[Symbol.dispose] = StonexRgbImage.prototype.free;
exports.StonexRgbImage = StonexRgbImage;

/**
 * One decoded X3R record, for comparison against the TypeScript decoder.
 */
class StonexScanPoints {
    static __wrap(ptr) {
        const obj = Object.create(StonexScanPoints.prototype);
        obj.__wbg_ptr = ptr;
        StonexScanPointsFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StonexScanPointsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stonexscanpoints_free(ptr, 0);
    }
    /**
     * `[minX, minY, minZ, maxX, maxY, maxZ, cx, cy, cz, radius]` of the
     * positions, bit-identical to the viewer's `positionBounds`, or empty when
     * that cannot be promised (no points, or a NaN coordinate). Read it before
     * `take_positions`. Computed here, on the decoding thread, so the geometry
     * builder skips two passes over every scan on the page's main thread.
     * @returns {Float64Array}
     */
    bounds() {
        const ret = wasm.stonexscanpoints_bounds(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {number}
     */
    get point_count() {
        const ret = wasm.stonexscanpoints_point_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Float64Array}
     */
    take_column_azimuths() {
        const ret = wasm.stonexscanpoints_take_column_azimuths(this.__wbg_ptr);
        var v1 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.stonexscanpoints_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_points_per_column() {
        const ret = wasm.stonexscanpoints_take_points_per_column(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.stonexscanpoints_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) StonexScanPoints.prototype[Symbol.dispose] = StonexScanPoints.prototype.free;
exports.StonexScanPoints = StonexScanPoints;

/**
 * Colours an archive's scans from every station's cameras, one scan at a time.
 *
 * Built once per pass and kept alive across scans, for the same reason the
 * parser's own colour session is: the point cloud, the raw planes and each
 * demosaiced panorama are shared by every scan, and the per-station depth
 * buffers cost a full pass over that station's points to build. Colouring
 * scan by scan rather than in one call is what lets the host publish a
 * finished scan while the rest are still running.
 */
class StonexStationSession {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StonexStationSessionFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_stonexstationsession_free(ptr, 0);
    }
    /**
     * Colours one scan from every station's cameras.
     *
     * Returns true when it wrote anything, so the host can publish only the
     * scans that actually changed.
     * @param {number} scan_index
     * @returns {boolean}
     */
    colour_scan(scan_index) {
        const ret = wasm.stonexstationsession_colour_scan(this.__wbg_ptr, scan_index);
        return ret !== 0;
    }
    /**
     * Takes the point cloud, the raw planes and the colour arrays by value.
     *
     * A `&[f32]` argument is copied into wasm memory for the call and would
     * have to be copied again to retain it; owning them costs one copy of the
     * archive instead of two, and the host keeps its own arrays untouched
     * until it reads the results back at the end.
     * @param {Float32Array | number[]} positions
     * @param {Uint8Array | number[]} pixels
     * @param {Uint8Array | number[]} raw_colours
     * @param {Uint16Array | number[]} frame_indices
     * @param {Uint8Array | number[]} coloured
     * @param {string} frames_json
     * @param {string} scans_json
     * @param {string} options_json
     */
    constructor(positions, pixels, raw_colours, frame_indices, coloured, frames_json, scans_json, options_json) {
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray8ToWasm0(raw_colours, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray16ToWasm0(frame_indices, wasm.__wbindgen_malloc);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray8ToWasm0(coloured, wasm.__wbindgen_malloc);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passStringToWasm0(frames_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len5 = WASM_VECTOR_LEN;
            ptr6 = passStringToWasm0(scans_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len6 = WASM_VECTOR_LEN;
            ptr7 = passStringToWasm0(options_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len7 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr7) { wasm.__wbindgen_free(ptr7, len7 * 1, 1); }
            if (ptr6) { wasm.__wbindgen_free(ptr6, len6 * 1, 1); }
            if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 1, 1); }
            if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 1, 1); }
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 2, 2); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.stonexstationsession_new(ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        StonexStationSessionFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Points that gained colour they did not have before.
     * @returns {number}
     */
    get newly_colored() {
        const ret = wasm.stonexstationsession_newly_colored(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Point-station pairs rejected because that station could not see the
     * point. Counted per attempt: one point hidden from three stations
     * contributes three.
     * @returns {number}
     */
    get occluded_samples() {
        const ret = wasm.stonexstationsession_occluded_samples(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Points whose colour was replaced by a better view.
     * @returns {number}
     */
    get recolored() {
        const ret = wasm.stonexstationsession_recolored(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * This scan's colours, for publishing it before the rest are done.
     * @param {number} scan_index
     * @returns {Uint8Array}
     */
    scan_colours(scan_index) {
        const ret = wasm.stonexstationsession_scan_colours(this.__wbg_ptr, scan_index);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {number}
     */
    get scan_count() {
        const ret = wasm.stonexstationsession_scan_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} scan_index
     * @returns {Uint16Array}
     */
    scan_frame_indices(scan_index) {
        const ret = wasm.stonexstationsession_scan_frame_indices(this.__wbg_ptr, scan_index);
        var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
        return v1;
    }
    /**
     * One flag per point, set where this pass wrote.
     * @returns {Uint8Array}
     */
    take_changed() {
        const ret = wasm.stonexstationsession_take_changed(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_coloured() {
        const ret = wasm.stonexstationsession_take_coloured(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_colours() {
        const ret = wasm.stonexstationsession_take_colours(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint16Array}
     */
    take_frame_indices() {
        const ret = wasm.stonexstationsession_take_frame_indices(this.__wbg_ptr);
        var v1 = getArrayU16FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 2, 2);
        return v1;
    }
}
if (Symbol.dispose) StonexStationSession.prototype[Symbol.dispose] = StonexStationSession.prototype.free;
exports.StonexStationSession = StonexStationSession;

/**
 * Incremental parser for streaming/overlapped loading. JS reads the file in
 * chunks and calls `push` on each (while the next chunk's read is in flight),
 * then `finish`. Partial lines are stitched across chunk boundaries via carry.
 */
class StreamParser {
    static __wrap(ptr) {
        const obj = Object.create(StreamParser.prototype);
        obj.__wbg_ptr = ptr;
        StreamParserFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        StreamParserFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_streamparser_free(ptr, 0);
    }
    /**
     * Rows the header declares (PLY, PCD); 0 when it says nothing.
     * @returns {number}
     */
    get declared_rows() {
        const ret = wasm.streamparser_declared_rows(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * True if a parse error occurred; the caller should discard and use the JS
     * parser (the result from `finish` would be empty/partial).
     * @returns {boolean}
     */
    get failed() {
        const ret = wasm.streamparser_failed(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {PointCloudResult}
     */
    finish() {
        const ret = wasm.streamparser_finish(this.__wbg_ptr);
        return PointCloudResult.__wrap(ret);
    }
    /**
     * @param {string} format
     * @param {string} color_mode
     */
    constructor(format, color_mode) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(color_mode, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.streamparser_new(ptr0, len0, ptr1, len1);
        this.__wbg_ptr = ret;
        StreamParserFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @param {Uint8Array | number[]} chunk
     */
    push(chunk) {
        const ptr0 = passArray8ToWasm0(chunk, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.streamparser_push(this.__wbg_ptr, ptr0, len0);
    }
}
if (Symbol.dispose) StreamParser.prototype[Symbol.dispose] = StreamParser.prototype.free;
exports.StreamParser = StreamParser;

/**
 * [`parse_text_table`] fed in pieces, so the file is never in wasm memory,
 * which never shrinks, as a whole.
 */
class TextTableStream {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        TextTableStreamFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_texttablestream_free(ptr, 0);
    }
    /**
     * The cloud, or the error the whole file gives.
     * @returns {PointCloudResult}
     */
    finish() {
        const ptr = this.__destroy_into_raw();
        const ret = wasm.texttablestream_finish(ptr);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return PointCloudResult.__wrap(ret[0]);
    }
    /**
     * The options' errors are those [`parse_text_table`] reports.
     * @param {string} options
     */
    constructor(options) {
        const ptr0 = passStringToWasm0(options, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.texttablestream_new(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        this.__wbg_ptr = ret[0];
        TextTableStreamFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * The next bytes of the file.
     * @param {Uint8Array | number[]} bytes
     */
    push(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        wasm.texttablestream_push(this.__wbg_ptr, ptr0, len0);
    }
}
if (Symbol.dispose) TextTableStream.prototype[Symbol.dispose] = TextTableStream.prototype.free;
exports.TextTableStream = TextTableStream;

/**
 * Points, their greys and their original sample values.
 */
class VolumePoints {
    static __wrap(ptr) {
        const obj = Object.create(VolumePoints.prototype);
        obj.__wbg_ptr = ptr;
        VolumePointsFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        VolumePointsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_volumepoints_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get point_count() {
        const ret = wasm.volumepoints_point_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.volumepoints_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.volumepoints_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.volumepoints_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) VolumePoints.prototype[Symbol.dispose] = VolumePoints.prototype.free;
exports.VolumePoints = VolumePoints;

/**
 * A voxel-shell mesh, ready for a `BufferGeometry`.
 */
class VoxelMesh {
    static __wrap(ptr) {
        const obj = Object.create(VoxelMesh.prototype);
        obj.__wbg_ptr = ptr;
        VoxelMeshFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        VoxelMeshFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_voxelmesh_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get face_count() {
        const ret = wasm.voxelmesh_face_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The decimation actually used: the stride grows until the build fits the
     * face budget, and callers report what they rendered.
     * @returns {Uint32Array}
     */
    get step() {
        const ret = wasm.voxelmesh_step(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Uint8Array}
     */
    take_colors() {
        const ret = wasm.voxelmesh_take_colors(this.__wbg_ptr);
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * @returns {Uint32Array}
     */
    take_indices() {
        const ret = wasm.voxelmesh_take_indices(this.__wbg_ptr);
        var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_intensity() {
        const ret = wasm.voxelmesh_take_intensity(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {Float32Array}
     */
    take_positions() {
        const ret = wasm.voxelmesh_take_positions(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
    /**
     * @returns {number}
     */
    get vertex_count() {
        const ret = wasm.voxelmesh_vertex_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Voxels at or above the threshold, whether or not they showed a face.
     * Reported to the user as what the render mode actually kept.
     * @returns {number}
     */
    get voxel_count() {
        const ret = wasm.voxelmesh_voxel_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * World-space edge lengths of one emitted box, along i/j/k.
     * @returns {Float32Array}
     */
    get voxel_size() {
        const ret = wasm.voxelmesh_voxel_size(this.__wbg_ptr);
        var v1 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
        return v1;
    }
}
if (Symbol.dispose) VoxelMesh.prototype[Symbol.dispose] = VoxelMesh.prototype.free;
exports.VoxelMesh = VoxelMesh;

/**
 * Reserve `len` bytes in WASM memory and return the offset. Caller fills it,
 * passes it to `parse_at`, then releases it with `dealloc`.
 * @param {number} len
 * @returns {number}
 */
function alloc(len) {
    const ret = wasm.alloc(len);
    return ret >>> 0;
}
exports.alloc = alloc;

/**
 * Emit one world-space point for every voxel at or above `threshold` on the
 * `step` grid, for the layers in `samples`.
 *
 * `samples` holds whole k-layers of the volume (`sizes` is the whole volume)
 * starting at layer `k_start`; only layers on the stride (`k % step[2] == 0`)
 * are visited, and `k` stays the volume's own index for the affine and the
 * per-slice brightness. NaN is never retained. The brightness arguments are
 * `build_volume_voxels`'s.
 * @param {Float32Array | number[]} samples
 * @param {Uint32Array | number[]} sizes
 * @param {number} k_start
 * @param {Float64Array | number[]} ijk_to_world
 * @param {number} threshold
 * @param {Uint32Array | number[]} step
 * @param {string} brightness_mode
 * @param {number} window_center
 * @param {number} window_width
 * @param {Float64Array | number[]} slice_ranges
 * @param {Float64Array | number[]} volume_range
 * @param {boolean} monochrome1
 * @returns {VolumePoints}
 */
function build_volume_points_slab(samples, sizes, k_start, ijk_to_world, threshold, step, brightness_mode, window_center, window_width, slice_ranges, volume_range, monochrome1) {
    const val8 = +k_start;
    const val9 = +threshold;
    const val10 = +window_center;
    const val11 = +window_width;
    const val12 = +monochrome1;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6;
    try {
        ptr0 = passArrayF32ToWasm0(samples, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(sizes, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF64ToWasm0(ijk_to_world, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArray32ToWasm0(step, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passStringToWasm0(brightness_mode, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len4 = WASM_VECTOR_LEN;
        ptr5 = passArrayF64ToWasm0(slice_ranges, wasm.__wbindgen_malloc);
        len5 = WASM_VECTOR_LEN;
        ptr6 = passArrayF64ToWasm0(volume_range, wasm.__wbindgen_malloc);
        len6 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr6) { wasm.__wbindgen_free(ptr6, len6 * 8, 8); }
        if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 8, 8); }
        if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 1, 1); }
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.build_volume_points_slab(ptr0, len0, ptr1, len1, val8, ptr2, len2, val9, ptr3, len3, ptr4, len4, val10, val11, ptr5, len5, ptr6, len6, val12);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return VolumePoints.__wrap(ret[0]);
}
exports.build_volume_points_slab = build_volume_points_slab;

/**
 * Build the exposed shell of every retained voxel.
 *
 * `clip` is six inclusive bounds (i0,i1,j0,j1,k0,k1); the stride grows from
 * `step` until the face count fits `max_faces`, because a low threshold on a
 * large volume would otherwise allocate hundreds of megabytes of geometry.
 * @param {Float32Array | number[]} samples
 * @param {Uint32Array | number[]} sizes
 * @param {Float64Array | number[]} ijk_to_world
 * @param {number} threshold
 * @param {Uint32Array | number[]} step
 * @param {number} max_faces
 * @param {Uint32Array | number[]} clip
 * @param {string} brightness_mode
 * @param {number} window_center
 * @param {number} window_width
 * @param {Float64Array | number[]} slice_ranges
 * @param {Float64Array | number[]} volume_range
 * @param {boolean} monochrome1
 * @returns {VoxelMesh}
 */
function build_volume_voxels(samples, sizes, ijk_to_world, threshold, step, max_faces, clip, brightness_mode, window_center, window_width, slice_ranges, volume_range, monochrome1) {
    const val9 = +threshold;
    const val10 = +max_faces;
    const val11 = +window_center;
    const val12 = +window_width;
    const val13 = +monochrome1;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7;
    try {
        ptr0 = passArrayF32ToWasm0(samples, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(sizes, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF64ToWasm0(ijk_to_world, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArray32ToWasm0(step, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passArray32ToWasm0(clip, wasm.__wbindgen_malloc);
        len4 = WASM_VECTOR_LEN;
        ptr5 = passStringToWasm0(brightness_mode, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len5 = WASM_VECTOR_LEN;
        ptr6 = passArrayF64ToWasm0(slice_ranges, wasm.__wbindgen_malloc);
        len6 = WASM_VECTOR_LEN;
        ptr7 = passArrayF64ToWasm0(volume_range, wasm.__wbindgen_malloc);
        len7 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr7) { wasm.__wbindgen_free(ptr7, len7 * 8, 8); }
        if (ptr6) { wasm.__wbindgen_free(ptr6, len6 * 8, 8); }
        if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 1, 1); }
        if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 4, 4); }
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.build_volume_voxels(ptr0, len0, ptr1, len1, ptr2, len2, val9, ptr3, len3, val10, ptr4, len4, ptr5, len5, val11, val12, ptr6, len6, ptr7, len7, val13);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return VoxelMesh.__wrap(ret[0]);
}
exports.build_volume_voxels = build_volume_voxels;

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
 * `indices` empty means that every three vertices are a triangle.
 * @param {Float32Array | number[]} positions
 * @param {Uint32Array | number[]} indices
 * @returns {MeshCheck}
 */
function check_mesh(positions, indices) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(indices, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.check_mesh(ptr0, len0, ptr1, len1);
    return MeshCheck.__wrap(ret);
}
exports.check_mesh = check_mesh;

/**
 * Smallest eigenvalue of a cloud's normalized normal-covariance, in [0, 1/3].
 *
 * A caller ordering a multi-cloud alignment uses this to tell which clouds can
 * be placed from a blind search and which have to wait for a neighbour: see
 * `position_conditioning`.
 * @param {Float32Array | number[]} points
 * @param {number} cell
 * @returns {number}
 */
function cloud_position_conditioning(points, cell) {
    const val2 = +cell;
    const ptr0 = passArrayF32ToWasm0(points, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.cloud_position_conditioning(ptr0, len0, val2);
    return ret;
}
exports.cloud_position_conditioning = cloud_position_conditioning;

/**
 * Coarse stage alone, for callers that want the shortlist without paying for
 * refinement.
 * @param {Float32Array | number[]} source
 * @param {Float32Array | number[]} target
 * @param {string} settings_json
 * @returns {RegistrationResult | undefined}
 */
function coarse_align(source, target, settings_json) {
    let ptr0, len0, ptr1, len1, ptr2, len2;
    try {
        ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(target, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passStringToWasm0(settings_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len2 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.coarse_align(ptr0, len0, ptr1, len1, ptr2, len2);
    return ret === 0 ? undefined : RegistrationResult.__wrap(ret);
}
exports.coarse_align = coarse_align;

/**
 * @param {Uint32Array | number[]} a
 * @param {Uint32Array | number[]} b
 * @param {string} operation
 * @returns {Uint32Array}
 */
function combine_point_indices(a, b, operation) {
    let ptr0, len0, ptr1, len1, ptr2, len2;
    try {
        ptr0 = passArray32ToWasm0(a, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(b, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passStringToWasm0(operation, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len2 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.combine_point_indices(ptr0, len0, ptr1, len1, ptr2, len2);
    var v4 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v4;
}
exports.combine_point_indices = combine_point_indices;

/**
 * Free a buffer previously returned by `alloc`.
 * @param {number} ptr
 * @param {number} len
 */
function dealloc(ptr, len) {
    wasm.dealloc(ptr, len);
}
exports.dealloc = dealloc;

/**
 * `e57_images_only` for a file read on demand.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject, or when a range
 * cannot be read.
 * @param {any} file
 * @param {number} file_len
 * @param {number} origin_x
 * @param {number} origin_y
 * @param {number} origin_z
 * @param {boolean} has_origin
 * @returns {LidarCollectionResult}
 */
function e57_images_from(file, file_len, origin_x, origin_y, origin_z, has_origin) {
    const ret = wasm.e57_images_from(file, file_len, origin_x, origin_y, origin_z, has_origin);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LidarCollectionResult.__wrap(ret[0]);
}
exports.e57_images_from = e57_images_from;

/**
 * The embedded images of an E57 on their own, for a file whose scans were
 * decoded elsewhere. `has_origin` false records a zero origin.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject.
 * @param {Uint8Array | number[]} data
 * @param {number} origin_x
 * @param {number} origin_y
 * @param {number} origin_z
 * @param {boolean} has_origin
 * @returns {LidarCollectionResult}
 */
function e57_images_only(data, origin_x, origin_y, origin_z, has_origin) {
    const val2 = +origin_x;
    const val3 = +origin_y;
    const val4 = +origin_z;
    const val5 = +has_origin;
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.e57_images_only(ptr0, len0, val2, val3, val4, val5);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LidarCollectionResult.__wrap(ret[0]);
}
exports.e57_images_only = e57_images_only;

/**
 * Plan a parallel decode of an E57 across `workers`: one job per scan, and
 * a scan larger than its share split into record ranges.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject.
 * @param {Uint8Array | number[]} data
 * @param {number} workers
 * @returns {string}
 */
function e57_scan_plan(data, workers) {
    let deferred4_0;
    let deferred4_1;
    try {
        const val2 = +workers;
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.e57_scan_plan(ptr0, len0, val2);
        var ptr3 = ret[0];
        var len3 = ret[1];
        if (ret[3]) {
            ptr3 = 0; len3 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred4_0 = ptr3;
        deferred4_1 = len3;
        return getStringFromWasm0(ptr3, len3);
    } finally {
        wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
    }
}
exports.e57_scan_plan = e57_scan_plan;

/**
 * `e57_scan_plan` for a file read on demand: the plan needs the XML, the
 * packet headers and the first points, not the rest.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject, or when a range
 * cannot be read.
 * @param {any} file
 * @param {number} file_len
 * @param {number} workers
 * @returns {string}
 */
function e57_scan_plan_from(file, file_len, workers) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ret = wasm.e57_scan_plan_from(file, file_len, workers);
        var ptr1 = ret[0];
        var len1 = ret[1];
        if (ret[3]) {
            ptr1 = 0; len1 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred2_0 = ptr1;
        deferred2_1 = len1;
        return getStringFromWasm0(ptr1, len1);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}
exports.e57_scan_plan_from = e57_scan_plan_from;

/**
 * @param {Float32Array | number[]} positions
 * @param {Uint8Array | number[]} colors
 * @param {Float32Array | number[]} normals
 * @param {Float32Array | number[]} scalars
 * @param {string} names_json
 * @param {Uint32Array | number[]} decoded
 * @param {Uint32Array | number[]} original
 * @param {string} metadata
 * @returns {Uint8Array}
 */
function export_inspection_ply(positions, colors, normals, scalars, names_json, decoded, original, metadata) {
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7;
    try {
        ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(colors, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF32ToWasm0(normals, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArrayF32ToWasm0(scalars, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passStringToWasm0(names_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len4 = WASM_VECTOR_LEN;
        ptr5 = passArray32ToWasm0(decoded, wasm.__wbindgen_malloc);
        len5 = WASM_VECTOR_LEN;
        ptr6 = passArray32ToWasm0(original, wasm.__wbindgen_malloc);
        len6 = WASM_VECTOR_LEN;
        ptr7 = passStringToWasm0(metadata, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len7 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr7) { wasm.__wbindgen_free(ptr7, len7 * 1, 1); }
        if (ptr6) { wasm.__wbindgen_free(ptr6, len6 * 4, 4); }
        if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 4, 4); }
        if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 1, 1); }
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 4, 4); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.export_inspection_ply(ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7);
    var v9 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v9;
}
exports.export_inspection_ply = export_inspection_ply;

/**
 * Extract an isosurface at `threshold`.
 *
 * `sizes` is the volume's (nx, ny, nz); `ijk_to_world` is its row-major 4x4;
 * `step` is the per-axis decimation, which the caller has already chosen.
 * @param {Float32Array | number[]} samples
 * @param {Uint32Array | number[]} sizes
 * @param {Float64Array | number[]} ijk_to_world
 * @param {number} threshold
 * @param {Uint32Array | number[]} step
 * @param {number} max_triangles
 * @returns {IsosurfaceMesh}
 */
function extract_isosurface(samples, sizes, ijk_to_world, threshold, step, max_triangles) {
    const val5 = +threshold;
    const val6 = +max_triangles;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
    try {
        ptr0 = passArrayF32ToWasm0(samples, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(sizes, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF64ToWasm0(ijk_to_world, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArray32ToWasm0(step, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.extract_isosurface(ptr0, len0, ptr1, len1, ptr2, len2, val5, ptr3, len3, val6);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return IsosurfaceMesh.__wrap(ret[0]);
}
exports.extract_isosurface = extract_isosurface;

/**
 * Closed-form fit from matched correspondences.
 * @param {Float32Array | number[]} source
 * @param {Float32Array | number[]} target
 * @returns {RegistrationResult | undefined}
 */
function fit_correspondences(source, target) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(target, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.fit_correspondences(ptr0, len0, ptr1, len1);
    return ret === 0 ? undefined : RegistrationResult.__wrap(ret);
}
exports.fit_correspondences = fit_correspondences;

/**
 * The number of points in a scan of `len` bytes, or the error
 * [`parse_float_records`] gives for a file of that size.
 * @param {number} len
 * @param {number} fields
 * @returns {number}
 */
function float_record_count(len, fields) {
    const ret = wasm.float_record_count(len, fields);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return ret[0] >>> 0;
}
exports.float_record_count = float_record_count;

/**
 * One piece of a scan (whole records, the first being point `first`) into
 * the caller's arrays: the same values and errors as [`parse_float_records`]
 * without the file or the decoded cloud in wasm memory, which never
 * shrinks. `ring` is ignored for 4-field records; `bounds` (`min xyz,
 * max xyz`) is widened.
 * @param {Uint8Array | number[]} data
 * @param {number} fields
 * @param {number} first
 * @param {Float32Array} positions
 * @param {Float32Array} intensity
 * @param {Float32Array} ring
 * @param {Float32Array} bounds
 */
function float_records_into(data, fields, first, positions, intensity, ring, bounds) {
    const val6 = +fields;
    const val7 = +first;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF32ToWasm0(intensity, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArrayF32ToWasm0(ring, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passArrayF32ToWasm0(bounds, wasm.__wbindgen_malloc);
        len4 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 4, 4); }
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 4, 4); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.float_records_into(ptr0, len0, val6, val7, ptr1, len1, positions, ptr2, len2, intensity, ptr3, len3, ring, ptr4, len4, bounds);
    if (ret[1]) {
        throw takeFromExternrefTable0(ret[0]);
    }
}
exports.float_records_into = float_records_into;

/**
 * ICP refinement alone, from `settings.initial` (identity when absent).
 * @param {Float32Array | number[]} source
 * @param {Float32Array | number[]} target
 * @param {string} settings_json
 * @returns {RegistrationResult | undefined}
 */
function icp_refine(source, target, settings_json) {
    let ptr0, len0, ptr1, len1, ptr2, len2;
    try {
        ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(target, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passStringToWasm0(settings_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len2 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.icp_refine(ptr0, len0, ptr1, len1, ptr2, len2);
    return ret === 0 ? undefined : RegistrationResult.__wrap(ret);
}
exports.icp_refine = icp_refine;

/**
 * @param {Float32Array | number[]} points
 * @returns {string}
 */
function inspection_fingerprint(points) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ptr0 = passArrayF32ToWasm0(points, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.inspection_fingerprint(ptr0, len0);
        deferred2_0 = ret[0];
        deferred2_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}
exports.inspection_fingerprint = inspection_fingerprint;

/**
 * Whether a file's colours are true 16-bit values, from its ranges' joined
 * statistics: the largest channel, how many channels exceed 255 and how many
 * there are. The caller keeps each range's matching reading.
 * @param {number} max_color
 * @param {number} above_byte
 * @param {number} channel_count
 * @returns {boolean}
 */
function las_colors_are_16_bit(max_color, above_byte, channel_count) {
    const ret = wasm.las_colors_are_16_bit(max_color, above_byte, channel_count);
    return ret !== 0;
}
exports.las_colors_are_16_bit = las_colors_are_16_bit;

/**
 * Where the two ends a plan needs lie: `[0, headEnd)` and `[tailStart, len)`.
 *
 * `head` is the start of the file (a megabyte is plenty: the header, the
 * VLRs and the first bytes of point data) and `last8` its last eight bytes,
 * where a LAZ writer that could not seek back leaves the chunk-table
 * pointer. With the answer the caller reads the two ends and calls
 * [`las_range_plan_from_ends`], and the point data is never read for the plan.
 *
 * # Errors
 * Fails on a malformed header, or when `head` stops short of the point data.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} last8
 * @param {number} file_len
 * @returns {Float64Array}
 */
function las_plan_ends(head, last8, file_len) {
    const val3 = +file_len;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(last8, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.las_plan_ends(ptr0, len0, ptr1, len1, val3);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v4 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v4;
}
exports.las_plan_ends = las_plan_ends;

/**
 * Split a LAS/LAZ file into about `parts` ranges a worker each can decode on
 * its own, aligned to LAZ chunks so no range starts mid-chunk.
 *
 * # Errors
 * Fails on a header the sequential reader would also reject.
 * @param {Uint8Array | number[]} data
 * @param {number} parts
 * @returns {string}
 */
function las_range_plan(data, parts) {
    let deferred4_0;
    let deferred4_1;
    try {
        const val2 = +parts;
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.las_range_plan(ptr0, len0, val2);
        var ptr3 = ret[0];
        var len3 = ret[1];
        if (ret[3]) {
            ptr3 = 0; len3 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred4_0 = ptr3;
        deferred4_1 = len3;
        return getStringFromWasm0(ptr3, len3);
    } finally {
        wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
    }
}
exports.las_range_plan = las_range_plan;

/**
 * [`las_range_plan`] from the two ends of the file alone: `head` from byte 0
 * (at least to `headEnd`, and far enough into the points to meet a finite
 * GPS time) and `tail` from `tail_start` to the end.
 *
 * # Errors
 * As [`las_range_plan`], and when the ends do not hold what the plan reads.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} tail
 * @param {number} tail_start
 * @param {number} file_len
 * @param {number} parts
 * @returns {string}
 */
function las_range_plan_from_ends(head, tail, tail_start, file_len, parts) {
    let deferred7_0;
    let deferred7_1;
    try {
        const val3 = +tail_start;
        const val4 = +file_len;
        const val5 = +parts;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray8ToWasm0(tail, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.las_range_plan_from_ends(ptr0, len0, ptr1, len1, val3, val4, val5);
        var ptr6 = ret[0];
        var len6 = ret[1];
        if (ret[3]) {
            ptr6 = 0; len6 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred7_0 = ptr6;
        deferred7_1 = len6;
        return getStringFromWasm0(ptr6, len6);
    } finally {
        wasm.__wbindgen_free(deferred7_0, deferred7_1, 1);
    }
}
exports.las_range_plan_from_ends = las_range_plan_from_ends;

/**
 * Decode an image array (`(H, W)`, `(H, W, C)` or channel-first `(C, H, W)`,
 * C = 1 to 4, channel-last when both would fit) to RGBA. Byte and bool arrays are taken as they are, 16-bit
 * integers span 0..65535. Wider integers and floats are display values:
 * floats within [0, 1] span that range, anything above it 0..255 (or, past
 * that, 0..65535 and then 0..max). `name` picks an `.npz` member as in
 * `npy_read`.
 * @param {Uint8Array | number[]} data
 * @param {string} name
 * @returns {NpyColorRgba}
 */
function npy_color_rgba(data, name) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.npy_color_rgba(ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return NpyColorRgba.__wrap(ret[0]);
}
exports.npy_color_rgba = npy_color_rgba;

/**
 * Convert a run of whole elements of dtype `descr` to f32.
 * @param {string} descr
 * @param {Uint8Array | number[]} body
 * @returns {Float32Array}
 */
function npy_convert(descr, body) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passStringToWasm0(descr, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(body, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.npy_convert(ptr0, len0, ptr1, len1);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v3 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v3;
}
exports.npy_convert = npy_convert;

/**
 * What a `.npy` or `.npz` holds, without decoding any of it: a JSON array of
 * `{name, shape, dtype}`. Callers use it to decide whether a file is a point
 * cloud or a depth image, and which member of an archive to ask for.
 * @param {Uint8Array | number[]} data
 * @returns {string}
 */
function npy_inspect(data) {
    let deferred3_0;
    let deferred3_1;
    try {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.npy_inspect(ptr0, len0);
        var ptr2 = ret[0];
        var len2 = ret[1];
        if (ret[3]) {
            ptr2 = 0; len2 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred3_0 = ptr2;
        deferred3_1 = len2;
        return getStringFromWasm0(ptr2, len2);
    } finally {
        wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
    }
}
exports.npy_inspect = npy_inspect;

/**
 * A plain `.npy`'s layout from its header alone, for a caller that converts
 * the data a chunk at a time (`npy_convert`): `npy_read` copies the whole file
 * into wasm memory next to its decoded values, and wasm memory never shrinks.
 * `total_len` is the file's length, for the same short-data check `npy_read`
 * makes. JSON: `{"shape":[..],"dtype":"<f4","dataStart":128,"itemSize":4,
 * "fortranOrder":false,"structured":false}`. A Fortran-ordered array is
 * reordered by `npy_read`, and a structured (record) array is split into
 * points, colours and intensity by it, so a caller that sees `fortranOrder`
 * or `structured` reads it that way instead.
 * @param {Uint8Array | number[]} header
 * @param {number} total_len
 * @returns {string}
 */
function npy_layout(header, total_len) {
    let deferred4_0;
    let deferred4_1;
    try {
        const val2 = +total_len;
        const ptr0 = passArray8ToWasm0(header, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.npy_layout(ptr0, len0, val2);
        var ptr3 = ret[0];
        var len3 = ret[1];
        if (ret[3]) {
            ptr3 = 0; len3 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred4_0 = ptr3;
        deferred4_1 = len3;
        return getStringFromWasm0(ptr3, len3);
    } finally {
        wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
    }
}
exports.npy_layout = npy_layout;

/**
 * Split the rows of a C-ordered `(N, columns)` array the way stacked point
 * arrays are written (`np.hstack` of points with intensity or colours, as
 * KITTI-style scans and Open3D exports have it): four columns are x, y, z,
 * intensity; six are x, y, z, r, g, b. Colours within 0..1 everywhere are
 * the unit convention and scale to bytes; otherwise they are 0..255 values.
 * @param {Float32Array | number[]} values
 * @param {number} columns
 * @returns {NpyPointColumns}
 */
function npy_point_columns(values, columns) {
    const val2 = +columns;
    const ptr0 = passArrayF32ToWasm0(values, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.npy_point_columns(ptr0, len0, val2);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return NpyPointColumns.__wrap(ret[0]);
}
exports.npy_point_columns = npy_point_columns;

/**
 * Decode one array to f32. `name` selects an archive member; it is ignored for
 * a plain `.npy`, and an empty name takes the archive's first array.
 * @param {Uint8Array | number[]} data
 * @param {string} name
 * @returns {NpyArrayResult}
 */
function npy_read(data, name) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.npy_read(ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return NpyArrayResult.__wrap(ret[0]);
}
exports.npy_read = npy_read;

/**
 * The rows (lines with data, not only whitespace or a comment) in `range`,
 * which starts at a line start and ends at one or at the end of the file.
 * @param {Uint8Array | number[]} range
 * @returns {number}
 */
function off_count_rows(range) {
    const ptr0 = passArray8ToWasm0(range, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.off_count_rows(ptr0, len0);
    return ret >>> 0;
}
exports.off_count_rows = off_count_rows;

/**
 * A join for the text OFF of `total_len` bytes whose header is `head`.
 *
 * # Errors
 * When `head` is not a complete OFF header.
 * @param {Uint8Array | number[]} head
 * @param {number} total_len
 * @returns {OffMerge}
 */
function off_merge(head, total_len) {
    const val2 = +total_len;
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.off_merge(ptr0, len0, val2);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return OffMerge.__wrap(ret[0]);
}
exports.off_merge = off_merge;

/**
 * Rows `[first_row, first_row + rows)` of a text OFF's body, parsed on
 * their own: `head` is the file before its first row and `range` holds
 * exactly those rows (blank and comment lines included).
 *
 * # Errors
 * When a row is malformed, as [`parse_off`] would at that line.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} range
 * @param {number} first_row
 * @param {number} rows
 * @returns {OffPart}
 */
function off_parse_range(head, range, first_row, rows) {
    const val3 = +first_row;
    const val4 = +rows;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(range, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.off_parse_range(ptr0, len0, ptr1, len1, val3, val4);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return OffPart.__wrap(ret[0]);
}
exports.off_parse_range = off_parse_range;

/**
 * A stream for a text OFF of `total_len` bytes whose first bytes are `head`,
 * or None for Geomview's binary form, which [`parse_off`] reads whole.
 * @param {Uint8Array | number[]} head
 * @param {number} total_len
 * @returns {OffStream | undefined}
 */
function off_stream(head, total_len) {
    const val2 = +total_len;
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.off_stream(ptr0, len0, val2);
    return ret === 0 ? undefined : OffStream.__wrap(ret);
}
exports.off_stream = off_stream;

/**
 * Where the rows of a text OFF start: the byte after the line that completes
 * its header (keyword and counts), when `head` - the file's first bytes -
 * holds that line. -1 for a binary OFF, a malformed header or a header that
 * does not end inside `head`.
 * @param {Uint8Array | number[]} head
 * @returns {number}
 */
function off_text_plan(head) {
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.off_text_plan(ptr0, len0);
    return ret;
}
exports.off_text_plan = off_text_plan;

/**
 * Reorder `positions` (xyz triples) in place and write to `order`, for each
 * place in the new sequence, the point drawn there. Returns the min and max
 * xyz of each run of `chunk` points of the new sequence.
 *
 * Points in the same cell keep their order.
 * @param {Float32Array} positions
 * @param {Uint32Array} order
 * @param {number} chunk
 * @returns {Float32Array}
 */
function order_points(positions, order, chunk) {
    const val3 = +chunk;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(order, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.order_points(ptr0, len0, positions, ptr1, len1, order, val3);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v4 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v4;
}
exports.order_points = order_points;

/**
 * Parse a buffer already sitting in WASM memory at `ptr`/`len`.
 * @param {number} ptr
 * @param {number} len
 * @param {string} format
 * @returns {PointCloudResult}
 */
function parse_at(ptr, len, format) {
    const val2 = +ptr;
    const val3 = +len;
    const ptr0 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_at(val2, val3, ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.parse_at = parse_at;

/**
 * Cameras as JSON: `{"cameras":[{id,model,width,height,params}],"warnings":[]}`.
 * @param {Uint8Array | number[]} data
 * @returns {string}
 */
function parse_colmap_cameras(data) {
    let deferred3_0;
    let deferred3_1;
    try {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.parse_colmap_cameras(ptr0, len0);
        var ptr2 = ret[0];
        var len2 = ret[1];
        if (ret[3]) {
            ptr2 = 0; len2 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred3_0 = ptr2;
        deferred3_1 = len2;
        return getStringFromWasm0(ptr2, len2);
    } finally {
        wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
    }
}
exports.parse_colmap_cameras = parse_colmap_cameras;

/**
 * Images as JSON: `{"images":[{id,qvec,tvec,cameraId,name}]}`.
 * @param {Uint8Array | number[]} data
 * @returns {string}
 */
function parse_colmap_images(data) {
    let deferred3_0;
    let deferred3_1;
    try {
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.parse_colmap_images(ptr0, len0);
        var ptr2 = ret[0];
        var len2 = ret[1];
        if (ret[3]) {
            ptr2 = 0; len2 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred3_0 = ptr2;
        deferred3_1 = len2;
        return getStringFromWasm0(ptr2, len2);
    } finally {
        wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
    }
}
exports.parse_colmap_images = parse_colmap_images;

/**
 * The sparse cloud: positions, colours and the reprojection error as the
 * `reprojection_error` scalar field.
 * @param {Uint8Array | number[]} data
 * @returns {PointCloudResult}
 */
function parse_colmap_points3d(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_colmap_points3d(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.parse_colmap_points3d = parse_colmap_points3d;

/**
 * Decode one octree node. `head` is the file up to its point data, `body` the
 * node's bytes, `gps_offset` the plan's (NaN when it has none).
 *
 * # Errors
 * Fails on corrupt data.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} body
 * @param {number} points
 * @param {number} gps_offset
 * @returns {LasRangeResult}
 */
function parse_copc_node(head, body, points, gps_offset) {
    const val3 = +points;
    const val4 = +gps_offset;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(body, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_copc_node(ptr0, len0, ptr1, len1, val3, val4);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LasRangeResult.__wrap(ret[0]);
}
exports.parse_copc_node = parse_copc_node;

/**
 * Decode every scan and image of an E57.
 *
 * # Errors
 * Fails when the file is not a readable E57 or none of its scans decode.
 * @param {Uint8Array | number[]} data
 * @param {string} file_name
 * @returns {LidarCollectionResult}
 */
function parse_e57(data, file_name) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passStringToWasm0(file_name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_e57(ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LidarCollectionResult.__wrap(ret[0]);
}
exports.parse_e57 = parse_e57;

/**
 * Decode scan `scan_index` from the first page, the XML region and the
 * scan's own section, rebased on `origin` when the job says it has one.
 *
 * # Errors
 * Fails when the partial file cannot be opened as an E57.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} xml
 * @param {Uint8Array | number[]} body
 * @param {string} job_json
 * @param {number} origin_x
 * @param {number} origin_y
 * @param {number} origin_z
 * @returns {E57ScanJobResult}
 */
function parse_e57_scan(head, xml, body, job_json, origin_x, origin_y, origin_z) {
    const val5 = +origin_x;
    const val6 = +origin_y;
    const val7 = +origin_z;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(xml, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArray8ToWasm0(body, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passStringToWasm0(job_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len3 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_e57_scan(ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, val5, val6, val7);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return E57ScanJobResult.__wrap(ret[0]);
}
exports.parse_e57_scan = parse_e57_scan;

/**
 * Parse a headerless float32 scan with `fields` values per point (4 for
 * KITTI, 5 for nuScenes). Intensity is the intensity buffer; nuScenes adds
 * a `ring` scalar.
 * @param {Uint8Array | number[]} data
 * @param {number} fields
 * @returns {PointCloudResult}
 */
function parse_float_records(data, fields) {
    const val2 = +fields;
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_float_records(ptr0, len0, val2);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.parse_float_records = parse_float_records;

/**
 * A glTF or GLB flattened into one triangle mesh; see the module comment.
 * @param {Uint8Array | number[]} data
 * @returns {MeshResult}
 */
function parse_gltf(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_gltf(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return MeshResult.__wrap(ret[0]);
}
exports.parse_gltf = parse_gltf;

/**
 * Decode a whole LAS or LAZ file.
 *
 * # Errors
 * Fails on a malformed header or point record, or a file too large to
 * decode within the wasm memory limit.
 * @param {Uint8Array | number[]} data
 * @param {string} file_name
 * @returns {LidarCollectionResult}
 */
function parse_las(data, file_name) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passStringToWasm0(file_name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_las(ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LidarCollectionResult.__wrap(ret[0]);
}
exports.parse_las = parse_las;

/**
 * Decode one range from a plan made by [`las_range_plan`]. `head`, `tail`
 * and `body` are the bytes at `[0, head.len())`, `tail_start..` and
 * `body_start..`; `gps_offset` is the plan's offset, NaN when it has none.
 *
 * # Errors
 * Fails when the range needs bytes it was not given, or on corrupt data.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} tail
 * @param {Uint8Array | number[]} body
 * @param {string} job_json
 * @param {number} gps_offset
 * @returns {LasRangeResult}
 */
function parse_las_range(head, tail, body, job_json, gps_offset) {
    const val5 = +gps_offset;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(tail, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArray8ToWasm0(body, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passStringToWasm0(job_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len3 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_las_range(ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, val5);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LasRangeResult.__wrap(ret[0]);
}
exports.parse_las_range = parse_las_range;

/**
 * Parse a NRRD volume. `payload` supplies a detached data file when the header
 * names one; pass an empty slice otherwise.
 * @param {Uint8Array | number[]} data
 * @param {Uint8Array | number[]} detached
 * @returns {NrrdVolume}
 */
function parse_nrrd(data, detached) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(detached, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_nrrd(ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return NrrdVolume.__wrap(ret[0]);
}
exports.parse_nrrd = parse_nrrd;

/**
 * Parse a Wavefront OBJ.
 *
 * # Errors
 * Fails when a face, line or point refers to a vertex that does not exist.
 * @param {Uint8Array | number[]} data
 * @returns {ObjResult}
 */
function parse_obj(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_obj(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return ObjResult.__wrap(ret[0]);
}
exports.parse_obj = parse_obj;

/**
 * Parse an OFF mesh (Geomview `[ST][C][N][4]OFF`; text or `BINARY`).
 *
 * # Errors
 * Rejects a malformed header, counts, vertex row or face with the message the
 * viewer shows.
 * @param {Uint8Array | number[]} data
 * @returns {MeshResult}
 */
function parse_off(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_off(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return MeshResult.__wrap(ret[0]);
}
exports.parse_off = parse_off;

/**
 * Parse a PCD point cloud in any of its three encodings.
 *
 * One entry point rather than one per encoding: the caller cannot know which
 * it has without reading the header, and the header is read here.
 * @param {Uint8Array | number[]} data
 * @returns {PointCloudResult}
 */
function parse_pcd(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_pcd(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.parse_pcd = parse_pcd;

/**
 * Rows of a `DATA ascii` PCD from `body`, a run of whole lines of its data,
 * decoded as [`parse_pcd`] decodes them: so a file cut at line starts parses
 * on several threads. Every row in `body` is read (the caller trims to the
 * declared POINTS), and source indices count from the body's first row - the
 * caller, knowing how many rows the earlier ranges held, offsets them.
 *
 * # Errors
 *
 * A header that is incomplete or not `DATA ascii`, or one without x/y/z.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} body
 * @returns {PointCloudResult}
 */
function parse_pcd_ascii_range(head, body) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(body, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_pcd_ascii_range(ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.parse_pcd_ascii_range = parse_pcd_ascii_range;

/**
 * `DATA binary` rows `first_row..`, decoded from those rows' bytes alone
 * (`body`; whole records only) with the header read from `head`.
 *
 * Source row indices are absolute. A range that kept every row reports
 * `source_rows_identity` with no indices instead: the caller expands that to
 * `first_row..first_row + rows` when another range dropped a row, so the
 * ranges of a file join into exactly what `parse_pcd` returns.
 *
 * # Errors
 *
 * A header that is incomplete or not `DATA binary`.
 * @param {Uint8Array | number[]} head
 * @param {Uint8Array | number[]} body
 * @param {number} first_row
 * @returns {PointCloudResult}
 */
function parse_pcd_binary_range(head, body, first_row) {
    const val3 = +first_row;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(body, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_pcd_binary_range(ptr0, len0, ptr1, len1, val3);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.parse_pcd_binary_range = parse_pcd_binary_range;

/**
 * Parse a PLY file in either encoding, with faces, scalar fields and 3DGS
 * colour synthesis.
 * @param {Uint8Array | number[]} data
 * @returns {PlyResult}
 */
function parse_ply(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_ply(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PlyResult.__wrap(ret[0]);
}
exports.parse_ply = parse_ply;

/**
 * Parse a PLY already sitting in wasm memory at `ptr`/`len`.
 *
 * The `&[u8]` entry point above makes wasm-bindgen copy the whole file across
 * the boundary first, which on a 200 MB point cloud costs more than the parse.
 * The caller can instead `alloc` a buffer, stream the file straight into it,
 * and parse it where it lies.
 *
 * # Safety
 * `ptr`/`len` must describe a buffer returned by `alloc` and still live.
 * @param {number} ptr
 * @param {number} len
 * @returns {PlyResult}
 */
function parse_ply_at(ptr, len) {
    const ret = wasm.parse_ply_at(ptr, len);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PlyResult.__wrap(ret[0]);
}
exports.parse_ply_at = parse_ply_at;

/**
 * Parse a PTS point cloud. PTS has an optional leading count line + comments
 * (both have < 3 numeric columns, so `parse_rows` skips them automatically),
 * then rows auto-detected from the first data row:
 *   3 → x y z · 4 → x y z intensity · 6 → x y z r g b ·
 *   7 → x y z intensity r g b (Open3D default) ·
 *   9 → x y z r g b nx ny nz.
 * PTS colors are always 0-255 integers, so `ColorMode::Byte` is forced rather
 * than left to the value heuristic — otherwise a dark row like `1 1 1` would
 * be read as 0..1 floats and turn white.
 * @param {Uint8Array | number[]} data
 * @returns {PointCloudResult}
 */
function parse_pts(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_pts(ptr0, len0);
    return PointCloudResult.__wrap(ret);
}
exports.parse_pts = parse_pts;

/**
 * Parse a run of whole lines (starting at a line boundary) with a layout from
 * [`plan_rows`].
 * @param {Uint8Array | number[]} data
 * @param {Uint8Array | number[]} layout
 * @param {number} color
 * @returns {PointCloudResult}
 */
function parse_row_range(data, layout, color) {
    const val3 = +color;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray8ToWasm0(layout, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_row_range(ptr0, len0, ptr1, len1, val3);
    return PointCloudResult.__wrap(ret);
}
exports.parse_row_range = parse_row_range;

/**
 * Parse an STL file, binary or ASCII.
 * @param {Uint8Array | number[]} data
 * @returns {MeshResult}
 */
function parse_stl(data) {
    const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.parse_stl(ptr0, len0);
    return MeshResult.__wrap(ret);
}
exports.parse_stl = parse_stl;

/**
 * @param {Uint8Array | number[]} data
 * @param {string} options
 * @returns {PointCloudResult}
 */
function parse_text_table(data, options) {
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passStringToWasm0(options, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_text_table(ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.parse_text_table = parse_text_table;

/**
 * Parse XYZ / XYZN / XYZRGB. For plain "xyz" the layout is auto-detected from
 * the first valid row (3 = xyz, 4 = xyz+intensity, 6 = xyz+rgb). Comma- and
 * semicolon-separated rows are accepted as well.
 * @param {Uint8Array | number[]} data
 * @param {string} variant
 * @param {string} color_mode
 * @returns {PointCloudResult}
 */
function parse_xyz(data, variant, color_mode) {
    let ptr0, len0, ptr1, len1, ptr2, len2;
    try {
        ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passStringToWasm0(variant, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passStringToWasm0(color_mode, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len2 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.parse_xyz(ptr0, len0, ptr1, len1, ptr2, len2);
    return PointCloudResult.__wrap(ret);
}
exports.parse_xyz = parse_xyz;

/**
 * Where a `DATA ascii` PCD's rows start and how many it declares, as JSON
 * `{"dataStart","rows"}` (`rows` 0: no limit), so the caller can cut them at
 * line starts for several workers (`parse_pcd_ascii_range`). Empty for any
 * other encoding, a header without x/y/z, or when `head` does not hold the
 * whole header.
 * @param {Uint8Array | number[]} head
 * @returns {string}
 */
function pcd_ascii_plan(head) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.pcd_ascii_plan(ptr0, len0);
        deferred2_0 = ret[0];
        deferred2_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}
exports.pcd_ascii_plan = pcd_ascii_plan;

/**
 * Where a `DATA binary` PCD's records are, as JSON
 * `{"dataStart","stride","rows"}`, so the caller can split them into row
 * ranges for several workers (`parse_pcd_binary_range`). Empty for any other
 * encoding, or when `head` does not hold the whole header.
 * @param {Uint8Array | number[]} head
 * @returns {string}
 */
function pcd_binary_plan(head) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.pcd_binary_plan(ptr0, len0);
        deferred2_0 = ret[0];
        deferred2_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}
exports.pcd_binary_plan = pcd_binary_plan;

/**
 * Visit `positions` (xyz f32 triples whose first point has cloud index
 * `first_index`) and update `state` with the front-most point whose rendered
 * footprint covers the cursor. `mvp` and `world` are column-major 4x4
 * matrices; `planes` holds clipping planes as (nx, ny, nz, constant) and a
 * point on the negative side of any plane is skipped.
 * @param {Float32Array | number[]} positions
 * @param {number} first_index
 * @param {Float64Array | number[]} mvp
 * @param {Float64Array | number[]} world
 * @param {Float64Array | number[]} planes
 * @param {Float64Array | number[]} params
 * @param {Float64Array} state
 */
function pick_points_screen_space(positions, first_index, mvp, world, planes, params, state) {
    const val7 = +first_index;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5;
    try {
        ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF64ToWasm0(mvp, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF64ToWasm0(world, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArrayF64ToWasm0(planes, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passArrayF64ToWasm0(params, wasm.__wbindgen_malloc);
        len4 = WASM_VECTOR_LEN;
        ptr5 = passArrayF64ToWasm0(state, wasm.__wbindgen_malloc);
        len5 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 8, 8); }
        if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 8, 8); }
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 8, 8); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    wasm.pick_points_screen_space(ptr0, len0, val7, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, state);
}
exports.pick_points_screen_space = pick_points_screen_space;

/**
 * Decide how a text point cloud's rows are read, from the start of the file.
 *
 * `format` is `xyz`, `xyzn`, `xyzrgb`, `pts`, `ply` or `pcd`; `color_mode`
 * is the caller's `byte`/`unit` decision for XYZRGB (ignored elsewhere).
 * Returns JSON - `{"layout":[..],"color":c,"start":offset,"expected":n}` - or
 * plus, for a PLY, `"fields"` (the names of the layout's scalar columns) and
 * `"header"` (its format, version and comments) - or
 * an empty string when the sample is not enough to decide (a header longer
 * than the sample) or the file is not a plain point table (binary data, a
 * PLY with faces); the caller then uses the sequential parser.
 * @param {Uint8Array | number[]} head
 * @param {string} format
 * @param {string} color_mode
 * @returns {string}
 */
function plan_rows(head, format, color_mode) {
    let deferred4_0;
    let deferred4_1;
    try {
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(format, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passStringToWasm0(color_mode, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.plan_rows(ptr0, len0, ptr1, len1, ptr2, len2);
        deferred4_0 = ret[0];
        deferred4_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
    }
}
exports.plan_rows = plan_rows;

/**
 * `3 a b c` face lines for consecutive index triples; a trailing partial
 * triple is left out, as the header counts only whole ones.
 * @param {Uint32Array | number[]} indices
 * @returns {Uint8Array}
 */
function ply_ascii_triangle_lines(indices) {
    const ptr0 = passArray32ToWasm0(indices, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.ply_ascii_triangle_lines(ptr0, len0);
    var v2 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v2;
}
exports.ply_ascii_triangle_lines = ply_ascii_triangle_lines;

/**
 * One block of `x y z [r g b] [nx ny nz] [fields...]` lines.
 *
 * * `matrix` is the object's column-major `matrixWorld`, `origin` the source
 *   origin added after it; `wide` prints coordinates as doubles.
 * * One colour slice is non-empty: 8-bit levels are written as they are,
 *   16-bit and float ones are scaled to 0..255 and rounded as `Math.round`.
 * * One normal slice is non-empty when normals are written; snorm16 normals
 *   are divided by 32767 first. `normal_matrix` is three.js' column-major
 *   normal matrix; each normal keeps its length.
 * * `fields` holds `field_count` scalar fields one after another, each one
 *   value per vertex of this block.
 * @param {Float32Array | number[]} positions
 * @param {Float64Array | number[]} matrix
 * @param {Float64Array | number[]} origin
 * @param {boolean} wide
 * @param {Uint8Array | number[]} colors_u8
 * @param {Uint16Array | number[]} colors_u16
 * @param {Float32Array | number[]} colors_f32
 * @param {Int16Array | number[]} normals_i16
 * @param {Float32Array | number[]} normals_f32
 * @param {Float64Array | number[]} normal_matrix
 * @param {Float64Array | number[]} fields
 * @param {number} field_count
 * @returns {Uint8Array}
 */
function ply_ascii_vertex_lines(positions, matrix, origin, wide, colors_u8, colors_u16, colors_f32, normals_i16, normals_f32, normal_matrix, fields, field_count) {
    const val11 = +wide;
    const val12 = +field_count;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9;
    try {
        ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF64ToWasm0(matrix, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF64ToWasm0(origin, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArray8ToWasm0(colors_u8, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passArray16ToWasm0(colors_u16, wasm.__wbindgen_malloc);
        len4 = WASM_VECTOR_LEN;
        ptr5 = passArrayF32ToWasm0(colors_f32, wasm.__wbindgen_malloc);
        len5 = WASM_VECTOR_LEN;
        ptr6 = passArray16ToWasm0(normals_i16, wasm.__wbindgen_malloc);
        len6 = WASM_VECTOR_LEN;
        ptr7 = passArrayF32ToWasm0(normals_f32, wasm.__wbindgen_malloc);
        len7 = WASM_VECTOR_LEN;
        ptr8 = passArrayF64ToWasm0(normal_matrix, wasm.__wbindgen_malloc);
        len8 = WASM_VECTOR_LEN;
        ptr9 = passArrayF64ToWasm0(fields, wasm.__wbindgen_malloc);
        len9 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr9) { wasm.__wbindgen_free(ptr9, len9 * 8, 8); }
        if (ptr8) { wasm.__wbindgen_free(ptr8, len8 * 8, 8); }
        if (ptr7) { wasm.__wbindgen_free(ptr7, len7 * 4, 4); }
        if (ptr6) { wasm.__wbindgen_free(ptr6, len6 * 2, 2); }
        if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 4, 4); }
        if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 2, 2); }
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 8, 8); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 8, 8); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.ply_ascii_vertex_lines(ptr0, len0, ptr1, len1, ptr2, len2, val11, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7, ptr8, len8, ptr9, len9, val12);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v13 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v13;
}
exports.ply_ascii_vertex_lines = ply_ascii_vertex_lines;

/**
 * @param {Float32Array | number[]} source
 * @param {Float32Array | number[]} target
 * @param {number} radius
 * @param {boolean} paired
 * @returns {Float32Array}
 */
function point_distances(source, target, radius, paired) {
    const val3 = +radius;
    const val4 = +paired;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(target, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.point_distances(ptr0, len0, ptr1, len1, val3, val4);
    var v5 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v5;
}
exports.point_distances = point_distances;

/**
 * Coarse sweep and/or ICP refinement, per `settings_json`.
 *
 * `source` and `target` are flat xyz triples in world space. Returns
 * `undefined` when nothing could be registered.
 * @param {Float32Array | number[]} source
 * @param {Float32Array | number[]} target
 * @param {string} settings_json
 * @returns {RegistrationResult | undefined}
 */
function register_pair(source, target, settings_json) {
    let ptr0, len0, ptr1, len1, ptr2, len2;
    try {
        ptr0 = passArrayF32ToWasm0(source, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(target, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passStringToWasm0(settings_json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len2 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.register_pair(ptr0, len0, ptr1, len1, ptr2, len2);
    return ret === 0 ? undefined : RegistrationResult.__wrap(ret);
}
exports.register_pair = register_pair;

/**
 * A streaming row parser preset with a layout from [`plan_rows`] and room
 * for about `rows_hint` rows, for one
 * range of a file: push the range in chunks of any size (lines may straddle
 * them), then `finish`. Holding only the current chunk is what keeps eight
 * parallel workers from each copying their whole slice into wasm memory -
 * which never shrinks.
 * @param {Uint8Array | number[]} layout
 * @param {number} color
 * @param {number} rows_hint
 * @param {boolean | null} [skip_non_finite]
 * @returns {StreamParser}
 */
function row_stream(layout, color, rows_hint, skip_non_finite) {
    const val2 = +color;
    const val3 = +rows_hint;
    const ptr0 = passArray8ToWasm0(layout, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.row_stream(ptr0, len0, val2, val3, isLikeNone(skip_non_finite) ? 0xFFFFFF : skip_non_finite ? 1 : 0);
    return StreamParser.__wrap(ret);
}
exports.row_stream = row_stream;

/**
 * @param {any} file
 * @param {number} len
 * @param {number} fields
 * @param {Uint32Array | number[]} ids
 * @returns {PointCloudResult}
 */
function sample_bin(file, len, fields, ids) {
    const val2 = +len;
    const val3 = +fields;
    const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.sample_bin(file, val2, val3, ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.sample_bin = sample_bin;

/**
 * @param {any} file
 * @param {number} len
 * @param {Uint32Array} ids
 * @returns {LidarScanResult}
 */
function sample_e57(file, len, ids) {
    const val2 = +len;
    var ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_malloc);
    var len0 = WASM_VECTOR_LEN;
    const ret = wasm.sample_e57(file, val2, ptr0, len0, ids);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LidarScanResult.__wrap(ret[0]);
}
exports.sample_e57 = sample_e57;

/**
 * @param {any} file
 * @param {number} len
 * @returns {Uint32Array}
 */
function sample_e57_info(file, len) {
    const ret = wasm.sample_e57_info(file, len);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
}
exports.sample_e57_info = sample_e57_info;

/**
 * Use the same ordered row numbers for matching clouds in any file format.
 * @param {number} total
 * @param {number} wanted
 * @returns {Uint32Array}
 */
function sample_indices(total, wanted) {
    const ret = wasm.sample_indices(total, wanted);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v1 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v1;
}
exports.sample_indices = sample_indices;

/**
 * @param {any} file
 * @param {number} len
 * @param {Uint32Array | number[]} ids
 * @returns {LidarScanResult}
 */
function sample_las(file, len, ids) {
    const val2 = +len;
    const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.sample_las(file, val2, ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return LidarScanResult.__wrap(ret[0]);
}
exports.sample_las = sample_las;

/**
 * @param {any} file
 * @param {number} len
 * @param {Uint8Array | number[]} head
 * @param {Uint32Array | number[]} ids
 * @returns {NpyPointColumns}
 */
function sample_npy(file, len, head, ids) {
    const val3 = +len;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(ids, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.sample_npy(file, val3, ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return NpyPointColumns.__wrap(ret[0]);
}
exports.sample_npy = sample_npy;

/**
 * @param {Uint8Array | number[]} head
 * @param {number} len
 * @returns {Uint32Array}
 */
function sample_npy_info(head, len) {
    const val2 = +len;
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.sample_npy_info(ptr0, len0, val2);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v3 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v3;
}
exports.sample_npy_info = sample_npy_info;

/**
 * @param {any} file
 * @param {number} len
 * @param {Uint8Array | number[]} head
 * @param {Uint32Array | number[]} ids
 * @returns {PointCloudResult}
 */
function sample_pcd(file, len, head, ids) {
    const val3 = +len;
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArray32ToWasm0(ids, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.sample_pcd(file, val3, ptr0, len0, ptr1, len1);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.sample_pcd = sample_pcd;

/**
 * @param {Uint8Array | number[]} head
 * @returns {Uint32Array}
 */
function sample_pcd_info(head) {
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.sample_pcd_info(ptr0, len0);
    if (ret[3]) {
        throw takeFromExternrefTable0(ret[2]);
    }
    var v2 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v2;
}
exports.sample_pcd_info = sample_pcd_info;

/**
 * Sampling skips the archive's photographs. Read and project one XCOL at a
 * time, numbering real returns in the same order as the full scan decoder.
 * @param {any} file
 * @param {number} len
 * @param {Uint32Array | number[]} ids
 * @returns {PointCloudResult}
 */
function sample_stonex(file, len, ids) {
    const val2 = +len;
    const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.sample_stonex(file, val2, ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.sample_stonex = sample_stonex;

/**
 * @param {any} file
 * @param {number} len
 * @param {Uint8Array | number[]} head
 * @param {string} kind
 * @param {string} color
 * @param {Uint32Array | number[]} ids
 * @returns {PointCloudResult}
 */
function sample_text(file, len, head, kind, color, ids) {
    const val5 = +len;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
    try {
        ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passStringToWasm0(kind, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passStringToWasm0(color, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArray32ToWasm0(ids, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 4, 4); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
        throw e;
    }
    const ret = wasm.sample_text(file, val5, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PointCloudResult.__wrap(ret[0]);
}
exports.sample_text = sample_text;

/**
 * @param {any} file
 * @param {number} len
 * @param {Uint8Array | number[]} head
 * @returns {number}
 */
function sample_text_count(file, len, head) {
    const val2 = +len;
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.sample_text_count(file, val2, ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return ret[0] >>> 0;
}
exports.sample_text_count = sample_text_count;

/**
 * The values below which `low` and `high` (0 to 1) of the finite values lie;
 * empty when there are none. A few outliers move these far less than the
 * minimum and maximum.
 * @param {Float32Array | number[]} values
 * @param {number} low
 * @param {number} high
 * @returns {Float32Array}
 */
function scalar_percentiles(values, low, high) {
    const val2 = +low;
    const val3 = +high;
    const ptr0 = passArrayF32ToWasm0(values, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.scalar_percentiles(ptr0, len0, val2, val3);
    var v4 = getArrayF32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v4;
}
exports.scalar_percentiles = scalar_percentiles;

/**
 * Bounded attribute discovery: continuous fields never produce huge tool replies.
 *
 * Categories are keyed on the float's bits. For finite `f32`, `to_string` is
 * the shortest round-trip text, so two values print alike exactly when their
 * bits match (`-0` and `0` stay apart). Only the emitted categories are
 * formatted; the `BTreeMap` then orders them by that text as before.
 * @param {Float32Array | number[]} values
 * @returns {string}
 */
function scalar_summary(values) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ptr0 = passArrayF32ToWasm0(values, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.scalar_summary(ptr0, len0);
        deferred2_0 = ret[0];
        deferred2_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}
exports.scalar_summary = scalar_summary;

/**
 * @param {Float32Array | number[]} positions
 * @param {Float32Array | number[]} values
 * @param {Float32Array | number[]} accepted
 * @param {Float64Array | number[]} matrix
 * @param {Float64Array | number[]} bounds
 * @param {Float64Array | number[]} plane
 * @returns {Uint32Array}
 */
function select_point_indices(positions, values, accepted, matrix, bounds, plane) {
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5;
    try {
        ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(values, wasm.__wbindgen_malloc);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF32ToWasm0(accepted, wasm.__wbindgen_malloc);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArrayF64ToWasm0(matrix, wasm.__wbindgen_malloc);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passArrayF64ToWasm0(bounds, wasm.__wbindgen_malloc);
        len4 = WASM_VECTOR_LEN;
        ptr5 = passArrayF64ToWasm0(plane, wasm.__wbindgen_malloc);
        len5 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr5) { wasm.__wbindgen_free(ptr5, len5 * 8, 8); }
        if (ptr4) { wasm.__wbindgen_free(ptr4, len4 * 8, 8); }
        if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 8, 8); }
        if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 4, 4); }
        if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 4, 4); }
        throw e;
    }
    const ret = wasm.select_point_indices(ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5);
    var v7 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v7;
}
exports.select_point_indices = select_point_indices;

/**
 * A merge of a binary STL with `facets` facets whose first 80 bytes `head`
 * holds; its parts have `vertices` vertices between them, `unique` of them
 * new.
 * @param {Uint8Array | number[]} head
 * @param {number} facets
 * @param {number} vertices
 * @param {number} unique
 * @returns {StlFirstsMerge}
 */
function stl_firsts_merge(head, facets, vertices, unique) {
    const val2 = +facets;
    const val3 = +vertices;
    const val4 = +unique;
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stl_firsts_merge(ptr0, len0, val2, val3, val4);
    return StlFirstsMerge.__wrap(ret);
}
exports.stl_firsts_merge = stl_firsts_merge;

/**
 * One facet range of a binary STL split for welding on several threads: push
 * its `facets` facets (`50 * facets` bytes, in pieces of any size), then
 * `finish`. `head` is the file's first 84 bytes, whose header may name a
 * Magics default colour. The part welds as a file of only its facets would;
 * [`StlVertexRange`] and [`StlFirstsMerge`] join the parts into the mesh of
 * the whole file.
 * @param {Uint8Array | number[]} head
 * @param {number} facets
 * @returns {StlStream}
 */
function stl_part_stream(head, facets) {
    const val2 = +facets;
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stl_part_stream(ptr0, len0, val2);
    return StlStream.__wrap(ret);
}
exports.stl_part_stream = stl_part_stream;

/**
 * A stream for a binary STL whose first bytes (at least 1024, or the whole
 * file) are `head` and whose length is `total_len`; push everything after
 * the 84-byte header. `None` for a file [`parse_stl`] would read as ASCII, or
 * one too short to hold a header.
 * @param {Uint8Array | number[]} head
 * @param {number} total_len
 * @returns {StlStream | undefined}
 */
function stl_stream(head, total_len) {
    const val2 = +total_len;
    const ptr0 = passArray8ToWasm0(head, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stl_stream(ptr0, len0, val2);
    return ret === 0 ? undefined : StlStream.__wrap(ret);
}
exports.stl_stream = stl_stream;

/**
 * A welded part's vertices grouped by the hash range of their weld keys, so
 * that each range's [`StlVertexRange`] is handed its own vertices only
 * (`scan_numbered`) instead of reading every part whole: `buckets + 1`
 * offsets into the rest, then the part's vertex numbers, range by range,
 * each range in the part's order.
 * @param {Float32Array | number[]} positions
 * @param {number} buckets
 * @returns {Uint32Array}
 */
function stl_vertex_buckets(positions, buckets) {
    const val2 = +buckets;
    const ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stl_vertex_buckets(ptr0, len0, val2);
    var v3 = getArrayU32FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 4, 4);
    return v3;
}
exports.stl_vertex_buckets = stl_vertex_buckets;

/**
 * Range `bucket` of `buckets` of the vertices of a binary STL's parts, of
 * which there are `vertices` between them (to size the range's table).
 * @param {number} bucket
 * @param {number} buckets
 * @param {number} vertices
 * @returns {StlVertexRange}
 */
function stl_vertex_range(bucket, buckets, vertices) {
    const ret = wasm.stl_vertex_range(bucket, buckets, vertices);
    return StlVertexRange.__wrap(ret);
}
exports.stl_vertex_range = stl_vertex_range;

/**
 * Demosaics one X3I frame.
 *
 * `pixels` is the raw GRBG plane for this frame alone. Exposed while the port
 * is in progress so the TypeScript decode can be compared against this one on
 * real frames; the colour pass will call it internally rather than handing
 * images back across the boundary.
 * @param {Uint8Array | number[]} pixels
 * @param {number} raw_width
 * @param {number} raw_height
 * @param {number} image_width
 * @param {number} image_height
 * @returns {StonexRgbImage}
 */
function stonex_decode_frame(pixels, raw_width, raw_height, image_width, image_height) {
    const val2 = +raw_width;
    const val3 = +raw_height;
    const val4 = +image_width;
    const val5 = +image_height;
    const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stonex_decode_frame(ptr0, len0, val2, val3, val4, val5);
    return StonexRgbImage.__wrap(ret);
}
exports.stonex_decode_frame = stonex_decode_frame;

/**
 * Decodes one X3R record's points.
 *
 * `record` is the member's bytes on their own. Exposed while the port is in
 * progress so the TypeScript decoder can be checked against this one on the
 * real archives.
 * @param {Uint8Array | number[]} record
 * @returns {StonexScanPoints}
 */
function stonex_decode_scan(record) {
    const ptr0 = passArray8ToWasm0(record, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stonex_decode_scan(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return StonexScanPoints.__wrap(ret[0]);
}
exports.stonex_decode_scan = stonex_decode_scan;

/**
 * Decodes a scan whose layout was already validated and counted by the archive
 * parser. Avoids scanning every range a second time merely to rediscover the
 * same valid-point count before decoding it.
 * @param {Uint8Array | number[]} record
 * @param {number} columns
 * @param {number} rows
 * @param {number} column_offset
 * @param {number} column_stride
 * @param {number} valid_points
 * @returns {StonexScanPoints}
 */
function stonex_decode_scan_known_layout(record, columns, rows, column_offset, column_stride, valid_points) {
    const val2 = +columns;
    const val3 = +rows;
    const val4 = +column_offset;
    const val5 = +column_stride;
    const val6 = +valid_points;
    const ptr0 = passArray8ToWasm0(record, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stonex_decode_scan_known_layout(ptr0, len0, val2, val3, val4, val5, val6);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return StonexScanPoints.__wrap(ret[0]);
}
exports.stonex_decode_scan_known_layout = stonex_decode_scan_known_layout;

/**
 * The trigonometry `decode_points` uses for a scan, so another thread can
 * rebuild its positions from raw ranges with the same bits: each row's
 * elevation sine and cosine, then each column's azimuth sine and cosine, as
 * `[row_sin.., row_cos.., azimuth_sin.., azimuth_cos..]`.
 *
 * Positions are 12 bytes a point and a range, row and pulse width only 8, so
 * a host sends the latter and the viewer multiplies them out; the products
 * are IEEE operations, identical on both sides, but `sin` and `cos` are not
 * guaranteed to be - hence the tables come from here.
 * @param {Float64Array | number[]} column_azimuths
 * @param {number} rows
 * @returns {Float64Array}
 */
function stonex_scan_trig(column_azimuths, rows) {
    const val2 = +rows;
    const ptr0 = passArrayF64ToWasm0(column_azimuths, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stonex_scan_trig(ptr0, len0, val2);
    var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
    return v3;
}
exports.stonex_scan_trig = stonex_scan_trig;
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg_Error_208446807d0d1e30: function(arg0, arg1) {
            const ret = Error(getStringFromWasm0(arg0, arg1));
            return ret;
        },
        __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function(arg0, arg1, arg2) {
            new Uint8Array(arg2.buffer, arg2.byteOffset, arg2.byteLength).set(getArrayU8FromWasm0(arg0, arg1));
        },
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_read_4aaeae337ee45438: function() { return handleError(function (arg0, arg1, arg2, arg3) {
            const ret = arg1.read(arg2, arg3);
            const ptr1 = passArray8ToWasm0(ret, wasm.__wbindgen_malloc);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        }, arguments); },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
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
        "./pointcloud_parser_bg.js": import0,
    };
}

const CopcSelectionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_copcselection_free(ptr, 1));
const CopcTreeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_copctree_free(ptr, 1));
const E57ImageResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_e57imageresult_free(ptr, 1));
const E57ScanJobResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_e57scanjobresult_free(ptr, 1));
const IsosurfaceMeshFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_isosurfacemesh_free(ptr, 1));
const LasRangeResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_lasrangeresult_free(ptr, 1));
const LidarCollectionResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_lidarcollectionresult_free(ptr, 1));
const LidarScanResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_lidarscanresult_free(ptr, 1));
const MeshCheckFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_meshcheck_free(ptr, 1));
const MeshResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_meshresult_free(ptr, 1));
const NpyArrayResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_npyarrayresult_free(ptr, 1));
const NpyColorRgbaFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_npycolorrgba_free(ptr, 1));
const NpyPointColumnsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_npypointcolumns_free(ptr, 1));
const NrrdVolumeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_nrrdvolume_free(ptr, 1));
const ObjResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_objresult_free(ptr, 1));
const ObjStreamFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_objstream_free(ptr, 1));
const OffMergeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_offmerge_free(ptr, 1));
const OffPartFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_offpart_free(ptr, 1));
const OffStreamFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_offstream_free(ptr, 1));
const PlyResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_plyresult_free(ptr, 1));
const PlySampleReaderFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_plysamplereader_free(ptr, 1));
const PlyVertexStreamFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_plyvertexstream_free(ptr, 1));
const PointCloudResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pointcloudresult_free(ptr, 1));
const RegistrationResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_registrationresult_free(ptr, 1));
const StlFirstsMergeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stlfirstsmerge_free(ptr, 1));
const StlStreamFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stlstream_free(ptr, 1));
const StlVertexRangeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stlvertexrange_free(ptr, 1));
const StonexColourResultFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stonexcolourresult_free(ptr, 1));
const StonexColourSessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stonexcoloursession_free(ptr, 1));
const StonexPreviewFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stonexpreview_free(ptr, 1));
const StonexRgbImageFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stonexrgbimage_free(ptr, 1));
const StonexScanPointsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stonexscanpoints_free(ptr, 1));
const StonexStationSessionFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_stonexstationsession_free(ptr, 1));
const StreamParserFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_streamparser_free(ptr, 1));
const TextTableStreamFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_texttablestream_free(ptr, 1));
const VolumePointsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_volumepoints_free(ptr, 1));
const VoxelMeshFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_voxelmesh_free(ptr, 1));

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

const wasmPath = `${__dirname}/pointcloud_parser_bg.wasm`;
const wasmBytes = require('fs').readFileSync(wasmPath);
const wasmModule = new WebAssembly.Module(wasmBytes);
let wasmInstance = new WebAssembly.Instance(wasmModule, __wbg_get_imports());
let wasm = wasmInstance.exports;
wasm.__wbindgen_start();
