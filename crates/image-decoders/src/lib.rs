//! Reusable decoders for scientific, medical, HDR, and standard images.
//!
//! This crate contains byte parsing and pixel decoding only. It deliberately
//! has no JavaScript-facing API; applications provide their own native, WASM,
//! or FFI adapters around these Rust types.

use std::fmt;

/// Error returned when encoded bytes cannot be decoded.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DecodeError(String);

impl DecodeError {
    pub fn new(message: impl Into<String>) -> Self {
        Self(message.into())
    }

    pub fn message(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for DecodeError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.0)
    }
}

impl std::error::Error for DecodeError {}

#[cfg(any(feature = "demosaic", feature = "tiff"))]
mod demosaic;
#[cfg(any(feature = "demosaic", feature = "tiff"))]
pub use demosaic::{demosaic, develop_rows, pattern_from_name, DemosaicResult, Development};

/// Random access to an image held outside the decoder's address space.
/// Planners can read the directory and individual chunk headers without
/// first copying all the pixel data into WebAssembly.
#[cfg(any(feature = "exr", feature = "psd"))]
pub trait ImageBytes {
    /// The document's length in bytes.
    fn len(&self) -> usize;
    /// Whether the document has no bytes.
    fn is_empty(&self) -> bool {
        self.len() == 0
    }
    /// `length` bytes at `offset`; `offset + length` is within `len()`.
    fn read(&self, offset: usize, length: usize) -> std::borrow::Cow<'_, [u8]>;
}

#[cfg(any(feature = "exr", feature = "psd"))]
impl ImageBytes for [u8] {
    fn len(&self) -> usize {
        <[u8]>::len(self)
    }
    fn read(&self, offset: usize, length: usize) -> std::borrow::Cow<'_, [u8]> {
        std::borrow::Cow::Borrowed(&self[offset..offset + length])
    }
}

mod formats;
mod pipeline;
#[cfg(any(feature = "tiff", feature = "exr", feature = "png", feature = "hdr"))]
mod time;
#[cfg(feature = "tiff")]
pub use formats::tiff::region::{TiffRegion, TiffRegionResult, TiffRegionSource};
pub use pipeline::stats;

/// Reverse each complete sample without interpreting floating-point bits.
/// Fixed-width chunks allow vector shuffles for the common raster layouts.
pub fn swap_sample_bytes(data: &mut [u8], width: usize) {
    match width {
        0 | 1 => {}
        2 => data
            .as_chunks_mut::<2>()
            .0
            .iter_mut()
            .for_each(|word| word.reverse()),
        4 => data
            .as_chunks_mut::<4>()
            .0
            .iter_mut()
            .for_each(|word| word.reverse()),
        8 => data
            .as_chunks_mut::<8>()
            .0
            .iter_mut()
            .for_each(|word| word.reverse()),
        _ => data.chunks_exact_mut(width).for_each(<[u8]>::reverse),
    }
}

#[cfg(feature = "czi")]
use formats::czi::{
    czi_attachments_json, czi_header_json, czi_layout_json, czi_region_plan_json, decode_czi_impl,
    decode_czi_region_impl, decode_czi_tile_impl,
};
#[cfg(feature = "dicom")]
use formats::dicom::decode_dicom_impl;
#[cfg(feature = "tiff")]
use formats::exif::exif_tags_json;
#[cfg(feature = "exr")]
use formats::exr::decode_exr_impl;
#[cfg(feature = "fits")]
use formats::fits::decode_fits_impl;
#[cfg(feature = "hdr")]
use formats::hdr::decode_hdr_impl;
#[cfg(feature = "lif")]
use formats::lif::{decode_lif_impl, decode_lif_sparse};
#[cfg(feature = "nd2")]
use formats::nd2::{decode_nd2_impl, decode_nd2_sparse};
#[cfg(feature = "netcdf")]
use formats::netcdf::decode_netcdf_impl;
#[cfg(feature = "netpbm")]
use formats::netpbm::decode_ppm_impl;
#[cfg(feature = "npy")]
use formats::npy::{decode_npy_display_impl, decode_npy_impl};
#[cfg(feature = "pfm")]
use formats::pfm::decode_pfm_impl;
#[cfg(feature = "pfm")]
pub use formats::pfm::{parse_pfm_header, PfmHeader};
#[cfg(feature = "png")]
use formats::png::decode_png16_impl;
#[cfg(feature = "sdt")]
use formats::sdt::{decode_sdt_impl, sdt_curve};
#[cfg(feature = "tiff")]
use formats::tiff::decode_tiff_impl;

#[cfg(feature = "jpeg")]
use std::io::Cursor;
use std::mem;

/// Result type for TIFF decoding operations
#[cfg(feature = "tiff")]
pub struct TiffResult {
    width: u32,
    height: u32,
    channels: u32,
    bits_per_sample: u32,
    sample_format: u32, // 1=uint, 2=int, 3=float
    // Metadata fields
    compression: u32,
    predictor: u32,
    photometric_interpretation: u32,
    planar_configuration: u32,
    rows_per_strip: u32,
    strip_count: u32,
    strip_byte_count_total: u64,
    strip_byte_count_max: u64,
    tile_width: u32,
    tile_length: u32,
    tile_count: u32,
    direct_decode: bool,
    // Data stored as bytes, interpreted based on sample_format
    data: Vec<u8>,
    // Float representation used by the webview render pipeline. For float TIFFs
    // this avoids converting decoded f32 pixels to bytes and back again.
    data_f32: Vec<f32>,
    // The stored little-endian samples (int32, uint32 or float64), kept only
    // when the f32 carrier rounds at least one of them, so pixel readouts can
    // report the exact value. Integer samples move here from `data` in
    // `take_data_as_f32`; float64 samples are kept by the decoder.
    exact: Vec<u8>,
    // The index of every pixel of a palette page, one byte each or two
    // little-endian ones. `data` holds their colours.
    palette_index: Vec<u8>,
    // The tags call the JPEG data RGB, but it states that it is YCbCr.
    mislabeled_jpeg: bool,
    // How much of a damaged page could be read; `None` for a sound one.
    incomplete: Option<formats::tiff::partial::Incomplete>,
    // Computed statistics
    min_value: f64,
    max_value: f64,
    timing_metadata_ms: f64,
    timing_decode_ms: f64,
    timing_convert_ms: f64,
    timing_stats_ms: f64,
    timing_pack_ms: f64,
    // JSON array of every tag found in the main IFD, plus any Exif/GPS sub-IFD,
    // as `{"tag":<u16>,"name":"<Tag debug name>","group":"TIFF"|"Exif"|"GPS","value":"<string>"}`.
    all_tags_json: String,
    // OME-XML always lives in the first IFD's ImageDescription. Carry it with
    // every page result so restoring directly to a later page still has the
    // dataset's C/Z/T semantics without decoding page zero first.
    ome_xml: String,
    // GeoTIFF georeferencing (34735/34736/34737 unpacked, plus the model
    // transform from 33550+33922 or 34264) as JSON, or empty for a TIFF that
    // carries none. Computed per page like `ome_xml` above, because a
    // multi-page GeoTIFF's pages can sit at different resolutions.
    geo_json: String,
    // What the file's other images ARE — separate pages, pyramid overviews, or
    // masks — as JSON. See formats::tiff::pages. Whole-file, not per-page, so
    // every page result carries the same value.
    page_directory_json: String,
}

pub struct ExrResult {
    width: u32,
    height: u32,
    channels: u32,
    data_f32: Vec<f32>,
    channel_names_csv: String,
    displayed_channels_csv: String,
    format: u32,
    data_type: u32,
    timing_read_ms: f64,
    timing_pack_ms: f64,
    timing_total_ms: f64,
    // Min/max over the scanned channels, computed during the pack pass that
    // already walks every sample. Without these the webview re-scanned the
    // whole image in JavaScript purely to get the normalization range.
    data_min: f64,
    data_max: f64,
    // The integer samples, interleaved, of an image whose f32 samples cannot
    // hold them all; else empty.
    exact_u32: Vec<u32>,
    // JSON array of every EXR header attribute, in the same
    // {"tag","name","group","value"} shape as TiffResult.all_tags_json.
    all_tags_json: String,
    // The "Channels" selector (`selectors`/`selectedIndices`, as the
    // plane-navigated formats publish them) and the chosen group's label.
    metadata_json: String,
    // The displayed channels before interleaving, when the result was decoded
    // with `decode_exr_planar_fast`; `data_f32` is then empty until taken.
    #[cfg(feature = "exr")]
    planar: Option<formats::exr::ExrPlanar>,
}

/// Compressed blocks and metadata for the guarded parallel EXR ZIP16 path.
pub struct ExrZipPlan {
    pub width: u32,
    pub height: u32,
    pub data_y: i32,
    pub channel_name: String,
    /// Every channel, in the file's (block) order.
    pub channel_names: Vec<String>,
    /// Each channel's pixel type: 0 u32, 1 half, 2 float.
    pub channel_kinds: Vec<u32>,
    /// The displayed channels as indices into `channel_names` (-1: absent,
    /// shown as 1.0), as `decode_exr_fast` selects them.
    pub selection: Vec<i32>,
    pub displayed_names: Vec<String>,
    /// Where each block's compressed bytes start in the planned file, top to
    /// bottom.
    pub offsets: Vec<u32>,
    pub counts: Vec<u32>,
    pub y_coordinates: Vec<i32>,
    pub all_tags_json: String,
    /// As [`ExrResult::metadata_json`].
    pub metadata_json: String,
    /// The OpenEXR compression id of the blocks (3 ZIP16, 4 PIZ, ...).
    pub compression: u32,
    /// Scanlines per block (the last block may hold fewer).
    pub lines_per_block: u32,
    /// Blocks side by side: 1, or the tiles in a row of tiles.
    pub blocks_across: u32,
    /// The shown part's header, for [`decode_exr_blocks_selected`]. Empty for
    /// ZIP16 scanlines, which need none.
    pub header: Vec<u8>,
}

pub struct PngResult {
    width: u32,
    height: u32,
    channels: u32,
    bit_depth: u32,
    color_type: u32,
    data_u16: Vec<u16>,
    rows_present: u32,
    timing_read_info_ms: f64,
    timing_decode_ms: f64,
    timing_convert_ms: f64,
    timing_total_ms: f64,
}

pub struct HdrResult {
    channels: u32,
    data_f32: Vec<f32>,
    metadata_f64: Vec<f64>,
    all_tags_json: String,
}

/// Unified result type for every format whose decoder needs nothing beyond a
/// plain raster: PFM, NetPBM (PBM/PGM/PPM), NPY/NPZ, FITS, classic NetCDF and
/// DICOM. These used to be four near-identical structs (`PfmResult`,
/// `PpmResult`, `NpyResult`, `ScientificResult`) that each restated the same
/// handful of concepts in slightly different words; `DecodedArray` is the one
/// shape all six `decode_*_fast` entry points below return.
///
/// - `sample_format`: 1 = unsigned int, 2 = signed int, 3 = float (the same
///   TIFF convention `TiffResult.sample_format` already uses).
/// - `sample_kind`: which `take_data_as_*` getter actually holds data —
///   0 = `take_data_as_f32`, 1 = `take_data_as_u8`, 2 = `take_data_as_u16`,
///   3 = native-endian u16 bytes via `take_data_as_u8` (owned NetPBM display
///   fast path; avoids a second full-size WASM allocation).
///   The other two getters return an empty `Vec` for a given result.
/// - `format_label`: a human sub-variant string (e.g. "PGM (Binary)"); `""`
///   when the format has no such concept.
/// - `metadata_json`: a JSON object string (`formats/json_value.rs`), mirroring
///   the TS `metadata: Record<string, any>` shape; `"{}"` when the format has
///   no extra metadata.
pub struct DecodedArray {
    width: u32,
    height: u32,
    channels: u32,
    bits_per_sample: u32,
    sample_format: u32,
    type_min: f64,
    type_max: f64,
    source_numeric_type: String,
    sample_kind: u32,
    format_label: String,
    metadata_json: String,
    data_f32: Vec<f32>,
    data_u8: Vec<u8>,
    data_u16: Vec<u16>,
    /// Each sample at full precision, for readouts, when the float32
    /// carrier would round some of them (float64, 64-bit and large 32-bit
    /// integers); empty otherwise. Same layout as `data_f32`, except for a
    /// DICOM label map: its label numbers, beside the colours in `data_f32`.
    data_exact: Vec<f64>,
    /// After `narrow_integers`: how many u8 or u16 samples (`sample_kind`)
    /// are packed at the start of `data_f32`'s memory.
    packed_len: Option<usize>,
    source_data_offset: usize,
    can_reuse_source: bool,
    /// Guards the one-shot `take_data_as_*` contract below.
    taken: bool,
    /// Sample statistics, ported from `ImageStatsCalculator.calculateFloatStats`
    /// / `.calculateIntegerStats` (`media/modules/normalization-helper.ts`) and
    /// filled in by `finalize_stats()` below. See that method for why this is
    /// computed unconditionally rather than behind a "needs stats" flag.
    data_min: f64,
    data_max: f64,
    non_finite_count: f64,
    valid_count: f64,
}

impl DecodedArray {
    pub fn width(&self) -> u32 {
        self.width
    }

    pub fn height(&self) -> u32 {
        self.height
    }

    pub fn channels(&self) -> u32 {
        self.channels
    }

    pub fn bits_per_sample(&self) -> u32 {
        self.bits_per_sample
    }

    pub fn sample_format(&self) -> u32 {
        self.sample_format
    }

    pub fn type_min(&self) -> f64 {
        self.type_min
    }

    pub fn type_max(&self) -> f64 {
        self.type_max
    }

    pub fn source_numeric_type(&self) -> String {
        self.source_numeric_type.clone()
    }

    pub fn sample_kind(&self) -> u32 {
        self.sample_kind
    }

    pub fn format_label(&self) -> String {
        self.format_label.clone()
    }

    pub fn metadata_json(&self) -> String {
        self.metadata_json.clone()
    }

    pub fn data_min(&self) -> f64 {
        self.data_min
    }

    pub fn data_max(&self) -> f64 {
        self.data_max
    }

    pub fn non_finite_count(&self) -> f64 {
        self.non_finite_count
    }

    pub fn valid_count(&self) -> f64 {
        self.valid_count
    }

    /// Number of scalar samples in the active carrier. Used by the WASM
    /// adapter to copy directly into a transferred JavaScript buffer without
    /// first allocating another full-size typed array.
    pub fn data_len(&self) -> usize {
        if let Some(len) = self.packed_len {
            return len;
        }
        if self.can_reuse_source {
            return (self.width as usize)
                .saturating_mul(self.height as usize)
                .saturating_mul(self.channels as usize);
        }
        match self.sample_kind {
            1 => self.data_u8.len(),
            2 => self.data_u16.len(),
            3 => self.data_u8.len() / 2,
            _ => self.data_f32.len(),
        }
    }

    pub fn source_data_offset(&self) -> usize {
        self.source_data_offset
    }

    pub fn can_reuse_source(&self) -> bool {
        self.can_reuse_source
    }

    /// Release a decoded carrier when JavaScript can safely use a typed view
    /// of the original transferred source instead (plain native-endian f32
    /// NPY). This avoids copying the full raster out of WASM.
    pub fn discard_data(&mut self) {
        self.data_f32.clear();
        self.data_f32.shrink_to_fit();
        self.data_u8.clear();
        self.data_u8.shrink_to_fit();
        self.data_u16.clear();
        self.data_u16.shrink_to_fit();
        self.taken = true;
    }

    /// Moves the raster out as `Vec<f32>` (valid when `sample_kind == 0`).
    ///
    /// ONE-SHOT. The samples are moved rather than copied, because copying a
    /// multi-hundred-megabyte raster to satisfy a second caller would be a
    /// serious cost to pay for a mistake. A second call therefore CANNOT
    /// return the data — but it now fails loudly instead of handing back an
    /// empty `Vec`, which is what silently produced blank images and
    /// `undefined` samples twice in this project's history.
    pub fn take_data_as_f32(&mut self) -> Result<Vec<f32>, DecodeError> {
        self.claim("take_data_as_f32")?;
        Ok(mem::take(&mut self.data_f32))
    }

    /// Whether [`DecodedArray::take_exact_f64`] holds full-precision samples.
    pub fn has_exact(&self) -> bool {
        !self.data_exact.is_empty()
    }

    /// Moves the full-precision samples out: empty when the float32 carrier
    /// already holds every value exactly, or once taken.
    pub fn take_exact_f64(&mut self) -> Vec<f64> {
        mem::take(&mut self.data_exact)
    }

    /// Moves the raster out as `Vec<u8>` (valid when `sample_kind == 1`).
    /// One-shot; see [`DecodedArray::take_data_as_f32`].
    pub fn take_data_as_u8(&mut self) -> Result<Vec<u8>, DecodeError> {
        self.claim("take_data_as_u8")?;
        if let Some(len) = self.packed_len {
            return Ok(packed_samples(&mem::take(&mut self.data_f32), len).to_vec());
        }
        Ok(mem::take(&mut self.data_u8))
    }

    /// Moves the raster out as `Vec<u16>` (valid when `sample_kind == 2`).
    /// One-shot; see [`DecodedArray::take_data_as_f32`].
    pub fn take_data_as_u16(&mut self) -> Result<Vec<u16>, DecodeError> {
        self.claim("take_data_as_u16")?;
        if let Some(len) = self.packed_len {
            return Ok(packed_samples(&mem::take(&mut self.data_f32), len).to_vec());
        }
        Ok(mem::take(&mut self.data_u16))
    }

    /// `take_data_as_u8` for a caller that copies the samples itself: it gets
    /// to read them where they are, and they are released afterwards.
    ///
    /// # Errors
    ///
    /// The samples were already taken.
    pub fn with_data_as_u8<R>(&mut self, read: impl FnOnce(&[u8]) -> R) -> Result<R, DecodeError> {
        self.claim("with_data_as_u8")?;
        if let Some(len) = self.packed_len {
            return Ok(read(packed_samples(&mem::take(&mut self.data_f32), len)));
        }
        Ok(read(&mem::take(&mut self.data_u8)))
    }

    /// [`DecodedArray::with_data_as_u8`] for 16-bit samples.
    ///
    /// # Errors
    ///
    /// The samples were already taken.
    pub fn with_data_as_u16<R>(
        &mut self,
        read: impl FnOnce(&[u16]) -> R,
    ) -> Result<R, DecodeError> {
        self.claim("with_data_as_u16")?;
        if let Some(len) = self.packed_len {
            return Ok(read(packed_samples(&mem::take(&mut self.data_f32), len)));
        }
        Ok(read(&mem::take(&mut self.data_u16)))
    }

    /// Hands f32 samples of an unsigned 8- or 16-bit source over in that type
    /// instead (`sample_kind` 1 or 2), at a quarter or half the bytes. Every
    /// value must be the same in it: a rescaled CT with negative or
    /// fractional values, NaN for padding or an exact copy keeps f32. The
    /// samples are packed in place, so this needs no second raster.
    ///
    /// Returns whether the samples were narrowed.
    pub fn narrow_integers(&mut self) -> bool {
        let limit = match self.source_numeric_type.as_str() {
            "uint8" => f32::from(u8::MAX),
            "uint16" => f32::from(u16::MAX),
            _ => return false,
        };
        // An inverted display (MONOCHROME1) subtracts from the type range, so
        // the samples have to lie within it as well.
        if self.taken
            || self.sample_kind != 0
            || self.can_reuse_source
            || self.packed_len.is_some()
            || self.has_exact()
            || self.type_min < 0.0
            || self.type_max > f64::from(limit)
            || !integers_within(&self.data_f32, self.type_max as f32)
        {
            return false;
        }
        self.packed_len = Some(self.data_f32.len());
        if limit > f32::from(u8::MAX) {
            pack_samples::<u16, 2>(
                &mut self.data_f32,
                |value| value as u16,
                |[a, b]| u32::from(a) | u32::from(b) << 16,
            );
            self.sample_kind = 2;
        } else {
            pack_samples::<u8, 4>(&mut self.data_f32, |value| value as u8, u32::from_le_bytes);
            self.sample_kind = 1;
        }
        true
    }
}

