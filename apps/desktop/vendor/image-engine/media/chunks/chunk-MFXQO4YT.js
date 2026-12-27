import { b as $ } from './chunk-QXUMA2UH.js';
import { b as re, d as ne, f as ie } from './chunk-KINXML5M.js';
import { b as ee } from './chunk-7IQSHGC6.js';
import { m as te } from './chunk-QCRRPQ6Z.js';
import { a as Q } from './chunk-7YTLNMHE.js';
function Oe(l, e) {
  if (!l?.data) return null;
  let r =
    e.sourceNumericType ??
    (l.data instanceof Uint16Array
      ? 'uint16'
      : l.data instanceof Uint8Array || l.data instanceof Uint8ClampedArray
        ? 'uint8'
        : l.data instanceof Float64Array
          ? 'float64'
          : 'float32');
  return {
    data: l.data,
    width: l.width,
    height: l.height,
    channels: l.channels,
    ...e,
    sourceNumericType: r,
  };
}
function ae(l) {
  let e = l.raster,
    r = l.impliedAlpha;
  if (!e || r === void 0 || e.channels !== 3) return e;
  let t = e.width * e.height,
    i = e.data,
    n = new Float32Array(t * 4);
  for (let s = 0, m = 0, a = 0; s < t; s++, m += 3, a += 4)
    ((n[a] = i[m]), (n[a + 1] = i[m + 1]), (n[a + 2] = i[m + 2]), (n[a + 3] = r));
  return { ...e, data: n, channels: 4 };
}
function $e(l, e, r) {
  let t = l ? ae(l) : null;
  return t ? { ...t, name: e, uri: r } : null;
}
function Xe(l, e) {
  let r = l ? ae(l) : null;
  return !r?.width || !r.height
    ? null
    : {
        ...r,
        data: r.data,
        typeMin: l.typeMin,
        nodataValue: l.nodataValue,
        fileName: e,
        page: l.page,
        pageCount: l.pageCount,
      };
}
function ze(l) {
  let e = l?.raster;
  return e
    ? {
        rawData: l.planar ? void 0 : e.data,
        planarData: l.planar,
        channels: e.channels,
        isFloat: e.sourceNumericType?.startsWith('float') ?? e.isFloat,
        nodataValue: l.nodataValue,
        typeMax: e.typeMax,
        typeMin: l.typeMin,
        stats: l.stats,
      }
    : {};
}
var j = ['black', 'fuchsia', 'transparent'];
function je(l) {
  let e = j.indexOf(String(l));
  return j[(e + 1) % j.length];
}
function we(l) {
  let e = l?.nanColor;
  if (typeof e == 'object' && e !== null) {
    let i = e;
    return {
      r: Number(i.r) || 0,
      g: Number(i.g) || 0,
      b: Number(i.b) || 0,
      a: i.a === void 0 ? 255 : Number(i.a),
    };
  }
  let r = String(e ?? 'black');
  if (r === 'fuchsia') return { r: 255, g: 0, b: 255, a: 255 };
  if (r === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let t = /^#?([0-9a-f]{6})$/i.exec(r);
  if (t) {
    let i = parseInt(t[1], 16);
    return { r: (i >> 16) & 255, g: (i >> 8) & 255, b: i & 255, a: 255 };
  }
  return { r: 0, g: 0, b: 0, a: 255 };
}
function oe(l) {
  return we(l).a === 0;
}
var se = () => ({ min: 1 / 0, max: -1 / 0 });
function Ae(l, e) {
  let r = 255,
    t = 0;
  if (e === void 0)
    for (let i = 0; i < l.length; i += 32768) {
      let n = Math.min(l.length, i + 32768);
      for (let s = i; s < n; s++) {
        let m = l[s];
        ((r = Math.min(r, m)), (t = Math.max(t, m)));
      }
      if (r === 0 && t === 255) break;
    }
  else
    for (let i = 0; i < l.length; i++) {
      let n = l[i];
      n !== e && (n < r && (r = n), n > t && (t = n));
    }
  return r > t ? se() : { min: r, max: t };
}
function Fe(l, e) {
  let r = 65535,
    t = 0;
  if (e === void 0)
    for (let i = 0; i < l.length; i += 32768) {
      let n = Math.min(l.length, i + 32768);
      for (let s = i; s < n; s++) {
        let m = l[s];
        ((r = Math.min(r, m)), (t = Math.max(t, m)));
      }
      if (r === 0 && t === 65535) break;
    }
  else
    for (let i = 0; i < l.length; i++) {
      let n = l[i];
      n !== e && (n < r && (r = n), n > t && (t = n));
    }
  return r > t ? se() : { min: r, max: t };
}
function Ue(l, e) {
  let r = 1 / 0,
    t = -1 / 0,
    i = e === void 0 ? NaN : e;
  for (let n = 0; n < l.length; n++) {
    let s = l[n];
    s - s === 0 && s !== i && (s < r && (r = s), s > t && (t = s));
  }
  return { min: r, max: t };
}
function Ne(l, e) {
  let r = 1 / 0,
    t = -1 / 0;
  for (let i = 0; i < l.length; i++) {
    let n = l[i];
    n === n && n !== 1 / 0 && n !== -1 / 0 && n !== e && (n < r && (r = n), n > t && (t = n));
  }
  return { min: r, max: t };
}
function le(l, e) {
  return l instanceof Uint16Array
    ? Fe(l, e)
    : l instanceof Uint8Array || l instanceof Uint8ClampedArray
      ? Ae(l, e)
      : l instanceof Float32Array
        ? Ue(l, e)
        : Ne(l, e);
}
function Ke(l) {
  let e = 1 / 0,
    r = -1 / 0;
  for (let t of l) (t.min < e && (e = t.min), t.max > r && (r = t.max));
  return { min: e, max: r };
}
var C = class C {
  static setLogger(e) {
    e && (C._log = e);
  }
  static begin(e, r = {}) {
    let t = String(r.conciseLabel || ''),
      i = performance.now();
    C._active = {
      label: e,
      start: i,
      last: i,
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
      i = t - r.last;
    (r.totals.set(e, (r.totals.get(e) || 0) + i),
      r.detailed && r.phases.push(`${e} ${i.toFixed(0)}ms`),
      (r.last = t));
  }
  static markWithTail(e, r, t) {
    let i = C._active;
    if (!i) return;
    let n = performance.now(),
      s = Math.max(0, n - i.last),
      m = Math.min(s, Math.max(0, Number(t) || 0)),
      a = s - m;
    (i.totals.set(e, (i.totals.get(e) || 0) + a),
      i.totals.set(r, (i.totals.get(r) || 0) + m),
      i.detailed &&
        (i.phases.push(`${e} ${a.toFixed(0)}ms`), i.phases.push(`${r} ${m.toFixed(0)}ms`)),
      (i.last = n));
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
    for (let [i, n] of r) e.test(i) && (t += n);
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
var et = {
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
  ue = [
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
function De(l) {
  return ue.find(e => e.id === l) || ue[0];
}
var Le = 'tiffvis:cfa-detected';
function tt(l) {
  let e = typeof window < 'u' ? window : void 0;
  if (!(!e || typeof e.dispatchEvent != 'function' || typeof CustomEvent > 'u'))
    try {
      e.dispatchEvent(new CustomEvent(Le, { detail: { detected: l } }));
    } catch {}
}
var X = { R: 0, G: 1, B: 2, I: 3 },
  ce = {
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
function Ce(l) {
  return l === 2 ? 1 : l === 4 ? 2 : 3;
}
function me(l, e, r, t) {
  let i = De(t.pattern),
    n = i.period,
    s = ce[i.id] || ce.rggb,
    m = i.channels,
    a = ((t.offsetX % n) + n) % n,
    o = ((t.offsetY % n) + n) % n,
    c = (d, w) => s[((w + o) % n) * n + ((d + a) % n)],
    g = new Float32Array(e * r);
  if (t.whiteLevel > t.blackLevel) {
    let d = 1 / (t.whiteLevel - t.blackLevel);
    for (let w = 0; w < g.length; w++) g[w] = (l[w] - t.blackLevel) * d;
  } else g.set(l.subarray(0, e * r));
  let T = t.gainR,
    f = t.gainG,
    h = t.gainB;
  if (t.autoWb) {
    let d = [0, 0, 0, 0],
      w = [0, 0, 0, 0];
    for (let M = 0; M < r; M++)
      for (let x = 0; x < e; x++) {
        let F = c(x, M);
        ((d[F] += g[M * e + x]), w[F]++);
      }
    let A = M => (w[M] > 0 ? d[M] / w[M] : 0),
      R = A(X.G),
      E = R > 1e-9 ? R : A(X.I),
      _ = M => (M > 1e-9 && E > 1e-9 ? E / M : 1);
    ((T = _(A(X.R))), (f = _(R)), (h = _(A(X.B))));
  }
  if (Math.abs(T - 1) > 1e-6 || Math.abs(f - 1) > 1e-6 || Math.abs(h - 1) > 1e-6) {
    let d = [T, f, h, 1];
    for (let w = 0; w < r; w++) for (let A = 0; A < e; A++) g[w * e + A] *= d[c(A, w)];
  }
  let u = Ce(n),
    p = d => u + 1 - Math.abs(d),
    b = new Float32Array(e * r * m),
    y = t.algorithm === 'nearest';
  for (let d = 0; d < r; d++)
    for (let w = 0; w < e; w++) {
      let A = c(w, d),
        R = g[d * e + w],
        E = (d * e + w) * m;
      for (let _ = 0; _ < m; _++) {
        if (_ === A) {
          b[E + _] = R;
          continue;
        }
        let M = 0,
          x = 0,
          F = R,
          v = 1 / 0;
        for (let U = -u; U <= u; U++) {
          let D = d + U;
          if (!(D < 0 || D >= r))
            for (let L = -u; L <= u; L++) {
              let S = w + L;
              if (S < 0 || S >= e || c(S, D) !== _) continue;
              let k = g[D * e + S];
              if (y) {
                let P = Math.abs(L) + Math.abs(U);
                P < v && ((v = P), (F = k));
              } else {
                let P = p(L) * p(U);
                ((M += P * k), (x += P));
              }
            }
        }
        b[E + _] = y ? F : x > 0 ? M / x : R;
      }
    }
  if (t.whiteLevel > t.blackLevel)
    for (let d = 0; d < b.length; d++) b[d] = b[d] < 0 ? 0 : b[d] > 1 ? 1 : b[d];
  return { data: b, channels: m, gains: { r: T, g: f, b: h }, usedWasm: !1 };
}
function Se(l, e, r) {
  return [
    l.pattern,
    l.algorithm,
    l.offsetX,
    l.offsetY,
    l.autoWb ? 'auto' : `${l.gainR},${l.gainG},${l.gainB}`,
    l.blackLevel,
    l.whiteLevel,
    e,
    r,
  ].join('|');
}
var Y = null,
  K = '',
  W = null;
function rt() {
  return W ? W.gains : null;
}
function nt(l, e, r) {
  if (!W) return null;
  let { data: t, channels: i } = W,
    n = (e * r + l) * i;
  if (n < 0 || n + i > t.length) return null;
  let s = [];
  for (let m = 0; m < i; m++) s.push(t[n + m]);
  return s;
}
function it() {
  ((Y = null), (K = ''), (W = null));
}
function fe(l, e, r, t) {
  let i = Se(t, e, r);
  if (Y === l && K === i && W) return W;
  let n = l instanceof Float32Array ? l : Float32Array.from(l),
    s,
    m = te();
  if (m && typeof m.demosaic == 'function')
    try {
      let a = m.demosaic(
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
        data: a.take_data(),
        channels: a.channels,
        gains: { r: a.gain_r, g: a.gain_g, b: a.gain_b },
        usedWasm: !0,
      }),
        a.free?.());
    } catch (a) {
      (console.warn('[Debayer] WASM demosaic failed, falling back to JS:', a),
        (s = me(n, e, r, t)));
    }
  else s = me(n, e, r, t);
  return ((Y = l), (K = i), (W = s), s);
}
function de(l, e) {
  if (e === 'rgb') {
    if (l.channels === 4) {
      let n = l.data.length / 4,
        s = new Float32Array(n * 3);
      for (let m = 0; m < n; m++)
        ((s[m * 3] = l.data[m * 4]),
          (s[m * 3 + 1] = l.data[m * 4 + 1]),
          (s[m * 3 + 2] = l.data[m * 4 + 2]));
      return { data: s, channels: 3 };
    }
    return { data: l.data, channels: 3 };
  }
  let r = e === 'r' ? 0 : e === 'g' ? 1 : e === 'b' ? 2 : 3;
  if (r >= l.channels) return { data: l.data, channels: l.channels };
  let t = l.data.length / l.channels,
    i = new Float32Array(t);
  for (let n = 0; n < t; n++) i[n] = l.data[n * l.channels + r];
  return { data: i, channels: 1 };
}
function be(l, e) {
  return !!l && l.enabled && e === 1 && l.view !== 'mosaic';
}
function at(l) {
  return l === 32803;
}
function J(l, e, r, t) {
  return t
    ? (Math.round(l / 257) << 16) | (Math.round(e / 257) << 8) | Math.round(r / 257)
    : (l << 16) | (e << 8) | r;
}
function ge(l, e, r) {
  return !Number.isFinite(l) || !Number.isFinite(e) || !Number.isFinite(r)
    ? NaN
    : J(
        Math.round(Math.max(0, Math.min(255, l))),
        Math.round(Math.max(0, Math.min(255, e))),
        Math.round(Math.max(0, Math.min(255, r))),
        !1
      );
}
var B = class {
    static getNormalizationRange(e, r, t, i = !1, n = 0) {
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
        if (((s = e.normalization.min), (m = e.normalization.max), e.normalizedFloatMode && !i)) {
          let a = t - n;
          ((s = n + s * a), (m = n + m * a));
        }
      } else ((s = n), (m = t));
      return { min: s, max: m };
    }
    static needsStats(e) {
      return !e.normalization?.gammaMode && e.normalization?.autoNormalize !== !1;
    }
    static applyGammaAndBrightness(e, r) {
      let t = r.gamma?.in ?? 1,
        i = r.gamma?.out ?? 1,
        n = r.brightness?.offset ?? 0,
        s = Math.pow(e, t);
      return ((s *= Math.pow(2, n)), Math.pow(s, 1 / i));
    }
    static generateLut(e, r, t, i, n) {
      let s = performance.now(),
        m = t + 1,
        a = new Uint8Array(m),
        o = n - i,
        c = o > 0 ? 1 / o : 0;
      for (let g = 0; g < m; g++) {
        let f = (g - i) * c;
        f = this.applyGammaAndBrightness(f, e);
        let h = Math.round(Math.max(0, Math.min(1, f)) * 255);
        a[g] = h;
      }
      return (
        console.log(`[LUT] ${r}-bit LUT generation took ${(performance.now() - s).toFixed(2)}ms`),
        a
      );
    }
    static isIdentityTransformation(e) {
      let r = e.gamma?.in ?? 1,
        t = e.gamma?.out ?? 1,
        i = e.brightness?.offset ?? 0;
      return Math.abs(r - t) < 0.001 && Math.abs(i) < 0.001;
    }
    static getEffectiveVisualizationRange(e, r, t) {
      let i = e.gamma?.in ?? 1,
        n = e.gamma?.out ?? 1,
        s = e.brightness?.offset ?? 0,
        m = t - r;
      if (this.isIdentityTransformation(e)) return { min: r, max: t };
      let a = r,
        c = 1 / Math.pow(2, s),
        T = Math.pow(c, 1 / i) * m + r;
      return { min: a, max: T };
    }
  },
  q = class {
    static calculateFloatStats(e, r, t, i) {
      let n = performance.now(),
        s = 1 / 0,
        m = -1 / 0,
        a = r * t;
      if (i === 1 || i === 3) {
        let o = a * i;
        for (let c = 0; c < o; c++) {
          let g = e[c];
          (g < s && g !== -1 / 0 && (s = g), g > m && g !== 1 / 0 && (m = g));
        }
      } else {
        let o = i === 2 ? 1 : Math.min(i, 3);
        for (let c = 0; c < a; c++) {
          let g = c * i;
          for (let T = 0; T < o; T++) {
            let f = e[g + T];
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
    static calculateIntegerStats(e, r, t, i, n = !1) {
      let s = 1 / 0,
        m = -1 / 0,
        a = r * t;
      if (n && i >= 3) {
        let o = e instanceof Uint16Array,
          c = e instanceof Float32Array;
        for (let g = 0; g < a; g++) {
          let T = g * i,
            f = c ? ge(e[T], e[T + 1], e[T + 2]) : J(e[T], e[T + 1], e[T + 2], o);
          (f < s && (s = f), f > m && (m = f));
        }
      } else if (
        (i === 1 || i === 3) &&
        e.length === a * i &&
        (e instanceof Uint16Array || e instanceof Uint8Array || e instanceof Uint8ClampedArray)
      ) {
        let o = le(e);
        ((s = o.min), (m = o.max));
      } else if (i === 1)
        for (let o = 0; o < a; o++) {
          let c = e[o];
          (c < s && (s = c), c > m && (m = c));
        }
      else {
        let o = i === 2 ? 1 : Math.min(i, 3);
        for (let c = 0; c < a; c++) {
          let g = c * i;
          for (let T = 0; T < o; T++) {
            let f = e[g + T];
            (f < s && (s = f), f > m && (m = f));
          }
        }
      }
      return (N.mark('stats'), { min: s, max: m });
    }
    static calculateExtendedStats(e, r, t, i) {
      let n = 1 / 0,
        s = -1 / 0,
        m = 0,
        a = 0,
        o = 0,
        c = 0,
        g = r * t,
        T = i === 1 || i === 2 ? 1 : Math.min(i, 3);
      for (let u = 0; u < g; u++) {
        let p = u * i;
        for (let b = 0; b < T; b++) {
          let y = e[p + b];
          Number.isFinite(y)
            ? (y < n && (n = y), y > s && (s = y), (m += y), (a += y * y), o++)
            : c++;
        }
      }
      let f = o > 0 ? m / o : NaN,
        h = o > 0 ? Math.max(0, a / o - f * f) : NaN;
      return {
        min: o > 0 ? n : NaN,
        max: o > 0 ? s : NaN,
        mean: f,
        std: Math.sqrt(h),
        validCount: o,
        nonFiniteCount: c,
        totalCount: g * T,
      };
    }
  },
  he = class {
    static _finishSingleChannelRenderHistogram(e, r, t, i) {
      let n = new Uint32Array(e),
        s = new Uint32Array(e),
        m = new Uint32Array(e),
        o = (f => {
          let h = 0,
            u = 255,
            p = 0,
            b = 0;
          for (let y = 0; y < 256; y++)
            f[y] > 0 && (b === 0 && (h = y), (u = y), (p += y * f[y]), (b += f[y]));
          return { minBin: h, maxBin: u, meanBin: b > 0 ? p / b : 0, total: b };
        })(e),
        c = i.count > 0 ? i.sum / i.count : 0,
        g = i.count > 0 ? i.min : 0,
        T = i.count > 0 ? i.max : 0;
      return {
        histogramData: {
          r: e,
          g: n,
          b: s,
          luminance: m,
          nanCount: r,
          stats: { r: o, g: o, b: o, luminance: o },
        },
        originalStats: {
          r: { min: g, max: T, mean: c, total: i.count },
          g: { min: g, max: T, mean: c, total: i.count },
          b: { min: g, max: T, mean: c, total: i.count },
        },
        valueRange: t,
      };
    }
    static render(e, r, t, i, n, s, m, a = {}) {
      let o = performance.now();
      if (be(m?.debayer, i)) {
        let g = m.debayer,
          T = fe(e, r, t, g),
          f = de(T, g.view);
        ((e = f.data),
          (i = f.channels),
          (n = !0),
          g.whiteLevel > g.blackLevel && (a = { ...a, typeMax: 1, typeMin: 0 }),
          (s = q.calculateFloatStats(f.data, r, t, f.channels)));
      }
      let c = this._renderInternal(e, r, t, i, n, s, m, a);
      if (
        (a.collectHistogram &&
          a.renderHistogramResult?.valueRange &&
          (a.renderHistogramResult.valueRange.isFloat = n),
        i === 1 &&
          m &&
          m.displayColormap &&
          m.displayColormap !== 'none' &&
          this._applyDisplayColormap(c, e, n, m.displayColormap),
        a.flipY)
      ) {
        let g = this._flipY(c);
        return (
          console.log(
            `[Render] Total render time: ${(performance.now() - o).toFixed(2)}ms (with flip)`
          ),
          N.mark('render'),
          g
        );
      }
      return (
        console.log(`[Render] Total render time: ${(performance.now() - o).toFixed(2)}ms`),
        N.mark('render'),
        c
      );
    }
    static displayLut(e, r, t, i, n) {
      let s = [r, t, i, n, e.gamma?.in ?? 1, e.gamma?.out ?? 1, e.brightness?.offset ?? 0].join(
        '/'
      );
      if (this.lastLut?.key === s) return this.lastLut.values;
      let m = B.generateLut(e, r, t, i, n);
      return ((this.lastLut = { key: s, values: m }), m);
    }
    static floatDisplayLut(e, r, t) {
      let { min: i, max: n } = B.getEffectiveVisualizationRange(e, r, t),
        s = { ...e, brightness: { ...e.brightness, offset: 0 } };
      return {
        lut: this.displayLut(s, 16, 65535, 0, 65535),
        low: i,
        scale: n > i ? 65535 / (n - i) : 0,
      };
    }
    static _renderRgb24(e, r, t, i, n, s, m, a) {
      let o = new Uint8ClampedArray(r * t * 4),
        c = m.nanColor || { r: 255, g: 0, b: 255 },
        g = c.a ?? 255,
        T = m.nodataValue ?? NaN,
        f = s > n ? 1 / (s - n) : 0,
        h = m.uint16Samples || e instanceof Uint16Array,
        u = !h && !(e instanceof Uint8Array || e instanceof Uint8ClampedArray);
      for (let p = 0, b = 0; b < o.length; p += i, b += 4) {
        let y = e[p],
          d = e[p + 1],
          w = e[p + 2],
          A = u ? ge(y, d, w) : J(y, d, w, h);
        if (!Number.isFinite(A) || y === T || d === T || w === T) {
          ((o[b] = c.r), (o[b + 1] = c.g), (o[b + 2] = c.b), (o[b + 3] = g));
          continue;
        }
        let R = (A - n) * f;
        (a && (R = B.applyGammaAndBrightness(R, a)),
          (o[b] = o[b + 1] = o[b + 2] = Math.round(Math.max(0, Math.min(1, R)) * 255)),
          (o[b + 3] = 255));
      }
      return new ImageData(o, r, t);
    }
    static _renderInternal(e, r, t, i, n, s, m, a = {}) {
      let o,
        c = a.typeMin ?? 0,
        g = a.rgbAs24BitGrayscale && i >= 3;
      g
        ? (o = 16777215)
        : a.typeMax !== void 0
          ? (o = a.typeMax)
          : n
            ? (o = 1)
            : a.uint16Samples || e instanceof Uint16Array
              ? (o = 65535)
              : (o = 255);
      let T = m.normalization?.gammaMode || !1,
        f = B.isIdentityTransformation(m),
        h,
        u;
      if (T && f) ((h = c), (u = o));
      else {
        let b = B.getNormalizationRange(m, s, o, n && !g, c);
        ((h = b.min), (u = b.max));
      }
      if (g) return this._renderRgb24(e, r, t, i, h, u, a, T && !f ? m : void 0);
      let p = n || (e instanceof Float32Array && !a.uint16Samples && (o > 255 || c < 0));
      return T
        ? f
          ? p
            ? this._renderFloatDirect(e, r, t, i, h, u, a)
            : a.uint16Samples || e instanceof Uint16Array
              ? this._renderUint16Direct(e, r, t, i, h, u, a)
              : this._renderUint8Direct(e, r, t, i, h, u, a)
          : p
            ? this._renderFloatWithLUT(e, r, t, i, h, u, m, a)
            : a.uint16Samples || e instanceof Uint16Array
              ? this._renderUint16WithLUT(e, r, t, i, h, u, m, a)
              : this._renderUint8WithLUT(e, r, t, i, h, u, m, a)
        : p
          ? this._renderFloatDirect(e, r, t, i, h, u, a)
          : a.uint16Samples || e instanceof Uint16Array
            ? this._renderUint16Direct(e, r, t, i, h, u, a)
            : this._renderUint8Direct(e, r, t, i, h, u, a);
    }
    static _flipY(e) {
      let r = e.width,
        t = e.height,
        i = e.data,
        n = r * 4,
        s = new Uint8ClampedArray(n);
      for (let m = 0; m < t / 2; m++) {
        let a = m * n,
          o = (t - 1 - m) * n;
        (s.set(i.subarray(a, a + n)), i.copyWithin(a, o, o + n), i.set(s, o));
      }
      return e;
    }
    static _applyDisplayColormap(e, r, t, i) {
      let n = $(i);
      if (!n) return;
      let s = e.data,
        m = e.width * e.height;
      for (let a = 0; a < m; a++) {
        if (t && !Number.isFinite(r[a])) continue;
        let o = a * 4,
          c = s[o] * 3;
        ((s[o] = n[c]), (s[o + 1] = n[c + 1]), (s[o + 2] = n[c + 2]));
      }
    }
    static _renderFloatDirect(e, r, t, i, n, s, m) {
      let a = new Uint8ClampedArray(r * t * 4),
        o = m.nanColor || { r: 255, g: 0, b: 255 },
        c = o.a === void 0 ? 255 : o.a,
        g = m.typeMax || 1,
        T = m.extraSamplesAreAlpha !== !1,
        f = m.nodataValue ?? NaN,
        h = s - n,
        u = h > 0 ? 1 / h : 0,
        b = m.collectHistogram === !0 && i === 1 ? new Uint32Array(256) : null,
        y = 0,
        d = { min: 1 / 0, max: -1 / 0, sum: 0, count: 0 };
      if (i === 1) {
        for (let w = 0; w < r * t; w++) {
          let A = w * 4,
            R = e[w];
          if (!Number.isFinite(R) || R === f) {
            ((a[A] = o.r), (a[A + 1] = o.g), (a[A + 2] = o.b), (a[A + 3] = c), b && y++);
            continue;
          }
          let E = (R - n) * u,
            _ = Math.round(Math.max(0, Math.min(1, E)) * 255);
          ((a[A] = _),
            (a[A + 1] = _),
            (a[A + 2] = _),
            (a[A + 3] = 255),
            b &&
              (b[_]++,
              R < d.min && (d.min = R),
              R > d.max && (d.max = R),
              (d.sum += R),
              d.count++));
        }
        return (
          b &&
            (m.renderHistogramResult = this._finishSingleChannelRenderHistogram(
              b,
              y,
              { min: n, max: s, isFloat: !0 },
              d
            )),
          new ImageData(a, r, t)
        );
      }
      for (let w = 0; w < r * t; w++) {
        let A = 0,
          R = 0,
          E = 0,
          _ = 255;
        if (i === 1) {
          let x = e[w];
          if (!Number.isFinite(x) || x === f) ((A = o.r), (R = o.g), (E = o.b), (_ = c), y++);
          else {
            let F = (x - n) * u,
              v = Math.round(Math.max(0, Math.min(1, F)) * 255);
            ((A = R = E = v),
              b &&
                (b[v]++,
                x < d.min && (d.min = x),
                x > d.max && (d.max = x),
                (d.sum += x),
                d.count++));
          }
        } else if (i === 3) {
          let x = w * 3,
            F = e[x],
            v = e[x + 1],
            U = e[x + 2];
          !Number.isFinite(F) ||
          !Number.isFinite(v) ||
          !Number.isFinite(U) ||
          F === f ||
          v === f ||
          U === f
            ? ((A = o.r), (R = o.g), (E = o.b), (_ = c))
            : ((A = Math.round(Math.max(0, Math.min(1, (F - n) * u)) * 255)),
              (R = Math.round(Math.max(0, Math.min(1, (v - n) * u)) * 255)),
              (E = Math.round(Math.max(0, Math.min(1, (U - n) * u)) * 255)));
        } else if (i === 4) {
          let x = w * 4,
            F = e[x],
            v = e[x + 1],
            U = e[x + 2],
            D = e[x + 3];
          !Number.isFinite(F) ||
          !Number.isFinite(v) ||
          !Number.isFinite(U) ||
          F === f ||
          v === f ||
          U === f
            ? ((A = o.r), (R = o.g), (E = o.b), (_ = c))
            : ((A = Math.round(Math.max(0, Math.min(1, (F - n) * u)) * 255)),
              (R = Math.round(Math.max(0, Math.min(1, (v - n) * u)) * 255)),
              (E = Math.round(Math.max(0, Math.min(1, (U - n) * u)) * 255)),
              T && Number.isFinite(D) && (_ = Math.round(Math.max(0, Math.min(1, D / g)) * 255)));
        } else if (i === 2) {
          let x = w * 2,
            F = e[x],
            v = e[x + 1],
            U = w * 4;
          if (!Number.isFinite(F) || F === f) {
            ((a[U] = o.r), (a[U + 1] = o.g), (a[U + 2] = o.b), (a[U + 3] = c));
            continue;
          }
          let D = Math.round(Math.max(0, Math.min(1, (F - n) * u)) * 255);
          ((a[U] = D),
            (a[U + 1] = D),
            (a[U + 2] = D),
            (a[U + 3] =
              T && Number.isFinite(v) ? Math.round(Math.max(0, Math.min(1, v / g)) * 255) : 255));
          continue;
        } else if (i > 4) {
          let x = w * i,
            F = e[x],
            v = e[x + 1],
            U = e[x + 2],
            D = w * 4;
          !Number.isFinite(F) ||
          !Number.isFinite(v) ||
          !Number.isFinite(U) ||
          F === f ||
          v === f ||
          U === f
            ? ((a[D] = o.r), (a[D + 1] = o.g), (a[D + 2] = o.b), (a[D + 3] = c))
            : ((a[D] = Math.round(Math.max(0, Math.min(1, (F - n) * u)) * 255)),
              (a[D + 1] = Math.round(Math.max(0, Math.min(1, (v - n) * u)) * 255)),
              (a[D + 2] = Math.round(Math.max(0, Math.min(1, (U - n) * u)) * 255)),
              (a[D + 3] = 255));
          continue;
        }
        let M = w * 4;
        ((a[M] = A), (a[M + 1] = R), (a[M + 2] = E), (a[M + 3] = _));
      }
      return (
        b &&
          (m.renderHistogramResult = this._finishSingleChannelRenderHistogram(
            b,
            y,
            { min: n, max: s, isFloat: !0 },
            d
          )),
        new ImageData(a, r, t)
      );
    }
    static _renderFloatWithLUT(e, r, t, i, n, s, m, a) {
      let o = new Uint8ClampedArray(r * t * 4),
        c = a.nanColor || { r: 255, g: 0, b: 255 },
        g = c.a === void 0 ? 255 : c.a,
        T = a.typeMax || 1,
        f = a.extraSamplesAreAlpha !== !1,
        h = a.nodataValue ?? NaN,
        { lut: u, low: p, scale: b } = this.floatDisplayLut(m, n, s),
        d = a.collectHistogram === !0 && i === 1 ? new Uint32Array(256) : null,
        w = 0,
        A = { min: 1 / 0, max: -1 / 0, sum: 0, count: 0 };
      if (i === 1) {
        for (let R = 0; R < r * t; R++) {
          let E = R * 4,
            _ = e[R];
          if (!Number.isFinite(_) || _ === h) {
            ((o[E] = c.r), (o[E + 1] = c.g), (o[E + 2] = c.b), (o[E + 3] = g), d && w++);
            continue;
          }
          let M = Math.round(Math.max(0, Math.min(65535, (_ - p) * b))),
            x = u[M];
          ((o[E] = x),
            (o[E + 1] = x),
            (o[E + 2] = x),
            (o[E + 3] = 255),
            d &&
              (d[x]++,
              _ < A.min && (A.min = _),
              _ > A.max && (A.max = _),
              (A.sum += _),
              A.count++));
        }
        return (
          d &&
            (a.renderHistogramResult = this._finishSingleChannelRenderHistogram(
              d,
              w,
              { min: n, max: s, isFloat: !0 },
              A
            )),
          new ImageData(o, r, t)
        );
      }
      for (let R = 0; R < r * t; R++) {
        let E = 0,
          _ = 0,
          M = 0,
          x = 255;
        if (i === 1) {
          let v = e[R];
          if (!Number.isFinite(v) || v === h) ((E = c.r), (_ = c.g), (M = c.b), (x = g), w++);
          else {
            let U = Math.round(Math.max(0, Math.min(65535, (v - p) * b)));
            ((E = _ = M = u[U]),
              d &&
                (d[E]++,
                v < A.min && (A.min = v),
                v > A.max && (A.max = v),
                (A.sum += v),
                A.count++));
          }
        } else if (i === 3) {
          let v = R * 3,
            U = e[v],
            D = e[v + 1],
            L = e[v + 2];
          if (
            !Number.isFinite(U) ||
            !Number.isFinite(D) ||
            !Number.isFinite(L) ||
            U === h ||
            D === h ||
            L === h
          )
            ((E = c.r), (_ = c.g), (M = c.b), (x = g));
          else {
            let S = Math.round(Math.max(0, Math.min(65535, (U - p) * b))),
              k = Math.round(Math.max(0, Math.min(65535, (D - p) * b))),
              P = Math.round(Math.max(0, Math.min(65535, (L - p) * b)));
            ((E = u[S]), (_ = u[k]), (M = u[P]));
          }
        } else if (i === 4) {
          let v = R * 4,
            U = e[v],
            D = e[v + 1],
            L = e[v + 2],
            S = e[v + 3];
          if (
            !Number.isFinite(U) ||
            !Number.isFinite(D) ||
            !Number.isFinite(L) ||
            U === h ||
            D === h ||
            L === h
          )
            ((E = c.r), (_ = c.g), (M = c.b), (x = g));
          else {
            let k = Math.round(Math.max(0, Math.min(65535, (U - p) * b))),
              P = Math.round(Math.max(0, Math.min(65535, (D - p) * b))),
              H = Math.round(Math.max(0, Math.min(65535, (L - p) * b)));
            ((E = u[k]),
              (_ = u[P]),
              (M = u[H]),
              f && Number.isFinite(S) && (x = Math.round(Math.max(0, Math.min(1, S / T)) * 255)));
          }
        } else if (i === 2) {
          let v = R * 2,
            U = e[v],
            D = e[v + 1],
            L = R * 4;
          if (!Number.isFinite(U) || U === h) {
            ((o[L] = c.r), (o[L + 1] = c.g), (o[L + 2] = c.b), (o[L + 3] = g));
            continue;
          }
          let S = Math.round(Math.max(0, Math.min(65535, (U - p) * b))),
            k = u[S];
          ((o[L] = k),
            (o[L + 1] = k),
            (o[L + 2] = k),
            (o[L + 3] =
              f && Number.isFinite(D) ? Math.round(Math.max(0, Math.min(1, D / T)) * 255) : 255));
          continue;
        } else if (i > 4) {
          let v = R * i,
            U = e[v],
            D = e[v + 1],
            L = e[v + 2],
            S = R * 4;
          if (
            !Number.isFinite(U) ||
            !Number.isFinite(D) ||
            !Number.isFinite(L) ||
            U === h ||
            D === h ||
            L === h
          )
            ((o[S] = c.r), (o[S + 1] = c.g), (o[S + 2] = c.b), (o[S + 3] = g));
          else {
            let k = Math.round(Math.max(0, Math.min(65535, (U - p) * b))),
              P = Math.round(Math.max(0, Math.min(65535, (D - p) * b))),
              H = Math.round(Math.max(0, Math.min(65535, (L - p) * b)));
            ((o[S] = u[k]), (o[S + 1] = u[P]), (o[S + 2] = u[H]), (o[S + 3] = 255));
          }
          continue;
        }
        let F = R * 4;
        ((o[F] = E), (o[F + 1] = _), (o[F + 2] = M), (o[F + 3] = x));
      }
      return (
        d &&
          (a.renderHistogramResult = this._finishSingleChannelRenderHistogram(
            d,
            w,
            { min: n, max: s, isFloat: !0 },
            A
          )),
        new ImageData(o, r, t)
      );
    }
    static _renderUint16Direct(e, r, t, i, n, s, m = {}) {
      let a = new Uint8ClampedArray(r * t * 4),
        o = m.nanColor || { r: 255, g: 0, b: 255 },
        c = o.a === void 0 ? 255 : o.a,
        g = m.extraSamplesAreAlpha !== !1,
        T = 255 / (m.typeMax || 65535),
        f = m.nodataValue ?? NaN,
        h = s - n,
        u = h > 0 ? 255 / h : 0;
      for (let p = 0; p < r * t; p++) {
        let b = 0,
          y = 0,
          d = 0,
          w = 255;
        if (i === 1) {
          let R = e[p];
          if (!Number.isFinite(R) || R === f) {
            let E = p * 4;
            ((a[E] = o.r), (a[E + 1] = o.g), (a[E + 2] = o.b), (a[E + 3] = c));
            continue;
          }
          b = y = d = Math.round((Math.max(n, Math.min(s, R)) - n) * u);
        } else if (i === 3) {
          let R = p * 3,
            E = e[R],
            _ = e[R + 1],
            M = e[R + 2];
          if (
            !Number.isFinite(E) ||
            !Number.isFinite(_) ||
            !Number.isFinite(M) ||
            E === f ||
            _ === f ||
            M === f
          ) {
            let x = p * 4;
            ((a[x] = o.r), (a[x + 1] = o.g), (a[x + 2] = o.b), (a[x + 3] = c));
            continue;
          }
          ((b = Math.round((Math.max(n, Math.min(s, E)) - n) * u)),
            (y = Math.round((Math.max(n, Math.min(s, _)) - n) * u)),
            (d = Math.round((Math.max(n, Math.min(s, M)) - n) * u)));
        } else if (i === 4) {
          let R = p * 4,
            E = e[R],
            _ = e[R + 1],
            M = e[R + 2];
          if (
            !Number.isFinite(E) ||
            !Number.isFinite(_) ||
            !Number.isFinite(M) ||
            E === f ||
            _ === f ||
            M === f
          ) {
            let F = p * 4;
            ((a[F] = o.r), (a[F + 1] = o.g), (a[F + 2] = o.b), (a[F + 3] = c));
            continue;
          }
          ((b = Math.round((Math.max(n, Math.min(s, E)) - n) * u)),
            (y = Math.round((Math.max(n, Math.min(s, _)) - n) * u)),
            (d = Math.round((Math.max(n, Math.min(s, M)) - n) * u)));
          let x = p * 4;
          ((a[x] = b),
            (a[x + 1] = y),
            (a[x + 2] = d),
            (a[x + 3] = g ? Math.round(e[R + 3] * T) : 255));
          continue;
        } else if (i === 2) {
          let R = p * 2,
            E = e[R],
            _ = e[R + 1],
            M = p * 4;
          if (!Number.isFinite(E) || E === f) {
            ((a[M] = o.r), (a[M + 1] = o.g), (a[M + 2] = o.b), (a[M + 3] = c));
            continue;
          }
          let x = Math.round((Math.max(n, Math.min(s, E)) - n) * u);
          ((a[M] = x),
            (a[M + 1] = x),
            (a[M + 2] = x),
            (a[M + 3] = g && Number.isFinite(_) ? Math.round(_ * T) : 255));
          continue;
        } else if (i > 4) {
          let R = p * i,
            E = e[R],
            _ = e[R + 1],
            M = e[R + 2],
            x = p * 4;
          if (
            !Number.isFinite(E) ||
            !Number.isFinite(_) ||
            !Number.isFinite(M) ||
            E === f ||
            _ === f ||
            M === f
          ) {
            ((a[x] = o.r), (a[x + 1] = o.g), (a[x + 2] = o.b), (a[x + 3] = c));
            continue;
          }
          ((a[x] = Math.round((Math.max(n, Math.min(s, E)) - n) * u)),
            (a[x + 1] = Math.round((Math.max(n, Math.min(s, _)) - n) * u)),
            (a[x + 2] = Math.round((Math.max(n, Math.min(s, M)) - n) * u)),
            (a[x + 3] = 255));
          continue;
        }
        let A = p * 4;
        ((a[A] = b), (a[A + 1] = y), (a[A + 2] = d), (a[A + 3] = w));
      }
      return new ImageData(a, r, t);
    }
    static _renderUint16WithLUT(e, r, t, i, n, s, m, a = {}) {
      let o = new Uint8ClampedArray(r * t * 4),
        c = a.nanColor || { r: 255, g: 0, b: 255 },
        g = c.a === void 0 ? 255 : c.a,
        T = a.extraSamplesAreAlpha !== !1,
        f = 255 / (a.typeMax || 65535),
        h = a.nodataValue ?? NaN,
        u = Math.round(Math.max(0, Math.min(65535, n))),
        p = Math.round(Math.max(0, Math.min(65535, s))),
        b = this.displayLut(m, 16, 65535, u, p);
      for (let y = 0; y < r * t; y++) {
        let d = 0,
          w = 0,
          A = 0,
          R = 255;
        if (i === 1) {
          let _ = e[y];
          if (!Number.isFinite(_) || _ === h) {
            let M = y * 4;
            ((o[M] = c.r), (o[M + 1] = c.g), (o[M + 2] = c.b), (o[M + 3] = g));
            continue;
          }
          d = w = A = b[Math.min(65535, _)];
        } else if (i === 3) {
          let _ = y * 3,
            M = e[_],
            x = e[_ + 1],
            F = e[_ + 2];
          if (
            !Number.isFinite(M) ||
            !Number.isFinite(x) ||
            !Number.isFinite(F) ||
            M === h ||
            x === h ||
            F === h
          ) {
            let v = y * 4;
            ((o[v] = c.r), (o[v + 1] = c.g), (o[v + 2] = c.b), (o[v + 3] = g));
            continue;
          }
          ((d = b[Math.min(65535, M)]), (w = b[Math.min(65535, x)]), (A = b[Math.min(65535, F)]));
        } else if (i === 4) {
          let _ = y * 4,
            M = e[_],
            x = e[_ + 1],
            F = e[_ + 2];
          if (
            !Number.isFinite(M) ||
            !Number.isFinite(x) ||
            !Number.isFinite(F) ||
            M === h ||
            x === h ||
            F === h
          ) {
            let U = y * 4;
            ((o[U] = c.r), (o[U + 1] = c.g), (o[U + 2] = c.b), (o[U + 3] = g));
            continue;
          }
          ((d = b[Math.min(65535, M)]), (w = b[Math.min(65535, x)]), (A = b[Math.min(65535, F)]));
          let v = y * 4;
          ((o[v] = d),
            (o[v + 1] = w),
            (o[v + 2] = A),
            (o[v + 3] = T ? Math.round(e[_ + 3] * f) : 255));
          continue;
        } else if (i === 2) {
          let _ = y * 2,
            M = e[_],
            x = e[_ + 1],
            F = y * 4;
          if (!Number.isFinite(M) || M === h) {
            ((o[F] = c.r), (o[F + 1] = c.g), (o[F + 2] = c.b), (o[F + 3] = g));
            continue;
          }
          let v = b[Math.min(65535, M)];
          ((o[F] = v),
            (o[F + 1] = v),
            (o[F + 2] = v),
            (o[F + 3] = T && Number.isFinite(x) ? Math.round(x * f) : 255));
          continue;
        } else if (i > 4) {
          let _ = y * i,
            M = e[_],
            x = e[_ + 1],
            F = e[_ + 2],
            v = y * 4;
          if (
            !Number.isFinite(M) ||
            !Number.isFinite(x) ||
            !Number.isFinite(F) ||
            M === h ||
            x === h ||
            F === h
          ) {
            ((o[v] = c.r), (o[v + 1] = c.g), (o[v + 2] = c.b), (o[v + 3] = g));
            continue;
          }
          ((o[v] = b[Math.min(65535, M)]),
            (o[v + 1] = b[Math.min(65535, x)]),
            (o[v + 2] = b[Math.min(65535, F)]),
            (o[v + 3] = 255));
          continue;
        }
        let E = y * 4;
        ((o[E] = d), (o[E + 1] = w), (o[E + 2] = A), (o[E + 3] = R));
      }
      return new ImageData(o, r, t);
    }
    static _renderUint8Direct(e, r, t, i, n, s, m = {}) {
      let a = new Uint8ClampedArray(r * t * 4),
        o = m.nanColor || { r: 255, g: 0, b: 255 },
        c = o.a === void 0 ? 255 : o.a,
        g = m.extraSamplesAreAlpha !== !1,
        T = 255 / (m.typeMax || 255),
        f = m.nodataValue ?? NaN;
      if (n === 0 && s === 255)
        for (let h = 0; h < r * t; h++) {
          let u = h * 4;
          if (i === 1) {
            let p = e[h];
            if (!Number.isFinite(p) || p === f) {
              ((a[u] = o.r), (a[u + 1] = o.g), (a[u + 2] = o.b), (a[u + 3] = c));
              continue;
            }
            a[u] = a[u + 1] = a[u + 2] = p;
          } else if (i === 3) {
            let p = h * 3,
              b = e[p],
              y = e[p + 1],
              d = e[p + 2];
            if (
              !Number.isFinite(b) ||
              !Number.isFinite(y) ||
              !Number.isFinite(d) ||
              b === f ||
              y === f ||
              d === f
            ) {
              ((a[u] = o.r), (a[u + 1] = o.g), (a[u + 2] = o.b), (a[u + 3] = c));
              continue;
            }
            ((a[u] = b), (a[u + 1] = y), (a[u + 2] = d));
          } else if (i === 4) {
            let p = h * 4,
              b = e[p],
              y = e[p + 1],
              d = e[p + 2];
            if (
              !Number.isFinite(b) ||
              !Number.isFinite(y) ||
              !Number.isFinite(d) ||
              b === f ||
              y === f ||
              d === f
            ) {
              ((a[u] = o.r), (a[u + 1] = o.g), (a[u + 2] = o.b), (a[u + 3] = c));
              continue;
            }
            ((a[u] = b),
              (a[u + 1] = y),
              (a[u + 2] = d),
              (a[u + 3] = g ? Math.round(e[p + 3] * T) : 255));
            continue;
          } else if (i === 2) {
            let p = h * 2,
              b = e[p],
              y = e[p + 1];
            if (!Number.isFinite(b) || b === f) {
              ((a[u] = o.r), (a[u + 1] = o.g), (a[u + 2] = o.b), (a[u + 3] = c));
              continue;
            }
            ((a[u] = a[u + 1] = a[u + 2] = b), (a[u + 3] = g ? Math.round(y * T) : 255));
            continue;
          } else if (i > 4) {
            let p = h * i,
              b = e[p],
              y = e[p + 1],
              d = e[p + 2];
            if (
              !Number.isFinite(b) ||
              !Number.isFinite(y) ||
              !Number.isFinite(d) ||
              b === f ||
              y === f ||
              d === f
            ) {
              ((a[u] = o.r), (a[u + 1] = o.g), (a[u + 2] = o.b), (a[u + 3] = c));
              continue;
            }
            ((a[u] = b), (a[u + 1] = y), (a[u + 2] = d));
          }
          a[u + 3] = 255;
        }
      else {
        let h = s - n,
          u = h > 0 ? 255 / h : 0;
        for (let p = 0; p < r * t; p++) {
          let b = 0,
            y = 0,
            d = 0,
            w = 255;
          if (i === 1) {
            let R = e[p];
            if (!Number.isFinite(R) || R === f) {
              let E = p * 4;
              ((a[E] = o.r), (a[E + 1] = o.g), (a[E + 2] = o.b), (a[E + 3] = c));
              continue;
            }
            b = y = d = Math.round((Math.max(n, Math.min(s, R)) - n) * u);
          } else if (i === 3) {
            let R = p * 3,
              E = e[R],
              _ = e[R + 1],
              M = e[R + 2];
            if (
              !Number.isFinite(E) ||
              !Number.isFinite(_) ||
              !Number.isFinite(M) ||
              E === f ||
              _ === f ||
              M === f
            ) {
              let x = p * 4;
              ((a[x] = o.r), (a[x + 1] = o.g), (a[x + 2] = o.b), (a[x + 3] = c));
              continue;
            }
            ((b = Math.round((Math.max(n, Math.min(s, E)) - n) * u)),
              (y = Math.round((Math.max(n, Math.min(s, _)) - n) * u)),
              (d = Math.round((Math.max(n, Math.min(s, M)) - n) * u)));
          } else if (i === 4) {
            let R = p * 4,
              E = e[R],
              _ = e[R + 1],
              M = e[R + 2];
            if (
              !Number.isFinite(E) ||
              !Number.isFinite(_) ||
              !Number.isFinite(M) ||
              E === f ||
              _ === f ||
              M === f
            ) {
              let F = p * 4;
              ((a[F] = o.r), (a[F + 1] = o.g), (a[F + 2] = o.b), (a[F + 3] = c));
              continue;
            }
            ((b = Math.round((Math.max(n, Math.min(s, E)) - n) * u)),
              (y = Math.round((Math.max(n, Math.min(s, _)) - n) * u)),
              (d = Math.round((Math.max(n, Math.min(s, M)) - n) * u)));
            let x = p * 4;
            ((a[x] = b),
              (a[x + 1] = y),
              (a[x + 2] = d),
              (a[x + 3] = g ? Math.round(e[R + 3] * T) : 255));
            continue;
          } else if (i === 2) {
            let R = p * 2,
              E = e[R],
              _ = e[R + 1];
            if (!Number.isFinite(E) || E === f) {
              let x = p * 4;
              ((a[x] = o.r), (a[x + 1] = o.g), (a[x + 2] = o.b), (a[x + 3] = c));
              continue;
            }
            b = y = d = Math.round((Math.max(n, Math.min(s, E)) - n) * u);
            let M = p * 4;
            ((a[M] = b), (a[M + 1] = y), (a[M + 2] = d), (a[M + 3] = g ? Math.round(_ * T) : 255));
            continue;
          } else if (i > 4) {
            let R = p * i,
              E = e[R],
              _ = e[R + 1],
              M = e[R + 2];
            if (
              !Number.isFinite(E) ||
              !Number.isFinite(_) ||
              !Number.isFinite(M) ||
              E === f ||
              _ === f ||
              M === f
            ) {
              let x = p * 4;
              ((a[x] = o.r), (a[x + 1] = o.g), (a[x + 2] = o.b), (a[x + 3] = c));
              continue;
            }
            ((b = Math.round((Math.max(n, Math.min(s, E)) - n) * u)),
              (y = Math.round((Math.max(n, Math.min(s, _)) - n) * u)),
              (d = Math.round((Math.max(n, Math.min(s, M)) - n) * u)));
          }
          let A = p * 4;
          ((a[A] = b), (a[A + 1] = y), (a[A + 2] = d), (a[A + 3] = w));
        }
      }
      return new ImageData(a, r, t);
    }
    static _renderUint8WithLUT(e, r, t, i, n, s, m, a = {}) {
      let o = new Uint8ClampedArray(r * t * 4),
        c = a.nanColor || { r: 255, g: 0, b: 255 },
        g = c.a === void 0 ? 255 : c.a,
        T = a.extraSamplesAreAlpha !== !1,
        f = 255 / (a.typeMax || 255),
        h = a.nodataValue ?? NaN,
        u = Math.round(Math.max(0, Math.min(255, n))),
        p = Math.round(Math.max(0, Math.min(255, s))),
        b = this.displayLut(m, 8, 255, u, p);
      for (let y = 0; y < r * t; y++) {
        let d = 0,
          w = 0,
          A = 0,
          R = 255;
        if (i === 1) {
          let _ = e[y];
          if (!Number.isFinite(_) || _ === h) {
            let M = y * 4;
            ((o[M] = c.r), (o[M + 1] = c.g), (o[M + 2] = c.b), (o[M + 3] = g));
            continue;
          }
          d = w = A = b[_];
        } else if (i === 3) {
          let _ = y * 3,
            M = e[_],
            x = e[_ + 1],
            F = e[_ + 2];
          if (
            !Number.isFinite(M) ||
            !Number.isFinite(x) ||
            !Number.isFinite(F) ||
            M === h ||
            x === h ||
            F === h
          ) {
            let v = y * 4;
            ((o[v] = c.r), (o[v + 1] = c.g), (o[v + 2] = c.b), (o[v + 3] = g));
            continue;
          }
          ((d = b[M]), (w = b[x]), (A = b[F]));
        } else if (i === 4) {
          let _ = y * 4,
            M = e[_],
            x = e[_ + 1],
            F = e[_ + 2];
          if (
            !Number.isFinite(M) ||
            !Number.isFinite(x) ||
            !Number.isFinite(F) ||
            M === h ||
            x === h ||
            F === h
          ) {
            let U = y * 4;
            ((o[U] = c.r), (o[U + 1] = c.g), (o[U + 2] = c.b), (o[U + 3] = g));
            continue;
          }
          ((d = b[M]), (w = b[x]), (A = b[F]));
          let v = y * 4;
          ((o[v] = d),
            (o[v + 1] = w),
            (o[v + 2] = A),
            (o[v + 3] = T ? Math.round(e[_ + 3] * f) : 255));
          continue;
        } else if (i === 2) {
          let _ = y * 2,
            M = e[_],
            x = e[_ + 1];
          if (!Number.isFinite(M) || M === h) {
            let v = y * 4;
            ((o[v] = c.r), (o[v + 1] = c.g), (o[v + 2] = c.b), (o[v + 3] = g));
            continue;
          }
          d = w = A = b[M];
          let F = y * 4;
          ((o[F] = d), (o[F + 1] = w), (o[F + 2] = A), (o[F + 3] = T ? Math.round(x * f) : 255));
          continue;
        } else if (i > 4) {
          let _ = y * i,
            M = e[_],
            x = e[_ + 1],
            F = e[_ + 2];
          if (
            !Number.isFinite(M) ||
            !Number.isFinite(x) ||
            !Number.isFinite(F) ||
            M === h ||
            x === h ||
            F === h
          ) {
            let v = y * 4;
            ((o[v] = c.r), (o[v + 1] = c.g), (o[v + 2] = c.b), (o[v + 3] = g));
            continue;
          }
          ((d = b[M]), (w = b[x]), (A = b[F]));
        }
        let E = y * 4;
        ((o[E] = d), (o[E + 1] = w), (o[E + 2] = A), (o[E + 3] = R));
      }
      return new ImageData(o, r, t);
    }
  };
var z = null,
  O = null,
  V = null,
  I = null,
  G = null;
function ft(l) {
  z = l;
}
function dt(l, e, r, t = 0) {
  if ((V?.(), G?.cancel?.(), (G = null), (O = null), I?.bytes && xe(I.offer, l, r, t))) {
    ((G = I), (I = null));
    return;
  }
  (ye(), (O = { uri: l, token: e, size: r, mtime: t }));
}
function bt(l, e, r, t) {
  if (I && xe(I.offer, l, r, t)) {
    I.offer.token = e;
    return;
  }
  (ye(), (I = { offer: { uri: l, token: e, size: r, mtime: t }, bytes: null, cancel: null }));
}
function ht() {
  if (!I || I.bytes || V || G?.cancel) return;
  let l = I;
  ((l.bytes = _e(
    l.offer,
    void 0,
    e => {
      l.cancel = e;
    },
    () => {
      l.cancel = null;
    }
  )),
    l.bytes.catch(() => {
      (I === l && (I = null), G === l && (G = null));
    }));
}
function pe(l, e) {
  if (!z) return null;
  if (G?.bytes && G.offer.uri === l) {
    let t = G;
    return ((G = null), (V = t.cancel), t.bytes);
  }
  if (!O || O.uri !== l) return null;
  let r = O;
  return (
    (O = null),
    V?.(),
    _e(r, e, t => {
      V = t;
    })
  );
}
function xe(l, e, r, t) {
  return l.uri === e && l.size === r && l.mtime === t;
}
function ye() {
  (I?.cancel?.(), (I = null));
}
function _e(l, e, r, t) {
  let i = z,
    { token: n, size: s } = l;
  return new Promise((m, a) => {
    let o,
      c = 0,
      g = 0,
      T,
      f = y => {
        (clearTimeout(T),
          window.removeEventListener('message', b),
          e?.removeEventListener('abort', u),
          V === h && (V = null),
          t?.(),
          y ? a(y) : m(o.buffer));
      },
      h = () => f(new DOMException('Pushed source replaced', 'AbortError')),
      u = () => f(new DOMException('Load superseded', 'AbortError')),
      p = () => {
        (clearTimeout(T),
          (T = setTimeout(() => {
            ++g > 3 ? f(new Error('Pushed image source stalled')) : p();
          }, 5e3)),
          i.postMessage({ type: 'sourceRequest', token: n, offset: c }));
      };
    function b(y) {
      let d = y.data;
      if (!(d?.type !== 'sourceChunk' || d.token !== n)) {
        if (d.error) {
          f(new Error(String(d.error)));
          return;
        }
        if (d.offset === c) {
          if (c + d.bytes.byteLength > s) {
            f(new Error('Pushed image source is larger than announced'));
            return;
          }
          if (
            (!o &&
            d.bytes.byteLength === s &&
            d.bytes.byteOffset === 0 &&
            d.bytes.buffer.byteLength === s
              ? (o = d.bytes)
              : (o ?? (o = new Uint8Array(s)), o.set(d.bytes, c)),
            (c += d.bytes.byteLength),
            c === s)
          ) {
            f(null);
            return;
          }
          ((g = 0), clearTimeout(T), (T = setTimeout(p, 5e3)));
        }
      }
    }
    if (e?.aborted) {
      u();
      return;
    }
    (r(h), e?.addEventListener('abort', u), window.addEventListener('message', b), p());
  });
}
var Ie = 0;
function ke(l, e, r) {
  let t = z;
  if (!t || r?.aborted) return null;
  let i = ++Ie;
  return new Promise(n => {
    let s = () => a(null),
      m = setTimeout(s, 1e4);
    function a(c) {
      (clearTimeout(m),
        window.removeEventListener('message', o),
        r?.removeEventListener('abort', s),
        n(c));
    }
    function o(c) {
      let g = c.data;
      if (g?.type !== 'rawRegion' || g.token !== l || g.id !== i) return;
      let T = g.bytes;
      a(T instanceof Uint8Array ? T : null);
    }
    (window.addEventListener('message', o),
      r?.addEventListener('abort', s, { once: !0 }),
      t.postMessage({ ...e, type: 'rawRegionRequest', token: l, id: i }));
  });
}
async function gt(l, e, r, t = 32) {
  let i = await ke(l, e, r),
    n = e.width * e.height;
  if (!i || i.byteLength !== (n * t) / 8) return null;
  if (t === 8) return new Float32Array(i);
  if (t !== 16 && t !== 32) return null;
  let s = i.byteOffset % (t / 8) ? i.slice() : i;
  return t === 16
    ? new Float32Array(new Uint16Array(s.buffer, s.byteOffset, n))
    : new Float32Array(s.buffer, s.byteOffset, n);
}
var Pe = 3e4,
  Be = 5e3,
  Ge = 3e3;
async function We(l) {
  for (let e of l) {
    let r = new AbortController(),
      t = setTimeout(() => r.abort(), Ge);
    try {
      let i = await fetch(e, { signal: r.signal });
      if (i.ok) return await i.arrayBuffer();
    } catch {
    } finally {
      clearTimeout(t);
    }
  }
  return null;
}
var Me = class {
  constructor(e = 'decodeWorker.bundle.js', r = !0) {
    this._codecModuleWorker = null;
    this._idleRetireTimer = null;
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
        let h = await r.workerPromise;
        ((this._worker = h.worker),
          (this._blobUrl = h.blobUrl),
          (this._caps = h.caps || {}),
          (this._tiffWasmModule = h.wasmModule || null),
          (h.worker.onmessage = u => this._onMessage(u.data)),
          (h.worker.onerror = u => {
            this._worker === h.worker &&
              (console.warn('[DecodeWorker] Adopted worker error:', u.message || u),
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
      i = [
        t?.workers?.[this._workerBundleName],
        new URL(`./${this._workerBundleName}`, import.meta.url).href,
        new URL(`../${this._workerBundleName}`, import.meta.url).href,
      ].filter(Boolean),
      n = [
        t?.wasm,
        new URL('./wasm/tiff-wasm.wasm', import.meta.url).href,
        new URL('../wasm/tiff-wasm.wasm', import.meta.url).href,
      ].filter(Boolean),
      s = (h, u) =>
        [
          h,
          new URL(`./wasm/${u}`, import.meta.url).href,
          new URL(`../wasm/${u}`, import.meta.url).href,
        ].filter(Boolean);
    this._extraWasmUrls = { jxl: s(t?.jxlWasm, 'jxl-wasm.wasm') };
    let m = this._needsWasm && !this._tiffWasmModule ? Q() : null,
      a = null;
    if (r?.sourcePromise)
      try {
        a = await r.sourcePromise;
      } catch {}
    for (let h of i) {
      if (a) break;
      try {
        let u = await fetch(h);
        if (u.ok) {
          a = await u.text();
          break;
        }
      } catch {}
    }
    if (!a) throw new Error(`${this._workerBundleName} not found`);
    let o = URL.createObjectURL(new Blob([a], { type: 'text/javascript' }));
    this._blobUrl = o;
    let c = new Worker(o, { type: 'module' });
    ((this._worker = c),
      (c.onmessage = h => this._onMessage(h.data)),
      (c.onerror = h => {
        this._worker === c &&
          (console.warn('[DecodeWorker] Worker error:', h.message || h), this._teardown());
      }));
    let g = this._tiffWasmModule ?? (await m);
    this._tiffWasmModule = g;
    let T = null;
    if (this._needsWasm && !g) {
      let h = r?.wasmBytesPromise || r?.getWasmBytes?.();
      if (h)
        try {
          T = (await h).slice(0);
        } catch {}
      T ?? (T = await We(n));
    }
    let f = await new Promise((h, u) => {
      ((this._readyResolve = h), setTimeout(() => u(new Error('worker init timeout')), 2e4));
      let p = { type: 'init', tiffWasmModule: g, tiffWasmBuffer: T, tiffWasmUrls: n };
      c.postMessage(p, T ? [T] : []);
    });
    this._worker === c &&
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
        for (let i of this._extraWasmUrls[e])
          try {
            let n = await fetch(i);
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
    let { codecWasmModule: r } = await import('./codec-wasm-wrapper-7K72M2NK.js'),
      t = await r();
    this._worker === e &&
      (e.postMessage({ type: 'codec-module', codecModule: t }), (this._codecModuleWorker = e));
  }
  decode(e, r, t = {}) {
    if (!this.canDecode(e)) return null;
    let i = this._worker,
      n = this._nextId++;
    return (
      this._cancelIdleRetire(),
      new Promise(s => {
        let m = setTimeout(() => {
          (console.warn('[DecodeWorker] Decode timed out, terminating worker'), this._teardown());
        }, Pe);
        this._pending.set(n, o => {
          (clearTimeout(m), s(o));
        });
        let a = () => {
          i.postMessage({ id: n, format: e, buffer: r, options: t }, [r]);
        };
        try {
          e === 'jxl'
            ? this._ensureExtraModule('jxl', i).then(a, a)
            : t.codec && e.startsWith('czi-')
              ? this._ensureCodecModule(i).then(a, a)
              : a();
        } catch (o) {
          (clearTimeout(m), this._pending.delete(n), s({ ok: !1, error: String(o), buffer: r }));
        }
      })
    );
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
      e?.retireWhenIdle === !0 && this._pending.size === 0 && this._scheduleIdleRetire(),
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
  _scheduleIdleRetire() {
    (this._cancelIdleRetire(),
      (this._idleRetireTimer = setTimeout(() => {
        ((this._idleRetireTimer = null),
          this._pending.size === 0 && this._worker && this.retireAfterDecode());
      }, Be)));
  }
  _cancelIdleRetire() {
    this._idleRetireTimer !== null &&
      (clearTimeout(this._idleRetireTimer), (this._idleRetireTimer = null));
  }
  retireAfterDecode() {
    this._pending.size === 0 &&
      (this._teardown(),
      setTimeout(() => {
        this.start();
      }, 0));
  }
  _teardown() {
    (this._cancelIdleRetire(), (this._ready = !1));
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
  static async takeSpeculativeDecode(e, r, t, i = 0) {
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
      N.markWithTail(`fetch(${t})`, i ? 'decode-wasm-strip-pool' : `decode-worker(${t})`, i || m),
      N.note(
        `fetch-${t}-bytes`,
        `${(Number(n.speculativeDecodeMetrics?.fileBytes || 0) / (1024 * 1024)).toFixed(1)}MB`
      ),
      N.note(`decode-${t}-bootstrap`, s?.ok ? 'adopted' : 'fallback'),
      s
    );
  }
  static readLocalFile(e, r) {
    return new Promise((t, i) => {
      if (r?.aborted) {
        i(new DOMException('Load superseded', 'AbortError'));
        return;
      }
      let n = new FileReader(),
        s = () => n.abort();
      ((n.onload = () => t(n.result)),
        (n.onerror = () => i(n.error)),
        (n.onabort = () => i(new DOMException('Load superseded', 'AbortError'))),
        (n.onloadend = () => r?.removeEventListener('abort', s)),
        n.readAsArrayBuffer(e),
        r?.addEventListener('abort', s, { once: !0 }));
    });
  }
  static async fetchArrayBuffer(e, r, t) {
    let i = globalThis.__tiffVisualizerDecoderWarmup;
    if (i?.imageSourceUri === e && i.imageBufferPromise && !i.imageBufferClaimed) {
      i.imageBufferClaimed = !0;
      try {
        let u = performance.now(),
          p = await i.imageBufferPromise;
        if (r?.aborted) throw new DOMException('The operation was aborted.', 'AbortError');
        let b = performance.now() - u,
          y = Number(i.sourceReadMetrics?.responseMs || 0),
          d = Number(i.sourceReadMetrics?.arrayBufferMs || 0);
        (N.detail(`fetch-${t}-bootstrap-wait`, b),
          N.detail(`fetch-${t}-response`, y),
          N.detail(`fetch-${t}-arrayBuffer`, d));
        let w = p.byteLength / (1024 * 1024);
        return (
          N.note(`fetch-${t}-bytes`, `${w.toFixed(1)}MB`),
          d > 0 && N.note(`fetch-${t}-arrayBuffer-rate`, `${(w / (d / 1e3)).toFixed(0)}MB/s`),
          N.mark(`fetch(${t})`),
          p
        );
      } catch (u) {
        if (r?.aborted || (u instanceof DOMException && u.name === 'AbortError')) throw u;
      }
    }
    let n = pe(e, r);
    if (n) {
      let u = performance.now();
      try {
        let p = await n;
        return (N.detail(`fetch-${t}-pushed`, performance.now() - u), N.mark(`fetch(${t})`), p);
      } catch (p) {
        if (r?.aborted) throw p;
      }
    }
    let s = re(e, r);
    if (s) {
      let u = performance.now();
      try {
        let p = await s;
        return (N.detail(`fetch-${t}-early-wait`, performance.now() - u), N.mark(`fetch(${t})`), p);
      } catch (p) {
        if (r?.aborted) throw p;
      }
    }
    let m = ie(e),
      a = ne(m?.source, r)?.done ?? (m?.file && this.readLocalFile(m.file, r));
    if (a) {
      let u = await a;
      return (N.mark(`fetch(${t})`), u);
    }
    let o = performance.now(),
      c = await fetch(e, { signal: r });
    if (!c.ok) throw new Error(`Could not read ${t} (HTTP ${c.status})`);
    N.detail(`fetch-${t}-response`, performance.now() - o);
    let g = performance.now(),
      T = await c.arrayBuffer(),
      f = performance.now() - g;
    N.detail(`fetch-${t}-arrayBuffer`, f);
    let h = T.byteLength / (1024 * 1024);
    return (
      N.note(`fetch-${t}-bytes`, `${h.toFixed(1)}MB`),
      f > 0 && N.note(`fetch-${t}-arrayBuffer-rate`, `${(h / (f / 1e3)).toFixed(0)}MB/s`),
      N.mark(`fetch(${t})`),
      T
    );
  }
  static async decodeWithFallback(e, r, t, i, n, s, m = {}) {
    let a = m.niftiDataset ? 'nifti' : r,
      o = performance.now(),
      c = e && !e.canDecode(r) ? e.whenBooting?.() : null;
    if (
      c &&
      (await c, N.detail(`decode-${a}-await-worker-boot`, performance.now() - o), n?.aborted)
    )
      throw new DOMException('Load superseded', 'AbortError');
    let g = e ? await e.decode(r, t, m) : null,
      T = performance.now() - o;
    if (n?.aborted) throw new DOMException('Load superseded', 'AbortError');
    if (g?.ok) {
      if ((N.mark(`decode-worker(${a})`), Array.isArray(g.result?.decodeTimings))) {
        let u = 0,
          p = 0;
        for (let b of g.result.decodeTimings) {
          let y = Number(b?.durationMs);
          if (!Number.isFinite(y)) continue;
          let d = String(b.name || `${a}-decode-detail`);
          ((u += y),
            (d === `decode-${a}-rust` ||
              d === `decode-${a}-parse-exr` ||
              d === `decode-${a}-upng` ||
              d === `decode-${a}-parse`) &&
              (p += y),
            N.detail(d, y));
        }
        N.detail(`decode-${a}-worker-transfer+overhead`, T - (p || u));
      }
      return g.result;
    }
    g && console.warn(`[DecodeWorker] ${a} worker decode failed, decoding locally:`, g.error);
    let f = g ? g.buffer : t;
    (!f || f.byteLength === 0) && (f = await (await fetch(i, { signal: n })).arrayBuffer());
    let h;
    try {
      h = await s(f, m);
    } catch (u) {
      let p = typeof g?.error == 'string' ? g.error : '';
      if (
        !p ||
        p === 'decode worker unavailable' ||
        (u instanceof DOMException && u.name === 'AbortError')
      )
        throw u;
      let b = u instanceof Error ? u.message : String(u);
      throw ee(p) || b === p
        ? u
        : new Error(`${p} (the fallback decoder also failed: ${b})`, { cause: u });
    }
    return (N.mark(`decode-local(${a})`), h);
  }
};
function Te(l, e, r) {
  let t = l.fenceSync(l.SYNC_GPU_COMMANDS_COMPLETE, 0);
  t && l.flush();
  let i = performance.now() + 750,
    n = () => {
      let s = e() && !l.isContextLost();
      if (t) {
        if (s && performance.now() < i && l.clientWaitSync(t, 0, 0) === l.TIMEOUT_EXPIRED) {
          setTimeout(n, 12);
          return;
        }
        l.deleteSync(t);
      }
      s && r();
    };
  setTimeout(n, t ? 12 : 32);
}
var Z = new Map(),
  Re = new Set(),
  ve = null;
function Nt(l) {
  ve = l;
}
function Ve(l, e) {
  let r = Math.ceil(l / 4),
    t = Math.ceil(r / e);
  if (t > e) return null;
  if (l % 4 === 0) {
    for (let s = Math.min(e, r); s >= t; s--)
      if (r % s === 0 && r / s <= e) return { width: s, height: r / s };
  }
  let i = Math.min(e, r),
    n = Math.ceil(r / i);
  return n <= e ? { width: i, height: n } : null;
}
var Ee = class {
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
      (!e.rgbeScales && e.data.length < e.width * e.height * Math.max(1, e.channels ?? 1)) ||
      oe(e.settings) ||
      (e.settings?.rgbAs24BitGrayscale && e.channels === 4)
    )
      return !1;
    let r = e.settings?.rgbAs24BitGrayscale && e.channels === 3,
      t = e.channels === 1,
      i = e.settings?.debayer;
    if (i?.enabled && e.channels === 1 && i.view !== 'mosaic') return !1;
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
      let i = this.gl,
        n = i.getParameter(i.MAX_TEXTURE_SIZE);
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
      i = this.textureFormat,
      n = !!e.settings?.rgbAs24BitGrayscale && e.channels === 3;
    Te(
      t,
      () => this.gl === t,
      () => {
        let s = t.getError();
        if (s === t.NO_ERROR) {
          Z.set(r.validationKey, Math.max(r.pixels, Z.get(r.validationKey) || 0));
          return;
        }
        (this._disableAfterFailure(
          i,
          n,
          new Error(`Float texture upload failed: WebGL error ${s}`)
        ),
          (this.textureData = null),
          ve?.());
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
    let i = this._createProgram(t),
      n = t.createVertexArray(),
      s = t.createTexture(),
      m = t.createTexture(),
      a = t.createTexture(),
      o = t.createTexture();
    if (!i || !n || !s || !m || !a || !o) return ((this.failed = !0), !1);
    t.bindVertexArray(n);
    let c = t.createBuffer();
    (t.bindBuffer(t.ARRAY_BUFFER, c),
      t.bufferData(
        t.ARRAY_BUFFER,
        new Float32Array([-1, -1, 0, 1, 1, -1, 1, 1, -1, 1, 0, 0, 1, 1, 1, 0]),
        t.STATIC_DRAW
      ));
    let g = 16,
      T = t.getAttribLocation(i, 'a_position'),
      f = t.getAttribLocation(i, 'a_texCoord');
    return (
      t.enableVertexAttribArray(T),
      t.vertexAttribPointer(T, 2, t.FLOAT, !1, g, 0),
      t.enableVertexAttribArray(f),
      t.vertexAttribPointer(f, 2, t.FLOAT, !1, g, 8),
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
      t.bindTexture(t.TEXTURE_2D, a),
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
      t.bindTexture(t.TEXTURE_2D, o),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.NEAREST),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE),
      t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE),
      (this.canvas = e),
      (this.gl = t),
      (this.program = i),
      (this.texture = s),
      (this.dummyFloatTexture = m),
      (this.dummyUintTexture = a),
      (this.colormapTexture = o),
      (this.vao = n),
      !0
    );
  }
  _uploadTextureIfNeeded(e, r, t, i) {
    let n = this.gl;
    if (
      this.textureData === e &&
      this.textureWidth === r &&
      this.textureHeight === t &&
      this.textureFormat === i
    ) {
      N.detail('webgl-texture-upload-skipped', 0);
      return;
    }
    let s = performance.now(),
      m = performance.now();
    (n.bindTexture(n.TEXTURE_2D, this.texture),
      n.pixelStorei(n.UNPACK_ALIGNMENT, 1),
      N.detail('webgl-texture-upload-setup', performance.now() - m));
    let a = performance.now(),
      o = i === 'rgb8ui' || i === 'rgb16ui' || i === 'rgb32f',
      c = n.getParameter(n.MAX_TEXTURE_SIZE),
      g = o && r * 3 <= c,
      T = !g && o && this.allowLinearRgb && e.length === r * t * 3 ? Ve(e.length, c) : null,
      f = (y, d, w, A, R, E) => {
        (n.texImage2D(n.TEXTURE_2D, 0, y, d, w, 0, A, R, null),
          n.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, d, w, A, R, E));
      };
    if (g) {
      let y =
        i === 'rgb8ui'
          ? [n.R8UI, n.RED_INTEGER, n.UNSIGNED_BYTE]
          : i === 'rgb16ui'
            ? [n.R16UI, n.RED_INTEGER, n.UNSIGNED_SHORT]
            : [n.R32F, n.RED, n.FLOAT];
      f(y[0], r * 3, t, y[1], y[2], e);
    } else if (T) {
      let [y, d, w] =
          i === 'rgb8ui'
            ? [n.RGBA8UI, n.RGBA_INTEGER, n.UNSIGNED_BYTE]
            : i === 'rgb16ui'
              ? [n.RGBA16UI, n.RGBA_INTEGER, n.UNSIGNED_SHORT]
              : [n.RGBA32F, n.RGBA, n.FLOAT],
        A = T.width * 4;
      if (T.width * T.height * 4 === e.length) f(y, T.width, T.height, d, w, e);
      else {
        n.texImage2D(n.TEXTURE_2D, 0, y, T.width, T.height, 0, d, w, null);
        let R = Math.floor(e.length / A);
        if (
          (R > 0 && n.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, T.width, R, d, w, e.subarray(0, R * A)),
          R < T.height)
        ) {
          let E = e.constructor,
            _ = new E(A);
          (_.set(e.subarray(R * A)), n.texSubImage2D(n.TEXTURE_2D, 0, 0, R, T.width, 1, d, w, _));
        }
      }
    } else
      switch (i) {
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
    let h = g ? '-packed' : T ? '-linear' : '';
    N.detail(`webgl-texImage2D-${i}${h}`, performance.now() - a);
    let u = r * t,
      p = `${i}${h}`,
      b = Z.get(p) || 0;
    (u > b
      ? ((this.pendingUploadCheck = { validationKey: p, pixels: u }),
        N.detail('webgl-texture-upload-error-check-deferred', 0))
      : N.detail('webgl-texture-upload-error-check-skipped', 0),
      (this.textureData = e),
      (this.textureWidth = r),
      (this.textureHeight = t),
      (this.textureFormat = i),
      (this.texturePacked = g),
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
    let i = e.data?.BYTES_PER_ELEMENT === 1;
    return t || r === 3
      ? i
        ? 'rgb8ui'
        : 'rgb16ui'
      : r === 4
        ? i
          ? 'rgba8ui'
          : 'rgba16ui'
        : i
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
    let i = this.gl;
    if (
      (i.activeTexture(i.TEXTURE1),
      i.bindTexture(i.TEXTURE_2D, this.colormapTexture),
      i.pixelStorei(i.UNPACK_ALIGNMENT, 1),
      i.texImage2D(i.TEXTURE_2D, 0, i.RGB8, 256, 1, 0, i.RGB, i.UNSIGNED_BYTE, t),
      !Re.has(e))
    ) {
      let n = i.getError();
      if (n !== i.NO_ERROR) throw new Error(`Colormap texture upload failed: WebGL error ${n}`);
      Re.add(e);
    }
    ((this.colormapName = e), N.detail('webgl-colormap-upload', performance.now() - r));
  }
  _draw(e) {
    let r = this.gl,
      t = this.program,
      i = e.settings || {},
      n = this.textureFormat,
      s = n.endsWith('ui'),
      m = i.normalization?.gammaMode || !1,
      a = B.isIdentityTransformation(i),
      o = Number.isFinite(e.min) && Number.isFinite(e.max) ? { min: e.min, max: e.max } : null,
      c,
      g,
      T = 1;
    if (m && a) ((c = e.typeMin ?? 0), (g = e.typeMax));
    else {
      let w = B.getNormalizationRange(
        i,
        o,
        e.typeMax,
        e.isFloat !== !1 && !(i.rgbAs24BitGrayscale && e.channels === 3),
        e.typeMin ?? 0
      );
      ((c = w.min), (g = w.max));
    }
    if (m && !a) {
      let w = B.getEffectiveVisualizationRange(i, e.typeMin ?? 0, e.typeMax);
      ((c = w.min), (g = w.max));
      let A = i.gamma?.in ?? 1,
        R = i.gamma?.out ?? 1;
      T = A / R;
    }
    let f = g - c,
      h = performance.now();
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
      r.uniform1f(r.getUniformLocation(t, 'u_min'), c),
      r.uniform1f(r.getUniformLocation(t, 'u_invRange'), f > 0 ? 1 / f : 0),
      r.uniform1f(r.getUniformLocation(t, 'u_gammaExponent'), T),
      r.uniform1i(r.getUniformLocation(t, 'u_flipY'), e.flipY ? 1 : 0));
    let u = e.channels || 1,
      p = i.rgbAs24BitGrayscale && u === 3 ? (s ? 4 : 2) : u >= 3 ? (s ? 5 : 3) : s ? 1 : 0;
    (r.uniform1i(r.getUniformLocation(t, 'u_renderMode'), p),
      r.uniform1f(r.getUniformLocation(t, 'u_alphaMax'), u === 4 ? (e.alphaMax ?? 0) : 0),
      r.uniform1i(r.getUniformLocation(t, 'u_packedRgb'), this.texturePacked ? 1 : 0),
      r.uniform1i(r.getUniformLocation(t, 'u_linearRgb'), this.textureLinear ? 1 : 0),
      r.uniform2i(r.getUniformLocation(t, 'u_imageSize'), this.textureWidth, this.textureHeight),
      r.uniform1i(
        r.getUniformLocation(t, 'u_useColormap'),
        i.displayColormap && i.displayColormap !== 'none' ? 1 : 0
      ),
      r.uniform1f(r.getUniformLocation(t, 'u_rgb24ChannelDivisor'), n === 'rgb16ui' ? 257 : 1));
    let b = Number(e.nodataValue);
    (r.uniform1i(r.getUniformLocation(t, 'u_hasNodata'), Number.isFinite(b) ? 1 : 0),
      r.uniform1f(r.getUniformLocation(t, 'u_nodata'), Number.isFinite(b) ? b : 0),
      r.uniform3f(
        r.getUniformLocation(t, 'u_nanColor'),
        e.nanColor.r / 255,
        e.nanColor.g / 255,
        e.nanColor.b / 255
      ),
      N.detail('webgl-draw-state', performance.now() - h));
    let y = performance.now();
    (r.drawArrays(r.TRIANGLE_STRIP, 0, 4), N.detail('webgl-draw-submit', performance.now() - y));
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
    let i = e.createProgram();
    return i
      ? (e.attachShader(i, r),
        e.attachShader(i, t),
        e.linkProgram(i),
        e.deleteShader(r),
        e.deleteShader(t),
        e.getProgramParameter(i, e.LINK_STATUS)
          ? i
          : (console.warn('[WebGL2FloatRenderer] Program link failed:', e.getProgramInfoLog(i)),
            e.deleteProgram(i),
            null))
      : null;
  }
  _compileShader(e, r, t) {
    let i = e.createShader(r);
    return i
      ? (e.shaderSource(i, t),
        e.compileShader(i),
        e.getShaderParameter(i, e.COMPILE_STATUS)
          ? i
          : (console.warn('[WebGL2FloatRenderer] Shader compile failed:', e.getShaderInfoLog(i)),
            e.deleteShader(i),
            null))
      : null;
  }
};
export {
  Oe as a,
  $e as b,
  Xe as c,
  ze as d,
  je as e,
  we as f,
  oe as g,
  le as h,
  Ke as i,
  N as j,
  et as k,
  ue as l,
  De as m,
  Le as n,
  tt as o,
  rt as p,
  nt as q,
  it as r,
  at as s,
  J as t,
  ge as u,
  B as v,
  q as w,
  he as x,
  ft as y,
  dt as z,
  bt as A,
  ht as B,
  ke as C,
  gt as D,
  Me as E,
  Te as F,
  Nt as G,
  Ee as H,
};
