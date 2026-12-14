import { d as g } from './chunk-MKBZVUTJ.js';
var m = 8 * 1024 * 1024,
  b = 256 * 1024 * 1024,
  u = globalThis;
function p(e, r) {
  let t = u.__tiffSelectedRead;
  if (!t || t.uri !== e) return;
  delete u.__tiffSelectedRead;
  let { controller: o } = t,
    n = () => o.abort();
  return (r?.aborted ? n() : r?.addEventListener('abort', n, { once: !0 }), t.result);
}
function A(e, r) {
  if (!(!e || e.size < 64 * 1024 * 1024 || e.size > b) && e.parallelReads && e.parallelReads > 1)
    return g(e, e.parallelReads, r);
}
function h(e) {
  return {
    size: e.size,
    parallelReads: 4,
    stream: (r, t) => e.slice(r, r + t).stream(),
    async read(r, t, o) {
      o?.throwIfAborted();
      let n = await e.slice(r, r + t).arrayBuffer();
      if ((o?.throwIfAborted(), n.byteLength !== t)) throw new Error('Short file read');
      return new Uint8Array(n);
    },
  };
}
function R(e, r, t) {
  async function o(n, a, s) {
    let d = n + a - 1,
      i = await fetch(e, {
        headers: { Range: `bytes=${n}-${d}`, 'If-Match': t },
        mode: 'same-origin',
        redirect: 'error',
        signal: s,
      });
    if (
      i.status !== 206 ||
      !i.body ||
      i.headers.get('ETag') !== t ||
      i.headers.get('Content-Range') !== `bytes ${n}-${d}/${r}` ||
      Number(i.headers.get('Content-Length')) !== a
    )
      throw (
        await i.body?.cancel(),
        new Error('Selected file changed or returned an invalid range')
      );
    return i;
  }
  return {
    size: r,
    parallelReads: 2,
    async readRows(n, a, s, d, i) {
      let f = new URL('rows', e);
      f.search = new URLSearchParams({
        start: String(n),
        stride: String(a),
        width: String(s),
        count: String(d),
      }).toString();
      let c = await fetch(f, {
        headers: { 'If-Match': t },
        mode: 'same-origin',
        redirect: 'error',
        signal: i,
      });
      if (
        c.status !== 200 ||
        c.headers.get('ETag') !== t ||
        Number(c.headers.get('Content-Length')) !== s * d
      )
        throw (await c.body?.cancel(), new Error('Selected file changed or returned invalid rows'));
      return c.arrayBuffer();
    },
    async stream(n, a, s) {
      return (await o(n, a, s)).body;
    },
    async read(n, a, s) {
      return new Uint8Array(await (await o(n, a, s)).arrayBuffer());
    },
  };
}
var l;
function _(e, r, t, o, n) {
  let a = u.__tiffSelectedRead;
  (a && (a.uri !== e || a.tag !== o) && (a.controller.abort(), delete u.__tiffSelectedRead),
    (l = void 0),
    e?.startsWith('blob:') && r
      ? (l = { uri: e, file: r, header: n, source: h(r) })
      : o &&
        t &&
        Number.isSafeInteger(t) &&
        t > 0 &&
        new URLSearchParams(location.search).get('host') === 'jetbrains' &&
        e === new URL('../source', location.href).href &&
        (l = { uri: e, header: n, source: R(e, t, o) }));
}
function S(e) {
  return l?.uri === e ? l : void 0;
}
function E(e) {
  let r = S(e)?.source;
  return r && r.size < m ? r : void 0;
}
function T(e) {
  let r = S(e)?.source;
  return r && r.size > b ? r : void 0;
}
export { m as a, p as b, A as c, _ as d, S as e, E as f, T as g };
