//! The JPEG and fax details that are particular to TIFF.

use std::io::Cursor;

use super::fax;
use crate::DecodeError;

/// Reconstruct a complete JPEG datastream from the optional shared JPEGTables
/// and one strip's image data (the TIFF Technote 2 abbreviated-stream layout):
/// a single SOI, then the tables, then the strip's frame.
pub(crate) fn build_jpeg(tables: Option<&[u8]>, strip: &[u8]) -> Vec<u8> {
    match tables {
        Some(t) => {
            let t = if t.ends_with(&[0xFF, 0xD9]) {
                &t[..t.len() - 2]
            } else {
                t
            };
            let s = if strip.starts_with(&[0xFF, 0xD8]) {
                &strip[2..]
            } else {
                strip
            };
            let mut out = Vec::with_capacity(t.len() + s.len());
            out.extend_from_slice(t);
            out.extend_from_slice(s);
            out
        }
        None => strip.to_vec(),
    }
}

/// A short, wide TIFF strip can exceed JPEG's default side limit without
/// having many pixels. Bound each axis by the actual TIFF block geometry.
pub(super) fn jpeg_decoder(
    jpeg: &[u8],
    extent: Option<(usize, usize)>,
) -> zune_jpeg::JpegDecoder<Cursor<&[u8]>> {
    let mut decoder = zune_jpeg::JpegDecoder::new(Cursor::new(jpeg));
    if let Some((width, rows)) = extent {
        let options = decoder.options();
        // Preserve the decoder's overall pixel ceiling even for a
        // corrupt IFD claiming an oversized block in both dimensions.
        if (width > options.max_width() || rows > options.max_height())
            && width.saturating_mul(rows)
                <= options.max_width().saturating_mul(options.max_height())
        {
            decoder.set_options(options.set_max_width(width).set_max_height(rows));
        }
    }
    decoder
}

/// Collects the rows hayro-ccitt streams out, one byte per pixel.
struct CcittCollector {
    pixels: Vec<u8>,
    width: u32,
    white_value: u8,
    black_value: u8,
}

impl hayro_ccitt::Decoder for CcittCollector {
    /// `changes` are the ascending positions where the colour flips, starting
    /// from white; a change past the width only ends the row.
    fn push_row(&mut self, changes: &[u32]) {
        let width = self.width as usize;
        let start = self.pixels.len();
        self.pixels.resize(start + width, self.white_value);
        let row = &mut self.pixels[start..];
        for run in changes.chunks(2) {
            let from = (run[0] as usize).min(width);
            let to = run.get(1).map_or(width, |&end| (end as usize).min(width));
            if from < to {
                row[from..to].fill(self.black_value);
            }
        }
    }
}

/// The coding options every strip or tile of one CCITT page shares.
#[derive(Clone, Copy, Debug)]
pub(crate) struct CcittCoding {
    encoding: hayro_ccitt::EncodingMode,
    end_of_line: bool,
    /// Every row starts on a multiple of this many bits.
    row_alignment: u32,
    fill_order: u32,
    white_value: u8,
}

impl CcittCoding {
    pub(crate) fn new(
        compression: u32,
        t4_options: u32,
        photometric_interpretation: u32,
        fill_order: u32,
    ) -> Self {
        use hayro_ccitt::EncodingMode;

        // Map the TIFF compression + T4Options to a hayro encoding mode.
        let two_dimensional = (t4_options & 0b1) != 0; // bit 0: 2D coding
        let encoding = match compression {
            4 => EncodingMode::Group4,
            3 if two_dimensional => EncodingMode::Group3_2D,
            // Compression 2 (Modified Huffman) and 3 (Group 3, 1D).
            _ => EncodingMode::Group3_1D,
        };
        let end_of_line = matches!(encoding, EncodingMode::Group3_2D);
        // Only Modified Huffman starts every row on a byte boundary.
        // T4Options bit 2 ("fill bits") is different: zeros are inserted
        // BEFORE each EOL so that the EOL ends on a byte boundary. hayro
        // skips those zeros while looking for the EOL; aligning after the
        // row instead would jump into the middle of it.
        // 32771 is the same on a 16-bit boundary.
        let row_alignment = match compression {
            2 => 8,
            32771 => 16,
            _ => 1,
        };
        // hayro-ccitt emits a "white" pel for TIFF sample value 0 (the CCITT
        // convention). Map that to a display value through
        // PhotometricInterpretation, so a CCITT image renders identically to
        // the same image stored uncompressed. (0 = WhiteIsZero.)
        let white_value = if photometric_interpretation == 0 {
            255
        } else {
            0
        };
        Self {
            encoding,
            end_of_line,
            row_alignment,
            fill_order,
            white_value,
        }
    }

    /// The display value of a zero sample, which unwritten pixels read as.
    pub(crate) fn zero_sample(&self) -> u8 {
        self.white_value
    }

