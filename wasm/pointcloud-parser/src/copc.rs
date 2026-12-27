//! COPC (Cloud Optimized Point Cloud, <https://copc.io>): a LAZ 1.4 file whose
//! chunks are the nodes of an octree, each readable on its own.
//!
//! Every node holds points of its own; a node's children add the points
//! between them. A view is therefore complete once the visible nodes are read
//! down to the level whose spacing falls below a pixel, however large the file
//! is. [`CopcTree`] keeps the hierarchy read so far and chooses those nodes
//! ([`CopcTree::select`]); [`parse_copc_node`] decodes one of them.
//!
//! A child module of `lidar`, so a node goes through the same record decoder
//! (`LasPoints`) as every other LAS and LAZ file.

use super::{
    check_laszip_items, las_bytes_per_point, las_header_metadata, las_origin,
    validate_decoded_size, GpsOffset, LasBlock, LasFields, LasMetadata, LasPoints, LasRangeResult,
};
use laz::record::{LayeredPointRecordDecompressor, RecordDecompressor};
use serde::Serialize;
use std::cmp::Ordering;
use std::collections::{BinaryHeap, HashMap, HashSet};
use wasm_bindgen::prelude::*;

/// Where the COPC info VLR must be: directly after the LAS 1.4 header.
const INFO_VLR: usize = 375;
const INFO_BODY: usize = INFO_VLR + 54;
const INFO_LEN: usize = 160;
const ENTRY_LEN: usize = 32;
/// Child coordinates double per level and must stay within `i32`.
const MAX_LEVEL: i32 = 30;
/// Hierarchy entries kept at most: 48 bytes each, about 200 billion points in
/// nodes of the usual size.
const MAX_NODES: usize = 4_000_000;
/// The share of a selection spent on the whole scene, in view or not, so that
/// turning the camera never shows an empty region.
const OVERVIEW_SHARE: u64 = 20;

type Key = [i32; 4];

#[derive(Clone, Copy)]
struct Node {
    key: Key,
    offset: u64,
    size: u32,
    points: u32,
}

/// One of a node's eight children: bit 0 is the upper half in x, bit 1 in y,
/// bit 2 in z.
fn child_key([level, x, y, z]: Key, child: i32) -> Key {
    [
        level + 1,
        x * 2 + (child & 1),
        y * 2 + (child >> 1 & 1),
        z * 2 + (child >> 2 & 1),
    ]
}

fn f64_at(bytes: &[u8], at: usize) -> f64 {
    f64::from_le_bytes(bytes[at..at + 8].try_into().expect("eight bytes"))
}

fn u64_at(bytes: &[u8], at: usize) -> u64 {
    u64::from_le_bytes(bytes[at..at + 8].try_into().expect("eight bytes"))
}

fn i32_at(bytes: &[u8], at: usize) -> i32 {
    i32::from_le_bytes(bytes[at..at + 4].try_into().expect("four bytes"))
}

