//! What the boxes of a JP2 file say beside the picture: map coordinates
//! (GeoJP2 and GMLJP2), the pixel size, Exif and XML.

use super::json_value::JsonValue;
use super::tiff::geokeys::GeoReference;
use super::xml::{parse_xml, Node};

/// GeoJP2: a one-pixel GeoTIFF that carries the georeferencing.
const GEO_TIFF: [u8; 16] = [
    0xB1, 0x4B, 0xF8, 0xBD, 0x08, 0x3D, 0x4B, 0x43, 0xA5, 0xAE, 0x8C, 0xD7, 0xD5, 0xA6, 0xCE, 0x03,
];
const EXIF: &[u8; 16] = b"JpgTiffExif->JP2";
/// More XML than this is not shown.
const MAX_XML: usize = 1 << 20;

#[derive(Default)]
pub(crate) struct Boxes {
    pub(crate) geo_reference: Option<GeoReference>,
    /// Width and height of a pixel in metres, from the capture resolution.
    pub(crate) pixel_size: Option<[f64; 2]>,
    pub(crate) exif_tags: Option<JsonValue>,
    pub(crate) xml: Vec<String>,
}

impl Boxes {
    /// `data` is a whole file; a bare codestream has no boxes.
    pub(crate) fn read(data: &[u8]) -> Self {
        let mut boxes = Self::default();
        if data.starts_with(super::jpeg2000::JP2_MAGIC) {
            boxes.walk(data, 0);
        }
        // GeoJP2 first, as GDAL prefers it.
        boxes.geo_reference = boxes
            .geo_reference
            .take()
            .or_else(|| boxes.xml.iter().find_map(|xml| from_gml(xml)));
        boxes
    }

    fn walk(&mut self, mut data: &[u8], depth: u32) {
        while let Some((kind, content, rest)) = next_box(data) {
            data = rest;
            match &kind {
                b"jp2h" | b"res " | b"asoc" if depth < 8 => self.walk(content, depth + 1),
                b"resc" => self.pixel_size = pixel_size(content),
                b"xml " if content.len() <= MAX_XML => self
                    .xml
                    .push(String::from_utf8_lossy(content).trim().to_string()),
                b"uuid" => {
                    if let Some(geo) = content.strip_prefix(&GEO_TIFF) {
                        if self.geo_reference.is_none() {
                            self.geo_reference = super::tiff::geo_reference(geo);
                        }
                    } else if let Some(exif) = content.strip_prefix(EXIF) {
                        self.exif_tags =
                            super::json_value::parse(&crate::extract_exif_tags(exif)).ok();
                    }
                }
                _ => {}
            }
        }
    }
}

type Box<'a> = ([u8; 4], &'a [u8], &'a [u8]);

/// Type, content and what follows. A box longer than the file ends with it.
fn next_box(data: &[u8]) -> Option<Box<'_>> {
    let (header, rest) = data.split_first_chunk::<8>()?;
    let [l0, l1, l2, l3, t0, t1, t2, t3] = *header;
    let kind = [t0, t1, t2, t3];
    let (length, rest) = match u32::from_be_bytes([l0, l1, l2, l3]) {
        0 => (rest.len(), rest),
        1 => {
            let (long, rest) = rest.split_first_chunk::<8>()?;
            let length = u64::from_be_bytes(*long).checked_sub(16)?;
            (usize::try_from(length).unwrap_or(usize::MAX), rest)
        }
        length => (length.checked_sub(8)? as usize, rest),
    };
    let (content, rest) = rest.split_at(length.min(rest.len()));
    Some((kind, content, rest))
}

/// The capture resolution box: vertical, then horizontal grid points per
/// metre, each a fraction and a power of ten (T.800, I.5.3.7.1).
fn pixel_size(content: &[u8]) -> Option<[f64; 2]> {
    let [a, b, c, d, e, f, g, h, vertical, horizontal] = *content.first_chunk::<10>()?;
    let per_metre = |numerator: [u8; 2], denominator: [u8; 2], exponent: u8| {
        f64::from(u16::from_be_bytes(numerator)) / f64::from(u16::from_be_bytes(denominator))
            * 10f64.powi(i32::from(exponent as i8))
    };
    let y = per_metre([a, b], [c, d], vertical);
    let x = per_metre([e, f], [g, h], horizontal);
    // One per metre is what writers put when they know nothing.
    (x.is_normal() && y.is_normal() && (x, y) != (1.0, 1.0)).then(|| [1.0 / x, 1.0 / y])
}

