use crate::formats::metadata::push_generic_attr_row;
use crate::formats::partial::Rows;
use crate::DecodeError;
use crate::HdrResult;

/// Turn Radiance HDR header lines into generic {name, value} tags: `KEY=VALUE`
/// lines split on the first `=`, `#`-prefixed lines become "Comment" rows,
/// anything else (e.g. the resolution line) is kept verbatim under "Header".
fn hdr_header_lines_to_json(lines: &[String]) -> String {
    let mut out = Vec::new();
    for line in lines {
        let (name, value) = if let Some(rest) = line.strip_prefix('#') {
            ("Comment", rest.trim())
        } else if let Some(eq_pos) = line.find('=') {
            (&line[..eq_pos], &line[eq_pos + 1..])
        } else {
            ("Header", line.as_str())
        };
        push_generic_attr_row(&mut out, "HDR", name, value.to_string());
    }
    format!("[{}]", out.join(","))
}

/// How scanlines map onto the image. The standard `-Y h +X w` stores rows
/// top to bottom, each left to right; the other seven resolution lines flip
/// either direction or make the scanlines columns.
#[derive(Clone, Copy, PartialEq, Debug)]
struct Orientation {
    /// Scanlines run along X (each scanline is a column).
    columns: bool,
    /// Scanline `s` sits at `count - 1 - s` along its axis.
    major_reversed: bool,
    /// Sample `p` within a scanline sits at `len - 1 - p`.
    minor_reversed: bool,
}

const STANDARD_ORIENTATION: Orientation = Orientation {
    columns: false,
    major_reversed: false,
    minor_reversed: false,
};

/// The parsed Radiance header and where its first scanline starts.
struct HdrHeader {
    width: usize,
    height: usize,
    /// Number of scanlines and samples per scanline, in file order.
    scanlines: usize,
    scanline_len: usize,
    orientation: Orientation,
    /// `FORMAT=32-bit_rle_xyze`: CIE XYZ rather than RGB primaries.
    xyz: bool,
    exposure: f32,
    gamma: f32,
    header_lines: Vec<String>,
    data_offset: usize,
}

/// A Radiance resolution line: `<sign><axis> n <sign><axis> m`, the two axes
/// different. Returns (width, height, scanlines, scanline length, orientation).
fn parse_resolution(line: &str) -> Option<(usize, usize, usize, usize, Orientation)> {
    let parts: Vec<&str> = line.split_whitespace().collect();
    let axis = |token: &str| match token {
        "-Y" | "+Y" | "-X" | "+X" => Some((token.as_bytes()[1] == b'X', token.as_bytes()[0])),
        _ => None,
    };
    if parts.len() != 4 {
        return None;
    }
    let (major_x, major_sign) = axis(parts[0])?;
    let (minor_x, minor_sign) = axis(parts[2])?;
    if major_x == minor_x {
        return None;
    }
    let scanlines = parts[1].parse::<usize>().ok()?;
    let scanline_len = parts[3].parse::<usize>().ok()?;
    // Y counts down the image for `-Y`, X counts right for `+X`.
    let reversed = |is_x: bool, sign: u8| (is_x && sign == b'-') || (!is_x && sign == b'+');
    let orientation = Orientation {
        columns: major_x,
        major_reversed: reversed(major_x, major_sign),
        minor_reversed: reversed(minor_x, minor_sign),
    };
    let (width, height) = if major_x {
        (scanlines, scanline_len)
    } else {
        (scanline_len, scanlines)
    };
    Some((width, height, scanlines, scanline_len, orientation))
}

/// A header longer than this is some other file.
const MAX_HEADER_BYTES: usize = 1 << 20;

/// Other programs name the header of a raw image `.hdr` too. What the file is
/// instead, when it is one of those.
fn foreign_header(data: &[u8]) -> Option<&'static str> {
    if data.starts_with(b"ENVI") {
        return Some("This is an ENVI header: a text description of a separate raw image file, not a Radiance HDR image");
    }
    if matches!(
        data.get(..4),
        Some([0x5c, 1, 0, 0] | [0, 0, 1, 0x5c] | [0x1c, 2, 0, 0] | [0, 0, 2, 0x1c])
    ) {
        return Some("This is the header of a NIfTI or Analyze pair, not a Radiance HDR image. Its pixels are in the .img file beside it; converted to a single .nii file it can be opened");
    }
    let start = data[..data.len().min(4096)].to_ascii_uppercase();
    let has_key = |key: &[u8]| {
        start
            .split(|&b| b == b'\n')
            .any(|line| line.trim_ascii_start().starts_with(key))
    };
    (has_key(b"NROWS") && has_key(b"NCOLS")).then_some("This is an ESRI raster header: a text description of a separate .bil, .bip, .bsq or .flt file, not a Radiance HDR image")
}

