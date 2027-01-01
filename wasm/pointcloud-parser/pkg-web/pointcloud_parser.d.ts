/* tslint:disable */
/* eslint-disable */

/**
 * The nodes a view needs, coarse and near ones first.
 */
export class CopcSelection {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_nodes(): Uint32Array;
    /**
     * Hierarchy pages to read for this view, as (offset, size) pairs.
     */
    take_pages(): Float64Array;
    /**
     * Whether the point budget cut the selection short of the view's detail.
     */
    readonly limited: boolean;
}

/**
 * The octree of one COPC file, as far as its hierarchy pages have been read.
 */
export class CopcTree {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Add one hierarchy page, read from `offset`.
     *
     * # Errors
     * Fails on entries no octree could hold.
     */
    add_page(offset: number, bytes: Uint8Array | number[]): void;
    /**
     * Open a file from its first bytes, up to the point data.
     *
     * # Errors
     * Fails when the file is not COPC, or its header is damaged.
     */
    constructor(head: Uint8Array | number[], file_len: number);
    /**
     * For each of the loaded `nodes` its level, then its eight children: the
     * child's place in `nodes`, -1 when the file has nothing there, or -2 when
     * it has points that are not loaded.
     */
    node_children(nodes: Uint32Array | number[]): Int32Array;
    /**
     * Lower corner and size of each node's cube, four numbers each.
     */
    node_cubes(nodes: Uint32Array | number[]): Float64Array;
    /**
     * Byte offset, byte size and point count of each of the `nodes`.
     */
    node_ranges(nodes: Uint32Array | number[]): Float64Array;
    /**
     * What the reader needs to know about the file, as JSON (`CopcPlan`).
     *
     * # Errors
     * Never in practice; the plan is plain data.
     */
    plan_json(): string;
    /**
     * The nodes to show from `eye` through the frustum `planes` (six inward
     * planes, four numbers each), both relative to the source origin.
     * `pixels` is how many pixels one unit covers at distance one; detail is
     * refined until points lie `min_gap` pixels apart or `budget` is reached.
     */
    select(eye: Float64Array | number[], planes: Float64Array | number[], pixels: number, min_gap: number, budget: number): CopcSelection;
    /**
     * Points of the root lie this far apart; each level halves it.
     */
    readonly spacing: number;
}

/**
 * An embedded E57 JPEG/PNG representation and its optional PNG validity mask.
 * Encoded bytes are kept encoded across the WASM boundary so callers can
 * decode one image at a time instead of retaining every full-resolution RGB
 * buffer.
 */
export class E57ImageResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_data(): Uint8Array;
    take_mask(): Uint8Array;
    readonly metadata_json: string;
}

/**
 * One scan decoded on its own, with the errors it produced.
 */
export class E57ScanJobResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The decoded scan; `undefined` when the scan could not be decoded.
     */
    take_scan(): LidarScanResult | undefined;
    readonly errors_json: string;
}

/**
 * A triangle mesh, ready for a `BufferGeometry`.
 */
export class IsosurfaceMesh {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_gradient_magnitudes(): Float32Array;
    take_indices(): Uint32Array;
    take_normals(): Float32Array;
    take_positions(): Float32Array;
    /**
     * The decimation actually used, so callers can report what they rendered.
     */
    readonly step: Uint32Array;
    readonly triangle_count: number;
    readonly vertex_count: number;
}

/**
 * One range of a LAS/LAZ file, decoded. Colours stay 16-bit: whether they
 * are 8-bit-in-16-bit is a decision over the whole file (see
 * [`las_colors_are_16_bit`]).
 */
export class LasRangeResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    bounds(): Float32Array;
    take_classification(): Uint8Array;
    /**
     * The colours read as true 16-bit values, as bytes.
     */
    take_colors_high(): Uint8Array;
    /**
     * The colours read as 8-bit values in 16-bit fields. Empty when this
     * range alone settles that the file's colours are 16-bit.
     */
    take_colors_low(): Uint8Array;
    /**
     * The values of Extra Bytes dimension `index`; empty once taken.
     */
    take_extra_field(index: number): Float32Array;
    take_gps_time(): Float32Array;
    take_intensity(): Uint16Array;
    take_number_of_returns(): Uint8Array;
    take_point_source_id(): Uint16Array;
    take_positions(): Float32Array;
    take_return_number(): Uint8Array;
    take_scan_angle(): Float32Array;
    take_user_data(): Uint8Array;
    readonly color_channels_above_byte: number;
    /**
     * The names of the file's Extra Bytes dimensions, as a JSON array.
     */
    readonly extra_field_names_json: string;
    readonly max_color: number;
}

export class LidarCollectionResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_image(index: number): E57ImageResult;
    take_scan(index: number): LidarScanResult;
    readonly errors_json: string;
    readonly image_count: number;
    readonly scan_count: number;
}

/**
 * A single decoded LAS/LAZ cloud or E57 scan. Buffers are moved to JS with
 * `take_*`, avoiding an additional Rust-side clone at the WASM boundary.
 */
export class LidarScanResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    bbox(): Float32Array;
    source_origin(): Float64Array;
    take_classification(): Float32Array;
    take_colors(): Uint8Array;
    take_column_index(): Float32Array;
    /**
     * The values of Extra Bytes dimension `index`; empty once taken.
     */
    take_extra_field(index: number): Float32Array;
    take_gps_time(): Float32Array;
    take_intensity(): Float32Array;
    take_number_of_returns(): Float32Array;
    take_point_source_id(): Float32Array;
    take_positions(): Float32Array;
    take_return_number(): Float32Array;
    take_row_index(): Float32Array;
    take_scan_angle(): Float32Array;
    take_user_data(): Float32Array;
    /**
     * The names of the file's Extra Bytes dimensions, as a JSON array.
     */
    readonly extra_field_names_json: string;
    readonly has_colors: boolean;
    readonly metadata_json: string;
    readonly name: string;
    readonly source_count: number;
    readonly vertex_count: number;
}

export class MeshCheck {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    closed: boolean;
    /**
     * Triangles with two equal corners, or a corner that is not a number; they are left out.
     */
    degenerate_triangles: number;
    /**
     * Edges whose two triangles face opposite sides.
     */
    flipped_edges: number;
    /**
     * Edges with a triangle on one side only.
     */
    open_edges: number;
    /**
     * Edges shared by three or more triangles.
     */
    shared_edges: number;
    /**
     * Negative when the triangles face inwards; meaningful only for a closed mesh.
     */
    signed_volume: number;
    surface_area: number;
}

/**
 * A parsed triangle mesh. Buffers are moved out with the `take_*` methods.
 */
export class MeshResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_colors(): Uint8Array;
    take_indices(): Uint32Array;
    take_normals(): Float32Array;
    /**
     * Vertices to draw as points beside the triangles.
     */
    take_point_indices(): Uint32Array;
    take_positions(): Float32Array;
    readonly has_colors: boolean;
    readonly has_normals: boolean;
    readonly metadata_json: string;
    readonly triangle_count: number;
    readonly vertex_count: number;
}

/**
 * One array, decoded to f32.
 */
export class NpyArrayResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * RGB bytes per point; empty unless a record array has colour fields.
     */
    take_colors(): Uint8Array;
    /**
     * Intensity per point; empty unless a record array has that field.
     */
    take_intensity(): Float32Array;
    take_values(): Float32Array;
    /**
     * The NumPy descr string, e.g. `<f4`.
     */
    readonly dtype: string;
    /**
     * Empty for a plain `.npy`; the archive key for a member of an `.npz`.
     */
    readonly name: string;
    readonly shape: Uint32Array;
}

/**
 * A NumPy image as 8-bit RGBA, for colouring a depth file.
 */
export class NpyColorRgba {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * One-shot move of the RGBA bytes (width * height * 4).
     */
    take_rgba(): Uint8Array;
    height: number;
    width: number;
}

/**
 * Columns of an `(N, 4)` or `(N, 6)` point array beyond x, y and z.
 */
export class NpyPointColumns {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * RGB bytes per point; empty for four columns.
     */
    take_colors(): Uint8Array;
    /**
     * Intensity per point; empty for six columns.
     */
    take_intensity(): Float32Array;
    take_positions(): Float32Array;
}

/**
 * A decoded volume, handed to JS as f32 samples plus its header facts.
 */
export class NrrdVolume {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_samples(): Float32Array;
    readonly channels: number;
    readonly ijk_to_world: Float64Array;
    /**
     * Header facts as JSON: every field, plus the units and range the viewer
     * reads back out of them.
     */
    readonly metadata_json: string;
    readonly sizes: Uint32Array;
}

/**
 * A parsed OBJ. Buffers are moved out with the `take_*` methods.
 */
export class ObjResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * 8-bit RGB per vertex: 0-1 colours are scaled, 0-255 colours kept.
     */
    take_colors(): Uint8Array;
    take_face_materials(): Uint32Array;
    take_face_sizes(): Uint32Array;
    take_indices(): Uint32Array;
    take_line_indices(): Uint32Array;
    take_line_materials(): Uint32Array;
    take_normals(): Float32Array;
    take_point_indices(): Uint32Array;
    take_point_materials(): Uint32Array;
    take_positions(): Float32Array;
    readonly current_material: string;
    readonly face_count: number;
    /**
     * Whether any vertex carried a colour.
     */
    readonly has_colors: boolean;
    readonly material_file: string;
    readonly material_names: string[];
    readonly normal_count: number;
    readonly texcoord_count: number;
    readonly vertex_count: number;
}

