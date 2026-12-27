var On = Object.defineProperty;
var Cn = (e, n, t) =>
  n in e ? On(e, n, { enumerable: !0, configurable: !0, writable: !0, value: t }) : (e[n] = t);
var S = (e, n, t) => Cn(e, typeof n != 'symbol' ? n + '' : n, t);
var ot = 4,
  st = 0,
  ht = 1,
  Ln = 2;
function ne(e) {
  let n = e.length;
  for (; --n >= 0;) e[n] = 0;
}
var Pn = 0,
  $t = 1,
  Fn = 2,
  Gt = 29,
  We = 256,
  Vt = 286,
  Q = 30,
  Je = 19,
  Wt = 573,
  fe = 15,
  Ie = 16,
  Yn = 7,
  qe = 256,
  Jt = 16,
  qt = 17,
  Qt = 18,
  Xe = new Uint8Array([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ]),
  ke = new Uint8Array([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
  ]),
  Bn = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
  en = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  Xn = 512,
  X = new Array(288 * 2);
ne(X);
var ue = new Array(Q * 2);
ne(ue);
var ce = new Array(Xn);
ne(ce);
var _e = new Array(256);
ne(_e);
var Qe = new Array(Gt);
ne(Qe);
var Me = new Array(Q);
ne(Me);
var Se = class {
    constructor(e, n, t, i, a) {
      ((this.static_tree = e),
        (this.extra_bits = n),
        (this.extra_base = t),
        (this.elems = i),
        (this.max_length = a),
        (this.has_stree = e && e.length));
    }
  },
  tn,
  nn,
  an,
  Te = class {
    constructor(e, n) {
      ((this.dyn_tree = e), (this.max_code = 0), (this.stat_desc = n));
    }
  },
  rn = e => (e < 256 ? ce[e] : ce[256 + (e >>> 7)]),
  be = (e, n) => {
    ((e.pending_buf[e.pending++] = n & 255), (e.pending_buf[e.pending++] = (n >>> 8) & 255));
  },
  N = (e, n, t) => {
    e.bi_valid > Ie - t
      ? ((e.bi_buf |= (n << e.bi_valid) & 65535),
        be(e, e.bi_buf),
        (e.bi_buf = n >> (Ie - e.bi_valid)),
        (e.bi_valid += t - Ie))
      : ((e.bi_buf |= (n << e.bi_valid) & 65535), (e.bi_valid += t));
  },
  F = (e, n, t) => {
    N(e, t[n * 2], t[n * 2 + 1]);
  },
  ln = (e, n) => {
    let t = 0;
    do ((t |= e & 1), (e >>>= 1), (t <<= 1));
    while (--n > 0);
    return t >>> 1;
  },
  Zn = e => {
    e.bi_valid === 16
      ? (be(e, e.bi_buf), (e.bi_buf = 0), (e.bi_valid = 0))
      : e.bi_valid >= 8 &&
        ((e.pending_buf[e.pending++] = e.bi_buf & 255), (e.bi_buf >>= 8), (e.bi_valid -= 8));
  },
  Hn = (e, n) => {
    let t = n.dyn_tree,
      i = n.max_code,
      a = n.stat_desc.static_tree,
      r = n.stat_desc.has_stree,
      s = n.stat_desc.extra_bits,
      h = n.stat_desc.extra_base,
      u = n.stat_desc.max_length,
      l,
      o,
      v,
      d,
      f,
      y,
      _ = 0;
    for (d = 0; d <= fe; d++) e.bl_count[d] = 0;
    for (t[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < Wt; l++)
      ((o = e.heap[l]),
        (d = t[t[o * 2 + 1] * 2 + 1] + 1),
        d > u && ((d = u), _++),
        (t[o * 2 + 1] = d),
        !(o > i) &&
          (e.bl_count[d]++,
          (f = 0),
          o >= h && (f = s[o - h]),
          (y = t[o * 2]),
          (e.opt_len += y * (d + f)),
          r && (e.static_len += y * (a[o * 2 + 1] + f))));
    if (_ !== 0) {
      do {
        for (d = u - 1; e.bl_count[d] === 0;) d--;
        (e.bl_count[d]--, (e.bl_count[d + 1] += 2), e.bl_count[u]--, (_ -= 2));
      } while (_ > 0);
      for (d = u; d !== 0; d--)
        for (o = e.bl_count[d]; o !== 0;)
          ((v = e.heap[--l]),
            !(v > i) &&
              (t[v * 2 + 1] !== d &&
                ((e.opt_len += (d - t[v * 2 + 1]) * t[v * 2]), (t[v * 2 + 1] = d)),
              o--));
    }
  },
  on = (e, n, t) => {
    let i = new Array(16),
      a = 0,
      r,
      s;
    for (r = 1; r <= fe; r++) ((a = (a + t[r - 1]) << 1), (i[r] = a));
    for (s = 0; s <= n; s++) {
      let h = e[s * 2 + 1];
      h !== 0 && (e[s * 2] = ln(i[h]++, h));
    }
  },
  jn = () => {
    let e,
      n,
      t,
      i,
      a,
      r = new Array(16);
    for (t = 0, i = 0; i < Gt - 1; i++) for (Qe[i] = t, e = 0; e < 1 << Xe[i]; e++) _e[t++] = i;
    for (_e[t - 1] = i, a = 0, i = 0; i < 16; i++)
      for (Me[i] = a, e = 0; e < 1 << ke[i]; e++) ce[a++] = i;
    for (a >>= 7; i < Q; i++)
      for (Me[i] = a << 7, e = 0; e < 1 << (ke[i] - 7); e++) ce[256 + a++] = i;
    for (n = 0; n <= fe; n++) r[n] = 0;
    for (e = 0; e <= 143;) ((X[e * 2 + 1] = 8), e++, r[8]++);
    for (; e <= 255;) ((X[e * 2 + 1] = 9), e++, r[9]++);
    for (; e <= 279;) ((X[e * 2 + 1] = 7), e++, r[7]++);
    for (; e <= 287;) ((X[e * 2 + 1] = 8), e++, r[8]++);
    for (on(X, 287, r), e = 0; e < Q; e++) ((ue[e * 2 + 1] = 5), (ue[e * 2] = ln(e, 5)));
    ((tn = new Se(X, Xe, 257, Vt, fe)),
      (nn = new Se(ue, ke, 0, Q, fe)),
      (an = new Se(new Array(0), Bn, 0, Je, Yn)));
  },
  sn = e => {
    let n;
    for (n = 0; n < Vt; n++) e.dyn_ltree[n * 2] = 0;
    for (n = 0; n < Q; n++) e.dyn_dtree[n * 2] = 0;
    for (n = 0; n < Je; n++) e.bl_tree[n * 2] = 0;
    ((e.dyn_ltree[qe * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
  },
  hn = e => {
    (e.bi_valid > 8 ? be(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
      (e.bi_buf = 0),
      (e.bi_valid = 0));
  },
  ft = (e, n, t, i) => {
    let a = n * 2,
      r = t * 2;
    return e[a] < e[r] || (e[a] === e[r] && i[n] <= i[t]);
  },
  De = (e, n, t) => {
    let i = e.heap[t],
      a = t << 1;
    for (
      ;
      a <= e.heap_len &&
      (a < e.heap_len && ft(n, e.heap[a + 1], e.heap[a], e.depth) && a++,
      !ft(n, i, e.heap[a], e.depth));
    )
      ((e.heap[t] = e.heap[a]), (t = a), (a <<= 1));
    e.heap[t] = i;
  },
  ut = (e, n, t) => {
    let i,
      a,
      r = 0,
      s,
      h;
    if (e.sym_next !== 0)
      do
        ((i = e.pending_buf[e.sym_buf + r++] & 255),
          (i += (e.pending_buf[e.sym_buf + r++] & 255) << 8),
          (a = e.pending_buf[e.sym_buf + r++]),
          i === 0
            ? F(e, a, n)
            : ((s = _e[a]),
              F(e, s + We + 1, n),
              (h = Xe[s]),
              h !== 0 && ((a -= Qe[s]), N(e, a, h)),
              i--,
              (s = rn(i)),
              F(e, s, t),
              (h = ke[s]),
              h !== 0 && ((i -= Me[s]), N(e, i, h))));
      while (r < e.sym_next);
    F(e, qe, n);
  },
  Ze = (e, n) => {
    let t = n.dyn_tree,
      i = n.stat_desc.static_tree,
      a = n.stat_desc.has_stree,
      r = n.stat_desc.elems,
      s,
      h,
      u = -1,
      l;
    for (e.heap_len = 0, e.heap_max = Wt, s = 0; s < r; s++)
      t[s * 2] !== 0 ? ((e.heap[++e.heap_len] = u = s), (e.depth[s] = 0)) : (t[s * 2 + 1] = 0);
    for (; e.heap_len < 2;)
      ((l = e.heap[++e.heap_len] = u < 2 ? ++u : 0),
        (t[l * 2] = 1),
        (e.depth[l] = 0),
        e.opt_len--,
        a && (e.static_len -= i[l * 2 + 1]));
    for (n.max_code = u, s = e.heap_len >> 1; s >= 1; s--) De(e, t, s);
    l = r;
    do
      ((s = e.heap[1]),
        (e.heap[1] = e.heap[e.heap_len--]),
        De(e, t, 1),
        (h = e.heap[1]),
        (e.heap[--e.heap_max] = s),
        (e.heap[--e.heap_max] = h),
        (t[l * 2] = t[s * 2] + t[h * 2]),
        (e.depth[l] = (e.depth[s] >= e.depth[h] ? e.depth[s] : e.depth[h]) + 1),
        (t[s * 2 + 1] = t[h * 2 + 1] = l),
        (e.heap[1] = l++),
        De(e, t, 1));
    while (e.heap_len >= 2);
    ((e.heap[--e.heap_max] = e.heap[1]), Hn(e, n), on(t, u, e.bl_count));
  },
  dt = (e, n, t) => {
    let i,
      a = -1,
      r,
      s = n[1],
      h = 0,
      u = 7,
      l = 4;
    for (s === 0 && ((u = 138), (l = 3)), n[(t + 1) * 2 + 1] = 65535, i = 0; i <= t; i++)
      ((r = s),
        (s = n[(i + 1) * 2 + 1]),
        !(++h < u && r === s) &&
          (h < l
            ? (e.bl_tree[r * 2] += h)
            : r !== 0
              ? (r !== a && e.bl_tree[r * 2]++, e.bl_tree[Jt * 2]++)
              : h <= 10
                ? e.bl_tree[qt * 2]++
                : e.bl_tree[Qt * 2]++,
          (h = 0),
          (a = r),
          s === 0 ? ((u = 138), (l = 3)) : r === s ? ((u = 6), (l = 3)) : ((u = 7), (l = 4))));
  },
  ct = (e, n, t) => {
    let i,
      a = -1,
      r,
      s = n[1],
      h = 0,
      u = 7,
      l = 4;
    for (s === 0 && ((u = 138), (l = 3)), i = 0; i <= t; i++)
      if (((r = s), (s = n[(i + 1) * 2 + 1]), !(++h < u && r === s))) {
        if (h < l)
          do F(e, r, e.bl_tree);
          while (--h !== 0);
        else
          r !== 0
            ? (r !== a && (F(e, r, e.bl_tree), h--), F(e, Jt, e.bl_tree), N(e, h - 3, 2))
            : h <= 10
              ? (F(e, qt, e.bl_tree), N(e, h - 3, 3))
              : (F(e, Qt, e.bl_tree), N(e, h - 11, 7));
        ((h = 0),
          (a = r),
          s === 0 ? ((u = 138), (l = 3)) : r === s ? ((u = 6), (l = 3)) : ((u = 7), (l = 4)));
      }
  },
  Kn = e => {
    let n;
    for (
      dt(e, e.dyn_ltree, e.l_desc.max_code),
        dt(e, e.dyn_dtree, e.d_desc.max_code),
        Ze(e, e.bl_desc),
        n = Je - 1;
      n >= 3 && e.bl_tree[en[n] * 2 + 1] === 0;
      n--
    );
    return ((e.opt_len += 3 * (n + 1) + 5 + 5 + 4), n);
  },
  $n = (e, n, t, i) => {
    let a;
    for (N(e, n - 257, 5), N(e, t - 1, 5), N(e, i - 4, 4), a = 0; a < i; a++)
      N(e, e.bl_tree[en[a] * 2 + 1], 3);
    (ct(e, e.dyn_ltree, n - 1), ct(e, e.dyn_dtree, t - 1));
  },
  Gn = e => {
    let n = 4093624447,
      t;
    for (t = 0; t <= 31; t++, n >>>= 1) if (n & 1 && e.dyn_ltree[t * 2] !== 0) return st;
    if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return ht;
    for (t = 32; t < We; t++) if (e.dyn_ltree[t * 2] !== 0) return ht;
    return st;
  },
  _t = !1,
  Vn = e => {
    (_t || (jn(), (_t = !0)),
      (e.l_desc = new Te(e.dyn_ltree, tn)),
      (e.d_desc = new Te(e.dyn_dtree, nn)),
      (e.bl_desc = new Te(e.bl_tree, an)),
      (e.bi_buf = 0),
      (e.bi_valid = 0),
      sn(e));
  },
  ze = (e, n, t, i) => {
    (N(e, (Pn << 1) + (i ? 1 : 0), 3),
      hn(e),
      be(e, t),
      be(e, ~t),
      t && e.pending_buf.set(e.window.subarray(n, n + t), e.pending),
      (e.pending += t));
  },
  Wn = e => {
    (N(e, $t << 1, 3), F(e, qe, X), Zn(e));
  },
  Jn = (e, n, t, i) => {
    let a,
      r,
      s = 0;
    (e.level > 0
      ? (e.strm.data_type === Ln && (e.strm.data_type = Gn(e)),
        Ze(e, e.l_desc),
        Ze(e, e.d_desc),
        (s = Kn(e)),
        (a = (e.opt_len + 3 + 7) >>> 3),
        (r = (e.static_len + 3 + 7) >>> 3),
        (r <= a || e.strategy === ot) && (a = r))
      : (a = r = t + 5),
      t + 4 <= a && n !== -1
        ? ze(e, n, t, i)
        : e.strategy === ot || r === a
          ? (N(e, ($t << 1) + (i ? 1 : 0), 3), ut(e, X, ue))
          : (N(e, (Fn << 1) + (i ? 1 : 0), 3),
            $n(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, s + 1),
            ut(e, e.dyn_ltree, e.dyn_dtree)),
      sn(e),
      i && hn(e));
  },
  H = (e, n, t) => (
    (e.pending_buf[e.sym_buf + e.sym_next++] = n),
    (e.pending_buf[e.sym_buf + e.sym_next++] = n >> 8),
    (e.pending_buf[e.sym_buf + e.sym_next++] = t),
    n === 0
      ? e.dyn_ltree[t * 2]++
      : (e.matches++, n--, e.dyn_ltree[(_e[t] + We + 1) * 2]++, e.dyn_dtree[rn(n) * 2]++),
    e.sym_next === e.sym_end
  ),
  ge = (e, n, t, i) => {
    let a = (e & 65535) | 0,
      r = ((e >>> 16) & 65535) | 0,
      s = 0;
    for (; t !== 0;) {
      ((s = t > 2e3 ? 2e3 : t), (t -= s));
      do ((a = (a + n[i++]) | 0), (r = (r + a) | 0));
      while (--s);
      ((a %= 65521), (r %= 65521));
    }
    return a | (r << 16) | 0;
  },
  qn = () => {
    let e = new Uint32Array(2048),
      n;
    for (let t = 0; t < 256; t++) {
      n = t;
      for (let i = 0; i < 8; i++) n = n & 1 ? 3988292384 ^ (n >>> 1) : n >>> 1;
      e[t] = n;
    }
    for (let t = 0; t < 256; t++) {
      n = e[t];
      for (let i = 256; i < 256 * 8; i += 256) ((n = e[n & 255] ^ (n >>> 8)), (e[i + t] = n));
    }
    return e;
  },
  Qn = qn(),
  I = (e, n, t, i) => {
    let a = Qn,
      r = i + t,
      s = i;
    e ^= -1;
    for (let h = r - 7; s < h; s += 8)
      ((e ^= n[s] | (n[s + 1] << 8) | (n[s + 2] << 16) | (n[s + 3] << 24)),
        (e =
          a[1792 + (e & 255)] ^
          a[1536 + ((e >>> 8) & 255)] ^
          a[1280 + ((e >>> 16) & 255)] ^
          a[1024 + (e >>> 24)] ^
          a[768 + n[s + 4]] ^
          a[512 + n[s + 5]] ^
          a[256 + n[s + 6]] ^
          a[n[s + 7]]));
    for (; s < r; s++) e = (e >>> 8) ^ a[(e ^ n[s]) & 255];
    return e ^ -1;
  },
  V = {
    2: 'need dictionary',
    1: 'stream end',
    0: '',
    '-1': 'file error',
    '-2': 'stream error',
    '-3': 'data error',
    '-4': 'insufficient memory',
    '-5': 'buffer error',
    '-6': 'incompatible version',
  };
var ei = 9;
var ti = 573,
  R = 3,
  K = 258,
  Y = 262,
  ni = 32,
  ee = 42,
  et = 57,
  He = 69,
  je = 73,
  Ke = 91,
  $e = 103,
  $ = 113,
  se = 666,
  D = 1,
  ie = 2,
  W = 3,
  ae = 4,
  ii = 3,
  G = (e, n) => ((e.msg = V[n]), n),
  bt = e => e * 2 - (e > 4 ? 9 : 0),
  Z = e => {
    let n = e.length;
    for (; --n >= 0;) e[n] = 0;
  },
  ai = e => {
    let n,
      t,
      i,
      a = e.w_size;
    ((n = e.hash_size), (i = n));
    do ((t = e.head[--i]), (e.head[i] = t >= a ? t - a : 0));
    while (--n);
    ((n = a), (i = n));
    do ((t = e.prev[--i]), (e.prev[i] = t >= a ? t - a : 0));
    while (--n);
  },
  tt = (e, n, t) => ((n << e.hash_shift) ^ t) & e.hash_mask,
  J = (e, n) => {
    let t;
    if (e.legacy_hash) t = e.ins_h = tt(e, e.ins_h, e.window[n + R - 1]);
    else {
      let a = e.window,
        r = a[n] | (a[n + 1] << 8) | (a[n + 2] << 16) | (a[n + 3] << 24);
      t = e.ins_h = ((Math.imul(r, 66521) + 66521) >>> 16) & e.hash_mask;
    }
    let i = (e.prev[n & e.w_mask] = e.head[t]);
    return ((e.head[t] = n), i);
  },
  O = e => {
    let n = e.state,
      t = n.pending;
    (t > e.avail_out && (t = e.avail_out),
      t !== 0 &&
        (e.output.set(n.pending_buf.subarray(n.pending_out, n.pending_out + t), e.next_out),
        (e.next_out += t),
        (n.pending_out += t),
        (e.total_out += t),
        (e.avail_out -= t),
        (n.pending -= t),
        n.pending === 0 && (n.pending_out = 0)));
  },
  C = (e, n) => {
    (Jn(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, n),
      (e.block_start = e.strstart),
      O(e.strm));
  },
  E = (e, n) => {
    e.pending_buf[e.pending++] = n;
  },
  oe = (e, n) => {
    ((e.pending_buf[e.pending++] = (n >>> 8) & 255), (e.pending_buf[e.pending++] = n & 255));
  },
  Ge = (e, n, t, i) => {
    let a = e.avail_in;
    return (
      a > i && (a = i),
      a === 0
        ? 0
        : ((e.avail_in -= a),
          n.set(e.input.subarray(e.next_in, e.next_in + a), t),
          e.state.wrap === 1
            ? (e.adler = ge(e.adler, n, a, t))
            : e.state.wrap === 2 && (e.adler = I(e.adler, n, a, t)),
          (e.next_in += a),
          (e.total_in += a),
          a)
    );
  },
  fn = (e, n) => {
    let t = e.max_chain_length,
      i = e.strstart,
      a,
      r,
      s = e.prev_length,
      h = e.nice_match,
      u = e.strstart > e.w_size - Y ? e.strstart - (e.w_size - Y) : 0,
      l = e.window,
      o = e.w_mask,
      v = e.prev,
      d = e.strstart + K,
      f = l[i + s - 1],
      y = l[i + s];
    (e.prev_length >= e.good_match && (t >>= 2), h > e.lookahead && (h = e.lookahead));
    do
      if (
        ((a = n), !(l[a + s] !== y || l[a + s - 1] !== f || l[a] !== l[i] || l[++a] !== l[i + 1]))
      ) {
        ((i += 2), a++);
        do;
        while (
          l[++i] === l[++a] &&
          l[++i] === l[++a] &&
          l[++i] === l[++a] &&
          l[++i] === l[++a] &&
          l[++i] === l[++a] &&
          l[++i] === l[++a] &&
          l[++i] === l[++a] &&
          l[++i] === l[++a] &&
          i < d
        );
        if (((r = K - (d - i)), (i = d - K), r > s)) {
          if (((e.match_start = n), (s = r), r >= h)) break;
          ((f = l[i + s - 1]), (y = l[i + s]));
        }
      }
    while ((n = v[n & o]) > u && --t !== 0);
    return s <= e.lookahead ? s : e.lookahead;
  },
  te = e => {
    let n = e.w_size,
      t,
      i,
      a;
    do {
      if (
        ((i = e.window_size - e.lookahead - e.strstart),
        e.strstart >= n + (n - Y) &&
          (e.window.set(e.window.subarray(n, n + n - i), 0),
          (e.match_start -= n),
          (e.strstart -= n),
          (e.block_start -= n),
          e.insert > e.strstart && (e.insert = e.strstart),
          ai(e),
          (i += n)),
        e.strm.avail_in === 0)
      )
        break;
      if (
        ((t = Ge(e.strm, e.window, e.strstart + e.lookahead, i)), (e.lookahead += t), e.legacy_hash)
      ) {
        if (e.lookahead + e.insert >= R)
          for (
            a = e.strstart - e.insert,
              e.ins_h = e.window[a],
              e.ins_h = tt(e, e.ins_h, e.window[a + 1]);
            e.insert && (J(e, a), a++, e.insert--, !(e.lookahead + e.insert < R));
          );
      } else if (e.lookahead + e.insert > R)
        for (
          a = e.strstart - e.insert;
          e.insert && (J(e, a), a++, e.insert--, !(e.lookahead + e.insert <= R));
        );
    } while (e.lookahead < Y && e.strm.avail_in !== 0);
  },
  un = (e, n) => {
    let t = e.pending_buf_size - 5 > e.w_size ? e.w_size : e.pending_buf_size - 5,
      i,
      a,
      r,
      s = 0,
      h = e.strm.avail_in;
    do {
      if (
        ((i = 65535),
        (r = (e.bi_valid + 42) >> 3),
        e.strm.avail_out < r ||
          ((r = e.strm.avail_out - r),
          (a = e.strstart - e.block_start),
          i > a + e.strm.avail_in && (i = a + e.strm.avail_in),
          i > r && (i = r),
          i < t && ((i === 0 && n !== 4) || n === 0 || i !== a + e.strm.avail_in)))
      )
        break;
      ((s = n === 4 && i === a + e.strm.avail_in ? 1 : 0),
        ze(e, 0, 0, s),
        (e.pending_buf[e.pending - 4] = i),
        (e.pending_buf[e.pending - 3] = i >> 8),
        (e.pending_buf[e.pending - 2] = ~i),
        (e.pending_buf[e.pending - 1] = ~i >> 8),
        O(e.strm),
        a &&
          (a > i && (a = i),
          e.strm.output.set(e.window.subarray(e.block_start, e.block_start + a), e.strm.next_out),
          (e.strm.next_out += a),
          (e.strm.avail_out -= a),
          (e.strm.total_out += a),
          (e.block_start += a),
          (i -= a)),
        i &&
          (Ge(e.strm, e.strm.output, e.strm.next_out, i),
          (e.strm.next_out += i),
          (e.strm.avail_out -= i),
          (e.strm.total_out += i)));
    } while (s === 0);
    return (
      (h -= e.strm.avail_in),
      h &&
        (h >= e.w_size
          ? ((e.matches = 2),
            e.window.set(e.strm.input.subarray(e.strm.next_in - e.w_size, e.strm.next_in), 0),
            (e.strstart = e.w_size),
            (e.insert = e.strstart))
          : (e.window_size - e.strstart <= h &&
              ((e.strstart -= e.w_size),
              e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
              e.matches < 2 && e.matches++,
              e.insert > e.strstart && (e.insert = e.strstart)),
            e.window.set(e.strm.input.subarray(e.strm.next_in - h, e.strm.next_in), e.strstart),
            (e.strstart += h),
            (e.insert += h > e.w_size - e.insert ? e.w_size - e.insert : h)),
        (e.block_start = e.strstart)),
      e.high_water < e.strstart && (e.high_water = e.strstart),
      s
        ? ae
        : n !== 0 && n !== 4 && e.strm.avail_in === 0 && e.strstart === e.block_start
          ? ie
          : ((r = e.window_size - e.strstart),
            e.strm.avail_in > r &&
              e.block_start >= e.w_size &&
              ((e.block_start -= e.w_size),
              (e.strstart -= e.w_size),
              e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
              e.matches < 2 && e.matches++,
              (r += e.w_size),
              e.insert > e.strstart && (e.insert = e.strstart)),
            r > e.strm.avail_in && (r = e.strm.avail_in),
            r &&
              (Ge(e.strm, e.window, e.strstart, r),
              (e.strstart += r),
              (e.insert += r > e.w_size - e.insert ? e.w_size - e.insert : r)),
            e.high_water < e.strstart && (e.high_water = e.strstart),
            (r = (e.bi_valid + 42) >> 3),
            (r = e.pending_buf_size - r > 65535 ? 65535 : e.pending_buf_size - r),
            (t = r > e.w_size ? e.w_size : r),
            (a = e.strstart - e.block_start),
            (a >= t || ((a || n === 4) && n !== 0 && e.strm.avail_in === 0 && a <= r)) &&
              ((i = a > r ? r : a),
              (s = n === 4 && e.strm.avail_in === 0 && i === a ? 1 : 0),
              ze(e, e.block_start, i, s),
              (e.block_start += i),
              O(e.strm)),
            s ? W : D)
    );
  },
  Ne = (e, n) => {
    let t, i;
    for (;;) {
      if (e.lookahead < Y) {
        if ((te(e), e.lookahead < Y && n === 0)) return D;
        if (e.lookahead === 0) break;
      }
      if (
        ((t = 0),
        e.lookahead >= R && (t = J(e, e.strstart)),
        t !== 0 && e.strstart - t <= e.w_size - Y && (e.match_length = fn(e, t)),
        e.match_length >= R)
      )
        if (
          ((i = H(e, e.strstart - e.match_start, e.match_length - R)),
          (e.lookahead -= e.match_length),
          e.match_length <= e.max_lazy_match && e.lookahead >= R)
        ) {
          e.match_length--;
          do (e.strstart++, (t = J(e, e.strstart)));
          while (--e.match_length !== 0);
          e.strstart++;
        } else
          ((e.strstart += e.match_length),
            (e.match_length = 0),
            e.legacy_hash &&
              ((e.ins_h = e.window[e.strstart]),
              (e.ins_h = tt(e, e.ins_h, e.window[e.strstart + 1]))));
      else ((i = H(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
      if (i && (C(e, !1), e.strm.avail_out === 0)) return D;
    }
    return (
      (e.insert = e.strstart < R - 1 ? e.strstart : R - 1),
      n === 4
        ? (C(e, !0), e.strm.avail_out === 0 ? W : ae)
        : e.sym_next && (C(e, !1), e.strm.avail_out === 0)
          ? D
          : ie
    );
  },
  q = (e, n) => {
    let t, i, a;
    for (;;) {
      if (e.lookahead < Y) {
        if ((te(e), e.lookahead < Y && n === 0)) return D;
        if (e.lookahead === 0) break;
      }
      if (
        ((t = 0),
        e.lookahead >= R && (t = J(e, e.strstart)),
        (e.prev_length = e.match_length),
        (e.prev_match = e.match_start),
        (e.match_length = R - 1),
        t !== 0 &&
          e.prev_length < e.max_lazy_match &&
          e.strstart - t <= e.w_size - Y &&
          ((e.match_length = fn(e, t)),
          e.match_length <= 5 &&
            (e.strategy === 1 || (e.match_length === R && e.strstart - e.match_start > 4096)) &&
            (e.match_length = R - 1)),
        e.prev_length >= R && e.match_length <= e.prev_length)
      ) {
        ((a = e.strstart + e.lookahead - R),
          (i = H(e, e.strstart - 1 - e.prev_match, e.prev_length - R)),
          (e.lookahead -= e.prev_length - 1),
          (e.prev_length -= 2));
        do ++e.strstart <= a && (t = J(e, e.strstart));
        while (--e.prev_length !== 0);
        if (
          ((e.match_available = 0),
          (e.match_length = R - 1),
          e.strstart++,
          i && (C(e, !1), e.strm.avail_out === 0))
        )
          return D;
      } else if (e.match_available) {
        if (
          ((i = H(e, 0, e.window[e.strstart - 1])),
          i && C(e, !1),
          e.strstart++,
          e.lookahead--,
          e.strm.avail_out === 0)
        )
          return D;
      } else ((e.match_available = 1), e.strstart++, e.lookahead--);
    }
    return (
      e.match_available && ((i = H(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
      (e.insert = e.strstart < R - 1 ? e.strstart : R - 1),
      n === 4
        ? (C(e, !0), e.strm.avail_out === 0 ? W : ae)
        : e.sym_next && (C(e, !1), e.strm.avail_out === 0)
          ? D
          : ie
    );
  },
  ri = (e, n) => {
    let t,
      i,
      a,
      r,
      s = e.window;
    for (;;) {
      if (e.lookahead <= K) {
        if ((te(e), e.lookahead <= K && n === 0)) return D;
        if (e.lookahead === 0) break;
      }
      if (
        ((e.match_length = 0),
        e.lookahead >= R &&
          e.strstart > 0 &&
          ((a = e.strstart - 1), (i = s[a]), i === s[++a] && i === s[++a] && i === s[++a]))
      ) {
        r = e.strstart + K;
        do;
        while (
          i === s[++a] &&
          i === s[++a] &&
          i === s[++a] &&
          i === s[++a] &&
          i === s[++a] &&
          i === s[++a] &&
          i === s[++a] &&
          i === s[++a] &&
          a < r
        );
        ((e.match_length = K - (r - a)),
          e.match_length > e.lookahead && (e.match_length = e.lookahead));
      }
      if (
        (e.match_length >= R
          ? ((t = H(e, 1, e.match_length - R)),
            (e.lookahead -= e.match_length),
            (e.strstart += e.match_length),
            (e.match_length = 0))
          : ((t = H(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++),
        t && (C(e, !1), e.strm.avail_out === 0))
      )
        return D;
    }
    return (
      (e.insert = 0),
      n === 4
        ? (C(e, !0), e.strm.avail_out === 0 ? W : ae)
        : e.sym_next && (C(e, !1), e.strm.avail_out === 0)
          ? D
          : ie
    );
  },
  li = (e, n) => {
    let t;
    for (;;) {
      if (e.lookahead === 0 && (te(e), e.lookahead === 0)) {
        if (n === 0) return D;
        break;
      }
      if (
        ((e.match_length = 0),
        (t = H(e, 0, e.window[e.strstart])),
        e.lookahead--,
        e.strstart++,
        t && (C(e, !1), e.strm.avail_out === 0))
      )
        return D;
    }
    return (
      (e.insert = 0),
      n === 4
        ? (C(e, !0), e.strm.avail_out === 0 ? W : ae)
        : e.sym_next && (C(e, !1), e.strm.avail_out === 0)
          ? D
          : ie
    );
  },
  P = class {
    constructor(e, n, t, i, a) {
      ((this.good_length = e),
        (this.max_lazy = n),
        (this.nice_length = t),
        (this.max_chain = i),
        (this.func = a));
    }
  },
  he = [
    new P(0, 0, 0, 0, un),
    new P(4, 4, 8, 4, Ne),
    new P(4, 5, 16, 8, Ne),
    new P(4, 6, 32, 32, Ne),
    new P(4, 4, 16, 16, q),
    new P(8, 16, 32, 32, q),
    new P(8, 16, 128, 128, q),
    new P(8, 32, 128, 256, q),
    new P(32, 128, 258, 1024, q),
    new P(32, 258, 258, 4096, q),
  ],
  oi = e => {
    ((e.window_size = 2 * e.w_size),
      Z(e.head),
      (e.max_lazy_match = he[e.level].max_lazy),
      (e.good_match = he[e.level].good_length),
      (e.nice_match = he[e.level].nice_length),
      (e.max_chain_length = he[e.level].max_chain),
      (e.strstart = 0),
      (e.block_start = 0),
      (e.lookahead = 0),
      (e.insert = 0),
      (e.match_length = e.prev_length = R - 1),
      (e.match_available = 0),
      (e.ins_h = 0));
  },
  si = class {
    constructor() {
      ((this.strm = null),
        (this.status = 0),
        (this.pending_buf = null),
        (this.pending_buf_size = 0),
        (this.pending_out = 0),
        (this.pending = 0),
        (this.wrap = 0),
        (this.gzhead = null),
        (this.gzindex = 0),
        (this.method = 8),
        (this.last_flush = -1),
        (this.w_size = 0),
        (this.w_bits = 0),
        (this.w_mask = 0),
        (this.window = null),
        (this.window_size = 0),
        (this.prev = null),
        (this.head = null),
        (this.ins_h = 0),
        (this.legacy_hash = 0),
        (this.hash_size = 0),
        (this.hash_bits = 0),
        (this.hash_mask = 0),
        (this.hash_shift = 0),
        (this.block_start = 0),
        (this.match_length = 0),
        (this.prev_match = 0),
        (this.match_available = 0),
        (this.strstart = 0),
        (this.match_start = 0),
        (this.lookahead = 0),
        (this.prev_length = 0),
        (this.max_chain_length = 0),
        (this.max_lazy_match = 0),
        (this.level = 0),
        (this.strategy = 0),
        (this.good_match = 0),
        (this.nice_match = 0),
        (this.dyn_ltree = new Uint16Array(ti * 2)),
        (this.dyn_dtree = new Uint16Array(122)),
        (this.bl_tree = new Uint16Array(78)),
        Z(this.dyn_ltree),
        Z(this.dyn_dtree),
        Z(this.bl_tree),
        (this.l_desc = null),
        (this.d_desc = null),
        (this.bl_desc = null),
        (this.bl_count = new Uint16Array(16)),
        (this.heap = new Uint16Array(573)),
        Z(this.heap),
        (this.heap_len = 0),
        (this.heap_max = 0),
        (this.depth = new Uint16Array(573)),
        Z(this.depth),
        (this.sym_buf = 0),
        (this.lit_bufsize = 0),
        (this.sym_next = 0),
        (this.sym_end = 0),
        (this.opt_len = 0),
        (this.static_len = 0),
        (this.matches = 0),
        (this.insert = 0),
        (this.bi_buf = 0),
        (this.bi_valid = 0));
    }
  },
  Re = e => {
    if (!e) return 1;
    let n = e.state;
    return !n ||
      n.strm !== e ||
      (n.status !== ee &&
        n.status !== et &&
        n.status !== He &&
        n.status !== je &&
        n.status !== Ke &&
        n.status !== $e &&
        n.status !== $ &&
        n.status !== se)
      ? 1
      : 0;
  },
  hi = e => {
    if (Re(e)) return G(e, -2);
    ((e.total_in = e.total_out = 0), (e.data_type = 2));
    let n = e.state;
    return (
      (n.pending = 0),
      (n.pending_out = 0),
      n.wrap < 0 && (n.wrap = -n.wrap),
      (n.status = n.wrap === 2 ? et : n.wrap ? ee : $),
      (e.adler = n.wrap === 2 ? 0 : 1),
      (n.last_flush = -2),
      Vn(n),
      0
    );
  },
  fi = e => {
    let n = hi(e);
    return (n === 0 && oi(e.state), n);
  };
var ui = (e, n, t, i, a, r, s) => {
  if (!e) return -2;
  let h = 1;
  if (
    (n === -1 && (n = 6),
    i < 0 ? ((h = 0), (i = -i)) : i > 15 && ((h = 2), (i -= 16)),
    a < 1 ||
      a > ei ||
      t !== 8 ||
      i < 8 ||
      i > 15 ||
      n < 0 ||
      n > 9 ||
      r < 0 ||
      r > 4 ||
      (i === 8 && h !== 1))
  )
    return G(e, -2);
  i === 8 && (i = 9);
  let u = new si();
  return (
    (e.state = u),
    (u.strm = e),
    (u.status = ee),
    (u.wrap = h),
    (u.gzhead = null),
    (u.w_bits = i),
    (u.w_size = 1 << u.w_bits),
    (u.w_mask = u.w_size - 1),
    (u.legacy_hash = s ? 1 : 0),
    (u.hash_bits = a + 7),
    !u.legacy_hash && u.hash_bits < 15 && (u.hash_bits = 15),
    (u.hash_size = 1 << u.hash_bits),
    (u.hash_mask = u.hash_size - 1),
    (u.hash_shift = ~~((u.hash_bits + R - 1) / R)),
    (u.window = new Uint8Array(u.w_size * 2)),
    (u.head = new Uint16Array(u.hash_size)),
    (u.prev = new Uint16Array(u.w_size)),
    (u.lit_bufsize = 1 << (a + 6)),
    (u.pending_buf_size = u.lit_bufsize * 4),
    (u.pending_buf = new Uint8Array(u.pending_buf_size)),
    (u.sym_buf = u.lit_bufsize),
    (u.sym_end = (u.lit_bufsize - 1) * 3),
    (u.level = n),
    (u.strategy = r),
    (u.method = t),
    fi(e)
  );
};
var di = (e, n) => {
    if (Re(e) || n > 5 || n < 0) return e ? G(e, -2) : -2;
    let t = e.state;
    if (!e.output || (e.avail_in !== 0 && !e.input) || (t.status === se && n !== 4))
      return G(e, e.avail_out === 0 ? -5 : -2);
    let i = t.last_flush;
    if (((t.last_flush = n), t.pending !== 0)) {
      if ((O(e), e.avail_out === 0)) return ((t.last_flush = -1), 0);
    } else if (e.avail_in === 0 && bt(n) <= bt(i) && n !== 4) return G(e, -5);
    if (t.status === se && e.avail_in !== 0) return G(e, -5);
    if ((t.status === ee && t.wrap === 0 && (t.status = $), t.status === ee)) {
      let a = (8 + ((t.w_bits - 8) << 4)) << 8,
        r = -1;
      if (
        (t.strategy >= 2 || t.level < 2
          ? (r = 0)
          : t.level < 6
            ? (r = 1)
            : t.level === 6
              ? (r = 2)
              : (r = 3),
        (a |= r << 6),
        t.strstart !== 0 && (a |= ni),
        (a += 31 - (a % 31)),
        oe(t, a),
        t.strstart !== 0 && (oe(t, e.adler >>> 16), oe(t, e.adler & 65535)),
        (e.adler = 1),
        (t.status = $),
        O(e),
        t.pending !== 0)
      )
        return ((t.last_flush = -1), 0);
    }
    if (t.status === et) {
      if (((e.adler = 0), E(t, 31), E(t, 139), E(t, 8), t.gzhead))
        (E(
          t,
          (t.gzhead.text ? 1 : 0) +
            (t.gzhead.hcrc ? 2 : 0) +
            (t.gzhead.extra ? 4 : 0) +
            (t.gzhead.name ? 8 : 0) +
            (t.gzhead.comment ? 16 : 0)
        ),
          E(t, t.gzhead.time & 255),
          E(t, (t.gzhead.time >> 8) & 255),
          E(t, (t.gzhead.time >> 16) & 255),
          E(t, (t.gzhead.time >> 24) & 255),
          E(t, t.level === 9 ? 2 : t.strategy >= 2 || t.level < 2 ? 4 : 0),
          E(t, t.gzhead.os & 255),
          t.gzhead.extra &&
            t.gzhead.extra.length &&
            (E(t, t.gzhead.extra.length & 255), E(t, (t.gzhead.extra.length >> 8) & 255)),
          t.gzhead.hcrc && (e.adler = I(e.adler, t.pending_buf, t.pending, 0)),
          (t.gzindex = 0),
          (t.status = He));
      else if (
        (E(t, 0),
        E(t, 0),
        E(t, 0),
        E(t, 0),
        E(t, 0),
        E(t, t.level === 9 ? 2 : t.strategy >= 2 || t.level < 2 ? 4 : 0),
        E(t, ii),
        (t.status = $),
        O(e),
        t.pending !== 0)
      )
        return ((t.last_flush = -1), 0);
    }
    if (t.status === He) {
      if (t.gzhead.extra) {
        let a = t.pending,
          r = (t.gzhead.extra.length & 65535) - t.gzindex;
        for (; t.pending + r > t.pending_buf_size;) {
          let h = t.pending_buf_size - t.pending;
          if (
            (t.pending_buf.set(t.gzhead.extra.subarray(t.gzindex, t.gzindex + h), t.pending),
            (t.pending = t.pending_buf_size),
            t.gzhead.hcrc &&
              t.pending > a &&
              (e.adler = I(e.adler, t.pending_buf, t.pending - a, a)),
            (t.gzindex += h),
            O(e),
            t.pending !== 0)
          )
            return ((t.last_flush = -1), 0);
          ((a = 0), (r -= h));
        }
        let s = new Uint8Array(t.gzhead.extra);
        (t.pending_buf.set(s.subarray(t.gzindex, t.gzindex + r), t.pending),
          (t.pending += r),
          t.gzhead.hcrc && t.pending > a && (e.adler = I(e.adler, t.pending_buf, t.pending - a, a)),
          (t.gzindex = 0));
      }
      t.status = je;
    }
    if (t.status === je) {
      if (t.gzhead.name) {
        let a = t.pending,
          r;
        do {
          if (t.pending === t.pending_buf_size) {
            if (
              (t.gzhead.hcrc &&
                t.pending > a &&
                (e.adler = I(e.adler, t.pending_buf, t.pending - a, a)),
              O(e),
              t.pending !== 0)
            )
              return ((t.last_flush = -1), 0);
            a = 0;
          }
          (t.gzindex < t.gzhead.name.length
            ? (r = t.gzhead.name.charCodeAt(t.gzindex++) & 255)
            : (r = 0),
            E(t, r));
        } while (r !== 0);
        (t.gzhead.hcrc && t.pending > a && (e.adler = I(e.adler, t.pending_buf, t.pending - a, a)),
          (t.gzindex = 0));
      }
      t.status = Ke;
    }
    if (t.status === Ke) {
      if (t.gzhead.comment) {
        let a = t.pending,
          r;
        do {
          if (t.pending === t.pending_buf_size) {
            if (
              (t.gzhead.hcrc &&
                t.pending > a &&
                (e.adler = I(e.adler, t.pending_buf, t.pending - a, a)),
              O(e),
              t.pending !== 0)
            )
              return ((t.last_flush = -1), 0);
            a = 0;
          }
          (t.gzindex < t.gzhead.comment.length
            ? (r = t.gzhead.comment.charCodeAt(t.gzindex++) & 255)
            : (r = 0),
            E(t, r));
        } while (r !== 0);
        t.gzhead.hcrc && t.pending > a && (e.adler = I(e.adler, t.pending_buf, t.pending - a, a));
      }
      t.status = $e;
    }
    if (t.status === $e) {
      if (t.gzhead.hcrc) {
        if (t.pending + 2 > t.pending_buf_size && (O(e), t.pending !== 0))
          return ((t.last_flush = -1), 0);
        (E(t, e.adler & 255), E(t, (e.adler >> 8) & 255), (e.adler = 0));
      }
      if (((t.status = $), O(e), t.pending !== 0)) return ((t.last_flush = -1), 0);
    }
    if (e.avail_in !== 0 || t.lookahead !== 0 || (n !== 0 && t.status !== se)) {
      let a =
        t.level === 0
          ? un(t, n)
          : t.strategy === 2
            ? li(t, n)
            : t.strategy === 3
              ? ri(t, n)
              : he[t.level].func(t, n);
      if (((a === W || a === ae) && (t.status = se), a === D || a === W))
        return (e.avail_out === 0 && (t.last_flush = -1), 0);
      if (
        a === ie &&
        (n === 1
          ? Wn(t)
          : n !== 5 &&
            (ze(t, 0, 0, !1),
            n === 3 &&
              (Z(t.head),
              t.lookahead === 0 && ((t.strstart = 0), (t.block_start = 0), (t.insert = 0)))),
        O(e),
        e.avail_out === 0)
      )
        return ((t.last_flush = -1), 0);
    }
    return n !== 4
      ? 0
      : t.wrap <= 0
        ? 1
        : (t.wrap === 2
            ? (E(t, e.adler & 255),
              E(t, (e.adler >> 8) & 255),
              E(t, (e.adler >> 16) & 255),
              E(t, (e.adler >> 24) & 255),
              E(t, e.total_in & 255),
              E(t, (e.total_in >> 8) & 255),
              E(t, (e.total_in >> 16) & 255),
              E(t, (e.total_in >> 24) & 255))
            : (oe(t, e.adler >>> 16), oe(t, e.adler & 65535)),
          O(e),
          t.wrap > 0 && (t.wrap = -t.wrap),
          t.pending !== 0 ? 0 : 1);
  },
  ci = e => {
    if (Re(e)) return -2;
    let n = e.state.status;
    return ((e.state = null), n === $ ? G(e, -3) : 0);
  },
  _i = (e, n) => {
    let t = n.length;
    if (Re(e)) return -2;
    let i = e.state,
      a = i.wrap;
    if (a === 2 || (a === 1 && i.status !== ee) || i.lookahead) return -2;
    if ((a === 1 && (e.adler = ge(e.adler, n, t, 0)), (i.wrap = 0), t >= i.w_size)) {
      a === 0 && (Z(i.head), (i.strstart = 0), (i.block_start = 0), (i.insert = 0));
      let u = new Uint8Array(i.w_size);
      (u.set(n.subarray(t - i.w_size, t), 0), (n = u), (t = i.w_size));
    }
    let r = e.avail_in,
      s = e.next_in,
      h = e.input;
    for (e.avail_in = t, e.next_in = 0, e.input = n, te(i); i.lookahead >= R;) {
      let u = i.strstart,
        l = i.lookahead - (R - 1);
      do (J(i, u), u++);
      while (--l);
      ((i.strstart = u), (i.lookahead = R - 1), te(i));
    }
    return (
      (i.strstart += i.lookahead),
      (i.block_start = i.strstart),
      (i.insert = i.lookahead),
      (i.lookahead = 0),
      (i.match_length = i.prev_length = R - 1),
      (i.match_available = 0),
      (e.next_in = s),
      (e.input = h),
      (e.avail_in = r),
      (i.wrap = a),
      0
    );
  },
  we = 16209,
  bi = 16191;
function gi(e, n) {
  let t,
    i,
    a,
    r,
    s,
    h,
    u,
    l,
    o,
    v,
    d,
    f,
    y,
    _,
    b,
    g,
    p,
    c,
    m,
    k,
    x,
    M,
    A,
    w,
    z = e.state;
  ((t = e.next_in),
    (A = e.input),
    (i = t + (e.avail_in - 5)),
    (a = e.next_out),
    (w = e.output),
    (r = a - (n - e.avail_out)),
    (s = a + (e.avail_out - 257)),
    (h = z.dmax),
    (u = z.wsize),
    (l = z.whave),
    (o = z.wnext),
    (v = z.window),
    (d = z.hold),
    (f = z.bits),
    (y = z.lencode),
    (_ = z.distcode),
    (b = (1 << z.lenbits) - 1),
    (g = (1 << z.distbits) - 1));
  e: do {
    (f < 15 && ((d += A[t++] << f), (f += 8), (d += A[t++] << f), (f += 8)), (p = y[d & b]));
    t: for (;;) {
      if (((c = p >>> 24), (d >>>= c), (f -= c), (c = (p >>> 16) & 255), c === 0))
        w[a++] = p & 65535;
      else if (c & 16) {
        ((m = p & 65535),
          (c &= 15),
          c &&
            (f < c && ((d += A[t++] << f), (f += 8)),
            (m += d & ((1 << c) - 1)),
            (d >>>= c),
            (f -= c)),
          f < 15 && ((d += A[t++] << f), (f += 8), (d += A[t++] << f), (f += 8)),
          (p = _[d & g]));
        n: for (;;) {
          if (((c = p >>> 24), (d >>>= c), (f -= c), (c = (p >>> 16) & 255), c & 16)) {
            if (
              ((k = p & 65535),
              (c &= 15),
              f < c && ((d += A[t++] << f), (f += 8), f < c && ((d += A[t++] << f), (f += 8))),
              (k += d & ((1 << c) - 1)),
              k > h)
            ) {
              ((e.msg = 'invalid distance too far back'), (z.mode = we));
              break e;
            }
            if (((d >>>= c), (f -= c), (c = a - r), k > c)) {
              if (((c = k - c), c > l && z.sane)) {
                ((e.msg = 'invalid distance too far back'), (z.mode = we));
                break e;
              }
              if (((x = 0), (M = v), o === 0)) {
                if (((x += u - c), c < m)) {
                  m -= c;
                  do w[a++] = v[x++];
                  while (--c);
                  ((x = a - k), (M = w));
                }
              } else if (o < c) {
                if (((x += u + o - c), (c -= o), c < m)) {
                  m -= c;
                  do w[a++] = v[x++];
                  while (--c);
                  if (((x = 0), o < m)) {
                    ((c = o), (m -= c));
                    do w[a++] = v[x++];
                    while (--c);
                    ((x = a - k), (M = w));
                  }
                }
              } else if (((x += o - c), c < m)) {
                m -= c;
                do w[a++] = v[x++];
                while (--c);
                ((x = a - k), (M = w));
              }
              for (; m > 2;) ((w[a++] = M[x++]), (w[a++] = M[x++]), (w[a++] = M[x++]), (m -= 3));
              m && ((w[a++] = M[x++]), m > 1 && (w[a++] = M[x++]));
            } else {
              x = a - k;
              do ((w[a++] = w[x++]), (w[a++] = w[x++]), (w[a++] = w[x++]), (m -= 3));
              while (m > 2);
              m && ((w[a++] = w[x++]), m > 1 && (w[a++] = w[x++]));
            }
          } else if ((c & 64) === 0) {
            p = _[(p & 65535) + (d & ((1 << c) - 1))];
            continue n;
          } else {
            ((e.msg = 'invalid distance code'), (z.mode = we));
            break e;
          }
          break;
        }
      } else if ((c & 64) === 0) {
        p = y[(p & 65535) + (d & ((1 << c) - 1))];
        continue t;
      } else if (c & 32) {
        z.mode = bi;
        break e;
      } else {
        ((e.msg = 'invalid literal/length code'), (z.mode = we));
        break e;
      }
      break;
    }
  } while (t < i && a < s);
  ((m = f >> 3),
    (t -= m),
    (f -= m << 3),
    (d &= (1 << f) - 1),
    (e.next_in = t),
    (e.next_out = a),
    (e.avail_in = t < i ? 5 + (i - t) : 5 - (t - i)),
    (e.avail_out = a < s ? 257 + (s - a) : 257 - (a - s)),
    (z.hold = d),
    (z.bits = f));
}
var ve = 15,
  gt = 852,
  mt = 592,
  pt = 0,
  Oe = 1,
  wt = 2,
  mi = new Uint16Array([
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
    163, 195, 227, 258, 0, 0,
  ]),
  pi = new Uint8Array([
    16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20, 20,
    21, 21, 21, 21, 16, 199, 75,
  ]),
  wi = new Uint16Array([
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
    3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
  ]),
  vi = new Uint8Array([
    16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 26,
    27, 27, 28, 28, 29, 29, 64, 64,
  ]),
  de = (e, n, t, i, a, r, s, h) => {
    let u = h.bits,
      l = 0,
      o = 0,
      v = 0,
      d = 0,
      f = 0,
      y = 0,
      _ = 0,
      b = 0,
      g = 0,
      p = 0,
      c,
      m,
      k,
      x,
      M,
      A = null,
      w,
      z = new Uint16Array(16),
      T = new Uint16Array(16),
      j = null,
      lt,
      me,
      pe;
    for (l = 0; l <= ve; l++) z[l] = 0;
    for (o = 0; o < i; o++) z[n[t + o]]++;
    for (f = u, d = ve; d >= 1 && z[d] === 0; d--);
    if ((f > d && (f = d), d === 0))
      return ((a[r++] = 20971520), (a[r++] = 20971520), (h.bits = 1), 0);
    for (v = 1; v < d && z[v] === 0; v++);
    for (f < v && (f = v), b = 1, l = 1; l <= ve; l++)
      if (((b <<= 1), (b -= z[l]), b < 0)) return -1;
    if (b > 0 && (e === pt || d !== 1)) return -1;
    for (T[1] = 0, l = 1; l < ve; l++) T[l + 1] = T[l] + z[l];
    for (o = 0; o < i; o++) n[t + o] !== 0 && (s[T[n[t + o]]++] = o);
    if (
      (e === pt
        ? ((A = j = s), (w = 20))
        : e === Oe
          ? ((A = mi), (j = pi), (w = 257))
          : ((A = wi), (j = vi), (w = 0)),
      (p = 0),
      (o = 0),
      (l = v),
      (M = r),
      (y = f),
      (_ = 0),
      (k = -1),
      (g = 1 << f),
      (x = g - 1),
      (e === Oe && g > gt) || (e === wt && g > mt))
    )
      return 1;
    for (;;) {
      ((lt = l - _),
        s[o] + 1 < w
          ? ((me = 0), (pe = s[o]))
          : s[o] >= w
            ? ((me = j[s[o] - w]), (pe = A[s[o] - w]))
            : ((me = 96), (pe = 0)),
        (c = 1 << (l - _)),
        (m = 1 << y),
        (v = m));
      do ((m -= c), (a[M + (p >> _) + m] = (lt << 24) | (me << 16) | pe | 0));
      while (m !== 0);
      for (c = 1 << (l - 1); p & c;) c >>= 1;
      if ((c !== 0 ? ((p &= c - 1), (p += c)) : (p = 0), o++, --z[l] === 0)) {
        if (l === d) break;
        l = n[t + s[o]];
      }
      if (l > f && (p & x) !== k) {
        for (
          _ === 0 && (_ = f), M += v, y = l - _, b = 1 << y;
          y + _ < d && ((b -= z[y + _]), !(b <= 0));
        )
          (y++, (b <<= 1));
        if (((g += 1 << y), (e === Oe && g > gt) || (e === wt && g > mt))) return 1;
        ((k = p & x), (a[k] = (f << 24) | (y << 16) | (M - r) | 0));
      }
    }
    return (p !== 0 && (a[M + p] = ((l - _) << 24) | 4194304), (h.bits = f), 0);
  },
  xi = 0,
  dn = 1,
  cn = 2,
  Ae = 16180,
  vt = 16181,
  xt = 16182,
  yt = 16183,
  kt = 16184,
  Mt = 16185,
  zt = 16186,
  Et = 16187,
  Rt = 16188,
  At = 16189,
  Ee = 16190,
  B = 16191,
  Ce = 16192,
  Ut = 16193,
  Le = 16194,
  It = 16195,
  St = 16196,
  Tt = 16197,
  Dt = 16198,
  xe = 16199,
  ye = 16200,
  Nt = 16201,
  Ot = 16202,
  Ct = 16203,
  Lt = 16204,
  Pt = 16205,
  Pe = 16206,
  Ft = 16207,
  Yt = 16208,
  U = 16209,
  Ve = 16210,
  _n = 16211,
  yi = 852,
  ki = 592;
var Bt = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24),
  Mi = class {
    constructor() {
      ((this.strm = null),
        (this.mode = 0),
        (this.last = !1),
        (this.wrap = 0),
        (this.havedict = !1),
        (this.flags = 0),
        (this.dmax = 0),
        (this.check = 0),
        (this.total = 0),
        (this.head = null),
        (this.wbits = 0),
        (this.wsize = 0),
        (this.whave = 0),
        (this.wnext = 0),
        (this.window = null),
        (this.hold = 0),
        (this.bits = 0),
        (this.length = 0),
        (this.offset = 0),
        (this.extra = 0),
        (this.lencode = null),
        (this.distcode = null),
        (this.lenbits = 0),
        (this.distbits = 0),
        (this.ncode = 0),
        (this.nlen = 0),
        (this.ndist = 0),
        (this.have = 0),
        (this.next = null),
        (this.lens = new Uint16Array(320)),
        (this.work = new Uint16Array(288)),
        (this.lendyn = null),
        (this.distdyn = null),
        (this.sane = 0),
        (this.back = 0),
        (this.was = 0));
    }
  },
  re = e => {
    if (!e) return 1;
    let n = e.state;
    return !n || n.strm !== e || n.mode < Ae || n.mode > _n ? 1 : 0;
  },
  zi = e => {
    if (re(e)) return -2;
    let n = e.state;
    return (
      (e.total_in = e.total_out = n.total = 0),
      (e.msg = ''),
      n.wrap && (e.adler = n.wrap & 1),
      (n.mode = Ae),
      (n.last = 0),
      (n.havedict = 0),
      (n.flags = -1),
      (n.dmax = 32768),
      (n.head = null),
      (n.hold = 0),
      (n.bits = 0),
      (n.lencode = n.lendyn = new Int32Array(yi)),
      (n.distcode = n.distdyn = new Int32Array(ki)),
      (n.sane = 1),
      (n.back = -1),
      0
    );
  },
  bn = e => {
    if (re(e)) return -2;
    let n = e.state;
    return ((n.wsize = 0), (n.whave = 0), (n.wnext = 0), zi(e));
  },
  Ei = (e, n) => {
    let t;
    if (re(e)) return -2;
    let i = e.state;
    return (
      n < 0 ? ((t = 0), (n = -n)) : ((t = (n >> 4) + 5), n < 48 && (n &= 15)),
      n && (n < 8 || n > 15)
        ? -2
        : (i.window !== null && i.wbits !== n && (i.window = null),
          (i.wrap = t),
          (i.wbits = n),
          bn(e))
    );
  },
  Ri = (e, n) => {
    if (!e) return -2;
    let t = new Mi();
    ((e.state = t), (t.strm = e), (t.window = null), (t.mode = Ae));
    let i = Ei(e, n);
    return (i !== 0 && (e.state = null), i);
  };
var Xt = !0,
  Fe,
  Ye,
  Ai = e => {
    if (Xt) {
      ((Fe = new Int32Array(512)), (Ye = new Int32Array(32)));
      let n = 0;
      for (; n < 144;) e.lens[n++] = 8;
      for (; n < 256;) e.lens[n++] = 9;
      for (; n < 280;) e.lens[n++] = 7;
      for (; n < 288;) e.lens[n++] = 8;
      for (de(dn, e.lens, 0, 288, Fe, 0, e.work, { bits: 9 }), n = 0; n < 32;) e.lens[n++] = 5;
      (de(cn, e.lens, 0, 32, Ye, 0, e.work, { bits: 5 }), (Xt = !1));
    }
    ((e.lencode = Fe), (e.lenbits = 9), (e.distcode = Ye), (e.distbits = 5));
  },
  gn = (e, n, t, i) => {
    let a,
      r = e.state;
    return (
      r.window === null && (r.window = new Uint8Array(1 << r.wbits)),
      r.wsize === 0 && ((r.wsize = 1 << r.wbits), (r.wnext = 0), (r.whave = 0)),
      i >= r.wsize
        ? (r.window.set(n.subarray(t - r.wsize, t), 0), (r.wnext = 0), (r.whave = r.wsize))
        : ((a = r.wsize - r.wnext),
          a > i && (a = i),
          r.window.set(n.subarray(t - i, t - i + a), r.wnext),
          (i -= a),
          i
            ? (r.window.set(n.subarray(t - i, t), 0), (r.wnext = i), (r.whave = r.wsize))
            : ((r.wnext += a),
              r.wnext === r.wsize && (r.wnext = 0),
              r.whave < r.wsize && (r.whave += a))),
      0
    );
  },
  Be = (e, n) => {
    let t,
      i,
      a,
      r,
      s,
      h,
      u,
      l,
      o,
      v,
      d,
      f,
      y,
      _,
      b = 0,
      g,
      p,
      c,
      m,
      k,
      x,
      M,
      A,
      w = new Uint8Array(4),
      z,
      T,
      j = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
    if (re(e) || !e.output || (!e.input && e.avail_in !== 0)) return -2;
    ((t = e.state),
      t.mode === B && (t.mode = Ce),
      (s = e.next_out),
      (a = e.output),
      (u = e.avail_out),
      (r = e.next_in),
      (i = e.input),
      (h = e.avail_in),
      (l = t.hold),
      (o = t.bits),
      (v = h),
      (d = u),
      (A = 0));
    e: for (;;)
      switch (t.mode) {
        case Ae:
          if (t.wrap === 0) {
            t.mode = Ce;
            break;
          }
          for (; o < 16;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          if (t.wrap & 2 && l === 35615) {
            (t.wbits === 0 && (t.wbits = 15),
              (t.check = 0),
              (w[0] = l & 255),
              (w[1] = (l >>> 8) & 255),
              (t.check = I(t.check, w, 2, 0)),
              (l = 0),
              (o = 0),
              (t.mode = vt));
            break;
          }
          if ((t.head && (t.head.done = !1), !(t.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)) {
            ((e.msg = 'incorrect header check'), (t.mode = U));
            break;
          }
          if ((l & 15) !== 8) {
            ((e.msg = 'unknown compression method'), (t.mode = U));
            break;
          }
          if (
            ((l >>>= 4),
            (o -= 4),
            (M = (l & 15) + 8),
            t.wbits === 0 && (t.wbits = M),
            M > 15 || M > t.wbits)
          ) {
            ((e.msg = 'invalid window size'), (t.mode = U));
            break;
          }
          ((t.dmax = 1 << t.wbits),
            (t.flags = 0),
            (e.adler = t.check = 1),
            (t.mode = l & 512 ? At : B),
            (l = 0),
            (o = 0));
          break;
        case vt:
          for (; o < 16;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          if (((t.flags = l), (t.flags & 255) !== 8)) {
            ((e.msg = 'unknown compression method'), (t.mode = U));
            break;
          }
          if (t.flags & 57344) {
            ((e.msg = 'unknown header flags set'), (t.mode = U));
            break;
          }
          (t.head && (t.head.text = (l >> 8) & 1),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((w[0] = l & 255), (w[1] = (l >>> 8) & 255), (t.check = I(t.check, w, 2, 0))),
            (l = 0),
            (o = 0),
            (t.mode = xt));
        case xt:
          for (; o < 32;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          (t.head && (t.head.time = l >>> 0),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((w[0] = l & 255),
              (w[1] = (l >>> 8) & 255),
              (w[2] = (l >>> 16) & 255),
              (w[3] = (l >>> 24) & 255),
              (t.check = I(t.check, w, 4, 0))),
            (l = 0),
            (o = 0),
            (t.mode = yt));
        case yt:
          for (; o < 16;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          (t.head && ((t.head.xflags = l & 255), (t.head.os = l >> 8)),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((w[0] = l & 255), (w[1] = (l >>> 8) & 255), (t.check = I(t.check, w, 2, 0))),
            (l = 0),
            (o = 0),
            (t.mode = kt));
        case kt:
          if (t.flags & 1024) {
            for (; o < 16;) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            ((t.length = l),
              t.head && (t.head.extra_len = l),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((w[0] = l & 255), (w[1] = (l >>> 8) & 255), (t.check = I(t.check, w, 2, 0))),
              (l = 0),
              (o = 0));
          } else t.head && (t.head.extra = null);
          t.mode = Mt;
        case Mt:
          if (
            t.flags & 1024 &&
            ((f = t.length),
            f > h && (f = h),
            f &&
              (t.head &&
                ((M = t.head.extra_len - t.length),
                t.head.extra || (t.head.extra = new Uint8Array(t.head.extra_len)),
                t.head.extra.set(i.subarray(r, r + f), M)),
              t.flags & 512 && t.wrap & 4 && (t.check = I(t.check, i, f, r)),
              (h -= f),
              (r += f),
              (t.length -= f)),
            t.length)
          )
            break e;
          ((t.length = 0), (t.mode = zt));
        case zt:
          if (t.flags & 2048) {
            if (h === 0) break e;
            f = 0;
            do
              ((M = i[r + f++]),
                t.head &&
                  M &&
                  t.length < 65536 &&
                  ((t.head.name += String.fromCharCode(M)), t.length++));
            while (M && f < h);
            if (
              (t.flags & 512 && t.wrap & 4 && (t.check = I(t.check, i, f, r)),
              (h -= f),
              (r += f),
              M)
            )
              break e;
          } else t.head && (t.head.name = null);
          ((t.length = 0), (t.mode = Et));
        case Et:
          if (t.flags & 4096) {
            if (h === 0) break e;
            f = 0;
            do
              ((M = i[r + f++]),
                t.head &&
                  M &&
                  t.length < 65536 &&
                  ((t.head.comment += String.fromCharCode(M)), t.length++));
            while (M && f < h);
            if (
              (t.flags & 512 && t.wrap & 4 && (t.check = I(t.check, i, f, r)),
              (h -= f),
              (r += f),
              M)
            )
              break e;
          } else t.head && (t.head.comment = null);
          t.mode = Rt;
        case Rt:
          if (t.flags & 512) {
            for (; o < 16;) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            if (t.wrap & 4 && l !== (t.check & 65535)) {
              ((e.msg = 'header crc mismatch'), (t.mode = U));
              break;
            }
            ((l = 0), (o = 0));
          }
          (t.head && ((t.head.hcrc = (t.flags >> 9) & 1), (t.head.done = !0)),
            (e.adler = t.check = 0),
            (t.mode = B));
          break;
        case At:
          for (; o < 32;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          ((e.adler = t.check = Bt(l)), (l = 0), (o = 0), (t.mode = Ee));
        case Ee:
          if (t.havedict === 0)
            return (
              (e.next_out = s),
              (e.avail_out = u),
              (e.next_in = r),
              (e.avail_in = h),
              (t.hold = l),
              (t.bits = o),
              2
            );
          ((e.adler = t.check = 1), (t.mode = B));
        case B:
          if (n === 5 || n === 6) break e;
        case Ce:
          if (t.last) {
            ((l >>>= o & 7), (o -= o & 7), (t.mode = Pe));
            break;
          }
          for (; o < 3;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          switch (((t.last = l & 1), (l >>>= 1), (o -= 1), l & 3)) {
            case 0:
              t.mode = Ut;
              break;
            case 1:
              if ((Ai(t), (t.mode = xe), n === 6)) {
                ((l >>>= 2), (o -= 2));
                break e;
              }
              break;
            case 2:
              t.mode = St;
              break;
            case 3:
              ((e.msg = 'invalid block type'), (t.mode = U));
          }
          ((l >>>= 2), (o -= 2));
          break;
        case Ut:
          for (l >>>= o & 7, o -= o & 7; o < 32;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
            ((e.msg = 'invalid stored block lengths'), (t.mode = U));
            break;
          }
          if (((t.length = l & 65535), (l = 0), (o = 0), (t.mode = Le), n === 6)) break e;
        case Le:
          t.mode = It;
        case It:
          if (((f = t.length), f)) {
            if ((f > h && (f = h), f > u && (f = u), f === 0)) break e;
            (a.set(i.subarray(r, r + f), s),
              (h -= f),
              (r += f),
              (u -= f),
              (s += f),
              (t.length -= f));
            break;
          }
          t.mode = B;
          break;
        case St:
          for (; o < 14;) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          if (
            ((t.nlen = (l & 31) + 257),
            (l >>>= 5),
            (o -= 5),
            (t.ndist = (l & 31) + 1),
            (l >>>= 5),
            (o -= 5),
            (t.ncode = (l & 15) + 4),
            (l >>>= 4),
            (o -= 4),
            t.nlen > 286 || t.ndist > 30)
          ) {
            ((e.msg = 'too many length or distance symbols'), (t.mode = U));
            break;
          }
          ((t.have = 0), (t.mode = Tt));
        case Tt:
          for (; t.have < t.ncode;) {
            for (; o < 3;) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            ((t.lens[j[t.have++]] = l & 7), (l >>>= 3), (o -= 3));
          }
          for (; t.have < 19;) t.lens[j[t.have++]] = 0;
          if (
            ((t.lencode = t.lendyn),
            (t.lenbits = 7),
            (z = { bits: t.lenbits }),
            (A = de(xi, t.lens, 0, 19, t.lencode, 0, t.work, z)),
            (t.lenbits = z.bits),
            A)
          ) {
            ((e.msg = 'invalid code lengths set'), (t.mode = U));
            break;
          }
          ((t.have = 0), (t.mode = Dt));
        case Dt:
          for (; t.have < t.nlen + t.ndist;) {
            for (
              ;
              (b = t.lencode[l & ((1 << t.lenbits) - 1)]),
                (g = b >>> 24),
                (p = (b >>> 16) & 255),
                (c = b & 65535),
                !(g <= o);
            ) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            if (c < 16) ((l >>>= g), (o -= g), (t.lens[t.have++] = c));
            else {
              if (c === 16) {
                for (T = g + 2; o < T;) {
                  if (h === 0) break e;
                  (h--, (l += i[r++] << o), (o += 8));
                }
                if (((l >>>= g), (o -= g), t.have === 0)) {
                  ((e.msg = 'invalid bit length repeat'), (t.mode = U));
                  break;
                }
                ((M = t.lens[t.have - 1]), (f = 3 + (l & 3)), (l >>>= 2), (o -= 2));
              } else if (c === 17) {
                for (T = g + 3; o < T;) {
                  if (h === 0) break e;
                  (h--, (l += i[r++] << o), (o += 8));
                }
                ((l >>>= g), (o -= g), (M = 0), (f = 3 + (l & 7)), (l >>>= 3), (o -= 3));
              } else {
                for (T = g + 7; o < T;) {
                  if (h === 0) break e;
                  (h--, (l += i[r++] << o), (o += 8));
                }
                ((l >>>= g), (o -= g), (M = 0), (f = 11 + (l & 127)), (l >>>= 7), (o -= 7));
              }
              if (t.have + f > t.nlen + t.ndist) {
                ((e.msg = 'invalid bit length repeat'), (t.mode = U));
                break;
              }
              for (; f--;) t.lens[t.have++] = M;
            }
          }
          if (t.mode === U) break;
          if (t.lens[256] === 0) {
            ((e.msg = 'invalid code -- missing end-of-block'), (t.mode = U));
            break;
          }
          if (
            ((t.lenbits = 9),
            (z = { bits: t.lenbits }),
            (A = de(dn, t.lens, 0, t.nlen, t.lencode, 0, t.work, z)),
            (t.lenbits = z.bits),
            A)
          ) {
            ((e.msg = 'invalid literal/lengths set'), (t.mode = U));
            break;
          }
          if (
            ((t.distbits = 6),
            (t.distcode = t.distdyn),
            (z = { bits: t.distbits }),
            (A = de(cn, t.lens, t.nlen, t.ndist, t.distcode, 0, t.work, z)),
            (t.distbits = z.bits),
            A)
          ) {
            ((e.msg = 'invalid distances set'), (t.mode = U));
            break;
          }
          if (((t.mode = xe), n === 6)) break e;
        case xe:
          t.mode = ye;
        case ye:
          if (h >= 6 && u >= 258) {
            ((e.next_out = s),
              (e.avail_out = u),
              (e.next_in = r),
              (e.avail_in = h),
              (t.hold = l),
              (t.bits = o),
              gi(e, d),
              (s = e.next_out),
              (a = e.output),
              (u = e.avail_out),
              (r = e.next_in),
              (i = e.input),
              (h = e.avail_in),
              (l = t.hold),
              (o = t.bits),
              t.mode === B && (t.back = -1));
            break;
          }
          for (
            t.back = 0;
            (b = t.lencode[l & ((1 << t.lenbits) - 1)]),
              (g = b >>> 24),
              (p = (b >>> 16) & 255),
              (c = b & 65535),
              !(g <= o);
          ) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          if (p && (p & 240) === 0) {
            for (
              m = g, k = p, x = c;
              (b = t.lencode[x + ((l & ((1 << (m + k)) - 1)) >> m)]),
                (g = b >>> 24),
                (p = (b >>> 16) & 255),
                (c = b & 65535),
                !(m + g <= o);
            ) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            ((l >>>= m), (o -= m), (t.back += m));
          }
          if (((l >>>= g), (o -= g), (t.back += g), (t.length = c), p === 0)) {
            t.mode = Pt;
            break;
          }
          if (p & 32) {
            ((t.back = -1), (t.mode = B));
            break;
          }
          if (p & 64) {
            ((e.msg = 'invalid literal/length code'), (t.mode = U));
            break;
          }
          ((t.extra = p & 15), (t.mode = Nt));
        case Nt:
          if (t.extra) {
            for (T = t.extra; o < T;) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            ((t.length += l & ((1 << t.extra) - 1)),
              (l >>>= t.extra),
              (o -= t.extra),
              (t.back += t.extra));
          }
          ((t.was = t.length), (t.mode = Ot));
        case Ot:
          for (
            ;
            (b = t.distcode[l & ((1 << t.distbits) - 1)]),
              (g = b >>> 24),
              (p = (b >>> 16) & 255),
              (c = b & 65535),
              !(g <= o);
          ) {
            if (h === 0) break e;
            (h--, (l += i[r++] << o), (o += 8));
          }
          if ((p & 240) === 0) {
            for (
              m = g, k = p, x = c;
              (b = t.distcode[x + ((l & ((1 << (m + k)) - 1)) >> m)]),
                (g = b >>> 24),
                (p = (b >>> 16) & 255),
                (c = b & 65535),
                !(m + g <= o);
            ) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            ((l >>>= m), (o -= m), (t.back += m));
          }
          if (((l >>>= g), (o -= g), (t.back += g), p & 64)) {
            ((e.msg = 'invalid distance code'), (t.mode = U));
            break;
          }
          ((t.offset = c), (t.extra = p & 15), (t.mode = Ct));
        case Ct:
          if (t.extra) {
            for (T = t.extra; o < T;) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            ((t.offset += l & ((1 << t.extra) - 1)),
              (l >>>= t.extra),
              (o -= t.extra),
              (t.back += t.extra));
          }
          if (t.offset > t.dmax) {
            ((e.msg = 'invalid distance too far back'), (t.mode = U));
            break;
          }
          t.mode = Lt;
        case Lt:
          if (u === 0) break e;
          if (((f = d - u), t.offset > f)) {
            if (((f = t.offset - f), f > t.whave && t.sane)) {
              ((e.msg = 'invalid distance too far back'), (t.mode = U));
              break;
            }
            (f > t.wnext ? ((f -= t.wnext), (y = t.wsize - f)) : (y = t.wnext - f),
              f > t.length && (f = t.length),
              (_ = t.window));
          } else ((_ = a), (y = s - t.offset), (f = t.length));
          (f > u && (f = u), (u -= f), (t.length -= f));
          do a[s++] = _[y++];
          while (--f);
          t.length === 0 && (t.mode = ye);
          break;
        case Pt:
          if (u === 0) break e;
          ((a[s++] = t.length), u--, (t.mode = ye));
          break;
        case Pe:
          if (t.wrap) {
            for (; o < 32;) {
              if (h === 0) break e;
              (h--, (l |= i[r++] << o), (o += 8));
            }
            if (
              ((d -= u),
              (e.total_out += d),
              (t.total += d),
              t.wrap & 4 &&
                d &&
                (e.adler = t.check = t.flags ? I(t.check, a, d, s - d) : ge(t.check, a, d, s - d)),
              (d = u),
              t.wrap & 4 && (t.flags ? l : Bt(l)) !== t.check)
            ) {
              ((e.msg = 'incorrect data check'), (t.mode = U));
              break;
            }
            ((l = 0), (o = 0));
          }
          t.mode = Ft;
        case Ft:
          if (t.wrap && t.flags) {
            for (; o < 32;) {
              if (h === 0) break e;
              (h--, (l += i[r++] << o), (o += 8));
            }
            if (t.wrap & 4 && l !== (t.total & 4294967295)) {
              ((e.msg = 'incorrect length check'), (t.mode = U));
              break;
            }
            ((l = 0), (o = 0));
          }
          t.mode = Yt;
        case Yt:
          A = 1;
          break e;
        case U:
          A = -3;
          break e;
        case Ve:
          return -4;
        case _n:
        default:
          return -2;
      }
    return (
      (e.next_out = s),
      (e.avail_out = u),
      (e.next_in = r),
      (e.avail_in = h),
      (t.hold = l),
      (t.bits = o),
      (t.wsize || (d !== e.avail_out && t.mode < U && (t.mode < Pe || n !== 4))) &&
      gn(e, e.output, e.next_out, d - e.avail_out)
        ? ((t.mode = Ve), -4)
        : ((v -= e.avail_in),
          (d -= e.avail_out),
          (e.total_in += v),
          (e.total_out += d),
          (t.total += d),
          t.wrap & 4 &&
            d &&
            (e.adler = t.check =
              t.flags ? I(t.check, a, d, e.next_out - d) : ge(t.check, a, d, e.next_out - d)),
          (e.data_type =
            t.bits +
            (t.last ? 64 : 0) +
            (t.mode === B ? 128 : 0) +
            (t.mode === xe || t.mode === Le ? 256 : 0)),
          ((v === 0 && d === 0) || n === 4) && A === 0 && (A = -5),
          A)
    );
  },
  Zt = e => {
    if (re(e)) return -2;
    let n = e.state;
    return (n.window && (n.window = null), (e.state = null), 0);
  };
var Ht = (e, n) => {
    let t = n.length,
      i,
      a,
      r;
    return re(e) || ((i = e.state), i.wrap !== 0 && i.mode !== Ee)
      ? -2
      : i.mode === Ee && ((a = 1), (a = ge(a, n, t, 0)), a !== i.check)
        ? -3
        : ((r = gn(e, n, t, t)), r ? ((i.mode = Ve), -4) : ((i.havedict = 1), 0));
  },
  mn = class {
    constructor() {
      ((this.input = null),
        (this.next_in = 0),
        (this.avail_in = 0),
        (this.total_in = 0),
        (this.output = null),
        (this.next_out = 0),
        (this.avail_out = 0),
        (this.total_out = 0),
        (this.msg = ''),
        (this.state = null),
        (this.data_type = 2),
        (this.adler = 0));
    }
  };
var pn = e => {
    let n = new Uint8Array(e.reduce((i, a) => i + a.length, 0)),
      t = 0;
    for (let i of e) (n.set(i, t), (t += i.length));
    return n;
  },
  jt = Object.prototype.toString,
  Ui = {
    level: -1,
    chunkSize: 16384,
    windowBits: 15,
    memLevel: 8,
    strategy: 0,
    raw: !1,
    gzip: !1,
    legacyHash: !1,
    dictionary: new Uint8Array(0),
  },
  Ii = class {
    constructor(e = {}) {
      S(this, 'options');
      S(this, 'err');
      S(this, 'msg');
      S(this, 'ended');
      S(this, 'started');
      S(this, 'chunks');
      S(this, 'strm');
      S(this, 'result');
      this.options = Object.assign({}, Ui, e);
      let n = this.options;
      (n.raw && n.windowBits > 0
        ? (n.windowBits = -n.windowBits)
        : n.gzip && n.windowBits > 0 && n.windowBits < 16 && (n.windowBits += 16),
        (this.err = 0),
        (this.msg = ''),
        (this.ended = !1),
        (this.started = !1),
        (this.chunks = []),
        (this.result = new Uint8Array(0)),
        (this.strm = new mn()),
        (this.strm.avail_out = 0));
      let t = ui(this.strm, n.level, 8, n.windowBits, n.memLevel, n.strategy, n.legacyHash);
      if (t !== 0) throw new Error(V[t]);
      jt.call(n.dictionary) === '[object ArrayBuffer]' &&
        (n.dictionary = new Uint8Array(n.dictionary));
      let i = n.dictionary;
      if (i.length) {
        if (n.gzip) throw new Error('dictionary is not supported with gzip');
        if (((t = _i(this.strm, i)), t !== 0)) throw new Error(V[t]);
      }
    }
    push(e, n = !1) {
      let t = this.strm,
        i = this.options.chunkSize,
        a,
        r;
      if (this.ended) return !1;
      for (
        typeof n == 'number' ? (r = n) : (r = n === !0 ? 4 : 0),
          typeof e == 'string'
            ? (t.input = new TextEncoder().encode(e))
            : jt.call(e) === '[object ArrayBuffer]'
              ? (t.input = new Uint8Array(e))
              : (t.input = e),
          t.next_in = 0,
          t.avail_in = t.input.length,
          this.started || ((this.started = !0), this.onStart(t));
        ;
      ) {
        if (
          (t.avail_out === 0 &&
            ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
          (r === 2 || r === 3) && t.avail_out <= 6)
        ) {
          (this.onData(t.output.subarray(0, t.next_out)), (t.avail_out = 0));
          continue;
        }
        if (((a = di(t, r)), a === -2)) break;
        if (a === 1) {
          (t.next_out > 0 && this.onData(t.output.subarray(0, t.next_out)), (a = ci(this.strm)));
          break;
        }
        if (t.avail_out === 0) {
          this.onData(t.output);
          continue;
        }
        if (r > 0 && t.next_out > 0) {
          (this.onData(t.output.subarray(0, t.next_out)), (t.avail_out = 0));
          continue;
        }
        if (t.avail_in === 0) return !0;
      }
      return (
        (this.err = a),
        (this.msg = t.msg || V[a]),
        (this.ended = !0),
        this.onEnd(a),
        a === 0
      );
    }
    onStart(e) {}
    onData(e) {
      this.chunks.push(e);
    }
    onEnd(e) {
      (e === 0 && (this.result = pn(this.chunks)), (this.chunks = []));
    }
  };
function Si(e, n = {}) {
  let t = new Ii(n);
  if ((t.push(e, !0), t.err)) throw new Error(t.msg);
  return t.result;
}
function wn(e, n = {}) {
  return Si(e, Object.assign({}, n, { raw: !0 }));
}
var Kt = Object.prototype.toString,
  Ti = { chunkSize: 1024 * 64, windowBits: 15, raw: !1, dictionary: new Uint8Array(0) },
  Di = class {
    constructor(e = {}) {
      S(this, 'options');
      S(this, 'err');
      S(this, 'msg');
      S(this, 'ended');
      S(this, 'started');
      S(this, 'chunks');
      S(this, 'strm');
      S(this, 'result');
      this.options = Object.assign({}, Ti, e);
      let n = this.options;
      (n.raw &&
        n.windowBits >= 0 &&
        n.windowBits < 16 &&
        ((n.windowBits = -n.windowBits), n.windowBits === 0 && (n.windowBits = -15)),
        n.windowBits >= 0 && n.windowBits < 16 && !e.windowBits && (n.windowBits += 32),
        n.windowBits > 15 && n.windowBits < 48 && (n.windowBits & 15) === 0 && (n.windowBits |= 15),
        (this.err = 0),
        (this.msg = ''),
        (this.ended = !1),
        (this.started = !1),
        (this.chunks = []),
        (this.result = new Uint8Array(0)),
        (this.strm = new mn()),
        (this.strm.avail_out = 0));
      let t = Ri(this.strm, n.windowBits);
      if (t !== 0) throw new Error(V[t]);
      Kt.call(n.dictionary) === '[object ArrayBuffer]' &&
        (n.dictionary = new Uint8Array(n.dictionary));
      let i = n.dictionary;
      if (n.raw && i.length && ((t = Ht(this.strm, i)), t !== 0)) throw new Error(V[t]);
    }
    push(e, n = !1) {
      let t = this.strm,
        i = this.options.chunkSize,
        a,
        r,
        s;
      if (this.ended) return this.err === 0;
      for (
        typeof n == 'number' ? (r = n) : (r = n === !0 ? 4 : 0),
          Kt.call(e) === '[object ArrayBuffer]' ? (t.input = new Uint8Array(e)) : (t.input = e),
          t.next_in = 0,
          t.avail_in = t.input.length,
          this.started || ((this.started = !0), this.onStart(t));
        ;
      ) {
        if (
          (t.avail_out === 0 &&
            ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
          (a = Be(t, r)),
          a === 2)
        ) {
          let h = this.options.dictionary;
          h.length && ((a = Ht(t, h)), a === 0 ? (a = Be(t, r)) : a === -3 && (a = 2));
        }
        for (
          ;
          t.avail_in > 0 &&
          a === 1 &&
          t.state.wrap & 2 &&
          t.state.flags !== 0 &&
          t.input[t.next_in] !== 0;
        )
          (bn(t), (a = Be(t, r)));
        if (a === -2 || a === -3 || a === 2 || a === -4) break;
        if (
          ((s = t.avail_out),
          t.next_out &&
            (t.avail_out === 0 || a === 1 || r > 0) &&
            (this.onData(
              t.output.length === t.next_out ? t.output : t.output.subarray(0, t.next_out)
            ),
            (t.avail_out = 0),
            (t.next_out = 0)),
          !((a === 0 || a === -5) && s === 0))
        ) {
          if (a === 1) {
            a = Zt(this.strm);
            break;
          }
          if (t.avail_in === 0) {
            if (r === 4) {
              ((a = Zt(this.strm)), a === 0 && (a = -5));
              break;
            }
            return !0;
          }
        }
      }
      return (
        (this.err = a),
        (this.msg = t.msg || V[a]),
        (this.ended = !0),
        this.onEnd(a),
        a === 0
      );
    }
    onStart(e) {}
    onData(e) {
      this.chunks.push(e);
    }
    onEnd(e) {
      (e === 0 && (this.result = pn(this.chunks)), (this.chunks = []));
    }
  };
function Ni(e, n = {}) {
  let t = new Di(n);
  if ((t.push(e, !0), t.err)) throw new Error(t.msg);
  let i = t.result;
  return n.toText ? new TextDecoder().decode(i) : i;
}
function vn(e, n = {}) {
  return Ni(e, { ...n, raw: !0 });
}
var Oi = ['rect', 'ellipse', 'polygon', 'freehand', 'mask'];
function nt(e) {
  return Oi.indexOf(e) >= 0;
}
var na = { x: 0, y: 0, width: 0, height: 0, mask: new Uint8Array(0), count: 0 };
function xn(e, n = 0.75) {
  let t = Math.floor(e.length / 2);
  if (t < 3) return e.slice();
  let i = new Uint8Array(t);
  ((i[0] = 1), (i[t - 1] = 1));
  let a = [[0, t - 1]];
  for (; a.length;) {
    let [s, h] = a.pop();
    if (h <= s + 1) continue;
    let u = e[s * 2],
      l = e[s * 2 + 1],
      o = e[h * 2],
      v = e[h * 2 + 1],
      d = o - u,
      f = v - l,
      y = d * d + f * f,
      _ = -1,
      b = -1;
    for (let g = s + 1; g < h; g++) {
      let p = e[g * 2],
        c = e[g * 2 + 1],
        m;
      if (y === 0) m = Math.hypot(p - u, c - l);
      else {
        let k = ((p - u) * d + (c - l) * f) / y;
        ((k = Math.max(0, Math.min(1, k))), (m = Math.hypot(u + k * d - p, l + k * f - c)));
      }
      m > _ && ((_ = m), (b = g));
    }
    _ > n && b > 0 && ((i[b] = 1), a.push([s, b], [b, h]));
  }
  let r = [];
  for (let s = 0; s < t; s++) i[s] && r.push(e[s * 2], e[s * 2 + 1]);
  return r;
}
var L = 64,
  Rn = 64,
  An = 1232041332,
  it = 0,
  Un = 1,
  In = 2,
  Sn = 3,
  yn = 4,
  at = 5,
  Ci = 6,
  Tn = 7,
  Dn = 8,
  Li = 9,
  rt = 10,
  Nn = 128;
function kn(e, n = 'ROI') {
  if (e.length < L) return null;
  let t = new DataView(e.buffer, e.byteOffset, e.byteLength);
  if (t.getUint32(0, !1) !== An) return null;
  let i = [],
    a = t.getUint16(4, !1),
    r = t.getUint8(6),
    s = t.getInt16(8, !1),
    h = t.getInt16(10, !1),
    u = t.getInt16(12, !1),
    l = t.getInt16(14, !1),
    o = t.getUint16(16, !1),
    v = t.getUint16(50, !1),
    d = t.getInt32(56, !1),
    f = t.getInt32(60, !1),
    y = (v & Nn) !== 0,
    _ = n;
  if (f > 0 && f + Rn <= e.length) {
    let c = t.getInt32(f + 16, !1),
      m = t.getInt32(f + 20, !1);
    if (c > 0 && m > 0 && c + m * 2 <= e.length) {
      let k = '';
      for (let x = 0; x < m; x++) k += String.fromCharCode(t.getUint16(c + x * 2, !1));
      k && (_ = k);
    }
  }
  let b = { id: Xi(), name: _, source: 'imagej', page: d > 0 ? d - 1 : void 0 },
    g = l - h,
    p = u - s;
  switch (r) {
    case Un:
      return { roi: { ...b, kind: 'rect', x: h, y: s, width: g, height: p }, notes: i };
    case In:
      return { roi: { ...b, kind: 'ellipse', x: h, y: s, width: g, height: p }, notes: i };
    case Sn: {
      let c = t.getFloat32(18, !1),
        m = t.getFloat32(22, !1),
        k = t.getFloat32(26, !1),
        x = t.getFloat32(30, !1),
        M = t.getUint16(34, !1);
      return { roi: { ...b, kind: 'line', points: [c, m, k, x], lineWidth: M || 1 }, notes: i };
    }
    case it:
    case Tn:
    case Dn:
    case at:
    case yn:
    case rt: {
      if (
        o <= 0 ||
        (L + o * 4 > e.length &&
          ((o = Math.floor((e.length - L) / 4)),
          i.push('Coordinate list was truncated; imported the readable part.'),
          o < 2))
      )
        return null;
      let m = [];
      if (y && L + o * 4 + o * 8 <= e.length) {
        let k = L + o * 4;
        for (let x = 0; x < o; x++)
          m.push(t.getFloat32(k + x * 4, !1), t.getFloat32(k + o * 4 + x * 4, !1));
      } else
        for (let k = 0; k < o; k++)
          m.push(h + t.getInt16(L + k * 2, !1), s + t.getInt16(L + o * 2 + k * 2, !1));
      return r === rt
        ? { roi: { ...b, kind: 'point', points: m }, notes: i }
        : r === at || r === yn
          ? {
              roi: { ...b, kind: 'polyline', points: m, lineWidth: t.getUint16(34, !1) || 1 },
              notes: i,
            }
          : { roi: { ...b, kind: r === it ? 'polygon' : 'freehand', points: m }, notes: i };
    }
    case Li:
      return null;
    case Ci:
    default:
      return (a > 300 && i.push(`Unsupported ImageJ ROI type ${r}.`), null);
  }
}
function Pi(e, n) {
  let t,
    i = null,
    a = { left: 0, top: 0, right: 0, bottom: 0 },
    r = null;
  switch (e.kind) {
    case 'rect':
      ((t = Un),
        (a = {
          left: Math.round(e.x),
          top: Math.round(e.y),
          right: Math.round(e.x + e.width),
          bottom: Math.round(e.y + e.height),
        }));
      break;
    case 'ellipse':
      ((t = In),
        (a = {
          left: Math.round(e.x),
          top: Math.round(e.y),
          right: Math.round(e.x + e.width),
          bottom: Math.round(e.y + e.height),
        }));
      break;
    case 'line': {
      t = Sn;
      let _ = e.points;
      if (!_ || _.length < 4) return null;
      ((r = [_[0], _[1], _[2], _[3]]),
        (a = {
          left: Math.floor(Math.min(_[0], _[2])),
          top: Math.floor(Math.min(_[1], _[3])),
          right: Math.ceil(Math.max(_[0], _[2])),
          bottom: Math.ceil(Math.max(_[1], _[3])),
        }));
      break;
    }
    case 'polygon':
      ((t = it), (i = e.points));
      break;
    case 'freehand':
      ((t = Tn), (i = e.points));
      break;
    case 'polyline':
      ((t = at), (i = e.points));
      break;
    case 'point':
      ((t = rt), (i = e.points));
      break;
    case 'mask':
      if (((t = Dn), (i = n || null), !i || i.length < 6)) return null;
      break;
    default:
      return null;
  }
  if (i) {
    if (i.length < 4) return null;
    let _ = 1 / 0,
      b = 1 / 0,
      g = -1 / 0,
      p = -1 / 0;
    for (let c = 0; c + 1 < i.length; c += 2)
      ((_ = Math.min(_, i[c])),
        (g = Math.max(g, i[c])),
        (b = Math.min(b, i[c + 1])),
        (p = Math.max(p, i[c + 1])));
    a = { left: Math.floor(_), top: Math.floor(b), right: Math.ceil(g), bottom: Math.ceil(p) };
  }
  let s = i ? Math.floor(i.length / 2) : 0,
    h = i ? s * 4 + s * 8 : 0,
    u = e.name ? Array.from(e.name).slice(0, 512) : [],
    l = L + h,
    o = l + Rn,
    v = o + u.length * 2,
    d = new Uint8Array(v),
    f = new DataView(d.buffer);
  (f.setUint32(0, An, !1),
    f.setUint16(4, 228, !1),
    f.setUint8(6, t),
    f.setInt16(8, le(a.top), !1),
    f.setInt16(10, le(a.left), !1),
    f.setInt16(12, le(a.bottom), !1),
    f.setInt16(14, le(a.right), !1),
    f.setUint16(16, s, !1),
    r &&
      (f.setFloat32(18, r[0], !1),
      f.setFloat32(22, r[1], !1),
      f.setFloat32(26, r[2], !1),
      f.setFloat32(30, r[3], !1)));
  let y = e.lineWidth || 0;
  if (
    (f.setUint16(34, Math.min(255, Math.max(0, Math.round(y))), !1),
    f.setUint16(50, i ? Nn : 0, !1),
    f.setInt32(56, e.page !== void 0 ? e.page + 1 : 0, !1),
    f.setInt32(60, l, !1),
    i)
  ) {
    for (let b = 0; b < s; b++)
      (f.setInt16(L + b * 2, le(Math.round(i[b * 2] - a.left)), !1),
        f.setInt16(L + s * 2 + b * 2, le(Math.round(i[b * 2 + 1] - a.top)), !1));
    let _ = L + s * 4;
    for (let b = 0; b < s; b++)
      (f.setFloat32(_ + b * 4, i[b * 2], !1), f.setFloat32(_ + s * 4 + b * 4, i[b * 2 + 1], !1));
  }
  if (u.length > 0) {
    (f.setInt32(l + 16, o, !1), f.setInt32(l + 20, u.length, !1));
    for (let _ = 0; _ < u.length; _++) f.setUint16(o + _ * 2, u[_].charCodeAt(0), !1);
  }
  return d;
}
function Fi(e) {
  let n = new DataView(e.buffer, e.byteOffset, e.byteLength),
    t = -1;
  for (let s = e.length - 22; s >= 0 && s > e.length - 22 - 65536; s--)
    if (n.getUint32(s, !0) === 101010256) {
      t = s;
      break;
    }
  if (t < 0) return [];
  let i = n.getUint16(t + 10, !0),
    a = n.getUint32(t + 16, !0),
    r = [];
  for (let s = 0; s < i && !(a + 46 > e.length || n.getUint32(a, !0) !== 33639248); s++) {
    let h = n.getUint16(a + 10, !0),
      u = n.getUint32(a + 20, !0),
      l = n.getUint16(a + 28, !0),
      o = n.getUint16(a + 30, !0),
      v = n.getUint16(a + 32, !0),
      d = n.getUint32(a + 42, !0),
      f = new TextDecoder().decode(e.subarray(a + 46, a + 46 + l));
    if (d + 30 <= e.length && n.getUint32(d, !0) === 67324752) {
      let y = n.getUint16(d + 26, !0),
        _ = n.getUint16(d + 28, !0),
        b = d + 30 + y + _,
        g = e.subarray(b, b + u);
      try {
        let p = h === 0 ? g.slice() : vn(g);
        r.push({ name: f, bytes: p });
      } catch {}
    }
    a += 46 + l + o + v;
  }
  return r;
}
function Yi(e) {
  let n = [],
    t = [],
    i = 0;
  for (let o of e) {
    let v = new TextEncoder().encode(o.name),
      d = wn(o.bytes),
      f = Bi(o.bytes),
      y = new Uint8Array(30 + v.length + d.length),
      _ = new DataView(y.buffer);
    (_.setUint32(0, 67324752, !0),
      _.setUint16(4, 20, !0),
      _.setUint16(6, 0, !0),
      _.setUint16(8, 8, !0),
      _.setUint16(10, 0, !0),
      _.setUint16(12, 0, !0),
      _.setUint32(14, f, !0),
      _.setUint32(18, d.length, !0),
      _.setUint32(22, o.bytes.length, !0),
      _.setUint16(26, v.length, !0),
      _.setUint16(28, 0, !0),
      y.set(v, 30),
      y.set(d, 30 + v.length),
      n.push(y));
    let b = new Uint8Array(46 + v.length),
      g = new DataView(b.buffer);
    (g.setUint32(0, 33639248, !0),
      g.setUint16(4, 20, !0),
      g.setUint16(6, 20, !0),
      g.setUint16(8, 0, !0),
      g.setUint16(10, 8, !0),
      g.setUint32(16, f, !0),
      g.setUint32(20, d.length, !0),
      g.setUint32(24, o.bytes.length, !0),
      g.setUint16(28, v.length, !0),
      g.setUint32(42, i, !0),
      b.set(v, 46),
      t.push(b),
      (i += y.length));
  }
  let a = t.reduce((o, v) => o + v.length, 0),
    r = new Uint8Array(22),
    s = new DataView(r.buffer);
  (s.setUint32(0, 101010256, !0),
    s.setUint16(8, e.length, !0),
    s.setUint16(10, e.length, !0),
    s.setUint32(12, a, !0),
    s.setUint32(16, i, !0));
  let h = i + a + r.length,
    u = new Uint8Array(h),
    l = 0;
  for (let o of n) (u.set(o, l), (l += o.length));
  for (let o of t) (u.set(o, l), (l += o.length));
  return (u.set(r, l), u);
}
var Ue = null;
function Bi(e) {
  if (!Ue) {
    Ue = new Uint32Array(256);
    for (let t = 0; t < 256; t++) {
      let i = t;
      for (let a = 0; a < 8; a++) i = i & 1 ? 3988292384 ^ (i >>> 1) : i >>> 1;
      Ue[t] = i >>> 0;
    }
  }
  let n = 4294967295;
  for (let t = 0; t < e.length; t++) n = Ue[(n ^ e[t]) & 255] ^ (n >>> 8);
  return (n ^ 4294967295) >>> 0;
}
function oa(e, n) {
  if (!(e.length >= 4 && e[0] === 80 && e[1] === 75)) {
    let a = kn(e, zn(n));
    return a ? [a] : [];
  }
  let i = [];
  for (let a of Fi(e)) {
    let r = kn(a.bytes, zn(a.name));
    r && i.push(r);
  }
  return i;
}
function sa(e, n) {
  let t = [],
    i = [],
    a = new Set();
  for (let r of e) {
    let s = r.kind === 'mask' ? xn(n(r), 0.5) : void 0,
      h = Pi(r, s);
    if (!h) {
      i.push(r.name);
      continue;
    }
    let u = `${Mn(r.name)}.roi`,
      l = 2;
    for (; a.has(u);) u = `${Mn(r.name)}-${l++}.roi`;
    (a.add(u), t.push({ name: u, bytes: h }));
  }
  return { bytes: Yi(t), exported: t.length, skipped: i };
}
function Mn(e) {
  return (e || 'roi').replace(/[^\w.\- ]+/g, '_').slice(0, 100) || 'roi';
}
function zn(e) {
  return (e.split('/').pop() || e).replace(/\.roi$/i, '');
}
function le(e) {
  return Math.max(-32768, Math.min(32767, Math.round(e)));
}
var En = 0;
function Xi() {
  return (En++, `roi-${Date.now().toString(36)}-${En.toString(36)}`);
}
function ha(e) {
  return !(e.kind === 'mask' || (nt(e.kind) && e.angle));
}
export {
  kn as decodeImageJRoi,
  Pi as encodeImageJRoi,
  sa as exportImageJRois,
  oa as importImageJRois,
  ha as isLosslessForImageJ,
  Fi as readRoiZip,
  Yi as writeRoiZip,
};
