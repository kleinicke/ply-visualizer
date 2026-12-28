//! The merged (composite) image of an RGB or grayscale Photoshop document, in
//! row ranges, so the viewer can decode it across its worker pool.
//!
//! The viewer's PSD reader is ag-psd; its composite is the authoritative
//! preview, so these rows must equal ag-psd's output byte for byte:
//!
//! - The output is RGBA, starting from opaque black.
//! - The stored channels are the header's count: R, G, B (grayscale: gray
//!   alone), then extra channels. The first extra channel is alpha when the
//!   layer count is negative ("global alpha") or when there are more extra
//!   channels than alpha channel names (image resource 1045, else 1006);
//!   every other extra channel, such as a saved selection, is read past.
//!   Grayscale then copies gray into green and blue. (ag-psd's
//!   `compositeChannelOffsets`.) 16 and 32-bit documents keep their layers in
//!   a tagged block after the layer section, see `global_layers`.
//! - `PackBits` rows stop writing at `width`; a source byte read past the row's
//!   end is 0, header 128 is skipped. ag-psd's write position runs on across
//!   rows, so a row that fills fewer than `width` pixels shifts every later
//!   row. Such files are rejected here (decoding fails) and stay with ag-psd.
//! - With global alpha the white matte is removed in f64 and stored through a
//!   `Uint8ClampedArray` (clamped, ties to even).

use std::borrow::Cow;

use crate::DecodeError;

/// The data of the image resource with each of `ids` (the last one, if it is
/// repeated), in their order.
pub(super) fn image_resources<const N: usize>(
    resources: &[u8],
    ids: [u16; N],
) -> [Option<&[u8]>; N] {
    let mut found = [None; N];
    let mut at = 0usize;
    while at + 12 <= resources.len() && resources[at..at + 4] == *b"8BIM" {
        let id = u16::from_be_bytes([resources[at + 4], resources[at + 5]]);
        let name_len = usize::from(resources[at + 6]);
        let mut cursor = at + 6 + ((name_len + 2) & !1);
        let Some(size_bytes) = resources.get(cursor..cursor + 4) else {
            break;
        };
        let size = u32::from_be_bytes([size_bytes[0], size_bytes[1], size_bytes[2], size_bytes[3]])
            as usize;
        cursor += 4;
        let Some(block) = cursor
            .checked_add(size)
            .and_then(|end| resources.get(cursor..end))
        else {
            break;
        };
        for (slot, wanted) in found.iter_mut().zip(ids) {
            if wanted == id {
                *slot = Some(block);
            }
        }
        at = cursor + ((size + 1) & !1);
    }
    found
}

/// The names of the alpha channels in an image resources section: resource
/// 1045 (Unicode) when present, else 1006 (Pascal strings), as ag-psd reads
/// them.
pub(super) fn alpha_channel_names(resources: &[u8]) -> Vec<String> {
    let [unicode, pascal] = image_resources(resources, [1045, 1006]);
    let mut names = Vec::new();
    let mut i = 0;
    if let Some(block) = unicode {
        while i + 4 <= block.len() {
            let len =
                u32::from_be_bytes([block[i], block[i + 1], block[i + 2], block[i + 3]]) as usize;
            let end = (i + 4)
                .saturating_add(len.saturating_mul(2))
                .min(block.len());
            let units: Vec<u16> = block[i + 4..end]
                .as_chunks::<2>()
                .0
                .iter()
                .map(|u| u16::from_be_bytes(*u))
                .take_while(|&u| u != 0)
                .collect();
            names.push(String::from_utf16_lossy(&units));
            i = end;
        }
    } else if let Some(block) = pascal {
        while i < block.len() {
            let end = (i + 1 + usize::from(block[i])).min(block.len());
            names.push(String::from_utf8_lossy(&block[i + 1..end]).into_owned());
            i = end;
        }
    }
    names
}

/// Where each composite row of each channel starts.
pub struct PsdCompositePlan {
    pub width: u32,
    pub height: u32,
    /// The output byte (0-3) each planned channel lands in.
    pub targets: Vec<u8>,
    /// Gray in byte 0, copied into green and blue after decoding.
    pub grayscale: bool,
    /// CIE L*a*b* in bytes 0-2, converted to sRGB after decoding.
    pub lab: bool,
    /// The document's layer count is negative; see the module comment.
    pub global_alpha: bool,
    /// Bits per sample: 8, 16 or 32.
    pub depth: u16,
    /// 0 raw, 1 `PackBits`.
    pub compression: u32,
    /// `targets.len() * height` byte offsets, channel-major: row `y` of
    /// planned channel `c` starts at `row_offsets[c * height + y]`.
    pub row_offsets: Vec<u64>,
    /// The matching row lengths in bytes.
    pub row_counts: Vec<u32>,
}

/// What decoding a range of composite rows needs from the plan.
pub struct PsdRowLayout<'a> {
    pub width: usize,
    /// The plan's `targets`.
    pub targets: &'a [u8],
    /// 0 raw, 1 `PackBits`.
    pub compression: u32,
    pub global_alpha: bool,
    pub grayscale: bool,
    /// See [`PsdCompositePlan::lab`].
    pub lab: bool,
    /// See [`PsdCompositePlan::depth`].
    pub depth: u16,
    /// Leave out an alpha channel that no stored channel fills, which only
    /// 16 and 32-bit rows can.
    pub skip_opaque_alpha: bool,
}

impl PsdRowLayout<'_> {
    /// Samples per output pixel: 4, or 3 without alpha.
    pub(super) fn output_channels(&self) -> usize {
        if self.skip_opaque_alpha && self.depth != 8 && !self.targets.contains(&3) {
            3
        } else {
            4
        }
    }

    /// The least stored bytes that can fill a row: raw samples, or `PackBits`
    /// pairs, which write 128 bytes at most.
    fn shortest_row(&self) -> usize {
        let bytes = self.width.saturating_mul(usize::from(self.depth / 8));
        if self.compression == 1 {
            bytes.div_ceil(128)
        } else {
            bytes
        }
    }
}

pub use crate::ImageBytes as PsdBytes;

pub(super) struct Reader<'a, S: PsdBytes + ?Sized> {
    pub(super) data: &'a S,
    pub(super) offset: usize,
}

