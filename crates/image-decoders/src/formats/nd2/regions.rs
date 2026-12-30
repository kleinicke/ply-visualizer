//! Regions of interest and binary layers that NIS-Elements stores beside the
//! images: `CustomData|RoiMetadata_v1!` describes the shapes,
//! `CustomDataVar|BinaryMetadata_v1!` lists the binary layers and
//! `CustomDataSeq|<layer tag>|<frame>!` holds a layer's objects in one frame.
//!
//! They are read only when asked for, so opening a file costs nothing extra.
//!
//! Centres and sizes are fractions of half the image, measured from its centre
//! with y pointing down. Two things are not settled by any description found:
//! whether an outline's points count from the shape's centre or the image's
//! (`outline` decides by where they lie), and the unit of a rotation.

use super::{
    chunk_payload, chunk_want, metadata_tree, optional_payload, u32_le, unwrap_root, Chunk, Lv,
    MAX_INFLATED_METADATA,
};
use crate::formats::compression::inflate_zlib_upto;
use crate::formats::json_value::{push_opt, JsonValue};
use crate::formats::scientific_common::{is_need_range, SparseFile};
use crate::DecodeError;
use std::collections::HashMap;

const ROI_CHUNK: &str = "CustomData|RoiMetadata_v1!";
const LAYER_CHUNK: &str = "CustomDataVar|BinaryMetadata_v1!";
/// Bound on the list sizes a file states, far above any real annotation.
const MAX_ITEMS: usize = 100_000;

/// Whether the file may hold regions; an empty list has the same chunks.
pub(super) fn present(chunks: &HashMap<String, Chunk>) -> bool {
    chunks.contains_key(ROI_CHUNK) || chunks.contains_key(LAYER_CHUNK)
}

/// The frame whose regions are wanted.
pub(super) struct Shown {
    pub width: usize,
    pub height: usize,
    /// Sequence index of the frame.
    pub frame: usize,
    /// Its stage position.
    pub position: usize,
    pub time_ms: f64,
}

/// `{ rois, skippedRois, layers }` of one frame, in pixels of the image.
pub(super) fn read(
    file: &SparseFile<'_>,
    chunks: &HashMap<String, Chunk>,
    shown: &Shown,
) -> Result<JsonValue, DecodeError> {
    let tree = optional_payload(file, chunks.get(ROI_CHUNK))?.map(metadata_tree);
    let (rois, skipped) = tree
        .as_ref()
        .map(|tree| shapes(unwrap_root(tree, "RoiMetadata_v1"), shown))
        .unwrap_or_default();
    let mut layers = Vec::new();
    if let Some(payload) = optional_payload(file, chunks.get(LAYER_CHUNK))? {
        let tree = metadata_tree(payload);
        if let Lv::Map(items) = unwrap_root(&tree, "BinaryMetadata_v1") {
            for (_, item) in items {
                if let Some(layer) = binary_layer(file, chunks, item, shown)? {
                    layers.push(layer);
                }
            }
        }
    }
    Ok(JsonValue::Obj(vec![
        ("rois".to_string(), JsonValue::Arr(rois)),
        ("skippedRois".to_string(), JsonValue::Num(skipped as f64)),
        ("layers".to_string(), JsonValue::Arr(layers)),
    ]))
}

/// A field by its name without Nikon's type prefix: `CenterX` is `m_dCenterX`.
fn field<'a>(node: &'a Lv, name: &str) -> Option<&'a Lv> {
    let Lv::Map(fields) = node else { return None };
    let prefix = |c: char| c == '_' || c.is_ascii_lowercase();
    fields
        .iter()
        .find(|(key, _)| key.trim_start_matches(prefix) == name)
        .map(|(_, value)| value)
}

fn number(node: &Lv, name: &str) -> Option<f64> {
    field(node, name)
        .and_then(Lv::as_f64)
        .filter(|value| value.is_finite())
}

fn text(node: &Lv, name: &str) -> Option<String> {
    field(node, name)
        .and_then(Lv::as_str)
        .filter(|text| !text.is_empty())
        .map(str::to_string)
}

/// The items of a list stored as `<name>_Size`, `<name>_0`, `<name>_1`, ...
fn list<'a>(node: &'a Lv, name: &str) -> Vec<&'a Lv> {
    let size = number(node, &format!("{name}_Size")).unwrap_or(0.0) as usize;
    (0..size.min(MAX_ITEMS))
        .map_while(|index| field(node, &format!("{name}_{index}")))
        .collect()
}

/// `0x00BBGGRR` as a CSS colour.
fn css_color(node: &Lv) -> Option<JsonValue> {
    let [red, green, blue, ..] = (number(node, "Color")? as i64).to_le_bytes();
    Some(JsonValue::Str(format!("#{red:02x}{green:02x}{blue:02x}")))
}

