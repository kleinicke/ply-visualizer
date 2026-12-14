var M = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4, 0, 0, 8, 8, 8],
  O = new Set([330, 34665, 34853, 40965]);
async function F(r, n) {
  let h = r.total;
  if (h < 16) return null;
  await r.whenAvailable(16);
  let o = r.bytes;
  if (!o) return null;
  let i = new DataView(o.buffer, o.byteOffset, o.byteLength),
    s = i.getUint16(0);
  if (s !== 18761 && s !== 19789) return null;
  let f = s === 18761,
    x = i.getUint16(2, f),
    t = x === 43;
  if ((!t && x !== 42) || (t && (i.getUint16(4, f) !== 8 || i.getUint16(6, f) !== 0))) return null;
  let a = g => {
      if (!t) return i.getUint32(g, f);
      let b = i.getBigUint64(g, f);
      return b > BigInt(Number.MAX_SAFE_INTEGER) ? Number.POSITIVE_INFINITY : Number(b);
    },
    l = a(t ? 8 : 4),
    c = t ? 8 : 2,
    d = t ? 20 : 12,
    U = t ? 8 : 4;
  if (l < (t ? 16 : 8) || l + c > h) return null;
  let e = n && l >= o.length ? l : 0;
  if (e && h - e > 4 * 1024 * 1024) return null;
  let u = e ? await n(e) : o;
  e && (i = new DataView(u.buffer, u.byteOffset, u.byteLength));
  let A = l - e;
  if (A + c > u.length) return null;
  e || (await r.whenAvailable(l + c));
  let y = t ? a(A) : i.getUint16(A, f);
  if (!Number.isFinite(y) || y === 0 || y > 4096) return null;
  let w = l + c + y * d + U;
  if (w > h || w - e > u.length) return null;
  e || (await r.whenAvailable(w));
  let m = w,
    I = !0,
    E = l >= 512 * 1024 ? [] : null;
  for (let g = 0; g < y; g++) {
    let b = A + c + g * d,
      p = i.getUint16(b, f),
      S = i.getUint16(b + 2, f),
      P = t ? a(b + 4) : i.getUint32(b + 4, f),
      v = M[S] || 0;
    if (!v || !Number.isFinite(P)) return null;
    (O.has(p) || S === 13 || S === 18) && (I = !1);
    let T = P * v;
    if (T > U) {
      let R = b + (t ? 12 : 8),
        N = a(R);
      (N < w && (E = null), E?.push(R + e));
      let B = N + T;
      if (!Number.isFinite(B) || B > h) return null;
      m = Math.max(m, B);
    }
  }
  return m - e > u.length || (e && !E) || (a(w - e - U) !== 0 && (I = !1), e && !I)
    ? null
    : {
        needed: m,
        singleImage: I,
        metadata: () => {
          if (!I || !E || m - l > 4 * 1024 * 1024) return o.subarray(0, m);
          let g = t ? 16 : 8,
            b = l - g,
            p = new Uint8Array(m - b);
          (p.set(o.subarray(0, g)), p.set(u.subarray(A, m - e), g));
          let S = new DataView(p.buffer),
            P = (v, T) => {
              t ? S.setBigUint64(v, BigInt(T), f) : S.setUint32(v, T, f);
            };
          P(t ? 8 : 4, g);
          for (let v of E) P(v - b, a(v - e) - b);
          return p;
        },
        tailOffset: e,
        headerBytes: t ? 16 : 8,
      };
}
async function j(r) {
  let n = await F({
    bytes: r,
    total: r.length,
    received: r.length,
    error: null,
    whenAvailable: () => Promise.resolve(),
  });
  return n?.singleImage ? n.metadata() : r;
}
function D(r, n) {
  return L(n, 1, () => r);
}
function V(r, n, h) {
  if (!Number.isInteger(n) || n < 1 || n > r.size) throw new RangeError('Invalid range count');
  return L(r.size, n, (o, i, s) => r.stream(o, i, s), h);
}
function L(r, n, h, o) {
  let i = [],
    s = {
      total: r,
      received: 0,
      bytes: new Uint8Array(r),
      error: null,
      whenAvailable(t) {
        return this.error
          ? Promise.reject(this.error)
          : this.received >= Math.min(t, this.total)
            ? Promise.resolve()
            : new Promise((a, l) => i.push({ end: t, resolve: a, reject: l }));
      },
    },
    f = () => {
      for (let t = i.length - 1; t >= 0; t--) {
        let a = i[t];
        if (s.error) a.reject(s.error);
        else if (s.received >= Math.min(a.end, r)) a.resolve();
        else continue;
        i.splice(t, 1);
      }
    },
    x = (async () => {
      let t = s.bytes,
        a = new AbortController(),
        l = () => a.abort(),
        c = Array.from({ length: n }, (e, u) => ({
          start: Math.floor((u * r) / n),
          end: Math.floor(((u + 1) * r) / n),
          filled: 0,
        })),
        d = 0,
        U = async e => {
          let u = e.end - e.start,
            A = (await h(e.start, u, a.signal)).getReader(),
            y = () => {
              A.cancel().catch(() => {});
            };
          a.signal.addEventListener('abort', y, { once: !0 });
          try {
            for (a.signal.throwIfAborted(); ;) {
              let { done: w, value: m } = await A.read();
              if ((a.signal.throwIfAborted(), w)) break;
              if (e.filled + m.byteLength > u) throw new Error('image grew while it was read');
              if ((t.set(m, e.start + e.filled), (e.filled += m.byteLength), c[d] === e)) {
                for (; d < n && c[d].start + c[d].filled === c[d].end;) d++;
                ((s.received = d === n ? r : c[d].start + c[d].filled), f());
              }
            }
            if (e.filled !== u) throw new Error('image shrank while it was read');
          } catch (w) {
            throw (y(), w);
          } finally {
            a.signal.removeEventListener('abort', y);
          }
        };
      try {
        return (
          o?.throwIfAborted(),
          o?.addEventListener('abort', l, { once: !0 }),
          await Promise.all(c.map(U)),
          t.buffer
        );
      } catch (e) {
        throw (l(), (s.error = e instanceof Error ? e : new Error(String(e))), f(), s.error);
      } finally {
        o?.removeEventListener('abort', l);
      }
    })();
  return { stream: s, done: x };
}
async function Y(r, n) {
  let [{ buffer: h, readEnd: o }, i] = await Promise.all([
    r.done.then(s => ({ buffer: s, readEnd: performance.now() })),
    n(r.stream),
  ]);
  return { buffer: h, readEnd: o, decoded: i, decodeTailMs: performance.now() - o };
}
export { F as a, j as b, D as c, V as d, Y as e };