/// Whether every sample is an integer in `0..=max` (and none is `-0.0`).
fn integers_within(samples: &[f32], max: f32) -> bool {
    // As an integer a negative sample's bits (or NaN's) exceed those of `max`.
    let fits = |value: f32| value.to_bits() <= max.to_bits() && value.trunc() == value;
    samples.chunks(4096).all(|block| {
        #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
        {
            use core::arch::wasm32::*;
            let (lanes, rest) = block.as_chunks::<4>();
            let limit = u32x4_splat(max.to_bits());
            let mut bad = u32x4_splat(0);
            for lane in lanes {
                // SAFETY: `lane` is 16 readable bytes; v128_load needs no alignment.
                let v = unsafe { v128_load(lane.as_ptr().cast()) };
                let whole = f32x4_convert_i32x4(i32x4_trunc_sat_f32x4(v));
                bad = v128_or(bad, v128_or(u32x4_gt(v, limit), f32x4_ne(whole, v)));
            }
            !v128_any_true(bad) && rest.iter().all(|&value| fits(value))
        }
        #[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
        block.iter().fold(true, |ok, &value| ok & fits(value))
    })
}

/// Packs samples as `BYTES`-wide integers in groups of 16 and returns how many
/// were done; the caller packs the rest.
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
fn pack_simd<const BYTES: usize>(samples: &mut [f32]) -> usize {
    use core::arch::wasm32::*;
    let groups = samples.len() / 16;
    let base = samples.as_mut_ptr();
    for group in 0..groups {
        // SAFETY: group * 16 + 15 < samples.len(). All four loads happen
        // before the stores, which end at or before the last sample loaded.
        unsafe {
            let from = base.add(group * 16);
            let ints = |i: usize| i32x4_trunc_sat_f32x4(v128_load(from.add(i * 4).cast::<v128>()));
            let (a, b, c, d) = (ints(0), ints(1), ints(2), ints(3));
            let (low, high) = (u16x8_narrow_i32x4(a, b), u16x8_narrow_i32x4(c, d));
            let to = base.cast::<u8>().add(group * 16 * BYTES).cast::<v128>();
            if BYTES == 1 {
                v128_store(to, u8x16_narrow_i16x8(low, high));
            } else {
                v128_store(to, low);
                v128_store(to.add(1), high);
            }
        }
    }
    groups * 16
}

/// Rewrites `samples` as `T`s packed `N` to an f32's four bytes, front first.
fn pack_samples<T: Copy + Default, const N: usize>(
    samples: &mut [f32],
    narrow: impl Fn(f32) -> T,
    word: impl Fn([T; N]) -> u32,
) {
    const BLOCK: usize = 1024;
    let mut narrowed = [T::default(); BLOCK];
    #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
    let done = if N == 4 {
        pack_simd::<1>(samples)
    } else {
        pack_simd::<2>(samples)
    };
    #[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
    let done = 0;
    let mut out = done / N;
    for start in (done..samples.len()).step_by(BLOCK) {
        let end = (start + BLOCK).min(samples.len());
        for (target, &value) in narrowed.iter_mut().zip(&samples[start..end]) {
            *target = narrow(value);
        }
        // The words of a block end where or before the block itself began to
        // be read, so nothing unread is overwritten.
        narrowed[end - start..].fill(T::default());
        let (groups, _) = narrowed.as_chunks::<N>();
        let words = (end - start).div_ceil(N);
        for (target, &group) in samples[out..out + words].iter_mut().zip(groups) {
            *target = f32::from_bits(word(group));
        }
        out += words;
    }
}

/// The first `len` packed samples in `words`, see `narrow_integers`.
fn packed_samples<T: PackedSample>(words: &[f32], len: usize) -> &[T] {
    // SAFETY: any bit pattern is a valid u8 or u16, the only `PackedSample`s,
    // and `align_to` keeps the slice within `words`. The prefix is empty
    // because neither needs more than f32's alignment.
    let (_, samples, _) = unsafe { words.align_to::<T>() };
    &samples[..len]
}

/// Unsigned types `narrow_integers` packs.
trait PackedSample: Copy {}
impl PackedSample for u8 {}
impl PackedSample for u16 {}

impl DecodedArray {
    /// Unsigned samples whose numeric range is `0..=type_max` (a 12-bit source
    /// keeps 4095, not the carrier's 65535). Up to 8 bits they become bytes.
    #[allow(dead_code)]
    pub(crate) fn from_u16(
        width: u32,
        height: u32,
        channels: u32,
        bits_per_sample: u32,
        type_max: f64,
        format_label: String,
        samples: Vec<u16>,
    ) -> Self {
        let bytes = bits_per_sample <= 8;
        let (data_u8, data_u16) = if bytes {
            (samples.into_iter().map(|v| v as u8).collect(), Vec::new())
        } else {
            (Vec::new(), samples)
        };
        DecodedArray {
            width,
            height,
            channels,
            bits_per_sample,
            sample_format: 1,
            type_min: 0.0,
            type_max,
            source_numeric_type: if bytes { "uint8" } else { "uint16" }.into(),
            sample_kind: if bytes { 1 } else { 2 },
            format_label,
            metadata_json: "{}".into(),
            data_f32: Vec::new(),
            data_u8,
            data_u16,
            data_exact: Vec::new(),
            packed_len: None,
            source_data_offset: 0,
            can_reuse_source: false,
            taken: false,
            data_min: 0.0,
            data_max: 0.0,
            non_finite_count: 0.0,
            valid_count: 0.0,
        }
        .finalize_stats()
    }

    #[allow(dead_code)]
    pub(crate) fn with_metadata(mut self, fields: &formats::json_value::JsonValue) -> Self {
        self.metadata_json = formats::json_value::to_json_string(fields);
        self
    }

    /// Enforces the one-shot contract shared by the three takers. The samples
    /// live in ONE of the three buffers, so claiming any of them consumes the
    /// result: asking for the wrong carrier is a caller bug too, and is better
    /// reported than answered with an empty array.
    fn claim(&mut self, method: &str) -> Result<(), DecodeError> {
        if self.taken {
            return Err(DecodeError::new(format!(
                "DecodedArray::{method} called more than once. The decoded samples are \
                 moved out on the first call, not copied. Take them once and reuse that \
                 array (media/modules/wasm-decoders.ts does this for every format)."
            )));
        }
        self.taken = true;
        Ok(())
    }

    /// Scans the samples once and fills `data_min`/`data_max`/`non_finite_count`/
    /// `valid_count`, ported from `ImageStatsCalculator.calculateFloatStats` /
    /// `.calculateIntegerStats` (`media/modules/normalization-helper.ts`) via
    /// the shared `pipeline::stats` helpers — same channel-scanning convention
    /// (`scan_channels`), same non-finite exclusion rules, same "no valid
    /// samples" min/max fallback (`extended = false` keeps +/-Infinity, which
    /// is what the render-time normalization range this feeds expects).
    ///
    /// Called by array/scientific decoders whose default auto-normalization
    /// consumes the range immediately. PFM and NetPBM deliberately use their
    /// `*_display_fast` entry points without this scan: both default to gamma
    /// mode, and their large RGB files showed that an unconditional pass was
    /// pure first-paint overhead. Their processors request Rust-backed stats
    /// lazily if the visualization mode changes.
    // Deliberately NOT gated on a list of features. Nearly every decoder ends
    // by calling this, the list went stale three times as formats moved
    // between builds, and each time the symptom was a feature combination that
    // simply did not compile. `allow(dead_code)` costs nothing here — the
    // linker drops it from a build that has no caller.
    #[allow(dead_code)]
    fn finalize_stats(mut self) -> Self {
        let stats = match self.sample_kind {
            1 => pipeline::stats::compute_image_range_uint(
                &self.data_u8,
                self.width,
                self.height,
                self.channels,
            ),
            2 => pipeline::stats::compute_image_range_uint(
                &self.data_u16,
                self.width,
                self.height,
                self.channels,
            ),
            _ => pipeline::stats::compute_image_range_f32(
                &self.data_f32,
                self.width,
                self.height,
                self.channels,
            ),
        };
        self.data_min = stats.min;
        self.data_max = stats.max;
        self.non_finite_count = stats.non_finite_count;
        self.valid_count = stats.valid_count;
        self
    }

    /// Take the range of the samples outside `low..=high`, which marks pixels
    /// that hold no data. The samples stay as they are, and so does the range
    /// when nothing else is left.
    #[cfg(feature = "dicom")]
    fn leave_out_of_range(&mut self, low: f32, high: f32) {
        let mut range: Option<(f32, f32)> = None;
        for &value in &self.data_f32 {
            if value.is_finite() && !(low..=high).contains(&value) {
                let (min, max) = range.unwrap_or((value, value));
                range = Some((min.min(value), max.max(value)));
            }
        }
        if let Some((min, max)) = range {
            self.data_min = f64::from(min);
            self.data_max = f64::from(max);
        }
    }

    #[allow(dead_code)]
    fn maybe_finalize_stats(self, compute_stats: bool) -> Self {
        if compute_stats {
            self.finalize_stats()
        } else {
            self
        }
    }

    #[cfg(any(feature = "npy", feature = "netpbm"))]
    fn with_precomputed_range(mut self, stats: pipeline::stats::ImageRange) -> Self {
        self.data_min = stats.min;
        self.data_max = stats.max;
        self.non_finite_count = stats.non_finite_count;
        self.valid_count = stats.valid_count;
        self
    }
}

#[cfg(any(
    feature = "jpeg2000",
    feature = "jpegxr",
    feature = "jxl",
    feature = "fits",
    feature = "netcdf",
    feature = "dicom",
    feature = "czi",
    feature = "nd2",
    feature = "lif",
    feature = "sdt"
))]
impl From<formats::scientific_common::ScientificParsed> for DecodedArray {
    fn from(p: formats::scientific_common::ScientificParsed) -> Self {
        DecodedArray {
            taken: false,
            width: p.width,
            height: p.height,
            channels: p.channels,
            bits_per_sample: p.bits_per_sample,
            sample_format: p.sample_format,
            type_min: p.type_min,
            type_max: p.type_max,
            source_numeric_type: p.source_numeric_type,
            sample_kind: 0,
            format_label: String::new(),
            metadata_json: p.metadata_json,
            data_exact: exact_if_rounded(p.exact, &p.data),
            data_f32: p.data,
            data_u8: Vec::new(),
            data_u16: Vec::new(),
            packed_len: None,
            source_data_offset: 0,
            can_reuse_source: false,
            data_min: 0.0,
            data_max: 0.0,
            non_finite_count: 0.0,
            valid_count: 0.0,
        }
        .finalize_stats()
    }
}

/// `exact` when it matches `carrier` in length and float32 rounds at least
/// one of its samples; otherwise nothing, so exact copies cost memory only
/// where a readout would differ.
#[allow(clippy::cast_possible_truncation, dead_code)] // the comparison is the rounding
pub(crate) fn exact_if_rounded(exact: Vec<f64>, carrier: &[f32]) -> Vec<f64> {
    let rounded = exact.len() == carrier.len()
        && exact
            .iter()
            .zip(carrier)
            .any(|(&e, &c)| !(e.is_nan() && c.is_nan()) && f64::from(c) != e);
    if rounded {
        exact
    } else {
        Vec::new()
    }
}

/// Whether f32 rounds any of the little-endian 32-bit integer `bytes`
/// that `carrier` holds converted, one value per four bytes.
#[allow(clippy::cast_possible_truncation)] // f32 -> i64 of an integer value
fn integer_samples_round(bytes: &[u8], signed: bool, carrier: &[f32]) -> bool {
    let (words, _) = bytes.as_chunks::<4>();
    words.len() == carrier.len()
        && words.iter().zip(carrier).any(|(word, &value)| {
            let exact = if signed {
                i64::from(i32::from_le_bytes(*word))
            } else {
                i64::from(u32::from_le_bytes(*word))
            };
            value as i64 != exact
        })
}

/// Small, format-neutral result used when a container (currently DICOM)
/// supplies an individual JPEG codestream to the shared Rust decoder.
#[cfg(feature = "jpeg")]
pub struct JpegResult {
    width: u32,
    height: u32,
    channels: u32,
    data_u8: Vec<u8>,
    /// Rows at the bottom that a stream cut short does not hold.
    missing_rows: u32,
}

#[cfg(feature = "jpeg")]
impl JpegResult {
    pub fn width(&self) -> u32 {
        self.width
    }

    pub fn height(&self) -> u32 {
        self.height
    }

    pub fn channels(&self) -> u32 {
        self.channels
    }

    pub fn take_data_as_u8(&mut self) -> Vec<u8> {
        mem::take(&mut self.data_u8)
    }
}

/// Decode a complete 8-bit JPEG codestream to its stored samples, YCbCr turned
/// into RGB. The standard leaves the last bit of the inverse DCT open; zune-jpeg
/// 0.5.17 and later give the same samples as libjpeg-turbo, on every sampling,
/// quality and coding process tested, which `jpeg_tests` and the
/// reference-reader corpus hold on to.
#[cfg(feature = "jpeg")]
pub fn decode_jpeg_fast(data: &[u8]) -> Result<JpegResult, DecodeError> {
    decode_jpeg_impl(data, None)
}

/// `decode_jpeg_fast`, but able to pin the output colorspace.
///
/// zune-jpeg's default expands a single-component (greyscale) JPEG to three
/// RGB channels. That suits the callers that hand the result straight to a
/// canvas, but not DICOM: a MONOCHROME2 dataset declares one sample per pixel,
/// and three would disagree with every other tag in the file. Passing the
/// dataset's own SamplesPerPixel keeps the decode honest to the container.
#[cfg(feature = "jpeg")]
pub fn decode_jpeg_with_channels(data: &[u8], channels: u32) -> Result<JpegResult, DecodeError> {
    let colorspace = match channels {
        1 => zune_jpeg::zune_core::colorspace::ColorSpace::Luma,
        3 => zune_jpeg::zune_core::colorspace::ColorSpace::RGB,
        _ => {
            return Err(DecodeError::new(format!(
                "JPEG: {} samples per pixel is not a baseline JPEG output",
                channels
            )))
        }
    };
    decode_jpeg_impl(data, Some(colorspace))
}

/// A copy of a JPEG stream whose Adobe APP14 segments shorter than the 12
/// bytes the transform flag needs are relabelled APP15, which decoders skip.
/// None when there is no such segment.
#[cfg(feature = "jpeg")]
fn without_short_app14(data: &[u8]) -> Option<Vec<u8>> {
    let mut repaired: Option<Vec<u8>> = None;
    let mut i = 2usize;
    while data.get(..2) == Some(&[0xff, 0xd8]) && i + 4 <= data.len() && data[i] == 0xff {
        let marker = data[i + 1];
        if marker == 0xff {
            i += 1;
            continue;
        }
        if marker == 0xda || marker == 0xd9 {
            break;
        }
        let length = usize::from(u16::from_be_bytes([data[i + 2], data[i + 3]]));
        if marker == 0xee && length < 14 {
            repaired.get_or_insert_with(|| data.to_vec())[i + 1] = 0xef;
        }
        i += 2 + length;
    }
    repaired
}

#[cfg(feature = "jpeg")]
fn decode_jpeg_impl(
    data: &[u8],
    colorspace: Option<zune_jpeg::zune_core::colorspace::ColorSpace>,
) -> Result<JpegResult, DecodeError> {
    use zune_jpeg::JpegDecoder;

    let mut options = zune_jpeg::zune_core::options::DecoderOptions::default();
    if let Some(colorspace) = colorspace {
        options = options.jpeg_set_out_colorspace(colorspace);
    }
    // Any side the format can state, such as a line scan of 20,000 columns,
    // while the pixel count stays within the decoder's own limit.
    let pixels = options.max_width() * options.max_height();
    if let Some((width, height)) = jpeg_frame_size(data) {
        if width * height <= pixels {
            options = options
                .set_max_width(options.max_width().max(width))
                .set_max_height(options.max_height().max(height));
        }
    }
    let mut decoder = JpegDecoder::new_with_options(Cursor::new(data), options);
    let pixels = match decoder.decode() {
        Ok(pixels) => pixels,
        // libjpeg ignores an Adobe APP14 too short to hold its transform
        // flag, zune-jpeg refuses the stream. Retry without it.
        Err(error) => match without_short_app14(data) {
            Some(repaired) => return decode_jpeg_impl(&repaired, colorspace),
            None => return Err(DecodeError::new(format!("JPEG decode failed: {:?}", error))),
        },
    };
    let info = decoder
        .info()
        .ok_or_else(|| DecodeError::new("JPEG: missing image info"))?;
    let pixel_count = (info.width as usize).saturating_mul(info.height as usize);
    if pixel_count == 0 || pixels.len() % pixel_count != 0 {
        return Err(DecodeError::new("JPEG: invalid decoded dimensions"));
    }
    let channels = (pixels.len() / pixel_count) as u32;
    if channels != 1 && channels != 3 && channels != 4 {
        return Err(DecodeError::new("JPEG: unsupported decoded channel count"));
    }
    Ok(JpegResult {
        width: info.width as u32,
        height: info.height as u32,
        channels,
        data_u8: pixels,
        missing_rows: missing_jpeg_rows(data, options, info.height as u32),
    })
}

/// What to tell the user about a JPEG whose data ends early; empty for a
/// complete one, which costs only a look for its end marker.
#[cfg(feature = "jpeg")]
pub fn jpeg_damage_note(data: &[u8]) -> String {
    let Some((_, height)) = jpeg_frame_size(data) else {
        return String::new();
    };
    // A cut progressive file lacks detail everywhere, not rows at the bottom.
    let progressive = formats::ljpeg::segments(data).any(|(marker, _)| marker == 0xc2);
    if progressive && jpeg_scan_without_end(data) {
        return formats::ljpeg::cut_short(height as u32, height as u32);
    }
    let options = zune_jpeg::zune_core::options::DecoderOptions::default();
    match missing_jpeg_rows(data, options, height as u32) {
        0 => String::new(),
        missing => formats::ljpeg::cut_short(missing, height as u32),
    }
}

/// Width and height the frame header states.
#[cfg(feature = "jpeg")]
fn jpeg_frame_size(data: &[u8]) -> Option<(usize, usize)> {
    let (_, body) = formats::ljpeg::segments(data).find(|(marker, _)| {
        matches!(marker, 0xc0..=0xcf) && !matches!(marker, 0xc4 | 0xc8 | 0xcc)
    })?;
    let side = |at: usize| {
        Some(usize::from(u16::from_be_bytes([
            *body.get(at)?,
            *body.get(at + 1)?,
        ])))
    };
    Some((side(3)?, side(1)?))
}

/// Whether no end marker follows the first scan. A thumbnail before it has one
/// of its own.
#[cfg(feature = "jpeg")]
fn jpeg_scan_without_end(data: &[u8]) -> bool {
    formats::ljpeg::segments(data)
        .find(|(marker, _)| *marker == 0xda)
        .map(|(_, body)| body.as_ptr() as usize - data.as_ptr() as usize)
        .is_some_and(|scan| {
            !data[scan..]
                .windows(2)
                .rev()
                .any(|pair| pair == [0xff, 0xd9])
        })
}

