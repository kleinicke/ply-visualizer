//! HEIF container reader for HEIC photos (ISO/IEC 23008-12).
//!
//! Finds the HEVC picture data and everything needed to show it: the decoder
//! setup, the tile grid, crop, rotation, mirroring, colour and the alpha
//! image. It deliberately contains NO HEVC decoder. The plan it returns points
//! at byte ranges of the file, which the viewer hands to a decoder that is
//! already on the computer.

use super::image_details::Details;
use super::json_value::{to_json_string, JsonValue};
use crate::DecodeError;

/// Largest grid the format can describe (both counts are stored in one byte).
const MAX_TILES: usize = 256 * 256;
/// More items than any real file has; bounds work on hostile input.
const MAX_ITEMS: usize = 1 << 17;
const MAX_AXIS: u32 = 1 << 16;

fn err(message: impl Into<String>) -> DecodeError {
    DecodeError::new(format!("HEIC: {}", message.into()))
}

fn truncated() -> DecodeError {
    err("the file ends early (it is truncated or damaged)")
}

/// Big-endian reader over one box, remembering where it sits in the file.
#[derive(Clone, Copy)]
struct Reader<'a> {
    file: &'a [u8],
    pos: usize,
    end: usize,
}

impl<'a> Reader<'a> {
    fn left(&self) -> usize {
        self.end - self.pos
    }

    fn take(&mut self, count: usize) -> Result<&'a [u8], DecodeError> {
        if count > self.left() {
            return Err(truncated());
        }
        let bytes = &self.file[self.pos..self.pos + count];
        self.pos += count;
        Ok(bytes)
    }

    /// An unsigned integer of `size` bytes; 0 bytes read as 0.
    fn uint(&mut self, size: usize) -> Result<u64, DecodeError> {
        Ok(self
            .take(size)?
            .iter()
            .fold(0, |value, &byte| (value << 8) | u64::from(byte)))
    }

    fn u8(&mut self) -> Result<u8, DecodeError> {
        Ok(self.uint(1)? as u8)
    }

    fn u16(&mut self) -> Result<u16, DecodeError> {
        Ok(self.uint(2)? as u16)
    }

    fn u32(&mut self) -> Result<u32, DecodeError> {
        Ok(self.uint(4)? as u32)
    }

    /// The next box: its type and a reader over its payload.
    fn next_box(&mut self) -> Result<Option<([u8; 4], Reader<'a>)>, DecodeError> {
        if self.left() < 8 {
            return Ok(None);
        }
        let start = self.pos;
        let mut size = u64::from(self.u32()?);
        let kind: [u8; 4] = self.take(4)?.try_into().map_err(|_| truncated())?;
        if size == 1 {
            size = self.uint(8)?;
        } else if size == 0 {
            size = (self.end - start) as u64;
        }
        let end = usize::try_from(size)
            .ok()
            .and_then(|size| start.checked_add(size))
            .filter(|&end| end >= self.pos)
            .ok_or_else(|| err("a box declares an impossible size"))?;
        if end > self.end {
            return Err(truncated());
        }
        let payload = Reader {
            file: self.file,
            pos: self.pos,
            end,
        };
        self.pos = end;
        Ok(Some((kind, payload)))
    }

    /// The version and flags that start a "full" box.
    fn version_flags(&mut self) -> Result<(u8, u32), DecodeError> {
        let value = self.u32()?;
        Ok(((value >> 24) as u8, value & 0x00ff_ffff))
    }
}

/// Byte range of the file: offset and length.
type Range = (usize, usize);

#[derive(Clone, Debug, PartialEq)]
struct Nclx {
    primaries: u16,
    transfer: u16,
    matrix: u16,
    full_range: bool,
}

#[derive(Clone, Debug)]
enum Property {
    Size(u32, u32),
    Hevc(Range),
    /// AV1: bits per sample, whether it is grey, and the chroma halvings.
    Av1 {
        bits: u8,
        gray: bool,
        halved: (bool, bool),
    },
    Nclx(Nclx),
    Icc(Range),
    /// Quarter turns anticlockwise.
    Rotate(u8),
    /// 0 swaps top and bottom, 1 swaps left and right.
    Mirror(u8),
    /// Width, height, horizontal and vertical offset, each a fraction.
    Crop([(i64, i64); 4]),
    AlphaKind(bool),
    Other,
}

struct Location {
    id: u32,
    in_idat: bool,
    extents: Vec<(u64, u64)>,
}

