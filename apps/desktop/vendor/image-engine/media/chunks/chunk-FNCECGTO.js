var M = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8, 4, 0, 0, 8, 8, 8],
  F = new Set([330, 34665, 34853, 40965]);
async function L(r, s) {
  let b = r.total;
  if (b < 16) return null;
  await r.whenAvailable(16);
  let f = r.bytes;
  if (!f) return null;
  let n = new DataView(f.buffer, f.byteOffset, f.byteLength),
    g = n.getUint16(0);
  if (g !== 18761 && g !== 19789) return null;
  let a = g === 18761,
    B = n.getUint16(2, a),
    i = B === 43;
  if ((!i && B !== 42) || (i && (n.getUint16(4, a) !== 8 || n.getUint16(6, a) !== 0))) return null;
  let l = o => {
      if (!i) return n.getUint32(o, a);
      let d = n.getBigUint64(o, a);
      return d > BigInt(Number.MAX_SAFE_INTEGER) ? Number.POSITIVE_INFINITY : Number(d);
    },
    c = l(i ? 8 : 4),
    h = i ? 8 : 2,
    w = i ? 20 : 12,
    E = i ? 8 : 4;
  if (c < (i ? 16 : 8) || c + h > b) return null;
  let t = s && c >= f.length ? c : 0;
  if (t && b - t > 4 * 1024 * 1024) return null;
  let m = t ? await s(t) : f;
  t && (n = new DataView(m.buffer, m.byteOffset, m.byteLength));
  let A = c - t;
  if (A + h > m.length) return null;
  t || (await r.whenAvailable(c + h));
  let v = i ? l(A) : n.getUint16(A, a);
  if (!Number.isFinite(v) || v === 0 || v > 4096) return null;
  let S = c + h + v * w + E;
  if (S > b || S - t > m.length) return null;
  t || (await r.whenAvailable(S));
  let y = S,
    U = !0,
    e = c >= 512 * 1024 ? [] : null;
  for (let o = 0; o < v; o++) {
    let d = A + h + o * w,
      R = n.getUint16(d, a),
      p = n.getUint16(d + 2, a),
      P = i ? l(d + 4) : n.getUint32(d + 4, a),
      I = M[p] || 0;
    if (!I || !Number.isFinite(P)) return null;
    (F.has(R) || p === 13 || p === 18) && (U = !1);
    let T = P * I;
    if (T > E) {
      let _ = d + (i ? 12 : 8),
        N = l(_);
      (N < S && (e = null), e?.push(_ + t));
      let x = N + T;
      if (!Number.isFinite(x) || x > b) return null;
      y = Math.max(y, x);
    }
  }
  return y - t > m.length || (t && !e) || (l(S - t - E) !== 0 && (U = !1), t && !U)
    ? null
    : {
        needed: y,
        singleImage: U,
        metadata: () => {
          if (!U || !e || y - c > 4 * 1024 * 1024) return f.subarray(0, y);
          let o = i ? 16 : 8,
            d = c - o,
            R = new Uint8Array(y - d);
          (R.set(f.subarray(0, o)), R.set(m.subarray(A, y - t), o));
          let p = new DataView(R.buffer),
            P = (I, T) => {
              i ? p.setBigUint64(I, BigInt(T), a) : p.setUint32(I, T, a);
            };
          P(i ? 8 : 4, o);
          for (let I of e) P(I - d, l(I - t) - d);
          return R;
        },
        tailOffset: t,
        headerBytes: i ? 16 : 8,
      };
}
async function j(r) {
  let s = await L({
    bytes: r,
    total: r.length,
    received: r.length,
    error: null,
    whenAvailable: () => Promise.resolve(),
  });
  return s?.singleImage ? s.metadata() : (s && C(r)) || r;
}
var Y = 64 * 1024 * 1024,
  V = 1 << 20;