impl<'a, S: PsdBytes + ?Sized> Reader<'a, S> {
    pub(super) fn bytes(&mut self, length: usize) -> Result<Cow<'a, [u8]>, DecodeError> {
        let end = self
            .offset
            .checked_add(length)
            .filter(|end| *end <= self.data.len())
            .ok_or_else(|| DecodeError::new("PSD: truncated file"))?;
        let bytes = self.data.read(self.offset, length);
        self.offset = end;
        Ok(bytes)
    }
    pub(super) fn u16(&mut self) -> Result<u16, DecodeError> {
        let b = self.bytes(2)?;
        Ok(u16::from_be_bytes([b[0], b[1]]))
    }
    pub(super) fn u32(&mut self) -> Result<u32, DecodeError> {
        let b = self.bytes(4)?;
        Ok(u32::from_be_bytes([b[0], b[1], b[2], b[3]]))
    }
    /// A section length: 4 bytes, or 8 in a PSB (whose high word must be 0,
    /// as ag-psd requires).
    pub(super) fn section_length(&mut self, large: bool) -> Result<usize, DecodeError> {
        if large && self.u32()? != 0 {
            return Err(DecodeError::new(
                "PSD: sections over 4 GB are not supported",
            ));
        }
        Ok(self.u32()? as usize)
    }
    /// Moves past `length` bytes without reading them.
    pub(super) fn skip(&mut self, length: usize) -> Result<(), DecodeError> {
        self.offset = self
            .offset
            .checked_add(length)
            .filter(|end| *end <= self.data.len())
            .ok_or_else(|| DecodeError::new("PSD: truncated file"))?;
        Ok(())
    }
}

/// The plan for an RGB or grayscale composite stored raw or as `PackBits`. Anything
/// else (other color modes, other compression) is an error, and
/// the caller keeps decoding the document with ag-psd.
pub(crate) fn psd_composite_plan<S: PsdBytes + ?Sized>(
    data: &S,
) -> Result<PsdCompositePlan, DecodeError> {
    plan_composite(data, false)
}

/// The transparency marks of the tagged blocks from `reader` to `end`, the
/// part of the layer section after the layers: whether the layers sit in one
/// of them (`Lr16`, `Lr32`, `Layr`), and whether the composite has merged
/// transparency. `empty` says that the layer section itself has no layers.
/// Blocks are found as ag-psd finds them; a misplaced one is an error, which
/// leaves the document to ag-psd.
fn global_layers<S: PsdBytes + ?Sized>(
    reader: &mut Reader<S>,
    end: usize,
    large: bool,
    depth: u16,
    empty: bool,
) -> Result<(bool, bool), DecodeError> {
    const LONG: [&[u8; 4]; 14] = [
        b"LMsk", b"Lr16", b"Lr32", b"Layr", b"Mt16", b"Mt32", b"Mtrn", b"Alph", b"FMsk", b"lnk2",
        b"FEid", b"FXid", b"PxSD", b"cinf",
    ];
    // Written with either length by different programs.
    const EITHER: [&[u8; 4]; 7] = [
        b"lnk3", b"lnkE", b"pths", b"extd", b"extn", b"FELS", b"artd",
    ];
    let (mut in_block, mut transparent) = (false, false);
    if reader.offset < end {
        let mask = reader.u32()? as usize;
        reader.skip(mask)?;
    }
    while reader.offset < end {
        if reader.bytes(1)?[0] == 0 {
            continue;
        }
        reader.offset -= 1;
        if end - reader.offset < 12 {
            break;
        }
        let signature = reader.bytes(4)?;
        let long_signature = *signature == *b"8B64";
        if !long_signature && *signature != *b"8BIM" {
            return Err(DecodeError::new("PSD: a tagged block is misplaced"));
        }
        let key: [u8; 4] = [0, 1, 2, 3].map({
            let key = reader.bytes(4)?;
            move |at| key[at]
        });
        let either = large && !long_signature && EITHER.contains(&&key);
        let long = if either {
            let next = reader.data.read(reader.offset, 8.min(end - reader.offset));
            next.starts_with(&[0; 4]) && !matches!(next.get(4..), Some(b"8BIM" | b"8B64"))
        } else {
            long_signature || (large && LONG.contains(&&key))
        };
        let length = reader.section_length(long)?;
        let start = reader.offset;
        match &key {
            b"Lr16" | b"Lr32" | b"Layr" => {
                let own = (&key == b"Lr16" && depth == 16) || (&key == b"Lr32" && depth == 32);
                if !in_block && (own || empty) {
                    transparent |= reader.u16()?.cast_signed() < 0;
                    in_block = true;
                }
            }
            b"Mtrn" | b"Mt16" | b"Mt32" => transparent = true,
            _ => {}
        }
        reader.offset = start;
        reader.skip(length)?;
        reader.offset += length % 2;
    }
    Ok((in_block, transparent))
}

