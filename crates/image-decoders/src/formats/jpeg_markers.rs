//! What the marker segments of a JPEG say about its colours.

/// What a JPEG says about the colours of its three components.
#[derive(Default)]
pub(crate) struct ColorMarkers {
    pub jfif: bool,
    /// The transform flag of an Adobe segment.
    pub adobe: Option<u8>,
    /// The components are named 'R', 'G' and 'B'.
    pub rgb_ids: bool,
}

/// Read the marker segments up to the first scan.
pub(crate) fn color_markers(data: &[u8]) -> ColorMarkers {
    let mut at = 2;
    let mut found = ColorMarkers::default();
    while at + 4 <= data.len() {
        if data[at] != 0xff || data[at + 1] == 0xff || data[at + 1] == 0x00 {
            at += 1;
            continue;
        }
        let marker = data[at + 1];
        if (0xd0..=0xd8).contains(&marker) || marker == 0x01 {
            at += 2;
            continue;
        }
        let Some(&[high, low]) = data.get(at + 2..at + 4) else {
            break;
        };
        let length = usize::from(u16::from_be_bytes([high, low]));
        let body = data
            .get(at + 4..(at + 2 + length.max(2)).min(data.len()))
            .unwrap_or(&[]);
        match marker {
            0xe0 if body.starts_with(b"JFIF\0") => found.jfif = true,
            0xee if body.len() >= 12 && body.starts_with(b"Adobe") => {
                found.adobe = Some(body[11]);
            }
            0xc0..=0xc2 if body.len() >= 15 => {
                found.rgb_ids = (body[6], body[9], body[12]) == (b'R', b'G', b'B');
            }
            0xda => break,
            _ => {}
        }
        at += 2 + length.max(2);
    }
    found
}

/// Whether a 3-component JPEG states that it holds YCbCr, rather than leaving
/// it to convention: by an Adobe segment, or by JFIF, which allows no other
/// colours.
#[cfg(feature = "tiff")]
pub(crate) fn states_ycc(data: &[u8]) -> bool {
    let found = color_markers(data);
    found
        .adobe
        .map_or(found.jfif && !found.rgb_ids, |transform| transform == 1)
}

#[cfg(all(test, feature = "tiff"))]
mod tests {
    use super::states_ycc;

    fn jpeg(segments: &[&[u8]], ids: [u8; 3]) -> Vec<u8> {
        let [a, b, c] = ids;
        let mut out = vec![0xff, 0xd8];
        out.extend(segments.concat());
        out.extend([0xff, 0xc0, 0, 17, 8, 0, 8, 0, 8, 3]);
        out.extend([a, 0x22, 0, b, 0x11, 1, c, 0x11, 1]);
        out.extend([0xff, 0xda, 0, 2]);
        out
    }

    #[test]
    fn only_a_jpeg_that_says_so_states_ycc() {
        let jfif: &[u8] = b"\xff\xe0\0\x10JFIF\0\x01\x01\0\0\x01\0\x01\0\0";
        let adobe =
            |transform: u8| [b"\xff\xee\0\x0eAdobe\0\x64\0\0\0\0", &[transform][..]].concat();
        assert!(states_ycc(&jpeg(&[jfif], [1, 2, 3])));
        assert!(states_ycc(&jpeg(&[&adobe(1)], [1, 2, 3])));
        // Nothing stated, or RGB stated.
        assert!(!states_ycc(&jpeg(&[], [1, 2, 3])));
        assert!(!states_ycc(&jpeg(&[jfif], *b"RGB")));
        assert!(!states_ycc(&jpeg(&[&adobe(0)], [1, 2, 3])));
        assert!(!states_ycc(&jpeg(&[jfif, &adobe(0)], [1, 2, 3])));
        for end in 0..40 {
            states_ycc(&jpeg(&[jfif], [1, 2, 3])[..end]);
        }
    }
}
