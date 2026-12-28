//! JPEG XL: standalone files (`.jxl`) and the codestreams inside TIFF and
//! DICOM files.
//!
//! This lives behind a feature that `all-formats` deliberately does NOT enable.
//! jxl-rs is by far the largest decoder in the tree — folding it into the main
//! WebAssembly module grows it by well over a megabyte, which every TIFF open
//! would then pay for. The `wasm/jxl-decoder` crate builds this feature on its
//! own into a second module the webview fetches the first time a `.jxl` is
//! opened.
//!
//! The output type follows the file's own bit depth, so the values reaching
//! the normalization pipeline are the ones the encoder stored, in the
//! smallest type that holds them.

use super::json_value::{to_json_string, JsonValue};
use super::jxl_header::{extra_channels, is_container, is_jxl, read_boxes, Boxes, ExtraInfo};
use super::scientific_common::{icc_description, seconds_text};
use crate::DecodeError;

use jxl::api::{
    AlphaMode, Endianness, Event, ExtraChannel, JxlBasicInfo, JxlBitDepth, JxlColorEncoding,
    JxlColorProfile, JxlColorType, JxlDataFormat, JxlDecoder, JxlDecoderOptions, JxlExtraChannel,
    JxlOutputBuffer, JxlPixelFormat, JxlPrimaries, JxlTransferFunction, JxlWhitePoint,
    ProfileLevel, VisibleFrameInfo,
};
use jxl::error::Error as JxlError;

/// The samples in the type jxl-rs wrote them in.
pub(crate) enum Samples {
    U8(Vec<u8>),
    U16(Vec<u16>),
    F32(Vec<f32>),
}

/// `len` copies of `value`, or an error when there is no memory for them: the
/// size is what the file claims, which nothing has confirmed yet.
fn filled<T: Clone>(len: usize, value: T) -> Result<Vec<T>, DecodeError> {
    let mut samples = Vec::new();
    samples.try_reserve_exact(len).map_err(|_| {
        DecodeError::new(format!(
            "The JPEG XL image needs {} MB, more than can be allocated",
            len.saturating_mul(size_of::<T>()) >> 20
        ))
    })?;
    samples.resize(len, value);
    Ok(samples)
}

impl Samples {
    /// What a cut file leaves unwritten stays 0, or NaN where the type has it.
    fn new(format: JxlDataFormat, len: usize) -> Result<Self, DecodeError> {
        Ok(match format.bytes_per_sample() {
            1 => Samples::U8(filled(len, 0)?),
            2 => Samples::U16(filled(len, 0)?),
            _ => Samples::F32(filled(len, f32::NAN)?),
        })
    }

    /// Whether nothing was written, or only what stands for no data.
    fn is_blank(&self) -> bool {
        match self {
            Samples::U8(samples) => samples.iter().all(|&sample| sample == 0),
            Samples::U16(samples) => samples.iter().all(|&sample| sample == 0),
            Samples::F32(samples) => samples.iter().all(|s| s.is_nan() || *s == 0.0),
        }
    }

    /// A flush writes 0 where a file without a coarser version of the picture
    /// has nothing yet. `before` holds what was there: float samples go back
    /// to NaN when the flush brought nothing else.
    fn undo_empty_flush(&mut self, before: Option<Vec<f32>>) {
        if let (Samples::F32(samples), Some(before)) = (self, before) {
            let added = |(new, old): (&f32, &f32)| old.is_nan() && !new.is_nan() && *new != 0.0;
            if !samples.iter().zip(&before).any(added) {
                *samples = before;
            }
        }
    }

    fn bytes_mut(&mut self) -> &mut [u8] {
        // SAFETY: every bit pattern is valid in all of the types, and
        // `align_to_mut` keeps the bytes within the samples.
        unsafe {
            match self {
                Samples::U8(samples) => samples,
                Samples::U16(samples) => samples.align_to_mut().1,
                Samples::F32(samples) => samples.align_to_mut().1,
            }
        }
    }
}

/// How the decoder should hand back samples, and how to describe them.
#[derive(Clone, Copy)]
struct OutputChoice {
    format: JxlDataFormat,
    /// TIFF-style sample format: 1 = unsigned integer, 3 = IEEE float.
    sample_format: u32,
    bits_per_sample: u32,
    type_max: f64,
    source_numeric_type: &'static str,
}

/// Pick the narrowest output that still holds every stored value exactly.
///
/// `U8`/`U16` with the file's own `bit_depth` reproduce the stored codes, and
/// so does f32 for up to 24 bits once `restore_integers` has undone the scale
/// to 0..1. Wider integers stay on that scale, as float32 cannot hold them.
fn choose_output(bit_depth: &JxlBitDepth) -> OutputChoice {
    let integer = |bits: u32, format, source_numeric_type| OutputChoice {
        format,
        sample_format: 1,
        bits_per_sample: bits,
        type_max: ((1u64 << bits) - 1) as f64,
        source_numeric_type,
    };
    let format = JxlDataFormat::f32();
    match *bit_depth {
        JxlBitDepth::Int { bits_per_sample } if (1..=8).contains(&bits_per_sample) => {
            let bit_depth = bits_per_sample as u8;
            integer(bits_per_sample, JxlDataFormat::U8 { bit_depth }, "uint8")
        }
        JxlBitDepth::Int { bits_per_sample } if (9..=16).contains(&bits_per_sample) => {
            let format = JxlDataFormat::U16 {
                endianness: Endianness::native(),
                bit_depth: bits_per_sample as u8,
            };
            integer(bits_per_sample, format, "uint16")
        }
        JxlBitDepth::Int { bits_per_sample } if (17..=24).contains(&bits_per_sample) => {
            integer(bits_per_sample, format, "uint32")
        }
        _ => OutputChoice {
            format,
            sample_format: 3,
            bits_per_sample: 32,
            type_max: 1.0,
            source_numeric_type: "float32",
        },
    }
}