/// [`psd_composite_plan`]; `whole` is for documents ag-psd refuses, whose
/// "Transparency" channel is transparency wherever their layers are.
fn plan_composite<S: PsdBytes + ?Sized>(
    data: &S,
    whole: bool,
) -> Result<PsdCompositePlan, DecodeError> {
    let mut reader = Reader { data, offset: 0 };
    if *reader.bytes(4)? != *b"8BPS" {
        return Err(DecodeError::new("PSD: missing 8BPS signature"));
    }
    let version = reader.u16()?;
    if version != 1 && version != 2 {
        return Err(DecodeError::new("PSD: unknown version"));
    }
    let large = version == 2;
    reader.skip(6)?;
    let header_channels = reader.u16()?;
    let height = reader.u32()?;
    let width = reader.u32()?;
    let depth = reader.u16()?;
    let color_mode = reader.u16()?;
    // Duotone composites hold the gray ink density; multichannel documents
    // without inks show their first channel. ag-psd reads neither, nor Lab.
    let grayscale = matches!(color_mode, 1 | 7 | 8);
    let lab = color_mode == 9;
    let depth_ok = matches!(depth, 8 | 16) || (depth == 32 && matches!(color_mode, 1 | 3));
    if !(color_mode == 3 || grayscale || lab) || !depth_ok || width == 0 || height == 0 {
        return Err(DecodeError::new(
            "PSD: only RGB, grayscale, duotone, multichannel and Lab composites are planned",
        ));
    }

    // Color mode data, then image resources, where the alpha channel names
    // decide whether the first extra channel is transparency.
    let length = reader.u32()? as usize;
    reader.skip(length)?;
    let length = reader.u32()? as usize;
    let alpha_names = alpha_channel_names(&reader.bytes(length)?);
    // Layer and mask information: only the sign of the layer count matters.
    let layer_and_mask = reader.section_length(large)?;
    let section_end = reader
        .offset
        .checked_add(layer_and_mask)
        .filter(|end| *end <= data.len())
        .ok_or_else(|| DecodeError::new("PSD: truncated layer section"))?;
    let mut global_alpha = false;
    let mut in_block = false;
    if layer_and_mask > 0 {
        let length = reader.section_length(large)?;
        let start = reader.offset;
        let mut layers = 0;
        if length > 0 {
            layers = reader.u16()?.cast_signed();
        }
        reader.offset = start;
        reader.skip(length)?;
        reader.offset += length % 2;
        let (found, transparent) =
            global_layers(&mut reader, section_end, large, depth, layers == 0)?;
        in_block = found;
        global_alpha = layers < 0 || transparent;
    }
    reader.offset = section_end;

    let compression = u32::from(reader.u16()?);
    if compression > 1 {
        return Err(DecodeError::new("PSD: unsupported composite compression"));
    }
    // Each stored channel's output byte, as ag-psd's `compositeChannelOffsets`
    // assigns them; SKIP marks a channel whose rows are read past.
    const SKIP: u16 = 4;
    let colour_channels: u16 = if grayscale { 1 } else { 3 };
    if header_channels < colour_channels {
        return Err(DecodeError::new(
            "PSD: fewer channels than the colour mode needs",
        ));
    }
    let extra = usize::from(header_channels - colour_channels);
    let named = alpha_names.len();
    // Photoshop lists merged transparency as a channel of this name, which
    // ag-psd believes of documents whose layers sit in a tagged block. In a
    // whole decode the name decides, and the composite is matted with white
    // as with a negative layer count.
    let named_transparency = extra > 0 && named == extra && alpha_names[0] == "Transparency";
    global_alpha |= whole && named_transparency;
    let transparency =
        color_mode != 7 && (global_alpha || (in_block && named_transparency) || extra > named);
    let mut list: Vec<u16> = (0..colour_channels).collect();
    list.extend((0..extra).map(|index| if index == 0 && transparency { 3 } else { SKIP }));
    let listed = list.len();
    let height_rows = height as usize;
    // Every listed row takes at least one stored byte (a raw row holds the
    // width, a PackBits row its table entry), so a header claiming more rows
    // than bytes remain is damaged: refuse before allocating for them.
    let row_entries = listed
        .checked_mul(height_rows)
        .filter(|&entries| entries <= data.len().saturating_sub(reader.offset))
        .ok_or_else(|| DecodeError::new("PSD: composite rows extend past the file"))?;
    let mut lengths = Vec::with_capacity(row_entries);
    if compression == 1 {
        // One read for the whole table: each read may be a copy across the
        // JavaScript boundary.
        let entry = if large { 4 } else { 2 };
        let table_bytes = row_entries
            .checked_mul(entry)
            .ok_or_else(|| DecodeError::new("PSD: truncated file"))?;
        let table = reader.bytes(table_bytes)?;
        if large {
            let (entries, _) = table.as_chunks::<4>();
            lengths.extend(entries.iter().map(|b| u32::from_be_bytes(*b)));
        } else {
            let (entries, _) = table.as_chunks::<2>();
            lengths.extend(entries.iter().map(|b| u32::from(u16::from_be_bytes(*b))));
        }
    } else {
        let row_bytes = width
            .checked_mul(u32::from(depth / 8))
            .ok_or_else(|| DecodeError::new("PSD: composite rows extend past the file"))?;
        lengths.resize(row_entries, row_bytes);
    }
    // Only list entries 0-3 aimed at bytes 0-3 are decoded, and those form a
    // prefix of the list (targets rise by at least one per entry).
    let targets: Vec<u8> = list
        .iter()
        .take(4)
        .take_while(|&&target| target <= 3)
        .map(|&target| u8::try_from(target).unwrap_or(u8::MAX))
        .collect();
    let channels = targets.len();
    let mut row_offsets = Vec::with_capacity(channels * height_rows);
    let mut row_counts = Vec::with_capacity(channels * height_rows);
    let mut offset = reader.offset as u64;
    for (index, &length) in lengths.iter().enumerate() {
        if index < channels * height_rows {
            row_offsets.push(offset);
            row_counts.push(length);
        }
        offset += u64::from(length);
    }
    // ag-psd reads (and skips) every listed channel; a file too short for
    // them fails there, so it is not planned here either.
    if offset > data.len() as u64 {
        return Err(DecodeError::new("PSD: composite rows extend past the file"));
    }
    Ok(PsdCompositePlan {
        width,
        height,
        targets,
        grayscale,
        lab,
        global_alpha,
        depth,
        compression,
        row_offsets,
        row_counts,
    })
}

/// A whole composite as RGBA: bytes for 8-bit documents, little-endian
/// `u16` samples (two bytes each) for 16-bit ones.
pub struct PsdComposite {
    pub width: u32,
    pub height: u32,
    /// 8 or 16.
    pub depth: u16,
    /// Converted from Lab to sRGB.
    pub lab: bool,
    /// One channel shown in gray.
    pub grayscale: bool,
    /// How many inks of a multichannel document the picture is printed with.
    pub inks: u32,
    pub data: Vec<u8>,
}

/// The whole composite of a document [`psd_composite_plan`] accepts, or of
/// the same modes at 16 bits, as RGBA in one call: the viewer's path for
/// colour modes ag-psd refuses.
///
/// # Errors
///
/// What the plan or [`decode_psd_composite_rows`] refuses.
pub(crate) fn decode_psd_composite(data: &[u8]) -> Result<PsdComposite, DecodeError> {
    if let Some(picture) = super::psd_channels::decode_multichannel(data)? {
        return Ok(picture);
    }
    let plan = plan_composite(data, true)?;
    let layout = PsdRowLayout {
        width: plan.width as usize,
        targets: &plan.targets,
        compression: plan.compression,
        global_alpha: plan.global_alpha,
        grayscale: plan.grayscale,
        lab: plan.lab,
        depth: plan.depth,
        skip_opaque_alpha: false,
    };
    let height = plan.height as usize;
    let rgba = if plan.depth == 8 {
        let mut blob = Vec::new();
        for (&offset, &count) in plan.row_offsets.iter().zip(&plan.row_counts) {
            let row = composite_row(data, offset, count)?;
            blob.extend_from_slice(row);
        }
        decode_psd_composite_rows(&blob, &plan.row_counts, height, &layout)?
    } else {
        // Refuse a damaged row before allocating for the image.
        let shortest = layout.shortest_row();
        if plan
            .row_counts
            .iter()
            .any(|&count| (count as usize) < shortest)
        {
            return Err(DecodeError::new(
                "PSD rows: a row does not fill the image width",
            ));
        }
        super::psd_deep::decode_rows(height, &layout, |channel, y| {
            let index = channel * height + y;
            composite_row(data, plan.row_offsets[index], plan.row_counts[index])
        })?
    };
    Ok(PsdComposite {
        width: plan.width,
        height: plan.height,
        depth: plan.depth,
        lab: plan.lab,
        grayscale: plan.grayscale,
        inks: 0,
        data: rgba,
    })
}

