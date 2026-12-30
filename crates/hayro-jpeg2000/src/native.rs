//! Decoding at native precision, whole or in shares of the code-blocks.
//!
//! Not part of the published crate; see VENDORING.md.

use alloc::string::{String, ToString};
use alloc::vec::Vec;

use crate::cancel::Cancel;
use crate::error::{DecodingError, Result, ValidationError, bail};
use crate::j2c::WaveletTransform;
use crate::j2c::{CodeBlockSplit, ComponentData, DecodeReport, DecoderContext};
use crate::jp2::DecodedImage;
use crate::jp2::cdef::{ChannelAssociation, ChannelType};
use crate::jp2::cmap::ComponentMappingType;
use crate::jp2::colr::{ColorSpace, EnumeratedColorspace};
use crate::math::{Level, dispatch, ensure_allocatable};
use crate::{Image, convert_color_space, j2c, resolve_palette_indices};

/// Precision and sign of one decoded component.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ComponentFormat {
    /// Significant bits per sample.
    pub precision: u8,
    /// Whether the samples are signed.
    pub signed: bool,
}

/// What a channel of a converted image holds.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChannelRole {
    /// A colour of the colour space.
    Color,
    /// Opacity.
    Opacity {
        /// Whether the colours are already multiplied by it.
        premultiplied: bool,
    },
    /// Something the file does not describe, such as a near infrared band.
    Unspecified,
}

/// Which steps between the codestream and a displayable image to apply.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ColorConversion {
    /// None: the samples of the codestream's components, in their order.
    None,
    /// Palette lookup, YCbCr to RGB, YCCK to CMYK, and channels in the order
    /// red, green, blue, others.
    Display,
}

/// How a codestream is coded, by its main header and first component.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CodingSummary {
    /// Nominal tile width.
    pub tile_width: u32,
    /// Nominal tile height.
    pub tile_height: u32,
    /// Tiles in the image.
    pub tiles: u32,
    /// Resolutions the image can be decoded at, the full one included.
    pub resolution_levels: u8,
    /// Quality layers.
    pub quality_layers: u16,
    /// Whether the codestream asks for its colour transform to be undone.
    pub color_transform: bool,
    /// Whether the wavelet is the reversible one (lossless when complete).
    pub reversible: bool,
    /// Whether the code-blocks are HTJ2K (Part 15).
    pub high_throughput: bool,
    /// Whether any component is subsampled.
    pub subsampled: bool,
}

/// Decoded samples at native precision.
#[derive(Debug, Clone)]
pub struct RawBitmap {
    /// Interleaved little-endian samples of `bytes_per_sample` bytes each,
    /// two's complement when `signed`.
    pub data: Vec<u8>,
    /// Width in pixels.
    pub width: u32,
    /// Height in pixels.
    pub height: u32,
    /// The largest precision of any component.
    pub bit_depth: u8,
    /// Components per pixel.
    pub num_components: u16,
    /// 1, 2 or 4, wide enough for every component.
    pub bytes_per_sample: u8,
    /// Whether any component is signed, which makes the storage signed.
    pub signed: bool,
    /// Precision and sign of each component.
    pub components: Vec<ComponentFormat>,
    /// What the decode had to leave out.
    pub report: DecodeReport,
}

