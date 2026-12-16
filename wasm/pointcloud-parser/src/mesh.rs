//! Triangle-mesh formats: STL (binary and ASCII) and OFF.
//!
//! These used to be parsed in TypeScript into one object per triangle or
//! vertex, which the extension then posted to the webview. VS Code serialises
//! everything in a webview message that is not an `ArrayBuffer` as JSON, so a
//! two-million-triangle STL did not load at all: the JSON passed V8's string
//! limit. Here the result is packed typed arrays from the start - positions,
//! optional normals and colours, and a triangle index buffer - which cross the
//! message boundary as raw buffers and go straight into a `BufferGeometry`.
//!
//! The output deliberately reproduces what the viewer built from the old
//! object form, vertex for vertex, so the change is invisible on screen:
//!
//! * STL vertices are welded by exact coordinate, in first-seen order. A
//!   welded vertex keeps the facet normal and colour of the triangle that
//!   introduced it. Uncoloured vertices are grey 180. In a file that colours
//!   its facets, a corner whose facet colour differs from its vertex's gets
//!   a vertex of its own (see [`stl_split_key`]), so colours stay flat per
//!   facet instead of blending across the facets that share a corner.
//! * OFF polygons are fan-triangulated, and malformed files are rejected with
//!   the messages the TypeScript parser used.

// Numeric narrowing here is the format's own: the viewer's GPU buffers are
// f32 positions and u32 indices, colours are clamped to 0..=255 before the
// cast, and counts are bounded by wasm32 memory, far below u32::MAX.
#![allow(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss
)]

use std::collections::HashMap;
use std::hash::{BuildHasherDefault, Hasher};
use wasm_bindgen::prelude::*;

/// A parsed triangle mesh. Buffers are moved out with the `take_*` methods.
#[wasm_bindgen]
pub struct MeshResult {
    positions: Vec<f32>,
    normals: Vec<f32>,
    colors: Vec<u8>,
    indices: Vec<u32>,
    has_normals: bool,
    has_colors: bool,
    /// Format facts the buffers cannot carry, as JSON.
    metadata: String,
    /// Vertices drawn as points beside the triangles (glTF POINTS
    /// primitives in a file that also has triangles).
    point_indices: Vec<u32>,
}

impl MeshResult {
    /// For the other mesh readers in this crate (glTF).
    pub(crate) fn from_parts(
        positions: Vec<f32>,
        normals: Option<Vec<f32>>,
        colors: Option<Vec<u8>>,
        indices: Vec<u32>,
        metadata: String,
    ) -> Self {
        MeshResult {
            positions,
            has_normals: normals.is_some(),
            normals: normals.unwrap_or_default(),
            has_colors: colors.is_some(),
            colors: colors.unwrap_or_default(),
            indices,
            metadata,
            point_indices: Vec::new(),
        }
    }
}

#[wasm_bindgen]
impl MeshResult {
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn vertex_count(&self) -> u32 {
        (self.positions.len() / 3) as u32
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn triangle_count(&self) -> u32 {
        (self.indices.len() / 3) as u32
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn has_normals(&self) -> bool {
        self.has_normals
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn has_colors(&self) -> bool {
        self.has_colors
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn metadata_json(&self) -> String {
        self.metadata.clone()
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.positions)
    }
    pub fn take_normals(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.normals)
    }
    pub fn take_colors(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.colors)
    }
    pub fn take_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.indices)
    }
    /// Vertices to draw as points beside the triangles.
    pub fn take_point_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.point_indices)
    }
}

impl MeshResult {
    /// Attaches vertices to draw as points beside the triangles.
    pub(crate) fn with_point_indices(mut self, point_indices: Vec<u32>) -> Self {
        self.point_indices = point_indices;
        self
    }
}

/// `FxHash`: the welding map hashes millions of coordinate triples, where the
/// default `SipHash` is the dominant cost and its `DoS` resistance buys nothing.
#[derive(Default)]
struct FxHasher(u64);

impl Hasher for FxHasher {
    #[inline]
    fn write(&mut self, bytes: &[u8]) {
        for &b in bytes {
            self.write_u64(u64::from(b));
        }
    }
    #[inline]
    fn write_u64(&mut self, value: u64) {
        self.0 = (self.0.rotate_left(5) ^ value).wrapping_mul(0x51_7c_c1_b7_27_22_0a_95);
    }
    #[inline]
    fn finish(&self) -> u64 {
        self.0
    }
}

type FxMap<K, V> = HashMap<K, V, BuildHasherDefault<FxHasher>>;

/// The welding key of one coordinate, matching the JavaScript string key it
/// replaces (`${x},${y},${z}`): `-0` prints as `0` and every NaN as `NaN`, so
/// those collapse to one key each; every other distinct value stays distinct.
#[inline]
fn weld_bits(value: f64) -> u64 {
    if value == 0.0 {
        0
    } else if value.is_nan() {
        f64::NAN.to_bits()
    } else {
        value.to_bits()
    }
}

/// [`weld_bits`] for a binary STL's f32 coordinates. Distinct f32 values stay
/// distinct as doubles, so keying on the f32 bits welds exactly the same
/// corners with half the key size.
#[inline]
fn weld_bits32(value: f32) -> u32 {
    if value == 0.0 {
        0
    } else if value.is_nan() {
        f32::NAN.to_bits()
    } else {
        value.to_bits()
    }
}

/// A corner key, hashed in whole words. The derived `Hash` of an array writes
/// a length prefix and every element separately, which is most of the cost of
/// a weld lookup.
#[derive(Clone, Copy, PartialEq, Eq)]
struct Key32([u32; 3]);