/// One planned row's stored bytes.
fn composite_row(data: &[u8], offset: u64, count: u32) -> Result<&[u8], DecodeError> {
    usize::try_from(offset)
        .ok()
        .and_then(|start| data.get(start..start.checked_add(count as usize)?))
        .ok_or_else(|| DecodeError::new("PSD: truncated file"))
}

/// A Lab colour blended with white (L 100, a and b 0) by `alpha`, as it was
/// before: blending happened in Lab, so it is undone there.
pub(super) fn remove_lab_matte([l, a, b]: [f64; 3], alpha: f64) -> [f64; 3] {
    [
        ((l - 100.0) / alpha + 100.0).clamp(0.0, 100.0),
        (a / alpha).clamp(-128.0, 128.0),
        (b / alpha).clamp(-128.0, 128.0),
    ]
}

/// One 8-bit Photoshop Lab pixel (L 0-255 for 0-100, a and b offset by 128),
/// blended with white by `alpha` below 1, as sRGB bytes.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // in 0..=255
fn lab_to_srgb(l: u8, a: u8, b: u8, alpha: f64) -> [u8; 3] {
    let mut lab = [
        f64::from(l) * 100.0 / 255.0,
        f64::from(a) - 128.0,
        f64::from(b) - 128.0,
    ];
    if alpha < 1.0 {
        lab = remove_lab_matte(lab, alpha);
    }
    lab_to_encoded(lab[0], lab[1], lab[2])
        // In 0..=1 after the clamp in `lab_to_encoded`.
        .map(|encoded| (encoded * 255.0).round() as u8)
}

/// CIE L*a*b* (L 0-100) as encoded sRGB in 0-1: D50 Lab to XYZ, then the
/// Bradford-adapted D50 sRGB matrix and the sRGB curve, as an ICC
/// colour-managed conversion does.
pub(super) fn lab_to_encoded(l: f64, a: f64, b: f64) -> [f64; 3] {
    const EPSILON: f64 = 216.0 / 24389.0;
    const KAPPA: f64 = 24389.0 / 27.0;
    let fy = (l + 16.0) / 116.0;
    let fx = fy + a / 500.0;
    let fz = fy - b / 200.0;
    let inverse = |f: f64| {
        let cube = f * f * f;
        if cube > EPSILON {
            cube
        } else {
            (116.0 * f - 16.0) / KAPPA
        }
    };
    let x = inverse(fx) * 0.964_22;
    let y = if l > KAPPA * EPSILON {
        fy * fy * fy
    } else {
        l / KAPPA
    };
    let z = inverse(fz) * 0.825_21;
    let linear = [
        3.133_856_1 * x - 1.616_866_7 * y - 0.490_614_6 * z,
        -0.978_768_4 * x + 1.916_141_5 * y + 0.033_454_0 * z,
        0.071_945_3 * x - 0.228_991_4 * y + 1.405_242_7 * z,
    ];
    linear.map(|v| {
        let v = v.clamp(0.0, 1.0);
        if v <= 0.003_130_8 {
            12.92 * v
        } else {
            1.055 * v.powf(1.0 / 2.4) - 0.055
        }
    })
}

/// Decode `rows` composite rows to RGBA. `blob` holds those rows' bytes for
/// each planned channel in turn (channel-major, as in the plan), `counts`
/// their lengths in the same order, `targets` the plan's output bytes.
///
/// # Errors
///
/// Lengths that do not match `blob`, or a `PackBits` row that does not fill
/// exactly `width` pixels (ag-psd would shift the rows after it).
pub(crate) fn decode_psd_composite_rows(
    blob: &[u8],
    counts: &[u32],
    rows: usize,
    layout: &PsdRowLayout,
) -> Result<Vec<u8>, DecodeError> {
    let PsdRowLayout {
        width,
        targets,
        compression,
        global_alpha,
        grayscale,
        lab,
        depth,
        ..
    } = *layout;
    let channels = targets.len();
    if channels == 0
        || channels > 4
        || targets.iter().any(|&t| t > 3)
        || counts.len() != channels * rows
    {
        return Err(DecodeError::new("PSD rows: counts do not match the range"));
    }
    // Where each channel's rows start in `blob`; rows are then decoded one
    // image row at a time, every channel into its own plane, and interleaved.
    let mut cursors = [0usize; 4];
    let mut position = 0usize;
    for (channel, cursor) in cursors.iter_mut().enumerate().take(channels) {
        *cursor = position;
        for &count in &counts[channel * rows..(channel + 1) * rows] {
            position = position
                .checked_add(count as usize)
                .filter(|end| *end <= blob.len())
                .ok_or_else(|| DecodeError::new("PSD rows: blob is shorter than its counts"))?;
        }
    }
    // A row too short to fill the width is damaged: refuse before allocating
    // for the image.
    let shortest = layout.shortest_row();
    let image_bytes = width
        .checked_mul(rows)
        .and_then(|pixels| pixels.checked_mul(4));
    if counts.iter().any(|&count| (count as usize) < shortest) || image_bytes.is_none() {
        return Err(DecodeError::new(
            "PSD rows: a row does not fill the image width",
        ));
    }
    if depth != 8 {
        let mut starts = Vec::with_capacity(counts.len());
        let mut start = 0;
        for &count in counts {
            starts.push(start..start + count as usize);
            start += count as usize;
        }
        return super::psd_deep::decode_rows(rows, layout, |channel, y| {
            Ok(&blob[starts[channel * rows + y].clone()])
        });
    }
    // Planes no channel lands in keep ag-psd's starting value: opaque black.
    // Each plane has `BLOCK` bytes of slack after the row for `unpack_bits`'
    // whole-block writes.
    let stride = width + BLOCK;
    let mut planes = vec![0u8; stride * 4];
    planes[3 * stride..].fill(255);
    let mut out = vec![0u8; image_bytes.unwrap_or_default()];
    for (y, row) in out.chunks_exact_mut(width * 4).enumerate() {
        for (channel, cursor) in cursors.iter_mut().enumerate().take(channels) {
            let count = counts[channel * rows + y] as usize;
            let source = &blob[*cursor..*cursor + count];
            *cursor += count;
            let target = usize::from(targets[channel]);
            let plane = &mut planes[target * stride..(target + 1) * stride];
            let written = if compression == 1 {
                unpack_bits(source, plane, width)
            } else {
                let copied = source.len().min(width);
                plane[..copied].copy_from_slice(&source[..copied]);
                source.len()
            };
            if written != width {
                return Err(DecodeError::new(
                    "PSD rows: a row does not fill the image width",
                ));
            }
        }
        let plane = |index: usize| &planes[index * stride..index * stride + width];
        let (red, green, blue, alpha) = (plane(0), plane(1), plane(2), plane(3));
        // Grayscale copies gray into green and blue.
        let (green, blue) = if grayscale { (red, red) } else { (green, blue) };
        for ((((pixel, &r), &g), &b), &a) in row
            .as_chunks_mut::<4>()
            .0
            .iter_mut()
            .zip(red)
            .zip(green)
            .zip(blue)
            .zip(alpha)
        {
            *pixel = [r, g, b, a];
        }
        if lab {
            for pixel in row.as_chunks_mut::<4>().0 {
                let matted = global_alpha && pixel[3] != 0 && pixel[3] != 255;
                let alpha = if matted {
                    f64::from(pixel[3]) / 255.0
                } else {
                    1.0
                };
                let [r, g, b] = lab_to_srgb(pixel[0], pixel[1], pixel[2], alpha);
                pixel[..3].copy_from_slice(&[r, g, b]);
            }
        } else if global_alpha {
            remove_white_matte(row);
        }
    }
    Ok(out)
}