/// The LAS header from the bytes before the point data. The extended records
/// lie at the end of the file and are not provided, so the header must not
/// send the reader there.
fn head_header(mut head: Vec<u8>) -> Result<las::Header, String> {
    if head.len() < INFO_BODY + INFO_LEN {
        return Err("the COPC header is incomplete".into());
    }
    head[235..247].fill(0);
    let raw = las::raw::Header::read_from(head.as_slice()).map_err(|e| e.to_string())?;
    check_laszip_items(&head, &raw)?;
    las::Header::new(std::io::Cursor::new(head)).map_err(|e| e.to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CopcPlan {
    point_count: u64,
    /// Bytes `[0, head_end)` are what [`parse_copc_node`] needs as `head`.
    head_end: u64,
    source_origin: [f64; 3],
    /// The smallest GPS time, which every node subtracts.
    gps_offset: Option<f64>,
    root_page: [u64; 2],
    metadata: LasMetadata,
}

/// The octree of one COPC file, as far as its hierarchy pages have been read.
#[wasm_bindgen]
pub struct CopcTree {
    plan: CopcPlan,
    file_len: u64,
    /// The root cube's lower corner, relative to the source origin.
    corner: [f64; 3],
    size: f64,
    spacing: f64,
    nodes: Vec<Node>,
    by_key: HashMap<Key, u32>,
    /// Keys whose subtree lies in a page not read yet.
    unread: HashMap<Key, [u64; 2]>,
    pages: HashSet<u64>,
}

/// The nodes a view needs, coarse and near ones first.
#[wasm_bindgen]
pub struct CopcSelection {
    nodes: Vec<u32>,
    pages: Vec<f64>,
    limited: bool,
}

#[wasm_bindgen]
impl CopcSelection {
    pub fn take_nodes(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.nodes)
    }
    /// Hierarchy pages to read for this view, as (offset, size) pairs.
    pub fn take_pages(&mut self) -> Vec<f64> {
        std::mem::take(&mut self.pages)
    }
    /// Whether the point budget cut the selection short of the view's detail.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn limited(&self) -> bool {
        self.limited
    }
}

/// A key waiting to be selected, ordered by how coarse its points look.
struct Candidate {
    /// Pixels between neighbouring points of the parent as seen on screen:
    /// the gap this node would fill.
    gap: f64,
    key: Key,
}

impl PartialEq for Candidate {
    fn eq(&self, other: &Self) -> bool {
        self.cmp(other) == Ordering::Equal
    }
}
impl Eq for Candidate {}
impl PartialOrd for Candidate {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        Some(self.cmp(other))
    }
}
impl Ord for Candidate {
    fn cmp(&self, other: &Self) -> Ordering {
        self.gap
            .total_cmp(&other.gap)
            // Ties by key, so a view always selects the same nodes.
            .then_with(|| other.key.cmp(&self.key))
    }
}

/// What a selection is made for, in origin-relative coordinates.
struct View<'a> {
    eye: [f64; 3],
    /// Inward planes (nx, ny, nz, d).
    planes: &'a [f64],
    /// Pixels one unit covers at distance one.
    pixels: f64,
}

impl CopcTree {
    fn open(head: Vec<u8>, file_len: u64) -> Result<CopcTree, String> {
        let header_ok = head.len() >= INFO_BODY + INFO_LEN
            && head.starts_with(b"LASF")
            && head[24..26] == [1, 4]
            && head[INFO_VLR + 2..INFO_VLR + 7] == *b"copc\0"
            && head[INFO_VLR + 18..INFO_VLR + 20] == [1, 0];
        if !header_ok {
            return Err("not a COPC file".into());
        }
        let info = &head[INFO_BODY..INFO_BODY + INFO_LEN];
        let half = f64_at(info, 24);
        let spacing = f64_at(info, 32);
        let root_page = [u64_at(info, 40), u64_at(info, 48)];
        let gps = f64_at(info, 56);
        if !((0..3).all(|axis| f64_at(info, axis * 8).is_finite())
            && half.is_finite()
            && half > 0.0
            && spacing.is_finite()
            && spacing > 0.0)
        {
            return Err("corrupt COPC: the octree has no valid size".into());
        }
        let head_end = u64::from(u32::from_le_bytes(
            head[96..100].try_into().expect("four bytes"),
        ));
        let start = head.clone();
        let header = head_header(head)?;
        if !header.point_format().is_extended || !header.point_format().is_compressed {
            return Err("corrupt COPC: unexpected point format".into());
        }
        let origin = las_origin(&header);
        let (corner, size) = root_cube(&start, origin);
        let mut tree = CopcTree {
            corner,
            size,
            spacing,
            file_len,
            nodes: Vec::new(),
            by_key: HashMap::new(),
            unread: HashMap::new(),
            pages: HashSet::new(),
            plan: CopcPlan {
                point_count: header.number_of_points(),
                head_end,
                source_origin: origin,
                gps_offset: gps.is_finite().then_some(gps),
                root_page,
                metadata: las_header_metadata(&header, origin),
            },
        };
        tree.check_range(root_page[0], root_page[1])?;
        tree.unread.insert([0; 4], root_page);
        Ok(tree)
    }