impl std::hash::Hash for Key32 {
    #[inline]
    fn hash<H: Hasher>(&self, state: &mut H) {
        state.write_u64(u64::from(self.0[0]) | (u64::from(self.0[1]) << 32));
        state.write_u64(u64::from(self.0[2]));
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
struct Key64([u64; 3]);

impl std::hash::Hash for Key64 {
    #[inline]
    fn hash<H: Hasher>(&self, state: &mut H) {
        state.write_u64(self.0[0]);
        state.write_u64(self.0[1]);
        state.write_u64(self.0[2]);
    }
}

/// Where a welder finds the vertex a corner key already has.
trait WeldIndex<K> {
    fn for_vertices(vertices: usize) -> Self;
    /// Room for `more` vertices beyond those in `positions`.
    fn reserve(&mut self, more: usize, positions: &[f32]);
    /// The vertex that has `key`, or `next` once recorded as its vertex.
    fn index_of(&mut self, key: K, next: u32, positions: &[f32]) -> u32;
}

impl WeldIndex<Key64> for FxMap<Key64, u32> {
    fn for_vertices(vertices: usize) -> Self {
        let mut map = FxMap::default();
        map.reserve(vertices);
        map
    }
    fn reserve(&mut self, more: usize, _positions: &[f32]) {
        HashMap::reserve(self, more);
    }
    #[inline]
    fn index_of(&mut self, key: Key64, next: u32, _positions: &[f32]) -> u32 {
        *self.entry(key).or_insert(next)
    }
}

/// The binary welder's map with only vertex numbers in its slots: a binary
/// STL's key is the bits of the coordinates the vertex keeps, so the key of an
/// occupied slot is read back from `positions` instead of being stored. Four
/// bytes a slot instead of the sixteen (plus control byte) of a `HashMap`
/// entry; the map is the largest buffer while a file that barely welds is
/// read, and wasm memory never gives it back.
struct IndexTable32 {
    slots: Vec<u32>,
    len: usize,
}

const EMPTY_SLOT: u32 = u32::MAX;

impl IndexTable32 {
    #[inline]
    fn hash(key: Key32) -> usize {
        let mut hasher = FxHasher::default();
        std::hash::Hash::hash(&key, &mut hasher);
        // The multiply leaves its best bits at the top.
        (hasher.finish() >> 32) as usize
    }

    #[inline]
    fn key_at(positions: &[f32], vertex: u32) -> Key32 {
        let at = vertex as usize * 3;
        Key32([
            weld_bits32(positions[at]),
            weld_bits32(positions[at + 1]),
            weld_bits32(positions[at + 2]),
        ])
    }

    /// Slots for `vertices` at most three quarters full.
    fn slots_for(vertices: usize) -> usize {
        (vertices.saturating_mul(4) / 3 + 1)
            .next_power_of_two()
            .max(16)
    }

    fn rebuild(&mut self, slot_count: usize, positions: &[f32]) {
        let mut slots = vec![EMPTY_SLOT; slot_count];
        let mask = slot_count - 1;
        for &vertex in self.slots.iter().filter(|&&vertex| vertex != EMPTY_SLOT) {
            let mut at = Self::hash(Self::key_at(positions, vertex)) & mask;
            while slots[at] != EMPTY_SLOT {
                at = (at + 1) & mask;
            }
            slots[at] = vertex;
        }
        self.slots = slots;
    }
}

impl WeldIndex<Key32> for IndexTable32 {
    fn for_vertices(vertices: usize) -> Self {
        IndexTable32 {
            slots: vec![EMPTY_SLOT; Self::slots_for(vertices)],
            len: 0,
        }
    }
    fn reserve(&mut self, more: usize, positions: &[f32]) {
        let wanted = Self::slots_for(self.len + more);
        if wanted > self.slots.len() {
            self.rebuild(wanted, positions);
        }
    }
    #[inline]
    fn index_of(&mut self, key: Key32, next: u32, positions: &[f32]) -> u32 {
        if (self.len + 1) * 4 > self.slots.len() * 3 {
            self.rebuild(self.slots.len() * 2, positions);
        }
        let mask = self.slots.len() - 1;
        let mut at = Self::hash(key) & mask;
        loop {
            let vertex = self.slots[at];
            if vertex == EMPTY_SLOT {
                self.slots[at] = next;
                self.len += 1;
                return next;
            }
            if Self::key_at(positions, vertex) == key {
                return vertex;
            }
            at = (at + 1) & mask;
        }
    }
}

const STL_GREY: u8 = 180;

/// The key of the copy of welded vertex `vertex` that a facet of colour
/// `rgb` uses instead, in a coloured STL whose facets of several colours
/// meet at that corner. A file's colour splits are made in first-seen
/// order: the welded vertex keeps the colour of the facet that introduced
/// it, and each other colour a corner there needs is a new vertex, with
/// that corner's coordinates and facet normal, the first time it is seen.
/// [`StlWelder`] and [`StlFirstsMerge`] both split this way, so the
/// parallel parse still matches the whole-file one. An uncoloured file is
/// never split: its colours are all the same grey.
///
/// The vertex is in the low bits: `FxHasher`'s multiply carries only low
/// bits upwards, and the map indexes by the low bits of the hash, so a key
/// whose low bits were the few colours of a file put every copy in a
/// handful of probe runs (six times slower to load).
#[inline]
fn stl_split_key(vertex: u32, rgb: [u8; 3]) -> u64 {
    u64::from(vertex)
        | (u64::from(rgb[0]) << 32)
        | (u64::from(rgb[1]) << 40)
        | (u64::from(rgb[2]) << 48)
}

type BinaryWelder = StlWelder<Key32, IndexTable32>;

/// Corners welded before [`StlWelder`] checks its guess of the vertex count.
const WELD_PROBE_CORNERS: usize = 3 * 65_536;

/// Accumulates welded STL triangles.
struct StlWelder<K, M> {
    map: M,
    key: std::marker::PhantomData<K>,
    positions: Vec<f32>,
    normals: Vec<f32>,
    /// Empty until the first coloured facet: most STL files colour none, and
    /// their grey would be a third buffer nobody reads.
    colors: Vec<u8>,
    colored: bool,
    /// The colour copies of welded vertices (see [`stl_split_key`]); empty,
    /// and never allocated, in an uncoloured file.
    splits: FxMap<u64, u32>,
    indices: Vec<u32>,
    /// Every corner the file declares, and how many have been pushed.
    corners: usize,
    pushed: usize,
    /// Size for the sample's projection whenever it outgrows the guess, not
    /// only for a file that barely welds (see `reserve_for_sample`).
    trust_sample: bool,
}

impl<K, M: WeldIndex<K>> StlWelder<K, M> {
    fn with_triangles(triangles: usize) -> Self {
        // A closed surface welds to roughly half as many vertices as
        // triangles; the buffers grow if that guess is low.
        let vertices = triangles / 2 + 16;
        StlWelder {
            map: M::for_vertices(vertices),
            key: std::marker::PhantomData,
            positions: Vec::with_capacity(vertices * 3),
            normals: Vec::with_capacity(vertices * 3),
            colors: Vec::new(),
            colored: false,
            splits: FxMap::default(),
            indices: Vec::with_capacity(triangles * 3),
            corners: triangles * 3,
            pushed: 0,
            trust_sample: false,
        }
    }

    /// A file whose facets barely share corners (a triangle soup, or a mesh
    /// written without shared vertices in exact coordinates) outgrows the
    /// closed-surface guess several times over, and every doubling of the map
    /// and the vertex buffers held the old and new allocations at once in
    /// wasm memory, which never shrinks. Once a sample says so, size them for
    /// the projected count in one step. A closed surface is left alone,
    /// unless `trust_sample` is set.
    #[cold]
    fn reserve_for_sample(&mut self) {
        let unique = self.positions.len() / 3;
        // Below one new vertex per two corners the guess holds.
        if !self.trust_sample && unique * 2 <= self.pushed {
            return;
        }
        let projected = (unique as f64 * self.corners as f64 / self.pushed as f64 * 1.05) as usize;
        let projected = projected.min(self.corners);
        if projected <= self.positions.capacity() / 3 {
            return;
        }
        let more = projected - unique;
        self.map.reserve(more, &self.positions);
        self.positions.reserve_exact(more * 3);
        self.normals.reserve_exact(more * 3);
        if self.colored {
            self.colors.reserve_exact(more * 3);
        }
    }

    /// The first coloured facet: earlier vertices were grey.
    #[cold]
    fn start_colors(&mut self) {
        self.colored = true;
        self.colors.reserve_exact(self.positions.capacity());
        self.colors.resize(self.positions.len(), STL_GREY);
    }

    #[inline]
    fn push_corner(&mut self, key: K, xyz: [f32; 3], normal: [f32; 3], color: Option<[u8; 3]>) {
        let index = self.weld(key, xyz, normal, color);
        self.indices.push(index);
    }

    /// The vertex of a corner, added with this normal and colour if new.
    #[inline]
    fn weld(&mut self, key: K, xyz: [f32; 3], normal: [f32; 3], color: Option<[u8; 3]>) -> u32 {
        if color.is_some() && !self.colored {
            self.start_colors();
        }
        self.pushed += 1;
        if self.pushed == WELD_PROBE_CORNERS && self.corners > WELD_PROBE_CORNERS {
            self.reserve_for_sample();
        }
        let next = (self.positions.len() / 3) as u32;
        let index = self.map.index_of(key, next, &self.positions);
        if index == next {
            self.positions.extend(xyz);
            self.normals.extend(normal);
            if self.colored {
                self.colors.extend(color.unwrap_or([STL_GREY; 3]));
            }
            return index;
        }
        if self.colored {
            let rgb = color.unwrap_or([STL_GREY; 3]);
            let at = index as usize * 3;
            if self.colors[at..at + 3] != rgb {
                return self.color_copy(index, xyz, normal, rgb);
            }
        }
        index
    }

    /// The copy of colour `rgb` of welded vertex `vertex`, which has another
    /// colour, added with this corner's coordinates and normal if new.
    ///
    /// Kept out of line: inlined, it slowed the uncoloured weld loop, which
    /// never calls it, by about 3%.
    #[inline(never)]
    fn color_copy(&mut self, vertex: u32, xyz: [f32; 3], normal: [f32; 3], rgb: [u8; 3]) -> u32 {
        let next = (self.positions.len() / 3) as u32;
        let copy = *self
            .splits
            .entry(stl_split_key(vertex, rgb))
            .or_insert(next);
        if copy == next {
            self.positions.extend(xyz);
            self.normals.extend(normal);
            self.colors.extend(rgb);
        }
        copy
    }

    fn finish(self, metadata: String) -> MeshResult {
        MeshResult {
            positions: self.positions,
            normals: self.normals,
            colors: self.colors,
            indices: self.indices,
            has_normals: true,
            has_colors: self.colored,
            metadata,
            point_indices: Vec::new(),
        }
    }
}

fn json_string(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
}

fn stl_metadata(format: &str, header: &str, triangles: usize, has_colors: bool) -> String {
    format!(
        "{{\"format\":\"{format}\",\"header\":{},\"triangleCount\":{triangles},\"sourceHasColors\":{has_colors}}}",
        json_string(header)
    )
}

/// The size test the TypeScript parser used to tell a binary STL from an ASCII
/// one that happens to start with `solid`: the declared triangle count must
/// account for the file length, within a tolerance.
///
/// Reads only the file's first 84 bytes and its total length.
fn is_binary_stl_of(head: &[u8], total_len: usize) -> bool {
    if head.len() < 84 {
        return false;
    }
    let count = u64::from(u32::from_le_bytes([head[80], head[81], head[82], head[83]]));
    if count > 100_000_000 {
        return false;
    }
    // u64: on wasm32 the product of a large count overflows usize.
    let expected = 84 + count * 50;
    let tolerance = 100u64.max(count / 10);
    (total_len as u64).abs_diff(expected) <= tolerance
}

fn looks_like_ascii_stl(data: &[u8]) -> bool {
    looks_like_ascii_stl_of(data, data.len())
}

/// [`looks_like_ascii_stl`] from the file's first bytes (at least 1024 of
/// them, or all of a shorter file) and its total length.
fn looks_like_ascii_stl_of(head: &[u8], total_len: usize) -> bool {
    let head_text = String::from_utf8_lossy(&head[..head.len().min(1024)]).to_lowercase();
    // `solid` may stand alone on its line: the name is optional.
    let solid = head_text.contains("solid ")
        || head_text
            .trim_start()
            .strip_prefix("solid")
            .is_some_and(|rest| {
                rest.is_empty() || rest.starts_with(|c: char| c.is_ascii_whitespace())
            });
    if !solid || is_binary_stl_of(head, total_len) {
        return false;
    }
    // Any whitespace may separate `facet` and `normal`. A solid name longer
    // than the head hides the first facet; text throughout still says ASCII.
    let facet = head_text
        .split_ascii_whitespace()
        .collect::<Vec<_>>()
        .windows(2)
        .any(|pair| pair == ["facet", "normal"]);
    facet || (head.len() >= 1024 && is_text(&head[..1024]))
}

/// Whether every byte is printable ASCII or ordinary whitespace.
fn is_text(bytes: &[u8]) -> bool {
    bytes
        .iter()
        .all(|&b| b.is_ascii_graphic() || b.is_ascii_whitespace())
}

/// Parse an STL file, binary or ASCII.
#[wasm_bindgen]
#[must_use]
pub fn parse_stl(data: &[u8]) -> MeshResult {
    if looks_like_ascii_stl(data) {
        parse_ascii_stl(data)
    } else {
        parse_binary_stl(data)
    }
}

fn parse_binary_stl(data: &[u8]) -> MeshResult {
    let header = stl_header_text(data);
    let declared = if data.len() >= 84 {
        u32::from_le_bytes([data[80], data[81], data[82], data[83]]) as usize
    } else {
        0
    };
    // A truncated file keeps the triangles it actually holds.
    let available = data.len().saturating_sub(84) / 50;
    let count = declared.min(available);
    let mut welder = BinaryWelder::with_triangles(count);
    let mut has_colors = false;
    let magics = magics_default_color(data);
    for t in 0..count {
        let at = 84 + t * 50;
        push_binary_facet(&mut welder, &data[at..at + 50], magics, &mut has_colors);
    }
    welder.finish(stl_metadata("binary", &header, count, has_colors))
}

/// The default colour of a Materialise Magics STL, whose 80-byte header
/// holds `COLOR=` and then R, G, B and alpha bytes. Its facets use the
/// attribute word differently from VisCAM's (see [`facet_color`]).
fn magics_default_color(head: &[u8]) -> Option<[u8; 3]> {
    let header = head.get(..80)?;
    let at = header.windows(6).position(|w| w == b"COLOR=")? + 6;
    let rgb = header.get(at..at + 3)?;
    Some([rgb[0], rgb[1], rgb[2]])
}

/// A 5-bit channel as a byte.
#[inline]
fn five_bits(value: u16) -> u8 {
    ((u32::from(value & 0x1f) * 255 + 15) / 31) as u8
}

/// A binary facet's colour from its attribute word, by the two conventions
/// in use (both 15-bit, neither RGB565):
/// - Materialise Magics (`COLOR=` in the header): red in bits 0-4, green
///   5-9, blue 10-14; bit 15 clear means the facet has its own colour, set
///   means the header's default.
/// - VisCAM/SolidView otherwise: blue in bits 0-4, green 5-9, red 10-14,
///   and bit 15 set when the colour is valid. A plain STL writes 0 there.
#[inline]
fn facet_color(attribute: u16, magics: Option<[u8; 3]>) -> Option<[u8; 3]> {
    match magics {
        Some(default) if attribute & 0x8000 != 0 => Some(default),
        Some(_) => Some([
            five_bits(attribute),
            five_bits(attribute >> 5),
            five_bits(attribute >> 10),
        ]),
        None if attribute & 0x8000 != 0 => Some([
            five_bits(attribute >> 10),
            five_bits(attribute >> 5),
            five_bits(attribute),
        ]),
        None => None,
    }
}

/// One 50-byte binary facet into the welder.
#[inline]
fn push_binary_facet(
    welder: &mut BinaryWelder,
    facet: &[u8],
    magics: Option<[u8; 3]>,
    has_colors: &mut bool,
) {
    let f32_at =
        |at: usize| f32::from_le_bytes([facet[at], facet[at + 1], facet[at + 2], facet[at + 3]]);
    let normal = [f32_at(0), f32_at(4), f32_at(8)];
    let attribute = u16::from_le_bytes([facet[48], facet[49]]);
    let color = facet_color(attribute, magics);
    if color.is_some() {
        *has_colors = true;
    }
    for corner in 0..3 {
        let base = 12 + corner * 12;
        let xyz = [f32_at(base), f32_at(base + 4), f32_at(base + 8)];
        let key = Key32([
            weld_bits32(xyz[0]),
            weld_bits32(xyz[1]),
            weld_bits32(xyz[2]),
        ]);
        welder.push_corner(key, xyz, normal, color);
    }
}

/// A binary STL fed in pieces: the same mesh as [`parse_stl`] without the whole
/// file in wasm memory, which never shrinks. A 200 MB file was a 200 MB copy
/// beside the welded mesh it decodes to.
#[wasm_bindgen]
pub struct StlStream {
    welder: BinaryWelder,
    header: String,
    count: usize,
    done: usize,
    /// A facet split across two pushes.
    pending: Vec<u8>,
    has_colors: bool,
    /// The default colour of a Materialise Magics file.
    magics: Option<[u8; 3]>,
}

/// A stream for a binary STL whose first bytes (at least 1024, or the whole
/// file) are `head` and whose length is `total_len`; push everything after
/// the 84-byte header. `None` for a file [`parse_stl`] would read as ASCII, or
/// one too short to hold a header.
#[wasm_bindgen]
#[must_use]
pub fn stl_stream(head: &[u8], total_len: f64) -> Option<StlStream> {
    let count = binary_stl_facets(head, total_len)? as usize;
    Some(StlStream {
        welder: StlWelder::with_triangles(count),
        header: stl_header_text(head),
        count,
        done: 0,
        pending: Vec::with_capacity(50),
        has_colors: false,
        magics: magics_default_color(head),
    })
}

/// The facets a binary STL holds - its declared count, or fewer when the file
/// ends early - from its first bytes (at least 1024, or the whole file) and
/// its length. `None` for a file [`parse_stl`] would read as ASCII, or one too
/// short to hold a header.
fn binary_stl_facets(head: &[u8], total_len: f64) -> Option<u32> {
    if !(total_len.is_finite() && total_len >= 84.0 && total_len <= usize::MAX as f64) {
        return None;
    }
    let total_len = total_len as usize;
    if head.len() < 84 || looks_like_ascii_stl_of(head, total_len) {
        return None;
    }
    let declared = u32::from_le_bytes([head[80], head[81], head[82], head[83]]);
    // At most the declared u32, so the narrowing cannot truncate.
    Some(declared.min(((total_len - 84) / 50) as u32))
}

/// The header text of a binary STL whose first 80 bytes `head` holds.
fn stl_header_text(head: &[u8]) -> String {
    head.get(..80).map_or_else(String::new, |header| {
        String::from_utf8_lossy(header)
            .replace('\0', "")
            .trim()
            .to_string()
    })
}

#[wasm_bindgen]
impl StlStream {
    /// The next bytes of the file after its header.
    pub fn push(&mut self, mut bytes: &[u8]) {
        if !self.pending.is_empty() {
            let need = (50 - self.pending.len()).min(bytes.len());
            self.pending.extend_from_slice(&bytes[..need]);
            bytes = &bytes[need..];
            if self.pending.len() < 50 {
                return;
            }
            if self.done < self.count {
                push_binary_facet(
                    &mut self.welder,
                    &self.pending,
                    self.magics,
                    &mut self.has_colors,
                );
                self.done += 1;
            }
            self.pending.clear();
        }
        while self.done < self.count && bytes.len() >= 50 {
            push_binary_facet(
                &mut self.welder,
                &bytes[..50],
                self.magics,
                &mut self.has_colors,
            );
            bytes = &bytes[50..];
            self.done += 1;
        }
        if self.done < self.count {
            self.pending.extend_from_slice(bytes);
        }
    }

    /// The welded mesh of the facets pushed.
    #[must_use]
    pub fn finish(self) -> MeshResult {
        self.welder.finish(stl_metadata(
            "binary",
            &self.header,
            self.done,
            self.has_colors,
        ))
    }
}

/// One facet range of a binary STL split for welding on several threads: push
/// its `facets` facets (`50 * facets` bytes, in pieces of any size), then
/// `finish`. `head` is the file's first 84 bytes, whose header may name a
/// Magics default colour. The part welds as a file of only its facets would;
/// [`StlVertexRange`] and [`StlFirstsMerge`] join the parts into the mesh of
/// the whole file.
#[wasm_bindgen]
#[must_use]
pub fn stl_part_stream(head: &[u8], facets: u32) -> StlStream {
    let count = facets as usize;
    let mut welder = StlWelder::with_triangles(count);
    // A range of a closed surface has an open edge, and may not be a surface
    // at all (a file can list one kind of facet before another), so its
    // vertices often outnumber the closed-surface guess. Doubling there held
    // up to three times the part's buffers in each worker's wasm memory: size
    // a part from its sample whenever the sample outgrows the guess.
    welder.trust_sample = true;
    StlStream {
        welder,
        header: String::new(),
        count,
        done: 0,
        pending: Vec::with_capacity(50),
        has_colors: false,
        magics: magics_default_color(head),
    }
}

/// The hash range of a weld key, out of `buckets`. The welding table indexes
/// by the low bits of the same hash; the range takes the top ones.
#[inline]
fn weld_bucket(key: Key32, buckets: u32) -> u32 {
    ((IndexTable32::hash(key) as u64 * u64::from(buckets)) >> 32) as u32
}

/// One hash range of the vertices of a binary STL's welded parts, deduplicated
/// across the parts: re-welding the parts' vertex lists in file order (see
/// [`StlFirstsMerge`]), split by key so that several threads share it. A
/// part's vertices are already unique within the part, so a vertex repeats
/// one in an earlier part or none - except a coloured part's colour copies
/// of a corner (see [`stl_split_key`]), which repeat the part's first vertex
/// there, and which the merge tells apart by colour.
///
/// Every range scans the parts' vertices in file order - part by part, each
/// part in its own order - and keeps only the keys in its range. The flat
/// numbering of that order is what [`StlFirstsMerge`] reads: a vertex that
/// repeats an earlier one is answered with the earlier one's flat number, so
/// its first occurrence, which is the vertex the sequential merge would give
/// it, is known without a shared table.
#[wasm_bindgen]
pub struct StlVertexRange {
    bucket: u32,
    buckets: u32,
    /// The range's vertices so far, for the table's key reads.
    positions: Vec<f32>,
    /// The flat number of each of them.
    flat: Vec<u32>,
    map: IndexTable32,
    /// The flat number of the next vertex scanned.
    scanned: u32,
}

/// Range `bucket` of `buckets` of the vertices of a binary STL's parts, of
/// which there are `vertices` between them (to size the range's table).
#[wasm_bindgen]
#[must_use]
pub fn stl_vertex_range(bucket: u32, buckets: u32, vertices: u32) -> StlVertexRange {
    let expected = vertices as usize / buckets.max(1) as usize + 16;
    StlVertexRange {
        bucket,
        buckets: buckets.max(1),
        positions: Vec::with_capacity(expected * 3),
        flat: Vec::with_capacity(expected),
        map: IndexTable32::for_vertices(expected),
        scanned: 0,
    }
}

#[wasm_bindgen]
impl StlVertexRange {
    /// The next vertices in file order, as xyz triples (any number of whole
    /// vertices at a time). Returns a pair for each of them in this range
    /// that repeats an earlier vertex: its flat number, and the earlier
    /// vertex's flat number plus one.
    pub fn scan(&mut self, positions: &[f32]) -> Vec<u32> {
        let mut repeats = Vec::new();
        for xyz in positions.chunks_exact(3) {
            let flat = self.scanned;
            self.scanned += 1;
            let key = weld_key32(xyz);
            if weld_bucket(key, self.buckets) == self.bucket {
                self.visit(key, xyz, flat, &mut repeats);
            }
        }
        repeats
    }

    /// `scan` for vertices known to be in this range, each with its flat
    /// number (`flats`, rising in file order across calls), as
    /// [`stl_vertex_buckets`] hands a part's range of them over: the other
    /// ranges' vertices are not read at all. Not to be mixed with `scan`.
    pub fn scan_numbered(&mut self, positions: &[f32], flats: &[u32]) -> Result<Vec<u32>, JsValue> {
        self.scan_numbered_native(positions, flats)
            .map_err(|message| JsValue::from_str(&message))
    }
}

impl StlVertexRange {
    fn scan_numbered_native(
        &mut self,
        positions: &[f32],
        flats: &[u32],
    ) -> Result<Vec<u32>, String> {
        if positions.len() != flats.len() * 3 {
            return Err("STL vertex range buffers disagree in length".to_string());
        }
        let mut repeats = Vec::new();
        for (xyz, &flat) in positions.chunks_exact(3).zip(flats) {
            self.visit(weld_key32(xyz), xyz, flat, &mut repeats);
        }
        Ok(repeats)
    }

    /// Weld one vertex of this range into the table, or answer its repeat.
    #[inline]
    fn visit(&mut self, key: Key32, xyz: &[f32], flat: u32, repeats: &mut Vec<u32>) {
        let next = self.flat.len() as u32;
        let local = self.map.index_of(key, next, &self.positions);
        if local == next {
            self.positions.extend_from_slice(xyz);
            self.flat.push(flat);
        } else {
            repeats.push(flat);
            repeats.push(self.flat[local as usize] + 1);
        }
    }
}

/// The weld key of one xyz triple.
#[inline]
fn weld_key32(xyz: &[f32]) -> Key32 {
    Key32([
        weld_bits32(xyz[0]),
        weld_bits32(xyz[1]),
        weld_bits32(xyz[2]),
    ])
}

/// A welded part's vertices grouped by the hash range of their weld keys, so
/// that each range's [`StlVertexRange`] is handed its own vertices only
/// (`scan_numbered`) instead of reading every part whole: `buckets + 1`
/// offsets into the rest, then the part's vertex numbers, range by range,
/// each range in the part's order.
#[wasm_bindgen]
#[must_use]
pub fn stl_vertex_buckets(positions: &[f32], buckets: u32) -> Vec<u32> {
    let buckets = buckets.max(1);
    let of: Vec<u32> = positions
        .chunks_exact(3)
        .map(|xyz| weld_bucket(weld_key32(xyz), buckets))
        .collect();
    let head = buckets as usize + 1;
    let mut out = vec![0u32; head + of.len()];
    for &bucket in &of {
        out[bucket as usize + 1] += 1;
    }
    for bucket in 1..head {
        out[bucket] += out[bucket - 1];
    }
    let mut next: Vec<u32> = out[..buckets as usize].to_vec();
    for (vertex, &bucket) in of.iter().enumerate() {
        let at = &mut next[bucket as usize];
        out[head + *at as usize] = vertex as u32;
        *at += 1;
    }
    out
}

/// Joins the parts of a binary STL welded by [`stl_part_stream`], in file
/// order, into exactly the mesh [`parse_stl`] makes of the whole file, once
/// [`StlVertexRange`] has found their repeated vertices: `firsts` gives each
/// vertex of the parts, in flat order, 0 when it is new or the flat number
/// plus one of the vertex it repeats. No key is hashed here.
///
/// Welding a part numbers its vertices in first-seen order, and keeps the
/// actual coordinates, normal and colour of each vertex's first corner in
/// the part. The whole file's vertices are first seen in the first part that
/// has them, in that part's order, so re-welding each part's vertex list in
/// turn - as if each vertex were a corner - reproduces the whole file's
/// vertex list, and the vertex each one welds to is its part's
/// local-to-global renumbering.
///
/// Colours: the sequential welder greys the vertices before its first
/// coloured facet and every vertex an uncoloured facet introduces. A
/// coloured part already holds that grey for such vertices, and an
/// uncoloured part's vertices weld uncoloured, so they turn grey in the same
/// places.
///
/// Colour splits (see [`stl_split_key`]): a coloured part holds one vertex
/// per colour at a shared corner, all with one weld key, so the hash ranges
/// answer each of them with the corner's first vertex in the file. Where
/// that vertex's colour differs, the part's vertex becomes the merged
/// vertex's copy of its colour, the first time that colour is seen there -
/// the split the sequential welder makes at the same corner.
#[wasm_bindgen]
pub struct StlFirstsMerge {
    positions: Vec<f32>,
    normals: Vec<f32>,
    colors: Vec<u8>,
    colored: bool,
    /// The colour copies of merged vertices; empty in an uncoloured file.
    splits: FxMap<u64, u32>,
    indices: Vec<u32>,
    /// The merged vertex of every flat vertex added so far.
    merged_of: Vec<u32>,
    header: String,
    count: usize,
    has_colors: bool,
}

/// A merge of a binary STL with `facets` facets whose first 80 bytes `head`
/// holds; its parts have `vertices` vertices between them, `unique` of them
/// new.
#[wasm_bindgen]
#[must_use]
pub fn stl_firsts_merge(head: &[u8], facets: u32, vertices: u32, unique: u32) -> StlFirstsMerge {
    let (facets, vertices, unique) = (facets as usize, vertices as usize, unique as usize);
    StlFirstsMerge {
        positions: Vec::with_capacity(unique * 3),
        normals: Vec::with_capacity(unique * 3),
        colors: Vec::new(),
        colored: false,
        splits: FxMap::default(),
        indices: Vec::with_capacity(facets * 3),
        merged_of: Vec::with_capacity(vertices),
        header: stl_header_text(head),
        count: facets,
        has_colors: false,
    }
}

#[wasm_bindgen]
impl StlFirstsMerge {
    /// The next part's welded buffers and its stretch of `firsts`; `colors`
    /// is empty for a part without a coloured facet.
    pub fn add_part(
        &mut self,
        positions: &[f32],
        normals: &[f32],
        colors: &[u8],
        indices: &[u32],
        firsts: &[u32],
    ) -> Result<(), JsValue> {
        self.add_part_native(positions, normals, colors, indices, firsts)
            .map_err(|message| JsValue::from_str(&message))
    }

    /// The welded mesh of the whole file.
    #[must_use]
    pub fn finish(self) -> MeshResult {
        MeshResult {
            positions: self.positions,
            normals: self.normals,
            colors: self.colors,
            indices: self.indices,
            has_normals: true,
            has_colors: self.colored,
            metadata: stl_metadata("binary", &self.header, self.count, self.has_colors),
            point_indices: Vec::new(),
        }
    }
}

impl StlFirstsMerge {
    fn add_part_native(
        &mut self,
        positions: &[f32],
        normals: &[f32],
        colors: &[u8],
        indices: &[u32],
        firsts: &[u32],
    ) -> Result<(), String> {
        let colored = !colors.is_empty();
        if !positions.len().is_multiple_of(3)
            || normals.len() != positions.len()
            || (colored && colors.len() != positions.len())
            || firsts.len() * 3 != positions.len()
        {
            return Err("STL part buffers disagree in length".to_string());
        }
        self.has_colors |= colored;
        // As the sequential welder: the vertices before the first coloured
        // facet are grey, and so is every vertex an uncoloured part adds.
        if colored && !self.colored {
            self.colored = true;
            self.colors.reserve_exact(self.positions.capacity());
            self.colors.resize(self.positions.len(), STL_GREY);
        }
        let base = self.merged_of.len();
        if self.colored {
            self.reserve_for_part(colored.then_some(colors), firsts, base);
        }
        for (vertex, &first) in firsts.iter().enumerate() {
            let merged = if first == 0 {
                let at = vertex * 3;
                let merged = (self.positions.len() / 3) as u32;
                self.positions.extend_from_slice(&positions[at..at + 3]);
                self.normals.extend_from_slice(&normals[at..at + 3]);
                if self.colored {
                    if colored {
                        self.colors.extend_from_slice(&colors[at..at + 3]);
                    } else {
                        self.colors.extend([STL_GREY; 3]);
                    }
                }
                merged
            } else {
                let Some(&merged) = self.merged_of.get(first as usize - 1) else {
                    return Err(format!("STL vertex {first} repeats a later one"));
                };
                let at = vertex * 3;
                let rgb = if colored {
                    [colors[at], colors[at + 1], colors[at + 2]]
                } else {
                    [STL_GREY; 3]
                };
                let had = merged as usize * 3;
                if self.colored && self.colors[had..had + 3] != rgb {
                    self.color_copy(merged, rgb, &positions[at..at + 3], &normals[at..at + 3])
                } else {
                    merged
                }
            };
            self.merged_of.push(merged);
        }
        let remap = &self.merged_of[base..];
        self.indices.reserve(indices.len());
        for &local in indices {
            let Some(&vertex) = remap.get(local as usize) else {
                return Err(format!("STL part index {local} out of range"));
            };
            self.indices.push(vertex);
        }
        Ok(())
    }

    /// Room for exactly the vertices a part of a coloured file adds. The
    /// buffers start sized for the vertices the hash ranges found unique,
    /// which counts no colour copies, and growing them by doubling held
    /// three times the mesh's vertex buffers at once in the merging worker's
    /// wasm memory, which never shrinks.
    fn reserve_for_part(&mut self, colors: Option<&[u8]>, firsts: &[u32], base: usize) {
        let mut adds = 0;
        for (vertex, &first) in firsts.iter().enumerate() {
            let Some(earlier) = (first as usize).checked_sub(1) else {
                adds += 1;
                continue;
            };
            // A repeat within the part is a colour copy of a vertex the
            // part adds; `add_part_native` reports one that points ahead.
            let Some(&merged) = self.merged_of.get(earlier) else {
                adds += usize::from(earlier >= base);
                continue;
            };
            let at = vertex * 3;
            let rgb = colors.map_or([STL_GREY; 3], |colors| {
                [colors[at], colors[at + 1], colors[at + 2]]
            });
            let had = merged as usize * 3;
            if self.colors[had..had + 3] != rgb
                && !self.splits.contains_key(&stl_split_key(merged, rgb))
            {
                adds += 1;
            }
        }
        if self.positions.len() + adds * 3 > self.positions.capacity() {
            self.positions.reserve_exact(adds * 3);
            self.normals.reserve_exact(adds * 3);
            self.colors.reserve_exact(adds * 3);
        }
    }

    /// The copy of colour `rgb` of merged vertex `merged`, which has another
    /// colour, added with the part vertex's coordinates and normal if new.
    /// Out of line, as [`StlWelder::color_copy`].
    #[inline(never)]
    fn color_copy(&mut self, merged: u32, rgb: [u8; 3], xyz: &[f32], normal: &[f32]) -> u32 {
        let next = (self.positions.len() / 3) as u32;
        let copy = *self
            .splits
            .entry(stl_split_key(merged, rgb))
            .or_insert(next);
        if copy == next {
            self.positions.extend_from_slice(xyz);
            self.normals.extend_from_slice(normal);
            self.colors.extend(rgb);
        }
        copy
    }
}

/// `parseFloat` semantics: the longest numeric prefix, NaN when there is none.
#[inline]
fn parse_float_prefix(token: &[u8]) -> f64 {
    match fast_float::parse_partial::<f64, _>(token) {
        Ok((value, consumed)) if consumed > 0 => value,
        _ => f64::NAN,
    }
}

/// Lines with surrounding whitespace trimmed and blank lines dropped, which is
/// how the TypeScript parser saw the file.
fn trimmed_lines(data: &[u8]) -> impl Iterator<Item = &[u8]> {
    data.split(|&b| b == b'\n')
        .map(<[u8]>::trim_ascii)
        .filter(|line| !line.is_empty())
}

fn tokens(line: &[u8]) -> impl Iterator<Item = &[u8]> {
    line.split(u8::is_ascii_whitespace)
        .filter(|token| !token.is_empty())
}

/// Whether `line` opens with these words, in any case and spacing.
fn keywords(line: &[u8], words: &[&[u8]]) -> bool {
    let mut it = tokens(line);
    words.iter().all(|word| {
        it.next()
            .is_some_and(|token| token.eq_ignore_ascii_case(word))
    })
}

/// Parse an ASCII STL by its keywords rather than its line layout. The usual
/// file has one keyword per line, but writers also put a whole facet on one
/// line, `endloop endfacet` together, a polygon of more than three vertices
/// in one loop, no `outer loop` at all, or old Mac CR line ends; a facet is
/// whatever `vertex` triples precede its `endfacet`, fanned into triangles.
/// `solid` and `endsolid` lines carry free-text names and are skipped whole,
/// so a name never reads as a keyword. Several `solid ... endsolid` bodies
/// in one file (common in CAD exports) all load.
fn parse_ascii_stl(data: &[u8]) -> MeshResult {
    let mut lines = data
        .split(|&b| b == b'\n' || b == b'\r')
        .map(<[u8]>::trim_ascii)
        .filter(|line| !line.is_empty())
        .peekable();
    let mut header = String::new();
    if let Some(first) = lines.peek() {
        if keywords(first, &[b"solid"]) {
            header = String::from_utf8_lossy(&first[5..]).trim().to_string();
        }
    }
    let mut welder = StlWelder::<Key64, FxMap<Key64, u32>>::with_triangles(data.len() / 250 + 16);
    let mut count = 0usize;
    let mut normal = [0f32; 3];
    let mut corners: Vec<[f64; 3]> = Vec::with_capacity(3);
    for line in lines {
        if keywords(line, &[b"solid"]) || keywords(line, &[b"endsolid"]) {
            continue;
        }
        let mut it = tokens(line).peekable();
        while let Some(token) = it.next() {
            if token.eq_ignore_ascii_case(b"facet") {
                corners.clear();
                normal = [0.0; 3];
                if it.peek().is_some_and(|t| t.eq_ignore_ascii_case(b"normal")) {
                    it.next();
                    for value in &mut normal {
                        *value = it.next().map_or(f64::NAN, parse_float_prefix) as f32;
                    }
                }
            } else if token.eq_ignore_ascii_case(b"vertex") {
                let mut xyz = [f64::NAN; 3];
                for value in &mut xyz {
                    *value = it.next().map_or(f64::NAN, parse_float_prefix);
                }
                corners.push(xyz);
            } else if token.eq_ignore_ascii_case(b"endfacet") {
                for i in 1..corners.len().saturating_sub(1) {
                    for corner in [corners[0], corners[i], corners[i + 1]] {
                        let key = Key64([
                            weld_bits(corner[0]),
                            weld_bits(corner[1]),
                            weld_bits(corner[2]),
                        ]);
                        let xyz = [corner[0] as f32, corner[1] as f32, corner[2] as f32];
                        welder.push_corner(key, xyz, normal, None);
                    }
                    count += 1;
                }
                corners.clear();
            }
        }
    }
    welder.finish(stl_metadata("ascii", &header, count, false))
}

/// `parseInt` semantics for OFF counts and indices: an optional sign and the
/// leading digits; `None` where JavaScript would produce NaN.
fn parse_int_prefix(token: &[u8]) -> Option<i64> {
    let (negative, digits) = match token.first() {
        Some(b'-') => (true, &token[1..]),
        Some(b'+') => (false, &token[1..]),
        _ => (false, token),
    };
    let end = digits
        .iter()
        .position(|b| !b.is_ascii_digit())
        .unwrap_or(digits.len());
    if end == 0 {
        return None;
    }
    let mut value: i64 = 0;
    for &d in &digits[..end] {
        value = value.saturating_mul(10).saturating_add(i64::from(d - b'0'));
    }
    Some(if negative { -value } else { value })
}

#[inline]
fn color_channel(value: f64) -> u8 {
    // Math.round(Math.min(255, Math.max(0, parseFloat(x)))) - NaN stays NaN in
    // JavaScript and became 0 in the colour buffer.
    if value.is_nan() {
        0
    } else {
        // JS Math.round rounds half up; f64::round rounds half away from zero,
        // which agrees on the clamped (non-negative) range.
        value.clamp(0.0, 255.0).round() as u8
    }
}

/// Parse an OFF mesh (Geomview `[ST][C][N][4]OFF`; text or `BINARY`).
///
/// # Errors
/// Rejects a malformed header, counts, vertex row or face with the message the
/// viewer shows.
#[wasm_bindgen]
pub fn parse_off(data: &[u8]) -> Result<MeshResult, JsValue> {
    parse_off_native(data).map_err(|message| JsValue::from_str(&message))
}

/// The columns Geomview's `[ST][C][N][4]OFF` keyword declares for each vertex
/// row: `x y z [w] [nx ny nz] [r g b [a]] [s t]`.
#[derive(Clone)]
struct OffVariant {
    name: String,
    has_colors: bool,
    has_normals: bool,
    /// `4OFF`: a homogeneous `w` follows `z`, and the position is `xyz / w`.
    homogeneous: bool,
    /// `STOFF`: texture coordinates end each row (read past, not shown).
    has_texture: bool,
}

impl OffVariant {
    /// The variant a header keyword names, `Ok(None)` for something that is
    /// not an OFF keyword, or an error for `nOFF`, whose dimension is not 3.
    fn parse(keyword: &str) -> Result<Option<OffVariant>, String> {
        let Some(prefix) = keyword
            .len()
            .checked_sub(3)
            .filter(|&at| keyword.is_char_boundary(at) && keyword[at..].eq_ignore_ascii_case("OFF"))
            .map(|at| &keyword[..at])
        else {
            return Ok(None);
        };
        // Case matters for one letter only: `n` (any dimension) against `N`
        // (normals).
        if prefix.ends_with('n') {
            return Err(format!(
                "OFF file: \"{keyword}\" declares a vertex dimension other than 3, which is not supported"
            ));
        }
        let mut rest = prefix.to_ascii_uppercase();
        let has_texture = rest.starts_with("ST");
        if has_texture {
            rest.drain(..2);
        }
        let homogeneous = rest.ends_with('4');
        if homogeneous {
            rest.pop();
        }
        let (has_colors, has_normals) = match rest.as_str() {
            "" => (false, false),
            "C" => (true, false),
            "N" => (false, true),
            "CN" | "NC" => (true, true),
            _ => return Ok(None),
        };
        Ok(Some(OffVariant {
            name: keyword.to_ascii_uppercase(),
            has_colors,
            has_normals,
            homogeneous,
            has_texture,
        }))
    }

    /// Floats per vertex row in the binary form, where colours are RGBA.
    fn binary_floats(&self) -> usize {
        3 + usize::from(self.homogeneous)
            + if self.has_normals { 3 } else { 0 }
            + if self.has_colors { 4 } else { 0 }
            + if self.has_texture { 2 } else { 0 }
    }
}

/// What an OFF header declares.
struct OffHeader {
    variant: OffVariant,
    vertex_count: usize,
    face_count: usize,
}

fn display_count(value: Option<i64>) -> String {
    value.map_or_else(|| "NaN".to_string(), |v| v.to_string())
}

/// The variant a text OFF's first data line names, and its counts when the
/// writer put them on that line too.
type OffFirstLine = (OffVariant, Option<Vec<Option<i64>>>);

fn parse_off_first_line(line: &[u8]) -> Result<OffFirstLine, String> {
    let line = line.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(line);
    let first = String::from_utf8_lossy(line);
    let first_tokens: Vec<&str> = first.split_whitespace().collect();
    let invalid = || {
        format!(
            "Invalid OFF file: expected OFF header, got \"{}\"",
            first.to_uppercase()
        )
    };
    // Some writers put the counts on the header line itself, and some leave
    // out the edge count, which nothing reads.
    if first_tokens.len() == 2 {
        return Err(invalid());
    }
    let variant = first_tokens
        .first()
        .map(|keyword| OffVariant::parse(keyword))
        .transpose()?
        .flatten()
        .ok_or_else(invalid)?;
    let counts = (first_tokens.len() >= 3).then(|| {
        first_tokens[1..first_tokens.len().min(4)]
            .iter()
            .map(|t| parse_int_prefix(t.as_bytes()))
            .collect()
    });
    Ok((variant, counts))
}

fn parse_off_counts(line: &[u8]) -> Result<Vec<Option<i64>>, String> {
    let parts: Vec<&[u8]> = tokens(line).collect();
    // The edge count is unused, and some writers leave it out.
    if parts.len() < 2 {
        return Err("OFF file: invalid vertex/face/edge counts".into());
    }
    Ok(parts[..parts.len().min(3)]
        .iter()
        .map(|t| parse_int_prefix(t))
        .collect())
}

#[inline]
fn float3(parts: &[&[u8]], at: usize) -> [f32; 3] {
    [
        parse_float_prefix(parts[at]) as f32,
        parse_float_prefix(parts[at + 1]) as f32,
        parse_float_prefix(parts[at + 2]) as f32,
    ]
}

/// Where a text OFF parse is: the header, then the vertex rows, then the face
/// rows; anything after the last face is ignored.
enum OffPhase {
    Header,
    Counts(OffVariant),
    Body,
}

/// A text OFF line split into its data and its `#` comment (if any), both
/// trimmed. A line whose data is empty is not a row.
#[inline]
fn off_line_parts(line: &[u8]) -> (&[u8], Option<&[u8]>) {
    let line = line.trim_ascii();
    match line.iter().position(|&b| b == b'#') {
        Some(at) => (line[..at].trim_ascii(), Some(&line[at + 1..])),
        None => (line, None),
    }
}

/// A text OFF, a data line at a time, so the whole file and a list of its
/// lines never need to sit in WebAssembly memory together with the mesh.
struct OffText {
    /// The file's length in bytes, which bounds what a header count may
    /// reserve.
    total_len: usize,
    /// Data lines seen so far (blank and comment-only lines do not count).
    seen: usize,
    comments: Vec<String>,
    phase: OffPhase,
    header: Option<OffHeader>,
    mesh: MeshResult,
    vertices_read: usize,
    faces_read: usize,
    // Vertex colour tokens as written; their scale is decided once all are
    // seen.
    color_tokens: Vec<f64>,
    fractional_colors: bool,
    polygon: Vec<u32>,
    // Per-triangle RGB as written after the indices, while every face has one.
    triangle_colors: Vec<[f64; 3]>,
    every_face_colored: bool,
    fractional_face_colors: bool,
}

impl OffText {
    fn new(total_len: usize) -> OffText {
        OffText {
            total_len,
            seen: 0,
            comments: Vec::new(),
            phase: OffPhase::Header,
            header: None,
            mesh: MeshResult {
                positions: Vec::new(),
                normals: Vec::new(),
                colors: Vec::new(),
                indices: Vec::new(),
                has_normals: false,
                has_colors: false,
                metadata: String::new(),
                point_indices: Vec::new(),
            },
            vertices_read: 0,
            faces_read: 0,
            color_tokens: Vec::new(),
            fractional_colors: false,
            polygon: Vec::with_capacity(16),
            triangle_colors: Vec::new(),
            every_face_colored: true,
            fractional_face_colors: false,
        }
    }

    /// One line of the file, without its newline. `#` comments may end any
    /// line (Geomview allows them anywhere); those before the counts are kept
    /// for the metadata panel.
    fn line(&mut self, line: &[u8]) -> Result<(), String> {
        let (content, comment) = off_line_parts(line);
        if let Some(comment) = comment.filter(|_| self.seen < 2) {
            self.comments
                .push(String::from_utf8_lossy(comment).trim().to_string());
        }
        if content.is_empty() {
            return Ok(());
        }
        let row = self.seen;
        self.seen += 1;
        match self.phase {
            OffPhase::Header => {
                let (variant, counts) = parse_off_first_line(content)?;
                match counts {
                    Some(counts) => self.begin_body(variant, &counts),
                    None => {
                        self.phase = OffPhase::Counts(variant);
                        Ok(())
                    }
                }
            }
            OffPhase::Counts(ref variant) => {
                let counts = parse_off_counts(content)?;
                let variant = variant.clone();
                self.begin_body(variant, &counts)
            }
            OffPhase::Body => {
                let header = self.header.as_ref().expect("body after header");
                if self.vertices_read < header.vertex_count {
                    self.vertex(content, row)
                } else if self.faces_read < header.face_count {
                    self.face(content, row + 1)
                } else {
                    Ok(())
                }
            }
        }
    }

    fn begin_body(&mut self, variant: OffVariant, counts: &[Option<i64>]) -> Result<(), String> {
        let (Some(vertices), Some(faces)) = (counts[0], counts[1]) else {
            return Err(format!(
                "OFF file: invalid counts - vertices: {}, faces: {}",
                display_count(counts[0]),
                display_count(counts[1])
            ));
        };
        let (has_colors, has_normals) = (variant.has_colors, variant.has_normals);
        let header = OffHeader {
            variant,
            vertex_count: vertices.max(0) as usize,
            face_count: faces.max(0) as usize,
        };
        // A vertex row takes at least 6 bytes ("0 0 0\n") and a face that
        // adds a triangle at least 8 ("3 0 1 2\n"), so a corrupt count cannot
        // reserve more than the file holds (it would otherwise overflow or
        // claim gigabytes of WebAssembly memory that never shrinks).
        let vertex_rows = header.vertex_count.min(self.total_len / 6 + 1);
        let face_rows = header.face_count.min(self.total_len / 8 + 1);
        let optional = |enabled: bool| if enabled { vertex_rows * 3 } else { 0 };
        self.mesh.positions.reserve_exact(vertex_rows * 3);
        self.mesh.normals.reserve_exact(optional(has_normals));
        self.mesh.colors.reserve_exact(optional(has_colors));
        self.mesh.indices.reserve_exact(face_rows * 3);
        self.mesh.has_normals = has_normals;
        self.mesh.has_colors = has_colors;
        self.every_face_colored = !has_colors;
        self.header = Some(header);
        self.phase = OffPhase::Body;
        Ok(())
    }

    /// A vertex row: its position, plus the normal and colour the variant
    /// declares. Missing optional columns stay zero, as they did in the typed
    /// buffers the viewer built from the old vertex objects.
    fn vertex(&mut self, content: &[u8], row: usize) -> Result<(), String> {
        let header = self.header.as_ref().expect("vertex after header");
        let variant = &header.variant;
        let position_len = 3 + usize::from(variant.homogeneous);
        let normal_at = variant.has_normals.then_some(position_len);
        let color_at = variant
            .has_colors
            .then_some(position_len + if variant.has_normals { 3 } else { 0 });
        let needed = color_at.or(normal_at).map_or(position_len, |at| at + 3);
        let homogeneous = variant.homogeneous;
        // The first ten tokens (the most a row uses) and how many there are.
        let mut parts = [&[][..]; 10];
        let mut count = 0usize;
        for token in tokens(content) {
            if let Some(slot) = parts.get_mut(count) {
                *slot = token;
            }
            count += 1;
        }
        if count < position_len {
            return Err(format!(
                "OFF file: invalid vertex at line {} - expected at least {position_len} coordinates, got {count}",
                row + 1
            ));
        }
        let mut position = float3(&parts, 0);
        if homogeneous {
            let w = parse_float_prefix(parts[3]) as f32;
            if w != 0.0 && w.is_finite() {
                position = position.map(|v| v / w);
            }
        }
        self.mesh.positions.extend(position);
        let complete = count >= needed;
        if let Some(at) = normal_at {
            self.mesh.normals.extend(if complete {
                float3(&parts, at)
            } else {
                [0.0; 3]
            });
        }
        if let Some(at) = color_at {
            if complete {
                for token in &parts[at..at + 3] {
                    self.fractional_colors |= token.iter().any(|b| matches!(b, b'.' | b'e' | b'E'));
                    self.color_tokens.push(parse_float_prefix(token));
                }
            } else {
                self.color_tokens.extend([0.0; 3]);
            }
        }
        self.vertices_read += 1;
        Ok(())
    }

    /// A face row, fan-triangulated into `mesh.indices`.
    fn face(&mut self, content: &[u8], line_number: usize) -> Result<(), String> {
        let vertex_count = self
            .header
            .as_ref()
            .expect("face after header")
            .vertex_count;
        let mut it = tokens(content);
        let size = it.next().and_then(parse_int_prefix).unwrap_or(0).max(0) as usize;
        let polygon = &mut self.polygon;
        polygon.clear();
        for _ in 0..size {
            let Some(token) = it.next() else {
                return Err(format!(
                    "OFF file: face at line {line_number} expects {size} vertices but only has {}",
                    polygon.len()
                ));
            };
            match parse_int_prefix(token) {
                Some(index) if index >= 0 && (index as usize) < vertex_count => {
                    polygon.push(index as u32);
                }
                other => {
                    return Err(format!(
                        "OFF file: invalid vertex index {} in face at line {line_number}",
                        display_count(other)
                    ))
                }
            }
        }
        if self.every_face_colored && polygon.len() >= 3 {
            let mut rest = [&[][..]; 3];
            let mut found = 0;
            for token in it.by_ref().take(3) {
                rest[found] = token;
                found += 1;
            }
            if found == 3 {
                self.fractional_face_colors |= rest
                    .iter()
                    .any(|token| token.iter().any(|b| matches!(b, b'.' | b'e' | b'E')));
                let rgb = [0, 1, 2].map(|c| parse_float_prefix(rest[c]));
                self.triangle_colors
                    .extend(std::iter::repeat_n(rgb, polygon.len() - 2));
            } else {
                self.every_face_colored = false;
            }
        }
        for k in 1..polygon.len().saturating_sub(1) {
            self.mesh
                .indices
                .extend([polygon[0], polygon[k], polygon[k + 1]]);
        }
        self.faces_read += 1;
        Ok(())
    }

    fn finish(mut self) -> Result<MeshResult, String> {
        let header = match self.phase {
            OffPhase::Header => return Err("Empty OFF file".into()),
            OffPhase::Counts { .. } => {
                return Err("OFF file: missing vertex/face/edge counts".into())
            }
            OffPhase::Body => self.header.take().expect("body after header"),
        };
        let mut mesh = self.mesh;
        // Geomview writes colours as 0..1 floats, other tools as 0..255
        // integers. Written as decimals and none above 1, they are the 0..1
        // convention.
        let unit = self.fractional_colors && self.color_tokens.iter().all(|v| !(*v > 1.0));
        mesh.colors.extend(
            self.color_tokens
                .iter()
                .map(|v| color_channel(if unit { v * 255.0 } else { *v })),
        );
        drop(self.color_tokens);
        if self.every_face_colored && !self.triangle_colors.is_empty() {
            // The same 0..1 versus 0..255 decision as vertex colours.
            let unit = self.fractional_face_colors
                && self.triangle_colors.iter().flatten().all(|v| !(*v > 1.0));
            let colors: Vec<[u8; 3]> = self
                .triangle_colors
                .iter()
                .map(|rgb| rgb.map(|v| color_channel(if unit { v * 255.0 } else { v })))
                .collect();
            drop(self.triangle_colors);
            split_vertices_by_triangle_color(&mut mesh, &colors);
        }
        let comment_json: Vec<String> = self.comments.iter().map(|c| json_string(c)).collect();
        mesh.metadata = format!(
            "{{\"variant\":\"{}\",\"comments\":[{}]}}",
            header.variant.name,
            comment_json.join(",")
        );
        Ok(mesh)
    }
}

/// Gives triangles their own colour on a vertex-coloured mesh: a vertex
/// shared by triangles of different colours is repeated (with its normal)
/// once per extra colour. Vertices no triangle uses stay black.
fn split_vertices_by_triangle_color(mesh: &mut MeshResult, colors: &[[u8; 3]]) {
    let count = mesh.positions.len() / 3;
    let mut owner: Vec<Option<[u8; 3]>> = vec![None; count];
    let mut copies: std::collections::HashMap<(u32, [u8; 3]), u32> =
        std::collections::HashMap::new();
    let mut sources: Vec<(u32, [u8; 3])> = Vec::new();
    for (triangle, corners) in mesh.indices.chunks_exact_mut(3).enumerate() {
        let color = colors[triangle];
        for index in corners {
            let Some(slot) = owner.get_mut(*index as usize) else {
                continue;
            };
            match slot {
                None => *slot = Some(color),
                Some(first) if *first == color => {}
                Some(_) => {
                    let vertex = *index;
                    *index = *copies.entry((vertex, color)).or_insert_with(|| {
                        sources.push((vertex, color));
                        (count + sources.len() - 1) as u32
                    });
                }
            }
        }
    }
    let mut vertex_colors = Vec::with_capacity((count + sources.len()) * 3);
    for slot in &owner {
        vertex_colors.extend(slot.unwrap_or([0; 3]));
    }
    for &(source, color) in &sources {
        let s = source as usize;
        mesh.positions.extend_from_within(s * 3..s * 3 + 3);
        if mesh.has_normals {
            mesh.normals.extend_from_within(s * 3..s * 3 + 3);
        }
        vertex_colors.extend(color);
    }
    mesh.colors = vertex_colors;
    mesh.has_colors = true;
}

/// The variant, colour and normal flags and header length of Geomview's
/// binary OFF, or None for the text form.
fn off_binary_header(data: &[u8]) -> Option<(OffVariant, usize)> {
    let line_end = data.iter().take(64).position(|&b| b == b'\n')?;
    let first = String::from_utf8_lossy(&data[..line_end]).to_uppercase();
    let mut words = first.split_whitespace();
    let variant = words.next()?;
    if words.next() != Some("BINARY") || words.next().is_some() {
        return None;
    }
    // The original case, so that `nOFF` is not read as `NOFF`.
    let original = String::from_utf8_lossy(&data[..line_end]);
    let keyword = original.split_whitespace().next()?;
    debug_assert!(keyword.eq_ignore_ascii_case(variant));
    let variant = OffVariant::parse(keyword).ok().flatten()?;
    Some((variant, line_end))
}

/// Geomview's binary OFF: an `[ST][C][N][4]OFF BINARY` line, then big-endian i32
/// counts, f32 vertex rows (position, normal, RGBA colour as the variant
/// declares) and faces of `n, i0..in-1, colour count, colours...`. Returns
/// None for the text form.
fn parse_off_binary(data: &[u8]) -> Option<Result<MeshResult, String>> {
    let (variant, line_end) = off_binary_header(data)?;
    let (has_colors, has_normals) = (variant.has_colors, variant.has_normals);
    Some((|| {
        let body = &data[line_end + 1..];
        let mut at = 0usize;
        let truncated = || "OFF BINARY file is truncated".to_string();
        let word = |at: &mut usize| -> Result<[u8; 4], String> {
            let bytes = body.get(*at..*at + 4).ok_or_else(truncated)?;
            *at += 4;
            Ok([bytes[0], bytes[1], bytes[2], bytes[3]])
        };
        let count = |raw: [u8; 4]| usize::try_from(i32::from_be_bytes(raw)).ok();
        let vertex_count = count(word(&mut at)?);
        let face_count = count(word(&mut at)?);
        word(&mut at)?; // edges, unused
        let (Some(vertex_count), Some(face_count)) = (vertex_count, face_count) else {
            return Err("OFF BINARY file: negative vertex or face count".into());
        };
        let floats_per_vertex = variant.binary_floats();
        let remaining = body.len() / 4;
        if vertex_count
            .checked_mul(floats_per_vertex)
            .is_none_or(|n| n > remaining)
        {
            return Err(format!(
                "OFF BINARY file claims {vertex_count} vertices but holds at most {}",
                remaining / floats_per_vertex
            ));
        }
        let mut mesh = MeshResult {
            positions: Vec::with_capacity(vertex_count * 3),
            normals: Vec::with_capacity(if has_normals { vertex_count * 3 } else { 0 }),
            colors: Vec::with_capacity(if has_colors { vertex_count * 3 } else { 0 }),
            // A face takes at least 5 words (3 indices, size and colour count).
            indices: Vec::with_capacity(face_count.min(remaining / 5) * 3),
            has_normals,
            has_colors,
            metadata: format!(
                "{{\"variant\":\"{} BINARY\",\"comments\":[]}}",
                variant.name
            ),
            point_indices: Vec::new(),
        };
        let float = |at: &mut usize| word(at).map(f32::from_be_bytes);
        for _ in 0..vertex_count {
            let mut position = [float(&mut at)?, float(&mut at)?, float(&mut at)?];
            if variant.homogeneous {
                let w = float(&mut at)?;
                if w != 0.0 && w.is_finite() {
                    position = position.map(|v| v / w);
                }
            }
            mesh.positions.extend(position);
            if has_normals {
                for _ in 0..3 {
                    mesh.normals.push(float(&mut at)?);
                }
            }
            if has_colors {
                for channel in 0..4 {
                    let value = float(&mut at)?;
                    if channel < 3 {
                        let scaled = if value.is_finite() {
                            (value.clamp(0.0, 1.0) * 255.0).round()
                        } else {
                            0.0
                        };
                        mesh.colors.push(scaled as u8);
                    }
                }
            }
            if variant.has_texture {
                float(&mut at)?;
                float(&mut at)?;
            }
        }
        let mut polygon: Vec<u32> = Vec::with_capacity(16);
        for face in 0..face_count {
            let size = i32::from_be_bytes(word(&mut at)?);
            let size = usize::try_from(size)
                .map_err(|_| format!("OFF BINARY file: face {face} has a negative size"))?;
            polygon.clear();
            for _ in 0..size {
                let index = i32::from_be_bytes(word(&mut at)?);
                match usize::try_from(index) {
                    Ok(index) if index < vertex_count => polygon.push(index as u32),
                    _ => {
                        return Err(format!(
                            "OFF BINARY file: invalid vertex index {index} in face {face}"
                        ))
                    }
                }
            }
            let colours = usize::try_from(i32::from_be_bytes(word(&mut at)?)).unwrap_or(0);
            for _ in 0..colours {
                word(&mut at)?;
            }
            for k in 1..polygon.len().saturating_sub(1) {
                mesh.indices
                    .extend([polygon[0], polygon[k], polygon[k + 1]]);
            }
        }
        Ok(mesh)
    })())
}

/// A text OFF pushed in pieces: the same mesh as [`parse_off`] without a copy
/// of the whole file in WebAssembly memory. Made by [`off_stream`].
#[wasm_bindgen]
pub struct OffStream {
    text: OffText,
    /// The start of a line whose end has not arrived yet.
    partial: Vec<u8>,
}

/// A stream for a text OFF of `total_len` bytes whose first bytes are `head`,
/// or None for Geomview's binary form, which [`parse_off`] reads whole.
#[wasm_bindgen]
#[must_use]
pub fn off_stream(head: &[u8], total_len: f64) -> Option<OffStream> {
    if off_binary_header(head).is_some() {
        return None;
    }
    let total_len = if total_len.is_finite() && total_len > 0.0 {
        total_len.min(usize::MAX as f64) as usize
    } else {
        0
    };
    Some(OffStream {
        text: OffText::new(total_len),
        partial: Vec::new(),
    })
}

#[wasm_bindgen]
impl OffStream {
    /// The next bytes of the file.
    ///
    /// # Errors
    /// As [`parse_off`], at the line that fails.
    pub fn push(&mut self, bytes: &[u8]) -> Result<(), JsValue> {
        self.push_native(bytes)
            .map_err(|message| JsValue::from_str(&message))
    }

    /// The parsed mesh.
    ///
    /// # Errors
    /// As [`parse_off`].
    pub fn finish(self) -> Result<MeshResult, JsValue> {
        self.finish_native()
            .map_err(|message| JsValue::from_str(&message))
    }
}

impl OffStream {
    fn push_native(&mut self, mut bytes: &[u8]) -> Result<(), String> {
        while let Some(end) = bytes.iter().position(|&b| b == b'\n') {
            if self.partial.is_empty() {
                self.text.line(&bytes[..end])?;
            } else {
                self.partial.extend_from_slice(&bytes[..end]);
                let line = std::mem::take(&mut self.partial);
                let result = self.text.line(&line);
                self.partial = line;
                self.partial.clear();
                result?;
            }
            bytes = &bytes[end + 1..];
        }
        self.partial.extend_from_slice(bytes);
        Ok(())
    }

    fn finish_native(mut self) -> Result<MeshResult, String> {
        let last = std::mem::take(&mut self.partial);
        self.text.line(&last)?;
        self.text.finish()
    }
}

// A large text OFF on several threads.
//
// Every row after the counts is independent once its row number is known:
// rows below the vertex count are vertices, the next ones faces. So the file
// is cut at line starts, each range's rows are counted ([`off_count_rows`]),
// and with those counts every range is parsed on its own
// ([`off_parse_range`]) - the same `OffText` row code, started at its first
// row - and the ranges are joined in file order ([`OffMerge`]). Face indices
// are already global and colours are decided only once everything is seen,
// so the join is a concatenation followed by the sequential parser's own
// `finish`. The result is the [`parse_off`] mesh, buffer for buffer.
//
// A range that fails is not reported: the caller decodes the whole file
// sequentially instead, which gives the error with its line number.

/// Where the rows of a text OFF start: the byte after the line that completes
/// its header (keyword and counts), when `head` - the file's first bytes -
/// holds that line. -1 for a binary OFF, a malformed header or a header that
/// does not end inside `head`.
#[wasm_bindgen]
#[must_use]
pub fn off_text_plan(head: &[u8]) -> f64 {
    if off_binary_header(head).is_some() {
        return -1.0;
    }
    let mut text = OffText::new(0);
    let mut at = 0usize;
    while let Some(end) = head[at..].iter().position(|&b| b == b'\n') {
        if text.line(&head[at..at + end]).is_err() {
            return -1.0;
        }
        at += end + 1;
        if matches!(text.phase, OffPhase::Body) {
            return at as f64;
        }
    }
    -1.0
}

/// The rows (lines with data, not only whitespace or a comment) in `range`,
/// which starts at a line start and ends at one or at the end of the file.
#[wasm_bindgen]
#[must_use]
pub fn off_count_rows(range: &[u8]) -> u32 {
    range
        .split(|&b| b == b'\n')
        .filter(|line| !off_line_parts(line).0.is_empty())
        .count() as u32
}

impl OffText {
    /// A parser past the header `head` (the file's bytes before the first
    /// row, from [`off_text_plan`]), positioned at body row `first_row`.
    /// Buffers are sized for `rows` rows from there.
    fn at_row(head: &[u8], first_row: usize, rows: usize) -> Result<OffText, String> {
        let mut text = OffText::new(0);
        for line in head.split(|&b| b == b'\n') {
            text.line(line)?;
        }
        let Some(header) = text.header.as_ref() else {
            return Err("OFF range: the header is incomplete".into());
        };
        let (vertices, faces) = (header.vertex_count, header.face_count);
        let vertex_rows = vertices.saturating_sub(first_row).min(rows);
        let face_rows = (first_row + rows)
            .min(vertices + faces)
            .saturating_sub(first_row.max(vertices));
        let mesh = &mut text.mesh;
        mesh.positions = Vec::with_capacity(vertex_rows * 3);
        if mesh.has_normals {
            mesh.normals = Vec::with_capacity(vertex_rows * 3);
        }
        if mesh.has_colors {
            text.color_tokens.reserve_exact(vertex_rows * 3);
        }
        // At least one triangle per face; polygons grow it.
        mesh.indices = Vec::with_capacity(face_rows * 3);
        text.seen += first_row;
        text.vertices_read = first_row.min(vertices);
        text.faces_read = first_row - text.vertices_read;
        Ok(text)
    }
}

/// Rows `[first_row, first_row + rows)` of a text OFF's body, parsed on
/// their own: `head` is the file before its first row and `range` holds
/// exactly those rows (blank and comment lines included).
///
/// # Errors
/// When a row is malformed, as [`parse_off`] would at that line.
#[wasm_bindgen]
pub fn off_parse_range(
    head: &[u8],
    range: &[u8],
    first_row: u32,
    rows: u32,
) -> Result<OffPart, JsValue> {
    off_parse_range_native(head, range, first_row as usize, rows as usize)
        .map_err(|message| JsValue::from_str(&message))
}

fn off_parse_range_native(
    head: &[u8],
    range: &[u8],
    first_row: usize,
    rows: usize,
) -> Result<OffPart, String> {
    let mut text = OffText::at_row(head, first_row, rows)?;
    // Only a range starting at the first rows can add to the header's comments.
    let head_comments = text.comments.len();
    for line in range.split(|&b| b == b'\n') {
        text.line(line)?;
    }
    let mut flags = 0u8;
    if text.fractional_colors {
        flags |= OFF_FRACTIONAL_COLORS;
    }
    if text.every_face_colored {
        flags |= OFF_EVERY_FACE_COLORED;
    }
    if text.fractional_face_colors {
        flags |= OFF_FRACTIONAL_FACE_COLORS;
    }
    Ok(OffPart {
        positions: text.mesh.positions,
        normals: text.mesh.normals,
        color_tokens: text.color_tokens,
        indices: text.mesh.indices,
        triangle_colors: text.triangle_colors.into_iter().flatten().collect(),
        flags,
        comments: text.comments.split_off(head_comments),
    })
}

const OFF_FRACTIONAL_COLORS: u8 = 1;
const OFF_EVERY_FACE_COLORED: u8 = 2;
const OFF_FRACTIONAL_FACE_COLORS: u8 = 4;

/// One range of a text OFF ([`off_parse_range`]), for [`OffMerge`]. Vertex
/// and face colours are kept as written, since their scale is decided over
/// the whole file.
#[wasm_bindgen]
pub struct OffPart {
    positions: Vec<f32>,
    normals: Vec<f32>,
    color_tokens: Vec<f64>,
    indices: Vec<u32>,
    triangle_colors: Vec<f64>,
    flags: u8,
    comments: Vec<String>,
}

#[wasm_bindgen]
impl OffPart {
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn flags(&self) -> u8 {
        self.flags
    }
    /// Comments the range read (only rows near the header keep them), as JSON.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn comments_json(&self) -> String {
        serde_json::to_string(&self.comments).unwrap_or_else(|_| "[]".into())
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.positions)
    }
    pub fn take_normals(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.normals)
    }
    pub fn take_color_tokens(&mut self) -> Vec<f64> {
        std::mem::take(&mut self.color_tokens)
    }
    pub fn take_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.indices)
    }
    pub fn take_triangle_colors(&mut self) -> Vec<f64> {
        std::mem::take(&mut self.triangle_colors)
    }
}

