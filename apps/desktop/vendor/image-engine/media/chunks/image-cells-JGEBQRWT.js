import { a as D, b as $ } from './chunk-QXUMA2UH.js';
import './chunk-AMCIKVG7.js';
var ne = 5e3;
function W(l, e) {
  if (l.length === 0) return NaN;
  let t = Math.min(l.length - 1, Math.max(0, Math.round(e * (l.length - 1))));
  return l[t];
}
function z(l, e) {
  let t = e.filter(Number.isFinite).sort();
  return {
    kind: 'continuous',
    name: l,
    values: e,
    min: t.length ? t[0] : NaN,
    max: t.length ? t[t.length - 1] : NaN,
    low: W(t, 0.01),
    high: W(t, 0.99),
  };
}
function q(l, e, t) {
  let n = new Map();
  for (let s = 0; s < e.length; s++) {
    let a = e[s];
    a !== null && n.set(a, (n.get(a) ?? 0) + 1);
  }
  if (n.size === 0 || n.size > ne) return null;
  let i = [...n.keys()];
  t === 'numeric'
    ? i.sort((s, a) => Number(s) - Number(a))
    : i.sort((s, a) => (n.get(a) ?? 0) - (n.get(s) ?? 0) || s.localeCompare(a));
  let o = new Map(i.map((s, a) => [s, a])),
    r = new Int32Array(e.length);
  for (let s = 0; s < e.length; s++) {
    let a = e[s];
    r[s] = a === null ? -1 : o.get(a);
  }
  return { kind: 'discrete', name: l, labels: i, codes: r, counts: i.map(s => n.get(s) ?? 0) };
}
function v(l, e) {
  return e === null ? null : (l.columns.find(t => t.name === e) ?? null);
}
function A(l) {
  if (!Number.isFinite(l)) return '\u2014';
  let e = Math.abs(l);
  return e !== 0 && (e < 0.01 || e >= 1e5) ? l.toExponential(2) : String(Math.round(l * 100) / 100);
}
function C(l, e) {
  if (l.kind === 'discrete') {
    let t = l.codes[e];
    return t < 0 ? '\u2014' : l.labels[t];
  }
  return A(l.values[e]);
}
function H(l, e, t, n) {
  let i = new Array(n).fill(0),
    o = t - e;
  if (!(o > 0)) return i;
  for (let r of l)
    Number.isFinite(r) && i[Math.max(0, Math.min(n - 1, Math.floor(((r - e) / o) * n)))]++;
  return i;
}
function U(l, e, t) {
  let n = new Int32Array(e.count),
    i = 0;
  for (let r = 0; r < e.count; r++) {
    let s = l.rowOfId.get(e.ids[r]);
    ((n[r] = s === void 0 ? -1 : s), s !== void 0 && i++);
  }
  let o = { added: [], matched: i, total: e.count };
  if (i === 0) return o;
  for (let r of e.columns) {
    let s = `${t} \xB7 ${r.name}`,
      a = ie(r, s, l.count, n);
    a && (l.columns.push(a), o.added.push(s));
  }
  return o;
}
function ie(l, e, t, n) {
  if (l.kind === 'continuous') {
    let o = new Float64Array(t).fill(NaN);
    for (let r = 0; r < n.length; r++) n[r] >= 0 && (o[n[r]] = l.values[r]);
    return z(e, o);
  }
  let i = new Array(t).fill(null);
  for (let o = 0; o < n.length; o++)
    n[o] >= 0 && l.codes[o] >= 0 && (i[n[o]] = l.labels[l.codes[o]]);
  return q(e, i);
}
function X(l, e) {
  let t = new Set(e);
  for (let n = l.columns.length - 1; n >= 0; n--)
    t.has(l.columns[n].name) && l.columns.splice(n, 1);
}
var I = [
  '#4e79a7',
  '#f28e2b',
  '#e15759',
  '#76b7b2',
  '#59a14f',
  '#edc948',
  '#b07aa1',
  '#ff9da7',
  '#9c755f',
  '#bab0ac',
  '#1f77b4',
  '#d62728',
  '#2ca02c',
  '#9467bd',
  '#8c564b',
  '#17becf',
  '#bcbd22',
  '#e377c2',
  '#7f7f7f',
  '#aec7e8',
];
function N(l) {
  if (l < I.length) return I[l];
  let e = ((l - I.length) * 137.508) % 360;
  return oe(e, 0.6, 0.55);
}
function oe(l, e, t) {
  let n = (1 - Math.abs(2 * t - 1)) * e,
    i = n * (1 - Math.abs(((l / 60) % 2) - 1)),
    o = t - n / 2,
    [r, s, a] =
      l < 60
        ? [n, i, 0]
        : l < 120
          ? [i, n, 0]
          : l < 180
            ? [0, n, i]
            : l < 240
              ? [0, i, n]
              : l < 300
                ? [i, 0, n]
                : [n, 0, i],
    u = d =>
      Math.round((d + o) * 255)
        .toString(16)
        .padStart(2, '0');
  return `#${u(r)}${u(s)}${u(a)}`;
}
function S(l) {
  return { bucket: new Uint16Array(l).fill(1), colors: ['#ffffff'], fill: !1 };
}
function B(l, e, t) {
  let n = new Uint16Array(l.codes.length);
  for (let i = 0; i < n.length; i++) {
    let o = l.codes[i];
    n[i] = o >= 0 && e[o] !== !1 ? o + 1 : 0;
  }
  return { bucket: n, colors: l.labels.map((i, o) => t[o] ?? N(o)), fill: !0 };
}
var re = '#808080';
function j(l, e, t, n) {
  let i = t - e > 0 ? t - e : 1,
    o = [];
  for (let s = 0; s < 256; s++)
    if (n) o.push(`rgb(${n[s * 3]},${n[s * 3 + 1]},${n[s * 3 + 2]})`);
    else {
      let a = s;
      o.push(`rgb(${a},${a},${a})`);
    }
  o.push(re);
  let r = new Uint16Array(l.values.length);
  for (let s = 0; s < r.length; s++) {
    let a = l.values[s];
    r[s] = Number.isFinite(a) ? 1 + Math.round(Math.max(0, Math.min(1, (a - e) / i)) * 255) : 257;
  }
  return { bucket: r, colors: o, fill: !0 };
}
var se = 60,
  Y = 60,
  le = 40,
  k = class {
    constructor(e, t, n, i) {
      this.table = e;
      this.layer = t;
      this.notify = n;
      this.show = 'cells';
      this.metric = null;
      this.opacity = 0.55;
      this.discrete = new Map();
      this.continuous = new Map();
      (i?.show && (this.show = i.show),
        i?.metric !== void 0 && (i.metric === null || v(e, i.metric)) && (this.metric = i.metric),
        typeof i?.opacity == 'number' && (this.opacity = i.opacity),
        this.layer.setShow(this.show),
        this.layer.setOpacity(this.opacity),
        this.apply());
    }
    forgetMetrics(e) {
      for (let t of e) (this.discrete.delete(t), this.continuous.delete(t));
      this.metric !== null && e.includes(this.metric) && ((this.metric = null), this.change());
    }
    getState() {
      return { show: this.show, metric: this.metric, opacity: this.opacity };
    }
    discreteState(e) {
      let t = this.discrete.get(e.name);
      return (
        t ||
          ((t = { enabled: e.labels.map(() => !0), colors: e.labels.map((n, i) => N(i)) }),
          this.discrete.set(e.name, t)),
        t
      );
    }
    continuousState(e) {
      let t = this.continuous.get(e.name);
      if (!t) {
        let n = Number.isFinite(e.low) ? e.low : e.min,
          i = Number.isFinite(e.high) && e.high > n ? e.high : e.max;
        ((t = { low: n, high: i, colormap: 'viridis' }), this.continuous.set(e.name, t));
      }
      return t;
    }
    apply() {
      let e = v(this.table, this.metric);
      if (!e) {
        this.layer.setPlan(S(this.table.count));
        return;
      }
      if (e.kind === 'discrete') {
        let t = this.discreteState(e);
        this.layer.setPlan(B(e, t.enabled, t.colors));
      } else {
        let t = this.continuousState(e);
        this.layer.setPlan(j(e, t.low, t.high, $(t.colormap)));
      }
    }
    change() {
      (this.apply(), this.notify());
    }
    selectionSummary() {
      let e = this.layer.selectedRows();
      if (e.length === 0) return null;
      let t = [];
      if (e.length === 1) {
        let n = e[0];
        t.push({ label: 'cell_id', value: this.table.ids[n] });
        for (let i of this.table.columns) t.length < Y && t.push({ label: i.name, value: C(i, n) });
        return { count: 1, title: this.table.ids[n], rows: t };
      }
      for (let n of this.table.columns) {
        if (t.length >= Y) break;
        t.push({ label: n.name, value: ae(n, e) });
      }
      return { count: e.length, title: `${e.length} cells`, rows: t };
    }
    snapshot() {
      let e = v(this.table, this.metric),
        t = null,
        n = null;
      if (e?.kind === 'discrete') {
        let i = this.discreteState(e),
          o = Math.min(e.labels.length, se);
        t = {
          rows: e.labels
            .slice(0, o)
            .map((r, s) => ({
              label: r,
              count: e.counts[s],
              color: i.colors[s],
              enabled: i.enabled[s],
            })),
          more: e.labels.length - o,
        };
      } else if (e?.kind === 'continuous') {
        let i = this.continuousState(e);
        n = {
          min: e.min,
          max: e.max,
          low: i.low,
          high: i.high,
          colormap: i.colormap,
          colormaps: D,
          histogram: H(e.values, e.min, e.max, le),
        };
      }
      return {
        count: this.table.count,
        hasNuclei: this.layer.hasNuclei(),
        show: this.show,
        metric: this.metric,
        metrics: this.table.columns.map(i => ({ name: i.name, kind: i.kind })),
        opacity: this.opacity,
        discrete: t,
        continuous: n,
        selection: this.selectionSummary(),
        setShow: i => {
          ((this.show = i), this.layer.setShow(i), this.notify());
        },
        setMetric: i => {
          ((this.metric = i), this.change());
        },
        setOpacity: i => {
          ((this.opacity = i), this.layer.setOpacity(i), this.notify());
        },
        setCategory: (i, o) => {
          let r = v(this.table, this.metric);
          if (r?.kind !== 'discrete') return;
          let s = r.labels.indexOf(i);
          if (s < 0) return;
          let a = this.discreteState(r);
          (o.enabled !== void 0 && (a.enabled[s] = o.enabled),
            o.color && (a.colors[s] = o.color),
            this.change());
        },
        setAllCategories: i => {
          let o = v(this.table, this.metric);
          o?.kind === 'discrete' && (this.discreteState(o).enabled.fill(i), this.change());
        },
        setRange: (i, o) => {
          let r = v(this.table, this.metric);
          if (r?.kind !== 'continuous') return;
          let s = this.continuousState(r);
          ((s.low = Math.min(i, o)), (s.high = Math.max(i, o)), this.change());
        },
        setColormap: i => {
          let o = v(this.table, this.metric);
          o?.kind === 'continuous' && ((this.continuousState(o).colormap = i), this.change());
        },
        clearSelection: () => this.layer.clearSelection(),
      };
    }
  };
