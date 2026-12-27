//! Refuse TIFF directories whose entries declare more values than the file
//! could hold.
//!
//! The `tiff` crate sizes a tag's value vector from the entry's declared count
//! before it reads a byte, and every decoder this crate builds lifts the crate's
//! limits (large images need it). A damaged entry claiming billions of values
//! therefore aborted the process with an allocation failure instead of
//! returning an error. A well-formed entry whose values do not fit inline
//! stores at least one byte per value inside the file, so a count above the
//! file length is impossible and safe to refuse.

use crate::DecodeError;

/// Directories walked before giving up; real files have far fewer.
const MAX_IFDS: usize = 4096;

fn value_size(field_type: u16) -> Option<u64> {
    Some(match field_type {
        1 | 2 | 6 | 7 => 1,
        3 | 8 => 2,
        4 | 9 | 11 | 13 => 4,
        5 | 10 | 12 | 16..=18 => 8,
        _ => return None,
    })
}

/// `Err` when an entry in the main IFD chain or in a SubIFD, EXIF or GPS
/// directory declares more values than the file has bytes. Anything that is
/// not a TIFF, or a directory that cannot be read at all, passes: the `tiff`
/// crate reports those itself.
pub(crate) fn check_ifd_value_counts(data: &[u8]) -> Result<(), DecodeError> {
    let Some(le) = (match data.get(0..2) {
        Some(b"II") => Some(true),
        Some(b"MM") => Some(false),
        _ => None,
    }) else {
        return Ok(());
    };
    let rd = |at: usize, len: usize| -> Option<u64> {
        let bytes = data.get(at..at.checked_add(len)?)?;
        let mut value = 0u64;
        for i in 0..len {
            let byte = u64::from(bytes[if le { len - 1 - i } else { i }]);
            value = (value << 8) | byte;
        }
        Some(value)
    };
    let big = match rd(2, 2) {
        Some(42) => false,
        Some(43) => true,
        _ => return Ok(()),
    };
    let (count_len, entry_len, word) = if big { (8, 20, 8) } else { (2, 12, 4) };
    let file_len = data.len() as u64;
    let Some(first) = rd(if big { 8 } else { 4 }, word) else {
        return Ok(());
    };
    let mut pending = vec![first];
    let mut seen = std::collections::HashSet::new();
    while let Some(offset) = pending.pop() {
        if offset == 0 || seen.len() >= MAX_IFDS || !seen.insert(offset) {
            continue;
        }
        let Ok(at) = usize::try_from(offset) else {
            continue;
        };
        let Some(entries) = rd(at, count_len) else {
            continue;
        };
        let mut entry = at + count_len;
        for _ in 0..entries.min(u64::from(u16::MAX)) {
            let (Some(tag), Some(field_type), Some(count)) =
                (rd(entry, 2), rd(entry + 2, 2), rd(entry + 4, word))
            else {
                break;
            };
            let value_at = entry + 4 + word;
            if let Some(size) = value_size(field_type as u16) {
                let inline = count.saturating_mul(size) <= word as u64;
                if !inline && count > file_len {
                    return Err(DecodeError::new(format!(
                        "TIFF tag {tag} declares {count} values but the file is {file_len} bytes; the directory is damaged"
                    )));
                }
                // SubIFDs, EXIF and GPS directories.
                if matches!(tag, 330 | 34665 | 34853) && matches!(size, 4 | 8) {
                    let base = if inline {
                        Some(value_at as u64)
                    } else {
                        rd(value_at, word)
                    };
                    if let Some(base) = base.and_then(|b| usize::try_from(b).ok()) {
                        for i in 0..count.min(64) as usize {
                            if let Some(child) = rd(base + i * size as usize, size as usize) {
                                pending.push(child);
                            }
                        }
                    }
                }
            }
            entry += entry_len;
        }
        if let Some(next) = rd(entry, word) {
            pending.push(next);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::check_ifd_value_counts;

    /// A one-entry classic TIFF directory with the given entry.
    fn classic(tag: u16, field_type: u16, count: u32, value: u32) -> Vec<u8> {
        let mut file = b"II*\0\x08\0\0\0".to_vec();
        file.extend_from_slice(&1u16.to_le_bytes());
        file.extend_from_slice(&tag.to_le_bytes());
        file.extend_from_slice(&field_type.to_le_bytes());
        file.extend_from_slice(&count.to_le_bytes());
        file.extend_from_slice(&value.to_le_bytes());
        file.extend_from_slice(&0u32.to_le_bytes());
        file.resize(64, 0);
        file
    }

    #[test]
    fn counts_beyond_the_file_are_refused() {
        assert!(check_ifd_value_counts(&classic(273, 4, 1, 8)).is_ok());
        assert!(check_ifd_value_counts(&classic(273, 4, 8, 16)).is_ok());
        // Inline: a huge count cannot be inline, so this is refused too.
        let error = check_ifd_value_counts(&classic(273, 16, 0x4000_0000, 8)).expect_err("refused");
        assert!(error.message().contains("tag 273"), "{}", error.message());
        // A short damaged tag (past the end, but small) is left to the crate.
        assert!(check_ifd_value_counts(&classic(270, 2, 40, 60)).is_ok());
        // Unknown field types are not judged.
        assert!(check_ifd_value_counts(&classic(273, 99, u32::MAX, 8)).is_ok());
        assert!(check_ifd_value_counts(b"not a tiff").is_ok());
    }

    #[test]
    fn sub_directories_are_checked() {
        // Entry 330 points at a second directory at offset 26 holding a
        // damaged entry.
        let mut file = classic(330, 4, 1, 26);
        let mut sub = vec![1, 0];
        sub.extend_from_slice(&273u16.to_le_bytes());
        sub.extend_from_slice(&4u16.to_le_bytes());
        sub.extend_from_slice(&0x1000_0000u32.to_le_bytes());
        sub.extend_from_slice(&8u32.to_le_bytes());
        sub.extend_from_slice(&0u32.to_le_bytes());
        file[26..26 + sub.len()].copy_from_slice(&sub);
        assert!(check_ifd_value_counts(&file).is_err());
    }
}