#[derive(Default)]
struct Meta {
    primary: Option<u32>,
    items: Vec<(u32, [u8; 4])>,
    locations: Vec<Location>,
    properties: Vec<Property>,
    /// Item, then its property indices (1-based) in the order they apply.
    associations: Vec<(u32, Vec<usize>)>,
    /// Reference type, from item, to items.
    references: Vec<([u8; 4], u32, Vec<u32>)>,
    idat: Option<Range>,
}

fn read_iinf(mut r: Reader, meta: &mut Meta) -> Result<(), DecodeError> {
    let (version, _) = r.version_flags()?;
    r.uint(if version == 0 { 2 } else { 4 })?;
    while let Some((kind, mut entry)) = r.next_box()? {
        if &kind != b"infe" {
            continue;
        }
        let (version, _) = entry.version_flags()?;
        if version < 2 {
            continue; // Pre-HEIF entries carry no item type.
        }
        let id = entry.uint(if version == 2 { 2 } else { 4 })? as u32;
        entry.u16()?; // Protection index.
        let item_type = entry.take(4)?.try_into().map_err(|_| truncated())?;
        if meta.items.len() >= MAX_ITEMS {
            return Err(err("too many items"));
        }
        meta.items.push((id, item_type));
    }
    Ok(())
}

fn read_iloc(mut r: Reader, meta: &mut Meta) -> Result<(), DecodeError> {
    let (version, _) = r.version_flags()?;
    let sizes = r.u16()?;
    let nibble = |shift: u16| usize::from((sizes >> shift) & 15);
    let (offset_size, length_size, base_size) = (nibble(12), nibble(8), nibble(4));
    let index_size = if version == 1 || version == 2 {
        nibble(0)
    } else {
        0
    };
    if [offset_size, length_size, base_size, index_size]
        .iter()
        .any(|size| ![0, 4, 8].contains(size))
    {
        return Err(err("invalid item location sizes"));
    }
    let count = r.uint(if version < 2 { 2 } else { 4 })?;
    let mut total = 0usize;
    for _ in 0..count {
        let id = r.uint(if version < 2 { 2 } else { 4 })? as u32;
        let method = if version == 1 || version == 2 {
            r.u16()? & 15
        } else {
            0
        };
        let data_reference = r.u16()?;
        let base = r.uint(base_size)?;
        let extent_count = r.u16()?;
        total += 1 + usize::from(extent_count);
        if total > MAX_ITEMS {
            return Err(err("too many items"));
        }
        let mut extents = Vec::new();
        for _ in 0..extent_count {
            r.uint(index_size)?;
            let offset = r.uint(offset_size)?;
            let length = r.uint(length_size)?;
            extents.push((base.checked_add(offset).ok_or_else(truncated)?, length));
        }
        // Data in another file, or inside another item, is never used by photos.
        if method <= 1 && data_reference == 0 {
            meta.locations.push(Location {
                id,
                in_idat: method == 1,
                extents,
            });
        }
    }
    Ok(())
}

fn read_iref(mut r: Reader, meta: &mut Meta) -> Result<(), DecodeError> {
    let (version, _) = r.version_flags()?;
    let id_size = if version == 0 { 2 } else { 4 };
    let mut total = 0usize;
    while let Some((kind, mut entry)) = r.next_box()? {
        let from = entry.uint(id_size)? as u32;
        let count = entry.u16()?;
        total += 1 + usize::from(count);
        if total > MAX_ITEMS {
            return Err(err("too many item references"));
        }
        let to = (0..count)
            .map(|_| entry.uint(id_size).map(|id| id as u32))
            .collect::<Result<_, _>>()?;
        meta.references.push((kind, from, to));
    }
    Ok(())
}

