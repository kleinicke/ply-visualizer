function c(t, n) {
  return `rust-${t}-wasm (${n === 'worker' ? 'worker' : 'main thread'})`;
}
function A(t, n, r, e) {
  let a = performance.now(),
    o = n(new Uint8Array(t));
  try {
    let s = r ? o.take_data() : o.take_data_as_u16();
    return {
      width: o.width,
      height: o.height,
      depth: o.bit_depth,
      ctype: o.color_type,
      decodedData: s,
      decodedWith: c('png', e),
      decodeTimings: [
        {
          name: r ? 'decode-png-low-rust' : 'decode-png16-rust',
          durationMs: performance.now() - a,
        },
      ],
    };
  } finally {
    o.free();
  }
}
function d(t, n) {
  return [{ name: `decode-${t}-rust`, durationMs: performance.now() - n }];
}
function f(t, n) {
  let r = Number(t.data_len || 0);
  if (n && Number.isSafeInteger(r) && r >= 0) {
    let e = Number(t.source_data_offset || 0);
    if (
      t.can_reuse_source === !0 &&
      t.sample_kind === 0 &&
      Number.isSafeInteger(e) &&
      e >= 0 &&
      e % 4 === 0 &&
      e + r * 4 <= n.byteLength &&
      typeof t.discard_data == 'function'
    ) {
      let a = new Float32Array(n, e, r);
      return (t.discard_data(), a);
    }
    switch (t.sample_kind) {
      case 1:
        if (n.byteLength >= r && typeof t.copy_data_as_u8_into == 'function') {
          let a = new Uint8Array(n, 0, r);
          return (t.copy_data_as_u8_into(a), a);
        }
        break;
      case 2:
        if (n.byteLength >= r * 2 && typeof t.copy_data_as_u16_into == 'function') {
          let a = new Uint16Array(n, 0, r);
          return (t.copy_data_as_u16_into(a), a);
        }
        break;
      case 3:
        if (n.byteLength >= r * 2 && typeof t.copy_data_as_u8_into == 'function') {
          let a = new Uint8Array(n, 0, r * 2);
          return (t.copy_data_as_u8_into(a), new Uint16Array(n, 0, r));
        }
        break;
      default:
        if (n.byteLength >= r * 4 && typeof t.copy_data_as_f32_into == 'function') {
          let a = new Float32Array(n, 0, r);
          return (t.copy_data_as_f32_into(a), a);
        }
    }
  }
  switch (t.sample_kind) {
    case 1:
      return t.take_data_as_u8();
    case 2:
      return t.take_data_as_u16();
    case 3: {
      let e = t.take_data_as_u8();
      return new Uint16Array(e.buffer, e.byteOffset, e.byteLength / 2);
    }
    default:
      return t.take_data_as_f32();
  }
}
function i(t, n, r, e, a = !0, o) {
  let s = f(t, o),
    y = JSON.parse(t.metadata_json);
  return {
    width: t.width,
    height: t.height,
    channels: t.channels,
    data: s,
    metadata: y,
    numericDomain: {
      bitsPerSample: t.bits_per_sample,
      sampleFormat: t.sample_format,
      typeMin: t.type_min,
      typeMax: t.type_max,
      sourceNumericType: t.source_numeric_type,
    },
    stats: a ? { min: t.data_min, max: t.data_max } : void 0,
    nonFiniteCount: t.non_finite_count,
    validCount: t.valid_count,
    formatLabel: t.format_label,
    decodedWith: c(n, r),
    decodeTimings: d(n, e),
  };
}
function m(t, n, r, e = !0) {
  let a = performance.now(),
    o = t(new Uint8Array(n), e);
  return i(o, 'pfm', r, a, !1, n);
}
function u(t, n, r) {
  let e = performance.now(),
    a = t(new Uint8Array(n));
  return i(a, 'ppm', r, e, !1, n);
}
function p(t, n, r) {
  let e = performance.now(),
    a = t(new Uint8Array(n));
  return i(a, 'npy', r, e, !0, n);
}
function _(t, n, r) {
  let e = performance.now(),
    a = t(new Uint8Array(n));
  return i(a, 'jxl', r, e);
}
function g(t, n, r) {
  let e = performance.now(),
    a = t(new Uint8Array(n));
  return i(a, 'jxr', r, e);
}
function w(t, n, r) {
  let e = performance.now(),
    a = t(new Uint8Array(n));
  return i(a, 'jp2', r, e);
}
function b(t, n, r) {
  let e = performance.now(),
    a = t(new Uint8Array(n));
  return i(a, 'fits', r, e);
}
function U(t, n, r, e) {
  let a = performance.now(),
    o = t(new Uint8Array(n), JSON.stringify(r || {}));
  return i(o, 'netcdf', e, a);
}
function h(t, n, r, e) {
  let a = performance.now(),
    o = t(new Uint8Array(n), r >>> 0);
  return i(o, 'dicom', e, a);
}
function x(t, n, r, e) {
  let a = performance.now(),
    o = t(new Uint8Array(n), JSON.stringify(r || {}));
  return i(o, 'czi', e, a);
}
function l(t, n, r, e) {
  let a = performance.now(),
    o = t(new Uint8Array(n), JSON.stringify(r || {}));
  return i(o, 'nd2', e, a);
}
function W(t, n, r, e) {
  let a = performance.now(),
    o = t(new Uint8Array(n), JSON.stringify(r || {}));
  return i(o, 'lif', e, a);
}
function D(t, n, r, e) {
  let a = performance.now(),
    o = t(new Uint8Array(n), JSON.stringify(r || {}));
  return i(o, 'sdt', e, a);
}
function F(t, n, r) {
  let e = performance.now();
  return i(t(new Uint8Array(n)), 'sgi', r, e);
}
function N(t, n, r) {
  let e = performance.now();
  return i(t(JSON.stringify(n)), n.niftiDataset ? 'nifti' : 'npy', r, e);
}
function C(t) {
  try {
    return {
      width: Number(t.width),
      height: Number(t.height),
      channels: Number(t.channels),
      bitsPerSample: Number(t.bits_per_sample),
      sampleFormat: Number(t.sample_format),
      blocksDecoded: Number(t.blocks_decoded),
      data: t.take_data_as_f32(),
    };
  } finally {
    t.free();
  }
}
export {
  A as a,
  m as b,
  u as c,
  p as d,
  _ as e,
  g as f,
  w as g,
  b as h,
  U as i,
  h as j,
  x as k,
  l,
  W as m,
  D as n,
  F as o,
  N as p,
  C as q,
};