fn parse_header(data: &[u8]) -> Result<HdrHeader, DecodeError> {
    let mut offset = 0usize;
    let mut width = 0usize;
    let mut height = 0usize;
    let mut scanlines = 0usize;
    let mut scanline_len = 0usize;
    let mut orientation = STANDARD_ORIENTATION;
    let mut xyz = false;
    let mut exposure = 1.0f32;
    let mut gamma = 1.0f32;
    let mut rle = false;
    let mut unknown_format = false;
    // Every non-empty header line (comments, SOFTWARE=, VIEW=, custom fields,
    // and the recognized ones below), kept generically for the Metadata panel.
    let mut header_lines: Vec<String> = Vec::new();

    while offset < MAX_HEADER_BYTES {
        let line_start = offset;
        while offset < data.len() && data[offset] != b'\n' {
            offset += 1;
        }
        if offset >= data.len() {
            return Err(DecodeError::new(
                foreign_header(data).unwrap_or("HDR header ended before resolution line"),
            ));
        }
        let line_bytes = &data[line_start..offset];
        offset += 1;
        // Header text is ASCII by convention, but comments and SOFTWARE=
        // lines from older tools may hold Latin-1; they say nothing about
        // the pixels, so read them lossily rather than refuse the file.
        let line = String::from_utf8_lossy(line_bytes);
        let line = line.trim_end();
        if !line.is_empty() {
            header_lines.push(line.trim_start().to_string());
        }
        // An indented line repeats the header of a picture this one was made
        // from, and says nothing about this one.
        if let Some(format) = line.strip_prefix("FORMAT=") {
            match format.trim() {
                "32-bit_rle_rgbe" => rle = true,
                "32-bit_rle_xyze" => (rle, xyz) = (true, true),
                _ => unknown_format = true,
            }
        } else if let Some(value) = line.strip_prefix("EXPOSURE=") {
            // Each tool that scales the pixels appends its own EXPOSURE
            // line; the file's total is their product.
            exposure *= value.trim().parse::<f32>().unwrap_or(1.0);
        } else if let Some(value) = line.strip_prefix("GAMMA=") {
            gamma = value.trim().parse::<f32>().unwrap_or(1.0);
        } else if let Some(resolution) = parse_resolution(line) {
            (width, height, scanlines, scanline_len, orientation) = resolution;
            break;
        }
    }

    if width == 0 || height == 0 {
        return Err(DecodeError::new(
            foreign_header(data).unwrap_or("HDR resolution line not found"),
        ));
    }
    // Radiance treats a header without a FORMAT line as RGBE, and some
    // writers leave it out.
    if !rle && !unknown_format {
        rle = true;
    }
    if !rle {
        return Err(DecodeError::new(
            "Only FORMAT=32-bit_rle_rgbe and 32-bit_rle_xyze HDR files are supported",
        ));
    }
    Ok(HdrHeader {
        width,
        height,
        scanlines,
        scanline_len,
        orientation,
        xyz,
        exposure,
        gamma,
        header_lines,
        data_offset: offset,
    })
}

/// RGBE exponent byte to its linear scale, `2^(e - 128) / 256`: a mantissa
/// is a fraction of 256, as in Radiance's own `colr_color` (less its half-step
/// rounding), stb_image, OpenCV, OpenImageIO and imageio. three.js divides
/// by 255, which reads every value 0.4% high.
pub(crate) fn exponent_scales() -> [f32; 256] {
    let mut scales = [0f32; 256];
    for (e, scale) in scales.iter_mut().enumerate().skip(1) {
        *scale = 2f32.powi(e as i32 - 136);
    }
    scales
}

/// Decode one new-style RLE scanline starting at `*offset` into `scanline`
/// (four planes of `width` bytes: R, G, B, E), advancing `*offset` past it.
/// With `scanline` empty the runs are only walked, which is how the parallel
/// plan finds where each scanline starts.
fn decode_scanline(
    data: &[u8],
    offset: &mut usize,
    width: usize,
    scanline: &mut [u8],
) -> Result<(), DecodeError> {
    if *offset + 4 > data.len() {
        return Err(DecodeError::new("Unexpected EOF in HDR scanline header"));
    }
    let b0 = data[*offset];
    let b1 = data[*offset + 1];
    let b2 = data[*offset + 2];
    let b3 = data[*offset + 3];
    // Scanlines narrower than 8 or wider than 0x7fff pixels cannot be
    // new-style RLE, and a scanline without its marker is stored flat.
    if !(8..=0x7fff).contains(&width) || b0 != 2 || b1 != 2 || (b2 & 0x80) != 0 {
        return decode_old_scanline(data, offset, width, scanline);
    }
    *offset += 4;
    let scanline_width = ((b2 as usize) << 8) | b3 as usize;
    if scanline_width != width {
        return Err(DecodeError::new("HDR scanline width mismatch"));
    }
    let write = !scanline.is_empty();
    for channel in 0..4 {
        let mut ptr = channel * width;
        let end = ptr + width;
        while ptr < end {
            if *offset + 2 > data.len() {
                return Err(DecodeError::new("Unexpected EOF in HDR RLE data"));
            }
            let count_byte = data[*offset];
            let value = data[*offset + 1];
            *offset += 2;
            if count_byte > 128 {
                let count = (count_byte - 128) as usize;
                if count == 0 || ptr + count > end {
                    return Err(DecodeError::new("Bad HDR RLE run"));
                }
                if write {
                    scanline[ptr..ptr + count].fill(value);
                }
                ptr += count;
            } else {
                let count = count_byte as usize;
                if count == 0 || ptr + count > end {
                    return Err(DecodeError::new("Bad HDR RLE literal"));
                }
                if write {
                    scanline[ptr] = value;
                }
                ptr += 1;
                if count > 1 {
                    let remaining = count - 1;
                    if *offset + remaining > data.len() {
                        return Err(DecodeError::new("Unexpected EOF in HDR literal"));
                    }
                    if write {
                        scanline[ptr..ptr + remaining]
                            .copy_from_slice(&data[*offset..*offset + remaining]);
                    }
                    ptr += remaining;
                    *offset += remaining;
                }
            }
        }
    }
    Ok(())
}