    fn scheme(&self) -> fax::Scheme {
        match self.encoding {
            hayro_ccitt::EncodingMode::Group4 => fax::Scheme::Group4,
            hayro_ccitt::EncodingMode::Group3_1D => fax::Scheme::Group3OneD,
            hayro_ccitt::EncodingMode::Group3_2D => fax::Scheme::Group3TwoD,
        }
    }

    /// The rows of one stream as transition lists, with the number of rows
    /// that were present (later rows are blank).
    ///
    /// The strict table-driven decoder handles well-formed streams; anything
    /// it declines is decoded by hayro-ccitt, which decides what is accepted.
    pub(crate) fn decode_changes(
        &self,
        stream: &[u8],
        columns: u32,
        rows: u32,
    ) -> Result<fax::Rows, hayro_ccitt::DecodeError> {
        if let Some(decoded) = self.decode_strict(stream, columns, rows) {
            return Ok(decoded);
        }
        let mut pixels = Vec::new();
        self.decode_tolerant(stream, columns, rows, &mut pixels)?;
        let black = 255 - self.white_value;
        let mut decoded = fax::Rows::default();
        for row in pixels.chunks_exact(columns as usize) {
            decoded.push_pixels(row, |value| value == black);
        }
        Ok(decoded)
    }

    pub(crate) fn decode_strict(
        &self,
        stream: &[u8],
        columns: u32,
        rows: u32,
    ) -> Option<fax::Rows> {
        fax::decode(
            stream,
            self.fill_order == 2,
            columns,
            rows,
            self.scheme(),
            self.row_alignment,
        )
    }

    /// Decode one stream into the stored samples, 0 or 1, one per byte. Like
    /// every fax reader, keep the rows before an error in the stream; the rest
    /// is blank.
    pub(crate) fn decode_samples(
        &self,
        stream: &[u8],
        columns: usize,
        rows: usize,
        out: &mut [u8],
    ) -> Result<(), DecodeError> {
        if let Some(decoded) = self.decode_strict(stream, columns as u32, rows as u32) {
            // The caller may reuse a previous block's buffer. Clear it once,
            // including missing rows, then write stored ones straight into it.
            out.fill(0);
            for (index, row) in out.chunks_mut(columns).take(decoded.len()).enumerate() {
                decoded.paint_row(index, 0, row, 1);
            }
            return Ok(());
        }
        let mut pixels = Vec::new();
        let result = self.decode_tolerant(stream, columns as u32, rows as u32, &mut pixels);
        if let (true, Err(error)) = (pixels.is_empty(), result) {
            return Err(DecodeError::new(format!("CCITT decode failed: {error:?}")));
        }
        let zero = self.white_value;
        let (decoded, blank) = out.split_at_mut(pixels.len().min(out.len()));
        for (sample, value) in decoded.iter_mut().zip(pixels) {
            *sample = u8::from(value != zero);
        }
        blank.fill(0);
        Ok(())
    }

    /// Decode through hayro-ccitt alone, appending display pixels (0 or 255).
    pub(crate) fn decode_tolerant(
        &self,
        stream: &[u8],
        columns: u32,
        rows: u32,
        pixels: &mut Vec<u8>,
    ) -> Result<(), hayro_ccitt::DecodeError> {
        if self.row_alignment == 16 {
            return Err(hayro_ccitt::DecodeError::InvalidCode);
        }
        // FillOrder 2 stores the least-significant bit first; hayro expects MSB.
        let reversed: Vec<u8>;
        let stream = if self.fill_order == 2 {
            reversed = stream.iter().map(|b| b.reverse_bits()).collect();
            &reversed
        } else {
            stream
        };
        let settings = hayro_ccitt::DecodeSettings {
            columns,
            rows,
            end_of_block: true,
            end_of_line: self.end_of_line,
            rows_are_byte_aligned: self.row_alignment == 8,
            encoding: self.encoding,
            strict: false,
            cancel: None,
        };
        let mut collector = CcittCollector {
            pixels: std::mem::take(pixels),
            width: columns,
            white_value: self.white_value,
            black_value: 255 - self.white_value,
        };
        let result = hayro_ccitt::decode(stream, &mut collector, &settings).map(|_| ());
        *pixels = collector.pixels;
        result
    }
}

#[cfg(test)]
mod tests {
    use super::CcittCoding;

    #[test]
    fn word_aligned_rows_start_every_16_bits() {
        // White 8, then white 0 and black 8.
        let stream = [0b1001_1000, 0, 0b0011_0101, 0b0001_0100];
        let mut samples = [9; 24];
        let coding = CcittCoding::new(32771, 0, 1, 1);
        coding.decode_samples(&stream, 8, 3, &mut samples).unwrap();
        // The missing third row is blank.
        let expected = [[0; 8], [1; 8], [0; 8]].concat();
        assert_eq!(samples[..], expected);
    }
}
