//! The matrix a `scipy.sparse.save_npz` archive describes. Its members
//! (`data`, `indices`, `indptr`, ...) are one-dimensional lists that say
//! nothing as pictures, so the archive gets one more, computed member.
use super::npy_header::Header;
use crate::DecodeError;

fn error(message: &str) -> DecodeError {
    DecodeError::new(message)
}

/// Dense matrices up to this many bytes and this side length are filled in.
const DENSE_BYTES: usize = 512 * 1024 * 1024;
const DENSE_SIDE: usize = 32_767;
/// Larger ones show how many stored entries fall into each cell of a grid
/// with at most this many cells a side.
const PATTERN_SIDE: usize = 2048;

/// Which members the archive has decides how entries are listed.
#[derive(Clone, Copy, PartialEq)]
pub(super) enum Layout {
    Csr,
    Csc,
    Coo,
    Bsr,
    Dia,
}

impl Layout {
    /// From the text of the `format` member.
    pub(super) fn from_name(name: &str) -> Option<Self> {
        Some(match name {
            "csr" => Self::Csr,
            "csc" => Self::Csc,
            "coo" => Self::Coo,
            "bsr" => Self::Bsr,
            "dia" => Self::Dia,
            _ => return None,
        })
    }

    /// The members that hold positions, in the order `fill` takes them.
    pub(super) fn index_members(self) -> &'static [&'static str] {
        match self {
            Self::Csr | Self::Csc | Self::Bsr => &["indptr", "indices"],
            Self::Coo => &["row", "col"],
            Self::Dia => &["offsets"],
        }
    }
}

/// The computed member: how it is stored and how it is shown.
#[derive(Clone)]
pub(super) struct Sparse {
    pub layout: Layout,
    pub rows: usize,
    pub columns: usize,
    /// Matrix cells per shown pixel and axis; 1 shows the values themselves.
    pub step: usize,
}

impl Sparse {
    pub(super) fn new(layout: Layout, rows: usize, columns: usize, item_size: usize) -> Self {
        let dense = rows <= DENSE_SIDE
            && columns <= DENSE_SIDE
            && rows
                .checked_mul(columns)
                .and_then(|n| n.checked_mul(item_size))
                .is_some_and(|n| n <= DENSE_BYTES);
        let step = if dense {
            1
        } else {
            rows.max(columns).div_ceil(PATTERN_SIDE)
        };
        Self {
            layout,
            rows,
            columns,
            step,
        }
    }

    pub(super) fn shape(&self) -> Vec<usize> {
        vec![
            self.rows.div_ceil(self.step),
            self.columns.div_ceil(self.step),
        ]
    }

    pub(super) fn label(&self, format: &str) -> String {
        if self.step == 1 {
            format!("matrix ({format})")
        } else {
            format!(
                "stored entries per {0} × {0} block ({format}, {1} × {2})",
                self.step, self.rows, self.columns
            )
        }
    }

    /// The samples of the computed member: the matrix in the dtype of `data`,
    /// or little-endian u32 counts. `values` are the bytes of the `data`
    /// member, described by `data`.
    pub(super) fn fill(
        &self,
        data: &Header,
        values: &[u8],
        indices: &[Vec<i64>],
    ) -> Result<Vec<u8>, DecodeError> {
        let shape = self.shape();
        let field = &data.fields[0];
        let size = if self.step == 1 { field.size } else { 4 };
        let mut out = Vec::new();
        let length = shape[0] * shape[1] * size;
        out.try_reserve_exact(length)
            .map_err(|_| error("Sparse matrix is too large to allocate"))?;
        out.resize(length, 0u8);
        let little = !field.dtype.starts_with('>');
        let kind = field.dtype.trim_start_matches(['<', '>', '=', '|']);
        self.entries(data, indices, |row, column, at| {
            let outside = || error("Sparse matrix entry outside the matrix");
            if row >= self.rows || column >= self.columns {
                return Err(outside());
            }
            let cell = (row / self.step * shape[1] + column / self.step) * size;
            let target = &mut out[cell..cell + size];
            if self.step > 1 {
                add::<4>(target, &[1, 0, 0, 0], |a, b| {
                    (u32::from_le_bytes(a) + u32::from_le_bytes(b)).to_le_bytes()
                });
                return Ok(());
            }
            let start = at.checked_mul(size).ok_or_else(outside)?;
            let value = values.get(start..start + size).ok_or_else(outside)?;
            accumulate(target, value, kind, little);
            Ok(())
        })?;
        Ok(out)
    }

