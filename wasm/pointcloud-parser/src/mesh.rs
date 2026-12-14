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
//!   introduced it. Uncoloured vertices are grey 180.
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

type BinaryWelder = StlWelder<Key32, IndexTable32>;

/// Corners welded before [`StlWelder`] checks its guess of the vertex count.
const WELD_PROBE_CORNERS: usize = 3 * 65_536;

/// Accumulates welded STL triangles.
struct StlWelder<K, M> {
    map: M,
    key: std::marker::PhantomData<K>,
    positions: Vec<f32>,
    normals: Vec<f32>,
    colors: Vec<u8>,
    indices: Vec<u32>,
    /// Every corner the file declares, and how many have been pushed.
    corners: usize,
    pushed: usize,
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
            colors: Vec::with_capacity(vertices * 3),
            indices: Vec::with_capacity(triangles * 3),
            corners: triangles * 3,
            pushed: 0,
        }
    }

    /// A file whose facets barely share corners (a triangle soup, or a mesh
    /// written without shared vertices in exact coordinates) outgrows the
    /// closed-surface guess several times over, and every doubling of the map
    /// and the vertex buffers held the old and new allocations at once in
    /// wasm memory, which never shrinks. Once a sample says so, size them for
    /// the projected count in one step. A closed surface is left alone.
    #[cold]
    fn reserve_for_sample(&mut self) {
        let unique = self.positions.len() / 3;
        // Below one new vertex per two corners the guess holds.
        if unique * 2 <= self.pushed {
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
        self.colors.reserve_exact(more * 3);
    }

    #[inline]
    fn push_corner(&mut self, key: K, xyz: [f32; 3], normal: [f32; 3], color: [u8; 3]) {
        self.pushed += 1;
        if self.pushed == WELD_PROBE_CORNERS && self.corners > WELD_PROBE_CORNERS {
            self.reserve_for_sample();
        }
        let next = (self.positions.len() / 3) as u32;
        let index = self.map.index_of(key, next, &self.positions);
        if index == next {
            self.positions.extend(xyz);
            self.normals.extend(normal);
            self.colors.extend(color);
        }
        self.indices.push(index);
    }

    fn finish(self, metadata: String) -> MeshResult {
        MeshResult {
            positions: self.positions,
            normals: self.normals,
            colors: self.colors,
            indices: self.indices,
            has_normals: true,
            has_colors: true,
            metadata,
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
    solid && head_text.contains("facet normal") && !is_binary_stl_of(head, total_len)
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
    let header = if data.len() >= 80 {
        String::from_utf8_lossy(&data[..80])
            .replace('\0', "")
            .trim()
            .to_string()
    } else {
        String::new()
    };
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
    for t in 0..count {
        let at = 84 + t * 50;
        push_binary_facet(&mut welder, &data[at..at + 50], &mut has_colors);
    }
    welder.finish(stl_metadata("binary", &header, count, has_colors))
}

/// One 50-byte binary facet into the welder.
#[inline]
fn push_binary_facet(welder: &mut BinaryWelder, facet: &[u8], has_colors: &mut bool) {
    let f32_at =
        |at: usize| f32::from_le_bytes([facet[at], facet[at + 1], facet[at + 2], facet[at + 3]]);
    let normal = [f32_at(0), f32_at(4), f32_at(8)];
    // Some writers store RGB565 in the attribute word. A value of 0 or 1
    // carries no colour (the old parser required the "byte count" >= 2).
    let attribute = u16::from_le_bytes([facet[48], facet[49]]);
    let color = if attribute >= 2 {
        *has_colors = true;
        [
            (((attribute >> 11) & 0x1f) * 8) as u8,
            (((attribute >> 5) & 0x3f) * 4) as u8,
            ((attribute & 0x1f) * 8) as u8,
        ]
    } else {
        [STL_GREY; 3]
    };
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
}

/// A stream for a binary STL whose first bytes (at least 1024, or the whole
/// file) are `head` and whose length is `total_len`; push everything after
/// the 84-byte header. `None` for a file [`parse_stl`] would read as ASCII, or
/// one too short to hold a header.
#[wasm_bindgen]
#[must_use]
pub fn stl_stream(head: &[u8], total_len: f64) -> Option<StlStream> {
    if !(total_len.is_finite() && total_len >= 84.0 && total_len <= usize::MAX as f64) {
        return None;
    }
    let total_len = total_len as usize;
    if head.len() < 84 || looks_like_ascii_stl_of(head, total_len) {
        return None;
    }
    let header = String::from_utf8_lossy(&head[..80])
        .replace('\0', "")
        .trim()
        .to_string();
    let declared = u32::from_le_bytes([head[80], head[81], head[82], head[83]]) as usize;
    let count = declared.min((total_len - 84) / 50);
    Some(StlStream {
        welder: StlWelder::with_triangles(count),
        header,
        count,
        done: 0,
        pending: Vec::with_capacity(50),
        has_colors: false,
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
                push_binary_facet(&mut self.welder, &self.pending, &mut self.has_colors);
                self.done += 1;
            }
            self.pending.clear();
        }
        while self.done < self.count && bytes.len() >= 50 {
            push_binary_facet(&mut self.welder, &bytes[..50], &mut self.has_colors);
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

fn starts_with_ignore_case(line: &[u8], prefix: &[u8]) -> bool {
    line.len() >= prefix.len() && line[..prefix.len()].eq_ignore_ascii_case(prefix)
}

fn contains_ignore_case(line: &[u8], needle: &[u8]) -> bool {
    line.windows(needle.len())
        .any(|window| window.eq_ignore_ascii_case(needle))
}

/// `keyword a b c` with exactly that keyword first; the three numbers follow.
fn keyword_triple(line: &[u8], keyword: &[&[u8]]) -> Option<[f64; 3]> {
    let mut it = tokens(line);
    for word in keyword {
        if !it.next()?.eq_ignore_ascii_case(word) {
            return None;
        }
    }
    let a = it.next()?;
    let b = it.next()?;
    let c = it.next()?;
    Some([
        parse_float_prefix(a),
        parse_float_prefix(b),
        parse_float_prefix(c),
    ])
}

/// One facet: the normal line plus the six lines that must follow it.
fn ascii_facet(lines: &[&[u8]]) -> Option<([f32; 3], [[f64; 3]; 3])> {
    if lines.len() < 7 {
        return None;
    }
    let n = keyword_triple(lines[0], &[b"facet", b"normal"])?;
    if !contains_ignore_case(lines[1], b"outer loop") {
        return None;
    }
    let a = keyword_triple(lines[2], &[b"vertex"])?;
    let b = keyword_triple(lines[3], &[b"vertex"])?;
    let c = keyword_triple(lines[4], &[b"vertex"])?;
    if !contains_ignore_case(lines[5], b"endloop") || !contains_ignore_case(lines[6], b"endfacet") {
        return None;
    }
    Some(([n[0] as f32, n[1] as f32, n[2] as f32], [a, b, c]))
}

fn parse_ascii_stl(data: &[u8]) -> MeshResult {
    let lines: Vec<&[u8]> = trimmed_lines(data).collect();
    let mut cursor = 0usize;
    let mut header = String::new();
    if let Some(first) = lines.first() {
        if starts_with_ignore_case(first, b"solid ") {
            header = String::from_utf8_lossy(&first[6..]).trim().to_string();
            cursor = 1;
        }
    }
    let mut welder = StlWelder::<Key64, FxMap<Key64, u32>>::with_triangles(lines.len() / 7);
    let mut count = 0usize;
    while cursor < lines.len() {
        let line = lines[cursor];
        if starts_with_ignore_case(line, b"facet normal") {
            if let Some((normal, corners)) = ascii_facet(&lines[cursor..]) {
                for corner in &corners {
                    let key = Key64([
                        weld_bits(corner[0]),
                        weld_bits(corner[1]),
                        weld_bits(corner[2]),
                    ]);
                    let xyz = [corner[0] as f32, corner[1] as f32, corner[2] as f32];
                    welder.push_corner(key, xyz, normal, [STL_GREY; 3]);
                }
                count += 1;
                cursor += 7;
            } else {
                cursor += 1;
            }
        } else {
            // `endsolid` closes one body; CAD exports often write several
            // `solid ... endsolid` blocks to one file, so keep reading.
            cursor += 1;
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

/// Parse an OFF mesh (OFF, COFF, NOFF, CNOFF; text or Geomview `BINARY`).
///
/// # Errors
/// Rejects a malformed header, counts, vertex row or face with the message the
/// viewer shows.
#[wasm_bindgen]
pub fn parse_off(data: &[u8]) -> Result<MeshResult, JsValue> {
    parse_off_native(data).map_err(|message| JsValue::from_str(&message))
}

/// What an OFF header declares.
struct OffHeader {
    variant: &'static str,
    has_colors: bool,
    has_normals: bool,
    vertex_count: usize,
    face_count: usize,
}

fn display_count(value: Option<i64>) -> String {
    value.map_or_else(|| "NaN".to_string(), |v| v.to_string())
}

/// The variant a text OFF's first data line names, and its counts when the
/// writer put them on that line too.
type OffFirstLine = (&'static str, bool, bool, Option<Vec<Option<i64>>>);

fn parse_off_first_line(line: &[u8]) -> Result<OffFirstLine, String> {
    let line = line.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(line);
    let first = String::from_utf8_lossy(line).to_uppercase();
    let first_tokens: Vec<&str> = first.split_whitespace().collect();
    // Some writers put the counts on the header line itself.
    if first_tokens.len() != 1 && first_tokens.len() < 4 {
        return Err(format!(
            "Invalid OFF file: expected OFF header, got \"{first}\""
        ));
    }
    let (variant, has_colors, has_normals) = match first_tokens.first().copied() {
        Some("OFF") => ("OFF", false, false),
        Some("COFF") => ("COFF", true, false),
        Some("NOFF") => ("NOFF", false, true),
        Some("CNOFF") => ("CNOFF", true, true),
        _ => {
            return Err(format!(
                "Invalid OFF file: expected OFF header, got \"{first}\""
            ))
        }
    };
    let counts = (first_tokens.len() >= 4).then(|| {
        first_tokens[1..4]
            .iter()
            .map(|t| parse_int_prefix(t.as_bytes()))
            .collect()
    });
    Ok((variant, has_colors, has_normals, counts))
}

fn parse_off_counts(line: &[u8]) -> Result<Vec<Option<i64>>, String> {
    let parts: Vec<&[u8]> = tokens(line).collect();
    if parts.len() < 3 {
        return Err("OFF file: invalid vertex/face/edge counts".into());
    }
    Ok(parts[..3].iter().map(|t| parse_int_prefix(t)).collect())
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
    Counts {
        variant: &'static str,
        has_colors: bool,
        has_normals: bool,
    },
    Body,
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
        let line = line.trim_ascii();
        if line.is_empty() {
            return Ok(());
        }
        let (content, comment) = match line.iter().position(|&b| b == b'#') {
            Some(at) => (line[..at].trim_ascii(), Some(&line[at + 1..])),
            None => (line, None),
        };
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
                let (variant, has_colors, has_normals, counts) = parse_off_first_line(content)?;
                match counts {
                    Some(counts) => self.begin_body(variant, has_colors, has_normals, &counts),
                    None => {
                        self.phase = OffPhase::Counts {
                            variant,
                            has_colors,
                            has_normals,
                        };
                        Ok(())
                    }
                }
            }
            OffPhase::Counts {
                variant,
                has_colors,
                has_normals,
            } => {
                let counts = parse_off_counts(content)?;
                self.begin_body(variant, has_colors, has_normals, &counts)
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

    fn begin_body(
        &mut self,
        variant: &'static str,
        has_colors: bool,
        has_normals: bool,
        counts: &[Option<i64>],
    ) -> Result<(), String> {
        let (Some(vertices), Some(faces)) = (counts[0], counts[1]) else {
            return Err(format!(
                "OFF file: invalid counts - vertices: {}, faces: {}",
                display_count(counts[0]),
                display_count(counts[1])
            ));
        };
        let header = OffHeader {
            variant,
            has_colors,
            has_normals,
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
        let (normal_at, color_at, needed) = match (header.has_normals, header.has_colors) {
            (true, false) => (Some(3), None, 6),
            (true, true) => (Some(3), Some(6), 9),
            (false, true) => (None, Some(3), 6),
            (false, false) => (None, None, 3),
        };
        // The first nine tokens (the most a row uses) and how many there are.
        let mut parts = [&[][..]; 9];
        let mut count = 0usize;
        for token in tokens(content) {
            if let Some(slot) = parts.get_mut(count) {
                *slot = token;
            }
            count += 1;
        }
        if count < 3 {
            return Err(format!(
                "OFF file: invalid vertex at line {} - expected at least 3 coordinates, got {count}",
                row + 1
            ));
        }
        self.mesh.positions.extend(float3(&parts, 0));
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
            header.variant,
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
fn off_binary_header(data: &[u8]) -> Option<(String, bool, bool, usize)> {
    let line_end = data.iter().take(64).position(|&b| b == b'\n')?;
    let first = String::from_utf8_lossy(&data[..line_end]).to_uppercase();
    let mut words = first.split_whitespace();
    let variant = words.next()?;
    if words.next() != Some("BINARY") || words.next().is_some() {
        return None;
    }
    let (has_colors, has_normals) = match variant {
        "OFF" => (false, false),
        "COFF" => (true, false),
        "NOFF" => (false, true),
        "CNOFF" | "NCOFF" => (true, true),
        _ => return None,
    };
    Some((variant.to_string(), has_colors, has_normals, line_end))
}

/// Geomview's binary OFF: an `[C][N]OFF BINARY` line, then big-endian i32
/// counts, f32 vertex rows (position, normal, RGBA colour as the variant
/// declares) and faces of `n, i0..in-1, colour count, colours...`. Returns
/// None for the text form.
fn parse_off_binary(data: &[u8]) -> Option<Result<MeshResult, String>> {
    let (variant, has_colors, has_normals, line_end) = off_binary_header(data)?;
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
        let floats_per_vertex =
            3 + if has_normals { 3 } else { 0 } + if has_colors { 4 } else { 0 };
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
            metadata: format!("{{\"variant\":\"{variant} BINARY\",\"comments\":[]}}"),
        };
        let float = |at: &mut usize| word(at).map(f32::from_be_bytes);
        for _ in 0..vertex_count {
            for _ in 0..3 {
                mesh.positions.push(float(&mut at)?);
            }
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
        assert_eq!(mesh.take_colors(), vec![STL_GREY; 12]);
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
    fn binary_stl_decodes_rgb565_attribute_colours() {
        let red = 0xf800_u16; // RGB565 pure red
        let data = binary_stl(&[([0.0; 3], [[0.0; 3], [1.0, 0.0, 0.0], [0.0, 1.0, 0.0]], red)]);
        let mut mesh = parse_stl(&data);
        assert!(mesh.metadata_json().contains("\"sourceHasColors\":true"));
        assert_eq!(&mesh.take_colors()[..3], &[248, 0, 0]);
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
        assert!(parse_off_native(b"OFF 3 1\n").is_err());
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

    #[test]
    fn huge_text_off_counts_do_not_reserve_memory() {
        let mesh = parse_off_native(b"OFF\n2000000000 0 0\n0 0 0\n").unwrap();
        assert_eq!(mesh.vertex_count(), 1);
    }
}