/// Decode one flat (uncompressed) or old-style RLE scanline starting at
/// `*offset` into the same planar layout as `decode_scanline`. Flat pixels are
/// four bytes R, G, B, E; a pixel of `1, 1, 1, n` repeats the previous pixel
/// `n << shift` times, the shift growing by 8 for each consecutive run.
fn decode_old_scanline(
    data: &[u8],
    offset: &mut usize,
    width: usize,
    scanline: &mut [u8],
) -> Result<(), DecodeError> {
    let write = !scanline.is_empty();
    if width > 0
        && *offset + width * 4 <= data.len()
        && !has_old_run(&data[*offset + 4..*offset + width * 4])
    {
        // The common case: the whole scanline is flat (a marker on its
        // first pixel has nothing to repeat and is read as a pixel).
        if write {
            let pixels = &data[*offset..*offset + width * 4];
            let (r, rest) = scanline.split_at_mut(width);
            let (g, rest) = rest.split_at_mut(width);
            let (b, e) = rest.split_at_mut(width);
            for (x, pixel) in pixels.as_chunks::<4>().0.iter().enumerate() {
                r[x] = pixel[0];
                g[x] = pixel[1];
                b[x] = pixel[2];
                e[x] = pixel[3];
            }
        }
        *offset += width * 4;
        return Ok(());
    }
    let mut x = 0usize;
    let mut shift = 0u32;
    while x < width {
        if *offset + 4 > data.len() {
            return Err(DecodeError::new("Unexpected EOF in flat HDR scanline"));
        }
        let pixel = &data[*offset..*offset + 4];
        *offset += 4;
        if x > 0 && pixel[0] == 1 && pixel[1] == 1 && pixel[2] == 1 {
            if shift > 24 {
                return Err(DecodeError::new("Bad old-style HDR run"));
            }
            let count = (pixel[3] as usize) << shift;
            if count > width - x {
                return Err(DecodeError::new("Old-style HDR run overflows the scanline"));
            }
            if write {
                for plane in 0..4 {
                    let value = scanline[plane * width + x - 1];
                    scanline[plane * width + x..plane * width + x + count].fill(value);
                }
            }
            x += count;
            shift += 8;
        } else {
            if write {
                for plane in 0..4 {
                    scanline[plane * width + x] = pixel[plane];
                }
            }
            x += 1;
            shift = 0;
        }
    }
    Ok(())
}

/// Whether any pixel of a flat scanline is an old-style run marker.
fn has_old_run(pixels: &[u8]) -> bool {
    pixels
        .as_chunks::<4>()
        .0
        .iter()
        .any(|p| p[0] == 1 && p[1] == 1 && p[2] == 1)
}

/// One decoded scanline to RGB floats.
fn convert_row(scanline: &[u8], width: usize, scales: &[f32; 256], out: &mut [f32]) {
    for x in 0..width {
        let e = scanline[x + width * 3] as usize;
        let at = x * 3;
        if e == 0 {
            out[at] = 0.0;
            out[at + 1] = 0.0;
            out[at + 2] = 0.0;
        } else {
            let scale = scales[e];
            out[at] = f32::from(scanline[x]) * scale;
            out[at + 1] = f32::from(scanline[x + width]) * scale;
            out[at + 2] = f32::from(scanline[x + width * 2]) * scale;
        }
    }
}

/// A row always contains at least one four-byte pixel or an RLE marker.
/// Reject impossible shapes before allocating a scanline, plan or image.
fn checked_pixels(width: usize, rows: usize, bytes: usize) -> Result<usize, DecodeError> {
    if width == 0 || rows == 0 || rows > bytes / 4 {
        return Err(DecodeError::new("Invalid or truncated HDR scanlines"));
    }
    width
        .checked_mul(rows)
        .filter(|&n| n <= isize::MAX as usize / 4)
        .ok_or_else(|| DecodeError::new("HDR dimensions overflow"))
}

/// Run-length scanlines can be tiny, so the file length alone cannot bound
/// the raster a header claims; a corrupt width then reserved up to gigabytes
/// that WebAssembly memory never gives back. When the output would be much
/// larger than the bytes behind it, walk the runs first (no pixels written,
/// a few bytes per run) so a file that does not hold its scanlines is an
/// error before anything is allocated. Ordinary files skip the walk.
fn ensure_scanlines_present(
    data: &[u8],
    offset: usize,
    width: usize,
    rows: usize,
    output_bytes: usize,
) -> Result<(), DecodeError> {
    let available = data.len().saturating_sub(offset);
    if output_bytes / WALK_ABOVE_RATIO <= available {
        return Ok(());
    }
    let mut cursor = offset;
    for _ in 0..rows {
        decode_scanline(data, &mut cursor, width, &mut [])?;
    }
    Ok(())
}