/**
 * An OBJ fed in pieces: the same result as [`parse_obj`] without the whole
 * file in wasm memory, which never shrinks. Only a line split across two
 * pieces is copied.
 */
export class ObjStream {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The parsed file.
     *
     * # Errors
     * As [`parse_obj`], for the file's last line.
     */
    finish(): ObjResult;
    /**
     * A stream for a file of `total_len` bytes (sizes the first allocation).
     */
    constructor(total_len: number);
    /**
     * The next bytes of the file.
     *
     * # Errors
     * As [`parse_obj`], at the line that fails.
     */
    push(bytes: Uint8Array | number[]): void;
}

/**
 * The ranges of a text OFF joined, in file order, into the [`parse_off`]
 * mesh. Made by [`off_merge`].
 */
export class OffMerge {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The next range's buffers, as [`OffPart`] gave them.
     *
     * # Errors
     * When `comments_json` is not a JSON list of strings.
     */
    add_part(positions: Float32Array | number[], normals: Float32Array | number[], color_tokens: Float64Array | number[], indices: Uint32Array | number[], triangle_colors: Float64Array | number[], flags: number, comments_json: string): void;
    /**
     * The joined mesh.
     *
     * # Errors
     * As [`parse_off`].
     */
    finish(): MeshResult;
}

/**
 * One range of a text OFF ([`off_parse_range`]), for [`OffMerge`]. Vertex
 * and face colours are kept as written, since their scale is decided over
 * the whole file.
 */
export class OffPart {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_color_tokens(): Float64Array;
    take_indices(): Uint32Array;
    take_normals(): Float32Array;
    take_positions(): Float32Array;
    take_triangle_colors(): Float64Array;
    /**
     * Comments the range read (only rows near the header keep them), as JSON.
     */
    readonly comments_json: string;
    readonly flags: number;
}

/**
 * A text OFF pushed in pieces: the same mesh as [`parse_off`] without a copy
 * of the whole file in WebAssembly memory. Made by [`off_stream`].
 */
export class OffStream {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The parsed mesh.
     *
     * # Errors
     * As [`parse_off`].
     */
    finish(): MeshResult;
    /**
     * The next bytes of the file.
     *
     * # Errors
     * As [`parse_off`], at the line that fails.
     */
    push(bytes: Uint8Array | number[]): void;
}

/**
 * Parsed PLY, handed to JS. Large buffers move out with the `take_*` methods.
 */
export class PlyResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * [min_x, min_y, min_z, max_x, max_y, max_z]
     */
    bbox(): Float32Array;
    take_colors(): Uint8Array;
    take_face_indices(): Uint32Array;
    /**
     * Vertices per face, parallel to the runs in `take_face_indices`.
     */
    take_face_sizes(): Uint32Array;
    take_intensity(): Float32Array;
    take_normals(): Float32Array;
    take_positions(): Float32Array;
    take_sample_indices(): Uint32Array;
    take_scalar_at(index: number): Float32Array;
    readonly face_count: number;
    readonly has_colors: boolean;
    readonly has_intensity: boolean;
    readonly has_normals: boolean;
    readonly is_gaussian_splat: boolean;
    /**
     * Header facts as JSON: format, version and comments.
     */
    readonly metadata_json: string;
    /**
     * Scalar-field names, in the order `take_scalar_at` expects.
     */
    readonly scalar_field_names: string[];
    readonly vertex_count: number;
}

/**
 * A reader accepts the header once and then arbitrary consecutive body slices.
 * It keeps one partial record, selected attributes and original vertex numbers.
 */
export class PlySampleReader {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    finish(): PlyResult;
    /**
     * Pass a maximum of zero for a header-only query.
     */
    static open(header: Uint8Array | number[], maximum: number): PlySampleReader;
    push(data: Uint8Array | number[]): void;
    /**
     * Minimum retained attributes and vertex buffers, excluding sample IDs,
     * decoder scratch, transfer buffers, renderer and driver overhead.
     */
    readonly minimum_bytes_per_point: number;
    readonly record_bytes: number;
    readonly vertex_count: number;
}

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
export class PlyVertexStream {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The alternative colours for the last chunk, until some sample exceeds
     * the default range. A null pointer means we have switched permanently.
     * The caller can then discard the old scale for earlier chunks as well.
     */
    alternate_colors_ptr(): number;
    /**
     * [min_x, min_y, min_z, max_x, max_y, max_z] over everything decoded.
     */
    bbox(): Float32Array;
    colors_ptr(): number;
    /**
     * Decode the first `records` records of the scratch buffer; returns how
     * many were decoded (never more than the header declared). The outputs
     * are then readable at the `*_ptr` addresses, `records` vertices long.
     */
    decode(records: number): number;
    /**
     * Where the caller writes the next records: room for `chunk_records`.
     * Valid until the next call into the module.
     */
    input_ptr(): number;
    intensity_ptr(): number;
    normals_ptr(): number;
    /**
     * `head` is the start of the file, through `end_header`. Undefined when
     * the file cannot be streamed (see the type).
     */
    static open(head: Uint8Array | number[]): PlyVertexStream | undefined;
    /**
     * When a later record can affect the colour scale, a caller must keep
     * both encodings until the scale is decided across all its streams.
     */
    static open_with_color_scale(head: Uint8Array | number[]): PlyVertexStream | undefined;
    positions_ptr(): number;
    scalar_ptr(index: number): number;
    /**
     * Records the scratch buffer holds; feed at most this many per `decode`.
     */
    readonly chunk_records: number;
    readonly data_start: number;
    /**
     * Vertices decoded so far.
     */
    readonly decoded: number;
    /**
     * The first vertex (1-based) with a non-finite coordinate, or 0.
     */
    readonly first_non_finite: number;
    readonly has_color_scale: boolean;
    readonly has_colors: boolean;
    readonly has_intensity: boolean;
    readonly has_normals: boolean;
    readonly is_gaussian_splat: boolean;
    readonly metadata_json: string;
    readonly scalar_field_names: string[];
    readonly stride: number;
    readonly vertex_count: number;
}

/**
 * Parsed point cloud, returned to JS. Large buffers are moved out with the
 * `take_*` methods (no clone) the way wasm-bindgen marshals `Vec<T>`.
 */
export class PointCloudResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * [min_x, min_y, min_z, max_x, max_y, max_z]
     */
    bbox(): Float32Array;
    take_colors(): Uint8Array;
    take_intensity(): Float32Array;
    take_normals(): Float32Array;
    take_positions(): Float32Array;
    take_scalar_at(index: number): Float32Array;
    take_source_indices(): Uint32Array;
    readonly has_colors: boolean;
    readonly has_intensity: boolean;
    readonly has_normals: boolean;
    readonly metadata_json: string;
    readonly ply_byte_colors: boolean;
    readonly scalar_field_names: string[];
    readonly skipped_rows: number;
    readonly source_count: number;
    readonly source_rows_identity: boolean;
    readonly vertex_count: number;
}

/**
 * Column-major 4x4 pose plus a JSON stats blob, for every stage.
 */
export class RegistrationResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    readonly matrix: Float64Array;
    readonly stats: string;
}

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
export class StlFirstsMerge {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The next part's welded buffers and its stretch of `firsts`; `colors`
     * is empty for a part without a coloured facet.
     */
    add_part(positions: Float32Array | number[], normals: Float32Array | number[], colors: Uint8Array | number[], indices: Uint32Array | number[], firsts: Uint32Array | number[]): void;
    /**
     * The welded mesh of the whole file.
     */
    finish(): MeshResult;
}

/**
 * A binary STL fed in pieces: the same mesh as [`parse_stl`] without the whole
 * file in wasm memory, which never shrinks. A 200 MB file was a 200 MB copy
 * beside the welded mesh it decodes to.
 */
export class StlStream {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The welded mesh of the facets pushed.
     */
    finish(): MeshResult;
    /**
     * The next bytes of the file after its header.
     */
    push(bytes: Uint8Array | number[]): void;
}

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
export class StlVertexRange {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The next vertices in file order, as xyz triples (any number of whole
     * vertices at a time). Returns a pair for each of them in this range
     * that repeats an earlier vertex: its flat number, and the earlier
     * vertex's flat number plus one.
     */
    scan(positions: Float32Array | number[]): Uint32Array;
    /**
     * `scan` for vertices known to be in this range, each with its flat
     * number (`flats`, rising in file order across calls), as
     * [`stl_vertex_buckets`] hands a part's range of them over: the other
     * ranges' vertices are not read at all. Not to be mixed with `scan`.
     */
    scan_numbered(positions: Float32Array | number[], flats: Uint32Array | number[]): Uint32Array;
}

export class StonexColourResult {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_colours(): Uint8Array;
    take_frame_indices(): Uint16Array;
    readonly candidate_total: number;
    readonly coloured_points: number;
    readonly pixels_in_frame: number;
}

/**
 * Holds an archive's frames for the length of a parse.
 *
 * The pixels and the decoded panoramas live here rather than in each call:
 * they are shared by every scan, and rebuilding them per scan meant a
 * six-scan archive demosaicing its ten frames sixty times and copying the
 * pixel buffer six times over. Created once, coloured scan by scan, dropped at
 * the end.
 */