/// Integers of 17 to 24 bits arrive as `k / type_max`.
fn restore_integers(samples: &mut Samples, output: &OutputChoice) {
    if let (Samples::F32(samples), 1) = (samples, output.sample_format) {
        for sample in samples {
            *sample = (f64::from(*sample) * output.type_max).round() as f32;
        }
    }
}

/// Which samples to decode.
#[derive(Clone, Copy)]
pub(crate) enum Wanted {
    /// What the viewer shows: one frame, and of it the picture (0) or one of
    /// the further channels.
    Shown { frame: usize, channel: usize },
    /// Every channel of the first frame, interleaved in stored order.
    Stored,
}

pub(crate) struct JxlImage {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub bits_per_sample: u32,
    pub sample_format: u32,
    pub type_max: f64,
    pub source_numeric_type: &'static str,
    pub samples: Samples,
    /// The file ends before the picture does.
    pub cut: bool,
    pub metadata: Vec<(String, JsonValue)>,
    /// How to show the colours, when that is not plain sRGB.
    pub display_profile: Vec<u8>,
}

/// Why an attempt failed, which decides whether another one can help.
enum Failure {
    /// The file needs more than the profile level it declares, or does not
    /// declare one; libjxl reads such files all the same.
    Level(DecodeError),
    /// The compressed samples make no sense.
    Samples(DecodeError),
    Other(DecodeError),
}

impl From<DecodeError> for Failure {
    fn from(error: DecodeError) -> Self {
        Failure::Other(error)
    }
}

fn failure(what: &str, error: JxlError) -> Failure {
    let text = DecodeError::new(format!("JPEG XL {what} failed: {error}"));
    match error {
        JxlError::LevelLimitExceeded { .. } => Failure::Level(text),
        JxlError::OutOfMemory(_)
        | JxlError::ImageOutOfMemory(..)
        | JxlError::ImageSizeTooLarge(..)
        | JxlError::ImageDimensionTooLarge(_) => Failure::Other(text),
        _ => Failure::Samples(text),
    }
}

pub(crate) fn decode(data: &[u8], wanted: Wanted) -> Result<JxlImage, DecodeError> {
    if !is_jxl(data) {
        return Err(DecodeError::new(
            "Not a JPEG XL file (expected the FF 0A codestream or JXL box signature)",
        ));
    }
    let boxes = read_boxes(data);
    let mut level10 = None;
    let mut first_error = None;
    loop {
        let input = level10.as_deref().unwrap_or(data);
        // libjxl up to 0.12 clamped the gradient property of gradient-only
        // trees where the specification wraps it, and its encoder did the
        // same, so some lossless float images it wrote (seen in TIFF
        // compression 50002 strips) fail to decode per the specification.
        // Retry those the way libjxl read them; keep the first error if that
        // does not help either.
        let error = match decode_once(input, &boxes, wanted, first_error.is_some()) {
            Ok(image) => return Ok(image),
            Err(Failure::Level(error)) if level10.is_none() => {
                level10 = declare_level10(data);
                if level10.is_some() {
                    continue;
                }
                error
            }
            Err(Failure::Samples(error)) if first_error.is_none() => {
                first_error = Some(error);
                continue;
            }
            Err(Failure::Level(error) | Failure::Samples(error) | Failure::Other(error)) => error,
        };
        return Err(first_error.unwrap_or(error));
    }
}

/// The codestream in a container that declares level 10, the higher limits of
/// which jxl-rs grants to nothing else.
fn declare_level10(data: &[u8]) -> Option<Vec<u8>> {
    let extracted = is_container(data)
        .then(|| jxl::api::extract_codestream(data).ok())
        .map(|extracted| extracted.map(|(codestream, _)| codestream));
    let codestream = match &extracted {
        Some(extracted) => extracted.as_deref()?,
        None => data,
    };
    jxl::api::pack_codestream(codestream, 1).ok()
}

fn cut_short() -> Failure {
    Failure::Other(DecodeError::new(
        "The JPEG XL file is cut short before the picture begins",
    ))
}

/// Runs the decoder until it reaches `wanted`, passing over earlier
/// milestones, and returns whether it did. The whole file is in memory, so
/// asking for more input means that it is cut short.
fn advance(
    decoder: &mut JxlDecoder,
    input: &mut &[u8],
    mut buffers: Option<&mut [JxlOutputBuffer]>,
    wanted: fn(&Event) -> bool,
    what: &str,
) -> Result<bool, Failure> {
    loop {
        let event = decoder
            .process(input, buffers.as_deref_mut(), None)
            .map_err(|error| failure(what, error))?;
        if wanted(&event) {
            return Ok(true);
        }
        match event {
            Event::NeedMoreInput { .. } => return Ok(false),
            Event::Complete => {
                return Err(Failure::Other(DecodeError::new(format!(
                    "JPEG XL {what} failed: the stream ended early"
                ))))
            }
            _ => {}
        }
    }
}

