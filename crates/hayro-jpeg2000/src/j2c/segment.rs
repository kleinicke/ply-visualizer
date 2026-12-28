use alloc::boxed::Box;

use super::build::Segment;
use super::codestream::markers::{EPH, SOP};
use super::codestream::{ComponentInfo, Header};
use super::decode::{DecodeReport, DecompositionStorage, SubBandIter};
use super::progression::ProgressionData;
use super::tile::{Tile, TilePart};
use crate::cancel::Cancel;
use crate::error::{DecodingError, Result, TileError, bail};
use crate::reader::BitReader;

pub(crate) const MAX_BITPLANE_COUNT: u8 = 32;

pub(crate) fn parse<'a, 'b>(
    tile: &'b Tile<'a>,
    mut progression_iterator: Box<dyn Iterator<Item = ProgressionData> + '_>,
    header: &Header,
    storage: &mut DecompositionStorage<'a>,
    report: &mut DecodeReport,
    cancel: Cancel<'_>,
) -> Result<()> {
    if tile.num_layers > 1
        && tile
            .component_infos
            .iter()
            .any(|c| c.code_block_style().high_throughput)
    {
        bail!(DecodingError::UnsupportedFeature(
            "HTJ2K with more than one quality layer"
        ));
    }

    let mut damaged = false;

    for tile_part in &tile.tile_parts {
        if parse_inner(
            tile_part.clone(),
            &mut progression_iterator,
            &tile.component_infos,
            storage,
            cancel,
        )?
        .is_none()
        {
            if header.strict {
                bail!(TileError::Invalid);
            }

            // The packets of later tile-parts no longer line up with the
            // progression.
            damaged = true;
            break;
        }
    }

    // An encoder may leave packets out; a file that also ends too early was
    // cut short.
    if damaged
        || tile.tile_parts.is_empty()
        || (tile.truncated && progression_iterator.next().is_some())
    {
        report.incomplete_tiles += 1;
    }

    Ok(())
}

fn parse_inner<'a>(
    mut tile_part: TilePart<'a>,
    progression_iterator: &mut dyn Iterator<Item = ProgressionData>,
    component_infos: &[ComponentInfo],
    storage: &mut DecompositionStorage<'a>,
    cancel: Cancel<'_>,
) -> Result<Option<()>> {
    while !tile_part.header().at_end() {
        cancel.check()?;

        // Bytes after the last packet are padding.
        let Some(progression_data) = progression_iterator.next() else {
            break;
        };
        let component_info = &component_infos[progression_data.component as usize];
        let sub_bands = storage.tile_decompositions[progression_data.component as usize]
            .sub_band_iter(progression_data.resolution, &storage.decompositions);

        if parse_packet(
            &mut tile_part,
            &progression_data,
            sub_bands.clone(),
            component_info,
            storage,
        )
        .is_none()
        {
            drop_missing_data(&progression_data, sub_bands, storage);

            return Ok(None);
        }
    }

    Ok(Some(()))
}

fn parse_packet<'a>(
    tile_part: &mut TilePart<'a>,
    progression_data: &ProgressionData,
    sub_band_iter: SubBandIter,
    component_info: &ComponentInfo,
    storage: &mut DecompositionStorage<'a>,
) -> Option<()> {
    let body_reader = tile_part.body();

    if component_info.coding_style.flags.may_use_sop_markers()
        && body_reader.peek_marker() == Some(SOP)
    {
        body_reader.read_marker().ok()?;
        body_reader.skip_bytes(4)?;
    }

    let header_reader = tile_part.header();

    let zero_length = header_reader.read_bits_with_stuffing(1)? == 0;

    if !zero_length {
        for sub_band in sub_band_iter.clone() {
            resolve_segments(
                sub_band,
                progression_data,
                header_reader,
                storage,
                component_info,
            )?;
        }
    }

    header_reader.align();

    if component_info.coding_style.flags.uses_eph_marker()
        && header_reader.read_marker().ok()? != EPH
    {
        return None;
    }

    let body_reader = tile_part.body();

    if !zero_length {
        for sub_band in sub_band_iter {
            let sub_band = &mut storage.sub_bands[sub_band];
            let precinct = &mut storage.precincts[sub_band.precincts.clone()]
                [progression_data.precinct as usize];
            let code_blocks = &mut storage.code_blocks[precinct.code_blocks.clone()];

            for code_block in code_blocks {
                let layer = &mut storage.layers[code_block.layers.clone()]
                    [progression_data.layer_num as usize];

                if let Some(segments) = layer.segments.clone() {
                    let segments = &mut storage.segments[segments.clone()];

                    for segment in segments {
                        segment.data = body_reader.read_bytes(segment.data_length as usize)?;
                    }
                }
            }
        }
    }

    Some(())
}