/// Run length that `unpack_bits` writes as one whole block.
pub(super) const BLOCK: usize = 16;

/// ag-psd's `PackBits` loop for one row of one channel, into
/// `plane[..width]`. Returns how many pixels it wrote (at most `width`); a
/// source byte read past the row's end is 0, header 128 is skipped. Once the
/// row is full the rest of the source cannot write anything, so decoding
/// stops there.
///
/// Photographs are mostly runs of a few bytes, and their unpredictable
/// lengths, not the copying, cost the time. A run of up to `BLOCK` bytes is
/// therefore written as one whole block (a literal's next `BLOCK` source
/// bytes, or the repeated byte `BLOCK` times) and the position advances by
/// its length; the bytes past it are overwritten by the next run or lie in
/// `plane`'s slack. Runs near the source's end and longer runs take the
/// exact path.
pub(super) fn unpack_bits(source: &[u8], plane: &mut [u8], width: usize) -> usize {
    debug_assert!(plane.len() >= width + BLOCK);
    let mut x = 0usize;
    let mut i = 0usize;
    while i < source.len() && x < width {
        let header = source[i];
        let literal = header < 128;
        let length = if literal {
            usize::from(header) + 1
        } else {
            usize::from(header.wrapping_neg()) + 1
        };
        if header != 128 && length <= BLOCK && i + 1 + BLOCK <= source.len() {
            let block: [u8; BLOCK] = if literal {
                source[i + 1..i + 1 + BLOCK]
                    .try_into()
                    .unwrap_or([0; BLOCK])
            } else {
                [source[i + 1]; BLOCK]
            };
            plane[x..x + BLOCK].copy_from_slice(&block);
            x = (x + length).min(width);
            i += if literal { 1 + length } else { 2 };
        } else if header > 128 {
            let value = source.get(i + 1).copied().unwrap_or(0);
            let stop = (x + length).min(width);
            plane[x..stop].fill(value);
            x = stop;
            i += 2;
        } else if literal {
            let length = length.min(width - x);
            let start = i + 1;
            let available = source.len().saturating_sub(start).min(length);
            plane[x..x + available].copy_from_slice(&source[start..start + available]);
            plane[x + available..x + length].fill(0);
            x += length;
            i = start + length;
        } else {
            i += 1;
        }
    }
    x
}

/// ag-psd's "remove weird white matte" for global-alpha composites.
fn remove_white_matte(rgba: &mut [u8]) {
    for pixel in rgba.as_chunks_mut::<4>().0 {
        let alpha = pixel[3];
        if alpha != 0 && alpha != 255 {
            let ra = 1.0 / (f64::from(alpha) / 255.0);
            let inv_a = 255.0 * (1.0 - ra);
            for value in &mut pixel[..3] {
                *value = clamp_u8(f64::from(*value) * ra + inv_a);
            }
        }
    }
}

