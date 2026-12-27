//! The vertex and triangle lines of an ASCII PLY export.
//!
//! `engine/src/plyExport.ts` writes the header and calls these a block of
//! vertices at a time, so wasm memory holds one block's text, never the
//! file's. The text matches the TypeScript writer byte for byte: positions go
//! through the same double-precision `applyMatrix4` as three.js, numbers are
//! printed as JavaScript prints them, and `float` properties in at most nine
//! significant digits as `float32Text` does.
use wasm_bindgen::prelude::*;

/// Appends `value` as JavaScript's `String(value)` prints it.
pub(crate) fn push_js_number(out: &mut Vec<u8>, value: f64) {
    // Integers below 2^53 print as themselves; colour levels and indices
    // take this path.
    if value.fract() == 0.0 && value.abs() < 9_007_199_254_740_992.0 {
        if value < 0.0 {
            out.push(b'-');
        }
        push_integer(out, value.abs() as u64);
        return;
    }
    let mut buffer = ryu_js::Buffer::new();
    out.extend_from_slice(buffer.format(value).as_bytes());
}

fn push_integer(out: &mut Vec<u8>, mut value: u64) {
    let mut digits = [0u8; 20];
    let mut at = digits.len();
    loop {
        at -= 1;
        digits[at] = b'0' + (value % 10) as u8;
        value /= 10;
        if value == 0 {
            break;
        }
    }
    out.extend_from_slice(&digits[at..]);
}

/// The shortest round-trip digits of a positive finite `value`, without
/// trailing zeros, and where its decimal point falls among them.
fn shortest_digits(value: f64, digits: &mut [u8; 24]) -> (usize, i32) {
    let mut buffer = ryu_js::Buffer::new();
    let text = buffer.format_finite(value).as_bytes();
    let (mantissa, exponent) = match text.iter().position(|byte| *byte == b'e') {
        Some(at) => {
            let exponent = std::str::from_utf8(&text[at + 1..])
                .ok()
                .and_then(|exponent| exponent.parse::<i32>().ok())
                .unwrap_or(0);
            (&text[..at], exponent)
        }
        None => (text, 0),
    };
    let integer_digits = mantissa
        .iter()
        .position(|byte| *byte == b'.')
        .unwrap_or(mantissa.len());
    let mut count = 0;
    let mut leading_zeros = 0;
    for &byte in mantissa.iter().filter(|byte| **byte != b'.') {
        if count == 0 && byte == b'0' {
            leading_zeros += 1;
            continue;
        }
        digits[count] = byte;
        count += 1;
    }
    while count > 1 && digits[count - 1] == b'0' {
        count -= 1;
    }
    (count, integer_digits as i32 - leading_zeros + exponent)
}

/// Appends `value` as `float32Text` in `plyExport.ts` does: integers and
/// non-finite values as `String(value)`, anything else as
/// `toPrecision(9)` with trailing zeros dropped and `e+` written as `e`.
pub(crate) fn push_float32_text(out: &mut Vec<u8>, value: f64) {
    if !value.is_finite() || value.fract() == 0.0 {
        push_js_number(out, value);
        return;
    }
    let (digits, point) = nine_significant_digits(value.abs());
    // Trailing zeros carry nothing once the value is not an integer.
    let kept = digits
        .iter()
        .rposition(|digit| *digit != b'0')
        .map_or(1, |last| last + 1);
    if value < 0.0 {
        out.push(b'-');
    }
    // toPrecision(9) is exponential when the exponent is below -6 or at
    // least 9, and plain otherwise.
    let exponent = point - 1;
    if !(-6..9).contains(&exponent) {
        out.push(digits[0]);
        if kept > 1 {
            out.push(b'.');
            out.extend_from_slice(&digits[1..kept]);
        }
        out.push(b'e');
        if exponent < 0 {
            out.push(b'-');
        }
        out.extend_from_slice(exponent.unsigned_abs().to_string().as_bytes());
    } else if point <= 0 {
        out.extend_from_slice(b"0.");
        out.extend(std::iter::repeat_n(b'0', (-point) as usize));
        out.extend_from_slice(&digits[..kept]);
    } else {
        let point = point as usize;
        out.extend_from_slice(&digits[..point.max(kept).min(9)]);
        if kept > point {
            // Insert the decimal point after the integer digits.
            let at = out.len() - (kept - point);
            out.insert(at, b'.');
        }
    }
}

