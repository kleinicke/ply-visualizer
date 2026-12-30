//! Dates from CF time coordinates, such as `137` in
//! `hours since 1900-01-01 00:00:00`, in the calendars the CF conventions
//! name. The results equal cftime's `num2date`, to the second.

/// Which days exist, by the `calendar` attribute.
#[derive(Clone, Copy, PartialEq)]
enum Calendar {
    /// Julian before 15 October 1582 and Gregorian from then on.
    Standard,
    Gregorian,
    Julian,
    /// Every year has 365 days.
    NoLeap,
    /// Every year has 366 days.
    AllLeap,
    /// Every month has 30 days.
    Days360,
}

/// The day number from which the standard calendar is Gregorian.
const GREGORIAN_START: i64 = 2_299_161;
const NOLEAP_MONTHS: [i64; 12] = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

impl Calendar {
    fn named(name: &str) -> Option<Self> {
        Some(match name.trim().to_ascii_lowercase().as_str() {
            "" | "standard" | "gregorian" => Self::Standard,
            "proleptic_gregorian" => Self::Gregorian,
            "julian" => Self::Julian,
            "noleap" | "365_day" => Self::NoLeap,
            "all_leap" | "366_day" => Self::AllLeap,
            "360_day" => Self::Days360,
            _ => return None,
        })
    }

    fn day_number(self, year: i64, month: i64, day: i64) -> i64 {
        let fixed_months = |leap: i64| {
            let before: i64 = NOLEAP_MONTHS[..(month - 1) as usize].iter().sum();
            before + if month > 2 { leap } else { 0 } + day - 1
        };
        let real = |gregorian: bool| {
            // Years counted from March, so the leap day comes last.
            let y = year + 4800 - i64::from(month <= 2);
            let m = (month + 9) % 12;
            let base = day + (153 * m + 2) / 5 + 365 * y + y.div_euclid(4);
            if gregorian {
                base - y.div_euclid(100) + y.div_euclid(400) - 32045
            } else {
                base - 32083
            }
        };
        match self {
            Self::NoLeap => year * 365 + fixed_months(0),
            Self::AllLeap => year * 366 + fixed_months(1),
            Self::Days360 => year * 360 + (month - 1) * 30 + day - 1,
            Self::Gregorian => real(true),
            Self::Julian => real(false),
            Self::Standard => real((year, month, day) >= (1582, 10, 15)),
        }
    }

    fn date(self, number: i64) -> (i64, i64, i64) {
        let real = |gregorian: bool| {
            let shifted = if gregorian {
                let a = number + 32044;
                let century = (4 * a + 3).div_euclid(146_097);
                (century, a - (146_097 * century).div_euclid(4))
            } else {
                (0, number + 32082)
            };
            let (century, c) = shifted;
            let d = (4 * c + 3).div_euclid(1461);
            let e = c - (1461 * d).div_euclid(4);
            let m = (5 * e + 2) / 153;
            (
                100 * century + d - 4800 + m / 10,
                m + 3 - 12 * (m / 10),
                e - (153 * m + 2) / 5 + 1,
            )
        };
        let fixed = |length: i64, leap: i64| {
            let (year, mut day) = (number.div_euclid(length), number.rem_euclid(length));
            for (month, &days) in NOLEAP_MONTHS.iter().enumerate() {
                let days = days + if month == 1 { leap } else { 0 };
                if day < days {
                    return (year, month as i64 + 1, day + 1);
                }
                day -= days;
            }
            (year, 12, 31)
        };
        match self {
            Self::NoLeap => fixed(365, 0),
            Self::AllLeap => fixed(366, 1),
            Self::Days360 => {
                let day = number.rem_euclid(360);
                (number.div_euclid(360), day / 30 + 1, day % 30 + 1)
            }
            Self::Gregorian => real(true),
            Self::Julian => real(false),
            Self::Standard => real(number >= GREGORIAN_START),
        }
    }
}

fn seconds_per(unit: &str) -> Option<f64> {
    Some(match unit.to_ascii_lowercase().as_str() {
        "days" | "day" | "d" => 86400.0,
        "hours" | "hour" | "hrs" | "hr" | "h" => 3600.0,
        "minutes" | "minute" | "mins" | "min" => 60.0,
        "seconds" | "second" | "secs" | "sec" | "s" => 1.0,
        "milliseconds" | "millisecond" | "msecs" | "msec" | "ms" => 1e-3,
        "microseconds" | "microsecond" => 1e-6,
        // Months and years have no fixed length.
        _ => return None,
    })
}

/// Seconds of `hh[:mm[:ss.s]]`, with an optional sign.
fn clock(text: &str) -> Option<f64> {
    let (sign, text) = match text.strip_prefix('-') {
        Some(rest) => (-1.0, rest),
        None => (1.0, text.strip_prefix('+').unwrap_or(text)),
    };
    let mut total = 0.0;
    for (part, scale) in text.split(':').zip([3600.0, 60.0, 1.0]) {
        total += part.parse::<f64>().ok()? * scale;
    }
    Some(sign * total)
}

