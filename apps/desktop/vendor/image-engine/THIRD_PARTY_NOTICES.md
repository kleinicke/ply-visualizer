# Third-Party Notices

This extension incorporates components from the following open source projects.

---

## Tapirscan

Used for barcode and QR code scanning (`Scan Barcodes`).

- **Homepage**: https://tapirscan.dev
- **Source**: https://github.com/kleinicke/tapirscan
- **License**: MIT OR Apache-2.0

---

## libjxl (JPEG XL Reference Implementation)

Used via `@jsquash/jxl` for decoding JPEG XL (`.jxl`) images.

- **Homepage**: https://github.com/libjxl/libjxl
- **License**: Apache License 2.0

Copyright (c) the JPEG XL Project Authors.

The full Apache 2.0 license text can be found at:
https://www.apache.org/licenses/LICENSE-2.0

---

## jSquash (@jsquash/jxl)

WebAssembly wrapper around libjxl.

- **Homepage**: https://github.com/jamsinclair/jSquash
- **Author**: Jamie Sinclair
- **License**: Apache License 2.0

---

## tiff (Rust crate)

Used as the primary TIFF decoder, compiled to WebAssembly.

- **Homepage**: https://github.com/image-rs/image-tiff
- **License**: MIT

---

## lerc-reader (Rust crate)

Pure-Rust decoder for LERC-compressed TIFF strips and tiles (compression 34887).

- **Homepage**: https://github.com/i-norden/lerc-rust
- **License**: MIT OR Apache-2.0

---

## JXRLib / jpegxr-pure-rs (vendored at crates/jpegxr)

Pure-Rust JPEG XR decoder, vendored from
[jpegxr-pure-rs](https://github.com/henriksson-lab/jpegxr-pure-rs) 0.1.0, which
is a translation of Microsoft's JXRLib. Two changes were made so it can decode
without a filesystem; they are listed in `crates/jpegxr/VENDORING.md`.

- **License**: BSD-3-Clause (New BSD), Copyright (c) 2009 Microsoft. The
  upstream licence text ships verbatim at `crates/jpegxr/LICENSE.md`.

---

## dicom-toolkit-jpeg2000 (Rust crate)

Pure-Rust JPEG 2000 decoder for JP2-compressed TIFF strips and tiles
(compressions 34712 and Aperio's 33003/33004/33005), used through its
native-bit-depth entry point.

- **Homepage**: https://crates.io/crates/dicom-toolkit-jpeg2000
- **License**: MIT OR Apache-2.0

---

## pure_jpegls and pure_jpegli (Rust crates)

Pure-Rust JPEG-LS and lossless JPEG decoders, used for the DICOM
1.2.840.10008.1.2.4.80/.81 and .57/.70 transfer syntaxes.

- **Homepage**: https://crates.io/crates/pure_jpegls and
  https://crates.io/crates/pure_jpegli
- **License**: MIT OR Apache-2.0
- **Modified**: `pure_jpegli` 2.1.0 is vendored at `crates/pure-jpegli` with
  corrected rounding for predictors 5-7; see its `VENDORING.md`.

---

## CFITSIO (HCOMPRESS and PLIO decoders)

`crates/image-decoders/src/formats/fits_hcompress.rs` is a Rust port of
CFITSIO's `fits_hdecompress.c` (H-transform decoder by R. White, Space Telescope
Science Institute, 1991-1994; Copyright (c) 1993 Association of Universities for
Research in Astronomy, produced under NASA Contract No. NAS5-26555) and
`pliocomp.c` (IRAF pixel-list decoder).

- **Homepage**: https://heasarc.gsfc.nasa.gov/fitsio/
- **Source**: https://github.com/HEASARC/cfitsio
- **License**:

```
Copyright (Unpublished--all rights reserved under the copyright laws of
the United States), U.S. Government as represented by the Administrator
of the National Aeronautics and Space Administration.  No copyright is
claimed in the United States under Title 17, U.S. Code.

Permission to freely use, copy, modify, and distribute this software
and its documentation without fee is hereby granted, provided that this
copyright notice and disclaimer of warranty appears in all copies.

DISCLAIMER:

THE SOFTWARE IS PROVIDED 'AS IS' WITHOUT ANY WARRANTY OF ANY KIND,
EITHER EXPRESSED, IMPLIED, OR STATUTORY, INCLUDING, BUT NOT LIMITED TO,
ANY WARRANTY THAT THE SOFTWARE WILL CONFORM TO SPECIFICATIONS, ANY
IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
PURPOSE, AND FREEDOM FROM INFRINGEMENT, AND ANY WARRANTY THAT THE
DOCUMENTATION WILL CONFORM TO THE SOFTWARE, OR ANY WARRANTY THAT THE
SOFTWARE WILL BE ERROR FREE.  IN NO EVENT SHALL NASA BE LIABLE FOR ANY
DAMAGES, INCLUDING, BUT NOT LIMITED TO, DIRECT, INDIRECT, SPECIAL OR
CONSEQUENTIAL DAMAGES, ARISING OUT OF, RESULTING FROM, OR IN ANY WAY
CONNECTED WITH THIS SOFTWARE, WHETHER OR NOT BASED UPON WARRANTY,
CONTRACT, TORT , OR OTHERWISE, WHETHER OR NOT INJURY WAS SUSTAINED BY
PERSONS OR PROPERTY OR OTHERWISE, AND WHETHER OR NOT LOSS WAS SUSTAINED
FROM, OR AROSE OUT OF THE RESULTS OF, OR USE OF, THE SOFTWARE OR
SERVICES PROVIDED HEREUNDER.
```

---

## lzma-rs (Rust crate)

Pure-Rust xz/LZMA decoder for LZMA-compressed TIFF strips and tiles (compression
34925).

- **Homepage**: https://github.com/gendx/lzma-rs
- **License**: MIT

---

## geotiff.js

Used as the fallback TIFF decoder.

- **Homepage**: https://github.com/geotiffjs/geotiff.js
- **Author**: Fabian Schindler
- **License**: MIT

---

## pako

Used for zlib/deflate decompression.

- **Homepage**: https://github.com/nodeca/pako
- **License**: MIT and Zlib

---

## parse-exr

Used for decoding OpenEXR images.

- **Homepage**: https://github.com/nicktindall/parse-exr
- **License**: MIT

---

## UPNG.js

Used for decoding 16-bit PNG images.

- **Homepage**: https://github.com/photopea/UPNG.js
- **License**: MIT

---

## ag-psd

Used for decoding Photoshop PSD and PSB composite images and document structure.

- **Homepage**: https://github.com/Agamnentzar/ag-psd
- **License**: MIT

---

## fflate

Used for selective extraction of OpenRaster and Krita ZIP containers.

- **Homepage**: https://github.com/101arrowz/fflate
- **License**: MIT

---

## tslib

TypeScript runtime helpers.

- **Homepage**: https://github.com/Microsoft/tslib
- **License**: 0BSD (Zero-Clause BSD — no attribution required)

---

## vscode-uri

URI utilities for VS Code extensions.

- **Homepage**: https://github.com/microsoft/vscode-uri
- **License**: MIT
