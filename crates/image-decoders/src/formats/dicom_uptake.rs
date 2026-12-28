//! Standardised uptake values of PET images: the factor from the stored
//! activity concentration to SUV by body weight, computed as QIBA describes it
//! for files that follow the standard. Vendor-private fields are not guessed
//! at: a file that leaves something out gets the reason instead of a factor.

use super::dicom_items::ItemFields;
use super::json_value::JsonValue;

pub(super) const RADIOPHARMACEUTICALS: u32 = 0x0054_0016;

const DAY: f64 = 86_400.0;
/// Doses are in becquerel. Some files write MBq, which is a thousandth of the
/// smallest dose given to a mouse.
const SMALLEST_DOSE: f64 = 1e4;

/// Seconds since 1970 of a DICOM date and time; None unless both are complete.
fn seconds(date: &str, time: &str) -> Option<f64> {
    let digits = |text: &str, from: usize, count: usize| -> Option<i64> {
        let part = text.get(from..from + count)?;
        (part.bytes().all(|b| b.is_ascii_digit()))
            .then(|| part.parse().ok())
            .flatten()
    };
    let (year, month, day) = (
        digits(date, 0, 4)?,
        digits(date, 4, 2)?,
        digits(date, 6, 2)?,
    );
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    let (hour, minute) = (digits(time, 0, 2)?, digits(time, 2, 2)?);
    let second: f64 = match time.get(4..) {
        None | Some("") => 0.0,
        Some(rest) => rest.parse().ok()?,
    };
    // Days of the proleptic Gregorian calendar, with years starting in March.
    let year = year - i64::from(month <= 2);
    let month = (month + 9) % 12;
    let days = 365 * year + year.div_euclid(4) - year.div_euclid(100)
        + year.div_euclid(400)
        + (153 * month + 2) / 5
        + day
        - 1
        - 719_468;
    #[allow(clippy::cast_precision_loss)] // dates are small numbers
    let whole = (days * 86_400 + hour * 3600 + minute * 60) as f64;
    Some(whole + second)
}

/// Seconds from the injection to the time the image is decay corrected to.
fn decay_time(
    text: &impl Fn(u32) -> String,
    tracer: &ItemFields,
    half_life: f64,
) -> Result<f64, &'static str> {
    let scan_date = text(0x0008_0021);
    let scan = seconds(&scan_date, &text(0x0008_0031)).ok_or("the series time is missing")?;
    // A later series time is that of a reconstruction or an export.
    let acquired =
        seconds(&text(0x0008_0022), &text(0x0008_0032)).ok_or("the acquisition time is missing")?;
    if scan > acquired {
        return Err("the series time is not the start of the scan");
    }
    let elapsed = if let Some(start) = tracer.text(0x0018_1078) {
        let start = start.split(['+', '-']).next().unwrap_or("").trim();
        let injected = start
            .get(..8)
            .and_then(|date| seconds(date, &start[8..]))
            .ok_or("the injection time is incomplete")?;
        scan - injected
    } else {
        // Without its date, the last such time of day before the scan.
        let start = tracer
            .text(0x0018_1072)
            .and_then(|time| seconds(&scan_date, &time))
            .ok_or("the injection time is missing")?;
        if half_life > DAY / 2.0 {
            return Err("the injection date is missing");
        }
        (scan - start).rem_euclid(DAY)
    };
    if !(0.0..=10.0 * half_life).contains(&elapsed) {
        return Err("the injection and scan times do not fit together");
    }
    Ok(elapsed)
}

fn factor(
    text: &impl Fn(u32) -> String,
    tracer: Option<&ItemFields>,
) -> Result<(f64, String), &'static str> {
    let corrected = text(0x0028_0051);
    let has = |correction: &str| {
        corrected
            .split('\\')
            .any(|value| value.trim() == correction)
    };
    if !has("ATTN") {
        return Err("the image is not attenuation corrected");
    }
    if !has("DECY") {
        return Err("the image is not decay corrected");
    }
    let positive = |value: Option<f64>| value.filter(|v| v.is_finite() && *v > 0.0);
    let weight =
        positive(text(0x0010_1030).trim().parse().ok()).ok_or("the patient's weight is missing")?;
    let tracer = tracer.ok_or("the radiopharmaceutical is missing")?;
    let dose = positive(tracer.decimal(0x0018_1074)).ok_or("the injected dose is missing")?;
    if dose < SMALLEST_DOSE {
        return Err("the injected dose is not in becquerel");
    }
    let half_life = positive(tracer.decimal(0x0018_1075)).ok_or("the half life is missing")?;
    let elapsed = match text(0x0054_1102).trim() {
        "START" => decay_time(text, tracer, half_life)?,
        "ADMIN" => 0.0,
        _ => return Err("the time of the decay correction is missing"),
    };
    let left = dose * (-elapsed / half_life).exp2();
    let basis = format!(
        "body weight {weight} kg, {} MBq injected, {} MBq at the time of the scan",
        rounded(dose / 1e6),
        rounded(left / 1e6)
    );
    // Weight in grams, as one gram of tissue counts as one millilitre.
    Ok((weight * 1000.0 / left, basis))
}

fn rounded(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}