    fn check_range(&self, offset: u64, size: u64) -> Result<(), String> {
        match offset.checked_add(size) {
            Some(end) if end <= self.file_len => Ok(()),
            _ => Err("corrupt COPC: the octree points past the end of the file".into()),
        }
    }

    fn read_page(&mut self, offset: u64, bytes: &[u8]) -> Result<(), String> {
        // Each page once: a page that names itself would otherwise loop.
        if !self.pages.insert(offset) {
            return Ok(());
        }
        self.unread.retain(|_, page| page[0] != offset);
        for entry in bytes.chunks_exact(ENTRY_LEN) {
            let key: Key = std::array::from_fn(|i| i32_at(entry, i * 4));
            let [level, x, y, z] = key;
            if !(0..=MAX_LEVEL).contains(&level)
                || [x, y, z].iter().any(|&v| v < 0 || v >= 1 << level)
            {
                return Err("corrupt COPC: impossible octree node".into());
            }
            let at = u64_at(entry, 16);
            let size = i32_at(entry, 24);
            let points = i32_at(entry, 28);
            let bytes = u32::try_from(size).unwrap_or(0);
            if points == -1 {
                self.check_range(at, u64::from(bytes))?;
                if !self.pages.contains(&at) && bytes > 0 {
                    self.unread.insert(key, [at, u64::from(bytes)]);
                }
                continue;
            }
            let points = u32::try_from(points)
                .map_err(|_| "corrupt COPC: negative point count".to_owned())?;
            self.check_range(at, u64::from(bytes))?;
            if self.nodes.len() >= MAX_NODES {
                return Err("the COPC octree has too many nodes".into());
            }
            #[allow(clippy::cast_possible_truncation)]
            let id = self.nodes.len() as u32;
            if let std::collections::hash_map::Entry::Vacant(slot) = self.by_key.entry(key) {
                slot.insert(id);
                self.nodes.push(Node {
                    key,
                    offset: at,
                    size: bytes,
                    points,
                });
            }
        }
        Ok(())
    }

    fn cube(&self, [level, x, y, z]: Key) -> ([f64; 3], f64) {
        let size = self.size / f64::from(1u32 << level);
        let at = [x, y, z];
        (
            std::array::from_fn(|axis| self.corner[axis] + f64::from(at[axis]) * size),
            size,
        )
    }

    fn in_view(&self, key: Key, view: &View) -> bool {
        let (low, size) = self.cube(key);
        view.planes.chunks_exact(4).all(|plane| {
            // The corner farthest along the plane's inward normal.
            let mut distance = plane[3];
            for axis in 0..3 {
                let corner = low[axis] + if plane[axis] > 0.0 { size } else { 0.0 };
                distance += plane[axis] * corner;
            }
            distance >= 0.0
        })
    }

    /// Pixels between neighbouring points of `key`'s level where the node is
    /// closest to the eye.
    fn gap(&self, key: Key, view: &View) -> f64 {
        let (low, size) = self.cube(key);
        let square: f64 = (0..3)
            .map(|axis| {
                let outside = (low[axis] - view.eye[axis])
                    .max(view.eye[axis] - low[axis] - size)
                    .max(0.0);
                outside * outside
            })
            .sum();
        let spacing = self.spacing / f64::from(1u32 << key[0]);
        spacing * view.pixels / square.sqrt().max(f64::MIN_POSITIVE)
    }

