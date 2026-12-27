function f(g) {
  let { data: s, channels: u, isFloat: c, pivot: t, settings: e, stats: o, nodata: r } = g,
    i = s.slice(),
    m = u === 2 ? 2 : 0;
  for (let n = 0; n < i.length; n++) (m && n % m === 1) || (i[n] = t - s[n]);
  let d = (n, l) => ({ min: l - n.max, max: l - n.min }),
    a = e.normalization,
    p = e.normalizedFloatMode && !c ? 1 : t;
  return {
    data: i,
    settings:
      a?.min !== void 0 && a.max !== void 0 ? { ...e, normalization: { ...a, ...d(a, p) } } : e,
    stats: o && d(o, t),
    nodata: r === void 0 ? void 0 : t - r,
  };
}
export { f as a };