impl Image<'_> {
    /// Decode the components as the codestream stores them.
    pub fn decode_native(&self) -> Result<RawBitmap> {
        self.decode_native_split(CodeBlockSplit::Whole, ColorConversion::None)
    }

    /// Decode with the given conversion.
    pub fn decode_converted(&self, conversion: ColorConversion) -> Result<RawBitmap> {
        self.decode_native_split(CodeBlockSplit::Whole, conversion)
    }

    /// Entropy-decode one share of the code-blocks: those whose position in
    /// decoding order is congruent to `part` modulo `parts`.
    ///
    /// Returns their dequantized coefficients, block after block. The shares
    /// of all `parts`, which separate decoders can produce concurrently, give
    /// [`Image::decode_native_from_parts`] exactly the samples of a whole
    /// decode.
    pub fn decode_code_block_part(&self, part: u32, parts: u32) -> Result<Vec<f32>> {
        if part >= parts {
            bail!(DecodingError::CodeBlockPartMismatch);
        }

        let mut context = DecoderContext::with_split(CodeBlockSplit::Collect {
            part: part as usize,
            parts: parts as usize,
            next: 0,
            output: Vec::new(),
        });
        let cancel = Cancel(self.settings.cancel.as_ref());
        j2c::decode(self.codestream, &self.header, &mut context, cancel)?;

        match context.into_split() {
            CodeBlockSplit::Collect { output, .. } => Ok(output),
            _ => bail!(DecodingError::CodeBlockPartMismatch),
        }
    }

    /// Finish a decode from every share of [`Image::decode_code_block_part`],
    /// laid end to end in `part` order in `coefficients`, with `part_lengths`
    /// giving each share's length.
    pub fn decode_native_from_parts(
        &self,
        coefficients: Vec<f32>,
        part_lengths: &[usize],
        conversion: ColorConversion,
    ) -> Result<RawBitmap> {
        let mut ends = Vec::with_capacity(part_lengths.len());
        let mut end = 0_usize;
        for &length in part_lengths {
            end = end
                .checked_add(length)
                .ok_or(DecodingError::CodeBlockPartMismatch)?;
            ends.push(end);
        }
        if ends.is_empty() || end != coefficients.len() {
            bail!(DecodingError::CodeBlockPartMismatch);
        }

        self.decode_native_split(
            CodeBlockSplit::Fill {
                coefficients,
                ends,
                cursors: Vec::new(),
                next: 0,
            },
            conversion,
        )
    }

    fn decode_native_split(
        &self,
        split: CodeBlockSplit,
        conversion: ColorConversion,
    ) -> Result<RawBitmap> {
        let cancel = Cancel(self.settings.cancel.as_ref());
        let mut context = DecoderContext::with_split(split);
        j2c::decode(self.codestream, &self.header, &mut context, cancel)?;
        let report = context.report;
        let mut components = core::mem::take(&mut context.channel_data);
        // The wavelet buffers are as large as the image.
        drop(context);

        if conversion == ColorConversion::Display {
            components = resolve_palette_indices(components, &self.boxes, cancel)?;
            if components.len() == self.channel_roles().len() {
                components = in_order(components, &self.channel_order());
            }
            if self.converts_color(&components) {
                let bit_depth = components[0].bit_depth;
                convert_color_space(
                    &mut DecodedImage {
                        decoded_components: &mut components,
                        boxes: self.boxes.clone(),
                        cancel,
                    },
                    bit_depth,
                )?;
            }
        }

        self.pack(&components, report, cancel)
    }

    fn pack(
        &self,
        components: &[ComponentData],
        report: DecodeReport,
        cancel: Cancel<'_>,
    ) -> Result<RawBitmap> {
        let formats: Vec<ComponentFormat> = components
            .iter()
            .map(|c| ComponentFormat {
                precision: c.bit_depth,
                signed: c.signed,
            })
            .collect();
        let signed = formats.iter().any(|f| f.signed);
        // An unsigned component beside a signed one needs a bit more.
        let storage_bits = formats
            .iter()
            .map(|f| f.precision + u8::from(signed && !f.signed))
            .max()
            .unwrap_or(1);
        let bytes_per_sample: u8 = match storage_bits {
            0..=8 => 1,
            9..=16 => 2,
            _ => 4,
        };
        let (width, height) = (self.width(), self.height());
        let bytes = (width as usize)
            .checked_mul(height as usize)
            .and_then(|n| n.checked_mul(components.len()))
            .and_then(|n| n.checked_mul(usize::from(bytes_per_sample)))
            .ok_or(ValidationError::ImageTooLarge)?;
        ensure_allocatable(bytes.div_ceil(4))?;

        let mut data = alloc::vec![0_u8; bytes];
        for (channel, (component, format)) in components.iter().zip(&formats).enumerate() {
            cancel.check()?;

            let samples = component.samples();
            match bytes_per_sample {
                1 => pack_component::<1>(samples, *format, channel, components.len(), &mut data),
                2 => pack_component::<2>(samples, *format, channel, components.len(), &mut data),
                _ => pack_component::<4>(samples, *format, channel, components.len(), &mut data),
            }
        }

        Ok(RawBitmap {
            data,
            width,
            height,
            bit_depth: formats.iter().map(|f| f.precision).max().unwrap_or(0),
            num_components: components.len() as u16,
            bytes_per_sample,
            signed,
            components: formats,
            report,
        })
    }

    /// Whether the colour space asks for a conversion these components allow.
    fn converts_color(&self, components: &[ComponentData]) -> bool {
        let needed = match self.enumerated_color() {
            Some(EnumeratedColorspace::Sycc) => 3,
            Some(EnumeratedColorspace::Ycck) => 4,
            _ => return false,
        };

        components.len() >= needed
            && components[..needed]
                .iter()
                .all(|c| c.bit_depth == components[0].bit_depth && !c.signed)
    }

    /// The colour a [`ColorConversion::Display`] decode converts from.
    pub fn converted_from(&self) -> Option<&'static str> {
        let count = self.channel_roles().len();
        match self.enumerated_color() {
            Some(EnumeratedColorspace::Sycc) if count >= 3 => Some("sYCC"),
            Some(EnumeratedColorspace::Ycck) if count >= 4 => Some("YCCK"),
            _ => None,
        }
    }

    fn enumerated_color(&self) -> Option<EnumeratedColorspace> {
        match self.boxes.color_specification.as_ref()?.color_space {
            ColorSpace::Enumerated(e) => Some(e),
            _ => None,
        }
    }

    /// The number of components in the codestream.
    pub fn num_components(&self) -> usize {
        self.header.component_infos.len()
    }

    /// Precision and sign of the codestream's components.
    pub fn component_formats(&self) -> impl Iterator<Item = ComponentFormat> + '_ {
        self.header.component_infos.iter().map(|c| ComponentFormat {
            precision: c.size_info.precision,
            signed: c.size_info.signed,
        })
    }

    /// How the codestream is coded, for display to a person.
    pub fn coding_summary(&self) -> CodingSummary {
        let size = &self.header.size_data;
        let info = &self.header.component_infos[0];
        let style = &info.coding_style;
        CodingSummary {
            tile_width: size.tile_width,
            tile_height: size.tile_height,
            tiles: size.num_tiles().unwrap_or(0),
            resolution_levels: info.num_resolution_levels(),
            quality_layers: self.header.global_coding_style.num_layers,
            color_transform: self.header.global_coding_style.mct
                && self.header.component_infos.len() >= 3,
            reversible: info.wavelet_transform() == WaveletTransform::Reversible53,
            high_throughput: style.parameters.code_block_style.high_throughput,
            subsampled: self.header.component_infos.iter().any(|c| {
                c.size_info.horizontal_resolution != 1 || c.size_info.vertical_resolution != 1
            }),
        }
    }

    /// How many resolution levels can be left out of a picture shown level by
    /// level and region by region, or 0 when only the whole of it can be
    /// decoded: averaged palette indices mean nothing, and subsampled
    /// components or a shifted canvas would not line up between the levels.
    pub fn scene_reductions(&self) -> u8 {
        let size = &self.header.size_data;
        let levels = self
            .header
            .component_infos
            .iter()
            .map(|info| info.num_resolution_levels())
            .min()
            .unwrap_or(1);
        let whole = self.is_palette_image()
            || self.coding_summary().subsampled
            || size.image_area_x_offset != 0
            || size.image_area_y_offset != 0;

        if whole { 0 } else { levels.saturating_sub(1) }
    }

    /// Colours in the palette, when the image has one.
    pub fn palette_len(&self) -> Option<usize> {
        self.boxes.palette.as_ref().map(|p| p.entries.len())
    }

    /// Whether the codestream sits in a JP2 or JPX file.
    pub fn is_boxed(&self) -> bool {
        self.boxes.codestreams > 0
    }

    /// The number of codestreams in the file, of which the first is decoded.
    pub fn num_codestreams(&self) -> usize {
        self.boxes.codestreams.max(1)
    }

    /// Whether the file itself, rather than a guess, names the colour space.
    pub fn has_color_specification(&self) -> bool {
        self.boxes
            .color_specification
            .as_ref()
            .is_some_and(|c| c.method != 0)
    }

    /// The embedded ICC profile.
    pub fn icc_profile(&self) -> Option<&[u8]> {
        match &self.boxes.color_specification.as_ref()?.color_space {
            ColorSpace::Icc(profile) => Some(profile),
            _ => None,
        }
    }

    /// The colour space the file names.
    pub fn color_space_name(&self) -> String {
        let Some(specification) = self
            .boxes
            .color_specification
            .as_ref()
            .filter(|c| c.method != 0)
        else {
            return "not specified".to_string();
        };
        let name = match &specification.color_space {
            ColorSpace::Icc(_) => "ICC profile",
            ColorSpace::Unknown => "not specified",
            ColorSpace::Enumerated(e) => match e {
                EnumeratedColorspace::BiLevel1 | EnumeratedColorspace::BiLevel2 => "bi-level",
                EnumeratedColorspace::YCbCr1 => "YCbCr (1)",
                EnumeratedColorspace::YCbCr2 => "YCbCr (2)",
                EnumeratedColorspace::YCbCr3 => "YCbCr (3)",
                EnumeratedColorspace::PhotoYcc => "PhotoYCC",
                EnumeratedColorspace::Cmy => "CMY",
                EnumeratedColorspace::Cmyk => "CMYK",
                EnumeratedColorspace::Ycck => "YCCK",
                EnumeratedColorspace::CieLab(_) => "CIELab",
                EnumeratedColorspace::Srgb => "sRGB",
                EnumeratedColorspace::Greyscale => "grayscale",
                EnumeratedColorspace::Sycc => "sYCC",
                EnumeratedColorspace::CieJab => "CIEJab",
                EnumeratedColorspace::EsRgb => "e-sRGB",
                EnumeratedColorspace::RommRgb => "ROMM-RGB",
                EnumeratedColorspace::YPbPr112560 => "YPbPr (1125/60)",
                EnumeratedColorspace::YPbPr125050 => "YPbPr (1250/50)",
                EnumeratedColorspace::EsYcc => "e-sYCC",
                EnumeratedColorspace::ScRgb => "scRGB",
                EnumeratedColorspace::ScRgbGray => "scRGB gray",
                EnumeratedColorspace::Other(number) => {
                    return alloc::format!("unregistered ({number})");
                }
            },
        };
        name.to_string()
    }

    /// Whether the colours are cyan, magenta, yellow and black, after a
    /// [`ColorConversion::Display`] decode.
    pub fn is_cmyk(&self) -> bool {
        match &self.boxes.color_specification {
            Some(c) => match &c.color_space {
                ColorSpace::Enumerated(e) => {
                    matches!(e, EnumeratedColorspace::Cmyk | EnumeratedColorspace::Ycck)
                }
                // Bytes 16 to 19 of an ICC header name its colour space.
                ColorSpace::Icc(profile) => profile.get(16..20) == Some(b"CMYK"),
                ColorSpace::Unknown => false,
            },
            None => false,
        }
    }

    /// The colours the colour space has, when the file names one.
    fn color_count(&self) -> Option<usize> {
        match &self.boxes.color_specification.as_ref()?.color_space {
            ColorSpace::Enumerated(e) => match e {
                EnumeratedColorspace::BiLevel1
                | EnumeratedColorspace::BiLevel2
                | EnumeratedColorspace::Greyscale
                | EnumeratedColorspace::ScRgbGray => Some(1),
                EnumeratedColorspace::Cmyk | EnumeratedColorspace::Ycck => Some(4),
                EnumeratedColorspace::Other(_) => None,
                _ => Some(3),
            },
            ColorSpace::Icc(profile) => match profile.get(16..20) {
                Some(b"GRAY") => Some(1),
                Some(b"CMYK") => Some(4),
                _ => Some(3),
            },
            ColorSpace::Unknown => None,
        }
    }

    /// What each channel of a [`ColorConversion::Display`] decode holds.
    pub fn channel_roles(&self) -> Vec<ChannelRole> {
        let count = match (&self.boxes.palette, &self.boxes.component_mapping) {
            (Some(_), Some(mapping)) => mapping.entries.len(),
            _ => self.header.component_infos.len(),
        };

        if let Some(cdef) = self.usable_cdef(count) {
            return self
                .channel_order()
                .into_iter()
                .map(|i| match cdef[i].0 {
                    ChannelType::Colour => ChannelRole::Color,
                    ChannelType::Opacity => ChannelRole::Opacity {
                        premultiplied: false,
                    },
                    ChannelType::PremultipliedOpacity => ChannelRole::Opacity {
                        premultiplied: true,
                    },
                    ChannelType::Unspecified => ChannelRole::Unspecified,
                })
                .collect();
        }

        let colors = self
            .color_count()
            .filter(|colors| *colors <= count)
            .unwrap_or(if count >= 3 { 3 } else { 1 });
        (0..count)
            .map(|i| {
                if i < colors {
                    ChannelRole::Color
                } else {
                    ChannelRole::Unspecified
                }
            })
            .collect()
    }

    /// The channel definitions, when they cover every channel.
    fn usable_cdef(&self, count: usize) -> Option<Vec<(ChannelType, ChannelAssociation)>> {
        let cdef = self.boxes.channel_definition.as_ref()?;
        (cdef.channel_definitions.len() == count).then(|| {
            cdef.channel_definitions
                .iter()
                .map(|d| (d.channel_type, d._association))
                .collect()
        })
    }

    /// The channel to show at each position: colours by number, then opacity,
    /// then the rest.
    fn channel_order(&self) -> Vec<usize> {
        let count = match (&self.boxes.palette, &self.boxes.component_mapping) {
            (Some(_), Some(mapping)) => mapping.entries.len(),
            _ => self.header.component_infos.len(),
        };
        let mut order: Vec<usize> = (0..count).collect();
        if let Some(cdef) = self.usable_cdef(count) {
            order.sort_by_key(|&i| match cdef[i] {
                (ChannelType::Colour, ChannelAssociation::Colour(c)) => (0, c),
                (ChannelType::Colour, _) => (0, u16::MAX),
                (ChannelType::Opacity | ChannelType::PremultipliedOpacity, _) => (1, 0),
                (ChannelType::Unspecified, _) => (2, 0),
            });
        }
        order
    }

    /// Whether every colour comes out of the palette.
    pub fn is_palette_image(&self) -> bool {
        self.boxes.palette.is_some()
            && self.boxes.component_mapping.as_ref().is_some_and(|m| {
                m.entries
                    .iter()
                    .all(|e| matches!(e.mapping_type, ComponentMappingType::Palette { .. }))
            })
    }
}