fn read_property(kind: [u8; 4], mut r: Reader) -> Result<Property, DecodeError> {
    Ok(match &kind {
        b"ispe" => {
            r.version_flags()?;
            Property::Size(r.u32()?, r.u32()?)
        }
        b"hvcC" => Property::Hevc((r.pos, r.left())),
        b"av1C" => {
            let flags = r.take(4)?[2];
            let bit = |shift: u8| flags >> shift & 1 != 0;
            Property::Av1 {
                bits: match (bit(6), bit(5)) {
                    (false, _) => 8,
                    (true, false) => 10,
                    (true, true) => 12,
                },
                gray: bit(4),
                halved: (bit(3), bit(2)),
            }
        }
        b"colr" => match r.take(4)? {
            b"nclx" => Property::Nclx(Nclx {
                primaries: r.u16()?,
                transfer: r.u16()?,
                matrix: r.u16()?,
                full_range: r.u8()? & 0x80 != 0,
            }),
            b"prof" | b"rICC" => Property::Icc((r.pos, r.left())),
            _ => Property::Other,
        },
        b"irot" => Property::Rotate(r.u8()? & 3),
        b"imir" => Property::Mirror(r.u8()? & 1),
        b"clap" => {
            let mut values = [(0, 1); 4];
            for value in &mut values {
                *value = (i64::from(r.u32()? as i32), i64::from(r.u32()?));
                if value.1 == 0 {
                    return Err(err("the crop has a zero denominator"));
                }
            }
            Property::Crop(values)
        }
        b"auxC" => {
            r.version_flags()?;
            let rest = r.take(r.left())?;
            let name = rest.split(|&byte| byte == 0).next().unwrap_or_default();
            Property::AlphaKind(
                name == b"urn:mpeg:hevc:2015:auxid:1"
                    || name == b"urn:mpeg:mpegB:cicp:systems:auxiliary:alpha",
            )
        }
        _ => Property::Other,
    })
}

fn read_iprp(mut r: Reader, meta: &mut Meta) -> Result<(), DecodeError> {
    while let Some((kind, mut entry)) = r.next_box()? {
        if &kind == b"ipco" {
            while let Some((kind, payload)) = entry.next_box()? {
                if meta.properties.len() >= MAX_ITEMS {
                    return Err(err("too many properties"));
                }
                meta.properties.push(read_property(kind, payload)?);
            }
        } else if &kind == b"ipma" {
            let (version, flags) = entry.version_flags()?;
            let count = entry.u32()?;
            for _ in 0..count {
                let id = entry.uint(if version < 1 { 2 } else { 4 })? as u32;
                let mut indices = Vec::new();
                for _ in 0..entry.u8()? {
                    // The top bit marks a property as essential.
                    indices.push(if flags & 1 != 0 {
                        usize::from(entry.u16()? & 0x7fff)
                    } else {
                        usize::from(entry.u8()? & 0x7f)
                    });
                }
                if meta.associations.len() >= MAX_ITEMS {
                    return Err(err("too many property associations"));
                }
                meta.associations.push((id, indices));
            }
        }
    }
    Ok(())
}

fn read_meta(mut r: Reader) -> Result<Meta, DecodeError> {
    let mut meta = Meta::default();
    r.version_flags()?;
    while let Some((kind, mut payload)) = r.next_box()? {
        match &kind {
            b"pitm" => {
                let (version, _) = payload.version_flags()?;
                meta.primary = Some(payload.uint(if version == 0 { 2 } else { 4 })? as u32);
            }
            b"iinf" => read_iinf(payload, &mut meta)?,
            b"iloc" => read_iloc(payload, &mut meta)?,
            b"iref" => read_iref(payload, &mut meta)?,
            b"iprp" => read_iprp(payload, &mut meta)?,
            b"idat" => meta.idat = Some((payload.pos, payload.left())),
            _ => {}
        }
    }
    Ok(meta)
}

impl Meta {
    fn item_type(&self, id: u32) -> Option<[u8; 4]> {
        self.items
            .iter()
            .find(|item| item.0 == id)
            .map(|item| item.1)
    }

    fn properties_of(&self, id: u32) -> impl Iterator<Item = &Property> {
        self.associations
            .iter()
            .filter(move |entry| entry.0 == id)
            .flat_map(|entry| &entry.1)
            .filter_map(|&index| self.properties.get(index.checked_sub(1)?))
    }

    fn references_from(&self, kind: &[u8; 4], id: u32) -> Option<&[u32]> {
        self.references
            .iter()
            .find(|entry| &entry.0 == kind && entry.1 == id)
            .map(|entry| entry.2.as_slice())
    }

    /// Where an item's bytes are in the file, checked against its size.
    fn ranges(&self, id: u32, file_size: usize) -> Result<Vec<Range>, DecodeError> {
        let location = self
            .locations
            .iter()
            .find(|location| location.id == id)
            .ok_or_else(|| err("the picture data has no usable location"))?;
        let (start, size) = if location.in_idat {
            self.idat
                .ok_or_else(|| err("the item data box is missing"))?
        } else {
            (0, file_size)
        };
        location
            .extents
            .iter()
            .map(|&(offset, length)| {
                let offset = usize::try_from(offset).map_err(|_| truncated())?;
                // Length 0 means "to the end".
                let length = if length == 0 {
                    size.checked_sub(offset).ok_or_else(truncated)?
                } else {
                    usize::try_from(length).map_err(|_| truncated())?
                };
                if offset.checked_add(length).is_none_or(|end| end > size) {
                    return Err(truncated());
                }
                Ok((start + offset, length))
            })
            .collect()
    }

