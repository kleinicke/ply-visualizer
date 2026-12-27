function m(t, n) {
  return `rust-${t}-wasm (${n === 'worker' ? 'worker' : 'main thread'})`;
}
function l(t, n, e, o) {
  let r = performance.now(),
    a = n(new Uint8Array(t));
  try {
    let s = e ? a.take_data() : a.take_data_as_u16();
    return {
      width: a.width,
      height: a.height,
      depth: a.bit_depth,
      ctype: a.color_type,
      decodedData: s,
      decodedWith: m('png', o),
      decodeTimings: [
        {
          name: e ? 'decode-png-low-rust' : 'decode-png16-rust',
          durationMs: performance.now() - r,
        },
      ],
    };
  } finally {
    a.free();
  }
}
function g(t, n) {
  return [{ name: `decode-${t}-rust`, durationMs: performance.now() - n }];
}
function w(t, n) {
  let e = Number(t.data_len || 0),
    o = e * (t.sample_kind === 1 ? 1 : t.sample_kind === 0 ? 4 : 2);
  if (
    (n && n.byteLength - o > Math.max(o / 8, 1 << 20) && (n = void 0),
    n && Number.isSafeInteger(e) && e >= 0)
  ) {
    let r = Number(t.source_data_offset || 0);
    if (
      t.can_reuse_source === !0 &&
      t.sample_kind === 0 &&
      Number.isSafeInteger(r) &&
      r >= 0 &&
      r % 4 === 0 &&
      r + e * 4 <= n.byteLength &&
      typeof t.discard_data == 'function'
    ) {
      let a = new Float32Array(n, r, e);
      return (t.discard_data(), a);
    }
    switch (t.sample_kind) {
      case 1:
        if (n.byteLength >= e && typeof t.copy_data_as_u8_into == 'function') {
          let a = new Uint8Array(n, 0, e);
          return (t.copy_data_as_u8_into(a), a);
        }
        break;
      case 2:
        if (n.byteLength >= e * 2 && typeof t.copy_data_as_u16_into == 'function') {
          let a = new Uint16Array(n, 0, e);
          return (t.copy_data_as_u16_into(a), a);
        }
        break;
      case 3:
        if (n.byteLength >= e * 2 && typeof t.copy_data_as_u8_into == 'function') {
          let a = new Uint8Array(n, 0, e * 2);
          return (t.copy_data_as_u8_into(a), new Uint16Array(n, 0, e));
        }
        break;
      default:
        if (n.byteLength >= e * 4 && typeof t.copy_data_as_f32_into == 'function') {
          let a = new Float32Array(n, 0, e);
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
      let r = t.take_data_as_u8();
      return new Uint16Array(r.buffer, r.byteOffset, r.byteLength / 2);
    }
    default:
      return t.take_data_as_f32();
  }
}
function i(t, n, e, o, r = !0, a) {
  let s = w(t, a),
    d = JSON.parse(t.metadata_json);
  return {
    width: t.width,
    height: t.height,
    channels: t.channels,
    data: s,
    metadata: d,
    numericDomain: {
      bitsPerSample: t.bits_per_sample,
      sampleFormat: t.sample_format,
      typeMin: t.type_min,
      typeMax: t.type_max,
      sourceNumericType: t.source_numeric_type,
    },
    stats: r ? { min: t.data_min, max: t.data_max } : void 0,
    nonFiniteCount: t.non_finite_count,
    validCount: t.valid_count,
    formatLabel: t.format_label,
    decodedWith: m(n, e),
    decodeTimings: g(n, o),
  };
}
function b(t, n, e, o = !0) {
  let r = performance.now(),
    a = t(new Uint8Array(n), o);
  return i(a, 'pfm', e, r, !1, n);
}
function U(t, n, e) {
  let o = performance.now(),
    r = t(new Uint8Array(n));
  return i(r, 'ppm', e, o, !1, n);
}
function x(t, n, e) {
  let o = performance.now(),
    r = t(new Uint8Array(n));
  return i(r, 'npy', e, o, !0, n);
}
function W(t, n, e) {
  let o = performance.now(),
    r = t(new Uint8Array(n));
  return i(r, 'jxl', e, o);
}
function D(t, n, e) {
  let o = performance.now(),
    r = t(new Uint8Array(n));
  return i(r, 'jxr', e, o);
}
function N(t, n, e) {
  let o = performance.now(),
    r = t(new Uint8Array(n));
  return i(r, 'jp2', e, o);
}
function F(t, n, e) {
  let o = performance.now(),
    r = t(new Uint8Array(n));
  return i(r, 'fits', e, o, !0, n);
}
function C(t, n, e, o) {
  let r = performance.now(),
    a = t(new Uint8Array(n), JSON.stringify(e || {}));
  return i(a, 'netcdf', o, r, !0, n);
}
function k(t, n, e, o) {
  let r = performance.now(),
    a = t(new Uint8Array(n), e >>> 0);
  return i(a, 'dicom', o, r);
}
function J(t, n, e, o) {
  let r = performance.now(),
    a = t(new Uint8Array(n), JSON.stringify(e || {}));
  return i(a, 'czi', o, r);
}
function S(t, n, e, o) {
  let r = performance.now(),
    a = t(new Uint8Array(n), JSON.stringify(e || {}));
  return i(a, 'nd2', o, r);
}
function O(t, n, e, o) {
  let r = performance.now(),
    a = t(new Uint8Array(n), JSON.stringify(e || {}));
  return i(a, 'lif', o, r);
}
function M(t, n, e, o) {
  let r = performance.now(),
    a = t(new Uint8Array(n), JSON.stringify(e || {}));
  return i(a, 'sdt', o, r);
}
function T(t, n, e) {
  let o = [],
    r = performance.now(),
    a = t(new Uint8Array(n));
  try {
    let s = performance.now();
    (o.push({ name: 'decode-hdr-rust', durationMs: s - r }), (r = s));
    let d = a.take_data_as_f32(),
      u = a.take_metadata_as_f64();
    ((s = performance.now()), o.push({ name: 'decode-hdr-transfer-f32', durationMs: s - r }));
    let [A = 0, p = 0, _ = 1, h = 1, c = NaN, y = NaN, f = NaN] = u;
    return (
      Number.isFinite(c) && o.push({ name: 'decode-hdr-header', durationMs: c }),
      Number.isFinite(y) && o.push({ name: 'decode-hdr-rle', durationMs: y }),
      Number.isFinite(f) && o.push({ name: 'decode-hdr-to-f32', durationMs: f }),
      {
        shape: [A, p],
        channels: a.channels,
        exposure: _,
        gamma: h,
        data: d,
        allTagsJson: a.all_tags_json,
        decodedWith: `rust-hdr-wasm (${e})`,
        decodeTimings: o,
      }
    );
  } finally {
    a.free();
  }
}
function L(t, n, e) {
  let o = performance.now(),
    r = t(new Uint8Array(n));
  try {
    let a = r.take_rgba();
    return {
      width: r.width,
      height: r.height,
      data: new Uint8ClampedArray(a.buffer, a.byteOffset, a.byteLength),
      originalBitDepth: r.pixel_depth,
      originalIsGrey: r.is_grey,
      hasEncoding: r.run_length,
      hasAlpha: r.has_alpha,
      decodedWith: `rust-tga-wasm (${e})`,
      decodeTimings: [{ name: 'decode-tga-rust', durationMs: performance.now() - o }],
    };
  } finally {
    r.free();
  }
}
function R(t, n, e) {
  let o = performance.now();
  return i(t(new Uint8Array(n)), 'sgi', e, o, !0, n);
}
function B(t, n, e) {
  let o = performance.now();
  return i(t(JSON.stringify(n)), n.niftiDataset ? 'nifti' : 'npy', e, o);
}
function z(t) {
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
  l as a,
  b,
  U as c,
  x as d,
  W as e,
  D as f,
  N as g,
  F as h,
  C as i,
  k as j,
  J as k,
  S as l,
  O as m,
  M as n,
  T as o,
  L as p,
  R as q,
  B as r,
  z as s,
};
