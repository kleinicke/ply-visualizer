# Vendored image decoder backend

The Rust sources and tests in `crates/image-decoders` come from
[tiff-visualizer](https://github.com/kleinicke/tiff-visualizer/tree/bf045d23a6fdaadce2a87deb399d2e25412dd103/crates/image-decoders)
at commit `bf045d23a6fdaadce2a87deb399d2e25412dd103`. Both viewers use the same
Rust parsers, sample conversion, predictors and block decoders. This checkout
builds independently of the image viewer. The host bindings and camera
projection live in `wasm/tiff-decoder`.

## What the 3D viewer builds

The adapter enables `tiff`, `exr-depth` (which includes `exr`), `png`, `pfm`,
`netpbm`, `codec-webp`, `codec-lzma` and `codec-lerc`. They ship in one image
module. The image viewer can load a separate module for less common codecs. The
3D viewer has no such retry path. JPEG 2000, JPEG XR and JPEG XL stay disabled.
The optional local dependencies `crates/hayro-jpeg2000` and `crates/jpegxr` come
from the same commit, with their upstream notices and `VENDORING.md` files.

- A depth raster needs complete samples. The image viewer can show a damaged
  file with a warning. The 3D adapter rejects missing rows and blocks to avoid
  creating spurious measurements. Explicit no-data markers and masked float
  samples remain missing.
- TIFF header inspection uses the same compact directories for GDAL_NODATA and
  the block plan. Native little-endian float strips need no decompression. Rust
  validates the layout and strip counts, including the final partial strip. The
  reader checks the file extent and alignment before taking a view. Gaps and
  reversed strip order require copying the strips in image order.
- TIFF workers receive full-width bands with every tile column and plane. Only
  supported layouts use workers. ZIP16 EXR workers use source offsets and the
  same depth channel selection as the complete-file reader. Floating-point TIFF
  predictor 3 and ZIP and RLE OpenEXR blocks share the SIMD routine that
  reconstructs the original bytes. Colour images paired with depth use the
  display channels instead.
- Rust reads PFM sample offsets, byte order and scale together. The projection
  applies the magnitude once. Raw depth tools retain the unscaled samples.
- For ordinary 8/16-bit PNGs, Rust converts bands into a single float array
  owned by the viewer. The first 100 pixels determine RGB24 packing for the
  entire image. Large RGB, RGBA and 16-bit gray plus alpha images can use the
  shared SIMD row filters. Missing rows still invalidate the depth map. Small
  files, palette images, interlacing, animations and transparency keys retain
  the whole-image path.

## Debugging the WebAssembly build

`npm run build:wasm` removes the modules' function name tables after
wasm-bindgen runs. Panic messages and feature declarations are preserved. For
stack traces with Rust function names, set `WASM_KEEP_NAMES=1` for the build.
Rebuild without this variable before committing the artifacts.

## Updating the copy

1. Copy the three crate directories from a pinned image viewer commit. Remove
   obsolete files, keep the upstream notices and update the commit above. Copy
   the fixtures used by the enabled tests into `test-samples`, preserving paths.
   Only trailing whitespace in the optional JPEG 2000 lookup table and the image
   decoder README was trimmed. The TIFF, PNG, EXR and PFM source files need no
   local patches.
2. The sole manifest edit in `crates/image-decoders/Cargo.toml` is omitting the
   `[dev-dependencies]` entry for the lossless JPEG test encoder. Cargo cannot
   test a path dependency with its own dev dependencies through the adapter's
   manifest. Only the image viewer's `codec-jpegls` tests use that encoder. Keep
   the optional decoder dependency unchanged.
3. Refresh `wasm/tiff-decoder/Cargo.lock`. Run
   `npm run format:rust:image:check`, `npm run lint:rust:image`,
   `npm run lint:rust:image:wasm` and `npm run test:rust`. Rebuild with
   `npm run build:wasm`, regenerate notices with `npm run licenses` and verify
   the recorded hashes with `npm run check:wasm`.
4. Compare stored samples and metadata against the previous module and
   independent reference rasters. Run `npm run test:node`, the browser depth
   tests and the VS Code host tests. Include the external strip and block
   fixtures when available. Commit the generated artifacts and
   `wasm/artifacts.json` with the sources.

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