    /// Visit every stored entry as `(row, column, position in data)`.
    fn entries(
        &self,
        data: &Header,
        indices: &[Vec<i64>],
        mut visit: impl FnMut(usize, usize, usize) -> Result<(), DecodeError>,
    ) -> Result<(), DecodeError> {
        let invalid = || error("Invalid sparse matrix index");
        let index = |value: i64| usize::try_from(value).map_err(|_| invalid());
        match self.layout {
            Layout::Coo => {
                for (at, (&row, &column)) in indices[0].iter().zip(&indices[1]).enumerate() {
                    visit(index(row)?, index(column)?, at)?;
                }
            }
            Layout::Dia => {
                // Diagonal `k` holds the value of column `j` at position `j`.
                let [_, length] = data.shape[..] else {
                    return Err(invalid());
                };
                for (k, &offset) in indices[0].iter().enumerate() {
                    for column in 0..length.min(self.columns) {
                        let row = column as i64 - offset;
                        if row >= 0 && row < self.rows as i64 {
                            visit(index(row)?, column, k * length + column)?;
                        }
                    }
                }
            }
            Layout::Csr | Layout::Csc | Layout::Bsr => {
                let (height, width) = match (self.layout, &data.shape[..]) {
                    (Layout::Bsr, &[_, height, width]) => (height, width),
                    (Layout::Bsr, _) => return Err(invalid()),
                    _ => (1, 1),
                };
                for (major, bounds) in indices[0].windows(2).enumerate() {
                    let (start, end) = (index(bounds[0])?, index(bounds[1])?);
                    let minors = indices[1].get(start..end).ok_or_else(invalid)?;
                    for (block, &minor) in (start..end).zip(minors) {
                        let minor = index(minor)?;
                        if self.layout == Layout::Csc {
                            visit(minor, major, block)?;
                            continue;
                        }
                        let column = minor.checked_mul(width).ok_or_else(invalid)?;
                        for y in 0..height {
                            for x in 0..width {
                                visit(
                                    major * height + y,
                                    column + x,
                                    (block * height + y) * width + x,
                                )?;
                            }
                        }
                    }
                }
            }
        }
        Ok(())
    }
}

fn add<const N: usize>(target: &mut [u8], value: &[u8], sum: impl Fn([u8; N], [u8; N]) -> [u8; N]) {
    let (Ok(a), Ok(b)) = (<[u8; N]>::try_from(&*target), <[u8; N]>::try_from(value)) else {
        return;
    };
    target.copy_from_slice(&sum(a, b));
}

/// Add `value` to `target`: entries listed twice are summed, as SciPy's
/// `toarray` does.
fn accumulate(target: &mut [u8], value: &[u8], kind: &str, little: bool) {
    macro_rules! sum {
        ($type:ty, $plus:expr) => {
            add::<{ size_of::<$type>() }>(target, value, |a, b| {
                let plus: fn($type, $type) -> $type = $plus;
                if little {
                    plus(<$type>::from_le_bytes(a), <$type>::from_le_bytes(b)).to_le_bytes()
                } else {
                    plus(<$type>::from_be_bytes(a), <$type>::from_be_bytes(b)).to_be_bytes()
                }
            })
        };
    }
    match kind {
        "b1" => target[0] |= value[0],
        "u1" | "i1" => sum!(u8, |a, b| a.wrapping_add(b)),
        "u2" | "i2" => sum!(u16, |a, b| a.wrapping_add(b)),
        "u4" | "i4" => sum!(u32, |a, b| a.wrapping_add(b)),
        "u8" | "i8" => sum!(u64, |a, b| a.wrapping_add(b)),
        "f4" => sum!(f32, |a, b| a + b),
        "f8" => sum!(f64, |a, b| a + b),
        "c8" | "c16" => {
            let part = value.len() / 2;
            let kind = if part == 4 { "f4" } else { "f8" };
            accumulate(&mut target[..part], &value[..part], kind, little);
            accumulate(&mut target[part..], &value[part..], kind, little);
        }
        // SciPy writes no other dtype; keep the last value.
        _ => target.copy_from_slice(value),
    }
}
