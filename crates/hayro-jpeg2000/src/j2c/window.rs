//! Decoding a rectangle of the image from only the code-blocks it depends on.
//!
//! A decomposition level computes every sample from its neighbours, so a part
//! of a level needs a slightly larger part of the bands below it. Cutting the
//! rectangles of all levels and bands down that way leaves a smaller tile that
//! the block decoding and the wavelet handle like any other; what is wrong at
//! the cut edges lies in the margin and is never shown.
//!
//! Not part of the published crate; see VENDORING.md.

use alloc::vec;

use super::Header;
use super::decode::DecompositionStorage;
use super::idwt::low_rect;
use super::rect::IntRect;
use super::tile::{ComponentTile, ResolutionTile, Tile};
use crate::cancel::Cancel;
use crate::error::Result;
use crate::math::ensure_allocatable;

/// How far a sample of a level depends on others: four either way for the 9/7
/// wavelet and two for the 5/3 one.
const MARGIN: u32 = 4;

/// Whether the tile holds a part of the region, if there is one.
pub(crate) fn reaches(tile: &Tile<'_>, header: &Header) -> bool {
    let Some(region) = header.size_data.region else {
        return true;
    };
    let info = &tile.component_infos[0];
    let top = info.num_resolution_levels().saturating_sub(1 + header.skipped_resolution_levels);
    let rect = ResolutionTile::new(ComponentTile::new(tile, info), top).rect;
    rect.intersect(region).area() > 0
}

/// Cut the levels and bands of a tile down to what `region` depends on.
pub(crate) fn apply(
    region: IntRect,
    header: &Header,
    storage: &mut DecompositionStorage<'_>,
    allocate_coefficients: bool,
    cancel: Cancel<'_>,
) -> Result<()> {
    let mut largest = 0;

    for component in &mut storage.tile_decompositions {
        let range = component.decompositions.clone();
        let decoded = range.len().saturating_sub(header.skipped_resolution_levels as usize);
        let decompositions = &mut storage.decompositions[range][..decoded];

        let mut wanted = region;
        let mut end = 0;
        let mut take = |rect: IntRect| {
            let start = end;
            end += rect.area() as usize;
            start..end
        };

        for decomposition in decompositions.iter_mut().rev() {
            let full = decomposition.rect;
            let wanted_here = wanted.intersect(full);
            let rect = IntRect::from_ltrb(
                wanted_here.x0.saturating_sub(MARGIN).max(full.x0),
                wanted_here.y0.saturating_sub(MARGIN).max(full.y0),
                wanted_here.x1.saturating_add(MARGIN).min(full.x1),
                wanted_here.y1.saturating_add(MARGIN).min(full.y1),
            );
            let low = low_rect(rect);
            let (hx0, hx1) = (rect.x0 / 2, rect.x1 / 2);
            let (hy0, hy1) = (rect.y0 / 2, rect.y1 / 2);
            let bands = [
                IntRect::from_ltrb(hx0, low.y0, hx1, low.y1),
                IntRect::from_ltrb(low.x0, hy0, low.x1, hy1),
                IntRect::from_ltrb(hx0, hy0, hx1, hy1),
            ];
            for (index, band) in decomposition.sub_bands.into_iter().zip(bands) {
                let sub_band = &mut storage.sub_bands[index];
                sub_band.rect = band;
                sub_band.coefficients = take(band);
            }
            decomposition.rect = rect;
            wanted = low;
        }

        let lowest = &mut storage.sub_bands[component.first_ll_sub_band];
        lowest.rect = wanted.intersect(lowest.rect);
        lowest.coefficients = take(lowest.rect);
        component.coefficient_count = end;
        largest = largest.max(end);
    }

    if allocate_coefficients {
        ensure_allocatable(largest)?;
        if storage.coefficients.is_empty() {
            storage.coefficients = vec![0.0; largest];
        } else {
            cancel.resize(&mut storage.coefficients, largest)?;
        }
    }

    Ok(())
}
