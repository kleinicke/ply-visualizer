'use strict';
(() => {
  var he = [
      { id: 'normal', label: 'Normal', arithmetic: !1 },
      { id: 'multiply', label: 'Multiply', arithmetic: !1 },
      { id: 'screen', label: 'Screen', arithmetic: !1 },
      { id: 'overlay', label: 'Overlay', arithmetic: !1 },
      { id: 'darken', label: 'Darken', arithmetic: !1 },
      { id: 'lighten', label: 'Lighten', arithmetic: !1 },
      { id: 'difference', label: 'Difference', arithmetic: !1 },
      { id: 'exclusion', label: 'Exclusion', arithmetic: !1 },
      { id: 'add', label: 'Add', arithmetic: !0 },
      { id: 'subtract', label: 'Subtract', arithmetic: !0 },
      { id: 'raw-difference', label: 'Difference (raw)', arithmetic: !0 },
      { id: 'raw-multiply', label: 'Multiply (raw)', arithmetic: !0 },
      { id: 'divide', label: 'Divide', arithmetic: !0 },
      { id: 'min', label: 'Darken (min)', arithmetic: !0 },
      { id: 'max', label: 'Lighten (max)', arithmetic: !0 },
      { id: 'average', label: 'Average', arithmetic: !0 },
      { id: 'mask', label: 'Brightness Mask', arithmetic: !1, mask: !0 },
    ],
    br = new Set(he.map(r => r.id)),
    Zt = new Set(he.filter(r => r.arithmetic).map(r => r.id)),
    hr = new Set([
      'normal',
      'multiply',
      'screen',
      'overlay',
      'darken',
      'lighten',
      'difference',
      'exclusion',
    ]);
  function wr(r, t) {
    if (!t) return !0;
    let e = t.threshold ?? 0;
    switch (t.op) {
      case 'gt':
        return r > e;
      case 'ge':
        return r >= e;
      case 'lt':
        return r < e;
      case 'le':
        return r <= e;
      case 'eq':
        return r === e;
      case 'isfinite':
        return Number.isFinite(r);
      case 'isnan':
        return !Number.isFinite(r);
      default:
        return !0;
    }
  }
  function mr(r, t, e) {
    switch (e) {
      case 'add':
        return r + t;
      case 'subtract':
        return r - t;
      case 'difference':
      case 'raw-difference':
        return Math.abs(r - t);
      case 'raw-multiply':
        return r * t;
      case 'divide':
        return t === 0 ? NaN : r / t;
      case 'min':
        return Math.min(r, t);
      case 'max':
        return Math.max(r, t);
      case 'average':
        return (r + t) * 0.5;
      case 'normal':
      default:
        return t;
    }
  }
  function yr(r, t, e, n = 1) {
    let o = Number.isFinite(n) && n > 0 ? n : 1;
    switch (e) {
      case 'multiply':
        return (r * t) / o;
      case 'screen':
        return o - ((o - r) * (o - t)) / o;
      case 'overlay':
        return r <= o * 0.5 ? (2 * r * t) / o : o - (2 * (o - r) * (o - t)) / o;
      case 'darken':
        return Math.min(r, t);
      case 'lighten':
        return Math.max(r, t);
      case 'difference':
        return Math.abs(r - t);
      case 'exclusion':
        return r + t - (2 * r * t) / o;
      case 'normal':
      default:
        return t;
    }
  }
  function Y(r, t, e) {
    return e <= 0
      ? r
      : e >= 1
        ? t
        : Number.isFinite(r) && Number.isFinite(t)
          ? r + (t - r) * e
          : NaN;
  }
  function H(r, t, e, n, o) {
    return n <= 0 || e >= 1
      ? t
      : !Number.isFinite(r) || !Number.isFinite(t)
        ? NaN
        : (t * e + r * n * (1 - e)) / o;
  }
  function we(r, t, e, n, o, _, a) {
    if (o <= 0) return t;
    if (e === 'normal') return H(r, t, n, o, _);
    if (!Number.isFinite(r) || !Number.isFinite(t)) return NaN;
    let i = yr(r, t, e, a);
    return ((1 - n) * o * r + (1 - o) * n * t + o * n * i) / _;
  }
  function nt(r, t, e, n, o) {
    let _ = t[e] > 0,
      a = o === 4 ? 3 : o;
    for (let i = 0; i < a; i++) r[n + i] = NaN;
    return ((t[e] = 1), o === 4 && (r[n + 3] = 1), _ ? 0 : 1);
  }
  function xr(r) {
    return r.some(t => Zt.has(t.blendMode ?? 'normal'))
      ? r.some(t => t.channels >= 3)
        ? 3
        : 1
      : r.some(t => t.channels === 2 || t.channels === 4)
        ? 4
        : r.some(t => t.channels >= 3)
          ? 3
          : 1;
  }
  function Mr(r, t, e, n, o, _ = 1) {
    let a = (e * r.width + t) * r.channels,
      i = r.data;
    if (r.channels === 1) {
      let c = i[a] * _;
      for (let l = 0; l < n; l++) o[l] = l === 3 ? r.typeMax || 1 : c;
    } else if (r.channels === 2) {
      let c = i[a] * _;
      for (let l = 0; l < n; l++) o[l] = l === 3 ? i[a + 1] : c;
    } else
      for (let c = 0; c < n; c++) {
        let l = i[a + Math.min(c, r.channels - 1)];
        o[c] = c === 3 ? l : l * _;
      }
  }
  function kr(r, t, e, n, o, _, a, i, c, l, u, d, p, k) {
    let b = r.data,
      m = r.channels,
      x = d >= 1,
      h = k / (r.typeMax || k);
    if (n === 4 && m <= 2) {
      for (let f = a; f < c; f++) {
        let y = f * o + _,
          g = y * 4,
          w = ((f - u) * r.width + (_ - l)) * m;
        for (let v = _; v < i; v++, y++, g += 4, w += m) {
          let F = m === 2 ? Number(b[w + 1]) / (r.typeMax || k) : 1;
          if (!Number.isFinite(F)) {
            p += nt(t, e, y, g, 4);
            continue;
          }
          let j = Math.max(0, Math.min(1, F * d));
          if (j <= 0) continue;
          let z = Number(b[w]) * h,
            S = e[y],
            L = j + S * (1 - j);
          (S <= 0
            ? ((t[g] = t[g + 1] = t[g + 2] = z), p++)
            : ((t[g] = H(t[g], z, j, S, L)),
              (t[g + 1] = H(t[g + 1], z, j, S, L)),
              (t[g + 2] = H(t[g + 2], z, j, S, L))),
            (e[y] = L),
            (t[g + 3] = L));
        }
      }
      return p;
    }
    if (n === 4 && m >= 3) {
      for (let f = a; f < c; f++) {
        let y = f * o + _,
          g = y * 4,
          w = ((f - u) * r.width + (_ - l)) * m;
        for (let v = _; v < i; v++, y++, g += 4, w += m) {
          let F = m === 4 ? Number(b[w + 3]) / (r.typeMax || 255) : 1;
          if (!Number.isFinite(F)) {
            p += nt(t, e, y, g, 4);
            continue;
          }
          let j = Math.max(0, Math.min(1, F * d));
          if (j <= 0) continue;
          let z = e[y],
            S = j + z * (1 - j),
            L = b[w] * h,
            D = b[w + 1] * h,
            B = b[w + 2] * h;
          (z <= 0
            ? ((t[g] = L), (t[g + 1] = D), (t[g + 2] = B), p++)
            : ((t[g] = H(t[g], L, j, z, S)),
              (t[g + 1] = H(t[g + 1], D, j, z, S)),
              (t[g + 2] = H(t[g + 2], B, j, z, S))),
            (e[y] = S),
            (t[g + 3] = S));
        }
      }
      return p;
    }
    if (n === 1 && m === 1) {
      for (let f = a; f < c; f++) {
        let y = f * o + _,
          g = (f - u) * r.width + (_ - l);
        for (let w = _; w < i; w++, y++, g++) {
          let v = b[g] * h;
          e[y] ? (t[y] = Y(t[y], v, d)) : ((t[y] = v), (e[y] = 1), p++);
        }
      }
      return p;
    }
    if (n === 3 && m === 1) {
      for (let f = a; f < c; f++) {
        let y = f * o + _,
          g = y * 3,
          w = (f - u) * r.width + (_ - l);
        for (let v = _; v < i; v++, y++, g += 3, w++) {
          let F = b[w] * h;
          e[y]
            ? x
              ? ((t[g] = F), (t[g + 1] = F), (t[g + 2] = F))
              : ((t[g] = Y(t[g], F, d)),
                (t[g + 1] = Y(t[g + 1], F, d)),
                (t[g + 2] = Y(t[g + 2], F, d)))
            : ((t[g] = F), (t[g + 1] = F), (t[g + 2] = F), (e[y] = 1), p++);
        }
      }
      return p;
    }
    if (n === 3 && m === 4) {
      for (let f = a; f < c; f++) {
        let y = f * o + _,
          g = y * 3,
          w = ((f - u) * r.width + (_ - l)) * 4;
        for (let v = _; v < i; v++, y++, g += 3, w += 4) {
          let F = Number(b[w + 3]) / (r.typeMax || 255);
          if (!Number.isFinite(F)) {
            p += nt(t, e, y, g, 3);
            continue;
          }
          let j = Math.max(0, Math.min(1, F * d));
          if (j <= 0) continue;
          let z = b[w] * h,
            S = b[w + 1] * h,
            L = b[w + 2] * h;
          e[y]
            ? ((t[g] = Y(t[g], z, j)),
              (t[g + 1] = Y(t[g + 1], S, j)),
              (t[g + 2] = Y(t[g + 2], L, j)))
            : ((t[g] = z), (t[g + 1] = S), (t[g + 2] = L), (e[y] = 1), p++);
        }
      }
      return p;
    }
    if (n === 3 && m >= 3)
      for (let f = a; f < c; f++) {
        let y = f * o + _,
          g = y * 3,
          w = ((f - u) * r.width + (_ - l)) * m;
        for (let v = _; v < i; v++, y++, g += 3, w += m) {
          let F = b[w] * h,
            j = b[w + 1] * h,
            z = b[w + 2] * h;
          e[y]
            ? x
              ? ((t[g] = F), (t[g + 1] = j), (t[g + 2] = z))
              : ((t[g] = Y(t[g], F, d)),
                (t[g + 1] = Y(t[g + 1], j, d)),
                (t[g + 2] = Y(t[g + 2], z, d)))
            : ((t[g] = F), (t[g + 1] = j), (t[g + 2] = z), (e[y] = 1), p++);
        }
      }
    return p;
  }
  function vr(r, t, e, n, o, _, a) {
    let i = r.data,
      c = r.typeMax || a,
      l = a / c;
    for (let u = 0, d = 0; u < e.length; u++, d += 4) {
      let p = Math.max(0, Math.min(1, (Number(i[d + 3]) / c) * o));
      if (!Number.isFinite(p)) {
        _ += nt(t, e, u, d, 4);
        continue;
      }
      if (p <= 0) continue;
      let k = e[u],
        b = p + k * (1 - p);
      if (k <= 0) ((t[d] = i[d] * l), (t[d + 1] = i[d + 1] * l), (t[d + 2] = i[d + 2] * l), _++);
      else
        for (let m = 0; m < 3; m++) {
          let x = Number(i[d + m]) * l,
            h = t[d + m];
          t[d + m] = we(h, x, n, p, k, b, a);
        }
      ((e[u] = b), (t[d + 3] = b));
    }
    return _;
  }
  function te(r, t, e) {
    let n = r.rasterMask;
    if (!n) return 1;
    let o = t - Math.round(n.offsetX ?? r.offsetX ?? 0),
      _ = e - Math.round(n.offsetY ?? r.offsetY ?? 0);
    if (o < 0 || _ < 0 || o >= n.width || _ >= n.height) return n.invert ? 1 : 0;
    let a = Math.max(1, n.channels ?? 1),
      i = Number(n.data[(_ * n.width + o) * a]),
      c = Number.isFinite(i) ? i / (n.typeMax || 255) : 0;
    return ((c = Math.max(0, Math.min(1, c))), n.invert ? 1 - c : c);
  }
  function me(r, t, e) {
    let n = t - Math.round(r.offsetX ?? 0),
      o = e - Math.round(r.offsetY ?? 0);
    if (n < 0 || o < 0 || n >= r.width || o >= r.height || !r.data) return 0;
    let _ = (o * r.width + n) * r.channels,
      a = te(r, t, e) * Math.max(0, Math.min(1, r.opacity ?? 1));
    if (a <= 0) return 0;
    let i =
      r.channels === 2 || r.channels === 4
        ? Number(r.data[_ + r.channels - 1]) / (r.typeMax || 255)
        : 1;
    return Number.isFinite(i) ? Math.max(0, Math.min(1, i * a)) : NaN;
  }
  function Ar(r, t, e) {
    let n = new Float32Array(t * e),
      o = Math.max(0, Math.round(r.offsetX ?? 0)),
      _ = Math.max(0, Math.round(r.offsetY ?? 0)),
      a = Math.min(t, Math.round(r.offsetX ?? 0) + r.width),
      i = Math.min(e, Math.round(r.offsetY ?? 0) + r.height);
    for (let c = _; c < i; c++) for (let l = o; l < a; l++) n[c * t + l] = me(r, l, c);
    return n;
  }
  var de = new WeakMap(),
    mt = { groupHits: 0, groupMisses: 0, clippingHits: 0, clippingMisses: 0 };
  function ye(r, t, e, n, o = new Set()) {
    let _ = r.filter(i => (i.parentId || void 0) === n),
      a = [];
    for (let i of _) {
      if (i.kind !== 'group') {
        (i.data || (i.kind === 'adjustment' && i.adjustment)) && a.push(i);
        continue;
      }
      let c = i.id || '';
      if (!c || o.has(c)) continue;
      let l = new Set(o);
      l.add(c);
      let u = ye(r, t, e, c, l),
        d = u.map(b => Me(b)),
        p = de.get(i),
        k;
      (p && p.width === t && p.height === e && ke(p.snapshots, d)
        ? (mt.groupHits++, (k = p.surface))
        : (mt.groupMisses++,
          (k = ve(u, t, e)),
          de.set(i, { snapshots: d, width: t, height: e, surface: k })),
        a.push({
          ...i,
          kind: 'raster',
          parentId: void 0,
          data: k.data,
          width: t,
          height: e,
          channels: k.channels,
          isFloat: k.isFloat,
          typeMax: k.typeMax,
          offsetX: i.offsetX ?? 0,
          offsetY: i.offsetY ?? 0,
        }));
    }
    return a;
  }
  function ee(r, t) {
    let e = r
      .filter(n => Number.isFinite(n.input) && Number.isFinite(n.output))
      .sort((n, o) => n.input - o.input)
      .filter((n, o, _) => o === 0 || n.input !== _[o - 1].input);
    if (!e.length) return t;
    if (t <= e[0].input) return e[0].output;
    for (let n = 1; n < e.length; n++)
      if (t <= e[n].input) {
        let o = e[n - 1],
          _ = e[n],
          a = _.input - o.input;
        if (!a) return _.output;
        let i = e[Math.max(0, n - 2)],
          c = e[Math.min(e.length - 1, n + 1)],
          l = (h, f) => (f.output - h.output) / Math.max(1e-6, f.input - h.input),
          u = l(o, _),
          d = n === 1 ? u : (l(i, o) + u) / 2,
          p = n === e.length - 1 ? u : (u + l(_, c)) / 2;
        ((!u || d * u < 0) && (d = 0), (!u || p * u < 0) && (p = 0));
        let k = (t - o.input) / a,
          b = k * k,
          m = b * k,
          x =
            (2 * m - 3 * b + 1) * o.output +
            (m - 2 * b + k) * a * d +
            (-2 * m + 3 * b) * _.output +
            (m - b) * a * p;
        return Math.max(Math.min(o.output, _.output), Math.min(Math.max(o.output, _.output), x));
      }
    return e[e.length - 1].output;
  }
  function pe(r, t, e) {
    if (!t) return r;
    if (Array.isArray(t)) return (ee(t, (r * 255) / e) * e) / 255;
    let n = (r * 255) / e,
      o = t.shadowInput ?? 0,
      _ = t.highlightInput ?? 255,
      a = Math.max(0.01, t.midtoneInput ?? 1),
      i = Math.max(0, Math.min(1, (n - o) / Math.max(1e-6, _ - o))),
      c = t.shadowOutput ?? 0,
      l = t.highlightOutput ?? 255;
    return ((c + Math.pow(i, 1 / a) * (l - c)) * e) / 255;
  }
  function Qt(r, t, e) {
    let n = Math.max(r, t, e),
      o = Math.min(r, t, e),
      _ = n - o,
      a = 0,
      i = (n + o) / 2;
    _ && (a = 60 * (n === r ? ((t - e) / _) % 6 : n === t ? (e - r) / _ + 2 : (r - t) / _ + 4));
    let c = _ ? _ / (1 - Math.abs(2 * i - 1)) : 0;
    return [(a + 360) % 360, c, i];
  }
  function Fr(r, t, e) {
    let n = (1 - Math.abs(2 * e - 1)) * t,
      o = n * (1 - Math.abs(((r / 60) % 2) - 1)),
      _ = e - n / 2,
      [a, i, c] =
        r < 60
          ? [n, o, 0]
          : r < 120
            ? [o, n, 0]
            : r < 180
              ? [0, n, o]
              : r < 240
                ? [0, o, n]
                : r < 300
                  ? [o, 0, n]
                  : [n, 0, o];
    return [a + _, i + _, c + _];
  }
  function xe(r, t) {
    let e = Math.abs(((r - t + 540) % 360) - 180);
    return e <= 30 ? 1 : e >= 60 ? 0 : (60 - e) / 30;
  }
  var fe = new WeakMap();
  function jr(r, t) {
    if (r.type === 'hue/saturation') return zr(r);
    let e = fe.get(r);
    e || ((e = new Map()), fe.set(r, e));
    let n = e.get(t);
    if (n) return n;
    let o;
    return (
      r.type === 'levels' || r.type === 'curves'
        ? (o = {
            kind: 'lut',
            tables: ['red', 'green', 'blue'].map(i => {
              let c = new Float32Array(256);
              for (let l = 0; l < 256; l++) {
                let u = (l * t) / 255;
                c[l] = pe(pe(u, r.rgb, t), r[i], t);
              }
              return c;
            }),
          })
        : (o = { kind: 'direct', value: r }),
      e.set(t, o),
      o
    );
  }
  function ge(r, t) {
    if (!r) return null;
    let e = ['a', 'b', 'c', 'd'].every(i => Number.isFinite(r[i])),
      n = 0,
      o = 0,
      _ = 0,
      a = 0;
    if (e) {
      for (n = r.a, o = r.b, _ = r.c, a = r.d; o < n;) o += 360;
      for (; _ < o;) _ += 360;
      for (; a < _;) a += 360;
    }
    return {
      hue: r.hue || 0,
      saturationStep: (r.saturation || 0) / 100,
      lightnessStep: (r.lightness || 0) / 100,
      center: t,
      configured: e,
      a: n,
      b: o,
      c: _,
      d: a,
    };
  }
  function zr(r) {
    let t =
        r.colorize && r.colorizeEnabled !== !1
          ? {
              hue: (r.colorize.hue + 360) % 360,
              saturation: Math.max(0, Math.min(1, r.colorize.saturation / 100)),
              delta: Math.max(-1, Math.min(1, r.colorize.lightness / 100)),
            }
          : null,
      e = [
        ['reds', 0],
        ['yellows', 60],
        ['greens', 120],
        ['cyans', 180],
        ['blues', 240],
        ['magentas', 300],
      ],
      n = [];
    for (let [o, _] of e) {
      let a = ge(r[o], _);
      a && n.push(a);
    }
    return { kind: 'hue', colorize: t, master: ge(r.master, 0), bands: n };
  }
  function Rr(r, t) {
    if (!t.configured) return xe(r, t.center);
    let e = t.a,
      n = t.b,
      o = t.c,
      _ = t.d,
      a = 0;
    for (let i = r - 360; i <= r + 720; i += 360)
      i < e ||
        i > _ ||
        (a = Math.max(
          a,
          i < n ? (i - e) / Math.max(1e-6, n - e) : i <= o ? 1 : (_ - i) / Math.max(1e-6, _ - o)
        ));
    return Math.max(0, Math.min(1, a));
  }
  function Sr(r, t, e) {
    let n = Math.max(0, Math.min(255, (t * 255) / e)),
      o = Math.floor(n),
      _ = Math.min(255, o + 1),
      a = n - o;
    return r[o] + (r[_] - r[o]) * a;
  }
  function $(r) {
    return Math.max(0, Math.min(1, r));
  }
  function Lr(r, t, e = !1) {
    let n = [
        { position: 0, color: { r: 0, g: 0, b: 0 } },
        { position: 1, color: { r: 255, g: 255, b: 255 } },
      ],
      o = (r?.length ? r : n)
        .map(i => ({ ...i, position: $(i.position) }))
        .sort((i, c) => i.position - c.position),
      _ = e ? 1 - t : t;
    if (_ <= o[0].position) {
      let i = o[0].color;
      return [i.r / 255, i.g / 255, i.b / 255];
    }
    for (let i = 1; i < o.length; i++)
      if (_ <= o[i].position) {
        let c = o[i - 1],
          l = o[i],
          u = (_ - c.position) / Math.max(1e-6, l.position - c.position);
        return [
          c.color.r + (l.color.r - c.color.r) * u,
          c.color.g + (l.color.g - c.color.g) * u,
          c.color.b + (l.color.b - c.color.b) * u,
        ].map(d => d / 255);
      }
    let a = o[o.length - 1].color;
    return [a.r / 255, a.g / 255, a.b / 255];
  }
  function Cr(r, t, e, n) {
    let o = t,
      _ = e,
      a = n,
      i = () => 0.2126 * o + 0.7152 * _ + 0.0722 * a;
    if (r.type === 'brightness/contrast') {
      let c = (r.brightness || 0) / 100,
        l = Math.max(-0.99, Math.min(0.99, (r.contrast || 0) / 100)),
        u = (1 + l) / (1 - l);
      ((o = (o - 0.5) * u + 0.5 + c), (_ = (_ - 0.5) * u + 0.5 + c), (a = (a - 0.5) * u + 0.5 + c));
    } else if (r.type === 'exposure') {
      let c = Math.pow(2, r.exposure || 0),
        l = r.offset || 0,
        u = Math.max(0.01, r.gamma ?? 1);
      ((o = Math.pow(Math.max(0, o * c + l), 1 / u)),
        (_ = Math.pow(Math.max(0, _ * c + l), 1 / u)),
        (a = Math.pow(Math.max(0, a * c + l), 1 / u)));
    } else if (r.type === 'invert') ((o = 1 - o), (_ = 1 - _), (a = 1 - a));
    else if (r.type === 'channel mixer') {
      let c = (l, u) => {
        let d = l || u;
        return (
          (o * (d.red ?? 0)) / 100 +
          (_ * (d.green ?? 0)) / 100 +
          (a * (d.blue ?? 0)) / 100 +
          (d.constant ?? 0) / 100
        );
      };
      r.monochrome
        ? (o = _ = a = c(r.gray, { red: 40, green: 40, blue: 20 }))
        : ([o, _, a] = [
            c(r.red, { red: 100 }),
            c(r.green, { green: 100 }),
            c(r.blue, { blue: 100 }),
          ]);
    } else if (r.type === 'color balance') {
      let c = Qt(o, _, a)[2],
        l = i(),
        u = [
          { value: r.shadows, weight: $((0.5 - l) * 2) },
          { value: r.midtones, weight: 1 - Math.abs(l - 0.5) * 2 },
          { value: r.highlights, weight: $((l - 0.5) * 2) },
        ];
      for (let { value: d, weight: p } of u)
        d &&
          p > 0 &&
          ((o += ((d.cyanRed || 0) / 100) * p),
          (_ += ((d.magentaGreen || 0) / 100) * p),
          (a += ((d.yellowBlue || 0) / 100) * p));
      if (r.preserveLuminosity) {
        let [d, p] = Qt($(o), $(_), $(a));
        [o, _, a] = Fr(d, p, c);
      }
    } else if (r.type === 'black & white') {
      let [c, l] = Qt(o, _, a),
        u = [0, 60, 120, 180, 240, 300],
        d = [
          r.reds ?? 40,
          r.yellows ?? 60,
          r.greens ?? 40,
          r.cyans ?? 60,
          r.blues ?? 20,
          r.magentas ?? 80,
        ],
        p = 0,
        k = 0;
      for (let m = 0; m < u.length; m++) {
        let x = xe(c, u[m]);
        ((p += d[m] * x), (k += x));
      }
      o = _ = a = i() + (((k ? p / k : 50) - 50) / 100) * l * 0.5;
    } else if (r.type === 'threshold') o = _ = a = i() * 255 >= (r.level ?? 128) ? 1 : 0;
    else if (r.type === 'posterize') {
      let c = Math.max(2, Math.min(255, Math.round(r.levels ?? 4))),
        l = u => Math.round(u * (c - 1)) / (c - 1);
      ((o = l(o)), (_ = l(_)), (a = l(a)));
    } else r.type === 'gradient map' && ([o, _, a] = Lr(r.stops, $(i()), r.reverse));
    return [$(o), $(_), $(a)];
  }
  function Nr(r, t, e, n, o, _) {
    let a = e === 4 ? 3 : e;
    if (n.kind === 'lut') {
      for (let i = 0; i < a; i++) {
        let c = r[t + i],
          l = Sr(n.tables[Math.min(i, 2)], c, o);
        r[t + i] = c + (l - c) * _;
      }
      return;
    }
    if (n.kind === 'direct') {
      if (a >= 3) {
        let i = r[t],
          c = r[t + 1],
          l = r[t + 2],
          u = Cr(n.value, i / o, c / o, l / o);
        ((r[t] = i + (u[0] * o - i) * _),
          (r[t + 1] = c + (u[1] * o - c) * _),
          (r[t + 2] = l + (u[2] * o - l) * _));
      }
      return;
    }
    if (a >= 3) {
      let i = r[t],
        c = r[t + 1],
        l = r[t + 2],
        u = i / o,
        d = c / o,
        p = l / o,
        k = Math.max(u, d, p),
        b = Math.min(u, d, p),
        m = k - b,
        x = 0,
        h = (k + b) / 2;
      m && (x = 60 * (k === u ? ((d - p) / m) % 6 : k === d ? (p - u) / m + 2 : (u - d) / m + 4));
      let f = m ? m / (1 - Math.abs(2 * h - 1)) : 0;
      if (((x = (x + 360) % 360), n.colorize)) {
        ((x = n.colorize.hue), (f = n.colorize.saturation));
        let D = n.colorize.delta;
        h = D < 0 ? h * (1 + D) : h + (1 - h) * D;
      } else {
        let D = x,
          B = n.master;
        B &&
          ((x = (x + B.hue * 1 + 360) % 360),
          (f = Math.max(0, Math.min(1, f + B.saturationStep * 1))),
          (h = Math.max(0, Math.min(1, h + B.lightnessStep * 1))));
        let V = n.bands;
        for (let T = 0; T < V.length; T++) {
          let W = V[T],
            C = Rr(D, W);
          C <= 0 ||
            ((x = (x + W.hue * C + 360) % 360),
            (f = Math.max(0, Math.min(1, f + W.saturationStep * C))),
            (h = Math.max(0, Math.min(1, h + W.lightnessStep * C))));
        }
      }
      let y = (1 - Math.abs(2 * h - 1)) * f,
        g = y * (1 - Math.abs(((x / 60) % 2) - 1)),
        w = h - y / 2,
        v,
        F,
        j;
      x < 60
        ? ((v = y), (F = g), (j = 0))
        : x < 120
          ? ((v = g), (F = y), (j = 0))
          : x < 180
            ? ((v = 0), (F = y), (j = g))
            : x < 240
              ? ((v = 0), (F = g), (j = y))
              : x < 300
                ? ((v = g), (F = 0), (j = y))
                : ((v = y), (F = 0), (j = g));
      let z = (v + w) * o,
        S = (F + w) * o,
        L = (j + w) * o;
      ((r[t] = i + (z - i) * _), (r[t + 1] = c + (S - c) * _), (r[t + 2] = l + (L - l) * _));
    }
  }
  var be = new WeakMap();
  function Me(r, t = !1) {
    return {
      id: r.id,
      data: r.data,
      adjustment: r.adjustment,
      visible: t ? !0 : r.visible,
      opacity: t ? 1 : r.opacity,
      blendMode: t ? 'normal' : r.blendMode,
      offsetX: r.offsetX,
      offsetY: r.offsetY,
      clipped: t ? !1 : r.clipped,
      width: r.width,
      height: r.height,
      channels: r.channels,
      isFloat: r.isFloat,
      typeMax: r.typeMax,
      maskCondition: r.maskCondition,
      mask: r.rasterMask,
      maskData: r.rasterMask?.data,
    };
  }
  function ke(r, t) {
    if (r.length !== t.length) return !1;
    for (let e = 0; e < r.length; e++) {
      let n = r[e],
        o = t[e];
      if (
        n.id !== o.id ||
        n.data !== o.data ||
        n.adjustment !== o.adjustment ||
        n.visible !== o.visible ||
        n.opacity !== o.opacity ||
        n.blendMode !== o.blendMode ||
        n.offsetX !== o.offsetX ||
        n.offsetY !== o.offsetY ||
        n.clipped !== o.clipped ||
        n.width !== o.width ||
        n.height !== o.height ||
        n.channels !== o.channels ||
        n.isFloat !== o.isFloat ||
        n.typeMax !== o.typeMax ||
        n.maskCondition !== o.maskCondition ||
        n.mask !== o.mask ||
        n.maskData !== o.maskData
      )
        return !1;
    }
    return !0;
  }
  function Ir(r, t, e) {
    let n = [];
    for (let o = 0; o < r.length;) {
      let _ = r[o];
      if (_.clipped || !_.data) {
        (n.push(_), o++);
        continue;
      }
      let a = o + 1;
      for (; a < r.length && r[a].clipped;) a++;
      if (a === o + 1) {
        (n.push(_), o++);
        continue;
      }
      let i = r.slice(o, a),
        c = i.map((d, p) => Me(d, p === 0)),
        l = be.get(_),
        u;
      if (l && l.width === t && l.height === e && ke(l.snapshots, c))
        (mt.clippingHits++, (u = l.surface));
      else {
        mt.clippingMisses++;
        let d = { ..._, visible: !0, opacity: 1, blendMode: 'normal', clipped: !1 };
        ((u = Ae([d, ...i.slice(1)], t, e)),
          be.set(_, { snapshots: c, width: t, height: e, surface: u }));
      }
      (n.push({
        ..._,
        data: u.data,
        width: t,
        height: e,
        channels: u.channels,
        isFloat: u.isFloat,
        typeMax: u.typeMax,
        offsetX: 0,
        offsetY: 0,
        rasterMask: void 0,
        clipped: !1,
      }),
        (o = a));
    }
    return n;
  }
  function ve(r, t, e) {
    return Ae(Ir(r, t, e), t, e);
  }
  function Ae(r, t, e) {
    let n = r.filter(
        h =>
          h &&
          h.visible !== !1 &&
          (h.opacity ?? 1) > 0 &&
          (h.data || (h.kind === 'adjustment' && h.adjustment))
      ),
      o = n.length ? xr(n) : 1,
      _ = n.find(h => h.data)?.typeMax ?? 1,
      a = t * e,
      i = new Float32Array(a * o);
    o !== 4 && i.fill(NaN);
    let c = new Float32Array(a),
      l = new Float32Array(o),
      u = 0,
      d = null;
    for (let h = 0; h < n.length; h++) {
      let f = n[h],
        y = Math.round(f.offsetX ?? 0),
        g = Math.round(f.offsetY ?? 0),
        w = Math.max(0, Math.min(1, f.opacity ?? 1)),
        v = br.has(f.blendMode ?? 'normal') ? (f.blendMode ?? 'normal') : 'normal',
        F = Zt.has(v),
        j = hr.has(v),
        z = v === 'mask',
        S = Math.max(0, y),
        L = Math.max(0, g),
        D = Math.min(t, y + f.width),
        B = Math.min(e, g + f.height),
        V = f.clipped ? d : null;
      if (!(f.clipped && !V)) {
        if (f.kind === 'adjustment' && f.adjustment) {
          let T = _,
            W = jr(f.adjustment, T);
          for (let C = 0; C < e; C++)
            for (let Q = 0; Q < t; Q++) {
              let U = C * t + Q;
              if (!c[U]) continue;
              let X = V ? (V[U] > 0 ? 1 : 0) : 1,
                bt = w * te(f, Q, C) * X;
              bt > 0 && Nr(i, U * o, o, W, T, bt);
            }
          continue;
        }
        if (v === 'normal' && !f.rasterMask && !f.clipped)
          u = kr(f, i, c, o, t, S, L, D, B, y, g, w, u, _);
        else if (
          j &&
          o === 4 &&
          f.channels === 4 &&
          !f.rasterMask &&
          !f.clipped &&
          y === 0 &&
          g === 0 &&
          f.width === t &&
          f.height === e
        )
          u = vr(f, i, c, v, w, u, _);
        else
          for (let T = L; T < B; T++) {
            let W = T - g;
            for (let C = S; C < D; C++) {
              let Q = C - y,
                U = T * t + C,
                X = U * o,
                bt = !F && !z ? _ / (f.typeMax || _) : 1;
              if ((Mr(f, Q, W, o, l, bt), z)) {
                let P = f.channels >= 3 ? 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] : l[0];
                if (c[U] && !wr(P, f.maskCondition)) {
                  for (let N = 0; N < o; N++) i[X + N] = o === 4 ? 0 : NaN;
                  ((c[U] = 0), u--);
                }
                continue;
              }
              let fr = te(f, C, T),
                ht = V ? V[U] : 1;
              if (F) {
                let P = w * fr * ht;
                if (P <= 0) continue;
                if (!c[U]) {
                  for (let N = 0; N < o; N++) i[X + N] = l[N];
                  ((c[U] = 1), u++);
                  continue;
                }
                for (let N = 0; N < o; N++) {
                  let Z = i[X + N],
                    Jt = mr(Z, l[N], v);
                  i[X + N] =
                    P >= 1
                      ? Jt
                      : Number.isFinite(Jt) && Number.isFinite(Z)
                        ? Z + (Jt - Z) * P
                        : NaN;
                }
                continue;
              }
              if (!j) continue;
              let Wt = me(f, C, T);
              if (Wt <= 0 || ht <= 0) continue;
              if (!Number.isFinite(Wt) || !Number.isFinite(ht)) {
                u += nt(i, c, U, X, o);
                continue;
              }
              let wt = Wt * ht;
              if (wt <= 0) continue;
              let Ht = c[U],
                Kt = wt + Ht * (1 - wt),
                gr = o === 4 ? 3 : o;
              for (let P = 0; P < gr; P++) {
                let N = l[P],
                  Z = i[X + P];
                i[X + P] = we(Z, N, v, wt, Ht, Kt, _);
              }
              (Ht || u++, (c[U] = Kt), o === 4 && (i[X + 3] = Kt));
            }
          }
        f.clipped || (d = n[h + 1]?.clipped ? Ar(f, t, e) : null);
      }
    }
    let p = n.some(h => h.isFloat) || n.some(h => Zt.has(h.blendMode ?? 'normal')),
      k = _;
    if (o === 4) for (let h = 0; h < a; h++) i[h * 4 + 3] *= k;
    let b = 1 / 0,
      m = -1 / 0,
      x = o === 4 ? 3 : o;
    for (let h = 0; h < a; h++)
      if (c[h])
        for (let f = 0; f < x; f++) {
          let y = i[h * o + f];
          Number.isFinite(y) && ((b = Math.min(b, y)), (m = Math.max(m, y)));
        }
    return (
      b === 1 / 0 && ((b = 0), (m = 0)),
      {
        data: i,
        width: t,
        height: e,
        channels: o,
        isFloat: p,
        typeMax: k,
        stats: { min: b, max: m },
        coveredCount: u,
      }
    );
  }
  function yt(r, t, e) {
    return ve(ye(r, t, e), t, e);
  }
  function Fe(r, t, e, n) {
    let o = Math.max(0, Math.min(t, Math.floor(n.x))),
      _ = Math.max(0, Math.min(e, Math.floor(n.y))),
      a = Math.max(0, Math.min(t - o, Math.ceil(n.width))),
      i = Math.max(0, Math.min(e - _, Math.ceil(n.height)));
    if (!a || !i) return yt([], Math.max(1, a), Math.max(1, i));
    let c = new Map(r.filter(d => d.kind === 'group' && d.id).map(d => [d.id, d])),
      l = d => {
        let p = d.parentId,
          k = 0,
          b = 0,
          m = new Set();
        for (; p && !m.has(p);) {
          m.add(p);
          let x = c.get(p);
          if (!x) break;
          ((k += x.offsetX || 0), (b += x.offsetY || 0), (p = x.parentId));
        }
        return { x: k, y: b };
      },
      u = r.map(d => {
        let p = l(d),
          k = d.kind === 'group' ? 0 : (d.offsetX || 0) + p.x - o,
          b = d.kind === 'group' ? 0 : (d.offsetY || 0) + p.y - _;
        return {
          ...d,
          offsetX: k,
          offsetY: b,
          rasterMask: d.rasterMask
            ? {
                ...d.rasterMask,
                offsetX: (d.rasterMask.offsetX ?? d.offsetX ?? 0) + p.x - o,
                offsetY: (d.rasterMask.offsetY ?? d.offsetY ?? 0) + p.y - _,
              }
            : void 0,
        };
      });
    return yt(u, a, i);
  }
  var Yr = {},
    s,
    st = null;
  function et() {
    return ((st === null || st.byteLength === 0) && (st = new Uint8Array(s.memory.buffer)), st);
  }
  function I(r, t) {
    return ((r = r >>> 0), et().subarray(r / 1, r / 1 + t));
  }
  var xt = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
  xt.decode();
  var Or = 2146435072,
    re = 0;
  function Tr(r, t) {
    return (
      (re += t),
      re >= Or &&
        ((xt = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), xt.decode(), (re = t)),
      xt.decode(et().subarray(r, r + t))
    );
  }
  function R(r, t) {
    return ((r = r >>> 0), Tr(r, t));
  }
  var ot = null;
  function er() {
    return ((ot === null || ot.byteLength === 0) && (ot = new Uint16Array(s.memory.buffer)), ot);
  }
  function oe(r, t) {
    return ((r = r >>> 0), er().subarray(r / 2, r / 2 + t));
  }
  var _t = null;
  function rr() {
    return ((_t === null || _t.byteLength === 0) && (_t = new Float32Array(s.memory.buffer)), _t);
  }
  function O(r, t) {
    return ((r = r >>> 0), rr().subarray(r / 4, r / 4 + t));
  }
  var A = 0,
    lt = new TextEncoder();
  'encodeInto' in lt ||
    (lt.encodeInto = function (r, t) {
      let e = lt.encode(r);
      return (t.set(e), { read: r.length, written: e.length });
    });
  function _e(r, t, e) {
    if (e === void 0) {
      let i = lt.encode(r),
        c = t(i.length, 1) >>> 0;
      return (
        et()
          .subarray(c, c + i.length)
          .set(i),
        (A = i.length),
        c
      );
    }
    let n = r.length,
      o = t(n, 1) >>> 0,
      _ = et(),
      a = 0;
    for (; a < n; a++) {
      let i = r.charCodeAt(a);
      if (i > 127) break;
      _[o + a] = i;
    }
    if (a !== n) {
      (a !== 0 && (r = r.slice(a)), (o = e(o, n, (n = a + r.length * 3), 1) >>> 0));
      let i = et().subarray(o + a, o + n),
        c = lt.encodeInto(r, i);
      ((a += c.written), (o = e(o, n, a, 1) >>> 0));
    }
    return ((A = a), o);
  }
  var K = null;
  function ne() {
    return (
      (K === null ||
        K.buffer.detached === !0 ||
        (K.buffer.detached === void 0 && K.buffer !== s.memory.buffer)) &&
        (K = new DataView(s.memory.buffer)),
      K
    );
  }
  function E(r, t) {
    let e = t(r.length * 4, 4) >>> 0;
    return (rr().set(r, e / 4), (A = r.length), e);
  }
  var it = null;
  function nr() {
    return ((it === null || it.byteLength === 0) && (it = new Float64Array(s.memory.buffer)), it);
  }
  function J(r, t) {
    return ((r = r >>> 0), nr().subarray(r / 8, r / 8 + t));
  }
  function tt(r, t) {
    let e = t(r.length * 2, 2) >>> 0;
    return (er().set(r, e / 2), (A = r.length), e);
  }
  function M(r) {
    let t = s.__wbindgen_externrefs.get(r);
    return (s.__externref_table_dealloc(r), t);
  }
  function q(r, t) {
    let e = t(r.length * 1, 1) >>> 0;
    return (et().set(r, e / 1), (A = r.length), e);
  }
  var at = null;
  function sr() {
    return ((at === null || at.byteLength === 0) && (at = new Uint32Array(s.memory.buffer)), at);
  }
  function se(r, t) {
    let e = t(r.length * 4, 4) >>> 0;
    return (sr().set(r, e / 4), (A = r.length), e);
  }
  function Ur(r, t) {
    let e = t(r.length * 8, 8) >>> 0;
    return (nr().set(r, e / 8), (A = r.length), e);
  }
  function Mt(r, t) {
    return ((r = r >>> 0), sr().subarray(r / 4, r / 4 + t));
  }
  var ct = null;
  function Er() {
    return ((ct === null || ct.byteLength === 0) && (ct = new Int32Array(s.memory.buffer)), ct);
  }
  function ut(r, t) {
    return ((r = r >>> 0), Er().subarray(r / 4, r / 4 + t));
  }
  function je(r, t) {
    r = r >>> 0;
    let e = ne(),
      n = [];
    for (let o = r; o < r + 4 * t; o += 4) n.push(s.__wbindgen_externrefs.get(e.getUint32(o, !0)));
    return (s.__externref_drop_slice(r, t), n);
  }
  var ze =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_decodedarray_free(r >>> 0, 1)),
    rt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), ze.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), ze.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_decodedarray_free(t, 0);
      }
      get sample_kind() {
        return s.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
      }
      get valid_count() {
        return s.decodedarray_valid_count(this.__wbg_ptr);
      }
      discard_data() {
        s.decodedarray_discard_data(this.__wbg_ptr);
      }
      get format_label() {
        let t, e;
        try {
          let n = s.decodedarray_format_label(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get metadata_json() {
        let t, e;
        try {
          let n = s.decodedarray_metadata_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get sample_format() {
        return s.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
      }
      get bits_per_sample() {
        return s.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
      }
      take_data_as_u8() {
        let t = s.decodedarray_take_data_as_u8(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get can_reuse_source() {
        return s.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
      }
      get non_finite_count() {
        return s.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      take_data_as_f32() {
        let t = s.decodedarray_take_data_as_f32(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_data_as_u16() {
        let t = s.decodedarray_take_data_as_u16(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = oe(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 2, 2), e);
      }
      get source_data_offset() {
        return s.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
      }
      get source_numeric_type() {
        let t, e;
        try {
          let n = s.decodedarray_source_numeric_type(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      copy_data_as_u8_into(t) {
        let e = s.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
        if (e[1]) throw M(e[0]);
      }
      copy_data_as_f32_into(t) {
        let e = s.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
        if (e[1]) throw M(e[0]);
      }
      copy_data_as_u16_into(t) {
        let e = s.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
        if (e[1]) throw M(e[0]);
      }
      get width() {
        return s.decodedarray_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return s.decodedarray_channels(this.__wbg_ptr) >>> 0;
      }
      get data_len() {
        return s.decodedarray_data_len(this.__wbg_ptr) >>> 0;
      }
      get data_max() {
        return s.decodedarray_data_max(this.__wbg_ptr);
      }
      get data_min() {
        return s.decodedarray_data_min(this.__wbg_ptr);
      }
      get type_max() {
        return s.decodedarray_type_max(this.__wbg_ptr);
      }
      get type_min() {
        return s.decodedarray_type_min(this.__wbg_ptr);
      }
    };
  Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
  var Re =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_demosaicresult_free(r >>> 0, 1)),
    kt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Re.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Re.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_demosaicresult_free(t, 0);
      }
      get width() {
        return s.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get gain_b() {
        return s.demosaicresult_gain_b(this.__wbg_ptr);
      }
      get gain_g() {
        return s.demosaicresult_gain_g(this.__wbg_ptr);
      }
      get gain_r() {
        return s.demosaicresult_gain_r(this.__wbg_ptr);
      }
      get height() {
        return s.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return s.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
      take_data() {
        let t = s.demosaicresult_take_data(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (kt.prototype[Symbol.dispose] = kt.prototype.free);
  var Se =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_exrresult_free(r >>> 0, 1)),
    vt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Se.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Se.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_exrresult_free(t, 0);
      }
      get all_tags_json() {
        let t, e;
        try {
          let n = s.exrresult_all_tags_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get timing_pack_ms() {
        return s.decodedarray_type_max(this.__wbg_ptr);
      }
      get timing_read_ms() {
        return s.decodedarray_type_min(this.__wbg_ptr);
      }
      get timing_total_ms() {
        return s.decodedarray_data_min(this.__wbg_ptr);
      }
      take_data_as_f32() {
        let t = s.exrresult_take_data_as_f32(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get channel_names_csv() {
        let t, e;
        try {
          let n = s.exrresult_channel_names_csv(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get displayed_channels_csv() {
        let t, e;
        try {
          let n = s.exrresult_displayed_channels_csv(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get width() {
        return s.exrresult_width(this.__wbg_ptr) >>> 0;
      }
      get format() {
        return s.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.exrresult_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return s.decodedarray_width(this.__wbg_ptr) >>> 0;
      }
      get data_max() {
        return s.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      get data_min() {
        return s.decodedarray_data_max(this.__wbg_ptr);
      }
      get data_type() {
        return s.decodedarray_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (vt.prototype[Symbol.dispose] = vt.prototype.free);
  var Le =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_exrzipplanjs_free(r >>> 0, 1)),
    At = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Le.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Le.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_exrzipplanjs_free(t, 0);
      }
      get channel_name() {
        let t, e;
        try {
          let n = s.exrzipplanjs_channel_name(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get all_tags_json() {
        let t, e;
        try {
          let n = s.exrzipplanjs_all_tags_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get channel_kinds() {
        let t = s.exrzipplanjs_channel_kinds(this.__wbg_ptr);
        var e = Mt(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get channel_names() {
        let t = s.exrzipplanjs_channel_names(this.__wbg_ptr);
        var e = je(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get y_coordinates() {
        let t = s.exrzipplanjs_y_coordinates(this.__wbg_ptr);
        var e = ut(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get displayed_names() {
        let t = s.exrzipplanjs_displayed_names(this.__wbg_ptr);
        var e = je(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_compressed() {
        let t = s.exrzipplanjs_take_compressed(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get width() {
        return s.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get counts() {
        let t = s.exrzipplanjs_counts(this.__wbg_ptr);
        var e = Mt(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get data_y() {
        return s.exrzipplanjs_data_y(this.__wbg_ptr);
      }
      get height() {
        return s.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
      }
      get selection() {
        let t = s.exrzipplanjs_selection(this.__wbg_ptr);
        var e = ut(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (At.prototype[Symbol.dispose] = At.prototype.free);
  var Ce =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_f32rangeresult_free(r >>> 0, 1)),
    Ft = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ce.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ce.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_f32rangeresult_free(t, 0);
      }
      get max() {
        return s.decodedarray_type_max(this.__wbg_ptr);
      }
      get min() {
        return s.decodedarray_type_min(this.__wbg_ptr);
      }
      take_data() {
        let t = s.f32rangeresult_take_data(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (Ft.prototype[Symbol.dispose] = Ft.prototype.free);
  var Ne =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_hdrresult_free(r >>> 0, 1)),
    jt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ne.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ne.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_hdrresult_free(t, 0);
      }
      get all_tags_json() {
        let t, e;
        try {
          let n = s.hdrresult_all_tags_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      take_data_as_f32() {
        let t = s.hdrresult_take_data_as_f32(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_metadata_as_f64() {
        let t = s.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
        var e = J(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get channels() {
        return s.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (jt.prototype[Symbol.dispose] = jt.prototype.free);
  var Ie =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_hdrscanlineplanjs_free(r >>> 0, 1)),
    zt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ie.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ie.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_hdrscanlineplanjs_free(t, 0);
      }
      get all_tags_json() {
        let t, e;
        try {
          let n = s.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get gamma() {
        return s.hdrscanlineplanjs_gamma(this.__wbg_ptr);
      }
      get width() {
        return s.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
      }
      get offsets() {
        let t = s.hdrscanlineplanjs_offsets(this.__wbg_ptr);
        var e = J(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get exposure() {
        return s.demosaicresult_gain_b(this.__wbg_ptr);
      }
    };
  Symbol.dispose && (zt.prototype[Symbol.dispose] = zt.prototype.free);
  var Oe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_histogramresult_free(r >>> 0, 1)),
    Rt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Oe.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Oe.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_histogramresult_free(t, 0);
      }
      get non_finite_count() {
        return s.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get max() {
        return s.decodedarray_type_max(this.__wbg_ptr);
      }
      get min() {
        return s.decodedarray_type_min(this.__wbg_ptr);
      }
      get total() {
        return s.histogramresult_total(this.__wbg_ptr) >>> 0;
      }
      get counts() {
        let t = s.histogramresult_counts(this.__wbg_ptr);
        var e = ut(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (Rt.prototype[Symbol.dispose] = Rt.prototype.free);
  var Te =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_imagestats_free(r >>> 0, 1)),
    St = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Te.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Te.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_imagestats_free(t, 0);
      }
      get total_count() {
        return s.imagestats_total_count(this.__wbg_ptr);
      }
      get valid_count() {
        return s.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      get non_finite_count() {
        return s.decodedarray_valid_count(this.__wbg_ptr);
      }
      get max() {
        return s.decodedarray_type_max(this.__wbg_ptr);
      }
      get min() {
        return s.decodedarray_type_min(this.__wbg_ptr);
      }
      get std() {
        return s.decodedarray_data_max(this.__wbg_ptr);
      }
      get mean() {
        return s.decodedarray_data_min(this.__wbg_ptr);
      }
    };
  Symbol.dispose && (St.prototype[Symbol.dispose] = St.prototype.free);
  var Ue =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_jpegresult_free(r >>> 0, 1)),
    Lt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ue.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ue.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_jpegresult_free(t, 0);
      }
      take_data_as_u8() {
        let t = s.jpegresult_take_data_as_u8(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get width() {
        return s.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return s.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (Lt.prototype[Symbol.dispose] = Lt.prototype.free);
  var Ee =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_labelresult_free(r >>> 0, 1)),
    Ct = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ee.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ee.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_labelresult_free(t, 0);
      }
      take_labels_as_i32() {
        let t = s.labelresult_take_labels_as_i32(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = ut(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get count() {
        return s.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return s.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (Ct.prototype[Symbol.dispose] = Ct.prototype.free);
  var De =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_lowbitpngjs_free(r >>> 0, 1)),
    Nt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), De.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), De.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_lowbitpngjs_free(t, 0);
      }
      get width() {
        return s.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
      }
      set width(t) {
        s.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
      }
      get height() {
        return s.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
      }
      set height(t) {
        s.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
      }
      get bit_depth() {
        return s.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
      }
      set bit_depth(t) {
        s.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
      }
      get color_type() {
        return s.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
      }
      set color_type(t) {
        s.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
      }
      take_data() {
        let t = s.lowbitpngjs_take_data(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
    };
  Symbol.dispose && (Nt.prototype[Symbol.dispose] = Nt.prototype.free);
  var Pe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_niftidataset_free(r >>> 0, 1)),
    It = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Pe.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_niftidataset_free(t, 0);
      }
      constructor(t) {
        let e = q(t, s.__wbindgen_malloc),
          n = A,
          o = s.niftidataset_new(e, n);
        if (o[2]) throw M(o[1]);
        return ((this.__wbg_ptr = o[0] >>> 0), Pe.register(this, this.__wbg_ptr, this), this);
      }
      decode(t) {
        let e = _e(t, s.__wbindgen_malloc, s.__wbindgen_realloc),
          n = A,
          o = s.niftidataset_decode(this.__wbg_ptr, e, n);
        if (o[2]) throw M(o[1]);
        return rt.__wrap(o[0]);
      }
    };
  Symbol.dispose && (It.prototype[Symbol.dispose] = It.prototype.free);
  var Be =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_numpydataset_free(r >>> 0, 1)),
    Ot = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Be.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_numpydataset_free(t, 0);
      }
      constructor(t) {
        let e = q(t, s.__wbindgen_malloc),
          n = A,
          o = s.numpydataset_new(e, n);
        if (o[2]) throw M(o[1]);
        return ((this.__wbg_ptr = o[0] >>> 0), Be.register(this, this.__wbg_ptr, this), this);
      }
      decode(t) {
        let e = _e(t, s.__wbindgen_malloc, s.__wbindgen_realloc),
          n = A,
          o = s.numpydataset_decode(this.__wbg_ptr, e, n);
        if (o[2]) throw M(o[1]);
        return rt.__wrap(o[0]);
      }
    };
  Symbol.dispose && (Ot.prototype[Symbol.dispose] = Ot.prototype.free);
  var Xe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_pngresult_free(r >>> 0, 1)),
    Tt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Xe.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Xe.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_pngresult_free(t, 0);
      }
      get color_type() {
        return s.decodedarray_width(this.__wbg_ptr) >>> 0;
      }
      get timing_total_ms() {
        return s.decodedarray_data_max(this.__wbg_ptr);
      }
      take_data_as_u16() {
        let t = s.pngresult_take_data_as_u16(this.__wbg_ptr);
        var e = oe(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 2, 2), e);
      }
      get timing_decode_ms() {
        return s.decodedarray_type_max(this.__wbg_ptr);
      }
      get timing_convert_ms() {
        return s.decodedarray_data_min(this.__wbg_ptr);
      }
      get timing_read_info_ms() {
        return s.decodedarray_type_min(this.__wbg_ptr);
      }
      get width() {
        return s.pngresult_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return s.exrresult_width(this.__wbg_ptr) >>> 0;
      }
      get bit_depth() {
        return s.exrresult_height(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (Tt.prototype[Symbol.dispose] = Tt.prototype.free);
  var Ye =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_pngrgba8js_free(r >>> 0, 1)),
    Ut = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ye.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ye.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_pngrgba8js_free(t, 0);
      }
      get width() {
        return s.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      take_data() {
        let t = s.pngrgba8js_take_data(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
    };
  Symbol.dispose && (Ut.prototype[Symbol.dispose] = Ut.prototype.free);
  var $e =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_psdcompositeplanjs_free(r >>> 0, 1)),
    Et = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), $e.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), $e.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_psdcompositeplanjs_free(t, 0);
      }
      get row_counts() {
        let t = s.psdcompositeplanjs_row_counts(this.__wbg_ptr);
        var e = Mt(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get compression() {
        return s.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
      }
      get row_offsets() {
        let t = s.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
        var e = J(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get global_alpha() {
        return s.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
      }
      get width() {
        return s.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get targets() {
        let t = s.psdcompositeplanjs_targets(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get grayscale() {
        return s.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
      }
    };
  Symbol.dispose && (Et.prototype[Symbol.dispose] = Et.prototype.free);
  var Ge =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_rawrangeresult_free(r >>> 0, 1)),
    Dt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ge.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ge.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_rawrangeresult_free(t, 0);
      }
      take_planes() {
        let t = s.rawrangeresult_take_planes(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get max() {
        return s.rawrangeresult_max(this.__wbg_ptr);
      }
      get min() {
        return s.rawrangeresult_min(this.__wbg_ptr);
      }
      get has_range() {
        return s.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
      }
      take_data() {
        let t = s.rawrangeresult_take_data(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
    };
  Symbol.dispose && (Dt.prototype[Symbol.dispose] = Dt.prototype.free);
  var qe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_rgbalayercompositor_free(r >>> 0, 1)),
    G = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), qe.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_rgbalayercompositor_free(t, 0);
      }
      get covered_count() {
        return s.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
      }
      add_channels_i8(t, e, n, o, _, a, i, c, l) {
        let u = q(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      add_channels_u8(t, e, n, o, _, a, i, c, l) {
        let u = q(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      finish_isolated(t, e) {
        let n = s.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
        if (n[1]) throw M(n[0]);
      }
      add_channels_f32(t, e, n, o, _, a, i, c, l) {
        let u = E(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      add_channels_f64(t, e, n, o, _, a, i, c, l) {
        let u = Ur(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      add_channels_i16(t, e, n, o, _, a, i, c, l) {
        let u = tt(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      add_channels_i32(t, e, n, o, _, a, i, c, l) {
        let u = se(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      add_channels_u16(t, e, n, o, _, a, i, c, l) {
        let u = tt(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      add_channels_u32(t, e, n, o, _, a, i, c, l) {
        let u = se(t, s.__wbindgen_malloc),
          d = A,
          p = s.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, u, d, e, n, o, _, a, i, c, l);
        if (p[1]) throw M(p[0]);
      }
      begin_isolated_u8(t, e, n, o, _) {
        let a = q(t, s.__wbindgen_malloc),
          i = A,
          c = s.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, a, i, e, n, o, _);
        if (c[1]) throw M(c[0]);
      }
      begin_isolated_f32(t, e, n, o, _, a) {
        let i = E(t, s.__wbindgen_malloc),
          c = A,
          l = s.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, i, c, e, n, o, _, a);
        if (l[1]) throw M(l[0]);
      }
      begin_isolated_u16(t, e, n, o, _, a) {
        let i = tt(t, s.__wbindgen_malloc),
          c = A,
          l = s.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, i, c, e, n, o, _, a);
        if (l[1]) throw M(l[0]);
      }
      isolated_apply_hue(t, e, n, o, _) {
        let a = s.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, o, _);
        if (a[1]) throw M(a[0]);
      }
      isolated_apply_lut(t, e) {
        let n = E(t, s.__wbindgen_malloc),
          o = A,
          _ = s.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, n, o, e);
        if (_[1]) throw M(_[0]);
      }
      isolated_apply_direct(t, e, n) {
        let o = E(e, s.__wbindgen_malloc),
          _ = A,
          a = s.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, o, _, n);
        if (a[1]) throw M(a[0]);
      }
      take_data_as_channels(t) {
        let e = s.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
        if (e[3]) throw M(e[2]);
        var n = O(e[0], e[1]).slice();
        return (s.__wbindgen_free(e[0], e[1] * 4, 4), n);
      }
      take_isolated_surface() {
        let t = s.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      isolated_add_f32_surface(t, e, n, o) {
        let _ = E(t, s.__wbindgen_malloc),
          a = A,
          i = s.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, _, a, e, n, o);
        if (i[1]) throw M(i[0]);
      }
      add_arithmetic_f32_surface(t, e, n, o) {
        let _ = E(t, s.__wbindgen_malloc),
          a = A,
          i = s.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, _, a, e, n, o);
        if (i[1]) throw M(i[0]);
      }
      isolated_apply_alpha_mask_u8(t, e, n, o, _, a, i, c) {
        let l = q(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_isolated_apply_alpha_mask_u8(
            this.__wbg_ptr,
            l,
            u,
            e,
            n,
            o,
            _,
            a,
            i,
            c
          );
        if (d[1]) throw M(d[0]);
      }
      isolated_apply_selective_hue(t, e) {
        let n = E(t, s.__wbindgen_malloc),
          o = A,
          _ = s.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, n, o, e);
        if (_[1]) throw M(_[0]);
      }
      isolated_apply_alpha_mask_f32(t, e, n, o, _, a, i, c) {
        let l = E(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_isolated_apply_alpha_mask_f32(
            this.__wbg_ptr,
            l,
            u,
            e,
            n,
            o,
            _,
            a,
            i,
            c
          );
        if (d[1]) throw M(d[0]);
      }
      isolated_apply_alpha_mask_u16(t, e, n, o, _, a, i, c) {
        let l = tt(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_isolated_apply_alpha_mask_u16(
            this.__wbg_ptr,
            l,
            u,
            e,
            n,
            o,
            _,
            a,
            i,
            c
          );
        if (d[1]) throw M(d[0]);
      }
      isolated_begin_masked_adjustment() {
        let t = s.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
        if (t[1]) throw M(t[0]);
      }
      apply_brightness_mask_f32_surface(t, e, n, o) {
        let _ = E(t, s.__wbindgen_malloc),
          a = A,
          i = s.rgbalayercompositor_apply_brightness_mask_f32_surface(
            this.__wbg_ptr,
            _,
            a,
            e,
            n,
            o
          );
        if (i[1]) throw M(i[0]);
      }
      isolated_add_arithmetic_f32_surface(t, e, n, o) {
        let _ = E(t, s.__wbindgen_malloc),
          a = A,
          i = s.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
            this.__wbg_ptr,
            _,
            a,
            e,
            n,
            o
          );
        if (i[1]) throw M(i[0]);
      }
      isolated_finish_masked_adjustment_u8(t, e, n, o, _, a, i, c) {
        let l = q(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
            this.__wbg_ptr,
            l,
            u,
            e,
            n,
            o,
            _,
            a,
            i,
            c
          );
        if (d[1]) throw M(d[0]);
      }
      isolated_finish_masked_adjustment_f32(t, e, n, o, _, a, i, c) {
        let l = E(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
            this.__wbg_ptr,
            l,
            u,
            e,
            n,
            o,
            _,
            a,
            i,
            c
          );
        if (d[1]) throw M(d[0]);
      }
      isolated_finish_masked_adjustment_u16(t, e, n, o, _, a, i, c) {
        let l = tt(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
            this.__wbg_ptr,
            l,
            u,
            e,
            n,
            o,
            _,
            a,
            i,
            c
          );
        if (d[1]) throw M(d[0]);
      }
      constructor(t, e, n) {
        let o = s.rgbalayercompositor_new(t, e, n);
        if (o[2]) throw M(o[1]);
        return ((this.__wbg_ptr = o[0] >>> 0), qe.register(this, this.__wbg_ptr, this), this);
      }
      add_u8(t, e, n, o, _, a, i) {
        let c = q(t, s.__wbindgen_malloc),
          l = A,
          u = s.rgbalayercompositor_add_u8(this.__wbg_ptr, c, l, e, n, o, _, a, i);
        if (u[1]) throw M(u[0]);
      }
      add_f32(t, e, n, o, _, a, i, c) {
        let l = E(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_add_f32(this.__wbg_ptr, l, u, e, n, o, _, a, i, c);
        if (d[1]) throw M(d[0]);
      }
      add_u16(t, e, n, o, _, a, i, c) {
        let l = tt(t, s.__wbindgen_malloc),
          u = A,
          d = s.rgbalayercompositor_add_u16(this.__wbg_ptr, l, u, e, n, o, _, a, i, c);
        if (d[1]) throw M(d[0]);
      }
      get max_value() {
        return s.rgbalayercompositor_max_value(this.__wbg_ptr);
      }
      get min_value() {
        return s.rgbalayercompositor_min_value(this.__wbg_ptr);
      }
      take_data() {
        let t = s.rgbalayercompositor_take_data(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (G.prototype[Symbol.dispose] = G.prototype.free);
  var Ve =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_stabilitycurveresult_free(r >>> 0, 1)),
    Pt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ve.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ve.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_stabilitycurveresult_free(t, 0);
      }
      get object_counts() {
        let t = s.stabilitycurveresult_object_counts(this.__wbg_ptr);
        var e = Mt(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get plateau_width() {
        return s.stabilitycurveresult_plateau_width(this.__wbg_ptr);
      }
      get suggested_bin() {
        return s.exrresult_height(this.__wbg_ptr);
      }
      get area_fractions() {
        let t = s.stabilitycurveresult_area_fractions(this.__wbg_ptr);
        var e = J(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get bins() {
        let t = s.stabilitycurveresult_bins(this.__wbg_ptr);
        var e = ut(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get values() {
        let t = s.stabilitycurveresult_values(this.__wbg_ptr);
        var e = J(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
    };
  Symbol.dispose && (Pt.prototype[Symbol.dispose] = Pt.prototype.free);
  var We =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tifffloatstripplanjs_free(r >>> 0, 1)),
    Bt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), We.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), We.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_tifffloatstripplanjs_free(t, 0);
      }
      get tile_width() {
        return s.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
      }
      get block_count() {
        return s.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
      }
      get compression() {
        return s.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
      }
      get jpeg_tables() {
        let t = s.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get orientation() {
        return s.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
      }
      get strip_count() {
        return s.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
      }
      get tile_length() {
        return s.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
      }
      get blocks_across() {
        return s.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
      }
      get little_endian() {
        return s.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
      }
      preview_input() {
        let t = s.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
        return dt.__wrap(t);
      }
      get sample_format() {
        return s.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
      }
      get rows_per_strip() {
        return s.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
      }
      get bits_per_sample() {
        return s.exrresult_height(this.__wbg_ptr) >>> 0;
      }
      get blocks_per_unit() {
        return s.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
      }
      get planar_configuration() {
        return s.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
      }
      get photometric_interpretation() {
        return s.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
      }
      get lerc_additional_compression() {
        return s.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return s.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
      get counts() {
        let t = s.tifffloatstripplanjs_counts(this.__wbg_ptr);
        var e = J(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get height() {
        return s.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get offsets() {
        let t = s.tifffloatstripplanjs_offsets(this.__wbg_ptr);
        var e = J(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get channels() {
        return s.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
      }
      get predictor() {
        return s.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (Bt.prototype[Symbol.dispose] = Bt.prototype.free);
  var He =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffpreviewinput_free(r >>> 0, 1)),
    dt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), He.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), He.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_tiffpreviewinput_free(t, 0);
      }
      get memory() {
        return s.tiffpreviewinput_memory(this.__wbg_ptr);
      }
      sample(t, e, n, o) {
        let _ = se(t, s.__wbindgen_malloc),
          a = A,
          i = s.tiffpreviewinput_sample(this.__wbg_ptr, _, a, e, n, o);
        if (i[2]) throw M(i[1]);
        return pt.__wrap(i[0]);
      }
      input_ptr(t) {
        let e = s.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
        if (e[2]) throw M(e[1]);
        return e[0] >>> 0;
      }
    };
  Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
  var Ke =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffpreviewrangeresult_free(r >>> 0, 1)),
    pt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ke.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ke.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_tiffpreviewrangeresult_free(t, 0);
      }
      get max() {
        return s.tiffpreviewrangeresult_max(this.__wbg_ptr);
      }
      get min() {
        return s.tiffpreviewrangeresult_min(this.__wbg_ptr);
      }
      take_data() {
        let t = s.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
  var Je =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffregiondecoder_free(r >>> 0, 1)),
    Xt = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Je.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_tiffregiondecoder_free(t, 0);
      }
      constructor(t) {
        let e = q(t, s.__wbindgen_malloc),
          n = A,
          o = s.tiffregiondecoder_new(e, n);
        return ((this.__wbg_ptr = o >>> 0), Je.register(this, this.__wbg_ptr, this), this);
      }
      decode(t, e, n, o, _) {
        let a = s.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, o, _);
        if (a[2]) throw M(a[1]);
        return ft.__wrap(a[0]);
      }
    };
  Symbol.dispose && (Xt.prototype[Symbol.dispose] = Xt.prototype.free);
  var Qe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffregionjs_free(r >>> 0, 1)),
    ft = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Qe.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Qe.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_tiffregionjs_free(t, 0);
      }
      get sample_format() {
        return s.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
      get blocks_decoded() {
        return s.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get bits_per_sample() {
        return s.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
      }
      take_data_as_f32() {
        let t = s.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get x() {
        return s.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get y() {
        return s.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return s.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return s.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
  var Ze =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffresult_free(r >>> 0, 1)),
    Yt = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Ze.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ze.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_tiffresult_free(t, 0);
      }
      planes_f32() {
        let t = s.tiffresult_planes_f32(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get tile_count() {
        return s.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
      }
      get tile_width() {
        return s.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
      }
      get compression() {
        return s.tiffresult_compression(this.__wbg_ptr) >>> 0;
      }
      get sample_kind() {
        return s.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
      }
      get strip_count() {
        return s.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
      }
      get tile_length() {
        return s.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
      }
      get all_tags_json() {
        let t, e;
        try {
          let n = s.tiffresult_all_tags_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get direct_decode() {
        return s.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
      }
      get sample_format() {
        return s.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
      }
      get_data_bytes() {
        let t = s.tiffresult_get_data_bytes(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get rows_per_strip() {
        return s.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
      }
      get timing_pack_ms() {
        return s.tiffresult_timing_pack_ms(this.__wbg_ptr);
      }
      get bits_per_sample() {
        return s.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
      }
      get_data_as_f32() {
        let t = s.tiffresult_get_data_as_f32(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_data_as_u8() {
        let t = s.tiffresult_take_data_as_u8(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get timing_stats_ms() {
        return s.tiffresult_timing_stats_ms(this.__wbg_ptr);
      }
      take_data_as_f32() {
        let t = s.tiffresult_take_data_as_f32(this.__wbg_ptr);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get timing_decode_ms() {
        return s.decodedarray_valid_count(this.__wbg_ptr);
      }
      get timing_convert_ms() {
        return s.imagestats_total_count(this.__wbg_ptr);
      }
      get timing_metadata_ms() {
        return s.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      get page_directory_json() {
        let t, e;
        try {
          let n = s.tiffresult_page_directory_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get planar_configuration() {
        return s.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
      }
      get strip_byte_count_max() {
        return s.tiffresult_strip_byte_count_max(this.__wbg_ptr);
      }
      get strip_byte_count_total() {
        return s.tiffresult_strip_byte_count_total(this.__wbg_ptr);
      }
      get photometric_interpretation() {
        return s.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return s.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return s.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
      }
      get ome_xml() {
        let t, e;
        try {
          let n = s.tiffresult_ome_xml(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get channels() {
        return s.tiffresult_channels(this.__wbg_ptr) >>> 0;
      }
      get data_len() {
        return s.tiffresult_data_len(this.__wbg_ptr) >>> 0;
      }
      get geo_json() {
        let t, e;
        try {
          let n = s.tiffresult_geo_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get max_value() {
        return s.decodedarray_data_max(this.__wbg_ptr);
      }
      get min_value() {
        return s.decodedarray_data_min(this.__wbg_ptr);
      }
      planes_u8() {
        let t = s.tiffresult_planes_u8(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get predictor() {
        return s.tiffresult_predictor(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (Yt.prototype[Symbol.dispose] = Yt.prototype.free);
  var tr =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffstripmetadatajs_free(r >>> 0, 1)),
    $t = class r {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), tr.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), tr.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_tiffstripmetadatajs_free(t, 0);
      }
      get page_count() {
        return s.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
      }
      get all_tags_json() {
        let t, e;
        try {
          let n = s.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get rows_per_strip() {
        return s.exrresult_height(this.__wbg_ptr) >>> 0;
      }
      get page_directory_json() {
        let t, e;
        try {
          let n = s.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get photometric_interpretation() {
        return s.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
      get ome_xml() {
        let t, e;
        try {
          let n = s.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
      get geo_json() {
        let t, e;
        try {
          let n = s.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
          return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
        } finally {
          s.__wbindgen_free(t, e, 1);
        }
      }
    };
  Symbol.dispose && ($t.prototype[Symbol.dispose] = $t.prototype.free);
  var Dr = new Set(['basic', 'cors', 'default']);
  async function Pr(r, t) {
    if (typeof Response == 'function' && r instanceof Response) {
      if (typeof WebAssembly.instantiateStreaming == 'function')
        try {
          return await WebAssembly.instantiateStreaming(r, t);
        } catch (n) {
          if (r.ok && Dr.has(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
            console.warn(
              '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
              n
            );
          else throw n;
        }
      let e = await r.arrayBuffer();
      return await WebAssembly.instantiate(e, t);
    } else {
      let e = await WebAssembly.instantiate(r, t);
      return e instanceof WebAssembly.Instance ? { instance: e, module: r } : e;
    }
  }
  function Br() {
    let r = {};
    return (
      (r.wbg = {}),
      (r.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, e, n) {
        new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(I(t, e));
      }),
      (r.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
        return s.memory;
      }),
      (r.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
        throw new Error(R(t, e));
      }),
      (r.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
        let n, o;
        try {
          ((n = t), (o = e), console.error(R(t, e)));
        } finally {
          s.__wbindgen_free(n, o, 1);
        }
      }),
      (r.wbg.__wbg_length_4126f257d88ef51e = function (t) {
        return t.length;
      }),
      (r.wbg.__wbg_length_58bec3c3f0487eb5 = function (t) {
        return t.length;
      }),
      (r.wbg.__wbg_length_69bca3cb64fc8748 = function (t) {
        return t.length;
      }),
      (r.wbg.__wbg_new_8a6f238a6ece86ea = function () {
        return new Error();
      }),
      (r.wbg.__wbg_now_793306c526e2e3b6 = function () {
        return Date.now();
      }),
      (r.wbg.__wbg_set_7a75d83ea249c6e0 = function (t, e, n) {
        t.set(oe(e, n));
      }),
      (r.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, e, n) {
        t.set(I(e, n));
      }),
      (r.wbg.__wbg_set_eaa55bcb7597ecca = function (t, e, n) {
        t.set(O(e, n));
      }),
      (r.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
        let n = e.stack,
          o = _e(n, s.__wbindgen_malloc, s.__wbindgen_realloc),
          _ = A;
        (ne().setInt32(t + 4, _, !0), ne().setInt32(t + 0, o, !0));
      }),
      (r.wbg.__wbg_subarray_480600f3d6a9f26c = function (t, e, n) {
        return t.subarray(e >>> 0, n >>> 0);
      }),
      (r.wbg.__wbg_subarray_b24c6237257bcd4d = function (t, e, n) {
        return t.subarray(e >>> 0, n >>> 0);
      }),
      (r.wbg.__wbg_subarray_e9ae4d887d066081 = function (t, e, n) {
        return t.subarray(e >>> 0, n >>> 0);
      }),
      (r.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, e) {
        return R(t, e);
      }),
      (r.wbg.__wbindgen_init_externref_table = function () {
        let t = s.__wbindgen_externrefs,
          e = t.grow(4);
        (t.set(0, void 0),
          t.set(e + 0, void 0),
          t.set(e + 1, null),
          t.set(e + 2, !0),
          t.set(e + 3, !1));
      }),
      r
    );
  }
  function Xr(r, t) {
    return (
      (s = r.exports),
      (or.__wbindgen_wasm_module = t),
      (K = null),
      (_t = null),
      (it = null),
      (ct = null),
      (ot = null),
      (at = null),
      (st = null),
      s.__wbindgen_start(),
      s
    );
  }
  async function or(r) {
    if (s !== void 0) return s;
    (typeof r < 'u' &&
      (Object.getPrototypeOf(r) === Object.prototype
        ? ({ module_or_path: r } = r)
        : console.warn(
            'using deprecated parameters for the initialization function; pass a single object instead'
          )),
      typeof r > 'u' && (r = new URL('wasm/tiff-wasm.wasm', Yr.url)));
    let t = Br();
    (typeof r == 'string' ||
      (typeof Request == 'function' && r instanceof Request) ||
      (typeof URL == 'function' && r instanceof URL)) &&
      (r = fetch(r));
    let { instance: e, module: n } = await Pr(await r, t);
    return Xr(e, n);
  }
  var _r = or;
  var ie = new Map(),
    Gt = new Map(),
    ir = new Map(),
    ar = new WeakMap(),
    ae = !1,
    gt = new Map([
      ['normal', 0],
      ['multiply', 1],
      ['screen', 2],
      ['overlay', 3],
      ['darken', 4],
      ['lighten', 5],
      ['difference', 6],
      ['exclusion', 7],
      ['add', 8],
      ['subtract', 9],
      ['raw-difference', 10],
      ['raw-multiply', 11],
      ['divide', 12],
      ['min', 13],
      ['max', 14],
      ['average', 15],
      ['mask', 16],
    ]),
    qt = new Set([
      'add',
      'subtract',
      'raw-difference',
      'raw-multiply',
      'divide',
      'min',
      'max',
      'average',
    ]);
  function $r(r) {
    let t = r.filter(e => e.visible !== !1 && (e.opacity ?? 1) > 0);
    return t.some(e => qt.has(e.blendMode || 'normal'))
      ? t.some(e => e.channels >= 3)
        ? 3
        : 1
      : t.some(e => e.channels === 2 || e.channels === 4)
        ? 4
        : t.some(e => e.channels >= 3)
          ? 3
          : 1;
  }
  function cr(r, t, e) {
    if (!t) return r;
    if (Array.isArray(t)) return (ee(t, (r * 255) / e) * e) / 255;
    let n = (r * 255) / e,
      o = t.shadowInput ?? 0,
      _ = t.highlightInput ?? 255,
      a = Math.max(0.01, t.midtoneInput ?? 1),
      i = Math.max(0, Math.min(1, (n - o) / Math.max(1e-6, _ - o))),
      c = t.shadowOutput ?? 0,
      l = t.highlightOutput ?? 255;
    return ((c + Math.pow(i, 1 / a) * (l - c)) * e) / 255;
  }
  function Gr(r, t) {
    let e = new Float32Array(768);
    for (let n = 0; n < 3; n++) {
      let o = ['red', 'green', 'blue'][n];
      for (let _ = 0; _ < 256; _++) {
        let a = (_ * t) / 255;
        e[n * 256 + _] = cr(cr(a, r.rgb, t), r[o], t);
      }
    }
    return e;
  }
  function qr(r) {
    let t = [
        { position: 0, color: { r: 0, g: 0, b: 0 } },
        { position: 1, color: { r: 255, g: 255, b: 255 } },
      ],
      e = (r.stops?.length ? r.stops : t)
        .map(o => ({ ...o, position: Math.max(0, Math.min(1, o.position)) }))
        .sort((o, _) => o.position - _.position),
      n = new Float32Array(256 * 3);
    for (let o = 0; o < 256; o++) {
      let _ = r.reverse ? 1 - o / 255 : o / 255,
        a = e[0],
        i = e[0],
        c = 0;
      if (_ >= e[e.length - 1].position) a = i = e[e.length - 1];
      else if (_ > e[0].position) {
        for (let l = 1; l < e.length; l++)
          if (_ <= e[l].position) {
            ((a = e[l - 1]),
              (i = e[l]),
              (c = (_ - a.position) / Math.max(1e-6, i.position - a.position)));
            break;
          }
      }
      for (let l = 0; l < 3; l++) {
        let u = ['r', 'g', 'b'][l];
        n[l * 256 + o] = (a.color[u] + (i.color[u] - a.color[u]) * c) / 255;
      }
    }
    return n;
  }
  function Vr(r) {
    let t = (n, o) => {
        let _ = n || o;
        return [_.red ?? 0, _.green ?? 0, _.blue ?? 0, _.constant ?? 0];
      },
      e = n => [n?.cyanRed || 0, n?.magentaGreen || 0, n?.yellowBlue || 0];
    switch (r.type) {
      case 'brightness/contrast':
        return { operation: 2, parameters: new Float32Array([r.brightness || 0, r.contrast || 0]) };
      case 'exposure':
        return {
          operation: 3,
          parameters: new Float32Array([r.exposure || 0, r.offset || 0, r.gamma ?? 1]),
        };
      case 'invert':
        return { operation: 4, parameters: new Float32Array() };
      case 'channel mixer':
        return {
          operation: 5,
          parameters: new Float32Array([
            r.monochrome ? 1 : 0,
            ...t(r.red, { red: 100 }),
            ...t(r.green, { green: 100 }),
            ...t(r.blue, { blue: 100 }),
            ...t(r.gray, { red: 40, green: 40, blue: 20 }),
          ]),
        };
      case 'color balance':
        return {
          operation: 6,
          parameters: new Float32Array([
            ...e(r.shadows),
            ...e(r.midtones),
            ...e(r.highlights),
            r.preserveLuminosity ? 1 : 0,
          ]),
        };
      case 'black & white':
        return {
          operation: 7,
          parameters: new Float32Array([
            r.reds ?? 40,
            r.yellows ?? 60,
            r.greens ?? 40,
            r.cyans ?? 60,
            r.blues ?? 20,
            r.magentas ?? 80,
          ]),
        };
      case 'threshold':
        return { operation: 8, parameters: new Float32Array([r.level ?? 128]) };
      case 'posterize':
        return { operation: 9, parameters: new Float32Array([r.levels ?? 4]) };
      case 'gradient map':
        return { operation: 10, parameters: qr(r) };
    }
  }
  function Wr(r) {
    let t = [];
    (n => {
      t.push(n?.hue || 0, n?.saturation || 0, n?.lightness || 0);
    })(r.master);
    for (let n of ['reds', 'yellows', 'greens', 'cyans', 'blues', 'magentas']) {
      let o = r[n],
        _ = !!o && ['a', 'b', 'c', 'd'].every(a => Number.isFinite(o[a]));
      t.push(
        _ ? o.a : Number.NaN,
        _ ? o.b : Number.NaN,
        _ ? o.c : Number.NaN,
        _ ? o.d : Number.NaN,
        o?.hue || 0,
        o?.saturation || 0,
        o?.lightness || 0
      );
    }
    return new Float32Array(t);
  }
  function Hr(r) {
    return !!r;
  }
  function Kr(r) {
    if (!ae) return 'Rust/Wasm compositor is not initialized';
    for (let t of r.filter(e => e.visible !== !1 && (e.opacity ?? 1) > 0)) {
      let e = t.name || String(t.id || 'unnamed layer');
      if (t.rasterMask && !ArrayBuffer.isView(t.rasterMask.data))
        return `"${e}" uses unsupported ${t.rasterMask.data.constructor?.name || 'mask'} storage`;
      if (t.kind === 'group') {
        if (!t.id) return `"${e}" is a group without an id`;
        if (!gt.has(t.blendMode || 'normal'))
          return `"${e}" uses unsupported blend mode "${t.blendMode}"`;
        continue;
      }
      if (t.kind === 'adjustment') {
        if (!Hr(t.adjustment)) return `"${e}" uses an adjustment not yet implemented in Rust/Wasm`;
        continue;
      }
      if (t.kind && t.kind !== 'raster') return `"${e}" is a ${t.kind} layer`;
      if (t.channels < 1 || t.channels > 4)
        return `"${e}" has unsupported ${t.channels}-channel pixels`;
      if (!t.data) return `"${e}" has no raster pixels`;
      if (!gt.has(t.blendMode || 'normal'))
        return `"${e}" uses unsupported blend mode "${t.blendMode}"`;
      if (!(
        t.data instanceof Uint8Array ||
        t.data instanceof Uint8ClampedArray ||
        t.data instanceof Uint16Array ||
        t.data instanceof Uint32Array ||
        t.data instanceof Int8Array ||
        t.data instanceof Int16Array ||
        t.data instanceof Int32Array ||
        t.data instanceof Float32Array ||
        t.data instanceof Float64Array
      ))
        return `"${e}" uses unsupported ${t.data.constructor?.name || 'pixel'} storage`;
    }
    return null;
  }
  function ue(r, t, e, n, o) {
    let _ = Math.round(t.offsetX || 0),
      a = Math.round(t.offsetY || 0);
    if (t.channels === 4) {
      if (t.data instanceof Uint8Array || t.data instanceof Uint8ClampedArray) {
        let c =
          t.data instanceof Uint8Array
            ? t.data
            : new Uint8Array(t.data.buffer, t.data.byteOffset, t.data.byteLength);
        if ((t.typeMax || 255) === 255) {
          r.begin_isolated_u8(c, t.width, t.height, _, a);
          return;
        }
      } else if (t.data instanceof Uint16Array) {
        r.begin_isolated_u16(t.data, t.width, t.height, t.typeMax || 65535, _, a);
        return;
      } else if (t.data instanceof Float32Array) {
        r.begin_isolated_f32(t.data, t.width, t.height, t.typeMax || 1, _, a);
        return;
      }
    }
    let i = new G(e, n, o);
    try {
      dr(i, t, 1, 0);
      let c = i.take_data();
      r.begin_isolated_f32(c, e, n, o, 0, 0);
    } finally {
      i.free();
    }
  }
  function Jr(r, t, e, n) {
    if (t.type === 'levels' || t.type === 'curves') r.isolated_apply_lut(Gr(t, n), e);
    else if (t.type === 'hue/saturation')
      if (!!t.colorize && t.colorizeEnabled !== !1) {
        let _ = t.colorize;
        r.isolated_apply_hue(
          _.hue || 0,
          (_.saturation || 0) / 100,
          (_.lightness || 0) / 100,
          !0,
          e
        );
      } else r.isolated_apply_selective_hue(Wr(t), e);
    else {
      let o = Vr(t);
      r.isolated_apply_direct(o.operation, o.parameters, e);
    }
  }
  function Vt(r, t, e) {
    let n = t.rasterMask;
    if (!n) return;
    let o = Math.max(1, n.channels ?? 1),
      _ = n.typeMax || 255,
      a = Math.round(n.offsetX ?? t.offsetX ?? 0),
      i = Math.round(n.offsetY ?? t.offsetY ?? 0),
      c =
        n.data instanceof Uint16Array
          ? 'u16'
          : n.data instanceof Uint8Array || n.data instanceof Uint8ClampedArray
            ? 'u8'
            : 'f32',
      l;
    if (n.data instanceof Uint8ClampedArray)
      l = new Uint8Array(n.data.buffer, n.data.byteOffset, n.data.byteLength);
    else if (c === 'f32' && !(n.data instanceof Float32Array)) {
      let d = n.data,
        p = ar.get(d);
      (p || ((p = Float32Array.from(n.data)), ar.set(d, p)), (l = p));
    } else l = n.data;
    let u = e ? `isolated_finish_masked_adjustment_${c}` : `isolated_apply_alpha_mask_${c}`;
    r[u](l, n.width, n.height, o, _, a, i, !!n.invert);
  }
  function ce(r, t, e) {
    t.adjustment &&
      (t.rasterMask && r.isolated_begin_masked_adjustment(),
      Jr(r, t.adjustment, Math.max(0, Math.min(1, t.opacity ?? 1)), e),
      t.rasterMask && Vt(r, t, !0));
  }
  function dr(r, t, e, n) {
    let o = Math.round(t.offsetX || 0),
      _ = Math.round(t.offsetY || 0),
      a = t.channels,
      i = t.typeMax || 1,
      c = t.data;
    if (c instanceof Uint8Array || c instanceof Uint8ClampedArray) {
      let l = c instanceof Uint8Array ? c : new Uint8Array(c.buffer, c.byteOffset, c.byteLength);
      r.add_channels_u8(l, t.width, t.height, a, i, o, _, e, n);
    } else
      c instanceof Uint16Array
        ? r.add_channels_u16(c, t.width, t.height, a, i, o, _, e, n)
        : c instanceof Uint32Array
          ? r.add_channels_u32(c, t.width, t.height, a, i, o, _, e, n)
          : c instanceof Int8Array
            ? r.add_channels_i8(c, t.width, t.height, a, i, o, _, e, n)
            : c instanceof Int16Array
              ? r.add_channels_i16(c, t.width, t.height, a, i, o, _, e, n)
              : c instanceof Int32Array
                ? r.add_channels_i32(c, t.width, t.height, a, i, o, _, e, n)
                : c instanceof Float64Array
                  ? r.add_channels_f64(c, t.width, t.height, a, i, o, _, e, n)
                  : r.add_channels_f32(c, t.width, t.height, a, i, o, _, e, n);
  }
  function le(r, t, e, n) {
    let o = new G(t, e, n);
    try {
      return (
        ue(o, { ...r, opacity: 1, blendMode: 'normal' }, t, e, n),
        r.rasterMask && Vt(o, r, !1),
        o.finish_isolated(1, 0),
        o.take_data()
      );
    } finally {
      o.free();
    }
  }
  function Qr(r, t, e, n, o) {
    let _ = new G(e, n, o);
    try {
      (ue(_, { ...r, opacity: 1, blendMode: 'normal' }, e, n, o), r.rasterMask && Vt(_, r, !1));
      for (let a of t)
        if (!(a.visible === !1 || (a.opacity ?? 1) <= 0)) {
          if (a.kind === 'adjustment' && a.adjustment) ce(_, a, o);
          else if (a.data) {
            let i = qt.has(a.blendMode || 'normal'),
              c = (i && a.typeMax) || o,
              l = le(a, e, n, c),
              u = gt.get(a.blendMode || 'normal') || 0;
            _[i ? 'isolated_add_arithmetic_f32_surface' : 'isolated_add_f32_surface'](
              l,
              c,
              Math.max(0, Math.min(1, a.opacity ?? 1)),
              u
            );
          }
        }
      return _.take_isolated_surface();
    } finally {
      _.free();
    }
  }
  function pr(r, t, e, n, o, _, a = !1) {
    let i = new G(t, e, n);
    try {
      let c = r.filter(b => (b.parentId || void 0) === o);
      for (let b = 0; b < c.length;) {
        let m = c[b],
          x = b + 1;
        for (; x < c.length && c[x].clipped;) x++;
        let h = c.slice(b + 1, x);
        if (m.visible === !1 || (m.opacity ?? 1) <= 0) {
          b = x;
          continue;
        }
        if (m.kind === 'adjustment' && m.adjustment) {
          let w = i.take_data();
          (i.free(),
            (i = new G(t, e, n)),
            i.begin_isolated_f32(w, t, e, n, 0, 0),
            ce(i, m, n),
            i.finish_isolated(1, 0),
            (b = x));
          continue;
        }
        let f = m;
        if (m.kind === 'group') {
          let w = m.id || '';
          if (!w || _.has(w)) {
            b = x;
            continue;
          }
          let v = new Set(_);
          v.add(w);
          let F = pr(r, t, e, n, w, v, !0);
          f = {
            ...m,
            kind: 'raster',
            parentId: void 0,
            data: F.data,
            width: t,
            height: e,
            channels: 4,
            typeMax: n,
          };
        }
        if (!f.data) {
          b = x;
          continue;
        }
        let y = Math.max(0, Math.min(1, f.opacity ?? 1)),
          g = gt.get(f.blendMode || 'normal') || 0;
        if ((f.blendMode || 'normal') === 'mask') {
          let w = le(f, t, e, n),
            v =
              ['gt', 'ge', 'lt', 'le', 'eq', 'isfinite', 'isnan'].indexOf(
                f.maskCondition?.op || ''
              ) + 1,
            F = ((f.maskCondition?.threshold || 0) * n) / (f.typeMax || n);
          (i.apply_brightness_mask_f32_surface(w, n, v, F), (b = x));
          continue;
        }
        if (qt.has(f.blendMode || 'normal') && (h.length || f.rasterMask)) {
          let w = f.typeMax || n,
            v = Qr(f, h, t, e, w);
          (i.add_arithmetic_f32_surface(v, w, y, g), (b = x));
          continue;
        }
        if (h.length || f.rasterMask) {
          (ue(i, { ...f, opacity: 1, blendMode: 'normal' }, t, e, n), f.rasterMask && Vt(i, f, !1));
          for (let w of h)
            if (!(w.visible === !1 || (w.opacity ?? 1) <= 0)) {
              if (w.kind === 'adjustment' && w.adjustment) ce(i, w, n);
              else if (w.data) {
                let v = qt.has(w.blendMode || 'normal'),
                  F = (v && w.typeMax) || n,
                  j = le(w, t, e, F),
                  z = gt.get(w.blendMode || 'normal') || 0;
                i[v ? 'isolated_add_arithmetic_f32_surface' : 'isolated_add_f32_surface'](
                  j,
                  F,
                  Math.max(0, Math.min(1, w.opacity ?? 1)),
                  z
                );
              }
            }
          i.finish_isolated(y, g);
        } else dr(i, f, y, g);
        b = x;
      }
      let l = i.covered_count,
        u = i.min_value,
        d = i.max_value,
        p = a ? 4 : $r(r);
      return {
        data: i.take_data_as_channels(p),
        width: t,
        height: e,
        channels: p,
        isFloat: r.some(b => !!b.isFloat),
        typeMax: n,
        stats: { min: u, max: d },
        coveredCount: l,
      };
    } finally {
      i?.free();
    }
  }
  function lr(r, t, e, n = !1) {
    let o = Kr(r);
    if (o) {
      if (n) throw new Error(`Rust/Wasm compositor cannot render this document: ${o}`);
      return null;
    }
    let a =
      r.filter(i => i.visible !== !1 && (i.opacity ?? 1) > 0).find(i => !!i.data)?.typeMax || 1;
    try {
      return pr(r, t, e, a, void 0, new Set());
    } catch (i) {
      if (
        (console.warn(
          '[LayerCompositorWorker] Rust composition failed; retaining TypeScript fallback:',
          i
        ),
        n)
      )
        throw i;
      return null;
    }
  }
  function ur(r, t, e, n, o, _, a) {
    if (t === o && e === _) return r;
    let i = ir.get(a);
    if (i) return i;
    let c = r.constructor,
      l = new c(o * _ * n);
    for (let u = 0; u < _; u++) {
      let d = Math.min(e - 1, Math.floor(((u + 0.5) * e) / _));
      for (let p = 0; p < o; p++) {
        let k = Math.min(t - 1, Math.floor(((p + 0.5) * t) / o)),
          b = (d * t + k) * n,
          m = (u * o + p) * n;
        for (let x = 0; x < n; x++) l[m + x] = r[b + x];
      }
    }
    return (ir.set(a, l), l);
  }
  function Zr(r, t) {
    let e = r.dataAssetId === void 0 ? void 0 : ie.get(r.dataAssetId),
      n = Math.max(1, Math.round(r.width * t)),
      o = Math.max(1, Math.round(r.height * t)),
      _ =
        e && r.dataAssetId !== void 0
          ? ur(e, r.width, r.height, r.channels, n, o, `${r.dataAssetId}:${n}x${o}:${r.channels}`)
          : void 0,
      a;
    if (r.rasterMask) {
      let d = ie.get(r.rasterMask.dataAssetId);
      if (d) {
        let p = Math.max(1, r.rasterMask.channels || 1),
          k = Math.max(1, Math.round(r.rasterMask.width * t)),
          b = Math.max(1, Math.round(r.rasterMask.height * t));
        ((a = {
          ...r.rasterMask,
          data: ur(
            d,
            r.rasterMask.width,
            r.rasterMask.height,
            p,
            k,
            b,
            `mask:${r.rasterMask.dataAssetId}:${k}x${b}:${p}`
          ),
          width: k,
          height: b,
          offsetX: Math.round((r.rasterMask.offsetX || 0) * t),
          offsetY: Math.round((r.rasterMask.offsetY || 0) * t),
        }),
          delete a.dataAssetId);
      }
    }
    let i = `${r.signature}@${t}`,
      c = `${r.key}@${t}`,
      l = Gt.get(c);
    if (l?.signature === i) return l.layer;
    let u = {
      ...r,
      data: _,
      width: n,
      height: o,
      offsetX: Math.round((r.offsetX || 0) * t),
      offsetY: Math.round((r.offsetY || 0) * t),
      rasterMask: a,
    };
    return (
      delete u.key,
      delete u.signature,
      delete u.dataAssetId,
      Gt.set(c, { signature: i, layer: u }),
      u
    );
  }
  self.onmessage = async r => {
    let t = r.data;
    if (t?.type === 'init-wasm') {
      try {
        (t.module || t.buffer?.byteLength) &&
          (await _r({ module_or_path: t.module ?? t.buffer }), (ae = !0));
      } catch (n) {
        console.warn(
          '[LayerCompositorWorker] Rust/WASM initialization failed; retaining TypeScript fallback:',
          n
        );
      }
      self.postMessage({ type: 'caps', rustCompositor: ae });
      return;
    }
    if (t?.type !== 'compose') return;
    let e = performance.now();
    try {
      for (let p of t.assets) ie.set(p.id, p.data);
      let n = Math.max(0.01, Math.min(1, Number(t.scale) || 1)),
        o = Math.max(1, Math.round(t.width * n)),
        _ = Math.max(1, Math.round(t.height * n)),
        a = new Set(),
        i = t.layers.map(p => (a.add(p.key), Zr(p, n)));
      for (let p of Gt.keys()) {
        let k = p.slice(0, p.lastIndexOf('@'));
        a.has(k) || Gt.delete(p);
      }
      let c =
          t.requestedBackend === 'wasm'
            ? 'wasm'
            : t.requestedBackend === 'javascript'
              ? 'javascript'
              : 'auto',
        l = c === 'javascript' && t.region && n === 1 ? t.region : void 0,
        u = c === 'wasm' ? lr(i, o, _, !0) : c === 'auto' && !l ? lr(i, o, _) : null,
        d = l ? Fe(i, o, _, l) : c === 'wasm' ? u : u || yt(i, o, _);
      self.postMessage(
        {
          type: 'composite-result',
          id: t.id,
          result: d,
          backend: u ? 'rust-wasm' : 'typescript',
          scale: n,
          durationMs: performance.now() - e,
          region: l,
        },
        [d.data.buffer]
      );
    } catch (n) {
      self.postMessage({
        type: 'composite-error',
        id: t.id,
        error: n instanceof Error ? n.message : String(n),
      });
    }
  };
  self.postMessage({ type: 'ready', caps: { rustCompositor: !1 } });
})();
