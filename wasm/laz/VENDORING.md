# Our copy of the laz crate

This is laz 0.14.0 from crates.io (<https://github.com/tmontaigu/laz-rs>,
Apache-2.0, see `LICENSE.txt` and `COPYING`) with a faster decoder. The points
it decodes are identical. `wasm/pointcloud-parser/Cargo.toml` selects it with
`[patch.crates-io]`; removing those lines goes back to the published crate.

## What is different

- `src/bytes.rs` (new): the layers of point formats 6 to 10 are read from a
  padded buffer, so the decoder can look ahead without a check per byte.
- `src/decoders.rs`, `src/models.rs`: symbols are found without unpredictable
  branches, with WebAssembly SIMD where available and scalar code elsewhere. A
  model's tables share one allocation with sentinels at the end. After an error
  the interval is reset to a valid state, which the unchecked reads rely on.
- `src/decompressors.rs`, `src/las/utils.rs`: branchless correctors and medians.
- `src/encoders.rs` and the other files in `src/las/`: adapted to the above.

Point formats 0 to 5 still read byte by byte through `Read`.

## Updating to a new version

Compare `src/` with the published 0.14.0 to get our changes, apply them to the
new version, run `cargo test --lib` here (six tests need sample files that the
published crate leaves out), run `npm run build:wasm`, and compare the decoded
arrays with those of the unpatched crate, also on damaged files.