/// The nine significant digits `toPrecision(9)` chooses for a positive
/// finite `value`, and where the decimal point falls among them.
///
/// Rounding the shortest round-trip digits gives the same result as rounding
/// the exact value, with two exceptions taken by `exact_nine_digits`: a
/// shortest form of exactly ten digits ending in 5, which may be an exact tie,
/// and values so small that doubles no longer hold ten digits. Otherwise a
/// 9-digit rounding boundary between the value and its shortest form would
/// itself read back as the value in fewer digits.
fn nine_significant_digits(value: f64) -> ([u8; 9], i32) {
    if let Some(result) = scaled_nine_digits(value) {
        return result;
    }
    let mut shortest = [b'0'; 24];
    let (count, mut point) = shortest_digits(value, &mut shortest);
    if value < 1e-290 || (count == 10 && shortest[9] == b'5') {
        return exact_nine_digits(value);
    }
    let mut digits = [b'0'; 9];
    let kept = count.min(9);
    digits[..kept].copy_from_slice(&shortest[..kept]);
    if count > 9 && shortest[9] >= b'5' && round_up(&mut digits) {
        point += 1;
    }
    (digits, point)
}

/// Powers of ten that are exact doubles.
const EXACT_POWERS: [f64; 23] = [
    1e0, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14, 1e15, 1e16,
    1e17, 1e18, 1e19, 1e20, 1e21, 1e22,
];

/// The common case of `nine_significant_digits` in one multiply: `value`
/// scaled by an exact power of ten to nine integer digits is off by at most
/// half a unit in its last place, about 1.2e-7 below 2^30, so unless its
/// fraction lies within 1e-5 of one half, rounding it is rounding the exact
/// value. None for those near-ties and for magnitudes no exact power reaches.
fn scaled_nine_digits(value: f64) -> Option<([u8; 9], i32)> {
    if !(1e-14..1e30).contains(&value) {
        return None;
    }
    let exponent = value.log10().floor() as i32;
    let shift = 8 - exponent;
    let power = *EXACT_POWERS.get(shift.unsigned_abs() as usize)?;
    let scaled = if shift >= 0 {
        value * power
    } else {
        value / power
    };
    let floor = scaled.floor();
    let fraction = scaled - floor;
    if (fraction - 0.5).abs() < 1e-5 || !(1e8..1e9).contains(&floor) {
        return None;
    }
    let mut number = floor as u64 + u64::from(fraction > 0.5);
    let mut point = exponent + 1;
    if number == 1_000_000_000 {
        number = 100_000_000;
        point += 1;
    }
    let mut digits = [b'0'; 9];
    for digit in digits.iter_mut().rev() {
        *digit = b'0' + (number % 10) as u8;
        number /= 10;
    }
    Some((digits, point))
}

/// Adds one in the last place; true when that carried into a new digit.
fn round_up(digits: &mut [u8; 9]) -> bool {
    for digit in digits.iter_mut().rev() {
        if *digit == b'9' {
            *digit = b'0';
        } else {
            *digit += 1;
            return false;
        }
    }
    *digits = *b"100000000";
    true
}

/// `nine_significant_digits` from the exact decimal expansion. ECMAScript
/// rounds a value exactly halfway between two candidates up; Rust's
/// formatting rounds such ties to even, so they are checked separately.
fn exact_nine_digits(value: f64) -> ([u8; 9], i32) {
    let text = format!("{value:.8e}");
    let (mantissa, exponent) = text.split_once('e').unwrap_or((&text, "0"));
    let mut exponent: i32 = exponent.parse().unwrap_or(0);
    let mut digits = [b'0'; 9];
    for (slot, byte) in digits
        .iter_mut()
        .zip(mantissa.bytes().filter(|b| *b != b'.'))
    {
        *slot = byte;
    }
    let tenth = format!("{value:.9e}");
    if tenth.as_bytes().get(10) == Some(&b'5') {
        // A tie only when the exact expansion stops at that 5. 767 digits
        // hold every finite double exactly.
        let exact = format!("{value:.800e}");
        let (exact_mantissa, exact_exponent) = exact.split_once('e').unwrap_or((&exact, "0"));
        let bytes = exact_mantissa.as_bytes();
        if bytes[10] == b'5' && bytes[11..].iter().all(|byte| *byte == b'0') {
            // Rust may have rounded either way; ECMAScript takes the larger.
            for (slot, byte) in digits
                .iter_mut()
                .zip(bytes[..10].iter().filter(|b| **b != b'.'))
            {
                *slot = *byte;
            }
            exponent = exact_exponent.parse().unwrap_or(0);
            if round_up(&mut digits) {
                exponent += 1;
            }
        }
    }
    (digits, exponent + 1)
}

