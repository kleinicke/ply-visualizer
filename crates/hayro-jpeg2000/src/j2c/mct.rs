use super::ComponentData;
use super::codestream::WaveletTransform;
use crate::cancel::Cancel;
use crate::error::{ColorError, Result, bail};
use crate::math::{Level, Simd, dispatch, f32x8};

pub(crate) fn apply_inverse(
    components: &mut [ComponentData],
    component_infos: &[super::codestream::ComponentInfo],
    rows: impl Iterator<Item = core::ops::Range<usize>>,
    cancel: Cancel<'_>,
) -> Result<()> {
    let (s, _) = components.split_at_mut(3);
    let [s0, s1, s2] = s else { unreachable!() };

    let transform = component_infos[0].wavelet_transform();

    if transform != component_infos[1].wavelet_transform()
        || component_infos[1].wavelet_transform() != component_infos[2].wavelet_transform()
    {
        bail!(ColorError::Mct);
    }

    let sizes = |c: usize| {
        let size = &component_infos[c].size_info;
        (size.horizontal_resolution, size.vertical_resolution)
    };
    if s0.container.len() != s1.container.len()
        || s1.container.len() != s2.container.len()
        || sizes(0) != sizes(1)
        || sizes(1) != sizes(2)
    {
        bail!(ColorError::Mct);
    }

    for row in rows {
        cancel.check()?;

        apply_inner(
            transform,
            &mut s0.container[row.clone()],
            &mut s1.container[row.clone()],
            &mut s2.container[row.clone()],
        );

        for (plane, info) in [&mut *s0, &mut *s1, &mut *s2].into_iter().zip(component_infos) {
            if !info.size_info.signed {
                add_offset(&mut plane.container[row.clone()], info.level_shift());
            }
        }
    }

    Ok(())
}

/// Add `offset` to every sample.
pub(crate) fn add_offset(samples: &mut [f32], offset: f32) {
    dispatch!(Level::new(), simd => add_offset_impl(simd, samples, offset));
}

#[inline(always)]
fn add_offset_impl<S: Simd>(simd: S, samples: &mut [f32], offset: f32) {
    let offset_v = f32x8::splat(simd, offset);
    let (chunks, tail) = samples.as_chunks_mut::<8>();
    for chunk in chunks {
        (f32x8::from_slice(simd, chunk) + offset_v).store(chunk);
    }
    for sample in tail {
        *sample += offset;
    }
}

fn apply_inner(transform: WaveletTransform, s0: &mut [f32], s1: &mut [f32], s2: &mut [f32]) {
    dispatch!(Level::new(), simd => apply_inner_impl(simd, transform, s0, s1, s2));

    // The kernel works on whole vectors.
    let whole = s0.len() / 8 * 8;
    if whole < s0.len() {
        let mut tails = [[0.0; 8]; 3];
        let [t0, t1, t2] = &mut tails;
        for (tail, row) in [(&mut *t0, &*s0), (&mut *t1, &*s1), (&mut *t2, &*s2)] {
            tail[..row.len() - whole].copy_from_slice(&row[whole..]);
        }
        dispatch!(Level::new(), simd => apply_inner_impl(simd, transform, t0, t1, t2));
        for (tail, row) in [(t0, s0), (t1, s1), (t2, s2)] {
            let count = row.len() - whole;
            row[whole..].copy_from_slice(&tail[..count]);
        }
    }
}

#[inline(always)]
fn apply_inner_impl<S: Simd>(
    simd: S,
    transform: WaveletTransform,
    s0: &mut [f32],
    s1: &mut [f32],
    s2: &mut [f32],
) {
    match transform {
        WaveletTransform::Irreversible97 => {
            for ((y0, y1), y2) in s0
                .as_chunks_mut::<8>()
                .0
                .iter_mut()
                .zip(s1.as_chunks_mut::<8>().0)
                .zip(s2.as_chunks_mut::<8>().0)
            {
                let y_0 = f32x8::from_slice(simd, y0);
                let y_1 = f32x8::from_slice(simd, y1);
                let y_2 = f32x8::from_slice(simd, y2);

                let i0 = y_2.mul_add(f32x8::splat(simd, 1.402), y_0);
                let i1 = y_2.mul_add(
                    f32x8::splat(simd, -0.71414),
                    y_1.mul_add(f32x8::splat(simd, -0.34413), y_0),
                );
                let i2 = y_1.mul_add(f32x8::splat(simd, 1.772), y_0);

                i0.store(y0);
                i1.store(y1);
                i2.store(y2);
            }
        }
        WaveletTransform::Reversible53 => {
            for ((y0, y1), y2) in s0
                .as_chunks_mut::<8>()
                .0
                .iter_mut()
                .zip(s1.as_chunks_mut::<8>().0)
                .zip(s2.as_chunks_mut::<8>().0)
            {
                let y_0 = f32x8::from_slice(simd, y0);
                let y_1 = f32x8::from_slice(simd, y1);
                let y_2 = f32x8::from_slice(simd, y2);

                let i1 = y_0 - ((y_2 + y_1) * 0.25).floor();
                let i0 = y_2 + i1;
                let i2 = y_1 + i1;

                i0.store(y0);
                i1.store(y1);
                i2.store(y2);
            }
        }
    }
}