function ae(l, e) {
  if (l.kind === 'continuous') {
    let i = 0,
      o = 0;
    for (let r of e) {
      let s = l.values[r];
      Number.isFinite(s) && ((i += s), o++);
    }
    return o ? `mean ${A(i / o)}` : '\u2014';
  }
  let t = new Map();
  for (let i of e) {
    let o = l.codes[i];
    o >= 0 && t.set(o, (t.get(o) ?? 0) + 1);
  }
  if (t.size === 0) return '\u2014';
  let [n] = [...t.entries()].sort((i, o) => o[1] - i[1])[0];
  return t.size === 1 ? l.labels[n] : `${l.labels[n]} +${t.size - 1} more`;
}
function K(l, e, t, n) {
  let i = e * 4;
  if (t < l.bounds[i] || t > l.bounds[i + 2] || n < l.bounds[i + 1] || n > l.bounds[i + 3])
    return !1;
  let o = l.offsets[e],
    r = l.offsets[e + 1],
    s = !1;
  for (let a = o, u = r - 1; a < r; u = a++) {
    let d = l.xy[a * 2],
      m = l.xy[a * 2 + 1],
      c = l.xy[u * 2],
      h = l.xy[u * 2 + 1];
    m > n != h > n && t < ((c - d) * (n - m)) / (h - m) + d && (s = !s);
  }
  return s;
}
function V(l) {
  if (l.count === 0) return 0;
  let e = 0,
    t = Math.max(1, Math.floor(l.count / 2e3)),
    n = 0;
  for (let i = 0; i < l.count; i += t)
    ((e += (l.bounds[i * 4 + 2] - l.bounds[i * 4] + l.bounds[i * 4 + 3] - l.bounds[i * 4 + 1]) / 2),
      n++);
  return e / n;
}
var M = class {
  constructor(e) {
    this.query = 0;
    let t = 1 / 0,
      n = 1 / 0,
      i = -1 / 0,
      o = -1 / 0;
    for (let c = 0; c < e.count; c++)
      ((t = Math.min(t, e.bounds[c * 4])),
        (n = Math.min(n, e.bounds[c * 4 + 1])),
        (i = Math.max(i, e.bounds[c * 4 + 2])),
        (o = Math.max(o, e.bounds[c * 4 + 3])));
    Number.isFinite(t) || ((t = n = 0), (i = o = 1));
    let r = Math.max(1e-6, i - t),
      s = Math.max(1e-6, o - n),
      a = Math.max(1, Math.round(e.count / 3));
    ((this.cellSize = Math.max(Math.sqrt((r * s) / a), 0.001)),
      (this.columns = Math.max(1, Math.min(4096, Math.ceil(r / this.cellSize)))),
      (this.rowsCount = Math.max(1, Math.min(4096, Math.ceil(s / this.cellSize)))),
      (this.cellSize = Math.max(r / this.columns, s / this.rowsCount)),
      (this.minX = t),
      (this.minY = n),
      (this.stamp = new Uint32Array(e.count)));
    let u = new Uint32Array(this.columns * this.rowsCount + 1),
      d = new Int32Array(e.count * 4);
    for (let c = 0; c < e.count; c++) {
      let [h, f, p, y] = this.span(
        e.bounds[c * 4],
        e.bounds[c * 4 + 1],
        e.bounds[c * 4 + 2],
        e.bounds[c * 4 + 3]
      );
      ((d[c * 4] = h), (d[c * 4 + 1] = f), (d[c * 4 + 2] = p), (d[c * 4 + 3] = y));
      for (let g = f; g <= y; g++) for (let b = h; b <= p; b++) u[g * this.columns + b + 1]++;
    }
    for (let c = 1; c < u.length; c++) u[c] += u[c - 1];
    ((this.starts = u), (this.items = new Uint32Array(u[u.length - 1])));
    let m = u.slice(0, -1);
    for (let c = 0; c < e.count; c++) {
      let h = c * 4;
      for (let f = d[h + 1]; f <= d[h + 3]; f++)
        for (let p = d[h]; p <= d[h + 2]; p++) this.items[m[f * this.columns + p]++] = c;
    }
  }
  span(e, t, n, i) {
    let o = s =>
        Math.max(0, Math.min(this.columns - 1, Math.floor((s - this.minX) / this.cellSize))),
      r = s =>
        Math.max(0, Math.min(this.rowsCount - 1, Math.floor((s - this.minY) / this.cellSize)));
    return [o(e), r(t), o(n), r(i)];
  }
  visible(e, t, n, i, o = []) {
    ((o.length = 0), this.query++);
    let [r, s, a, u] = this.span(e, t, n, i);
    for (let d = s; d <= u; d++)
      for (let m = r; m <= a; m++) {
        let c = d * this.columns + m;
        for (let h = this.starts[c]; h < this.starts[c + 1]; h++) {
          let f = this.items[h];
          this.stamp[f] !== this.query && ((this.stamp[f] = this.query), o.push(f));
        }
      }
    return o;
  }
};
var O = (l, e, t) => `${l}/${e}/${t}`,
  T = class l {
    constructor(e, t = 640, n = ue) {
      this.painter = e;
      this.maxTiles = t;
      this.createCanvas = n;
      this.tiles = new Map();
      this.version = 0;
    }
    invalidate() {
      this.version++;
    }
    clear() {
      this.tiles.clear();
    }
    size() {
      return this.tiles.size;
    }
    static levelFor(e) {
      return Math.ceil(Math.log2(Math.max(e, 1e-9)) * 2 - 1e-9);
    }
    static scaleOf(e) {
      return 2 ** (e / 2);
    }
    draw(e, t, n, i) {
      let o = l.levelFor(t),
        s = 256 / l.scaleOf(o),
        a = Math.max(0, Math.floor(n[0] / s)),
        u = Math.floor(n[2] / s),
        d = Math.max(0, Math.floor(n[1] / s)),
        m = Math.floor(n[3] / s),
        c = performance.now(),
        h = { drawn: 0, painted: 0, pending: 0, fallback: 0 };
      (e.save(), (e.imageSmoothingEnabled = !0));
      for (let f = d; f <= m; f++)
        for (let p = a; p <= u; p++) {
          let y = O(o, p, f),
            g = this.tiles.get(y),
            b = g !== void 0 && g.version === this.version;
          (!b && (h.painted === 0 || performance.now() - c < i)
            ? ((g = this.paintTile(o, p, f, s, y, g)), h.painted++)
            : b || h.pending++,
            g
              ? (this.tiles.delete(y),
                this.tiles.set(y, g),
                e.drawImage(g.canvas, p * s, f * s, s, s),
                h.drawn++,
                g.version !== this.version && h.fallback++)
              : this.drawFallback(e, o, p, f, s) && h.fallback++);
        }
      return (e.restore(), this.evict(), h);
    }
    paintTile(e, t, n, i, o, r) {
      let s = r ?? { canvas: this.createCanvas(), version: -1 },
        a = s.canvas.getContext('2d'),
        u = l.scaleOf(e);
      return (
        a.setTransform(1, 0, 0, 1, 0, 0),
        a.clearRect(0, 0, 256, 256),
        a.setTransform(u, 0, 0, u, -t * i * u, -n * i * u),
        this.painter.paint(a, u, [t * i, n * i, (t + 1) * i, (n + 1) * i]),
        (s.version = this.version),
        this.tiles.set(o, s),
        s
      );
    }
    drawFallback(e, t, n, i, o) {
      let r = !1;
      (e.save(), e.beginPath(), e.rect(n * o, i * o, o, o), e.clip());
      for (let s = 1; s <= 3 && !r; s++) {
        let a = 2 ** s,
          u = this.tiles.get(O(t - s * 2, Math.floor(n / a), Math.floor(i / a)));
        if (u) {
          let d = o * a;
          (e.drawImage(u.canvas, Math.floor(n / a) * d, Math.floor(i / a) * d, d, d), (r = !0));
        }
      }
      if (!r) {
        let s = o / 2;
        for (let a = 0; a < 2; a++)
          for (let u = 0; u < 2; u++) {
            let d = this.tiles.get(O(t + 2, n * 2 + u, i * 2 + a));
            d && (e.drawImage(d.canvas, n * o + u * s, i * o + a * s, s, s), (r = !0));
          }
      }
      return (e.restore(), r);
    }
    evict() {
      for (; this.tiles.size > this.maxTiles;) {
        let e = this.tiles.keys().next().value;
        if (e === void 0) break;
        this.tiles.delete(e);
      }
    }
  };
