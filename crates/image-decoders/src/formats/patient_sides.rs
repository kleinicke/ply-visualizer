//! Which side of the patient lies at each edge of a displayed slice, as the
//! one-letter marks of medical viewers.

use super::json_value::JsonValue as J;

/// The share of a direction another axis needs to be named too, about 20°.
const TILTED: f64 = 0.35;

/// Letters for the two ends of a patient axis, low end first.
pub(super) type Ends = [[char; 2]; 3];

/// World axes of NIfTI, NRRD and `MetaImage` transforms: they grow towards the
/// right, the front and the top of the head.
pub(super) const RIGHT_FRONT_UP: Ends = [['L', 'R'], ['P', 'A'], ['I', 'S']];

/// Patient axes of DICOM: they grow towards the left, the back and the head.
pub(super) const LEFT_BACK_HEAD: Ends = [['R', 'L'], ['A', 'P'], ['F', 'H']];

/// What lies `direction` of the picture: the axis it follows most, then those
/// it leans to. None when it has no length.
fn side(direction: [f64; 3], ends: Ends) -> Option<String> {
    let length = direction.iter().map(|v| v * v).sum::<f64>().sqrt();
    if !length.is_normal() {
        return None;
    }
    let mut parts: Vec<(f64, char)> = direction
        .iter()
        .zip(ends)
        .map(|(v, [low, high])| ((v / length).abs(), if *v > 0.0 { high } else { low }))
        .collect();
    parts.sort_by(|a, b| b.0.total_cmp(&a.0));
    let named = parts
        .iter()
        .enumerate()
        .filter(|(i, (share, _))| *i == 0 || *share >= TILTED);
    Some(named.map(|(_, (_, letter))| letter).collect())
}

/// The letters at the left, right, top and bottom edge of a picture whose
/// columns count in the direction `right` and whose rows count in `down`.
pub(super) fn sides(right: [f64; 3], down: [f64; 3], ends: Ends) -> Option<J> {
    let back = |direction: [f64; 3]| direction.map(|v| -v);
    Some(letters([
        side(back(right), ends)?,
        side(right, ends)?,
        side(back(down), ends)?,
        side(down, ends)?,
    ]))
}

/// The same from DICOM's Patient Orientation, which radiographs carry:
/// `L\FP` for rows that run to the left and columns to the feet and back.
pub(super) fn sides_from_letters(text: &str) -> Option<J> {
    let (right, down) = text.split_once('\\')?;
    let opposite = |side: &str| -> Option<String> {
        let letters = side.chars().map(|letter| {
            let [a, b] = LEFT_BACK_HEAD
                .into_iter()
                .find(|ends| ends.contains(&letter))?;
            Some(if letter == a { b } else { a })
        });
        letters
            .collect::<Option<String>>()
            .filter(|s| !s.is_empty())
    };
    let (right, down) = (right.trim(), down.trim());
    // Taking the opposite twice also refuses every other letter.
    let (left, up) = (opposite(right)?, opposite(down)?);
    // Rows and columns run across each other.
    if left.chars().next() == up.chars().next() || right.chars().next() == up.chars().next() {
        return None;
    }
    Some(letters([left, right.into(), up, down.into()]))
}

fn letters(sides: [String; 4]) -> J {
    J::Arr(sides.map(J::Str).to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn text(sides: Option<J>) -> String {
        sides.map_or(String::new(), |sides| {
            super::super::json_value::to_json_string(&sides)
        })
    }

    #[test]
    fn a_direction_is_named_by_the_axes_it_follows() {
        let of = |right, down| text(sides(right, down, LEFT_BACK_HEAD));
        // Axial, coronal and sagittal as radiologists look at them.
        assert_eq!(of([1., 0., 0.], [0., 1., 0.]), r#"["R","L","A","P"]"#);
        assert_eq!(of([1., 0., 0.], [0., 0., -1.]), r#"["R","L","H","F"]"#);
        assert_eq!(of([0., 1., 0.], [0., 0., -1.]), r#"["A","P","H","F"]"#);
        // Tilted by 10 and by 30 degrees.
        let (s, c) = 10f64.to_radians().sin_cos();
        assert_eq!(of([1., 0., 0.], [0., c, -s]), r#"["R","L","A","P"]"#);
        let (s, c) = 30f64.to_radians().sin_cos();
        assert_eq!(of([1., 0., 0.], [0., c, -s]), r#"["R","L","AH","PF"]"#);
        assert_eq!(of([0., 0., 0.], [0., 1., 0.]), "");
        assert_eq!(of([f64::NAN, 0., 0.], [0., 1., 0.]), "");
    }

    #[test]
    fn letters_of_the_file_are_checked() {
        let of = |orientation| text(sides_from_letters(orientation));
        assert_eq!(of("L\\F"), r#"["R","L","H","F"]"#);
        assert_eq!(of("A\\FR"), r#"["P","A","HL","FR"]"#);
        // Letters for animals, one side only, twice the same axis.
        for unusable in ["LE\\V", "L", "", "L\\", "L\\R", "L\\L", "l\\f"] {
            assert_eq!(of(unusable), "", "{unusable}");
        }
    }
}