/// `Math.round`: halves go towards positive infinity.
fn js_round(value: f64) -> f64 {
    let floor = value.floor();
    if value - floor >= 0.5 {
        floor + 1.0
    } else {
        floor
    }
}

/// One block of `x y z [r g b] [nx ny nz] [fields...]` lines.
///
/// * `matrix` is the object's column-major `matrixWorld`, `origin` the source
///   origin added after it; `wide` prints coordinates as doubles.
/// * One colour slice is non-empty: 8-bit levels are written as they are,
///   16-bit and float ones are scaled to 0..255 and rounded as `Math.round`.
/// * One normal slice is non-empty when normals are written; snorm16 normals
///   are divided by 32767 first. `normal_matrix` is three.js' column-major
///   normal matrix; each normal keeps its length.
/// * `fields` holds `field_count` scalar fields one after another, each one
///   value per vertex of this block.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn ply_ascii_vertex_lines(
    positions: &[f32],
    matrix: &[f64],
    origin: &[f64],
    wide: bool,
    colors_u8: &[u8],
    colors_u16: &[u16],
    colors_f32: &[f32],
    normals_i16: &[i16],
    normals_f32: &[f32],
    normal_matrix: &[f64],
    fields: &[f64],
    field_count: u32,
) -> Result<Vec<u8>, JsValue> {
    let count = positions.len() / 3;
    let field_count = field_count as usize;
    let colour_slices = [colors_u8.len(), colors_u16.len(), colors_f32.len()];
    let normal_slices = [normals_i16.len(), normals_f32.len()];
    if !positions.len().is_multiple_of(3)
        || matrix.len() != 16
        || origin.len() != 3
        || normal_matrix.len() != 9
        || colour_slices.iter().filter(|len| **len != 0).count() > 1
        || colour_slices
            .iter()
            .any(|len| *len != 0 && *len != count * 3)
        || normal_slices.iter().filter(|len| **len != 0).count() > 1
        || normal_slices
            .iter()
            .any(|len| *len != 0 && *len != count * 3)
        || fields.len() != count * field_count
    {
        return Err(JsValue::from_str(
            "PLY export block does not match its vertex count",
        ));
    }
    let has_colours = colour_slices.iter().any(|len| *len != 0);
    let has_normals = normal_slices.iter().any(|len| *len != 0);
    let e = matrix;
    let n = normal_matrix;
    let mut out = Vec::with_capacity(count * 96);
    let coordinate = |out: &mut Vec<u8>, value: f64| {
        if wide {
            push_js_number(out, value)
        } else {
            push_float32_text(out, value)
        }
    };
    for i in 0..count {
        let i3 = i * 3;
        let (x, y, z) = (
            positions[i3] as f64,
            positions[i3 + 1] as f64,
            positions[i3 + 2] as f64,
        );
        // three.js Vector3.applyMatrix4, operation for operation.
        let w = 1.0 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
        let world = [
            (e[0] * x + e[4] * y + e[8] * z + e[12]) * w + origin[0],
            (e[1] * x + e[5] * y + e[9] * z + e[13]) * w + origin[1],
            (e[2] * x + e[6] * y + e[10] * z + e[14]) * w + origin[2],
        ];
        for (axis, value) in world.into_iter().enumerate() {
            if axis > 0 {
                out.push(b' ');
            }
            coordinate(&mut out, value);
        }
        if has_colours {
            for channel in 0..3 {
                let level = if !colors_u8.is_empty() {
                    colors_u8[i3 + channel] as f64
                } else if !colors_u16.is_empty() {
                    js_round(colors_u16[i3 + channel] as f64 * (255.0 / 65535.0))
                } else {
                    js_round(colors_f32[i3 + channel] as f64 * 255.0)
                };
                out.push(b' ');
                push_js_number(&mut out, level);
            }
        }
        if has_normals {
            let (mut nx, mut ny, mut nz) = if !normals_i16.is_empty() {
                let scale = 1.0 / 32767.0;
                (
                    normals_i16[i3] as f64 * scale,
                    normals_i16[i3 + 1] as f64 * scale,
                    normals_i16[i3 + 2] as f64 * scale,
                )
            } else {
                (
                    normals_f32[i3] as f64,
                    normals_f32[i3 + 1] as f64,
                    normals_f32[i3 + 2] as f64,
                )
            };
            // applyMatrix3, then setLength(length) as normalize() and a
            // multiply, the way three.js does it.
            let length = (nx * nx + ny * ny + nz * nz).sqrt();
            if length > 0.0 {
                let (ax, ay, az) = (nx, ny, nz);
                nx = n[0] * ax + n[3] * ay + n[6] * az;
                ny = n[1] * ax + n[4] * ay + n[7] * az;
                nz = n[2] * ax + n[5] * ay + n[8] * az;
                let current = (nx * nx + ny * ny + nz * nz).sqrt();
                let inverse = 1.0 / if current == 0.0 { 1.0 } else { current };
                nx = nx * inverse * length;
                ny = ny * inverse * length;
                nz = nz * inverse * length;
            }
            for value in [nx, ny, nz] {
                out.push(b' ');
                push_float32_text(&mut out, value);
            }
        }
        for field in 0..field_count {
            out.push(b' ');
            push_float32_text(&mut out, fields[field * count + i]);
        }
        out.push(b'\n');
    }
    Ok(out)
}

