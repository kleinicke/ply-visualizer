//! The frames of an animated PNG as whole pictures, at the depth the file
//! stores: each `fcTL` region is laid over the frames before it.

use super::png::{channel_count, output_buffer_size, png_color_type_to_u32};
use crate::{DecodeError, PngResult};
use png::{BlendOp, DisposeOp};
use std::io::Cursor;
use std::sync::Arc;

type Reader = png::Reader<Cursor<Arc<[u8]>>>;

/// The part of the picture one frame covers.
#[derive(Clone, Copy)]
struct Region {
    x: usize,
    y: usize,
    width: usize,
    height: usize,
}

/// What `dispose_op` asks for before the next frame is drawn.
enum Dispose {
    Keep,
    Clear(Region),
    Restore(Region, Vec<u16>),
}

/// Reads frames in any order. The next one continues from the frame before it;
/// an earlier one starts over, since every frame builds on its predecessors.
pub struct PngAnimation {
    data: Arc<[u8]>,
    frames: u32,
    reader: Option<Reader>,
    /// Index of the frame the reader delivers next.
    next: u32,
    /// The picture so far, interleaved, and what to undo before the next frame.
    canvas: Vec<u16>,
    dispose: Dispose,
    /// The file has no alpha, but a frame clears a part of the picture.
    adds_alpha: bool,
}

fn png_error(error: &png::DecodingError) -> DecodeError {
    DecodeError::new(format!("Failed to read the animated PNG: {error}"))
}

fn open(data: Arc<[u8]>) -> Result<Reader, DecodeError> {
    let limits = png::Limits {
        bytes: 512 * 1024 * 1024,
    };
    let mut decoder = png::Decoder::new_with_limits(Cursor::new(data), limits);
    decoder.set_transformations(png::Transformations::EXPAND);
    // As for still images: a wrong checksum alone does not cost the picture.
    decoder.ignore_checksums(true);
    decoder.read_info().map_err(|error| png_error(&error))
}

/// Whether some frame is cleared to transparent after it was shown.
fn clears_background(data: &[u8]) -> bool {
    let mut at = 8;
    let mut first = true;
    while let Some(head) = data.get(at..at + 8) {
        let size = u32::from_be_bytes([head[0], head[1], head[2], head[3]]) as usize;
        if &head[4..8] == b"fcTL" {
            // Restoring what was below the first frame clears it too.
            let dispose = data.get(at + 8 + 24);
            if dispose == Some(&1) || (first && dispose == Some(&2)) {
                return true;
            }
            first = false;
        }
        let Some(next) = at.checked_add(size).and_then(|end| end.checked_add(12)) else {
            break;
        };
        at = next;
    }
    false
}

/// `source` over `target`, both with straight alpha in their last channel.
fn blend_over(target: &mut [u16], source: &[u16], max: u16) {
    let color = source.len() - 1;
    let (source_alpha, target_alpha) = (u64::from(source[color]), u64::from(target[color]));
    let max = u64::from(max);
    if source_alpha == max || target_alpha == 0 {
        target.copy_from_slice(source);
        return;
    }
    if source_alpha == 0 {
        return;
    }
    let below = target_alpha * (max - source_alpha);
    let total = source_alpha * max + below;
    for (value, &over) in target[..color].iter_mut().zip(source) {
        let sum = u64::from(over) * source_alpha * max + u64::from(*value) * below;
        *value = ((sum + total / 2) / total) as u16;
    }
    target[color] = ((total + max / 2) / max) as u16;
}

impl PngAnimation {
    /// # Errors
    ///
    /// Malformed PNGs and those without an animation.
    pub fn new(data: &[u8]) -> Result<Self, DecodeError> {
        let data: Arc<[u8]> = data.into();
        let reader = open(Arc::clone(&data))?;
        let frames = reader
            .info()
            .animation_control
            .map_or(0, |control| control.num_frames);
        if frames == 0 {
            return Err(DecodeError::new("This PNG is not animated"));
        }
        let (color_type, _) = reader.output_color_type();
        let adds_alpha = color_type.samples() % 2 == 1 && clears_background(&data);
        Ok(Self {
            data,
            frames,
            reader: Some(reader),
            next: 0,
            canvas: Vec::new(),
            dispose: Dispose::Keep,
            adds_alpha,
        })
    }

    #[must_use]
    pub const fn frames(&self) -> u32 {
        self.frames
    }

    /// Frame `index` as it is shown, with everything the frames before it left.
    ///
    /// # Errors
    ///
    /// An index outside the animation, and files damaged before that frame.
    pub fn frame(&mut self, index: u32) -> Result<PngResult, DecodeError> {
        if index >= self.frames {
            return Err(DecodeError::new(format!(
                "This animation has no frame {}",
                u64::from(index) + 1
            )));
        }
        let start = crate::time::now_ms();
        // A failed read leaves no reader, so that the next call starts over.
        let mut reader = match self.reader.take() {
            Some(reader) if self.next <= index => reader,
            _ => {
                self.next = 0;
                self.canvas = Vec::new();
                self.dispose = Dispose::Keep;
                open(Arc::clone(&self.data))?
            }
        };
        while self.next <= index {
            self.draw_next(&mut reader)?;
            self.next += 1;
        }
        let result = self.picture(&reader, start);
        self.reader = Some(reader);
        Ok(result)
    }