/// Take the coding passes of a damaged packet whose bytes were not reached back
/// out of its code-blocks, which then stop at the previous layer.
fn drop_missing_data(
    progression_data: &ProgressionData,
    sub_bands: SubBandIter,
    storage: &mut DecompositionStorage<'_>,
) {
    for sub_band in sub_bands {
        let precincts = storage.sub_bands[sub_band].precincts.clone();
        let Some(precinct) = storage.precincts[precincts].get(progression_data.precinct as usize)
        else {
            continue;
        };

        for code_block in &mut storage.code_blocks[precinct.code_blocks.clone()] {
            let layer = &storage.layers[code_block.layers.clone()]
                [progression_data.layer_num as usize];
            let Some(segments) = layer.segments.clone() else {
                continue;
            };

            for segment in &mut storage.segments[segments] {
                if segment.data.len() < segment.data_length as usize {
                    code_block.number_of_coding_passes -= segment.coding_pases;
                    segment.coding_pases = 0;
                    segment.data_length = 0;
                    segment.data = &[];
                }
            }
        }
    }
}

fn resolve_segments(
    sub_band_dx: usize,
    progression_data: &ProgressionData,
    reader: &mut BitReader<'_>,
    storage: &mut DecompositionStorage<'_>,
    component_info: &ComponentInfo,
) -> Option<()> {
    const MAX_CODING_PASSES: u8 = 1 + 3 * (MAX_BITPLANE_COUNT - 1);

    let sub_band = &storage.sub_bands[sub_band_dx];
    let precincts = &mut storage.precincts[sub_band.precincts.clone()];
    let precinct = precincts.get_mut(progression_data.precinct as usize)?;
    let code_blocks = &mut storage.code_blocks[precinct.code_blocks.clone()];

    for code_block in code_blocks {
        let is_included = if code_block.has_been_included {
            reader.read_bits_with_stuffing(1)? == 1
        } else {
            precinct.code_inclusion_tree.read(
                code_block.x_idx,
                code_block.y_idx,
                reader,
                progression_data.layer_num as u32 + 1,
                &mut storage.tag_tree_nodes,
            )? <= progression_data.layer_num as u32
        };

        if !is_included {
            continue;
        }

        let layer =
            &mut storage.layers[code_block.layers.clone()][progression_data.layer_num as usize];

        let included_first_time = is_included && !code_block.has_been_included;

        if included_first_time {
            code_block.missing_bit_planes = precinct.zero_bitplane_tree.read(
                code_block.x_idx,
                code_block.y_idx,
                reader,
                u32::MAX,
                &mut storage.tag_tree_nodes,
            )? as u8;
        }

        code_block.has_been_included |= is_included;

        if component_info.code_block_style().high_throughput {
            let passes = decode_num_ht_coding_passes(reader)
                .filter(|passes| included_first_time && *passes <= MAX_CODING_PASSES)?;
            let start = storage.segments.len();
            let parsed = parse_ht_segment_lengths(
                reader,
                passes,
                code_block.missing_bit_planes,
                &mut code_block.l_block,
            )?;

            code_block.missing_bit_planes = parsed.missing_bit_planes;
            storage.segments.push(Segment {
                idx: 0,
                coding_pases: 1,
                data_length: parsed.cleanup_length,
                data: &[],
            });

            if parsed.actual_passes > 1 {
                storage.segments.push(Segment {
                    idx: 1,
                    coding_pases: parsed.actual_passes - 1,
                    data_length: parsed.refinement_length,
                    data: &[],
                });
            }

            layer.segments = Some(start..storage.segments.len());
            code_block.number_of_coding_passes = parsed.actual_passes;
            code_block.non_empty_layer_count += 1;

            continue;
        }

        let added_coding_passes = if reader.peak_bits_with_stuffing(9) == Some(0x1ff) {
            reader.read_bits_with_stuffing(9)?;
            reader.read_bits_with_stuffing(7)? + 37
        } else if reader.peak_bits_with_stuffing(4) == Some(0x0f) {
            reader.read_bits_with_stuffing(4)?;
            reader.read_bits_with_stuffing(5)? + 6
        } else if reader.peak_bits_with_stuffing(4) == Some(0b1110) {
            reader.read_bits_with_stuffing(4)?;
            5
        } else if reader.peak_bits_with_stuffing(4) == Some(0b1101) {
            reader.read_bits_with_stuffing(4)?;
            4
        } else if reader.peak_bits_with_stuffing(4) == Some(0b1100) {
            reader.read_bits_with_stuffing(4)?;
            3
        } else if reader.peak_bits_with_stuffing(2) == Some(0b10) {
            reader.read_bits_with_stuffing(2)?;
            2
        } else if reader.peak_bits_with_stuffing(1) == Some(0) {
            reader.read_bits_with_stuffing(1)?;
            1
        } else {
            return None;
        } as u8;

        let mut k = 0;

        while reader.read_bits_with_stuffing(1)? == 1 {
            k += 1;
        }

        code_block.l_block += k;

        let previous_layers_passes = code_block.number_of_coding_passes;
        let cumulative_passes = previous_layers_passes.checked_add(added_coding_passes)?;

        if cumulative_passes > MAX_CODING_PASSES {
            return None;
        }

        let get_segment_idx = |pass_idx: u8| {
            if component_info.code_block_style().termination_on_each_pass {
                u16::from(pass_idx)
            } else if component_info
                .code_block_style()
                .selective_arithmetic_coding_bypass
            {
                u16::from(segment_idx_for_bypass(pass_idx))
            } else {
                code_block.non_empty_layer_count
            }
        };

        let start = storage.segments.len();

        let mut push_segment = |segment: u16, coding_passes_for_segment: u8| {
            let length = {
                assert!(coding_passes_for_segment > 0);

                let length_bits = code_block.l_block + coding_passes_for_segment.ilog2();
                reader.read_bits_with_stuffing(length_bits as u8)
            }?;

            storage.segments.push(Segment {
                idx: segment,
                data_length: length,
                coding_pases: coding_passes_for_segment,
                data: &[],
            });

            Some(())
        };

        let mut last_segment = get_segment_idx(previous_layers_passes);
        let mut coding_passes_for_segment = 0;

        for coding_pass in previous_layers_passes..cumulative_passes {
            let segment = get_segment_idx(coding_pass);

            if segment != last_segment {
                push_segment(last_segment, coding_passes_for_segment)?;
                last_segment = segment;
                coding_passes_for_segment = 1;
            } else {
                coding_passes_for_segment += 1;
            }
        }

        if coding_passes_for_segment > 0 {
            push_segment(last_segment, coding_passes_for_segment)?;
        }

        let end = storage.segments.len();
        layer.segments = Some(start..end);
        code_block.number_of_coding_passes += added_coding_passes;
        code_block.non_empty_layer_count += 1;
    }

    Some(())
}