export class StonexColourSession {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Colours one scan from the frames named in `active_frames`.
     *
     * Returned frame indices address this session's frame list, which is the
     * archive's own ordering, so no remapping is needed on the way out.
     */
    colour_scan(positions: Float32Array | number[], column_azimuths: Float64Array | number[], points_per_column: Uint32Array | number[], active_frames: Uint32Array | number[]): StonexColourResult;
    /**
     * Builds the camera-panel thumbnail from the same decoded image used for
     * point colouring. Keeping this here avoids demosaicing every frame again
     * in JavaScript after the colour-pass timer has stopped.
     */
    frame_preview(frame_index: number, preview_scale: number): StonexPreview;
    /**
     * `pixels` holds every frame's raw plane; each descriptor points into it.
     * Takes `pixels` by value: a `&[u8]` is copied into wasm memory for the
     * call and then copied again to retain it, which is 300 MB of duplication
     * on a large archive. Owning it costs one copy instead of two, and the
     * caller can drop its own reference immediately afterwards.
     */
    constructor(pixels: Uint8Array | number[], frames_json: string);
}

export class StonexPreview {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_rgba(): Uint8Array;
    readonly height: number;
    readonly width: number;
}

/**
 * Decoded frame for JS: interleaved RGB at `CAMERA_RGB_SCALE`.
 */
export class StonexRgbImage {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_data(): Uint8Array;
    readonly height: number;
    readonly width: number;
}

/**
 * One decoded X3R record, for comparison against the TypeScript decoder.
 */
export class StonexScanPoints {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * `[minX, minY, minZ, maxX, maxY, maxZ, cx, cy, cz, radius]` of the
     * positions, bit-identical to the viewer's `positionBounds`, or empty when
     * that cannot be promised (no points, or a NaN coordinate). Read it before
     * `take_positions`. Computed here, on the decoding thread, so the geometry
     * builder skips two passes over every scan on the page's main thread.
     */
    bounds(): Float64Array;
    take_column_azimuths(): Float64Array;
    take_intensity(): Float32Array;
    take_points_per_column(): Uint32Array;
    take_positions(): Float32Array;
    readonly point_count: number;
}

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
export class StonexStationSession {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Colours one scan from every station's cameras.
     *
     * Returns true when it wrote anything, so the host can publish only the
     * scans that actually changed.
     */
    colour_scan(scan_index: number): boolean;
    /**
     * Takes the point cloud, the raw planes and the colour arrays by value.
     *
     * A `&[f32]` argument is copied into wasm memory for the call and would
     * have to be copied again to retain it; owning them costs one copy of the
     * archive instead of two, and the host keeps its own arrays untouched
     * until it reads the results back at the end.
     */
    constructor(positions: Float32Array | number[], pixels: Uint8Array | number[], raw_colours: Uint8Array | number[], frame_indices: Uint16Array | number[], coloured: Uint8Array | number[], frames_json: string, scans_json: string, options_json: string);
    /**
     * This scan's colours, for publishing it before the rest are done.
     */
    scan_colours(scan_index: number): Uint8Array;
    scan_frame_indices(scan_index: number): Uint16Array;
    /**
     * One flag per point, set where this pass wrote.
     */
    take_changed(): Uint8Array;
    take_coloured(): Uint8Array;
    take_colours(): Uint8Array;
    take_frame_indices(): Uint16Array;
    /**
     * Points that gained colour they did not have before.
     */
    readonly newly_colored: number;
    /**
     * Point-station pairs rejected because that station could not see the
     * point. Counted per attempt: one point hidden from three stations
     * contributes three.
     */
    readonly occluded_samples: number;
    /**
     * Points whose colour was replaced by a better view.
     */
    readonly recolored: number;
    readonly scan_count: number;
}

/**
 * Incremental parser for streaming/overlapped loading. JS reads the file in
 * chunks and calls `push` on each (while the next chunk's read is in flight),
 * then `finish`. Partial lines are stitched across chunk boundaries via carry.
 */
export class StreamParser {
    free(): void;
    [Symbol.dispose](): void;
    finish(): PointCloudResult;
    constructor(format: string, color_mode: string);
    push(chunk: Uint8Array | number[]): void;
    /**
     * Rows the header declares (PLY, PCD); 0 when it says nothing.
     */
    readonly declared_rows: number;
    /**
     * True if a parse error occurred; the caller should discard and use the JS
     * parser (the result from `finish` would be empty/partial).
     */
    readonly failed: boolean;
}

/**
 * [`parse_text_table`] fed in pieces, so the file is never in wasm memory,
 * which never shrinks, as a whole.
 */
export class TextTableStream {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The cloud, or the error the whole file gives.
     */
    finish(): PointCloudResult;
    /**
     * The options' errors are those [`parse_text_table`] reports.
     */
    constructor(options: string);
    /**
     * The next bytes of the file.
     */
    push(bytes: Uint8Array | number[]): void;
}

/**
 * Points, their greys and their original sample values.
 */
export class VolumePoints {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_colors(): Uint8Array;
    take_intensity(): Float32Array;
    take_positions(): Float32Array;
    readonly point_count: number;
}

/**
 * A voxel-shell mesh, ready for a `BufferGeometry`.
 */
export class VoxelMesh {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    take_colors(): Uint8Array;
    take_indices(): Uint32Array;
    take_intensity(): Float32Array;
    take_positions(): Float32Array;
    readonly face_count: number;
    /**
     * The decimation actually used: the stride grows until the build fits the
     * face budget, and callers report what they rendered.
     */
    readonly step: Uint32Array;
    readonly vertex_count: number;
    /**
     * Voxels at or above the threshold, whether or not they showed a face.
     * Reported to the user as what the render mode actually kept.
     */
    readonly voxel_count: number;
    /**
     * World-space edge lengths of one emitted box, along i/j/k.
     */
    readonly voxel_size: Float32Array;
}

/**
 * Reserve `len` bytes in WASM memory and return the offset. Caller fills it,
 * passes it to `parse_at`, then releases it with `dealloc`.
 */
export function alloc(len: number): number;

/**
 * Emit one world-space point for every voxel at or above `threshold` on the
 * `step` grid, for the layers in `samples`.
 *
 * `samples` holds whole k-layers of the volume (`sizes` is the whole volume)
 * starting at layer `k_start`; only layers on the stride (`k % step[2] == 0`)
 * are visited, and `k` stays the volume's own index for the affine and the
 * per-slice brightness. NaN is never retained. The brightness arguments are
 * `build_volume_voxels`'s.
 */
export function build_volume_points_slab(samples: Float32Array | number[], sizes: Uint32Array | number[], k_start: number, ijk_to_world: Float64Array | number[], threshold: number, step: Uint32Array | number[], brightness_mode: string, window_center: number, window_width: number, slice_ranges: Float64Array | number[], volume_range: Float64Array | number[], monochrome1: boolean): VolumePoints;

/**
 * Build the exposed shell of every retained voxel.
 *
 * `clip` is six inclusive bounds (i0,i1,j0,j1,k0,k1); the stride grows from
 * `step` until the face count fits `max_faces`, because a low threshold on a
 * large volume would otherwise allocate hundreds of megabytes of geometry.
 */
export function build_volume_voxels(samples: Float32Array | number[], sizes: Uint32Array | number[], ijk_to_world: Float64Array | number[], threshold: number, step: Uint32Array | number[], max_faces: number, clip: Uint32Array | number[], brightness_mode: string, window_center: number, window_width: number, slice_ranges: Float64Array | number[], volume_range: Float64Array | number[], monochrome1: boolean): VoxelMesh;

/**
 * Project selected 3D points after applying a row-major 4x4 transform.
 *
 * `positions` contains interleaved xyz values and `indices` selects the
 * points to project. The result contains interleaved uv values in index order;
 * rejected points are returned as NaN pairs. `max_normalized_x/y` provide an
 * optional pre-distortion calibration-domain guard (use infinity to disable).
 */
export function camera_project_points_indexed(camera_model: string, fx: number, fy: number, cx: number, cy: number, coefficients: Float64Array | number[], positions: Float32Array | number[], indices: Uint32Array | number[], transform: Float64Array | number[], max_normalized_x: number, max_normalized_y: number): Float32Array;

/**
 * `indices` empty means that every three vertices are a triangle.
 */
export function check_mesh(positions: Float32Array | number[], indices: Uint32Array | number[]): MeshCheck;

/**
 * Smallest eigenvalue of a cloud's normalized normal-covariance, in [0, 1/3].
 *
 * A caller ordering a multi-cloud alignment uses this to tell which clouds can
 * be placed from a blind search and which have to wait for a neighbour: see
 * `position_conditioning`.
 */
export function cloud_position_conditioning(points: Float32Array | number[], cell: number): number;

/**
 * Coarse stage alone, for callers that want the shortlist without paying for
 * refinement.
 */
export function coarse_align(source: Float32Array | number[], target: Float32Array | number[], settings_json: string): RegistrationResult | undefined;

export function combine_point_indices(a: Uint32Array | number[], b: Uint32Array | number[], operation: string): Uint32Array;

/**
 * Free a buffer previously returned by `alloc`.
 */
export function dealloc(ptr: number, len: number): void;

/**
 * `e57_images_only` for a file read on demand.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject, or when a range
 * cannot be read.
 */
export function e57_images_from(file: any, file_len: number, origin_x: number, origin_y: number, origin_z: number, has_origin: boolean): LidarCollectionResult;

/**
 * The embedded images of an E57 on their own, for a file whose scans were
 * decoded elsewhere. `has_origin` false records a zero origin.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject.
 */
export function e57_images_only(data: Uint8Array | number[], origin_x: number, origin_y: number, origin_z: number, has_origin: boolean): LidarCollectionResult;

/**
 * Plan a parallel decode of an E57 across `workers`: one job per scan, and
 * a scan larger than its share split into record ranges.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject.
 */
export function e57_scan_plan(data: Uint8Array | number[], workers: number): string;