/// `3 a b c` face lines for consecutive index triples; a trailing partial
/// triple is left out, as the header counts only whole ones.
#[wasm_bindgen]
pub fn ply_ascii_triangle_lines(indices: &[u32]) -> Vec<u8> {
    let mut out = Vec::with_capacity(indices.len() / 3 * 24);
    for triangle in indices.as_chunks::<3>().0 {
        out.extend_from_slice(b"3 ");
        out.extend_from_slice(triangle[0].to_string().as_bytes());
        out.push(b' ');
        out.extend_from_slice(triangle[1].to_string().as_bytes());
        out.push(b' ');
        out.extend_from_slice(triangle[2].to_string().as_bytes());
        out.push(b'\n');
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn js(value: f64) -> String {
        let mut out = Vec::new();
        push_js_number(&mut out, value);
        String::from_utf8(out).unwrap()
    }

    fn f32_text(value: f64) -> String {
        let mut out = Vec::new();
        push_float32_text(&mut out, value);
        String::from_utf8(out).unwrap()
    }

    #[test]
    #[allow(clippy::excessive_precision)]
    fn numbers_print_as_javascript_prints_them() {
        for (value, text) in [
            (0.0, "0"),
            (-0.0, "0"),
            (4_000_004.0, "4000004"),
            (0.1, "0.1"),
            (-2.5, "-2.5"),
            (1e21, "1e+21"),
            (1.5e-7, "1.5e-7"),
            (0.000001, "0.000001"),
            (123456789012345680000.0, "123456789012345680000"),
            (f64::NAN, "NaN"),
            (f64::NEG_INFINITY, "-Infinity"),
            (0.1f32 as f64, "0.10000000149011612"),
            // Two 16-digit candidates are equally near; the even one wins.
            (-605.24981689453125, "-605.2498168945312"),
        ] {
            assert_eq!(js(value), text, "{value:e}");
        }
    }

    #[test]
    fn float_properties_keep_nine_significant_digits() {
        for (value, text) in [
            (0.1f32 as f64, "0.100000001"),
            (1.0, "1"),
            (-0.000123456789, "-0.000123456789"),
            (1.23456789e-7, "1.23456789e-7"),
            (123456789.5, "123456790"),
            (1234567891.5, "1.23456789e9"),
            (0.5, "0.5"),
            (100.25, "100.25"),
            // Exactly halfway at the ninth digit rounds up, as ECMAScript does.
            (100000000.5, "100000001"),
            (0.999999999999, "1"),
        ] {
            assert_eq!(f32_text(value), text, "{value:e}");
        }
    }

    #[test]
    fn vertex_lines_transform_and_append_attributes() {
        let mut matrix = [0.0; 16];
        matrix[0] = 1.0;
        matrix[5] = 1.0;
        matrix[10] = 1.0;
        matrix[15] = 1.0;
        matrix[12] = 3.0;
        matrix[13] = -4.0;
        matrix[14] = 5.0;
        let identity3 = [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0];
        let text = ply_ascii_vertex_lines(
            &[1.0, 2.0, 3.0, 0.5, 0.25, 0.125],
            &matrix,
            &[0.0; 3],
            false,
            &[],
            &[65535, 0, 32768, 1, 2, 3],
            &[],
            &[32767, 0, 0, 0, -32767, 0],
            &[],
            &identity3,
            &[7.0, 0.1f32 as f64],
            1,
        )
        .unwrap();
        assert_eq!(
            String::from_utf8(text).unwrap(),
            "4 -2 8 255 0 128 1 0 0 7\n3.5 -3.75 5.125 0 0 0 0 -1 0 0.100000001\n"
        );
        assert_eq!(
            String::from_utf8(ply_ascii_triangle_lines(&[0, 1, 2, 2, 1, 0, 9])).unwrap(),
            "3 0 1 2\n3 2 1 0\n"
        );
    }
}