/// How many rows at the bottom of a sequential JPEG are filler because the
/// data ends early. The decoder fills them in silence, so a stream without its
/// end marker is decoded once more, strictly, which stops at the gap.
#[cfg(feature = "jpeg")]
fn missing_jpeg_rows(
    data: &[u8],
    options: zune_jpeg::zune_core::options::DecoderOptions,
    height: u32,
) -> u32 {
    if !jpeg_scan_without_end(data) {
        return 0;
    }
    let closed = [data, &[0xff, 0xd9]].concat();
    let mut decoder = zune_jpeg::JpegDecoder::new_with_options(
        Cursor::new(&closed),
        options.set_strict_mode(true),
    );
    match decoder.decode() {
        Err(zune_jpeg::errors::DecodeErrors::ExhaustedData) => {
            height.saturating_sub(decoder.decoded_scanlines().unwrap_or(0) as u32)
        }
        // Whole, or refused for another reason than a gap.
        _ => 0,
    }
}

impl HdrResult {
    pub fn channels(&self) -> u32 {
        self.channels
    }

    pub fn all_tags_json(&self) -> String {
        self.all_tags_json.clone()
    }

    pub fn take_data_as_f32(&mut self) -> Vec<f32> {
        mem::take(&mut self.data_f32)
    }

    pub fn take_metadata_as_f64(&mut self) -> Vec<f64> {
        mem::take(&mut self.metadata_f64)
    }
}

impl PngResult {
    /// Rows the file holds; the others are 0.
    pub fn rows_present(&self) -> u32 {
        self.rows_present
    }

    pub fn width(&self) -> u32 {
        self.width
    }

    pub fn height(&self) -> u32 {
        self.height
    }

    pub fn channels(&self) -> u32 {
        self.channels
    }

    pub fn bit_depth(&self) -> u32 {
        self.bit_depth
    }

    pub fn color_type(&self) -> u32 {
        self.color_type
    }

    pub fn timing_read_info_ms(&self) -> f64 {
        self.timing_read_info_ms
    }

    pub fn timing_decode_ms(&self) -> f64 {
        self.timing_decode_ms
    }

    pub fn timing_convert_ms(&self) -> f64 {
        self.timing_convert_ms
    }

    pub fn timing_total_ms(&self) -> f64 {
        self.timing_total_ms
    }

    pub fn take_data_as_u16(&mut self) -> Vec<u16> {
        mem::take(&mut self.data_u16)
    }
}

impl ExrResult {
    /// The exact samples of an integer image with values beyond an f32's
    /// 24 bits; empty when the f32 samples are exact, or not integers.
    pub fn take_exact_u32(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.exact_u32)
    }

    pub fn width(&self) -> u32 {
        self.width
    }

    pub fn height(&self) -> u32 {
        self.height
    }

    pub fn channels(&self) -> u32 {
        self.channels
    }

    pub fn channel_names_csv(&self) -> String {
        self.channel_names_csv.clone()
    }

    pub fn displayed_channels_csv(&self) -> String {
        self.displayed_channels_csv.clone()
    }

    pub fn format(&self) -> u32 {
        self.format
    }

    pub fn data_type(&self) -> u32 {
        self.data_type
    }

    pub fn timing_read_ms(&self) -> f64 {
        self.timing_read_ms
    }

    pub fn timing_pack_ms(&self) -> f64 {
        self.timing_pack_ms
    }

    pub fn timing_total_ms(&self) -> f64 {
        self.timing_total_ms
    }

    pub fn data_min(&self) -> f64 {
        self.data_min
    }

    pub fn data_max(&self) -> f64 {
        self.data_max
    }

    pub fn all_tags_json(&self) -> String {
        self.all_tags_json.clone()
    }

    /// The "Channels" selector: `{"selectors":[{"name":"Channels","size",
    /// "value","labels"}],"selectedIndices":{"Channels":n},"channelGroup"}`.
    pub fn metadata_json(&self) -> String {
        self.metadata_json.clone()
    }

    pub fn take_data_as_f32(&mut self) -> Vec<f32> {
        #[cfg(feature = "exr")]
        if let Some(planar) = self.planar.take() {
            let mut data = vec![0.0f32; planar.pixel_count() * self.channels as usize];
            planar.pack_pixels_into(0, &mut data);
            return data;
        }
        mem::take(&mut self.data_f32)
    }

    /// Whether the samples are still planar (see `pack_pixels_into`).
    pub fn is_planar(&self) -> bool {
        #[cfg(feature = "exr")]
        return self.planar.is_some();
        #[cfg(not(feature = "exr"))]
        false
    }

    /// Interleave pixels from `first_pixel` into `out` (whole pixels of
    /// `channels` samples) from a planar result; false when the result is not
    /// planar or the range is outside the image.
    pub fn pack_pixels_into(&self, first_pixel: usize, out: &mut [f32]) -> bool {
        #[cfg(feature = "exr")]
        return match &self.planar {
            Some(planar) => planar.pack_pixels_into(first_pixel, out),
            None => false,
        };
        #[cfg(not(feature = "exr"))]
        {
            let _ = (first_pixel, out);
            false
        }
    }
}

#[cfg(feature = "tiff")]
impl TiffResult {
    /// Move out the index of every pixel of a palette page: one byte each, or
    /// two little-endian ones. Empty for other pages.
    pub fn take_palette_index(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.palette_index)
    }

    /// Whether the tags call the page's JPEG data RGB while the data states
    /// that it is `YCbCr`, which it was then decoded as.
    #[must_use]
    pub fn mislabeled_jpeg(&self) -> bool {
        self.mislabeled_jpeg
    }

    /// Whether missing parts of the page were filled with zeros or NaNs.
    /// Callers that need every sample can reject a partial page before use.
    #[must_use]
    pub fn is_incomplete(&self) -> bool {
        self.incomplete.is_some()
    }

    /// How much of a damaged or cut page was read, as the JSON that every
    /// format reports it in; empty for a sound page. The rest is NaN or 0 and
    /// does not count for `min_value` and `max_value`.
    pub fn incomplete_json(&self) -> String {
        self.incomplete.map_or_else(String::new, |found| {
            format!(
                r#"{{"present":{},"total":{},"unit":"{}"}}"#,
                found.present, found.total, found.unit
            )
        })
    }

    pub fn width(&self) -> u32 {
        self.width
    }

    pub fn height(&self) -> u32 {
        self.height
    }

    pub fn channels(&self) -> u32 {
        self.channels
    }

    pub fn bits_per_sample(&self) -> u32 {
        self.bits_per_sample
    }

    pub fn sample_format(&self) -> u32 {
        self.sample_format
    }

    /// JavaScript carrier used for the decoded samples.
    ///
    /// This mirrors `DecodedArray::sample_kind`: 0 = f32, 1 = u8, and
    /// 3 = little-endian u16 samples packed in a byte vector. TIFF keeps
    /// signed, floating-point, and wider-than-16-bit samples on the existing
    /// f32 path because the renderer needs their signed/range semantics.
    pub fn sample_kind(&self) -> u32 {
        if self.sample_format == 1 && !self.data.is_empty() {
            if self.bits_per_sample <= 8 {
                return 1;
            }
            if self.bits_per_sample <= 16 {
                return 3;
            }
        }
        0
    }

    /// The samples split into channel planes, plane after plane, without
    /// moving them: bytes for carriers 1 (u8) and 3 (u16), empty otherwise or
    /// for a single channel. Read before `take_data_as_*`.
    #[must_use]
    pub fn planes_as_bytes(&self) -> Vec<u8> {
        let channels = self.channels as usize;
        match self.sample_kind() {
            1 if channels > 1 => split_sample_planes(&self.data, channels, 1),
            3 if channels > 1 => split_sample_planes(&self.data, channels, 2),
            _ => Vec::new(),
        }
    }

    /// The f32 samples split into channel planes (carrier 0), plane after
    /// plane; empty for a single channel or another carrier.
    #[must_use]
    pub fn planes_as_f32(&self) -> Vec<f32> {
        let channels = self.channels as usize;
        if channels < 2 || self.sample_kind() != 0 || self.data_f32.is_empty() {
            return Vec::new();
        }
        let pixels = self.data_f32.len() / channels;
        let mut planes = vec![0f32; pixels * channels];
        for (channel, plane) in planes
            .chunks_exact_mut(pixels.max(1))
            .enumerate()
            .take(channels)
        {
            for (pixel, out) in plane.iter_mut().enumerate() {
                *out = self.data_f32[pixel * channels + channel];
            }
        }
        planes
    }

    pub fn data_len(&self) -> usize {
        match self.sample_kind() {
            1 => self.data.len(),
            3 => self.data.len() / 2,
            _ if !self.data_f32.is_empty() => self.data_f32.len(),
            _ => {
                let storage_bytes = match self.bits_per_sample {
                    0 => return 0,
                    b if b <= 8 => 1usize,
                    b if b <= 16 => 2,
                    b if b <= 32 => 4,
                    _ => 8,
                };
                self.data.len() / storage_bytes
            }
        }
    }

    pub fn min_value(&self) -> f64 {
        self.min_value
    }

    pub fn max_value(&self) -> f64 {
        self.max_value
    }

    pub fn timing_metadata_ms(&self) -> f64 {
        self.timing_metadata_ms
    }

    pub fn timing_decode_ms(&self) -> f64 {
        self.timing_decode_ms
    }

    pub fn timing_convert_ms(&self) -> f64 {
        self.timing_convert_ms
    }

    pub fn timing_stats_ms(&self) -> f64 {
        self.timing_stats_ms
    }

    pub fn timing_pack_ms(&self) -> f64 {
        self.timing_pack_ms
    }

    pub fn compression(&self) -> u32 {
        self.compression
    }

    pub fn predictor(&self) -> u32 {
        self.predictor
    }

    pub fn photometric_interpretation(&self) -> u32 {
        self.photometric_interpretation
    }

    pub fn planar_configuration(&self) -> u32 {
        self.planar_configuration
    }

    pub fn rows_per_strip(&self) -> u32 {
        self.rows_per_strip
    }

    pub fn strip_count(&self) -> u32 {
        self.strip_count
    }

    pub fn strip_byte_count_total(&self) -> f64 {
        self.strip_byte_count_total as f64
    }

    pub fn strip_byte_count_max(&self) -> f64 {
        self.strip_byte_count_max as f64
    }

    pub fn tile_width(&self) -> u32 {
        self.tile_width
    }

    pub fn tile_length(&self) -> u32 {
        self.tile_length
    }

    pub fn tile_count(&self) -> u32 {
        self.tile_count
    }

    pub fn direct_decode(&self) -> bool {
        self.direct_decode
    }

    pub fn ome_xml(&self) -> String {
        self.ome_xml.clone()
    }

    pub fn all_tags_json(&self) -> String {
        self.all_tags_json.clone()
    }

    pub fn geo_json(&self) -> String {
        self.geo_json.clone()
    }

    pub fn page_directory_json(&self) -> String {
        self.page_directory_json.clone()
    }

    /// Get raw data as bytes (for transferring to JS)
    pub fn get_data_bytes(&self) -> Vec<u8> {
        if self.data.is_empty() && !self.data_f32.is_empty() {
            let mut bytes = Vec::with_capacity(self.data_f32.len() * 4);
            for &value in &self.data_f32 {
                bytes.extend_from_slice(&value.to_le_bytes());
            }
            return bytes;
        }
        self.data.clone()
    }

    /// Get data as Float32Array (most common for visualization)
    pub fn get_data_as_f32(&self) -> Vec<f32> {
        if !self.data_f32.is_empty() {
            return self.data_f32.clone();
        }

        match self.sample_format {
            3 => {
                // Already float32
                self.data
                    .as_chunks::<4>()
                    .0
                    .iter()
                    .map(|bytes| f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
                    .collect()
            }
            1 | 2 => {
                // `bits_per_sample` reports the SOURCE depth, which is not the
                // width the samples are stored at. A decoder that unpacks an
                // odd depth widens it to the next whole type before packing
                // (2/4-bit -> 1 byte, 10/12/14-bit -> 2 bytes, 24-bit -> 4),
                // so the read width has to be derived the same way. Keying off
                // the source depth instead returned an EMPTY image for every
                // depth that was not exactly 8, 9..=16 or 32 — 2/4/24-bit
                // files decoded successfully and then displayed nothing.
                let storage_bytes = match self.bits_per_sample {
                    0 => return vec![],
                    b if b <= 8 => 1usize,
                    b if b <= 16 => 2,
                    b if b <= 32 => 4,
                    _ => 8,
                };
                // Sample format 2 is signed: the packed bytes are a two's
                // complement value, so reading them as unsigned turns every
                // negative sample into a huge positive one.
                let signed = self.sample_format == 2;
                self.data
                    .chunks_exact(storage_bytes)
                    .map(|bytes| {
                        let mut raw: u64 = 0;
                        for (shift, byte) in bytes.iter().enumerate() {
                            raw |= (*byte as u64) << (8 * shift);
                        }
                        if signed {
                            let shift = 64 - storage_bytes as u32 * 8;
                            (((raw << shift) as i64) >> shift) as f32
                        } else {
                            raw as f32
                        }
                    })
                    .collect()
            }
            _ => vec![],
        }
    }

    /// Move float data out of the result when possible. This avoids cloning the
    /// decoded f32 vector before wasm-bindgen copies it into JS-owned memory.
    pub fn take_data_as_f32(&mut self) -> Vec<f32> {
        if !self.data_f32.is_empty() {
            return mem::take(&mut self.data_f32);
        }
        let values = self.get_data_as_f32();
        // 32-bit integers above 2^24 do not survive f32. Their stored bytes
        // move (not copy) to `exact` for readouts; nothing is kept otherwise.
        if matches!(self.sample_format, 1 | 2)
            && (25..=32).contains(&self.bits_per_sample)
            && integer_samples_round(&self.data, self.sample_format == 2, &values)
        {
            self.exact = mem::take(&mut self.data);
        }
        values
    }

    /// Whether [`TiffResult::take_exact_bytes`] holds the stored samples.
    /// Integer samples are only known after `take_data_as_f32`.
    #[must_use]
    pub fn has_exact(&self) -> bool {
        !self.exact.is_empty()
    }

    /// Moves the stored samples out as little-endian bytes: int32 or uint32
    /// (by `sample_format`) or float64, in the carrier's layout. Empty when
    /// the f32 carrier already holds every sample exactly, or once taken.
    pub fn take_exact_bytes(&mut self) -> Vec<u8> {
        mem::take(&mut self.exact)
    }

    /// Move the compact unsigned carrier out without widening every sample to
    /// f32. For `sample_kind == 3` the returned bytes are little-endian u16s;
    /// JavaScript reinterprets the same ArrayBuffer as a `Uint16Array`.
    pub fn take_data_as_u8(&mut self) -> Vec<u8> {
        mem::take(&mut self.data)
    }
}

/// Decode a TIFF file from an ArrayBuffer
/// Returns TiffResult with image data and metadata
#[cfg(feature = "tiff")]
pub fn decode_tiff(data: &[u8]) -> Result<TiffResult, DecodeError> {
    decode_tiff_impl(data, true, 0)
}

/// The first page's finite GDAL_NODATA value (ASCII tag 42113). Only the
/// directory and the tag value need to be present. NaNs are already missing.
#[cfg(feature = "tiff")]
#[must_use]
pub fn tiff_gdal_nodata(data: &[u8]) -> Option<f64> {
    let page = formats::tiff::directory::TiffFile::open(data)
        .ok()?
        .page(0)
        .ok()?;
    let tag = page.entry(42113)?;
    if tag.kind != 2 {
        return None;
    }
    let bytes = page.stored(tag)?.split(|&byte| byte == 0).next()?;
    std::str::from_utf8(bytes)
        .ok()?
        .trim()
        .parse::<f64>()
        .ok()
        .filter(|n| n.is_finite())
}

/// Return the number of top-level image file directories (pages) in a TIFF.
///
/// # Errors
///
/// Not a TIFF, or a header that is cut short.
#[cfg(feature = "tiff")]
pub fn tiff_page_count(data: &[u8]) -> Result<u32, DecodeError> {
    Ok(formats::tiff::directory::TiffFile::open(data)?.page_count())
}

/// Classify every image in a TIFF's main IFD chain: which are pages of their
/// own, which are pyramid overviews of an earlier page, which are masks.
/// Reads headers only. Returns "" for a file with no readable directory.
#[cfg(feature = "tiff")]
pub fn tiff_page_directory_json(data: &[u8]) -> String {
    formats::tiff::pages::page_directory_json(data)
}

/// A rectangle of one page of a TIFF, decoded on its own.
///
/// The cost of this follows the rectangle, not the image: only the strips or
/// tiles the rectangle touches are read. That is what lets a viewer show a
/// gigapixel scene at full resolution — it never decodes more than a window's
/// worth — and what makes an exact pixel readout affordable while a reduced
/// pyramid level is on screen.
///
/// Returns an error for layouts that are decoded whole (palette, YCbCr, CFA,
/// planar, rotated, sub-byte samples); callers fall back to the page decode.
#[cfg(feature = "tiff")]
pub fn decode_tiff_region(
    data: &[u8],
    page_index: u32,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
) -> Result<formats::tiff::region::TiffRegionResult, DecodeError> {
    let region = formats::tiff::region::TiffRegion {
        x,
        y,
        width,
        height,
    };
    formats::tiff::region::PagePlan::read(data, page_index)?.decode(data, region)
}

/// Images above either limit cannot be drawn on one browser canvas.
#[cfg(feature = "tiff")]
const MAX_CANVAS_PIXELS: u64 = 16_384 * 16_384;
#[cfg(feature = "tiff")]
const MAX_CANVAS_SIDE: u32 = 32_767;

#[cfg(feature = "tiff")]
fn halvings_to_fit(width: u32, height: u32, limit: u32) -> u32 {
    let mut reduction = 2;
    while width.div_ceil(reduction) > limit || height.div_ceil(reduction) > limit {
        reduction *= 2;
    }
    reduction
}

/// The fax page to show as an overview with regions, and its reduction.
#[cfg(feature = "tiff")]
fn bilevel_preview(data: &[u8]) -> Option<(formats::tiff::bilevel::BilevelPlan, u32)> {
    let plan = formats::tiff::bilevel::bilevel_plan(data, 0)?;
    let too_large = u64::from(plan.width) * u64::from(plan.height) > MAX_CANVAS_PIXELS
        || plan.width.max(plan.height) > MAX_CANVAS_SIDE;
    if !too_large || tiff_page_count(data).ok() != Some(1) {
        return None;
    }
    // Finer than for float images: text has to stay readable while zooming.
    let reduction = halvings_to_fit(plan.width, plan.height, 8192);
    Some((plan, reduction))
}

/// A bounded preview is available for large single-page scalar TIFFs and
/// for fax scans too large for a canvas.
/// Keep this conservative: region decoding must preserve the native samples.
#[cfg(feature = "tiff")]
pub fn tiff_preview_reduction(data: &[u8]) -> u32 {
    if let Some((_, reduction)) = bilevel_preview(data) {
        return reduction;
    }
    let Some(mut plan) = formats::tiff::region_plan_for_page(data, 0) else {
        return 0;
    };
    if !plan.needs_bounded_preview()
        || !formats::tiff::region::region_decode_supported(&plan)
        || tiff_page_count(data).ok() != Some(1)
    {
        return 0;
    }
    plan.split_raw_preview_bands();
    let block_width = if plan.is_tiled() {
        plan.tile_width
    } else {
        plan.width
    };
    let block_height = if plan.is_tiled() {
        plan.tile_length
    } else {
        plan.rows_per_strip
    };
    // Raw contiguous strips may already be split into independent bands.
    // A compressed block is still the minimum allocation for one pixel.
    if block_width as u64 * block_height as u64 > 8_000_000 {
        return 0;
    }
    halvings_to_fit(plan.width, plan.height, 4096)
}