    /// The nodes this view needs down to `min_gap` pixels between points, at
    /// most `budget` points: first a coarse overview of the whole scene, then
    /// the visible nodes, the widest gaps first.
    fn choose(&self, view: &View, min_gap: f64, budget: u64) -> CopcSelection {
        let mut chosen = Vec::new();
        let mut taken = HashSet::new();
        let mut pages: Vec<[u64; 2]> = Vec::new();
        let mut total = 0u64;
        let mut limited = false;
        for overview in [true, false] {
            let limit = if overview {
                budget / OVERVIEW_SHARE
            } else {
                budget
            };
            let mut heap = BinaryHeap::from([Candidate {
                gap: f64::INFINITY,
                key: [0; 4],
            }]);
            while let Some(Candidate { key, .. }) = heap.pop() {
                if let Some(page) = self.unread.get(&key) {
                    if !overview {
                        pages.push(*page);
                    }
                    continue;
                }
                let Some(&id) = self.by_key.get(&key) else {
                    continue;
                };
                let node = self.nodes[id as usize];
                if !taken.contains(&id) && node.points > 0 {
                    let points = u64::from(node.points);
                    // The root is shown whatever the budget: never nothing.
                    if total + points > limit && !chosen.is_empty() {
                        limited |= !overview;
                        break;
                    }
                    total += points;
                    taken.insert(id);
                    chosen.push(id);
                }
                // Children fill the gaps between this node's points.
                let gap = if overview {
                    // Level by level.
                    f64::from(-key[0])
                } else {
                    self.gap(key, view)
                };
                if key[0] >= MAX_LEVEL || (!overview && gap <= min_gap) {
                    continue;
                }
                for child in 0..8 {
                    let key = child_key(key, child);
                    if (self.by_key.contains_key(&key) || self.unread.contains_key(&key))
                        && (overview || self.in_view(key, view))
                    {
                        heap.push(Candidate { gap, key });
                    }
                }
            }
        }
        // Offsets lie far below 2^53, so they are exact as floats.
        #[allow(clippy::cast_precision_loss)]
        CopcSelection {
            nodes: chosen,
            pages: pages.iter().flatten().map(|&v| v as f64).collect(),
            limited,
        }
    }
}

#[wasm_bindgen]
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
impl CopcTree {
    /// Open a file from its first bytes, up to the point data.
    ///
    /// # Errors
    /// Fails when the file is not COPC, or its header is damaged.
    #[wasm_bindgen(constructor)]
    pub fn new(head: Vec<u8>, file_len: f64) -> Result<CopcTree, JsValue> {
        CopcTree::open(head, file_len as u64).map_err(|e| JsValue::from_str(&e))
    }

    /// What the reader needs to know about the file, as JSON (`CopcPlan`).
    ///
    /// # Errors
    /// Never in practice; the plan is plain data.
    pub fn plan_json(&self) -> Result<String, JsValue> {
        serde_json::to_string(&self.plan).map_err(|e| JsValue::from_str(&e.to_string()))
    }

    /// Add one hierarchy page, read from `offset`.
    ///
    /// # Errors
    /// Fails on entries no octree could hold.
    pub fn add_page(&mut self, offset: f64, bytes: &[u8]) -> Result<(), JsValue> {
        self.read_page(offset as u64, bytes)
            .map_err(|e| JsValue::from_str(&e))
    }

    /// Byte offset, byte size and point count of each of the `nodes`.
    #[must_use]
    #[allow(clippy::cast_precision_loss)]
    pub fn node_ranges(&self, nodes: &[u32]) -> Vec<f64> {
        nodes
            .iter()
            .filter_map(|&id| self.nodes.get(id as usize))
            .flat_map(|node| {
                [
                    node.offset as f64,
                    f64::from(node.size),
                    f64::from(node.points),
                ]
            })
            .collect()
    }

