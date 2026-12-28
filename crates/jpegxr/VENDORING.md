# jpegxr (vendored)

A pure-Rust JPEG XR decoder, vendored from
[henriksson-lab/jpegxr-pure-rs](https://github.com/henriksson-lab/jpegxr-pure-rs)
at version 0.1.0 (commit `484ca94`), which is itself a translation of
Microsoft's JXRLib. Licensed BSD-3-Clause; `LICENSE.md` is the upstream file,
unchanged.

## Why it is vendored rather than depended on

The published crate cannot decode anything in WebAssembly. Every public
constructor reaches its input through a **temporary file**:

```rust
pub fn from_slice(data: &[u8]) -> Result<Self> {
    let path = temp_jxr_path("input");   // std::env::temp_dir()
    std::fs::write(&path, data)?;
    let decoder = create_decoder_from_path(&path)?;
```

`std::env::temp_dir()` panics on `wasm32-unknown-unknown`, so the first wasm
build using it aborted the module. The crate already contains everything
needed to avoid the file — an in-memory `WMPStream` — but it is private, so
the fix cannot live outside the crate.

## Changes from upstream

Two in service of decoding from memory, the others fix decoding errors or keep
damaged files from doing harm. Everything else, including the encoder, is
untouched.

1. **`src/api.rs` — decode from memory instead of a temp file.**
   `DecoderInput` gains a `Memory(Box<[u8]>)` variant; `Decoder::from_bytes`
   builds the decoder over `create_ws_memory_read_owned` (the crate's own
   read-only memory stream) through a new `create_decoder_from_memory`, and
   `from_slice` goes through it. The file-based constructors are still there
   and still work.

2. **`src/image/sys/strcodec.rs` — `read_ws_memory` clamps instead of failing.**
   The translation made an over-long read return `BufferOverflow`; the C
   original (`ReadWS_Memory`, `strcodec.c:395`) clamps to what is left, copies
   it, advances to the end and succeeds. The decoder depends on the C
   behaviour: it reads the bitstream one 4096-byte packet at a time, the last
   packet of an image is nearly always short, and it only tolerates a failed
   read when the stream reports EOS — which a read that consumes nothing never
   does. With the strict version every in-memory decode failed with
   `Codec(Fail)` at the last packet, which is why the file path worked and the
   memory path did not.

3. **`src/image/decode/segdec.rs` — `decode_significant_run` checks its tables.**
   A corrupt stream can ask for a run longer than `gSignificantRunBin` covers
   (`15 - iLocation` with `iLocation` 0) or decode a Huffman index past
   `aRemap`. C reads out of bounds; the translation's indexing panicked, which
   traps the WebAssembly module for every later image. It now returns `None`,
   which its callers already treat as a decode error.
   `npm run test:malformed-inputs` mutates JPEG XR fixtures to cover it.

4. **`src/api.rs` — `Decoder::decode_into` asks for the alpha plane.**
   A container with planar alpha decodes it only when `uAlphaMode` is set to
   planar, which jxrlib's decoder app (`JxrDecApp.c`) does whenever the file
   has one. The library API never set it, so every RGBA file decoded with an
   alpha of zero. `test/web/jpegxr-alpha-half.spec.ts` covers it.

5. **`src/api.rs` - alpha inside the colour codestream.** `decode_into` also asks
   for alpha when the pixel format has it and the container has no separate
   plane, as `JxrDecApp.c` does. Such files decoded with an alpha of zero.
   `Decoder::alpha_decoded` tells whether the file held the channel at all.

6. **`src/api.rs`, `src/jxrgluelib/jxrglue_jxr.rs` - the pixel format must fit the
   codestream.** The buffer is measured by the container's pixel format, while
   the decoder writes the channels and depth of the codestream through raw
   pointers. `validate_codestream` refuses files in which they disagree, and the
   alpha plane must have the size and depth of the image.

7. **`src/image/decode/strdec.rs` - `icc_cmyk`.** The translation had an inverse
   CMYK transform of its own in six places; it is now jxrlib's `_ICC_CMYK`.

8. **`src/image/decode/strdec.rs` - rows decoded from data that exists.** The bit
   reader goes on with its old buffer content at the end of the data. The
   decoder now compares its position with the stream's size after every
   macroblock row (`read_past_end`), and `Decoder::complete_rows` reports how
   many image rows precede that point.

9. **`src/jxrgluelib/jxrglue_jxr.rs` - one bit per pixel.** The buffer check
   rounded a pixel up to a byte and refused every black-and-white file.

`npm run test:jpegxr-formats` covers 5 to 9 with files written by jxrlib.

All of them are worth sending upstream; with the first two the crate needs no
filesystem at all for decoding.

## Re-syncing with upstream

Copy `src/` and `LICENSE.md` over, keep this repo's `Cargo.toml` (the package
is renamed to `jpegxr-wasm` and is `publish = false`, with the library still
named `jpegxr`), then re-apply the changes above. `npm run test:wasm`
covers the result: `jxr_*.tif` in `test-samples/` decode through this crate,
and the fixtures' pixels are checked against jxrlib's own output.
