//! The metadata microscopes store beside the picture: the XML document of a
//! Zeiss CZI or Leica LIF/LOF file, and the metadata chunks of a Nikon ND2
//! file as JSON. The viewer turns either into a tree.

use super::super::czi::{czi_attachments, czi_positions, czi_xml_text};
use super::super::lif;
use super::super::nd2;
use super::super::scientific_common::SparseFile;
use super::{
    counted, number_text, unknown, Column, ColumnRange, Contents, Entry, Kind, Listing, Rows,
    MAX_TEXT_BYTES,
};
use crate::DecodeError;

enum Format {
    Czi,
    Lif,
    Nd2(nd2::Chunks),
}

pub(super) struct MicroscopeContents<'a> {
    file: &'a SparseFile<'a>,
    format: Format,
}

/// The documents an ND2 file is known to hold, by the start of their names.
const ND2_NAMES: [(&str, &str); 7] = [
    ("ImageAttributes", "Image attributes"),
    ("ImageCalibration", "Calibration"),
    ("ImageMetadataSeq", "Metadata of the first image"),
    ("ImageMetadata", "Experiment"),
    ("ImageTextInfo", "Descriptions"),
    ("CustomDataVar|", ""),
    ("CustomData|", ""),
];

/// A readable name for a chunk, or None for one the list leaves out: pixels,
/// the masks of every image and the metadata of every further one.
fn nd2_name(chunk: &str) -> Option<String> {
    let stem = chunk.trim_end_matches('!');
    if ["ImageDataSeq", "CustomDataSeq|", "ND2 "]
        .iter()
        .any(|start| stem.starts_with(start))
    {
        return None;
    }
    let index = stem.rsplit_once('|').and_then(|(_, n)| n.parse().ok());
    if stem.starts_with("ImageMetadataSeq") && index.is_some_and(|n: u32| n > 0) {
        return None;
    }
    for (start, name) in ND2_NAMES {
        if let Some(rest) = stem.strip_prefix(start) {
            return Some(if name.is_empty() { rest } else { name }.to_string());
        }
    }
    Some(stem.to_string())
}

impl<'a> MicroscopeContents<'a> {
    pub(super) fn new(file: &'a SparseFile<'a>) -> Result<Self, DecodeError> {
        let head = file.slice_at(0, 16, 64 * 1024, "contents")?;
        let format = if head.starts_with(b"ZISRAWFILE") {
            Format::Czi
        } else if head[0] == 0x70 {
            Format::Lif
        } else {
            Format::Nd2(nd2::read_chunk_map(file)?.0)
        };
        Ok(Self { file, format })
    }

    fn numbers(&self, id: &str) -> Result<Vec<f64>, DecodeError> {
        let Format::Nd2(chunks) = &self.format else {
            return Err(unknown(id));
        };
        let chunk = chunks.get(id).ok_or_else(|| unknown(id))?;
        let bytes = nd2::chunk_bytes(self.file, chunk)?;
        Ok(bytes
            .as_chunks::<8>()
            .0
            .iter()
            .map(|b| f64::from_le_bytes(*b))
            .collect())
    }
}

/// Whether a chunk holds one 64-bit float per image.
fn is_series(name: &str, length: u64) -> bool {
    name.starts_with("CustomData|") && length > 0 && length.is_multiple_of(8) && length < 1 << 27
}

impl Contents for MicroscopeContents<'_> {
    fn list(&self) -> Result<Listing, DecodeError> {
        let mut entries = Vec::new();
        match &self.format {
            Format::Czi => {
                let (metadata, attachments) = czi_positions(self.file)?;
                if metadata > 0 {
                    let mut entry = Entry::new("xml", "Metadata", Kind::Text, 0);
                    entry.info = "XML".to_string();
                    entries.push(entry);
                }
                for (name, kind) in czi_attachments(self.file, attachments)? {
                    let mut entry = Entry::new(format!("attachment:{name}"), name, Kind::Other, 0);
                    entry.info = kind;
                    entry.note = Some("A file ZEN attached".to_string());
                    entries.push(entry);
                }
            }
            Format::Lif => {
                let mut entry = Entry::new("xml", "Metadata", Kind::Text, 0);
                entry.info = "XML".to_string();
                entries.push(entry);
            }
            Format::Nd2(chunks) => {
                let mut names: Vec<(&String, &nd2::Chunk)> = chunks.iter().collect();
                names.sort_by_key(|(_, chunk)| chunk.offset);
                for (id, chunk) in names {
                    let Some(name) = nd2_name(id) else {
                        continue;
                    };
                    // One number per image, or a document.
                    let series = is_series(id, chunk.length) && {
                        let bytes = nd2::chunk_bytes(self.file, chunk)?;
                        !nd2::is_document(bytes)
                    };
                    let kind = if series { Kind::Curve } else { Kind::Text };
                    let mut entry = Entry::new(id.clone(), name, kind, 0);
                    if series {
                        entry.info = counted(chunk.length / 8, "value");
                    }
                    entries.push(entry);
                }
            }
        }
        Ok(entries.into())
    }

    fn text(&self, id: &str) -> Result<String, DecodeError> {
        let text = match &self.format {
            Format::Czi if id == "xml" => czi_xml_text(self.file, czi_positions(self.file)?.0)?,
            Format::Lif if id == "xml" => lif::header_xml(self.file)?.xml,
            Format::Nd2(chunks) => {
                let chunk = chunks.get(id).ok_or_else(|| unknown(id))?;
                nd2::document_text(nd2::chunk_bytes(self.file, chunk)?)
            }
            _ => return Err(unknown(id)),
        };
        if text.len() > MAX_TEXT_BYTES {
            return Err(DecodeError::new("The text is too long to show"));
        }
        Ok(text)
    }

    #[allow(clippy::cast_precision_loss)] // an image index
    fn table(&self, id: &str, first: usize, count: usize) -> Result<Rows, DecodeError> {
        let numbers = self.numbers(id)?;
        let end = numbers.len().min(first.saturating_add(count));
        let column = |name: String| Column {
            name,
            unit: String::new(),
            kind: String::new(),
            description: String::new(),
            numeric: true,
            values: 1,
        };
        Ok(Rows {
            columns: vec![column(nd2_name(id).unwrap_or_else(|| id.to_string()))],
            total: numbers.len(),
            first,
            cells: numbers
                .get(first..end)
                .unwrap_or_default()
                .iter()
                .map(|&value| vec![number_text(value)])
                .collect(),
        })
    }

    fn column(&self, id: &str, range: ColumnRange) -> Result<Vec<f64>, DecodeError> {
        let numbers = self.numbers(id)?;
        let end = numbers.len().min(range.first.saturating_add(range.count));
        Ok(numbers.get(range.first..end).unwrap_or_default().to_vec())
    }
}
