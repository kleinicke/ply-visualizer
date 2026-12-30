# hayro-jpeg2000 (vendored)

The pure-Rust JPEG 2000 decoder [`hayro-jpeg2000`](https://crates.io/crates/hayro-jpeg2000)
0.6.0, from [LaurenzV/hayro](https://github.com/LaurenzV/hayro). Licensed MIT OR
Apache-2.0 (`LICENSE-MIT`, `LICENSE-APACHE`). `crates/image-decoders` depends on
this directory by path.

It replaces `dicom-toolkit-jpeg2000` 0.5.0, a fork of hayro 0.3.4. The HTJ2K
block decoder below still comes from that crate (same licences).

## Why it is vendored

The published crate returns 8-bit pictures for display, decodes on one thread
and has no HTJ2K. The viewer needs the stored samples at their own precision,
code blocks decoded in shares by several workers, and HTJ2K.

## Changes from upstream

New files:

- `src/native.rs`: samples at native precision and sign (`decode_native`,
  `decode_converted`), the shares (`decode_code_block_part`,
  `decode_native_from_parts`), and questions about the file (components,
  channel roles, colour space name, coding summary).
- `src/j2c/ht_block_decode.rs`, `src/j2c/ht_tables.rs`: the scalar HTJ2K block
  decoder. Lossy blocks are rebuilt at the midpoint of their interval.

Shares (`src/j2c/decode.rs`): tier-1 entropy decoding is about 90% of a decode
and every code block is independent. A `CodeBlockSplit` decodes everything
(`Whole`), or collects the dequantized coefficients of every `parts`-th block
(`Collect`), or fills all blocks from the collected shares (`Fill`) and runs the
same wavelet, colour transform and store. `Fill` gives exactly the samples of
`Whole`; shares that do not fit the codestream fail with
`CodeBlockPartMismatch`. A share allocates no image-sized buffer, and a block it
could not decode is marked by a NaN in its first coefficient.

Files upstream refuses or shows wrongly:

- `src/j2c/codestream.rs`: HTJ2K markers and code-block style, PLM and other
  informative markers skipped, any number of quality layers and components,
  up to 65535 tiles, signed components, packed headers split over several PPT
  or PPM markers.
- `src/j2c/segment.rs`, `src/j2c/tile.rs`: a file that is cut short decodes as
  far as its data goes; `DecodeReport` says how many tiles and blocks are
  affected.
- `src/j2c/decode.rs`, `src/j2c/mct.rs`: the colour transform and level shift
  run per tile, since both can change from tile to tile, and signed components
  get no level shift.
- `src/jp2/`: unknown colour spaces and damaged colour boxes no longer refuse
  the file, the first codestream of several is decoded, opacity and
  premultiplied opacity are told apart.

Settings: `DecodeSettings::reduction` (resolution levels to leave out),
`DecodeSettings::components` (which components to decode) and
`DecodeSettings::region` (only a rectangle). For a region `src/j2c/window.rs`
cuts every wavelet level and band of a tile down to what the rectangle depends
on, after the packet headers are read; blocks outside are never decoded and the
samples equal those of the whole decode exactly.

Memory: large allocations fail with `ImageTooLarge` instead of aborting. A
single-tile image takes over the wavelet's output instead of copying it.
Before that, `check_data_size` in `src/j2c/codestream.rs` refuses a large image
whose file is shorter than the empty packets of its tiles, a component count
that does not match the length of SIZ is refused, and `src/j2c/build.rs` limits
the precincts, code-blocks and layers of a tile.

Left out: the examples, the `image` crate integration and the integration
tests that need the upstream corpus.

## Tests

`crates/image-decoders/tests/public_api.rs` checks that shares and regions equal the
whole decode, that HTJ2K is lossless, and decodes the files in
`test-samples/jpeg2000/` against samples from OpenJPEG.
`npm run test:reference-readers` compares more files with imagecodecs.

## Updating

Apply an upstream update here and keep the changes above. The crate is excluded
from `lint:rust` and `format:rust` to keep the difference to upstream small.