/// See `ensure_scanlines_present`.
const WALK_ABOVE_RATIO: usize = 16;

/// The scanlines a whole-file decode is to expect: all of them, or for a file
/// much smaller than its output the ones a walk over the runs finds.
fn count_scanlines(data: &[u8], header: &HdrHeader) -> Result<Rows, DecodeError> {
    let (width, total) = (header.scanline_len, header.scanlines);
    let row_bytes = width
        .checked_mul(12)
        .filter(|n| {
            n.checked_mul(total)
                .is_some_and(|n| isize::try_from(n).is_ok())
        })
        .ok_or_else(|| DecodeError::new("HDR dimensions overflow"))?;
    let mut present = total;
    if row_bytes * total / WALK_ABOVE_RATIO > data.len() - header.data_offset {
        let mut cursor = header.data_offset;
        present = 0;
        while present < total {
            if let Err(error) = decode_scanline(data, &mut cursor, width, &mut []) {
                if present == 0 {
                    return Err(error);
                }
                break;
            }
            present += 1;
        }
    }
    Rows::checked(present, total, row_bytes, "HDR")
}

fn float_samples(pixels: usize) -> Result<usize, DecodeError> {
    if pixels > isize::MAX as usize / 12 {
        return Err(DecodeError::new("HDR RGB output too large"));
    }
    Ok(pixels * 3)
}

/// CIE XYZ to Radiance's standard RGB primaries (equal-energy white), the
/// matrix `ra_xyze -r` applies; Radiance's `color.c` derives the same one.
const XYZ_TO_RGB: [[f32; 3]; 3] = [
    [2.565_312_8, -1.166_849_6, -0.398_463_23],
    [-1.022_108_2, 1.978_286_6, 0.043_821_556],
    [0.074_724_376, -0.251_939_57, 1.177_215_2],
];

fn xyz_to_rgb(row: &mut [f32]) {
    for pixel in row.as_chunks_mut::<3>().0 {
        let [x, y, z] = *pixel;
        for (out, m) in pixel.iter_mut().zip(XYZ_TO_RGB) {
            *out = m[0] * x + m[1] * y + m[2] * z;
        }
    }
}

pub(crate) fn decode_hdr_impl(data: &[u8]) -> Result<HdrResult, DecodeError> {
    let start_time = crate::time::now_ms();
    let header = parse_header(data)?;
    let header_time = crate::time::now_ms() - start_time;
    let (width, height) = (header.width, header.height);
    let (scanlines, scanline_len) = (header.scanlines, header.scanline_len);
    let orientation = header.orientation;
    let mut offset = header.data_offset;

    let mut rows = count_scanlines(data, &header)?;
    let samples = width * height * 3;
    let mut scanline = vec![0u8; scanline_len * 4];
    // parse-hdr's historical fourth channel was always constant alpha=1.
    // Omitting it saves 100 MiB for a 5120² image at every later handoff.
    let mut output = vec![0f32; samples];
    let standard = orientation == STANDARD_ORIENTATION;
    let mut line = if standard {
        Vec::new()
    } else {
        vec![0f32; scanline_len * 3]
    };
    let scales = exponent_scales();
    let mut rle_time = 0.0;
    let mut convert_time = 0.0;

    for s in 0..scanlines {
        let rle_start = crate::time::now_ms();
        // Scanlines carry no index: behind a damaged one nothing can be found.
        if s < rows.present {
            if let Err(error) = decode_scanline(data, &mut offset, scanline_len, &mut scanline) {
                if s == 0 {
                    return Err(error);
                }
                rows.present = s;
            }
        }
        let missing = s >= rows.present;
        rle_time += crate::time::now_ms() - rle_start;

        let convert_start = crate::time::now_ms();
        if standard {
            let row = &mut output[s * width * 3..(s + 1) * width * 3];
            if missing {
                row.fill(f32::NAN);
            } else {
                convert_row(&scanline, width, &scales, row);
                if header.xyz {
                    xyz_to_rgb(row);
                }
            }
        } else {
            if missing {
                line.fill(f32::NAN);
            } else {
                convert_row(&scanline, scanline_len, &scales, &mut line);
                if header.xyz {
                    xyz_to_rgb(&mut line);
                }
            }
            let major = if orientation.major_reversed {
                scanlines - 1 - s
            } else {
                s
            };
            for p in 0..scanline_len {
                let minor = if orientation.minor_reversed {
                    scanline_len - 1 - p
                } else {
                    p
                };
                let (x, y) = if orientation.columns {
                    (major, minor)
                } else {
                    (minor, major)
                };
                let at = (y * width + x) * 3;
                output[at..at + 3].copy_from_slice(&line[p * 3..p * 3 + 3]);
            }
        }
        convert_time += crate::time::now_ms() - convert_start;
    }

    Ok(HdrResult {
        channels: 3,
        data_f32: output,
        metadata_f64: vec![
            width as f64,
            height as f64,
            f64::from(header.exposure),
            f64::from(header.gamma),
            header_time,
            rle_time,
            convert_time,
            crate::time::now_ms() - start_time,
            rows.present as f64,
            rows.total as f64,
        ],
        all_tags_json: hdr_header_lines_to_json(&header.header_lines),
    })
}