/// The ranges of a text OFF joined, in file order, into the [`parse_off`]
/// mesh. Made by [`off_merge`].
#[wasm_bindgen]
pub struct OffMerge {
    text: OffText,
}

/// A join for the text OFF of `total_len` bytes whose header is `head`.
///
/// # Errors
/// When `head` is not a complete OFF header.
#[wasm_bindgen]
pub fn off_merge(head: &[u8], total_len: f64) -> Result<OffMerge, JsValue> {
    let mut text = OffText::new(if total_len.is_finite() && total_len > 0.0 {
        total_len.min(usize::MAX as f64) as usize
    } else {
        0
    });
    for line in head.split(|&b| b == b'\n') {
        text.line(line)
            .map_err(|message| JsValue::from_str(&message))?;
    }
    if text.header.is_none() {
        return Err(JsValue::from_str("OFF merge: the header is incomplete"));
    }
    Ok(OffMerge { text })
}

#[wasm_bindgen]
impl OffMerge {
    /// The next range's buffers, as [`OffPart`] gave them.
    ///
    /// # Errors
    /// When `comments_json` is not a JSON list of strings.
    #[allow(clippy::too_many_arguments)] // One flat call per range across the wasm boundary.
    pub fn add_part(
        &mut self,
        positions: &[f32],
        normals: &[f32],
        color_tokens: &[f64],
        indices: &[u32],
        triangle_colors: &[f64],
        flags: u8,
        comments_json: &str,
    ) -> Result<(), JsValue> {
        let comments: Vec<String> = serde_json::from_str(comments_json)
            .map_err(|error| JsValue::from_str(&error.to_string()))?;
        self.add_native(
            positions,
            normals,
            color_tokens,
            indices,
            triangle_colors,
            flags,
            comments,
        );
        Ok(())
    }

