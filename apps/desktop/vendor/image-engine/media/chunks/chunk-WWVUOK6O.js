import { b as s } from './chunk-XRCIYAHC.js';
import { k as m } from './chunk-5WRMZNTB.js';
import {
  b as f,
  c as y,
  d as u,
  e as w,
  f as l,
  g as p,
  h as W,
  i as _,
  j as n,
  k as x,
  l as h,
  m as A,
  n as g,
  o as B,
  p as d,
} from './chunk-KAAK36HW.js';
async function r(a) {
  let e = await m();
  if (!e)
    throw new Error(
      `Cannot decode ${a}: the Rust/WASM decoder failed to load. ${a} is decoded exclusively by WebAssembly in this extension.`
    );
  return e;
}
async function M(a, e = {}) {
  let t = await r('PFM');
  return f(t.decode_pfm_display_fast, a, 'main', e.topDown !== !1);
}
async function z(a) {
  let e = await r('NetPBM');
  return y(e.decode_ppm_display_fast, a, 'main');
}
async function j(a) {
  let e = await r('NPY');
  return u(e.decode_npy_display_fast, a, 'main');
}
async function G(a) {
  let e = await s();
  return w(e.decode_jxl_fast, a, 'main');
}
async function L(a, e, t, c) {
  try {
    return await c();
  } catch (o) {
    let { externalCodecName: N, initCodecDecoder: D } =
        await import('./codec-wasm-wrapper-GIJ65KRK.js'),
      { decodeNonTiffWithCodecModule: C } = await import('./codec-fallback-AVMB5H6G.js'),
      i = N(o);
    if (!i) throw o;
    if (i === 'JPEG XL' && a === 'dicom') {
      let { initJxlDecoder: R } = await import('./jxl-wasm-wrapper-IIT7MD6Y.js'),
        S = await R();
      return n(S.decode_dicom_fast, e, Number(t.frameIndex || 0), 'main');
    }
    let P = await D();
    return C(P, a, e, t, 'main');
  }
}
async function b(a) {
  let { initCodecDecoder: e } = await import('./codec-wasm-wrapper-GIJ65KRK.js'),
    t = await e();
  return l(t.decode_jpegxr_fast, a, 'main');
}
async function E(a) {
  let { initCodecDecoder: e } = await import('./codec-wasm-wrapper-GIJ65KRK.js'),
    t = await e();
  return p(t.decode_jpeg2000_fast, a, 'main');
}
async function U(a) {
  let e = await r('FITS');
  return W(e.decode_fits_fast, a, 'main');
}
async function $(a, e = {}) {
  let t = await r('NetCDF');
  return _(t.decode_netcdf_fast, a, e, 'main');
}
async function k(a, e = {}) {
  return L('dicom', a, e, () => J(a, e));
}
async function J(a, e = {}) {
  let t = await r('DICOM');
  return n(t.decode_dicom_fast, a, Number(e.frameIndex || 0), 'main');
}
async function q(a, e = {}) {
  let t = await r('ND2');
  return h(t.decode_nd2_fast, a, e, 'main');
}
async function v(a, e = {}) {
  let t = await r('LIF');
  return A(t.decode_lif_fast, a, e, 'main');
}
async function O(a, e = {}) {
  let t = await r('SDT');
  return g(t.decode_sdt_fast, a, e, 'main');
}
async function X(a, e = {}) {
  return L('czi', a, e, async () => {
    let t = await r('CZI');
    return x(t.decode_czi_fast, a, e, 'main');
  });
}
async function Y(a) {
  let e = await r('SGI RGB');
  return B(e.decode_sgi_fast, a, 'main');
}
async function Z(a, e = {}) {
  let t = await r('NumPy');
  if (e.niftiDataset) {
    let c = new t.NiftiDataset(new Uint8Array(a));
    try {
      return d(o => c.decode(o), e, 'main');
    } finally {
      c.free();
    }
  }
  return d(c => t.decode_numpy_selected(new Uint8Array(a), c), e, 'main');
}
export {
  M as a,
  z as b,
  j as c,
  G as d,
  b as e,
  E as f,
  U as g,
  $ as h,
  k as i,
  q as j,
  v as k,
  O as l,
  X as m,
  Y as n,
  Z as o,
};
