//! What the images in a TIFF file actually ARE, as opposed to how many there
//! are.
//!
//! A multi-page TIFF and a pyramidal one (a Cloud-Optimized GeoTIFF, a
//! whole-slide image) look identical to a plain IFD count: both are a chain of
//! images. They are not the same thing. A COG's later IFDs are the SAME scene
//! at half, quarter and eighth resolution — showing them as "page 2 of 4"
//! invites the reader to treat a downsampled duplicate as separate data, and
//! hides the pyramid that makes the file fast to open.
//!
//! TIFF says which is which in NewSubfileType (tag 254): bit 0 marks a reduced-
//! resolution version of another image in the file, bit 2 a transparency mask.
//! Slide scanners do not follow it: Aperio writes 0 on every level of the scan
//! and sets bit 0 on the photos of the label and the whole slide. So the bit
//! only counts when the shape agrees, and a tiled image that has the shape and
//! sample layout of an earlier tiled one at a smaller size is a level of it
//! without the bit. Pages of one size are never mistaken for a pyramid.
//!
//! Not covered: overviews hung off tag 330 (SubIFDs) instead of the main IFD
//! chain. They are reported as present (`sub_ifd_count`) but cannot be selected
//! — pages are addressed by their index in the chain. GDAL's COG driver writes
//! the main chain, which is the case this serves.

use super::directory::{self as tag, TiffFile};
use crate::formats::metadata::json_escape;

/// NewSubfileType bit 0: this image is a reduced-resolution version of another
/// image in the file.
pub(super) const SUBFILE_REDUCED_RESOLUTION: u64 = 1;
/// NewSubfileType bit 2: this image is a transparency mask for another image.
pub(super) const SUBFILE_TRANSPARENCY_MASK: u64 = 4;

/// How one IFD relates to the rest of the file.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TiffPageKind {
    /// A page in its own right: the file's first image, or a genuinely
    /// separate one (a second timepoint, a second channel, a second scan).
    Image,
    /// A downsampled copy of an earlier page — a pyramid level.
    Overview,
    /// A transparency/coverage mask for an earlier page.
    Mask,
}

impl TiffPageKind {
    fn as_str(self) -> &'static str {
        match self {
            TiffPageKind::Image => "image",
            TiffPageKind::Overview => "overview",
            TiffPageKind::Mask => "mask",
        }
    }
}

#[derive(Debug, Clone)]
pub struct TiffPageInfo {
    /// Index in the main IFD chain — the same numbering `decode_tiff_page`
    /// takes, so a caller can act on this directly.
    pub index: u32,
    pub width: u32,
    pub height: u32,
    pub samples_per_pixel: u32,
    /// Raw NewSubfileType value (0 when the tag is absent).
    pub subfile_type: u64,
    pub kind: TiffPageKind,
    /// For an overview or mask, the page it belongs to. TIFF does not record
    /// this, so it is the nearest preceding full image that fits, which is how
    /// both GDAL and libtiff read a chain. See `classify_pages`.
    pub parent: Option<u32>,
    /// Linear downsample factor against the parent, rounded: 2 for a half-size
    /// overview. Only meaningful for `Overview`.
    pub reduction: u32,
    /// Overviews hung off THIS page via SubIFDs (tag 330), which are counted
    /// but not addressable. See the module comment.
    pub sub_ifd_count: u32,
    /// The smallest independently decodable unit of this level: a tile, or the
    /// full width by RowsPerStrip. A region read costs whole blocks, so this is
    /// what a caller snaps a requested rectangle to.
    pub block_width: u32,
    pub block_height: u32,
}

/// What one directory says about its image, before it is related to the others.
#[derive(Debug, Clone, Copy, Default)]
pub struct TiffPageFacts {
    pub width: u32,
    pub height: u32,
    pub samples_per_pixel: u32,
    pub bits_per_sample: u32,
    pub photometric: u32,
    pub subfile_type: u64,
    /// Zero for a stripped image.
    pub tile_width: u32,
    pub tile_length: u32,
    /// Zero when the tag is absent: the whole image is one strip.
    pub rows_per_strip: u32,
    pub sub_ifd_count: u32,
    /// The page that lists this image among its SubIFDs. Such images come after
    /// the main chain, so that its numbering stays as in the file.
    pub parent: Option<u32>,
}