/// `Uint8ClampedArray` element conversion: NaN to 0, clamp, round half to even.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // clamped to 0..=255
fn clamp_u8(value: f64) -> u8 {
    if value.is_nan() {
        0
    } else {
        value.clamp(0.0, 255.0).round_ties_even() as u8
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Within 2 of littleCMS's Lab (D50) to sRGB transform (Pillow's
    /// `ImageCms`), whose quantised profile matrices leave neutrals a step
    /// off (white is 254, 255, 254 there). Far out of gamut the two clip
    /// differently (Lab 200, 60, 200: red 50 here, 38 there), so no such
    /// colour is listed.
    #[test]
    fn lab_converts_like_an_icc_transform() {
        let cases: [([u8; 3], [u8; 3]); 11] = [
            ([0, 128, 128], [1, 0, 1]),
            ([255, 128, 128], [254, 255, 254]),
            ([128, 128, 128], [119, 119, 119]),
            ([136, 180, 60], [162, 91, 247]),
            ([50, 200, 90], [118, 0, 105]),
            ([230, 140, 100], [229, 221, 255]),
            ([10, 90, 170], [0, 30, 0]),
            ([170, 255, 0], [255, 0, 255]),
            ([85, 0, 255], [0, 105, 0]),
            ([3, 128, 128], [5, 4, 5]),
            ([20, 140, 120], [35, 17, 34]),
        ];
        for ([l, a, b], expected) in cases {
            let got = lab_to_srgb(l, a, b, 1.0);
            for (g, e) in got.iter().zip(expected) {
                assert!(
                    g.abs_diff(e) <= 2,
                    "Lab {l},{a},{b}: {got:?} vs {expected:?}"
                );
            }
        }
        assert_eq!(lab_to_srgb(255, 128, 128, 1.0), [255, 255, 255]);
        assert_eq!(lab_to_srgb(0, 128, 128, 1.0), [0, 0, 0]);
    }

    /// A Lab, a duotone and a multichannel document, which ag-psd refuses,
    /// decode through the plan: Lab as sRGB, the others as their first
    /// channel in gray.
    #[test]
    fn modes_ag_psd_refuses_decode_whole() {
        let document = |mode: u16, channels: u16, color_data: usize| {
            let (width, height) = (3u32, 2u32);
            let mut file = b"8BPS".to_vec();
            file.extend(1u16.to_be_bytes());
            file.extend([0; 6]);
            file.extend(channels.to_be_bytes());
            file.extend(height.to_be_bytes());
            file.extend(width.to_be_bytes());
            file.extend(8u16.to_be_bytes());
            file.extend(mode.to_be_bytes());
            file.extend(u32::try_from(color_data).unwrap().to_be_bytes());
            file.extend(vec![0; color_data]);
            file.extend([0; 8]);
            file.extend(0u16.to_be_bytes());
            for channel in 0..channels {
                let base = [255u8, 128, 128][usize::from(channel.min(2))];
                file.extend((0..6).map(|i| base.wrapping_add(u8::from(channel == 0) * i)));
            }
            file
        };
        let lab = decode_psd_composite(&document(9, 3, 0)).unwrap();
        assert_eq!((lab.width, lab.height, lab.depth, lab.lab), (3, 2, 8, true));
        assert_eq!(lab.data[..4], [255, 255, 255, 255]);
        let duotone = decode_psd_composite(&document(8, 1, 524)).unwrap();
        assert_eq!(duotone.data[4..8], [0, 0, 0, 255]);
        let multichannel = decode_psd_composite(&document(7, 2, 0)).unwrap();
        assert_eq!(multichannel.data[..8], [255, 255, 255, 255, 0, 0, 0, 255]);
    }

    /// An extra channel is alpha only while some extra channel has no alpha
    /// channel name, as in ag-psd: a saved selection (named in resource
    /// 1006 or 1045) is read past, and a grayscale document's unnamed extra
    /// channel is its transparency, raw and `PackBits` alike.
    #[test]
    fn extra_channels_follow_their_alpha_names() {
        let document = |mode: u16, planes: &[[u8; 2]], names: &[u8], packed: bool| {
            let mut file = b"8BPS".to_vec();
            file.extend(1u16.to_be_bytes());
            file.extend([0; 6]);
            file.extend(u16::try_from(planes.len()).unwrap().to_be_bytes());
            file.extend(1u32.to_be_bytes());
            file.extend(2u32.to_be_bytes());
            file.extend(8u16.to_be_bytes());
            file.extend(mode.to_be_bytes());
            file.extend(0u32.to_be_bytes());
            file.extend(u32::try_from(names.len()).unwrap().to_be_bytes());
            file.extend(names);
            file.extend(0u32.to_be_bytes());
            file.extend(u16::from(packed).to_be_bytes());
            if packed {
                file.extend(planes.iter().flat_map(|_| 3u16.to_be_bytes()));
                file.extend(planes.iter().flat_map(|plane| [1, plane[0], plane[1]]));
            } else {
                file.extend(planes.concat());
            }
            file
        };
        let resource = |id: u16, data: &[u8]| {
            let mut block = b"8BIM".to_vec();
            block.extend(id.to_be_bytes());
            block.extend([0, 0]);
            block.extend(u32::try_from(data.len()).unwrap().to_be_bytes());
            block.extend(data);
            if data.len() % 2 == 1 {
                block.push(0);
            }
            block
        };
        let pascal = resource(1006, b"\x07Alpha 1");
        let mut utf16 = 8u32.to_be_bytes().to_vec();
        utf16.extend("Alpha 1\0".encode_utf16().flat_map(u16::to_be_bytes));
        let unicode = resource(1045, &utf16);
        let rgb_selection = [[10, 20], [30, 40], [50, 60], [0, 255]];
        for packed in [false, true] {
            for names in [&pascal, &unicode] {
                let saved =
                    decode_psd_composite(&document(3, &rgb_selection, names, packed)).unwrap();
                assert_eq!(saved.data, [10, 30, 50, 255, 20, 40, 60, 255], "{packed}");
            }
            let unnamed = decode_psd_composite(&document(3, &rgb_selection, &[], packed)).unwrap();
            assert_eq!(unnamed.data, [10, 30, 50, 0, 20, 40, 60, 255]);
            let gray =
                decode_psd_composite(&document(1, &[[7, 9], [0, 255]], &[], packed)).unwrap();
            assert_eq!(gray.data, [7, 7, 7, 0, 9, 9, 9, 255]);
            let named =
                decode_psd_composite(&document(1, &[[7, 9], [0, 255]], &pascal, packed)).unwrap();
            assert_eq!(named.data, [7, 7, 7, 255, 9, 9, 9, 255]);
        }
    }

    /// A first extra channel named "Transparency" is alpha in a document only
    /// this decoder opens; its half covered pixel gets its own colour back.
    #[test]
    fn named_transparency_of_a_lab_document_is_alpha() {
        for (depth, half) in [(8u16, 128u16), (16, 32896)] {
            let mut file = b"8BPS\x00\x01\0\0\0\0\0\0\x00\x04".to_vec();
            file.extend(1u32.to_be_bytes());
            file.extend(2u32.to_be_bytes());
            file.extend(depth.to_be_bytes());
            file.extend(9u16.to_be_bytes());
            file.extend(0u32.to_be_bytes());
            let names = b"8BIM\x03\xee\0\0\0\0\0\x0d\x0cTransparency\0";
            file.extend(u32::try_from(names.len()).unwrap().to_be_bytes());
            file.extend(names);
            file.extend([0; 6]);
            // Black at full and at half coverage, matted with white.
            let full = if depth == 8 { 255 } else { 65535 };
            let neutral = if depth == 8 { 128 } else { 32768 };
            for plane in [[0, full - half], [neutral; 2], [neutral; 2], [full, half]] {
                for value in plane {
                    if depth == 8 {
                        file.push(u8::try_from(value).unwrap());
                    } else {
                        file.extend(value.to_be_bytes());
                    }
                }
            }
            // ag-psd reads past it here.
            assert_eq!(psd_composite_plan(&file[..]).unwrap().targets, [0, 1, 2]);
            let decoded = decode_psd_composite(&file).unwrap();
            let expected: Vec<u8> = [0, 0, 0, full, 0, 0, 0, half]
                .iter()
                .flat_map(|&v: &u16| {
                    if depth == 8 {
                        vec![u8::try_from(v).unwrap()]
                    } else {
                        v.to_le_bytes().to_vec()
                    }
                })
                .collect();
            assert_eq!(decoded.data, expected);
        }
    }

    /// A 16-bit document of `mode` with `planes` big-endian sample planes
    /// of two rows of three pixels, raw or as `PackBits` literal rows.
    fn deep_document(mode: u16, planes: &[[u16; 6]], packed: bool) -> Vec<u8> {
        let mut file = b"8BPS".to_vec();
        file.extend(1u16.to_be_bytes());
        file.extend([0; 6]);
        file.extend(u16::try_from(planes.len()).unwrap().to_be_bytes());
        file.extend(2u32.to_be_bytes());
        file.extend(3u32.to_be_bytes());
        file.extend(16u16.to_be_bytes());
        file.extend(mode.to_be_bytes());
        file.extend([0; 12]);
        file.extend(u16::from(packed).to_be_bytes());
        let rows: Vec<Vec<u8>> = planes
            .iter()
            .flat_map(|plane| plane.chunks(3))
            .map(|row| row.iter().flat_map(|v| v.to_be_bytes()).collect())
            .collect();
        if packed {
            for _ in &rows {
                file.extend(7u16.to_be_bytes());
            }
            for row in &rows {
                file.push(5);
                file.extend(row);
            }
        } else {
            file.extend(rows.concat());
        }
        file
    }

    /// 16-bit documents keep their layers in a tagged block, whose layer count
    /// and transparency marks count for the composite.
    #[test]
    fn layers_in_a_tagged_block_mark_transparency() {
        let plan = |section: &[u8]| {
            let mut file = deep_document(3, &[[1; 6]; 4], false);
            let names = b"8BIM\x03\xee\0\0\0\0\0\x0d\x0cTransparency\0";
            let mut parts = Vec::new();
            parts.extend(u32::try_from(names.len()).unwrap().to_be_bytes());
            parts.extend(names);
            parts.extend(u32::try_from(section.len()).unwrap().to_be_bytes());
            parts.extend(section);
            // In place of the empty resource and layer sections.
            file.splice(30..38, parts);
            psd_composite_plan(file.as_slice()).map(|plan| (plan.targets.len(), plan.global_alpha))
        };
        let block = |key: &[u8; 4], body: &[u8]| {
            // No layer info, no mask info, the block, padding.
            let mut section = vec![0; 8];
            section.extend(b"8BIM");
            section.extend(key);
            section.extend(u32::try_from(body.len()).unwrap().to_be_bytes());
            section.extend(body);
            section.extend([0; 3]);
            section
        };
        assert_eq!(plan(&[]).unwrap(), (3, false));
        assert_eq!(plan(&block(b"Patt", &[0, 1])).unwrap(), (3, false));
        assert_eq!(plan(&block(b"Lr16", &[0, 1])).unwrap(), (4, false));
        assert_eq!(plan(&block(b"Lr16", &[255, 255])).unwrap(), (4, true));
        assert_eq!(plan(&block(b"Mt16", &[])).unwrap(), (4, true));
        let mut misplaced = block(b"Lr16", &[0, 1]);
        misplaced[8] = b'x';
        assert!(plan(&misplaced).is_err());
    }

    /// 16-bit Lab, duotone and multichannel documents decode as 16-bit
    /// RGBA, raw and `PackBits` alike.
    #[test]
    fn sixteen_bit_modes_decode_whole() {
        let samples = |composite: &PsdComposite| -> Vec<u16> {
            composite
                .data
                .as_chunks::<2>()
                .0
                .iter()
                .map(|b| u16::from_le_bytes(*b))
                .collect()
        };
        let gray = [0, 1000, 65535, 32768, 7, 40000];
        for packed in [false, true] {
            let multi = deep_document(7, &[gray, [9; 6]], packed);
            let decoded = decode_psd_composite(&multi).unwrap();
            assert_eq!((decoded.depth, decoded.grayscale), (16, true));
            let values = samples(&decoded);
            assert_eq!(values.len(), 24);
            for (pixel, &g) in values.as_chunks::<4>().0.iter().zip(&gray) {
                assert_eq!(*pixel, [g, g, g, 65535]);
            }
            let duotone = decode_psd_composite(&deep_document(8, &[gray], packed)).unwrap();
            assert_eq!(samples(&duotone), values);
        }
        // Lab: white, black and colours whose 8-bit twins convert to known
        // bytes; 16-bit results agree with them to within one 8-bit step.
        let twins: [[u8; 3]; 6] = [
            [255, 128, 128],
            [0, 128, 128],
            [128, 180, 100],
            [200, 90, 160],
            [60, 150, 60],
            [230, 128, 200],
        ];
        let plane = |c: usize| -> [u16; 6] {
            twins.map(|t| {
                if c == 0 {
                    u16::from(t[0]) * 257
                } else {
                    u16::from(t[c]) * 256
                }
            })
        };
        let lab =
            decode_psd_composite(&deep_document(9, &[plane(0), plane(1), plane(2)], true)).unwrap();
        assert!(lab.lab);
        let values = samples(&lab);
        assert_eq!(values[..4], [65535, 65535, 65535, 65535]);
        assert_eq!(values[4..8], [0, 0, 0, 65535]);
        for (pixel, twin) in values.as_chunks::<4>().0.iter().zip(twins) {
            let eight = lab_to_srgb(twin[0], twin[1], twin[2], 1.0);
            for (deep, byte) in pixel.iter().zip(eight) {
                assert!((f64::from(*deep) / 257.0 - f64::from(byte)).abs() <= 1.0);
            }
        }
        // A packed row too short to fill the width fails before decoding.
        let mut short = deep_document(9, &[plane(0), plane(1), plane(2)], true);
        short.truncate(short.len() - 1);
        assert!(decode_psd_composite(&short).is_err());
    }

    /// Damaged headers claiming far more rows or a far wider image than the
    /// file holds are refused before anything is allocated for them.
    #[test]
    fn oversized_headers_fail_without_allocating() {
        let header = |channels: u16, height: u32, width: u32, compression: u16| {
            let mut file = b"8BPS".to_vec();
            file.extend(1u16.to_be_bytes());
            file.extend([0; 6]);
            file.extend(channels.to_be_bytes());
            file.extend(height.to_be_bytes());
            file.extend(width.to_be_bytes());
            file.extend(8u16.to_be_bytes());
            file.extend(3u16.to_be_bytes());
            file.extend([0; 12]);
            file.extend(compression.to_be_bytes());
            // One PackBits table entry of 2 bytes per row, then the rows.
            file.extend([0, 2, 0, 2, 0, 2, 129, 7, 129, 7, 129, 7]);
            file
        };
        for compression in [0, 1] {
            let error = decode_psd_composite(&header(u16::MAX, u32::MAX, 3, compression));
            assert!(error.is_err());
        }
        let Err(error) = decode_psd_composite(&header(3, 1, u32::MAX, 1)) else {
            panic!("a 2-byte row cannot fill 4 billion pixels");
        };
        assert!(error.to_string().contains("does not fill"), "{error}");
        let error = decode_psd_composite(&header(3, 1, u32::MAX, 0));
        assert!(error.is_err());
    }

    #[test]
    fn literal_and_repeat_runs_fill_a_row() {
        // 2 literals (header 1), then 3 repeats of 9 (header 254 = -2).
        let mut row = vec![0u8; 5 + BLOCK];
        let written = unpack_bits(&[1, 7, 8, 254, 9], &mut row, 5);
        assert_eq!(written, 5);
        assert_eq!(row[..5], [7, 8, 9, 9, 9]);
    }

    #[test]
    fn runs_stop_at_the_width_and_short_rows_are_rejected() {
        let mut row = vec![0u8; 2 + BLOCK];
        assert_eq!(unpack_bits(&[253, 5], &mut row, 2), 2);
        assert_eq!(unpack_bits(&[0, 5], &mut row, 2), 1);
        // A literal run past the source's end reads zeros; 128 is skipped.
        let mut row = vec![9u8; 4 + BLOCK];
        assert_eq!(unpack_bits(&[128, 3, 4], &mut row, 4), 4);
        assert_eq!(row[..4], [4, 0, 0, 0]);
        let layout = PsdRowLayout {
            width: 2,
            targets: &[0, 1, 2],
            compression: 1,
            global_alpha: false,
            grayscale: false,
            lab: false,
            depth: 8,
            skip_opaque_alpha: false,
        };
        let error = decode_psd_composite_rows(&[0, 5, 0, 5, 0, 5], &[2, 2, 2], 1, &layout);
        assert!(error.is_err());
    }

    #[test]
    fn matte_matches_uint8_clamped_rounding() {
        // alpha 128: ra = 255 / 128 = 1.9921875 and inv_a = 255 * (1 - ra) =
        // -253.0078125, both exact, so 200 -> 145.4296875 and 129 -> 3.984375.
        let mut pixel = [200u8, 129, 0, 128];
        remove_white_matte(&mut pixel);
        assert_eq!(pixel, [145, 4, 0, 128]);
        assert_eq!(clamp_u8(2.5), 2);
        assert_eq!(clamp_u8(3.5), 4);
        assert_eq!(clamp_u8(f64::NAN), 0);
    }

    /// The previous decoder: `PackBits` straight into every fourth byte of
    /// the RGBA rows, channel by channel. The planar decoder must match it.
    fn reference_rows(
        blob: &[u8],
        counts: &[u32],
        rows: usize,
        layout: &PsdRowLayout,
    ) -> Option<Vec<u8>> {
        let width = layout.width;
        let mut out = vec![0u8; width * rows * 4];
        for pixel in out.as_chunks_mut::<4>().0 {
            pixel[3] = 255;
        }
        let mut position = 0usize;
        for (index, &count) in counts.iter().enumerate() {
            let channel = usize::from(layout.targets[index / rows]);
            let y = index % rows;
            let end = position + count as usize;
            let source = blob.get(position..end)?;
            position = end;
            let row = &mut out[y * width * 4..(y + 1) * width * 4];
            let written = if layout.compression == 1 {
                let at = |i: usize| source.get(i).copied().unwrap_or(0);
                let (mut x, mut i) = (0usize, 0usize);
                while i < source.len() {
                    let header = source[i];
                    if header > 128 {
                        i += 1;
                        let value = at(i);
                        let stop = (x + usize::from(header.wrapping_neg()) + 1).min(width);
                        while x < stop {
                            row[x * 4 + channel] = value;
                            x += 1;
                        }
                    } else if header < 128 {
                        for _ in 0..=header {
                            if x >= width {
                                break;
                            }
                            i += 1;
                            row[x * 4 + channel] = at(i);
                            x += 1;
                        }
                    }
                    i += 1;
                }
                x
            } else {
                for (x, &value) in source.iter().take(width).enumerate() {
                    row[x * 4 + channel] = value;
                }
                source.len()
            };
            if written != width {
                return None;
            }
        }
        if layout.grayscale {
            for pixel in out.as_chunks_mut::<4>().0 {
                pixel[1] = pixel[0];
                pixel[2] = pixel[0];
            }
        }
        if layout.global_alpha {
            remove_white_matte(&mut out);
        }
        Some(out)
    }

    #[test]
    fn planar_rows_match_the_strided_reference() {
        let mut state = 0x9e37_79b9_u32;
        let mut next = move |bound: u32| {
            state ^= state << 13;
            state ^= state >> 17;
            state ^= state << 5;
            state % bound
        };
        let byte = |value: u32| u8::try_from(value).unwrap();
        let target_sets: [&[u8]; 5] = [&[0, 1, 2], &[0, 1, 2, 3], &[0], &[0, 3], &[0, 1]];
        let mut matched = 0;
        for case in 0..3000 {
            let width = 1 + next(if case % 4 == 0 { 400 } else { 40 }) as usize;
            let rows = 1 + next(6) as usize;
            let targets = target_sets[next(5) as usize];
            let compression = u32::from(next(4) != 0);
            let layout = PsdRowLayout {
                width,
                targets,
                compression,
                global_alpha: next(2) == 0,
                grayscale: next(3) == 0,
                lab: false,
                depth: 8,
                skip_opaque_alpha: false,
            };
            let mut blob = Vec::new();
            let mut counts = Vec::new();
            for _ in 0..targets.len() * rows {
                let start = blob.len();
                if compression == 0 {
                    let length = if next(20) == 0 { width + 1 } else { width };
                    blob.extend((0..length).map(|_| byte(next(256))));
                } else {
                    // Mostly well-formed rows, sometimes short, overlong,
                    // with 128 headers or a literal cut off by the row end.
                    let mut x = 0;
                    while x < width || next(30) == 0 {
                        match next(10) {
                            0 => blob.push(128),
                            1..=4 => {
                                // Repeats are 2..=128 long; some exceed a block.
                                let run = 2 + if next(6) == 0 { next(127) } else { next(8) };
                                blob.push(byte(257 - run));
                                blob.push(byte(next(256)));
                                x += run as usize;
                            }
                            _ => {
                                let run = 1 + if next(6) == 0 { next(128) } else { next(17) };
                                blob.push(byte(run - 1));
                                let present = if next(25) == 0 { next(run) } else { run };
                                blob.extend((0..present).map(|_| byte(next(256))));
                                x += run as usize;
                            }
                        }
                        if next(60) == 0 {
                            break;
                        }
                    }
                }
                counts.push(u32::try_from(blob.len() - start).unwrap());
            }
            let expected = reference_rows(&blob, &counts, rows, &layout);
            let actual = decode_psd_composite_rows(&blob, &counts, rows, &layout).ok();
            assert_eq!(actual, expected, "case {case}");
            matched += usize::from(expected.is_some());
        }
        // Both outcomes must be exercised.
        assert!(matched > 500 && matched < 2900, "{matched} decoded");
    }
}
