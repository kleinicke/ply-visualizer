//! What the frames of an enhanced multi-frame DICOM file are: a slice of a
//! stack, a repetition of it, a segment. The file stores them in any order
//! and describes each one in its Per-Frame Functional Groups.

use super::dicom_items::{items, ItemFields, Nested};
use super::json_value::JsonValue;
use std::collections::{HashMap, HashSet};

/// Cosine distance below which two directions are the same, about 0.1°.
const SAME_DIRECTION: f64 = 0.0018;

#[derive(Default)]
struct Frame {
    segment: Option<u16>,
    stack: Option<String>,
    /// Index into the distinct orientations of the file.
    orientation: usize,
    /// Distance along the slice normal, in micrometres.
    position: Option<i64>,
    /// Values of `REPEATS`.
    repeats: [Option<f64>; 4],
}

/// What can tell frames at one place apart, in the order it is tried, and
/// whether the value itself names the step.
const REPEATS: [(&str, bool); 4] = [
    ("Time", false),
    ("Trigger delay (ms)", true),
    ("b-value", true),
    ("Echo time (ms)", true),
];

/// Where the sequences of the file are.
pub(super) struct FrameSequences {
    pub shared: Option<Nested>,
    pub frames: Nested,
    pub segments: Option<Nested>,
}

pub(super) fn numbers<const N: usize>(text: Option<String>) -> Option<[f64; N]> {
    let values: Vec<f64> = text?
        .split('\\')
        .map(|v| v.trim().parse().ok())
        .collect::<Option<_>>()?;
    let values: [f64; N] = values.try_into().ok()?;
    values.iter().all(|v| v.is_finite()).then_some(values)
}

/// A label as UTF-8 when it is, which the usual ASCII is too.
fn label(item: &ItemFields, tag: u32) -> Option<String> {
    let bytes = item.bytes(tag)?;
    match std::str::from_utf8(bytes) {
        Ok(text) => {
            let text = text.trim_matches(|c: char| c == '\0' || c.is_whitespace());
            (!text.is_empty()).then(|| text.to_string())
        }
        Err(_) => item.text(tag),
    }
}

/// The names of the segments, by number.
pub(super) fn segment_names(data: &[u8], sequence: Nested, little: bool) -> HashMap<u16, String> {
    items(data, sequence, little)
        .filter_map(|item| {
            let item = ItemFields::read(data, item, little);
            Some((item.uint16(0x0062_0004)?, label(&item, 0x0062_0005)?))
        })
        .collect()
}

fn read_frames(data: &[u8], sequences: &FrameSequences, little: bool, count: usize) -> Vec<Frame> {
    let shared = sequences
        .shared
        .and_then(|sequence| items(data, sequence, little).next())
        .map(|item| ItemFields::read(data, item, little));
    let shared_orientation = shared.as_ref().and_then(|groups| orientation(groups));
    let mut orientations: Vec<[f64; 6]> = Vec::new();
    items(data, sequences.frames, little)
        .take(count)
        .map(|item| {
            let groups = ItemFields::read(data, item, little);
            let mut frame = Frame {
                segment: groups
                    .first_item(0x0062_000a)
                    .and_then(|item| item.uint16(0x0062_000b)),
                ..Frame::default()
            };
            if let Some(content) = groups.first_item(0x0020_9111) {
                frame.stack = content.text(0x0020_9056);
                frame.repeats[0] = content.uint32(0x0020_9128).map(f64::from);
            }
            let double = |sequence: u32, tag: u32| groups.first_item(sequence)?.double(tag);
            frame.repeats[1] = double(0x0018_9118, 0x0020_9153);
            frame.repeats[2] = double(0x0018_9117, 0x0018_9087);
            frame.repeats[3] = double(0x0018_9114, 0x0018_9082);
            if let Some(direction) = orientation(&groups).or(shared_orientation) {
                let same = |a: &[f64], b: &[f64]| {
                    let squares = a.iter().zip(b).map(|(a, b)| (a - b).powi(2));
                    squares.sum::<f64>().sqrt() < SAME_DIRECTION
                };
                let known = orientations.iter().position(|other| {
                    same(&other[..3], &direction[..3]) && same(&other[3..], &direction[3..])
                });
                frame.orientation = known.unwrap_or_else(|| {
                    orientations.push(direction);
                    orientations.len() - 1
                });
                // The first frame's direction, so rounding of the others
                // does not shift their positions.
                let [rx, ry, rz, cx, cy, cz] = orientations[frame.orientation];
                let normal = [ry * cz - rz * cy, rz * cx - rx * cz, rx * cy - ry * cx];
                frame.position = groups
                    .first_item(0x0020_9113)
                    .and_then(|item| numbers::<3>(item.text(0x0020_0032)))
                    .map(|p| p.iter().zip(&normal).map(|(p, n)| p * n).sum::<f64>())
                    .map(|distance| (distance * 1000.0).round() as i64);
            }
            frame
        })
        .collect()
}

/// The directions of a frame's rows and columns.
pub(super) fn orientation(groups: &ItemFields) -> Option<[f64; 6]> {
    numbers(groups.first_item(0x0020_9116)?.text(0x0020_0037))
}

/// Ranks of `values` among the distinct ones, and how many there are.
fn ranks(values: &[i64]) -> (Vec<usize>, usize) {
    let mut distinct = values.to_vec();
    distinct.sort_unstable();
    distinct.dedup();
    let rank = |v: &i64| distinct.binary_search(v).unwrap_or(0);
    (values.iter().map(rank).collect(), distinct.len())
}

/// One frame's entry in the layout: its group, slice and repetition.
#[allow(clippy::cast_precision_loss)] // frame counts are 32-bit
pub(super) fn frame_position(group: usize, slice: usize, repeat: usize) -> JsonValue {
    JsonValue::Arr(
        [group, slice, repeat]
            .map(|n| JsonValue::Num(n as f64))
            .to_vec(),
    )
}