    fn draw_next(&mut self, reader: &mut Reader) -> Result<(), DecodeError> {
        let (width, height) = (reader.info().width as usize, reader.info().height as usize);
        let (color_type, depth) = reader.output_color_type();
        let stored_channels = channel_count(color_type) as usize;
        let channels = stored_channels + usize::from(self.adds_alpha);
        let deep = depth == png::BitDepth::Sixteen;
        let max = if deep { u16::MAX } else { 255 };
        let size = output_buffer_size(reader, self.data.len())?;
        if self.canvas.is_empty() {
            self.canvas = vec![0; width * height * channels];
        }

        let mut bytes = vec![0u8; size];
        let mut output = reader
            .next_frame(&mut bytes)
            .map_err(|error| png_error(&error))?;
        if reader.info().frame_control.is_none() {
            // The still picture for readers without animation; not a frame.
            output = reader
                .next_frame(&mut bytes)
                .map_err(|error| png_error(&error))?;
        }
        let control = reader
            .info()
            .frame_control
            .ok_or_else(|| DecodeError::new("A frame of the animated PNG has no position"))?;
        let region = Region {
            x: control.x_offset as usize,
            y: control.y_offset as usize,
            width: output.width as usize,
            height: output.height as usize,
        };
        if region.x + region.width > width || region.y + region.height > height {
            return Err(DecodeError::new(
                "A frame of the animated PNG lies outside the picture",
            ));
        }

        let line = width * channels;
        match std::mem::replace(&mut self.dispose, Dispose::Keep) {
            Dispose::Keep => {}
            Dispose::Clear(area) => {
                for row in rows(&mut self.canvas, line, channels, area) {
                    row.fill(0);
                }
            }
            Dispose::Restore(area, saved) => {
                let kept = saved.chunks_exact(area.width * channels);
                for (row, kept) in rows(&mut self.canvas, line, channels, area).zip(kept) {
                    row.copy_from_slice(kept);
                }
            }
        }
        self.dispose = match control.dispose_op {
            DisposeOp::None => Dispose::Keep,
            DisposeOp::Background => Dispose::Clear(region),
            // Nothing lies below the first frame.
            DisposeOp::Previous if self.next == 0 => Dispose::Clear(region),
            DisposeOp::Previous => {
                let mut saved = Vec::with_capacity(region.width * region.height * channels);
                for row in rows(&mut self.canvas, line, channels, region) {
                    saved.extend_from_slice(row);
                }
                Dispose::Restore(region, saved)
            }
        };

        let bytes_per_sample = if deep { 2 } else { 1 };
        // Interlaced frames are laid out in rows of the whole picture.
        let stride = if reader.info().interlaced {
            reader.output_line_size(reader.info().width)
        } else {
            Some(output.line_size)
        }
        .ok_or_else(|| DecodeError::new("PNG frame is too large for this platform"))?;
        let over = control.blend_op == BlendOp::Over;
        let has_alpha = channels.is_multiple_of(2);
        let mut pixel = [max; 4];
        for (row, stored) in
            rows(&mut self.canvas, line, channels, region).zip(bytes.chunks_exact(stride))
        {
            let stored = stored.chunks_exact(stored_channels * bytes_per_sample);
            for (target, stored) in row.chunks_exact_mut(channels).zip(stored) {
                for (channel, value) in pixel[..stored_channels].iter_mut().enumerate() {
                    *value = if deep {
                        u16::from_be_bytes([stored[channel * 2], stored[channel * 2 + 1]])
                    } else {
                        u16::from(stored[channel])
                    };
                }
                if over && has_alpha {
                    blend_over(target, &pixel[..channels], max);
                } else {
                    target.copy_from_slice(&pixel[..channels]);
                }
            }
        }
        Ok(())
    }

    fn picture(&self, reader: &Reader, start: f64) -> PngResult {
        let info = reader.info();
        let (color_type, depth) = reader.output_color_type();
        let color_type = match (color_type, self.adds_alpha) {
            (png::ColorType::Grayscale, true) => png::ColorType::GrayscaleAlpha,
            (png::ColorType::Rgb, true) => png::ColorType::Rgba,
            (color_type, _) => color_type,
        };
        // Grey of 1, 2 or 4 bits was spread over 0 to 255; give back its levels.
        let stored_bits = info.bit_depth as u32;
        let packed_grey = stored_bits < 8 && color_type == png::ColorType::Grayscale;
        let step = if packed_grey {
            255 / ((1 << stored_bits) - 1)
        } else {
            1
        };
        PngResult {
            width: info.width,
            height: info.height,
            channels: channel_count(color_type),
            bit_depth: if packed_grey {
                stored_bits
            } else {
                depth as u32
            },
            color_type: png_color_type_to_u32(color_type),
            data_u16: self.canvas.iter().map(|value| value / step).collect(),
            rows_present: info.height,
            timing_read_info_ms: 0.0,
            timing_decode_ms: crate::time::now_ms() - start,
            timing_convert_ms: 0.0,
            timing_total_ms: crate::time::now_ms() - start,
        }
    }
}

