import { b as s } from './chunk-HFSYDZK7.js';
import { k as m } from './chunk-QCRRPQ6Z.js';
import {
  b as f,
  c as u,
  d as y,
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
  p as L,
  q as N,
  r as d,
} from './chunk-3IZB25PJ.js';
async function r(a) {
  let e = await m();
  if (!e)
    throw new Error(
      `Cannot decode ${a}: the Rust/WASM decoder failed to load. ${a} is decoded exclusively by WebAssembly in this extension.`
    );
  return e;
}
async function G(a, e = {}) {
  let t = await r('PFM');
  return f(t.decode_pfm_display_fast, a, 'main', e.topDown !== !1);
}
async function b(a) {
  let e = await r('HDR');
  return B(e.decode_hdr_fast, a, 'main');
}
async function j(a) {
  let e = await r('TGA');
  return L(e.decode_tga_rgba, a, 'main');
}
async function H(a) {
  let e = await r('NetPBM');
  return u(e.decode_ppm_display_fast, a, 'main');
}
async function E(a) {
  let e = await r('NPY');
  return y(e.decode_npy_display_fast, a, 'main');
}
async function U(a) {
  let e = await s();
  return w(e.decode_jxl_fast, a, 'main');
}
async function D(a, e, t, c) {
  try {
    return await c();
  } catch (o) {
    let { externalCodecName: C, initCodecDecoder: R } =
        await import('./codec-wasm-wrapper-7K72M2NK.js'),
      { decodeNonTiffWithCodecModule: P } = await import('./codec-fallback-2R5IPGCJ.js'),
      i = C(o);
    if (!i) throw o;
    if (i === 'JPEG XL' && a === 'dicom') {
      let { initJxlDecoder: S } = await import('./jxl-wasm-wrapper-GNIMAIRQ.js'),
        J = await S();
      return n(J.decode_dicom_fast, e, Number(t.frameIndex || 0), 'main');
    }
    let T = await R();
    return P(T, a, e, t, 'main');
  }
}
async function $(a) {
  let { initCodecDecoder: e } = await import('./codec-wasm-wrapper-7K72M2NK.js'),
    t = await e();
  return l(t.decode_jpegxr_fast, a, 'main');
}
async function k(a) {
  let { initCodecDecoder: e } = await import('./codec-wasm-wrapper-7K72M2NK.js'),
    t = await e();
  return p(t.decode_jpeg2000_fast, a, 'main');
}
async function q(a) {
  let e = await r('FITS');
  return W(e.decode_fits_fast, a, 'main');
}
async function v(a, e = {}) {
  let t = await r('NetCDF');
  return _(t.decode_netcdf_fast, a, e, 'main');
}
async function O(a, e = {}) {
  return D('dicom', a, e, () => F(a, e));
}
async function F(a, e = {}) {
  let t = await r('DICOM');
  return n(t.decode_dicom_fast, a, Number(e.frameIndex || 0), 'main');
}
async function X(a, e = {}) {
  let t = await r('ND2');
  return h(t.decode_nd2_fast, a, e, 'main');
}
async function Y(a, e = {}) {
  let t = await r('LIF');
  return A(t.decode_lif_fast, a, e, 'main');
}
async function Z(a, e = {}) {
  let t = await r('SDT');
  return g(t.decode_sdt_fast, a, e, 'main');
}
async function K(a, e = {}) {
  return D('czi', a, e, async () => {
    let t = await r('CZI');
    return x(t.decode_czi_fast, a, e, 'main');
  });
}
async function Q(a) {
  let e = await r('SGI RGB');
  return N(e.decode_sgi_fast, a, 'main');
}
async function V(a, e = {}) {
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
  G as a,
  b,
  j as c,
  H as d,
  E as e,
  U as f,
  $ as g,
  k as h,
  q as i,
  v as j,
  O as k,
  X as l,
  Y as m,
  Z as n,
  K as o,
  Q as p,
  V as q,
};