    fn size_of(&self, id: u32) -> Result<(u32, u32), DecodeError> {
        self.properties_of(id)
            .find_map(|property| match property {
                Property::Size(width, height) => Some((*width, *height)),
                _ => None,
            })
            .ok_or_else(|| err("the picture has no stored size"))
            .and_then(check_size)
    }
}

fn check_size((width, height): (u32, u32)) -> Result<(u32, u32), DecodeError> {
    if width == 0 || height == 0 || width > MAX_AXIS || height > MAX_AXIS {
        return Err(err(format!(
            "the picture declares {width} x {height} pixels"
        )));
    }
    Ok((width, height))
}

/// The WebCodecs name of an HEVC configuration record (ISO/IEC 14496-15 E.3).
fn codec_string(config: &[u8]) -> Result<String, DecodeError> {
    if config.len() < 23 {
        return Err(err("the HEVC setup data is too short"));
    }
    let space = ["", "A", "B", "C"][usize::from(config[1] >> 6)];
    let tier = if config[1] & 0x20 == 0 { 'L' } else { 'H' };
    let compatibility = u32::from_be_bytes([config[2], config[3], config[4], config[5]]);
    let mut codec = format!(
        "hvc1.{space}{}.{:X}.{tier}{}",
        config[1] & 0x1f,
        compatibility.reverse_bits(),
        config[12]
    );
    let constraints = &config[6..12];
    let used = constraints
        .iter()
        .rposition(|&byte| byte != 0)
        .map_or(0, |last| last + 1);
    for byte in &constraints[..used] {
        codec.push_str(&format!(".{byte:X}"));
    }
    Ok(codec)
}

/// The colour primaries (CICP numbers) an ICC profile describes, when they are
/// ones a video decoder can be told about. Compares the red colorant, which
/// differs clearly between them.
fn icc_primaries(icc: &[u8]) -> Option<u16> {
    let count = u32::from_be_bytes(icc.get(128..132)?.try_into().ok()?);
    for entry in icc
        .get(132..)?
        .as_chunks::<12>()
        .0
        .iter()
        .take(count.min(200) as usize)
    {
        if &entry[..4] != b"rXYZ" {
            continue;
        }
        let offset = u32::from_be_bytes(entry[4..8].try_into().ok()?) as usize;
        let xyz = icc.get(offset.checked_add(8)?..offset.checked_add(16)?)?;
        let fixed = |at: usize| {
            let bytes = [xyz[at], xyz[at + 1], xyz[at + 2], xyz[at + 3]];
            f64::from(i32::from_be_bytes(bytes)) / 65536.0
        };
        let (x, y) = (fixed(0), fixed(4));
        return [
            (1, 0.4361, 0.2225),  // sRGB / BT.709
            (12, 0.5151, 0.2412), // Display P3
            (9, 0.6734, 0.2790),  // BT.2020
        ]
        .into_iter()
        .find(|(_, red_x, red_y)| (x - red_x).abs() < 0.005 && (y - red_y).abs() < 0.005)
        .map(|entry| entry.0);
    }
    None
}

fn num(value: impl Into<f64>) -> JsonValue {
    JsonValue::Num(value.into())
}

fn object(fields: Vec<(&str, JsonValue)>) -> JsonValue {
    JsonValue::Obj(
        fields
            .into_iter()
            .map(|(name, value)| (name.to_string(), value))
            .collect(),
    )
}

fn range_json(range: Range) -> JsonValue {
    JsonValue::Arr(vec![num(range.0 as f64), num(range.1 as f64)])
}

/// The crop as whole pixels of a `width` x `height` picture: x, y, w, h.
fn crop_pixels(crop: &[(i64, i64); 4], width: u32, height: u32) -> Result<[u32; 4], DecodeError> {
    let value = |index: usize| crop[index].0 as f64 / crop[index].1 as f64;
    let axis = |size: u32, extent: f64, offset: f64| {
        let extent_px = extent.round();
        let start = (offset + (f64::from(size) - extent) / 2.0).round();
        if extent_px < 1.0 || start < 0.0 || start + extent_px > f64::from(size) {
            return Err(err("the crop lies outside the picture"));
        }
        Ok((start as u32, extent_px as u32))
    };
    let (x, crop_width) = axis(width, value(0), value(2))?;
    let (y, crop_height) = axis(height, value(1), value(3))?;
    Ok([x, y, crop_width, crop_height])
}

