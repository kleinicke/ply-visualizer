//! The scans of a 12-bit progressive JPEG (ITU-T T.81 process 10, `SOF2`):
//! spectral selection and successive approximation, Huffman coded. The frame,
//! the tables, the inverse DCT and the upsampling are `jpeg_extended`'s.

use super::jpeg_extended::{extend, Bits, Huffman, ZIGZAG};
use crate::DecodeError;

/// What one scan refines: coefficients `first..=last` in zigzag order, from
/// bit `high` (0 for the first scan of them) down to bit `low`.
pub(super) struct Band {
    first: usize,
    last: usize,
    high: u8,
    low: u8,
}

impl Band {
    /// From the last three bytes of a scan header.
    pub(super) fn new(header: &[u8], scan_components: usize) -> Result<Self, DecodeError> {
        let &[first, last, bits] = header else {
            return Err(DecodeError::new("JPEG: truncated scan header"));
        };
        let band = Self {
            first: usize::from(first),
            last: usize::from(last),
            high: bits >> 4,
            low: bits & 15,
        };
        let valid = match first {
            0 => last == 0,
            _ => first <= last && last < 64 && scan_components == 1,
        } && band.low <= 13
            && (band.high == 0 || band.high == band.low + 1);
        if valid {
            Ok(band)
        } else {
            Err(DecodeError::new("JPEG: invalid progressive scan"))
        }
    }

    pub(super) fn is_dc(&self) -> bool {
        self.first == 0
    }

    pub(super) fn needs_table(&self) -> bool {
        !(self.is_dc() && self.high > 0)
    }
}

/// The coefficients of every block of one component, in natural order, and
/// the lowest bit received so far for each (`None` before its first scan).
#[derive(Clone)]
pub(super) struct Coefficients {
    pub(super) values: Vec<i16>,
    received: [Option<u8>; 64],
}

impl Coefficients {
    pub(super) fn new(blocks: usize) -> Self {
        Self {
            values: vec![0; blocks * 64],
            received: [None; 64],
        }
    }

    /// Whether every coefficient arrived down to its last bit.
    pub(super) fn complete(&self) -> bool {
        self.received.iter().all(|&low| low == Some(0))
    }

    pub(super) fn note(&mut self, band: &Band) {
        self.received[band.first..=band.last].fill(Some(band.low));
    }
}

/// Reads the blocks of one scan.
pub(super) struct Scan<'a> {
    band: Band,
    /// The DC table of each component, or the one AC table.
    tables: Vec<Option<&'a Huffman>>,
    predictors: Vec<i32>,
    /// Blocks still to skip because their band has ended.
    ended: u32,
}

impl<'a> Scan<'a> {
    pub(super) fn new(band: Band, tables: Vec<Option<&'a Huffman>>) -> Self {
        Self {
            predictors: vec![0; tables.len()],
            band,
            tables,
            ended: 0,
        }
    }

    pub(super) fn restart(&mut self) {
        self.predictors.fill(0);
        self.ended = 0;
    }

    /// Read one block of the scan's component `j`.
    pub(super) fn read(
        &mut self,
        bits: &mut Bits,
        j: usize,
        block: &mut [i16],
    ) -> Result<(), DecodeError> {
        let missing = || DecodeError::new("JPEG: missing Huffman table");
        match (self.band.is_dc(), self.band.high) {
            (true, 0) => {
                let size = bits.symbol(self.tables[j].ok_or_else(missing)?)?;
                if size > 16 {
                    return Err(DecodeError::new("JPEG: DC difference category above 16"));
                }
                let difference = extend(bits.bits(u32::from(size)), size);
                self.predictors[j] = self.predictors[j].wrapping_add(difference);
                block[0] = (self.predictors[j] << self.band.low) as i16;
            }
            (true, _) => block[0] |= (bits.bits(1) as i16) << self.band.low,
            (false, 0) => self.first_ac(bits, self.tables[j].ok_or_else(missing)?, block)?,
            (false, _) => self.refine_ac(bits, self.tables[j].ok_or_else(missing)?, block)?,
        }
        Ok(())
    }

    fn first_ac(
        &mut self,
        bits: &mut Bits,
        table: &Huffman,
        block: &mut [i16],
    ) -> Result<(), DecodeError> {
        if self.ended > 0 {
            self.ended -= 1;
            return Ok(());
        }
        let mut k = self.band.first;
        while k <= self.band.last {
            let symbol = bits.symbol(table)?;
            let (run, size) = (symbol >> 4, symbol & 15);
            if size == 0 {
                if run < 15 {
                    self.ended = (1 << run) + bits.bits(u32::from(run)) - 1;
                    break;
                }
                k += 16;
                continue;
            }
            k += usize::from(run);
            if k > self.band.last {
                return Err(DecodeError::new("JPEG: coefficient index past the band"));
            }
            block[ZIGZAG[k]] = (extend(bits.bits(u32::from(size)), size) << self.band.low) as i16;
            k += 1;
        }
        Ok(())
    }

    /// Later scans carry one more bit of each nonzero coefficient, between the
    /// codes of those that become nonzero (T.81 G.1.2.3).
    fn refine_ac(
        &mut self,
        bits: &mut Bits,
        table: &Huffman,
        block: &mut [i16],
    ) -> Result<(), DecodeError> {
        let step = 1i16 << self.band.low;
        let refine = |bits: &mut Bits, value: &mut i16| {
            if bits.bits(1) == 1 && *value & step == 0 {
                *value = value.wrapping_add(if *value < 0 { -step } else { step });
            }
        };
        let mut k = self.band.first;
        if self.ended == 0 {
            while k <= self.band.last {
                let symbol = bits.symbol(table)?;
                let (mut run, size) = (symbol >> 4, symbol & 15);
                let mut arrived = 0;
                if size == 0 {
                    if run < 15 {
                        // This block counts itself; its rest follows below.
                        self.ended = (1 << run) + bits.bits(u32::from(run));
                        break;
                    }
                } else {
                    arrived = if bits.bits(1) == 1 { step } else { -step };
                }
                while k <= self.band.last {
                    let value = &mut block[ZIGZAG[k]];
                    if *value != 0 {
                        refine(bits, value);
                    } else if run == 0 {
                        *value = arrived;
                        k += 1;
                        break;
                    } else {
                        run -= 1;
                    }
                    k += 1;
                }
            }
        }
        if self.ended > 0 {
            for &at in &ZIGZAG[k.min(self.band.last + 1)..=self.band.last] {
                if block[at] != 0 {
                    refine(bits, &mut block[at]);
                }
            }
            self.ended -= 1;
        }
        Ok(())
    }
}