/**
 * `e57_scan_plan` for a file read on demand: the plan needs the XML, the
 * packet headers and the first points, not the rest.
 *
 * # Errors
 * Fails on a file the whole-file decoder would also reject, or when a range
 * cannot be read.
 */
export function e57_scan_plan_from(file: any, file_len: number, workers: number): string;

export function export_inspection_ply(positions: Float32Array | number[], colors: Uint8Array | number[], normals: Float32Array | number[], scalars: Float32Array | number[], names_json: string, decoded: Uint32Array | number[], original: Uint32Array | number[], metadata: string): Uint8Array;

/**
 * Extract an isosurface at `threshold`.
 *
 * `sizes` is the volume's (nx, ny, nz); `ijk_to_world` is its row-major 4x4;
 * `step` is the per-axis decimation, which the caller has already chosen.
 */
export function extract_isosurface(samples: Float32Array | number[], sizes: Uint32Array | number[], ijk_to_world: Float64Array | number[], threshold: number, step: Uint32Array | number[], max_triangles: number): IsosurfaceMesh;

/**
 * Closed-form fit from matched correspondences.
 */
export function fit_correspondences(source: Float32Array | number[], target: Float32Array | number[]): RegistrationResult | undefined;

/**
 * The number of points in a scan of `len` bytes, or the error
 * [`parse_float_records`] gives for a file of that size.
 */
export function float_record_count(len: number, fields: number): number;

/**
 * One piece of a scan (whole records, the first being point `first`) into
 * the caller's arrays: the same values and errors as [`parse_float_records`]
 * without the file or the decoded cloud in wasm memory, which never
 * shrinks. `ring` is ignored for 4-field records; `bounds` (`min xyz,
 * max xyz`) is widened.
 */
export function float_records_into(data: Uint8Array | number[], fields: number, first: number, positions: Float32Array, intensity: Float32Array, ring: Float32Array, bounds: Float32Array): void;

/**
 * ICP refinement alone, from `settings.initial` (identity when absent).
 */
export function icp_refine(source: Float32Array | number[], target: Float32Array | number[], settings_json: string): RegistrationResult | undefined;

export function inspection_fingerprint(points: Float32Array | number[]): string;

/**
 * Whether a file's colours are true 16-bit values, from its ranges' joined
 * statistics: the largest channel, how many channels exceed 255 and how many
 * there are. The caller keeps each range's matching reading.
 */
export function las_colors_are_16_bit(max_color: number, above_byte: number, channel_count: number): boolean;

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
 */
export function las_plan_ends(head: Uint8Array | number[], last8: Uint8Array | number[], file_len: number): Float64Array;

/**
 * Split a LAS/LAZ file into about `parts` ranges a worker each can decode on
 * its own, aligned to LAZ chunks so no range starts mid-chunk.
 *
 * # Errors
 * Fails on a header the sequential reader would also reject.
 */
export function las_range_plan(data: Uint8Array | number[], parts: number): string;

/**
 * [`las_range_plan`] from the two ends of the file alone: `head` from byte 0
 * (at least to `headEnd`, and far enough into the points to meet a finite
 * GPS time) and `tail` from `tail_start` to the end.
 *
 * # Errors
 * As [`las_range_plan`], and when the ends do not hold what the plan reads.
 */
export function las_range_plan_from_ends(head: Uint8Array | number[], tail: Uint8Array | number[], tail_start: number, file_len: number, parts: number): string;

/**
 * Decode an image array (`(H, W)`, `(H, W, C)` or channel-first `(C, H, W)`,
 * C = 1 to 4, channel-last when both would fit) to RGBA. Byte and bool arrays are taken as they are, 16-bit
 * integers span 0..65535. Wider integers and floats are display values:
 * floats within [0, 1] span that range, anything above it 0..255 (or, past
 * that, 0..65535 and then 0..max). `name` picks an `.npz` member as in
 * `npy_read`.
 */
export function npy_color_rgba(data: Uint8Array | number[], name: string): NpyColorRgba;

/**
 * Convert a run of whole elements of dtype `descr` to f32.
 */
export function npy_convert(descr: string, body: Uint8Array | number[]): Float32Array;

/**
 * What a `.npy` or `.npz` holds, without decoding any of it: a JSON array of
 * `{name, shape, dtype}`. Callers use it to decide whether a file is a point
 * cloud or a depth image, and which member of an archive to ask for.
 */
export function npy_inspect(data: Uint8Array | number[]): string;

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
 */
export function npy_layout(header: Uint8Array | number[], total_len: number): string;

/**
 * Split the rows of a C-ordered `(N, columns)` array the way stacked point
 * arrays are written (`np.hstack` of points with intensity or colours, as
 * KITTI-style scans and Open3D exports have it): four columns are x, y, z,
 * intensity; six are x, y, z, r, g, b. Colours within 0..1 everywhere are
 * the unit convention and scale to bytes; otherwise they are 0..255 values.
 */
export function npy_point_columns(values: Float32Array | number[], columns: number): NpyPointColumns;

/**
 * Decode one array to f32. `name` selects an archive member; it is ignored for
 * a plain `.npy`, and an empty name takes the archive's first array.
 */
export function npy_read(data: Uint8Array | number[], name: string): NpyArrayResult;

/**
 * The rows (lines with data, not only whitespace or a comment) in `range`,
 * which starts at a line start and ends at one or at the end of the file.
 */
export function off_count_rows(range: Uint8Array | number[]): number;

/**
 * A join for the text OFF of `total_len` bytes whose header is `head`.
 *
 * # Errors
 * When `head` is not a complete OFF header.
 */
export function off_merge(head: Uint8Array | number[], total_len: number): OffMerge;

/**
 * Rows `[first_row, first_row + rows)` of a text OFF's body, parsed on
 * their own: `head` is the file before its first row and `range` holds
 * exactly those rows (blank and comment lines included).
 *
 * # Errors
 * When a row is malformed, as [`parse_off`] would at that line.
 */
export function off_parse_range(head: Uint8Array | number[], range: Uint8Array | number[], first_row: number, rows: number): OffPart;

/**
 * A stream for a text OFF of `total_len` bytes whose first bytes are `head`,
 * or None for Geomview's binary form, which [`parse_off`] reads whole.
 */
export function off_stream(head: Uint8Array | number[], total_len: number): OffStream | undefined;

/**
 * Where the rows of a text OFF start: the byte after the line that completes
 * its header (keyword and counts), when `head` - the file's first bytes -
 * holds that line. -1 for a binary OFF, a malformed header or a header that
 * does not end inside `head`.
 */
export function off_text_plan(head: Uint8Array | number[]): number;

/**
 * Reorder `positions` (xyz triples) in place and write to `order`, for each
 * place in the new sequence, the point drawn there. Returns the min and max
 * xyz of each run of `chunk` points of the new sequence.
 *
 * Points in the same cell keep their order.
 */
export function order_points(positions: Float32Array, order: Uint32Array, chunk: number): Float32Array;

/**
 * Parse a buffer already sitting in WASM memory at `ptr`/`len`.
 */
export function parse_at(ptr: number, len: number, format: string): PointCloudResult;

/**
 * Cameras as JSON: `{"cameras":[{id,model,width,height,params}],"warnings":[]}`.
 */
export function parse_colmap_cameras(data: Uint8Array | number[]): string;

/**
 * Images as JSON: `{"images":[{id,qvec,tvec,cameraId,name}]}`.
 */
export function parse_colmap_images(data: Uint8Array | number[]): string;

/**
 * The sparse cloud: positions, colours and the reprojection error as the
 * `reprojection_error` scalar field.
 */
export function parse_colmap_points3d(data: Uint8Array | number[]): PointCloudResult;

/**
 * Decode one octree node. `head` is the file up to its point data, `body` the
 * node's bytes, `gps_offset` the plan's (NaN when it has none).
 *
 * # Errors
 * Fails on corrupt data.
 */
export function parse_copc_node(head: Uint8Array | number[], body: Uint8Array | number[], points: number, gps_offset: number): LasRangeResult;

/**
 * Decode every scan and image of an E57.
 *
 * # Errors
 * Fails when the file is not a readable E57 or none of its scans decode.
 */
export function parse_e57(data: Uint8Array | number[], file_name: string): LidarCollectionResult;

/**
 * Decode scan `scan_index` from the first page, the XML region and the
 * scan's own section, rebased on `origin` when the job says it has one.
 *
 * # Errors
 * Fails when the partial file cannot be opened as an E57.
 */
export function parse_e57_scan(head: Uint8Array | number[], xml: Uint8Array | number[], body: Uint8Array | number[], job_json: string, origin_x: number, origin_y: number, origin_z: number): E57ScanJobResult;

/**
 * Parse a headerless float32 scan with `fields` values per point (4 for
 * KITTI, 5 for nuScenes). Intensity is the intensity buffer; nuScenes adds
 * a `ring` scalar.
 */
export function parse_float_records(data: Uint8Array | number[], fields: number): PointCloudResult;

/**
 * A glTF or GLB flattened into one triangle mesh; see the module comment.
 */
export function parse_gltf(data: Uint8Array | number[]): MeshResult;

/**
 * Decode a whole LAS or LAZ file.
 *
 * # Errors
 * Fails on a malformed header or point record, or a file too large to
 * decode within the wasm memory limit.
 */
export function parse_las(data: Uint8Array | number[], file_name: string): LidarCollectionResult;

/**
 * Decode one range from a plan made by [`las_range_plan`]. `head`, `tail`
 * and `body` are the bytes at `[0, head.len())`, `tail_start..` and
 * `body_start..`; `gps_offset` is the plan's offset, NaN when it has none.
 *
 * # Errors
 * Fails when the range needs bytes it was not given, or on corrupt data.
 */
