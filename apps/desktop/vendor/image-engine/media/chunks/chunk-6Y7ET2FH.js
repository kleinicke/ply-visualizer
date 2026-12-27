import { a as b } from './chunk-MUAYKGCU.js';
var v = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
function S(e) {
  return e === 9 || e === 10 || e === 13 || e === 32;
}
function U(e) {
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
function M(e, t) {
  if (!v) return null;
  let n = performance.now(),
    r = new Uint8Array(e);
  if (r.length < 2 || r[0] !== 80 || (r[1] !== 53 && r[1] !== 54)) return null;
  let f = U(r);
  if (!f) return null;
  let { tokens: y, rasterOffset: o } = f,
    [m, N, g, F] = y;
  if (m !== 'P5' && m !== 'P6') return null;
  let d = Number(N),
    l = Number(g),
    u = Number(F),
    w = m === 'P6' ? 3 : 1;
  if (
    !Number.isSafeInteger(d) ||
    d <= 0 ||
    !Number.isSafeInteger(l) ||
    l <= 0 ||
    !Number.isInteger(u) ||
    u < 1 ||
    u > 65535
  )
    throw new Error('Invalid NetPBM dimensions or maxval');
  let c = d * l * w,
    p = u > 255 ? 2 : 1,
    a = c * p;
  if (!Number.isSafeInteger(a) || o + a > e.byteLength)
    throw new Error('Insufficient data for binary PPM/PGM');
  let s;
  if (p === 1) s = r.subarray(o, o + a);
  else if (t) {
    let i = o % 2 === 0 ? o : 0;
    (i === 0 && r.copyWithin(0, o, o + a),
      b(r.subarray(i, i + a), 2, t),
      (s = new Uint16Array(e, i, c)));
  } else {
    let i = o % 4 === 0 ? o : 0;
    i === 0 && r.copyWithin(0, o, o + a);
    let x = new Uint32Array(e, i, Math.floor(a / 4));
    for (let h = 0; h < x.length; h++) {
      let P = x[h];
      x[h] = ((P & 16711935) << 8) | ((P & 4278255360) >>> 8);
    }
    if (((s = new Uint16Array(e, i, c)), (c & 1) !== 0)) {
      let h = c - 1,
        P = s[h];
      s[h] = ((P & 255) << 8) | (P >>> 8);
    }
  }
  return {
    width: d,
    height: l,
    channels: w,
    data: s,
    numericDomain: {
      bitsPerSample: u > 255 ? 16 : 8,
      sampleFormat: 1,
      typeMin: 0,
      typeMax: u,
      sourceNumericType: u > 255 ? 'uint16' : 'uint8',
    },
    stats: void 0,
    formatLabel: m === 'P6' ? 'PPM (Binary)' : 'PGM (Binary)',
    decodedWith: 'javascript-zero-copy (worker)',
    decodeTimings: [
      {
        name: t && p === 2 ? 'decode-ppm-wasm-swap' : 'decode-ppm-js-zero-copy',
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
function E(e) {
  if (!v) return null;
  let t = performance.now(),
    n = new Uint8Array(e),
    r = { offset: 0 },
    f = A(n, r);
  for (; !f && r.offset < n.length;) f = A(n, r);
  if (f !== 'PF' && f !== 'Pf') return null;
  let y = A(n, r);
  for (; (!y || y.startsWith('#')) && r.offset < n.length;) y = A(n, r);
  let o = /^(\d+)\s+(\d+)$/.exec(y);
  if (!o) return null;
  let m = Number(o[1]),
    N = Number(o[2]),
    g = A(n, r);
  for (; (!g || g.startsWith('#')) && r.offset < n.length;) g = A(n, r);
  let F = Number(g);
  if (!Number.isFinite(F) || F >= 0) return null;
  let d = f === 'PF' ? 3 : 1,
    l = m * N * d,
    u = l * 4;
  if (!Number.isSafeInteger(l) || m < 1 || N < 1 || r.offset + u > n.length) return null;
  let w = r.offset % 4 === 0 ? r.offset : 0;
  w || n.copyWithin(0, r.offset, r.offset + u);
  let c = new Uint32Array(e, w, l),
    p = m * d;
  for (let a = 0, s = l - p; a < s; a += p, s -= p)
    for (let i = 0; i < p; i++) {
      let x = c[a + i];
      ((c[a + i] = c[s + i]), (c[s + i] = x));
    }
  return {
    width: m,
    height: N,
    channels: d,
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
export { M as a, E as b };
