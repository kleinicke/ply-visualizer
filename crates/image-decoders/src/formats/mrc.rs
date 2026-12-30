//! The header of MRC2014 and CCP4 maps, image stacks and volume stacks, as
//! electron microscopy writes them.
use super::json_value::JsonValue as J;
use super::raw_volume::{dtype_code, field, RawVolume};
use super::scientific_common::SparseFile;
use crate::DecodeError;

const HEADER: usize = 1024;

fn err(what: impl std::fmt::Display) -> DecodeError {
    DecodeError::new(format!("MRC {what}"))
}

struct Header<'a> {
    bytes: &'a [u8],
    little: bool,
}

impl Header<'_> {
    fn raw(&self, word: usize) -> [u8; 4] {
        let mut raw: [u8; 4] = std::array::from_fn(|i| self.bytes[word * 4 + i]);
        if !self.little {
            raw.reverse();
        }
        raw
    }

    fn int(&self, word: usize) -> i32 {
        i32::from_le_bytes(self.raw(word))
    }

    fn float(&self, word: usize) -> f64 {
        f64::from(f32::from_le_bytes(self.raw(word)))
    }

    fn sizes(&self) -> [i32; 3] {
        std::array::from_fn(|i| self.int(i))
    }

    /// Which of x, y and z the columns, rows and sections follow. Old writers
    /// leave it out.
    fn axis_order(&self) -> Option<[usize; 3]> {
        let order: [i32; 3] = std::array::from_fn(|i| self.int(16 + i));
        if order == [0; 3] {
            return Some([0, 1, 2]);
        }
        let mut sorted = order;
        sorted.sort_unstable();
        (sorted == [1, 2, 3]).then(|| order.map(|n| n as usize - 1))
    }

    fn plausible(&self) -> bool {
        self.sizes().iter().all(|&n| n > 0)
            && (0..=127).contains(&self.int(3))
            && self.axis_order().is_some()
            && self.int(23) >= 0
    }
}

pub(super) fn parse(file: &SparseFile<'_>) -> Result<RawVolume, DecodeError> {
    let unknown = || err("header not found; the file is no NIfTI, NRRD, MetaImage or MRC volume");
    if file.len() < HEADER {
        return Err(unknown());
    }
    let bytes = file.slice(0, HEADER, "MRC header")?;
    // The machine stamp says the byte order, but some writers get it wrong or
    // leave it out, so the order must also make sense of the header.
    let stamped_big = bytes[212] == 0x11;
    let h = [!stamped_big, stamped_big]
        .into_iter()
        .map(|little| Header { bytes, little })
        .find(Header::plausible)
        .ok_or_else(unknown)?;

    // IMOD marks its files, and in them says whether bytes have a sign.
    let imod = h.int(38) == 1_146_047_817;
    let (kind, channels) = match h.int(3) {
        0 if imod && h.int(39) & 1 == 0 => ("u1", 1),
        0 => ("i1", 1),
        1 => ("i2", 1),
        2 => ("f4", 1),
        4 => ("c8", 1),
        6 => ("u2", 1),
        12 => ("f2", 1),
        16 => ("u1", 3),
        3 => {
            return Err(err(
                "volumes of complex 16-bit integers (mode 3) are not supported",
            ))
        }
        101 => return Err(err("volumes of 4-bit samples (mode 101) are not supported")),
        mode => return Err(err(format!("mode {mode} is not supported"))),
    };
    let [columns, rows, sections] = h.sizes().map(|n| n as usize);
    let order = h.axis_order().ok_or_else(unknown)?;
    let grid: [i32; 3] = std::array::from_fn(|i| h.int(7 + i));
    let space_group = h.int(22);
    let mut dims = vec![columns, rows, sections];
    let mut plane_names = vec!["Z".to_string()];
    // A volume stack holds sections / mz volumes one after the other.
    let depth = usize::try_from(grid[2]).unwrap_or(0);
    if (401..=630).contains(&space_group) && depth > 0 && sections % depth == 0 {
        dims = vec![columns, rows, depth, sections / depth];
        plane_names.push("Volume".into());
    }

    let sample_bytes: usize = kind[1..].parse().unwrap_or(1);
    let offset = HEADER as u64 + h.int(23) as u64;
    let end = RawVolume::voxel_data_length(&dims, sample_bytes * channels)
        .and_then(|bytes| bytes.checked_add(offset))
        .ok_or_else(|| err("dimensions overflow"))?;
    if end > file.size() {
        return Err(err("voxel data is truncated"));
    }

    // The cell is in ångström along x, y and z, divided into the grid.
    let step = |axis: usize| {
        let step = h.float(10 + axis) / f64::from(grid[axis]) / 10.0;
        // The header's float32 holds 7 digits.
        format!("{step:.6e}").parse::<f64>().unwrap_or(0.0)
    };
    let mut spacing: Vec<f64> = order.iter().map(|&axis| step(axis)).collect();
    if spacing.iter().any(|&step| !step.is_finite() || step <= 0.0) {
        spacing.clear();
    }

    let mut facts = Vec::new();
    if order != [0, 1, 2] {
        let names = order.map(|axis| ["x", "y", "z"][axis]);
        let text = format!(
            "columns {}, rows {}, sections {}",
            names[0], names[1], names[2]
        );
        facts.push(field("storedAxes", J::Str(text)));
    }
    let extended = h.int(23);
    if extended > 0 {
        let name: String = bytes[104..108]
            .iter()
            .filter(|b| b.is_ascii_graphic())
            .map(|&b| b as char)
            .collect();
        let text = format!("{name} ({extended} bytes)");
        facts.push(field("extendedHeader", J::Str(text.trim().into())));
    }
    let labels: Vec<String> = bytes[224..]
        .as_chunks::<80>()
        .0
        .iter()
        .take(usize::try_from(h.int(55)).unwrap_or(0).min(10))
        .map(|label| {
            let end = label.iter().position(|&b| b == 0).unwrap_or(80);
            String::from_utf8_lossy(&label[..end]).trim().to_string()
        })
        .filter(|label| !label.is_empty())
        .collect();
    if !labels.is_empty() {
        facts.push(field("description", J::Str(labels.join("; "))));
    }
    let dtype = dtype_code(kind, h.little);
    Ok(RawVolume {
        format: "MRC",
        end,
        dims,
        axes: (0, 1),
        plane_names,
        shown_dtype: dtype.clone(),
        dtype,
        channels,
        components: None,
        offset,
        slope: 1.0,
        intercept: 0.0,
        spatial_unit: if spacing.is_empty() { "unknown" } else { "nm" },
        spacing,
        affine: Vec::new(),
        facts,
    })
}