export function parse_las_range(head: Uint8Array | number[], tail: Uint8Array | number[], body: Uint8Array | number[], job_json: string, gps_offset: number): LasRangeResult;

/**
 * Parse a NRRD volume. `payload` supplies a detached data file when the header
 * names one; pass an empty slice otherwise.
 */
export function parse_nrrd(data: Uint8Array | number[], detached: Uint8Array | number[]): NrrdVolume;

/**
 * Parse a Wavefront OBJ.
 *
 * # Errors
 * Fails when a face, line or point refers to a vertex that does not exist.
 */
export function parse_obj(data: Uint8Array | number[]): ObjResult;

/**
 * Parse an OFF mesh (Geomview `[ST][C][N][4]OFF`; text or `BINARY`).
 *
 * # Errors
 * Rejects a malformed header, counts, vertex row or face with the message the
 * viewer shows.
 */
export function parse_off(data: Uint8Array | number[]): MeshResult;

/**
 * Parse a PCD point cloud in any of its three encodings.
 *
 * One entry point rather than one per encoding: the caller cannot know which
 * it has without reading the header, and the header is read here.
 */
export function parse_pcd(data: Uint8Array | number[]): PointCloudResult;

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
 */
export function parse_pcd_ascii_range(head: Uint8Array | number[], body: Uint8Array | number[]): PointCloudResult;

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
 */
export function parse_pcd_binary_range(head: Uint8Array | number[], body: Uint8Array | number[], first_row: number): PointCloudResult;

/**
 * Parse a PLY file in either encoding, with faces, scalar fields and 3DGS
 * colour synthesis.
 */
export function parse_ply(data: Uint8Array | number[]): PlyResult;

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
 */
export function parse_ply_at(ptr: number, len: number): PlyResult;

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
 */
export function parse_pts(data: Uint8Array | number[]): PointCloudResult;

/**
 * Parse a run of whole lines (starting at a line boundary) with a layout from
 * [`plan_rows`].
 */
export function parse_row_range(data: Uint8Array | number[], layout: Uint8Array | number[], color: number): PointCloudResult;

/**
 * Parse an STL file, binary or ASCII.
 */
export function parse_stl(data: Uint8Array | number[]): MeshResult;

export function parse_text_table(data: Uint8Array | number[], options: string): PointCloudResult;

/**
 * Parse XYZ / XYZN / XYZRGB. For plain "xyz" the layout is auto-detected from
 * the first valid row (3 = xyz, 4 = xyz+intensity, 6 = xyz+rgb). Comma- and
 * semicolon-separated rows are accepted as well.
 */
export function parse_xyz(data: Uint8Array | number[], variant: string, color_mode: string): PointCloudResult;

/**
 * Where a `DATA ascii` PCD's rows start and how many it declares, as JSON
 * `{"dataStart","rows"}` (`rows` 0: no limit), so the caller can cut them at
 * line starts for several workers (`parse_pcd_ascii_range`). Empty for any
 * other encoding, a header without x/y/z, or when `head` does not hold the
 * whole header.
 */
export function pcd_ascii_plan(head: Uint8Array | number[]): string;

/**
 * Where a `DATA binary` PCD's records are, as JSON
 * `{"dataStart","stride","rows"}`, so the caller can split them into row
 * ranges for several workers (`parse_pcd_binary_range`). Empty for any other
 * encoding, or when `head` does not hold the whole header.
 */
export function pcd_binary_plan(head: Uint8Array | number[]): string;

/**
 * Visit `positions` (xyz f32 triples whose first point has cloud index
 * `first_index`) and update `state` with the front-most point whose rendered
 * footprint covers the cursor. `mvp` and `world` are column-major 4x4
 * matrices; `planes` holds clipping planes as (nx, ny, nz, constant) and a
 * point on the negative side of any plane is skipped.
 */
export function pick_points_screen_space(positions: Float32Array | number[], first_index: number, mvp: Float64Array | number[], world: Float64Array | number[], planes: Float64Array | number[], params: Float64Array | number[], state: Float64Array): void;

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
 */
export function plan_rows(head: Uint8Array | number[], format: string, color_mode: string): string;

/**
 * `3 a b c` face lines for consecutive index triples; a trailing partial
 * triple is left out, as the header counts only whole ones.
 */
export function ply_ascii_triangle_lines(indices: Uint32Array | number[]): Uint8Array;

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
 */
export function ply_ascii_vertex_lines(positions: Float32Array | number[], matrix: Float64Array | number[], origin: Float64Array | number[], wide: boolean, colors_u8: Uint8Array | number[], colors_u16: Uint16Array | number[], colors_f32: Float32Array | number[], normals_i16: Int16Array | number[], normals_f32: Float32Array | number[], normal_matrix: Float64Array | number[], fields: Float64Array | number[], field_count: number): Uint8Array;

export function point_distances(source: Float32Array | number[], target: Float32Array | number[], radius: number, paired: boolean): Float32Array;

/**
 * Coarse sweep and/or ICP refinement, per `settings_json`.
 *
 * `source` and `target` are flat xyz triples in world space. Returns
 * `undefined` when nothing could be registered.
 */
export function register_pair(source: Float32Array | number[], target: Float32Array | number[], settings_json: string): RegistrationResult | undefined;

/**
 * A streaming row parser preset with a layout from [`plan_rows`] and room
 * for about `rows_hint` rows, for one
 * range of a file: push the range in chunks of any size (lines may straddle
 * them), then `finish`. Holding only the current chunk is what keeps eight
 * parallel workers from each copying their whole slice into wasm memory -
 * which never shrinks.
 */
export function row_stream(layout: Uint8Array | number[], color: number, rows_hint: number, skip_non_finite?: boolean | null): StreamParser;

export function sample_bin(file: any, len: number, fields: number, ids: Uint32Array | number[]): PointCloudResult;

export function sample_e57(file: any, len: number, ids: Uint32Array): LidarScanResult;

export function sample_e57_info(file: any, len: number): Uint32Array;

/**
 * Use the same ordered row numbers for matching clouds in any file format.
 */
export function sample_indices(total: number, wanted: number): Uint32Array;

export function sample_las(file: any, len: number, ids: Uint32Array | number[]): LidarScanResult;

export function sample_npy(file: any, len: number, head: Uint8Array | number[], ids: Uint32Array | number[]): NpyPointColumns;

export function sample_npy_info(head: Uint8Array | number[], len: number): Uint32Array;

export function sample_pcd(file: any, len: number, head: Uint8Array | number[], ids: Uint32Array | number[]): PointCloudResult;

export function sample_pcd_info(head: Uint8Array | number[]): Uint32Array;

/**
 * Sampling skips the archive's photographs. Read and project one XCOL at a
 * time, numbering real returns in the same order as the full scan decoder.
 */
export function sample_stonex(file: any, len: number, ids: Uint32Array | number[]): PointCloudResult;

export function sample_text(file: any, len: number, head: Uint8Array | number[], kind: string, color: string, ids: Uint32Array | number[]): PointCloudResult;

export function sample_text_count(file: any, len: number, head: Uint8Array | number[]): number;

/**
 * The values below which `low` and `high` (0 to 1) of the finite values lie;
 * empty when there are none. A few outliers move these far less than the
 * minimum and maximum.
 */
export function scalar_percentiles(values: Float32Array | number[], low: number, high: number): Float32Array;

/**
 * Bounded attribute discovery: continuous fields never produce huge tool replies.
 *
 * Categories are keyed on the float's bits. For finite `f32`, `to_string` is
 * the shortest round-trip text, so two values print alike exactly when their
 * bits match (`-0` and `0` stay apart). Only the emitted categories are
 * formatted; the `BTreeMap` then orders them by that text as before.
 */
export function scalar_summary(values: Float32Array | number[]): string;

export function select_point_indices(positions: Float32Array | number[], values: Float32Array | number[], accepted: Float32Array | number[], matrix: Float64Array | number[], bounds: Float64Array | number[], plane: Float64Array | number[]): Uint32Array;

/**
 * A merge of a binary STL with `facets` facets whose first 80 bytes `head`
 * holds; its parts have `vertices` vertices between them, `unique` of them
 * new.
 */
export function stl_firsts_merge(head: Uint8Array | number[], facets: number, vertices: number, unique: number): StlFirstsMerge;

/**
 * One facet range of a binary STL split for welding on several threads: push
 * its `facets` facets (`50 * facets` bytes, in pieces of any size), then
 * `finish`. `head` is the file's first 84 bytes, whose header may name a
 * Magics default colour. The part welds as a file of only its facets would;
 * [`StlVertexRange`] and [`StlFirstsMerge`] join the parts into the mesh of
 * the whole file.
 */
export function stl_part_stream(head: Uint8Array | number[], facets: number): StlStream;

/**
 * A stream for a binary STL whose first bytes (at least 1024, or the whole
 * file) are `head` and whose length is `total_len`; push everything after
 * the 84-byte header. `None` for a file [`parse_stl`] would read as ASCII, or
 * one too short to hold a header.
 */
export function stl_stream(head: Uint8Array | number[], total_len: number): StlStream | undefined;

/**
 * A welded part's vertices grouped by the hash range of their weld keys, so
 * that each range's [`StlVertexRange`] is handed its own vertices only
 * (`scan_numbered`) instead of reading every part whole: `buckets + 1`
 * offsets into the rest, then the part's vertex numbers, range by range,
 * each range in the part's order.
 */
export function stl_vertex_buckets(positions: Float32Array | number[], buckets: number): Uint32Array;