fn in_order(components: Vec<ComponentData>, order: &[usize]) -> Vec<ComponentData> {
    if order.iter().enumerate().all(|(i, &from)| i == from) {
        return components;
    }

    let mut components: Vec<Option<ComponentData>> = components.into_iter().map(Some).collect();
    order
        .iter()
        .filter_map(|&from| components[from].take())
        .collect()
}

fn pack_component<const BYTES: usize>(
    samples: &[f32],
    format: ComponentFormat,
    channel: usize,
    channels: usize,
    data: &mut [u8],
) {
    dispatch!(Level::new(), _simd => {
        pack_component_impl::<BYTES>(samples, format, channel, channels, data)
    });
}

/// Round, clamp to the component's own range and store.
#[inline(always)]
fn pack_component_impl<const BYTES: usize>(
    samples: &[f32],
    format: ComponentFormat,
    channel: usize,
    channels: usize,
    data: &mut [u8],
) {
    let (min, max) = if format.signed {
        let half = 1_i64 << (format.precision - 1);
        (-half, half - 1)
    } else {
        (0, (1_i64 << format.precision) - 1)
    };
    let (low, high) = (min as f32, max as f32);
    let (min, max) = (min as i32, max as i32);
    let offset = if format.signed { -low } else { 0.0 };
    // Above 23 bits every f32 is an integer and adding a half would round.
    let half = if format.precision <= 22 { 0.5 } else { 0.0 };

    let store = |sample: f32| -> [u8; BYTES] {
        // Shifted to be positive, so that the conversion rounds half up.
        let shifted = (sample.max(low).min(high) + offset + half) as i32;
        let value = (shifted - offset as i32).clamp(min, max);
        let mut bytes = [0_u8; BYTES];
        bytes.copy_from_slice(&value.to_le_bytes()[..BYTES]);
        bytes
    };

    let (cells, _) = data.as_chunks_mut::<BYTES>();
    if channels == 1 {
        for (cell, sample) in cells.iter_mut().zip(samples) {
            *cell = store(*sample);
        }
    } else {
        for (cell, sample) in cells.iter_mut().skip(channel).step_by(channels).zip(samples) {
            *cell = store(*sample);
        }
    }
}
