//! Standalone JPEG 2000 files (`.jp2`, `.jpf`, `.jpx`, `.j2k`, `.j2c`, `.jpc`).
//!
//! The codestream is the same one TIFF carries under compression 34712 (and
//! the Aperio codes 33003/33004/33005), so the decoding is `hayro_jpeg2000`'s;
//! what this module adds is the mapping from a bare file onto the
//! decoded-array shape every other self-describing format produces.
//!
//! This exists mainly for remote sensing. Every Sentinel-2 L1C/L2A band in a
//! `.SAFE` product is a standalone 12-bit-in-16 `.jp2`, and those files have no
//! TIFF wrapper to describe them: the sample layout has to come off the
//! codestream itself.
//!
//! The native-precision entry points are deliberate, for the same reason as in
//! the TIFF strip path: the crate's `decode` scales everything to 8 bits for
//! display, which would throw away half of a 12- or 16-bit scientific image.

use super::jpeg2000_boxes::Boxes;
use super::json_value::{to_json_string, JsonValue};
use super::scientific_common::{cmyk_to_rgb, ScientificParsed};
use crate::{DecodeError, Jpeg2000Request};
use hayro_jpeg2000::{ChannelRole, ColorConversion, DecodeSettings, Image, RawBitmap};

/// The JP2 signature box: a 12-byte box whose type is `jP  `.
pub(super) const JP2_MAGIC: &[u8] = b"\x00\x00\x00\x0C\x6A\x50\x20\x20";
/// A raw codestream instead of a JP2 container: SOC followed by SIZ.
const CODESTREAM_MAGIC: &[u8] = b"\xFF\x4F\xFF\x51";
/// The deepest samples accepted. The decoder computes in f32, whose 24-bit
/// significand also has to hold the wavelet's headroom.
const MAX_PRECISION: u8 = 20;

/// True for both spellings: the boxed JP2/JPX container and the bare
/// codestream a `.j2k`/`.j2c`/`.jpc` file holds.
pub(crate) fn is_jpeg2000(data: &[u8]) -> bool {
    data.starts_with(JP2_MAGIC) || data.starts_with(CODESTREAM_MAGIC)
}

/// Decode the image. With more than four components that are not described as
/// colours, `request.view` picks what to show; see [`ComponentView`].
pub(crate) fn decode_jpeg2000_impl(
    data: &[u8],
    request: Jpeg2000Request,
) -> Result<ScientificParsed, DecodeError> {
    let source = Source::open(data, request)?;
    let raw = source
        .image
        .decode_converted(source.conversion())
        .map_err(|e| DecodeError::new(format!("JPEG 2000 decode failed: {e}")))?;
    source.finish(raw)
}

/// Entropy-decode one share of the code blocks: those at positions congruent
/// to `part` modulo `parts` in decoding order. Nearly all of a JPEG 2000
/// decode is this step, and the shares are independent, so separate workers
/// can each take one; [`decode_jpeg2000_from_parts_impl`] then finishes the
/// image with exactly the samples [`decode_jpeg2000_impl`] returns for the
/// same `request`.
pub(crate) fn jpeg2000_code_block_part_impl(
    data: &[u8],
    part: u32,
    parts: u32,
    request: Jpeg2000Request,
) -> Result<Vec<f32>, DecodeError> {
    Source::open(data, request)?
        .image
        .decode_code_block_part(part, parts)
        .map_err(|e| DecodeError::new(format!("JPEG 2000 code-block share failed: {e}")))
}

/// Finish a decode from the shares of [`jpeg2000_code_block_part_impl`],
/// concatenated in `part` order, `part_lengths` giving each one's length.
pub(crate) fn decode_jpeg2000_from_parts_impl(
    data: &[u8],
    coefficients: Vec<f32>,
    part_lengths: &[usize],
    request: Jpeg2000Request,
) -> Result<ScientificParsed, DecodeError> {
    let source = Source::open(data, request)?;
    let raw = source
        .image
        .decode_native_from_parts(coefficients, part_lengths, source.conversion())
        .map_err(|e| DecodeError::new(format!("JPEG 2000 decode failed: {e}")))?;
    source.finish(raw)
}

/// The size of the picture and how often it can be halved for a scene, 0 when
/// only the whole of it can be decoded.
pub(crate) fn jpeg2000_layout_impl(data: &[u8]) -> Result<(u32, u32, u8), DecodeError> {
    let image = Source::open(data, Jpeg2000Request::default())?.image;
    Ok((image.width(), image.height(), image.scene_reductions()))
}

