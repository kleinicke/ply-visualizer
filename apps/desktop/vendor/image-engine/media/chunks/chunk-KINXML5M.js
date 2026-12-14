import { d as g } from './chunk-FNCECGTO.js';
var y = 8 * 1024 * 1024,
  b = 256 * 1024 * 1024,
  c = globalThis;
function p(e, r) {
  let t = c.__selectedSourceBytes;
  if (!(!t || t.uri !== e))
    return (
      delete c.__selectedSourceBytes,
      r?.aborted
        ? t.controller.abort()
        : r?.addEventListener('abort', () => t.controller.abort(), { once: !0 }),
      t.bytes
    );
}
function R(e, r) {
  let t = c.__tiffSelectedRead;
  if (!t || t.uri !== e) return;
  delete c.__tiffSelectedRead;
  let { controller: s } = t,
    n = () => s.abort();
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
    async read(r, t, s) {
      s?.throwIfAborted();
      let n = await e.slice(r, r + t).arrayBuffer();
      if ((s?.throwIfAborted(), n.byteLength !== t)) throw new Error('Short file read');
      return new Uint8Array(n);
    },
  };
}
function m(e, r, t) {
  async function s(n, o, a) {
    let d = n + o - 1,
      i = await fetch(e, {
        headers: { Range: `bytes=${n}-${d}`, 'If-Match': t },
        mode: 'same-origin',
        redirect: 'error',
        signal: a,
      });
    if (
      i.status !== 206 ||
      !i.body ||
      i.headers.get('ETag') !== t ||
      i.headers.get('Content-Range') !== `bytes ${n}-${d}/${r}` ||
      Number(i.headers.get('Content-Length')) !== o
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
    async readRows(n, o, a, d, i) {
      let f = new URL('rows', e);
      f.search = new URLSearchParams({
        start: String(n),
        stride: String(o),
        width: String(a),
        count: String(d),
      }).toString();
      let l = await fetch(f, {
        headers: { 'If-Match': t },
        mode: 'same-origin',
        redirect: 'error',
        signal: i,
      });
      if (
        l.status !== 200 ||
        l.headers.get('ETag') !== t ||
        Number(l.headers.get('Content-Length')) !== a * d
      )
        throw (await l.body?.cancel(), new Error('Selected file changed or returned invalid rows'));
      return l.arrayBuffer();
    },
    async stream(n, o, a) {
      return (await s(n, o, a)).body;
    },
    async read(n, o, a) {
      return new Uint8Array(await (await s(n, o, a)).arrayBuffer());
    },
  };
}
var u;
function B(e, r, t, s, n) {
  let o = c.__tiffSelectedRead;
  o && (o.uri !== e || o.tag !== s) && (o.controller.abort(), delete c.__tiffSelectedRead);
  let a = c.__selectedSourceBytes;
  (a && (a.uri !== e || a.tag !== s) && (a.controller.abort(), delete c.__selectedSourceBytes),
    (u = void 0),
    e?.startsWith('blob:') && r
      ? (u = { uri: e, file: r, header: n, source: h(r) })
      : s &&
        t &&
        Number.isSafeInteger(t) &&
        t > 0 &&
        new URLSearchParams(location.search).get('host') === 'jetbrains' &&
        e === new URL('../source', location.href).href &&
        (u = { uri: e, header: n, source: m(e, t, s) }));
}
function S(e) {
  return u?.uri === e ? u : void 0;
}
function E(e) {
  let r = S(e)?.source;
  return r && r.size < y ? r : void 0;
}
function T(e) {
  let r = S(e)?.source;
  return r && r.size > b ? r : void 0;
}
export { y as a, p as b, R as c, A as d, B as e, S as f, E as g, T as h };