function ue() {
  let l = document.createElement('canvas');
  return ((l.width = l.height = 256), l);
}
var F = '#6cc8ff',
  _ = '#ffffff',
  ce = '#ffd400',
  de = 40,
  he = 600,
  me = 2,
  G = 4,
  fe = 12,
  w = 0.18,
  pe = 6e3,
  Z = 100,
  J = 0.9,
  ge = 0.85,
  be = 0.7,
  ye = 8;
function R(l) {
  let e = new Map();
  for (let t = 0; t < l.count; t++) l.rows[t] >= 0 && !e.has(l.rows[t]) && e.set(l.rows[t], t);
  return { set: l, index: new M(l), meanSize: V(l), polygonOfRow: e };
}
var x = class {
  constructor(e) {
    this.options = e;
    this.show = 'cells';
    this.opacity = 0.55;
    this.hidden = !1;
    this.selected = new Set();
    this.scratch = [];
    this.lastStats = { drawn: 0, painted: 0, pending: 0, fallback: 0 };
    ((this.outlineColor = e.outline ?? _),
      (this.cells = R(e.cells)),
      (this.nuclei = e.nuclei && e.nuclei.count > 0 ? R(e.nuclei) : null),
      (this.plan = S(e.rowCount)));
    let t = { paint: (n, i, o) => this.paintTile(n, i, o) };
    this.tiles = new T(t, 640, e.createTileCanvas);
  }
  frameStats() {
    return this.lastStats;
  }
  hasNuclei() {
    return this.nuclei !== null;
  }
  getShow() {
    return this.show;
  }
  setShow(e) {
    ((this.show = e), this.tiles.invalidate(), this.options.invalidate());
  }
  setPlan(e) {
    ((this.plan = e), this.tiles.invalidate(), this.options.invalidate());
  }
  setNuclei(e) {
    ((this.nuclei = e && e.count > 0 ? R(e) : null),
      this.tiles.invalidate(),
      this.options.invalidate());
  }
  setOutline(e) {
    ((this.outlineColor = e), this.tiles.invalidate(), this.options.invalidate());
  }
  setHidden(e) {
    ((this.hidden = e), this.options.invalidate());
  }
  isHidden() {
    return this.hidden;
  }
  setOpacity(e) {
    ((this.opacity = e), this.tiles.invalidate(), this.options.invalidate());
  }
  selectedRows() {
    return [...this.selected];
  }
  select(e, t) {
    t === 'replace' && this.selected.clear();
    for (let n of e)
      t === 'toggle' && this.selected.has(n) ? this.selected.delete(n) : this.selected.add(n);
    (this.options.invalidate(), this.options.onSelectionChange?.());
  }
  clearSelection() {
    this.selected.size !== 0 &&
      (this.selected.clear(), this.options.invalidate(), this.options.onSelectionChange?.());
  }
  primary() {
    return this.show === 'none' || this.hidden
      ? null
      : this.show === 'nucleus'
        ? (this.nuclei ?? this.cells)
        : this.cells;
  }
  visibleRect(e) {
    let t = e.getTransform().inverse(),
      n = e.canvas.width,
      i = e.canvas.height,
      o = t.transformPoint(new DOMPoint(0, 0)),
      r = t.transformPoint(new DOMPoint(n, i));
    return [Math.min(o.x, r.x), Math.min(o.y, r.y), Math.max(o.x, r.x), Math.max(o.y, r.y)];
  }
  draw(e, t, n) {
    let i = this.primary();
    if (!i) return;
    let o = this.visibleRect(e);
    (e.save(), (e.lineJoin = 'round'));
    let r = i.meanSize * n >= de ? i.index.visible(o[0], o[1], o[2], o[3], this.scratch) : null;
    (r && r.length <= he
      ? (this.paintOutlines(e, i, r, n, 1 / n, 0, this.show === 'both' ? this.nuclei : null),
        (this.lastStats = { drawn: 0, painted: 0, pending: 0, fallback: 0 }))
      : ((this.lastStats = this.tiles.draw(e, n, o, ye)),
        this.lastStats.pending > 0 && this.options.invalidate()),
      this.drawSelection(e, i, n),
      e.restore());
  }
  paintTile(e, t, n) {
    let i = this.primary();
    if (!i) return;
    let o = 3 / t,
      r = [n[0] - o, n[1] - o, n[2] + o, n[3] + o],
      s = i.index.visible(r[0], r[1], r[2], r[3], []);
    e.lineJoin = 'round';
    let a = i.meanSize * t;
    if (a < me) {
      this.paintDots(e, i, s, t, a);
      return;
    }
    let u = Math.min(1 / ge, (w * a) / 4) / t;
    this.paintOutlines(
      e,
      i,
      s,
      t,
      u,
      (a < G ? a / 2 : Math.min(2, Math.max(be, a / 10))) / t,
      a >= fe && this.show === 'both' ? this.nuclei : null,
      r,
      a < G
    );
  }
  groupByBucket(e, t, n) {
    let i = new Map(),
      o = n * 4294967296;
    for (let r = 0; r < t.length; r++) {
      let s = t[r];
      if (n < 1 && Math.imul(s, 2654435761) >>> 0 >= o) continue;
      let a = e.set.rows[s],
        u = a >= 0 ? this.plan.bucket[a] : 0;
      if (u === 0) continue;
      let d = i.get(u);
      d ? d.push(s) : i.set(u, [s]);
    }
    return i;
  }
  paintDots(e, t, n, i, o) {
    let r = Math.min(1, pe / Math.max(1, n.length)),
      s = this.groupByBucket(t, n, r),
      a = this.plan.fill,
      u = ((a ? 0.8 * this.opacity + w / 2 : w * 0.62) * o * o) / r,
      d = Math.max(1, Math.sqrt(u / J)),
      m = Math.min(J, u / (d * d)),
      c = d / i,
      h = t.set === this.nuclei?.set ? F : this.outlineColor;
    e.globalAlpha = m;
    for (let [f, p] of s) {
      ((e.fillStyle = a ? this.plan.colors[f - 1] : h), e.beginPath());
      for (let y of p) {
        let g = y * 4,
          b = t.set.bounds;
        e.rect((b[g] + b[g + 2]) / 2 - c / 2, (b[g + 1] + b[g + 3]) / 2 - c / 2, c, c);
      }
      e.fill();
    }
  }
  paintOutlines(e, t, n, i, o, r, s, a, u = !1) {
    let d = this.groupByBucket(t, n, 1),
      m = this.plan.fill,
      c = t.set === this.nuclei?.set ? F : this.outlineColor;
    e.lineWidth = o;
    for (let [h, f] of d)
      for (let p = 0; p < f.length; p += Z) {
        let y = new Path2D(),
          g = Math.min(f.length, p + Z);
        for (let b = p; b < g; b++) this.tracePolygon(y, t.set, f[b], r);
        if (u) {
          ((e.globalAlpha = Math.min(0.95, (m ? 0.8 * this.opacity + w / 2 : w * 0.62) / 0.785)),
            (e.fillStyle = m ? this.plan.colors[h - 1] : c),
            e.fill(y));
          continue;
        }
        (m && ((e.globalAlpha = this.opacity), (e.fillStyle = this.plan.colors[h - 1]), e.fill(y)),
          (e.globalAlpha = m ? 0.85 : 0.9),
          (e.strokeStyle = c),
          e.stroke(y));
      }
    s && this.paintNuclei(e, s, i, a ?? this.windowOf(e));
  }
  windowOf(e) {
    return this.visibleRect(e);
  }
  paintNuclei(e, t, n, i) {
    let o = t.index.visible(i[0], i[1], i[2], i[3], []),
      r = new Path2D();
    for (let s of o) {
      let a = t.set.rows[s];
      (a >= 0 && this.plan.bucket[a] === 0) || this.tracePolygon(r, t.set, s);
    }
    ((e.globalAlpha = 0.9), (e.lineWidth = 1 / n), (e.strokeStyle = F), e.stroke(r));
  }
  tracePolygon(e, t, n, i = 0) {
    let o = t.offsets[n],
      r = t.offsets[n + 1],
      s = t.xy[o * 2],
      a = t.xy[o * 2 + 1];
    e.moveTo(s, a);
    let u = i * i;
    for (let d = o + 1; d < r; d++) {
      let m = t.xy[d * 2],
        c = t.xy[d * 2 + 1];
      (m - s) * (m - s) + (c - a) * (c - a) < u || (e.lineTo(m, c), (s = m), (a = c));
    }
    e.closePath();
  }
  drawSelection(e, t, n) {
    if (this.selected.size === 0) return;
    let i = new Path2D();
    for (let o of this.selected) {
      let r = t.polygonOfRow.get(o);
      r !== void 0 && this.tracePolygon(i, t.set, r);
    }
    ((e.globalAlpha = 1), (e.lineWidth = 2.5 / n), (e.strokeStyle = ce), e.stroke(i));
  }
  pick(e, t) {
    let n = this.primary();
    if (!n) return -1;
    let i = n.index.visible(e, t, e, t, []);
    for (let o of i) {
      let r = n.set.rows[o];
      if (!(r < 0 || this.plan.bucket[r] === 0) && K(n.set, o, e, t)) return r;
    }
    return -1;
  }
  onClick(e, t) {
    let n = this.pick(e.x, e.y);
    return n < 0
      ? (!t.shiftKey && !t.ctrlKey && !t.metaKey && this.clearSelection(), !1)
      : (this.select([n], t.shiftKey || t.ctrlKey || t.metaKey ? 'toggle' : 'replace'), !0);
  }
  describe(e) {
    let t = this.pick(e.x, e.y);
    return t < 0 ? void 0 : this.options.describeRow?.(t);
  }
};
var Q = ['#ff9f43', '#1dd1a1', '#ff6b9d', '#a29bfe', '#feca57', '#48dbfb'],
  E = l => `Not found: ${l.path}`,
  P = class {
    constructor(e, t) {
      this.host = e;
      this.pixelSizeUm = t;
      this.entries = [];
      this.configuredTables = [];
      this.configuredNuclei = [];
      this.counter = 0;
      this.message = null;
    }
    uniqueName(e, t) {
      let n = e,
        i = 2;
      for (; t.includes(n);) n = `${e} (${i++})`;
      return n;
    }
    makeEntry(e, t, n) {
      let i = {
        id: `set-${++this.counter}`,
        name: this.uniqueName(
          t,
          this.entries.map(o => o.name)
        ),
        file: e,
        origin: n,
        state: e && !e.found ? 'missing' : 'available',
        detail: e && !e.found ? E(e) : '',
        color: Q[this.entries.length % Q.length],
        visible: !0,
        segmentation: null,
        tables: [],
        tableMessage: null,
      };
      return (this.entries.push(i), i);
    }
    makeTable(e, t, n, i, o) {
      let r = {
        id: `table-${++this.counter}`,
        kind: i,
        name: this.uniqueName(
          t.name,
          e.tables.map(s => s.name)
        ),
        file: t,
        origin: n,
        state: o?.state ?? (t.found ? 'available' : 'missing'),
        detail: o?.detail ?? (t.found ? '' : E(t)),
        columns: [],
      };
      return (e.tables.push(r), r);
    }
    addNative(e, t, n, i) {
      let o = this.makeEntry(null, e, 'native');
      if (
        ((o.color = _),
        (o.state = 'loaded'),
        this.attach(o, t.table, t.cells, t.nuclei, n),
        t.nuclei)
      ) {
        let r = this.makeTable(
          o,
          i ?? {
            name: 'nucleus_boundaries',
            kind: 'boundaries',
            path: 'nucleus_boundaries.parquet',
            found: !0,
          },
          'native',
          'nuclei',
          { state: 'loaded', detail: `${t.nuclei.count.toLocaleString()} nuclei` }
        );
        (o.tables.splice(o.tables.indexOf(r), 1), o.tables.splice(1, 0, r));
      }
      (this.entries.splice(this.entries.indexOf(o), 1), this.entries.unshift(o));
    }
    addConfigured(e) {
      for (let t of e)
        t.kind === 'table'
          ? this.configuredTables.push(t)
          : t.parent
            ? this.configuredNuclei.push(t)
            : this.makeEntry(t, t.name, 'settings');
    }
    attach(e, t, n, i, o) {
      let r = new x({
          cells: n,
          nuclei: i,
          rowCount: t.count,
          outline: e.color,
          invalidate: () => this.host.requestRender(),
          onSelectionChange: () => this.selectionChanged(e),
          describeRow: a => {
            let u = v(t, s.getState().metric);
            return u
              ? `${e.name} \xB7 ${t.ids[a]} \xB7 ${u.name} ${C(u, a)}`
              : `${e.name} \xB7 ${t.ids[a]}`;
          },
        }),
        s = new k(t, r, () => this.host.notify(), o);
      ((e.segmentation = { table: t, layer: r, controller: s }),
        (e.tables = []),
        e.origin === 'native' &&
          this.makeTable(
            e,
            { name: 'cells', kind: 'table', path: 'cells.parquet', found: !0 },
            'native',
            'table',
            { state: 'loaded', detail: `${t.count.toLocaleString()} cells` }
          ));
      for (let a of this.configuredTables)
        a.parent === e.name && this.makeTable(e, a, 'settings', 'table');
      for (let a of this.configuredNuclei)
        a.parent === e.name && this.makeTable(e, a, 'settings', 'nuclei');
      (r.setHidden(!e.visible), this.host.addOverlay(r));
    }
    selectionChanged(e) {
      if (e.segmentation && e.segmentation.layer.selectedRows().length > 0)
        for (let t of this.entries) t !== e && t.segmentation?.layer.clearSelection();
      this.host.notify();
    }
    getState() {
      return {
        native: this.entries.find(e => e.origin === 'native')?.segmentation?.controller.getState(),
        sources: this.entries
          .filter(e => e.file && e.origin !== 'native')
          .map(e => ({ path: e.file.path, origin: e.origin, loaded: e.state === 'loaded' })),
        tables: this.entries.flatMap(e =>
          e.tables
            .filter(t => t.origin !== 'native')
            .map(t => ({
              set: e.name,
              path: t.file.path,
              origin: t.origin,
              loaded: t.state === 'loaded',
              kind: t.kind,
            }))
        ),
      };
    }
    async restore(e) {
      for (let t of e?.sources ?? [])
        try {
          let n =
            t.origin === 'settings'
              ? this.entries.find(i => i.origin === 'settings' && i.file?.path === t.path)
              : void 0;
          if (!n && t.origin === 'added') {
            let i = await this.host.resolve(t.path);
            n = this.makeEntry({ ...i, kind: 'boundaries' }, i.name, 'added');
          }
          n && t.loaded && (await this.load(n.id));
        } catch {}
      for (let t of e?.tables ?? [])
        try {
          let n = this.entries.find(o => o.name === t.set && o.segmentation);
          if (!n) continue;
          let i = n.tables.find(o => o.file.path === t.path);
          if (!i && t.origin === 'added') {
            let o = await this.host.resolve(t.path);
            i = this.makeTable(n, o, 'added', t.kind ?? 'unknown');
          }
          i && t.loaded && (await this.loadTable(n, i));
        } catch {}
      this.host.notify();
    }
    async load(e) {
      let t = this.entries.find(n => n.id === e);
      if (!(!t?.file || t.state === 'loading' || t.state === 'loaded' || !t.file.found)) {
        ((this.message = null),
          (t.state = 'loading'),
          (t.detail = 'Loading\u2026'),
          this.host.notify());
        try {
          let n = await this.host.load({ ...t.file, kind: 'boundaries' });
          if (n.kind !== 'boundaries')
            throw new Error('This file is a table, not a boundaries file.');
          (this.attach(t, n.table, n.cells, null),
            (t.state = 'loaded'),
            (t.detail = `${n.table.count.toLocaleString()} cells`));
        } catch (n) {
          ((t.state = 'error'), (t.detail = n instanceof Error ? n.message : String(n)));
        }
        this.host.notify();
      }
    }
    async loadTable(e, t) {
      if (!(!e.segmentation || t.state === 'loading' || t.state === 'loaded' || !t.file.found)) {
        ((e.tableMessage = null),
          (t.state = 'loading'),
          (t.detail = 'Loading\u2026'),
          this.host.notify());
        try {
          let n = t.kind === 'nuclei' ? 'boundaries' : t.kind === 'table' ? 'table' : 'unknown',
            i = await this.host.load({ ...t.file, kind: n }),
            o = e.segmentation;
          if (!o) throw new Error('This cell set was removed.');
          if (i.kind === 'table') {
            t.kind = 'table';
            let r = U(o.table, i.table, t.name);
            if (r.matched === 0)
              throw new Error(`None of its ${r.total.toLocaleString()} cell ids match ${e.name}.`);
            ((t.columns = r.added),
              (t.state = 'loaded'),
              (t.detail = `${r.added.length} columns \xB7 ${r.matched.toLocaleString()} of ${r.total.toLocaleString()} cells matched`));
          } else {
            t.kind = 'nuclei';
            let r = i.cells,
              s = 0;
            for (let a = 0; a < r.count; a++) {
              let u = o.table.rowOfId.get(i.table.ids[a]) ?? -1;
              ((r.rows[a] = u), u >= 0 && s++);
            }
            if (s === 0)
              throw new Error(`None of its ${r.count.toLocaleString()} cell ids match ${e.name}.`);
            for (let a of e.tables)
              a !== t && a.kind === 'nuclei' && a.state === 'loaded' && this.unloadTable(e, a);
            (o.layer.setNuclei(r),
              (t.state = 'loaded'),
              (t.detail = `${r.count.toLocaleString()} nuclei \xB7 ${s.toLocaleString()} matched`));
          }
        } catch (n) {
          ((t.state = 'error'), (t.detail = n instanceof Error ? n.message : String(n)));
        }
        this.host.notify();
      }
    }
    unloadTable(e, t) {
      (e.segmentation &&
        t.kind === 'nuclei' &&
        t.state === 'loaded' &&
        e.segmentation.layer.setNuclei(null),
        e.segmentation &&
          t.columns.length &&
          (X(e.segmentation.table, t.columns), e.segmentation.controller.forgetMetrics(t.columns)),
        (t.columns = []),
        (t.state = t.file.found ? 'available' : 'missing'),
        (t.detail = t.file.found ? '' : E(t.file)));
    }
    removeTable(e, t) {
      let n = e.tables.find(i => i.id === t);
      !n ||
        n.origin === 'native' ||
        (this.unloadTable(e, n),
        n.origin === 'added' && e.tables.splice(e.tables.indexOf(n), 1),
        this.host.notify());
    }
    removeSet(e) {
      e.origin !== 'native' &&
        (e.segmentation && (this.host.removeOverlay(e.segmentation.layer), (e.segmentation = null)),
        (e.tables = []),
        e.origin === 'added'
          ? this.entries.splice(this.entries.indexOf(e), 1)
          : ((e.state = e.file?.found === !1 ? 'missing' : 'available'),
            (e.detail = e.file?.found === !1 ? E(e.file) : '')),
        this.host.notify());
    }
    async addBoundaries(e) {
      this.message = null;
      try {
        let t = await e;
        if (!t) return;
        let n = this.makeEntry({ ...t, kind: 'boundaries' }, t.name, 'added');
        (this.host.notify(), await this.load(n.id));
      } catch (t) {
        ((this.message = t instanceof Error ? t.message : String(t)), this.host.notify());
      }
    }
    async addTable(e, t) {
      e.tableMessage = null;
      try {
        let n = await t;
        if (!n) return;
        let i = this.makeTable(e, n, 'added', 'unknown');
        (this.host.notify(), await this.loadTable(e, i));
      } catch (n) {
        ((e.tableMessage = n instanceof Error ? n.message : String(n)), this.host.notify());
      }
    }
    tableRows(e) {
      return e.tables.map(t => ({
        id: t.id,
        name: t.name,
        kind: t.kind === 'nuclei' ? 'nuclei' : 'table',
        path: t.file.path,
        origin: t.origin,
        state: t.state,
        detail: t.detail,
      }));
    }
    setModel(e) {
      let t = e.segmentation;
      return {
        id: e.id,
        name: e.name,
        path: e.file?.path ?? 'This bundle',
        origin: e.origin,
        color: e.color,
        visible: e.visible,
        count: t.table.count,
        tables: this.tableRows(e),
        tableMessage: e.tableMessage,
        view: t.controller.snapshot(),
        setVisible: n => {
          ((e.visible = n), t.layer.setHidden(!n), this.host.notify());
        },
        setColor: n => {
          ((e.color = n), t.layer.setOutline(n), this.host.notify());
        },
        remove: () => this.removeSet(e),
        addTable: n => {
          n.trim() && this.addTable(e, this.host.resolve(n));
        },
        browseTable: () => {
          this.addTable(e, this.host.browse());
        },
        loadTable: n => {
          let i = e.tables.find(o => o.id === n);
          i && this.loadTable(e, i);
        },
        removeTable: n => this.removeTable(e, n),
      };
    }
    snapshot(e) {
      let t = this.entries
        .filter(n => !n.segmentation && n.origin !== 'native')
        .map(n => ({
          id: n.id,
          name: n.name,
          path: n.file?.path ?? '',
          origin: n.origin,
          state: n.state === 'loaded' ? 'available' : n.state,
          detail: n.detail,
        }));
      return {
        status: e,
        sets: this.entries.filter(n => n.segmentation).map(n => this.setModel(n)),
        pending: t,
        sourceMessage: this.message,
        addSource: n => {
          n.trim() && this.addBoundaries(this.host.resolve(n));
        },
        browseSource: () => {
          this.addBoundaries(this.host.browse());
        },
        loadSource: n => {
          this.load(n);
        },
        removeSource: n => {
          let i = this.entries.find(o => o.id === n);
          i?.origin === 'added' &&
            !i.segmentation &&
            (this.entries.splice(this.entries.indexOf(i), 1), this.host.notify());
        },
      };
    }
    clearSelection() {
      for (let e of this.entries) e.segmentation?.layer.clearSelection();
    }
  };