/// Which components of a file with more than four of them are shown: position
/// 0 is components 1 to 3 as red, green and blue, position `n` component `n`.
struct ComponentView {
    components: usize,
    position: usize,
}

impl ComponentView {
    fn labels(&self) -> Vec<JsonValue> {
        std::iter::once("1-3 (RGB)".to_string())
            .chain((1..=self.components).map(|n| n.to_string()))
            .map(JsonValue::Str)
            .collect()
    }

    fn range(&self) -> std::ops::Range<u16> {
        match self.position {
            0 => 0..3,
            n => n as u16 - 1..n as u16,
        }
    }
}

/// An opened file and what will be shown of it.
struct Source<'a> {
    image: Image<'a>,
    data: &'a [u8],
    /// Set when the file has more components than one picture can show.
    view: Option<ComponentView>,
}

impl<'a> Source<'a> {
    /// Read the headers and refuse, before any decoding, what cannot be shown.
    fn open(data: &'a [u8], request: Jpeg2000Request) -> Result<Self, DecodeError> {
        if !is_jpeg2000(data) {
            return Err(DecodeError::new(
                "Not a JPEG 2000 file (expected the JP2 signature box or an SOC/SIZ codestream)",
            ));
        }
        let open = |settings: &DecodeSettings| {
            Image::new(data, settings)
                .map_err(|e| DecodeError::new(format!("JPEG 2000 header: {e}")))
        };
        let mut settings = DecodeSettings {
            reduction: request.reduction,
            region: request.region,
            ..DecodeSettings::default()
        };
        let mut image = open(&settings)?;

        let precision = image.component_formats().map(|f| f.precision).max();
        if precision.is_some_and(|bits| bits > MAX_PRECISION) {
            return Err(DecodeError::new(format!(
                "JPEG 2000 images with {} bits per sample are not supported (the limit is {MAX_PRECISION})",
                precision.unwrap_or(0)
            )));
        }

        let components = image.num_components();
        let view = (components > 4 && !image.is_palette_image() && !image.is_cmyk()).then(|| {
            // Without a request, colours when the file says it has some.
            let has_colors = image.has_color_specification()
                && image.channel_roles().get(2) == Some(&ChannelRole::Color);
            ComponentView {
                components,
                position: request
                    .view
                    .map_or(usize::from(!has_colors), |v| (v as usize).min(components)),
            }
        });
        if let Some(view) = &view {
            settings.components = Some(view.range());
            image = open(&settings)?;
        }
        Ok(Self { image, data, view })
    }

    fn conversion(&self) -> ColorConversion {
        if self.view.is_some() {
            ColorConversion::None
        } else {
            ColorConversion::Display
        }
    }

    fn finish(&self, raw: RawBitmap) -> Result<ScientificParsed, DecodeError> {
        let (width, height) = (raw.width, raw.height);
        let decoded_channels = usize::from(raw.num_components);
        let samples = samples(&raw);

        let mut roles = if self.view.is_some() {
            vec![ChannelRole::Color; decoded_channels]
        } else {
            self.image.channel_roles()
        };
        roles.resize(decoded_channels, ChannelRole::Unspecified);

        // Each component has its own precision and sign; the image's range has
        // to hold all of them but opacity, which is brought to that range.
        let mut type_min = 0.0_f64;
        let mut type_max = 1.0_f64;
        for (format, role) in raw.components.iter().zip(&roles) {
            if !matches!(role, ChannelRole::Opacity { .. }) || roles.len() == 1 {
                let (min, max) = format_range(*format);
                type_min = type_min.min(min);
                type_max = type_max.max(max);
            }
        }

        let is_cmyk = self.image.is_cmyk() && decoded_channels >= 4 && self.view.is_none();
        let mut samples = samples;
        let mut channels = decoded_channels;
        if is_cmyk {
            channels = cmyk_to_rgb(&mut samples, decoded_channels, type_max as f32);
            roles.remove(3);
        }
        if channels > 4 {
            return Err(DecodeError::new(format!(
                "JPEG 2000 images with {channels} colour channels are not supported"
            )));
        }

        // Opacity often has another precision than the colours (one bit is
        // common); the renderer reads it on the scale of the colours.
        let mut premultiplied = false;
        for (channel, role) in roles.iter().enumerate() {
            let ChannelRole::Opacity {
                premultiplied: multiplied,
            } = role
            else {
                continue;
            };
            premultiplied |= multiplied;
            let own = raw.components[if is_cmyk { channel + 1 } else { channel }];
            let (_, own_max) = format_range(own);
            if own_max != type_max && !own.signed {
                let scale = type_max / own_max;
                for sample in samples.iter_mut().skip(channel).step_by(channels) {
                    *sample = (f64::from(*sample) * scale).round() as f32;
                }
            }
        }
        // Two channels are gray plus one, four are colour plus one; only the
        // file can say whether that one is opacity.
        let has_alpha = matches!(roles.last(), Some(ChannelRole::Opacity { .. })) && channels > 1;

        let storage_bits = u32::from(raw.bytes_per_sample) * 8;
        Ok(ScientificParsed {
            width,
            height,
            channels: channels as u32,
            // The reader's storage width, not the codestream precision: the
            // caller uses this to size samples, and `type_max` already carries
            // the real precision.
            bits_per_sample: storage_bits,
            // Signed components (Ssiz bit 7) come back as two's complement.
            sample_format: if raw.signed { 2 } else { 1 },
            // A 12-bit Sentinel-2 band normalizes against 4095, not 65535:
            // using the storage width would render every such image at a
            // sixteenth brightness.
            type_min,
            type_max,
            source_numeric_type: format!("{}int{storage_bits}", if raw.signed { "" } else { "u" }),
            metadata_json: self.metadata(&raw, channels, has_alpha, premultiplied, is_cmyk),
            data: samples,
            exact: Vec::new(),
        })
    }