fn decoder_options(
    legacy_libjxl_gradient_property: bool,
    alpha_mode: AlphaMode,
) -> JxlDecoderOptions {
    let mut options = JxlDecoderOptions::default();
    options
        .invalid_file_workarounds
        .legacy_libjxl_gradient_property = legacy_libjxl_gradient_property;
    options.max_profile_level = ProfileLevel::Main10;
    options.sample_limit = Some(u32::MAX as usize);
    options.alpha_mode = alpha_mode;
    options
}

/// Where the frames of an animation are, without decoding any. A damaged file
/// has the ones before the damage, and the result says whether it is whole.
fn scan_frames(data: &[u8]) -> (Vec<VisibleFrameInfo>, bool) {
    let mut options = decoder_options(false, AlphaMode::AsIs);
    options.scan_frames_only = true;
    let mut decoder = JxlDecoder::new(options);
    let mut input = data;
    let whole = advance(
        &mut decoder,
        &mut input,
        None,
        |event| matches!(event, Event::Complete),
        "frame scan",
    );
    let frames = decoder.scanned_frames().to_vec();
    (frames, matches!(whole, Ok(true)))
}

fn buffers(planes: &mut [Samples], height: usize) -> Vec<JxlOutputBuffer<'_>> {
    planes
        .iter_mut()
        .map(|plane| {
            let bytes = plane.bytes_mut();
            let row = bytes.len() / height;
            JxlOutputBuffer::new(bytes, height, row)
        })
        .collect()
}

fn is_alpha(channel: &JxlExtraChannel) -> bool {
    channel.ec_type == ExtraChannel::Alpha
}

fn has_associated_alpha(info: &JxlBasicInfo) -> bool {
    let alpha = info.extra_channels.iter().find(|channel| is_alpha(channel));
    alpha.is_some_and(|alpha| alpha.alpha_associated)
}

fn is_black(channel: &JxlExtraChannel) -> bool {
    channel.ec_type == ExtraChannel::Black
}

fn decode_once(
    data: &[u8],
    boxes: &Boxes,
    wanted: Wanted,
    legacy_gradient: bool,
) -> Result<JxlImage, Failure> {
    let start = |alpha_mode| -> Result<_, Failure> {
        let mut input = data;
        let mut decoder = JxlDecoder::new(decoder_options(legacy_gradient, alpha_mode));
        let header = |event: &Event| matches!(event, Event::BasicInfo);
        if !advance(&mut decoder, &mut input, None, header, "header parsing")? {
            return Err(cut_short());
        }
        let info = decoder.basic_info().cloned();
        let info = info.ok_or_else(|| DecodeError::new("JPEG XL basic info is missing"))?;
        Ok((decoder, input, info))
    };
    let (mut decoder, mut input, info) = start(AlphaMode::AsIs)?;
    // The viewer multiplies by alpha when it draws. Dividing is safe for
    // integers only: float pictures hold light on transparent ground, which a
    // division by nearly 0 would blow up.
    let divides_alpha = matches!(wanted, Wanted::Shown { .. })
        && has_associated_alpha(&info)
        && matches!(info.bit_depth, JxlBitDepth::Int { .. });
    if divides_alpha {
        (decoder, input, _) = start(AlphaMode::Unpremultiplied)?;
    }
    let (width, height) = info.size;
    if width == 0 || height == 0 {
        return Err(DecodeError::new("JPEG XL image has a zero dimension").into());
    }
    let grayscale = decoder
        .current_pixel_format()
        .is_some_and(|format| format.color_type.is_grayscale());

    let (frames, all_frames) = match wanted {
        Wanted::Shown { .. } if info.animation.is_some() => scan_frames(data),
        _ => (Vec::new(), true),
    };
    let extras = describe_extras(&info, boxes);
    let alpha = info.extra_channels.iter().position(is_alpha);
    // The channels to look at beside the picture itself.
    let further: Vec<usize> = (0..extras.len())
        .filter(|&channel| Some(channel) != alpha)
        .collect();
    let (frame, channel) = match wanted {
        Wanted::Shown { frame, channel } => (
            frame.min(frames.len().saturating_sub(1)),
            channel.min(further.len()),
        ),
        Wanted::Stored => (0, 0),
    };

    // The colour (with alpha interleaved into it) goes to one buffer and each
    // of these extra channels to one of its own.
    let black = (!grayscale)
        .then(|| info.extra_channels.iter().position(is_black))
        .flatten();
    let single = channel.checked_sub(1).map(|channel| further[channel]);
    let separate: Vec<usize> = match (wanted, single) {
        (Wanted::Stored, _) => (0..extras.len()).collect(),
        (_, Some(channel)) => vec![channel],
        (_, None) => black.into_iter().collect(),
    };
    let interleaved_alpha = single.is_none() && matches!(wanted, Wanted::Shown { .. });
    let color_type = match (grayscale, alpha.is_some() && interleaved_alpha) {
        (true, false) => JxlColorType::Grayscale,
        (true, true) => JxlColorType::GrayscaleAlpha,
        (false, false) => JxlColorType::Rgb,
        (false, true) => JxlColorType::Rgba,
    };
    let output = choose_output(match single.map(|channel| &extras[channel].depth) {
        Some(depth) => depth,
        None => &info.bit_depth,
    });
    let mut extra_channel_format = vec![None; extras.len()];
    for &channel in &separate {
        extra_channel_format[channel] = Some(output.format);
    }
    decoder
        .set_pixel_format(JxlPixelFormat {
            color_type,
            color_data_format: single.is_none().then_some(output.format),
            extra_channel_format,
        })
        .map_err(|error| failure("pixel format selection", error))?;

    if let Some(target) = frames.get(frame).filter(|_| frame > 0) {
        let offset = decoder
            .start_new_frame(target.seek_target)
            .map_err(|error| failure("seeking a frame", error))?;
        input = usize::try_from(offset)
            .ok()
            .and_then(|offset| data.get(offset..))
            .ok_or_else(cut_short)?;
    }
    if !advance(
        &mut decoder,
        &mut input,
        None,
        |event| matches!(event, Event::FrameHeader),
        "frame header parsing",
    )? {
        return Err(cut_short());
    }

    let mut channels = if single.is_none() {
        color_type.samples_per_pixel()
    } else {
        1
    };
    // A size that no memory holds is refused where the memory is asked for.
    let pixels = width.saturating_mul(height);
    let mut planes = Vec::with_capacity(1 + separate.len());
    if single.is_none() {
        planes.push(Samples::new(
            output.format,
            pixels.saturating_mul(channels),
        )?);
    }
    for _ in &separate {
        planes.push(Samples::new(output.format, pixels)?);
    }
    let whole = advance(
        &mut decoder,
        &mut input,
        Some(&mut buffers(&mut planes, height)),
        |event| matches!(event, Event::FrameComplete { .. }),
        "decode",
    )?;
    if !whole {
        let before: Vec<_> = planes
            .iter()
            .map(|plane| match plane {
                Samples::F32(samples) => Some(samples.clone()),
                _ => None,
            })
            .collect();
        decoder
            .flush_pixels(&mut buffers(&mut planes, height), None)
            .map_err(|error| failure("decode", error))?;
        for (plane, before) in planes.iter_mut().zip(before) {
            plane.undo_empty_flush(before);
        }
        if planes.iter().all(Samples::is_blank) {
            return Err(cut_short());
        }
    }
    for plane in &mut planes {
        restore_integers(plane, &output);
    }

    let mut planes = planes.into_iter();
    let mut samples = planes
        .next()
        .ok_or_else(|| DecodeError::new("JPEG XL image has no channels"))?;
    if let Wanted::Stored = wanted {
        let planes: Vec<Samples> = planes.collect();
        let extra = planes.len();
        samples = interleave(samples, channels, planes)?;
        channels += extra;
    } else if let (None, Some(black)) = (single, planes.next()) {
        apply_black(&mut samples, channels, &black, output.type_max);
    }

    let metadata = match wanted {
        Wanted::Stored => Vec::new(),
        Wanted::Shown { .. } => describe(&Description {
            info: &info,
            boxes,
            profile: decoder.embedded_color_profile(),
            shown_in: decoder.output_color_profile(),
            frames: &frames,
            frame,
            extras: &further
                .iter()
                .map(|&at| (info.extra_channels[at].ec_type, &extras[at]))
                .collect::<Vec<_>>(),
            channel,
            grayscale,
            channels,
            divides_alpha,
            cut: !whole,
            all_frames,
        }),
    };
    let shows_colors =
        matches!(wanted, Wanted::Shown { .. }) && single.is_none() && black.is_none();
    let display_profile = decoder
        .output_color_profile()
        .filter(|_| shows_colors && output.sample_format == 1)
        .and_then(|profile| display_profile(profile, &info))
        .unwrap_or_default();
    Ok(JxlImage {
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        bits_per_sample: output.bits_per_sample,
        sample_format: output.sample_format,
        type_max: output.type_max,
        source_numeric_type: output.source_numeric_type,
        samples,
        cut: !whole,
        metadata,
        display_profile,
    })
}