/// The frames of a file grouped into named stacks, each with a slice and a
/// repetition: `{"groups": [name], "frames": [[group, slice, repeat]],
/// "repeat": axis name, "repeatValues": [text]}`, one entry per stored
/// frame. None when the file does not say, or when the stored order already
/// is one plain stack.
pub(super) fn frame_layout(
    data: &[u8],
    sequences: &FrameSequences,
    little: bool,
    count: usize,
) -> Option<JsonValue> {
    let frames = read_frames(data, sequences, little, count);
    if count < 2 || frames.len() != count {
        return None;
    }

    // Groups, in the order their first frame is stored.
    let mut groups: Vec<Vec<usize>> = Vec::new();
    let mut known = HashMap::new();
    for (index, frame) in frames.iter().enumerate() {
        let key = (frame.segment, frame.stack.as_deref(), frame.orientation);
        let group = *known.entry(key).or_insert_with(|| {
            groups.push(Vec::new());
            groups.len() - 1
        });
        groups[group].push(index);
    }
    // Segments are numbered on purpose, so list them by number.
    groups.sort_by_key(|members| frames[members[0]].segment);

    let mut cells = vec![[0usize; 3]; count];
    let mut places: Vec<Vec<usize>> = Vec::new();
    for (group, members) in groups.iter().enumerate() {
        let positions: Option<Vec<i64>> = members.iter().map(|&i| frames[i].position).collect();
        let (slices, size) = match positions {
            Some(positions) => ranks(&positions),
            // Without positions the stored order is all there is.
            None => ((0..members.len()).collect(), members.len()),
        };
        let mut cell = vec![Vec::new(); size];
        for (&index, slice) in members.iter().zip(slices) {
            cells[index] = [group, slice, 0];
            cell[slice].push(index);
        }
        places.append(&mut cell);
    }

    let repeats = places.iter().map(Vec::len).max().unwrap_or(1);
    let mut axis = ("Repetition", None);
    if repeats > 1 {
        // The first attribute that differs between all frames of each place.
        let bits = |index: usize, a: usize| frames[index].repeats[a].map(f64::to_bits);
        let attribute = (0..REPEATS.len()).find(|&a| {
            places.iter().all(|place| {
                let values: Option<HashSet<u64>> = place.iter().map(|&i| bits(i, a)).collect();
                values.is_some_and(|values| values.len() == place.len())
            })
        });
        for place in &mut places {
            if let Some(a) = attribute {
                let value = |i: usize| frames[i].repeats[a].unwrap_or(0.0);
                place.sort_by(|&x, &y| value(x).total_cmp(&value(y)));
            }
            for (repeat, &index) in place.iter().enumerate() {
                cells[index][2] = repeat;
            }
        }
        if let Some(a) = attribute {
            let (name, named) = REPEATS[a];
            // The values name the steps when they are the same everywhere.
            let values = |place: &Vec<usize>| -> Vec<u64> {
                place.iter().filter_map(|&i| bits(i, a)).collect()
            };
            let first = values(&places[0]);
            let same = named && places.iter().all(|place| values(place) == first);
            axis = (name, same.then_some(first));
        }
    }

    let plain = |(index, cell): (usize, &[usize; 3])| *cell == [0, index, 0];
    if groups.len() == 1 && cells.iter().enumerate().all(plain) {
        return None;
    }

    let segments = sequences
        .segments
        .map(|sequence| segment_names(data, sequence, little))
        .unwrap_or_default();
    let names = group_names(&frames, &groups, &segments);
    let text = |s: String| JsonValue::Str(s);
    let mut fields = vec![
        (
            "groups".to_string(),
            JsonValue::Arr(names.into_iter().map(text).collect()),
        ),
        (
            "frames".to_string(),
            JsonValue::Arr(
                cells
                    .iter()
                    .map(|&[group, slice, repeat]| frame_position(group, slice, repeat))
                    .collect(),
            ),
        ),
    ];
    if repeats > 1 {
        fields.push(("repeat".to_string(), text(axis.0.to_string())));
        if let Some(values) = axis.1 {
            let values = values
                .into_iter()
                .map(|v| text(f64::from_bits(v).to_string()));
            fields.push(("repeatValues".to_string(), JsonValue::Arr(values.collect())));
        }
    }
    Some(JsonValue::Obj(fields))
}

/// Names from what differs between the groups: segment, stack, orientation.
fn group_names(
    frames: &[Frame],
    groups: &[Vec<usize>],
    segments: &HashMap<u16, String>,
) -> Vec<String> {
    let firsts: Vec<&Frame> = groups.iter().map(|members| &frames[members[0]]).collect();
    let stacks: HashSet<_> = firsts.iter().map(|f| &f.stack).collect();
    let mut names: Vec<String> = firsts
        .iter()
        .map(|frame| {
            let mut parts = Vec::new();
            if let Some(number) = frame.segment {
                parts.push(match segments.get(&number) {
                    Some(name) => format!("{number}: {name}"),
                    None => format!("Segment {number}"),
                });
            }
            if stacks.len() > 1 {
                parts.push(match &frame.stack {
                    Some(id) => format!("Stack {id}"),
                    None => "No stack".to_string(),
                });
            }
            parts.join(" · ")
        })
        .collect();
    let distinct: HashSet<_> = names.iter().cloned().collect();
    if distinct.len() < names.len() {
        for (name, frame) in names.iter_mut().zip(&firsts) {
            let separator = if name.is_empty() { "" } else { " · " };
            *name = format!("{name}{separator}Orientation {}", frame.orientation + 1);
        }
    }
    names
}