    fn metadata(
        &self,
        raw: &RawBitmap,
        channels: usize,
        has_alpha: bool,
        premultiplied: bool,
        is_cmyk: bool,
    ) -> String {
        let image = &self.image;
        let coding = image.coding_summary();
        let mut fields: Vec<(String, JsonValue)> = Vec::new();
        let number = |fields: &mut Vec<(String, JsonValue)>, name: &str, value: f64| {
            fields.push((name.to_string(), JsonValue::Num(value)));
        };
        let text = |fields: &mut Vec<(String, JsonValue)>, name: &str, value: String| {
            fields.push((name.to_string(), JsonValue::Str(value)));
        };
        number(&mut fields, "width", f64::from(raw.width));
        number(&mut fields, "height", f64::from(raw.height));
        number(&mut fields, "channels", channels as f64);
        number(&mut fields, "components", image.num_components() as f64);

        let mut color_space = image.color_space_name();
        if let Some(profile) = image
            .icc_profile()
            .and_then(super::scientific_common::icc_description)
        {
            color_space = format!("{color_space} ({profile})");
        }
        if is_cmyk {
            color_space += ", shown as RGB without a colour profile";
        } else if image.converted_from().is_some() && self.view.is_none() {
            color_space += ", converted to RGB";
        }
        text(&mut fields, "colorSpace", color_space);
        if let Some(entries) = image.palette_len() {
            number(&mut fields, "paletteEntries", entries as f64);
        }

        // The palette's precision for a palette image, else the codestream's.
        number(&mut fields, "bitsPerSample", f64::from(raw.bit_depth));
        if raw.components.iter().any(|c| *c != raw.components[0]) {
            let each: Vec<String> = raw
                .components
                .iter()
                .map(|c| format!("{}{}", c.precision, if c.signed { " signed" } else { "" }))
                .collect();
            text(&mut fields, "bitsPerComponent", each.join(", "));
        }
        number(
            &mut fields,
            "storageBitsPerSample",
            f64::from(raw.bytes_per_sample) * 8.0,
        );

        // Read by the renderer: whether the last of two or four channels is
        // opacity or just another band.
        if channels == 2 || channels == 4 {
            fields.push((
                "extraSamplesAreAlpha".to_string(),
                JsonValue::Bool(has_alpha),
            ));
        }
        if premultiplied {
            fields.push(("premultipliedAlpha".to_string(), JsonValue::Bool(true)));
        }

        text(
            &mut fields,
            "compression",
            if coding.high_throughput {
                "HTJ2K (JPEG 2000 Part 15)"
            } else {
                "JPEG 2000"
            }
            .to_string(),
        );
        text(
            &mut fields,
            "wavelet",
            if coding.reversible {
                "5/3 (reversible)"
            } else {
                "9/7 (lossy)"
            }
            .to_string(),
        );
        number(
            &mut fields,
            "resolutionLevels",
            f64::from(coding.resolution_levels),
        );
        number(
            &mut fields,
            "qualityLayers",
            f64::from(coding.quality_layers),
        );
        if coding.tiles > 1 {
            text(
                &mut fields,
                "tiles",
                format!(
                    "{} of {} x {} pixels",
                    coding.tiles, coding.tile_width, coding.tile_height
                ),
            );
        }
        text(
            &mut fields,
            "container",
            if image.is_boxed() {
                "JP2 box structure"
            } else {
                "raw codestream"
            }
            .to_string(),
        );
        if image.num_codestreams() > 1 {
            text(
                &mut fields,
                "codestreams",
                format!("{} (the first is shown)", image.num_codestreams()),
            );
        }
        if let Some(damage) = damage(raw) {
            text(&mut fields, "decodeWarning", damage);
        }

        let boxes = Boxes::read(self.data);
        if let Some(geo) = &boxes.geo_reference {
            if let Some(crs) = &geo.crs_label {
                text(&mut fields, "coordinateSystem", crs.clone());
            }
            if let Ok(json) = super::json_value::parse(&geo.to_json()) {
                fields.push(("geoReference".to_string(), json));
            }
        }
        if let Some(size) = boxes.pixel_size {
            let size = size.map(JsonValue::Num).to_vec();
            fields.push(("pixelSizeMetres".to_string(), JsonValue::Arr(size)));
        }
        if let Some(tags) = boxes.exif_tags {
            fields.push(("tags".to_string(), tags));
        }
        if !boxes.xml.is_empty() {
            text(&mut fields, "xml", boxes.xml.join("\n\n"));
        }

        if let Some(view) = &self.view {
            const NAME: &str = "Component";
            fields.push((
                "selectors".to_string(),
                JsonValue::Arr(vec![JsonValue::Obj(vec![
                    ("name".to_string(), JsonValue::Str(NAME.to_string())),
                    (
                        "size".to_string(),
                        JsonValue::Num(view.components as f64 + 1.0),
                    ),
                    ("value".to_string(), JsonValue::Num(view.position as f64)),
                    ("labels".to_string(), JsonValue::Arr(view.labels())),
                ])]),
            ));
            fields.push((
                "selectedIndices".to_string(),
                JsonValue::Obj(vec![(
                    NAME.to_string(),
                    JsonValue::Num(view.position as f64),
                )]),
            ));
        }
        to_json_string(&JsonValue::Obj(fields))
    }
}