/// Interleaves `planes` behind the `channels` samples of every pixel of `base`.
fn interleave(
    base: Samples,
    channels: usize,
    planes: Vec<Samples>,
) -> Result<Samples, DecodeError> {
    fn join<T: Copy>(
        base: &[T],
        channels: usize,
        planes: Option<Vec<Vec<T>>>,
        blank: T,
    ) -> Result<Vec<T>, DecodeError> {
        let planes = planes.ok_or_else(|| DecodeError::new("JPEG XL channels differ in type"))?;
        let all = channels + planes.len();
        let mut joined = filled(base.len() / channels * all, blank)?;
        for (pixel, stored) in joined
            .chunks_exact_mut(all)
            .zip(base.chunks_exact(channels))
        {
            pixel[..channels].copy_from_slice(stored);
        }
        for (at, plane) in planes.iter().enumerate() {
            for (pixel, &sample) in joined.chunks_exact_mut(all).zip(plane) {
                pixel[channels + at] = sample;
            }
        }
        Ok(joined)
    }
    macro_rules! join_as {
        ($type:ident, $base:expr, $blank:expr) => {{
            let planes = planes.into_iter().map(|plane| match plane {
                Samples::$type(plane) => Some(plane),
                _ => None,
            });
            Samples::$type(join(&$base, channels, planes.collect(), $blank)?)
        }};
    }
    if planes.is_empty() {
        return Ok(base);
    }
    Ok(match base {
        Samples::U8(base) => join_as!(U8, base, 0),
        Samples::U16(base) => join_as!(U16, base, 0),
        Samples::F32(base) => join_as!(F32, base, 0.0),
    })
}