/// What a preview takes from the file's layout.
#[cfg(feature = "tiff")]
struct PreviewSource {
    width: u32,
    height: u32,
    reduction: u32,
    /// Samples per preview pixel, and the photometric they are shown with.
    channels: u32,
    photometric_interpretation: u32,
    bits_per_sample: u32,
    sample_format: u32,
    compression: u32,
    predictor: u32,
    rows_per_strip: u32,
    block_count: usize,
    byte_count_total: u64,
    byte_count_max: u64,
    tile_width: u32,
    tile_length: u32,
    /// Independent row bands for oversized, uncompressed strips.
    detail_rows: Option<u32>,
    /// Black-and-white content, which the viewer keeps filtering when shrunk.
    line_art: bool,
}

/// Everything a bounded preview reports except its pixels and range.
#[cfg(feature = "tiff")]
fn tiff_preview_shell(data: &[u8], source: &PreviewSource) -> Result<TiffResult, DecodeError> {
    let reduction = source.reduction;
    let width = source.width.div_ceil(reduction);
    let height = source.height.div_ceil(reduction);
    let mut meta = formats::tiff::strip_metadata_for(data, 0)?;
    if source.detail_rows.is_some() {
        meta.page_directory_json =
            formats::tiff::pages::page_directory_json_with_rows(data, source.detail_rows);
    }
    let directory = format!(
        "{},{{\"index\":1,\"width\":{},\"height\":{},\"samplesPerPixel\":{},\"kind\":\"overview\",\"parent\":0,\"reduction\":{},\"blockWidth\":{},\"blockHeight\":{},\"generated\":true{}}}]",
        meta.page_directory_json.trim_end().trim_end_matches(']'), width, height, source.channels, reduction, width, height,
        if source.line_art { ",\"lineArt\":true" } else { "" }
    );
    Ok(TiffResult {
        width,
        height,
        channels: source.channels,
        bits_per_sample: source.bits_per_sample,
        sample_format: source.sample_format,
        compression: source.compression,
        predictor: source.predictor,
        photometric_interpretation: source.photometric_interpretation,
        planar_configuration: 1,
        rows_per_strip: source.rows_per_strip,
        strip_count: u32::try_from(source.block_count).unwrap_or(u32::MAX),
        strip_byte_count_total: source.byte_count_total,
        strip_byte_count_max: source.byte_count_max,
        tile_width: source.tile_width,
        tile_length: source.tile_length,
        tile_count: 0,
        direct_decode: false,
        data: Vec::new(),
        data_f32: Vec::new(),
        exact: Vec::new(),
        palette_index: Vec::new(),
        mislabeled_jpeg: meta.mislabeled_jpeg,
        incomplete: None,
        min_value: f64::INFINITY,
        max_value: f64::NEG_INFINITY,
        timing_metadata_ms: 0.0,
        timing_decode_ms: 0.0,
        timing_convert_ms: 0.0,
        timing_stats_ms: 0.0,
        timing_pack_ms: 0.0,
        all_tags_json: meta.all_tags_json,
        ome_xml: meta.ome_xml,
        geo_json: meta.geo_json,
        page_directory_json: directory,
    })
}

/// The shell of a scalar preview with the plan that produces its pixels.
#[cfg(feature = "tiff")]
fn scalar_preview_shell(
    data: &[u8],
) -> Result<(TiffResult, formats::tiff::strips::FloatStripPlan, u32), DecodeError> {
    let no_route = || DecodeError::new("TIFF has no bounded preview route");
    let reduction = tiff_preview_reduction(data);
    if reduction == 0 {
        return Err(no_route());
    }
    let mut plan = formats::tiff::region_plan_for_page(data, 0).ok_or_else(no_route)?;
    // A palette page shows its colours, 8-bit RGB, instead of its indices.
    let palette = !plan.palette.is_empty();
    // Preserve the actual strip count, sizes and RowsPerStrip for metadata.
    let mut source = PreviewSource {
        width: plan.width,
        height: plan.height,
        reduction,
        channels: if palette { 3 } else { plan.channels },
        // JPEG blocks stored as YCbCr decode to RGB samples.
        photometric_interpretation: match (plan.channels, plan.photometric_interpretation) {
            _ if palette => 2,
            (1, 0) => 0,
            (1, _) => 1,
            _ => 2,
        },
        bits_per_sample: if palette { 8 } else { plan.bits_per_sample },
        sample_format: plan.sample_format,
        compression: plan.compression,
        predictor: plan.predictor,
        rows_per_strip: plan.rows_per_strip,
        block_count: plan.offsets.len(),
        byte_count_total: plan.counts.iter().sum(),
        byte_count_max: *plan.counts.iter().max().unwrap_or(&0),
        tile_width: plan.tile_width,
        tile_length: plan.tile_length,
        detail_rows: None,
        line_art: false,
    };
    plan.split_raw_preview_bands();
    if plan.rows_per_strip != source.rows_per_strip {
        source.detail_rows = Some(plan.rows_per_strip);
    }
    Ok((tiff_preview_shell(data, &source)?, plan, reduction))
}

#[cfg(feature = "tiff")]
fn bilevel_preview_shell(
    data: &[u8],
    plan: &formats::tiff::bilevel::BilevelPlan,
    reduction: u32,
) -> Result<TiffResult, DecodeError> {
    let (rows_per_strip, tile_width, tile_length) = if plan.tiled {
        (0, plan.block_width, plan.block_height)
    } else {
        (plan.block_height, 0, 0)
    };
    let source = PreviewSource {
        width: plan.width,
        height: plan.height,
        reduction,
        channels: 1,
        photometric_interpretation: 1,
        bits_per_sample: 8,
        sample_format: 1,
        compression: plan.compression,
        predictor: 1,
        rows_per_strip,
        block_count: plan.offsets.len(),
        byte_count_total: plan.counts.iter().sum(),
        byte_count_max: *plan.counts.iter().max().unwrap_or(&0),
        tile_width,
        tile_length,
        detail_rows: None,
        line_art: true,
    };
    tiff_preview_shell(data, &source)
}

/// `decode_tiff_preview` without its pixels and range: what a caller that
/// decodes those itself (the strip pool, `decode_tiff_preview_range`) reports.
///
/// # Errors
///
/// A TIFF with no bounded preview route.
#[cfg(feature = "tiff")]
pub fn tiff_preview_header(data: &[u8]) -> Result<TiffResult, DecodeError> {
    if let Some((plan, reduction)) = bilevel_preview(data) {
        return bilevel_preview_shell(data, &plan, reduction);
    }
    scalar_preview_shell(data).map(|(result, _, _)| result)
}

/// Generate an overview without allocating the full raster: area-averaged for
/// fax scans, nearest-sample for float images, where
/// full-image finite min/max are accumulated while each stored block is read
/// once. The original file remains authoritative for region/picker requests.
///
/// # Errors
///
/// A TIFF with no bounded preview route, or a block that fails to decode.
#[cfg(feature = "tiff")]
pub fn decode_tiff_preview(data: &[u8]) -> Result<TiffResult, DecodeError> {
    use formats::tiff::region::{decode_region, TiffRegion};
    if let Some((plan, reduction)) = bilevel_preview(data) {
        let mut result = bilevel_preview_shell(data, &plan, reduction)?;
        let (pixels, min, max) = plan.overview(data, reduction)?;
        result.data = pixels;
        result.min_value = f64::from(min);
        result.max_value = f64::from(max);
        return Ok(result);
    }
    let (mut result, mut plan, reduction) = scalar_preview_shell(data)?;
    // Sample indices, never colours: only the preview's pixels are looked up.
    let palette = std::mem::take(&mut plan.palette);
    let width = result.width;
    let channels = plan.channels as usize;
    let mut pixels = vec![0.0f32; width as usize * result.height as usize * channels];
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    let bw = if plan.is_tiled() {
        plan.tile_width
    } else {
        plan.width
    };
    let bh = if plan.is_tiled() {
        plan.tile_length
    } else {
        plan.rows_per_strip
    }
    .max(1);
    for y in (0..plan.height).step_by(bh as usize) {
        for x in (0..plan.width).step_by(bw as usize) {
            let region = decode_region(
                data,
                &plan,
                TiffRegion {
                    x,
                    y,
                    width: bw,
                    height: bh,
                },
            )?;
            let (low, high) = if channels == 4 {
                let (lo, hi) = pipeline::stats::compute_min_max_f32(
                    &region.data_f32,
                    region.region.width,
                    region.region.height,
                    4,
                );
                (lo as f32, hi as f32)
            } else {
                let (lo, hi, _) = pipeline::stats::finite_range_mono_f32(&region.data_f32);
                (lo, hi)
            };
            if low < min {
                min = low;
            }
            if high > max {
                max = high;
            }
            // Grid anchored at source pixel (0,0), including partial edge blocks.
            for sy in ((y.div_ceil(reduction) * reduction)..y + region.region.height)
                .step_by(reduction as usize)
            {
                for sx in ((x.div_ceil(reduction) * reduction)..x + region.region.width)
                    .step_by(reduction as usize)
                {
                    let to = (sy / reduction * width + sx / reduction) as usize * channels;
                    let from = ((sy - y) * region.region.width + sx - x) as usize * channels;
                    pixels[to..to + channels]
                        .copy_from_slice(&region.data_f32[from..from + channels]);
                }
            }
        }
    }
    if !palette.is_empty() {
        plan.palette = palette;
        plan.bits_per_sample = 16;
        plan.little_endian = true;
        let indices = pixels
            .into_iter()
            .flat_map(|v| (v as u16).to_le_bytes())
            .collect();
        (result.data, _, result.palette_index) =
            formats::tiff::region::palette_colors(indices, &plan);
        let (low, high) = raw_range_u8(&result.data);
        result.min_value = low;
        result.max_value = high;
        return Ok(result);
    }
    // Every u8/u16 value is exactly representable in the region's f32
    // carrier. Return the same compact layout as a full-resolution decode.
    match (plan.sample_format, plan.bits_per_sample) {
        (1, 8) => result.data = pixels.into_iter().map(|v| v as u8).collect(),
        (1, 16) => {
            result.data = pixels
                .into_iter()
                .flat_map(|v| (v as u16).to_le_bytes())
                .collect()
        }
        _ => result.data_f32 = pixels,
    }
    result.min_value = f64::from(min);
    result.max_value = f64::from(max);
    Ok(result)
}

/// One strip range's share of a bounded preview: the preview rows that fall in
/// these units, and the finite min/max of every sample the units hold.
#[cfg(feature = "tiff")]
pub struct TiffPreviewRange {
    pub data: Vec<f32>,
    pub min: f32,
    pub max: f32,
}

/// The bounded preview of the units `[first_strip, ...)`, decoded unit by unit
/// so a worker never holds more than one unit at full resolution. The same
/// nearest-sample grid as `decode_tiff_preview`, anchored at source pixel
/// (0,0); concatenating the ranges in order gives its pixels exactly.
///
/// # Errors
///
/// A malformed or truncated range.
#[cfg(feature = "tiff")]
pub fn decode_tiff_preview_range(
    blob: &[u8],
    counts: &[u32],
    first_strip: u32,
    plan: &TiffFloatStripPlan,
    reduction: u32,
) -> Result<TiffPreviewRange, DecodeError> {
    use formats::tiff::strips::decode_unit_into;
    let mut scratch = formats::tiff::strips::BlockScratch::default();
    if reduction == 0
        || plan.width == 0
        || plan.height == 0
        || !matches!(plan.bits_per_sample, 8 | 16 | 32 | 64)
        || !(plan.channels == 1
            || matches!(plan.channels, 3 | 4)
                && plan.sample_format == 1
                && matches!(plan.bits_per_sample, 8 | 16))
        || (plan.channels != 1 && plan.planar_configuration != 1)
    {
        return Err(DecodeError::new("Preview range: unsupported samples"));
    }
    let channels = plan.channels as usize;
    let inner = inner_plan(plan);
    let width = plan.width as usize;
    let step = reduction as usize;
    let little_endian = inner.predictor == 3 || inner.little_endian;
    let swap = little_endian != cfg!(target_endian = "little");
    let blocks_per_unit = inner.blocks_per_unit().max(1);
    if !counts.len().is_multiple_of(blocks_per_unit) {
        return Err(DecodeError::new("Preview range: incomplete tile row"));
    }
    let units = counts.len() / blocks_per_unit;
    let mut out = Vec::new();
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    let mut samples = Vec::<f32>::new();
    let mut integers = Vec::<u8>::new();
    let mut blocks: Vec<&[u8]> = Vec::with_capacity(blocks_per_unit);
    let mut in_pos = 0usize;
    for index in 0..units {
        let unit = first_strip as usize + index;
        let rows = inner.rows_in(unit);
        if rows == 0 {
            break;
        }
        blocks.clear();
        for block in 0..blocks_per_unit {
            let count = counts[index * blocks_per_unit + block] as usize;
            let end = in_pos
                .checked_add(count)
                .filter(|end| *end <= blob.len())
                .ok_or_else(|| {
                    DecodeError::new("Preview range: compressed blob is shorter than its counts")
                })?;
            blocks.push(&blob[in_pos..end]);
            in_pos = end;
        }
        let pixels = rows
            .checked_mul(width)
            .filter(|&n| n <= isize::MAX as usize / 16)
            .ok_or_else(|| DecodeError::new("Preview range: band too large"))?;
        if plan.sample_format == 1 && plan.bits_per_sample <= 16 {
            // Scan compact samples in place. Only widen values on the preview
            // grid, keeping even a full tile row out of the float scratch.
            let size = plan.bits_per_sample as usize / 8;
            // An interleaved pixel is `channels` samples; the grid keeps whole pixels.
            let pixel = size * channels;
            let raw = inner.compression == 1
                && inner.predictor == 1
                && !inner.is_tiled()
                && blocks[0].len() == pixels * pixel;
            let values = if raw && (size == 1 || little_endian) {
                blocks[0]
            } else {
                integers.resize(pixels * pixel, 0);
                decode_unit_into(&blocks, &inner, rows, &mut integers, &mut scratch)?;
                if size == 2 && !little_endian {
                    for pair in integers.as_chunks_mut::<2>().0 {
                        pair.swap(0, 1);
                    }
                }
                integers.as_slice()
            };
            let (low, high) = if channels == 4 {
                tiff_rgba_range(values, plan.bits_per_sample)
            } else if size == 1 {
                raw_range_u8(values)
            } else {
                raw_range_u16_le(values)
            };
            min = min.min(low as f32);
            max = max.max(high as f32);
            let first_row = inner.first_row(unit);
            for (local, row) in values.chunks_exact(width * pixel).enumerate() {
                if !(first_row + local).is_multiple_of(step) {
                    continue;
                }
                if channels > 1 {
                    for sampled in row.chunks_exact(pixel).step_by(step) {
                        if size == 1 {
                            out.extend(sampled.iter().map(|&v| f32::from(v)));
                        } else {
                            out.extend(
                                sampled
                                    .as_chunks::<2>()
                                    .0
                                    .iter()
                                    .map(|&v| f32::from(u16::from_le_bytes(v))),
                            );
                        }
                    }
                } else if size == 1 {
                    out.extend(row.iter().step_by(step).map(|&v| f32::from(v)));
                } else {
                    out.extend(
                        row.as_chunks::<2>()
                            .0
                            .iter()
                            .step_by(step)
                            .map(|&v| f32::from(u16::from_le_bytes(v))),
                    );
                }
            }
            continue;
        }
        if (plan.sample_format, plan.bits_per_sample) != (3, 32) {
            // Signed, 32- and 64-bit integer, half and double samples.
            let size = plan.bits_per_sample as usize / 8;
            integers.resize(pixels * size, 0);
            decode_unit_into(&blocks, &inner, rows, &mut integers, &mut scratch)?;
            let values = formats::tiff::strips::strip_bytes_to_f32(&integers, &inner);
            let (low, high, _) = pipeline::stats::finite_range_mono_f32(&values);
            min = min.min(low);
            max = max.max(high);
            let first_row = inner.first_row(unit);
            for (local, row) in values.chunks_exact(width).enumerate() {
                if (first_row + local).is_multiple_of(step) {
                    out.extend(row.iter().step_by(step));
                }
            }
            continue;
        }
        if !swap && inner.compression == 1 && inner.predictor == 1 && inner.is_tiled() {
            let first_row = inner.first_row(unit);
            if let Some((low, high)) =
                raw_tile_row_preview_f32(&blocks, &inner, width, rows, first_row, step, &mut out)
            {
                if low < min {
                    min = low;
                }
                if high > max {
                    max = high;
                }
                continue;
            }
        }
        let native = if !swap
            && inner.compression == 1
            && inner.predictor == 1
            && !inner.is_tiled()
            && blocks[0].len() == pixels * 4
        {
            // SAFETY: all f32 bit patterns are valid. Borrow only a fully
            // aligned block and keep the original bytes immutable throughout.
            match unsafe { blocks[0].align_to::<f32>() } {
                ([], values, []) => Some(values),
                _ => None,
            }
        } else {
            None
        };
        let values = if let Some(values) = native {
            values
        } else {
            // Decode into the aligned sample band itself. The decoder writes
            // every row, so consecutive strips reuse storage without clearing.
            samples.resize(pixels, 0.0);
            // SAFETY: the initialized, exclusively borrowed f32 slice spans
            // exactly this many bytes. All bit patterns are valid f32 values.
            let band = unsafe {
                std::slice::from_raw_parts_mut(
                    samples.as_mut_ptr().cast::<u8>(),
                    std::mem::size_of_val(samples.as_slice()),
                )
            };
            decode_unit_into(&blocks, &inner, rows, band, &mut scratch)?;
            if swap {
                for sample in &mut samples {
                    *sample = f32::from_bits(sample.to_bits().swap_bytes());
                }
            }
            samples.as_slice()
        };
        let (low, high, _) = pipeline::stats::finite_range_mono_f32(values);
        if low < min {
            min = low;
        }
        if high > max {
            max = high;
        }
        let first_row = inner.first_row(unit);
        for local in 0..rows {
            if !(first_row + local).is_multiple_of(step) {
                continue;
            }
            let row = &values[local * width..(local + 1) * width];
            out.extend(row.iter().step_by(step));
        }
    }
    Ok(TiffPreviewRange {
        data: out,
        min,
        max,
    })
}

/// One row of native-endian raw float tiles, read in place: the finite range
/// of the visible samples (never the padding) and this band's preview rows.
/// `None` when a tile is short or unaligned; the caller then assembles the band.
#[cfg(feature = "tiff")]
fn raw_tile_row_preview_f32(
    blocks: &[&[u8]],
    plan: &formats::tiff::strips::FloatStripPlan,
    width: usize,
    rows: usize,
    first_row: usize,
    step: usize,
    out: &mut Vec<f32>,
) -> Option<(f32, f32)> {
    let tile_width = plan.tile_width as usize;
    let tile_length = plan.tile_length as usize;
    let mut tiles = Vec::with_capacity(blocks.len());
    for block in blocks {
        // SAFETY: all f32 bit patterns are valid; the bytes stay immutable.
        match unsafe { block.align_to::<f32>() } {
            ([], values, []) if values.len() == tile_width * tile_length => tiles.push(values),
            _ => return None,
        }
    }
    if tiles.len() * tile_width < width || rows > tile_length {
        return None;
    }
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    for (index, tile) in tiles.iter().enumerate() {
        let columns = tile_width.min(width.saturating_sub(index * tile_width));
        // A full tile is one contiguous scan; the right edge skips its padding.
        let visible = &tile[..rows * tile_width];
        let (span, take) = if columns == tile_width {
            (visible.len(), visible.len())
        } else {
            (tile_width, columns)
        };
        for part in visible.chunks_exact(span) {
            let (low, high, _) = pipeline::stats::finite_range_mono_f32(&part[..take]);
            if low < min {
                min = low;
            }
            if high > max {
                max = high;
            }
        }
    }
    for local in 0..rows {
        if !(first_row + local).is_multiple_of(step) {
            continue;
        }
        let mut x = 0;
        while x < width {
            let tile = tiles[x / tile_width];
            let column = x % tile_width;
            out.push(tile[local * tile_width + column]);
            x += step;
        }
    }
    Some((min, max))
}