impl TiffPageFacts {
    fn tiled(&self) -> bool {
        self.tile_width > 0 && self.tile_length > 0
    }

    /// Whether this is `full` at a smaller size: both axes shrunk by the same
    /// factor. Writers round every level differently, so each axis may be off
    /// by a pixel or two percent.
    fn has_shape_of(&self, full: &Self) -> bool {
        if self.width == 0
            || self.height == 0
            || self.width > full.width
            || self.height > full.height
            || (self.width, self.height) == (full.width, full.height)
        {
            return false;
        }
        let close = |a: u32, full_a: u32, b: u32, full_b: u32| {
            let expected = f64::from(full_b) * f64::from(a) / f64::from(full_a);
            (f64::from(b) - expected).abs() <= 1.0 + 0.02 * expected
        };
        close(self.width, full.width, self.height, full.height)
            || close(self.height, full.height, self.width, full.width)
    }

    /// Whether this unmarked image is a level of `full` all the same.
    fn is_unmarked_level_of(&self, full: &Self) -> bool {
        self.tiled()
            && full.tiled()
            && self.samples_per_pixel == full.samples_per_pixel
            && self.bits_per_sample == full.bits_per_sample
            && self.photometric == full.photometric
            && u64::from(self.width) * 3 <= u64::from(full.width) * 2
            && self.has_shape_of(full)
    }
}

/// Relate the images of a chain to each other.
pub fn classify_pages(facts: &[TiffPageFacts]) -> Vec<TiffPageInfo> {
    let mut pages: Vec<TiffPageInfo> = Vec::with_capacity(facts.len());
    // Full images so far, so a long stack is not searched from its start for
    // every page.
    let mut images: Vec<usize> = Vec::new();
    // The run of neighbours of one size and type: its start, and its length.
    let mut run = (0usize, 0usize);
    for (index, page) in facts.iter().enumerate() {
        let alike = |other: &TiffPageFacts| {
            (other.width, other.height, other.subfile_type)
                == (page.width, page.height, page.subfile_type)
        };
        if index >= run.0 + run.1 {
            run = (
                index,
                facts[index..].iter().take_while(|o| alike(o)).count(),
            );
        }
        let mask = page.subfile_type & SUBFILE_TRANSPARENCY_MASK != 0;
        let reduced = page.subfile_type & SUBFILE_REDUCED_RESOLUTION != 0;
        // The parent of a level is the nearest preceding image it is a smaller
        // version of. Files that store channels as planes write all full planes,
        // then all planes of the next level: the n-th of a run of equal levels
        // belongs to the n-th of an equally long run of images.
        let level_parent = || {
            let fits = |&&image: &&usize| {
                if reduced {
                    page.has_shape_of(&facts[image])
                } else {
                    page.is_unmarked_level_of(&facts[image])
                }
            };
            let nearest = *images.iter().rev().take(MAX_LEVEL_SEARCH).find(fits)?;
            let position = images.iter().rposition(|&image| image == nearest)?;
            let same = images[..=position]
                .iter()
                .rev()
                .take(run.1)
                .take_while(|&&image| {
                    (facts[image].width, facts[image].height)
                        == (facts[nearest].width, facts[nearest].height)
                })
                .count();
            Some(if same == run.1 {
                images[position + 1 - run.1 + (index - run.0)]
            } else {
                nearest
            })
        };
        let listed = page.parent.map(|parent| parent as usize);
        let (kind, parent) = if let Some(parent) = listed.filter(|&parent| parent < index) {
            (TiffPageKind::Overview, Some(parent))
        } else if images.is_empty() {
            // Nothing precedes the first image for it to be a reduction of.
            (TiffPageKind::Image, None)
        } else if mask {
            (TiffPageKind::Mask, images.last().copied())
        } else {
            match level_parent() {
                Some(parent) => (TiffPageKind::Overview, Some(parent)),
                // Marked as reduced, but of another shape than every image
                // before it: the photo of a slide's label, not a level.
                None => (TiffPageKind::Image, None),
            }
        };
        if kind == TiffPageKind::Image {
            images.push(index);
        }
        let reduction = match (kind, parent) {
            (TiffPageKind::Overview, Some(parent)) => {
                ((f64::from(facts[parent].width) / f64::from(page.width)).round() as u32).max(1)
            }
            _ => 1,
        };
        let (block_width, block_height) = if page.tiled() {
            (page.tile_width, page.tile_length)
        } else if page.rows_per_strip > 0 {
            (page.width, page.rows_per_strip)
        } else {
            // A strip spans the full width; RowsPerStrip defaults to the whole
            // image, which is exactly the "one block" case a caller must know
            // about: there is nothing smaller to read.
            (page.width, page.height)
        };
        pages.push(TiffPageInfo {
            index: index as u32,
            width: page.width,
            height: page.height,
            samples_per_pixel: page.samples_per_pixel,
            subfile_type: page.subfile_type,
            kind,
            parent: parent.map(|value| value as u32),
            reduction,
            sub_ifd_count: page.sub_ifd_count,
            block_width,
            block_height,
        });
    }
    pages
}