/// Paints the black ink over the other three. JPEG XL stores paper as the
/// maximum in all four, so what is left of the light is their product.
fn apply_black(samples: &mut Samples, channels: usize, black: &Samples, type_max: f64) {
    fn paint<T: Copy>(samples: &mut [T], channels: usize, black: &[T], darken: impl Fn(T, T) -> T) {
        for (pixel, &black) in samples.chunks_exact_mut(channels).zip(black) {
            for ink in &mut pixel[..3] {
                *ink = darken(*ink, black);
            }
        }
    }
    let max = type_max as u32;
    let product =
        |a: u32, b: u32| (u64::from(a) * u64::from(b) + u64::from(max / 2)) / u64::from(max);
    match (samples, black) {
        (Samples::U8(samples), Samples::U8(black)) => {
            paint(samples, channels, black, |ink, black| {
                product(ink.into(), black.into()) as u8
            });
        }
        (Samples::U16(samples), Samples::U16(black)) => {
            paint(samples, channels, black, |ink, black| {
                product(ink.into(), black.into()) as u16
            });
        }
        (Samples::F32(samples), Samples::F32(black)) => {
            let max = type_max as f32;
            paint(samples, channels, black, |ink, black| ink * black / max);
        }
        _ => {}
    }
}

/// Name and depth of every extra channel. jxl-rs reports the kind only; the
/// rest is read from the header, unless that disagrees with it.
fn describe_extras(info: &JxlBasicInfo, boxes: &Boxes) -> Vec<ExtraInfo> {
    let kinds = || info.extra_channels.iter().map(|c| c.ec_type as u32);
    if info.extra_channels.is_empty() {
        return Vec::new();
    }
    extra_channels(boxes)
        .filter(|read| read.iter().map(|extra| extra.kind).eq(kinds()))
        .unwrap_or_else(|| {
            kinds()
                .map(|kind| ExtraInfo {
                    kind,
                    depth: JxlBitDepth::Float {
                        bits_per_sample: 32,
                        exponent_bits_per_sample: 8,
                    },
                    name: String::new(),
                })
                .collect()
        })
}

fn kind_name(kind: ExtraChannel) -> &'static str {
    match kind {
        ExtraChannel::Alpha => "Alpha",
        ExtraChannel::Depth => "Depth",
        ExtraChannel::SpotColor => "Spot color",
        ExtraChannel::SelectionMask => "Selection mask",
        ExtraChannel::Black => "Black ink",
        ExtraChannel::CFA => "Color filter array",
        ExtraChannel::Thermal => "Thermal",
        _ => "Extra channel",
    }
}

/// `Depth`, `Depth: "left eye"`, or `Extra channel 2` where a kind repeats.
fn channel_labels(extras: &[(ExtraChannel, &ExtraInfo)]) -> Vec<String> {
    extras
        .iter()
        .enumerate()
        .map(|(at, (kind, extra))| {
            let same = |other: &&(ExtraChannel, &ExtraInfo)| other.0 == *kind;
            let mut label = kind_name(*kind).to_string();
            if !extra.name.is_empty() {
                return if label == "Extra channel" || label.eq_ignore_ascii_case(&extra.name) {
                    extra.name.clone()
                } else {
                    format!("{label}: {}", extra.name)
                };
            }
            if extras.iter().filter(same).count() > 1 {
                label += &format!(" {}", extras[..=at].iter().filter(same).count());
            }
            label
        })
        .collect()
}

fn color_encoding_name(encoding: &JxlColorEncoding) -> String {
    let transfer = |function: &JxlTransferFunction| match function {
        JxlTransferFunction::BT709 => "BT.709 curve".to_string(),
        JxlTransferFunction::Linear => "linear".to_string(),
        JxlTransferFunction::SRGB => "sRGB curve".to_string(),
        JxlTransferFunction::PQ => "PQ".to_string(),
        JxlTransferFunction::DCI => "DCI curve".to_string(),
        JxlTransferFunction::HLG => "HLG".to_string(),
        JxlTransferFunction::Gamma(gamma) => format!("gamma {:.2}", 1.0 / gamma),
    };
    let white = |white: &JxlWhitePoint| match white {
        JxlWhitePoint::D65 => String::new(),
        JxlWhitePoint::E => ", white point E".to_string(),
        JxlWhitePoint::DCI => ", DCI white point".to_string(),
        JxlWhitePoint::Chromaticity { wx, wy } => format!(", white point {wx:.4}, {wy:.4}"),
    };
    match encoding {
        JxlColorEncoding::RgbColorSpace {
            white_point: JxlWhitePoint::D65,
            primaries: JxlPrimaries::SRGB,
            transfer_function: JxlTransferFunction::SRGB,
            ..
        } => "sRGB".to_string(),
        JxlColorEncoding::RgbColorSpace {
            white_point: JxlWhitePoint::D65,
            primaries: JxlPrimaries::P3,
            transfer_function: JxlTransferFunction::SRGB,
            ..
        } => "Display P3".to_string(),
        JxlColorEncoding::RgbColorSpace {
            white_point,
            primaries,
            transfer_function,
            ..
        } => {
            let primaries = match primaries {
                JxlPrimaries::SRGB => "sRGB primaries",
                JxlPrimaries::BT2100 => "BT.2100",
                JxlPrimaries::P3 => "P3 primaries",
                JxlPrimaries::Chromaticities { .. } => "custom primaries",
            };
            let curve = transfer(transfer_function);
            format!("{primaries}, {curve}{}", white(white_point))
        }
        JxlColorEncoding::GrayscaleColorSpace {
            white_point,
            transfer_function,
            ..
        } => format!(
            "grayscale, {}{}",
            transfer(transfer_function),
            white(white_point)
        ),
        JxlColorEncoding::XYB { .. } => "XYB".to_string(),
    }
}