var L = class {
  constructor(e) {
    this.host = e;
    this.layers = [];
    this.canvas = null;
    this.handle = 0;
    this.pressed = null;
    this.redraw = () => this.scheduleRedraw();
    this.onMouseDown = e => {
      this.pressed = { x: e.clientX, y: e.clientY };
    };
    this.onClick = e => {
      let t = this.host.getImageElement(),
        n = e.target;
      if (!t || !n || !t.contains(n)) return;
      let i = this.pressed;
      if (i && Math.hypot(e.clientX - i.x, e.clientY - i.y) > 4) return;
      let o = this.geometry();
      if (!o) return;
      let r = {
          x: ((e.clientX - o.rect.left) * o.width) / o.rect.width,
          y: ((e.clientY - o.rect.top) * o.height) / o.rect.height,
        },
        s = !1;
      for (let a of [...this.layers].reverse())
        if (!a.isHidden() && a.onClick(r, e)) {
          s = !0;
          break;
        }
      s && (e.preventDefault(), e.stopPropagation(), this.scheduleRedraw());
    };
  }
  add(e) {
    (this.layers.length === 0 && this.attach(), this.layers.push(e), this.scheduleRedraw());
  }
  remove(e) {
    let t = this.layers.indexOf(e);
    (t >= 0 && this.layers.splice(t, 1),
      this.layers.length === 0 ? this.detach() : this.scheduleRedraw());
  }
  clear() {
    ((this.layers.length = 0), this.detach());
  }
  hasLayers() {
    return this.layers.length > 0;
  }
  scheduleRedraw() {
    !this.canvas ||
      this.handle ||
      (this.handle = requestAnimationFrame(() => {
        ((this.handle = 0), this.draw());
      }));
  }
  attach() {
    let e = document.createElement('canvas');
    ((e.className = 'cells-overlay'),
      document.body.appendChild(e),
      (this.canvas = e),
      window.addEventListener('scroll', this.redraw, !0),
      window.addEventListener('resize', this.redraw),
      document.addEventListener('mousedown', this.onMouseDown, !0),
      document.addEventListener('click', this.onClick, !0));
  }
  detach() {
    this.canvas &&
      (cancelAnimationFrame(this.handle),
      (this.handle = 0),
      window.removeEventListener('scroll', this.redraw, !0),
      window.removeEventListener('resize', this.redraw),
      document.removeEventListener('mousedown', this.onMouseDown, !0),
      document.removeEventListener('click', this.onClick, !0),
      this.canvas.remove(),
      (this.canvas = null));
  }
  geometry() {
    let e = this.host.getImageElement(),
      t = this.host.getImageSize();
    if (!e || !t || t.width <= 0 || t.height <= 0) return null;
    let n = e.getBoundingClientRect();
    return n.width > 0 && n.height > 0 ? { rect: n, width: t.width, height: t.height } : null;
  }
  draw() {
    let e = this.canvas,
      t = e?.getContext('2d');
    if (!e || !t) return;
    e.isConnected || document.body.appendChild(e);
    let n = window.devicePixelRatio || 1,
      i = window.innerWidth,
      o = window.innerHeight;
    ((e.width !== Math.round(i * n) || e.height !== Math.round(o * n)) &&
      ((e.width = Math.round(i * n)),
      (e.height = Math.round(o * n)),
      (e.style.width = `${i}px`),
      (e.style.height = `${o}px`)),
      t.setTransform(1, 0, 0, 1, 0, 0),
      t.clearRect(0, 0, e.width, e.height));
    let r = this.geometry();
    if (!r) return;
    let s = (n * r.rect.width) / r.width;
    (t.setTransform(s, 0, 0, (n * r.rect.height) / r.height, n * r.rect.left, n * r.rect.top),
      t.save(),
      t.beginPath(),
      t.rect(0, 0, r.width, r.height),
      t.clip());
    for (let a of this.layers) a.isHidden() || a.draw(t, null, s);
    t.restore();
  }
};
function ee(l, e) {
  if (!e) return 1;
  let t = e.width / l.width,
    n = e.height / l.height;
  if (!(Math.abs(t - n) <= 0.01 * Math.max(t, n)))
    throw new Error(
      `The mask is ${l.width} \xD7 ${l.height} pixels but the image is ${e.width} \xD7 ${e.height}, so they do not line up.`
    );
  return (t + n) / 2;
}
var ve = 'This image has no micron scale, so cell coordinates are read as pixels.',
  te = class {
    constructor(e) {
      this.host = e;
      this.workspace = null;
      this.resource = null;
      this.requests = new Map();
      this.counter = 0;
      this.overlay = new L(e);
    }
    hasWorkspace() {
      return this.workspace !== null;
    }
    redraw() {
      this.overlay.scheduleRedraw();
    }
    setResource(e) {
      e !== this.resource &&
        ((this.resource = e), (this.workspace = null), this.overlay.clear(), this.host.onChange());
    }
    onHostFile(e) {
      let t = this.requests.get(e.requestId);
      (this.requests.delete(e.requestId),
        t &&
          (e.error
            ? t.reject(new Error(e.error))
            : t.resolve(e.cancelled || !e.spec ? null : e.spec)));
    }
    onConfigured(e, t) {
      e !== this.resource ||
        t.length === 0 ||
        (this.ensure().addConfigured(t), this.host.onChange());
    }
    dispose() {
      this.overlay.clear();
    }
    ask(e, t = '') {
      return new Promise((n, i) => {
        let o = ++this.counter;
        (this.requests.set(o, { resolve: n, reject: i }),
          this.host.postMessage(
            e === 'resolveCell' ? { type: e, requestId: o, text: t } : { type: e, requestId: o }
          ));
      });
    }
    ensure() {
      if (this.workspace) return this.workspace;
      let e = this.host.getMicronsPerPixel() ?? 1,
        t = {
          load: async n =>
            (await import('./xenium-cells-PKF3TV7J.js')).loadCellSource(
              { src: n.src, bytes: n.bytes, kind: n.kind, name: n.path },
              e,
              {
                idColumns: this.host.getIdColumns(),
                maskScale: (i, o) => ee({ width: i, height: o }, this.host.getImageSize()),
              }
            ),
          resolve: async n => {
            let i = await this.ask('resolveCell', n);
            if (!i) throw new Error('Cancelled');
            return i;
          },
          browse: () => this.ask('browseCell'),
          addOverlay: n => this.overlay.add(n),
          removeOverlay: n => this.overlay.remove(n),
          requestRender: () => this.overlay.scheduleRedraw(),
          notify: () => this.host.onChange(),
        };
      return ((this.workspace = new P(t, e)), this.workspace);
    }
    model() {
      return this.workspace
        ? this.workspace.snapshot(null)
        : {
            status: this.host.getMicronsPerPixel() === null ? ve : null,
            sets: [],
            pending: [],
            sourceMessage: null,
            addSource: e => this.ensure().snapshot(null).addSource(e),
            browseSource: () => this.ensure().snapshot(null).browseSource(),
            loadSource: () => {},
            removeSource: () => {},
          };
    }
  };
export { te as ImageCells };
