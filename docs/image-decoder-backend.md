# Vendored image decoder backend

`crates/image-decoders` is copied from the neighboring `tiff-visualizer`
repository at commit `c1935671596dad1770e003c48ea240afb33b8bee` (`dev-2026-12`,
December 2026; previously `16ce17c`, v1.11.3). The optional JPEG XR dependency
in `crates/jpegxr` is unchanged since `ed3c7ed`; its license and in-memory
decoding patches are documented in `crates/jpegxr/VENDORING.md`.

The crate owns format parsing, decompression, predictors, decoded samples,
demosaicing, and decoder statistics. JavaScript bindings and 3D-specific depth
and camera operations remain in `wasm/tiff-decoder`.

The 3D adapter enables `tiff`, `exr`, `png`, `pfm`, `netpbm` and `codec-webp`.
NetPBM serves colour images for depth files (`decode_netpbm_rgba`), which the
browser cannot decode itself; EXR and PFM colour images use the display channel
selection, encoded to sRGB (`decode_float_color_rgba`). WebP stays in this build
to preserve existing TIFF support: this viewer does not use the image viewer's
lazy heavy-codec retry path. JPEG XR remains disabled.

Local patches to preserve when updating:

- Backports from `tiff-visualizer` in December 2026 include the 8-bit horizontal
  predictor SIMD path (`062928c3`) and the compact LZW dictionary (`19deebe6`).
  The 3D adapter consumes the core's existing full-width bands, including tile
  rows and separate planes. Preserve the block ordering and the raw float offset
  checks in `wasm/tiff-decoder/src/decoder_bindings.rs`.

- TIFF Zstandard uses a reusable zrip decoder with the ruzstd fallback from
  `c10df50e`. The bounded Deflate path and ZIP16 EXR byte reconstruction come
  from `3d4a9f7e`. Keep the exact-length and checksum checks, and retain the
  older decoder for tolerated TIFF padding, gzip and short streams.
- The 3D EXR plan checks the stored scanline coordinates before handing
  consecutive runs to workers. In a contiguous single-part file it returns
  source offsets, avoiding a second copy of every compressed block. Preserve the
  joined-buffer fallback for irregular layouts and older adapters.

- Share the `ImageBytes` interface introduced in `df1380fa`. The 3D reader uses
  the EXR crate's validated header and checks the table entries, block sizes and
  row order before returning source offsets. A long header or a nonstandard
  block layout still uses the complete-file reader. Use a single reader type
  across EXR paths to avoid emitting the same header parser twice in the
  WebAssembly build.
- The raw float strip check in `decoder_bindings.rs` validates the layout and
  every count, including the last partial strip. Only consecutive bytes permit a
  direct view. Gaps or reversed file order require copying the strips into one
  raster, after checking every extent against the file.

- The TIFF-only feature combination enables the JSON metadata module needed by
  GeoTIFF metadata (`feature = "tiff"` in the `json_value` gate of
  `formats/mod.rs`). The upstream all-format build hides this dependency.
- Format-specific examples declare their required features, and public API tests
  enable only the formats present in the selected build; `tests/public_api.rs`
  also checks that `decode_png_samples_fast` keeps stored 8/16-bit values.
- `decode_exr_depth_fast` and `exr_zip_f32_depth_plan` select a channel named
  `Z`, `depth` or `distance` (by base name, so `ViewLayer.Depth.Z` too) alone,
  even beside RGB(A). The upstream display selection drops such a channel when
  RGB is present, so an RGBA+Z render projected its red channel. The adapter's
  `decode_exr_fast` and `exr_zip_plan` use these depth variants.
- `tiff_gdal_nodata` reads the first page's GDAL_NODATA sentinel from the
  headers; the depth reader drops those pixels. The image viewer reads the same
  tag from its tag list in TypeScript.
- Damaged-header guards backported from upstream `0121821` and `8cf5e53`
  (December 2026): an EXR part whose decoded channels exceed 2^17 times the file
  size is refused before the `exr` reader allocates it (here checked over every
  non-deep part, since this copy reads the first valid layer); TIFF directories
  with value counts beyond the file length are refused (`tiff/ifd_guard.rs`);
  the `tiff` crate limits are capped at wasm32's largest allocation
  (`decoder_limits`), and a page whose buffer cannot exist fails before any fast
  path allocates it. A fresh copy from upstream at or after `8cf5e53` already
  contains these.
- EXR guards backported from upstream `dev-2026-12` (December 2026): the
  data-window allowance is each codec's real maximum expansion (none 1, RLE 64,
  B44 16, PIZ 1024, ZIP/PXR24 2048, DWA and newer 2^17) over stored bytes, and
  `ReadFirstValidLayerChecked` replaces the crate's `first_valid_layer` to
  refuse a block from another part or shorter than its header describes, where
  the `exr` crate's line slicing panics. Upstream checks the same inside its own
  one-part reader.
- 1-bit RGB backported from upstream `7f3fa73` (December 2026): multi-sample
  1-bit pages, which the `tiff` crate refuses, decode as 0/1 samples through
  `try_decode_general_strips_tiles`; single-sample bilevel keeps its 0/255
  expansion.
- `jxl` stays on the crates.io release: upstream pins a jxl-rs git revision, and
  this build never enables JPEG XL.

The earlier local patches (8-bit `decode_png_samples_fast`, the bounded PFM
reader and the png 0.18/ruzstd 0.9 port) are upstream now. The December 2026
update decodes the depth benchmark set about 21% faster (LZW -39%, float
predictor -42%, raw float -33%) and fixes RGB float TIFFs with the floating
point predictor, which the old copy decoded wrongly; every other fixture of the
image viewer decodes to identical samples.

`npm run lint:rust:image` and `npm run lint:rust:image:wasm` run Clippy with
warnings treated as errors on the shared decoder and 3D image adapter, using the
features actually shipped here. `npm run format:rust:image:check` checks
formatting; `npm run format:rust:image` applies it. These checks exclude the
third-party JPEG XR implementation and the separate point-cloud/camera crates.

To update, copy the decoder and JPEG XR directories from a known upstream
commit, retain the local patches above, update the dependency lockfile and this
provenance, and compare decoded samples against the previous image WASM build.
Then run `npm run build:wasm` to rebuild image and point-cloud artifacts and
record `wasm/artifacts.json`, followed by `npm run check:wasm`, Rust tests, and
depth regressions. The artifact manifest includes both copied source
directories. Copy the fixtures referenced by the upstream tests into
`test-samples` too; `npm run test:rust` also runs the shared decoder tests with
the enabled image features.

## Runtime builds

The image adapter ships only a browser WASM build in `engine/media/wasm`.
Desktop scan coloring calls the indexed camera projector exported by the
point-cloud WASM module, reusing its loaded instance. Both adapters call the
same Rust implementation in `wasm/camera-models`; the Node host no longer needs
an image-decoder module just to project camera points.

The point-cloud module keeps Node and browser JavaScript wrappers, but the VSIX
shares their identical WASM binary. The extension build checks equality before
deduplicating it. Browser image decoding remains separate from point-cloud
decoding so each runtime loads only the module it needs.