fn profile_name(profile: &JxlColorProfile) -> String {
    match profile {
        JxlColorProfile::Simple(encoding) => color_encoding_name(encoding),
        JxlColorProfile::Icc(profile) => {
            icc_description(profile).unwrap_or_else(|| "ICC profile".to_string())
        }
    }
}

/// The ICC profile the viewer shows integer samples with. Not for sRGB, which
/// they are taken for anyway, nor for PQ and HLG: a profile would show those
/// at a hundredth of the brightness they are meant for.
fn display_profile(profile: &JxlColorProfile, info: &JxlBasicInfo) -> Option<Vec<u8>> {
    if profile.same_color_encoding(&JxlColorProfile::Simple(JxlColorEncoding::srgb(false)))
        || matches!(
            profile.transfer_function(),
            Some(JxlTransferFunction::PQ | JxlTransferFunction::HLG)
        )
    {
        return None;
    }
    let icc = profile.try_as_icc(info.tone_mapping.intensity_target)?;
    Some(icc.into_owned())
}

struct Description<'a> {
    info: &'a JxlBasicInfo,
    boxes: &'a Boxes<'a>,
    profile: Option<&'a JxlColorProfile>,
    /// What the samples were converted to, the same unless the file is lossy.
    shown_in: Option<&'a JxlColorProfile>,
    frames: &'a [VisibleFrameInfo],
    frame: usize,
    /// The channels to look at beside the picture itself.
    extras: &'a [(ExtraChannel, &'a ExtraInfo)],
    channel: usize,
    grayscale: bool,
    channels: usize,
    divides_alpha: bool,
    cut: bool,
    /// The file does not end after the last of `frames`.
    all_frames: bool,
}

fn text(value: impl Into<String>) -> JsonValue {
    JsonValue::Str(value.into())
}

fn number(value: usize) -> JsonValue {
    JsonValue::Num(value as f64)
}

/// Whether a frame is shown for a time; a page is not.
fn plays(frame: &VisibleFrameInfo) -> bool {
    (1..u32::MAX).contains(&frame.duration_ticks)
}

/// Frames per second on average, of an animation.
fn frame_rate(frames: &[VisibleFrameInfo]) -> Option<f64> {
    let playing = || frames.iter().filter(|frame| plays(frame));
    let duration: f64 = playing().map(|frame| frame.duration_ms).sum();
    let rate = playing().count() as f64 * 1000.0 / duration;
    (duration > 0.0 && rate.is_finite()).then(|| (rate * 1000.0).round() / 1000.0)
}

/// Name of a frame and when it begins.
fn frame_label(frames: &[VisibleFrameInfo], at: usize) -> String {
    let name = &frames[at].name;
    if !frames.iter().any(plays) {
        return name.clone();
    }
    let start = frames[..at]
        .iter()
        .map(|frame| frame.duration_ms)
        .sum::<f64>()
        + 0.0;
    let time = seconds_text(start / 1000.0);
    if name.is_empty() {
        time
    } else {
        format!("{name} ({time})")
    }
}

fn describe(about: &Description) -> Vec<(String, JsonValue)> {
    let Description {
        info,
        boxes,
        frames,
        extras,
        ..
    } = about;
    let mut fields: Vec<(&str, JsonValue)> = Vec::new();
    // What the file is made with. A lossless file and one with few losses
    // cannot be told apart by their headers.
    let coding = match (boxes.from_jpeg, info.uses_original_profile) {
        (true, _) => "JPEG XL (repacked JPEG, lossless)",
        (_, false) => "JPEG XL (lossy)",
        _ => "JPEG XL",
    };
    fields.push(("compression", text(coding)));
    fields.push((
        "storedBitsPerSample",
        JsonValue::Num(info.bit_depth.bits_per_sample().into()),
    ));
    if let (Some(profile), Some(shown_in)) = (about.profile, about.shown_in) {
        let (stored, shown) = (profile_name(profile), profile_name(shown_in));
        fields.push((
            "colorSpace",
            text(if stored == shown {
                shown
            } else {
                format!("{shown}, converted from {stored}")
            }),
        ));
    }
    // 255 is what every picture for ordinary displays says.
    if info.tone_mapping.intensity_target != 255.0 {
        fields.push((
            "peakNits",
            JsonValue::Num(info.tone_mapping.intensity_target.into()),
        ));
    }
    let premultiplied = about.channel == 0 && has_associated_alpha(info);
    if premultiplied {
        fields.push((
            "alpha",
            text(if about.divides_alpha {
                "premultiplied in the file, divided out here"
            } else {
                "premultiplied, shown on black"
            }),
        ));
    }
    if about.channel == 0 && !about.grayscale && info.extra_channels.iter().any(is_black) {
        fields.push((
            "photometric",
            text("CMYK, shown as RGB without its profile"),
        ));
    }
    if matches!(
        info.bit_depth,
        JxlBitDepth::Int {
            bits_per_sample: 25..
        }
    ) {
        fields.push((
            "scale",
            text("0 to 1: float32 cannot hold integers of this size"),
        ));
    }
    // Colours that were multiplied by it already need no further opacity.
    let has_alpha = matches!(about.channels, 2 | 4) && (!premultiplied || about.divides_alpha);
    fields.push(("extraSamplesAreAlpha", JsonValue::Bool(has_alpha)));

    let mut selectors = Vec::new();
    let mut selected = JsonValue::obj();
    let mut select = |name: &str, size: usize, value: usize, label: (&str, JsonValue)| {
        selectors.push(JsonValue::Obj(vec![
            ("name".to_string(), text(name)),
            ("size".to_string(), number(size)),
            ("value".to_string(), number(value)),
            (label.0.to_string(), label.1),
        ]));
        selected.push((name.to_string(), number(value)));
    };
    if frames.len() > 1 {
        let label = text(frame_label(frames, about.frame));
        select("Frame", frames.len(), about.frame, ("valueLabel", label));
        if let Some(rate) = frame_rate(frames) {
            fields.push(("frameRate", JsonValue::Num(rate)));
        }
    }
    if !extras.is_empty() {
        let picture = if about.grayscale { "Gray" } else { "Color" };
        let labels = std::iter::once(picture.to_string())
            .chain(channel_labels(extras))
            .map(JsonValue::Str)
            .collect();
        let labels = JsonValue::Arr(labels);
        select(
            "Channel",
            extras.len() + 1,
            about.channel,
            ("labels", labels),
        );
    }
    if !selectors.is_empty() {
        fields.push(("selectors", JsonValue::Arr(selectors)));
        fields.push(("selectedIndices", JsonValue::Obj(selected)));
    }
    #[cfg(feature = "tiff")]
    if let Some(tags) = boxes
        .exif()
        .and_then(|exif| super::json_value::parse(&crate::extract_exif_tags(&exif)).ok())
    {
        fields.push(("tags", tags));
    }
    let warning = if about.cut {
        Some("parts of the picture are missing or less sharp than they should be")
    } else if !about.all_frames {
        Some("further frames may be missing")
    } else {
        None
    };
    if let Some(warning) = warning {
        let warning = format!("The JPEG XL file is cut short or damaged: {warning}.");
        fields.push(("decodeWarning", text(warning)));
    }
    fields
        .into_iter()
        .map(|(name, value)| (name.to_string(), value))
        .collect()
}