/// Whether `decode_tiff_region` can serve this page at all, without decoding.
/// Lets a caller decide between a region strategy and the whole-image one
/// before committing to either.
#[cfg(feature = "tiff")]
pub fn tiff_region_decode_available(data: &[u8], page_index: u32) -> bool {
    if formats::tiff::bilevel::bilevel_plan(data, page_index).is_some() {
        return true;
    }
    formats::tiff::region_plan_for_page(data, page_index)
        .map(|plan| formats::tiff::region::region_decode_supported(&plan))
        .unwrap_or(false)
}

/// Decode an arbitrary zero-based TIFF page and compute min/max statistics.
#[cfg(feature = "tiff")]
pub fn decode_tiff_page(data: &[u8], page_index: u32) -> Result<TiffResult, DecodeError> {
    decode_tiff_impl(data, true, page_index)
}

/// Walk a raw Exif-only IFD blob (a JPEG APP1 payload with its "Exif\0\0"
/// prefix already stripped, or a PNG eXIf chunk's raw bytes) and return
/// every tag as JSON, in the same shape as `TiffResult.all_tags_json`.
///
/// These blobs are TIFF-*structured* (byte order + magic 42 + IFD entries)
/// but are not full TIFF files — they carry no ImageWidth/PhotometricInterpretation/
/// etc., so the `tiff` crate's `Decoder::new()` (which always validates a
/// full image directory) rejects them. `exif_tags_json` reads
/// the IFD structure directly instead, bypassing `Decoder` entirely; real
/// `.tif`/`.tiff` files keep using the `Decoder`-based `extract_all_tags_json`
/// via `decode_tiff`/`decode_tiff_fast` above.
#[cfg(feature = "tiff")]
pub fn extract_exif_tags(data: &[u8]) -> String {
    exif_tags_json(data)
}

/// Decode a TIFF file without eagerly computing min/max statistics.
///
/// The webview render path computes stats lazily when a non-gamma mode needs
/// them. Skipping eager stats saves a full pass over large float TIFFs during
/// the common gamma-mode initial load.
#[cfg(feature = "tiff")]
pub fn decode_tiff_fast(data: &[u8]) -> Result<TiffResult, DecodeError> {
    decode_tiff_impl(data, false, 0)
}

/// Decode an arbitrary zero-based TIFF page without eagerly computing stats.
#[cfg(feature = "tiff")]
pub fn decode_tiff_page_fast(data: &[u8], page_index: u32) -> Result<TiffResult, DecodeError> {
    decode_tiff_impl(data, false, page_index)
}

#[cfg(feature = "exr")]
pub fn decode_exr_fast(data: &[u8]) -> Result<ExrResult, DecodeError> {
    decode_exr_impl(data, false, 0)
}

/// [`decode_exr_fast`] (or, with `planar`, [`decode_exr_planar_fast`])
/// showing channel group `group` of the file's "Channels" selector instead of
/// the default display: a layer such as `ViewLayer.Normal`, or one channel
/// such as the `Z` of an RGBA+Z render. Out-of-range groups clamp to the
/// last; [`ExrResult::metadata_json`] lists them all. A non-empty `label`
/// naming one of the groups (`ViewLayer.Depth.Z`) chooses it instead, so a
/// sequence of renders keeps showing the same layer from frame to frame.
///
/// # Errors
///
/// As [`decode_exr_fast`].
#[cfg(feature = "exr")]
pub fn decode_exr_channels_fast(
    data: &[u8],
    group: u32,
    label: &str,
    planar: bool,
) -> Result<ExrResult, DecodeError> {
    formats::exr::decode_exr_labelled(data, planar, group, label)
}

/// [`decode_exr_fast`] that keeps a multi-channel image's displayed channels
/// planar, to be interleaved by the caller a band at a time with
/// [`ExrResult::pack_pixels_into`] (or all at once by `take_data_as_f32`).
/// The interleaved image then never sits in memory beside the decoded
/// channels. A one-channel image is the same as [`decode_exr_fast`].
///
/// # Errors
///
/// As [`decode_exr_fast`].
#[cfg(feature = "exr")]
pub fn decode_exr_planar_fast(data: &[u8]) -> Result<ExrResult, DecodeError> {
    decode_exr_impl(data, true, 0)
}

#[cfg(feature = "png")]
pub use formats::png::{
    decode_png16_bands, decode_png8_bands, decode_png_index, decode_png_low, LowBitPng, Png16Shape,
    PngRgba8,
};

#[cfg(feature = "png")]
pub use formats::png_animation::PngAnimation;

/// A PNG as 8-bit RGBA, identical to UPNG's `toRGBA8` for every PNG it
/// accepts (see the format module).
///
/// # Errors
///
/// Malformed PNGs, animated PNGs, and grayscale or interlaced images below
/// 8 bits.
#[cfg(feature = "png")]
pub fn decode_png_rgba8(data: &[u8]) -> Result<PngRgba8, DecodeError> {
    formats::png::decode_png_rgba8_impl(data)
}

#[cfg(feature = "png")]
pub fn decode_png16_fast(data: &[u8]) -> Result<PngResult, DecodeError> {
    decode_png16_impl(data)
}

/// [`decode_png16_fast`] that also returns 8-bit greyscale/RGB(A) samples
/// unchanged, for PNGs a browser decode would colour-manage.
#[cfg(feature = "png")]
pub fn decode_png_samples_fast(data: &[u8]) -> Result<PngResult, DecodeError> {
    formats::png::decode_png_samples_impl(data)
}

#[cfg(feature = "hdr")]
pub fn decode_hdr_fast(data: &[u8]) -> Result<HdrResult, DecodeError> {
    decode_hdr_impl(data)
}

#[cfg(feature = "hdr")]
pub use formats::hdr::{HdrRgbeRows, HdrScanlinePlan};

/// Where each scanline of an HDR file starts, for decoding scanline ranges in
/// parallel with `decode_hdr_rows`.
///
/// # Errors
///
/// The same header and RLE errors as `decode_hdr_fast`.
#[cfg(feature = "hdr")]
pub fn hdr_scanline_plan(data: &[u8]) -> Result<HdrScanlinePlan, DecodeError> {
    formats::hdr::hdr_scanline_plan(data)
}

/// Decode `rows` consecutive HDR scanlines (exactly their bytes) to RGB f32,
/// identical to the same rows of `decode_hdr_fast`.
///
/// # Errors
///
/// Malformed or truncated scanlines.
#[cfg(feature = "hdr")]
pub fn decode_hdr_rows(blob: &[u8], width: u32, rows: u32) -> Result<Vec<f32>, DecodeError> {
    formats::hdr::decode_hdr_rows(blob, width as usize, rows as usize)
}

/// Decode HDR scanlines to packed RGBE for display.
///
/// # Errors
///
/// Malformed or truncated scanlines.
#[cfg(feature = "hdr")]
pub fn decode_hdr_rgbe_rows(
    blob: &[u8],
    width: u32,
    rows: u32,
) -> Result<HdrRgbeRows, DecodeError> {
    formats::hdr::decode_hdr_rgbe_rows(blob, width as usize, rows as usize)
}

/// Expand packed RGBE pixels into the same RGB samples as the whole-file decoder.
///
/// # Errors
///
/// Incomplete pixels or oversized output.
#[cfg(feature = "hdr")]
pub fn expand_hdr_rgbe(bytes: &[u8]) -> Result<Vec<f32>, DecodeError> {
    formats::hdr::expand_hdr_rgbe(bytes)
}

/// Exact RGBE multipliers for GPU display, including black for exponent zero.
#[cfg(feature = "hdr")]
#[must_use]
pub fn hdr_exponent_scales() -> [f32; 256] {
    formats::hdr::exponent_scales()
}

#[cfg(feature = "psd")]
pub use formats::psd::{PsdBytes, PsdComposite, PsdCompositePlan, PsdRowLayout};
#[cfg(feature = "psd")]
pub use formats::psd_channels::{PsdChannel, PsdChannelList};

/// The names of the channels stored in a PSD/PSB's merged image: the colour
/// mode's, then saved selections and spot plates.
///
/// # Errors
///
/// Not a PSD/PSB, a bitmap document, or truncated.
#[cfg(feature = "psd")]
pub fn psd_channels<S: PsdBytes + ?Sized>(data: &S) -> Result<PsdChannelList, DecodeError> {
    formats::psd_channels::psd_channels(data)
}

/// One stored channel of a PSD/PSB's merged image.
///
/// # Errors
///
/// No such channel, an unknown compression, or damaged rows.
#[cfg(feature = "psd")]
pub fn decode_psd_channel<S: PsdBytes + ?Sized>(
    data: &S,
    index: u32,
) -> Result<PsdChannel, DecodeError> {
    formats::psd_channels::decode_psd_channel(data, index as usize)
}

/// Where each row of an RGB or grayscale Photoshop composite starts, for decoding
/// row ranges in parallel with `decode_psd_composite_rows`. Only the header,
/// section lengths and row-length table are read from `data`.
///
/// # Errors
///
/// Not an RGB or grayscale PSD/PSB with a raw or `PackBits` composite, or
/// truncated.
#[cfg(feature = "psd")]
pub fn psd_composite_plan<S: PsdBytes + ?Sized>(data: &S) -> Result<PsdCompositePlan, DecodeError> {
    formats::psd::psd_composite_plan(data)
}

/// Decode `rows` composite rows to RGBA, byte for byte what ag-psd produces
/// (16 and 32-bit samples little-endian).
/// `blob` holds the rows of each planned channel in turn, `counts` their
/// lengths in the same order.
///
/// # Errors
///
/// Counts that do not match the blob, or a row that does not fill the width.
#[cfg(feature = "psd")]
pub fn decode_psd_composite_rows(
    blob: &[u8],
    counts: &[u32],
    rows: u32,
    layout: &PsdRowLayout,
) -> Result<Vec<u8>, DecodeError> {
    formats::psd::decode_psd_composite_rows(blob, counts, rows as usize, layout)
}

/// Decode a Photoshop layer whose channels are ZIP streams, `lengths` bytes
/// each in `blob`, to RGBA, byte for byte what ag-psd produces.
///
/// # Errors
///
/// A stream that is damaged or does not hold exactly the layer's samples.
#[cfg(feature = "psd")]
pub fn decode_psd_zip_layer(
    blob: &[u8],
    lengths: &[u32],
    rows: u32,
    layout: &PsdRowLayout,
    predicted: bool,
) -> Result<Vec<u8>, DecodeError> {
    formats::psd_deep::decode_zip_layer(blob, lengths, rows as usize, layout, predicted)
}

/// The whole composite of an 8-bit PSD/PSB as RGBA (width, height, bytes),
/// including the Lab, duotone and multichannel modes ag-psd refuses.
///
/// # Errors
///
/// What [`psd_composite_plan`] or [`decode_psd_composite_rows`] refuses.
#[cfg(feature = "psd")]
pub fn decode_psd_composite(data: &[u8]) -> Result<PsdComposite, DecodeError> {
    formats::psd::decode_psd_composite(data)
}

/// Decode a Portable Float Map (PFM). `top_down` requests a vertical flip so
/// row 0 of the output is the PFM file's last (topmost, in image space) row —
/// the worker always passes `true` to match the existing TS parser's
/// `{ topDown: true }` call.
#[cfg(feature = "pfm")]
pub fn decode_pfm_fast(data: &[u8], top_down: bool) -> Result<DecodedArray, DecodeError> {
    decode_pfm_impl(data, top_down, true)
}

/// Initial-display variant for PFM's default gamma mode. Statistics remain
/// available through the regular entry point and are calculated lazily if the
/// user switches the visualization to auto-normalization.
#[cfg(feature = "pfm")]
pub fn decode_pfm_display_fast(data: &[u8], top_down: bool) -> Result<DecodedArray, DecodeError> {
    decode_pfm_impl(data, top_down, false)
}

/// Decode a NetPBM image (PBM/PGM/PPM, ASCII or binary).
#[cfg(feature = "netpbm")]
pub fn decode_ppm_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    decode_ppm_impl(data, true)
}

/// Initial-display variant for NetPBM's default gamma mode; see
/// [`decode_pfm_display_fast`].
#[cfg(feature = "netpbm")]
pub fn decode_ppm_display_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    decode_ppm_impl(data, false)
}

/// Owned-buffer display path used by wasm-bindgen. Binary 16-bit PGM/PPM can
/// byte-swap the transferred WASM input allocation in place, avoiding a
/// second 50-150 MiB Rust allocation. Other NetPBM variants use the regular
/// implementation.
#[cfg(feature = "netpbm")]
pub fn decode_ppm_display_owned(data: Vec<u8>) -> Result<DecodedArray, DecodeError> {
    formats::netpbm::decode_ppm_display_owned_impl(data)
}

/// Compatibility single-raster NumPy API. Preserves the historical selection
/// and conversion behavior for existing callers. Interactive viewers should
/// use [`NumpyDataset`] for compressed archives, layouts and plane navigation.
#[cfg(feature = "npy")]
pub fn decode_npy_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    decode_npy_impl(data)
}

#[cfg(feature = "npy")]
pub fn decode_npy_display_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    decode_npy_display_impl(data)
}

/// Decode a FITS file's first primary/IMAGE HDU with at least two axes.
#[cfg(feature = "fits")]
pub fn decode_fits_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    Ok(decode_fits_impl(data)?.into())
}

/// [`decode_fits_fast`] at the cube plane `options_json` selects
/// (`{"indices":{"Axis 3":k}}`); the metadata lists the cube's axes as
/// `selectors`.
///
/// # Errors
///
/// As [`decode_fits_fast`], or unparseable options.
#[cfg(feature = "fits")]
pub fn decode_fits_plane_fast(
    data: &[u8],
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    Ok(formats::fits::decode_fits_with(data, options_json)?.into())
}

/// The file inside a gzip stream of one or more members, up to 1 GiB.
///
/// # Errors
///
/// When the stream is damaged or cut short, or holds more than the limit.
#[cfg(feature = "fits")]
pub fn gunzip(data: &[u8]) -> Result<Vec<u8>, DecodeError> {
    formats::gzip::gunzip(data)
}

/// `decode_fits_plane_fast` on a partially read file; see `decode_nd2_ranged`.
#[cfg(feature = "fits")]
pub fn decode_fits_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    let file = sparse_pieces_wide(blob, offsets, lengths, file_size)?;
    Ok(formats::fits::decode_fits_sparse(&file, options_json)?.into())
}

/// Decode a classic NetCDF (CDF-1/CDF-2) file as either a regular raster or
/// an MPAS `nCells` polygon mesh. `options_json` is the JSON-serialized
/// `NetCdfDecodeOptions` (`{ variableName?, indices? }`).
#[cfg(feature = "netcdf")]
pub fn decode_netcdf_fast(data: &[u8], options_json: &str) -> Result<DecodedArray, DecodeError> {
    Ok(decode_netcdf_impl(data.into(), options_json)?.into())
}

/// [`decode_netcdf_fast`] for a caller that is done with the file: a
/// NetCDF-4 file is read in place instead of from a copy.
#[cfg(feature = "netcdf")]
pub fn decode_netcdf_owned(data: Vec<u8>, options_json: &str) -> Result<DecodedArray, DecodeError> {
    Ok(decode_netcdf_impl(data.into(), options_json)?.into())
}

/// `(file offset, start in blob, length)` of each piece.
#[cfg(feature = "netcdf")]
type OwnedPieces = Vec<(u64, usize, usize)>;

/// The pieces of a partially read file for a reader that keeps `blob`, and
/// the size of the file.
#[cfg(feature = "netcdf")]
fn owned_pieces(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
) -> Result<(OwnedPieces, u64), DecodeError> {
    let size = sparse_pieces_wide(blob, offsets, lengths, file_size)?.size();
    let mut at = 0usize;
    let pieces: OwnedPieces = offsets
        .iter()
        .zip(lengths)
        .map(|(&offset, &length)| {
            let start = at;
            at += length as usize;
            // Checked by `sparse_pieces_wide`: a file offset below 2^53.
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            let offset = offset as u64;
            (offset, start, length as usize)
        })
        .collect();
    Ok((pieces, size))
}

/// [`decode_netcdf_fast`] on a partially read file (see `sparse_pieces_wide`).
/// Bytes that are missing are asked for as `[need-range:OFFSET:LENGTH]`, once
/// for each range; the page reads them all and retries. `blob` is owned
/// because the HDF5 reader keeps it.
#[cfg(feature = "netcdf")]
pub fn decode_netcdf_ranged(
    blob: Vec<u8>,
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    let (pieces, size) = owned_pieces(&blob, offsets, lengths, file_size)?;
    Ok(formats::netcdf::decode_netcdf_sparse(blob, pieces, size, options_json)?.into())
}

#[cfg(feature = "contents")]
pub use formats::contents::ContentsAnswer;

/// What a file holds besides its picture, from the parts of it that were read
/// (see `sparse_pieces_wide`): the list, a text, rows of a table or a column.
/// `request_json` says which; see `formats/contents.rs`.
///
/// # Errors
///
/// As [`decode_netcdf_ranged`] for missing bytes, and when the file is of a
/// kind nothing here lists or holds nothing by the requested name.
#[cfg(feature = "contents")]
pub fn read_contents_ranged(
    blob: Vec<u8>,
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    request_json: &str,
) -> Result<ContentsAnswer, DecodeError> {
    let (pieces, size) = owned_pieces(&blob, offsets, lengths, file_size)?;
    formats::contents::read_contents(blob, pieces, size, request_json)
}

/// Decode one native (uncompressed) DICOM frame. `frame_index` selects a
/// frame from a multi-frame `NumberOfFrames` dataset (clamped to range).
/// Compressed (encapsulated) Pixel Data is rejected with the same error text
/// the TS parser uses, so `decode-worker.ts`'s existing JPEG-Baseline
/// fallback (TS frame extraction + the shared `decode_jpeg_fast`) keeps
/// working unchanged against this decoder.
/// Decode a standalone JPEG XR file (`.jxr`, `.wdp`, `.hdp`).
///
/// The same codestream decoder TIFF's compression 34934 uses; this entry point
/// exists because a bare JPEG XR file has no TIFF wrapper to describe it, so
/// the pixel format has to be read off the codestream itself.
#[cfg(feature = "jpegxr")]
pub fn decode_jpegxr_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    Ok(formats::jpegxr::decode_jpegxr_impl(data)?.into())
}

/// Decode a standalone JPEG 2000 file (`.jp2`, `.jpf`, `.jpx`, `.j2k`, `.j2c`,
/// `.jpc`).
///
/// The same codestream decoder TIFF's compression 34712 uses. It exists
/// separately because a bare JPEG 2000 file has no TIFF wrapper to describe
/// it, and because its precision has to be read off the codestream: a
/// Sentinel-2 band is 12 bits stored in 16, and normalizing it against the
/// storage width would render it at a sixteenth brightness.
///
/// # Errors
///
/// When the file is not JPEG 2000 or cannot be shown.
#[cfg(feature = "jpeg2000")]
pub fn decode_jpeg2000_fast(
    data: &[u8],
    request: Jpeg2000Request,
) -> Result<DecodedArray, DecodeError> {
    Ok(formats::jpeg2000::decode_jpeg2000_impl(data, request)?.into())
}

/// What to decode of a standalone JPEG 2000 file. The default is all of it.
#[derive(Debug, Clone, Copy, Default)]
pub struct Jpeg2000Request {
    /// What to show of a file with more than four components: 0 is components
    /// 1 to 3 as colours, n component n, and `None` whichever suits the file.
    /// The metadata's selector lists them. Other files ignore it.
    pub view: Option<u32>,
    /// How often to halve the picture, by leaving out its finest wavelet
    /// levels; at most as often as [`jpeg2000_layout`] says.
    pub reduction: u8,
    /// Only this x, y, width and height, in pixels of the reduced picture.
    /// The samples are those of the whole decode.
    pub region: Option<[u32; 4]>,
}