    /// Points of the root lie this far apart; each level halves it.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn spacing(&self) -> f64 {
        self.spacing
    }

    /// Lower corner and size of each node's cube, four numbers each.
    #[must_use]
    pub fn node_cubes(&self, nodes: &[u32]) -> Vec<f64> {
        nodes
            .iter()
            .flat_map(|&id| {
                let ([x, y, z], size) = self.cube(self.nodes[id as usize].key);
                [x, y, z, size]
            })
            .collect()
    }

    /// For each of the loaded `nodes` its level, then its eight children: the
    /// child's place in `nodes`, -1 when the file has nothing there, or -2 when
    /// it has points that are not loaded.
    #[must_use]
    #[allow(clippy::cast_possible_wrap)]
    pub fn node_children(&self, nodes: &[u32]) -> Vec<i32> {
        let places: HashMap<u32, i32> = nodes.iter().copied().zip(0..).collect();
        let mut result = Vec::with_capacity(nodes.len() * 9);
        for &id in nodes {
            let parent = self.nodes[id as usize].key;
            result.push(parent[0]);
            for child in 0..8 {
                let key = child_key(parent, child);
                result.push(if self.unread.contains_key(&key) {
                    -2
                } else {
                    match self.by_key.get(&key) {
                        Some(id) if self.nodes[*id as usize].points > 0 => {
                            places.get(id).copied().unwrap_or(-2)
                        }
                        _ => -1,
                    }
                });
            }
        }
        result
    }

    /// The nodes to show from `eye` through the frustum `planes` (six inward
    /// planes, four numbers each), both relative to the source origin.
    /// `pixels` is how many pixels one unit covers at distance one; detail is
    /// refined until points lie `min_gap` pixels apart or `budget` is reached.
    #[must_use]
    pub fn select(
        &self,
        eye: &[f64],
        planes: &[f64],
        pixels: f64,
        min_gap: f64,
        budget: f64,
    ) -> CopcSelection {
        let view = View {
            eye: std::array::from_fn(|axis| eye.get(axis).copied().unwrap_or(0.0)),
            planes,
            pixels,
        };
        self.choose(&view, min_gap, budget as u64)
    }
}

/// How many separately sized layers one compressed chunk has per item type.
fn layer_count(items: &[laz::LazItem]) -> usize {
    use laz::LazItemType;
    items
        .iter()
        .map(|item| match item.item_type() {
            LazItemType::Point14 => 9,
            LazItemType::RGBNIR14 => 2,
            LazItemType::Byte14(count) => usize::from(count),
            _ => 1,
        })
        .sum()
}

/// The decompressor reserves each layer at the size the chunk declares, so a
/// corrupt size would ask for gigabytes and abort the WebAssembly instance.
fn check_layers(body: &[u8], record_len: usize, items: &[laz::LazItem]) -> Result<(), String> {
    let sizes = body
        .get(record_len + 4..record_len + 4 + layer_count(items) * 4)
        .ok_or("corrupt COPC: a node ends early")?;
    let declared: u64 = sizes
        .chunks_exact(4)
        .map(|size| u64::from(u32::from_le_bytes(size.try_into().expect("four bytes"))))
        .sum();
    if declared > body.len() as u64 {
        return Err("corrupt COPC: a node declares more data than it holds".into());
    }
    Ok(())
}

/// The root cube's lower corner, relative to `origin`, and its size.
fn root_cube(head: &[u8], origin: [f64; 3]) -> ([f64; 3], f64) {
    let half = f64_at(head, INFO_BODY + 24);
    (
        std::array::from_fn(|axis| f64_at(head, INFO_BODY + axis * 8) - half - origin[axis]),
        half * 2.0,
    )
}

