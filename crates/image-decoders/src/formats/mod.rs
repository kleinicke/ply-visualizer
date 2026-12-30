#[cfg(feature = "bmp")]
pub(crate) mod bmp;
#[cfg(feature = "camera-raw")]
pub(crate) mod camera_raw;
#[cfg(feature = "netcdf")]
pub(crate) mod cf_time;
pub(crate) mod compression;
#[cfg(feature = "contents")]
pub(crate) mod contents;
#[cfg(feature = "czi")]
pub(crate) mod czi;
#[cfg(feature = "dicom")]
pub(crate) mod dicom;
#[cfg(feature = "dicom")]
pub(crate) mod dicom_dictionary;
#[cfg(feature = "dicom")]
pub(crate) mod dicom_frames;
#[cfg(feature = "dicom")]
pub(crate) mod dicom_items;
#[cfg(feature = "dicom")]
mod dicom_mosaic;
#[cfg(feature = "dicom")]
mod dicom_overlay;
#[cfg(feature = "dicom")]
pub(crate) mod dicom_ranged;
#[cfg(feature = "dicom")]
mod dicom_slide;
#[cfg(feature = "dicom")]
pub(crate) mod dicom_tags;
#[cfg(feature = "dicom")]
pub(crate) mod dicom_uptake;
pub(crate) mod exif;
#[cfg(feature = "exr")]
pub(crate) mod exr;
#[cfg(feature = "exr")]
pub(crate) mod exr_htj2k;
#[cfg(feature = "exr")]
pub(crate) mod exr_subsampled;
#[cfg(feature = "exr")]
pub(crate) mod exr_table;
#[cfg(feature = "exr")]
pub(crate) mod exr_tags;
#[cfg(feature = "exr")]
pub(crate) mod exr_zstd;
#[cfg(feature = "fits")]
pub(crate) mod fits;
#[cfg(feature = "fits")]
pub(crate) mod fits_hcompress;
#[cfg(feature = "fits")]
pub(crate) mod fits_tiles;
#[cfg(feature = "hdr")]
pub(crate) mod hdr;
#[cfg(any(feature = "npy", feature = "dicom"))]
mod patient_sides;
// Used by both the TIFF strip decoders and the microscopy formats.
pub(crate) mod external_codec;
#[cfg(any(feature = "fits", feature = "npy"))]
pub(crate) mod gzip;
pub(crate) mod half;
#[cfg(feature = "codec-hdf5")]
pub(crate) mod hdf5_filters;
#[cfg(feature = "npy")]
pub(crate) mod headerless;
#[cfg(feature = "heif")]
pub(crate) mod heif;
#[cfg(all(feature = "bmp", feature = "png"))]
pub(crate) mod icon;
#[cfg(feature = "heif")]
pub(crate) mod image_details;
#[cfg(feature = "npy")]
mod inflate_index;
#[cfg(feature = "jpeg2000")]
pub(crate) mod jpeg2000;
#[cfg(feature = "jpeg2000")]
mod jpeg2000_boxes;
#[cfg(all(
    feature = "codec-jpeg2000",
    any(feature = "tiff", feature = "dicom", feature = "exr")
))]
pub(crate) mod jpeg2000_embedded;
#[cfg(feature = "codec-jpegls")]
pub(crate) mod jpeg_extended;
#[cfg(any(feature = "tiff", feature = "codec-jpegls"))]
pub(crate) mod jpeg_markers;
#[cfg(feature = "codec-jpegls")]
mod jpeg_progressive;
#[cfg(all(
    feature = "codec-jpegxr",
    any(feature = "tiff", feature = "czi", feature = "jpegxr")
))]
pub(crate) mod jpegxr;
// Shared by DecodedArray and container-specific decoders.
pub(crate) mod json_value;
#[cfg(feature = "jxl")]
pub(crate) mod jxl;
#[cfg(feature = "jxl")]
pub(crate) mod jxl_header;
#[cfg(feature = "lif")]
pub(crate) mod lif;
#[cfg(any(feature = "png", feature = "jpeg", feature = "tiff"))]
pub(crate) mod ljpeg;
#[cfg(feature = "codec-jpegls")]
pub(crate) mod ljpeg_fast;
#[cfg(feature = "npy")]
pub(crate) mod mat_files;
pub(crate) mod metadata;
#[cfg(feature = "npy")]
pub(crate) mod metaimage;
#[cfg(feature = "npy")]
pub(crate) mod mrc;
#[cfg(feature = "nd2")]
pub(crate) mod nd2;
#[cfg(feature = "netcdf")]
pub(crate) mod netcdf;
#[cfg(feature = "netpbm")]
pub(crate) mod netpbm;
#[cfg(feature = "npy")]
pub(crate) mod nifti;
#[cfg(feature = "npy")]
pub(crate) mod npy;
#[cfg(feature = "npy")]
pub(crate) mod npy_header;
#[cfg(feature = "npy")]
pub(crate) mod npy_sparse;
#[cfg(feature = "npy")]
pub(crate) mod nrrd;
#[cfg(feature = "npy")]
pub(crate) mod numpy_combine;
#[cfg(feature = "npy")]
pub(crate) mod numpy_dataset;
#[cfg(any(
    feature = "netpbm",
    feature = "pfm",
    feature = "hdr",
    feature = "sgi",
    feature = "png",
    feature = "tga"
))]
pub(crate) mod partial;
#[cfg(feature = "pfm")]
pub(crate) mod pfm;
#[cfg(feature = "png")]
pub(crate) mod png;
#[cfg(feature = "png")]
pub(crate) mod png_animation;
#[cfg(feature = "psd")]
pub(crate) mod psd;
#[cfg(feature = "psd")]
pub(crate) mod psd_channels;
#[cfg(feature = "psd")]
pub(crate) mod psd_deep;
#[cfg(feature = "npy")]
pub(crate) mod raw_volume;
#[cfg(any(
    feature = "camera-raw",
    feature = "jpeg2000",
    feature = "jpegxr",
    feature = "jxl",
    feature = "fits",
    feature = "netcdf",
    feature = "dicom",
    feature = "czi",
    feature = "nd2",
    feature = "lif",
    feature = "sdt",
    feature = "npy"
))]
pub(crate) mod scientific_common;
#[cfg(feature = "sdt")]
pub(crate) mod sdt;
#[cfg(feature = "npy")]
pub(crate) mod tensor_files;
#[cfg(feature = "tiff")]
pub(crate) mod tiff;