/// Where every scanline of an HDR file starts, so ranges of scanlines can be
/// decoded in parallel: Radiance RLE scanlines are independent, but carry no
/// index, so the runs are walked once without writing any pixels.
pub struct HdrScanlinePlan {
    pub width: u32,
    pub height: u32,
    pub exposure: f32,
    pub gamma: f32,
    pub all_tags_json: String,
    /// `height + 1` byte offsets: scanline `y` spans `offsets[y]..offsets[y + 1]`.
    pub offsets: Vec<u64>,
}

pub(crate) fn hdr_scanline_plan(data: &[u8]) -> Result<HdrScanlinePlan, DecodeError> {
    let header = parse_header(data)?;
    // Scanline ranges map straight onto image rows only in the standard
    // orientation, and the packed GPU path displays RGBE as RGB; anything
    // else is decoded whole.
    if header.orientation != STANDARD_ORIENTATION || header.xyz {
        return Err(DecodeError::new(
            "HDR orientation or XYZ primaries need a whole-file decode",
        ));
    }
    checked_pixels(header.width, header.height, data.len() - header.data_offset)?;
    let mut offsets = Vec::new();
    let mut offset = header.data_offset;
    for _ in 0..header.height {
        offsets.push(offset as u64);
        decode_scanline(data, &mut offset, header.width, &mut [])?;
    }
    offsets.push(offset as u64);
    Ok(HdrScanlinePlan {
        width: u32::try_from(header.width).map_err(|_| DecodeError::new("HDR too wide"))?,
        height: u32::try_from(header.height).map_err(|_| DecodeError::new("HDR too tall"))?,
        exposure: header.exposure,
        gamma: header.gamma,
        all_tags_json: hdr_header_lines_to_json(&header.header_lines),
        offsets,
    })
}

/// Decode `rows` consecutive scanlines from `blob` (exactly their bytes, as
/// the plan delimits them) to RGB f32, with the same code as the whole-file
/// decode.
pub(crate) fn decode_hdr_rows(
    blob: &[u8],
    width: usize,
    rows: usize,
) -> Result<Vec<f32>, DecodeError> {
    let samples = float_samples(checked_pixels(width, rows, blob.len())?)?;
    ensure_scanlines_present(blob, 0, width, rows, samples * 4)?;
    let mut scanline = vec![0u8; width * 4];
    let scales = exponent_scales();
    let mut out = vec![0f32; samples];
    let mut offset = 0usize;
    for row in out.chunks_exact_mut(width * 3) {
        decode_scanline(blob, &mut offset, width, &mut scanline)?;
        convert_row(&scanline, width, &scales, row);
    }
    Ok(out)
}

/// Lossless packed Radiance pixels with the extrema of their decoded RGB samples.
pub struct HdrRgbeRows {
    pub data: Vec<u8>,
    pub min: f32,
    pub max: f32,
}

/// Retain the lossless RGBE source for GPU display. Like the float path,
/// this accepts flat, old-style and per-channel RLE scanlines.
pub(crate) fn decode_hdr_rgbe_rows(
    blob: &[u8],
    width: usize,
    rows: usize,
) -> Result<HdrRgbeRows, DecodeError> {
    let count = checked_pixels(width, rows, blob.len())?;
    ensure_scanlines_present(blob, 0, width, rows, count * 4)?;
    let mut scanline = vec![0u8; width * 4];
    let mut out = vec![0u8; count * 4];
    let scales = exponent_scales();
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    let mut offset = 0;
    for row in out.chunks_exact_mut(width * 4) {
        decode_scanline(blob, &mut offset, width, &mut scanline)?;
        let (r, rest) = scanline.split_at(width);
        let (g, rest) = rest.split_at(width);
        let (b, e) = rest.split_at(width);
        for (x, pixel) in row.as_chunks_mut::<4>().0.iter_mut().enumerate() {
            *pixel = [r[x], g[x], b[x], e[x]];
            // All components share one non-negative scale, including black.
            // Compare the byte mantissas first to save a float multiply.
            let scale = scales[e[x] as usize];
            let low = f32::from(r[x].min(g[x]).min(b[x])) * scale;
            let high = f32::from(r[x].max(g[x]).max(b[x])) * scale;
            if low < min {
                min = low;
            }
            if high > max {
                max = high;
            }
        }
    }
    Ok(HdrRgbeRows {
        data: out,
        min,
        max,
    })
}