/// The records in Morton order of the octree's cells, x varying fastest. The
/// points of a node that lie in one of its descendants are then one run,
/// which is how the viewer finds those whose finer neighbours are not loaded.
/// Runs of points also lie close together, which helps culling and picking.
fn in_octree_order(
    records: &[u8],
    record_len: usize,
    transforms: &las::Vector<las::Transform>,
    origin: [f64; 3],
    (corner, size): ([f64; 3], f64),
) -> Vec<u8> {
    /// Cells per axis: 21 bits, so three axes fill 63.
    const BITS: u32 = 21;
    let cells = f64::from(1u32 << BITS);
    let transforms = [&transforms.x, &transforms.y, &transforms.z];
    // Every third bit, by the usual shift-and-mask steps.
    let spread = |cell: u64| {
        let mut v = cell;
        v = (v | v << 32) & 0x001f_0000_0000_ffff;
        v = (v | v << 16) & 0x001f_0000_ff00_00ff;
        v = (v | v << 8) & 0x100f_00f0_0f00_f00f;
        v = (v | v << 4) & 0x10c3_0c30_c30c_30c3;
        (v | v << 2) & 0x1249_2492_4924_9249
    };
    let mut order: Vec<(u64, usize)> = records
        .chunks_exact(record_len)
        .enumerate()
        .map(|(at, record)| {
            let mut code = 0;
            for axis in 0..3 {
                let place = transforms[axis].direct(i32_at(record, axis * 4)) - origin[axis];
                // As the viewer sees it: in single precision.
                #[allow(clippy::cast_possible_truncation)]
                let place = f64::from(place as f32);
                #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
                let cell = ((place - corner[axis]) / size * cells).clamp(0.0, cells - 1.0) as u64;
                code |= spread(cell) << axis;
            }
            (code, at)
        })
        .collect();
    order.sort_unstable();
    order
        .iter()
        .flat_map(|&(_, at)| &records[at * record_len..(at + 1) * record_len])
        .copied()
        .collect()
}

fn parse_node(
    head: Vec<u8>,
    body: &[u8],
    points: u32,
    gps_offset: Option<f64>,
) -> Result<LasPoints, String> {
    let info = head.clone();
    let header = head_header(head)?;
    let count = validate_decoded_size(u64::from(points), las_bytes_per_point(&header))?;
    let vlr = header.laz_vlr().map_err(|e| e.to_string())?;
    let mut block = las::PointDataBuilder::new().for_header(&header).build();
    let record_len = block.record_len();
    check_layers(body, record_len, vlr.items())?;
    let mut decompressor = LayeredPointRecordDecompressor::new(std::io::Cursor::new(body));
    decompressor
        .set_fields_from(vlr.items())
        .map_err(|e| e.to_string())?;
    if decompressor.record_size() != record_len {
        return Err("corrupt COPC: the node's points do not match the header".into());
    }
    for record in block.resize_for(count).chunks_exact_mut(record_len) {
        decompressor
            .decompress_next(record)
            .map_err(|e| e.to_string())?;
    }
    let origin = las_origin(&header);
    let sorted = in_octree_order(
        block.raw_bytes(),
        record_len,
        header.transforms(),
        origin,
        root_cube(&info, origin),
    );
    let mut result = LasPoints::new(
        &header,
        origin,
        GpsOffset::Fixed(gps_offset),
        count,
        LasFields::ALL,
    );
    result.push_records(&LasBlock {
        records: &sorted,
        ..LasBlock::from(&block)
    })?;
    Ok(result)
}

/// Decode one octree node. `head` is the file up to its point data, `body` the
/// node's bytes, `gps_offset` the plan's (NaN when it has none).
///
/// # Errors
/// Fails on corrupt data.
#[wasm_bindgen]
pub fn parse_copc_node(
    head: Vec<u8>,
    body: &[u8],
    points: u32,
    gps_offset: f64,
) -> Result<LasRangeResult, JsValue> {
    let gps = gps_offset.is_finite().then_some(gps_offset);
    parse_node(head, body, points, gps)
        .map(|points| LasRangeResult { points })
        .map_err(|e| JsValue::from_str(&e))
}

#[cfg(test)]
#[path = "copc_tests.rs"]
mod tests;