/// Width, height, and how often the picture can be halved by
/// [`Jpeg2000Request::reduction`]; 0 when it can only be decoded whole.
///
/// # Errors
///
/// As [`decode_jpeg2000_fast`].
#[cfg(feature = "jpeg2000")]
pub fn jpeg2000_layout(data: &[u8]) -> Result<(u32, u32, u8), DecodeError> {
    formats::jpeg2000::jpeg2000_layout_impl(data)
}

/// One share of a standalone JPEG 2000 file's code blocks, entropy-decoded:
/// those at positions congruent to `part` modulo `parts` in decoding order.
/// Workers decode the shares concurrently and
/// [`decode_jpeg2000_from_parts`] finishes the image, with exactly the
/// samples of [`decode_jpeg2000_fast`].
///
/// Present without the decoder too, as an `[external-codec:JPEG 2000]` error,
/// so the core glue the strip workers load carries the export the codec
/// module they instantiate implements.
///
/// # Errors
///
/// When the file is not JPEG 2000 or cannot be shown, `part` is not below
/// `parts`, or this build has no JPEG 2000 decoder.
pub fn jpeg2000_code_block_part(
    data: &[u8],
    part: u32,
    parts: u32,
    request: Jpeg2000Request,
) -> Result<Vec<f32>, DecodeError> {
    #[cfg(feature = "jpeg2000")]
    {
        formats::jpeg2000::jpeg2000_code_block_part_impl(data, part, parts, request)
    }
    #[cfg(not(feature = "jpeg2000"))]
    {
        let _ = (data, part, parts, request);
        Err(formats::external_codec::needed(
            "JPEG 2000",
            "A JPEG 2000 file",
        ))
    }
}

/// Finish a standalone JPEG 2000 decode from every share of
/// [`jpeg2000_code_block_part`], concatenated in `part` order into
/// `coefficients`, `part_lengths` giving each share's length.
///
/// # Errors
///
/// As [`decode_jpeg2000_fast`], and when the shares do not fit the
/// codestream's code blocks.
pub fn decode_jpeg2000_from_parts(
    data: &[u8],
    coefficients: Vec<f32>,
    part_lengths: &[usize],
    request: Jpeg2000Request,
) -> Result<DecodedArray, DecodeError> {
    #[cfg(feature = "jpeg2000")]
    {
        Ok(formats::jpeg2000::decode_jpeg2000_from_parts_impl(
            data,
            coefficients,
            part_lengths,
            request,
        )?
        .into())
    }
    #[cfg(not(feature = "jpeg2000"))]
    {
        let _ = (data, coefficients, part_lengths, request);
        Err(formats::external_codec::needed(
            "JPEG 2000",
            "A JPEG 2000 file",
        ))
    }
}

/// A decoded frame or channel of a JPEG XL file.
#[cfg(feature = "jxl")]
pub struct JxlPlane {
    pub image: DecodedArray,
    /// The ICC profile to show the samples with; empty for sRGB and for
    /// everything that is no colour picture of integers.
    pub display_profile: Vec<u8>,
}

/// Standalone JPEG XL (`.jxl`) at the frame and channel that `options_json`
/// selects (`{"indices":{"Frame":2,"Channel":1}}`); the metadata lists what
/// there is to choose as `selectors`. Built only into the separate
/// `jxl-decoder` WebAssembly module; see `formats::jxl` for why it is not part
/// of `all-formats`.
#[cfg(feature = "jxl")]
pub fn decode_jxl_plane(data: &[u8], options_json: &str) -> Result<JxlPlane, DecodeError> {
    use formats::jxl::Samples;
    let mut image = formats::jxl::decode_shown(data, options_json)?;
    let metadata_json = image.metadata_json();
    let (sample_kind, data_u8, data_u16, data_f32) = match image.samples {
        Samples::U8(samples) => (1, samples, Vec::new(), Vec::new()),
        Samples::U16(samples) => (2, Vec::new(), samples, Vec::new()),
        Samples::F32(samples) => (0, Vec::new(), Vec::new(), samples),
    };
    let display_profile = image.display_profile;
    let image = DecodedArray {
        width: image.width,
        height: image.height,
        channels: image.channels,
        bits_per_sample: image.bits_per_sample,
        sample_format: image.sample_format,
        type_min: 0.0,
        type_max: image.type_max,
        source_numeric_type: image.source_numeric_type.into(),
        sample_kind,
        format_label: String::new(),
        metadata_json,
        data_f32,
        data_u8,
        data_u16,
        data_exact: Vec::new(),
        packed_len: None,
        source_data_offset: 0,
        can_reuse_source: false,
        taken: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    }
    .finalize_stats();
    Ok(JxlPlane {
        image,
        display_profile,
    })
}

/// Standalone lossless JPEG (`SOF3`), which browsers cannot decode. The core
/// build answers with an `[external-codec:lossless JPEG]` error and the
/// webview retries in the heavy-codec module.
#[cfg(feature = "png")]
pub fn decode_jpeg_lossless_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    formats::ljpeg::decode(data)
}

/// Every data element of a DICOM file (File Meta Information and dataset,
/// sequences included) as JSON for the metadata browser. Never fails; see
/// `formats/dicom_tags.rs` for the shape.
#[cfg(feature = "dicom")]
pub fn dicom_tags_json(data: &[u8]) -> String {
    formats::dicom_tags::dicom_tags_json(data)
}

/// The full value of row `index` of [`dicom_tags_json`], whose listing
/// shortens long text, number lists and binary values.
#[cfg(feature = "dicom")]
pub fn dicom_tag_value(data: &[u8], index: usize) -> String {
    formats::dicom_tags::dicom_tag_value(data, index)
}

#[cfg(feature = "dicom")]
pub fn decode_dicom_fast(data: &[u8], frame_index: u32) -> Result<DecodedArray, DecodeError> {
    Ok(dicom_array(decode_dicom_impl(data, frame_index)?))
}

#[cfg(feature = "dicom")]
fn dicom_array(decoded: formats::dicom::DicomImage) -> DecodedArray {
    let formats::dicom::DicomImage {
        image,
        padding,
        labels,
    } = decoded;
    let mut decoded = DecodedArray::from(image);
    if let Some((low, high)) = padding {
        decoded.leave_out_of_range(low, high);
    }
    if !labels.is_empty() {
        decoded.data_exact = labels;
    }
    decoded
}

#[cfg(feature = "dicom")]
pub use formats::dicom::DicomJpeg2000Frame;

/// The codestream of a DICOM frame worth decoding in several workers: JPEG
/// 2000 of at least `min_bytes`. The workers each take a share of it with
/// [`jpeg2000_code_block_part`] and [`decode_dicom_from_parts`] finishes.
///
/// # Errors
///
/// As [`decode_dicom_fast`] for a file whose header or frame cannot be read.
#[cfg(feature = "dicom")]
pub fn dicom_jpeg2000_frame(
    data: &[u8],
    frame_index: u32,
    min_bytes: usize,
) -> Result<Option<DicomJpeg2000Frame>, DecodeError> {
    formats::dicom::dicom_jpeg2000_frame_impl(data, frame_index, min_bytes)
}

/// [`decode_dicom_fast`] on a partially read file (see `sparse_pieces_wide`):
/// the header and one frame. `options_json` holds `frameIndex`. Bytes that are
/// missing are asked for as `[need-range:OFFSET:LENGTH]`; a file whose frames
/// cannot be told apart from its header asks for all of it.
///
/// # Errors
///
/// As [`decode_dicom_fast`], and for the bytes it still needs.
#[cfg(feature = "dicom")]
pub fn decode_dicom_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    let file = sparse_pieces_wide(blob, offsets, lengths, file_size)?;
    formats::dicom_ranged::decode_dicom_ranged(&file, options_json).map(dicom_array)
}

/// [`dicom_jpeg2000_frame`] on a partially read file.
///
/// # Errors
///
/// As [`decode_dicom_ranged`].
#[cfg(feature = "dicom")]
pub fn dicom_jpeg2000_frame_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    frame_index: u32,
    min_bytes: usize,
) -> Result<Option<DicomJpeg2000Frame>, DecodeError> {
    let file = sparse_pieces_wide(blob, offsets, lengths, file_size)?;
    formats::dicom_ranged::dicom_jpeg2000_frame_ranged(&file, frame_index, min_bytes)
}

/// Finish a [`DicomJpeg2000Frame`] from every worker's share, concatenated in
/// `part` order; the result equals [`decode_dicom_fast`]'s.
///
/// # Errors
///
/// As [`decode_dicom_fast`], and when the shares do not fit the codestream.
#[cfg(feature = "dicom")]
pub fn decode_dicom_from_parts(
    header: &[u8],
    codestream: &[u8],
    frame_index: u32,
    coefficients: Vec<f32>,
    part_lengths: &[usize],
) -> Result<DecodedArray, DecodeError> {
    let shares = formats::dicom::Jpeg2000Shares {
        codestream,
        coefficients,
        part_lengths,
    };
    formats::dicom::decode_dicom_with(header, frame_index, Some(shares)).map(dicom_array)
}

/// Decode a Zeiss CZI plane. `options_json` is the JSON-serialized
/// `CziDecodeOptions` (`{ indices?: Record<string, number> }`) selecting the
/// Z/C/T/... coordinate to assemble; unspecified axes default to their first
/// coordinate. JPEG, LZW and Zstd subblocks decode in the core module; JPEG XR
/// uses the same lazy heavy-codec retry as TIFF and standalone `.jxr` files.
#[cfg(feature = "czi")]
pub fn decode_czi_fast(data: &[u8], options_json: &str) -> Result<DecodedArray, DecodeError> {
    Ok(czi_array(decode_czi_impl(data, options_json)?))
}

/// Assemble a CZI picture whose value range leaves out what no tile covers:
/// the zeros there are not measurements.
#[cfg(feature = "czi")]
fn czi_array(pixels: formats::czi::CziPixels) -> DecodedArray {
    let formats::czi::CziPixels { mut image, covered } = pixels;
    let channels = image.channels as usize;
    let gaps = covered.and_then(|covered| {
        let first = covered.iter().position(|&covered| covered)?;
        Some((covered, first))
    });
    let Some((covered, first)) = gaps else {
        return image.into();
    };
    // While the range is measured, the gaps repeat a covered pixel.
    let sample = image.data[first * channels..(first + 1) * channels].to_vec();
    let fill = |data: &mut [f32], value: &[f32]| {
        for (pixel, &covered) in data.chunks_exact_mut(channels).zip(&covered) {
            if !covered {
                pixel.copy_from_slice(value);
            }
        }
    };
    fill(&mut image.data, &sample);
    // The exact copy is compared with the carrier, so it is attached after.
    let exact = std::mem::take(&mut image.exact);
    let mut array = DecodedArray::from(image);
    fill(&mut array.data_f32, &vec![0.0; channels]);
    array.data_exact = exact_if_rounded(exact, &array.data_f32);
    array
}

/// Ranged CZI access, step 1: the directory and metadata positions, from
/// the file's first 512 bytes. See `czi_layout`.
#[cfg(feature = "czi")]
pub fn czi_header(head: &[u8]) -> Result<String, DecodeError> {
    czi_header_json(head)
}

/// The attachments (slide label, overview, ...) listed in a ZISRAWATTDIR
/// segment, as `[{name, type, position}]`.
#[cfg(feature = "czi")]
pub fn czi_attachments(segment: &[u8]) -> Result<String, DecodeError> {
    czi_attachments_json(segment)
}

/// Ranged CZI access, step 2: from the ZISRAWDIRECTORY and ZISRAWMETADATA
/// segments (each from its segment header; metadata may be empty), the plane
/// `options_json` selects: size, channels, numeric domain, stored pyramid
/// `factors` (1 first), `needsJpegXr` and the plane's `metadataJson`.
#[cfg(feature = "czi")]
pub fn czi_layout(
    directory: &[u8],
    metadata: &[u8],
    options_json: &str,
) -> Result<String, DecodeError> {
    czi_layout_json(directory, metadata, options_json)
}

/// Ranged CZI access, step 3: the subblock byte ranges a region needs.
/// `options_json` adds to the plane indices `factor` (output pixel spacing in
/// full-resolution pixels), `rect` (full-resolution, from the plane's
/// top-left; the whole plane when absent), `fileSize` and `boundaries`
/// (other known segment starts, e.g. directory and metadata).
#[cfg(feature = "czi")]
pub fn czi_region_plan(directory: &[u8], options_json: &str) -> Result<String, DecodeError> {
    czi_region_plan_json(directory, options_json)
}

/// Ranged CZI access, step 4: decode the planned region from the planned
/// ranges, concatenated in `blob` with each one's start in `offsets`.
#[cfg(feature = "czi")]
pub fn decode_czi_region(
    directory: &[u8],
    options_json: &str,
    blob: &[u8],
    offsets: &[u32],
) -> Result<DecodedArray, DecodeError> {
    let pixels = decode_czi_region_impl(directory, options_json, blob, offsets)?;
    Ok(czi_array(pixels))
}

#[cfg(feature = "czi")]
pub use formats::czi::CziTile;

/// Ranged CZI access for scenes: decode one planned subblock by itself, from
/// its byte range and the plan's `plane` and `entry`, without the directory.
#[cfg(feature = "czi")]
pub fn decode_czi_tile(options_json: &str, blob: &[u8]) -> Result<CziTile, DecodeError> {
    decode_czi_tile_impl(options_json, blob)
}

/// Decode one plane of a Nikon ND2. `options_json` is the same
/// `{ indices?: Record<string, number> }` shape CZI uses, selecting the
/// T/P/Z/C coordinate. Only modern (chunk-based) uncompressed ND2 decodes;
/// legacy containers and Nikon's lossless/lossy modes are rejected by name.
#[cfg(feature = "nd2")]
pub fn decode_nd2_fast(data: &[u8], options_json: &str) -> Result<DecodedArray, DecodeError> {
    Ok(decode_nd2_impl(data, options_json)?.into())
}

/// Decode one plane of a Leica LIF. `options_json` extends the shared
/// `{ indices?: Record<string, number> }` shape with an `S` axis selecting
/// which image series in the file to read; `.lifext` sidecars are not needed.
#[cfg(feature = "lif")]
pub fn decode_lif_fast(data: &[u8], options_json: &str) -> Result<DecodedArray, DecodeError> {
    Ok(decode_lif_impl(data, options_json)?.into())
}

/// The pieces of a partially read file as a `SparseFile`: `blob` holds them
/// back to back, `lengths[i]` bytes each, read from file offset `offsets[i]`.
#[cfg(any(
    feature = "nd2",
    feature = "lif",
    feature = "npy",
    feature = "fits",
    feature = "netcdf",
    feature = "dicom",
    feature = "camera-raw"
))]
fn sparse_pieces_wide<'a>(
    blob: &'a [u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
) -> Result<formats::scientific_common::SparseFile<'a>, DecodeError> {
    let as_offset = |value: f64, what: &str| -> Result<u64, DecodeError> {
        if (0.0..=9_007_199_254_740_991.0).contains(&value) && value.fract() == 0.0 {
            // Checked just above: a non-negative integer f64 holds exactly.
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            Ok(value as u64)
        } else {
            Err(DecodeError::new(format!(
                "Ranged read: invalid {what} {value}"
            )))
        }
    };
    if offsets.len() != lengths.len() {
        return Err(DecodeError::new(
            "Ranged read: offsets and lengths disagree",
        ));
    }
    let mut pieces = Vec::with_capacity(offsets.len());
    let mut at = 0usize;
    for (&offset, &length) in offsets.iter().zip(lengths) {
        let length =
            usize::try_from(length).map_err(|_| DecodeError::new("Ranged read: piece too long"))?;
        let end = at
            .checked_add(length)
            .filter(|&end| end <= blob.len())
            .ok_or_else(|| DecodeError::new("Ranged read: pieces exceed the buffer"))?;
        pieces.push((as_offset(offset, "offset")?, &blob[at..end]));
        at = end;
    }
    Ok(formats::scientific_common::SparseFile::new_wide(
        as_offset(file_size, "file size")?,
        pieces,
    ))
}

/// [`sparse_pieces_wide`] for the decoders that address a file with `usize`.
#[cfg(any(feature = "nd2", feature = "lif", feature = "npy"))]
fn sparse_pieces<'a>(
    blob: &'a [u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
) -> Result<formats::scientific_common::SparseFile<'a>, DecodeError> {
    let file = sparse_pieces_wide(blob, offsets, lengths, file_size)?;
    if usize::try_from(file.size()).is_err() {
        return Err(DecodeError::new(format!(
            "Ranged read: invalid file size {file_size}"
        )));
    }
    Ok(file)
}

/// Where a camera raw photo keeps its finished pictures, as JSON (see
/// `formats/camera_raw.rs`), from the pieces of the file read so far.
#[cfg(feature = "camera-raw")]
pub fn camera_raw_plan_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
) -> Result<String, DecodeError> {
    let file = sparse_pieces_wide(blob, offsets, lengths, file_size)?;
    formats::camera_raw::camera_raw_plan(&file)
}

/// Decode one C-order NPY plane with only its header and sample range.
#[cfg(feature = "npy")]
pub fn decode_npy_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    let file = sparse_pieces_wide(blob, offsets, lengths, file_size)?;
    NumpyDataset::decode_ranged(&file, options_json)
}

/// Decode one uncompressed NIfTI plane with only its header and sample range.
#[cfg(feature = "npy")]
pub fn decode_volume_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    let file = sparse_pieces_wide(blob, offsets, lengths, file_size)?;
    VolumeDataset::decode_ranged(&file, options_json)
}

/// `decode_nd2_fast` on a partially read file (see `sparse_pieces`). A plane
/// needing bytes not supplied fails with `[need-range:OFFSET:LENGTH]`; the
/// page reads that range and retries (media/modules/ranged-source.ts).
#[cfg(feature = "nd2")]
pub fn decode_nd2_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    let file = sparse_pieces(blob, offsets, lengths, file_size)?;
    Ok(decode_nd2_sparse(&file, options_json)?.into())
}

/// `decode_lif_fast` on a partially read file; see `decode_nd2_ranged`.
#[cfg(feature = "lif")]
pub fn decode_lif_ranged(
    blob: &[u8],
    offsets: &[f64],
    lengths: &[u32],
    file_size: f64,
    options_json: &str,
) -> Result<DecodedArray, DecodeError> {
    let file = sparse_pieces(blob, offsets, lengths, file_size)?;
    Ok(decode_lif_sparse(&file, options_json)?.into())
}

/// Decode a Becker & Hickl SDT TCSPC histogram image. `options_json` selects
/// the data block, visualization mode, and raw time bin.
#[cfg(feature = "sdt")]
pub fn decode_sdt_fast(data: &[u8], options_json: &str) -> Result<DecodedArray, DecodeError> {
    Ok(decode_sdt_impl(data, options_json, &mut None)?.into())
}

/// An SDT file viewed several times: the block shown last stays decompressed,
/// so that another time bin or mode costs only its own pass over the samples.
#[cfg(feature = "sdt")]
#[derive(Default)]
pub struct SdtViews {
    unpacked: Option<formats::sdt::UnpackedBlock>,
}

#[cfg(feature = "sdt")]
impl SdtViews {
    /// `decode_sdt_fast`; `data` must be the same file on every call.
    pub fn decode(&mut self, data: &[u8], options_json: &str) -> Result<DecodedArray, DecodeError> {
        Ok(decode_sdt_impl(data, options_json, &mut self.unpacked)?.into())
    }

    /// The photon counts per time bin, summed over rows of pixels given as
    /// `y, x, length`.
    pub fn curve(
        &mut self,
        data: &[u8],
        options_json: &str,
        spans: &[u32],
    ) -> Result<Vec<f64>, DecodeError> {
        sdt_curve(data, options_json, spans, &mut self.unpacked)
    }
}

