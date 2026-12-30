//! Whole files compressed with gzip, such as `.fits.gz` and `.nii.gz`.

use std::io::Read;

use super::compression::inflate_checked;
use crate::DecodeError;

/// Largest file [`gunzip`] writes out.
pub(crate) const LIMIT: usize = 1 << 30;

/// Whether the bytes start with the gzip signature.
pub(crate) fn is_gzip(data: &[u8]) -> bool {
    data.starts_with(&[0x1f, 0x8b])
}

/// The file inside a gzip stream, which may consist of several members, as
/// bgzip and appending tools write it.
pub(crate) fn gunzip(data: &[u8]) -> Result<Vec<u8>, DecodeError> {
    gunzip_up_to(data, LIMIT)
}

fn gunzip_up_to(data: &[u8], limit: usize) -> Result<Vec<u8>, DecodeError> {
    if let Some(out) = gunzip_single(data, 0, limit) {
        return Ok(out);
    }
    let mut out = Vec::new();
    read_members(data, limit + 1, &mut out).map_err(|e| {
        DecodeError::new(format!("The gzip compression is damaged or cut short: {e}"))
    })?;
    if out.len() > limit {
        return Err(DecodeError::new(
            "The gzip-compressed file holds more than 1 GiB; decompress it to open it",
        ));
    }
    Ok(out)
}

/// [`gunzip`] for a format whose reader shows what a cut file still holds: the
/// first bytes of a damaged stream count when there are at least `useful`.
pub(crate) fn gunzip_or_start(data: &[u8], useful: usize) -> Result<Vec<u8>, DecodeError> {
    gunzip(data).or_else(|error| {
        let mut out = Vec::new();
        match read_members(data, LIMIT, &mut out) {
            Err(_) if out.len() >= useful => Ok(out),
            _ => Err(error),
        }
    })
}

/// The usual case, a file of exactly one member whose stored length and
/// checksum both match, through the faster decoder. `None` for anything else.
pub(crate) fn gunzip_single(source: &[u8], needed: usize, limit: usize) -> Option<Vec<u8>> {
    // The decoder has read the member's header; what is left is the stream.
    let reader = flate2::bufread::GzDecoder::new(source);
    reader.header()?;
    let body = reader.into_inner();
    let (stream, trailer) = body.split_at_checked(body.len().checked_sub(8)?)?;
    let size = u32::from_le_bytes(trailer[4..].try_into().ok()?) as usize;
    if size < needed || size > limit {
        return None;
    }
    let crc = u32::from_le_bytes(trailer[..4].try_into().ok()?);
    inflate_checked(stream, size, crc)
}

/// Append up to `limit` bytes of the gzip members in `source` to `out`.
pub(crate) fn read_members(
    mut source: &[u8],
    limit: usize,
    out: &mut Vec<u8>,
) -> std::io::Result<()> {
    while source.starts_with(&[0x1f, 0x8b]) && out.len() < limit {
        let mut member = flate2::bufread::GzDecoder::new(source).take((limit - out.len()) as u64);
        member.read_to_end(out)?;
        source = member.into_inner().into_inner();
        let padding = source.iter().take_while(|&&b| b == 0).count();
        source = &source[padding..];
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn member(bytes: &[u8]) -> Vec<u8> {
        let mut encoder = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
        encoder.write_all(bytes).unwrap();
        encoder.finish().unwrap()
    }

    #[test]
    fn every_member_is_read_and_damage_is_reported() {
        let plain: Vec<u8> = (0..5000u32).flat_map(u32::to_le_bytes).collect();
        let mut split = member(&plain[..777]);
        split.extend(member(&plain[777..]));
        for packed in [member(&plain), split] {
            assert_eq!(gunzip(&packed).unwrap(), plain);
            assert!(gunzip(&packed[..packed.len() - 20]).is_err());
        }
    }

    #[test]
    fn a_small_file_cannot_fill_the_memory() {
        let packed = member(&vec![0u8; 1 << 20]);
        assert_eq!(gunzip_up_to(&packed, 1 << 20).unwrap().len(), 1 << 20);
        let error = gunzip_up_to(&packed, (1 << 20) - 1).unwrap_err();
        assert!(error.to_string().contains("1 GiB"));
    }
}