fn picture(file: &[u8], meta: &Meta, id: u32) -> Result<JsonValue, DecodeError> {
    let item_type = meta
        .item_type(id)
        .ok_or_else(|| err("the main picture is missing"))?;
    let (columns, rows, tile_ids, stored) = match &item_type {
        b"hvc1" | b"hev1" => (1, 1, vec![id], meta.size_of(id)?),
        b"grid" => {
            let mut bytes = Vec::new();
            for (offset, length) in meta.ranges(id, file.len())? {
                bytes.extend_from_slice(&file[offset..offset + length.min(16)]);
            }
            let mut r = Reader {
                file: &bytes,
                pos: 0,
                end: bytes.len(),
            };
            r.u8()?; // Version.
            let wide = r.u8()? & 1 != 0;
            let rows = usize::from(r.u8()?) + 1;
            let columns = usize::from(r.u8()?) + 1;
            let field = if wide { 4 } else { 2 };
            let stored = check_size((r.uint(field)? as u32, r.uint(field)? as u32))?;
            let tiles = meta.references_from(b"dimg", id).unwrap_or_default();
            if tiles.len() != rows * columns || tiles.len() > MAX_TILES {
                return Err(err(format!(
                    "the picture is made of {} tiles, but the file lists {}",
                    rows * columns,
                    tiles.len()
                )));
            }
            (columns, rows, tiles.to_vec(), stored)
        }
        b"av01" => return Err(err("this HEIF file holds AV1, not HEVC, picture data")),
        b"jpeg" => return Err(err("this HEIF file holds JPEG, not HEVC, picture data")),
        other => {
            return Err(err(format!(
                "\"{}\" pictures are not supported",
                String::from_utf8_lossy(other)
            )))
        }
    };

    // One decoder shows every tile, so all of them must share its setup.
    let tile_size = meta.size_of(tile_ids[0])?;
    let mut config: Option<Range> = None;
    let mut tiles = Vec::with_capacity(tile_ids.len());
    for &tile in &tile_ids {
        if !matches!(meta.item_type(tile).as_ref(), Some(b"hvc1" | b"hev1")) {
            return Err(err("a tile of the picture is not HEVC"));
        }
        if meta.size_of(tile)? != tile_size {
            return Err(err("the tiles of the picture differ in size"));
        }
        let own = meta
            .properties_of(tile)
            .find_map(|property| match property {
                Property::Hevc(range) => Some(*range),
                _ => None,
            })
            .ok_or_else(|| err("the HEVC setup data is missing"))?;
        let first = *config.get_or_insert(own);
        if first != own && file[first.0..first.0 + first.1] != file[own.0..own.0 + own.1] {
            return Err(err(
                "the tiles of the picture need different decoder setups",
            ));
        }
        let ranges = meta.ranges(tile, file.len())?;
        if ranges.iter().all(|range| range.1 == 0) {
            return Err(err("a tile of the picture is empty"));
        }
        tiles.push(JsonValue::Arr(ranges.into_iter().map(range_json).collect()));
    }
    if (tile_size.0 as usize) * columns < stored.0 as usize
        || (tile_size.1 as usize) * rows < stored.1 as usize
    {
        return Err(err("the tiles do not cover the picture"));
    }
    let config = config.ok_or_else(|| err("the HEVC setup data is missing"))?;
    let setup = &file[config.0..config.0 + config.1];
    let codec = codec_string(setup)?;

    // Crop, rotation and mirroring apply in the order the file lists them.
    let (mut width, mut height) = stored;
    let mut transforms = Vec::new();
    for property in meta.properties_of(id) {
        match property {
            Property::Rotate(turns) if *turns != 0 => {
                if turns % 2 == 1 {
                    std::mem::swap(&mut width, &mut height);
                }
                transforms.push(object(vec![("rotate", num(u32::from(*turns) * 90))]));
            }
            Property::Mirror(axis) => {
                let name = if *axis == 0 { "vertical" } else { "horizontal" };
                transforms.push(object(vec![("mirror", JsonValue::Str(name.into()))]));
            }
            Property::Crop(crop) => {
                let pixels = crop_pixels(crop, width, height)?;
                [width, height] = [pixels[2], pixels[3]];
                transforms.push(object(vec![(
                    "crop",
                    JsonValue::Arr(pixels.into_iter().map(num).collect()),
                )]));
            }
            _ => {}
        }
    }

    // A grid's tiles may carry the colour that the grid itself leaves out.
    let colour_property = |wanted: fn(&Property) -> bool| {
        meta.properties_of(id)
            .chain(meta.properties_of(tile_ids[0]))
            .find(|property| wanted(property))
    };
    let mut colour = JsonValue::Null;
    if let Some(Property::Nclx(nclx)) = colour_property(|p| matches!(p, Property::Nclx(_))) {
        colour = object(vec![
            ("primaries", num(nclx.primaries)),
            ("transfer", num(nclx.transfer)),
            ("matrix", num(nclx.matrix)),
            ("fullRange", JsonValue::Bool(nclx.full_range)),
        ]);
    }
    let mut icc = JsonValue::Null;
    if let Some(Property::Icc(range)) = colour_property(|p| matches!(p, Property::Icc(_))) {
        icc = icc_primaries(&file[range.0..range.0 + range.1]).map_or(JsonValue::Null, num);
    }

    Ok(object(vec![
        ("width", num(width)),
        ("height", num(height)),
        ("storedWidth", num(stored.0)),
        ("storedHeight", num(stored.1)),
        ("codec", JsonValue::Str(codec)),
        ("config", range_json(config)),
        ("bitDepth", num((setup[17] & 7) + 8)),
        ("tileWidth", num(tile_size.0)),
        ("tileHeight", num(tile_size.1)),
        ("columns", num(columns as f64)),
        ("rows", num(rows as f64)),
        ("tiles", JsonValue::Arr(tiles)),
        ("transforms", JsonValue::Arr(transforms)),
        ("colour", colour),
        ("iccPrimaries", icc),
    ]))
}