/// How many preceding images are compared with a page. Stacks hold thousands
/// of images; the parent of a level is near.
const MAX_LEVEL_SEARCH: usize = 256;

/// Walk the main IFD chain and classify every image in it.
///
/// Reads headers only — no pixel data — so this stays cheap enough to run on
/// every open. A file whose chain cannot be walked yields what was read before
/// the failure rather than an error: a partial directory still beats none.
pub fn page_directory(data: &[u8]) -> Vec<TiffPageInfo> {
    let Ok(file) = TiffFile::open(data) else {
        return Vec::new();
    };
    let facts: Vec<TiffPageFacts> = file
        .pages()
        .map(|page| TiffPageFacts {
            width: page.number(tag::IMAGE_WIDTH, 0),
            height: page.number(tag::IMAGE_LENGTH, 0),
            samples_per_pixel: page.number(tag::SAMPLES_PER_PIXEL, 1),
            bits_per_sample: page.number(tag::BITS_PER_SAMPLE, 1),
            photometric: page.number(tag::PHOTOMETRIC, 1),
            subfile_type: page.uint(tag::NEW_SUBFILE_TYPE).unwrap_or(0),
            tile_width: page.number(tag::TILE_WIDTH, 0),
            tile_length: page.number(tag::TILE_LENGTH, 0),
            rows_per_strip: page.number(tag::ROWS_PER_STRIP, 0),
            sub_ifd_count: page
                .uints(tag::SUB_IFDS)
                .map_or(0, |offsets| offsets.len() as u32),
            parent: None,
        })
        .take_while(|facts| facts.width > 0 && facts.height > 0)
        .collect();
    classify_pages(&facts)
}

/// The same directory as a JSON array, for the JavaScript side. Shares the
/// carrier convention of `all_tags_json` and `geo_json`: one string field on
/// the decode result, parsed once by the caller.
pub fn page_directory_json(data: &[u8]) -> String {
    page_directory_json_with_rows(data, None)
}

/// For a generated preview only, report the independently accessible band
/// height for display and picking. The stored TIFF tags remain unchanged.
pub(crate) fn page_directory_json_with_rows(data: &[u8], rows: Option<u32>) -> String {
    let mut pages = page_directory(data);
    if let (Some(rows), [page]) = (rows, pages.as_mut_slice()) {
        page.block_height = rows;
    }
    if pages.is_empty() {
        return String::new();
    }
    pages_json(&pages)
}