/// The position requested for the selector `name`, or the first.
fn option_index(options: &JsonValue, name: &str) -> usize {
    options
        .get("indices")
        .and_then(|indices| indices.get(name))
        .and_then(JsonValue::as_num)
        .map_or(0, |value| value.max(0.0) as usize)
}

/// A standalone file, at the frame and channel that `options_json` names
/// (`{"indices":{"Frame":2,"Channel":1}}`).
pub(crate) fn decode_shown(data: &[u8], options_json: &str) -> Result<JxlImage, DecodeError> {
    let options = super::json_value::parse(options_json).unwrap_or(JsonValue::Null);
    decode(
        data,
        Wanted::Shown {
            frame: option_index(&options, "Frame"),
            channel: option_index(&options, "Channel"),
        },
    )
}

impl JxlImage {
    pub(crate) fn metadata_json(&mut self) -> String {
        to_json_string(&JsonValue::Obj(std::mem::take(&mut self.metadata)))
    }
}

#[cfg(test)]
mod tests {
    use super::{decode, decode_once, decode_shown, read_boxes, JxlImage, Samples, Wanted};
    use crate::formats::json_value::{to_json_string, JsonValue};

    /// One TIFF compression 50002 strip (5120×12 float32 depth) written by
    /// libjxl ≤ 0.12, whose gradient-only fast path clamped the gradient
    /// property. Per the specification it fails to decode; the expected values
    /// are djxl 0.12's output, hashed as FNV-1a over the f32 bits with every
    /// NaN counted as 0x7fc00000.
    #[test]
    fn decodes_legacy_libjxl_gradient_property() {
        let encoded = include_bytes!("../../../../test-samples/jxl_legacy_gradient_f32.jxl");
        assert!(decode_once(encoded, &read_boxes(encoded), Wanted::Stored, false).is_err());

        let decoded = decode_shown(encoded, "{}").expect("legacy retry decodes");
        let Samples::F32(samples) = &decoded.samples else {
            panic!("float samples expected");
        };
        assert_eq!(
            (decoded.width, decoded.height, decoded.channels),
            (5120, 12, 1)
        );
        let mut hash = 0xcbf2_9ce4_8422_2325_u64;
        let mut finite = 0;
        for value in samples {
            let bits = if value.is_nan() {
                0x7fc0_0000
            } else {
                finite += 1;
                value.to_bits()
            };
            hash = (hash ^ u64::from(bits)).wrapping_mul(0x0000_0100_0000_01b3);
        }
        assert_eq!(finite, 11_955);
        assert_eq!(hash, 0x12af_a16b_d5fd_208f);
    }

    macro_rules! sample_file {
        ($name:literal) => {
            include_bytes!(concat!("../../../../test-samples/jxl/", $name)).as_slice()
        };
    }

    fn shown(data: &[u8], options: &str) -> JxlImage {
        match decode_shown(data, options) {
            Ok(image) => image,
            Err(error) => panic!("{}", error.message()),
        }
    }

    fn values(image: &JxlImage) -> Vec<f32> {
        match &image.samples {
            Samples::U8(samples) => samples.iter().map(|&sample| sample.into()).collect(),
            Samples::U16(samples) => samples.iter().map(|&sample| sample.into()).collect(),
            Samples::F32(samples) => samples.clone(),
        }
    }

    fn described(image: &JxlImage) -> String {
        to_json_string(&JsonValue::Obj(image.metadata.clone()))
    }

    #[test]
    fn keeps_the_stored_integers() {
        let image = shown(sample_file!("int16.jxl"), "{}");
        assert_eq!(values(&image)[..4], [5613.0, 15519.0, 52512.0, 38152.0]);
        assert_eq!((image.bits_per_sample, image.type_max), (16, 65535.0));
        // More than 16 bits, of which float32 still holds every one.
        let image = shown(sample_file!("int20.jxl"), "{}");
        assert_eq!(
            values(&image)[..4],
            [89810.0, 248_314.0, 840_196.0, 610_441.0]
        );
        assert_eq!((image.bits_per_sample, image.type_max), (20, 1_048_575.0));
        assert_eq!(image.source_numeric_type, "uint32");
    }