fn read_file_meta(file: &[u8]) -> Result<Meta, DecodeError> {
    let mut r = Reader {
        file,
        pos: 0,
        end: file.len(),
    };
    while let Some((kind, payload)) = r.next_box()? {
        if &kind == b"meta" {
            return read_meta(payload);
        }
    }
    Err(err("the file has no picture description"))
}

/// What the boxes of an AVIF or HEIC file say about its main picture.
pub(super) fn image_details(file: &[u8]) -> Result<Details, DecodeError> {
    let meta = read_file_meta(file)?;
    let primary = meta
        .primary
        .ok_or_else(|| err("the file names no main picture"))?;
    let mut details = Details::default();
    // The tiles of a grid carry what the grid itself leaves out.
    let tile = meta
        .references_from(b"dimg", primary)
        .and_then(|tiles| tiles.first().copied());
    let properties = || {
        meta.properties_of(primary)
            .chain(tile.into_iter().flat_map(|id| meta.properties_of(id)))
    };
    let mut layout = None;
    for property in properties() {
        match property {
            Property::Av1 { bits, gray, halved } if layout.is_none() => {
                let chroma = match (gray, halved) {
                    (true, _) => "gray",
                    (false, (true, true)) => "4:2:0",
                    (false, (true, false)) => "4:2:2",
                    _ => "4:4:4",
                };
                layout = Some(("AV1", *bits, chroma));
            }
            Property::Hevc((at, length)) if layout.is_none() && *length >= 18 => {
                let chroma = ["gray", "4:2:0", "4:2:2", "4:4:4"];
                let setup = &file[*at..at + length];
                layout = Some((
                    "HEVC",
                    (setup[17] & 7) + 8,
                    chroma[usize::from(setup[16] & 3)],
                ));
            }
            Property::Icc(range) => details.icc = details.icc.or(Some(*range)),
            Property::Nclx(nclx) if details.cicp.is_none() => {
                details.cicp = Some((nclx.primaries, nclx.transfer));
                let range = if nclx.full_range { "Full" } else { "Limited" };
                details.add("Value range", range);
            }
            _ => {}
        }
    }
    if let Some((coding, bits, chroma)) = layout {
        details.rows.insert(0, ("Coding", coding.to_owned()));
        details
            .rows
            .insert(1, ("Bits per sample in the file", bits.to_string()));
        details
            .rows
            .insert(2, ("Chroma subsampling", chroma.to_owned()));
    }
    for property in meta.properties_of(primary) {
        match property {
            Property::Rotate(turns @ 1..) => {
                details.add(
                    "Rotation",
                    format!("{}° counterclockwise", u32::from(*turns) * 90),
                );
            }
            Property::Mirror(axis) => details.add(
                "Mirrored",
                if *axis == 0 {
                    "Top to bottom"
                } else {
                    "Left to right"
                },
            ),
            _ => {}
        }
    }
    if meta.items.iter().any(|item| &item.1 == b"tmap") {
        details.add("Gain map", "Yes, not applied");
    }
    if file.get(8..12) == Some(b"avis") {
        details.add("Animation", "First frame shown");
    }
    details.exif = meta
        .items
        .iter()
        .find(|item| &item.1 == b"Exif")
        .and_then(|item| meta.ranges(item.0, file.len()).ok())
        .and_then(|ranges| exif_range(file, &ranges));
    Ok(details)
}