/**
 * Range `bucket` of `buckets` of the vertices of a binary STL's parts, of
 * which there are `vertices` between them (to size the range's table).
 */
export function stl_vertex_range(bucket: number, buckets: number, vertices: number): StlVertexRange;

/**
 * Demosaics one X3I frame.
 *
 * `pixels` is the raw GRBG plane for this frame alone. Exposed while the port
 * is in progress so the TypeScript decode can be compared against this one on
 * real frames; the colour pass will call it internally rather than handing
 * images back across the boundary.
 */
export function stonex_decode_frame(pixels: Uint8Array | number[], raw_width: number, raw_height: number, image_width: number, image_height: number): StonexRgbImage;

/**
 * Decodes one X3R record's points.
 *
 * `record` is the member's bytes on their own. Exposed while the port is in
 * progress so the TypeScript decoder can be checked against this one on the
 * real archives.
 */
export function stonex_decode_scan(record: Uint8Array | number[]): StonexScanPoints;

/**
 * Decodes a scan whose layout was already validated and counted by the archive
 * parser. Avoids scanning every range a second time merely to rediscover the
 * same valid-point count before decoding it.
 */
export function stonex_decode_scan_known_layout(record: Uint8Array | number[], columns: number, rows: number, column_offset: number, column_stride: number, valid_points: number): StonexScanPoints;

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
 */