/// What the decode had to leave out, in a sentence for the user.
fn damage(raw: &RawBitmap) -> Option<String> {
    let report = raw.report;
    if report.incomplete_tiles > 0 {
        return Some(if report.tiles > 1 {
            format!(
                "The file is cut short or damaged: {} of {} tiles are incomplete.",
                report.incomplete_tiles, report.tiles
            )
        } else {
            "The file is cut short or damaged: parts of the image are missing or less sharp."
                .to_string()
        });
    }
    (report.damaged_code_blocks > 0).then(|| {
        format!(
            "The file is damaged: {} of {} blocks could not be decoded.",
            report.damaged_code_blocks, report.code_blocks
        )
    })
}

/// The smallest and largest value a component can hold.
fn format_range(format: hayro_jpeg2000::ComponentFormat) -> (f64, f64) {
    if format.signed {
        let half = 2f64.powi(i32::from(format.precision) - 1);
        (-half, half - 1.0)
    } else {
        (0.0, 2f64.powi(i32::from(format.precision)) - 1.0)
    }
}

/// The decoder emits little-endian samples of the storage width.
fn samples(raw: &RawBitmap) -> Vec<f32> {
    match (raw.bytes_per_sample, raw.signed) {
        (1, false) => raw.data.iter().map(|v| f32::from(*v)).collect(),
        (1, true) => raw.data.iter().map(|v| f32::from(*v as i8)).collect(),
        (2, false) => raw
            .data
            .as_chunks::<2>()
            .0
            .iter()
            .map(|b| f32::from(u16::from_le_bytes(*b)))
            .collect(),
        (2, true) => raw
            .data
            .as_chunks::<2>()
            .0
            .iter()
            .map(|b| f32::from(i16::from_le_bytes(*b)))
            .collect(),
        _ => raw
            .data
            .as_chunks::<4>()
            .0
            .iter()
            .map(|b| i32::from_le_bytes(*b) as f32)
            .collect(),
    }
}