/// The samples of `region` in a picture of `line` samples per row, row by row.
fn rows(
    canvas: &mut [u16],
    line: usize,
    channels: usize,
    region: Region,
) -> impl Iterator<Item = &mut [u16]> {
    canvas
        .chunks_exact_mut(line)
        .skip(region.y)
        .take(region.height)
        .map(move |row| &mut row[region.x * channels..(region.x + region.width) * channels])
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Two by one pixels, each frame a region with its own operations.
    fn encode(
        color: png::ColorType,
        frames: &[(u32, u32, &[u8], DisposeOp, BlendOp)],
        still: Option<&[u8]>,
    ) -> Vec<u8> {
        let mut out = Vec::new();
        let mut encoder = png::Encoder::new(&mut out, 2, 1);
        encoder.set_color(color);
        encoder.set_depth(png::BitDepth::Eight);
        encoder.set_animated(frames.len() as u32, 0).unwrap();
        if still.is_some() {
            encoder.set_sep_def_img(true).unwrap();
        }
        let mut writer = encoder.write_header().unwrap();
        if let Some(still) = still {
            writer.write_image_data(still).unwrap();
        }
        for &(x, width, data, dispose, blend) in frames {
            writer.reset_frame_position().unwrap();
            writer.set_frame_dimension(width, 1).unwrap();
            writer.set_frame_position(x, 0).unwrap();
            writer.set_dispose_op(dispose).unwrap();
            writer.set_blend_op(blend).unwrap();
            writer.write_image_data(data).unwrap();
        }
        writer.finish().unwrap();
        out
    }

    fn values(animation: &mut PngAnimation, index: u32) -> Vec<u16> {
        animation.frame(index).unwrap().data_u16
    }

    #[test]
    fn frames_build_on_each_other_in_any_order() {
        use BlendOp::{Over, Source};
        use DisposeOp::{None as Keep, Previous};
        let data = encode(
            png::ColorType::Rgba,
            &[
                (0, 2, &[10, 20, 30, 255, 40, 50, 60, 255], Keep, Source),
                (1, 1, &[200, 100, 0, 51], Previous, Over),
                (0, 1, &[1, 2, 3, 0], Keep, Source),
            ],
            None,
        );
        let mut animation = PngAnimation::new(&data).unwrap();
        assert_eq!(animation.frames(), 3);
        // The second frame was undone before the third one.
        assert_eq!(values(&mut animation, 2), [1, 2, 3, 0, 40, 50, 60, 255]);
        // A fifth of (200, 100, 0) over (40, 50, 60).
        assert_eq!(
            values(&mut animation, 1),
            [10, 20, 30, 255, 72, 60, 48, 255]
        );
        assert_eq!(
            values(&mut animation, 0),
            [10, 20, 30, 255, 40, 50, 60, 255]
        );
        assert!(animation.frame(3).is_err());
        assert_eq!(values(&mut animation, 2), [1, 2, 3, 0, 40, 50, 60, 255]);
    }

    #[test]
    fn a_cleared_part_of_an_opaque_file_is_transparent() {
        let data = encode(
            png::ColorType::Grayscale,
            &[
                (0, 2, &[7, 8], DisposeOp::Background, BlendOp::Source),
                (1, 1, &[9], DisposeOp::None, BlendOp::Over),
            ],
            None,
        );
        let mut animation = PngAnimation::new(&data).unwrap();
        assert_eq!(values(&mut animation, 0), [7, 255, 8, 255]);
        assert_eq!(values(&mut animation, 1), [0, 0, 9, 255]);
    }

    #[test]
    fn a_still_picture_for_other_readers_is_not_a_frame() {
        let data = encode(
            png::ColorType::Grayscale,
            &[
                (0, 2, &[1, 2], DisposeOp::None, BlendOp::Source),
                (0, 2, &[3, 4], DisposeOp::None, BlendOp::Source),
            ],
            Some(&[90, 91]),
        );
        let mut animation = PngAnimation::new(&data).unwrap();
        assert_eq!(animation.frames(), 2);
        assert_eq!(values(&mut animation, 0), [1, 2]);
        assert_eq!(values(&mut animation, 1), [3, 4]);
    }

    #[test]
    fn a_file_cut_short_fails_at_the_missing_frame_only() {
        let data = encode(
            png::ColorType::Grayscale,
            &[
                (0, 2, &[1, 2], DisposeOp::None, BlendOp::Source),
                (0, 2, &[3, 4], DisposeOp::None, BlendOp::Source),
            ],
            None,
        );
        let mut animation = PngAnimation::new(&data[..data.len() - 30]).unwrap();
        assert!(animation.frame(1).is_err());
        assert_eq!(values(&mut animation, 0), [1, 2]);
    }
}