/// Where the HEVC data of a HEIC photo is and how to put its tiles together,
/// as JSON. The pixels are decoded elsewhere: this crate has no HEVC decoder.
#[cfg(feature = "heif")]
#[cfg(feature = "heif")]
pub fn heic_plan(data: &[u8]) -> Result<String, DecodeError> {
    formats::heif::heif_plan_json(data)
}

#[cfg(feature = "heif")]
pub use formats::light::{
    hdr_pixel_nits, hdr_to_display, linear_rgb_to_srgb, HdrEncoding, HdrTransfer,
};
#[cfg(feature = "heif")]
pub use formats::yuv::{yuv_rows_to_rgb16, PlaneRows, YuvLayout};

/// Read metadata from a WebP, AVIF, HEIC, BMP or TGA header as JSON.
/// Icon metadata also requires the `bmp` and `png` features.
#[cfg(feature = "heif")]
pub fn image_details(data: &[u8], format: &str) -> Result<String, DecodeError> {
    formats::image_details::image_details_json(data, format)
}

// Canonical Rust names. The `*_fast` spellings above are retained because the
// WASM adapter's public JavaScript API has used them for years.
#[cfg(feature = "czi")]
pub use decode_czi_fast as decode_czi;
#[cfg(feature = "dicom")]
pub use decode_dicom_fast as decode_dicom;
#[cfg(feature = "exr")]
pub use decode_exr_fast as decode_exr;
#[cfg(feature = "lif")]
pub use decode_lif_fast as decode_lif;
#[cfg(feature = "nd2")]
pub use decode_nd2_fast as decode_nd2;
#[cfg(feature = "sdt")]
pub use decode_sdt_fast as decode_sdt;
#[cfg(feature = "exr")]
pub fn exr_zip_f32_plan(data: &[u8]) -> Result<Option<ExrZipPlan>, DecodeError> {
    formats::exr::zip_f32_plan(data, 0)
}

/// [`exr_zip_f32_plan`] for channel group `group`, or the group labelled
/// `label` (as [`decode_exr_channels_fast`] chooses them).
///
/// # Errors
///
/// As [`exr_zip_f32_plan`].
#[cfg(feature = "exr")]
pub fn exr_zip_f32_plan_channels(
    data: &[u8],
    group: u32,
    label: &str,
) -> Result<Option<ExrZipPlan>, DecodeError> {
    formats::exr::zip_f32_plan_labelled(data, group, label)
}

#[cfg(feature = "exr")]
pub use formats::exr::exr_zip_plan_from;
#[cfg(feature = "exr-depth")]
pub use formats::exr::{decode_exr_depth_fast, exr_depth_plan_from};

#[cfg(feature = "exr")]
pub fn decode_exr_zip_f32_blocks(
    blob: &[u8],
    counts: &[u32],
    rows: &[u32],
    width: u32,
) -> Result<Vec<u8>, DecodeError> {
    formats::exr::decode_zip_f32_blocks(blob, counts, rows, width)
}

/// Rows of a multi-channel ZIP16 EXR (channel pixel types `kinds`), the
/// plan's `selection` interleaved as `decode_exr_fast` returns it, and their
/// display range.
///
/// # Errors
///
/// Malformed or truncated blocks, or a selection outside the channels.
#[cfg(feature = "exr")]
pub fn decode_exr_zip_f32_blocks_selected(
    blob: &[u8],
    counts: &[u32],
    rows: &[u32],
    width: u32,
    kinds: &[u32],
    selection: &[i32],
) -> Result<(Vec<f32>, f64, f64), DecodeError> {
    formats::exr::decode_zip_f32_blocks_selected(blob, counts, rows, width, kinds, selection)
}

/// Rows of independently compressed EXR blocks (scanlines, or whole rows of
/// tiles) of any codec but HTJ2K, decompressed as the full decode does and shown as `decode_zip_f32_blocks_selected` shows ZIP16:
/// the samples are those `decode_exr_fast` returns. `header` is the planned
/// file's header bytes ([`ExrZipPlan::header`]).
///
/// # Errors
///
/// Malformed blocks, blocks out of order, or a selection outside the channels.
#[cfg(feature = "exr")]
pub fn decode_exr_blocks_selected(
    header: &[u8],
    blob: &[u8],
    counts: &[u32],
    y_coordinates: &[i32],
    width: u32,
    kinds: &[u32],
    selection: &[i32],
) -> Result<(Vec<f32>, f64, f64), DecodeError> {
    formats::exr::decode_blocks_selected(
        header,
        blob,
        counts,
        y_coordinates,
        width,
        kinds,
        selection,
    )
}

/// `decode_exr_zip_f32_blocks` plus the finite min/max of the samples, the
/// same scan the strip workers used to run in JavaScript.
///
/// # Errors
///
/// As `decode_exr_zip_f32_blocks`.
#[cfg(feature = "exr")]
pub fn decode_exr_zip_f32_blocks_with_range(
    blob: &[u8],
    counts: &[u32],
    rows: &[u32],
    width: u32,
) -> Result<RawStripRange, DecodeError> {
    let data = decode_exr_zip_f32_blocks(blob, counts, rows, width)?;
    let range = Some(raw_range_f32_le(&data));
    Ok(RawStripRange { data, range })
}
#[cfg(feature = "fits")]
pub use decode_fits_fast as decode_fits;
#[cfg(feature = "hdr")]
pub use decode_hdr_fast as decode_hdr;
#[cfg(feature = "jpeg")]
pub use decode_jpeg_fast as decode_jpeg;
#[cfg(feature = "netcdf")]
pub use decode_netcdf_fast as decode_netcdf;
#[cfg(feature = "npy")]
pub use decode_npy_fast as decode_numpy;
#[cfg(feature = "pfm")]
pub use decode_pfm_fast as decode_pfm;
#[cfg(feature = "png")]
pub use decode_png16_fast as decode_png16;
#[cfg(feature = "netpbm")]
pub use decode_ppm_fast as decode_netpbm;

/// One band of a PAM with more than four, which `decode_netpbm` shows the
/// first of; other files decode as they do there.
///
/// # Errors
///
/// As [`decode_netpbm`].
#[cfg(feature = "netpbm")]
pub fn decode_netpbm_band(data: &[u8], band: u32) -> Result<DecodedArray, DecodeError> {
    formats::netpbm::decode_ppm_band(data, false, band as usize)
}

// ---------------------------------------------------------------------------
// Strip-parallel decoding of predictor-3 float TIFFs.
//
// The single-threaded path (`try_decode_float_predictor_strips`) already treats
// each strip as an independent unit of work. These two entry points expose that
// split so a caller can fan strips out across workers: `tiff_float_strip_plan`
// reports the layout once, then each worker calls `decode_tiff_float_strip_range`
// with ONLY the compressed bytes for its own strips. Total bytes moved across
// the worker boundary is therefore one file's worth, not one per worker.
// ---------------------------------------------------------------------------

/// Layout of a TIFF whose blocks can each be decoded on their own, or `None`
/// if the file is not that shape.
///
/// A "strip" in this API is a UNIT OF WORK: one strip of a stripped file, or
/// one whole tile ROW of a tiled one. Both are full-width bands of the image,
/// which is what lets a worker return rows the caller places at a single
/// offset. `offsets`/`counts` list blocks in row-major order, with
/// all separate planes of a strip or tile next to one another.
#[derive(Clone)]
pub struct TiffFloatStripPlan {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub bits_per_sample: u32,
    pub compression: u32,
    /// 1 = none, 2 = horizontal, 3 = floating-point.
    pub predictor: u32,
    /// TIFF SampleFormat: 1 = uint, 2 = int, 3 = float.
    pub sample_format: u32,
    /// TIFF PlanarConfiguration: 1 = chunky, 2 = separate channel planes.
    pub planar_configuration: u32,
    /// TIFF Orientation tag (1-8).
    pub orientation: u32,
    pub photometric_interpretation: u32,
    pub little_endian: bool,
    /// Image rows covered by one unit: `RowsPerStrip`, or `TileLength`.
    pub rows_per_strip: u32,
    /// `TileWidth`/`TileLength`, both zero for a stripped file.
    pub tile_width: u32,
    pub tile_length: u32,
    /// Tiles per tile row; 1 for a stripped file.
    pub blocks_across: u32,
    /// Tag 50674's second value, for LERC blocks.
    pub lerc_additional_compression: u32,
    /// Byte offset of each block within the file.
    pub offsets: Vec<u64>,
    /// Compressed length of each block.
    pub counts: Vec<u64>,
    /// `JPEGTables` (tag 347) for compression 7; empty otherwise. Callers that
    /// slice blocks for workers complete each block with these.
    pub jpeg_tables: Vec<u8>,
}

#[cfg(feature = "tiff")]
impl TiffFloatStripPlan {
    pub fn blocks_per_unit(&self) -> usize {
        formats::tiff::strips::blocks_per_band(
            self.blocks_across,
            self.channels,
            self.planar_configuration,
        )
    }
}

#[cfg(feature = "tiff")]
pub fn tiff_float_strip_plan(data: &[u8]) -> Option<TiffFloatStripPlan> {
    tiff_float_strip_plan_page(data, 0)
}

/// [`tiff_float_strip_plan`] for any zero-based page, so one image of a
/// multi-image file can be decoded from its own blocks.
#[cfg(feature = "tiff")]
pub fn tiff_float_strip_plan_page(data: &[u8], page_index: u32) -> Option<TiffFloatStripPlan> {
    let mut plan = formats::tiff::float_strip_plan_for_page(data, page_index)?;
    // Only the single-image preview uses virtual bands. Multi-page loads
    // retain physical strip boundaries for navigation and metadata.
    if page_index == 0
        && plan.compression == 1
        && plan.needs_bounded_preview()
        && tiff_page_count(data).ok() == Some(1)
    {
        plan.split_raw_preview_bands();
    }
    Some(TiffFloatStripPlan {
        width: plan.width,
        height: plan.height,
        channels: plan.channels,
        bits_per_sample: plan.bits_per_sample,
        compression: plan.compression,
        predictor: plan.predictor,
        sample_format: plan.sample_format,
        planar_configuration: plan.planar_configuration,
        orientation: plan.orientation,
        photometric_interpretation: plan.photometric_interpretation,
        little_endian: plan.little_endian,
        rows_per_strip: plan.rows_per_strip,
        tile_width: plan.tile_width,
        tile_length: plan.tile_length,
        blocks_across: plan.blocks_across,
        lerc_additional_compression: plan.lerc_additional_compression,
        offsets: plan.offsets,
        counts: plan.counts,
        jpeg_tables: plan.jpeg_tables,
    })
}

/// Decode a contiguous run of strips.
///
/// `blob` is the concatenation of those strips' compressed bytes and `counts`
/// their individual lengths, so the caller slices the file once rather than
/// handing every worker the whole thing. `first_strip` locates the run so the
/// last strip's short row count is handled correctly.
///
/// Returns the decoded samples for exactly these strips, row-major, ready to be
/// copied into the assembled image at row `first_strip * rows_per_strip`.
#[cfg(feature = "tiff")]
pub fn decode_tiff_float_strip_range(
    blob: &[u8],
    counts: &[u32],
    first_strip: u32,
    plan: &TiffFloatStripPlan,
) -> Result<Vec<f32>, DecodeError> {
    let inner = inner_plan(plan);
    let raster = formats::tiff::strips::decode_unit_range(blob, counts, first_strip, &inner)?;
    let raster = if plan.photometric_interpretation == 5 {
        formats::tiff::convert_cmyk_u8_to_rgb(raster, plan.channels).0
    } else {
        raster
    };
    Ok(formats::tiff::strips::strip_bytes_to_f32(&raster, &inner))
}

/// `decode_tiff_float_strip_range` plus the finite `(min, max)` of the
/// returned f32 samples, `(inf, -inf)` when there are none.
///
/// Workers used to scan the returned samples in JavaScript. This scans the
/// same converted values while they are still in cache, so the reported range
/// is exactly the range of what the caller receives.
///
/// # Errors
///
/// As `decode_tiff_float_strip_range`.
#[cfg(feature = "tiff")]
pub fn decode_tiff_float_strip_range_with_range(
    blob: &[u8],
    counts: &[u32],
    first_strip: u32,
    plan: &TiffFloatStripPlan,
) -> Result<FloatStripRange, DecodeError> {
    let inner = inner_plan(plan);
    let raster = formats::tiff::strips::decode_unit_range(blob, counts, first_strip, &inner)?;
    let raster = if plan.photometric_interpretation == 5 {
        formats::tiff::convert_cmyk_u8_to_rgb(raster, plan.channels).0
    } else {
        raster
    };
    let samples = formats::tiff::strips::strip_bytes_to_f32(&raster, &inner);
    let (min, max, _) = pipeline::stats::finite_range_mono_f32(&samples);
    let exact = strip_exact_bytes(raster, &inner, &samples);
    Ok(FloatStripRange {
        samples,
        min: f64::from(min),
        max: f64::from(max),
        exact,
    })
}

/// A strip range converted to the f32 carrier.
#[cfg(feature = "tiff")]
pub struct FloatStripRange {
    pub samples: Vec<f32>,
    /// Finite range of `samples`, `(inf, -inf)` when there is none.
    pub min: f64,
    pub max: f64,
    /// The stored samples when f32 rounds one of them, in the layout of
    /// `samples`, as [`TiffResult::take_exact_bytes`] gives them.
    pub exact: Vec<u8>,
}

/// The raster's int32, uint32 or float64 samples as little-endian bytes when
/// the f32 `carrier` rounds at least one of them (NaN aside); otherwise
/// nothing. Takes the decoded raster, so keeping it costs no copy.
#[cfg(feature = "tiff")]
#[allow(clippy::float_cmp)] // whether the f32 value is exactly the stored one
pub(crate) fn strip_exact_bytes(
    mut raster: Vec<u8>,
    plan: &formats::tiff::strips::FloatStripPlan,
    carrier: &[f32],
) -> Vec<u8> {
    let wide_integer = matches!(plan.sample_format, 1 | 2) && plan.bits_per_sample == 32;
    let float64 = plan.sample_format == 3 && plan.bits_per_sample == 64;
    if !(wide_integer || float64) {
        return Vec::new();
    }
    if !plan.decodes_little_endian() {
        swap_sample_bytes(&mut raster, (plan.bits_per_sample / 8) as usize);
    }
    let rounded = if wide_integer {
        integer_samples_round(&raster, plan.sample_format == 2, carrier)
    } else {
        let (words, _) = raster.as_chunks::<8>();
        words.len() == carrier.len()
            && words.iter().zip(carrier).any(|(word, &value)| {
                let stored = f64::from_le_bytes(*word);
                !(stored.is_nan() && value.is_nan()) && f64::from(value) != stored
            })
    };
    if rounded {
        raster
    } else {
        Vec::new()
    }
}

/// The internal plan carries the geometry; the public one is the wire form.
#[cfg(feature = "tiff")]
fn inner_plan(plan: &TiffFloatStripPlan) -> formats::tiff::strips::FloatStripPlan {
    formats::tiff::strips::FloatStripPlan {
        width: plan.width,
        height: plan.height,
        channels: plan.channels,
        bits_per_sample: plan.bits_per_sample,
        compression: plan.compression,
        predictor: plan.predictor,
        sample_format: plan.sample_format,
        planar_configuration: plan.planar_configuration,
        orientation: plan.orientation,
        photometric_interpretation: plan.photometric_interpretation,
        little_endian: plan.little_endian,
        rows_per_strip: plan.rows_per_strip,
        tile_width: plan.tile_width,
        tile_length: plan.tile_length,
        blocks_across: plan.blocks_across,
        lerc_additional_compression: plan.lerc_additional_compression,
        // A range decode is told its blocks by `counts`; the plan's own block
        // table is only needed by the caller doing the slicing.
        offsets: Vec::new(),
        counts: Vec::new(),
        jpeg_tables: plan.jpeg_tables.clone(),
        // Such pages have no parallel plan.
        palette: Vec::new(),
        reverse_bits: false,
        fax: None,
    }
}

/// Metadata accompanying a strip-parallel decode.
pub struct TiffStripMetadata {
    pub rows_per_strip: u32,
    pub page_count: u32,
    pub photometric_interpretation: u32,
    /// See [`TiffResult::mislabeled_jpeg`].
    pub mislabeled_jpeg: bool,
    pub all_tags_json: String,
    pub ome_xml: String,
    pub geo_json: String,
    pub page_directory_json: String,
}

#[cfg(feature = "tiff")]
pub fn tiff_strip_metadata(data: &[u8]) -> Result<TiffStripMetadata, DecodeError> {
    tiff_strip_metadata_page(data, 0)
}

/// [`tiff_strip_metadata`] with the tags of any zero-based page.
#[cfg(feature = "tiff")]
pub fn tiff_strip_metadata_page(
    data: &[u8],
    page_index: u32,
) -> Result<TiffStripMetadata, DecodeError> {
    formats::tiff::strip_metadata_for(data, page_index).map(|m| TiffStripMetadata {
        rows_per_strip: m.rows_per_strip,
        page_count: m.page_count,
        photometric_interpretation: m.photometric_interpretation,
        mislabeled_jpeg: m.mislabeled_jpeg,
        all_tags_json: m.all_tags_json,
        ome_xml: m.ome_xml,
        geo_json: m.geo_json,
        page_directory_json: m.page_directory_json,
    })
}

/// Decode a strip range and return the samples as **native little-endian
/// bytes** at their source width, rather than converting to f32.
///
/// This exists because the caller's carrier type is chosen by bit depth and
/// sample format (8-bit unsigned -> Uint8Array, <=16-bit unsigned ->
/// Uint16Array, float32 -> Float32Array), and handing back f32 for integer
/// images forced a second full pass on the JavaScript side to rebuild the
/// right carrier — and, worse, disqualified the GPU's integer texture path.
/// Returning raw bytes lets the caller wrap them in a typed array with no
/// conversion at all.
///
/// Predictor 3 reassembles to big-endian by definition, and predictor 1/2 keep
/// the file's byte order, so both are normalised to little-endian here.
#[cfg(feature = "tiff")]
pub fn decode_tiff_strip_range_raw(
    blob: &[u8],
    counts: &[u32],
    first_strip: u32,
    plan: &TiffFloatStripPlan,
) -> Result<Vec<u8>, DecodeError> {
    let inner = inner_plan(plan);
    let mut raster = formats::tiff::strips::decode_unit_range(blob, counts, first_strip, &inner)?;

    let bytes_per_sample = (plan.bits_per_sample / 8) as usize;
    // Predictor 3 already yields little-endian samples.
    let big_endian = plan.predictor != 3 && !plan.little_endian;
    if big_endian && bytes_per_sample > 1 {
        swap_sample_bytes(&mut raster, bytes_per_sample);
    }
    if plan.photometric_interpretation == 5 {
        raster = formats::tiff::convert_cmyk_u8_to_rgb(raster, plan.channels).0;
    }
    Ok(raster)
}

/// `decode_tiff_strip_range_raw`, plus the range's sample min/max.
///
/// The strip workers used to scan every decoded sample in JavaScript for this,
/// at roughly 2 ns a sample: about a third of the decode itself on a large
/// float image. Only finite samples count. For 8/16-bit RGBA the range covers
/// RGB, just as on the whole page. Returns `(inf, -inf)` for no samples and `None` for a
/// carrier the raw path does not produce, in which case the caller scans.
///
/// # Errors
///
/// As `decode_tiff_strip_range_raw`: a malformed or truncated strip range.
#[cfg(feature = "tiff")]
pub fn decode_tiff_strip_range_raw_with_range(
    blob: &[u8],
    counts: &[u32],
    first_strip: u32,
    plan: &TiffFloatStripPlan,
) -> Result<RawStripRange, DecodeError> {
    let data = decode_tiff_strip_range_raw(blob, counts, first_strip, plan)?;
    let range = match (plan.bits_per_sample, plan.sample_format) {
        (8 | 16, 1) if plan.channels == 4 && plan.photometric_interpretation == 2 => {
            Some(tiff_rgba_range(&data, plan.bits_per_sample))
        }
        (8, 1) => Some(raw_range_u8(&data)),
        (16, 1) => Some(raw_range_u16_le(&data)),
        (32, 3) => Some(raw_range_f32_le(&data)),
        _ => None,
    };
    Ok(RawStripRange { data, range })
}