/// The shapes of the shown position, and how many have no counterpart here.
fn shapes(root: &Lv, shown: &Shown) -> (Vec<JsonValue>, usize) {
    let mut stored = list(root, "Global");
    if let Some(own) = list(root, "2PerMPoint").get(shown.position) {
        let size = number(own, "Size").unwrap_or(0.0) as usize;
        stored.extend((0..size.min(MAX_ITEMS)).map_while(|index| field(own, &index.to_string())));
    }
    let mut skipped = 0;
    let shapes = stored
        .into_iter()
        .filter_map(|roi| {
            let state = state_at(roi, shown.time_ms)?;
            let shape = shape(roi, state, shown);
            skipped += usize::from(shape.is_none());
            shape
        })
        .collect();
    (shapes, skipped)
}

/// A shape can move during a recording: its last stored state at `time_ms`,
/// unless it is switched off by then.
fn state_at(roi: &Lv, time_ms: f64) -> Option<&Lv> {
    let states = list(roi, "AnimParams");
    let reached = |state: &&&Lv| number(state, "TimeMs").unwrap_or(0.0) <= time_ms;
    let state = states
        .iter()
        .rev()
        .find(reached)
        .or_else(|| states.first())?;
    (number(state, "Enabled") != Some(0.0)).then_some(*state)
}

fn shape(roi: &Lv, state: &Lv, shown: &Shown) -> Option<JsonValue> {
    let info = field(roi, "Info")?;
    let half = (shown.width as f64 / 2.0, shown.height as f64 / 2.0);
    let centre = (
        number(state, "CenterX").unwrap_or(0.0),
        number(state, "CenterY").unwrap_or(0.0),
    );
    let rotation = number(state, "RotationZ").unwrap_or(0.0);
    let kind = number(info, "ShapeType")? as i64;
    let mut unconfirmed = false;
    let mut fields = Vec::new();
    let mut put = |name: &str, value: JsonValue| fields.push((name.to_string(), value));
    match kind {
        // Rectangle, ellipse, circle, square.
        3 | 4 | 9 | 10 => {
            let size = field(state, "BoxShape")?;
            let width = number(size, "SizeX")?.abs() * half.0;
            let height = number(size, "SizeY")?.abs() * half.1;
            if width <= 0.0 || height <= 0.0 {
                return None;
            }
            let round = matches!(kind, 4 | 9);
            put(
                "kind",
                JsonValue::Str(if round { "ellipse" } else { "rect" }.to_string()),
            );
            put("x", JsonValue::Num((centre.0 + 1.0) * half.0 - width / 2.0));
            put(
                "y",
                JsonValue::Num((centre.1 + 1.0) * half.1 - height / 2.0),
            );
            put("width", JsonValue::Num(width));
            put("height", JsonValue::Num(height));
            if rotation != 0.0 && kind != 9 {
                // More than a full turn can only be degrees.
                let degrees = rotation.abs() > std::f64::consts::TAU;
                let angle = if degrees {
                    rotation.to_radians()
                } else {
                    rotation
                };
                put("angle", JsonValue::Num(angle));
                unconfirmed = true;
            }
        }
        2 => {
            put("kind", JsonValue::Str("point".to_string()));
            put(
                "points",
                JsonValue::Arr(vec![
                    JsonValue::Num((centre.0 + 1.0) * half.0),
                    JsonValue::Num((centre.1 + 1.0) * half.1),
                ]),
            );
        }
        // Polygon, line, polyline.
        5 | 7 | 8 => {
            let points = outline(field(state, "ExtrudedShape")?, centre);
            if points.len() < if kind == 5 { 3 } else { 2 } {
                return None;
            }
            let name = match kind {
                5 => "polygon",
                _ if points.len() == 2 => "line",
                _ => "polyline",
            };
            put("kind", JsonValue::Str(name.to_string()));
            let pixels = points
                .iter()
                .flat_map(|(x, y)| [(x + 1.0) * half.0, (y + 1.0) * half.1]);
            put(
                "points",
                JsonValue::Arr(pixels.map(JsonValue::Num).collect()),
            );
            unconfirmed = true;
        }
        _ => return None,
    }
    push_opt(&mut fields, "name", text(info, "Label").map(JsonValue::Str));
    push_opt(&mut fields, "color", css_color(info));
    push_opt(
        &mut fields,
        "unconfirmed",
        unconfirmed.then_some(JsonValue::Bool(true)),
    );
    Some(JsonValue::Obj(fields))
}

/// An outline's points from the image's centre. They count from the shape's
/// centre when they lie around zero, and from the image's when they lie around
/// the shape's centre.
fn outline(shape: &Lv, centre: (f64, f64)) -> Vec<(f64, f64)> {
    let mut points: Vec<(f64, f64)> = list(shape, "BasePoints")
        .into_iter()
        .filter_map(|point| match point {
            Lv::Map(fields) => match fields.as_slice() {
                [(_, x), (_, y), ..] => Some((x.as_f64()?, y.as_f64()?)),
                _ => None,
            },
            _ => None,
        })
        .filter(|(x, y)| x.is_finite() && y.is_finite())
        .collect();
    let middle = |values: &dyn Fn(&(f64, f64)) -> f64| {
        let low = points.iter().map(values).fold(f64::INFINITY, f64::min);
        let high = points.iter().map(values).fold(f64::NEG_INFINITY, f64::max);
        (low + high) / 2.0
    };
    let (x, y) = (middle(&|point| point.0), middle(&|point| point.1));
    if x.hypot(y) <= (x - centre.0).hypot(y - centre.1) {
        for point in &mut points {
            point.0 += centre.0;
            point.1 += centre.1;
        }
    }
    points
}

