//! Showing the part of a cut-off file that is there: which rows it holds, what
//! the page is told about the rest, and a range the rest does not count for.

#![allow(dead_code, reason = "each format uses a part, and all are optional")]

#[cfg(feature = "netpbm")]
use crate::pipeline::stats::{compute_image_range_uint, ImageRange};
use crate::DecodeError;

/// Samples a decoder may allocate for rows that are not in the file.
const MISSING_BYTES: usize = 512 << 20;

/// The complete rows at the start of a raster of `rows` rows.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Rows {
    pub(crate) present: usize,
    pub(crate) total: usize,
}

impl Rows {
    /// The rows of `row_bytes` stored bytes that `available` bytes hold.
    /// A raster without one whole row is an error, and so is one so much larger
    /// than its file that the size in the header is the more likely damage.
    pub(crate) fn in_file(
        available: usize,
        row_bytes: usize,
        total: usize,
        output_row_bytes: usize,
        format: &str,
    ) -> Result<Self, DecodeError> {
        let present = available.checked_div(row_bytes).unwrap_or(total).min(total);
        Self::checked(present, total, output_row_bytes, format)
    }

    /// As [`Rows::in_file`], for rows counted by decoding them.
    pub(crate) fn checked(
        present: usize,
        total: usize,
        output_row_bytes: usize,
        format: &str,
    ) -> Result<Self, DecodeError> {
        let missing = (total - present).saturating_mul(output_row_bytes);
        if present == 0 || (missing > MISSING_BYTES && present < total / 16) {
            return Err(DecodeError::new(format!(
                "Insufficient data for {format}: the file ends after {present} of {total} rows"
            )));
        }
        Ok(Self { present, total })
    }

    pub(crate) fn complete(self) -> bool {
        self.present == self.total
    }

    /// The `incomplete` field of a result's metadata, or nothing.
    pub(crate) fn json(self) -> Option<String> {
        (!self.complete()).then(|| {
            format!(
                r#""incomplete":{{"present":{},"total":{},"unit":"rows"}}"#,
                self.present, self.total
            )
        })
    }
}

/// The range of the first `samples` of an integer raster. The missing rows
/// after them hold zeros that are not measurements.
#[cfg(feature = "netpbm")]
#[allow(
    clippy::cast_possible_truncation,
    reason = "both sizes come from a u32 header"
)]
pub(crate) fn range_of_present<T: Copy + Into<u32>>(
    samples: &[T],
    row_samples: usize,
    channels: usize,
) -> ImageRange {
    compute_image_range_uint(
        samples,
        (row_samples / channels) as u32,
        (samples.len() / row_samples) as u32,
        channels as u32,
    )
}

/// A metadata object of the fields that apply.
pub(crate) fn metadata(fields: impl IntoIterator<Item = Option<String>>) -> String {
    let fields: Vec<String> = fields.into_iter().flatten().collect();
    format!("{{{}}}", fields.join(","))
}
