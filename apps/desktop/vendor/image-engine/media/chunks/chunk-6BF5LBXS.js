import { a as U } from './chunk-MUAYKGCU.js';
var b = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
function S(e) {
  return e === 9 || e === 10 || e === 13 || e === 32;
}
function v(e) {
  let t = [],
    n = 0;
  for (; t.length < 4;) {
    for (; n < e.length;)
      if (e[n] === 35) for (; n < e.length && e[n] !== 10 && e[n] !== 13;) n++;
      else if (S(e[n])) n++;
      else break;
    let r = n;
    for (; n < e.length && !S(e[n]) && e[n] !== 35;) n++;
    if (r === n) throw new Error('Invalid NetPBM header');
    t.push(String.fromCharCode(...e.subarray(r, n)));
  }
  if (e[n] === 13 && e[n + 1] === 10) n += 2;
  else if (S(e[n])) n++;
  else return null;
  return { tokens: t, rasterOffset: n };
}
function E(e, t) {
  if (!b) return null;
  let n = performance.now(),
    r = new Uint8Array(e);
  if (r.length < 2 || r[0] !== 80 || (r[1] !== 53 && r[1] !== 54)) return null;
  let f = v(r);
  if (!f) return null;
  let { tokens: h, rasterOffset: o } = f,
    [m, F, g, P] = h;
  if (m !== 'P5' && m !== 'P6') return null;
  let p = Number(F),
    l = Number(g),
    c = Number(P),
    w = m === 'P6' ? 3 : 1;
  if (
    !Number.isSafeInteger(p) ||
    p <= 0 ||
    !Number.isSafeInteger(l) ||
    l <= 0 ||
    !Number.isInteger(c) ||
    c < 1 ||
    c > 65535
  )
    throw new Error('Invalid NetPBM dimensions or maxval');
  let u = p * l * w,
    y = c > 255 ? 2 : 1,
    a = u * y;
  if (!Number.isSafeInteger(a) || o + a > e.byteLength)
    throw new Error('Insufficient data for binary PPM/PGM');
  let s;
  if (y === 1) s = r.subarray(o, o + a);
  else if (t) {
    let i = o % 2 === 0 ? o : 0;
    (i === 0 && r.copyWithin(0, o, o + a),
      U(r.subarray(i, i + a), 2, t),
      (s = new Uint16Array(e, i, u)));
  } else {
    let i = o % 4 === 0 ? o : 0;
    i === 0 && r.copyWithin(0, o, o + a);
    let N = new Uint32Array(e, i, Math.floor(a / 4));
    for (let d = 0; d < N.length; d++) {
      let x = N[d];
      N[d] = ((x & 16711935) << 8) | ((x & 4278255360) >>> 8);
    }
    if (((s = new Uint16Array(e, i, u)), (u & 1) !== 0)) {
      let d = u - 1,
        x = s[d];
      s[d] = ((x & 255) << 8) | (x >>> 8);
    }
  }
  return {
    width: p,
    height: l,
    channels: w,
    data: s,
    numericDomain: {
      bitsPerSample: c > 255 ? 16 : 8,
      sampleFormat: 1,
      typeMin: 0,
      typeMax: c,
      sourceNumericType: c > 255 ? 'uint16' : 'uint8',
    },
    stats: void 0,
    formatLabel: m === 'P6' ? 'PPM (Binary)' : 'PGM (Binary)',
    decodedWith: 'javascript-zero-copy (worker)',
    decodeTimings: [
      {
        name: t && y === 2 ? 'decode-ppm-wasm-swap' : 'decode-ppm-js-zero-copy',
        durationMs: performance.now() - n,
      },
    ],
  };
}
function A(e, t) {
  for (; t.offset < e.length && (e[t.offset] === 10 || e[t.offset] === 13);) t.offset++;
  let n = t.offset;
  for (; t.offset < e.length && e[t.offset] !== 10 && e[t.offset] !== 13;) t.offset++;
  let r = t.offset;
  for (; r > n && (e[r - 1] === 9 || e[r - 1] === 32);) r--;
  let f = new TextDecoder('latin1').decode(e.subarray(n, r)).trim();
  return (
    e[t.offset] === 13 && e[t.offset + 1] === 10
      ? (t.offset += 2)
      : t.offset < e.length && t.offset++,
    f
  );
}
function M(e) {
  if (!b) return null;
  let t = performance.now(),
    n = new Uint8Array(e),
    r = { offset: 0 },
    f = A(n, r);
  for (; !f && r.offset < n.length;) f = A(n, r);
  if (f !== 'PF' && f !== 'Pf') return null;
  let h = A(n, r);
  for (; (!h || h.startsWith('#')) && r.offset < n.length;) h = A(n, r);
  let o = /^(\d+)\s+(\d+)$/.exec(h);
  if (!o) return null;
  let m = Number(o[1]),
    F = Number(o[2]),
    g = A(n, r);
  for (; (!g || g.startsWith('#')) && r.offset < n.length;) g = A(n, r);
  let P = Number(g);
  if (!Number.isFinite(P) || P >= 0) return null;
  let p = f === 'PF' ? 3 : 1,
    l = m * F * p,
    c = l * 4;
  if (!Number.isSafeInteger(l) || m < 1 || F < 1 || r.offset + c > n.length) return null;
  let w = r.offset % 4 === 0 ? r.offset : 0;
  w || n.copyWithin(0, r.offset, r.offset + c);
  let u = new Uint32Array(e, w, l),
    y = m * p;
  for (let a = 0, s = l - y; a < s; a += y, s -= y)
    for (let i = 0; i < y; i++) {
      let N = u[a + i];
      ((u[a + i] = u[s + i]), (u[s + i] = N));
    }
  return {
    width: m,
    height: F,
    channels: p,
    data: new Float32Array(e, w, l),
    numericDomain: {
      bitsPerSample: 32,
      sampleFormat: 3,
      typeMin: 0,
      typeMax: 1,
      sourceNumericType: 'float32',
    },
    stats: void 0,
    formatLabel: '',
    decodedWith: 'javascript-zero-copy (worker)',
    decodeTimings: [{ name: 'decode-pfm-js-zero-copy', durationMs: performance.now() - t }],
  };
}
export { E as a, M as b };
