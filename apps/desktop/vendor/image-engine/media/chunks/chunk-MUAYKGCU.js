function r(a, s, p) {
  for (let t = 0; t < a.length; t += 524288) p(a.subarray(t, t + 524288), s);
}
export { r as a };