export function stonex_scan_trig(column_azimuths: Float64Array | number[], rows: number): Float64Array;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_copcselection_free: (a: number, b: number) => void;
    readonly __wbg_copctree_free: (a: number, b: number) => void;
    readonly __wbg_e57imageresult_free: (a: number, b: number) => void;
    readonly __wbg_e57scanjobresult_free: (a: number, b: number) => void;
    readonly __wbg_get_meshcheck_closed: (a: number) => number;
    readonly __wbg_get_meshcheck_degenerate_triangles: (a: number) => number;
    readonly __wbg_get_meshcheck_flipped_edges: (a: number) => number;
    readonly __wbg_get_meshcheck_open_edges: (a: number) => number;
    readonly __wbg_get_meshcheck_shared_edges: (a: number) => number;
    readonly __wbg_get_meshcheck_signed_volume: (a: number) => number;
    readonly __wbg_get_meshcheck_surface_area: (a: number) => number;
    readonly __wbg_get_npycolorrgba_height: (a: number) => number;
    readonly __wbg_get_npycolorrgba_width: (a: number) => number;
    readonly __wbg_isosurfacemesh_free: (a: number, b: number) => void;
    readonly __wbg_lasrangeresult_free: (a: number, b: number) => void;
    readonly __wbg_lidarcollectionresult_free: (a: number, b: number) => void;
    readonly __wbg_lidarscanresult_free: (a: number, b: number) => void;
    readonly __wbg_meshcheck_free: (a: number, b: number) => void;
    readonly __wbg_meshresult_free: (a: number, b: number) => void;
    readonly __wbg_npyarrayresult_free: (a: number, b: number) => void;
    readonly __wbg_npycolorrgba_free: (a: number, b: number) => void;
    readonly __wbg_npypointcolumns_free: (a: number, b: number) => void;
    readonly __wbg_nrrdvolume_free: (a: number, b: number) => void;
    readonly __wbg_objresult_free: (a: number, b: number) => void;
    readonly __wbg_objstream_free: (a: number, b: number) => void;
    readonly __wbg_offmerge_free: (a: number, b: number) => void;
    readonly __wbg_offpart_free: (a: number, b: number) => void;
    readonly __wbg_offstream_free: (a: number, b: number) => void;
    readonly __wbg_plyresult_free: (a: number, b: number) => void;
    readonly __wbg_plysamplereader_free: (a: number, b: number) => void;
    readonly __wbg_plyvertexstream_free: (a: number, b: number) => void;
    readonly __wbg_pointcloudresult_free: (a: number, b: number) => void;
    readonly __wbg_registrationresult_free: (a: number, b: number) => void;
    readonly __wbg_set_meshcheck_closed: (a: number, b: number) => void;
    readonly __wbg_set_meshcheck_degenerate_triangles: (a: number, b: number) => void;
    readonly __wbg_set_meshcheck_flipped_edges: (a: number, b: number) => void;
    readonly __wbg_set_meshcheck_open_edges: (a: number, b: number) => void;
    readonly __wbg_set_meshcheck_shared_edges: (a: number, b: number) => void;
    readonly __wbg_set_meshcheck_signed_volume: (a: number, b: number) => void;
    readonly __wbg_set_meshcheck_surface_area: (a: number, b: number) => void;
    readonly __wbg_set_npycolorrgba_height: (a: number, b: number) => void;
    readonly __wbg_set_npycolorrgba_width: (a: number, b: number) => void;
    readonly __wbg_stlfirstsmerge_free: (a: number, b: number) => void;
    readonly __wbg_stlstream_free: (a: number, b: number) => void;
    readonly __wbg_stlvertexrange_free: (a: number, b: number) => void;
    readonly __wbg_stonexcolourresult_free: (a: number, b: number) => void;
    readonly __wbg_stonexcoloursession_free: (a: number, b: number) => void;
    readonly __wbg_stonexpreview_free: (a: number, b: number) => void;
    readonly __wbg_stonexrgbimage_free: (a: number, b: number) => void;
    readonly __wbg_stonexscanpoints_free: (a: number, b: number) => void;
    readonly __wbg_stonexstationsession_free: (a: number, b: number) => void;
    readonly __wbg_streamparser_free: (a: number, b: number) => void;
    readonly __wbg_texttablestream_free: (a: number, b: number) => void;
    readonly __wbg_volumepoints_free: (a: number, b: number) => void;
    readonly __wbg_voxelmesh_free: (a: number, b: number) => void;
    readonly alloc: (a: number) => number;
    readonly build_volume_points_slab: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number) => [number, number, number];
    readonly build_volume_voxels: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number, t: number, u: number) => [number, number, number];
    readonly camera_project_points_indexed: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) => [number, number, number, number];
    readonly check_mesh: (a: number, b: number, c: number, d: number) => number;
    readonly cloud_position_conditioning: (a: number, b: number, c: number) => number;
    readonly coarse_align: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly combine_point_indices: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly copcselection_limited: (a: number) => number;
    readonly copcselection_take_nodes: (a: number) => [number, number];
    readonly copcselection_take_pages: (a: number) => [number, number];
    readonly copctree_add_page: (a: number, b: number, c: number, d: number) => [number, number];
    readonly copctree_new: (a: number, b: number, c: number) => [number, number, number];
    readonly copctree_node_children: (a: number, b: number, c: number) => [number, number];
    readonly copctree_node_cubes: (a: number, b: number, c: number) => [number, number];
    readonly copctree_node_ranges: (a: number, b: number, c: number) => [number, number];
    readonly copctree_plan_json: (a: number) => [number, number, number, number];
    readonly copctree_select: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => number;
    readonly copctree_spacing: (a: number) => number;
    readonly dealloc: (a: number, b: number) => void;
    readonly e57_images_from: (a: any, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly e57_images_only: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly e57_scan_plan: (a: number, b: number, c: number) => [number, number, number, number];
    readonly e57_scan_plan_from: (a: any, b: number, c: number) => [number, number, number, number];
    readonly e57imageresult_metadata_json: (a: number) => [number, number];
    readonly e57imageresult_take_data: (a: number) => [number, number];
    readonly e57imageresult_take_mask: (a: number) => [number, number];
    readonly e57scanjobresult_errors_json: (a: number) => [number, number];
    readonly e57scanjobresult_take_scan: (a: number) => number;
    readonly export_inspection_ply: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) => [number, number];
    readonly extract_isosurface: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number, number];
    readonly fit_correspondences: (a: number, b: number, c: number, d: number) => number;
    readonly float_record_count: (a: number, b: number) => [number, number, number];
    readonly float_records_into: (a: number, b: number, c: number, d: number, e: number, f: number, g: any, h: number, i: number, j: any, k: number, l: number, m: any, n: number, o: number, p: any) => [number, number];
    readonly icp_refine: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly inspection_fingerprint: (a: number, b: number) => [number, number];
    readonly isosurfacemesh_step: (a: number) => [number, number];
    readonly isosurfacemesh_take_gradient_magnitudes: (a: number) => [number, number];
    readonly isosurfacemesh_take_indices: (a: number) => [number, number];
    readonly isosurfacemesh_take_normals: (a: number) => [number, number];
    readonly isosurfacemesh_take_positions: (a: number) => [number, number];
    readonly isosurfacemesh_triangle_count: (a: number) => number;
    readonly isosurfacemesh_vertex_count: (a: number) => number;
    readonly las_colors_are_16_bit: (a: number, b: number, c: number) => number;
    readonly las_plan_ends: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly las_range_plan: (a: number, b: number, c: number) => [number, number, number, number];
    readonly las_range_plan_from_ends: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number, number];
    readonly lasrangeresult_bounds: (a: number) => [number, number];
    readonly lasrangeresult_color_channels_above_byte: (a: number) => number;
    readonly lasrangeresult_extra_field_names_json: (a: number) => [number, number];
    readonly lasrangeresult_max_color: (a: number) => number;
    readonly lasrangeresult_take_classification: (a: number) => [number, number];
    readonly lasrangeresult_take_colors_high: (a: number) => [number, number];
    readonly lasrangeresult_take_colors_low: (a: number) => [number, number];
    readonly lasrangeresult_take_extra_field: (a: number, b: number) => [number, number];
    readonly lasrangeresult_take_gps_time: (a: number) => [number, number];
    readonly lasrangeresult_take_intensity: (a: number) => [number, number];
    readonly lasrangeresult_take_number_of_returns: (a: number) => [number, number];
    readonly lasrangeresult_take_point_source_id: (a: number) => [number, number];
    readonly lasrangeresult_take_positions: (a: number) => [number, number];
    readonly lasrangeresult_take_return_number: (a: number) => [number, number];
    readonly lasrangeresult_take_scan_angle: (a: number) => [number, number];
    readonly lasrangeresult_take_user_data: (a: number) => [number, number];
    readonly lidarcollectionresult_errors_json: (a: number) => [number, number];
    readonly lidarcollectionresult_image_count: (a: number) => number;
    readonly lidarcollectionresult_scan_count: (a: number) => number;
    readonly lidarcollectionresult_take_image: (a: number, b: number) => [number, number, number];
    readonly lidarcollectionresult_take_scan: (a: number, b: number) => [number, number, number];
    readonly lidarscanresult_bbox: (a: number) => [number, number];
    readonly lidarscanresult_extra_field_names_json: (a: number) => [number, number];
    readonly lidarscanresult_has_colors: (a: number) => number;
    readonly lidarscanresult_metadata_json: (a: number) => [number, number];
    readonly lidarscanresult_name: (a: number) => [number, number];
    readonly lidarscanresult_source_count: (a: number) => number;
    readonly lidarscanresult_source_origin: (a: number) => [number, number];
    readonly lidarscanresult_take_classification: (a: number) => [number, number];
    readonly lidarscanresult_take_colors: (a: number) => [number, number];
    readonly lidarscanresult_take_column_index: (a: number) => [number, number];
    readonly lidarscanresult_take_extra_field: (a: number, b: number) => [number, number];
    readonly lidarscanresult_take_gps_time: (a: number) => [number, number];
    readonly lidarscanresult_take_intensity: (a: number) => [number, number];
    readonly lidarscanresult_take_number_of_returns: (a: number) => [number, number];
    readonly lidarscanresult_take_point_source_id: (a: number) => [number, number];
    readonly lidarscanresult_take_positions: (a: number) => [number, number];
    readonly lidarscanresult_take_return_number: (a: number) => [number, number];
    readonly lidarscanresult_take_row_index: (a: number) => [number, number];
    readonly lidarscanresult_take_scan_angle: (a: number) => [number, number];
    readonly lidarscanresult_take_user_data: (a: number) => [number, number];
    readonly lidarscanresult_vertex_count: (a: number) => number;
    readonly meshresult_has_colors: (a: number) => number;
    readonly meshresult_has_normals: (a: number) => number;
    readonly meshresult_metadata_json: (a: number) => [number, number];
    readonly meshresult_take_colors: (a: number) => [number, number];
    readonly meshresult_take_indices: (a: number) => [number, number];
    readonly meshresult_take_normals: (a: number) => [number, number];
    readonly meshresult_take_point_indices: (a: number) => [number, number];
    readonly meshresult_take_positions: (a: number) => [number, number];
    readonly meshresult_triangle_count: (a: number) => number;
    readonly meshresult_vertex_count: (a: number) => number;
    readonly npy_color_rgba: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly npy_convert: (a: number, b: number, c: number, d: number) => [number, number, number, number];
    readonly npy_inspect: (a: number, b: number) => [number, number, number, number];
    readonly npy_layout: (a: number, b: number, c: number) => [number, number, number, number];
    readonly npy_point_columns: (a: number, b: number, c: number) => [number, number, number];
    readonly npy_read: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly npyarrayresult_dtype: (a: number) => [number, number];
    readonly npyarrayresult_name: (a: number) => [number, number];
    readonly npyarrayresult_shape: (a: number) => [number, number];
    readonly npyarrayresult_take_colors: (a: number) => [number, number];
    readonly npyarrayresult_take_intensity: (a: number) => [number, number];
    readonly npyarrayresult_take_values: (a: number) => [number, number];
    readonly npycolorrgba_take_rgba: (a: number) => [number, number];
    readonly npypointcolumns_take_colors: (a: number) => [number, number];
    readonly npypointcolumns_take_intensity: (a: number) => [number, number];
    readonly npypointcolumns_take_positions: (a: number) => [number, number];
    readonly nrrdvolume_channels: (a: number) => number;
    readonly nrrdvolume_ijk_to_world: (a: number) => [number, number];
    readonly nrrdvolume_metadata_json: (a: number) => [number, number];
    readonly nrrdvolume_sizes: (a: number) => [number, number];
    readonly nrrdvolume_take_samples: (a: number) => [number, number];
    readonly objresult_current_material: (a: number) => [number, number];
    readonly objresult_face_count: (a: number) => number;
    readonly objresult_has_colors: (a: number) => number;
    readonly objresult_material_file: (a: number) => [number, number];
    readonly objresult_material_names: (a: number) => [number, number];
    readonly objresult_normal_count: (a: number) => number;
    readonly objresult_take_colors: (a: number) => [number, number];
    readonly objresult_take_face_materials: (a: number) => [number, number];
    readonly objresult_take_face_sizes: (a: number) => [number, number];
    readonly objresult_take_indices: (a: number) => [number, number];
    readonly objresult_take_line_indices: (a: number) => [number, number];
    readonly objresult_take_line_materials: (a: number) => [number, number];
    readonly objresult_take_normals: (a: number) => [number, number];
    readonly objresult_take_point_indices: (a: number) => [number, number];
    readonly objresult_take_point_materials: (a: number) => [number, number];
    readonly objresult_take_positions: (a: number) => [number, number];
    readonly objresult_texcoord_count: (a: number) => number;
    readonly objresult_vertex_count: (a: number) => number;
    readonly objstream_finish: (a: number) => [number, number, number];
    readonly objstream_new: (a: number) => number;
    readonly objstream_push: (a: number, b: number, c: number) => [number, number];
    readonly off_count_rows: (a: number, b: number) => number;
    readonly off_merge: (a: number, b: number, c: number) => [number, number, number];
    readonly off_parse_range: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly off_stream: (a: number, b: number, c: number) => number;
    readonly off_text_plan: (a: number, b: number) => number;
    readonly offmerge_add_part: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number) => [number, number];
    readonly offmerge_finish: (a: number) => [number, number, number];
    readonly offpart_comments_json: (a: number) => [number, number];
    readonly offpart_flags: (a: number) => number;
    readonly offpart_take_color_tokens: (a: number) => [number, number];
    readonly offpart_take_indices: (a: number) => [number, number];
    readonly offpart_take_normals: (a: number) => [number, number];
    readonly offpart_take_positions: (a: number) => [number, number];
    readonly offpart_take_triangle_colors: (a: number) => [number, number];
    readonly offstream_finish: (a: number) => [number, number, number];
    readonly offstream_push: (a: number, b: number, c: number) => [number, number];
    readonly order_points: (a: number, b: number, c: any, d: number, e: number, f: any, g: number) => [number, number, number, number];
    readonly parse_at: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly parse_colmap_cameras: (a: number, b: number) => [number, number, number, number];
    readonly parse_colmap_images: (a: number, b: number) => [number, number, number, number];
    readonly parse_colmap_points3d: (a: number, b: number) => [number, number, number];
    readonly parse_copc_node: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly parse_e57: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly parse_e57_scan: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => [number, number, number];
    readonly parse_float_records: (a: number, b: number, c: number) => [number, number, number];
    readonly parse_gltf: (a: number, b: number) => [number, number, number];
    readonly parse_las: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly parse_las_range: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => [number, number, number];
    readonly parse_nrrd: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly parse_obj: (a: number, b: number) => [number, number, number];
    readonly parse_off: (a: number, b: number) => [number, number, number];
    readonly parse_pcd: (a: number, b: number) => [number, number, number];
    readonly parse_pcd_ascii_range: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly parse_pcd_binary_range: (a: number, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly parse_ply: (a: number, b: number) => [number, number, number];
    readonly parse_ply_at: (a: number, b: number) => [number, number, number];
    readonly parse_pts: (a: number, b: number) => number;
    readonly parse_row_range: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly parse_stl: (a: number, b: number) => number;
    readonly parse_text_table: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly parse_xyz: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly pcd_ascii_plan: (a: number, b: number) => [number, number];
    readonly pcd_binary_plan: (a: number, b: number) => [number, number];
    readonly pick_points_screen_space: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: any) => void;
    readonly plan_rows: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly ply_ascii_triangle_lines: (a: number, b: number) => [number, number];
    readonly ply_ascii_vertex_lines: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number, t: number, u: number, v: number) => [number, number, number, number];
    readonly plyresult_bbox: (a: number) => [number, number];
    readonly plyresult_face_count: (a: number) => number;
    readonly plyresult_has_colors: (a: number) => number;
    readonly plyresult_has_intensity: (a: number) => number;
    readonly plyresult_has_normals: (a: number) => number;
    readonly plyresult_is_gaussian_splat: (a: number) => number;
    readonly plyresult_metadata_json: (a: number) => [number, number];
    readonly plyresult_scalar_field_names: (a: number) => [number, number];
    readonly plyresult_take_colors: (a: number) => [number, number];
    readonly plyresult_take_face_indices: (a: number) => [number, number];
    readonly plyresult_take_face_sizes: (a: number) => [number, number];
    readonly plyresult_take_intensity: (a: number) => [number, number];
    readonly plyresult_take_normals: (a: number) => [number, number];
    readonly plyresult_take_positions: (a: number) => [number, number];
    readonly plyresult_take_sample_indices: (a: number) => [number, number];
    readonly plyresult_take_scalar_at: (a: number, b: number) => [number, number];
    readonly plyresult_vertex_count: (a: number) => number;
    readonly plysamplereader_finish: (a: number) => [number, number, number];
    readonly plysamplereader_minimum_bytes_per_point: (a: number) => number;
    readonly plysamplereader_open: (a: number, b: number, c: number) => [number, number, number];
    readonly plysamplereader_push: (a: number, b: number, c: number) => [number, number];
    readonly plysamplereader_record_bytes: (a: number) => number;
    readonly plysamplereader_vertex_count: (a: number) => number;
    readonly plyvertexstream_alternate_colors_ptr: (a: number) => number;
    readonly plyvertexstream_bbox: (a: number) => [number, number];
    readonly plyvertexstream_chunk_records: (a: number) => number;
    readonly plyvertexstream_colors_ptr: (a: number) => number;
    readonly plyvertexstream_data_start: (a: number) => number;
    readonly plyvertexstream_decode: (a: number, b: number) => number;
    readonly plyvertexstream_decoded: (a: number) => number;
    readonly plyvertexstream_first_non_finite: (a: number) => number;
    readonly plyvertexstream_has_color_scale: (a: number) => number;
    readonly plyvertexstream_has_colors: (a: number) => number;
    readonly plyvertexstream_has_intensity: (a: number) => number;
    readonly plyvertexstream_has_normals: (a: number) => number;
    readonly plyvertexstream_input_ptr: (a: number) => number;
    readonly plyvertexstream_intensity_ptr: (a: number) => number;
    readonly plyvertexstream_is_gaussian_splat: (a: number) => number;
    readonly plyvertexstream_metadata_json: (a: number) => [number, number];
    readonly plyvertexstream_normals_ptr: (a: number) => number;
    readonly plyvertexstream_open: (a: number, b: number) => number;
    readonly plyvertexstream_open_with_color_scale: (a: number, b: number) => number;
    readonly plyvertexstream_positions_ptr: (a: number) => number;
    readonly plyvertexstream_scalar_field_names: (a: number) => [number, number];
    readonly plyvertexstream_scalar_ptr: (a: number, b: number) => number;
    readonly plyvertexstream_stride: (a: number) => number;
    readonly plyvertexstream_vertex_count: (a: number) => number;
    readonly point_distances: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly pointcloudresult_bbox: (a: number) => [number, number];
    readonly pointcloudresult_has_colors: (a: number) => number;
    readonly pointcloudresult_has_intensity: (a: number) => number;
    readonly pointcloudresult_has_normals: (a: number) => number;
    readonly pointcloudresult_metadata_json: (a: number) => [number, number];
    readonly pointcloudresult_ply_byte_colors: (a: number) => number;
    readonly pointcloudresult_scalar_field_names: (a: number) => [number, number];
    readonly pointcloudresult_skipped_rows: (a: number) => number;
    readonly pointcloudresult_source_count: (a: number) => number;
    readonly pointcloudresult_source_rows_identity: (a: number) => number;
    readonly pointcloudresult_take_colors: (a: number) => [number, number];
    readonly pointcloudresult_take_intensity: (a: number) => [number, number];
    readonly pointcloudresult_take_normals: (a: number) => [number, number];
    readonly pointcloudresult_take_positions: (a: number) => [number, number];
    readonly pointcloudresult_take_scalar_at: (a: number, b: number) => [number, number];
    readonly pointcloudresult_take_source_indices: (a: number) => [number, number];
    readonly pointcloudresult_vertex_count: (a: number) => number;
    readonly register_pair: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly registrationresult_matrix: (a: number) => [number, number];
    readonly registrationresult_stats: (a: number) => [number, number];
    readonly row_stream: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly sample_bin: (a: any, b: number, c: number, d: number, e: number) => [number, number, number];
    readonly sample_e57: (a: any, b: number, c: number, d: number, e: any) => [number, number, number];
    readonly sample_e57_info: (a: any, b: number) => [number, number, number, number];
    readonly sample_indices: (a: number, b: number) => [number, number, number, number];
    readonly sample_las: (a: any, b: number, c: number, d: number) => [number, number, number];
    readonly sample_npy: (a: any, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly sample_npy_info: (a: number, b: number, c: number) => [number, number, number, number];
    readonly sample_pcd: (a: any, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly sample_pcd_info: (a: number, b: number) => [number, number, number, number];
    readonly sample_stonex: (a: any, b: number, c: number, d: number) => [number, number, number];
    readonly sample_text: (a: any, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => [number, number, number];
    readonly sample_text_count: (a: any, b: number, c: number, d: number) => [number, number, number];
    readonly scalar_percentiles: (a: number, b: number, c: number, d: number) => [number, number];
    readonly scalar_summary: (a: number, b: number) => [number, number];
    readonly select_point_indices: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => [number, number];
    readonly stl_firsts_merge: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly stl_part_stream: (a: number, b: number, c: number) => number;
    readonly stl_stream: (a: number, b: number, c: number) => number;
    readonly stl_vertex_buckets: (a: number, b: number, c: number) => [number, number];
    readonly stl_vertex_range: (a: number, b: number, c: number) => number;
    readonly stlfirstsmerge_add_part: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => [number, number];
    readonly stlfirstsmerge_finish: (a: number) => number;
    readonly stlstream_finish: (a: number) => number;
    readonly stlstream_push: (a: number, b: number, c: number) => void;
    readonly stlvertexrange_scan: (a: number, b: number, c: number) => [number, number];
    readonly stlvertexrange_scan_numbered: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly stonex_decode_frame: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly stonex_decode_scan: (a: number, b: number) => [number, number, number];
    readonly stonex_decode_scan_known_layout: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => [number, number, number];
    readonly stonex_scan_trig: (a: number, b: number, c: number) => [number, number];
    readonly stonexcolourresult_candidate_total: (a: number) => number;
    readonly stonexcolourresult_coloured_points: (a: number) => number;
    readonly stonexcolourresult_pixels_in_frame: (a: number) => number;
    readonly stonexcolourresult_take_colours: (a: number) => [number, number];
    readonly stonexcolourresult_take_frame_indices: (a: number) => [number, number];
    readonly stonexcoloursession_colour_scan: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly stonexcoloursession_frame_preview: (a: number, b: number, c: number) => number;
    readonly stonexcoloursession_new: (a: number, b: number, c: number, d: number) => [number, number, number];
    readonly stonexpreview_height: (a: number) => number;
    readonly stonexpreview_take_rgba: (a: number) => [number, number];
    readonly stonexpreview_width: (a: number) => number;
    readonly stonexrgbimage_height: (a: number) => number;
    readonly stonexrgbimage_take_data: (a: number) => [number, number];
    readonly stonexrgbimage_width: (a: number) => number;
    readonly stonexscanpoints_bounds: (a: number) => [number, number];
    readonly stonexscanpoints_point_count: (a: number) => number;
    readonly stonexscanpoints_take_column_azimuths: (a: number) => [number, number];
    readonly stonexscanpoints_take_intensity: (a: number) => [number, number];
    readonly stonexscanpoints_take_points_per_column: (a: number) => [number, number];
    readonly stonexscanpoints_take_positions: (a: number) => [number, number];
    readonly stonexstationsession_colour_scan: (a: number, b: number) => number;
    readonly stonexstationsession_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) => [number, number, number];
    readonly stonexstationsession_newly_colored: (a: number) => number;
    readonly stonexstationsession_occluded_samples: (a: number) => number;
    readonly stonexstationsession_recolored: (a: number) => number;
    readonly stonexstationsession_scan_colours: (a: number, b: number) => [number, number];
    readonly stonexstationsession_scan_count: (a: number) => number;
    readonly stonexstationsession_scan_frame_indices: (a: number, b: number) => [number, number];
    readonly stonexstationsession_take_changed: (a: number) => [number, number];
    readonly stonexstationsession_take_coloured: (a: number) => [number, number];
    readonly stonexstationsession_take_colours: (a: number) => [number, number];
    readonly stonexstationsession_take_frame_indices: (a: number) => [number, number];
    readonly streamparser_declared_rows: (a: number) => number;
    readonly streamparser_failed: (a: number) => number;
    readonly streamparser_finish: (a: number) => number;
    readonly streamparser_new: (a: number, b: number, c: number, d: number) => number;
    readonly streamparser_push: (a: number, b: number, c: number) => void;
    readonly texttablestream_finish: (a: number) => [number, number, number];
    readonly texttablestream_new: (a: number, b: number) => [number, number, number];
    readonly texttablestream_push: (a: number, b: number, c: number) => void;
    readonly volumepoints_point_count: (a: number) => number;
    readonly volumepoints_take_colors: (a: number) => [number, number];
    readonly volumepoints_take_intensity: (a: number) => [number, number];
    readonly volumepoints_take_positions: (a: number) => [number, number];
    readonly voxelmesh_face_count: (a: number) => number;
    readonly voxelmesh_step: (a: number) => [number, number];
    readonly voxelmesh_take_colors: (a: number) => [number, number];
    readonly voxelmesh_take_indices: (a: number) => [number, number];
    readonly voxelmesh_take_intensity: (a: number) => [number, number];
    readonly voxelmesh_take_positions: (a: number) => [number, number];
    readonly voxelmesh_vertex_count: (a: number) => number;
    readonly voxelmesh_voxel_count: (a: number) => number;
    readonly voxelmesh_voxel_size: (a: number) => [number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __externref_drop_slice: (a: number, b: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