#[cfg(feature = "sgi")]
pub(crate) mod sgi;
#[cfg(feature = "tga")]
pub(crate) mod tga;
#[cfg(any(
    feature = "czi",
    feature = "nd2",
    feature = "lif",
    feature = "jpeg2000"
))]
pub(crate) mod xml;

/// A top-down RGBA8 raster plus what the source file declared.
#[cfg(any(feature = "bmp", feature = "tga"))]
pub struct RgbaRaster {
    pub width: u32,
    pub height: u32,
    pub rgba: Vec<u8>,
    /// Bits per pixel as stored (the index size for colour-mapped images).
    pub pixel_depth: u32,
    pub is_grey: bool,
    pub run_length: bool,
    pub has_alpha: bool,
    /// Rows the file holds, in stored order; the others are black or, with
    /// alpha, transparent.
    pub rows_present: u32,
    /// The first of them in `rgba`: not 0 when the bottom row is stored first.
    pub first_row: u32,
}
#[cfg(feature = "heif")]
pub(crate) mod light;
#[cfg(feature = "heif")]
pub(crate) mod yuv;
#[cfg(feature = "zarr")]
pub(crate) mod zarr;
#[cfg(feature = "zarr")]
mod zarr_codecs;
#[cfg(feature = "zarr")]
mod zarr_nodes;
