# Vendored image decoder backend

`crates/image-decoders` is copied from the neighboring `tiff-visualizer`
repository at commit `16ce17c0287c66d342492cf59867621fbf10a84f` (v1.11.3). The
optional JPEG XR dependency in `crates/jpegxr` is unchanged since `ed3c7ed`; its
license and in-memory decoding patches are documented in
`crates/jpegxr/VENDORING.md`.

The crate owns format parsing, decompression, predictors, decoded samples,
demosaicing, and decoder statistics. JavaScript bindings and 3D-specific depth
and camera operations remain in `wasm/tiff-decoder`.

The 3D adapter enables `tiff`, `exr`, `png`, `pfm`, and `codec-webp`. WebP stays
in this build to preserve existing TIFF support: this viewer does not use the
image viewer's lazy heavy-codec retry path. JPEG XR remains disabled.

Local patches to preserve when updating:

- `decode_png_samples_fast` retains original 8/16-bit PNG sample values for
  calibrated depth inputs; `decode_png16_fast` retains its display conversion.
- The TIFF-only feature combination enables the JSON metadata module needed by
  GeoTIFF metadata. The upstream all-format build hides this dependency.
- Format-specific examples declare their required features, and public API tests
  enable only the formats present in the selected build.
- `formats/pfm.rs` is taken whole from upstream `774d271`: it bounds the
  declared size before allocating (a corrupt header trapped the module) and
  reads headers written on one or two lines.
- The png 0.18 and ruzstd 0.9 updates follow upstream `fd85659` and `56bcd6b`:
  png's `Reader` needs `BufRead + Seek` (PNG-compressed TIFF blocks read through
  a `Cursor`) and an overflowing frame size is a decode error.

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