/// What the viewer needs to show SUV beside values in Bq/ml.
pub(super) fn uptake(text: &impl Fn(u32) -> String, tracer: Option<&ItemFields>) -> JsonValue {
    JsonValue::Obj(match factor(text, tracer) {
        Ok((factor, basis)) => vec![
            ("factor".to_string(), JsonValue::Num(factor)),
            ("basis".to_string(), JsonValue::Str(basis)),
        ],
        Err(reason) => vec![("missing".to_string(), JsonValue::Str(reason.to_string()))],
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::formats::dicom_items::Nested;
    use std::collections::HashMap;

    fn short(tag: u32, value: &str) -> Vec<u8> {
        let mut out = ((tag >> 16) as u16).to_le_bytes().to_vec();
        out.extend(((tag & 0xffff) as u16).to_le_bytes());
        out.extend(b"DS");
        out.extend((value.len() as u16).to_le_bytes());
        out.extend(value.as_bytes());
        out
    }

    const HEADER: [(u32, &str); 7] = [
        (0x0028_0051, "DECY\\ATTN\\SCAT"),
        (0x0010_1030, "70"),
        (0x0054_1102, "START"),
        (0x0008_0021, "20240301"),
        (0x0008_0031, "003000"),
        (0x0008_0022, "20240301"),
        (0x0008_0032, "003000.50"),
    ];
    /// F-18, 370 MBq, injected one hour before the scan and before midnight.
    const TRACER: [(u32, &str); 3] = [
        (0x0018_1072, "233000.00"),
        (0x0018_1074, "370000000"),
        (0x0018_1075, "6586.2"),
    ];

    fn run(
        header: &[(u32, &'static str)],
        tracer: &[(u32, &'static str)],
    ) -> Result<(f64, String), &'static str> {
        let mut top: HashMap<u32, &str> = HEADER.into_iter().collect();
        top.extend(header.iter().copied());
        let mut fields: HashMap<u32, &str> = TRACER.into_iter().collect();
        fields.extend(tracer.iter().copied());
        let bytes: Vec<u8> = fields.iter().flat_map(|(t, v)| short(*t, v)).collect();
        let all = Nested {
            start: 0,
            end: bytes.len(),
            explicit: true,
        };
        let item = ItemFields::read(&bytes, all, true);
        let text = |tag: u32| top.get(&tag).copied().unwrap_or("").to_string();
        factor(&text, Some(&item))
    }

    #[test]
    fn the_factor_is_weight_over_the_dose_left_at_the_scan() {
        // 70000 / (370e6 * 2^(-3600/6586.2))
        let near = |value: f64, expected: f64| (value / expected - 1.0).abs() < 1e-9;
        let decayed = 70_000.0 / (370e6 * 2f64.powf(-3600.0 / 6586.2));
        let (value, basis) = run(&[], &[]).unwrap();
        assert!(near(value, decayed), "{value} {decayed}");
        assert_eq!(
            basis,
            "body weight 70 kg, 370 MBq injected, 253.31 MBq at the time of the scan"
        );
        // The full date wins over the time of day.
        let dated = run(&[], &[(0x0018_1078, "20240229233000.00+0100")]).unwrap();
        assert!(near(dated.0, decayed));
        // Corrected to the injection: nothing has decayed.
        let admin = run(&[(0x0054_1102, "ADMIN")], &[]).unwrap();
        assert!(near(admin.0, 70_000.0 / 370e6));
    }

    #[test]
    fn a_file_that_leaves_something_out_says_what() {
        let reason = |header: &[_], tracer: &[_]| run(header, tracer).unwrap_err();
        assert!(reason(&[(0x0028_0051, "DECY")], &[]).contains("attenuation"));
        assert!(reason(&[(0x0028_0051, "ATTN")], &[]).contains("decay"));
        assert!(reason(&[(0x0010_1030, "")], &[]).contains("weight"));
        assert!(reason(&[(0x0010_1030, "0")], &[]).contains("weight"));
        assert!(reason(&[(0x0054_1102, "")], &[]).contains("decay correction"));
        assert!(reason(&[], &[(0x0018_1074, "")]).contains("dose"));
        assert!(reason(&[], &[(0x0018_1074, "370")]).contains("becquerel"));
        assert!(reason(&[], &[(0x0018_1075, "")]).contains("half life"));
        assert!(reason(&[], &[(0x0018_1072, "")]).contains("injection time"));
        // Zirconium-89 is scanned days later.
        assert!(reason(&[], &[(0x0018_1075, "282280")]).contains("injection date"));
        assert!(reason(&[(0x0008_0031, "120000")], &[]).contains("series time"));
        assert!(reason(&[(0x0008_0021, "")], &[]).contains("series time"));
        assert!(reason(&[], &[(0x0018_1078, "20230301")]).contains("incomplete"));
        assert!(reason(&[], &[(0x0018_1078, "20230301120000")]).contains("fit together"));
    }

    #[test]
    fn dates_count_seconds() {
        assert_eq!(seconds("19700101", "000000"), Some(0.0));
        assert_eq!(seconds("20240301", "0030"), Some(1_709_253_000.0));
        assert_eq!(seconds("20240301", "003000.5"), Some(1_709_253_000.5));
        assert_eq!(seconds("2024", "0030"), None);
        assert_eq!(seconds("20240301", ""), None);
    }
}
