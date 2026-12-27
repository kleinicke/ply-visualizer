import { b as $ } from './chunk-QXUMA2UH.js';
import { c as te, e as re } from './chunk-63O3EI5O.js';
import { m as ee } from './chunk-5WRMZNTB.js';
import { a as Q } from './chunk-7YTLNMHE.js';
function Be(u, e) {
  if (!u?.data) return null;
  let r =
    e.sourceNumericType ??
    (u.data instanceof Uint16Array
      ? 'uint16'
      : u.data instanceof Uint8Array || u.data instanceof Uint8ClampedArray
        ? 'uint8'
        : u.data instanceof Float64Array
          ? 'float64'
          : 'float32');
  return {
    data: u.data,
    width: u.width,
    height: u.height,
    channels: u.channels,
    ...e,
    sourceNumericType: r,
  };
}
function Ge(u, e, r) {
  return u?.raster ? { ...u.raster, name: e, uri: r } : null;
}
function We(u, e) {
  let r = u?.raster;
  return !r?.width || !r.height
    ? null
    : { ...r, data: r.data, typeMin: u.typeMin, fileName: e, page: u.page, pageCount: u.pageCount };
}
function Ve(u) {
  let e = u?.raster;
  return e
    ? {
        rawData: u.planar ? void 0 : e.data,
        planarData: u.planar,
        channels: e.channels,
        isFloat: e.sourceNumericType?.startsWith('float') ?? e.isFloat,
        nodataValue: u.nodataValue,
        typeMax: e.typeMax,
        typeMin: u.typeMin,
        stats: u.stats,
      }
    : {};
}
var j = ['black', 'fuchsia', 'transparent'];
function $e(u) {
  let e = j.indexOf(String(u));
  return j[(e + 1) % j.length];
}
function Re(u) {
  let e = u?.nanColor;
  if (typeof e == 'object' && e !== null) {
    let a = e;
    return {
      r: Number(a.r) || 0,
      g: Number(a.g) || 0,
      b: Number(a.b) || 0,
      a: a.a === void 0 ? 255 : Number(a.a),
    };
  }
  let r = String(e ?? 'black');
  if (r === 'fuchsia') return { r: 255, g: 0, b: 255, a: 255 };
  if (r === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let t = /^#?([0-9a-f]{6})$/i.exec(r);
  if (t) {
    let a = parseInt(t[1], 16);
    return { r: (a >> 16) & 255, g: (a >> 8) & 255, b: a & 255, a: 255 };
  }
  return { r: 0, g: 0, b: 0, a: 255 };
}
function ne(u) {
  return Re(u).a === 0;
}
var ae = () => ({ min: 1 / 0, max: -1 / 0 });
function Ee(u, e) {
  let r = 255,
    t = 0;
  if (e === void 0)
    for (let a = 0; a < u.length; a += 32768) {
      let n = Math.min(u.length, a + 32768);
      for (let s = a; s < n; s++) {
        let m = u[s];
        ((r = Math.min(r, m)), (t = Math.max(t, m)));
      }
      if (r === 0 && t === 255) break;
    }
  else
    for (let a = 0; a < u.length; a++) {
      let n = u[a];
      n !== e && (n < r && (r = n), n > t && (t = n));
    }
  return r > t ? ae() : { min: r, max: t };
}
function ve(u, e) {
  let r = 65535,
    t = 0;
  if (e === void 0)
    for (let a = 0; a < u.length; a += 32768) {
      let n = Math.min(u.length, a + 32768);
      for (let s = a; s < n; s++) {
        let m = u[s];
        ((r = Math.min(r, m)), (t = Math.max(t, m)));
      }
      if (r === 0 && t === 65535) break;
    }
  else
    for (let a = 0; a < u.length; a++) {
      let n = u[a];
      n !== e && (n < r && (r = n), n > t && (t = n));
    }
  return r > t ? ae() : { min: r, max: t };
}
function Ae(u, e) {
  let r = 1 / 0,
    t = -1 / 0,
    a = e === void 0 ? NaN : e;
  for (let n = 0; n < u.length; n++) {
    let s = u[n];
    s - s === 0 && s !== a && (s < r && (r = s), s > t && (t = s));
  }
  return { min: r, max: t };
}
function we(u, e) {
  let r = 1 / 0,
    t = -1 / 0;
  for (let a = 0; a < u.length; a++) {
    let n = u[a];
    n === n && n !== 1 / 0 && n !== -1 / 0 && n !== e && (n < r && (r = n), n > t && (t = n));
  }
  return { min: r, max: t };
}
function ie(u, e) {
  return u instanceof Uint16Array
    ? ve(u, e)
    : u instanceof Uint8Array || u instanceof Uint8ClampedArray
      ? Ee(u, e)
      : u instanceof Float32Array
        ? Ae(u, e)
        : we(u, e);
}
function ze(u) {
  let e = 1 / 0,
    r = -1 / 0;
  for (let t of u) (t.min < e && (e = t.min), t.max > r && (r = t.max));
  return { min: e, max: r };
}
var C = class C {
  static setLogger(e) {
    e && (C._log = e);
  }
  static begin(e, r = {}) {
    let t = String(r.conciseLabel || ''),
      a = performance.now();
    C._active = {
      label: e,
      start: a,
      last: a,
      phases: [],
      detailed: !1,
      conciseLabel: t,
      totals: new Map(),
    };
  }
  static mark(e) {
    let r = C._active;
    if (!r) return;
    let t = performance.now(),
      a = t - r.last;
    (r.totals.set(e, (r.totals.get(e) || 0) + a),
      r.detailed && r.phases.push(`${e} ${a.toFixed(0)}ms`),
      (r.last = t));
  }
  static markWithTail(e, r, t) {
    let a = C._active;
    if (!a) return;
    let n = performance.now(),
      s = Math.max(0, n - a.last),
      m = Math.min(s, Math.max(0, Number(t) || 0)),
      o = s - m;
    (a.totals.set(e, (a.totals.get(e) || 0) + o),
      a.totals.set(r, (a.totals.get(r) || 0) + m),
      a.detailed &&
        (a.phases.push(`${e} ${o.toFixed(0)}ms`), a.phases.push(`${r} ${m.toFixed(0)}ms`)),
      (a.last = n));
  }
  static detail(e, r) {
    let t = C._active;
    !t ||
      !Number.isFinite(r) ||
      (t.totals.set(e, (t.totals.get(e) || 0) + Math.max(0, r)),
      t.detailed && t.phases.push(`${e} ${Math.max(0, r).toFixed(0)}ms`));
  }
  static note(e, r) {
    let t = C._active;
    t?.detailed && t.phases.push(`${e} ${r}`);
  }
  static end() {
    let e = C._active;
    if (!e) return;
    ((C._active = null), (C._lastTotals = e.totals));
    let r = (performance.now() - e.start).toFixed(0);
    e.detailed
      ? C._log(`[PerfTrace] ${e.label}: ${e.phases.join(' | ')} | total ${r}ms`)
      : e.conciseLabel && C._log(`[Perf] ${e.conciseLabel} in ${r}ms`);
  }
  static totalMatching(e) {
    let r = C._active?.totals || C._lastTotals,
      t = 0;
    for (let [a, n] of r) e.test(a) && (t += n);
    return t;
  }
  static firstMatching(e) {
    let r = C._active?.totals || C._lastTotals;
    for (let t of r.keys()) if (e.test(t)) return t;
    return '';
  }
  static cancel() {
    C._active = null;
  }
};
((C._active = null), (C._lastTotals = new Map()), (C._log = e => console.log(e)));
var N = C;
var qe = {
    enabled: !0,
    pattern: 'rggb',
    algorithm: 'malvar',
    offsetX: 0,
    offsetY: 0,
    view: 'rgb',
    autoWb: !1,
    gainR: 1,
    gainG: 1,
    gainB: 1,
    blackLevel: 0,
    whiteLevel: 0,
  },
  oe = [
    {
      id: 'rggb',
      label: 'RGGB',
      period: 2,
      channels: 3,
      fourthLabel: null,
      description: 'Bayer, red first',
    },
    {
      id: 'bggr',
      label: 'BGGR',
      period: 2,
      channels: 3,
      fourthLabel: null,
      description: 'Bayer, blue first',
    },
    {
      id: 'grbg',
      label: 'GRBG',
      period: 2,
      channels: 3,
      fourthLabel: null,
      description: 'Bayer, green/red row first',
    },
    {
      id: 'gbrg',
      label: 'GBRG',
      period: 2,
      channels: 3,
      fourthLabel: null,
      description: 'Bayer, green/blue row first',
    },
    {
      id: 'rgbi_4x4',
      label: 'RGB-IR (4\xD74)',
      period: 4,
      channels: 4,
      fourthLabel: 'IR',
      description: 'OmniVision-style RGB-IR, BGRG/GIGI/RGBG/GIGI',
    },
    {
      id: 'xtrans',
      label: 'X-Trans (6\xD76)',
      period: 6,
      channels: 3,
      fourthLabel: null,
      description: 'Fuji X-Trans',
    },
    {
      id: 'rccb',
      label: 'RCCB',
      period: 2,
      channels: 4,
      fourthLabel: 'Clear',
      description: 'Automotive, two clear sites',
    },
    {
      id: 'rccc',
      label: 'RCCC',
      period: 2,
      channels: 4,
      fourthLabel: 'Clear',
      description: 'Automotive, one red + three clear',
    },
    {
      id: 'rgbw',
      label: 'RGBW',
      period: 2,
      channels: 4,
      fourthLabel: 'W',
      description: 'Kodak-style panchromatic',
    },
    {
      id: 'quad_rggb',
      label: 'Quad Bayer (4\xD74)',
      period: 4,
      channels: 3,
      fourthLabel: null,
      description: 'Tetracell, 2\xD72 blocks per colour',
    },
  ];
function Fe(u) {
  return oe.find(e => e.id === u) || oe[0];
}
var Ue = 'tiffvis:cfa-detected';
function Je(u) {
  let e = typeof window < 'u' ? window : void 0;
  if (!(!e || typeof e.dispatchEvent != 'function' || typeof CustomEvent > 'u'))
    try {
      e.dispatchEvent(new CustomEvent(Ue, { detail: { detected: u } }));
    } catch {}
}
var X = { R: 0, G: 1, B: 2, I: 3 },
  se = {
    rggb: [0, 1, 1, 2],
    bggr: [2, 1, 1, 0],
    grbg: [1, 0, 2, 1],
    gbrg: [1, 2, 0, 1],
    rgbi_4x4: [2, 1, 0, 1, 1, 3, 1, 3, 0, 1, 2, 1, 1, 3, 1, 3],
    xtrans: [
      1, 2, 0, 1, 0, 2, 0, 1, 1, 2, 1, 1, 2, 1, 1, 0, 1, 1, 1, 0, 2, 1, 2, 0, 2, 1, 1, 0, 1, 1, 0,
      1, 1, 2, 1, 1,
    ],
    rccb: [0, 3, 3, 2],
    rccc: [0, 3, 3, 3],
    rgbw: [0, 1, 2, 3],
    quad_rggb: [0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 2, 2, 1, 1, 2, 2],
  };
function Ne(u) {
  return u === 2 ? 1 : u === 4 ? 2 : 3;
}
function le(u, e, r, t) {
  let a = Fe(t.pattern),
    n = a.period,
    s = se[a.id] || se.rggb,
    m = a.channels,
    o = ((t.offsetX % n) + n) % n,
    i = ((t.offsetY % n) + n) % n,
    l = (d, w) => s[((w + i) % n) * n + ((d + o) % n)],
    p = new Float32Array(e * r);
  if (t.whiteLevel > t.blackLevel) {
    let d = 1 / (t.whiteLevel - t.blackLevel);
    for (let w = 0; w < p.length; w++) p[w] = (u[w] - t.blackLevel) * d;
  } else p.set(u.subarray(0, e * r));
  let T = t.gainR,
    f = t.gainG,
    b = t.gainB;
  if (t.autoWb) {
    let d = [0, 0, 0, 0],
      w = [0, 0, 0, 0];
    for (let _ = 0; _ < r; _++)
      for (let g = 0; g < e; g++) {
        let F = l(g, _);
        ((d[F] += p[_ * e + g]), w[F]++);
      }
    let A = _ => (w[_] > 0 ? d[_] / w[_] : 0),
      R = A(X.G),
      E = R > 1e-9 ? R : A(X.I),
      y = _ => (_ > 1e-9 && E > 1e-9 ? E / _ : 1);
    ((T = y(A(X.R))), (f = y(R)), (b = y(A(X.B))));
  }
  if (Math.abs(T - 1) > 1e-6 || Math.abs(f - 1) > 1e-6 || Math.abs(b - 1) > 1e-6) {
    let d = [T, f, b, 1];
    for (let w = 0; w < r; w++) for (let A = 0; A < e; A++) p[w * e + A] *= d[l(A, w)];
  }
  let c = Ne(n),
    M = d => c + 1 - Math.abs(d),
    h = new Float32Array(e * r * m),
    x = t.algorithm === 'nearest';
  for (let d = 0; d < r; d++)
    for (let w = 0; w < e; w++) {
      let A = l(w, d),
        R = p[d * e + w],
        E = (d * e + w) * m;
      for (let y = 0; y < m; y++) {
        if (y === A) {
          h[E + y] = R;
          continue;
        }
        let _ = 0,
          g = 0,
          F = R,
          v = 1 / 0;
        for (let U = -c; U <= c; U++) {
          let D = d + U;
          if (!(D < 0 || D >= r))
            for (let L = -c; L <= c; L++) {
              let S = w + L;
              if (S < 0 || S >= e || l(S, D) !== y) continue;
              let I = p[D * e + S];
              if (x) {
                let P = Math.abs(L) + Math.abs(U);
                P < v && ((v = P), (F = I));
              } else {
                let P = M(L) * M(U);
                ((_ += P * I), (g += P));
              }
            }
        }
        h[E + y] = x ? F : g > 0 ? _ / g : R;
      }
    }
  if (t.whiteLevel > t.blackLevel)
    for (let d = 0; d < h.length; d++) h[d] = h[d] < 0 ? 0 : h[d] > 1 ? 1 : h[d];
  return { data: h, channels: m, gains: { r: T, g: f, b }, usedWasm: !1 };
}
function De(u, e, r) {
  return [
    u.pattern,
    u.algorithm,
    u.offsetX,
    u.offsetY,
    u.autoWb ? 'auto' : `${u.gainR},${u.gainG},${u.gainB}`,
    u.blackLevel,
    u.whiteLevel,
    e,
    r,
  ].join('|');
}
var Y = null,
  K = '',
  W = null;
function Ze() {
  return W ? W.gains : null;
}
function Qe(u, e, r) {
  if (!W) return null;
  let { data: t, channels: a } = W,
    n = (e * r + u) * a;
  if (n < 0 || n + a > t.length) return null;
  let s = [];
  for (let m = 0; m < a; m++) s.push(t[n + m]);
  return s;
}
function et() {
  ((Y = null), (K = ''), (W = null));
}
function ue(u, e, r, t) {
  let a = De(t, e, r);
  if (Y === u && K === a && W) return W;
  let n = u instanceof Float32Array ? u : Float32Array.from(u),
    s,
    m = ee();
  if (m && typeof m.demosaic == 'function')
    try {
      let o = m.demosaic(
        n,
        e,
        r,
        t.pattern,
        t.algorithm,
        t.offsetX,
        t.offsetY,
        t.blackLevel,
        t.whiteLevel,
        t.autoWb,
        t.gainR,
        t.gainG,
        t.gainB
      );
      ((s = {
        data: o.take_data(),
        channels: o.channels,
        gains: { r: o.gain_r, g: o.gain_g, b: o.gain_b },
        usedWasm: !0,
      }),
        o.free?.());
    } catch (o) {
      (console.warn('[Debayer] WASM demosaic failed, falling back to JS:', o),
        (s = le(n, e, r, t)));
    }
  else s = le(n, e, r, t);
  return ((Y = u), (K = a), (W = s), s);
}
function ce(u, e) {
  if (e === 'rgb') {
    if (u.channels === 4) {
      let n = u.data.length / 4,
        s = new Float32Array(n * 3);
      for (let m = 0; m < n; m++)
        ((s[m * 3] = u.data[m * 4]),
          (s[m * 3 + 1] = u.data[m * 4 + 1]),
          (s[m * 3 + 2] = u.data[m * 4 + 2]));
      return { data: s, channels: 3 };
    }
    return { data: u.data, channels: 3 };
  }
  let r = e === 'r' ? 0 : e === 'g' ? 1 : e === 'b' ? 2 : 3;
  if (r >= u.channels) return { data: u.data, channels: u.channels };
  let t = u.data.length / u.channels,
    a = new Float32Array(t);
  for (let n = 0; n < t; n++) a[n] = u.data[n * u.channels + r];
  return { data: a, channels: 1 };
}
function me(u, e) {
  return !!u && u.enabled && e === 1 && u.view !== 'mosaic';
}
function tt(u) {
  return u === 32803;
}
function J(u, e, r, t) {
  return t
    ? (Math.round(u / 257) << 16) | (Math.round(e / 257) << 8) | Math.round(r / 257)
    : (u << 16) | (e << 8) | r;
}
function de(u, e, r) {
  return !Number.isFinite(u) || !Number.isFinite(e) || !Number.isFinite(r)
    ? NaN
    : J(
        Math.round(Math.max(0, Math.min(255, u))),
        Math.round(Math.max(0, Math.min(255, e))),
        Math.round(Math.max(0, Math.min(255, r))),
        !1
      );
}
var B = class {
    static getNormalizationRange(e, r, t, a = !1, n = 0) {
      let s, m;
      if (e.normalization && e.normalization.autoNormalize)
        ((s = r && Number.isFinite(r.min) ? r.min : n),
          (m = r && Number.isFinite(r.max) ? r.max : t));
      else if (e.normalization && e.normalization.gammaMode) ((s = n), (m = t));
      else if (
        e.normalization &&
        e.normalization.min !== void 0 &&
        e.normalization.max !== void 0
      ) {
        if (((s = e.normalization.min), (m = e.normalization.max), e.normalizedFloatMode && !a)) {
          let o = t - n;
          ((s = n + s * o), (m = n + m * o));
        }
      } else ((s = n), (m = t));
      return { min: s, max: m };
    }
    static needsStats(e) {
      return !e.normalization?.gammaMode && e.normalization?.autoNormalize !== !1;
    }
    static applyGammaAndBrightness(e, r) {
      let t = r.gamma?.in ?? 1,
        a = r.gamma?.out ?? 1,
        n = r.brightness?.offset ?? 0,
        s = Math.pow(e, t);
      return ((s *= Math.pow(2, n)), Math.pow(s, 1 / a));
    }
    static generateLut(e, r, t, a, n) {
      let s = performance.now(),
        m = t + 1,
        o = new Uint8Array(m),
        i = n - a,
        l = i > 0 ? 1 / i : 0;
      for (let p = 0; p < m; p++) {
        let f = (p - a) * l;
        f = this.applyGammaAndBrightness(f, e);
        let b = Math.round(Math.max(0, Math.min(1, f)) * 255);
        o[p] = b;
      }
      return (
        console.log(`[LUT] ${r}-bit LUT generation took ${(performance.now() - s).toFixed(2)}ms`),
        o
      );
    }
    static isIdentityTransformation(e) {
      let r = e.gamma?.in ?? 1,
        t = e.gamma?.out ?? 1,
        a = e.brightness?.offset ?? 0;
      return Math.abs(r - t) < 0.001 && Math.abs(a) < 0.001;
    }
    static getEffectiveVisualizationRange(e, r, t) {
      let a = e.gamma?.in ?? 1,
        n = e.gamma?.out ?? 1,
        s = e.brightness?.offset ?? 0,
        m = t - r;
      if (this.isIdentityTransformation(e)) return { min: r, max: t };
      let o = r,
        l = 1 / Math.pow(2, s),
        T = Math.pow(l, 1 / a) * m + r;
      return { min: o, max: T };
    }
  },
  q = class {
    static calculateFloatStats(e, r, t, a) {
      let n = performance.now(),
        s = 1 / 0,
        m = -1 / 0,
        o = r * t;
      if (a === 1 || a === 3) {
        let i = o * a;
        for (let l = 0; l < i; l++) {
          let p = e[l];
          (p < s && p !== -1 / 0 && (s = p), p > m && p !== 1 / 0 && (m = p));
        }
      } else {
        let i = a === 2 ? 1 : Math.min(a, 3);
        for (let l = 0; l < o; l++) {
          let p = l * a;
          for (let T = 0; T < i; T++) {
            let f = e[p + T];
            f === f && f !== 1 / 0 && f !== -1 / 0 && (f < s && (s = f), f > m && (m = f));
          }
        }
      }
      return (
        console.log(`[Stats] Float stats calculation took ${(performance.now() - n).toFixed(2)}ms`),
        N.mark('stats'),
        { min: s, max: m }
      );
    }
    static calculateIntegerStats(e, r, t, a, n = !1) {
      let s = 1 / 0,
        m = -1 / 0,
        o = r * t;
      if (n && a >= 3) {
        let i = e instanceof Uint16Array,
          l = e instanceof Float32Array;
        for (let p = 0; p < o; p++) {
          let T = p * a,
            f = l ? de(e[T], e[T + 1], e[T + 2]) : J(e[T], e[T + 1], e[T + 2], i);
          (f < s && (s = f), f > m && (m = f));
        }
      } else if (
        (a === 1 || a === 3) &&
        e.length === o * a &&
        (e instanceof Uint16Array || e instanceof Uint8Array || e instanceof Uint8ClampedArray)
      ) {
        let i = ie(e);
        ((s = i.min), (m = i.max));
      } else if (a === 1)
        for (let i = 0; i < o; i++) {
          let l = e[i];
          (l < s && (s = l), l > m && (m = l));
        }
      else {
        let i = a === 2 ? 1 : Math.min(a, 3);
        for (let l = 0; l < o; l++) {
          let p = l * a;
          for (let T = 0; T < i; T++) {
            let f = e[p + T];
            (f < s && (s = f), f > m && (m = f));
          }
        }
      }
      return (N.mark('stats'), { min: s, max: m });
    }
    static calculateExtendedStats(e, r, t, a) {
      let n = 1 / 0,
        s = -1 / 0,
        m = 0,
        o = 0,
        i = 0,
        l = 0,
        p = r * t,
        T = a === 1 || a === 2 ? 1 : Math.min(a, 3);
      for (let c = 0; c < p; c++) {
        let M = c * a;
        for (let h = 0; h < T; h++) {
          let x = e[M + h];
          Number.isFinite(x)
            ? (x < n && (n = x), x > s && (s = x), (m += x), (o += x * x), i++)
            : l++;
        }
      }
      let f = i > 0 ? m / i : NaN,
        b = i > 0 ? Math.max(0, o / i - f * f) : NaN;
      return {
        min: i > 0 ? n : NaN,
        max: i > 0 ? s : NaN,
        mean: f,
        std: Math.sqrt(b),
        validCount: i,
        nonFiniteCount: l,
        totalCount: p * T,
      };
    }
  },
  fe = class {
    static _finishSingleChannelRenderHistogram(e, r, t, a) {
      let n = new Uint32Array(e),
        s = new Uint32Array(e),
        m = new Uint32Array(e),
        i = (f => {
          let b = 0,
            c = 255,
            M = 0,
            h = 0;
          for (let x = 0; x < 256; x++)
            f[x] > 0 && (h === 0 && (b = x), (c = x), (M += x * f[x]), (h += f[x]));
          return { minBin: b, maxBin: c, meanBin: h > 0 ? M / h : 0, total: h };
        })(e),
        l = a.count > 0 ? a.sum / a.count : 0,
        p = a.count > 0 ? a.min : 0,
        T = a.count > 0 ? a.max : 0;
      return {
        histogramData: {
          r: e,
          g: n,
          b: s,
          luminance: m,
          nanCount: r,
          stats: { r: i, g: i, b: i, luminance: i },
        },
        originalStats: {
          r: { min: p, max: T, mean: l, total: a.count },
          g: { min: p, max: T, mean: l, total: a.count },
          b: { min: p, max: T, mean: l, total: a.count },
        },
        valueRange: t,
      };
    }
    static render(e, r, t, a, n, s, m, o = {}) {
      let i = performance.now();
      if (me(m?.debayer, a)) {
        let p = m.debayer,
          T = ue(e, r, t, p),
          f = ce(T, p.view);
        ((e = f.data),
          (a = f.channels),
          (n = !0),
          p.whiteLevel > p.blackLevel && (o = { ...o, typeMax: 1, typeMin: 0 }),
          (s = q.calculateFloatStats(f.data, r, t, f.channels)));
      }
      let l = this._renderInternal(e, r, t, a, n, s, m, o);
      if (
        (o.collectHistogram &&
          o.renderHistogramResult?.valueRange &&
          (o.renderHistogramResult.valueRange.isFloat = n),
        a === 1 &&
          m &&
          m.displayColormap &&
          m.displayColormap !== 'none' &&
          this._applyDisplayColormap(l, e, n, m.displayColormap),
        o.flipY)
      ) {
        let p = this._flipY(l);
        return (
          console.log(
            `[Render] Total render time: ${(performance.now() - i).toFixed(2)}ms (with flip)`
          ),
          N.mark('render'),
          p
        );
      }
      return (
        console.log(`[Render] Total render time: ${(performance.now() - i).toFixed(2)}ms`),
        N.mark('render'),
        l
      );
    }
    static displayLut(e, r, t, a, n) {
      let s = [r, t, a, n, e.gamma?.in ?? 1, e.gamma?.out ?? 1, e.brightness?.offset ?? 0].join(
        '/'
      );
      if (this.lastLut?.key === s) return this.lastLut.values;
      let m = B.generateLut(e, r, t, a, n);
      return ((this.lastLut = { key: s, values: m }), m);
    }
    static floatDisplayLut(e, r, t) {
      let { min: a, max: n } = B.getEffectiveVisualizationRange(e, r, t),
        s = { ...e, brightness: { ...e.brightness, offset: 0 } };
      return {
        lut: this.displayLut(s, 16, 65535, 0, 65535),
        low: a,
        scale: n > a ? 65535 / (n - a) : 0,
      };
    }
    static _renderRgb24(e, r, t, a, n, s, m, o) {
      let i = new Uint8ClampedArray(r * t * 4),
        l = m.nanColor || { r: 255, g: 0, b: 255 },
        p = l.a ?? 255,
        T = m.nodataValue ?? NaN,
        f = s > n ? 1 / (s - n) : 0,
        b = m.uint16Samples || e instanceof Uint16Array,
        c = !b && !(e instanceof Uint8Array || e instanceof Uint8ClampedArray);
      for (let M = 0, h = 0; h < i.length; M += a, h += 4) {
        let x = e[M],
          d = e[M + 1],
          w = e[M + 2],
          A = c ? de(x, d, w) : J(x, d, w, b);
        if (!Number.isFinite(A) || x === T || d === T || w === T) {
          ((i[h] = l.r), (i[h + 1] = l.g), (i[h + 2] = l.b), (i[h + 3] = p));
          continue;
        }
        let R = (A - n) * f;
        (o && (R = B.applyGammaAndBrightness(R, o)),
          (i[h] = i[h + 1] = i[h + 2] = Math.round(Math.max(0, Math.min(1, R)) * 255)),
          (i[h + 3] = 255));
      }
      return new ImageData(i, r, t);
    }
    static _renderInternal(e, r, t, a, n, s, m, o = {}) {
      let i,
        l = o.typeMin ?? 0,
        p = o.rgbAs24BitGrayscale && a >= 3;
      p
        ? (i = 16777215)
        : o.typeMax !== void 0
          ? (i = o.typeMax)
          : n
            ? (i = 1)
            : o.uint16Samples || e instanceof Uint16Array
              ? (i = 65535)
              : (i = 255);
      let T = m.normalization?.gammaMode || !1,
        f = B.isIdentityTransformation(m),
        b,
        c;
      if (T && f) ((b = l), (c = i));
      else {
        let h = B.getNormalizationRange(m, s, i, n && !p, l);
        ((b = h.min), (c = h.max));
      }
      if (p) return this._renderRgb24(e, r, t, a, b, c, o, T && !f ? m : void 0);
      let M = n || (e instanceof Float32Array && !o.uint16Samples && (i > 255 || l < 0));
      return T
        ? f
          ? M
            ? this._renderFloatDirect(e, r, t, a, b, c, o)
            : o.uint16Samples || e instanceof Uint16Array
              ? this._renderUint16Direct(e, r, t, a, b, c, o)
              : this._renderUint8Direct(e, r, t, a, b, c, o)
          : M
            ? this._renderFloatWithLUT(e, r, t, a, b, c, m, o)
            : o.uint16Samples || e instanceof Uint16Array
              ? this._renderUint16WithLUT(e, r, t, a, b, c, m, o)
              : this._renderUint8WithLUT(e, r, t, a, b, c, m, o)
        : M
          ? this._renderFloatDirect(e, r, t, a, b, c, o)
          : o.uint16Samples || e instanceof Uint16Array
            ? this._renderUint16Direct(e, r, t, a, b, c, o)
            : this._renderUint8Direct(e, r, t, a, b, c, o);
    }
    static _flipY(e) {
      let r = e.width,
        t = e.height,
        a = e.data,
        n = r * 4,
        s = new Uint8ClampedArray(n);
      for (let m = 0; m < t / 2; m++) {
        let o = m * n,
          i = (t - 1 - m) * n;
        (s.set(a.subarray(o, o + n)), a.copyWithin(o, i, i + n), a.set(s, i));
      }
      return e;
    }
    static _applyDisplayColormap(e, r, t, a) {
      let n = $(a);
      if (!n) return;
      let s = e.data,
        m = e.width * e.height;
      for (let o = 0; o < m; o++) {
        if (t && !Number.isFinite(r[o])) continue;
        let i = o * 4,
          l = s[i] * 3;
        ((s[i] = n[l]), (s[i + 1] = n[l + 1]), (s[i + 2] = n[l + 2]));
      }
    }
    static _renderFloatDirect(e, r, t, a, n, s, m) {
      let o = new Uint8ClampedArray(r * t * 4),
        i = m.nanColor || { r: 255, g: 0, b: 255 },
        l = i.a === void 0 ? 255 : i.a,
        p = m.typeMax || 1,
        T = m.extraSamplesAreAlpha !== !1,
        f = m.nodataValue ?? NaN,
        b = s - n,
        c = b > 0 ? 1 / b : 0,
        h = m.collectHistogram === !0 && a === 1 ? new Uint32Array(256) : null,
        x = 0,
        d = { min: 1 / 0, max: -1 / 0, sum: 0, count: 0 };
      if (a === 1) {
        for (let w = 0; w < r * t; w++) {
          let A = w * 4,
            R = e[w];
          if (!Number.isFinite(R) || R === f) {
            ((o[A] = i.r), (o[A + 1] = i.g), (o[A + 2] = i.b), (o[A + 3] = l), h && x++);
            continue;
          }
          let E = (R - n) * c,
            y = Math.round(Math.max(0, Math.min(1, E)) * 255);
          ((o[A] = y),
            (o[A + 1] = y),
            (o[A + 2] = y),
            (o[A + 3] = 255),
            h &&
              (h[y]++,
              R < d.min && (d.min = R),
              R > d.max && (d.max = R),
              (d.sum += R),
              d.count++));
        }
        return (
          h &&
            (m.renderHistogramResult = this._finishSingleChannelRenderHistogram(
              h,
              x,
              { min: n, max: s, isFloat: !0 },
              d
            )),
          new ImageData(o, r, t)
        );
      }
      for (let w = 0; w < r * t; w++) {
        let A = 0,
          R = 0,
          E = 0,
          y = 255;
        if (a === 1) {
          let g = e[w];
          if (!Number.isFinite(g) || g === f) ((A = i.r), (R = i.g), (E = i.b), (y = l), x++);
          else {
            let F = (g - n) * c,
              v = Math.round(Math.max(0, Math.min(1, F)) * 255);
            ((A = R = E = v),
              h &&
                (h[v]++,
                g < d.min && (d.min = g),
                g > d.max && (d.max = g),
                (d.sum += g),
                d.count++));
          }
        } else if (a === 3) {
          let g = w * 3,
            F = e[g],
            v = e[g + 1],
            U = e[g + 2];
          !Number.isFinite(F) ||
          !Number.isFinite(v) ||
          !Number.isFinite(U) ||
          F === f ||
          v === f ||
          U === f
            ? ((A = i.r), (R = i.g), (E = i.b), (y = l))
            : ((A = Math.round(Math.max(0, Math.min(1, (F - n) * c)) * 255)),
              (R = Math.round(Math.max(0, Math.min(1, (v - n) * c)) * 255)),
              (E = Math.round(Math.max(0, Math.min(1, (U - n) * c)) * 255)));
        } else if (a === 4) {
          let g = w * 4,
            F = e[g],
            v = e[g + 1],
            U = e[g + 2],
            D = e[g + 3];
          !Number.isFinite(F) ||
          !Number.isFinite(v) ||
          !Number.isFinite(U) ||
          F === f ||
          v === f ||
          U === f
            ? ((A = i.r), (R = i.g), (E = i.b), (y = l))
            : ((A = Math.round(Math.max(0, Math.min(1, (F - n) * c)) * 255)),
              (R = Math.round(Math.max(0, Math.min(1, (v - n) * c)) * 255)),
              (E = Math.round(Math.max(0, Math.min(1, (U - n) * c)) * 255)),
              T && Number.isFinite(D) && (y = Math.round(Math.max(0, Math.min(1, D / p)) * 255)));
        } else if (a === 2) {
          let g = w * 2,
            F = e[g],
            v = e[g + 1],
            U = w * 4;
          if (!Number.isFinite(F) || F === f) {
            ((o[U] = i.r), (o[U + 1] = i.g), (o[U + 2] = i.b), (o[U + 3] = l));
            continue;
          }
          let D = Math.round(Math.max(0, Math.min(1, (F - n) * c)) * 255);
          ((o[U] = D),
            (o[U + 1] = D),
            (o[U + 2] = D),
            (o[U + 3] =
              T && Number.isFinite(v) ? Math.round(Math.max(0, Math.min(1, v / p)) * 255) : 255));
          continue;
        } else if (a > 4) {
          let g = w * a,
            F = e[g],
            v = e[g + 1],
            U = e[g + 2],
            D = w * 4;
          !Number.isFinite(F) ||
          !Number.isFinite(v) ||
          !Number.isFinite(U) ||
          F === f ||
          v === f ||
          U === f
            ? ((o[D] = i.r), (o[D + 1] = i.g), (o[D + 2] = i.b), (o[D + 3] = l))
            : ((o[D] = Math.round(Math.max(0, Math.min(1, (F - n) * c)) * 255)),
              (o[D + 1] = Math.round(Math.max(0, Math.min(1, (v - n) * c)) * 255)),
              (o[D + 2] = Math.round(Math.max(0, Math.min(1, (U - n) * c)) * 255)),
              (o[D + 3] = 255));
          continue;
        }
        let _ = w * 4;
        ((o[_] = A), (o[_ + 1] = R), (o[_ + 2] = E), (o[_ + 3] = y));
      }
      return (
        h &&
          (m.renderHistogramResult = this._finishSingleChannelRenderHistogram(
            h,
            x,
            { min: n, max: s, isFloat: !0 },
            d
          )),
        new ImageData(o, r, t)
      );
    }
    static _renderFloatWithLUT(e, r, t, a, n, s, m, o) {
      let i = new Uint8ClampedArray(r * t * 4),
        l = o.nanColor || { r: 255, g: 0, b: 255 },
        p = l.a === void 0 ? 255 : l.a,
        T = o.typeMax || 1,
        f = o.extraSamplesAreAlpha !== !1,
        b = o.nodataValue ?? NaN,
        { lut: c, low: M, scale: h } = this.floatDisplayLut(m, n, s),
        d = o.collectHistogram === !0 && a === 1 ? new Uint32Array(256) : null,
        w = 0,
        A = { min: 1 / 0, max: -1 / 0, sum: 0, count: 0 };
      if (a === 1) {
        for (let R = 0; R < r * t; R++) {
          let E = R * 4,
            y = e[R];
          if (!Number.isFinite(y) || y === b) {
            ((i[E] = l.r), (i[E + 1] = l.g), (i[E + 2] = l.b), (i[E + 3] = p), d && w++);
            continue;
          }
          let _ = Math.round(Math.max(0, Math.min(65535, (y - M) * h))),
            g = c[_];
          ((i[E] = g),
            (i[E + 1] = g),
            (i[E + 2] = g),
            (i[E + 3] = 255),
            d &&
              (d[g]++,
              y < A.min && (A.min = y),
              y > A.max && (A.max = y),
              (A.sum += y),
              A.count++));
        }
        return (
          d &&
            (o.renderHistogramResult = this._finishSingleChannelRenderHistogram(
              d,
              w,
              { min: n, max: s, isFloat: !0 },
              A
            )),
          new ImageData(i, r, t)
        );
      }
      for (let R = 0; R < r * t; R++) {
        let E = 0,
          y = 0,
          _ = 0,
          g = 255;
        if (a === 1) {
          let v = e[R];
          if (!Number.isFinite(v) || v === b) ((E = l.r), (y = l.g), (_ = l.b), (g = p), w++);
          else {
            let U = Math.round(Math.max(0, Math.min(65535, (v - M) * h)));
            ((E = y = _ = c[U]),
              d &&
                (d[E]++,
                v < A.min && (A.min = v),
                v > A.max && (A.max = v),
                (A.sum += v),
                A.count++));
          }
        } else if (a === 3) {
          let v = R * 3,
            U = e[v],
            D = e[v + 1],
            L = e[v + 2];
          if (
            !Number.isFinite(U) ||
            !Number.isFinite(D) ||
            !Number.isFinite(L) ||
            U === b ||
            D === b ||
            L === b
          )
            ((E = l.r), (y = l.g), (_ = l.b), (g = p));
          else {
            let S = Math.round(Math.max(0, Math.min(65535, (U - M) * h))),
              I = Math.round(Math.max(0, Math.min(65535, (D - M) * h))),
              P = Math.round(Math.max(0, Math.min(65535, (L - M) * h)));
            ((E = c[S]), (y = c[I]), (_ = c[P]));
          }
        } else if (a === 4) {
          let v = R * 4,
            U = e[v],
            D = e[v + 1],
            L = e[v + 2],
            S = e[v + 3];
          if (
            !Number.isFinite(U) ||
            !Number.isFinite(D) ||
            !Number.isFinite(L) ||
            U === b ||
            D === b ||
            L === b
          )
            ((E = l.r), (y = l.g), (_ = l.b), (g = p));
          else {
            let I = Math.round(Math.max(0, Math.min(65535, (U - M) * h))),
              P = Math.round(Math.max(0, Math.min(65535, (D - M) * h))),
              H = Math.round(Math.max(0, Math.min(65535, (L - M) * h)));
            ((E = c[I]),
              (y = c[P]),
              (_ = c[H]),
              f && Number.isFinite(S) && (g = Math.round(Math.max(0, Math.min(1, S / T)) * 255)));
          }
        } else if (a === 2) {
          let v = R * 2,
            U = e[v],
            D = e[v + 1],
            L = R * 4;
          if (!Number.isFinite(U) || U === b) {
            ((i[L] = l.r), (i[L + 1] = l.g), (i[L + 2] = l.b), (i[L + 3] = p));
            continue;
          }
          let S = Math.round(Math.max(0, Math.min(65535, (U - M) * h))),
            I = c[S];
          ((i[L] = I),
            (i[L + 1] = I),
            (i[L + 2] = I),
            (i[L + 3] =
              f && Number.isFinite(D) ? Math.round(Math.max(0, Math.min(1, D / T)) * 255) : 255));
          continue;
        } else if (a > 4) {
          let v = R * a,
            U = e[v],
            D = e[v + 1],
            L = e[v + 2],
            S = R * 4;
          if (
            !Number.isFinite(U) ||
            !Number.isFinite(D) ||
            !Number.isFinite(L) ||
            U === b ||
            D === b ||
            L === b
          )
            ((i[S] = l.r), (i[S + 1] = l.g), (i[S + 2] = l.b), (i[S + 3] = p));
          else {
            let I = Math.round(Math.max(0, Math.min(65535, (U - M) * h))),
              P = Math.round(Math.max(0, Math.min(65535, (D - M) * h))),
              H = Math.round(Math.max(0, Math.min(65535, (L - M) * h)));
            ((i[S] = c[I]), (i[S + 1] = c[P]), (i[S + 2] = c[H]), (i[S + 3] = 255));
          }
          continue;
        }
        let F = R * 4;
        ((i[F] = E), (i[F + 1] = y), (i[F + 2] = _), (i[F + 3] = g));
      }
      return (
        d &&
          (o.renderHistogramResult = this._finishSingleChannelRenderHistogram(
            d,
            w,
            { min: n, max: s, isFloat: !0 },
            A
          )),
        new ImageData(i, r, t)
      );
    }
    static _renderUint16Direct(e, r, t, a, n, s, m = {}) {
      let o = new Uint8ClampedArray(r * t * 4),
        i = m.nanColor || { r: 255, g: 0, b: 255 },
        l = i.a === void 0 ? 255 : i.a,
        p = m.extraSamplesAreAlpha !== !1,
        T = 255 / (m.typeMax || 65535),
        f = m.nodataValue ?? NaN,
        b = s - n,
        c = b > 0 ? 255 / b : 0;
      for (let M = 0; M < r * t; M++) {
        let h = 0,
          x = 0,
          d = 0,
          w = 255;
        if (a === 1) {
          let R = e[M];
          if (!Number.isFinite(R) || R === f) {
            let E = M * 4;
            ((o[E] = i.r), (o[E + 1] = i.g), (o[E + 2] = i.b), (o[E + 3] = l));
            continue;
          }
          h = x = d = Math.round((Math.max(n, Math.min(s, R)) - n) * c);
        } else if (a === 3) {
          let R = M * 3,
            E = e[R],
            y = e[R + 1],
            _ = e[R + 2];
          if (
            !Number.isFinite(E) ||
            !Number.isFinite(y) ||
            !Number.isFinite(_) ||
            E === f ||
            y === f ||
            _ === f
          ) {
            let g = M * 4;
            ((o[g] = i.r), (o[g + 1] = i.g), (o[g + 2] = i.b), (o[g + 3] = l));
            continue;
          }
          ((h = Math.round((Math.max(n, Math.min(s, E)) - n) * c)),
            (x = Math.round((Math.max(n, Math.min(s, y)) - n) * c)),
            (d = Math.round((Math.max(n, Math.min(s, _)) - n) * c)));
        } else if (a === 4) {
          let R = M * 4,
            E = e[R],
            y = e[R + 1],
            _ = e[R + 2];
          if (
            !Number.isFinite(E) ||
            !Number.isFinite(y) ||
            !Number.isFinite(_) ||
            E === f ||
            y === f ||
            _ === f
          ) {
            let F = M * 4;
            ((o[F] = i.r), (o[F + 1] = i.g), (o[F + 2] = i.b), (o[F + 3] = l));
            continue;
          }
          ((h = Math.round((Math.max(n, Math.min(s, E)) - n) * c)),
            (x = Math.round((Math.max(n, Math.min(s, y)) - n) * c)),
            (d = Math.round((Math.max(n, Math.min(s, _)) - n) * c)));
          let g = M * 4;
          ((o[g] = h),
            (o[g + 1] = x),
            (o[g + 2] = d),
            (o[g + 3] = p ? Math.round(e[R + 3] * T) : 255));
          continue;
        } else if (a === 2) {
          let R = M * 2,
            E = e[R],
            y = e[R + 1],
            _ = M * 4;
          if (!Number.isFinite(E) || E === f) {
            ((o[_] = i.r), (o[_ + 1] = i.g), (o[_ + 2] = i.b), (o[_ + 3] = l));
            continue;
          }
          let g = Math.round((Math.max(n, Math.min(s, E)) - n) * c);
          ((o[_] = g),
            (o[_ + 1] = g),
            (o[_ + 2] = g),
            (o[_ + 3] = p && Number.isFinite(y) ? Math.round(y * T) : 255));
          continue;
        } else if (a > 4) {
          let R = M * a,
            E = e[R],
            y = e[R + 1],
            _ = e[R + 2],
            g = M * 4;
          if (
            !Number.isFinite(E) ||
            !Number.isFinite(y) ||
            !Number.isFinite(_) ||
            E === f ||
            y === f ||
            _ === f
          ) {
            ((o[g] = i.r), (o[g + 1] = i.g), (o[g + 2] = i.b), (o[g + 3] = l));
            continue;
          }
          ((o[g] = Math.round((Math.max(n, Math.min(s, E)) - n) * c)),
            (o[g + 1] = Math.round((Math.max(n, Math.min(s, y)) - n) * c)),
            (o[g + 2] = Math.round((Math.max(n, Math.min(s, _)) - n) * c)),
            (o[g + 3] = 255));
          continue;
        }
        let A = M * 4;
        ((o[A] = h), (o[A + 1] = x), (o[A + 2] = d), (o[A + 3] = w));
      }
      return new ImageData(o, r, t);
    }
    static _renderUint16WithLUT(e, r, t, a, n, s, m, o = {}) {
      let i = new Uint8ClampedArray(r * t * 4),
        l = o.nanColor || { r: 255, g: 0, b: 255 },
        p = l.a === void 0 ? 255 : l.a,
        T = o.extraSamplesAreAlpha !== !1,
        f = 255 / (o.typeMax || 65535),
        b = o.nodataValue ?? NaN,
        c = Math.round(Math.max(0, Math.min(65535, n))),
        M = Math.round(Math.max(0, Math.min(65535, s))),
        h = this.displayLut(m, 16, 65535, c, M);
      for (let x = 0; x < r * t; x++) {
        let d = 0,
          w = 0,
          A = 0,
          R = 255;
        if (a === 1) {
          let y = e[x];
          if (!Number.isFinite(y) || y === b) {
            let _ = x * 4;
            ((i[_] = l.r), (i[_ + 1] = l.g), (i[_ + 2] = l.b), (i[_ + 3] = p));
            continue;
          }
          d = w = A = h[Math.min(65535, y)];
        } else if (a === 3) {
          let y = x * 3,
            _ = e[y],
            g = e[y + 1],
            F = e[y + 2];
          if (
            !Number.isFinite(_) ||
            !Number.isFinite(g) ||
            !Number.isFinite(F) ||
            _ === b ||
            g === b ||
            F === b
          ) {
            let v = x * 4;
            ((i[v] = l.r), (i[v + 1] = l.g), (i[v + 2] = l.b), (i[v + 3] = p));
            continue;
          }
          ((d = h[Math.min(65535, _)]), (w = h[Math.min(65535, g)]), (A = h[Math.min(65535, F)]));
        } else if (a === 4) {
          let y = x * 4,
            _ = e[y],
            g = e[y + 1],
            F = e[y + 2];
          if (
            !Number.isFinite(_) ||
            !Number.isFinite(g) ||
            !Number.isFinite(F) ||
            _ === b ||
            g === b ||
            F === b
          ) {
            let U = x * 4;
            ((i[U] = l.r), (i[U + 1] = l.g), (i[U + 2] = l.b), (i[U + 3] = p));
            continue;
          }
          ((d = h[Math.min(65535, _)]), (w = h[Math.min(65535, g)]), (A = h[Math.min(65535, F)]));
          let v = x * 4;
          ((i[v] = d),
            (i[v + 1] = w),
            (i[v + 2] = A),
            (i[v + 3] = T ? Math.round(e[y + 3] * f) : 255));
          continue;
        } else if (a === 2) {
          let y = x * 2,
            _ = e[y],
            g = e[y + 1],
            F = x * 4;
          if (!Number.isFinite(_) || _ === b) {
            ((i[F] = l.r), (i[F + 1] = l.g), (i[F + 2] = l.b), (i[F + 3] = p));
            continue;
          }
          let v = h[Math.min(65535, _)];
          ((i[F] = v),
            (i[F + 1] = v),
            (i[F + 2] = v),
            (i[F + 3] = T && Number.isFinite(g) ? Math.round(g * f) : 255));
          continue;
        } else if (a > 4) {
          let y = x * a,
            _ = e[y],
            g = e[y + 1],
            F = e[y + 2],
            v = x * 4;
          if (
            !Number.isFinite(_) ||
            !Number.isFinite(g) ||
            !Number.isFinite(F) ||
            _ === b ||
            g === b ||
            F === b
          ) {
            ((i[v] = l.r), (i[v + 1] = l.g), (i[v + 2] = l.b), (i[v + 3] = p));
            continue;
          }
          ((i[v] = h[Math.min(65535, _)]),
            (i[v + 1] = h[Math.min(65535, g)]),
            (i[v + 2] = h[Math.min(65535, F)]),
            (i[v + 3] = 255));
          continue;
        }
        let E = x * 4;
        ((i[E] = d), (i[E + 1] = w), (i[E + 2] = A), (i[E + 3] = R));
      }
      return new ImageData(i, r, t);
    }
    static _renderUint8Direct(e, r, t, a, n, s, m = {}) {
      let o = new Uint8ClampedArray(r * t * 4),
        i = m.nanColor || { r: 255, g: 0, b: 255 },
        l = i.a === void 0 ? 255 : i.a,
        p = m.extraSamplesAreAlpha !== !1,
        T = 255 / (m.typeMax || 255),
        f = m.nodataValue ?? NaN;
      if (n === 0 && s === 255)
        for (let b = 0; b < r * t; b++) {
          let c = b * 4;
          if (a === 1) {
            let M = e[b];
            if (!Number.isFinite(M) || M === f) {
              ((o[c] = i.r), (o[c + 1] = i.g), (o[c + 2] = i.b), (o[c + 3] = l));
              continue;
            }
            o[c] = o[c + 1] = o[c + 2] = M;
          } else if (a === 3) {
            let M = b * 3,
              h = e[M],
              x = e[M + 1],
              d = e[M + 2];
            if (
              !Number.isFinite(h) ||
              !Number.isFinite(x) ||
              !Number.isFinite(d) ||
              h === f ||
              x === f ||
              d === f
            ) {
              ((o[c] = i.r), (o[c + 1] = i.g), (o[c + 2] = i.b), (o[c + 3] = l));
              continue;
            }
            ((o[c] = h), (o[c + 1] = x), (o[c + 2] = d));
          } else if (a === 4) {
            let M = b * 4,
              h = e[M],
              x = e[M + 1],
              d = e[M + 2];
            if (
              !Number.isFinite(h) ||
              !Number.isFinite(x) ||
              !Number.isFinite(d) ||
              h === f ||
              x === f ||
              d === f
            ) {
              ((o[c] = i.r), (o[c + 1] = i.g), (o[c + 2] = i.b), (o[c + 3] = l));
              continue;
            }
            ((o[c] = h),
              (o[c + 1] = x),
              (o[c + 2] = d),
              (o[c + 3] = p ? Math.round(e[M + 3] * T) : 255));
            continue;
          } else if (a === 2) {
            let M = b * 2,
              h = e[M],
              x = e[M + 1];
            if (!Number.isFinite(h) || h === f) {
              ((o[c] = i.r), (o[c + 1] = i.g), (o[c + 2] = i.b), (o[c + 3] = l));
              continue;
            }
            ((o[c] = o[c + 1] = o[c + 2] = h), (o[c + 3] = p ? Math.round(x * T) : 255));
            continue;
          } else if (a > 4) {
            let M = b * a,
              h = e[M],
              x = e[M + 1],
              d = e[M + 2];
            if (
              !Number.isFinite(h) ||
              !Number.isFinite(x) ||
              !Number.isFinite(d) ||
              h === f ||
              x === f ||
              d === f
            ) {
              ((o[c] = i.r), (o[c + 1] = i.g), (o[c + 2] = i.b), (o[c + 3] = l));
              continue;
            }
            ((o[c] = h), (o[c + 1] = x), (o[c + 2] = d));
          }
          o[c + 3] = 255;
        }
      else {
        let b = s - n,
          c = b > 0 ? 255 / b : 0;
        for (let M = 0; M < r * t; M++) {
          let h = 0,
            x = 0,
            d = 0,
            w = 255;
          if (a === 1) {
            let R = e[M];
            if (!Number.isFinite(R) || R === f) {
              let E = M * 4;
              ((o[E] = i.r), (o[E + 1] = i.g), (o[E + 2] = i.b), (o[E + 3] = l));
              continue;
            }
            h = x = d = Math.round((Math.max(n, Math.min(s, R)) - n) * c);
          } else if (a === 3) {
            let R = M * 3,
              E = e[R],
              y = e[R + 1],
              _ = e[R + 2];
            if (
              !Number.isFinite(E) ||
              !Number.isFinite(y) ||
              !Number.isFinite(_) ||
              E === f ||
              y === f ||
              _ === f
            ) {
              let g = M * 4;
              ((o[g] = i.r), (o[g + 1] = i.g), (o[g + 2] = i.b), (o[g + 3] = l));
              continue;
            }
            ((h = Math.round((Math.max(n, Math.min(s, E)) - n) * c)),
              (x = Math.round((Math.max(n, Math.min(s, y)) - n) * c)),
              (d = Math.round((Math.max(n, Math.min(s, _)) - n) * c)));
          } else if (a === 4) {
            let R = M * 4,
              E = e[R],
              y = e[R + 1],
              _ = e[R + 2];
            if (
              !Number.isFinite(E) ||
              !Number.isFinite(y) ||
              !Number.isFinite(_) ||
              E === f ||
              y === f ||
              _ === f
            ) {
              let F = M * 4;
              ((o[F] = i.r), (o[F + 1] = i.g), (o[F + 2] = i.b), (o[F + 3] = l));
              continue;
            }
            ((h = Math.round((Math.max(n, Math.min(s, E)) - n) * c)),
              (x = Math.round((Math.max(n, Math.min(s, y)) - n) * c)),
              (d = Math.round((Math.max(n, Math.min(s, _)) - n) * c)));
            let g = M * 4;
            ((o[g] = h),
              (o[g + 1] = x),
              (o[g + 2] = d),
              (o[g + 3] = p ? Math.round(e[R + 3] * T) : 255));
            continue;
          } else if (a === 2) {
            let R = M * 2,
              E = e[R],
              y = e[R + 1];
            if (!Number.isFinite(E) || E === f) {
              let g = M * 4;
              ((o[g] = i.r), (o[g + 1] = i.g), (o[g + 2] = i.b), (o[g + 3] = l));
              continue;
            }
            h = x = d = Math.round((Math.max(n, Math.min(s, E)) - n) * c);
            let _ = M * 4;
            ((o[_] = h), (o[_ + 1] = x), (o[_ + 2] = d), (o[_ + 3] = p ? Math.round(y * T) : 255));
            continue;
          } else if (a > 4) {
            let R = M * a,
              E = e[R],
              y = e[R + 1],
              _ = e[R + 2];
            if (
              !Number.isFinite(E) ||
              !Number.isFinite(y) ||
              !Number.isFinite(_) ||
              E === f ||
              y === f ||
              _ === f
            ) {
              let g = M * 4;
              ((o[g] = i.r), (o[g + 1] = i.g), (o[g + 2] = i.b), (o[g + 3] = l));
              continue;
            }
            ((h = Math.round((Math.max(n, Math.min(s, E)) - n) * c)),
              (x = Math.round((Math.max(n, Math.min(s, y)) - n) * c)),
              (d = Math.round((Math.max(n, Math.min(s, _)) - n) * c)));
          }
          let A = M * 4;
          ((o[A] = h), (o[A + 1] = x), (o[A + 2] = d), (o[A + 3] = w));
        }
      }
      return new ImageData(o, r, t);
    }
    static _renderUint8WithLUT(e, r, t, a, n, s, m, o = {}) {
      let i = new Uint8ClampedArray(r * t * 4),
        l = o.nanColor || { r: 255, g: 0, b: 255 },
        p = l.a === void 0 ? 255 : l.a,
        T = o.extraSamplesAreAlpha !== !1,
        f = 255 / (o.typeMax || 255),
        b = o.nodataValue ?? NaN,
        c = Math.round(Math.max(0, Math.min(255, n))),
        M = Math.round(Math.max(0, Math.min(255, s))),
        h = this.displayLut(m, 8, 255, c, M);
      for (let x = 0; x < r * t; x++) {
        let d = 0,
          w = 0,
          A = 0,
          R = 255;
        if (a === 1) {
          let y = e[x];
          if (!Number.isFinite(y) || y === b) {
            let _ = x * 4;
            ((i[_] = l.r), (i[_ + 1] = l.g), (i[_ + 2] = l.b), (i[_ + 3] = p));
            continue;
          }
          d = w = A = h[y];
        } else if (a === 3) {
          let y = x * 3,
            _ = e[y],
            g = e[y + 1],
            F = e[y + 2];
          if (
            !Number.isFinite(_) ||
            !Number.isFinite(g) ||
            !Number.isFinite(F) ||
            _ === b ||
            g === b ||
            F === b
          ) {
            let v = x * 4;
            ((i[v] = l.r), (i[v + 1] = l.g), (i[v + 2] = l.b), (i[v + 3] = p));
            continue;
          }
          ((d = h[_]), (w = h[g]), (A = h[F]));
        } else if (a === 4) {
          let y = x * 4,
            _ = e[y],
            g = e[y + 1],
            F = e[y + 2];
          if (
            !Number.isFinite(_) ||
            !Number.isFinite(g) ||
            !Number.isFinite(F) ||
            _ === b ||
            g === b ||
            F === b
          ) {
            let U = x * 4;
            ((i[U] = l.r), (i[U + 1] = l.g), (i[U + 2] = l.b), (i[U + 3] = p));
            continue;
          }
          ((d = h[_]), (w = h[g]), (A = h[F]));
          let v = x * 4;
          ((i[v] = d),
            (i[v + 1] = w),
            (i[v + 2] = A),
            (i[v + 3] = T ? Math.round(e[y + 3] * f) : 255));
          continue;
        } else if (a === 2) {
          let y = x * 2,
            _ = e[y],
            g = e[y + 1];
          if (!Number.isFinite(_) || _ === b) {
            let v = x * 4;
            ((i[v] = l.r), (i[v + 1] = l.g), (i[v + 2] = l.b), (i[v + 3] = p));
            continue;
          }
          d = w = A = h[_];
          let F = x * 4;
          ((i[F] = d), (i[F + 1] = w), (i[F + 2] = A), (i[F + 3] = T ? Math.round(g * f) : 255));
          continue;
        } else if (a > 4) {
          let y = x * a,
            _ = e[y],
            g = e[y + 1],
            F = e[y + 2];
          if (
            !Number.isFinite(_) ||
            !Number.isFinite(g) ||
            !Number.isFinite(F) ||
            _ === b ||
            g === b ||
            F === b
          ) {
            let v = x * 4;
            ((i[v] = l.r), (i[v + 1] = l.g), (i[v + 2] = l.b), (i[v + 3] = p));
            continue;
          }
          ((d = h[_]), (w = h[g]), (A = h[F]));
        }
        let E = x * 4;
        ((i[E] = d), (i[E + 1] = w), (i[E + 2] = A), (i[E + 3] = R));
      }
      return new ImageData(i, r, t);
    }
  };
var z = null,
  O = null,
  V = null,
  k = null,
  G = null;
function lt(u) {
  z = u;
}
function ut(u, e, r, t = 0) {
  if ((V?.(), G?.cancel?.(), (G = null), (O = null), k?.bytes && he(k.offer, u, r, t))) {
    ((G = k), (k = null));
    return;
  }
  (ge(), (O = { uri: u, token: e, size: r, mtime: t }));
}
function ct(u, e, r, t) {
  if (k && he(k.offer, u, r, t)) {
    k.offer.token = e;
    return;
  }
  (ge(), (k = { offer: { uri: u, token: e, size: r, mtime: t }, bytes: null, cancel: null }));
}
function mt() {
  if (!k || k.bytes || V || G?.cancel) return;
  let u = k;
  ((u.bytes = pe(
    u.offer,
    void 0,
    e => {
      u.cancel = e;
    },
    () => {
      u.cancel = null;
    }
  )),
    u.bytes.catch(() => {
      (k === u && (k = null), G === u && (G = null));
    }));
}
function be(u, e) {
  if (!z) return null;
  if (G?.bytes && G.offer.uri === u) {
    let t = G;
    return ((G = null), (V = t.cancel), t.bytes);
  }
  if (!O || O.uri !== u) return null;
  let r = O;
  return (
    (O = null),
    V?.(),
    pe(r, e, t => {
      V = t;
    })
  );
}
function he(u, e, r, t) {
  return u.uri === e && u.size === r && u.mtime === t;
}
function ge() {
  (k?.cancel?.(), (k = null));
}
function pe(u, e, r, t) {
  let a = z,
    { token: n, size: s } = u;
  return new Promise((m, o) => {
    let i,
      l = 0,
      p = 0,
      T,
      f = x => {
        (clearTimeout(T),
          window.removeEventListener('message', h),
          e?.removeEventListener('abort', c),
          V === b && (V = null),
          t?.(),
          x ? o(x) : m(i.buffer));
      },
      b = () => f(new DOMException('Pushed source replaced', 'AbortError')),
      c = () => f(new DOMException('Load superseded', 'AbortError')),
      M = () => {
        (clearTimeout(T),
          (T = setTimeout(() => {
            ++p > 3 ? f(new Error('Pushed image source stalled')) : M();
          }, 5e3)),
          a.postMessage({ type: 'sourceRequest', token: n, offset: l }));
      };
    function h(x) {
      let d = x.data;
      if (!(d?.type !== 'sourceChunk' || d.token !== n)) {
        if (d.error) {
          f(new Error(String(d.error)));
          return;
        }
        if (d.offset === l) {
          if (l + d.bytes.byteLength > s) {
            f(new Error('Pushed image source is larger than announced'));
            return;
          }
          if (
            (!i &&
            d.bytes.byteLength === s &&
            d.bytes.byteOffset === 0 &&
            d.bytes.buffer.byteLength === s
              ? (i = d.bytes)
              : (i ?? (i = new Uint8Array(s)), i.set(d.bytes, l)),
            (l += d.bytes.byteLength),
            l === s)
          ) {
            f(null);
            return;
          }
          ((p = 0), clearTimeout(T), (T = setTimeout(M, 5e3)));
        }
      }
    }
    if (e?.aborted) {
      c();
      return;
    }
    (r(b), e?.addEventListener('abort', c), window.addEventListener('message', h), M());
  });
}
var Le = 0;
function Ce(u, e, r) {
  let t = z;
  if (!t || r?.aborted) return null;
  let a = ++Le;
  return new Promise(n => {
    let s = () => o(null),
      m = setTimeout(s, 1e4);
    function o(l) {
      (clearTimeout(m),
        window.removeEventListener('message', i),
        r?.removeEventListener('abort', s),
        n(l));
    }
    function i(l) {
      let p = l.data;
      if (p?.type !== 'rawRegion' || p.token !== u || p.id !== a) return;
      let T = p.bytes;
      o(T instanceof Uint8Array ? T : null);
    }
    (window.addEventListener('message', i),
      r?.addEventListener('abort', s, { once: !0 }),
      t.postMessage({ ...e, type: 'rawRegionRequest', token: u, id: a }));
  });
}
async function ft(u, e, r, t = 32) {
  let a = await Ce(u, e, r),
    n = e.width * e.height;
  if (!a || a.byteLength !== (n * t) / 8) return null;
  if (t === 8) return new Float32Array(a);
  if (t !== 16 && t !== 32) return null;
  let s = a.byteOffset % (t / 8) ? a.slice() : a;
  return t === 16
    ? new Float32Array(new Uint16Array(s.buffer, s.byteOffset, n))
    : new Float32Array(s.buffer, s.byteOffset, n);
}
var Se = 3e4,
  ke = 3e3;
async function Ie(u) {
  for (let e of u) {
    let r = new AbortController(),
      t = setTimeout(() => r.abort(), ke);
    try {
      let a = await fetch(e, { signal: r.signal });
      if (a.ok) return await a.arrayBuffer();
    } catch {
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}
var xe = class {
  constructor(e = 'decodeWorker.bundle.js', r = !0) {
    this._codecModuleWorker = null;
    ((this._workerBundleName = e),
      (this._needsWasm = r),
      (this._worker = null),
      (this._ready = !1),
      (this._caps = {}),
      (this._pending = new Map()),
      (this._nextId = 1),
      (this._startPromise = null),
      (this._readyResolve = void 0),
      (this._blobUrl = null),
      (this._tiffWasmModule = null),
      (this._extraWasmUrls = { jxl: [] }),
      (this._extraModulePromises = { jxl: null }),
      (this._extraModuleWorkers = { jxl: null }));
  }
  start() {
    return (
      this._startPromise ||
        (this._startPromise = this._boot().catch(e => {
          (console.warn('[DecodeWorker] Unavailable, decoding stays on the main thread:', e),
            this._teardown());
        })),
      this._startPromise
    );
  }
  whenBooting() {
    return this._startPromise && !this._ready ? this._startPromise : null;
  }
  async _boot() {
    let e = globalThis.__tiffVisualizerDecoderWarmup,
      r = e?.bundleName === this._workerBundleName ? e : void 0;
    if (r?.workerPromise && !r.workerAdopted) {
      r.workerAdopted = !0;
      try {
        let b = await r.workerPromise;
        ((this._worker = b.worker),
          (this._blobUrl = b.blobUrl),
          (this._caps = b.caps || {}),
          (this._tiffWasmModule = b.wasmModule || null),
          (b.worker.onmessage = c => this._onMessage(c.data)),
          (b.worker.onerror = c => {
            this._worker === b.worker &&
              (console.warn('[DecodeWorker] Adopted worker error:', c.message || c),
              this._teardown());
          }),
          (this._ready = !0),
          console.log(
            `[DecodeWorker] Adopted warm worker (tiff=${!!this._caps.tiff}, tiffWasm=${!!this._caps.tiffWasm})`
          ));
        return;
      } catch {}
    }
    let t = globalThis.__tiffVisualizerVendorAssets,
      a = [
        t?.workers?.[this._workerBundleName],
        new URL(`./${this._workerBundleName}`, import.meta.url).href,
        new URL(`../${this._workerBundleName}`, import.meta.url).href,
      ].filter(Boolean),
      n = [
        t?.wasm,
        new URL('./wasm/tiff-wasm.wasm', import.meta.url).href,
        new URL('../wasm/tiff-wasm.wasm', import.meta.url).href,
      ].filter(Boolean),
      s = (b, c) =>
        [
          b,
          new URL(`./wasm/${c}`, import.meta.url).href,
          new URL(`../wasm/${c}`, import.meta.url).href,
        ].filter(Boolean);
    this._extraWasmUrls = { jxl: s(t?.jxlWasm, 'jxl-wasm.wasm') };
    let m = this._needsWasm && !this._tiffWasmModule ? Q() : null,
      o = null;
    if (r?.sourcePromise)
      try {
        o = await r.sourcePromise;
      } catch {}
    for (let b of a) {
      if (o) break;
      try {
        let c = await fetch(b);
        if (c.ok) {
          o = await c.text();
          break;
        }
      } catch {}
    }
    if (!o) throw new Error(`${this._workerBundleName} not found`);
    let i = URL.createObjectURL(new Blob([o], { type: 'text/javascript' }));
    this._blobUrl = i;
    let l = new Worker(i, { type: 'module' });
    ((this._worker = l),
      (l.onmessage = b => this._onMessage(b.data)),
      (l.onerror = b => {
        this._worker === l &&
          (console.warn('[DecodeWorker] Worker error:', b.message || b), this._teardown());
      }));
    let p = this._tiffWasmModule ?? (await m);
    this._tiffWasmModule = p;
    let T = null;
    if (this._needsWasm && !p) {
      let b = r?.wasmBytesPromise || r?.getWasmBytes?.();
      if (b)
        try {
          T = (await b).slice(0);
        } catch {}
      T ?? (T = await Ie(n));
    }
    let f = await new Promise((b, c) => {
      ((this._readyResolve = b), setTimeout(() => c(new Error('worker init timeout')), 2e4));
      let M = { type: 'init', tiffWasmModule: p, tiffWasmBuffer: T, tiffWasmUrls: n };
      l.postMessage(M, T ? [T] : []);
    });
    this._worker === l &&
      ((this._caps = f || {}),
      (this._ready = !0),
      console.log(
        `[DecodeWorker] Ready (tiff=${!!this._caps.tiff}, tiffWasm=${!!this._caps.tiffWasm})`
      ));
  }
  canDecode(e) {
    return !this._ready || !this._worker
      ? !1
      : e === 'tiff' || e === 'tiff-region'
        ? !!this._caps.tiff
        : !0;
  }
  async _ensureExtraModule(e, r) {
    if (this._extraModuleWorkers[e] === r) return !0;
    this._extraModulePromises[e] ||
      (this._extraModulePromises[e] = (async () => {
        for (let a of this._extraWasmUrls[e])
          try {
            let n = await fetch(a);
            if (n.ok) return await WebAssembly.compile(await n.arrayBuffer());
          } catch {}
        return (
          console.warn(
            `[DecodeWorker] ${e} WASM not found for the worker; decoding on the main thread`
          ),
          null
        );
      })());
    let t = await this._extraModulePromises[e];
    return !t || this._worker !== r
      ? !1
      : (r.postMessage({ type: 'jxl-module', jxlModule: t }),
        (this._extraModuleWorkers[e] = r),
        !0);
  }
  async _ensureCodecModule(e) {
    if (this._codecModuleWorker === e) return;
    let { codecWasmModule: r } = await import('./codec-wasm-wrapper-GIJ65KRK.js'),
      t = await r();
    this._worker === e &&
      (e.postMessage({ type: 'codec-module', codecModule: t }), (this._codecModuleWorker = e));
  }
  decode(e, r, t = {}) {
    if (!this.canDecode(e)) return null;
    let a = this._worker,
      n = this._nextId++;
    return new Promise(s => {
      let m = setTimeout(() => {
        (console.warn('[DecodeWorker] Decode timed out, terminating worker'), this._teardown());
      }, Se);
      this._pending.set(n, i => {
        (clearTimeout(m), s(i));
      });
      let o = () => {
        a.postMessage({ id: n, format: e, buffer: r, options: t }, [r]);
      };
      try {
        e === 'jxl'
          ? this._ensureExtraModule('jxl', a).then(o, o)
          : t.codec && e.startsWith('czi-')
            ? this._ensureCodecModule(a).then(o, o)
            : o();
      } catch (i) {
        (clearTimeout(m), this._pending.delete(n), s({ ok: !1, error: String(i), buffer: r }));
      }
    });
  }
  _onMessage(e) {
    if (e && e.type === 'ready') {
      this._readyResolve?.(e.caps);
      return;
    }
    if (e && e.type === 'caps') {
      ((this._caps = { ...this._caps, ...e.caps }),
        console.log(
          `[DecodeWorker] Capabilities updated (tiff=${!!this._caps.tiff}, tiffWasm=${!!this._caps.tiffWasm})`
        ));
      return;
    }
    let r = this._pending.get(e?.id);
    r &&
      (this._pending.delete(e.id),
      e?.retireWorker === !0 &&
        this._pending.size === 0 &&
        (this._teardown(),
        setTimeout(() => {
          this.start();
        }, 0)),
      r(e));
  }
  cancelActiveDecodes() {
    this._pending.size !== 0 &&
      (console.log(`[DecodeWorker] Cancelling ${this._pending.size} superseded decode(s)`),
      this._teardown());
  }
  retireAfterDecode() {
    this._pending.size === 0 &&
      (this._teardown(),
      setTimeout(() => {
        this.start();
      }, 0));
  }
  _teardown() {
    this._ready = !1;
    let e = this._worker;
    this._worker = null;
    try {
      e?.terminate();
    } catch {}
    for (let r of this._pending.values()) r({ ok: !1, error: 'decode worker unavailable' });
    (this._pending.clear(),
      this._blobUrl && (URL.revokeObjectURL(this._blobUrl), (this._blobUrl = null)),
      (this._caps = {}),
      (this._readyResolve = void 0),
      (this._startPromise = null));
  }
  static async takeSpeculativeDecode(e, r, t, a = 0) {
    let n = globalThis.__tiffVisualizerDecoderWarmup;
    if (
      n?.imageSourceUri !== e ||
      n.speculativeFormat !== t ||
      !n.speculativeDecodePromise ||
      n.speculativeDecodeClaimed
    )
      return null;
    ((n.speculativeDecodeClaimed = !0), n.releaseImageStream?.(), (n.imageBufferClaimed = !0));
    let s;
    try {
      s = await n.speculativeDecodePromise;
    } catch {
      return null;
    }
    if (r?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
    let m = Number(n.speculativeDecodeMetrics?.durationMs || 0);
    return (
      s && typeof s == 'object' && (s.bootstrapDecodeDurationMs = m),
      N.markWithTail(`fetch(${t})`, a ? 'decode-wasm-strip-pool' : `decode-worker(${t})`, a || m),
      N.note(
        `fetch-${t}-bytes`,
        `${(Number(n.speculativeDecodeMetrics?.fileBytes || 0) / (1024 * 1024)).toFixed(1)}MB`
      ),
      N.note(`decode-${t}-bootstrap`, s?.ok ? 'adopted' : 'fallback'),
      s
    );
  }
  static readLocalFile(e, r) {
    return new Promise((t, a) => {
      if (r?.aborted) {
        a(new DOMException('Load superseded', 'AbortError'));
        return;
      }
      let n = new FileReader(),
        s = () => n.abort();
      ((n.onload = () => t(n.result)),
        (n.onerror = () => a(n.error)),
        (n.onabort = () => a(new DOMException('Load superseded', 'AbortError'))),
        (n.onloadend = () => r?.removeEventListener('abort', s)),
        n.readAsArrayBuffer(e),
        r?.addEventListener('abort', s, { once: !0 }));
    });
  }
  static async fetchArrayBuffer(e, r, t) {
    let a = globalThis.__tiffVisualizerDecoderWarmup;
    if (a?.imageSourceUri === e && a.imageBufferPromise && !a.imageBufferClaimed) {
      a.imageBufferClaimed = !0;
      try {
        let b = performance.now(),
          c = await a.imageBufferPromise;
        if (r?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
        let M = performance.now() - b,
          h = Number(a.sourceReadMetrics?.responseMs || 0),
          x = Number(a.sourceReadMetrics?.arrayBufferMs || 0);
        (N.detail(`fetch-${t}-bootstrap-wait`, M),
          N.detail(`fetch-${t}-response`, h),
          N.detail(`fetch-${t}-arrayBuffer`, x));
        let d = c.byteLength / (1024 * 1024);
        return (
          N.note(`fetch-${t}-bytes`, `${d.toFixed(1)}MB`),
          x > 0 && N.note(`fetch-${t}-arrayBuffer-rate`, `${(d / (x / 1e3)).toFixed(0)}MB/s`),
          N.mark(`fetch(${t})`),
          c
        );
      } catch (b) {
        if (r?.aborted || (b instanceof DOMException && b.name === 'AbortError')) throw b;
      }
    }
    let n = be(e, r);
    if (n) {
      let b = performance.now();
      try {
        let c = await n;
        return (N.detail(`fetch-${t}-pushed`, performance.now() - b), N.mark(`fetch(${t})`), c);
      } catch (c) {
        if (r?.aborted) throw c;
      }
    }
    let s = re(e),
      m = te(s?.source, r)?.done ?? (s?.file && this.readLocalFile(s.file, r));
    if (m) {
      let b = await m;
      return (N.mark(`fetch(${t})`), b);
    }
    let o = performance.now(),
      i = await fetch(e, { signal: r });
    if (!i.ok) throw new Error(`Could not read ${t} (HTTP ${i.status})`);
    N.detail(`fetch-${t}-response`, performance.now() - o);
    let l = performance.now(),
      p = await i.arrayBuffer(),
      T = performance.now() - l;
    N.detail(`fetch-${t}-arrayBuffer`, T);
    let f = p.byteLength / (1024 * 1024);
    return (
      N.note(`fetch-${t}-bytes`, `${f.toFixed(1)}MB`),
      T > 0 && N.note(`fetch-${t}-arrayBuffer-rate`, `${(f / (T / 1e3)).toFixed(0)}MB/s`),
      N.mark(`fetch(${t})`),
      p
    );
  }
  static async decodeWithFallback(e, r, t, a, n, s, m = {}) {
    let o = m.niftiDataset ? 'nifti' : r,
      i = performance.now(),
      l = e && !e.canDecode(r) ? e.whenBooting?.() : null;
    if (
      l &&
      (await l, N.detail(`decode-${o}-await-worker-boot`, performance.now() - i), n?.aborted)
    )
      throw new DOMException('Load superseded', 'AbortError');
    let p = e ? await e.decode(r, t, m) : null,
      T = performance.now() - i;
    if (n?.aborted) throw new DOMException('Load superseded', 'AbortError');
    if (p?.ok) {
      if ((N.mark(`decode-worker(${o})`), Array.isArray(p.result?.decodeTimings))) {
        let c = 0,
          M = 0;
        for (let h of p.result.decodeTimings) {
          let x = Number(h?.durationMs);
          if (!Number.isFinite(x)) continue;
          let d = String(h.name || `${o}-decode-detail`);
          ((c += x),
            (d === `decode-${o}-rust` ||
              d === `decode-${o}-parse-exr` ||
              d === `decode-${o}-upng` ||
              d === `decode-${o}-parse`) &&
              (M += x),
            N.detail(d, x));
        }
        N.detail(`decode-${o}-worker-transfer+overhead`, T - (M || c));
      }
      return p.result;
    }
    p && console.warn(`[DecodeWorker] ${o} worker decode failed, decoding locally:`, p.error);
    let f = p ? p.buffer : t;
    (!f || f.byteLength === 0) && (f = await (await fetch(a, { signal: n })).arrayBuffer());
    let b = await s(f, m);
    return (N.mark(`decode-local(${o})`), b);
  }
};
function ye(u, e, r) {
  let t = u.fenceSync(u.SYNC_GPU_COMMANDS_COMPLETE, 0);
  t && u.flush();
  let a = performance.now() + 750,
    n = () => {
      let s = e() && !u.isContextLost();
      if (t) {
        if (s && performance.now() < a && u.clientWaitSync(t, 0, 0) === u.TIMEOUT_EXPIRED) {
          setTimeout(n, 12);
          return;
        }
        u.deleteSync(t);
      }
      s && r();
    };
  setTimeout(n, t ? 12 : 32);
}
var Z = new Map(),
  _e = new Set(),
  Te = null;
function vt(u) {
  Te = u;
}
function Pe(u, e) {
  let r = Math.ceil(u / 4),
    t = Math.ceil(r / e);
  if (t > e) return null;
  if (u % 4 === 0) {
    for (let s = Math.min(e, r); s >= t; s--)
      if (r % s === 0 && r / s <= e) return { width: s, height: r / s };
  }
  let a = Math.min(e, r),
    n = Math.ceil(r / a);
  return n <= e ? { width: a, height: n } : null;
}
var Me = class {
  constructor() {
    ((this.canvas = null),
      (this.gl = null),
      (this.program = null),
      (this.texture = null),
      (this.dummyFloatTexture = null),
      (this.dummyUintTexture = null),
      (this.colormapTexture = null),
      (this.vao = null),
      (this.textureData = null),
      (this.textureFormat = ''),
      (this.texturePacked = !1),
      (this.textureLinear = !1),
      (this.allowLinearRgb = !0),
      (this.colormapName = ''),
      (this.textureWidth = 0),
      (this.textureHeight = 0),
      (this.failed = !1),
      (this.rgb32fFailed = !1),
      (this.uintTextureFailed = !1),
      (this.pendingUploadCheck = null));
  }
  canRender(e) {
    if (
      e.settings?.gpuAcceleration === !1 ||
      this.failed ||
      !ArrayBuffer.isView(e.data) ||
      ne(e.settings) ||
      (e.settings?.rgbAs24BitGrayscale && e.channels === 4)
    )
      return !1;
    let r = e.settings?.rgbAs24BitGrayscale && e.channels === 3,
      t = e.channels === 1,
      a = e.settings?.debayer;
    if (a?.enabled && e.channels === 1 && a.view !== 'mosaic') return !1;
    let n = !r && (e.channels === 3 || e.channels === 4);
    if (e.rgbeScales) {
      if (
        this.uintTextureFailed ||
        !e.isFloat ||
        e.channels !== 3 ||
        !(e.data instanceof Uint8Array) ||
        e.data.length !== e.width * e.height * 4 ||
        e.rgbeScales.length !== 256
      )
        return !1;
    } else if (e.isFloat || e.data instanceof Float32Array) {
      if (e.data.BYTES_PER_ELEMENT !== 4 || (r && this.rgb32fFailed) || (!t && !r && !n)) return !1;
    } else {
      let s = e.data,
        m = s instanceof Uint16Array || s instanceof Uint8Array || s instanceof Uint8ClampedArray;
      if (
        this.uintTextureFailed ||
        !m ||
        (!t && !r && !n) ||
        (e.settings?.displayColormap && e.settings.displayColormap !== 'none' && !t)
      )
        return !1;
    }
    return typeof WebGL2RenderingContext < 'u';
  }
  render(e, r) {
    try {
      let t = performance.now();
      if (!this._ensureContext(e, !!r.alphaMax)) return !1;
      (N.mark('webgl-context-setup'),
        N.detail('webgl-context-setup-detail', performance.now() - t));
      let a = this.gl,
        n = a.getParameter(a.MAX_TEXTURE_SIZE);
      if (r.width > n || r.height > n)
        return (
          console.warn(
            `[WebGL2FloatRenderer] Image ${r.width}x${r.height} exceeds max texture size ${n}; using CPU renderer`
          ),
          !1
        );
      (e.width !== r.width || e.height !== r.height) &&
        ((e.width = r.width), (e.height = r.height));
      let s = this._getTextureFormat(r);
      return (
        this._uploadTextureIfNeeded(r.data, r.width, r.height, s),
        this._uploadColormapIfNeeded(r.settings?.displayColormap || 'none'),
        this._draw(r),
        N.mark('render-webgl'),
        this.pendingUploadCheck && this._scheduleUploadCheck(r),
        !0
      );
    } catch (t) {
      return (
        (this.pendingUploadCheck = null),
        this._disableAfterFailure(
          this._getTextureFormat(r),
          !!r.settings?.rgbAs24BitGrayscale && r.channels === 3,
          t
        ),
        !1
      );
    }
  }
  _disableAfterFailure(e, r, t) {
    if (e.endsWith('ui')) {
      ((this.uintTextureFailed = !0),
        console.warn('[WebGL2FloatRenderer] Disabled uint16 GPU path after render failure:', t));
      return;
    }
    if (r) {
      ((this.rgb32fFailed = !0),
        console.warn('[WebGL2FloatRenderer] Disabled RGB24 GPU path after render failure:', t));
      return;
    }
    ((this.failed = !0), console.warn('[WebGL2FloatRenderer] Disabled after render failure:', t));
  }
  _scheduleUploadCheck(e) {
    let r = this.pendingUploadCheck;
    this.pendingUploadCheck = null;
    let t = this.gl,
      a = this.textureFormat,
      n = !!e.settings?.rgbAs24BitGrayscale && e.channels === 3;
    ye(
      t,
      () => this.gl === t,
      () => {
        let s = t.getError();
        if (s === t.NO_ERROR) {
          Z.set(r.validationKey, Math.max(r.pixels, Z.get(r.validationKey) || 0));
          return;
        }
        (this._disableAfterFailure(
          a,
          n,
          new Error(`Float texture upload failed: WebGL error ${s}`)
        ),
          (this.textureData = null),
          Te?.());
      }
    );
  }
  dispose() {
    let e = this.gl;
    (e &&
      (this.texture && e.deleteTexture(this.texture),
      this.dummyFloatTexture && e.deleteTexture(this.dummyFloatTexture),
      this.dummyUintTexture && e.deleteTexture(this.dummyUintTexture),
      this.colormapTexture && e.deleteTexture(this.colormapTexture),
      this.program && e.deleteProgram(this.program),
      this.vao && e.deleteVertexArray(this.vao)),
      (this.canvas = null),
      (this.gl = null),
      (this.program = null),
      (this.texture = null),
      (this.dummyFloatTexture = null),
      (this.dummyUintTexture = null),
      (this.colormapTexture = null),
      (this.vao = null),
      (this.textureData = null),
      (this.textureFormat = ''),
      (this.texturePacked = !1),
      (this.textureLinear = !1),
      (this.colormapName = ''),
      (this.textureWidth = 0),
      (this.textureHeight = 0));
  }
  _ensureContext(e, r = !1) {
    if (this.gl && this.canvas === e && this.program && this.texture && this.vao)
      return !r || !!this.gl.getContextAttributes()?.alpha;
    this.dispose();
    let t = e.getContext('webgl2', {
      alpha: r,
      antialias: !1,
      depth: !1,
      stencil: !1,
      preserveDrawingBuffer: !0,
      premultipliedAlpha: !1,
    });
    if (!t) return ((this.failed = !0), !1);
    if (r && !t.getContextAttributes()?.alpha) return !1;
    t.disable(t.DITHER);
    let a = this._createProgram(t),
      n = t.createVertexArray(),
      s = t.createTexture(),
      m = t.createTexture(),
      o = t.createTexture(),
      i = t.createTexture();
    if (!a || !n || !s || !m || !o || !i) return ((this.failed = !0), !1);
    t.bindVertexArray(n);
    let l = t.createBuffer();
    (t.bindBuffer(t.ARRAY_BUFFER, l),
      t.bufferData(
        t.ARRAY_BUFFER,
        new Float32Array([-1, -1, 0, 1, 1, -1, 1, 1, -1, 1, 0, 0, 1, 1, 1, 0]),
        t.STATIC_DRAW
      ));
    let p = 16,
      T = t.getAttribLocation(a, 'a_position'),
      f = t.getAttribLocation(a, 'a_texCoord');
    return (
      t.enableVertexAttribArray(T),
      t.vertexAttribPointer(T, 2, t.FLOAT, !1, p, 0),
      t.enableVertexAttribArray(f),
      t.vertexAttribPointer(f, 2, t.FLOAT, !1, p, 8),
      t.bindTexture(t.TEXTURE_2D, s),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE),
      t.bindTexture(t.TEXTURE_2D, m),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE),
      t.texImage2D(t.TEXTURE_2D, 0, t.R32F, 1, 1, 0, t.RED, t.FLOAT, new Float32Array([0])),
      t.bindTexture(t.TEXTURE_2D, o),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE),
      t.texImage2D(
        t.TEXTURE_2D,
        0,
        t.R16UI,
        1,
        1,
        0,
        t.RED_INTEGER,
        t.UNSIGNED_SHORT,
        new Uint16Array([0])
      ),
      t.bindTexture(t.TEXTURE_2D, i),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE),
      (this.canvas = e),
      (this.gl = t),
      (this.program = a),
      (this.texture = s),
      (this.dummyFloatTexture = m),
      (this.dummyUintTexture = o),
      (this.colormapTexture = i),
      (this.vao = n),
      !0
    );
  }
  _uploadTextureIfNeeded(e, r, t, a) {
    let n = this.gl;
    if (
      this.textureData === e &&
      this.textureWidth === r &&
      this.textureHeight === t &&
      this.textureFormat === a
    ) {
      N.detail('webgl-texture-upload-skipped', 0);
      return;
    }
    let s = performance.now(),
      m = performance.now();
    (n.bindTexture(n.TEXTURE_2D, this.texture),
      n.pixelStorei(n.UNPACK_ALIGNMENT, 1),
      N.detail('webgl-texture-upload-setup', performance.now() - m));
    let o = performance.now(),
      i = a === 'rgb8ui' || a === 'rgb16ui' || a === 'rgb32f',
      l = n.getParameter(n.MAX_TEXTURE_SIZE),
      p = i && r * 3 <= l,
      T = !p && i && this.allowLinearRgb && e.length === r * t * 3 ? Pe(e.length, l) : null,
      f = (x, d, w, A, R, E) => {
        (n.texImage2D(n.TEXTURE_2D, 0, x, d, w, 0, A, R, null),
          n.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, d, w, A, R, E));
      };
    if (p) {
      let x =
        a === 'rgb8ui'
          ? [n.R8UI, n.RED_INTEGER, n.UNSIGNED_BYTE]
          : a === 'rgb16ui'
            ? [n.R16UI, n.RED_INTEGER, n.UNSIGNED_SHORT]
            : [n.R32F, n.RED, n.FLOAT];
      f(x[0], r * 3, t, x[1], x[2], e);
    } else if (T) {
      let [x, d, w] =
          a === 'rgb8ui'
            ? [n.RGBA8UI, n.RGBA_INTEGER, n.UNSIGNED_BYTE]
            : a === 'rgb16ui'
              ? [n.RGBA16UI, n.RGBA_INTEGER, n.UNSIGNED_SHORT]
              : [n.RGBA32F, n.RGBA, n.FLOAT],
        A = T.width * 4;
      if (T.width * T.height * 4 === e.length) f(x, T.width, T.height, d, w, e);
      else {
        n.texImage2D(n.TEXTURE_2D, 0, x, T.width, T.height, 0, d, w, null);
        let R = Math.floor(e.length / A);
        if (
          (R > 0 && n.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, T.width, R, d, w, e.subarray(0, R * A)),
          R < T.height)
        ) {
          let E = e.constructor,
            y = new E(A);
          (y.set(e.subarray(R * A)), n.texSubImage2D(n.TEXTURE_2D, 0, 0, R, T.width, 1, d, w, y));
        }
      }
    } else
      switch (a) {
        case 'rgb32f':
          f(n.RGB32F, r, t, n.RGB, n.FLOAT, e);
          break;
        case 'rgba32f':
          f(n.RGBA32F, r, t, n.RGBA, n.FLOAT, e);
          break;
        case 'r16ui':
          f(n.R16UI, r, t, n.RED_INTEGER, n.UNSIGNED_SHORT, e);
          break;
        case 'rgb16ui':
          f(n.RGB16UI, r, t, n.RGB_INTEGER, n.UNSIGNED_SHORT, e);
          break;
        case 'rgba16ui':
          f(n.RGBA16UI, r, t, n.RGBA_INTEGER, n.UNSIGNED_SHORT, e);
          break;
        case 'r8ui':
          f(n.R8UI, r, t, n.RED_INTEGER, n.UNSIGNED_BYTE, e);
          break;
        case 'rgb8ui':
          f(n.RGB8UI, r, t, n.RGB_INTEGER, n.UNSIGNED_BYTE, e);
          break;
        case 'rgba8ui':
          f(n.RGBA8UI, r, t, n.RGBA_INTEGER, n.UNSIGNED_BYTE, e);
          break;
        default:
          f(n.R32F, r, t, n.RED, n.FLOAT, e);
      }
    let b = p ? '-packed' : T ? '-linear' : '';
    N.detail(`webgl-texImage2D-${a}${b}`, performance.now() - o);
    let c = r * t,
      M = `${a}${b}`,
      h = Z.get(M) || 0;
    (c > h
      ? ((this.pendingUploadCheck = { validationKey: M, pixels: c }),
        N.detail('webgl-texture-upload-error-check-deferred', 0))
      : N.detail('webgl-texture-upload-error-check-skipped', 0),
      (this.textureData = e),
      (this.textureWidth = r),
      (this.textureHeight = t),
      (this.textureFormat = a),
      (this.texturePacked = p),
      (this.textureLinear = !!T),
      N.mark('webgl-texture-upload'),
      console.log(`[WebGL2] Float texture upload took ${(performance.now() - s).toFixed(2)}ms`));
  }
  _getTextureFormat(e) {
    if (e.rgbeScales) return 'rgba8ui';
    let r = e.channels || 1,
      t = e.settings?.rgbAs24BitGrayscale && r === 3;
    if (e.isFloat !== !1 || e.data instanceof Float32Array)
      return t || r === 3 ? 'rgb32f' : r === 4 ? 'rgba32f' : 'r32f';
    let a = e.data?.BYTES_PER_ELEMENT === 1;
    return t || r === 3
      ? a
        ? 'rgb8ui'
        : 'rgb16ui'
      : r === 4
        ? a
          ? 'rgba8ui'
          : 'rgba16ui'
        : a
          ? 'r8ui'
          : 'r16ui';
  }
  _uploadColormapIfNeeded(e) {
    if (!e || e === 'none') {
      this.colormapName = 'none';
      return;
    }
    if (this.colormapName === e) return;
    let r = performance.now(),
      t = $(e);
    if (!t) {
      this.colormapName = 'none';
      return;
    }
    let a = this.gl;
    if (
      (a.activeTexture(a.TEXTURE1),
      a.bindTexture(a.TEXTURE_2D, this.colormapTexture),
      a.pixelStorei(a.UNPACK_ALIGNMENT, 1),
      a.texImage2D(a.TEXTURE_2D, 0, a.RGB8, 256, 1, 0, a.RGB, a.UNSIGNED_BYTE, t),
      !_e.has(e))
    ) {
      let n = a.getError();
      if (n !== a.NO_ERROR) throw new Error(`Colormap texture upload failed: WebGL error ${n}`);
      _e.add(e);
    }
    ((this.colormapName = e), N.detail('webgl-colormap-upload', performance.now() - r));
  }
  _draw(e) {
    let r = this.gl,
      t = this.program,
      a = e.settings || {},
      n = this.textureFormat,
      s = n.endsWith('ui'),
      m = a.normalization?.gammaMode || !1,
      o = B.isIdentityTransformation(a),
      i = Number.isFinite(e.min) && Number.isFinite(e.max) ? { min: e.min, max: e.max } : null,
      l,
      p,
      T = 1;
    if (m && o) ((l = e.typeMin ?? 0), (p = e.typeMax));
    else {
      let w = B.getNormalizationRange(
        a,
        i,
        e.typeMax,
        e.isFloat !== !1 && !(a.rgbAs24BitGrayscale && e.channels === 3),
        e.typeMin ?? 0
      );
      ((l = w.min), (p = w.max));
    }
    if (m && !o) {
      let w = B.getEffectiveVisualizationRange(a, e.typeMin ?? 0, e.typeMax);
      ((l = w.min), (p = w.max));
      let A = a.gamma?.in ?? 1,
        R = a.gamma?.out ?? 1;
      T = A / R;
    }
    let f = p - l,
      b = performance.now();
    (r.viewport(0, 0, r.canvas.width, r.canvas.height),
      r.useProgram(t),
      r.bindVertexArray(this.vao),
      r.activeTexture(r.TEXTURE0),
      r.bindTexture(r.TEXTURE_2D, s ? this.dummyFloatTexture : this.texture),
      e.rgbeScales &&
        r.texImage2D(r.TEXTURE_2D, 0, r.R32F, 256, 1, 0, r.RED, r.FLOAT, e.rgbeScales),
      r.uniform1i(r.getUniformLocation(t, 'u_rgbe'), e.rgbeScales ? 1 : 0),
      r.uniform1i(r.getUniformLocation(t, 'u_dataFloat'), 0),
      r.activeTexture(r.TEXTURE1),
      r.bindTexture(r.TEXTURE_2D, this.colormapTexture),
      r.uniform1i(r.getUniformLocation(t, 'u_colormap'), 1),
      r.activeTexture(r.TEXTURE2),
      r.bindTexture(r.TEXTURE_2D, s ? this.texture : this.dummyUintTexture),
      r.uniform1i(r.getUniformLocation(t, 'u_dataUint'), 2),
      r.uniform1f(r.getUniformLocation(t, 'u_min'), l),
      r.uniform1f(r.getUniformLocation(t, 'u_invRange'), f > 0 ? 1 / f : 0),
      r.uniform1f(r.getUniformLocation(t, 'u_gammaExponent'), T),
      r.uniform1i(r.getUniformLocation(t, 'u_flipY'), e.flipY ? 1 : 0));
    let c = e.channels || 1,
      M = a.rgbAs24BitGrayscale && c === 3 ? (s ? 4 : 2) : c >= 3 ? (s ? 5 : 3) : s ? 1 : 0;
    (r.uniform1i(r.getUniformLocation(t, 'u_renderMode'), M),
      r.uniform1f(r.getUniformLocation(t, 'u_alphaMax'), c === 4 ? (e.alphaMax ?? 0) : 0),
      r.uniform1i(r.getUniformLocation(t, 'u_packedRgb'), this.texturePacked ? 1 : 0),
      r.uniform1i(r.getUniformLocation(t, 'u_linearRgb'), this.textureLinear ? 1 : 0),
      r.uniform2i(r.getUniformLocation(t, 'u_imageSize'), this.textureWidth, this.textureHeight),
      r.uniform1i(
        r.getUniformLocation(t, 'u_useColormap'),
        a.displayColormap && a.displayColormap !== 'none' ? 1 : 0
      ),
      r.uniform1f(r.getUniformLocation(t, 'u_rgb24ChannelDivisor'), n === 'rgb16ui' ? 257 : 1));
    let h = Number(e.nodataValue);
    (r.uniform1i(r.getUniformLocation(t, 'u_hasNodata'), Number.isFinite(h) ? 1 : 0),
      r.uniform1f(r.getUniformLocation(t, 'u_nodata'), Number.isFinite(h) ? h : 0),
      r.uniform3f(
        r.getUniformLocation(t, 'u_nanColor'),
        e.nanColor.r / 255,
        e.nanColor.g / 255,
        e.nanColor.b / 255
      ),
      N.detail('webgl-draw-state', performance.now() - b));
    let x = performance.now();
    (r.drawArrays(r.TRIANGLE_STRIP, 0, 4), N.detail('webgl-draw-submit', performance.now() - x));
    let d = performance.now();
    (r.flush(), N.detail('webgl-flush', performance.now() - d));
  }
  _createProgram(e) {
    let r = this._compileShader(
        e,
        e.VERTEX_SHADER,
        `#version 300 es
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_texCoord;
void main() {
	v_texCoord = a_texCoord;
	gl_Position = vec4(a_position, 0.0, 1.0);
}`
      ),
      t = this._compileShader(
        e,
        e.FRAGMENT_SHADER,
        `#version 300 es
precision highp float;
precision highp sampler2D;
precision highp usampler2D;
uniform sampler2D u_dataFloat;
uniform usampler2D u_dataUint;
uniform sampler2D u_colormap;
uniform float u_min;
uniform float u_invRange;
uniform float u_gammaExponent;
uniform float u_rgb24ChannelDivisor;
uniform float u_alphaMax;
uniform bool u_flipY;
uniform int u_renderMode;
uniform bool u_useColormap;
uniform vec3 u_nanColor;
// The file's "no measurement here" sentinel (GDAL_NODATA), or NaN when the
// file declares none \u2014 a NaN uniform never equals a sample, so the test below
// costs one comparison and changes nothing for files without one.
uniform float u_nodata;
uniform bool u_hasNodata;
// Three-channel data stored three texels wide per pixel (see the upload).
uniform bool u_packedRgb;
uniform bool u_rgbe;
// Three-channel data stored back to back, four samples per texel.
uniform bool u_linearRgb;
uniform ivec2 u_imageSize;
in vec2 v_texCoord;
out vec4 outColor;
// The texel NEAREST sampling would pick for texCoord, as an integer coordinate.
ivec2 packedPixel(vec2 texCoord) {
	return clamp(ivec2(floor(texCoord * vec2(u_imageSize))), ivec2(0), u_imageSize - 1);
}
// The texel holding linear sample index, in a texture of the given size.
ivec2 linearTexel(int index, ivec2 size) {
	int texel = min(index, size.x * size.y - 1);
	return ivec2(texel % size.x, texel / size.x);
}
vec3 pickLinear(vec4 first, vec4 second, int offset) {
	float samples[8] = float[8](first.r, first.g, first.b, first.a, second.r, second.g, second.b, second.a);
	return vec3(samples[offset], samples[offset + 1], samples[offset + 2]);
}
vec3 sampleFloatRgb(vec2 texCoord) {
	if (u_linearRgb) {
		ivec2 p = packedPixel(texCoord);
		int start = (p.y * u_imageSize.x + p.x) * 3;
		ivec2 size = textureSize(u_dataFloat, 0);
		return pickLinear(texelFetch(u_dataFloat, linearTexel(start >> 2, size), 0),
			texelFetch(u_dataFloat, linearTexel((start >> 2) + 1, size), 0), start & 3);
	}
	if (!u_packedRgb) { return texture(u_dataFloat, texCoord).rgb; }
	ivec2 p = packedPixel(texCoord);
	int x = p.x * 3;
	return vec3(texelFetch(u_dataFloat, ivec2(x, p.y), 0).r,
		texelFetch(u_dataFloat, ivec2(x + 1, p.y), 0).r,
		texelFetch(u_dataFloat, ivec2(x + 2, p.y), 0).r);
}
vec3 sampleUintRgb(vec2 texCoord) {
	if (u_rgbe) {
		uvec4 rgbe = texture(u_dataUint, texCoord);
		return vec3(rgbe.rgb) * texelFetch(u_dataFloat, ivec2(int(rgbe.a), 0), 0).r;
	}
	if (u_linearRgb) {
		ivec2 p = packedPixel(texCoord);
		int start = (p.y * u_imageSize.x + p.x) * 3;
		ivec2 size = textureSize(u_dataUint, 0);
		return pickLinear(vec4(texelFetch(u_dataUint, linearTexel(start >> 2, size), 0)),
			vec4(texelFetch(u_dataUint, linearTexel((start >> 2) + 1, size), 0)), start & 3);
	}
	if (!u_packedRgb) { return vec3(texture(u_dataUint, texCoord).rgb); }
	ivec2 p = packedPixel(texCoord);
	int x = p.x * 3;
	return vec3(float(texelFetch(u_dataUint, ivec2(x, p.y), 0).r),
		float(texelFetch(u_dataUint, ivec2(x + 1, p.y), 0).r),
		float(texelFetch(u_dataUint, ivec2(x + 2, p.y), 0).r));
}
float applyGamma(float value) {
	float normalized = clamp((value - u_min) * u_invRange, 0.0, 1.0);
	if (abs(u_gammaExponent - 1.0) > 0.0001) {
		normalized = pow(normalized, u_gammaExponent);
	}
	return normalized;
}
void main() {
	vec2 texCoord = u_flipY ? vec2(v_texCoord.x, 1.0 - v_texCoord.y) : v_texCoord;
	if (u_renderMode == 2 || u_renderMode == 4) {
		vec3 sampleRgb = u_renderMode == 2
			? sampleFloatRgb(texCoord)
			: sampleUintRgb(texCoord);
		if (isnan(sampleRgb.r) || isinf(sampleRgb.r) || isnan(sampleRgb.g) || isinf(sampleRgb.g) || isnan(sampleRgb.b) || isinf(sampleRgb.b)
			|| (u_hasNodata && (sampleRgb.r == u_nodata || sampleRgb.g == u_nodata || sampleRgb.b == u_nodata))) {
			outColor = vec4(u_nanColor, 1.0);
			return;
		}
		float r8 = floor(clamp(sampleRgb.r / u_rgb24ChannelDivisor, 0.0, 255.0) + 0.5);
		float g8 = floor(clamp(sampleRgb.g / u_rgb24ChannelDivisor, 0.0, 255.0) + 0.5);
		float b8 = floor(clamp(sampleRgb.b / u_rgb24ChannelDivisor, 0.0, 255.0) + 0.5);
		float value24 = r8 * 65536.0 + g8 * 256.0 + b8;
		float gray = applyGamma(value24);
		outColor = vec4(vec3(gray), 1.0);
		return;
	}
	if (u_renderMode == 3 || u_renderMode == 5) {
		vec3 sampleRgb = u_renderMode == 3
			? sampleFloatRgb(texCoord)
			: sampleUintRgb(texCoord);
		if (isnan(sampleRgb.r) || isinf(sampleRgb.r) || isnan(sampleRgb.g) || isinf(sampleRgb.g) || isnan(sampleRgb.b) || isinf(sampleRgb.b)
			|| (u_hasNodata && (sampleRgb.r == u_nodata || sampleRgb.g == u_nodata || sampleRgb.b == u_nodata))) {
			outColor = vec4(u_nanColor, 1.0);
			return;
		}
		float alpha = 1.0;
		if (u_alphaMax > 0.0) {
			float coverage = u_renderMode == 3 ? texture(u_dataFloat, texCoord).a : float(texture(u_dataUint, texCoord).a);
			if (!isnan(coverage) && !isinf(coverage)) { alpha = clamp(coverage / u_alphaMax, 0.0, 1.0); }
		}
		outColor = vec4(
			applyGamma(sampleRgb.r),
			applyGamma(sampleRgb.g),
			applyGamma(sampleRgb.b),
			alpha
		);
		return;
	}
	float value = u_renderMode == 1
		? float(texture(u_dataUint, texCoord).r)
		: texture(u_dataFloat, texCoord).r;
	if (u_renderMode == 0) {
		vec4 sampleValue = texture(u_dataFloat, texCoord);
		if (isnan(sampleValue.r) || isinf(sampleValue.r) || isnan(sampleValue.g) || isinf(sampleValue.g) || isnan(sampleValue.b) || isinf(sampleValue.b)) {
			outColor = vec4(u_nanColor, 1.0);
			return;
		}
	}
	if (u_hasNodata && value == u_nodata) {
		outColor = vec4(u_nanColor, 1.0);
		return;
	}
	float normalized = applyGamma(value);
	if (u_useColormap) {
		outColor = vec4(texture(u_colormap, vec2(normalized, 0.5)).rgb, 1.0);
		return;
	}
	// Match the CPU's Math.round before the driver converts to UNORM8.
	// Hardware conversion may round intermediate values differently.
	float byteValue = floor(normalized * 255.0 + 0.5);
	outColor = vec4(vec3(byteValue / 255.0), 1.0);
}`
      );
    if (!r || !t) return null;
    let a = e.createProgram();
    return a
      ? (e.attachShader(a, r),
        e.attachShader(a, t),
        e.linkProgram(a),
        e.deleteShader(r),
        e.deleteShader(t),
        e.getProgramParameter(a, e.LINK_STATUS)
          ? a
          : (console.warn('[WebGL2FloatRenderer] Program link failed:', e.getProgramInfoLog(a)),
            e.deleteProgram(a),
            null))
      : null;
  }
  _compileShader(e, r, t) {
    let a = e.createShader(r);
    return a
      ? (e.shaderSource(a, t),
        e.compileShader(a),
        e.getShaderParameter(a, e.COMPILE_STATUS)
          ? a
          : (console.warn('[WebGL2FloatRenderer] Shader compile failed:', e.getShaderInfoLog(a)),
            e.deleteShader(a),
            null))
      : null;
  }
};
export {
  Be as a,
  Ge as b,
  We as c,
  Ve as d,
  $e as e,
  Re as f,
  ne as g,
  ie as h,
  ze as i,
  N as j,
  qe as k,
  oe as l,
  Fe as m,
  Ue as n,
  Je as o,
  Ze as p,
  Qe as q,
  et as r,
  tt as s,
  J as t,
  de as u,
  B as v,
  q as w,
  fe as x,
  lt as y,
  ut as z,
  ct as A,
  mt as B,
  Ce as C,
  ft as D,
  xe as E,
  ye as F,
  vt as G,
  Me as H,
};