/// Whether `units` count time from a reference date.
pub(crate) fn is_time_unit(units: &str) -> bool {
    units.to_ascii_lowercase().contains(" since ")
}

/// `value` in `units` as `YYYY-MM-DD HH:MM`, with seconds when there are any.
/// None for units or calendars without an exact date.
#[allow(
    clippy::cast_possible_truncation,
    reason = "checked to be within a few million years"
)]
pub(crate) fn date_text(value: f64, units: &str, calendar: &str) -> Option<String> {
    let calendar = Calendar::named(calendar)?;
    let mut words = units.split_whitespace();
    let scale = seconds_per(words.next()?)?;
    if !words.next()?.eq_ignore_ascii_case("since") {
        return None;
    }
    let first = words.next()?;
    let (date, joined_clock) = match first.split_once(['T', 't']) {
        Some((date, clock)) => (date, Some(clock)),
        None => (first, None),
    };
    let (sign, digits) = match date.strip_prefix('-') {
        Some(rest) => (-1, rest),
        None => (1, date),
    };
    let mut fields = digits.split('-').map(|f| f.parse::<i64>().ok());
    let year = sign * fields.next()??;
    let month = fields.next()??;
    let day = fields.next()??;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) || year.abs() > 1_000_000 {
        return None;
    }
    let mut seconds = 0.0;
    let mut zone = 0.0;
    let mut have_clock = false;
    for word in joined_clock.into_iter().chain(words) {
        let word = word.trim_end_matches(['Z', 'z']);
        if word.is_empty() || matches!(word, "UTC" | "GMT" | "utc" | "gmt") {
            continue;
        }
        if have_clock {
            zone = clock(word)?;
        } else {
            seconds = clock(word)?;
            have_clock = true;
        }
    }
    let offset = value * scale + seconds - zone;
    if !offset.is_finite() || offset.abs() > 1e14 {
        return None;
    }
    let whole = offset.round() as i64;
    let number = calendar.day_number(year, month, day) + whole.div_euclid(86400);
    let (year, month, day) = calendar.date(number);
    let rest = whole.rem_euclid(86400);
    let (hour, minute, second) = (rest / 3600, rest / 60 % 60, rest % 60);
    let mut text = format!("{year:04}-{month:02}-{day:02} {hour:02}:{minute:02}");
    if second != 0 {
        text += &format!(":{second:02}");
    }
    Some(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Expected dates come from cftime 1.6's `num2date`.
    #[test]
    fn dates_equal_cftime() {
        for (value, units, calendar, want) in [
            (
                0.0,
                "hours since 1900-01-01 00:00:00.0",
                "gregorian",
                "1900-01-01 00:00",
            ),
            (
                1_043_135.5,
                "hours since 1900-01-01",
                "",
                "2018-12-31 23:30",
            ),
            (
                54786.5,
                "days since 1850-01-01",
                "noleap",
                "2000-02-06 12:00",
            ),
            (
                54786.5,
                "days since 1850-1-1",
                "standard",
                "2000-01-01 12:00",
            ),
            (
                54000.0,
                "days since 1850-01-01",
                "360_day",
                "2000-01-01 00:00",
            ),
            (
                59.0,
                "days since 2001-01-01",
                "all_leap",
                "2001-02-29 00:00",
            ),
            (
                730_120.0,
                "days since 1-1-1 00:00:00",
                "standard",
                "1999-12-31 00:00",
            ),
            (
                730_120.0,
                "days since 0001-01-01",
                "proleptic_gregorian",
                "2000-01-02 00:00",
            ),
            (
                730_120.0,
                "days since 0001-01-01",
                "julian",
                "1999-12-18 00:00",
            ),
            (1.0, "days since 1582-10-04", "standard", "1582-10-15 00:00"),
            (
                3_661.0,
                "seconds since 1970-01-01T00:00:00Z",
                "standard",
                "1970-01-01 01:01:01",
            ),
            (
                -1.0,
                "seconds since 2000-03-01 00:00:00 UTC",
                "standard",
                "2000-02-29 23:59:59",
            ),
            (
                0.0,
                "hours since 2000-01-01 00:00:00 -6:00",
                "standard",
                "2000-01-01 06:00",
            ),
        ] {
            assert_eq!(
                date_text(value, units, calendar).as_deref(),
                Some(want),
                "{value} {units} {calendar}"
            );
        }
    }

    #[test]
    fn units_without_an_exact_date_are_left_alone() {
        assert_eq!(date_text(3.0, "months since 2000-01-01", ""), None);
        assert_eq!(date_text(3.0, "hPa", ""), None);
        assert_eq!(date_text(f64::NAN, "days since 2000-01-01", ""), None);
        assert_eq!(date_text(3.0, "days since 2000-01-01", "lunar"), None);
        assert_eq!(date_text(3.0, "days since 2000-13-01", ""), None);
    }
}
