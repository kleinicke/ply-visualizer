//! Files of samples without a header. The user says how they are laid out.
use super::json_value::JsonValue as J;
use super::raw_volume::{dtype_code, field, looks_like_colour, RawVolume};
use crate::DecodeError;

/// The decode option that holds the user's answers.
pub(super) const LAYOUT: &str = "rawLayout";
/// Each with its name in the metadata.
const TYPES: [(&str, &str); 11] = [
    ("u1", "uint8"),
    ("i1", "int8"),
    ("u2", "uint16"),
    ("i2", "int16"),
    ("u4", "uint32"),
    ("i4", "int32"),
    ("u8", "uint64"),
    ("i8", "int64"),
    ("f2", "float16"),
    ("f4", "float32"),
    ("f8", "float64"),
];
const MAX_CHANNELS: usize = 1024;

fn err(what: impl std::fmt::Display) -> DecodeError {
    DecodeError::new(format!("Raw data: {what}"))
}

/// Describe a file of `size` bytes by `layout`: `width`, `height` and `type`,
/// and optionally `channels`, `offset` and `bigEndian`. Images that follow
/// the first become slices; bytes left over at the end are ignored.
pub(super) fn parse(layout: &J, size: u64) -> Result<RawVolume, DecodeError> {
    let whole = |name: &str, least: f64, missing: Option<u64>| match layout.get(name) {
        Some(J::Num(n)) if n.fract() == 0.0 && (least..=9e15).contains(n) => Ok(*n as u64),
        None if missing.is_some() => Ok(missing.unwrap_or(0)),
        _ => Err(err(format!("the {name} is not a whole number"))),
    };
    let side = |name: &str| {
        whole(name, 1.0, None).and_then(|n| usize::try_from(n).map_err(|_| err("too large")))
    };
    let (width, height) = (side("width")?, side("height")?);
    let channels = whole("channels", 1.0, Some(1))? as usize;
    if channels > MAX_CHANNELS {
        return Err(err(format!("more than {MAX_CHANNELS} channels")));
    }
    let offset = whole("offset", 0.0, Some(0))?;
    let kind = layout.get("type").and_then(J::as_str).unwrap_or("");
    let (kind, name) = TYPES
        .into_iter()
        .find(|(code, _)| *code == kind)
        .ok_or_else(|| err(format!("unknown number type \"{kind}\"")))?;
    let big = matches!(layout.get("bigEndian"), Some(J::Bool(true)));
    let sample_bytes: usize = kind[1..].parse().unwrap_or(1);

    let image = RawVolume::voxel_data_length(&[width, height], sample_bytes * channels)
        .ok_or_else(|| err("the image is too large"))?;
    let available = size.saturating_sub(offset);
    let images = available / image;
    if images == 0 {
        return Err(err(format!(
            "one image of this size needs {image} bytes, but the file holds {available}{}",
            if offset > 0 { " after the start" } else { "" }
        )));
    }
    let left_over = available % image;
    let mut dims = vec![width, height];
    if images > 1 {
        dims.push(usize::try_from(images).map_err(|_| err("too many images"))?);
    }
    let dtype = dtype_code(kind, !big);
    let colour = channels == 1 || looks_like_colour(channels, &dtype);
    let mut facts = Vec::new();
    if sample_bytes > 1 {
        let order = if big { "big endian" } else { "little endian" };
        facts.push(field("byteOrder", J::Str(order.into())));
    }
    if offset > 0 {
        facts.push(field("skippedBytes", J::Num(offset as f64)));
    }
    if left_over > 0 {
        facts.push(field("unusedBytes", J::Num(left_over as f64)));
    }
    Ok(RawVolume {
        format: "Raw data",
        end: offset + images * image,
        plane_names: vec!["Z".into(); dims.len() - 2],
        dims,
        axes: (0, 1),
        dtype,
        shown_dtype: name.into(),
        channels,
        components: (!colour).then(Vec::new),
        offset,
        slope: 1.0,
        intercept: 0.0,
        spacing: Vec::new(),
        affine: Vec::new(),
        spatial_unit: "",
        facts,
    })
}

#[cfg(test)]
mod tests {
    use super::super::raw_volume::VolumeDataset;
    use super::super::scientific_common::SparseFile;

    fn options(layout: &str, rest: &str) -> String {
        format!(r#"{{"rawLayout":{{{layout}}}{rest}}}"#)
    }

    #[test]
    fn reads_the_layout_the_user_gave() {
        // Two images of 3 x 2, after 5 bytes to skip and with 1 to spare.
        let mut file = vec![9u8; 5];
        file.extend((0..12u16).flat_map(|n| (n * 300).to_be_bytes()));
        file.push(7);
        let layout = r#""width":3,"height":2,"type":"u2","bigEndian":true,"offset":5"#;
        let second = options(layout, r#","indices":{"Z":1}"#);
        let mut dataset = VolumeDataset::open(file.clone(), &second).unwrap();
        let plane = dataset.decode(&second).unwrap();
        assert_eq!((plane.width, plane.height, plane.channels), (3, 2, 1));
        assert_eq!(plane.data_u16, [1800, 2100, 2400, 2700, 3000, 3300]);
        assert_eq!(plane.source_numeric_type, "uint16");
        assert!(plane.metadata_json.contains(r#""unusedBytes":1"#));

        // Other answers for the same open file.
        let bytes = options(r#""width":4,"height":2,"type":"u1","channels":3"#, "");
        let plane = dataset.decode(&bytes).unwrap();
        assert_eq!((plane.width, plane.height, plane.channels), (4, 2, 3));
        assert_eq!(plane.data_u8, file[..24]);

        // Two values for each pixel are stepped through.
        let pairs = options(
            r#""width":2,"height":2,"type":"f4","channels":2,"offset":5"#,
            "",
        );
        let short = dataset.decode(&pairs).err().unwrap().to_string();
        assert!(
            short.contains("needs 32 bytes, but the file holds 25"),
            "{short}"
        );
        let pairs = options(r#""width":2,"height":2,"type":"i1","channels":2"#, "");
        let plane = dataset.decode(&pairs).unwrap();
        assert_eq!(plane.channels, 1);
        assert!(plane.metadata_json.contains("Component"));

        // The part of the file with the plane is enough.
        let part = SparseFile::new(file.len(), vec![(17, &file[17..29])]);
        let ranged = VolumeDataset::decode_ranged(&part, &second).unwrap();
        assert_eq!(ranged.data_u16, [1800, 2100, 2400, 2700, 3000, 3300]);
    }

    #[test]
    fn refuses_answers_that_make_no_sense() {
        for layout in [
            r#""height":2,"type":"u1""#,
            r#""width":0,"height":2,"type":"u1""#,
            r#""width":1.5,"height":2,"type":"u1""#,
            r#""width":2,"height":2,"type":"c8""#,
            r#""width":2,"height":2,"type":"u1","offset":-1"#,
            r#""width":2,"height":2,"type":"u1","offset":99"#,
            r#""width":2,"height":2,"type":"u1","channels":99999"#,
            r#""width":9e15,"height":9e15,"type":"f8""#,
        ] {
            assert!(
                VolumeDataset::open(vec![0; 64], &options(layout, "")).is_err(),
                "{layout}"
            );
        }
    }
}