function C(r) {
  let s = r.length;
  if (s < 16) return null;
  let b = new DataView(r.buffer, r.byteOffset, r.byteLength),
    f = b.getUint16(0);
  if (f !== 18761 && f !== 19789) return null;
  let n = f === 18761,
    g = b.getUint16(2, n),
    a = g === 43;
  if (!a && g !== 42) return null;
  let B = a ? 16 : 8,
    i = a ? 8 : 2,
    l = a ? 20 : 12,
    c = a ? 8 : 4,
    h = e => {
      if (!a) return b.getUint32(e, n);
      let u = b.getBigUint64(e, n);
      return u > BigInt(Number.MAX_SAFE_INTEGER) ? Number.POSITIVE_INFINITY : Number(u);
    },
    w = e => (e + 7) & -8,
    E = [],
    t = new Set(),
    m = B;
  for (let e = h(a ? 8 : 4); e !== 0;) {
    if (!Number.isFinite(e) || e < B || e + i > s || t.has(e) || E.length >= V) return null;
    t.add(e);
    let u = a ? h(e) : b.getUint16(e, n);
    if (!Number.isFinite(u) || u === 0 || u > 4096) return null;
    let o = i + u * l + c;
    if (e + o > s) return null;
    let d = [];
    for (let R = 0; R < u; R++) {
      let p = e + i + R * l,
        P = b.getUint16(p, n),
        I = b.getUint16(p + 2, n),
        T = a ? h(p + 4) : b.getUint32(p + 4, n),
        _ = M[I] || 0;
      if (!_ || !Number.isFinite(T) || F.has(P) || I === 13 || I === 18) return null;
      let N = T * _;
      if (N > c) {
        let x = p + (a ? 12 : 8),
          O = h(x);
        if (!Number.isFinite(O) || O + N > s) return null;
        (d.push({ pointer: x, start: O, length: N }), (m += w(N)));
      }
    }
    if ((E.push({ offset: e, length: o, values: d }), (m += w(o)), m > Y)) return null;
    e = h(e + o - c);
  }
  if (E.length < 2 || m > s / 2) return null;
  let A = new Uint8Array(m),
    v = new DataView(A.buffer),
    S = (e, u) => {
      a ? v.setBigUint64(e, BigInt(u), n) : v.setUint32(e, u, n);
    };
  A.set(r.subarray(0, B));
  let y = [],
    U = B;
  for (let e of E)
    (y.push(U), A.set(r.subarray(e.offset, e.offset + e.length), U), (U += w(e.length)));
  return (
    S(a ? 8 : 4, y[0]),
    E.forEach((e, u) => {
      let o = y[u];
      S(o + e.length - c, u + 1 < y.length ? y[u + 1] : 0);
      for (let d of e.values)
        (A.set(r.subarray(d.start, d.start + d.length), U),
          S(o + (d.pointer - e.offset), U),
          (U += w(d.length)));
    }),
    A
  );
}
function k(r, s) {
  return D(s, 1, () => r);
}
function z(r, s, b) {
  if (!Number.isInteger(s) || s < 1 || s > r.size) throw new RangeError('Invalid range count');
  return D(r.size, s, (f, n, g) => r.stream(f, n, g), b);
}
var G = 1024 * 1024;
function D(r, s, b, f) {
  let n = [],
    g = {
      total: r,
      received: 0,
      bytes: new Uint8Array(r),
      error: null,
      whenAvailable(i) {
        return this.error
          ? Promise.reject(this.error)
          : this.received >= Math.min(i, this.total)
            ? Promise.resolve()
            : new Promise((l, c) => n.push({ end: i, resolve: l, reject: c }));
      },
    },
    a = () => {
      for (let i = n.length - 1; i >= 0; i--) {
        let l = n[i];
        if (g.error) l.reject(g.error);
        else if (g.received >= Math.min(l.end, r)) l.resolve();
        else continue;
        n.splice(i, 1);
      }
    },
    B = (async () => {
      let i = g.bytes,
        l = new AbortController(),
        c = () => l.abort(),
        h = Array.from({ length: s }, (t, m) => ({
          start: Math.floor((m * r) / s),
          end: Math.floor(((m + 1) * r) / s),
          filled: 0,
        })),
        w = 0,
        E = async t => {
          let m = t.end - t.start,
            A = await b(t.start, m, l.signal),
            v = null;
          try {
            v = A.getReader({ mode: 'byob' });
          } catch {}
          let S = v ?? A.getReader(),
            y = v ? new ArrayBuffer(G) : null,
            U = () => {
              if (!v || !y) return S.read();
              let u = Math.min(y.byteLength, m - t.filled + 1);
              return v
                .read(new Uint8Array(y, 0, u))
                .then(o => ((y = o.value ? o.value.buffer : null), o));
            },
            e = () => {
              S.cancel().catch(() => {});
            };
          l.signal.addEventListener('abort', e, { once: !0 });
          try {
            for (l.signal.throwIfAborted(); ;) {
              let { done: u, value: o } = await U();
              if ((l.signal.throwIfAborted(), u)) break;
              if (t.filled + o.byteLength > m) throw new Error('image grew while it was read');
              if ((i.set(o, t.start + t.filled), (t.filled += o.byteLength), h[w] === t)) {
                for (; w < s && h[w].start + h[w].filled === h[w].end;) w++;
                ((g.received = w === s ? r : h[w].start + h[w].filled), a());
              }
            }
            if (t.filled !== m) throw new Error('image shrank while it was read');
          } catch (u) {
            throw (e(), u);
          } finally {
            l.signal.removeEventListener('abort', e);
          }
        };
      try {
        return (
          f?.throwIfAborted(),
          f?.addEventListener('abort', c, { once: !0 }),
          await Promise.all(h.map(E)),
          i.buffer
        );
      } catch (t) {
        throw (c(), (g.error = t instanceof Error ? t : new Error(String(t))), a(), g.error);
      } finally {
        f?.removeEventListener('abort', c);
      }
    })();
  return { stream: g, done: B };
}
async function X(r, s) {
  let [{ buffer: b, readEnd: f }, n] = await Promise.all([
    r.done.then(g => ({ buffer: g, readEnd: performance.now() })),
    s(r.stream),
  ]);
  return { buffer: b, readEnd: f, decoded: n, decodeTailMs: performance.now() - f };
}
export { L as a, j as b, k as c, z as d, X as e };
