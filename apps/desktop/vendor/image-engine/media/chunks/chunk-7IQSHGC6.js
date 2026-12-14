var t = /\[external-codec:([^\]]+)\]/;
function c(n) {
  let e = n instanceof Error ? n.message : String(n ?? '');
  return t.exec(e)?.[1] ?? null;
}
export { t as a, c as b };