/// An Exif item: the offset of its TIFF header, then the block itself.
fn exif_range(file: &[u8], ranges: &[Range]) -> Option<Range> {
    let &[(at, length)] = ranges else {
        return None;
    };
    let item = file.get(at..at.checked_add(length)?)?;
    let skip = 4 + u32::from_be_bytes(*item.first_chunk()?) as usize;
    (skip < length).then(|| (at + skip, length - skip))
}

/// Describe the main picture of a HEIC file, as JSON for the viewer.
pub(crate) fn heif_plan_json(file: &[u8]) -> Result<String, DecodeError> {
    if file.get(4..8) != Some(b"ftyp") {
        return Err(err("this is not a HEIF file"));
    }
    let meta = read_file_meta(file)?;
    let primary = meta
        .primary
        .ok_or_else(|| err("the file names no main picture"))?;
    let mut plan = picture(file, &meta, primary)?;
    let alpha = meta.references.iter().find_map(|(kind, from, to)| {
        let is_alpha = kind == b"auxl"
            && to.contains(&primary)
            && meta
                .properties_of(*from)
                .any(|property| matches!(property, Property::AlphaKind(true)));
        is_alpha.then_some(*from)
    });
    if let (Some(id), JsonValue::Obj(fields)) = (alpha, &mut plan) {
        fields.push(("alpha".into(), picture(file, &meta, id)?));
        let premultiplied = meta
            .references_from(b"prem", primary)
            .is_some_and(|to| to.contains(&id));
        fields.push(("premultiplied".into(), JsonValue::Bool(premultiplied)));
    }
    Ok(to_json_string(&plan))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn boxed(kind: &[u8; 4], payload: &[u8]) -> Vec<u8> {
        let mut out = ((payload.len() + 8) as u32).to_be_bytes().to_vec();
        out.extend_from_slice(kind);
        out.extend_from_slice(payload);
        out
    }

    fn full(kind: &[u8; 4], version: u8, payload: &[u8]) -> Vec<u8> {
        boxed(kind, &[&[version, 0, 0, 0], payload].concat())
    }

    fn be16(values: &[u16]) -> Vec<u8> {
        values
            .iter()
            .flat_map(|value| value.to_be_bytes())
            .collect()
    }

    fn hvcc() -> Vec<u8> {
        let mut config = vec![0u8; 23];
        config[0] = 1;
        config[1] = 3; // Main Still Picture.
        config[2] = 0x70;
        config[6] = 0x90;
        config[12] = 93;
        config
    }

    /// A 2 x 1 grid of 64 x 64 tiles showing 100 x 60 pixels, turned by 90 degrees.
    fn grid_file(listed_tiles: u16) -> Vec<u8> {
        let infe =
            |id: u16, kind: &[u8; 4]| full(b"infe", 2, &[&be16(&[id, 0])[..], kind, &[0]].concat());
        let items = [infe(1, b"grid"), infe(2, b"hvc1"), infe(3, b"hvc1")].concat();
        let size = |w: u32, h: u32| full(b"ispe", 0, &[w.to_be_bytes(), h.to_be_bytes()].concat());
        let properties = boxed(
            b"ipco",
            &[
                size(100, 60),
                size(64, 64),
                boxed(b"hvcC", &hvcc()),
                boxed(b"irot", &[1]),
            ]
            .concat(),
        );
        let ipma = full(
            b"ipma",
            0,
            &[
                &3u32.to_be_bytes()[..],
                &[0, 1, 2, 1, 4],
                &[0, 2, 2, 2, 0x83],
                &[0, 3, 2, 2, 0x83],
            ]
            .concat(),
        );
        let references = (0..listed_tiles).map(|tile| tile + 2).collect::<Vec<_>>();
        let dimg = [&be16(&[1, listed_tiles])[..], &be16(&references)].concat();
        let build = |data: u32| {
            let mut iloc = vec![0x44, 0];
            iloc.extend(be16(&[3]));
            for (id, method, offset, length) in [(1, 1, 0, 8), (2, 0, data, 5), (3, 0, data + 5, 6)]
            {
                iloc.extend(be16(&[id, method, 0, 1]));
                iloc.extend(u32::to_be_bytes(offset));
                iloc.extend(u32::to_be_bytes(length));
            }
            let meta = [
                full(b"pitm", 0, &be16(&[1])),
                full(b"iinf", 0, &[&be16(&[3])[..], &items].concat()),
                full(b"iref", 0, &boxed(b"dimg", &dimg)),
                boxed(b"iprp", &[properties.clone(), ipma.clone()].concat()),
                boxed(b"idat", &[0, 0, 0, 1, 0, 100, 0, 60]),
                full(b"iloc", 1, &iloc),
            ]
            .concat();
            [boxed(b"ftyp", b"heic\0\0\0\0mif1"), full(b"meta", 0, &meta)].concat()
        };
        let data = build(0).len() as u32 + 8;
        [build(data), boxed(b"mdat", b"AAAAABBBBBB")].concat()
    }

    #[test]
    fn describes_a_rotated_grid() {
        let file = grid_file(2);
        let plan = heif_plan_json(&file).unwrap();
        let data = file.len() - 11;
        for expected in [
            "\"width\":60,\"height\":100,\"storedWidth\":100,\"storedHeight\":60".to_string(),
            "\"codec\":\"hvc1.3.E.L93.90\"".to_string(),
            "\"columns\":2,\"rows\":1".to_string(),
            format!("\"tiles\":[[[{data},5]],[[{},6]]]", data + 5),
            "\"transforms\":[{\"rotate\":90}]".to_string(),
        ] {
            assert!(plan.contains(&expected), "{expected} missing from {plan}");
        }
    }

    #[test]
    fn rejects_a_grid_with_missing_tiles() {
        let error = heif_plan_json(&grid_file(1)).unwrap_err();
        assert!(error.message().contains("made of 2 tiles"), "{error}");
    }

    #[test]
    fn cut_and_corrupted_files_fail_without_panicking() {
        let file = grid_file(2);
        for length in 0..file.len() {
            assert!(heif_plan_json(&file[..length]).is_err(), "cut at {length}");
        }
        for index in 0..file.len() {
            for value in [0, 1, 0x7f, 0x80, 0xff] {
                let mut damaged = file.clone();
                damaged[index] = value;
                let _ = heif_plan_json(&damaged);
            }
        }
    }

    #[test]
    fn crops_around_the_centre() {
        let crop = [(80, 1), (40, 1), (-10, 1), (0, 1)];
        assert_eq!(crop_pixels(&crop, 100, 60).unwrap(), [0, 10, 80, 40]);
        assert!(crop_pixels(&crop, 90, 60).is_err());
    }

    #[test]
    fn details_name_the_coding_of_the_main_picture() {
        let details = image_details(&grid_file(2)).unwrap();
        assert!(details.rows.contains(&("Coding", "HEVC".to_owned())));
        assert!(details
            .rows
            .contains(&("Rotation", "90° counterclockwise".to_owned())));

        let sample = |name: &str| {
            std::fs::read(format!(
                "{}/../../test-samples/{name}",
                env!("CARGO_MANIFEST_DIR")
            ))
            .unwrap()
        };
        let deep = image_details(&sample("avif_rgb10.avif")).unwrap();
        assert_eq!(deep.rows[0], ("Coding", "AV1".to_owned()));
        assert_eq!(
            deep.rows[1],
            ("Bits per sample in the file", "10".to_owned())
        );
        let file = sample("avif_exif_icc.avif");
        let details = image_details(&file).unwrap();
        assert_eq!(details.rows[1].1, "8");
        let (at, length) = details.icc.unwrap();
        assert_eq!(&file[at + 36..at + 40], b"acsp");
        assert!(length > 128);
        let (at, _) = details.exif.unwrap();
        assert!(matches!(&file[at..at + 2], b"II" | b"MM"));
    }
}