fn segment_idx_for_bypass(pass_idx: u8) -> u8 {
    if pass_idx < 10 {
        0
    } else {
        1 + (2 * ((pass_idx - 10) / 3)) + (if ((pass_idx - 10) % 3) == 2 { 1 } else { 0 })
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct ParsedHtSegments {
    actual_passes: u8,
    missing_bit_planes: u8,
    cleanup_length: u32,
    refinement_length: u32,
}

fn decode_num_ht_coding_passes(reader: &mut BitReader<'_>) -> Option<u8> {
    let mut num_passes = 1u32;

    if reader.read_bits_with_stuffing(1)? == 1 {
        num_passes = 2;

        if reader.read_bits_with_stuffing(1)? == 1 {
            let extension = reader.read_bits_with_stuffing(2)?;
            num_passes = 3 + extension;

            if extension == 3 {
                let extension = reader.read_bits_with_stuffing(5)?;
                num_passes = 6 + extension;

                if extension == 31 {
                    num_passes = 37 + reader.read_bits_with_stuffing(7)?;
                }
            }
        }
    }

    u8::try_from(num_passes).ok()
}

fn read_lblock_increment(reader: &mut BitReader<'_>) -> Option<u32> {
    let mut increment = 0;

    while reader.read_bits_with_stuffing(1)? == 1 {
        increment += 1;
    }

    Some(increment)
}

fn parse_ht_segment_lengths(
    reader: &mut BitReader<'_>,
    raw_num_passes: u8,
    missing_bit_planes: u8,
    l_block: &mut u32,
) -> Option<ParsedHtSegments> {
    let placeholder_groups = u32::from(raw_num_passes.saturating_sub(1)) / 3;
    let missing_bit_planes = missing_bit_planes.checked_add(placeholder_groups as u8)?;
    let placeholder_passes = (placeholder_groups * 3) as u8;
    let actual_passes = raw_num_passes.checked_sub(placeholder_passes)?;

    *l_block = l_block.checked_add(read_lblock_increment(reader)?)?;

    let cleanup_length_bits = *l_block + (u32::from(placeholder_passes) + 1).ilog2();
    let cleanup_length = reader.read_bits_with_stuffing(cleanup_length_bits as u8)?;

    if !(2..65535).contains(&cleanup_length) {
        return None;
    }

    let refinement_length = if actual_passes > 1 {
        let length_bits = *l_block + if actual_passes > 2 { 1 } else { 0 };
        let length = reader.read_bits_with_stuffing(length_bits as u8)?;

        if length >= 2047 {
            return None;
        }

        length
    } else {
        0
    };

    Some(ParsedHtSegments {
        actual_passes,
        missing_bit_planes,
        cleanup_length,
        refinement_length,
    })
}