    /// The joined mesh.
    ///
    /// # Errors
    /// As [`parse_off`].
    pub fn finish(self) -> Result<MeshResult, JsValue> {
        self.text
            .finish()
            .map_err(|message| JsValue::from_str(&message))
    }
}

impl OffMerge {
    #[allow(clippy::too_many_arguments)] // Mirrors `add_part`.
    fn add_native(
        &mut self,
        positions: &[f32],
        normals: &[f32],
        color_tokens: &[f64],
        indices: &[u32],
        triangle_colors: &[f64],
        flags: u8,
        comments: Vec<String>,
    ) {
        let text = &mut self.text;
        text.mesh.positions.extend_from_slice(positions);
        text.mesh.normals.extend_from_slice(normals);
        text.color_tokens.extend_from_slice(color_tokens);
        text.mesh.indices.extend_from_slice(indices);
        text.comments.extend(comments);
        text.fractional_colors |= flags & OFF_FRACTIONAL_COLORS != 0;
        // The sequential parser stops collecting face colours at the first
        // face without them, and then drops them all.
        text.every_face_colored &= flags & OFF_EVERY_FACE_COLORED != 0;
        if text.every_face_colored {
            text.fractional_face_colors |= flags & OFF_FRACTIONAL_FACE_COLORS != 0;
            text.triangle_colors.extend(
                triangle_colors
                    .chunks_exact(3)
                    .map(|rgb| [rgb[0], rgb[1], rgb[2]]),
            );
        } else {
            text.triangle_colors = Vec::new();
        }
    }
}

