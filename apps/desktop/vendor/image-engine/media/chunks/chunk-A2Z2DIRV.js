function p(t) {
  if (!t) return [];
  let r;
  try {
    r = JSON.parse(t);
  } catch {
    return [];
  }
  return Array.isArray(r)
    ? r
        .filter(n => !!n && typeof n == 'object')
        .map(n => ({
          index: Number(n.index) || 0,
          ...(n.generated === !0 ? { generated: !0 } : {}),
          ...(n.lineArt === !0 ? { lineArt: !0 } : {}),
          width: Number(n.width) || 0,
          height: Number(n.height) || 0,
          samplesPerPixel: Number(n.samplesPerPixel) || 1,
          subfileType: Number(n.subfileType) || 0,
          kind: n.kind === 'overview' || n.kind === 'mask' ? n.kind : 'image',
          parent: n.parent === null || n.parent === void 0 ? null : Number(n.parent),
          reduction: Math.max(1, Number(n.reduction) || 1),
          subIfdCount: Number(n.subIfdCount) || 0,
          blockWidth: Math.max(1, Number(n.blockWidth) || Number(n.width) || 1),
          blockHeight: Math.max(1, Number(n.blockHeight) || Number(n.height) || 1),
        }))
    : [];
}
function x(t) {
  return Array.isArray(t) ? t.filter(r => r.kind === 'image') : [];
}
function l(t, r) {
  if (!Array.isArray(t)) return [];
  let n = t.find(o => o.index === r && o.kind === 'image');
  if (!n) return [];
  let i = t
    .filter(o => o.kind === 'overview' && o.parent === n.index)
    .sort((o, a) => a.width - o.width);
  return [n, ...i];
}
function k(t, r) {
  if (!Array.isArray(t)) return r;
  let n = t.find(i => i.index === r);
  return n ? (n.kind === 'image' ? n.index : (n.parent ?? n.index)) : r;
}
function P(t) {
  return Array.isArray(t) && t.some(r => r.kind === 'overview');
}
function m(t, r, n, i = 1) {
  let o = l(t, r);
  if (o.length === 0) return null;
  if (!Number.isFinite(n) || n <= 0) return o[0];
  let a = n * i,
    h = o[0];
  for (let e of o) e.width >= a && (h = e);
  return h;
}
var b = 4e7,
  g = 5e7;
function w(t, r, n, i, o = 1, a = b) {
  let h = l(t, r);
  if (h.length === 0) return null;
  let e = h[0];
  if (i(e.width, e.height) && e.width * e.height <= a) return e;
  let u = m(t, r, n, o) ?? e,
    s = Math.max(0, h.indexOf(u));
  for (let f of h.slice(s)) if (i(f.width, f.height)) return f;
  return null;
}
function T(t, r, n, i, o = b) {
  let a = w(t, r, n, i, 1, o),
    h = l(t, r),
    e = h[0];
  return !e || e.width * e.height <= g ? a : [...h].reverse().find(u => i(u.width, u.height)) || a;
}
function y(t, r, n, i, o, a = 1 / 0) {
  let h = l(t, r),
    e = h.find(s => s.index === n),
    u = m(t, r, i);
  if (!e || !u) return null;
  if (u.width > e.width) {
    let s = h.find(f => f.width <= u.width && f.width * f.height <= a && o(f.width, f.height));
    return s && s.width > e.width ? s : null;
  }
  return u.width * 2 <= e.width ? u : null;
}
function E(t) {
  return `${t.reduction <= 1 ? 'Full' : `1/${t.reduction}`} \xB7 ${t.width}x${t.height}`;
}
function A(t, r = !1) {
  let n = t.find(e => e.generated),
    i = n && t.find(e => e.index === n.parent);
  if (!n || !i) return t;
  let o = i.blockWidth === i.width;
  if (!o && n.lineArt) return t;
  let a = e => {
      let u = i.blockHeight;
      if (o && !n.lineArt) {
        for (; u % e && 2 * u * i.width <= 8e6;) u *= 2;
        for (; u < 64 && 2 * u * i.width <= 1048576;) u *= 2;
      }
      return u;
    },
    h = [];
  for (let e = 2; e < n.reduction; e *= 2) {
    let u = a(e);
    u % e !== 0 ||
      (!o && i.blockWidth % e !== 0) ||
      h.push({
        ...i,
        index: -e,
        parent: i.index,
        kind: 'overview',
        generated: !0,
        sourceIndex: i.index,
        reduction: e,
        width: Math.ceil(i.width / e),
        height: Math.ceil(i.height / e),
        blockWidth: Math.ceil(i.blockWidth / e),
        blockHeight: u / e,
      });
  }
  return [...t, ...h].map(e =>
    o && (e === i || e.sourceIndex !== void 0)
      ? {
          ...e,
          blockWidth: Math.min(r ? 1024 : 2048, e.width),
          blockHeight: e === i ? a(1) : e.blockHeight,
        }
      : e
  );
}
function v(t, r = 0, n = 1) {
  let i = new Map();
  for (let e of t) {
    let u = i.get(e.y);
    if (!u) i.set(e.y, { ...e });
    else {
      let s = Math.max(u.x + u.width, e.x + e.width);
      ((u.x = Math.min(u.x, e.x)), (u.width = s - u.x));
    }
  }
  let o = [...i.values()];
  if (!r || o.length <= 2) return o;
  let a = [o[0]];
  i.delete(o[0].y);
  let h = new Map([...i.values()].map(e => [e.y + e.height, e]));
  for (let e of o) {
    if (!i.delete(e.y)) continue;
    h.delete(e.y + e.height);
    let u = Math.min(4e6 / (r * n), 524288 / (e.width * n * n)),
      s = f => f && f.x === e.x && f.width === e.width && e.height + f.height <= u;
    for (;;) {
      let f = i.get(e.y + e.height),
        c = h.get(e.y),
        d = s(f) ? f : s(c) ? c : void 0;
      if (!d) break;
      (i.delete(d.y), h.delete(d.y + d.height), (e.y = Math.min(e.y, d.y)), (e.height += d.height));
    }
    a.push(e);
  }
  return a;
}
function _(t, r) {
  let n = performance.now() + t,
    i,
    o = () => {
      (window.clearTimeout(e), i !== void 0 && window.cancelAnimationFrame(i));
    },
    a = () => {
      (o(), r());
    },
    h = () => {
      performance.now() >= n ? a() : (i = window.requestAnimationFrame(h));
    },
    e = window.setTimeout(a, t);
  return (t <= 32 && (i = window.requestAnimationFrame(h)), o);
}
export {
  p as a,
  x as b,
  l as c,
  k as d,
  P as e,
  m as f,
  b as g,
  g as h,
  w as i,
  T as j,
  y as k,
  E as l,
  A as m,
  v as n,
  _ as o,
};
