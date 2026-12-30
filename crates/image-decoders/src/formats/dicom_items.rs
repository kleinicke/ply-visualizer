//! Sequences inside a DICOM dataset: their items, and the elements of one
//! item. The dataset walk in `dicom.rs` steps over sequences; the few that
//! change what a pixel means (functional groups, Modality LUT, ultrasound
//! regions) are read from here.

use super::dicom::{
    dicom_element, read_u16, read_u32, skip_item, skip_undefined_sequence, trim_dicom_string, ITEM,
    ITEM_END, SEQUENCE_END,
};
use super::scientific_common::{ascii, js_number};

/// A stretch of the file that holds the items of a sequence or the elements
/// of an item, and whether elements in it carry their VR.
#[derive(Clone, Copy, Debug)]
pub(super) struct Nested {
    pub(super) start: usize,
    pub(super) end: usize,
    pub(super) explicit: bool,
}

/// Steps over the items of a sequence without reading what is in them, except
/// where an item of undefined length has to be searched for its end.
pub(super) struct Items<'a> {
    data: &'a [u8],
    little: bool,
    rest: Nested,
}

impl Iterator for Items<'_> {
    type Item = Nested;

    fn next(&mut self) -> Option<Nested> {
        let at = self.rest.start;
        if at.checked_add(8)? > self.rest.end {
            return None;
        }
        let group = u32::from(read_u16(self.data, at, self.little)?);
        let element = u32::from(read_u16(self.data, at + 2, self.little)?);
        if (group << 16) | element != ITEM {
            return None;
        }
        let length = read_u32(self.data, at + 4, self.little)?;
        let start = at + 8;
        let explicit = self.rest.explicit;
        let end = if length == u32::MAX {
            let next = skip_item(self.data, start, explicit, self.little, 0)?;
            self.rest.start = next;
            next - 8
        } else {
            let end = start.checked_add(length as usize)?;
            self.rest.start = end;
            end
        };
        (end <= self.rest.end).then_some(Nested {
            start,
            end,
            explicit,
        })
    }
}

pub(super) fn items(data: &[u8], sequence: Nested, little: bool) -> Items<'_> {
    Items {
        data,
        little,
        rest: sequence,
    }
}

/// The elements of one item, looked up by tag.
pub(super) struct ItemFields<'a> {
    data: &'a [u8],
    little: bool,
    elements: Vec<(u32, Nested)>,
}

impl<'a> ItemFields<'a> {
    pub(super) fn read(data: &'a [u8], item: Nested, little: bool) -> Self {
        let mut elements = Vec::new();
        let mut offset = item.start;
        while offset < item.end {
            let Some(el) = dicom_element(data, offset, item.explicit, little) else {
                break;
            };
            if el.tag == ITEM_END || el.tag == SEQUENCE_END {
                break;
            }
            let start = el.value_offset;
            let (end, explicit) = if el.length == u32::MAX {
                let un = data.get(offset + 4..offset + 6) == Some(b"UN");
                let explicit = item.explicit && !un;
                match skip_undefined_sequence(data, start, explicit, little, 0) {
                    Some(end) => (end, explicit),
                    None => break,
                }
            } else {
                (start.saturating_add(el.length as usize), item.explicit)
            };
            if end > item.end {
                break;
            }
            elements.push((
                el.tag,
                Nested {
                    start,
                    end,
                    explicit,
                },
            ));
            offset = end;
        }
        ItemFields {
            data,
            little,
            elements,
        }
    }

    pub(super) fn range(&self, tag: u32) -> Option<Nested> {
        self.elements
            .iter()
            .find(|(found, _)| *found == tag)
            .map(|(_, range)| *range)
    }

    pub(super) fn bytes(&self, tag: u32) -> Option<&'a [u8]> {
        let range = self.range(tag)?;
        self.data.get(range.start..range.end)
    }

    /// The first item of a sequence in this item.
    pub(super) fn first_item(&self, tag: u32) -> Option<ItemFields<'a>> {
        let item = items(self.data, self.range(tag)?, self.little).next()?;
        Some(ItemFields::read(self.data, item, self.little))
    }

    /// A text value without its padding; None when absent or empty.
    pub(super) fn text(&self, tag: u32) -> Option<String> {
        let bytes = self.bytes(tag)?;
        let text = ascii(bytes, 0, bytes.len());
        let text = trim_dicom_string(&text).trim_start();
        (!text.is_empty()).then(|| text.to_string())
    }

    /// The first number of a decimal string.
    pub(super) fn decimal(&self, tag: u32) -> Option<f64> {
        let text = self.text(tag)?;
        let first = text.split('\\').next()?.trim();
        (!first.is_empty())
            .then(|| js_number(first))
            .filter(|value| value.is_finite())
    }

    pub(super) fn uint16(&self, tag: u32) -> Option<u16> {
        read_u16(self.bytes(tag)?, 0, self.little)
    }

    pub(super) fn uint32(&self, tag: u32) -> Option<u32> {
        read_u32(self.bytes(tag)?, 0, self.little)
    }

    /// The first value of an FD element.
    pub(super) fn double(&self, tag: u32) -> Option<f64> {
        let bytes: [u8; 8] = self.bytes(tag)?.get(..8)?.try_into().ok()?;
        Some(if self.little {
            f64::from_le_bytes(bytes)
        } else {
            f64::from_be_bytes(bytes)
        })
    }
}
