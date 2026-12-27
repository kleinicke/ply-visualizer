'use strict';
(() => {
  var me = [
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
    wr = new Set(me.map(r => r.id)),
    ee = new Set(me.filter(r => r.arithmetic).map(r => r.id)),
    mr = new Set([
      'normal',
      'multiply',
      'screen',
      'overlay',
      'darken',
      'lighten',
      'difference',
      'exclusion',
    ]);
  function yr(r, t) {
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
  function vr(r, t, e) {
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
      default:
        return t;
    }
  }
  function xr(r, t, e, n = 1) {
    let _ = Number.isFinite(n) && n > 0 ? n : 1;
    switch (e) {
      case 'multiply':
        return (r * t) / _;
      case 'screen':
        return _ - ((_ - r) * (_ - t)) / _;
      case 'overlay':
        return r <= _ * 0.5 ? (2 * r * t) / _ : _ - (2 * (_ - r) * (_ - t)) / _;
      case 'darken':
        return Math.min(r, t);
      case 'lighten':
        return Math.max(r, t);
      case 'difference':
        return Math.abs(r - t);
      case 'exclusion':
        return r + t - (2 * r * t) / _;
      default:
        return t;
    }
  }
  function X(r, t, e) {
    return e <= 0
      ? r
      : e >= 1
        ? t
        : Number.isFinite(r) && Number.isFinite(t)
          ? r + (t - r) * e
          : NaN;
  }
  function H(r, t, e, n, _) {
    return n <= 0 || e >= 1
      ? t
      : !Number.isFinite(r) || !Number.isFinite(t)
        ? NaN
        : (t * e + r * n * (1 - e)) / _;
  }
  function ye(r, t, e, n, _, o, a) {
    if (_ <= 0) return t;
    if (e === 'normal') return H(r, t, n, _, o);
    if (!Number.isFinite(r) || !Number.isFinite(t)) return NaN;
    let i = xr(r, t, e, a);
    return ((1 - n) * _ * r + (1 - _) * n * t + _ * n * i) / o;
  }
  function nt(r, t, e, n, _) {
    let o = t[e] > 0,
      a = _ === 4 ? 3 : _;
    for (let i = 0; i < a; i++) r[n + i] = NaN;
    return ((t[e] = 1), _ === 4 && (r[n + 3] = 1), o ? 0 : 1);
  }
  function Mr(r) {
    return r.some(t => ee.has(t.blendMode ?? 'normal'))
      ? r.some(t => t.channels >= 3)
        ? 3
        : 1
      : r.some(t => t.channels === 2 || t.channels === 4)
        ? 4
        : r.some(t => t.channels >= 3)
          ? 3
          : 1;
  }
  function kr(r, t, e, n, _, o = 1) {
    let a = (e * r.width + t) * r.channels,
      i = r.data;
    if (r.channels === 1) {
      let c = i[a] * o;
      for (let l = 0; l < n; l++) _[l] = l === 3 ? r.typeMax || 1 : c;
    } else if (r.channels === 2) {
      let c = i[a] * o;
      for (let l = 0; l < n; l++) _[l] = l === 3 ? i[a + 1] : c;
    } else
      for (let c = 0; c < n; c++) {
        let l = i[a + Math.min(c, r.channels - 1)];
        _[c] = c === 3 ? l : l * o;
      }
  }
  function Ar(r, t, e, n, _, o, a, i, c, l, f, u, d, m) {
    let b = r.data,
      w = r.channels,
      y = u >= 1,
      h = m / (r.typeMax || m);
    if (n === 4 && w <= 2) {
      for (let p = a; p < c; p++) {
        let v = p * _ + o,
          g = v * 4,
          x = ((p - f) * r.width + (o - l)) * w;
        for (let k = o; k < i; k++, v++, g += 4, x += w) {
          let j = w === 2 ? Number(b[x + 1]) / (r.typeMax || m) : 1;
          if (!Number.isFinite(j)) {
            d += nt(t, e, v, g, 4);
            continue;
          }
          let F = Math.max(0, Math.min(1, j * u));
          if (F <= 0) continue;
          let z = Number(b[x]) * h,
            S = e[v],
            L = F + S * (1 - F);
          (S <= 0
            ? ((t[g] = t[g + 1] = t[g + 2] = z), d++)
            : ((t[g] = H(t[g], z, F, S, L)),
              (t[g + 1] = H(t[g + 1], z, F, S, L)),
              (t[g + 2] = H(t[g + 2], z, F, S, L))),
            (e[v] = L),
            (t[g + 3] = L));
        }
      }
      return d;
    }
    if (n === 4 && w >= 3) {
      for (let p = a; p < c; p++) {
        let v = p * _ + o,
          g = v * 4,
          x = ((p - f) * r.width + (o - l)) * w;
        for (let k = o; k < i; k++, v++, g += 4, x += w) {
          let j = w === 4 ? Number(b[x + 3]) / (r.typeMax || 255) : 1;
          if (!Number.isFinite(j)) {
            d += nt(t, e, v, g, 4);
            continue;
          }
          let F = Math.max(0, Math.min(1, j * u));
          if (F <= 0) continue;
          let z = e[v],
            S = F + z * (1 - F),
            L = b[x] * h,
            E = b[x + 1] * h,
            P = b[x + 2] * h;
          (z <= 0
            ? ((t[g] = L), (t[g + 1] = E), (t[g + 2] = P), d++)
            : ((t[g] = H(t[g], L, F, z, S)),
              (t[g + 1] = H(t[g + 1], E, F, z, S)),
              (t[g + 2] = H(t[g + 2], P, F, z, S))),
            (e[v] = S),
            (t[g + 3] = S));
        }
      }
      return d;
    }
    if (n === 1 && w === 1) {
      for (let p = a; p < c; p++) {
        let v = p * _ + o,
          g = (p - f) * r.width + (o - l);
        for (let x = o; x < i; x++, v++, g++) {
          let k = b[g] * h;
          e[v] ? (t[v] = X(t[v], k, u)) : ((t[v] = k), (e[v] = 1), d++);
        }
      }
      return d;
    }
    if (n === 3 && w === 1) {
      for (let p = a; p < c; p++) {
        let v = p * _ + o,
          g = v * 3,
          x = (p - f) * r.width + (o - l);
        for (let k = o; k < i; k++, v++, g += 3, x++) {
          let j = b[x] * h;
          e[v]
            ? y
              ? ((t[g] = j), (t[g + 1] = j), (t[g + 2] = j))
              : ((t[g] = X(t[g], j, u)),
                (t[g + 1] = X(t[g + 1], j, u)),
                (t[g + 2] = X(t[g + 2], j, u)))
            : ((t[g] = j), (t[g + 1] = j), (t[g + 2] = j), (e[v] = 1), d++);
        }
      }
      return d;
    }
    if (n === 3 && w === 4) {
      for (let p = a; p < c; p++) {
        let v = p * _ + o,
          g = v * 3,
          x = ((p - f) * r.width + (o - l)) * 4;
        for (let k = o; k < i; k++, v++, g += 3, x += 4) {
          let j = Number(b[x + 3]) / (r.typeMax || 255);
          if (!Number.isFinite(j)) {
            d += nt(t, e, v, g, 3);
            continue;
          }
          let F = Math.max(0, Math.min(1, j * u));
          if (F <= 0) continue;
          let z = b[x] * h,
            S = b[x + 1] * h,
            L = b[x + 2] * h;
          e[v]
            ? ((t[g] = X(t[g], z, F)),
              (t[g + 1] = X(t[g + 1], S, F)),
              (t[g + 2] = X(t[g + 2], L, F)))
            : ((t[g] = z), (t[g + 1] = S), (t[g + 2] = L), (e[v] = 1), d++);
        }
      }
      return d;
    }
    if (n === 3 && w >= 3)
      for (let p = a; p < c; p++) {
        let v = p * _ + o,
          g = v * 3,
          x = ((p - f) * r.width + (o - l)) * w;
        for (let k = o; k < i; k++, v++, g += 3, x += w) {
          let j = b[x] * h,
            F = b[x + 1] * h,
            z = b[x + 2] * h;
          e[v]
            ? y
              ? ((t[g] = j), (t[g + 1] = F), (t[g + 2] = z))
              : ((t[g] = X(t[g], j, u)),
                (t[g + 1] = X(t[g + 1], F, u)),
                (t[g + 2] = X(t[g + 2], z, u)))
            : ((t[g] = j), (t[g + 1] = F), (t[g + 2] = z), (e[v] = 1), d++);
        }
      }
    return d;
  }
  function jr(r, t, e, n, _, o, a) {
    let i = r.data,
      c = r.typeMax || a,
      l = a / c;
    for (let f = 0, u = 0; f < e.length; f++, u += 4) {
      let d = Math.max(0, Math.min(1, (Number(i[u + 3]) / c) * _));
      if (!Number.isFinite(d)) {
        o += nt(t, e, f, u, 4);
        continue;
      }
      if (d <= 0) continue;
      let m = e[f],
        b = d + m * (1 - d);
      if (m <= 0) ((t[u] = i[u] * l), (t[u + 1] = i[u + 1] * l), (t[u + 2] = i[u + 2] * l), o++);
      else
        for (let w = 0; w < 3; w++) {
          let y = Number(i[u + w]) * l,
            h = t[u + w];
          t[u + w] = ye(h, y, n, d, m, b, a);
        }
      ((e[f] = b), (t[u + 3] = b));
    }
    return o;
  }
  function re(r, t, e) {
    let n = r.rasterMask;
    if (!n) return 1;
    let _ = t - Math.round(n.offsetX ?? r.offsetX ?? 0),
      o = e - Math.round(n.offsetY ?? r.offsetY ?? 0);
    if (_ < 0 || o < 0 || _ >= n.width || o >= n.height) return n.invert ? 1 : 0;
    let a = Math.max(1, n.channels ?? 1),
      i = Number(n.data[(o * n.width + _) * a]),
      c = Number.isFinite(i) ? i / (n.typeMax || 255) : 0;
    return ((c = Math.max(0, Math.min(1, c))), n.invert ? 1 - c : c);
  }
  function ve(r, t, e) {
    let n = t - Math.round(r.offsetX ?? 0),
      _ = e - Math.round(r.offsetY ?? 0);
    if (n < 0 || _ < 0 || n >= r.width || _ >= r.height || !r.data) return 0;
    let o = (_ * r.width + n) * r.channels,
      a = re(r, t, e) * Math.max(0, Math.min(1, r.opacity ?? 1));
    if (a <= 0) return 0;
    let i =
      r.channels === 2 || r.channels === 4
        ? Number(r.data[o + r.channels - 1]) / (r.typeMax || 255)
        : 1;
    return Number.isFinite(i) ? Math.max(0, Math.min(1, i * a)) : NaN;
  }
  function Fr(r, t, e) {
    let n = new Float32Array(t * e),
      _ = Math.max(0, Math.round(r.offsetX ?? 0)),
      o = Math.max(0, Math.round(r.offsetY ?? 0)),
      a = Math.min(t, Math.round(r.offsetX ?? 0) + r.width),
      i = Math.min(e, Math.round(r.offsetY ?? 0) + r.height);
    for (let c = o; c < i; c++) for (let l = _; l < a; l++) n[c * t + l] = ve(r, l, c);
    return n;
  }
  var de = new WeakMap(),
    vt = { groupHits: 0, groupMisses: 0, clippingHits: 0, clippingMisses: 0 };
  function xe(r, t, e, n, _ = new Set()) {
    let o = r.filter(i => (i.parentId || void 0) === n),
      a = [];
    for (let i of o) {
      if (i.kind !== 'group') {
        (i.data || (i.kind === 'adjustment' && i.adjustment)) && a.push(i);
        continue;
      }
      let c = i.id || '';
      if (!c || _.has(c)) continue;
      let l = new Set(_);
      l.add(c);
      let f = xe(r, t, e, c, l),
        u = f.map(b => ke(b)),
        d = de.get(i),
        m;
      (d && d.width === t && d.height === e && Ae(d.snapshots, u)
        ? (vt.groupHits++, (m = d.surface))
        : (vt.groupMisses++,
          (m = je(f, t, e)),
          de.set(i, { snapshots: u, width: t, height: e, surface: m })),
        a.push({
          ...i,
          kind: 'raster',
          parentId: void 0,
          data: m.data,
          width: t,
          height: e,
          channels: m.channels,
          isFloat: m.isFloat,
          typeMax: m.typeMax,
          offsetX: i.offsetX ?? 0,
          offsetY: i.offsetY ?? 0,
        }));
    }
    return a;
  }
  function ne(r, t) {
    let e = r
      .filter(n => Number.isFinite(n.input) && Number.isFinite(n.output))
      .sort((n, _) => n.input - _.input)
      .filter((n, _, o) => _ === 0 || n.input !== o[_ - 1].input);
    if (!e.length) return t;
    if (t <= e[0].input) return e[0].output;
    for (let n = 1; n < e.length; n++)
      if (t <= e[n].input) {
        let _ = e[n - 1],
          o = e[n],
          a = o.input - _.input;
        if (!a) return o.output;
        let i = e[Math.max(0, n - 2)],
          c = e[Math.min(e.length - 1, n + 1)],
          l = (h, p) => (p.output - h.output) / Math.max(1e-6, p.input - h.input),
          f = l(_, o),
          u = n === 1 ? f : (l(i, _) + f) / 2,
          d = n === e.length - 1 ? f : (f + l(o, c)) / 2;
        ((!f || u * f < 0) && (u = 0), (!f || d * f < 0) && (d = 0));
        let m = (t - _.input) / a,
          b = m * m,
          w = b * m,
          y =
            (2 * w - 3 * b + 1) * _.output +
            (w - 2 * b + m) * a * u +
            (-2 * w + 3 * b) * o.output +
            (w - b) * a * d;
        return Math.max(Math.min(_.output, o.output), Math.min(Math.max(_.output, o.output), y));
      }
    return e[e.length - 1].output;
  }
  function ge(r, t, e) {
    if (!t) return r;
    if (Array.isArray(t)) return (ne(t, (r * 255) / e) * e) / 255;
    let n = (r * 255) / e,
      _ = t.shadowInput ?? 0,
      o = t.highlightInput ?? 255,
      a = Math.max(0.01, t.midtoneInput ?? 1),
      i = Math.max(0, Math.min(1, (n - _) / Math.max(1e-6, o - _))),
      c = t.shadowOutput ?? 0,
      l = t.highlightOutput ?? 255;
    return ((c + Math.pow(i, 1 / a) * (l - c)) * e) / 255;
  }
  function te(r, t, e) {
    let n = Math.max(r, t, e),
      _ = Math.min(r, t, e),
      o = n - _,
      a = 0,
      i = (n + _) / 2;
    o && (a = 60 * (n === r ? ((t - e) / o) % 6 : n === t ? (e - r) / o + 2 : (r - t) / o + 4));
    let c = o ? o / (1 - Math.abs(2 * i - 1)) : 0;
    return [(a + 360) % 360, c, i];
  }
  function zr(r, t, e) {
    let n = (1 - Math.abs(2 * e - 1)) * t,
      _ = n * (1 - Math.abs(((r / 60) % 2) - 1)),
      o = e - n / 2,
      [a, i, c] =
        r < 60
          ? [n, _, 0]
          : r < 120
            ? [_, n, 0]
            : r < 180
              ? [0, n, _]
              : r < 240
                ? [0, _, n]
                : r < 300
                  ? [_, 0, n]
                  : [n, 0, _];
    return [a + o, i + o, c + o];
  }
  function Me(r, t) {
    let e = Math.abs(((r - t + 540) % 360) - 180);
    return e <= 30 ? 1 : e >= 60 ? 0 : (60 - e) / 30;
  }
  var be = new WeakMap();
  function Rr(r, t) {
    if (r.type === 'hue/saturation') return Sr(r);
    let e = be.get(r);
    e || ((e = new Map()), be.set(r, e));
    let n = e.get(t);
    if (n) return n;
    let _;
    return (
      r.type === 'levels' || r.type === 'curves'
        ? (_ = {
            kind: 'lut',
            tables: ['red', 'green', 'blue'].map(i => {
              let c = new Float32Array(256);
              for (let l = 0; l < 256; l++) {
                let f = (l * t) / 255;
                c[l] = ge(ge(f, r.rgb, t), r[i], t);
              }
              return c;
            }),
          })
        : (_ = { kind: 'direct', value: r }),
      e.set(t, _),
      _
    );
  }
  function he(r, t) {
    if (!r) return null;
    let e = ['a', 'b', 'c', 'd'].every(i => Number.isFinite(r[i])),
      n = 0,
      _ = 0,
      o = 0,
      a = 0;
    if (e) {
      for (n = r.a, _ = r.b, o = r.c, a = r.d; _ < n;) _ += 360;
      for (; o < _;) o += 360;
      for (; a < o;) a += 360;
    }
    return {
      hue: r.hue || 0,
      saturationStep: (r.saturation || 0) / 100,
      lightnessStep: (r.lightness || 0) / 100,
      center: t,
      configured: e,
      a: n,
      b: _,
      c: o,
      d: a,
    };
  }
  function Sr(r) {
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
    for (let [_, o] of e) {
      let a = he(r[_], o);
      a && n.push(a);
    }
    return { kind: 'hue', colorize: t, master: he(r.master, 0), bands: n };
  }
  function Lr(r, t) {
    if (!t.configured) return Me(r, t.center);
    let e = t.a,
      n = t.b,
      _ = t.c,
      o = t.d,
      a = 0;
    for (let i = r - 360; i <= r + 720; i += 360)
      i < e ||
        i > o ||
        (a = Math.max(
          a,
          i < n ? (i - e) / Math.max(1e-6, n - e) : i <= _ ? 1 : (o - i) / Math.max(1e-6, o - _)
        ));
    return Math.max(0, Math.min(1, a));
  }
  function Cr(r, t, e) {
    let n = Math.max(0, Math.min(255, (t * 255) / e)),
      _ = Math.floor(n),
      o = Math.min(255, _ + 1),
      a = n - _;
    return r[_] + (r[o] - r[_]) * a;
  }
  function Y(r) {
    return Math.max(0, Math.min(1, r));
  }
  function Nr(r, t, e = !1) {
    let n = [
        { position: 0, color: { r: 0, g: 0, b: 0 } },
        { position: 1, color: { r: 255, g: 255, b: 255 } },
      ],
      _ = (r?.length ? r : n)
        .map(i => ({ ...i, position: Y(i.position) }))
        .sort((i, c) => i.position - c.position),
      o = e ? 1 - t : t;
    if (o <= _[0].position) {
      let i = _[0].color;
      return [i.r / 255, i.g / 255, i.b / 255];
    }
    for (let i = 1; i < _.length; i++)
      if (o <= _[i].position) {
        let c = _[i - 1],
          l = _[i],
          f = (o - c.position) / Math.max(1e-6, l.position - c.position);
        return [
          c.color.r + (l.color.r - c.color.r) * f,
          c.color.g + (l.color.g - c.color.g) * f,
          c.color.b + (l.color.b - c.color.b) * f,
        ].map(u => u / 255);
      }
    let a = _[_.length - 1].color;
    return [a.r / 255, a.g / 255, a.b / 255];
  }
  function Ir(r, t, e, n) {
    let _ = t,
      o = e,
      a = n,
      i = () => 0.2126 * _ + 0.7152 * o + 0.0722 * a;
    if (r.type === 'brightness/contrast') {
      let c = (r.brightness || 0) / 100,
        l = Math.max(-0.99, Math.min(0.99, (r.contrast || 0) / 100)),
        f = (1 + l) / (1 - l);
      ((_ = (_ - 0.5) * f + 0.5 + c), (o = (o - 0.5) * f + 0.5 + c), (a = (a - 0.5) * f + 0.5 + c));
    } else if (r.type === 'exposure') {
      let c = Math.pow(2, r.exposure || 0),
        l = r.offset || 0,
        f = Math.max(0.01, r.gamma ?? 1);
      ((_ = Math.pow(Math.max(0, _ * c + l), 1 / f)),
        (o = Math.pow(Math.max(0, o * c + l), 1 / f)),
        (a = Math.pow(Math.max(0, a * c + l), 1 / f)));
    } else if (r.type === 'invert') ((_ = 1 - _), (o = 1 - o), (a = 1 - a));
    else if (r.type === 'channel mixer') {
      let c = (l, f) => {
        let u = l || f;
        return (
          (_ * (u.red ?? 0)) / 100 +
          (o * (u.green ?? 0)) / 100 +
          (a * (u.blue ?? 0)) / 100 +
          (u.constant ?? 0) / 100
        );
      };
      r.monochrome
        ? (_ = o = a = c(r.gray, { red: 40, green: 40, blue: 20 }))
        : ([_, o, a] = [
            c(r.red, { red: 100 }),
            c(r.green, { green: 100 }),
            c(r.blue, { blue: 100 }),
          ]);
    } else if (r.type === 'color balance') {
      let c = te(_, o, a)[2],
        l = i(),
        f = [
          { value: r.shadows, weight: Y((0.5 - l) * 2) },
          { value: r.midtones, weight: 1 - Math.abs(l - 0.5) * 2 },
          { value: r.highlights, weight: Y((l - 0.5) * 2) },
        ];
      for (let { value: u, weight: d } of f)
        u &&
          d > 0 &&
          ((_ += ((u.cyanRed || 0) / 100) * d),
          (o += ((u.magentaGreen || 0) / 100) * d),
          (a += ((u.yellowBlue || 0) / 100) * d));
      if (r.preserveLuminosity) {
        let [u, d] = te(Y(_), Y(o), Y(a));
        [_, o, a] = zr(u, d, c);
      }
    } else if (r.type === 'black & white') {
      let [c, l] = te(_, o, a),
        f = [0, 60, 120, 180, 240, 300],
        u = [
          r.reds ?? 40,
          r.yellows ?? 60,
          r.greens ?? 40,
          r.cyans ?? 60,
          r.blues ?? 20,
          r.magentas ?? 80,
        ],
        d = 0,
        m = 0;
      for (let w = 0; w < f.length; w++) {
        let y = Me(c, f[w]);
        ((d += u[w] * y), (m += y));
      }
      _ = o = a = i() + (((m ? d / m : 50) - 50) / 100) * l * 0.5;
    } else if (r.type === 'threshold') _ = o = a = i() * 255 >= (r.level ?? 128) ? 1 : 0;
    else if (r.type === 'posterize') {
      let c = Math.max(2, Math.min(255, Math.round(r.levels ?? 4))),
        l = f => Math.round(f * (c - 1)) / (c - 1);
      ((_ = l(_)), (o = l(o)), (a = l(a)));
    } else r.type === 'gradient map' && ([_, o, a] = Nr(r.stops, Y(i()), r.reverse));
    return [Y(_), Y(o), Y(a)];
  }
  function Or(r, t, e, n, _, o) {
    let a = e === 4 ? 3 : e;
    if (n.kind === 'lut') {
      for (let i = 0; i < a; i++) {
        let c = r[t + i],
          l = Cr(n.tables[Math.min(i, 2)], c, _);
        r[t + i] = c + (l - c) * o;
      }
      return;
    }
    if (n.kind === 'direct') {
      if (a >= 3) {
        let i = r[t],
          c = r[t + 1],
          l = r[t + 2],
          f = Ir(n.value, i / _, c / _, l / _);
        ((r[t] = i + (f[0] * _ - i) * o),
          (r[t + 1] = c + (f[1] * _ - c) * o),
          (r[t + 2] = l + (f[2] * _ - l) * o));
      }
      return;
    }
    if (a >= 3) {
      let i = r[t],
        c = r[t + 1],
        l = r[t + 2],
        f = i / _,
        u = c / _,
        d = l / _,
        m = Math.max(f, u, d),
        b = Math.min(f, u, d),
        w = m - b,
        y = 0,
        h = (m + b) / 2;
      w && (y = 60 * (m === f ? ((u - d) / w) % 6 : m === u ? (d - f) / w + 2 : (f - u) / w + 4));
      let p = w ? w / (1 - Math.abs(2 * h - 1)) : 0;
      if (((y = (y + 360) % 360), n.colorize)) {
        ((y = n.colorize.hue), (p = n.colorize.saturation));
        let E = n.colorize.delta;
        h = E < 0 ? h * (1 + E) : h + (1 - h) * E;
      } else {
        let E = y,
          P = n.master;
        P &&
          ((y = (y + P.hue * 1 + 360) % 360),
          (p = Math.max(0, Math.min(1, p + P.saturationStep * 1))),
          (h = Math.max(0, Math.min(1, h + P.lightnessStep * 1))));
        let V = n.bands;
        for (let T = 0; T < V.length; T++) {
          let W = V[T],
            C = Lr(E, W);
          C <= 0 ||
            ((y = (y + W.hue * C + 360) % 360),
            (p = Math.max(0, Math.min(1, p + W.saturationStep * C))),
            (h = Math.max(0, Math.min(1, h + W.lightnessStep * C))));
        }
      }
      let v = (1 - Math.abs(2 * h - 1)) * p,
        g = v * (1 - Math.abs(((y / 60) % 2) - 1)),
        x = h - v / 2,
        k,
        j,
        F;
      y < 60
        ? ((k = v), (j = g), (F = 0))
        : y < 120
          ? ((k = g), (j = v), (F = 0))
          : y < 180
            ? ((k = 0), (j = v), (F = g))
            : y < 240
              ? ((k = 0), (j = g), (F = v))
              : y < 300
                ? ((k = g), (j = 0), (F = v))
                : ((k = v), (j = 0), (F = g));
      let z = (k + x) * _,
        S = (j + x) * _,
        L = (F + x) * _;
      ((r[t] = i + (z - i) * o), (r[t + 1] = c + (S - c) * o), (r[t + 2] = l + (L - l) * o));
    }
  }
  var we = new WeakMap();
  function ke(r, t = !1) {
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
  function Ae(r, t) {
    if (r.length !== t.length) return !1;
    for (let e = 0; e < r.length; e++) {
      let n = r[e],
        _ = t[e];
      if (
        n.id !== _.id ||
        n.data !== _.data ||
        n.adjustment !== _.adjustment ||
        n.visible !== _.visible ||
        n.opacity !== _.opacity ||
        n.blendMode !== _.blendMode ||
        n.offsetX !== _.offsetX ||
        n.offsetY !== _.offsetY ||
        n.clipped !== _.clipped ||
        n.width !== _.width ||
        n.height !== _.height ||
        n.channels !== _.channels ||
        n.isFloat !== _.isFloat ||
        n.typeMax !== _.typeMax ||
        n.maskCondition !== _.maskCondition ||
        n.mask !== _.mask ||
        n.maskData !== _.maskData
      )
        return !1;
    }
    return !0;
  }
  function Tr(r, t, e) {
    let n = [];
    for (let _ = 0; _ < r.length;) {
      let o = r[_];
      if (o.clipped || !o.data) {
        (n.push(o), _++);
        continue;
      }
      let a = _ + 1;
      for (; a < r.length && r[a].clipped;) a++;
      if (a === _ + 1) {
        (n.push(o), _++);
        continue;
      }
      let i = r.slice(_, a),
        c = i.map((u, d) => ke(u, d === 0)),
        l = we.get(o),
        f;
      if (l && l.width === t && l.height === e && Ae(l.snapshots, c))
        (vt.clippingHits++, (f = l.surface));
      else {
        vt.clippingMisses++;
        let u = { ...o, visible: !0, opacity: 1, blendMode: 'normal', clipped: !1 };
        ((f = Fe([u, ...i.slice(1)], t, e)),
          we.set(o, { snapshots: c, width: t, height: e, surface: f }));
      }
      (n.push({
        ...o,
        data: f.data,
        width: t,
        height: e,
        channels: f.channels,
        isFloat: f.isFloat,
        typeMax: f.typeMax,
        offsetX: 0,
        offsetY: 0,
        rasterMask: void 0,
        clipped: !1,
      }),
        (_ = a));
    }
    return n;
  }
  function je(r, t, e) {
    return Fe(Tr(r, t, e), t, e);
  }
  function Fe(r, t, e) {
    let n = r.filter(
        h =>
          h &&
          h.visible !== !1 &&
          (h.opacity ?? 1) > 0 &&
          (h.data || (h.kind === 'adjustment' && h.adjustment))
      ),
      _ = n.length ? Mr(n) : 1,
      o = n.find(h => h.data)?.typeMax ?? 1,
      a = t * e,
      i = new Float32Array(a * _);
    _ !== 4 && i.fill(NaN);
    let c = new Float32Array(a),
      l = new Float32Array(_),
      f = 0,
      u = null;
    for (let h = 0; h < n.length; h++) {
      let p = n[h],
        v = Math.round(p.offsetX ?? 0),
        g = Math.round(p.offsetY ?? 0),
        x = Math.max(0, Math.min(1, p.opacity ?? 1)),
        k = wr.has(p.blendMode ?? 'normal') ? (p.blendMode ?? 'normal') : 'normal',
        j = ee.has(k),
        F = mr.has(k),
        z = k === 'mask',
        S = Math.max(0, v),
        L = Math.max(0, g),
        E = Math.min(t, v + p.width),
        P = Math.min(e, g + p.height),
        V = p.clipped ? u : null;
      if (!(p.clipped && !V)) {
        if (p.kind === 'adjustment' && p.adjustment) {
          let T = o,
            W = Rr(p.adjustment, T);
          for (let C = 0; C < e; C++)
            for (let Q = 0; Q < t; Q++) {
              let U = C * t + Q;
              if (!c[U]) continue;
              let $ = V ? (V[U] > 0 ? 1 : 0) : 1,
                wt = x * re(p, Q, C) * $;
              wt > 0 && Or(i, U * _, _, W, T, wt);
            }
          continue;
        }
        if (k === 'normal' && !p.rasterMask && !p.clipped)
          f = Ar(p, i, c, _, t, S, L, E, P, v, g, x, f, o);
        else if (
          F &&
          _ === 4 &&
          p.channels === 4 &&
          !p.rasterMask &&
          !p.clipped &&
          v === 0 &&
          g === 0 &&
          p.width === t &&
          p.height === e
        )
          f = jr(p, i, c, k, x, f, o);
        else
          for (let T = L; T < P; T++) {
            let W = T - g;
            for (let C = S; C < E; C++) {
              let Q = C - v,
                U = T * t + C,
                $ = U * _,
                wt = !j && !z ? o / (p.typeMax || o) : 1;
              if ((kr(p, Q, W, _, l, wt), z)) {
                let B = p.channels >= 3 ? 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] : l[0];
                if (c[U] && !yr(B, p.maskCondition)) {
                  for (let N = 0; N < _; N++) i[$ + N] = _ === 4 ? 0 : NaN;
                  ((c[U] = 0), f--);
                }
                continue;
              }
              let br = re(p, C, T),
                mt = V ? V[U] : 1;
              if (j) {
                let B = x * br * mt;
                if (B <= 0) continue;
                if (!c[U]) {
                  for (let N = 0; N < _; N++) i[$ + N] = l[N];
                  ((c[U] = 1), f++);
                  continue;
                }
                for (let N = 0; N < _; N++) {
                  let Z = i[$ + N],
                    Zt = vr(Z, l[N], k);
                  i[$ + N] =
                    B >= 1
                      ? Zt
                      : Number.isFinite(Zt) && Number.isFinite(Z)
                        ? Z + (Zt - Z) * B
                        : NaN;
                }
                continue;
              }
              if (!F) continue;
              let Kt = ve(p, C, T);
              if (Kt <= 0 || mt <= 0) continue;
              if (!Number.isFinite(Kt) || !Number.isFinite(mt)) {
                f += nt(i, c, U, $, _);
                continue;
              }
              let yt = Kt * mt;
              if (yt <= 0) continue;
              let Jt = c[U],
                Qt = yt + Jt * (1 - yt),
                hr = _ === 4 ? 3 : _;
              for (let B = 0; B < hr; B++) {
                let N = l[B],
                  Z = i[$ + B];
                i[$ + B] = ye(Z, N, k, yt, Jt, Qt, o);
              }
              (Jt || f++, (c[U] = Qt), _ === 4 && (i[$ + 3] = Qt));
            }
          }
        p.clipped || (u = n[h + 1]?.clipped ? Fr(p, t, e) : null);
      }
    }
    let d = n.some(h => h.isFloat) || n.some(h => ee.has(h.blendMode ?? 'normal')),
      m = o;
    if (_ === 4) for (let h = 0; h < a; h++) i[h * 4 + 3] *= m;
    let b = 1 / 0,
      w = -1 / 0,
      y = _ === 4 ? 3 : _;
    for (let h = 0; h < a; h++)
      if (c[h])
        for (let p = 0; p < y; p++) {
          let v = i[h * _ + p];
          Number.isFinite(v) && ((b = Math.min(b, v)), (w = Math.max(w, v)));
        }
    return (
      b === 1 / 0 && ((b = 0), (w = 0)),
      {
        data: i,
        width: t,
        height: e,
        channels: _,
        isFloat: d,
        typeMax: m,
        stats: { min: b, max: w },
        coveredCount: f,
      }
    );
  }
  function xt(r, t, e) {
    return je(xe(r, t, e), t, e);
  }
  function ze(r, t, e, n) {
    let _ = Math.max(0, Math.min(t, Math.floor(n.x))),
      o = Math.max(0, Math.min(e, Math.floor(n.y))),
      a = Math.max(0, Math.min(t - _, Math.ceil(n.width))),
      i = Math.max(0, Math.min(e - o, Math.ceil(n.height)));
    if (!a || !i) return xt([], Math.max(1, a), Math.max(1, i));
    let c = new Map(r.filter(u => u.kind === 'group' && u.id).map(u => [u.id, u])),
      l = u => {
        let d = u.parentId,
          m = 0,
          b = 0,
          w = new Set();
        for (; d && !w.has(d);) {
          w.add(d);
          let y = c.get(d);
          if (!y) break;
          ((m += y.offsetX || 0), (b += y.offsetY || 0), (d = y.parentId));
        }
        return { x: m, y: b };
      },
      f = r.map(u => {
        let d = l(u),
          m = u.kind === 'group' ? 0 : (u.offsetX || 0) + d.x - _,
          b = u.kind === 'group' ? 0 : (u.offsetY || 0) + d.y - o;
        return {
          ...u,
          offsetX: m,
          offsetY: b,
          rasterMask: u.rasterMask
            ? {
                ...u.rasterMask,
                offsetX: (u.rasterMask.offsetX ?? u.offsetX ?? 0) + d.x - _,
                offsetY: (u.rasterMask.offsetY ?? u.offsetY ?? 0) + d.y - o,
              }
            : void 0,
        };
      });
    return xt(f, a, i);
  }
  var Vr = {},
    rt = class r {
      static __wrap(t) {
        let e = Object.create(r.prototype);
        return ((e.__wbg_ptr = t), Re.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Re.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        s.__wbg_decodedarray_free(t, 0);
      }
      get bits_per_sample() {
        return s.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
      }
      get can_reuse_source() {
        return s.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
      }
      get channels() {
        return s.decodedarray_channels(this.__wbg_ptr) >>> 0;
      }
      copy_data_as_f32_into(t) {
        let e = s.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
        if (e[1]) throw M(e[0]);
      }
      copy_data_as_u16_into(t) {
        let e = s.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
        if (e[1]) throw M(e[0]);
      }
      copy_data_as_u8_into(t) {
        let e = s.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
        if (e[1]) throw M(e[0]);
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
      get height() {
        return s.decodedarray_height(this.__wbg_ptr) >>> 0;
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
      get non_finite_count() {
        return s.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      get sample_format() {
        return s.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
      }
      get sample_kind() {
        return s.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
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
      take_data_as_f32() {
        let t = s.decodedarray_take_data_as_f32(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = O(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_data_as_u16() {
        let t = s.decodedarray_take_data_as_u16(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = ie(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 2, 2), e);
      }
      take_data_as_u8() {
        let t = s.decodedarray_take_data_as_u8(this.__wbg_ptr);
        if (t[3]) throw M(t[2]);
        var e = I(t[0], t[1]).slice();
        return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get type_max() {
        return s.decodedarray_type_max(this.__wbg_ptr);
      }
      get type_min() {
        return s.decodedarray_type_min(this.__wbg_ptr);
      }
      get valid_count() {
        return s.decodedarray_valid_count(this.__wbg_ptr);
      }
      get width() {
        return s.decodedarray_width(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
  var kt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Se.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Se.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_demosaicresult_free(t, 0);
    }
    get channels() {
      return s.demosaicresult_channels(this.__wbg_ptr) >>> 0;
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
    take_data() {
      let t = s.demosaicresult_take_data(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get width() {
      return s.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (kt.prototype[Symbol.dispose] = kt.prototype.free);
  var At = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Le.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Le.unregister(this), t);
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
    get channel_names_csv() {
      let t, e;
      try {
        let n = s.exrresult_channel_names_csv(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
      } finally {
        s.__wbindgen_free(t, e, 1);
      }
    }
    get channels() {
      return s.exrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return s.exrresult_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return s.exrresult_data_min(this.__wbg_ptr);
    }
    get data_type() {
      return s.exrresult_data_type(this.__wbg_ptr) >>> 0;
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
    get format() {
      return s.exrresult_format(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return s.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get memory() {
      return s.exrresult_memory(this.__wbg_ptr);
    }
    pack_pixels(t, e) {
      let n = s.exrresult_pack_pixels(this.__wbg_ptr, t, e);
      if (n[2]) throw M(n[1]);
      return n[0] >>> 0;
    }
    get planar() {
      return s.exrresult_planar(this.__wbg_ptr) !== 0;
    }
    take_data_as_f32() {
      let t = s.exrresult_take_data_as_f32(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get timing_pack_ms() {
      return s.exrresult_timing_pack_ms(this.__wbg_ptr);
    }
    get timing_read_ms() {
      return s.exrresult_timing_read_ms(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return s.exrresult_timing_total_ms(this.__wbg_ptr);
    }
    get width() {
      return s.exrresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (At.prototype[Symbol.dispose] = At.prototype.free);
  var jt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ce.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ce.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_exrzipplanjs_free(t, 0);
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
      var e = ft(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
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
    get channel_names() {
      let t = s.exrzipplanjs_channel_names(this.__wbg_ptr);
      var e = nr(t[0], t[1]);
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get counts() {
      let t = s.exrzipplanjs_counts(this.__wbg_ptr);
      var e = ft(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get data_y() {
      return s.exrzipplanjs_data_y(this.__wbg_ptr);
    }
    get displayed_names() {
      let t = s.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var e = nr(t[0], t[1]);
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get height() {
      return s.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = s.exrzipplanjs_offsets(this.__wbg_ptr);
      var e = ft(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get selection() {
      let t = s.exrzipplanjs_selection(this.__wbg_ptr);
      var e = bt(t[0], t[1]).slice();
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
    get y_coordinates() {
      let t = s.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var e = bt(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
  Symbol.dispose && (jt.prototype[Symbol.dispose] = jt.prototype.free);
  var Ft = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ne.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ne.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_f32rangeresult_free(t, 0);
    }
    copy_data_into(t) {
      let e = s.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
      if (e[2]) throw M(e[1]);
      return e[0] >>> 0;
    }
    get max() {
      return s.f32rangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return s.f32rangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = s.f32rangeresult_take_data(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
  Symbol.dispose && (Ft.prototype[Symbol.dispose] = Ft.prototype.free);
  var zt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ie.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ie.unregister(this), t);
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
    get channels() {
      return s.hdrresult_channels(this.__wbg_ptr) >>> 0;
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
  };
  Symbol.dispose && (zt.prototype[Symbol.dispose] = zt.prototype.free);
  var Rt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Oe.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Oe.unregister(this), t);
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
    get exposure() {
      return s.hdrscanlineplanjs_exposure(this.__wbg_ptr);
    }
    get gamma() {
      return s.hdrscanlineplanjs_gamma(this.__wbg_ptr);
    }
    get height() {
      return s.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = s.hdrscanlineplanjs_offsets(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get width() {
      return s.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Rt.prototype[Symbol.dispose] = Rt.prototype.free);
  var St = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Te.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Te.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_histogramresult_free(t, 0);
    }
    get counts() {
      let t = s.histogramresult_counts(this.__wbg_ptr);
      var e = bt(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get max() {
      return s.histogramresult_max(this.__wbg_ptr);
    }
    get min() {
      return s.histogramresult_min(this.__wbg_ptr);
    }
    get non_finite_count() {
      return s.histogramresult_non_finite_count(this.__wbg_ptr) >>> 0;
    }
    get total() {
      return s.histogramresult_total(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (St.prototype[Symbol.dispose] = St.prototype.free);
  var Lt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ue.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ue.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_imagestats_free(t, 0);
    }
    get max() {
      return s.imagestats_max(this.__wbg_ptr);
    }
    get mean() {
      return s.imagestats_mean(this.__wbg_ptr);
    }
    get min() {
      return s.imagestats_min(this.__wbg_ptr);
    }
    get non_finite_count() {
      return s.imagestats_non_finite_count(this.__wbg_ptr);
    }
    get std() {
      return s.imagestats_std(this.__wbg_ptr);
    }
    get total_count() {
      return s.imagestats_total_count(this.__wbg_ptr);
    }
    get valid_count() {
      return s.imagestats_valid_count(this.__wbg_ptr);
    }
  };
  Symbol.dispose && (Lt.prototype[Symbol.dispose] = Lt.prototype.free);
  var Ct = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), De.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), De.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_jpegresult_free(t, 0);
    }
    get channels() {
      return s.jpegresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return s.jpegresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u8() {
      let t = s.jpegresult_take_data_as_u8(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return s.jpegresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Ct.prototype[Symbol.dispose] = Ct.prototype.free);
  var Nt = class r {
    static __wrap(t) {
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
    get count() {
      return s.labelresult_count(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return s.labelresult_height(this.__wbg_ptr) >>> 0;
    }
    take_labels_as_i32() {
      let t = s.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw M(t[2]);
      var e = bt(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get width() {
      return s.labelresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Nt.prototype[Symbol.dispose] = Nt.prototype.free);
  var It = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Be.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Be.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_lowbitpngjs_free(t, 0);
    }
    get bit_depth() {
      return s.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
    }
    get color_type() {
      return s.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return s.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return s.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = s.lowbitpngjs_take_data(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    set bit_depth(t) {
      s.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
    }
    set color_type(t) {
      s.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
    }
    set height(t) {
      s.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
    }
    set width(t) {
      s.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
    }
  };
  Symbol.dispose && (It.prototype[Symbol.dispose] = It.prototype.free);
  var Ot = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Pe.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_niftidataset_free(t, 0);
    }
    decode(t) {
      let e = ae(t, s.__wbindgen_malloc, s.__wbindgen_realloc),
        n = A,
        _ = s.niftidataset_decode(this.__wbg_ptr, e, n);
      if (_[2]) throw M(_[1]);
      return rt.__wrap(_[0]);
    }
    constructor(t) {
      let e = q(t, s.__wbindgen_malloc),
        n = A,
        _ = s.niftidataset_new(e, n);
      if (_[2]) throw M(_[1]);
      return ((this.__wbg_ptr = _[0]), Pe.register(this, this.__wbg_ptr, this), this);
    }
  };
  Symbol.dispose && (Ot.prototype[Symbol.dispose] = Ot.prototype.free);
  var Tt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $e.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_numpydataset_free(t, 0);
    }
    decode(t) {
      let e = ae(t, s.__wbindgen_malloc, s.__wbindgen_realloc),
        n = A,
        _ = s.numpydataset_decode(this.__wbg_ptr, e, n);
      if (_[2]) throw M(_[1]);
      return rt.__wrap(_[0]);
    }
    constructor(t) {
      let e = q(t, s.__wbindgen_malloc),
        n = A,
        _ = s.numpydataset_new(e, n);
      if (_[2]) throw M(_[1]);
      return ((this.__wbg_ptr = _[0]), $e.register(this, this.__wbg_ptr, this), this);
    }
  };
  Symbol.dispose && (Tt.prototype[Symbol.dispose] = Tt.prototype.free);
  var Ut = class r {
    static __wrap(t) {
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
    get bit_depth() {
      return s.pngresult_bit_depth(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return s.pngresult_channels(this.__wbg_ptr) >>> 0;
    }
    get color_type() {
      return s.pngresult_color_type(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return s.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u16() {
      let t = s.pngresult_take_data_as_u16(this.__wbg_ptr);
      var e = ie(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get timing_convert_ms() {
      return s.pngresult_timing_convert_ms(this.__wbg_ptr);
    }
    get timing_decode_ms() {
      return s.pngresult_timing_decode_ms(this.__wbg_ptr);
    }
    get timing_read_info_ms() {
      return s.pngresult_timing_read_info_ms(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return s.pngresult_timing_total_ms(this.__wbg_ptr);
    }
    get width() {
      return s.pngresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Ut.prototype[Symbol.dispose] = Ut.prototype.free);
  var Dt = class r {
    static __wrap(t) {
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
    get height() {
      return s.pngrgba8js_height(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = s.pngrgba8js_take_data(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return s.pngrgba8js_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Dt.prototype[Symbol.dispose] = Dt.prototype.free);
  var Et = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ge.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ge.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get compression() {
      return s.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get global_alpha() {
      return s.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
    }
    get grayscale() {
      return s.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
    get height() {
      return s.psdcompositeplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get row_counts() {
      let t = s.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var e = ft(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get row_offsets() {
      let t = s.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get targets() {
      let t = s.psdcompositeplanjs_targets(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return s.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Et.prototype[Symbol.dispose] = Et.prototype.free);
  var Bt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), qe.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), qe.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_rawrangeresult_free(t, 0);
    }
    copy_data_into(t) {
      let e = s.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
      if (e[2]) throw M(e[1]);
      return e[0] >>> 0;
    }
    get has_range() {
      return s.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
    }
    get max() {
      return s.rawrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return s.rawrangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = s.rawrangeresult_take_data(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    take_planes() {
      let t = s.rawrangeresult_take_planes(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
  Symbol.dispose && (Bt.prototype[Symbol.dispose] = Bt.prototype.free);
  var G = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ve.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_rgbalayercompositor_free(t, 0);
    }
    add_arithmetic_f32_surface(t, e, n, _) {
      let o = +e,
        a = +n,
        i = +_,
        c = D(t, s.__wbindgen_malloc),
        l = A,
        f = s.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, c, l, o, a, i);
      if (f[1]) throw M(f[0]);
    }
    add_channels_f32(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = D(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_channels_f64(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = Er(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_channels_i16(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = tt(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_channels_i32(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = oe(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_channels_i8(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = q(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_channels_u16(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = tt(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_channels_u32(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = oe(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_channels_u8(t, e, n, _, o, a, i, c, l) {
      let f = +e,
        u = +n,
        d = +_,
        m = +o,
        b = +a,
        w = +i,
        y = +c,
        h = +l,
        p = q(t, s.__wbindgen_malloc),
        v = A,
        g = s.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, p, v, f, u, d, m, b, w, y, h);
      if (g[1]) throw M(g[0]);
    }
    add_f32(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = D(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_add_f32(this.__wbg_ptr, y, h, l, f, u, d, m, b, w);
      if (p[1]) throw M(p[0]);
    }
    add_u16(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = tt(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_add_u16(this.__wbg_ptr, y, h, l, f, u, d, m, b, w);
      if (p[1]) throw M(p[0]);
    }
    add_u8(t, e, n, _, o, a, i) {
      let c = +e,
        l = +n,
        f = +_,
        u = +o,
        d = +a,
        m = +i,
        b = q(t, s.__wbindgen_malloc),
        w = A,
        y = s.rgbalayercompositor_add_u8(this.__wbg_ptr, b, w, c, l, f, u, d, m);
      if (y[1]) throw M(y[0]);
    }
    apply_brightness_mask_f32_surface(t, e, n, _) {
      let o = +e,
        a = +n,
        i = +_,
        c = D(t, s.__wbindgen_malloc),
        l = A,
        f = s.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, c, l, o, a, i);
      if (f[1]) throw M(f[0]);
    }
    begin_isolated_f32(t, e, n, _, o, a) {
      let i = +e,
        c = +n,
        l = +_,
        f = +o,
        u = +a,
        d = D(t, s.__wbindgen_malloc),
        m = A,
        b = s.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, d, m, i, c, l, f, u);
      if (b[1]) throw M(b[0]);
    }
    begin_isolated_u16(t, e, n, _, o, a) {
      let i = +e,
        c = +n,
        l = +_,
        f = +o,
        u = +a,
        d = tt(t, s.__wbindgen_malloc),
        m = A,
        b = s.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, d, m, i, c, l, f, u);
      if (b[1]) throw M(b[0]);
    }
    begin_isolated_u8(t, e, n, _, o) {
      let a = +e,
        i = +n,
        c = +_,
        l = +o,
        f = q(t, s.__wbindgen_malloc),
        u = A,
        d = s.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, f, u, a, i, c, l);
      if (d[1]) throw M(d[0]);
    }
    get covered_count() {
      return s.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    finish_isolated(t, e) {
      let n = s.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
      if (n[1]) throw M(n[0]);
    }
    isolated_add_arithmetic_f32_surface(t, e, n, _) {
      let o = +e,
        a = +n,
        i = +_,
        c = D(t, s.__wbindgen_malloc),
        l = A,
        f = s.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          c,
          l,
          o,
          a,
          i
        );
      if (f[1]) throw M(f[0]);
    }
    isolated_add_f32_surface(t, e, n, _) {
      let o = +e,
        a = +n,
        i = +_,
        c = D(t, s.__wbindgen_malloc),
        l = A,
        f = s.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, c, l, o, a, i);
      if (f[1]) throw M(f[0]);
    }
    isolated_apply_alpha_mask_f32(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = D(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          y,
          h,
          l,
          f,
          u,
          d,
          m,
          b,
          w
        );
      if (p[1]) throw M(p[0]);
    }
    isolated_apply_alpha_mask_u16(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = tt(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          y,
          h,
          l,
          f,
          u,
          d,
          m,
          b,
          w
        );
      if (p[1]) throw M(p[0]);
    }
    isolated_apply_alpha_mask_u8(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = q(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          y,
          h,
          l,
          f,
          u,
          d,
          m,
          b,
          w
        );
      if (p[1]) throw M(p[0]);
    }
    isolated_apply_direct(t, e, n) {
      let _ = +t,
        o = +n,
        a = D(e, s.__wbindgen_malloc),
        i = A,
        c = s.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, _, a, i, o);
      if (c[1]) throw M(c[0]);
    }
    isolated_apply_hue(t, e, n, _, o) {
      let a = s.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, n, _, o);
      if (a[1]) throw M(a[0]);
    }
    isolated_apply_lut(t, e) {
      let n = +e,
        _ = D(t, s.__wbindgen_malloc),
        o = A,
        a = s.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, _, o, n);
      if (a[1]) throw M(a[0]);
    }
    isolated_apply_selective_hue(t, e) {
      let n = +e,
        _ = D(t, s.__wbindgen_malloc),
        o = A,
        a = s.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, _, o, n);
      if (a[1]) throw M(a[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = s.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw M(t[0]);
    }
    isolated_finish_masked_adjustment_f32(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = D(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          y,
          h,
          l,
          f,
          u,
          d,
          m,
          b,
          w
        );
      if (p[1]) throw M(p[0]);
    }
    isolated_finish_masked_adjustment_u16(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = tt(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          y,
          h,
          l,
          f,
          u,
          d,
          m,
          b,
          w
        );
      if (p[1]) throw M(p[0]);
    }
    isolated_finish_masked_adjustment_u8(t, e, n, _, o, a, i, c) {
      let l = +e,
        f = +n,
        u = +_,
        d = +o,
        m = +a,
        b = +i,
        w = +c,
        y = q(t, s.__wbindgen_malloc),
        h = A,
        p = s.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          y,
          h,
          l,
          f,
          u,
          d,
          m,
          b,
          w
        );
      if (p[1]) throw M(p[0]);
    }
    get max_value() {
      return s.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return s.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    constructor(t, e, n) {
      let _ = s.rgbalayercompositor_new(t, e, n);
      if (_[2]) throw M(_[1]);
      return ((this.__wbg_ptr = _[0]), Ve.register(this, this.__wbg_ptr, this), this);
    }
    take_data() {
      let t = s.rgbalayercompositor_take_data(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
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
  };
  Symbol.dispose && (G.prototype[Symbol.dispose] = G.prototype.free);
  var Pt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), We.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), We.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_stabilitycurveresult_free(t, 0);
    }
    get area_fractions() {
      let t = s.stabilitycurveresult_area_fractions(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get bins() {
      let t = s.stabilitycurveresult_bins(this.__wbg_ptr);
      var e = bt(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get object_counts() {
      let t = s.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var e = ft(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get plateau_width() {
      return s.stabilitycurveresult_plateau_width(this.__wbg_ptr);
    }
    get suggested_bin() {
      return s.stabilitycurveresult_suggested_bin(this.__wbg_ptr);
    }
    get values() {
      let t = s.stabilitycurveresult_values(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
  Symbol.dispose && (Pt.prototype[Symbol.dispose] = Pt.prototype.free);
  var $t = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), He.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), He.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_tgaresult_free(t, 0);
    }
    get has_alpha() {
      return s.tgaresult_has_alpha(this.__wbg_ptr) !== 0;
    }
    get height() {
      return s.tgaresult_height(this.__wbg_ptr) >>> 0;
    }
    get is_grey() {
      return s.tgaresult_is_grey(this.__wbg_ptr) !== 0;
    }
    get pixel_depth() {
      return s.tgaresult_pixel_depth(this.__wbg_ptr) >>> 0;
    }
    get run_length() {
      return s.tgaresult_run_length(this.__wbg_ptr) !== 0;
    }
    take_rgba() {
      let t = s.tgaresult_take_rgba(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return s.tgaresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && ($t.prototype[Symbol.dispose] = $t.prototype.free);
  var Xt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Ke.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ke.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_tifffloatstripplanjs_free(t, 0);
    }
    get bits_per_sample() {
      return s.tifffloatstripplanjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get block_count() {
      return s.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
    }
    get blocks_across() {
      return s.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get blocks_per_unit() {
      return s.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return s.tifffloatstripplanjs_channels(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return s.tifffloatstripplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = s.tifffloatstripplanjs_counts(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get height() {
      return s.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get jpeg_tables() {
      let t = s.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get lerc_additional_compression() {
      return s.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
    }
    get little_endian() {
      return s.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
    }
    get offsets() {
      let t = s.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get orientation() {
      return s.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
    }
    get photometric_interpretation() {
      return s.tifffloatstripplanjs_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return s.tifffloatstripplanjs_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return s.tifffloatstripplanjs_predictor(this.__wbg_ptr) >>> 0;
    }
    preview_input() {
      let t = s.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
      return pt.__wrap(t);
    }
    get rows_per_strip() {
      return s.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get sample_format() {
      return s.tifffloatstripplanjs_sample_format(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return s.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return s.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return s.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return s.tifffloatstripplanjs_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Xt.prototype[Symbol.dispose] = Xt.prototype.free);
  var pt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Je.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Je.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_tiffpreviewinput_free(t, 0);
    }
    input_ptr(t) {
      let e = s.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (e[2]) throw M(e[1]);
      return e[0] >>> 0;
    }
    get memory() {
      return s.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, e, n, _) {
      let o = +e,
        a = +n,
        i = +_,
        c = oe(t, s.__wbindgen_malloc),
        l = A,
        f = s.tiffpreviewinput_sample(this.__wbg_ptr, c, l, o, a, i);
      if (f[2]) throw M(f[1]);
      return dt.__wrap(f[0]);
    }
  };
  Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
  var dt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), Qe.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Qe.unregister(this), t);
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
  Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
  var Yt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ze.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_tiffregiondecoder_free(t, 0);
    }
    decode(t, e, n, _, o) {
      let a = s.tiffregiondecoder_decode(this.__wbg_ptr, t, e, n, _, o);
      if (a[2]) throw M(a[1]);
      return gt.__wrap(a[0]);
    }
    constructor(t) {
      let e = q(t, s.__wbindgen_malloc),
        n = A,
        _ = s.tiffregiondecoder_new(e, n);
      return ((this.__wbg_ptr = _), Ze.register(this, this.__wbg_ptr, this), this);
    }
  };
  Symbol.dispose && (Yt.prototype[Symbol.dispose] = Yt.prototype.free);
  var gt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), tr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), tr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_tiffregionjs_free(t, 0);
    }
    get bits_per_sample() {
      return s.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get blocks_decoded() {
      return s.tiffregionjs_blocks_decoded(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return s.tiffregionjs_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return s.tiffregionjs_height(this.__wbg_ptr) >>> 0;
    }
    get sample_format() {
      return s.tiffregionjs_sample_format(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = s.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get width() {
      return s.tiffregionjs_width(this.__wbg_ptr) >>> 0;
    }
    get x() {
      return s.tiffregionjs_x(this.__wbg_ptr) >>> 0;
    }
    get y() {
      return s.tiffregionjs_y(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
  var Gt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), er.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), er.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_tiffresult_free(t, 0);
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
    get bits_per_sample() {
      return s.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return s.tiffresult_channels(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return s.tiffresult_compression(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return s.tiffresult_data_len(this.__wbg_ptr) >>> 0;
    }
    get direct_decode() {
      return s.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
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
    get_data_as_f32() {
      let t = s.tiffresult_get_data_as_f32(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get_data_bytes() {
      let t = s.tiffresult_get_data_bytes(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get height() {
      return s.tiffresult_height(this.__wbg_ptr) >>> 0;
    }
    get max_value() {
      return s.tiffresult_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return s.tiffresult_min_value(this.__wbg_ptr);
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
    get page_directory_json() {
      let t, e;
      try {
        let n = s.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
      } finally {
        s.__wbindgen_free(t, e, 1);
      }
    }
    get photometric_interpretation() {
      return s.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return s.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    planes_f32() {
      let t = s.tiffresult_planes_f32(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    planes_u8() {
      let t = s.tiffresult_planes_u8(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get predictor() {
      return s.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return s.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get sample_format() {
      return s.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return s.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get strip_byte_count_max() {
      return s.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    }
    get strip_byte_count_total() {
      return s.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    }
    get strip_count() {
      return s.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = s.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = O(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = s.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = I(t[0], t[1]).slice();
      return (s.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get tile_count() {
      return s.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return s.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return s.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
    }
    get timing_convert_ms() {
      return s.tiffresult_timing_convert_ms(this.__wbg_ptr);
    }
    get timing_decode_ms() {
      return s.tiffresult_timing_decode_ms(this.__wbg_ptr);
    }
    get timing_metadata_ms() {
      return s.tiffresult_timing_metadata_ms(this.__wbg_ptr);
    }
    get timing_pack_ms() {
      return s.tiffresult_timing_pack_ms(this.__wbg_ptr);
    }
    get timing_stats_ms() {
      return s.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    get width() {
      return s.tiffresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Gt.prototype[Symbol.dispose] = Gt.prototype.free);
  var qt = class r {
    static __wrap(t) {
      let e = Object.create(r.prototype);
      return ((e.__wbg_ptr = t), rr.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), rr.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      s.__wbg_tiffstripmetadatajs_free(t, 0);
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
    get geo_json() {
      let t, e;
      try {
        let n = s.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
        return ((t = n[0]), (e = n[1]), R(n[0], n[1]));
      } finally {
        s.__wbindgen_free(t, e, 1);
      }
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
    get page_count() {
      return s.tiffstripmetadatajs_page_count(this.__wbg_ptr) >>> 0;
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
      return s.tiffstripmetadatajs_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return s.tiffstripmetadatajs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (qt.prototype[Symbol.dispose] = qt.prototype.free);
  function Ur() {
    return {
      __proto__: null,
      './tiff_wasm_bg.js': {
        __proto__: null,
        __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, n) {
          new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(I(t, e));
        },
        __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
          return s.memory;
        },
        __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
          throw new Error(R(t, e));
        },
        __wbg_error_757e9472f8410341: function (t, e) {
          let n, _;
          try {
            ((n = t), (_ = e), console.error(R(t, e)));
          } finally {
            s.__wbindgen_free(n, _, 1);
          }
        },
        __wbg_length_186163212ffe79c3: function (t) {
          return t.length;
        },
        __wbg_length_2bed110acaa683b2: function (t) {
          return t.length;
        },
        __wbg_length_6e9d2869242cabf3: function (t) {
          return t.length;
        },
        __wbg_new_bb74001155cb8ca8: function () {
          return new Error();
        },
        __wbg_now_463ac581d2fc7ea3: function () {
          return Date.now();
        },
        __wbg_set_669b50d3c3710b6b: function (t, e, n) {
          t.set(ie(e, n));
        },
        __wbg_set_d0e2abd6ed08e04c: function (t, e, n) {
          t.set(O(e, n));
        },
        __wbg_set_feb3714f475485ba: function (t, e, n) {
          t.set(I(e, n));
        },
        __wbg_stack_575c4e0918581b9c: function (t, e) {
          let n = e.stack,
            _ = ae(n, s.__wbindgen_malloc, s.__wbindgen_realloc),
            o = A;
          (_e().setInt32((t >>> 0) + 4, o, !0), _e().setInt32((t >>> 0) + 0, _, !0));
        },
        __wbg_subarray_58f388a9247ac0bb: function (t, e, n) {
          return t.subarray(e >>> 0, n >>> 0);
        },
        __wbg_subarray_5f379e2a5196a620: function (t, e, n) {
          return t.subarray(e >>> 0, n >>> 0);
        },
        __wbg_subarray_7343a34544ab34ea: function (t, e, n) {
          return t.subarray(e >>> 0, n >>> 0);
        },
        __wbindgen_generic_0000000000000001: function (t, e) {
          return R(t, e);
        },
        __wbindgen_init_externref_table: function () {
          let t = s.__wbindgen_externrefs;
          (t.set(0, void 0),
            t.set(1024, void 0),
            t.set(1025, null),
            t.set(1026, !0),
            t.set(1027, !1));
        },
      },
    };
  }
  var Re =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_decodedarray_free(r, 1)),
    Se =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_demosaicresult_free(r, 1)),
    Le =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_exrresult_free(r, 1)),
    Ce =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_exrzipplanjs_free(r, 1)),
    Ne =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_f32rangeresult_free(r, 1)),
    Ie =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_hdrresult_free(r, 1)),
    Oe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_hdrscanlineplanjs_free(r, 1)),
    Te =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_histogramresult_free(r, 1)),
    Ue =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_imagestats_free(r, 1)),
    De =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_jpegresult_free(r, 1)),
    Ee =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_labelresult_free(r, 1)),
    Be =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_lowbitpngjs_free(r, 1)),
    Pe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_niftidataset_free(r, 1)),
    $e =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_numpydataset_free(r, 1)),
    Xe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_pngresult_free(r, 1)),
    Ye =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_pngrgba8js_free(r, 1)),
    Ge =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_psdcompositeplanjs_free(r, 1)),
    qe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_rawrangeresult_free(r, 1)),
    Ve =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_rgbalayercompositor_free(r, 1)),
    We =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_stabilitycurveresult_free(r, 1)),
    He =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tgaresult_free(r, 1)),
    Ke =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tifffloatstripplanjs_free(r, 1)),
    Je =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffpreviewinput_free(r, 1)),
    Qe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffpreviewrangeresult_free(r, 1)),
    Ze =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffregiondecoder_free(r, 1)),
    tr =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffregionjs_free(r, 1)),
    er =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffresult_free(r, 1)),
    rr =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(r => s.__wbg_tiffstripmetadatajs_free(r, 1));
  function O(r, t) {
    return ((r = r >>> 0), sr().subarray(r / 4, r / 4 + t));
  }
  function J(r, t) {
    return ((r = r >>> 0), _r().subarray(r / 8, r / 8 + t));
  }
  function bt(r, t) {
    return ((r = r >>> 0), Dr().subarray(r / 4, r / 4 + t));
  }
  function nr(r, t) {
    r = r >>> 0;
    let e = _e(),
      n = [];
    for (let _ = r; _ < r + 4 * t; _ += 4) n.push(s.__wbindgen_externrefs.get(e.getUint32(_, !0)));
    return (s.__externref_drop_slice(r, t), n);
  }
  function ie(r, t) {
    return ((r = r >>> 0), or().subarray(r / 2, r / 2 + t));
  }
  function ft(r, t) {
    return ((r = r >>> 0), ir().subarray(r / 4, r / 4 + t));
  }
  function I(r, t) {
    return ((r = r >>> 0), et().subarray(r / 1, r / 1 + t));
  }
  var K = null;
  function _e() {
    return (
      (K === null ||
        K.buffer.detached === !0 ||
        (K.buffer.detached === void 0 && K.buffer !== s.memory.buffer)) &&
        (K = new DataView(s.memory.buffer)),
      K
    );
  }
  var _t = null;
  function sr() {
    return ((_t === null || _t.byteLength === 0) && (_t = new Float32Array(s.memory.buffer)), _t);
  }
  var ot = null;
  function _r() {
    return ((ot === null || ot.byteLength === 0) && (ot = new Float64Array(s.memory.buffer)), ot);
  }
  var it = null;
  function Dr() {
    return ((it === null || it.byteLength === 0) && (it = new Int32Array(s.memory.buffer)), it);
  }
  function R(r, t) {
    return ((r = r >>> 0), Pr(et().subarray(r, r + t)));
  }
  var at = null;
  function or() {
    return ((at === null || at.byteLength === 0) && (at = new Uint16Array(s.memory.buffer)), at);
  }
  var ct = null;
  function ir() {
    return ((ct === null || ct.byteLength === 0) && (ct = new Uint32Array(s.memory.buffer)), ct);
  }
  var lt = null;
  function et() {
    return ((lt === null || lt.byteLength === 0) && (lt = new Uint8Array(s.memory.buffer)), lt);
  }
  function tt(r, t) {
    let e = t(r.length * 2, 2) >>> 0;
    return (or().set(r, e / 2), (A = r.length), e);
  }
  function oe(r, t) {
    let e = t(r.length * 4, 4) >>> 0;
    return (ir().set(r, e / 4), (A = r.length), e);
  }
  function q(r, t) {
    let e = t(r.length * 1, 1) >>> 0;
    return (et().set(r, e / 1), (A = r.length), e);
  }
  function D(r, t) {
    let e = t(r.length * 4, 4) >>> 0;
    return (sr().set(r, e / 4), (A = r.length), e);
  }
  function Er(r, t) {
    let e = t(r.length * 8, 8) >>> 0;
    return (_r().set(r, e / 8), (A = r.length), e);
  }
  function ae(r, t, e) {
    if (e === void 0) {
      let i = ut.encode(r),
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
      _ = t(n, 1) >>> 0,
      o = et(),
      a = 0;
    for (; a < n; a++) {
      let i = r.charCodeAt(a);
      if (i > 127) break;
      o[_ + a] = i;
    }
    if (a !== n) {
      (a !== 0 && (r = r.slice(a)), (_ = e(_, n, (n = a + r.length * 3), 1) >>> 0));
      let i = et().subarray(_ + a, _ + n),
        c = ut.encodeInto(r, i);
      ((a += c.written), (_ = e(_, n, a, 1) >>> 0));
    }
    return ((A = a), _);
  }
  function M(r) {
    let t = s.__wbindgen_externrefs.get(r);
    return (s.__externref_table_dealloc(r), t);
  }
  var Mt = new TextDecoder('utf-8', { ignoreBOM: !0 });
  Mt.decode();
  var Br = 2146435072,
    se = 0;
  function Pr(r) {
    return (
      (se += r.length),
      se >= Br &&
        ((Mt = new TextDecoder('utf-8', { ignoreBOM: !0 })), Mt.decode(), (se = r.length)),
      Mt.decode(r)
    );
  }
  var ut = new TextEncoder();
  'encodeInto' in ut ||
    (ut.encodeInto = function (r, t) {
      let e = ut.encode(r);
      return (t.set(e), { read: r.length, written: e.length });
    });
  var A = 0,
    $r,
    Xr,
    s;
  function Yr(r, t) {
    return (
      (Xr = r),
      (s = r.exports),
      ($r = t),
      (K = null),
      (_t = null),
      (ot = null),
      (it = null),
      (at = null),
      (ct = null),
      (lt = null),
      s.__wbindgen_start(),
      s
    );
  }
  async function Gr(r, t) {
    if (typeof Response == 'function' && r instanceof Response) {
      if (!r.ok)
        throw new Error(`failed to fetch Wasm: ${r.status} ${r.statusText} fetching '${r.url}'`);
      if (typeof WebAssembly.instantiateStreaming == 'function')
        try {
          return await WebAssembly.instantiateStreaming(r, t);
        } catch (_) {
          if (e(r.type) && r.headers.get('Content-Type') !== 'application/wasm')
            console.warn(
              '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
              _
            );
          else throw _;
        }
      let n = await r.arrayBuffer();
      return await WebAssembly.instantiate(n, t);
    } else {
      let n = await WebAssembly.instantiate(r, t);
      return n instanceof WebAssembly.Instance ? { instance: n, module: r } : n;
    }
    function e(n) {
      switch (n) {
        case 'basic':
        case 'cors':
        case 'default':
          return !0;
      }
      return !1;
    }
  }
  var st;
  async function ar(r) {
    return s !== void 0
      ? s
      : (st === void 0 &&
          ((st = qr(r)),
          st.catch(() => {
            st = void 0;
          })),
        st);
  }
  async function qr(r) {
    (r !== void 0 &&
      (Object.getPrototypeOf(r) === Object.prototype
        ? ({ module_or_path: r } = r)
        : console.warn(
            'using deprecated parameters for the initialization function; pass a single object instead'
          )),
      r === void 0 && (r = new URL('wasm/tiff-wasm.wasm', Vr.url)));
    let t = Ur();
    (typeof r == 'string' ||
      (typeof Request == 'function' && r instanceof Request) ||
      (typeof URL == 'function' && r instanceof URL)) &&
      (r = fetch(r));
    let { instance: e, module: n } = await Gr(await r, t);
    return Yr(e, n);
  }
  var ce = new Map(),
    Vt = new Map(),
    cr = new Map(),
    lr = new WeakMap(),
    le = !1,
    ht = new Map([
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
    Wt = new Set([
      'add',
      'subtract',
      'raw-difference',
      'raw-multiply',
      'divide',
      'min',
      'max',
      'average',
    ]);
  function Wr(r) {
    let t = r.filter(e => e.visible !== !1 && (e.opacity ?? 1) > 0);
    return t.some(e => Wt.has(e.blendMode || 'normal'))
      ? t.some(e => e.channels >= 3)
        ? 3
        : 1
      : t.some(e => e.channels === 2 || e.channels === 4)
        ? 4
        : t.some(e => e.channels >= 3)
          ? 3
          : 1;
  }
  function fr(r, t, e) {
    if (!t) return r;
    if (Array.isArray(t)) return (ne(t, (r * 255) / e) * e) / 255;
    let n = (r * 255) / e,
      _ = t.shadowInput ?? 0,
      o = t.highlightInput ?? 255,
      a = Math.max(0.01, t.midtoneInput ?? 1),
      i = Math.max(0, Math.min(1, (n - _) / Math.max(1e-6, o - _))),
      c = t.shadowOutput ?? 0,
      l = t.highlightOutput ?? 255;
    return ((c + Math.pow(i, 1 / a) * (l - c)) * e) / 255;
  }
  function Hr(r, t) {
    let e = new Float32Array(768);
    for (let n = 0; n < 3; n++) {
      let _ = ['red', 'green', 'blue'][n];
      for (let o = 0; o < 256; o++) {
        let a = (o * t) / 255;
        e[n * 256 + o] = fr(fr(a, r.rgb, t), r[_], t);
      }
    }
    return e;
  }
  function Kr(r) {
    let t = [
        { position: 0, color: { r: 0, g: 0, b: 0 } },
        { position: 1, color: { r: 255, g: 255, b: 255 } },
      ],
      e = (r.stops?.length ? r.stops : t)
        .map(_ => ({ ..._, position: Math.max(0, Math.min(1, _.position)) }))
        .sort((_, o) => _.position - o.position),
      n = new Float32Array(256 * 3);
    for (let _ = 0; _ < 256; _++) {
      let o = r.reverse ? 1 - _ / 255 : _ / 255,
        a = e[0],
        i = e[0],
        c = 0;
      if (o >= e[e.length - 1].position) a = i = e[e.length - 1];
      else if (o > e[0].position) {
        for (let l = 1; l < e.length; l++)
          if (o <= e[l].position) {
            ((a = e[l - 1]),
              (i = e[l]),
              (c = (o - a.position) / Math.max(1e-6, i.position - a.position)));
            break;
          }
      }
      for (let l = 0; l < 3; l++) {
        let f = ['r', 'g', 'b'][l];
        n[l * 256 + _] = (a.color[f] + (i.color[f] - a.color[f]) * c) / 255;
      }
    }
    return n;
  }
  function Jr(r) {
    let t = (n, _) => {
        let o = n || _;
        return [o.red ?? 0, o.green ?? 0, o.blue ?? 0, o.constant ?? 0];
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
        return { operation: 10, parameters: Kr(r) };
    }
  }
  function Qr(r) {
    let t = [];
    (n => {
      t.push(n?.hue || 0, n?.saturation || 0, n?.lightness || 0);
    })(r.master);
    for (let n of ['reds', 'yellows', 'greens', 'cyans', 'blues', 'magentas']) {
      let _ = r[n],
        o = !!_ && ['a', 'b', 'c', 'd'].every(a => Number.isFinite(_[a]));
      t.push(
        o ? _.a : Number.NaN,
        o ? _.b : Number.NaN,
        o ? _.c : Number.NaN,
        o ? _.d : Number.NaN,
        _?.hue || 0,
        _?.saturation || 0,
        _?.lightness || 0
      );
    }
    return new Float32Array(t);
  }
  function Zr(r) {
    return !!r;
  }
  function tn(r) {
    if (!le) return 'Rust/Wasm compositor is not initialized';
    for (let t of r.filter(e => e.visible !== !1 && (e.opacity ?? 1) > 0)) {
      let e = t.name || String(t.id || 'unnamed layer');
      if (t.rasterMask && !ArrayBuffer.isView(t.rasterMask.data))
        return `"${e}" uses unsupported ${t.rasterMask.data.constructor?.name || 'mask'} storage`;
      if (t.kind === 'group') {
        if (!t.id) return `"${e}" is a group without an id`;
        if (!ht.has(t.blendMode || 'normal'))
          return `"${e}" uses unsupported blend mode "${t.blendMode}"`;
        continue;
      }
      if (t.kind === 'adjustment') {
        if (!Zr(t.adjustment)) return `"${e}" uses an adjustment not yet implemented in Rust/Wasm`;
        continue;
      }
      if (t.kind && t.kind !== 'raster') return `"${e}" is a ${t.kind} layer`;
      if (t.channels < 1 || t.channels > 4)
        return `"${e}" has unsupported ${t.channels}-channel pixels`;
      if (!t.data) return `"${e}" has no raster pixels`;
      if (!ht.has(t.blendMode || 'normal'))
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
  function pe(r, t, e, n, _) {
    let o = Math.round(t.offsetX || 0),
      a = Math.round(t.offsetY || 0);
    if (t.channels === 4) {
      if (t.data instanceof Uint8Array || t.data instanceof Uint8ClampedArray) {
        let c =
          t.data instanceof Uint8Array
            ? t.data
            : new Uint8Array(t.data.buffer, t.data.byteOffset, t.data.byteLength);
        if ((t.typeMax || 255) === 255) {
          r.begin_isolated_u8(c, t.width, t.height, o, a);
          return;
        }
      } else if (t.data instanceof Uint16Array) {
        r.begin_isolated_u16(t.data, t.width, t.height, t.typeMax || 65535, o, a);
        return;
      } else if (t.data instanceof Float32Array) {
        r.begin_isolated_f32(t.data, t.width, t.height, t.typeMax || 1, o, a);
        return;
      }
    }
    let i = new G(e, n, _);
    try {
      dr(i, t, 1, 0);
      let c = i.take_data();
      r.begin_isolated_f32(c, e, n, _, 0, 0);
    } finally {
      i.free();
    }
  }
  function en(r, t, e, n) {
    if (t.type === 'levels' || t.type === 'curves') r.isolated_apply_lut(Hr(t, n), e);
    else if (t.type === 'hue/saturation')
      if (!!t.colorize && t.colorizeEnabled !== !1) {
        let o = t.colorize;
        r.isolated_apply_hue(
          o.hue || 0,
          (o.saturation || 0) / 100,
          (o.lightness || 0) / 100,
          !0,
          e
        );
      } else r.isolated_apply_selective_hue(Qr(t), e);
    else {
      let _ = Jr(t);
      r.isolated_apply_direct(_.operation, _.parameters, e);
    }
  }
  function Ht(r, t, e) {
    let n = t.rasterMask;
    if (!n) return;
    let _ = Math.max(1, n.channels ?? 1),
      o = n.typeMax || 255,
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
      let u = n.data,
        d = lr.get(u);
      (d || ((d = Float32Array.from(n.data)), lr.set(u, d)), (l = d));
    } else l = n.data;
    let f = e ? `isolated_finish_masked_adjustment_${c}` : `isolated_apply_alpha_mask_${c}`;
    r[f](l, n.width, n.height, _, o, a, i, !!n.invert);
  }
  function fe(r, t, e) {
    t.adjustment &&
      (t.rasterMask && r.isolated_begin_masked_adjustment(),
      en(r, t.adjustment, Math.max(0, Math.min(1, t.opacity ?? 1)), e),
      t.rasterMask && Ht(r, t, !0));
  }
  function dr(r, t, e, n) {
    let _ = Math.round(t.offsetX || 0),
      o = Math.round(t.offsetY || 0),
      a = t.channels,
      i = t.typeMax || 1,
      c = t.data;
    if (c instanceof Uint8Array || c instanceof Uint8ClampedArray) {
      let l = c instanceof Uint8Array ? c : new Uint8Array(c.buffer, c.byteOffset, c.byteLength);
      r.add_channels_u8(l, t.width, t.height, a, i, _, o, e, n);
    } else
      c instanceof Uint16Array
        ? r.add_channels_u16(c, t.width, t.height, a, i, _, o, e, n)
        : c instanceof Uint32Array
          ? r.add_channels_u32(c, t.width, t.height, a, i, _, o, e, n)
          : c instanceof Int8Array
            ? r.add_channels_i8(c, t.width, t.height, a, i, _, o, e, n)
            : c instanceof Int16Array
              ? r.add_channels_i16(c, t.width, t.height, a, i, _, o, e, n)
              : c instanceof Int32Array
                ? r.add_channels_i32(c, t.width, t.height, a, i, _, o, e, n)
                : c instanceof Float64Array
                  ? r.add_channels_f64(c, t.width, t.height, a, i, _, o, e, n)
                  : r.add_channels_f32(c, t.width, t.height, a, i, _, o, e, n);
  }
  function ue(r, t, e, n) {
    let _ = new G(t, e, n);
    try {
      return (
        pe(_, { ...r, opacity: 1, blendMode: 'normal' }, t, e, n),
        r.rasterMask && Ht(_, r, !1),
        _.finish_isolated(1, 0),
        _.take_data()
      );
    } finally {
      _.free();
    }
  }
  function rn(r, t, e, n, _) {
    let o = new G(e, n, _);
    try {
      (pe(o, { ...r, opacity: 1, blendMode: 'normal' }, e, n, _), r.rasterMask && Ht(o, r, !1));
      for (let a of t)
        if (!(a.visible === !1 || (a.opacity ?? 1) <= 0)) {
          if (a.kind === 'adjustment' && a.adjustment) fe(o, a, _);
          else if (a.data) {
            let i = Wt.has(a.blendMode || 'normal'),
              c = (i && a.typeMax) || _,
              l = ue(a, e, n, c),
              f = ht.get(a.blendMode || 'normal') || 0;
            o[i ? 'isolated_add_arithmetic_f32_surface' : 'isolated_add_f32_surface'](
              l,
              c,
              Math.max(0, Math.min(1, a.opacity ?? 1)),
              f
            );
          }
        }
      return o.take_isolated_surface();
    } finally {
      o.free();
    }
  }
  function gr(r, t, e, n, _, o, a = !1) {
    let i = new G(t, e, n);
    try {
      let c = r.filter(b => (b.parentId || void 0) === _);
      for (let b = 0; b < c.length;) {
        let w = c[b],
          y = b + 1;
        for (; y < c.length && c[y].clipped;) y++;
        let h = c.slice(b + 1, y);
        if (w.visible === !1 || (w.opacity ?? 1) <= 0) {
          b = y;
          continue;
        }
        if (w.kind === 'adjustment' && w.adjustment) {
          let x = i.take_data();
          (i.free(),
            (i = new G(t, e, n)),
            i.begin_isolated_f32(x, t, e, n, 0, 0),
            fe(i, w, n),
            i.finish_isolated(1, 0),
            (b = y));
          continue;
        }
        let p = w;
        if (w.kind === 'group') {
          let x = w.id || '';
          if (!x || o.has(x)) {
            b = y;
            continue;
          }
          let k = new Set(o);
          k.add(x);
          let j = gr(r, t, e, n, x, k, !0);
          p = {
            ...w,
            kind: 'raster',
            parentId: void 0,
            data: j.data,
            width: t,
            height: e,
            channels: 4,
            typeMax: n,
          };
        }
        if (!p.data) {
          b = y;
          continue;
        }
        let v = Math.max(0, Math.min(1, p.opacity ?? 1)),
          g = ht.get(p.blendMode || 'normal') || 0;
        if ((p.blendMode || 'normal') === 'mask') {
          let x = ue(p, t, e, n),
            k =
              ['gt', 'ge', 'lt', 'le', 'eq', 'isfinite', 'isnan'].indexOf(
                p.maskCondition?.op || ''
              ) + 1,
            j = ((p.maskCondition?.threshold || 0) * n) / (p.typeMax || n);
          (i.apply_brightness_mask_f32_surface(x, n, k, j), (b = y));
          continue;
        }
        if (Wt.has(p.blendMode || 'normal') && (h.length || p.rasterMask)) {
          let x = p.typeMax || n,
            k = rn(p, h, t, e, x);
          (i.add_arithmetic_f32_surface(k, x, v, g), (b = y));
          continue;
        }
        if (h.length || p.rasterMask) {
          (pe(i, { ...p, opacity: 1, blendMode: 'normal' }, t, e, n), p.rasterMask && Ht(i, p, !1));
          for (let x of h)
            if (!(x.visible === !1 || (x.opacity ?? 1) <= 0)) {
              if (x.kind === 'adjustment' && x.adjustment) fe(i, x, n);
              else if (x.data) {
                let k = Wt.has(x.blendMode || 'normal'),
                  j = (k && x.typeMax) || n,
                  F = ue(x, t, e, j),
                  z = ht.get(x.blendMode || 'normal') || 0;
                i[k ? 'isolated_add_arithmetic_f32_surface' : 'isolated_add_f32_surface'](
                  F,
                  j,
                  Math.max(0, Math.min(1, x.opacity ?? 1)),
                  z
                );
              }
            }
          i.finish_isolated(v, g);
        } else dr(i, p, v, g);
        b = y;
      }
      let l = i.covered_count,
        f = i.min_value,
        u = i.max_value,
        d = a ? 4 : Wr(r);
      return {
        data: i.take_data_as_channels(d),
        width: t,
        height: e,
        channels: d,
        isFloat: r.some(b => !!b.isFloat),
        typeMax: n,
        stats: { min: f, max: u },
        coveredCount: l,
      };
    } finally {
      i?.free();
    }
  }
  function ur(r, t, e, n = !1) {
    let _ = tn(r);
    if (_) {
      if (n) throw new Error(`Rust/Wasm compositor cannot render this document: ${_}`);
      return null;
    }
    let a =
      r.filter(i => i.visible !== !1 && (i.opacity ?? 1) > 0).find(i => !!i.data)?.typeMax || 1;
    try {
      return gr(r, t, e, a, void 0, new Set());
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
  function pr(r, t, e, n, _, o, a) {
    if (t === _ && e === o) return r;
    let i = cr.get(a);
    if (i) return i;
    let c = r.constructor,
      l = new c(_ * o * n);
    for (let f = 0; f < o; f++) {
      let u = Math.min(e - 1, Math.floor(((f + 0.5) * e) / o));
      for (let d = 0; d < _; d++) {
        let m = Math.min(t - 1, Math.floor(((d + 0.5) * t) / _)),
          b = (u * t + m) * n,
          w = (f * _ + d) * n;
        for (let y = 0; y < n; y++) l[w + y] = r[b + y];
      }
    }
    return (cr.set(a, l), l);
  }
  function nn(r, t) {
    let e = r.dataAssetId === void 0 ? void 0 : ce.get(r.dataAssetId),
      n = Math.max(1, Math.round(r.width * t)),
      _ = Math.max(1, Math.round(r.height * t)),
      o =
        e && r.dataAssetId !== void 0
          ? pr(e, r.width, r.height, r.channels, n, _, `${r.dataAssetId}:${n}x${_}:${r.channels}`)
          : void 0,
      a;
    if (r.rasterMask) {
      let u = ce.get(r.rasterMask.dataAssetId);
      if (u) {
        let d = Math.max(1, r.rasterMask.channels || 1),
          m = Math.max(1, Math.round(r.rasterMask.width * t)),
          b = Math.max(1, Math.round(r.rasterMask.height * t));
        ((a = {
          ...r.rasterMask,
          data: pr(
            u,
            r.rasterMask.width,
            r.rasterMask.height,
            d,
            m,
            b,
            `mask:${r.rasterMask.dataAssetId}:${m}x${b}:${d}`
          ),
          width: m,
          height: b,
          offsetX: Math.round((r.rasterMask.offsetX || 0) * t),
          offsetY: Math.round((r.rasterMask.offsetY || 0) * t),
        }),
          delete a.dataAssetId);
      }
    }
    let i = `${r.signature}@${t}`,
      c = `${r.key}@${t}`,
      l = Vt.get(c);
    if (l?.signature === i) return l.layer;
    let f = {
      ...r,
      data: o,
      width: n,
      height: _,
      offsetX: Math.round((r.offsetX || 0) * t),
      offsetY: Math.round((r.offsetY || 0) * t),
      rasterMask: a,
    };
    return (
      delete f.key,
      delete f.signature,
      delete f.dataAssetId,
      Vt.set(c, { signature: i, layer: f }),
      f
    );
  }
  self.onmessage = async r => {
    let t = r.data;
    if (t?.type === 'init-wasm') {
      try {
        (t.module || t.buffer?.byteLength) &&
          (await ar({ module_or_path: t.module ?? t.buffer }), (le = !0));
      } catch (n) {
        console.warn(
          '[LayerCompositorWorker] Rust/WASM initialization failed; retaining TypeScript fallback:',
          n
        );
      }
      self.postMessage({ type: 'caps', rustCompositor: le });
      return;
    }
    if (t?.type !== 'compose') return;
    let e = performance.now();
    try {
      for (let d of t.assets) ce.set(d.id, d.data);
      let n = Math.max(0.01, Math.min(1, Number(t.scale) || 1)),
        _ = Math.max(1, Math.round(t.width * n)),
        o = Math.max(1, Math.round(t.height * n)),
        a = new Set(),
        i = t.layers.map(d => (a.add(d.key), nn(d, n)));
      for (let d of Vt.keys()) {
        let m = d.slice(0, d.lastIndexOf('@'));
        a.has(m) || Vt.delete(d);
      }
      let c =
          t.requestedBackend === 'wasm'
            ? 'wasm'
            : t.requestedBackend === 'javascript'
              ? 'javascript'
              : 'auto',
        l = c === 'javascript' && t.region && n === 1 ? t.region : void 0,
        f = c === 'wasm' ? ur(i, _, o, !0) : c === 'auto' && !l ? ur(i, _, o) : null,
        u = l ? ze(i, _, o, l) : c === 'wasm' ? f : f || xt(i, _, o);
      self.postMessage(
        {
          type: 'composite-result',
          id: t.id,
          result: u,
          backend: f ? 'rust-wasm' : 'typescript',
          scale: n,
          durationMs: performance.now() - e,
          region: l,
        },
        [u.data.buffer]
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