pub(crate) fn expand_hdr_rgbe(bytes: &[u8]) -> Result<Vec<f32>, DecodeError> {
    let (pixels, tail) = bytes.as_chunks::<4>();
    if !tail.is_empty() {
        return Err(DecodeError::new("Partial HDR RGBE pixel"));
    }
    let scales = exponent_scales();
    let mut out = Vec::with_capacity(float_samples(pixels.len())?);
    for &[r, g, b, e] in pixels {
        let scale = scales[e as usize];
        out.extend_from_slice(&[
            f32::from(r) * scale,
            f32::from(g) * scale,
            f32::from(b) * scale,
        ]);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn header(width: usize, height: usize) -> Vec<u8> {
        format!("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {height} +X {width}\n").into_bytes()
    }

    fn pixels(width: usize, height: usize) -> Vec<[u8; 4]> {
        (0..width * height)
            .map(|i| {
                [
                    (i * 7 % 251) as u8,
                    (i * 13 % 239) as u8,
                    (i % 200) as u8 + 3,
                    120 + (i % 16) as u8,
                ]
            })
            .collect()
    }

    /// New-style RLE with every channel stored as literals of at most 128.
    fn rle_file(width: usize, height: usize, px: &[[u8; 4]]) -> Vec<u8> {
        let mut out = header(width, height);
        for row in px.chunks_exact(width) {
            out.extend_from_slice(&[2, 2, (width >> 8) as u8, width as u8]);
            for channel in 0..4 {
                let values: Vec<u8> = row.iter().map(|p| p[channel]).collect();
                for chunk in values.chunks(128) {
                    out.push(chunk.len() as u8);
                    out.extend_from_slice(chunk);
                }
            }
        }
        out
    }

    fn flat_file(width: usize, height: usize, px: &[[u8; 4]]) -> Vec<u8> {
        let mut out = header(width, height);
        for p in px {
            out.extend_from_slice(p);
        }
        out
    }

    #[test]
    fn packed_hdr_retains_all_exponents_and_split_boundaries() {
        let (width, height) = (257, 17);
        let mut px = pixels(width, height);
        for (e, p) in px.iter_mut().enumerate() {
            p[3] = (e % 256) as u8;
        }
        for file in [flat_file(width, height, &px), rle_file(width, height, &px)] {
            let expected = decode_hdr_impl(&file).unwrap().data_f32;
            let plan = hdr_scanline_plan(&file).unwrap();
            for parts in [1, 2, 4, 8] {
                let mut packed = Vec::new();
                for i in 0..parts {
                    let start = i * height / parts;
                    let end = (i + 1) * height / parts;
                    let blob = &file[plan.offsets[start] as usize..plan.offsets[end] as usize];
                    let rows = decode_hdr_rgbe_rows(blob, width, end - start).unwrap();
                    let rgb = &expected[start * width * 3..end * width * 3];
                    assert_eq!(rows.min, rgb.iter().copied().fold(f32::INFINITY, f32::min));
                    assert_eq!(
                        rows.max,
                        rgb.iter().copied().fold(f32::NEG_INFINITY, f32::max)
                    );
                    packed.extend(rows.data);
                }
                assert_eq!(packed, px.as_flattened());
                assert_eq!(expand_hdr_rgbe(&packed).unwrap(), expected);
            }
        }
    }

    /// A single-colour image in per-channel runs: about 190 times smaller
    /// than its float output, so the decoder walks it before allocating.
    fn solid_rle_file(width: usize, height: usize, pixel: [u8; 4]) -> Vec<u8> {
        let mut out = header(width, height);
        for _ in 0..height {
            out.extend_from_slice(&[2, 2, (width >> 8) as u8, width as u8]);
            for value in pixel {
                let mut left = width;
                while left > 0 {
                    let run = left.min(127);
                    out.extend_from_slice(&[128 + run as u8, value]);
                    left -= run;
                }
            }
        }
        out
    }

    #[test]
    fn compressed_scanlines_are_checked_before_the_raster_is_allocated() {
        let (width, height) = (1000, 40);
        let file = solid_rle_file(width, height, [64, 128, 32, 129]);
        let decoded = decode_hdr_impl(&file).unwrap().data_f32;
        assert_eq!(decoded.len(), width * height * 3);
        // Exponent 129 scales each mantissa by 2 / 256.
        let expected = [64.0f32, 128.0, 32.0].map(|m| m * 2.0 / 256.0);
        assert!(decoded.as_chunks::<3>().0.iter().all(|p| *p == expected));
        // The same bytes under a header claiming far more rows, or a width the
        // scanlines do not have: errors, from walking the runs.
        let body = &file[header(width, height).len()..];
        for (w, h) in [(width, height * 4096), (65536, height)] {
            let mut corrupt = header(w, h);
            corrupt.extend_from_slice(body);
            assert!(decode_hdr_impl(&corrupt).is_err(), "{w}x{h}");
            assert!(decode_hdr_rows(body, w, h).is_err(), "{w}x{h} rows");
            assert!(decode_hdr_rgbe_rows(body, w, h).is_err(), "{w}x{h} rgbe");
        }
    }

    #[test]
    fn every_orientation_maps_to_top_down_rows() {
        // Pixel values 1..=6 laid out as the image should look:
        // 1 2 3
        // 4 5 6
        let image = [[1u8, 2, 3], [4, 5, 6]];
        let cases: [(&str, Vec<(usize, usize)>); 8] = [
            (
                "-Y 2 +X 3",
                vec![(0, 0), (1, 0), (2, 0), (0, 1), (1, 1), (2, 1)],
            ),
            (
                "+Y 2 +X 3",
                vec![(0, 1), (1, 1), (2, 1), (0, 0), (1, 0), (2, 0)],
            ),
            (
                "-Y 2 -X 3",
                vec![(2, 0), (1, 0), (0, 0), (2, 1), (1, 1), (0, 1)],
            ),
            (
                "+Y 2 -X 3",
                vec![(2, 1), (1, 1), (0, 1), (2, 0), (1, 0), (0, 0)],
            ),
            (
                "+X 3 -Y 2",
                vec![(0, 0), (0, 1), (1, 0), (1, 1), (2, 0), (2, 1)],
            ),
            (
                "+X 3 +Y 2",
                vec![(0, 1), (0, 0), (1, 1), (1, 0), (2, 1), (2, 0)],
            ),
            (
                "-X 3 -Y 2",
                vec![(2, 0), (2, 1), (1, 0), (1, 1), (0, 0), (0, 1)],
            ),
            (
                "-X 3 +Y 2",
                vec![(2, 1), (2, 0), (1, 1), (1, 0), (0, 1), (0, 0)],
            ),
        ];
        for (line, order) in cases {
            let mut data = format!("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n{line}\n").into_bytes();
            for (x, y) in order {
                // Red carries the position; green and blue stay zero.
                data.extend_from_slice(&[image[y][x], 0, 0, 136]);
            }
            let decoded = decode_hdr_impl(&data).unwrap();
            assert_eq!(&decoded.metadata_f64[..2], &[3.0, 2.0], "{line}");
            let red: Vec<f32> = decoded.data_f32.iter().step_by(3).copied().collect();
            let scale = exponent_scales()[136];
            let expected: Vec<f32> = (1..=6).map(|v| v as f32 * scale).collect();
            assert_eq!(red, expected, "{line}");
            assert!(hdr_scanline_plan(&data).is_err() || line == "-Y 2 +X 3");
        }
    }

    #[test]
    fn header_comments_need_not_be_utf8_and_exposures_multiply() {
        let mut data =
            b"#?RADIANCE\n# Caf\xe9 render\nEXPOSURE=2\nEXPOSURE= 1.5\n\n-Y 1 +X 1\n".to_vec();
        data.extend_from_slice(&[128, 64, 32, 129]);
        let result = decode_hdr_impl(&data).unwrap();
        assert_eq!(result.data_f32, vec![1.0, 0.5, 0.25]);
        assert_eq!(result.metadata_f64[2], 3.0);
    }

    #[test]
    fn a_missing_format_line_means_rgbe_and_an_unknown_one_is_refused() {
        let mut bare = b"#?RADIANCE\n\n-Y 1 +X 1\n".to_vec();
        bare.extend_from_slice(&[128, 64, 32, 129]);
        let decoded = decode_hdr_impl(&bare).unwrap();
        assert_eq!(decoded.data_f32, vec![1.0, 0.5, 0.25]);
        let mut other = b"#?RADIANCE\nFORMAT=48-bit_rgb\n\n-Y 1 +X 1\n".to_vec();
        other.extend_from_slice(&[128, 64, 32, 129]);
        assert!(decode_hdr_impl(&other).is_err());
    }

    #[test]
    fn xyze_pixels_convert_to_radiance_rgb() {
        // The RGB white (1, 1, 1) in XYZ is (1, 1, 1) for an equal-energy white.
        let mut data = b"#?RADIANCE\nFORMAT=32-bit_rle_xyze\n\n-Y 1 +X 1\n".to_vec();
        data.extend_from_slice(&[128, 128, 128, 129]);
        let decoded = decode_hdr_impl(&data).unwrap();
        let v = exponent_scales()[129] * 128.0;
        for channel in decoded.data_f32 {
            assert!((channel - v).abs() < 1e-5 * v, "{channel} vs {v}");
        }
    }

    #[test]
    fn invalid_hdr_dimensions_are_rejected_before_allocation() {
        for (width, height) in [(0, 1), (1, 0), (usize::MAX, 1), (1, usize::MAX)] {
            let file = flat_file(width, height, &[[1, 2, 3, 4]]);
            assert!(hdr_scanline_plan(&file).is_err());
            assert!(decode_hdr_impl(&file).is_err());
            assert!(decode_hdr_rows(&[0; 4], width, height).is_err());
            assert!(decode_hdr_rgbe_rows(&[0; 4], width, height).is_err());
        }
        assert!(expand_hdr_rgbe(&[1, 2, 3]).is_err());
    }

    #[test]
    fn flat_scanlines_decode_like_rle_ones() {
        for (width, height) in [(37, 5), (4, 3)] {
            let px = pixels(width, height);
            let flat = decode_hdr_impl(&flat_file(width, height, &px)).unwrap();
            if width >= 8 {
                let rle = decode_hdr_impl(&rle_file(width, height, &px)).unwrap();
                assert_eq!(flat.data_f32, rle.data_f32);
            }
            let (r, g, b, e) = (px[1][0], px[1][1], px[1][2], px[1][3]);
            let scale = 2f32.powi(i32::from(e) - 128) / 256.0;
            assert_eq!(
                &flat.data_f32[3..6],
                &[
                    f32::from(r) * scale,
                    f32::from(g) * scale,
                    f32::from(b) * scale
                ]
            );
        }
    }

    #[test]
    fn flat_files_plan_fixed_scanline_offsets() {
        let (width, height) = (37, 5);
        let file = flat_file(width, height, &pixels(width, height));
        let plan = hdr_scanline_plan(&file).unwrap();
        let start = header(width, height).len() as u64;
        let expected: Vec<u64> = (0..=height as u64)
            .map(|y| start + y * width as u64 * 4)
            .collect();
        assert_eq!(plan.offsets, expected);
        let blob = &file[plan.offsets[2] as usize..plan.offsets[4] as usize];
        let rows = decode_hdr_rows(blob, width, 2).unwrap();
        assert_eq!(
            rows,
            decode_hdr_impl(&file).unwrap().data_f32[2 * width * 3..4 * width * 3]
        );
    }

    #[test]
    fn old_style_runs_repeat_the_previous_pixel() {
        // Width 300: pixel, run of 2, run of 1 << 8 (consecutive: shift 8), then
        // a final literal pixel; 1 + 2 + 256 + 1 = 260 < 300, so pad literals.
        let width = 300;
        let mut file = header(width, 1);
        file.extend_from_slice(&[10, 20, 30, 130]);
        file.extend_from_slice(&[1, 1, 1, 2]);
        file.extend_from_slice(&[1, 1, 1, 1]);
        for _ in 0..41 {
            file.extend_from_slice(&[5, 6, 7, 129]);
        }
        let result = decode_hdr_impl(&file).unwrap();
        let first = &result.data_f32[0..3];
        for x in 0..259 {
            assert_eq!(&result.data_f32[x * 3..x * 3 + 3], first, "pixel {x}");
        }
        let scale = 2f32.powi(1) / 256.0;
        assert_eq!(
            &result.data_f32[259 * 3..260 * 3],
            &[5.0 * scale, 6.0 * scale, 7.0 * scale]
        );
        assert_eq!(
            hdr_scanline_plan(&file).unwrap().offsets[1] as usize,
            file.len()
        );
    }

    #[test]
    fn a_cut_file_keeps_its_complete_scanlines() {
        let (width, height) = (40, 6);
        for (file, xyz) in [
            (flat_file(width, height, &pixels(width, height)), false),
            (rle_file(width, height, &pixels(width, height)), true),
        ] {
            let whole = decode_hdr_impl(&file).unwrap();
            assert_eq!(whole.metadata_f64[8..], [6.0, 6.0]);
            let cut = &file[..file.len() - 1];
            assert!(hdr_scanline_plan(cut).is_err(), "the pool leaves it alone");
            let decoded = decode_hdr_impl(cut).unwrap();
            assert_eq!(decoded.metadata_f64[8..], [5.0, 6.0], "{xyz}");
            let (present, missing) = decoded.data_f32.split_at(5 * width * 3);
            assert_eq!(present, &whole.data_f32[..5 * width * 3]);
            assert!(missing.iter().all(|v| v.is_nan()));
            let none = header(width, height).len() + 20;
            assert!(decode_hdr_impl(&file[..none]).is_err());
        }
        // Bottom-up files miss their top.
        let mut up = b"#?RADIANCE\n\n+Y 2 +X 1\n".to_vec();
        up.extend([128, 0, 0, 129, 9]);
        let decoded = decode_hdr_impl(&up).unwrap().data_f32;
        assert!(decoded[..3].iter().all(|v| v.is_nan()));
        assert_eq!(decoded[3..], [1.0, 0.0, 0.0]);
    }

    #[test]
    fn long_padded_and_nested_headers_are_read() {
        let mut data = b"#?RADIANCE\n".to_vec();
        for i in 0..300 {
            data.extend(format!("made by step {i}\n").into_bytes());
        }
        data.extend(b"\tFORMAT=32-bit_rle_xyze\n\tEXPOSURE=4\nEXPOSURE=2\nFORMAT= 32-bit_rle_rgbe\n\n-Y      1 +X      1\n");
        data.extend([10, 20, 30, 136]);
        let decoded = decode_hdr_impl(&data).unwrap();
        assert_eq!(decoded.data_f32, vec![10.0, 20.0, 30.0]);
        assert_eq!(decoded.metadata_f64[2], 2.0);
    }

    #[test]
    fn headers_of_other_formats_are_named() {
        let error = |data: &[u8]| decode_hdr_impl(data).err().unwrap().to_string();
        assert!(error(b"ENVI\nsamples = 3\nlines = 2\n").contains("ENVI"));
        assert!(error(b"BYTEORDER I\nNROWS 2\nNCOLS 3\n").contains("ESRI"));
        assert!(error(&[&[0x5c, 1, 0, 0], [0u8; 344].as_slice()].concat()).contains("NIfTI"));
        assert!(error(b"#?RADIANCE\nnothing\n").contains("resolution line"));
    }
}