/// The first `RectifiedGrid` of a GMLJP2 document.
fn from_gml(xml: &str) -> Option<GeoReference> {
    if !xml.contains("RectifiedGrid") {
        return None;
    }
    let root = parse_xml(xml, "GMLJP2").ok()?;
    let grid = find(&root, "RectifiedGrid")?;
    let origin = find(grid, "origin")?;
    let position = pair(find(origin, "pos").or_else(|| find(origin, "coordinates"))?)?;
    let mut vectors = grid
        .children
        .iter()
        .filter(|node| local_name(node) == "offsetVector")
        .filter_map(pair);
    let (columns, rows) = (vectors.next()?, vectors.next()?);
    let crs = [Some(origin), origin.children.first(), Some(grid)]
        .into_iter()
        .flatten()
        .find_map(|node| node.attribute("srsName"))
        .and_then(|name| name.rsplit([':', '#', '/']).next()?.parse().ok());
    GeoReference::from_grid(crs, position, columns, rows)
}

fn local_name(node: &Node) -> &str {
    node.name.rsplit(':').next().unwrap_or(&node.name)
}

fn find<'a>(node: &'a Node, name: &str) -> Option<&'a Node> {
    if local_name(node) == name {
        return Some(node);
    }
    node.children.iter().find_map(|child| find(child, name))
}

fn pair(node: &Node) -> Option<[f64; 2]> {
    let mut numbers = node
        .text
        .split(|c: char| c.is_whitespace() || c == ',')
        .filter(|part| !part.is_empty())
        .map(str::parse);
    Some([numbers.next()?.ok()?, numbers.next()?.ok()?])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample(name: &str) -> Vec<u8> {
        let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../test-samples/jpeg2000");
        std::fs::read(format!("{folder}/{name}")).unwrap()
    }

    /// Written by GDAL; the values are what GDAL reads back.
    #[test]
    fn map_coordinates_come_from_both_kinds_of_box() {
        let utm = Boxes::read(&sample("geo_utm.jp2")).geo_reference.unwrap();
        assert_eq!(
            utm.to_json(),
            r#"{"crs":"EPSG:32632 (WGS 84 / UTM zone 32N)","isGeographic":false,"pixelIsPoint":false,"unit":"metre","transform":[10,0,399960,0,-10,5800020]}"#
        );

        // The centre of the first pixel, half a pixel from GDAL's corner. The
        // file gives northing before easting.
        let gml = Boxes::read(&sample("geo_gml_swapped.jp2"));
        assert_eq!(
            gml.geo_reference.unwrap().to_json(),
            r#"{"crs":"EPSG:31468","isGeographic":false,"pixelIsPoint":true,"transform":[0.2,0,4468000.1,0,-0.2,5332999.9]}"#
        );
        assert!(gml.xml[0].contains("RectifiedGrid"));

        let degrees = Boxes::read(&sample("geo_gml_degrees.jp2"));
        assert_eq!(
            degrees.geo_reference.unwrap().to_json(),
            r#"{"crs":"EPSG:4326 (WGS 84)","isGeographic":true,"pixelIsPoint":true,"transform":[0.001,0,11.2505,0,-0.0005,48.49975]}"#
        );
    }

    #[test]
    fn the_capture_resolution_gives_the_pixel_size() {
        // 11811 pixels per metre are 300 per inch.
        let box_of = |v: u16, h: u16, e: u8| {
            let mut content = Vec::new();
            for value in [v, 1, h, 1] {
                content.extend(value.to_be_bytes());
            }
            content.extend([e, e]);
            content
        };
        let [x, y] = pixel_size(&box_of(11811, 23622, 0)).unwrap();
        assert!((x - 0.0254 / 600.0).abs() < 1e-9 && (y - 0.0254 / 300.0).abs() < 1e-9);
        assert_eq!(pixel_size(&box_of(5, 5, 0xFF)), Some([2.0, 2.0]));
        assert_eq!(pixel_size(&box_of(1, 1, 0)), None);
        assert_eq!(pixel_size(&box_of(0, 5, 0)), None);
        assert_eq!(pixel_size(&[0; 9]), None);
    }

    #[test]
    fn damaged_boxes_are_no_error() {
        let data = sample("geo_utm.jp2");
        for cut in 0..data.len() {
            Boxes::read(&data[..cut]);
        }
    }
}