fn binary_layer(
    file: &SparseFile<'_>,
    chunks: &HashMap<String, Chunk>,
    item: &Lv,
    shown: &Shown,
) -> Result<Option<JsonValue>, DecodeError> {
    let Some(tag) = text(item, "FileTag") else {
        return Ok(None);
    };
    let mut objects = Vec::new();
    let mut problem = None;
    if let Some(chunk) = chunks.get(&format!("CustomDataSeq|{tag}|{}!", shown.frame)) {
        match chunk_payload(file, chunk.offset, chunk_want(chunk)) {
            Ok(payload) => match layer_objects(payload, shown.width, shown.height) {
                Ok(found) => objects = found,
                Err(error) => problem = Some(error.to_string()),
            },
            Err(error) if is_need_range(&error) => return Err(error),
            // Lost with the end of the file: the layer is empty here.
            Err(_) => {}
        }
    }
    let mut fields = vec![
        (
            "name".to_string(),
            JsonValue::Str(text(item, "Name").unwrap_or_else(|| "Binary".to_string())),
        ),
        ("objects".to_string(), JsonValue::Arr(objects)),
    ];
    push_opt(&mut fields, "color", css_color(item));
    push_opt(&mut fields, "error", problem.map(JsonValue::Str));
    Ok(Some(JsonValue::Obj(fields)))
}

/// The objects of a layer in one frame: four bytes, then a zlib stream of
/// `u32`s. Seven of them head the layer (version, columns, rows, objects, ...),
/// nine each object (its number first, its row count seventh); a row is its
/// index and run count, a run its first column and length.
///
/// An object becomes its bounding box and alternating counts of pixels outside
/// and inside it, row by row, as the ROI files of the viewer store a mask.
fn layer_objects(
    payload: &[u8],
    width: usize,
    height: usize,
) -> Result<Vec<JsonValue>, DecodeError> {
    let Some(stream) = payload.get(4..).filter(|stream| !stream.is_empty()) else {
        return Ok(Vec::new());
    };
    let bytes = inflate_zlib_upto(stream, MAX_INFLATED_METADATA, "ND2 binary layer")?;
    let mut at = 0;
    let mut next = || {
        let value = u32_le(&bytes, at)? as usize;
        at += 4;
        Ok::<usize, DecodeError>(value)
    };
    let header = [
        next()?,
        next()?,
        next()?,
        next()?,
        next()?,
        next()?,
        next()?,
    ];
    let [version, columns, rows, count, ..] = header;
    if version != 3 || (columns, rows) != (width, height) {
        return Err(DecodeError::new(format!(
            "ND2 binary layer of version {version} and {columns}x{rows} pixels is not supported"
        )));
    }
    let mut objects = Vec::new();
    for _ in 0..count {
        let mut head = [0usize; 9];
        for value in &mut head {
            *value = next()?;
        }
        // First and last pixel + 1 of each run, counted over the whole image.
        let mut runs: Vec<(usize, usize)> = Vec::new();
        for _ in 0..head[6] {
            let (row, run_count) = (next()?, next()?);
            for _ in 0..run_count {
                let (column, length) = (next()?, next()?);
                let end = column.saturating_add(length).min(width);
                if row < height && column < end {
                    runs.push((row * width + column, row * width + end));
                }
            }
        }
        if let Some(object) = object_mask(head[0], runs, width) {
            objects.push(object);
        }
    }
    Ok(objects)
}

fn object_mask(id: usize, mut runs: Vec<(usize, usize)>, width: usize) -> Option<JsonValue> {
    runs.sort_unstable();
    let top = runs.first()?.0 / width;
    let bottom = runs.last()?.0 / width;
    let left = runs.iter().map(|run| run.0 % width).min()?;
    let right = runs.iter().map(|run| (run.1 - 1) % width + 1).max()?;
    let box_width = right - left;
    let mut counts = Vec::new();
    // Where the last written run ended, counted within the box.
    let mut done = 0;
    for (start, end) in runs {
        let row = (start / width - top) * box_width;
        let from = (row + start % width - left).max(done);
        let to = row + (end - 1) % width + 1 - left;
        if to <= from {
            continue;
        }
        if from == done && !counts.is_empty() {
            *counts.last_mut()? += to - from;
        } else {
            counts.extend([from - done, to - from]);
        }
        done = to;
    }
    let number = |value: usize| JsonValue::Num(value as f64);
    Some(JsonValue::Obj(vec![
        ("id".to_string(), number(id)),
        ("x".to_string(), number(left)),
        ("y".to_string(), number(top)),
        ("width".to_string(), number(box_width)),
        ("height".to_string(), number(bottom - top + 1)),
        (
            "runs".to_string(),
            JsonValue::Arr(counts.into_iter().map(number).collect()),
        ),
    ]))
}