pub(crate) fn pages_json(pages: &[TiffPageInfo]) -> String {
    let entries: Vec<String> = pages
        .iter()
        .map(|page| {
            format!(
                "{{\"index\":{},\"width\":{},\"height\":{},\"samplesPerPixel\":{},\
                 \"subfileType\":{},\"kind\":\"{}\",\"parent\":{},\"reduction\":{},\
                 \"subIfdCount\":{},\"blockWidth\":{},\"blockHeight\":{}}}",
                page.index,
                page.width,
                page.height,
                page.samples_per_pixel,
                page.subfile_type,
                json_escape(page.kind.as_str()),
                page.parent
                    .map(|value| value.to_string())
                    .unwrap_or_else(|| "null".to_string()),
                page.reduction,
                page.sub_ifd_count,
                page.block_width,
                page.block_height,
            )
        })
        .collect();
    format!("[{}]", entries.join(","))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A file with one image reports one page and no pyramid, so callers can
    /// treat "one entry" as the ordinary case without special-casing.
    #[test]
    fn single_image_is_one_page() {
        let data = std::fs::read("../../test-samples/geotiff_wgs84.tif").unwrap();
        let pages = page_directory(&data);
        assert_eq!(pages.len(), 1);
        assert_eq!(pages[0].kind, TiffPageKind::Image);
        assert_eq!(pages[0].parent, None);
    }

    /// The first IFD is a page even when it claims to be a reduction: there is
    /// nothing before it for it to be a reduction of.
    #[test]
    fn first_ifd_is_always_a_page() {
        let data = std::fs::read("../../test-samples/multipage_rgb_depth_mask.tif").unwrap();
        let pages = page_directory(&data);
        assert!(!pages.is_empty());
        assert_eq!(pages[0].kind, TiffPageKind::Image);
    }

    /// The case from issue #12: a pyramidal COG must read as ONE image with
    /// overviews, not as several pages of unrelated data.
    #[test]
    fn cog_overviews_are_not_pages() {
        let data = std::fs::read("../../test-samples/cog_2band_pyramid.tif").unwrap();
        let pages = page_directory(&data);
        assert_eq!(pages.len(), 3);
        assert_eq!(pages[0].kind, TiffPageKind::Image);
        assert_eq!(pages[0].samples_per_pixel, 2);
        assert!(pages[1..]
            .iter()
            .all(|page| page.kind == TiffPageKind::Overview));
        assert!(pages[1..].iter().all(|page| page.parent == Some(0)));
        assert_eq!(pages[1].reduction, 2);
        assert_eq!(pages[2].reduction, 4);
        // Block geometry per level, which is what a region read snaps to.
        assert_eq!((pages[0].block_width, pages[0].block_height), (128, 128));
    }

    /// A stripped file has no tiles; its block is the full width by
    /// RowsPerStrip, and a caller must be able to tell the difference.
    #[test]
    fn stripped_pages_report_strip_geometry() {
        let data = std::fs::read("../../test-samples/deflate_pred3_f32.tif").unwrap();
        let pages = page_directory(&data);
        assert_eq!(pages.len(), 1);
        assert_eq!(
            pages[0].block_width, pages[0].width,
            "a strip spans the width"
        );
        assert!(pages[0].block_height >= 1 && pages[0].block_height <= pages[0].height);
    }

    /// A genuinely multi-page file keeps every page a page. The tag drives the
    /// classification, so same-sized pages are never read as a pyramid and
    /// differently-sized ones are never read as one either.
    #[test]
    fn plain_multipage_stays_pages() {
        let data = std::fs::read("../../test-samples/multipage_rgb_depth_mask.tif").unwrap();
        let pages = page_directory(&data);
        assert_eq!(pages.len(), 3);
        assert!(pages.iter().all(|page| page.kind == TiffPageKind::Image));
        assert!(pages.iter().all(|page| page.parent.is_none()));
    }

    /// A transparency mask is neither a page nor an overview; conflating it
    /// with either would offer the reader a 1-bit image as data.
    #[test]
    fn transparency_mask_is_its_own_kind() {
        let data = std::fs::read("../../test-samples/cog_rgb_mask.tif").unwrap();
        let pages = page_directory(&data);
        assert_eq!(pages.len(), 2);
        assert_eq!(pages[0].kind, TiffPageKind::Image);
        assert_eq!(pages[1].kind, TiffPageKind::Mask);
        assert_eq!(pages[1].parent, Some(0));
    }

    fn page(width: u32, height: u32, tile: u32, subfile_type: u64) -> TiffPageFacts {
        TiffPageFacts {
            width,
            height,
            samples_per_pixel: 3,
            bits_per_sample: 8,
            photometric: 2,
            subfile_type,
            tile_width: tile,
            tile_length: tile,
            rows_per_strip: 16,
            ..TiffPageFacts::default()
        }
    }

    fn parents(facts: &[TiffPageFacts]) -> Vec<Option<u32>> {
        classify_pages(facts)
            .iter()
            .map(|page| page.parent)
            .collect()
    }

    /// Aperio leaves every level unmarked and marks the label and the macro
    /// photo as reduced images.
    #[test]
    fn aperio_levels_are_overviews_and_photos_are_pages() {
        let facts = [
            page(46000, 32914, 240, 0),
            page(1024, 732, 0, 0),
            page(11500, 8228, 240, 0),
            page(2875, 2057, 240, 0),
            page(387, 463, 0, 1),
            page(1280, 431, 0, 9),
        ];
        assert_eq!(parents(&facts), [None, None, Some(0), Some(0), None, None]);
        let pages = classify_pages(&facts);
        assert_eq!((pages[2].reduction, pages[3].reduction), (4, 16));
        assert_eq!(
            (pages[4].kind, pages[5].kind),
            (TiffPageKind::Image, TiffPageKind::Image)
        );
    }

    /// One run of planes per level, as in QPTIFF: the n-th reduced plane
    /// belongs to the n-th channel, not to the thumbnail before it.
    #[test]
    fn planes_stored_level_by_level_keep_their_channel() {
        let plane = |width, height, subfile_type| TiffPageFacts {
            samples_per_pixel: 1,
            ..page(width, height, 512, subfile_type)
        };
        let facts = [
            plane(8000, 6000, 0),
            plane(8000, 6000, 0),
            plane(8000, 6000, 0),
            page(500, 375, 0, 0),
            plane(4000, 3000, 1),
            plane(4000, 3000, 1),
            plane(4000, 3000, 1),
            plane(2000, 1500, 1),
            plane(2000, 1500, 1),
            plane(2000, 1500, 1),
        ];
        let expected = [0, 1, 2, 0, 1, 2].map(Some);
        assert_eq!(parents(&facts)[..4], [None; 4]);
        assert_eq!(parents(&facts)[4..], expected);
    }

    /// Each page followed by its own levels, as GDAL and libtiff write them.
    #[test]
    fn levels_after_each_page_belong_to_that_page() {
        let facts = [
            page(1000, 600, 256, 0),
            page(500, 300, 256, 1),
            page(1000, 600, 256, 0),
            page(500, 300, 256, 1),
        ];
        assert_eq!(parents(&facts), [None, Some(0), None, Some(2)]);
    }

    /// Two scans of different sizes, or tiled images of unlike samples, are
    /// separate pages. Only a shape that agrees makes a level.
    #[test]
    fn unrelated_smaller_images_stay_pages() {
        let scans = [page(400, 560, 0, 0), page(200, 280, 0, 0)];
        assert_eq!(parents(&scans), [None, None]);
        let mut gray = page(2300, 1646, 240, 0);
        gray.samples_per_pixel = 1;
        assert_eq!(parents(&[page(4600, 3291, 240, 0), gray]), [None, None]);
        let other_shape = page(2300, 2300, 240, 0);
        assert_eq!(
            parents(&[page(4600, 3291, 240, 0), other_shape]),
            [None, None]
        );
        let similar_size = page(4100, 2933, 240, 0);
        assert_eq!(
            parents(&[page(4600, 3291, 240, 0), similar_size]),
            [None, None]
        );
    }

    /// The smallest levels of a narrow image round far from its shape.
    #[test]
    fn rounded_levels_keep_their_parent() {
        let facts = [
            page(10000, 10, 256, 0),
            page(5000, 5, 256, 1),
            page(78, 1, 256, 1),
            page(5, 1, 256, 1),
        ];
        assert_eq!(parents(&facts), [None, Some(0), Some(0), Some(0)]);
    }

    #[test]
    fn json_is_empty_for_a_non_tiff() {
        assert_eq!(page_directory_json(b"not a tiff at all"), "");
    }
}