/// [`parse_off`] for native callers and tests.
///
/// # Errors
/// See [`parse_off`].
pub fn parse_off_native(data: &[u8]) -> Result<MeshResult, String> {
    if let Some(binary) = parse_off_binary(data) {
        return binary;
    }
    let mut text = OffText::new(data.len());
    for line in data.split(|&b| b == b'\n') {
        text.line(line)?;
    }
    text.finish()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ascii_stl_facets_are_read_by_keyword_not_by_line() {
        let tri = |dx: u8| {
            format!("facet normal 0 0 1\nouter loop\nvertex {dx} 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\n")
        };
        let cases: Vec<(String, usize)> = vec![
            // A whole facet on one line.
            ("solid a\nfacet normal 0 0 1 outer loop vertex 0 0 0 vertex 1 0 0 vertex 0 1 0 endloop endfacet\nendsolid\n".into(), 1),
            // `endloop endfacet` together used to drop the facet.
            (format!("solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop endfacet\n{}endsolid\n", tri(5)), 2),
            // A quad loop is fanned into two triangles.
            (format!("solid a\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 1 1 0\nvertex 0 1 0\nendloop\nendfacet\n{}endsolid\n", tri(5)), 3),
            // No `outer loop`, old Mac line ends, a name that is a keyword.
            ("solid facet\nfacet normal 0 0 1\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendfacet\nendsolid vertex\n".into(), 1),
            (format!("solid a\n{}endsolid a\n", tri(0)).replace('\n', "\r"), 1),
            // Two bodies, and a missing `endsolid`.
            (format!("solid a\n{}endsolid a\nsolid b\n{}", tri(0), tri(5)), 2),
        ];
        for (text, triangles) in cases {
            let mut mesh = parse_stl(text.as_bytes());
            assert_eq!(mesh.take_indices().len(), triangles * 3, "{text:?}");
        }
    }

    #[test]
    fn ascii_stl_without_a_solid_name() {
        let text = b"solid\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid\n";
        assert_eq!(parse_stl(text).vertex_count(), 3);
        assert_eq!(parse_stl(&text.replace_all_crlf()).vertex_count(), 3);
    }

    trait Crlf {
        fn replace_all_crlf(&self) -> Vec<u8>;
    }
    impl Crlf for [u8] {
        fn replace_all_crlf(&self) -> Vec<u8> {
            self.iter()
                .flat_map(|&b| {
                    if b == b'\n' {
                        vec![b'\r', b'\n']
                    } else {
                        vec![b]
                    }
                })
                .collect()
        }
    }

    type Facet = ([f32; 3], [[f32; 3]; 3], u16);

    fn binary_stl(triangles: &[Facet]) -> Vec<u8> {
        let mut out = vec![0u8; 80];
        out[..4].copy_from_slice(b"test");
        out.extend((triangles.len() as u32).to_le_bytes());
        for (normal, corners, attribute) in triangles {
            for v in normal {
                out.extend(v.to_le_bytes());
            }
            for corner in corners {
                for v in corner {
                    out.extend(v.to_le_bytes());
                }
            }
            out.extend(attribute.to_le_bytes());
        }
        out
    }

    #[test]
    fn binary_stl_welds_shared_corners_in_first_seen_order() {
        let a = [0.0, 0.0, 0.0];
        let b = [1.0, 0.0, 0.0];
        let c = [0.0, 1.0, 0.0];
        let d = [1.0, 1.0, 0.0];
        let data = binary_stl(&[
            ([0.0, 0.0, 1.0], [a, b, c], 0),
            ([0.0, 0.0, -1.0], [b, d, c], 0),
        ]);
        let mut mesh = parse_stl(&data);
        assert_eq!(mesh.vertex_count(), 4);
        assert_eq!(mesh.take_indices(), vec![0, 1, 2, 1, 3, 2]);
        // d is introduced by the second facet, so it carries that normal.
        let normals = mesh.take_normals();
        assert_eq!(&normals[9..12], &[0.0, 0.0, -1.0]);
        assert_eq!(&normals[3..6], &[0.0, 0.0, 1.0]);
        // No facet is coloured, so no colour buffer is built.
        assert!(!mesh.has_colors());
        assert!(mesh.take_colors().is_empty());
    }

    #[test]
    fn binary_stl_merges_negative_zero_like_the_string_key_did() {
        let data = binary_stl(&[(
            [0.0; 3],
            [[0.0, 0.0, 0.0], [-0.0, 0.0, 0.0], [1.0, 0.0, 0.0]],
            0,
        )]);
        let mesh = parse_stl(&data);
        assert_eq!(mesh.vertex_count(), 2);
    }

    /// The welding rule written out with a plain map, for comparison.
    fn reference_weld(data: &[u8]) -> (Vec<f32>, Vec<f32>, Vec<u32>) {
        let count = u32::from_le_bytes([data[80], data[81], data[82], data[83]]) as usize;
        let mut map = HashMap::new();
        let (mut positions, mut normals, mut indices) = (Vec::new(), Vec::new(), Vec::new());
        let f =
            |at: usize| f32::from_le_bytes([data[at], data[at + 1], data[at + 2], data[at + 3]]);
        for t in 0..count {
            let at = 84 + t * 50;
            let normal = [f(at), f(at + 4), f(at + 8)];
            for corner in 0..3 {
                let xyz = [
                    f(at + 12 + corner * 12),
                    f(at + 16 + corner * 12),
                    f(at + 20 + corner * 12),
                ];
                let key = xyz.map(weld_bits32);
                let next = (positions.len() / 3) as u32;
                let index = *map.entry(key).or_insert(next);
                if index == next {
                    positions.extend(xyz);
                    normals.extend(normal);
                }
                indices.push(index);
            }
        }
        (positions, normals, indices)
    }

    #[test]
    fn a_binary_stl_that_barely_welds_matches_the_plain_map() {
        // Past the sizing probe: first a soup, then facets that reuse corners,
        // with -0, NaN and repeated coordinates mixed in.
        let mut state = 0x2545_f491_4f6c_dd1du64;
        let mut next = move || {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            state
        };
        let mut corners: Vec<[f32; 3]> = Vec::new();
        let mut triangles = Vec::new();
        for t in 0..90_000u32 {
            let mut facet = [[0.0f32; 3]; 3];
            for corner in &mut facet {
                let roll = next();
                *corner = if t >= 70_000 && roll % 3 != 0 && !corners.is_empty() {
                    corners[(roll >> 8) as usize % corners.len()]
                } else {
                    match roll % 97 {
                        0 => [-0.0, 0.0, 1.0],
                        1 => [f32::NAN, 2.0, 3.0],
                        _ => [
                            (roll >> 40) as f32 / 7.0,
                            (roll >> 20 & 0xfff) as f32,
                            t as f32,
                        ],
                    }
                };
                corners.push(*corner);
            }
            triangles.push(([t as f32, 0.0, 1.0], facet, 0u16));
        }
        let data = binary_stl(&triangles);
        let (positions, normals, indices) = reference_weld(&data);
        for mut mesh in [parse_stl(&data), stream_in_pieces(&data, 4099).unwrap()] {
            assert_eq!(mesh.take_indices(), indices);
            let got = mesh.take_positions();
            assert_eq!(got.len(), positions.len());
            assert!(got
                .iter()
                .zip(&positions)
                .all(|(a, b)| a.to_bits() == b.to_bits()));
            assert_eq!(mesh.take_normals(), normals);
        }
    }

    type WeldedPart = (Vec<f32>, Vec<f32>, Vec<u8>, Vec<u32>);

    /// `parts` facet ranges welded apart, each pushed in pieces of `piece`
    /// bytes, and the file's facet count.
    fn weld_stl_parts(data: &[u8], parts: usize, piece: usize) -> Option<(Vec<WeldedPart>, usize)> {
        let head = &data[..data.len().min(1024)];
        let facets = binary_stl_facets(head, data.len() as f64)? as usize;
        let welded = (0..parts)
            .map(|part| {
                let (first, end) = (facets * part / parts, facets * (part + 1) / parts);
                let mut stream = stl_part_stream(head, (end - first) as u32);
                for chunk in data[84 + first * 50..84 + end * 50].chunks(piece) {
                    stream.push(chunk);
                }
                let mut mesh = stream.finish();
                (
                    mesh.take_positions(),
                    mesh.take_normals(),
                    mesh.take_colors(),
                    mesh.take_indices(),
                )
            })
            .collect();
        Some((welded, facets))
    }

    /// The extension's parallel path: the welded parts' repeats found in
    /// `buckets` hash ranges, handed `scan` vertices at a time, then the
    /// parts joined with them. The parts are welded from pieces of `piece`
    /// bytes.
    fn parse_stl_by_ranges(
        data: &[u8],
        parts: usize,
        buckets: u32,
        (scan, piece): (usize, usize),
    ) -> Option<MeshResult> {
        let head = &data[..data.len().min(1024)];
        let (welded, facets) = weld_stl_parts(data, parts, piece)?;
        let vertices: usize = welded.iter().map(|part| part.0.len() / 3).sum();
        let mut firsts = vec![0u32; vertices];
        let mut repeats = 0;
        for bucket in 0..buckets {
            let mut range = stl_vertex_range(bucket, buckets, vertices as u32);
            for part in &welded {
                for chunk in part.0.chunks(scan * 3) {
                    for pair in range.scan(chunk).chunks_exact(2) {
                        assert_eq!(firsts[pair[0] as usize], 0, "one range per vertex");
                        firsts[pair[0] as usize] = pair[1];
                        repeats += 1;
                    }
                }
            }
        }
        let mut merge = stl_firsts_merge(
            head,
            facets as u32,
            vertices as u32,
            (vertices - repeats) as u32,
        );
        let mut flat = 0;
        for (positions, normals, colors, indices) in &welded {
            let end = flat + positions.len() / 3;
            merge
                .add_part_native(positions, normals, colors, indices, &firsts[flat..end])
                .unwrap();
            flat = end;
        }
        let mesh = merge.finish();
        // Colour copies are reserved exactly, not by doubling.
        let unique = (vertices - repeats) * 3;
        assert!(mesh.positions.capacity() <= unique.max(mesh.positions.len()));
        assert!(mesh.normals.capacity() <= unique.max(mesh.normals.len()));
        Some(mesh)
    }

    /// The page's parallel path: each part's vertices split by hash range
    /// (`stl_vertex_buckets`), each range scanning its own vertices of every
    /// part in file order, then the parts joined as in `parse_stl_by_ranges`.
    fn parse_stl_by_split_ranges(
        data: &[u8],
        parts: usize,
        buckets: u32,
        piece: usize,
    ) -> Option<MeshResult> {
        let head = &data[..data.len().min(1024)];
        let (welded, facets) = weld_stl_parts(data, parts, piece)?;
        let vertices: usize = welded.iter().map(|part| part.0.len() / 3).sum();
        let splits: Vec<Vec<u32>> = welded
            .iter()
            .map(|part| stl_vertex_buckets(&part.0, buckets))
            .collect();
        let mut firsts = vec![0u32; vertices];
        let mut repeats = 0;
        for bucket in 0..buckets as usize {
            let mut range = stl_vertex_range(bucket as u32, buckets, vertices as u32);
            let mut base = 0;
            for (part, split) in welded.iter().zip(&splits) {
                let head = buckets as usize + 1;
                let numbers =
                    &split[head + split[bucket] as usize..head + split[bucket + 1] as usize];
                let positions: Vec<f32> = numbers
                    .iter()
                    .flat_map(|&vertex| {
                        part.0[vertex as usize * 3..vertex as usize * 3 + 3].to_vec()
                    })
                    .collect();
                let flats: Vec<u32> = numbers.iter().map(|&vertex| vertex + base).collect();
                for pair in range
                    .scan_numbered_native(&positions, &flats)
                    .unwrap()
                    .chunks_exact(2)
                {
                    assert_eq!(firsts[pair[0] as usize], 0, "one range per vertex");
                    firsts[pair[0] as usize] = pair[1];
                    repeats += 1;
                }
                base += part.0.len() as u32 / 3;
            }
        }
        let mut merge = stl_firsts_merge(
            head,
            facets as u32,
            vertices as u32,
            (vertices - repeats) as u32,
        );
        let mut flat = 0;
        for (positions, normals, colors, indices) in &welded {
            let end = flat + positions.len() / 3;
            merge
                .add_part_native(positions, normals, colors, indices, &firsts[flat..end])
                .unwrap();
            flat = end;
        }
        Some(merge.finish())
    }

    fn assert_same_mesh(mut split: MeshResult, mut whole: MeshResult, case: &str) {
        let bits = |values: Vec<f32>| values.into_iter().map(f32::to_bits).collect::<Vec<_>>();
        assert_eq!(split.metadata_json(), whole.metadata_json(), "{case}");
        assert_eq!(split.has_colors(), whole.has_colors(), "{case}");
        assert_eq!(split.has_normals(), whole.has_normals(), "{case}");
        assert_eq!(
            bits(split.take_positions()),
            bits(whole.take_positions()),
            "{case}"
        );
        assert_eq!(
            bits(split.take_normals()),
            bits(whole.take_normals()),
            "{case}"
        );
        assert_eq!(split.take_colors(), whole.take_colors(), "{case}");
        assert_eq!(split.take_indices(), whole.take_indices(), "{case}");
    }

    /// A deterministic sequence for the synthetic files.
    struct Lcg(u64);
    impl Lcg {
        fn next(&mut self) -> u32 {
            self.0 = self
                .0
                .wrapping_mul(6_364_136_223_846_793_005)
                .wrapping_add(1_442_695_040_888_963_407);
            (self.0 >> 33) as u32
        }
        fn below(&mut self, n: u32) -> u32 {
            self.next() % n
        }
    }

    /// Every facet in red, blue or no colour, so most corners need copies.
    fn patchwork(facets: &[Facet]) -> Vec<Facet> {
        let words = [0x8000 | (31 << 10), 0x8000 | 31, 0x7fff];
        let mut out = facets.to_vec();
        for (i, facet) in out.iter_mut().enumerate() {
            facet.2 = words[(i * 7 + i / 5) % 3];
        }
        out
    }

    #[test]
    fn a_binary_stl_welded_in_parts_matches_the_whole_file_parse() {
        let mut rng = Lcg(7);
        let red = 0x8000_u16 | (31 << 10);
        // A closed grid surface, its facets in file order and shuffled.
        let side = 12u16;
        let mut grid: Vec<Facet> = Vec::new();
        for row in 0..side {
            for column in 0..side {
                let corner = |dr: u16, dc: u16| [f32::from(row + dr), f32::from(column + dc), 0.0];
                let (low, right, up, far) =
                    (corner(0, 0), corner(1, 0), corner(0, 1), corner(1, 1));
                grid.push(([0.0, 0.0, 1.0], [low, right, up], 0));
                grid.push(([0.0, 0.0, -1.0], [right, far, up], 0));
            }
        }
        let mut shuffled = grid.clone();
        for i in (1..shuffled.len()).rev() {
            shuffled.swap(i, rng.below(i as u32 + 1) as usize);
        }
        // A soup: no two corners alike.
        let soup: Vec<Facet> = (0..150)
            .map(|_| {
                let mut corner = || [rng.next() as f32, rng.next() as f32, rng.next() as f32];
                ([1.0, 0.0, 0.0], [corner(), corner(), corner()], 0)
            })
            .collect();
        // Corners from a handful of values, so every part shares vertices
        // with its neighbours: 0 and -0 (welded, first bits kept), NaNs of
        // several payloads and signs (welded), and normals and colours that
        // differ per facet so the first occurrence decides.
        let values = [
            0.0,
            -0.0,
            1.0,
            f32::NAN,
            -f32::NAN,
            f32::from_bits(0x7fc0_1234),
            2.5,
        ];
        let tangled = |attribute: &mut dyn FnMut(&mut Lcg) -> u16| -> Vec<Facet> {
            let mut rng = Lcg(11);
            (0..200)
                .map(|i| {
                    let mut corner = || {
                        [
                            values[rng.below(7) as usize],
                            values[rng.below(7) as usize],
                            values[rng.below(3) as usize],
                        ]
                    };
                    let corners = [corner(), corner(), corner()];
                    let normal = [i as f32, -(i as f32), 0.5];
                    (normal, corners, attribute(&mut rng))
                })
                .collect()
        };
        let plain = tangled(&mut |_| 0);
        // VisCAM colours on some facets, the first well into the file.
        let mut count = 0;
        let viscam = tangled(&mut |rng| {
            count += 1;
            if count > 90 && rng.below(3) == 0 {
                0x8000 | (rng.next() as u16 & 0x7fff)
            } else {
                rng.next() as u16 & 0x7fff
            }
        });
        // Only the very last facet coloured.
        let mut last_red = plain.clone();
        last_red.last_mut().unwrap().2 = red;
        // Magics: own colours (bit 15 clear) and the header default (set).
        let magics_facets = tangled(&mut |rng| rng.next() as u16);
        let mut magics = binary_stl(&magics_facets);
        magics[..10].copy_from_slice(b"COLOR=\x10\x20\x30\xff");

        let mut files = vec![
            ("grid", binary_stl(&grid)),
            ("patchwork grid", binary_stl(&patchwork(&grid))),
            ("shuffled grid", binary_stl(&shuffled)),
            ("soup", binary_stl(&soup)),
            ("tangled", binary_stl(&plain)),
            ("viscam", binary_stl(&viscam)),
            ("last facet coloured", binary_stl(&last_red)),
            ("magics", magics),
            ("one facet", binary_stl(&grid[..1])),
        ];
        // A truncated file with a partial last facet, and one declaring
        // fewer facets than it holds.
        let mut truncated = binary_stl(&viscam);
        truncated.truncate(truncated.len() - 30);
        files.push(("truncated", truncated));
        let mut short = binary_stl(&viscam);
        short[80..84].copy_from_slice(&150u32.to_le_bytes());
        files.push(("declares fewer", short));

        for (name, data) in &files {
            for parts in 1..=8 {
                for (buckets, scan, piece) in [(1, 1000, 37), (3, 7, 50), (8, 64, 4096)] {
                    let split = parse_stl_by_ranges(data, parts, buckets, (scan, piece)).unwrap();
                    assert_same_mesh(
                        split,
                        parse_stl(data),
                        &format!("{name}, {parts} parts, {buckets} hash ranges, pieces of {piece}"),
                    );
                    let split = parse_stl_by_split_ranges(data, parts, buckets, piece).unwrap();
                    assert_same_mesh(
                        split,
                        parse_stl(data),
                        &format!("{name}, {parts} parts, {buckets} split hash ranges"),
                    );
                }
            }
        }
    }

    #[test]
    fn a_firsts_merge_refuses_firsts_that_point_ahead() {
        let mut merge = stl_firsts_merge(&[0; 84], 1, 3, 2);
        let positions = [0.0; 9];
        let normals = [0.0; 9];
        assert!(merge
            .add_part_native(&positions, &normals, &[], &[0, 1, 2], &[0, 3, 0])
            .is_err());
        assert!(merge
            .add_part_native(&positions, &normals, &[], &[0, 1, 2], &[0, 0])
            .is_err());
    }

    #[test]
    fn binary_stl_facets_counts_what_the_file_holds() {
        let data = binary_stl(&[([0.0; 3], [[0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]], 0); 3]);
        assert_eq!(binary_stl_facets(&data, data.len() as f64), Some(3));
        assert_eq!(binary_stl_facets(&data, (data.len() - 1) as f64), Some(2));
        let text = b"solid cube\n  facet normal 0 0 1\n    outer loop\n      vertex 0 0 0\n";
        assert_eq!(binary_stl_facets(text, text.len() as f64), None);
    }

    fn stream_in_pieces(data: &[u8], piece: usize) -> Option<MeshResult> {
        let mut stream = stl_stream(&data[..data.len().min(1024)], data.len() as f64)?;
        for chunk in data[84..].chunks(piece) {
            stream.push(chunk);
        }
        Some(stream.finish())
    }

    #[test]
    fn a_streamed_binary_stl_matches_the_whole_file_parse() {
        // Shared corners, a colour, a -0 that welds with 0, and a tail that is
        // not a whole facet (a truncated file keeps the facets it holds).
        let facets: Vec<Facet> = (0..40u16)
            .map(|i| {
                let f = f32::from(i % 7);
                (
                    [0.0, 0.0, 1.0],
                    [
                        [f, 0.0, 0.0],
                        [f + 1.0, -0.0, 0.0],
                        [f, 1.0, f32::from(i % 3)],
                    ],
                    if i % 5 == 0 { 0x07e0 } else { 0 },
                )
            })
            .collect();
        let mut data = binary_stl(&facets);
        data.extend_from_slice(&[1, 2, 3]);
        for declared in [40u32, 41, 39] {
            data[80..84].copy_from_slice(&declared.to_le_bytes());
            let mut whole = parse_stl(&data);
            for piece in [1, 7, 49, 50, 51, 1000] {
                let mut streamed = stream_in_pieces(&data, piece).unwrap();
                assert_eq!(
                    streamed.metadata_json(),
                    whole.metadata_json(),
                    "piece {piece}"
                );
                assert_eq!(streamed.take_positions(), whole.positions.clone());
                assert_eq!(streamed.take_normals(), whole.normals.clone());
                assert_eq!(streamed.take_colors(), whole.colors.clone());
                assert_eq!(streamed.take_indices(), whole.indices.clone());
            }
            let _ = whole.take_positions();
        }
    }

    #[test]
    fn an_ascii_stl_has_no_stream() {
        let data = b"solid cube\n  facet normal 0 0 1\n    outer loop\n      vertex 0 0 0\n";
        assert!(stl_stream(data, data.len() as f64).is_none());
        assert!(stl_stream(&[0; 10], 10.0).is_none());
    }

    #[test]
    fn binary_stl_reads_viscam_facet_colours() {
        // Bit 15 marks the colour valid; red is in bits 10-14.
        let red = 0x8000_u16 | (31 << 10);
        let tri = [[0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]];
        let mut mesh = parse_stl(&binary_stl(&[([0.0; 3], tri, red)]));
        assert!(mesh.metadata_json().contains("\"sourceHasColors\":true"));
        assert_eq!(&mesh.take_colors()[..3], &[255, 0, 0]);
        // Without the valid bit the word is not a colour (old writers leave
        // other values there).
        let mut plain = parse_stl(&binary_stl(&[([0.0; 3], tri, 31 << 10)]));
        assert!(plain.metadata_json().contains("\"sourceHasColors\":false"));
        assert!(!plain.has_colors());
        assert!(plain.take_colors().is_empty());
    }

    #[test]
    fn binary_stl_greys_vertices_welded_before_the_first_coloured_facet() {
        let red = 0x8000_u16 | (31 << 10);
        let (a, b, c, d) = ([0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [1.0, 1.0, 0.0]);
        let mut mesh = parse_stl(&binary_stl(&[
            ([0.0; 3], [a, b, c], 0),
            ([0.0; 3], [b, d, c], red),
        ]));
        assert!(mesh.has_colors());
        // The red facet gets red copies of b and c rather than painting the
        // grey facet's corners.
        let mut expected = vec![STL_GREY; 9];
        expected.extend([255, 0, 0].repeat(3));
        assert_eq!(mesh.take_colors(), expected);
        assert_eq!(mesh.take_indices(), vec![0, 1, 2, 3, 4, 5]);
    }

    #[test]
    fn binary_stl_facet_colours_stay_flat_where_facets_meet() {
        let red = 0x8000_u16 | (31 << 10);
        let blue = 0x8000_u16 | 31;
        let (a, b, c, d) = ([0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [1.0, 1.0, 0.0]);
        let far = [2.0, 1.0, 0.0];
        let mut mesh = parse_stl(&binary_stl(&[
            ([0.0, 0.0, 1.0], [a, b, c], red),
            ([0.0, 0.0, -1.0], [b, d, c], blue),
            // Valid bit clear: no colour of its own, so the default grey.
            ([0.0, 1.0, 0.0], [d, far, b], blue & 0x7fff),
            // Blue again: shares the blue copies, and d, which blue introduced.
            ([1.0, 0.0, 0.0], [c, b, d], blue),
        ]));
        assert!(mesh.metadata_json().contains("\"sourceHasColors\":true"));
        // a b c (red), then copies b' d c' (blue), then d'' far b'' (grey).
        assert_eq!(mesh.vertex_count(), 9);
        assert_eq!(
            mesh.take_indices(),
            vec![0, 1, 2, 3, 4, 5, 6, 7, 8, 5, 3, 4]
        );
        let colors = mesh.take_colors();
        let of = |vertex: usize| &colors[vertex * 3..vertex * 3 + 3];
        for vertex in 0..3 {
            assert_eq!(of(vertex), [255, 0, 0], "vertex {vertex}");
        }
        for vertex in 3..6 {
            assert_eq!(of(vertex), [0, 0, 255], "vertex {vertex}");
        }
        for vertex in 6..9 {
            assert_eq!(of(vertex), [STL_GREY; 3], "vertex {vertex}");
        }
        // A copy keeps its own corner's facet normal.
        let normals = mesh.take_normals();
        assert_eq!(&normals[9..12], &[0.0, 0.0, -1.0]);
        assert_eq!(&normals[18..21], &[0.0, 1.0, 0.0]);
    }

    #[test]
    fn magics_facet_colours_stay_flat_where_facets_meet() {
        let (a, b, c, d) = ([0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [1.0, 1.0, 0.0]);
        // Bit 15 clear: the facet's own colour, red in bits 0-4. Set: the
        // header's default, whatever the other bits say.
        let mut data = binary_stl(&[
            ([0.0; 3], [a, b, c], 31),
            ([0.0; 3], [b, d, c], 0x8000 | 31),
            ([0.0; 3], [c, b, a], 31),
        ]);
        data[..10].copy_from_slice(b"COLOR=\x10\x20\x30\xff");
        let mut mesh = parse_stl(&data);
        assert_eq!(mesh.vertex_count(), 6);
        assert_eq!(mesh.take_indices(), vec![0, 1, 2, 3, 4, 5, 2, 1, 0]);
        let mut expected = [255, 0, 0].repeat(3);
        expected.extend([0x10, 0x20, 0x30].repeat(3));
        assert_eq!(mesh.take_colors(), expected);
    }

    #[test]
    fn binary_stl_reads_magics_colours_and_its_default() {
        let tri = [[0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]];
        let other = [[5.0; 3], [6.0, 5.0, 5.0], [5.0, 6.0, 5.0]];
        // Bit 15 clear: the facet's own colour, red in bits 0-4. Set: the
        // header's default.
        let mut data = binary_stl(&[([0.0; 3], tri, 31), ([0.0; 3], other, 0x8000)]);
        data[..10].copy_from_slice(b"COLOR=\x10\x20\x30\xff");
        for (whole, streamed) in [(true, false), (false, true)] {
            let mut mesh = if whole {
                parse_stl(&data)
            } else {
                let mut stream = stl_stream(&data, data.len() as f64).unwrap();
                stream.push(&data[84..]);
                stream.finish()
            };
            assert!(
                mesh.metadata_json().contains("\"sourceHasColors\":true"),
                "{streamed}"
            );
            let colors = mesh.take_colors();
            assert_eq!(&colors[..3], &[255, 0, 0]);
            assert_eq!(&colors[colors.len() - 3..], &[0x10, 0x20, 0x30]);
        }
    }

    #[test]
    fn binary_stl_keeps_the_triangles_a_truncated_file_holds() {
        let mut data = binary_stl(&[
            ([0.0; 3], [[0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]], 0),
            ([0.0; 3], [[0.0; 3], [1.0, 0.0, 0.0], [0.0, 0.0, 1.0]], 0),
        ]);
        data.truncate(data.len() - 10);
        assert_eq!(parse_stl(&data).triangle_count(), 1);
    }

    #[test]
    fn ascii_stl_parses_facets_and_reads_the_header() {
        let text = b"solid cube\n facet normal 0 0 1\n  outer loop\n   vertex 0 0 0\n   vertex 1 0 0\n   vertex 0 1 0\n  endloop\n endfacet\nendsolid cube\n";
        let mut mesh = parse_stl(text);
        assert_eq!(mesh.triangle_count(), 1);
        assert!(mesh.metadata_json().contains("\"header\":\"cube\""));
        assert!(mesh.metadata_json().contains("\"format\":\"ascii\""));
        assert_eq!(
            mesh.take_positions(),
            vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0]
        );
    }

    #[test]
    fn ascii_stl_skips_a_malformed_facet_and_continues() {
        let text = b"solid x\nfacet normal 0 0 1\nouter loop\nvertex 0 0\nendloop\nendfacet\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid\n";
        assert_eq!(parse_stl(text).triangle_count(), 1);
    }

    #[test]
    fn off_fan_triangulates_polygons_and_reads_colours() {
        let text = b"COFF\n# made by hand\n4 1 0\n0 0 0 255 0 0\n1 0 0 0 255 0\n1 1 0 0 0 255\n0 1 0 300 -5 1.6\n4 0 1 2 3\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.take_indices(), vec![0, 1, 2, 0, 2, 3]);
        assert_eq!(&mesh.take_colors()[9..], &[255, 0, 2]);
        assert!(mesh
            .metadata_json()
            .contains("\"comments\":[\"made by hand\"]"));
    }

    #[test]
    fn off_reads_geomview_unit_colours() {
        // Geomview's 0..1 floats, with alpha: 1.0 is full intensity, not 1/255.
        let text = b"COFF\n3 1 0\n0 0 0 1.0 0 0 1.0\n1 0 0 0 0.5 0 1\n0 1 0 0 0 1 1\n3 0 1 2\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.take_colors(), vec![255, 0, 0, 0, 128, 0, 0, 0, 255]);
        // Integers stay 0..255 even when every value is 0 or 1.
        let text = b"COFF\n3 1 0\n0 0 0 1 0 0\n1 0 0 0 1 0\n0 1 0 0 0 1\n3 0 1 2\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.take_colors(), vec![1, 0, 0, 0, 1, 0, 0, 0, 1]);
    }

    #[test]
    fn off_face_colours_split_shared_vertices() {
        let text = b"OFF\n4 2 0\n0 0 0\n1 0 0\n1 1 0\n0 1 0\n3 0 1 2 255 0 0\n3 0 2 3 0 255 0\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.vertex_count(), 6);
        assert_eq!(mesh.take_indices(), vec![0, 1, 2, 4, 5, 3]);
        assert_eq!(
            mesh.take_colors(),
            vec![255, 0, 0, 255, 0, 0, 255, 0, 0, 0, 255, 0, 0, 255, 0, 0, 255, 0]
        );
        // Geomview's 0..1 floats, with alpha, on a quad.
        let text = b"OFF\n4 1 0\n0 0 0\n1 0 0\n1 1 0\n0 1 0\n4 0 1 2 3 0.0 0.5 1.0 1.0\n";
        assert_eq!(
            &parse_off_native(text).unwrap().take_colors()[..3],
            &[0, 128, 255]
        );
        // A face without colour leaves the mesh uncoloured.
        let text = b"OFF\n4 2 0\n0 0 0\n1 0 0\n1 1 0\n0 1 0\n3 0 1 2 255 0 0\n3 0 2 3\n";
        assert!(!parse_off_native(text).unwrap().has_colors());
    }

    #[test]
    fn off_rejects_out_of_range_indices() {
        let text = b"OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 3\n";
        let error = parse_off_native(text).err().unwrap();
        assert!(error.contains("invalid vertex index 3"), "{error}");
    }

    #[test]
    fn ascii_stl_reads_every_solid_in_the_file() {
        let solid = |z: &str| {
            format!("solid part\nfacet normal 0 0 1\nouter loop\nvertex 0 0 {z}\nvertex 1 0 {z}\nvertex 0 1 {z}\nendloop\nendfacet\nendsolid part\n")
        };
        let text = solid("0") + &solid("5");
        let mut mesh = parse_stl(text.as_bytes());
        assert_eq!(mesh.triangle_count(), 2);
        assert_eq!(mesh.take_positions()[9..12], [0.0, 0.0, 5.0]);
    }

    #[test]
    fn ascii_stl_accepts_any_whitespace_between_keywords() {
        let text = b"solid\tpart\n\tfacet\tnormal 0 0 1\n\t\touter   loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid\n";
        let mut mesh = parse_stl(text);
        assert_eq!(mesh.triangle_count(), 1);
        assert_eq!(mesh.take_positions()[3..6], [1.0, 0.0, 0.0]);
        assert!(mesh.metadata_json().contains("\"part\""));
    }

    #[test]
    fn ascii_stl_with_a_name_longer_than_the_detection_head() {
        let text = format!(
            "solid {}\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid\n",
            "n".repeat(1100)
        );
        let mut mesh = parse_stl(text.as_bytes());
        assert_eq!(mesh.triangle_count(), 1);
        assert_eq!(mesh.take_positions()[6..9], [0.0, 1.0, 0.0]);
    }

    #[test]
    fn off_skips_comments_anywhere() {
        let text = b"# written by hand\nOFF\n# counts follow\n4 2 0\n0 0 0\n1 0 0 # corner\n\n# the far side\n1 1 0\n0 1 0\n4 0 1 2 3 # quad\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.take_indices(), vec![0, 1, 2, 0, 2, 3]);
        assert_eq!(mesh.take_positions()[3..6], [1.0, 0.0, 0.0]);
        assert!(mesh
            .metadata_json()
            .contains("\"comments\":[\"written by hand\",\"counts follow\"]"));
    }

    #[test]
    fn off_variants_accept_counts_on_the_header_line() {
        let text = b"COFF 3 1 0\n0 0 0 255 0 0\n1 0 0 0 255 0\n0 1 0 0 0 255\n3 0 1 2\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.triangle_count(), 1);
        assert_eq!(mesh.take_colors(), vec![255, 0, 0, 0, 255, 0, 0, 0, 255]);
        // The edge count is optional, on the header line or the counts line.
        let short = b"OFF 3 1\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n";
        assert_eq!(parse_off_native(short).unwrap().triangle_count(), 1);
        let short = b"OFF\n3 1\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n";
        assert_eq!(parse_off_native(short).unwrap().triangle_count(), 1);
        assert!(parse_off_native(b"OFF 3\n").is_err());
        assert!(parse_off_native(b"OFF\n3\n").is_err());
    }

    #[test]
    fn off_reads_texture_and_homogeneous_columns() {
        let text = b"STCOFF\n3 1 0\n0 0 0 255 0 0 255 0.5 0.5\n1 0 0 0 255 0 255 1 0\n0 1 0 0 0 255 255 0 1\n3 0 1 2\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.take_colors(), vec![255, 0, 0, 0, 255, 0, 0, 0, 255]);
        assert!(mesh.metadata_json().contains("\"variant\":\"STCOFF\""));
        let text = b"4OFF\n3 1 0\n0 0 0 1\n2 0 0 2\n0 4 0 2\n3 0 1 2\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(
            mesh.take_positions(),
            vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 2.0, 0.0]
        );
        let text = b"N4OFF\n3 1 0\n0 0 0 1 0 0 1\n2 0 0 2 0 0 1\n0 4 0 2 0 0 1\n3 0 1 2\n";
        let mut mesh = parse_off_native(text).unwrap();
        assert_eq!(mesh.take_normals()[..3], [0.0, 0.0, 1.0]);
        let error = parse_off_native(b"nOFF\n4\n1 0 0\n0 0 0 0\n")
            .err()
            .unwrap();
        assert!(error.contains("dimension other than 3"), "{error}");
        assert!(parse_off_native(b"XOFF\n1 0 0\n0 0 0\n").is_err());
    }

    #[test]
    fn binary_off_reads_texture_and_homogeneous_columns() {
        let f = |v: f32| v.to_bits();
        let mut words = vec![3, 1, 0];
        for (x, y) in [(0.0, 0.0), (2.0, 0.0), (0.0, 2.0)] {
            words.extend([f(x), f(y), f(0.0), f(2.0), f(0.25), f(0.75)]);
        }
        words.extend([3, 0, 1, 2, 0]);
        let mut mesh = parse_off_native(&off_binary("ST4OFF BINARY\n", &words)).unwrap();
        assert_eq!(mesh.take_positions()[3..6], [1.0, 0.0, 0.0]);
        assert_eq!(mesh.take_indices(), vec![0, 1, 2]);
    }

    #[test]
    fn off_accepts_counts_on_the_header_line() {
        let text = b"OFF 3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n";
        assert_eq!(parse_off_native(text).unwrap().triangle_count(), 1);
    }
    fn off_binary(header: &str, words: &[u32]) -> Vec<u8> {
        let mut bytes = header.as_bytes().to_vec();
        for word in words {
            bytes.extend_from_slice(&word.to_be_bytes());
        }
        bytes
    }

    #[test]
    fn binary_off_reads_vertices_colours_and_faces() {
        let f = |v: f32| v.to_bits();
        let mut words = vec![3, 1, 0];
        for (x, y) in [(0.0, 0.0), (1.0, 0.0), (0.0, 1.0)] {
            words.extend([f(x), f(y), f(0.0), f(1.0), f(0.5), f(0.0), f(1.0)]);
        }
        words.extend([3, 0, 1, 2, 3, f(1.0), f(0.0), f(0.0)]);
        let mut mesh = parse_off_native(&off_binary("COFF BINARY\n", &words)).unwrap();
        assert_eq!(mesh.vertex_count(), 3);
        assert_eq!(mesh.take_indices(), vec![0, 1, 2]);
        assert_eq!(&mesh.take_colors()[..3], &[255, 128, 0]);
        let error = parse_off_native(&off_binary("OFF BINARY\n", &[1_000_000_000, 1, 0]))
            .err()
            .unwrap();
        assert!(error.contains("claims 1000000000 vertices"), "{error}");
    }

    fn off_summary(mut mesh: MeshResult) -> String {
        format!(
            "{:?} {:?} {:?} {:?} {}",
            mesh.take_positions(),
            mesh.take_normals(),
            mesh.take_colors(),
            mesh.take_indices(),
            mesh.metadata_json()
        )
    }

    #[test]
    fn a_streamed_off_matches_the_whole_file_parse() {
        let files: [&[u8]; 4] = [
            b"# written by hand\r\nCNOFF\r\n# counts follow\r\n4 2 0 # trailing\r\n0 0 0 0 0 1 255 0 0\r\n1 0 0 0 0 1 0 255 0 # corner\r\n\r\n1 1 0 0 0 1 0 0 255\r\n0 1 0\r\n4 0 1 2 3 # quad\r\n3 0 2 3",
            b"OFF\n4 2 0\n0 0 0\n1 0 0\n1 1 0\n0 1 0\n3 0 1 2 255 0 0\n3 0 2 3 0 255 0\n",
            b"COFF 3 1 0\n0 0 0 1.0 0 0 1\n1 0 0 0 0.5 0 1\n0 1 0 0 0 1 1\n3 0 1 2\n",
            b"OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 7\n",
        ];
        for text in files {
            let whole = parse_off_native(text).map(off_summary);
            for piece in [1, 2, 3, 7, 64] {
                let mut stream = off_stream(text, text.len() as f64).unwrap();
                let streamed = text
                    .chunks(piece)
                    .try_for_each(|chunk| stream.push_native(chunk))
                    .and_then(|()| stream.finish_native())
                    .map(off_summary);
                assert_eq!(streamed, whole, "piece {piece}");
            }
        }
        assert!(off_stream(b"OFF BINARY\n", 100.0).is_none());
        assert!(off_stream(b"OFF\n", 0.0).unwrap().finish_native().is_err());
    }

    /// A text OFF through the range API, cut into `parts` ranges at line
    /// starts, as the extension's worker pool runs it. None when the plan
    /// leaves the file to the sequential parser.
    fn off_in_ranges(text: &[u8], parts: usize) -> Option<Result<MeshResult, String>> {
        let start = off_text_plan(text);
        if start < 0.0 {
            return None;
        }
        let start = start as usize;
        let line_start = |at: usize| {
            if at <= start {
                return start;
            }
            text[at - 1..]
                .iter()
                .position(|&b| b == b'\n')
                .map_or(text.len(), |newline| at + newline)
        };
        let cuts: Vec<usize> = (0..=parts)
            .map(|k| line_start(start + (text.len() - start) * k / parts))
            .collect();
        let head = &text[..start];
        let mut merge = off_merge(head, text.len() as f64).ok()?;
        let mut first_row = 0usize;
        for pair in cuts.windows(2) {
            let range = &text[pair[0]..pair[1]];
            let rows = off_count_rows(range) as usize;
            let mut part = match off_parse_range_native(head, range, first_row, rows) {
                Ok(part) => part,
                Err(message) => return Some(Err(message)),
            };
            first_row += rows;
            let comments = std::mem::take(&mut part.comments);
            merge.add_native(
                &part.take_positions(),
                &part.take_normals(),
                &part.take_color_tokens(),
                &part.take_indices(),
                &part.take_triangle_colors(),
                part.flags(),
                comments,
            );
        }
        Some(merge.text.finish())
    }

    #[test]
    fn a_text_off_parsed_in_ranges_matches_the_whole_file_parse() {
        use std::fmt::Write;
        // Grid with quads, comments and blank lines in the body, CRLF rows,
        // vertex and face colours, and rows past the declared counts.
        let mut grid = String::from("# grid\nOFF\n# made for the split test\n");
        let side = 40usize;
        let faces = (side - 1) * (side - 1);
        writeln!(grid, "{} {faces} 0", side * side).unwrap();
        for y in 0..side {
            for x in 0..side {
                writeln!(grid, "{x} {y} {}.25", (x * y) % 7).unwrap();
                if (x + y) % 17 == 0 {
                    grid += "\n   # an aside\r\n";
                }
            }
        }
        for y in 0..side - 1 {
            for x in 0..side - 1 {
                let a = y * side + x;
                if (x + y) % 5 == 0 {
                    write!(grid, "4 {a} {} {} {}\r\n", a + 1, a + side + 1, a + side).unwrap();
                } else {
                    writeln!(grid, "3 {a} {} {} # tri", a + 1, a + side + 1).unwrap();
                }
            }
        }
        grid += "3 0 1 2\nnot a row\n";
        let face_coloured = {
            let mut text = String::from("OFF\n");
            writeln!(text, "{} {} 0", side, side - 2).unwrap();
            for v in 0..side {
                writeln!(text, "{v} {} 0", v % 3).unwrap();
            }
            for f in 0..side - 2 {
                writeln!(text, "3 {f} {} {} {}.5 0 {}", f + 1, f + 2, f % 2, f % 255).unwrap();
            }
            text
        };
        let vertex_coloured = {
            let mut text = String::from("COFF 30 10 0 # counts on the keyword line\n");
            for v in 0..30 {
                writeln!(text, "{v} 0 {} 0.{v} 0.5 1 1", v % 4).unwrap();
            }
            for f in 0..10 {
                writeln!(text, "3 {f} {} {}", f + 1, f + 2).unwrap();
            }
            text
        };
        let partly_face_coloured = face_coloured.replacen("3 5 6 7 1.5 0 5", "3 5 6 7", 1);
        let short = "OFF\n10 4 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n";
        let bad_index = grid.replacen("3 1 2 42 # tri", "3 1 2 99999", 1);
        assert_ne!(bad_index, grid);
        let files: Vec<Vec<u8>> = vec![
            grid.into_bytes(),
            face_coloured.into_bytes(),
            vertex_coloured.into_bytes(),
            partly_face_coloured.into_bytes(),
            short.as_bytes().to_vec(),
            bad_index.into_bytes(),
            b"OFF\n0 0 0\n".to_vec(),
            b"# written by hand\r\nCNOFF\r\n# counts follow\r\n4 2 0 # trailing\r\n0 0 0 0 0 1 255 0 0\r\n1 0 0 0 0 1 0 255 0 # corner\r\n\r\n1 1 0 0 0 1 0 0 255\r\n0 1 0\r\n4 0 1 2 3 # quad\r\n3 0 2 3".to_vec(),
            b"4OFF\n3 1 0\n0 0 0 2\n2 0 0 2\n0 2 0 0\n3 0 1 2\n".to_vec(),
        ];
        let outcomes: Vec<bool> = files.iter().map(|f| parse_off_native(f).is_ok()).collect();
        assert_eq!(
            outcomes,
            [true, true, true, true, true, false, true, true, true]
        );
        for text in &files {
            let whole = parse_off_native(text).map(off_summary);
            for parts in [1, 2, 3, 5, 8, 13] {
                let split = off_in_ranges(text, parts).expect("a text OFF is planned");
                match (&whole, split.map(off_summary)) {
                    (Ok(expected), Ok(actual)) => assert_eq!(&actual, expected, "{parts} parts"),
                    (Err(_), Err(_)) => {}
                    (expected, actual) => panic!("{parts} parts: {expected:?} vs {actual:?}"),
                }
            }
        }
        assert!(off_text_plan(b"OFF BINARY\n").is_sign_negative());
        assert!(off_text_plan(b"OFF\n3 1").is_sign_negative());
        assert!(off_text_plan(b"PLY\n3 1 0\n").is_sign_negative());
    }

    #[test]
    fn huge_text_off_counts_do_not_reserve_memory() {
        let mesh = parse_off_native(b"OFF\n2000000000 0 0\n0 0 0\n").unwrap();
        assert_eq!(mesh.vertex_count(), 1);
    }
}