    #[test]
    fn turns_the_picture_upright() {
        let upright = shown(sample_file!("orientation1.jxl"), "{}");
        let turned = shown(sample_file!("orientation6.jxl"), "{}");
        assert_eq!((upright.width, upright.height), (100, 256));
        assert_eq!((turned.width, turned.height), (256, 100));
        let (upright, turned) = (values(&upright), values(&turned));
        for (at, pixel) in turned.as_chunks::<3>().0.iter().enumerate() {
            let (x, y) = (at % 256, at / 256);
            let from = ((255 - x) * 100 + y) * 3;
            assert_eq!(pixel, &upright[from..from + 3], "at {x}, {y}");
        }
    }

    #[test]
    fn steps_through_the_frames() {
        let file = sample_file!("animation6.jxl");
        let first = shown(file, "{}");
        assert!(described(&first).contains(r#""name":"Frame","size":6,"value":0"#));
        let second = shown(file, r#"{"indices":{"Frame":1}}"#);
        assert!(described(&second).contains(r#""selectedIndices":{"Frame":1}"#));
        assert_ne!(values(&first), values(&second));
        // Past the end is the last one.
        let last = shown(file, r#"{"indices":{"Frame":99}}"#);
        assert!(described(&last).contains(r#""selectedIndices":{"Frame":5}"#));
    }

    #[test]
    fn shows_the_channels_beyond_the_colours() {
        let file = sample_file!("g16_depthf16.jxl");
        let gray = shown(file, "{}");
        assert!(described(&gray).contains(r#""labels":["Gray","Depth"]"#));
        assert_eq!((gray.channels, gray.bits_per_sample), (1, 16));
        let depth = shown(file, r#"{"indices":{"Channel":1}}"#);
        assert_eq!((depth.channels, depth.sample_format), (1, 3));
        assert_eq!(values(&depth)[..4], [2041.0, -2556.0, 418.0, -568.0]);
    }

    #[test]
    fn paints_black_ink() {
        let image = shown(sample_file!("cmyk_konly.jxl"), "{}");
        assert_eq!((image.width, image.height, image.channels), (96, 64, 3));
        for (at, pixel) in values(&image).as_chunks::<3>().0.iter().enumerate() {
            let inked = (24..72).contains(&(at % 96)) && (16..48).contains(&(at / 96));
            assert_eq!(pixel, &[if inked { 0.0 } else { 255.0 }; 3]);
        }
    }

    #[test]
    fn divides_premultiplied_integers_by_their_alpha() {
        let image = shown(sample_file!("rgba8_premul.jxl"), "{}");
        assert_eq!((image.channels, image.cut), (4, false));
        assert!(described(&image).contains("premultiplied in the file"));
        let stored = decode(sample_file!("rgba8_premul.jxl"), Wanted::Stored)
            .unwrap_or_else(|error| panic!("{}", error.message()));
        for (shown, stored) in values(&image)
            .as_chunks::<4>()
            .0
            .iter()
            .zip(values(&stored).as_chunks::<4>().0)
        {
            assert_eq!(shown[3], stored[3]);
            for (colour, stored_colour) in shown[..3].iter().zip(stored) {
                let back = colour * shown[3] / 255.0;
                assert!((back - stored_colour).abs() <= 1.0 || shown[3] == 0.0);
            }
        }
    }

    #[test]
    fn hands_over_the_profile_of_other_colours_than_srgb() {
        let image = shown(sample_file!("cs_p3_xyb.jxl"), "{}");
        assert!(described(&image).contains(r#""colorSpace":"Display P3""#));
        assert_eq!(image.display_profile.get(36..40), Some(&b"acsp"[..]));
        let image = shown(sample_file!("extra_channels.jxl"), "{}");
        assert!(image.display_profile.is_empty());
    }

    #[cfg(feature = "tiff")]
    #[test]
    fn lists_the_exif_tags_of_plain_and_compressed_boxes() {
        for file in [sample_file!("exif.jxl"), sample_file!("exif_brob.jxl")] {
            let described = described(&shown(file, "{}"));
            assert!(described.contains(r#""tags":[{"#), "{described}");
        }
    }

    #[test]
    fn names_a_repacked_jpeg() {
        let image = shown(sample_file!("3x3_jpeg_recompression.jxl"), "{}");
        assert_eq!((image.width, image.height, image.channels), (3, 3, 3));
        assert!(described(&image).contains("repacked JPEG, lossless"));
    }

    #[test]
    fn shows_what_a_cut_file_holds() {
        let whole = include_bytes!("../../../../test-samples/jxl_legacy_gradient_f32.jxl");
        assert!(decode_shown(&whole[..20], "{}").is_err());
        let (full, cut) = (shown(whole, "{}"), shown(&whole[..12_000], "{}"));
        assert_eq!((full.cut, cut.cut), (false, true));
        assert!(described(&cut).contains("decodeWarning"));
        // A sample is the right one or not there at all.
        let mut found = 0;
        for (got, want) in values(&cut).iter().zip(values(&full)) {
            assert!(got.is_nan() || got.to_bits() == want.to_bits());
            found += usize::from(!got.is_nan());
        }
        assert!((1000..11_955).contains(&found), "{found} samples");
    }
}