/// A strip range's native little-endian sample bytes and their finite
/// `(min, max)`, or `None` for a carrier without a Rust-side scan.
#[cfg(any(feature = "tiff", feature = "exr"))]
pub struct RawStripRange {
    pub data: Vec<u8>,
    pub range: Option<(f64, f64)>,
}

/// Split interleaved samples of `bytes_per_sample` bytes into `channels`
/// planes, laid out plane after plane in one buffer.
///
/// The strip workers need per-channel planes as well as the interleaved band;
/// this is the same gather the JavaScript split did, at a fraction of its cost.
#[cfg(feature = "tiff")]
#[must_use]
pub fn split_sample_planes(
    interleaved: &[u8],
    channels: usize,
    bytes_per_sample: usize,
) -> Vec<u8> {
    let mut planes = vec![0u8; interleaved.len()];
    if channels < 2 || bytes_per_sample == 0 {
        planes.copy_from_slice(interleaved);
        return planes;
    }
    let pixel_bytes = channels * bytes_per_sample;
    let pixels = interleaved.len() / pixel_bytes;
    let plane_bytes = pixels * bytes_per_sample;
    macro_rules! split {
        ($n:expr) => {{
            for (channel, plane) in planes
                .chunks_exact_mut(plane_bytes)
                .enumerate()
                .take(channels)
            {
                let offset = channel * $n;
                for (dst, pixel) in plane
                    .chunks_exact_mut($n)
                    .zip(interleaved.chunks_exact(pixel_bytes))
                {
                    dst.copy_from_slice(&pixel[offset..offset + $n]);
                }
            }
        }};
    }
    match bytes_per_sample {
        1 => split!(1),
        2 => split!(2),
        4 => split!(4),
        8 => split!(8),
        _ => planes.copy_from_slice(interleaved),
    }
    planes
}

/// Colour range of interleaved unsigned RGBA samples in TIFF decoder byte
/// order. The fourth sample is retained for rendering and measurement, but
/// does not participate in RGB auto-normalization. Empty rasters and other
/// sample widths return the empty range.
#[cfg(feature = "tiff")]
#[must_use]
pub fn tiff_rgba_range(bytes: &[u8], bits: u32) -> (f64, f64) {
    // Each lane always receives the same component. Reduce all lanes in
    // parallel, then ignore the fourth component once, outside the hot loop.
    fn scan<T: Copy + Ord + Into<f64>, const SIZE: usize, const LANES: usize>(
        bytes: &[u8],
        read: impl Fn([u8; SIZE]) -> T,
        low: T,
        high: T,
    ) -> (f64, f64) {
        let samples = bytes.as_chunks::<SIZE>().0;
        let (blocks, tail) = samples.as_chunks::<LANES>();
        let mut minima = [high; LANES];
        let mut maxima = [low; LANES];
        for block in blocks {
            for i in 0..LANES {
                let v = read(block[i]);
                minima[i] = minima[i].min(v);
                maxima[i] = maxima[i].max(v);
            }
        }
        let mut lo = high;
        let mut hi = low;
        for i in 0..LANES {
            if i % 4 != 3 {
                lo = lo.min(minima[i]);
                hi = hi.max(maxima[i]);
            }
        }
        for pixel in tail.as_chunks::<4>().0 {
            for &sample in &pixel[..3] {
                let v = read(sample);
                lo = lo.min(v);
                hi = hi.max(v);
            }
        }
        if lo > hi {
            (f64::INFINITY, f64::NEG_INFINITY)
        } else {
            (lo.into(), hi.into())
        }
    }
    match bits {
        8 => scan::<u8, 1, 32>(bytes, u8::from_le_bytes, 0, u8::MAX),
        16 => scan::<u16, 2, 16>(bytes, u16::from_le_bytes, 0, u16::MAX),
        _ => (f64::INFINITY, f64::NEG_INFINITY),
    }
}

#[cfg(feature = "tiff")]
fn raw_range_u8(raster: &[u8]) -> (f64, f64) {
    if raster.is_empty() {
        return (f64::INFINITY, f64::NEG_INFINITY);
    }
    // One vectorizable pass over the block, shared with the full decoder.
    let (min, max) = pipeline::stats::compute_stats_u8(raster);
    (f64::from(min), f64::from(max))
}

#[cfg(feature = "tiff")]
fn raw_range_u16_le(raster: &[u8]) -> (f64, f64) {
    let mut min = u16::MAX;
    let mut max = u16::MIN;
    for pair in raster.as_chunks::<2>().0 {
        let value = u16::from_le_bytes([pair[0], pair[1]]);
        min = min.min(value);
        max = max.max(value);
    }
    if raster.len() < 2 {
        return (f64::INFINITY, f64::NEG_INFINITY);
    }
    (f64::from(min), f64::from(max))
}

/// Finite min/max of little-endian f32 samples. Plain `<`/`>` comparisons skip
/// NaN and vectorize; an infinity that wins either side is corrected by a
/// second, finite-only pass, which only such (rare) images pay for.
#[cfg(any(feature = "tiff", feature = "exr"))]
fn raw_range_f32_le(raster: &[u8]) -> (f64, f64) {
    const LANES: usize = 8;
    let mut mins = [f32::INFINITY; LANES];
    let mut maxs = [f32::NEG_INFINITY; LANES];
    let (blocks, tail) = raster.as_chunks::<{ 4 * LANES }>();
    for block in blocks {
        for lane in 0..LANES {
            let at = lane * 4;
            let value =
                f32::from_le_bytes([block[at], block[at + 1], block[at + 2], block[at + 3]]);
            if value < mins[lane] {
                mins[lane] = value;
            }
            if value > maxs[lane] {
                maxs[lane] = value;
            }
        }
    }
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    for lane in 0..LANES {
        if mins[lane] < min {
            min = mins[lane];
        }
        if maxs[lane] > max {
            max = maxs[lane];
        }
    }
    for sample in tail.as_chunks::<4>().0 {
        let value = f32::from_le_bytes([sample[0], sample[1], sample[2], sample[3]]);
        if value < min {
            min = value;
        }
        if value > max {
            max = value;
        }
    }
    if min.is_infinite() || max.is_infinite() {
        min = f32::INFINITY;
        max = f32::NEG_INFINITY;
        for sample in raster.as_chunks::<4>().0 {
            let value = f32::from_le_bytes([sample[0], sample[1], sample[2], sample[3]]);
            if value.is_finite() {
                if value < min {
                    min = value;
                }
                if value > max {
                    max = value;
                }
            }
        }
    }
    (f64::from(min), f64::from(max))
}

#[cfg(feature = "tiff")]
pub use formats::tiff::remote::{
    directory_json as remote_tiff_page_directory, header_json as remote_tiff_header,
    ifd_json as remote_tiff_ifd, index_values as remote_tiff_index_values,
    metadata_file as remote_tiff_metadata_file, page_head as remote_tiff_page_head,
    stack_planes as remote_tiff_stack_planes, stack_planes_held as remote_tiff_stack_planes_held,
    BlockWindow as RemoteTiffWindow,
};

/// Decode a Truevision TGA to a top-down RGBA8 raster.
#[cfg(feature = "tga")]
pub fn decode_tga_rgba(data: &[u8]) -> Result<RgbaRaster, DecodeError> {
    formats::tga::decode(data)
}

/// Decode a Windows or OS/2 bitmap to a top-down RGBA8 raster.
#[cfg(feature = "bmp")]
pub fn decode_bmp_rgba(data: &[u8]) -> Result<RgbaRaster, DecodeError> {
    formats::bmp::decode(data)
}

/// Decode one picture of an icon or cursor file, the largest without `index`.
#[cfg(all(feature = "bmp", feature = "png"))]
pub fn decode_icon(data: &[u8], index: Option<usize>) -> Result<IconPicture, DecodeError> {
    formats::icon::decode(data, index)
}

#[cfg(all(feature = "bmp", feature = "png"))]
pub use formats::icon::IconPicture;
#[cfg(any(feature = "bmp", feature = "tga"))]
pub use formats::RgbaRaster;

/// Decode SGI RGB (verbatim or RLE, 8/16-bit) to top-down interleaved samples.
#[cfg(feature = "sgi")]
pub fn decode_sgi_fast(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    formats::sgi::decode(data)
}

#[cfg(all(test, feature = "tiff"))]
mod raw_range_tests {
    use super::{raw_range_f32_le, raw_range_u16_le, raw_range_u8};

    /// The JavaScript scan the strip workers used: in order, `<`/`>` only,
    /// redone finite-only when NaN or an infinite extreme turned up.
    fn js_scan(values: &[f32]) -> (f64, f64) {
        let (mut min, mut max, mut non_finite) = (f32::INFINITY, f32::NEG_INFINITY, false);
        for &v in values {
            if v < min {
                min = v;
            }
            if v > max {
                max = v;
            }
            non_finite |= v.is_nan();
        }
        if non_finite || !min.is_finite() || !max.is_finite() {
            min = f32::INFINITY;
            max = f32::NEG_INFINITY;
            for &v in values.iter().filter(|v| v.is_finite()) {
                if v < min {
                    min = v;
                }
                if v > max {
                    max = v;
                }
            }
        }
        (f64::from(min), f64::from(max))
    }

    fn le(values: &[f32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    #[test]
    fn raw_tile_previews_observe_the_32_bit_sample_format() {
        // Keep the native-endian float shortcut available. An integer tile
        // has exactly the same length and alignment as a float tile.
        #[repr(align(4))]
        struct Tile([u8; 32]);

        for little_endian in [true, false] {
            for sample_format in [1, 2, 3] {
                let plan = super::TiffFloatStripPlan {
                    width: 3,
                    height: 2,
                    channels: 1,
                    bits_per_sample: 32,
                    compression: 1,
                    predictor: 1,
                    sample_format,
                    planar_configuration: 1,
                    orientation: 1,
                    photometric_interpretation: 1,
                    little_endian,
                    rows_per_strip: 2,
                    tile_width: 4,
                    tile_length: 2,
                    blocks_across: 1,
                    lerc_additional_compression: 0,
                    offsets: vec![0],
                    counts: vec![32],
                    jpeg_tables: Vec::new(),
                };
                let mut tile = Tile([0; 32]);
                // Fourth column is padding. The second row contains both
                // extremes but falls between preview samples.
                let samples = [11_i32, 13, 17, 1000, 5, 23, 19, 1000];
                for (bytes, value) in tile.0.as_chunks_mut::<4>().0.iter_mut().zip(samples) {
                    let word = match sample_format {
                        1 => value.cast_unsigned(),
                        2 => (-value).cast_unsigned(),
                        _ => (value as f32 * 0.5).to_bits(),
                    };
                    bytes.copy_from_slice(&if little_endian {
                        word.to_le_bytes()
                    } else {
                        word.to_be_bytes()
                    });
                }
                let preview =
                    super::decode_tiff_preview_range(&tile.0, &[32], 0, &plan, 2).unwrap();
                let (data, range) = match sample_format {
                    1 => ([11.0, 17.0], (5.0, 23.0)),
                    2 => ([-11.0, -17.0], (-23.0, -5.0)),
                    _ => ([5.5, 8.5], (2.5, 11.5)),
                };
                assert_eq!(preview.data, data);
                assert_eq!((preview.min, preview.max), range);
            }
        }
    }

    #[test]
    fn f32_range_matches_the_javascript_scan() {
        let cases: Vec<Vec<f32>> = vec![
            vec![],
            vec![f32::NAN],
            vec![f32::INFINITY, f32::NEG_INFINITY, f32::NAN],
            vec![3.0],
            (0..37u8).map(|i| f32::from(i) - 18.5).collect(),
            (0..64u8)
                .map(|i| if i % 5 == 0 { f32::NAN } else { f32::from(i) })
                .collect(),
            (0..65u8)
                .map(|i| {
                    if i == 40 {
                        f32::INFINITY
                    } else {
                        -f32::from(i)
                    }
                })
                .collect(),
            (0..19u8)
                .map(|i| {
                    if i == 3 {
                        f32::NEG_INFINITY
                    } else {
                        f32::from(i) * 0.25
                    }
                })
                .collect(),
            vec![f32::MAX, f32::MIN, f32::MIN_POSITIVE, -f32::MIN_POSITIVE],
        ];
        for case in cases {
            assert_eq!(raw_range_f32_le(&le(&case)), js_scan(&case), "{case:?}");
        }
    }

    #[test]
    fn rgba_extrema_ignore_alpha_and_stop_at_pixel_boundaries() {
        for bits in [8, 16] {
            let max = if bits == 8 { 255 } else { u16::MAX };
            for count in 0..=41 {
                for channel in 0..3 {
                    let mut data = vec![31]; // deliberately odd byte offset
                    for pixel in 0..count {
                        let mut values = [
                            max / 3,
                            max / 2,
                            max / 4,
                            if pixel % 2 == 0 { max } else { 0 },
                        ];
                        if pixel == 0 {
                            values[channel] = 9;
                        }
                        if pixel == count - 1 {
                            values[(channel + 1) % 3] = max - 7;
                        }
                        for value in values {
                            data.extend_from_slice(&value.to_le_bytes()[..(bits / 8) as usize]);
                        }
                    }
                    let expected = if count == 0 {
                        (f64::INFINITY, f64::NEG_INFINITY)
                    } else {
                        (9.0, f64::from(max - 7))
                    };
                    assert_eq!(super::tiff_rgba_range(&data[1..], bits), expected);
                    data.push(0);
                    assert_eq!(super::tiff_rgba_range(&data[1..], bits), expected);
                }
            }
        }
    }

    #[test]
    fn integer_ranges_cover_every_sample() {
        assert_eq!(raw_range_u8(&[]), (f64::INFINITY, f64::NEG_INFINITY));
        assert_eq!(raw_range_u8(&[7, 255, 0, 9]), (0.0, 255.0));
        assert_eq!(raw_range_u16_le(&[]), (f64::INFINITY, f64::NEG_INFINITY));
        let words: Vec<u8> = [513u16, 2, 65535, 40]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        assert_eq!(raw_range_u16_le(&words), (2.0, 65535.0));
    }
}

/// Indexed NumPy arrays with cached member inflation and selected-plane decoding.
#[cfg(feature = "npy")]
pub use formats::numpy_dataset::NumpyDataset;
#[cfg(feature = "npy")]
pub use formats::raw_volume::VolumeDataset;
#[cfg(feature = "zarr")]
pub use formats::zarr::ZarrDataset;

#[cfg(all(test, feature = "npy"))]
#[allow(clippy::cast_precision_loss)]
mod narrow_tests {
    use super::*;

    fn decoded(kind: &str, type_max: f64, samples: Vec<f32>) -> DecodedArray {
        let mut array = DecodedArray::from_u16(
            samples.len() as u32,
            1,
            1,
            16,
            type_max,
            String::new(),
            Vec::new(),
        );
        array.source_numeric_type = kind.into();
        array.sample_kind = 0;
        array.data_f32 = samples;
        array
    }

    #[test]
    fn integers_are_packed_in_place() {
        for len in [0, 1, 2, 3, 5, 1023, 1024, 1025, 4099, 70000] {
            let words: Vec<f32> = (0..len).map(|i| (i % 65536) as f32).collect();
            let mut array = decoded("uint16", 65535.0, words.clone());
            assert!(array.narrow_integers());
            assert_eq!((array.sample_kind(), array.data_len()), (2, len));
            let expected: Vec<u16> = words.iter().map(|&v| v as u16).collect();
            assert_eq!(array.take_data_as_u16().unwrap(), expected);
            assert!(array.take_data_as_u16().is_err());

            let bytes: Vec<f32> = (0..len).map(|i| (i % 251) as f32).collect();
            let mut array = decoded("uint8", 255.0, bytes.clone());
            assert!(array.narrow_integers());
            assert_eq!((array.sample_kind(), array.data_len()), (1, len));
            let same = array.with_data_as_u8(|data| {
                data.len() == len && data.iter().zip(&bytes).all(|(&a, &b)| f32::from(a) == b)
            });
            assert!(same.unwrap());
        }
    }

    #[test]
    fn samples_the_integer_type_cannot_hold_stay_f32() {
        // A CT with intercept -1024 reports uint16 all the same.
        let odd = [
            ("uint16", 65535.0, -1024.0),
            ("uint16", 65535.0, 0.5),
            ("uint16", 65535.0, f32::NAN),
            ("uint16", 65535.0, f32::INFINITY),
            ("uint16", 65535.0, -0.0),
            ("uint16", 65535.0, 65536.0),
            ("uint16", 4095.0, 4096.0),
            ("uint16", 131_070.0, 7.0),
            ("uint8", 255.0, 256.0),
            ("int16", 32767.0, 7.0),
            ("float32", 1.0, 1.0),
        ];
        for (kind, type_max, value) in odd {
            let mut samples = vec![1.0; 9000];
            samples[8191] = value;
            let mut array = decoded(kind, type_max, samples);
            assert!(!array.narrow_integers(), "{kind} {value}");
            assert_eq!(array.sample_kind(), 0);
            assert_eq!(array.take_data_as_f32().unwrap().len(), 9000);
        }
        let mut array = decoded("uint16", 65535.0, vec![7.0; 9]);
        array.type_min = -1024.0;
        assert!(!array.narrow_integers());
        let mut array = decoded("uint16", 65535.0, vec![7.0; 9]);
        array.data_exact = vec![7.0; 9];
        assert!(!array.narrow_integers());
    }
}

#[cfg(all(test, feature = "jpeg"))]
mod jpeg_tests {
    /// The rows a cut stream still holds equal the whole picture's, and the
    /// filler below them is counted.
    #[test]
    fn a_cut_baseline_jpeg_counts_its_missing_rows() {
        let data = include_bytes!("../../../test-samples/jpegfamily/baseline-420.jpg");
        let whole = super::decode_jpeg_with_channels(data, 3).unwrap();
        assert_eq!(whole.missing_rows, 0);
        // libjpeg-turbo 3 gives the same samples.
        let hash = whole.data_u8.iter().fold(0xcbf2_9ce4_8422_2325u64, |h, v| {
            (h ^ u64::from(*v)).wrapping_mul(0x0100_0000_01b3)
        });
        assert_eq!(hash, 0x53bf_89d1_467b_6f93);
        let row = whole.width as usize * 3;
        for percent in [25, 50, 95] {
            let cut = super::decode_jpeg_with_channels(&data[..data.len() * percent / 100], 3);
            let cut = cut.unwrap();
            let rows = (cut.height - cut.missing_rows) as usize;
            assert!(cut.missing_rows > 0 && rows > 0, "{percent}: {rows}");
            assert_eq!(cut.data_u8[..rows * row], whole.data_u8[..rows * row]);
        }
        assert!(super::jpeg_damage_note(data).is_empty());
        assert!(super::jpeg_damage_note(&data[..data.len() / 2]).contains(" of 200 rows"));
        // Only the end marker is missing, or a DICOM padding byte follows it.
        let open = &data[..data.len() - 2];
        assert_eq!(super::decode_jpeg_fast(open).unwrap().missing_rows, 0);
        let padded = [data.as_slice(), &[0]].concat();
        assert_eq!(super::decode_jpeg_fast(&padded).unwrap().missing_rows, 0);
    }
}
