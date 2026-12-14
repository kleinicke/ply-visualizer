var e_ = Object.create;
var ws = Object.defineProperty;
var t_ = Object.getOwnPropertyDescriptor;
var n_ = Object.getOwnPropertyNames;
var i_ = Object.getPrototypeOf,
  r_ = Object.prototype.hasOwnProperty;
var o_ = (e, t, n) =>
  t in e ? ws(e, t, { enumerable: !0, configurable: !0, writable: !0, value: n }) : (e[t] = n);
var be = (e, t) => () => {
  try {
    return (t || e((t = { exports: {} }).exports, t), t.exports);
  } catch (n) {
    throw ((t = 0), n);
  }
};
var s_ = (e, t, n, i) => {
  if ((t && typeof t == 'object') || typeof t == 'function')
    for (let r of n_(t))
      !r_.call(e, r) &&
        r !== n &&
        ws(e, r, { get: () => t[r], enumerable: !(i = t_(t, r)) || i.enumerable });
  return e;
};
var a_ = (e, t, n) => (
  (n = e != null ? e_(i_(e)) : {}),
  s_(t || !e || !e.__esModule ? ws(n, 'default', { value: e, enumerable: !0 }) : n, e)
);
var qt = (e, t, n) => o_(e, typeof t != 'symbol' ? t + '' : t, n);
var nf = be((_x, Wn) => {
  'use strict';
  function Xn(e) {
    let t = e.length;
    for (; --t >= 0;) e[t] = 0;
  }
  var M_ = 0,
    Nc = 1,
    O_ = 2,
    C_ = 3,
    A_ = 258,
    Es = 29,
    ji = 256,
    Ti = ji + 1 + Es,
    Hn = 30,
    Ls = 19,
    Vc = 2 * Ti + 1,
    On = 15,
    Ms = 16,
    F_ = 7,
    Ps = 256,
    Gc = 16,
    $c = 17,
    Hc = 18,
    Fs = new Uint8Array([
      0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
    ]),
    Tr = new Uint8Array([
      0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
      13,
    ]),
    D_ = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
    Xc = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
    E_ = 512,
    Jt = new Array((Ti + 2) * 2);
  Xn(Jt);
  var Ui = new Array(Hn * 2);
  Xn(Ui);
  var Ri = new Array(E_);
  Xn(Ri);
  var zi = new Array(A_ - C_ + 1);
  Xn(zi);
  var Us = new Array(Es);
  Xn(Us);
  var Rr = new Array(Hn);
  Xn(Rr);
  function Os(e, t, n, i, r) {
    ((this.static_tree = e),
      (this.extra_bits = t),
      (this.extra_base = n),
      (this.elems = i),
      (this.max_length = r),
      (this.has_stree = e && e.length));
  }
  var Wc, Zc, Kc;
  function Cs(e, t) {
    ((this.dyn_tree = e), (this.max_code = 0), (this.stat_desc = t));
  }
  var qc = e => (e < 256 ? Ri[e] : Ri[256 + (e >>> 7)]),
    Bi = (e, t) => {
      ((e.pending_buf[e.pending++] = t & 255), (e.pending_buf[e.pending++] = (t >>> 8) & 255));
    },
    qe = (e, t, n) => {
      e.bi_valid > Ms - n
        ? ((e.bi_buf |= (t << e.bi_valid) & 65535),
          Bi(e, e.bi_buf),
          (e.bi_buf = t >> (Ms - e.bi_valid)),
          (e.bi_valid += n - Ms))
        : ((e.bi_buf |= (t << e.bi_valid) & 65535), (e.bi_valid += n));
    },
    At = (e, t, n) => {
      qe(e, n[t * 2], n[t * 2 + 1]);
    },
    Yc = (e, t) => {
      let n = 0;
      do ((n |= e & 1), (e >>>= 1), (n <<= 1));
      while (--t > 0);
      return n >>> 1;
    },
    L_ = e => {
      e.bi_valid === 16
        ? (Bi(e, e.bi_buf), (e.bi_buf = 0), (e.bi_valid = 0))
        : e.bi_valid >= 8 &&
          ((e.pending_buf[e.pending++] = e.bi_buf & 255), (e.bi_buf >>= 8), (e.bi_valid -= 8));
    },
    P_ = (e, t) => {
      let n = t.dyn_tree,
        i = t.max_code,
        r = t.stat_desc.static_tree,
        o = t.stat_desc.has_stree,
        s = t.stat_desc.extra_bits,
        a = t.stat_desc.extra_base,
        c = t.stat_desc.max_length,
        l,
        f,
        d,
        u,
        h,
        p,
        g = 0;
      for (u = 0; u <= On; u++) e.bl_count[u] = 0;
      for (n[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < Vc; l++)
        ((f = e.heap[l]),
          (u = n[n[f * 2 + 1] * 2 + 1] + 1),
          u > c && ((u = c), g++),
          (n[f * 2 + 1] = u),
          !(f > i) &&
            (e.bl_count[u]++,
            (h = 0),
            f >= a && (h = s[f - a]),
            (p = n[f * 2]),
            (e.opt_len += p * (u + h)),
            o && (e.static_len += p * (r[f * 2 + 1] + h))));
      if (g !== 0) {
        do {
          for (u = c - 1; e.bl_count[u] === 0;) u--;
          (e.bl_count[u]--, (e.bl_count[u + 1] += 2), e.bl_count[c]--, (g -= 2));
        } while (g > 0);
        for (u = c; u !== 0; u--)
          for (f = e.bl_count[u]; f !== 0;)
            ((d = e.heap[--l]),
              !(d > i) &&
                (n[d * 2 + 1] !== u &&
                  ((e.opt_len += (u - n[d * 2 + 1]) * n[d * 2]), (n[d * 2 + 1] = u)),
                f--));
      }
    },
    Jc = (e, t, n) => {
      let i = new Array(On + 1),
        r = 0,
        o,
        s;
      for (o = 1; o <= On; o++) ((r = (r + n[o - 1]) << 1), (i[o] = r));
      for (s = 0; s <= t; s++) {
        let a = e[s * 2 + 1];
        a !== 0 && (e[s * 2] = Yc(i[a]++, a));
      }
    },
    U_ = () => {
      let e,
        t,
        n,
        i,
        r,
        o = new Array(On + 1);
      for (n = 0, i = 0; i < Es - 1; i++) for (Us[i] = n, e = 0; e < 1 << Fs[i]; e++) zi[n++] = i;
      for (zi[n - 1] = i, r = 0, i = 0; i < 16; i++)
        for (Rr[i] = r, e = 0; e < 1 << Tr[i]; e++) Ri[r++] = i;
      for (r >>= 7; i < Hn; i++)
        for (Rr[i] = r << 7, e = 0; e < 1 << (Tr[i] - 7); e++) Ri[256 + r++] = i;
      for (t = 0; t <= On; t++) o[t] = 0;
      for (e = 0; e <= 143;) ((Jt[e * 2 + 1] = 8), e++, o[8]++);
      for (; e <= 255;) ((Jt[e * 2 + 1] = 9), e++, o[9]++);
      for (; e <= 279;) ((Jt[e * 2 + 1] = 7), e++, o[7]++);
      for (; e <= 287;) ((Jt[e * 2 + 1] = 8), e++, o[8]++);
      for (Jc(Jt, Ti + 1, o), e = 0; e < Hn; e++) ((Ui[e * 2 + 1] = 5), (Ui[e * 2] = Yc(e, 5)));
      ((Wc = new Os(Jt, Fs, ji + 1, Ti, On)),
        (Zc = new Os(Ui, Tr, 0, Hn, On)),
        (Kc = new Os(new Array(0), D_, 0, Ls, F_)));
    },
    Qc = e => {
      let t;
      for (t = 0; t < Ti; t++) e.dyn_ltree[t * 2] = 0;
      for (t = 0; t < Hn; t++) e.dyn_dtree[t * 2] = 0;
      for (t = 0; t < Ls; t++) e.bl_tree[t * 2] = 0;
      ((e.dyn_ltree[Ps * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
    },
    ef = e => {
      (e.bi_valid > 8 ? Bi(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
        (e.bi_buf = 0),
        (e.bi_valid = 0));
    },
    Tc = (e, t, n, i) => {
      let r = t * 2,
        o = n * 2;
      return e[r] < e[o] || (e[r] === e[o] && i[t] <= i[n]);
    },
    As = (e, t, n) => {
      let i = e.heap[n],
        r = n << 1;
      for (
        ;
        r <= e.heap_len &&
        (r < e.heap_len && Tc(t, e.heap[r + 1], e.heap[r], e.depth) && r++,
        !Tc(t, i, e.heap[r], e.depth));
      )
        ((e.heap[n] = e.heap[r]), (n = r), (r <<= 1));
      e.heap[n] = i;
    },
    Rc = (e, t, n) => {
      let i,
        r,
        o = 0,
        s,
        a;
      if (e.sym_next !== 0)
        do
          ((i = e.pending_buf[e.sym_buf + o++] & 255),
            (i += (e.pending_buf[e.sym_buf + o++] & 255) << 8),
            (r = e.pending_buf[e.sym_buf + o++]),
            i === 0
              ? At(e, r, t)
              : ((s = zi[r]),
                At(e, s + ji + 1, t),
                (a = Fs[s]),
                a !== 0 && ((r -= Us[s]), qe(e, r, a)),
                i--,
                (s = qc(i)),
                At(e, s, n),
                (a = Tr[s]),
                a !== 0 && ((i -= Rr[s]), qe(e, i, a))));
        while (o < e.sym_next);
      At(e, Ps, t);
    },
    Ds = (e, t) => {
      let n = t.dyn_tree,
        i = t.stat_desc.static_tree,
        r = t.stat_desc.has_stree,
        o = t.stat_desc.elems,
        s,
        a,
        c = -1,
        l;
      for (e.heap_len = 0, e.heap_max = Vc, s = 0; s < o; s++)
        n[s * 2] !== 0 ? ((e.heap[++e.heap_len] = c = s), (e.depth[s] = 0)) : (n[s * 2 + 1] = 0);
      for (; e.heap_len < 2;)
        ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
          (n[l * 2] = 1),
          (e.depth[l] = 0),
          e.opt_len--,
          r && (e.static_len -= i[l * 2 + 1]));
      for (t.max_code = c, s = e.heap_len >> 1; s >= 1; s--) As(e, n, s);
      l = o;
      do
        ((s = e.heap[1]),
          (e.heap[1] = e.heap[e.heap_len--]),
          As(e, n, 1),
          (a = e.heap[1]),
          (e.heap[--e.heap_max] = s),
          (e.heap[--e.heap_max] = a),
          (n[l * 2] = n[s * 2] + n[a * 2]),
          (e.depth[l] = (e.depth[s] >= e.depth[a] ? e.depth[s] : e.depth[a]) + 1),
          (n[s * 2 + 1] = n[a * 2 + 1] = l),
          (e.heap[1] = l++),
          As(e, n, 1));
      while (e.heap_len >= 2);
      ((e.heap[--e.heap_max] = e.heap[1]), P_(e, t), Jc(n, c, e.bl_count));
    },
    zc = (e, t, n) => {
      let i,
        r = -1,
        o,
        s = t[1],
        a = 0,
        c = 7,
        l = 4;
      for (s === 0 && ((c = 138), (l = 3)), t[(n + 1) * 2 + 1] = 65535, i = 0; i <= n; i++)
        ((o = s),
          (s = t[(i + 1) * 2 + 1]),
          !(++a < c && o === s) &&
            (a < l
              ? (e.bl_tree[o * 2] += a)
              : o !== 0
                ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[Gc * 2]++)
                : a <= 10
                  ? e.bl_tree[$c * 2]++
                  : e.bl_tree[Hc * 2]++,
            (a = 0),
            (r = o),
            s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
    },
    Bc = (e, t, n) => {
      let i,
        r = -1,
        o,
        s = t[1],
        a = 0,
        c = 7,
        l = 4;
      for (s === 0 && ((c = 138), (l = 3)), i = 0; i <= n; i++)
        if (((o = s), (s = t[(i + 1) * 2 + 1]), !(++a < c && o === s))) {
          if (a < l)
            do At(e, o, e.bl_tree);
            while (--a !== 0);
          else
            o !== 0
              ? (o !== r && (At(e, o, e.bl_tree), a--), At(e, Gc, e.bl_tree), qe(e, a - 3, 2))
              : a <= 10
                ? (At(e, $c, e.bl_tree), qe(e, a - 3, 3))
                : (At(e, Hc, e.bl_tree), qe(e, a - 11, 7));
          ((a = 0),
            (r = o),
            s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
        }
    },
    T_ = e => {
      let t;
      for (
        zc(e, e.dyn_ltree, e.l_desc.max_code),
          zc(e, e.dyn_dtree, e.d_desc.max_code),
          Ds(e, e.bl_desc),
          t = Ls - 1;
        t >= 3 && e.bl_tree[Xc[t] * 2 + 1] === 0;
        t--
      );
      return ((e.opt_len += 3 * (t + 1) + 5 + 5 + 4), t);
    },
    R_ = (e, t, n, i) => {
      let r;
      for (qe(e, t - 257, 5), qe(e, n - 1, 5), qe(e, i - 4, 4), r = 0; r < i; r++)
        qe(e, e.bl_tree[Xc[r] * 2 + 1], 3);
      (Bc(e, e.dyn_ltree, t - 1), Bc(e, e.dyn_dtree, n - 1));
    },
    z_ = e => {
      let t = 4093624447,
        n;
      for (n = 0; n <= 31; n++, t >>>= 1) if (t & 1 && e.dyn_ltree[n * 2] !== 0) return 0;
      if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return 1;
      for (n = 32; n < ji; n++) if (e.dyn_ltree[n * 2] !== 0) return 1;
      return 0;
    },
    jc = !1,
    B_ = e => {
      (jc || (U_(), (jc = !0)),
        (e.l_desc = new Cs(e.dyn_ltree, Wc)),
        (e.d_desc = new Cs(e.dyn_dtree, Zc)),
        (e.bl_desc = new Cs(e.bl_tree, Kc)),
        (e.bi_buf = 0),
        (e.bi_valid = 0),
        Qc(e));
    },
    tf = (e, t, n, i) => {
      (qe(e, (M_ << 1) + (i ? 1 : 0), 3),
        ef(e),
        Bi(e, n),
        Bi(e, ~n),
        n && e.pending_buf.set(e.window.subarray(t, t + n), e.pending),
        (e.pending += n));
    },
    j_ = e => {
      (qe(e, Nc << 1, 3), At(e, Ps, Jt), L_(e));
    },
    N_ = (e, t, n, i) => {
      let r,
        o,
        s = 0;
      (e.level > 0
        ? (e.strm.data_type === 2 && (e.strm.data_type = z_(e)),
          Ds(e, e.l_desc),
          Ds(e, e.d_desc),
          (s = T_(e)),
          (r = (e.opt_len + 3 + 7) >>> 3),
          (o = (e.static_len + 3 + 7) >>> 3),
          o <= r && (r = o))
        : (r = o = n + 5),
        n + 4 <= r && t !== -1
          ? tf(e, t, n, i)
          : e.strategy === 4 || o === r
            ? (qe(e, (Nc << 1) + (i ? 1 : 0), 3), Rc(e, Jt, Ui))
            : (qe(e, (O_ << 1) + (i ? 1 : 0), 3),
              R_(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, s + 1),
              Rc(e, e.dyn_ltree, e.dyn_dtree)),
        Qc(e),
        i && ef(e));
    },
    V_ = (e, t, n) => (
      (e.pending_buf[e.sym_buf + e.sym_next++] = t),
      (e.pending_buf[e.sym_buf + e.sym_next++] = t >> 8),
      (e.pending_buf[e.sym_buf + e.sym_next++] = n),
      t === 0
        ? e.dyn_ltree[n * 2]++
        : (e.matches++, t--, e.dyn_ltree[(zi[n] + ji + 1) * 2]++, e.dyn_dtree[qc(t) * 2]++),
      e.sym_next === e.sym_end
    );
  Wn.exports._tr_init = B_;
  Wn.exports._tr_stored_block = tf;
  Wn.exports._tr_flush_block = N_;
  Wn.exports._tr_tally = V_;
  Wn.exports._tr_align = j_;
});
var Ts = be((mx, rf) => {
  'use strict';
  var G_ = (e, t, n, i) => {
    let r = (e & 65535) | 0,
      o = ((e >>> 16) & 65535) | 0,
      s = 0;
    for (; n !== 0;) {
      ((s = n > 2e3 ? 2e3 : n), (n -= s));
      do ((r = (r + t[i++]) | 0), (o = (o + r) | 0));
      while (--s);
      ((r %= 65521), (o %= 65521));
    }
    return r | (o << 16) | 0;
  };
  rf.exports = G_;
});
var Rs = be((bx, of) => {
  'use strict';
  var $_ = () => {
      let e,
        t = [];
      for (var n = 0; n < 256; n++) {
        e = n;
        for (var i = 0; i < 8; i++) e = e & 1 ? 3988292384 ^ (e >>> 1) : e >>> 1;
        t[n] = e;
      }
      return t;
    },
    H_ = new Uint32Array($_()),
    X_ = (e, t, n, i) => {
      let r = H_,
        o = i + n;
      e ^= -1;
      for (let s = i; s < o; s++) e = (e >>> 8) ^ r[(e ^ t[s]) & 255];
      return e ^ -1;
    };
  of.exports = X_;
});
var zr = be((yx, sf) => {
  'use strict';
  sf.exports = {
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
});
var pn = be((wx, af) => {
  'use strict';
  af.exports = {
    Z_NO_FLUSH: 0,
    Z_PARTIAL_FLUSH: 1,
    Z_SYNC_FLUSH: 2,
    Z_FULL_FLUSH: 3,
    Z_FINISH: 4,
    Z_BLOCK: 5,
    Z_TREES: 6,
    Z_OK: 0,
    Z_STREAM_END: 1,
    Z_NEED_DICT: 2,
    Z_ERRNO: -1,
    Z_STREAM_ERROR: -2,
    Z_DATA_ERROR: -3,
    Z_MEM_ERROR: -4,
    Z_BUF_ERROR: -5,
    Z_NO_COMPRESSION: 0,
    Z_BEST_SPEED: 1,
    Z_BEST_COMPRESSION: 9,
    Z_DEFAULT_COMPRESSION: -1,
    Z_FILTERED: 1,
    Z_HUFFMAN_ONLY: 2,
    Z_RLE: 3,
    Z_FIXED: 4,
    Z_DEFAULT_STRATEGY: 0,
    Z_BINARY: 0,
    Z_TEXT: 1,
    Z_UNKNOWN: 2,
    Z_DEFLATED: 8,
  };
});
var mf = be((vx, Lt) => {
  'use strict';
  var {
      _tr_init: W_,
      _tr_stored_block: js,
      _tr_flush_block: Z_,
      _tr_tally: bn,
      _tr_align: K_,
    } = nf(),
    uf = Ts(),
    gn = Rs(),
    q_ = zr(),
    {
      Z_NO_FLUSH: yn,
      Z_PARTIAL_FLUSH: Y_,
      Z_FULL_FLUSH: J_,
      Z_FINISH: ft,
      Z_BLOCK: lf,
      Z_OK: ze,
      Z_STREAM_END: cf,
      Z_STREAM_ERROR: Dt,
      Z_DATA_ERROR: Q_,
      Z_BUF_ERROR: zs,
      Z_DEFAULT_COMPRESSION: em,
      Z_FILTERED: tm,
      Z_HUFFMAN_ONLY: Br,
      Z_RLE: nm,
      Z_FIXED: im,
      Z_DEFAULT_STRATEGY: rm,
      Z_UNKNOWN: om,
      Z_DEFLATED: jr,
    } = pn(),
    sm = 9,
    am = 15,
    lm = 8,
    cm = 29,
    fm = 256,
    Ns = fm + 1 + cm,
    um = 30,
    dm = 19,
    hm = 2 * Ns + 1,
    pm = 15,
    pe = 3,
    mn = 258,
    Et = mn + pe + 1,
    gm = 32,
    Kn = 42,
    Ws = 57,
    Vs = 69,
    Gs = 73,
    $s = 91,
    Hs = 103,
    Cn = 113,
    Vi = 666,
    Ve = 1,
    Yn = 2,
    Fn = 3,
    Jn = 4,
    _m = 3,
    An = (e, t) => ((e.msg = q_[t]), t),
    ff = e => e * 2 - (e > 4 ? 9 : 0),
    _n = e => {
      let t = e.length;
      for (; --t >= 0;) e[t] = 0;
    },
    mm = e => {
      let t,
        n,
        i,
        r = e.w_size;
      ((t = e.hash_size), (i = t));
      do ((n = e.head[--i]), (e.head[i] = n >= r ? n - r : 0));
      while (--t);
      ((t = r), (i = t));
      do ((n = e.prev[--i]), (e.prev[i] = n >= r ? n - r : 0));
      while (--t);
    },
    bm = (e, t, n) => ((t << e.hash_shift) ^ n) & e.hash_mask,
    wn = bm,
    et = e => {
      let t = e.state,
        n = t.pending;
      (n > e.avail_out && (n = e.avail_out),
        n !== 0 &&
          (e.output.set(t.pending_buf.subarray(t.pending_out, t.pending_out + n), e.next_out),
          (e.next_out += n),
          (t.pending_out += n),
          (e.total_out += n),
          (e.avail_out -= n),
          (t.pending -= n),
          t.pending === 0 && (t.pending_out = 0)));
    },
    tt = (e, t) => {
      (Z_(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, t),
        (e.block_start = e.strstart),
        et(e.strm));
    },
    ve = (e, t) => {
      e.pending_buf[e.pending++] = t;
    },
    Ni = (e, t) => {
      ((e.pending_buf[e.pending++] = (t >>> 8) & 255), (e.pending_buf[e.pending++] = t & 255));
    },
    Xs = (e, t, n, i) => {
      let r = e.avail_in;
      return (
        r > i && (r = i),
        r === 0
          ? 0
          : ((e.avail_in -= r),
            t.set(e.input.subarray(e.next_in, e.next_in + r), n),
            e.state.wrap === 1
              ? (e.adler = uf(e.adler, t, r, n))
              : e.state.wrap === 2 && (e.adler = gn(e.adler, t, r, n)),
            (e.next_in += r),
            (e.total_in += r),
            r)
      );
    },
    df = (e, t) => {
      let n = e.max_chain_length,
        i = e.strstart,
        r,
        o,
        s = e.prev_length,
        a = e.nice_match,
        c = e.strstart > e.w_size - Et ? e.strstart - (e.w_size - Et) : 0,
        l = e.window,
        f = e.w_mask,
        d = e.prev,
        u = e.strstart + mn,
        h = l[i + s - 1],
        p = l[i + s];
      (e.prev_length >= e.good_match && (n >>= 2), a > e.lookahead && (a = e.lookahead));
      do
        if (
          ((r = t), !(l[r + s] !== p || l[r + s - 1] !== h || l[r] !== l[i] || l[++r] !== l[i + 1]))
        ) {
          ((i += 2), r++);
          do;
          while (
            l[++i] === l[++r] &&
            l[++i] === l[++r] &&
            l[++i] === l[++r] &&
            l[++i] === l[++r] &&
            l[++i] === l[++r] &&
            l[++i] === l[++r] &&
            l[++i] === l[++r] &&
            l[++i] === l[++r] &&
            i < u
          );
          if (((o = mn - (u - i)), (i = u - mn), o > s)) {
            if (((e.match_start = t), (s = o), o >= a)) break;
            ((h = l[i + s - 1]), (p = l[i + s]));
          }
        }
      while ((t = d[t & f]) > c && --n !== 0);
      return s <= e.lookahead ? s : e.lookahead;
    },
    qn = e => {
      let t = e.w_size,
        n,
        i,
        r;
      do {
        if (
          ((i = e.window_size - e.lookahead - e.strstart),
          e.strstart >= t + (t - Et) &&
            (e.window.set(e.window.subarray(t, t + t - i), 0),
            (e.match_start -= t),
            (e.strstart -= t),
            (e.block_start -= t),
            e.insert > e.strstart && (e.insert = e.strstart),
            mm(e),
            (i += t)),
          e.strm.avail_in === 0)
        )
          break;
        if (
          ((n = Xs(e.strm, e.window, e.strstart + e.lookahead, i)),
          (e.lookahead += n),
          e.lookahead + e.insert >= pe)
        )
          for (
            r = e.strstart - e.insert,
              e.ins_h = e.window[r],
              e.ins_h = wn(e, e.ins_h, e.window[r + 1]);
            e.insert &&
            ((e.ins_h = wn(e, e.ins_h, e.window[r + pe - 1])),
            (e.prev[r & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = r),
            r++,
            e.insert--,
            !(e.lookahead + e.insert < pe));
          );
      } while (e.lookahead < Et && e.strm.avail_in !== 0);
    },
    hf = (e, t) => {
      let n = e.pending_buf_size - 5 > e.w_size ? e.w_size : e.pending_buf_size - 5,
        i,
        r,
        o,
        s = 0,
        a = e.strm.avail_in;
      do {
        if (
          ((i = 65535),
          (o = (e.bi_valid + 42) >> 3),
          e.strm.avail_out < o ||
            ((o = e.strm.avail_out - o),
            (r = e.strstart - e.block_start),
            i > r + e.strm.avail_in && (i = r + e.strm.avail_in),
            i > o && (i = o),
            i < n && ((i === 0 && t !== ft) || t === yn || i !== r + e.strm.avail_in)))
        )
          break;
        ((s = t === ft && i === r + e.strm.avail_in ? 1 : 0),
          js(e, 0, 0, s),
          (e.pending_buf[e.pending - 4] = i),
          (e.pending_buf[e.pending - 3] = i >> 8),
          (e.pending_buf[e.pending - 2] = ~i),
          (e.pending_buf[e.pending - 1] = ~i >> 8),
          et(e.strm),
          r &&
            (r > i && (r = i),
            e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
            (e.strm.next_out += r),
            (e.strm.avail_out -= r),
            (e.strm.total_out += r),
            (e.block_start += r),
            (i -= r)),
          i &&
            (Xs(e.strm, e.strm.output, e.strm.next_out, i),
            (e.strm.next_out += i),
            (e.strm.avail_out -= i),
            (e.strm.total_out += i)));
      } while (s === 0);
      return (
        (a -= e.strm.avail_in),
        a &&
          (a >= e.w_size
            ? ((e.matches = 2),
              e.window.set(e.strm.input.subarray(e.strm.next_in - e.w_size, e.strm.next_in), 0),
              (e.strstart = e.w_size),
              (e.insert = e.strstart))
            : (e.window_size - e.strstart <= a &&
                ((e.strstart -= e.w_size),
                e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
                e.matches < 2 && e.matches++,
                e.insert > e.strstart && (e.insert = e.strstart)),
              e.window.set(e.strm.input.subarray(e.strm.next_in - a, e.strm.next_in), e.strstart),
              (e.strstart += a),
              (e.insert += a > e.w_size - e.insert ? e.w_size - e.insert : a)),
          (e.block_start = e.strstart)),
        e.high_water < e.strstart && (e.high_water = e.strstart),
        s
          ? Jn
          : t !== yn && t !== ft && e.strm.avail_in === 0 && e.strstart === e.block_start
            ? Yn
            : ((o = e.window_size - e.strstart),
              e.strm.avail_in > o &&
                e.block_start >= e.w_size &&
                ((e.block_start -= e.w_size),
                (e.strstart -= e.w_size),
                e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
                e.matches < 2 && e.matches++,
                (o += e.w_size),
                e.insert > e.strstart && (e.insert = e.strstart)),
              o > e.strm.avail_in && (o = e.strm.avail_in),
              o &&
                (Xs(e.strm, e.window, e.strstart, o),
                (e.strstart += o),
                (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
              e.high_water < e.strstart && (e.high_water = e.strstart),
              (o = (e.bi_valid + 42) >> 3),
              (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
              (n = o > e.w_size ? e.w_size : o),
              (r = e.strstart - e.block_start),
              (r >= n || ((r || t === ft) && t !== yn && e.strm.avail_in === 0 && r <= o)) &&
                ((i = r > o ? o : r),
                (s = t === ft && e.strm.avail_in === 0 && i === r ? 1 : 0),
                js(e, e.block_start, i, s),
                (e.block_start += i),
                et(e.strm)),
              s ? Fn : Ve)
      );
    },
    Bs = (e, t) => {
      let n, i;
      for (;;) {
        if (e.lookahead < Et) {
          if ((qn(e), e.lookahead < Et && t === yn)) return Ve;
          if (e.lookahead === 0) break;
        }
        if (
          ((n = 0),
          e.lookahead >= pe &&
            ((e.ins_h = wn(e, e.ins_h, e.window[e.strstart + pe - 1])),
            (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          n !== 0 && e.strstart - n <= e.w_size - Et && (e.match_length = df(e, n)),
          e.match_length >= pe)
        )
          if (
            ((i = bn(e, e.strstart - e.match_start, e.match_length - pe)),
            (e.lookahead -= e.match_length),
            e.match_length <= e.max_lazy_match && e.lookahead >= pe)
          ) {
            e.match_length--;
            do
              (e.strstart++,
                (e.ins_h = wn(e, e.ins_h, e.window[e.strstart + pe - 1])),
                (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
                (e.head[e.ins_h] = e.strstart));
            while (--e.match_length !== 0);
            e.strstart++;
          } else
            ((e.strstart += e.match_length),
              (e.match_length = 0),
              (e.ins_h = e.window[e.strstart]),
              (e.ins_h = wn(e, e.ins_h, e.window[e.strstart + 1])));
        else ((i = bn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
        if (i && (tt(e, !1), e.strm.avail_out === 0)) return Ve;
      }
      return (
        (e.insert = e.strstart < pe - 1 ? e.strstart : pe - 1),
        t === ft
          ? (tt(e, !0), e.strm.avail_out === 0 ? Fn : Jn)
          : e.sym_next && (tt(e, !1), e.strm.avail_out === 0)
            ? Ve
            : Yn
      );
    },
    Zn = (e, t) => {
      let n, i, r;
      for (;;) {
        if (e.lookahead < Et) {
          if ((qn(e), e.lookahead < Et && t === yn)) return Ve;
          if (e.lookahead === 0) break;
        }
        if (
          ((n = 0),
          e.lookahead >= pe &&
            ((e.ins_h = wn(e, e.ins_h, e.window[e.strstart + pe - 1])),
            (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          (e.prev_length = e.match_length),
          (e.prev_match = e.match_start),
          (e.match_length = pe - 1),
          n !== 0 &&
            e.prev_length < e.max_lazy_match &&
            e.strstart - n <= e.w_size - Et &&
            ((e.match_length = df(e, n)),
            e.match_length <= 5 &&
              (e.strategy === tm || (e.match_length === pe && e.strstart - e.match_start > 4096)) &&
              (e.match_length = pe - 1)),
          e.prev_length >= pe && e.match_length <= e.prev_length)
        ) {
          ((r = e.strstart + e.lookahead - pe),
            (i = bn(e, e.strstart - 1 - e.prev_match, e.prev_length - pe)),
            (e.lookahead -= e.prev_length - 1),
            (e.prev_length -= 2));
          do
            ++e.strstart <= r &&
              ((e.ins_h = wn(e, e.ins_h, e.window[e.strstart + pe - 1])),
              (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
              (e.head[e.ins_h] = e.strstart));
          while (--e.prev_length !== 0);
          if (
            ((e.match_available = 0),
            (e.match_length = pe - 1),
            e.strstart++,
            i && (tt(e, !1), e.strm.avail_out === 0))
          )
            return Ve;
        } else if (e.match_available) {
          if (
            ((i = bn(e, 0, e.window[e.strstart - 1])),
            i && tt(e, !1),
            e.strstart++,
            e.lookahead--,
            e.strm.avail_out === 0)
          )
            return Ve;
        } else ((e.match_available = 1), e.strstart++, e.lookahead--);
      }
      return (
        e.match_available && ((i = bn(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
        (e.insert = e.strstart < pe - 1 ? e.strstart : pe - 1),
        t === ft
          ? (tt(e, !0), e.strm.avail_out === 0 ? Fn : Jn)
          : e.sym_next && (tt(e, !1), e.strm.avail_out === 0)
            ? Ve
            : Yn
      );
    },
    ym = (e, t) => {
      let n,
        i,
        r,
        o,
        s = e.window;
      for (;;) {
        if (e.lookahead <= mn) {
          if ((qn(e), e.lookahead <= mn && t === yn)) return Ve;
          if (e.lookahead === 0) break;
        }
        if (
          ((e.match_length = 0),
          e.lookahead >= pe &&
            e.strstart > 0 &&
            ((r = e.strstart - 1), (i = s[r]), i === s[++r] && i === s[++r] && i === s[++r]))
        ) {
          o = e.strstart + mn;
          do;
          while (
            i === s[++r] &&
            i === s[++r] &&
            i === s[++r] &&
            i === s[++r] &&
            i === s[++r] &&
            i === s[++r] &&
            i === s[++r] &&
            i === s[++r] &&
            r < o
          );
          ((e.match_length = mn - (o - r)),
            e.match_length > e.lookahead && (e.match_length = e.lookahead));
        }
        if (
          (e.match_length >= pe
            ? ((n = bn(e, 1, e.match_length - pe)),
              (e.lookahead -= e.match_length),
              (e.strstart += e.match_length),
              (e.match_length = 0))
            : ((n = bn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++),
          n && (tt(e, !1), e.strm.avail_out === 0))
        )
          return Ve;
      }
      return (
        (e.insert = 0),
        t === ft
          ? (tt(e, !0), e.strm.avail_out === 0 ? Fn : Jn)
          : e.sym_next && (tt(e, !1), e.strm.avail_out === 0)
            ? Ve
            : Yn
      );
    },
    wm = (e, t) => {
      let n;
      for (;;) {
        if (e.lookahead === 0 && (qn(e), e.lookahead === 0)) {
          if (t === yn) return Ve;
          break;
        }
        if (
          ((e.match_length = 0),
          (n = bn(e, 0, e.window[e.strstart])),
          e.lookahead--,
          e.strstart++,
          n && (tt(e, !1), e.strm.avail_out === 0))
        )
          return Ve;
      }
      return (
        (e.insert = 0),
        t === ft
          ? (tt(e, !0), e.strm.avail_out === 0 ? Fn : Jn)
          : e.sym_next && (tt(e, !1), e.strm.avail_out === 0)
            ? Ve
            : Yn
      );
    };
  function Ft(e, t, n, i, r) {
    ((this.good_length = e),
      (this.max_lazy = t),
      (this.nice_length = n),
      (this.max_chain = i),
      (this.func = r));
  }
  var Gi = [
      new Ft(0, 0, 0, 0, hf),
      new Ft(4, 4, 8, 4, Bs),
      new Ft(4, 5, 16, 8, Bs),
      new Ft(4, 6, 32, 32, Bs),
      new Ft(4, 4, 16, 16, Zn),
      new Ft(8, 16, 32, 32, Zn),
      new Ft(8, 16, 128, 128, Zn),
      new Ft(8, 32, 128, 256, Zn),
      new Ft(32, 128, 258, 1024, Zn),
      new Ft(32, 258, 258, 4096, Zn),
    ],
    vm = e => {
      ((e.window_size = 2 * e.w_size),
        _n(e.head),
        (e.max_lazy_match = Gi[e.level].max_lazy),
        (e.good_match = Gi[e.level].good_length),
        (e.nice_match = Gi[e.level].nice_length),
        (e.max_chain_length = Gi[e.level].max_chain),
        (e.strstart = 0),
        (e.block_start = 0),
        (e.lookahead = 0),
        (e.insert = 0),
        (e.match_length = e.prev_length = pe - 1),
        (e.match_available = 0),
        (e.ins_h = 0));
    };
  function xm() {
    ((this.strm = null),
      (this.status = 0),
      (this.pending_buf = null),
      (this.pending_buf_size = 0),
      (this.pending_out = 0),
      (this.pending = 0),
      (this.wrap = 0),
      (this.gzhead = null),
      (this.gzindex = 0),
      (this.method = jr),
      (this.last_flush = -1),
      (this.w_size = 0),
      (this.w_bits = 0),
      (this.w_mask = 0),
      (this.window = null),
      (this.window_size = 0),
      (this.prev = null),
      (this.head = null),
      (this.ins_h = 0),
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
      (this.dyn_ltree = new Uint16Array(hm * 2)),
      (this.dyn_dtree = new Uint16Array((2 * um + 1) * 2)),
      (this.bl_tree = new Uint16Array((2 * dm + 1) * 2)),
      _n(this.dyn_ltree),
      _n(this.dyn_dtree),
      _n(this.bl_tree),
      (this.l_desc = null),
      (this.d_desc = null),
      (this.bl_desc = null),
      (this.bl_count = new Uint16Array(pm + 1)),
      (this.heap = new Uint16Array(2 * Ns + 1)),
      _n(this.heap),
      (this.heap_len = 0),
      (this.heap_max = 0),
      (this.depth = new Uint16Array(2 * Ns + 1)),
      _n(this.depth),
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
  var $i = e => {
      if (!e) return 1;
      let t = e.state;
      return !t ||
        t.strm !== e ||
        (t.status !== Kn &&
          t.status !== Ws &&
          t.status !== Vs &&
          t.status !== Gs &&
          t.status !== $s &&
          t.status !== Hs &&
          t.status !== Cn &&
          t.status !== Vi)
        ? 1
        : 0;
    },
    pf = e => {
      if ($i(e)) return An(e, Dt);
      ((e.total_in = e.total_out = 0), (e.data_type = om));
      let t = e.state;
      return (
        (t.pending = 0),
        (t.pending_out = 0),
        t.wrap < 0 && (t.wrap = -t.wrap),
        (t.status = t.wrap === 2 ? Ws : t.wrap ? Kn : Cn),
        (e.adler = t.wrap === 2 ? 0 : 1),
        (t.last_flush = -2),
        W_(t),
        ze
      );
    },
    gf = e => {
      let t = pf(e);
      return (t === ze && vm(e.state), t);
    },
    km = (e, t) => ($i(e) || e.state.wrap !== 2 ? Dt : ((e.state.gzhead = t), ze)),
    _f = (e, t, n, i, r, o) => {
      if (!e) return Dt;
      let s = 1;
      if (
        (t === em && (t = 6),
        i < 0 ? ((s = 0), (i = -i)) : i > 15 && ((s = 2), (i -= 16)),
        r < 1 ||
          r > sm ||
          n !== jr ||
          i < 8 ||
          i > 15 ||
          t < 0 ||
          t > 9 ||
          o < 0 ||
          o > im ||
          (i === 8 && s !== 1))
      )
        return An(e, Dt);
      i === 8 && (i = 9);
      let a = new xm();
      return (
        (e.state = a),
        (a.strm = e),
        (a.status = Kn),
        (a.wrap = s),
        (a.gzhead = null),
        (a.w_bits = i),
        (a.w_size = 1 << a.w_bits),
        (a.w_mask = a.w_size - 1),
        (a.hash_bits = r + 7),
        (a.hash_size = 1 << a.hash_bits),
        (a.hash_mask = a.hash_size - 1),
        (a.hash_shift = ~~((a.hash_bits + pe - 1) / pe)),
        (a.window = new Uint8Array(a.w_size * 2)),
        (a.head = new Uint16Array(a.hash_size)),
        (a.prev = new Uint16Array(a.w_size)),
        (a.lit_bufsize = 1 << (r + 6)),
        (a.pending_buf_size = a.lit_bufsize * 4),
        (a.pending_buf = new Uint8Array(a.pending_buf_size)),
        (a.sym_buf = a.lit_bufsize),
        (a.sym_end = (a.lit_bufsize - 1) * 3),
        (a.level = t),
        (a.strategy = o),
        (a.method = n),
        gf(e)
      );
    },
    Sm = (e, t) => _f(e, t, jr, am, lm, rm),
    Im = (e, t) => {
      if ($i(e) || t > lf || t < 0) return e ? An(e, Dt) : Dt;
      let n = e.state;
      if (!e.output || (e.avail_in !== 0 && !e.input) || (n.status === Vi && t !== ft))
        return An(e, e.avail_out === 0 ? zs : Dt);
      let i = n.last_flush;
      if (((n.last_flush = t), n.pending !== 0)) {
        if ((et(e), e.avail_out === 0)) return ((n.last_flush = -1), ze);
      } else if (e.avail_in === 0 && ff(t) <= ff(i) && t !== ft) return An(e, zs);
      if (n.status === Vi && e.avail_in !== 0) return An(e, zs);
      if ((n.status === Kn && n.wrap === 0 && (n.status = Cn), n.status === Kn)) {
        let r = (jr + ((n.w_bits - 8) << 4)) << 8,
          o = -1;
        if (
          (n.strategy >= Br || n.level < 2
            ? (o = 0)
            : n.level < 6
              ? (o = 1)
              : n.level === 6
                ? (o = 2)
                : (o = 3),
          (r |= o << 6),
          n.strstart !== 0 && (r |= gm),
          (r += 31 - (r % 31)),
          Ni(n, r),
          n.strstart !== 0 && (Ni(n, e.adler >>> 16), Ni(n, e.adler & 65535)),
          (e.adler = 1),
          (n.status = Cn),
          et(e),
          n.pending !== 0)
        )
          return ((n.last_flush = -1), ze);
      }
      if (n.status === Ws) {
        if (((e.adler = 0), ve(n, 31), ve(n, 139), ve(n, 8), n.gzhead))
          (ve(
            n,
            (n.gzhead.text ? 1 : 0) +
              (n.gzhead.hcrc ? 2 : 0) +
              (n.gzhead.extra ? 4 : 0) +
              (n.gzhead.name ? 8 : 0) +
              (n.gzhead.comment ? 16 : 0)
          ),
            ve(n, n.gzhead.time & 255),
            ve(n, (n.gzhead.time >> 8) & 255),
            ve(n, (n.gzhead.time >> 16) & 255),
            ve(n, (n.gzhead.time >> 24) & 255),
            ve(n, n.level === 9 ? 2 : n.strategy >= Br || n.level < 2 ? 4 : 0),
            ve(n, n.gzhead.os & 255),
            n.gzhead.extra &&
              n.gzhead.extra.length &&
              (ve(n, n.gzhead.extra.length & 255), ve(n, (n.gzhead.extra.length >> 8) & 255)),
            n.gzhead.hcrc && (e.adler = gn(e.adler, n.pending_buf, n.pending, 0)),
            (n.gzindex = 0),
            (n.status = Vs));
        else if (
          (ve(n, 0),
          ve(n, 0),
          ve(n, 0),
          ve(n, 0),
          ve(n, 0),
          ve(n, n.level === 9 ? 2 : n.strategy >= Br || n.level < 2 ? 4 : 0),
          ve(n, _m),
          (n.status = Cn),
          et(e),
          n.pending !== 0)
        )
          return ((n.last_flush = -1), ze);
      }
      if (n.status === Vs) {
        if (n.gzhead.extra) {
          let r = n.pending,
            o = (n.gzhead.extra.length & 65535) - n.gzindex;
          for (; n.pending + o > n.pending_buf_size;) {
            let a = n.pending_buf_size - n.pending;
            if (
              (n.pending_buf.set(n.gzhead.extra.subarray(n.gzindex, n.gzindex + a), n.pending),
              (n.pending = n.pending_buf_size),
              n.gzhead.hcrc &&
                n.pending > r &&
                (e.adler = gn(e.adler, n.pending_buf, n.pending - r, r)),
              (n.gzindex += a),
              et(e),
              n.pending !== 0)
            )
              return ((n.last_flush = -1), ze);
            ((r = 0), (o -= a));
          }
          let s = new Uint8Array(n.gzhead.extra);
          (n.pending_buf.set(s.subarray(n.gzindex, n.gzindex + o), n.pending),
            (n.pending += o),
            n.gzhead.hcrc &&
              n.pending > r &&
              (e.adler = gn(e.adler, n.pending_buf, n.pending - r, r)),
            (n.gzindex = 0));
        }
        n.status = Gs;
      }
      if (n.status === Gs) {
        if (n.gzhead.name) {
          let r = n.pending,
            o;
          do {
            if (n.pending === n.pending_buf_size) {
              if (
                (n.gzhead.hcrc &&
                  n.pending > r &&
                  (e.adler = gn(e.adler, n.pending_buf, n.pending - r, r)),
                et(e),
                n.pending !== 0)
              )
                return ((n.last_flush = -1), ze);
              r = 0;
            }
            (n.gzindex < n.gzhead.name.length
              ? (o = n.gzhead.name.charCodeAt(n.gzindex++) & 255)
              : (o = 0),
              ve(n, o));
          } while (o !== 0);
          (n.gzhead.hcrc &&
            n.pending > r &&
            (e.adler = gn(e.adler, n.pending_buf, n.pending - r, r)),
            (n.gzindex = 0));
        }
        n.status = $s;
      }
      if (n.status === $s) {
        if (n.gzhead.comment) {
          let r = n.pending,
            o;
          do {
            if (n.pending === n.pending_buf_size) {
              if (
                (n.gzhead.hcrc &&
                  n.pending > r &&
                  (e.adler = gn(e.adler, n.pending_buf, n.pending - r, r)),
                et(e),
                n.pending !== 0)
              )
                return ((n.last_flush = -1), ze);
              r = 0;
            }
            (n.gzindex < n.gzhead.comment.length
              ? (o = n.gzhead.comment.charCodeAt(n.gzindex++) & 255)
              : (o = 0),
              ve(n, o));
          } while (o !== 0);
          n.gzhead.hcrc &&
            n.pending > r &&
            (e.adler = gn(e.adler, n.pending_buf, n.pending - r, r));
        }
        n.status = Hs;
      }
      if (n.status === Hs) {
        if (n.gzhead.hcrc) {
          if (n.pending + 2 > n.pending_buf_size && (et(e), n.pending !== 0))
            return ((n.last_flush = -1), ze);
          (ve(n, e.adler & 255), ve(n, (e.adler >> 8) & 255), (e.adler = 0));
        }
        if (((n.status = Cn), et(e), n.pending !== 0)) return ((n.last_flush = -1), ze);
      }
      if (e.avail_in !== 0 || n.lookahead !== 0 || (t !== yn && n.status !== Vi)) {
        let r =
          n.level === 0
            ? hf(n, t)
            : n.strategy === Br
              ? wm(n, t)
              : n.strategy === nm
                ? ym(n, t)
                : Gi[n.level].func(n, t);
        if (((r === Fn || r === Jn) && (n.status = Vi), r === Ve || r === Fn))
          return (e.avail_out === 0 && (n.last_flush = -1), ze);
        if (
          r === Yn &&
          (t === Y_
            ? K_(n)
            : t !== lf &&
              (js(n, 0, 0, !1),
              t === J_ &&
                (_n(n.head),
                n.lookahead === 0 && ((n.strstart = 0), (n.block_start = 0), (n.insert = 0)))),
          et(e),
          e.avail_out === 0)
        )
          return ((n.last_flush = -1), ze);
      }
      return t !== ft
        ? ze
        : n.wrap <= 0
          ? cf
          : (n.wrap === 2
              ? (ve(n, e.adler & 255),
                ve(n, (e.adler >> 8) & 255),
                ve(n, (e.adler >> 16) & 255),
                ve(n, (e.adler >> 24) & 255),
                ve(n, e.total_in & 255),
                ve(n, (e.total_in >> 8) & 255),
                ve(n, (e.total_in >> 16) & 255),
                ve(n, (e.total_in >> 24) & 255))
              : (Ni(n, e.adler >>> 16), Ni(n, e.adler & 65535)),
            et(e),
            n.wrap > 0 && (n.wrap = -n.wrap),
            n.pending !== 0 ? ze : cf);
    },
    Mm = e => {
      if ($i(e)) return Dt;
      let t = e.state.status;
      return ((e.state = null), t === Cn ? An(e, Q_) : ze);
    },
    Om = (e, t) => {
      let n = t.length;
      if ($i(e)) return Dt;
      let i = e.state,
        r = i.wrap;
      if (r === 2 || (r === 1 && i.status !== Kn) || i.lookahead) return Dt;
      if ((r === 1 && (e.adler = uf(e.adler, t, n, 0)), (i.wrap = 0), n >= i.w_size)) {
        r === 0 && (_n(i.head), (i.strstart = 0), (i.block_start = 0), (i.insert = 0));
        let c = new Uint8Array(i.w_size);
        (c.set(t.subarray(n - i.w_size, n), 0), (t = c), (n = i.w_size));
      }
      let o = e.avail_in,
        s = e.next_in,
        a = e.input;
      for (e.avail_in = n, e.next_in = 0, e.input = t, qn(i); i.lookahead >= pe;) {
        let c = i.strstart,
          l = i.lookahead - (pe - 1);
        do
          ((i.ins_h = wn(i, i.ins_h, i.window[c + pe - 1])),
            (i.prev[c & i.w_mask] = i.head[i.ins_h]),
            (i.head[i.ins_h] = c),
            c++);
        while (--l);
        ((i.strstart = c), (i.lookahead = pe - 1), qn(i));
      }
      return (
        (i.strstart += i.lookahead),
        (i.block_start = i.strstart),
        (i.insert = i.lookahead),
        (i.lookahead = 0),
        (i.match_length = i.prev_length = pe - 1),
        (i.match_available = 0),
        (e.next_in = s),
        (e.input = a),
        (e.avail_in = o),
        (i.wrap = r),
        ze
      );
    };
  Lt.exports.deflateInit = Sm;
  Lt.exports.deflateInit2 = _f;
  Lt.exports.deflateReset = gf;
  Lt.exports.deflateResetKeep = pf;
  Lt.exports.deflateSetHeader = km;
  Lt.exports.deflate = Im;
  Lt.exports.deflateEnd = Mm;
  Lt.exports.deflateSetDictionary = Om;
  Lt.exports.deflateInfo = 'pako deflate (from Nodeca project)';
});
var Ks = be((xx, Zs) => {
  'use strict';
  var Cm = (e, t) => Object.prototype.hasOwnProperty.call(e, t);
  Zs.exports.assign = function (e) {
    let t = Array.prototype.slice.call(arguments, 1);
    for (; t.length;) {
      let n = t.shift();
      if (n) {
        if (typeof n != 'object') throw new TypeError(n + 'must be non-object');
        for (let i in n) Cm(n, i) && (e[i] = n[i]);
      }
    }
    return e;
  };
  Zs.exports.flattenChunks = e => {
    let t = 0;
    for (let i = 0, r = e.length; i < r; i++) t += e[i].length;
    let n = new Uint8Array(t);
    for (let i = 0, r = 0, o = e.length; i < o; i++) {
      let s = e[i];
      (n.set(s, r), (r += s.length));
    }
    return n;
  };
});
var qs = be((kx, Nr) => {
  'use strict';
  var bf = !0;
  try {
    String.fromCharCode.apply(null, new Uint8Array(1));
  } catch {
    bf = !1;
  }
  var Hi = new Uint8Array(256);
  for (let e = 0; e < 256; e++)
    Hi[e] = e >= 252 ? 6 : e >= 248 ? 5 : e >= 240 ? 4 : e >= 224 ? 3 : e >= 192 ? 2 : 1;
  Hi[254] = Hi[254] = 1;
  Nr.exports.string2buf = e => {
    if (typeof TextEncoder == 'function' && TextEncoder.prototype.encode)
      return new TextEncoder().encode(e);
    let t,
      n,
      i,
      r,
      o,
      s = e.length,
      a = 0;
    for (r = 0; r < s; r++)
      ((n = e.charCodeAt(r)),
        (n & 64512) === 55296 &&
          r + 1 < s &&
          ((i = e.charCodeAt(r + 1)),
          (i & 64512) === 56320 && ((n = 65536 + ((n - 55296) << 10) + (i - 56320)), r++)),
        (a += n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4));
    for (t = new Uint8Array(a), o = 0, r = 0; o < a; r++)
      ((n = e.charCodeAt(r)),
        (n & 64512) === 55296 &&
          r + 1 < s &&
          ((i = e.charCodeAt(r + 1)),
          (i & 64512) === 56320 && ((n = 65536 + ((n - 55296) << 10) + (i - 56320)), r++)),
        n < 128
          ? (t[o++] = n)
          : n < 2048
            ? ((t[o++] = 192 | (n >>> 6)), (t[o++] = 128 | (n & 63)))
            : n < 65536
              ? ((t[o++] = 224 | (n >>> 12)),
                (t[o++] = 128 | ((n >>> 6) & 63)),
                (t[o++] = 128 | (n & 63)))
              : ((t[o++] = 240 | (n >>> 18)),
                (t[o++] = 128 | ((n >>> 12) & 63)),
                (t[o++] = 128 | ((n >>> 6) & 63)),
                (t[o++] = 128 | (n & 63))));
    return t;
  };
  var Am = (e, t) => {
    if (t < 65534 && e.subarray && bf)
      return String.fromCharCode.apply(null, e.length === t ? e : e.subarray(0, t));
    let n = '';
    for (let i = 0; i < t; i++) n += String.fromCharCode(e[i]);
    return n;
  };
  Nr.exports.buf2string = (e, t) => {
    let n = t || e.length;
    if (typeof TextDecoder == 'function' && TextDecoder.prototype.decode)
      return new TextDecoder().decode(e.subarray(0, t));
    let i,
      r,
      o = new Array(n * 2);
    for (r = 0, i = 0; i < n;) {
      let s = e[i++];
      if (s < 128) {
        o[r++] = s;
        continue;
      }
      let a = Hi[s];
      if (a > 4) {
        ((o[r++] = 65533), (i += a - 1));
        continue;
      }
      for (s &= a === 2 ? 31 : a === 3 ? 15 : 7; a > 1 && i < n;)
        ((s = (s << 6) | (e[i++] & 63)), a--);
      if (a > 1) {
        o[r++] = 65533;
        continue;
      }
      s < 65536
        ? (o[r++] = s)
        : ((s -= 65536), (o[r++] = 55296 | ((s >> 10) & 1023)), (o[r++] = 56320 | (s & 1023)));
    }
    return Am(o, r);
  };
  Nr.exports.utf8border = (e, t) => {
    ((t = t || e.length), t > e.length && (t = e.length));
    let n = t - 1;
    for (; n >= 0 && (e[n] & 192) === 128;) n--;
    return n < 0 || n === 0 ? t : n + Hi[e[n]] > t ? n : t;
  };
});
var Ys = be((Sx, yf) => {
  'use strict';
  function Fm() {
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
  yf.exports = Fm;
});
var kf = be((Ix, Qn) => {
  'use strict';
  var Xi = mf(),
    wf = Ks(),
    vf = qs(),
    Js = zr(),
    Dm = Ys(),
    xf = Object.prototype.toString,
    {
      Z_NO_FLUSH: Em,
      Z_SYNC_FLUSH: Lm,
      Z_FULL_FLUSH: Pm,
      Z_FINISH: Um,
      Z_OK: Vr,
      Z_STREAM_END: Tm,
      Z_DEFAULT_COMPRESSION: Rm,
      Z_DEFAULT_STRATEGY: zm,
      Z_DEFLATED: Bm,
    } = pn();
  function Wi(e) {
    this.options = wf.assign(
      { level: Rm, method: Bm, chunkSize: 16384, windowBits: 15, memLevel: 8, strategy: zm },
      e || {}
    );
    let t = this.options;
    (t.raw && t.windowBits > 0
      ? (t.windowBits = -t.windowBits)
      : t.gzip && t.windowBits > 0 && t.windowBits < 16 && (t.windowBits += 16),
      (this.err = 0),
      (this.msg = ''),
      (this.ended = !1),
      (this.chunks = []),
      (this.strm = new Dm()),
      (this.strm.avail_out = 0));
    let n = Xi.deflateInit2(this.strm, t.level, t.method, t.windowBits, t.memLevel, t.strategy);
    if (n !== Vr) throw new Error(Js[n]);
    if ((t.header && Xi.deflateSetHeader(this.strm, t.header), t.dictionary)) {
      let i;
      if (
        (typeof t.dictionary == 'string'
          ? (i = vf.string2buf(t.dictionary))
          : xf.call(t.dictionary) === '[object ArrayBuffer]'
            ? (i = new Uint8Array(t.dictionary))
            : (i = t.dictionary),
        (n = Xi.deflateSetDictionary(this.strm, i)),
        n !== Vr)
      )
        throw new Error(Js[n]);
      this._dict_set = !0;
    }
  }
  Wi.prototype.push = function (e, t) {
    let n = this.strm,
      i = this.options.chunkSize,
      r,
      o;
    if (this.ended) return !1;
    for (
      t === ~~t ? (o = t) : (o = t === !0 ? Um : Em),
        typeof e == 'string'
          ? (n.input = vf.string2buf(e))
          : xf.call(e) === '[object ArrayBuffer]'
            ? (n.input = new Uint8Array(e))
            : (n.input = e),
        n.next_in = 0,
        n.avail_in = n.input.length;
      ;
    ) {
      if (
        (n.avail_out === 0 && ((n.output = new Uint8Array(i)), (n.next_out = 0), (n.avail_out = i)),
        (o === Lm || o === Pm) && n.avail_out <= 6)
      ) {
        (this.onData(n.output.subarray(0, n.next_out)), (n.avail_out = 0));
        continue;
      }
      if (((r = Xi.deflate(n, o)), r === Tm))
        return (
          n.next_out > 0 && this.onData(n.output.subarray(0, n.next_out)),
          (r = Xi.deflateEnd(this.strm)),
          this.onEnd(r),
          (this.ended = !0),
          r === Vr
        );
      if (n.avail_out === 0) {
        this.onData(n.output);
        continue;
      }
      if (o > 0 && n.next_out > 0) {
        (this.onData(n.output.subarray(0, n.next_out)), (n.avail_out = 0));
        continue;
      }
      if (n.avail_in === 0) break;
    }
    return !0;
  };
  Wi.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  Wi.prototype.onEnd = function (e) {
    (e === Vr && (this.result = wf.flattenChunks(this.chunks)),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function Qs(e, t) {
    let n = new Wi(t);
    if ((n.push(e, !0), n.err)) throw n.msg || Js[n.err];
    return n.result;
  }
  function jm(e, t) {
    return ((t = t || {}), (t.raw = !0), Qs(e, t));
  }
  function Nm(e, t) {
    return ((t = t || {}), (t.gzip = !0), Qs(e, t));
  }
  Qn.exports.Deflate = Wi;
  Qn.exports.deflate = Qs;
  Qn.exports.deflateRaw = jm;
  Qn.exports.gzip = Nm;
  Qn.exports.constants = pn();
});
var If = be((Mx, Sf) => {
  'use strict';
  Sf.exports = function (t, n) {
    let i,
      r,
      o,
      s,
      a,
      c,
      l,
      f,
      d,
      u,
      h,
      p,
      g,
      m,
      _,
      v,
      w,
      b,
      O,
      A,
      k,
      M,
      C,
      E,
      P = t.state;
    ((i = t.next_in),
      (C = t.input),
      (r = i + (t.avail_in - 5)),
      (o = t.next_out),
      (E = t.output),
      (s = o - (n - t.avail_out)),
      (a = o + (t.avail_out - 257)),
      (c = P.dmax),
      (l = P.wsize),
      (f = P.whave),
      (d = P.wnext),
      (u = P.window),
      (h = P.hold),
      (p = P.bits),
      (g = P.lencode),
      (m = P.distcode),
      (_ = (1 << P.lenbits) - 1),
      (v = (1 << P.distbits) - 1));
    e: do {
      (p < 15 && ((h += C[i++] << p), (p += 8), (h += C[i++] << p), (p += 8)), (w = g[h & _]));
      t: for (;;) {
        if (((b = w >>> 24), (h >>>= b), (p -= b), (b = (w >>> 16) & 255), b === 0))
          E[o++] = w & 65535;
        else if (b & 16) {
          ((O = w & 65535),
            (b &= 15),
            b &&
              (p < b && ((h += C[i++] << p), (p += 8)),
              (O += h & ((1 << b) - 1)),
              (h >>>= b),
              (p -= b)),
            p < 15 && ((h += C[i++] << p), (p += 8), (h += C[i++] << p), (p += 8)),
            (w = m[h & v]));
          n: for (;;) {
            if (((b = w >>> 24), (h >>>= b), (p -= b), (b = (w >>> 16) & 255), b & 16)) {
              if (
                ((A = w & 65535),
                (b &= 15),
                p < b && ((h += C[i++] << p), (p += 8), p < b && ((h += C[i++] << p), (p += 8))),
                (A += h & ((1 << b) - 1)),
                A > c)
              ) {
                ((t.msg = 'invalid distance too far back'), (P.mode = 16209));
                break e;
              }
              if (((h >>>= b), (p -= b), (b = o - s), A > b)) {
                if (((b = A - b), b > f && P.sane)) {
                  ((t.msg = 'invalid distance too far back'), (P.mode = 16209));
                  break e;
                }
                if (((k = 0), (M = u), d === 0)) {
                  if (((k += l - b), b < O)) {
                    O -= b;
                    do E[o++] = u[k++];
                    while (--b);
                    ((k = o - A), (M = E));
                  }
                } else if (d < b) {
                  if (((k += l + d - b), (b -= d), b < O)) {
                    O -= b;
                    do E[o++] = u[k++];
                    while (--b);
                    if (((k = 0), d < O)) {
                      ((b = d), (O -= b));
                      do E[o++] = u[k++];
                      while (--b);
                      ((k = o - A), (M = E));
                    }
                  }
                } else if (((k += d - b), b < O)) {
                  O -= b;
                  do E[o++] = u[k++];
                  while (--b);
                  ((k = o - A), (M = E));
                }
                for (; O > 2;) ((E[o++] = M[k++]), (E[o++] = M[k++]), (E[o++] = M[k++]), (O -= 3));
                O && ((E[o++] = M[k++]), O > 1 && (E[o++] = M[k++]));
              } else {
                k = o - A;
                do ((E[o++] = E[k++]), (E[o++] = E[k++]), (E[o++] = E[k++]), (O -= 3));
                while (O > 2);
                O && ((E[o++] = E[k++]), O > 1 && (E[o++] = E[k++]));
              }
            } else if ((b & 64) === 0) {
              w = m[(w & 65535) + (h & ((1 << b) - 1))];
              continue n;
            } else {
              ((t.msg = 'invalid distance code'), (P.mode = 16209));
              break e;
            }
            break;
          }
        } else if ((b & 64) === 0) {
          w = g[(w & 65535) + (h & ((1 << b) - 1))];
          continue t;
        } else if (b & 32) {
          P.mode = 16191;
          break e;
        } else {
          ((t.msg = 'invalid literal/length code'), (P.mode = 16209));
          break e;
        }
        break;
      }
    } while (i < r && o < a);
    ((O = p >> 3),
      (i -= O),
      (p -= O << 3),
      (h &= (1 << p) - 1),
      (t.next_in = i),
      (t.next_out = o),
      (t.avail_in = i < r ? 5 + (r - i) : 5 - (i - r)),
      (t.avail_out = o < a ? 257 + (a - o) : 257 - (o - a)),
      (P.hold = h),
      (P.bits = p));
  };
});
var Of = be((Ox, Mf) => {
  'use strict';
  var Vm = new Uint16Array([
      3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
      163, 195, 227, 258, 0, 0,
    ]),
    Gm = new Uint8Array([
      16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20,
      20, 21, 21, 21, 21, 16, 72, 78,
    ]),
    $m = new Uint16Array([
      1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
      2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
    ]),
    Hm = new Uint8Array([
      16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26,
      26, 27, 27, 28, 28, 29, 29, 64, 64,
    ]),
    Xm = (e, t, n, i, r, o, s, a) => {
      let c = a.bits,
        l = 0,
        f = 0,
        d = 0,
        u = 0,
        h = 0,
        p = 0,
        g = 0,
        m = 0,
        _ = 0,
        v = 0,
        w,
        b,
        O,
        A,
        k,
        M = null,
        C,
        E = new Uint16Array(16),
        P = new Uint16Array(16),
        z = null,
        j,
        G,
        $;
      for (l = 0; l <= 15; l++) E[l] = 0;
      for (f = 0; f < i; f++) E[t[n + f]]++;
      for (h = c, u = 15; u >= 1 && E[u] === 0; u--);
      if ((h > u && (h = u), u === 0))
        return (
          (r[o++] = (1 << 24) | (64 << 16) | 0),
          (r[o++] = (1 << 24) | (64 << 16) | 0),
          (a.bits = 1),
          0
        );
      for (d = 1; d < u && E[d] === 0; d++);
      for (h < d && (h = d), m = 1, l = 1; l <= 15; l++)
        if (((m <<= 1), (m -= E[l]), m < 0)) return -1;
      if (m > 0 && (e === 0 || u !== 1)) return -1;
      for (P[1] = 0, l = 1; l < 15; l++) P[l + 1] = P[l] + E[l];
      for (f = 0; f < i; f++) t[n + f] !== 0 && (s[P[t[n + f]]++] = f);
      if (
        (e === 0
          ? ((M = z = s), (C = 20))
          : e === 1
            ? ((M = Vm), (z = Gm), (C = 257))
            : ((M = $m), (z = Hm), (C = 0)),
        (v = 0),
        (f = 0),
        (l = d),
        (k = o),
        (p = h),
        (g = 0),
        (O = -1),
        (_ = 1 << h),
        (A = _ - 1),
        (e === 1 && _ > 852) || (e === 2 && _ > 592))
      )
        return 1;
      for (;;) {
        ((j = l - g),
          s[f] + 1 < C
            ? ((G = 0), ($ = s[f]))
            : s[f] >= C
              ? ((G = z[s[f] - C]), ($ = M[s[f] - C]))
              : ((G = 96), ($ = 0)),
          (w = 1 << (l - g)),
          (b = 1 << p),
          (d = b));
        do ((b -= w), (r[k + (v >> g) + b] = (j << 24) | (G << 16) | $ | 0));
        while (b !== 0);
        for (w = 1 << (l - 1); v & w;) w >>= 1;
        if ((w !== 0 ? ((v &= w - 1), (v += w)) : (v = 0), f++, --E[l] === 0)) {
          if (l === u) break;
          l = t[n + s[f]];
        }
        if (l > h && (v & A) !== O) {
          for (
            g === 0 && (g = h), k += d, p = l - g, m = 1 << p;
            p + g < u && ((m -= E[p + g]), !(m <= 0));
          )
            (p++, (m <<= 1));
          if (((_ += 1 << p), (e === 1 && _ > 852) || (e === 2 && _ > 592))) return 1;
          ((O = v & A), (r[O] = (h << 24) | (p << 16) | (k - o) | 0));
        }
      }
      return (v !== 0 && (r[k + v] = ((l - g) << 24) | (64 << 16) | 0), (a.bits = h), 0);
    };
  Mf.exports = Xm;
});
var lu = be((Cx, wt) => {
  'use strict';
  var oa = Ts(),
    Pt = Rs(),
    Wm = If(),
    Zi = Of(),
    Zm = 0,
    Qf = 1,
    eu = 2,
    {
      Z_FINISH: Cf,
      Z_BLOCK: Km,
      Z_TREES: Gr,
      Z_OK: Dn,
      Z_STREAM_END: qm,
      Z_NEED_DICT: Ym,
      Z_STREAM_ERROR: ut,
      Z_DATA_ERROR: tu,
      Z_MEM_ERROR: sa,
      Z_BUF_ERROR: Jm,
      Z_DEFLATED: Af,
    } = pn(),
    Wr = 16180,
    Ff = 16181,
    Df = 16182,
    Ef = 16183,
    Lf = 16184,
    Pf = 16185,
    Uf = 16186,
    Tf = 16187,
    Rf = 16188,
    zf = 16189,
    Xr = 16190,
    Qt = 16191,
    ea = 16192,
    Bf = 16193,
    ta = 16194,
    jf = 16195,
    Nf = 16196,
    Vf = 16197,
    Gf = 16198,
    $r = 16199,
    Hr = 16200,
    $f = 16201,
    Hf = 16202,
    Xf = 16203,
    Wf = 16204,
    Zf = 16205,
    na = 16206,
    Kf = 16207,
    qf = 16208,
    Ae = 16209,
    aa = 16210,
    nu = 16211,
    Qm = 852,
    eb = 592,
    tb = 15,
    nb = tb,
    Yf = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24);
  function ib() {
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
  var En = e => {
      if (!e) return 1;
      let t = e.state;
      return !t || t.strm !== e || t.mode < Wr || t.mode > nu ? 1 : 0;
    },
    iu = e => {
      if (En(e)) return ut;
      let t = e.state;
      return (
        (e.total_in = e.total_out = t.total = 0),
        (e.msg = ''),
        t.wrap && (e.adler = t.wrap & 1),
        (t.mode = Wr),
        (t.last = 0),
        (t.havedict = 0),
        (t.flags = -1),
        (t.dmax = 32768),
        (t.head = null),
        (t.hold = 0),
        (t.bits = 0),
        (t.lencode = t.lendyn = new Int32Array(Qm)),
        (t.distcode = t.distdyn = new Int32Array(eb)),
        (t.sane = 1),
        (t.back = -1),
        Dn
      );
    },
    ru = e => {
      if (En(e)) return ut;
      let t = e.state;
      return ((t.wsize = 0), (t.whave = 0), (t.wnext = 0), iu(e));
    },
    ou = (e, t) => {
      let n;
      if (En(e)) return ut;
      let i = e.state;
      return (
        t < 0 ? ((n = 0), (t = -t)) : ((n = (t >> 4) + 5), t < 48 && (t &= 15)),
        t && (t < 8 || t > 15)
          ? ut
          : (i.window !== null && i.wbits !== t && (i.window = null),
            (i.wrap = n),
            (i.wbits = t),
            ru(e))
      );
    },
    su = (e, t) => {
      if (!e) return ut;
      let n = new ib();
      ((e.state = n), (n.strm = e), (n.window = null), (n.mode = Wr));
      let i = ou(e, t);
      return (i !== Dn && (e.state = null), i);
    },
    rb = e => su(e, nb),
    Jf = !0,
    ia,
    ra,
    ob = e => {
      if (Jf) {
        ((ia = new Int32Array(512)), (ra = new Int32Array(32)));
        let t = 0;
        for (; t < 144;) e.lens[t++] = 8;
        for (; t < 256;) e.lens[t++] = 9;
        for (; t < 280;) e.lens[t++] = 7;
        for (; t < 288;) e.lens[t++] = 8;
        for (Zi(Qf, e.lens, 0, 288, ia, 0, e.work, { bits: 9 }), t = 0; t < 32;) e.lens[t++] = 5;
        (Zi(eu, e.lens, 0, 32, ra, 0, e.work, { bits: 5 }), (Jf = !1));
      }
      ((e.lencode = ia), (e.lenbits = 9), (e.distcode = ra), (e.distbits = 5));
    },
    au = (e, t, n, i) => {
      let r,
        o = e.state;
      return (
        o.window === null &&
          ((o.wsize = 1 << o.wbits),
          (o.wnext = 0),
          (o.whave = 0),
          (o.window = new Uint8Array(o.wsize))),
        i >= o.wsize
          ? (o.window.set(t.subarray(n - o.wsize, n), 0), (o.wnext = 0), (o.whave = o.wsize))
          : ((r = o.wsize - o.wnext),
            r > i && (r = i),
            o.window.set(t.subarray(n - i, n - i + r), o.wnext),
            (i -= r),
            i
              ? (o.window.set(t.subarray(n - i, n), 0), (o.wnext = i), (o.whave = o.wsize))
              : ((o.wnext += r),
                o.wnext === o.wsize && (o.wnext = 0),
                o.whave < o.wsize && (o.whave += r))),
        0
      );
    },
    sb = (e, t) => {
      let n,
        i,
        r,
        o,
        s,
        a,
        c,
        l,
        f,
        d,
        u,
        h,
        p,
        g,
        m = 0,
        _,
        v,
        w,
        b,
        O,
        A,
        k,
        M,
        C = new Uint8Array(4),
        E,
        P,
        z = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
      if (En(e) || !e.output || (!e.input && e.avail_in !== 0)) return ut;
      ((n = e.state),
        n.mode === Qt && (n.mode = ea),
        (s = e.next_out),
        (r = e.output),
        (c = e.avail_out),
        (o = e.next_in),
        (i = e.input),
        (a = e.avail_in),
        (l = n.hold),
        (f = n.bits),
        (d = a),
        (u = c),
        (M = Dn));
      e: for (;;)
        switch (n.mode) {
          case Wr:
            if (n.wrap === 0) {
              n.mode = ea;
              break;
            }
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (n.wrap & 2 && l === 35615) {
              (n.wbits === 0 && (n.wbits = 15),
                (n.check = 0),
                (C[0] = l & 255),
                (C[1] = (l >>> 8) & 255),
                (n.check = Pt(n.check, C, 2, 0)),
                (l = 0),
                (f = 0),
                (n.mode = Ff));
              break;
            }
            if (
              (n.head && (n.head.done = !1), !(n.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)
            ) {
              ((e.msg = 'incorrect header check'), (n.mode = Ae));
              break;
            }
            if ((l & 15) !== Af) {
              ((e.msg = 'unknown compression method'), (n.mode = Ae));
              break;
            }
            if (
              ((l >>>= 4),
              (f -= 4),
              (k = (l & 15) + 8),
              n.wbits === 0 && (n.wbits = k),
              k > 15 || k > n.wbits)
            ) {
              ((e.msg = 'invalid window size'), (n.mode = Ae));
              break;
            }
            ((n.dmax = 1 << n.wbits),
              (n.flags = 0),
              (e.adler = n.check = 1),
              (n.mode = l & 512 ? zf : Qt),
              (l = 0),
              (f = 0));
            break;
          case Ff:
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (((n.flags = l), (n.flags & 255) !== Af)) {
              ((e.msg = 'unknown compression method'), (n.mode = Ae));
              break;
            }
            if (n.flags & 57344) {
              ((e.msg = 'unknown header flags set'), (n.mode = Ae));
              break;
            }
            (n.head && (n.head.text = (l >> 8) & 1),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (n.check = Pt(n.check, C, 2, 0))),
              (l = 0),
              (f = 0),
              (n.mode = Df));
          case Df:
            for (; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            (n.head && (n.head.time = l),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((C[0] = l & 255),
                (C[1] = (l >>> 8) & 255),
                (C[2] = (l >>> 16) & 255),
                (C[3] = (l >>> 24) & 255),
                (n.check = Pt(n.check, C, 4, 0))),
              (l = 0),
              (f = 0),
              (n.mode = Ef));
          case Ef:
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            (n.head && ((n.head.xflags = l & 255), (n.head.os = l >> 8)),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (n.check = Pt(n.check, C, 2, 0))),
              (l = 0),
              (f = 0),
              (n.mode = Lf));
          case Lf:
            if (n.flags & 1024) {
              for (; f < 16;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.length = l),
                n.head && (n.head.extra_len = l),
                n.flags & 512 &&
                  n.wrap & 4 &&
                  ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (n.check = Pt(n.check, C, 2, 0))),
                (l = 0),
                (f = 0));
            } else n.head && (n.head.extra = null);
            n.mode = Pf;
          case Pf:
            if (
              n.flags & 1024 &&
              ((h = n.length),
              h > a && (h = a),
              h &&
                (n.head &&
                  ((k = n.head.extra_len - n.length),
                  n.head.extra || (n.head.extra = new Uint8Array(n.head.extra_len)),
                  n.head.extra.set(i.subarray(o, o + h), k)),
                n.flags & 512 && n.wrap & 4 && (n.check = Pt(n.check, i, h, o)),
                (a -= h),
                (o += h),
                (n.length -= h)),
              n.length)
            )
              break e;
            ((n.length = 0), (n.mode = Uf));
          case Uf:
            if (n.flags & 2048) {
              if (a === 0) break e;
              h = 0;
              do
                ((k = i[o + h++]),
                  n.head && k && n.length < 65536 && (n.head.name += String.fromCharCode(k)));
              while (k && h < a);
              if (
                (n.flags & 512 && n.wrap & 4 && (n.check = Pt(n.check, i, h, o)),
                (a -= h),
                (o += h),
                k)
              )
                break e;
            } else n.head && (n.head.name = null);
            ((n.length = 0), (n.mode = Tf));
          case Tf:
            if (n.flags & 4096) {
              if (a === 0) break e;
              h = 0;
              do
                ((k = i[o + h++]),
                  n.head && k && n.length < 65536 && (n.head.comment += String.fromCharCode(k)));
              while (k && h < a);
              if (
                (n.flags & 512 && n.wrap & 4 && (n.check = Pt(n.check, i, h, o)),
                (a -= h),
                (o += h),
                k)
              )
                break e;
            } else n.head && (n.head.comment = null);
            n.mode = Rf;
          case Rf:
            if (n.flags & 512) {
              for (; f < 16;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              if (n.wrap & 4 && l !== (n.check & 65535)) {
                ((e.msg = 'header crc mismatch'), (n.mode = Ae));
                break;
              }
              ((l = 0), (f = 0));
            }
            (n.head && ((n.head.hcrc = (n.flags >> 9) & 1), (n.head.done = !0)),
              (e.adler = n.check = 0),
              (n.mode = Qt));
            break;
          case zf:
            for (; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((e.adler = n.check = Yf(l)), (l = 0), (f = 0), (n.mode = Xr));
          case Xr:
            if (n.havedict === 0)
              return (
                (e.next_out = s),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = a),
                (n.hold = l),
                (n.bits = f),
                Ym
              );
            ((e.adler = n.check = 1), (n.mode = Qt));
          case Qt:
            if (t === Km || t === Gr) break e;
          case ea:
            if (n.last) {
              ((l >>>= f & 7), (f -= f & 7), (n.mode = na));
              break;
            }
            for (; f < 3;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            switch (((n.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
              case 0:
                n.mode = Bf;
                break;
              case 1:
                if ((ob(n), (n.mode = $r), t === Gr)) {
                  ((l >>>= 2), (f -= 2));
                  break e;
                }
                break;
              case 2:
                n.mode = Nf;
                break;
              case 3:
                ((e.msg = 'invalid block type'), (n.mode = Ae));
            }
            ((l >>>= 2), (f -= 2));
            break;
          case Bf:
            for (l >>>= f & 7, f -= f & 7; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
              ((e.msg = 'invalid stored block lengths'), (n.mode = Ae));
              break;
            }
            if (((n.length = l & 65535), (l = 0), (f = 0), (n.mode = ta), t === Gr)) break e;
          case ta:
            n.mode = jf;
          case jf:
            if (((h = n.length), h)) {
              if ((h > a && (h = a), h > c && (h = c), h === 0)) break e;
              (r.set(i.subarray(o, o + h), s),
                (a -= h),
                (o += h),
                (c -= h),
                (s += h),
                (n.length -= h));
              break;
            }
            n.mode = Qt;
            break;
          case Nf:
            for (; f < 14;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (
              ((n.nlen = (l & 31) + 257),
              (l >>>= 5),
              (f -= 5),
              (n.ndist = (l & 31) + 1),
              (l >>>= 5),
              (f -= 5),
              (n.ncode = (l & 15) + 4),
              (l >>>= 4),
              (f -= 4),
              n.nlen > 286 || n.ndist > 30)
            ) {
              ((e.msg = 'too many length or distance symbols'), (n.mode = Ae));
              break;
            }
            ((n.have = 0), (n.mode = Vf));
          case Vf:
            for (; n.have < n.ncode;) {
              for (; f < 3;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.lens[z[n.have++]] = l & 7), (l >>>= 3), (f -= 3));
            }
            for (; n.have < 19;) n.lens[z[n.have++]] = 0;
            if (
              ((n.lencode = n.lendyn),
              (n.lenbits = 7),
              (E = { bits: n.lenbits }),
              (M = Zi(Zm, n.lens, 0, 19, n.lencode, 0, n.work, E)),
              (n.lenbits = E.bits),
              M)
            ) {
              ((e.msg = 'invalid code lengths set'), (n.mode = Ae));
              break;
            }
            ((n.have = 0), (n.mode = Gf));
          case Gf:
            for (; n.have < n.nlen + n.ndist;) {
              for (
                ;
                (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
                  (_ = m >>> 24),
                  (v = (m >>> 16) & 255),
                  (w = m & 65535),
                  !(_ <= f);
              ) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              if (w < 16) ((l >>>= _), (f -= _), (n.lens[n.have++] = w));
              else {
                if (w === 16) {
                  for (P = _ + 2; f < P;) {
                    if (a === 0) break e;
                    (a--, (l += i[o++] << f), (f += 8));
                  }
                  if (((l >>>= _), (f -= _), n.have === 0)) {
                    ((e.msg = 'invalid bit length repeat'), (n.mode = Ae));
                    break;
                  }
                  ((k = n.lens[n.have - 1]), (h = 3 + (l & 3)), (l >>>= 2), (f -= 2));
                } else if (w === 17) {
                  for (P = _ + 3; f < P;) {
                    if (a === 0) break e;
                    (a--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= _), (f -= _), (k = 0), (h = 3 + (l & 7)), (l >>>= 3), (f -= 3));
                } else {
                  for (P = _ + 7; f < P;) {
                    if (a === 0) break e;
                    (a--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= _), (f -= _), (k = 0), (h = 11 + (l & 127)), (l >>>= 7), (f -= 7));
                }
                if (n.have + h > n.nlen + n.ndist) {
                  ((e.msg = 'invalid bit length repeat'), (n.mode = Ae));
                  break;
                }
                for (; h--;) n.lens[n.have++] = k;
              }
            }
            if (n.mode === Ae) break;
            if (n.lens[256] === 0) {
              ((e.msg = 'invalid code -- missing end-of-block'), (n.mode = Ae));
              break;
            }
            if (
              ((n.lenbits = 9),
              (E = { bits: n.lenbits }),
              (M = Zi(Qf, n.lens, 0, n.nlen, n.lencode, 0, n.work, E)),
              (n.lenbits = E.bits),
              M)
            ) {
              ((e.msg = 'invalid literal/lengths set'), (n.mode = Ae));
              break;
            }
            if (
              ((n.distbits = 6),
              (n.distcode = n.distdyn),
              (E = { bits: n.distbits }),
              (M = Zi(eu, n.lens, n.nlen, n.ndist, n.distcode, 0, n.work, E)),
              (n.distbits = E.bits),
              M)
            ) {
              ((e.msg = 'invalid distances set'), (n.mode = Ae));
              break;
            }
            if (((n.mode = $r), t === Gr)) break e;
          case $r:
            n.mode = Hr;
          case Hr:
            if (a >= 6 && c >= 258) {
              ((e.next_out = s),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = a),
                (n.hold = l),
                (n.bits = f),
                Wm(e, u),
                (s = e.next_out),
                (r = e.output),
                (c = e.avail_out),
                (o = e.next_in),
                (i = e.input),
                (a = e.avail_in),
                (l = n.hold),
                (f = n.bits),
                n.mode === Qt && (n.back = -1));
              break;
            }
            for (
              n.back = 0;
              (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
                (_ = m >>> 24),
                (v = (m >>> 16) & 255),
                (w = m & 65535),
                !(_ <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (v && (v & 240) === 0) {
              for (
                b = _, O = v, A = w;
                (m = n.lencode[A + ((l & ((1 << (b + O)) - 1)) >> b)]),
                  (_ = m >>> 24),
                  (v = (m >>> 16) & 255),
                  (w = m & 65535),
                  !(b + _ <= f);
              ) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= b), (f -= b), (n.back += b));
            }
            if (((l >>>= _), (f -= _), (n.back += _), (n.length = w), v === 0)) {
              n.mode = Zf;
              break;
            }
            if (v & 32) {
              ((n.back = -1), (n.mode = Qt));
              break;
            }
            if (v & 64) {
              ((e.msg = 'invalid literal/length code'), (n.mode = Ae));
              break;
            }
            ((n.extra = v & 15), (n.mode = $f));
          case $f:
            if (n.extra) {
              for (P = n.extra; f < P;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.length += l & ((1 << n.extra) - 1)),
                (l >>>= n.extra),
                (f -= n.extra),
                (n.back += n.extra));
            }
            ((n.was = n.length), (n.mode = Hf));
          case Hf:
            for (
              ;
              (m = n.distcode[l & ((1 << n.distbits) - 1)]),
                (_ = m >>> 24),
                (v = (m >>> 16) & 255),
                (w = m & 65535),
                !(_ <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if ((v & 240) === 0) {
              for (
                b = _, O = v, A = w;
                (m = n.distcode[A + ((l & ((1 << (b + O)) - 1)) >> b)]),
                  (_ = m >>> 24),
                  (v = (m >>> 16) & 255),
                  (w = m & 65535),
                  !(b + _ <= f);
              ) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= b), (f -= b), (n.back += b));
            }
            if (((l >>>= _), (f -= _), (n.back += _), v & 64)) {
              ((e.msg = 'invalid distance code'), (n.mode = Ae));
              break;
            }
            ((n.offset = w), (n.extra = v & 15), (n.mode = Xf));
          case Xf:
            if (n.extra) {
              for (P = n.extra; f < P;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.offset += l & ((1 << n.extra) - 1)),
                (l >>>= n.extra),
                (f -= n.extra),
                (n.back += n.extra));
            }
            if (n.offset > n.dmax) {
              ((e.msg = 'invalid distance too far back'), (n.mode = Ae));
              break;
            }
            n.mode = Wf;
          case Wf:
            if (c === 0) break e;
            if (((h = u - c), n.offset > h)) {
              if (((h = n.offset - h), h > n.whave && n.sane)) {
                ((e.msg = 'invalid distance too far back'), (n.mode = Ae));
                break;
              }
              (h > n.wnext ? ((h -= n.wnext), (p = n.wsize - h)) : (p = n.wnext - h),
                h > n.length && (h = n.length),
                (g = n.window));
            } else ((g = r), (p = s - n.offset), (h = n.length));
            (h > c && (h = c), (c -= h), (n.length -= h));
            do r[s++] = g[p++];
            while (--h);
            n.length === 0 && (n.mode = Hr);
            break;
          case Zf:
            if (c === 0) break e;
            ((r[s++] = n.length), c--, (n.mode = Hr));
            break;
          case na:
            if (n.wrap) {
              for (; f < 32;) {
                if (a === 0) break e;
                (a--, (l |= i[o++] << f), (f += 8));
              }
              if (
                ((u -= c),
                (e.total_out += u),
                (n.total += u),
                n.wrap & 4 &&
                  u &&
                  (e.adler = n.check =
                    n.flags ? Pt(n.check, r, u, s - u) : oa(n.check, r, u, s - u)),
                (u = c),
                n.wrap & 4 && (n.flags ? l : Yf(l)) !== n.check)
              ) {
                ((e.msg = 'incorrect data check'), (n.mode = Ae));
                break;
              }
              ((l = 0), (f = 0));
            }
            n.mode = Kf;
          case Kf:
            if (n.wrap && n.flags) {
              for (; f < 32;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              if (n.wrap & 4 && l !== (n.total & 4294967295)) {
                ((e.msg = 'incorrect length check'), (n.mode = Ae));
                break;
              }
              ((l = 0), (f = 0));
            }
            n.mode = qf;
          case qf:
            M = qm;
            break e;
          case Ae:
            M = tu;
            break e;
          case aa:
            return sa;
          case nu:
          default:
            return ut;
        }
      return (
        (e.next_out = s),
        (e.avail_out = c),
        (e.next_in = o),
        (e.avail_in = a),
        (n.hold = l),
        (n.bits = f),
        (n.wsize || (u !== e.avail_out && n.mode < Ae && (n.mode < na || t !== Cf))) &&
        au(e, e.output, e.next_out, u - e.avail_out)
          ? ((n.mode = aa), sa)
          : ((d -= e.avail_in),
            (u -= e.avail_out),
            (e.total_in += d),
            (e.total_out += u),
            (n.total += u),
            n.wrap & 4 &&
              u &&
              (e.adler = n.check =
                n.flags ? Pt(n.check, r, u, e.next_out - u) : oa(n.check, r, u, e.next_out - u)),
            (e.data_type =
              n.bits +
              (n.last ? 64 : 0) +
              (n.mode === Qt ? 128 : 0) +
              (n.mode === $r || n.mode === ta ? 256 : 0)),
            ((d === 0 && u === 0) || t === Cf) && M === Dn && (M = Jm),
            M)
      );
    },
    ab = e => {
      if (En(e)) return ut;
      let t = e.state;
      return (t.window && (t.window = null), (e.state = null), Dn);
    },
    lb = (e, t) => {
      if (En(e)) return ut;
      let n = e.state;
      return (n.wrap & 2) === 0 ? ut : ((n.head = t), (t.done = !1), Dn);
    },
    cb = (e, t) => {
      let n = t.length,
        i,
        r,
        o;
      return En(e) || ((i = e.state), i.wrap !== 0 && i.mode !== Xr)
        ? ut
        : i.mode === Xr && ((r = 1), (r = oa(r, t, n, 0)), r !== i.check)
          ? tu
          : ((o = au(e, t, n, n)), o ? ((i.mode = aa), sa) : ((i.havedict = 1), Dn));
    };
  wt.exports.inflateReset = ru;
  wt.exports.inflateReset2 = ou;
  wt.exports.inflateResetKeep = iu;
  wt.exports.inflateInit = rb;
  wt.exports.inflateInit2 = su;
  wt.exports.inflate = sb;
  wt.exports.inflateEnd = ab;
  wt.exports.inflateGetHeader = lb;
  wt.exports.inflateSetDictionary = cb;
  wt.exports.inflateInfo = 'pako inflate (from Nodeca project)';
});
var fu = be((Ax, cu) => {
  'use strict';
  function fb() {
    ((this.text = 0),
      (this.time = 0),
      (this.xflags = 0),
      (this.os = 0),
      (this.extra = null),
      (this.extra_len = 0),
      (this.name = ''),
      (this.comment = ''),
      (this.hcrc = 0),
      (this.done = !1));
  }
  cu.exports = fb;
});
var pu = be((Fx, ei) => {
  'use strict';
  var en = lu(),
    du = Ks(),
    fa = qs(),
    ua = zr(),
    ub = Ys(),
    db = fu(),
    hu = Object.prototype.toString,
    {
      Z_NO_FLUSH: hb,
      Z_FINISH: pb,
      Z_OK: Ki,
      Z_STREAM_END: la,
      Z_NEED_DICT: ca,
      Z_STREAM_ERROR: gb,
      Z_DATA_ERROR: uu,
      Z_MEM_ERROR: _b,
    } = pn();
  function qi(e) {
    this.options = du.assign({ chunkSize: 1024 * 64, windowBits: 15, to: '' }, e || {});
    let t = this.options;
    (t.raw &&
      t.windowBits >= 0 &&
      t.windowBits < 16 &&
      ((t.windowBits = -t.windowBits), t.windowBits === 0 && (t.windowBits = -15)),
      t.windowBits >= 0 && t.windowBits < 16 && !(e && e.windowBits) && (t.windowBits += 32),
      t.windowBits > 15 && t.windowBits < 48 && (t.windowBits & 15) === 0 && (t.windowBits |= 15),
      (this.err = 0),
      (this.msg = ''),
      (this.ended = !1),
      (this.chunks = []),
      (this.strm = new ub()),
      (this.strm.avail_out = 0));
    let n = en.inflateInit2(this.strm, t.windowBits);
    if (n !== Ki) throw new Error(ua[n]);
    if (
      ((this.header = new db()),
      en.inflateGetHeader(this.strm, this.header),
      t.dictionary &&
        (typeof t.dictionary == 'string'
          ? (t.dictionary = fa.string2buf(t.dictionary))
          : hu.call(t.dictionary) === '[object ArrayBuffer]' &&
            (t.dictionary = new Uint8Array(t.dictionary)),
        t.raw && ((n = en.inflateSetDictionary(this.strm, t.dictionary)), n !== Ki)))
    )
      throw new Error(ua[n]);
  }
  qi.prototype.push = function (e, t) {
    let n = this.strm,
      i = this.options.chunkSize,
      r = this.options.dictionary,
      o,
      s,
      a;
    if (this.ended) return !1;
    for (
      t === ~~t ? (s = t) : (s = t === !0 ? pb : hb),
        hu.call(e) === '[object ArrayBuffer]' ? (n.input = new Uint8Array(e)) : (n.input = e),
        n.next_in = 0,
        n.avail_in = n.input.length;
      ;
    ) {
      for (
        n.avail_out === 0 && ((n.output = new Uint8Array(i)), (n.next_out = 0), (n.avail_out = i)),
          o = en.inflate(n, s),
          o === ca &&
            r &&
            ((o = en.inflateSetDictionary(n, r)),
            o === Ki ? (o = en.inflate(n, s)) : o === uu && (o = ca));
        n.avail_in > 0 && o === la && n.state.wrap > 0 && e[n.next_in] !== 0;
      )
        (en.inflateReset(n), (o = en.inflate(n, s)));
      switch (o) {
        case gb:
        case uu:
        case ca:
        case _b:
          return (this.onEnd(o), (this.ended = !0), !1);
      }
      if (((a = n.avail_out), n.next_out && (n.avail_out === 0 || o === la)))
        if (this.options.to === 'string') {
          let c = fa.utf8border(n.output, n.next_out),
            l = n.next_out - c,
            f = fa.buf2string(n.output, c);
          ((n.next_out = l),
            (n.avail_out = i - l),
            l && n.output.set(n.output.subarray(c, c + l), 0),
            this.onData(f));
        } else
          this.onData(n.output.length === n.next_out ? n.output : n.output.subarray(0, n.next_out));
      if (!(o === Ki && a === 0)) {
        if (o === la) return ((o = en.inflateEnd(this.strm)), this.onEnd(o), (this.ended = !0), !0);
        if (n.avail_in === 0) break;
      }
    }
    return !0;
  };
  qi.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  qi.prototype.onEnd = function (e) {
    (e === Ki &&
      (this.options.to === 'string'
        ? (this.result = this.chunks.join(''))
        : (this.result = du.flattenChunks(this.chunks))),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function da(e, t) {
    let n = new qi(t);
    if ((n.push(e), n.err)) throw n.msg || ua[n.err];
    return n.result;
  }
  function mb(e, t) {
    return ((t = t || {}), (t.raw = !0), da(e, t));
  }
  ei.exports.Inflate = qi;
  ei.exports.inflate = da;
  ei.exports.inflateRaw = mb;
  ei.exports.ungzip = da;
  ei.exports.constants = pn();
});
var Zr = be((Dx, Ut) => {
  'use strict';
  var { Deflate: bb, deflate: yb, deflateRaw: wb, gzip: vb } = kf(),
    { Inflate: xb, inflate: kb, inflateRaw: Sb, ungzip: Ib } = pu(),
    Mb = pn();
  Ut.exports.Deflate = bb;
  Ut.exports.deflate = yb;
  Ut.exports.deflateRaw = wb;
  Ut.exports.gzip = vb;
  Ut.exports.Inflate = xb;
  Ut.exports.inflate = kb;
  Ut.exports.inflateRaw = Sb;
  Ut.exports.ungzip = Ib;
  Ut.exports.constants = Mb;
});
var gu = be(_a => {
  'use strict';
  Object.defineProperty(_a, '__esModule', { value: !0 });
  _a.decodeJpeg = Lb;
  var Yi = new Int32Array([
      0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27,
      20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58,
      59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
    ]),
    Kr = 4017,
    qr = 799,
    Yr = 3406,
    Jr = 2276,
    Qr = 1567,
    eo = 3784,
    ti = 5793,
    to = 2896,
    Ob = 100,
    ha = 64 * 1024 * 1024,
    pa = 0,
    ga = ha;
  function ni(e) {
    if (!isFinite(e) || e < 0) throw new Error(`Invalid memory allocation size (${e})`);
    let t = pa + e;
    if (t > ga) {
      let n = Math.ceil((t - ga) / 1024 / 1024);
      throw new Error(`Max memory limit exceeded by at least ${n}MB`);
    }
    pa = t;
  }
  function Cb(e, t) {
    let n = 16;
    for (; n > 0 && !e[n - 1];) n--;
    let i = [{ children: [], index: 0 }],
      r = 0,
      o = i[0];
    for (let s = 0; s < n; s++) {
      for (let a = 0; a < e[s]; a++) {
        for (o = i.pop(), o.children[o.index] = t[r]; o.index > 0;) {
          if (i.length === 0) throw new Error('Could not recreate Huffman Table');
          o = i.pop();
        }
        for (o.index++, i.push(o); i.length <= s;) {
          let c = { children: [], index: 0 };
          (i.push(c), (o.children[o.index] = c.children), (o = c));
        }
        r++;
      }
      if (s + 1 < n) {
        let a = { children: [], index: 0 };
        (i.push(a), (o.children[o.index] = a.children), (o = a));
      }
    }
    return i[0].children;
  }
  function Ab(e, t, n, i, r, o, s, a, c) {
    let l = n.mcusPerLine,
      f = n.progressive,
      d = t,
      u = 0,
      h = 0;
    function p() {
      if (h > 0) return (h--, (u >> h) & 1);
      if (((u = e[t++]), u == 255)) {
        let T = e[t++];
        if (T) throw new Error(`unexpected marker: ${((u << 8) | T).toString(16)}`);
      }
      return ((h = 7), u >>> 7);
    }
    function g(T) {
      if (!T) throw new Error('Missing Huffman table');
      let R = T;
      for (;;) {
        if (((R = R[p()]), typeof R == 'number')) return R;
        if (R === void 0) throw new Error('invalid huffman sequence');
      }
    }
    function m(T) {
      let R = 0;
      for (; T > 0;) ((R = (R << 1) | p()), T--);
      return R;
    }
    function _(T) {
      let R = m(T);
      return R >= 1 << (T - 1) ? R : R + (-1 << T) + 1;
    }
    function v(T, R) {
      let Z = g(T.huffmanTableDC),
        V = Z === 0 ? 0 : _(Z);
      R[0] = T.pred += V;
      let q = 1;
      for (; q < 64;) {
        let te = g(T.huffmanTableAC),
          Y = te & 15,
          oe = te >> 4;
        if (Y === 0) {
          if (oe < 15) break;
          q += 16;
          continue;
        }
        q += oe;
        let he = Yi[q];
        ((R[he] = _(Y)), q++);
      }
    }
    function w(T, R) {
      let Z = g(T.huffmanTableDC),
        V = Z === 0 ? 0 : _(Z) << c;
      R[0] = T.pred += V;
    }
    function b(T, R) {
      R[0] |= p() << c;
    }
    let O = 0;
    function A(T, R) {
      if (O > 0) {
        O--;
        return;
      }
      let Z = o,
        V = s;
      for (; Z <= V;) {
        let q = g(T.huffmanTableAC),
          te = q & 15,
          Y = q >> 4;
        if (te === 0) {
          if (Y < 15) {
            O = m(Y) + (1 << Y) - 1;
            break;
          }
          Z += 16;
          continue;
        }
        Z += Y;
        let oe = Yi[Z];
        ((R[oe] = _(te) * (1 << c)), Z++);
      }
    }
    let k = 0,
      M = 0;
    function C(T, R) {
      let Z = o,
        V = s,
        q = 0;
      for (; Z <= V;) {
        let te = Yi[Z],
          Y = R[te] < 0 ? -1 : 1;
        switch (k) {
          case 0:
            let oe = g(T.huffmanTableAC),
              he = oe & 15;
            if (((q = oe >> 4), he === 0))
              q < 15 ? ((O = m(q) + (1 << q)), (k = 4)) : ((q = 16), (k = 1));
            else {
              if (he !== 1) throw new Error('invalid ACn encoding');
              ((M = _(he)), (k = q ? 2 : 3));
            }
            continue;
          case 1:
          case 2:
            R[te] ? (R[te] += (p() << c) * Y) : (q--, q === 0 && (k = k == 2 ? 3 : 0));
            break;
          case 3:
            R[te] ? (R[te] += (p() << c) * Y) : ((R[te] = M << c), (k = 0));
            break;
          case 4:
            R[te] && (R[te] += (p() << c) * Y);
            break;
        }
        Z++;
      }
      k === 4 && (O--, O === 0 && (k = 0));
    }
    function E(T, R, Z, V, q) {
      let te = (Z / l) | 0,
        Y = Z % l,
        oe = te * T.v + V,
        he = Y * T.h + q;
      T.blocks[oe] !== void 0 && R(T, T.blocks[oe][he]);
    }
    function P(T, R, Z) {
      let V = (Z / T.blocksPerLine) | 0,
        q = Z % T.blocksPerLine;
      T.blocks[V] !== void 0 && R(T, T.blocks[V][q]);
    }
    let z = i.length,
      j,
      G;
    f ? (o === 0 ? (G = a === 0 ? w : b) : (G = a === 0 ? A : C)) : (G = v);
    let $ = 0,
      Q;
    if (
      (z == 1 ? (Q = i[0].blocksPerLine * i[0].blocksPerColumn) : (Q = l * n.mcusPerColumn),
      !isFinite(Q) || Q < 0)
    )
      throw new Error('Invalid number of MCUs');
    r || (r = Q);
    let ee, ue, B;
    for (; $ < Q;) {
      for (let T = 0; T < z; T++) i[T].pred = 0;
      if (((O = 0), z == 1)) {
        j = i[0];
        for (let T = 0; T < r && (P(j, G, $), $++, $ !== Q); T++);
      } else
        for (let T = 0; T < r; T++) {
          for (let R = 0; R < z; R++) {
            ((j = i[R]), (ee = j.h), (ue = j.v));
            for (let Z = 0; Z < ue; Z++) for (let V = 0; V < ee; V++) E(j, G, $, Z, V);
          }
          if (($++, $ === Q)) break;
        }
      if ($ === Q)
        do {
          if (e[t] === 255 && e[t + 1] !== 0) break;
          t += 1;
        } while (t < e.length - 2);
      if (((h = 0), (B = (e[t] << 8) | e[t + 1]), B < 65280))
        throw new Error('marker was not found');
      if (B >= 65488 && B <= 65495) t += 2;
      else break;
    }
    return t - d;
  }
  function Fb(e) {
    let t = [],
      n = e.blocksPerLine,
      i = e.blocksPerColumn,
      r = n << 3,
      o = new Int32Array(64),
      s = new Uint8Array(64);
    function a(c, l, f) {
      let d = e.quantizationTable;
      if (!d) throw new Error('Missing quantization table');
      let u = f;
      for (let h = 0; h < 64; h++) u[h] = c[h] * d[h];
      for (let h = 0; h < 8; ++h) {
        let p = 8 * h;
        if (
          u[1 + p] == 0 &&
          u[2 + p] == 0 &&
          u[3 + p] == 0 &&
          u[4 + p] == 0 &&
          u[5 + p] == 0 &&
          u[6 + p] == 0 &&
          u[7 + p] == 0
        ) {
          let M = (ti * u[0 + p] + 512) >> 10;
          ((u[0 + p] = M),
            (u[1 + p] = M),
            (u[2 + p] = M),
            (u[3 + p] = M),
            (u[4 + p] = M),
            (u[5 + p] = M),
            (u[6 + p] = M),
            (u[7 + p] = M));
          continue;
        }
        let g = (ti * u[0 + p] + 128) >> 8,
          m = (ti * u[4 + p] + 128) >> 8,
          _ = u[2 + p],
          v = u[6 + p],
          w = (to * (u[1 + p] - u[7 + p]) + 128) >> 8,
          b = (to * (u[1 + p] + u[7 + p]) + 128) >> 8,
          O = u[3 + p] << 4,
          A = u[5 + p] << 4,
          k = (g - m + 1) >> 1;
        ((g = (g + m + 1) >> 1),
          (m = k),
          (k = (_ * eo + v * Qr + 128) >> 8),
          (_ = (_ * Qr - v * eo + 128) >> 8),
          (v = k),
          (k = (w - A + 1) >> 1),
          (w = (w + A + 1) >> 1),
          (A = k),
          (k = (b + O + 1) >> 1),
          (O = (b - O + 1) >> 1),
          (b = k),
          (k = (g - v + 1) >> 1),
          (g = (g + v + 1) >> 1),
          (v = k),
          (k = (m - _ + 1) >> 1),
          (m = (m + _ + 1) >> 1),
          (_ = k),
          (k = (w * Jr + b * Yr + 2048) >> 12),
          (w = (w * Yr - b * Jr + 2048) >> 12),
          (b = k),
          (k = (O * qr + A * Kr + 2048) >> 12),
          (O = (O * Kr - A * qr + 2048) >> 12),
          (A = k),
          (u[0 + p] = g + b),
          (u[7 + p] = g - b),
          (u[1 + p] = m + A),
          (u[6 + p] = m - A),
          (u[2 + p] = _ + O),
          (u[5 + p] = _ - O),
          (u[3 + p] = v + w),
          (u[4 + p] = v - w));
      }
      for (let h = 0; h < 8; ++h) {
        let p = h;
        if (
          u[8 + p] == 0 &&
          u[16 + p] == 0 &&
          u[24 + p] == 0 &&
          u[32 + p] == 0 &&
          u[40 + p] == 0 &&
          u[48 + p] == 0 &&
          u[56 + p] == 0
        ) {
          let M = (ti * f[h + 0] + 8192) >> 14;
          ((u[0 + p] = M),
            (u[8 + p] = M),
            (u[16 + p] = M),
            (u[24 + p] = M),
            (u[32 + p] = M),
            (u[40 + p] = M),
            (u[48 + p] = M),
            (u[56 + p] = M));
          continue;
        }
        let g = (ti * u[0 + p] + 2048) >> 12,
          m = (ti * u[32 + p] + 2048) >> 12,
          _ = u[16 + p],
          v = u[48 + p],
          w = (to * (u[8 + p] - u[56 + p]) + 2048) >> 12,
          b = (to * (u[8 + p] + u[56 + p]) + 2048) >> 12,
          O = u[24 + p],
          A = u[40 + p],
          k = (g - m + 1) >> 1;
        ((g = (g + m + 1) >> 1),
          (m = k),
          (k = (_ * eo + v * Qr + 2048) >> 12),
          (_ = (_ * Qr - v * eo + 2048) >> 12),
          (v = k),
          (k = (w - A + 1) >> 1),
          (w = (w + A + 1) >> 1),
          (A = k),
          (k = (b + O + 1) >> 1),
          (O = (b - O + 1) >> 1),
          (b = k),
          (k = (g - v + 1) >> 1),
          (g = (g + v + 1) >> 1),
          (v = k),
          (k = (m - _ + 1) >> 1),
          (m = (m + _ + 1) >> 1),
          (_ = k),
          (k = (w * Jr + b * Yr + 2048) >> 12),
          (w = (w * Yr - b * Jr + 2048) >> 12),
          (b = k),
          (k = (O * qr + A * Kr + 2048) >> 12),
          (O = (O * Kr - A * qr + 2048) >> 12),
          (A = k),
          (u[0 + p] = g + b),
          (u[56 + p] = g - b),
          (u[8 + p] = m + A),
          (u[48 + p] = m - A),
          (u[16 + p] = _ + O),
          (u[40 + p] = _ - O),
          (u[24 + p] = v + w),
          (u[32 + p] = v - w));
      }
      for (let h = 0; h < 64; ++h) {
        let p = 128 + ((u[h] + 8) >> 4);
        l[h] = p < 0 ? 0 : p > 255 ? 255 : p;
      }
    }
    ni(r * i * 8);
    for (let c = 0; c < i; c++) {
      let l = c << 3;
      for (let f = 0; f < 8; f++) t.push(new Uint8Array(r));
      for (let f = 0; f < n; f++) {
        a(e.blocks[c][f], s, o);
        let d = 0,
          u = f << 3;
        for (let h = 0; h < 8; h++) {
          let p = t[l + h];
          for (let g = 0; g < 8; g++) p[u + g] = s[d++];
        }
      }
    }
    return t;
  }
  function tn(e) {
    return e < 0 ? 0 : e > 255 ? 255 : e;
  }
  function Db(e) {
    let t = {
        width: 0,
        height: 0,
        adobe: void 0,
        components: [],
        exifBuffer: void 0,
        jfif: void 0,
      },
      n = Ob * 1e3 * 1e3,
      i = 0;
    function r() {
      let _ = (e[i] << 8) | e[i + 1];
      return ((i += 2), _);
    }
    function o() {
      let _ = r(),
        v = e.subarray(i, i + _ - 2);
      return ((i += v.length), v);
    }
    function s(_) {
      let v = 0,
        w = 0;
      for (let A in _.components)
        if (_.components.hasOwnProperty(A)) {
          let k = _.components[A];
          (v < k.h && (v = k.h), w < k.v && (w = k.v));
        }
      let b = Math.ceil(_.samplesPerLine / 8 / v),
        O = Math.ceil(_.scanLines / 8 / w);
      for (let A in _.components)
        if (_.components.hasOwnProperty(A)) {
          let k = _.components[A],
            M = Math.ceil((Math.ceil(_.samplesPerLine / 8) * k.h) / v),
            C = Math.ceil((Math.ceil(_.scanLines / 8) * k.v) / w),
            E = b * k.h,
            P = O * k.v,
            z = P * E,
            j = [];
          ni(z * 256);
          for (let G = 0; G < P; G++) {
            let $ = [];
            for (let Q = 0; Q < E; Q++) $.push(new Int32Array(64));
            j.push($);
          }
          ((k.blocksPerLine = M), (k.blocksPerColumn = C), (k.blocks = j));
        }
      ((_.maxH = v), (_.maxV = w), (_.mcusPerLine = b), (_.mcusPerColumn = O));
    }
    let a = null,
      c = null,
      l,
      f = 0,
      d = [],
      u = [],
      h = [],
      p = [],
      g = r(),
      m = -1;
    if (g != 65496) throw new Error('SOI not found');
    for (g = r(); g != 65497;) {
      switch (g) {
        case 65280:
          break;
        case 65504:
        case 65505:
        case 65506:
        case 65507:
        case 65508:
        case 65509:
        case 65510:
        case 65511:
        case 65512:
        case 65513:
        case 65514:
        case 65515:
        case 65516:
        case 65517:
        case 65518:
        case 65519:
        case 65534: {
          let _ = o();
          (g === 65504 &&
            _[0] === 74 &&
            _[1] === 70 &&
            _[2] === 73 &&
            _[3] === 70 &&
            _[4] === 0 &&
            (a = {
              version: { major: _[5], minor: _[6] },
              densityUnits: _[7],
              xDensity: (_[8] << 8) | _[9],
              yDensity: (_[10] << 8) | _[11],
              thumbWidth: _[12],
              thumbHeight: _[13],
              thumbData: _.subarray(14, 14 + 3 * _[12] * _[13]),
            }),
            g === 65505 &&
              _[0] === 69 &&
              _[1] === 120 &&
              _[2] === 105 &&
              _[3] === 102 &&
              _[4] === 0 &&
              (t.exifBuffer = _.subarray(5, _.length)),
            g === 65518 &&
              _[0] === 65 &&
              _[1] === 100 &&
              _[2] === 111 &&
              _[3] === 98 &&
              _[4] === 101 &&
              _[5] === 0 &&
              (c = {
                version: _[6],
                flags0: (_[7] << 8) | _[8],
                flags1: (_[9] << 8) | _[10],
                transformCode: _[11],
              }));
          break;
        }
        case 65499: {
          let v = r() + i - 2;
          for (; i < v;) {
            let w = e[i++];
            ni(256);
            let b = new Int32Array(64);
            if (w >> 4 === 0)
              for (let O = 0; O < 64; O++) {
                let A = Yi[O];
                b[A] = e[i++];
              }
            else if (w >> 4 === 1)
              for (let O = 0; O < 64; O++) {
                let A = Yi[O];
                b[A] = r();
              }
            else throw new Error('DQT: invalid table spec');
            d[w & 15] = b;
          }
          break;
        }
        case 65472:
        case 65473:
        case 65474: {
          (r(),
            (l = {
              extended: g === 65473,
              progressive: g === 65474,
              precision: e[i++],
              scanLines: r(),
              samplesPerLine: r(),
              components: {},
              componentsOrder: [],
              maxH: 0,
              maxV: 0,
              mcusPerLine: 0,
              mcusPerColumn: 0,
            }));
          let _ = l.scanLines * l.samplesPerLine;
          if (_ > n) {
            let w = Math.ceil((_ - n) / 1e6);
            throw new Error(`maxResolutionInMP limit exceeded by ${w}MP`);
          }
          let v = e[i++];
          if (!v) throw new Error('SOF: no components in frame');
          for (let w = 0; w < v; w++) {
            let b = e[i],
              O = e[i + 1] >> 4,
              A = e[i + 1] & 15;
            if (O < 1 || O > 4 || A < 1 || A > 4)
              throw new Error(`SOF: invalid sampling factors (${O}x${A})`);
            let k = e[i + 2];
            (l.componentsOrder.push(b),
              (l.components[b] = {
                h: O,
                v: A,
                quantizationIdx: k,
                blocksPerColumn: 0,
                blocksPerLine: 0,
                blocks: [],
                pred: 0,
              }),
              (i += 3));
          }
          (s(l), u.push(l));
          break;
        }
        case 65476: {
          let _ = r();
          for (let v = 2; v < _;) {
            let w = e[i++],
              b = new Uint8Array(16),
              O = 0;
            for (let C = 0; C < 16; C++, i++) O += b[C] = e[i];
            ni(16 + O);
            let A = new Uint8Array(O);
            for (let C = 0; C < O; C++, i++) A[C] = e[i];
            v += 17 + O;
            let k = w & 15,
              M = w >> 4 === 0 ? p : h;
            M[k] = Cb(b, A);
          }
          break;
        }
        case 65501:
          (r(), (f = r()));
          break;
        case 65500:
          (r(), r());
          break;
        case 65498: {
          if (!l) throw new Error('SOS: scan before frame header (SOF)');
          r();
          let _ = e[i++],
            v = [];
          for (let k = 0; k < _; k++) {
            let M = e[i++],
              C = l.components[M];
            if (!C) throw new Error(`SOS: component ${M} not found in frame`);
            let E = e[i++];
            ((C.huffmanTableDC = p[E >> 4]), (C.huffmanTableAC = h[E & 15]), v.push(C));
          }
          let w = e[i++],
            b = e[i++],
            O = e[i++],
            A = Ab(e, i, l, v, f, w, b, O >> 4, O & 15);
          i += A;
          break;
        }
        case 65535:
          e[i] !== 255 && i--;
          break;
        default: {
          if (e[i - 3] == 255 && e[i - 2] >= 192 && e[i - 2] <= 254) {
            i -= 3;
            break;
          } else if (g === 224 || g == 225) {
            if (m !== -1)
              throw new Error(
                `first unknown JPEG marker at offset ${m.toString(16)}, second unknown JPEG marker ${g.toString(16)} at offset ${(i - 1).toString(16)}`
              );
            m = i - 1;
            let _ = r();
            if (e[i + _ - 2] === 255) {
              i += _ - 2;
              break;
            }
          }
          throw new Error('unknown JPEG marker ' + g.toString(16));
        }
      }
      g = r();
    }
    if (u.length != 1) throw new Error('only single frame JPEGs supported');
    for (let _ = 0; _ < u.length; _++) {
      let v = u[_].components;
      for (let w of Object.keys(v)) {
        let b = v[+w],
          O = d[b.quantizationIdx];
        if (!O) throw new Error(`Missing quantization table ${b.quantizationIdx}`);
        b.quantizationTable = O;
      }
    }
    ((t.width = l.samplesPerLine),
      (t.height = l.scanLines),
      (t.jfif = a),
      (t.adobe = c),
      (t.components = []));
    for (let _ = 0; _ < l.componentsOrder.length; _++) {
      let v = l.components[l.componentsOrder[_]];
      t.components.push({ lines: Fb(v), scaleX: v.h / l.maxH, scaleY: v.v / l.maxV });
    }
    return t;
  }
  function Eb(e) {
    let t = 0,
      n = !1,
      i = e.width,
      r = e.height,
      o = i * r * e.components.length;
    ni(o);
    let s = new Uint8Array(o);
    switch (e.components.length) {
      case 1: {
        let a = e.components[0];
        for (let c = 0; c < r; c++) {
          let l = a.lines[0 | (c * a.scaleY)];
          for (let f = 0; f < i; f++) {
            let d = l[0 | (f * a.scaleX)];
            s[t++] = d;
          }
        }
        break;
      }
      case 2: {
        let a = e.components[0],
          c = e.components[1];
        for (let l = 0; l < r; l++) {
          let f = a.lines[0 | (l * a.scaleY)],
            d = c.lines[0 | (l * c.scaleY)];
          for (let u = 0; u < i; u++) {
            let h = f[0 | (u * a.scaleX)];
            s[t++] = h;
            let p = d[0 | (u * c.scaleX)];
            s[t++] = p;
          }
        }
        break;
      }
      case 3: {
        n = e.jfif ? !0 : e.adobe ? !!e.adobe.transformCode : !0;
        let a = e.components[0],
          c = e.components[1],
          l = e.components[2];
        for (let f = 0; f < r; f++) {
          let d = a.lines[0 | (f * a.scaleY)],
            u = c.lines[0 | (f * c.scaleY)],
            h = l.lines[0 | (f * l.scaleY)];
          for (let p = 0; p < i; p++) {
            let g, m, _, v, w, b;
            (n
              ? ((g = d[0 | (p * a.scaleX)]),
                (m = u[0 | (p * c.scaleX)]),
                (_ = h[0 | (p * l.scaleX)]),
                (v = tn(g + 1.402 * (_ - 128))),
                (w = tn(g - 0.3441363 * (m - 128) - 0.71413636 * (_ - 128))),
                (b = tn(g + 1.772 * (m - 128))))
              : ((v = d[0 | (p * a.scaleX)]),
                (w = u[0 | (p * c.scaleX)]),
                (b = h[0 | (p * l.scaleX)])),
              (s[t++] = v),
              (s[t++] = w),
              (s[t++] = b));
          }
        }
        break;
      }
      case 4: {
        if (!e.adobe) throw new Error('Unsupported color mode (4 components)');
        ((n = !1), e.adobe && e.adobe.transformCode && (n = !0));
        let a = e.components[0],
          c = e.components[1],
          l = e.components[2],
          f = e.components[3];
        for (let d = 0; d < r; d++) {
          let u = a.lines[0 | (d * a.scaleY)],
            h = c.lines[0 | (d * c.scaleY)],
            p = l.lines[0 | (d * l.scaleY)],
            g = f.lines[0 | (d * f.scaleY)];
          for (let m = 0; m < i; m++) {
            let _, v, w, b, O, A, k;
            (n
              ? ((_ = u[0 | (m * a.scaleX)]),
                (v = h[0 | (m * c.scaleX)]),
                (w = p[0 | (m * l.scaleX)]),
                (b = g[0 | (m * f.scaleX)]),
                (O = 255 - tn(_ + 1.402 * (w - 128))),
                (A = 255 - tn(_ - 0.3441363 * (v - 128) - 0.71413636 * (w - 128))),
                (k = 255 - tn(_ + 1.772 * (v - 128))))
              : ((O = u[0 | (m * a.scaleX)]),
                (A = h[0 | (m * c.scaleX)]),
                (k = p[0 | (m * l.scaleX)]),
                (b = g[0 | (m * f.scaleX)])),
              (s[t++] = 255 - O),
              (s[t++] = 255 - A),
              (s[t++] = 255 - k),
              (s[t++] = 255 - b));
          }
        }
        break;
      }
      default:
        throw new Error('Unsupported color mode');
    }
    return s;
  }
  function Lb(e, t, n) {
    if (((pa = 0), (ga = n === void 0 ? ha : Math.min(ha, Math.max(0, n))), e.length === 0))
      throw new Error('Empty jpeg buffer');
    let i = Db(e);
    ni(i.width * i.height * 4);
    let r = Eb(i),
      o = t(i.width, i.height),
      s = o.width,
      a = o.height,
      c = o.data,
      l = 0,
      f = 0;
    switch (i.components.length) {
      case 1:
        for (let d = 0; d < a; d++)
          for (let u = 0; u < s; u++) {
            let h = r[l++];
            ((c[f++] = h), (c[f++] = h), (c[f++] = h), (c[f++] = 255));
          }
        break;
      case 2:
        for (let d = 0; d < a; d++)
          for (let u = 0; u < s; u++) {
            let h = r[l++],
              p = r[l++];
            ((c[f++] = h), (c[f++] = h), (c[f++] = h), (c[f++] = p));
          }
        break;
      case 3:
        for (let d = 0; d < a; d++)
          for (let u = 0; u < s; u++) {
            let h = r[l++],
              p = r[l++],
              g = r[l++];
            ((c[f++] = h), (c[f++] = p), (c[f++] = g), (c[f++] = 255));
          }
        break;
      case 4:
        for (let d = 0; d < a; d++)
          for (let u = 0; u < s; u++) {
            let h = r[l++],
              p = r[l++],
              g = r[l++],
              m = r[l++],
              _ = 255 - tn(h * (1 - m / 255) + m),
              v = 255 - tn(p * (1 - m / 255) + m),
              w = 255 - tn(g * (1 - m / 255) + m);
            ((c[f++] = _), (c[f++] = v), (c[f++] = w), (c[f++] = 255));
          }
        break;
      default:
        throw new Error('Unsupported color mode');
    }
    return o;
  }
});
var Tt = be(ne => {
  'use strict';
  Object.defineProperty(ne, '__esModule', { value: !0 });
  ne.createImageData =
    ne.createCanvas =
    ne.MaskParams =
    ne.LayerMaskFlags =
    ne.ColorSpace =
    ne.largeAdditionalInfoKeys =
    ne.largeAdditionalInfoKeysObserved =
    ne.layerColors =
    ne.toBlendMode =
    ne.fromBlendMode =
    ne.MOCK_HANDLERS =
      void 0;
  ne.createEnum = Ub;
  ne.offsetForChannel = Tb;
  ne.normalizeLabAB = Rb;
  ne.denormalizeLabAB = zb;
  ne.clamp = Bb;
  ne.arrayItem = jb;
  ne.ownValue = Nb;
  ne.hasAlpha = Vb;
  ne.cmykToRgbValues = no;
  ne.rgbToCmykValues = Xb;
  ne.resetImageData = Wb;
  ne.imageDataToCanvas = Zb;
  ne.decodeBitmap = Kb;
  ne.writeDataRaw = qb;
  ne.writeDataRLE = Yb;
  ne.planarToBytes = wu;
  ne.writeDataRLEBytes = Jb;
  ne.writeDataZipWithPrediction = Qb;
  ne.writeDataZipWithoutPrediction = e1;
  ne.createCanvasFromData = t1;
  ne.initializeCanvas = r1;
  var yu = Zr(),
    Pb = gu();
  ne.MOCK_HANDLERS = !1;
  ne.fromBlendMode = {};
  ne.toBlendMode = {
    pass: 'pass through',
    norm: 'normal',
    diss: 'dissolve',
    dark: 'darken',
    'mul ': 'multiply',
    idiv: 'color burn',
    lbrn: 'linear burn',
    dkCl: 'darker color',
    lite: 'lighten',
    scrn: 'screen',
    'div ': 'color dodge',
    lddg: 'linear dodge',
    lgCl: 'lighter color',
    over: 'overlay',
    sLit: 'soft light',
    hLit: 'hard light',
    vLit: 'vivid light',
    lLit: 'linear light',
    pLit: 'pin light',
    hMix: 'hard mix',
    diff: 'difference',
    smud: 'exclusion',
    fsub: 'subtract',
    fdiv: 'divide',
    'hue ': 'hue',
    'sat ': 'saturation',
    colr: 'color',
    'lum ': 'luminosity',
  };
  Object.keys(ne.toBlendMode).forEach(e => (ne.fromBlendMode[ne.toBlendMode[e]] = e));
  ne.layerColors = [
    'none',
    'red',
    'orange',
    'yellow',
    'green',
    'blue',
    'violet',
    'gray',
    'seafoam',
    'indigo',
    'magenta',
    'fuchsia',
  ];
  ne.largeAdditionalInfoKeysObserved = ['lnk3', 'lnkE', 'pths', 'extd', 'extn', 'FELS', 'artd'];
  ne.largeAdditionalInfoKeys = [
    'LMsk',
    'Lr16',
    'Lr32',
    'Layr',
    'Mt16',
    'Mt32',
    'Mtrn',
    'Alph',
    'FMsk',
    'lnk2',
    'FEid',
    'FXid',
    'PxSD',
    'cinf',
    ...ne.largeAdditionalInfoKeysObserved,
  ];
  function Ub(e, t, n) {
    let i = new Map();
    for (let s of Object.keys(n)) i.set(n[s], s);
    return {
      decode: s => {
        let a = s.split('.')[1],
          c = a ? i.get(a) : void 0;
        if (a && !c) {
          if (Object.prototype.hasOwnProperty.call(n, a)) return a;
          let l = a.replace(/([A-Z])/g, ' $1').toLowerCase();
          if (Object.prototype.hasOwnProperty.call(n, l)) return l;
          throw new Error(`Unrecognized value for enum: '${s}'`);
        }
        return c || t;
      },
      encode: s => {
        if (s && !n[s]) throw new Error(`Invalid value for enum: '${s}'`);
        return `${e}.${s ? n[s] : n[t]}`;
      },
    };
  }
  var _u;
  (function (e) {
    ((e[(e.RGB = 0)] = 'RGB'),
      (e[(e.HSB = 1)] = 'HSB'),
      (e[(e.CMYK = 2)] = 'CMYK'),
      (e[(e.Lab = 7)] = 'Lab'),
      (e[(e.Grayscale = 8)] = 'Grayscale'));
  })(_u || (ne.ColorSpace = _u = {}));
  var mu;
  (function (e) {
    ((e[(e.PositionRelativeToLayer = 1)] = 'PositionRelativeToLayer'),
      (e[(e.LayerMaskDisabled = 2)] = 'LayerMaskDisabled'),
      (e[(e.InvertLayerMaskWhenBlending = 4)] = 'InvertLayerMaskWhenBlending'),
      (e[(e.LayerMaskFromRenderingOtherData = 8)] = 'LayerMaskFromRenderingOtherData'),
      (e[(e.MaskHasParametersAppliedToIt = 16)] = 'MaskHasParametersAppliedToIt'));
  })(mu || (ne.LayerMaskFlags = mu = {}));
  var bu;
  (function (e) {
    ((e[(e.UserMaskDensity = 1)] = 'UserMaskDensity'),
      (e[(e.UserMaskFeather = 2)] = 'UserMaskFeather'),
      (e[(e.VectorMaskDensity = 4)] = 'VectorMaskDensity'),
      (e[(e.VectorMaskFeather = 8)] = 'VectorMaskFeather'));
  })(bu || (ne.MaskParams = bu = {}));
  function Tb(e, t) {
    switch (e) {
      case 0:
        return 0;
      case 1:
        return 1;
      case 2:
        return 2;
      case 3:
        return t ? 3 : e + 1;
      case -1:
        return t ? 4 : 3;
      default:
        return e + 1;
    }
  }
  function Rb(e, t = 1) {
    return e < 0 ? e / (128 * t) : e / (127 * t);
  }
  function zb(e, t = 1) {
    return e < 0 ? e * (128 * t) : e * (127 * t);
  }
  function Bb(e, t, n) {
    return e < t ? t : e > n ? n : e;
  }
  function jb(e, t) {
    return typeof t == 'number' && Number.isInteger(t) && t >= 0 && t < e.length ? e[t] : void 0;
  }
  function Nb(e, t) {
    return Object.prototype.hasOwnProperty.call(e, t) ? e[t] : void 0;
  }
  function Vb(e) {
    let t = e.width * e.height * 4,
      n = e.data instanceof Float32Array ? 1 : e.data instanceof Uint16Array ? 65535 : 255;
    for (let i = 3; i < t; i += 4) if (e.data[i] !== n) return !0;
    return !1;
  }
  function no(e, t, n, i, r) {
    ((r[0] =
      255 +
      e *
        (-4.387332384609988 * e +
          54.48615194189176 * t +
          18.82290502165302 * n +
          212.25662451639585 * i -
          285.2331026137004) +
      t *
        (1.7149763477362134 * t -
          5.6096736904047315 * n -
          17.873870861415444 * i -
          5.497006427196366) +
      n * (-2.5217340131683033 * n - 21.248923337353073 * i + 17.5119270841813) +
      i * (-21.86122147463605 * i - 189.48180835922747)),
      (r[1] =
        255 +
        e *
          (8.841041422036149 * e +
            60.118027045597366 * t +
            6.871425592049007 * n +
            31.159100130055922 * i -
            79.2970844816548) +
        t *
          (-15.310361306967817 * t +
            17.575251261109482 * n +
            131.35250912493976 * i -
            190.9453302588951) +
        n * (4.444339102852739 * n + 9.8632861493405 * i - 24.86741582555878) +
        i * (-20.737325471181034 * i - 187.80453709719578)),
      (r[2] =
        255 +
        e *
          (0.8842522430003296 * e +
            8.078677503112928 * t +
            30.89978309703729 * n -
            0.23883238689178934 * i -
            14.183576799673286) +
        t *
          (10.49593273432072 * t +
            63.02378494754052 * n +
            50.606957656360734 * i -
            112.23884253719248) +
        n * (0.03296041114873217 * n + 115.60384449646641 * i - 193.58209356861505) +
        i * (-22.33816807309886 * i - 180.12613974708367)));
  }
  var nn = e => (e < 0 ? 0 : e > 1 ? 1 : e);
  function Gb(e, t, n, i, r) {
    let o = [0, 0, 0],
      s = [0, 0, 0],
      a = [0, 0, 0],
      c = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      l = 1e-4;
    for (
      let f = 0;
      f < 20 &&
      (no(r[0], r[1], r[2], i, o),
      (a[0] = o[0] - e),
      (a[1] = o[1] - t),
      (a[2] = o[2] - n),
      !(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] < 1e-6));
      f++
    ) {
      for (let k = 0; k < 3; k++) {
        let M = r[k];
        ((r[k] = M + l), no(r[0], r[1], r[2], i, s), (r[k] = M));
        for (let C = 0; C < 3; C++) c[C][k] = (s[C] - o[C]) / l;
      }
      let [[d, u, h], [p, g, m], [_, v, w]] = c,
        b = d * (g * w - m * v) - u * (p * w - m * _) + h * (p * v - g * _);
      if (Math.abs(b) < 1e-12) break;
      let O = [
          [g * w - m * v, h * v - u * w, u * m - h * g],
          [m * _ - p * w, d * w - h * _, h * p - d * m],
          [p * v - g * _, u * _ - d * v, d * g - u * p],
        ],
        A = 0;
      for (let k = 0; k < 3; k++) {
        let M = -(O[k][0] * a[0] + O[k][1] * a[1] + O[k][2] * a[2]) / b,
          C = nn(r[k] + M);
        ((A += Math.abs(C - r[k])), (r[k] = C));
      }
      if (A < 1e-9) break;
    }
    return (
      no(r[0], r[1], r[2], i, o),
      (o[0] - e) * (o[0] - e) + (o[1] - t) * (o[1] - t) + (o[2] - n) * (o[2] - n)
    );
  }
  function $b(e, t, n, i) {
    let r = Math.max(e, t, n) / 255,
      o = Math.pow(nn((1 - r - 0.2) / 0.8), 1.3),
      s = [0, 0, 0],
      a = 1 / 0,
      c = 1 / 0,
      l = f => {
        ((s[0] = nn(1 - e / 255 - f)), (s[1] = nn(1 - t / 255 - f)), (s[2] = nn(1 - n / 255 - f)));
        let d = Gb(e, t, n, f, s),
          u = Math.max(d, 0.1) + Math.abs(f - o) * 0.01;
        u < a && ((a = u), (c = d), (i[0] = s[0]), (i[1] = s[1]), (i[2] = s[2]), (i[3] = f));
      };
    if ((l(o), c > 0.1)) for (let f = 0; f <= 10; f++) l(f / 10);
    if (c > 0.1) {
      let f = i[3];
      for (let d = -5; d <= 5; d++) l(nn(f + d / 100));
    }
  }
  var io = 33,
    ma;
  function Hb() {
    if (!ma) {
      let e = io,
        t = new Float32Array(e * e * e * 4),
        n = [0, 0, 0, 0];
      for (let i = 0, r = 0; i < e; i++)
        for (let o = 0; o < e; o++)
          for (let s = 0; s < e; s++, r += 4)
            ($b((i * 255) / (e - 1), (o * 255) / (e - 1), (s * 255) / (e - 1), n),
              (t[r] = n[0]),
              (t[r + 1] = n[1]),
              (t[r + 2] = n[2]),
              (t[r + 3] = n[3]));
      ma = t;
    }
    return ma;
  }
  function Xb(e, t, n, i) {
    let r = Hb(),
      o = io - 1,
      s = nn(e) * o,
      a = nn(t) * o,
      c = nn(n) * o,
      l = Math.min(o - 1, Math.floor(s)),
      f = Math.min(o - 1, Math.floor(a)),
      d = Math.min(o - 1, Math.floor(c)),
      u = s - l,
      h = a - f,
      p = c - d;
    i[0] = i[1] = i[2] = i[3] = 0;
    for (let g = 0; g < 8; g++) {
      let m = g >> 2,
        _ = (g >> 1) & 1,
        v = g & 1,
        w = (m ? u : 1 - u) * (_ ? h : 1 - h) * (v ? p : 1 - p),
        b = (((l + m) * io + f + _) * io + d + v) * 4;
      ((i[0] += w * r[b]), (i[1] += w * r[b + 1]), (i[2] += w * r[b + 2]), (i[3] += w * r[b + 3]));
    }
  }
  function Wb({ data: e }) {
    let t = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255;
    for (let n = 0, i = e.length | 0; n < i; n = (n + 4) | 0)
      ((e[n + 0] = 0), (e[n + 1] = 0), (e[n + 2] = 0), (e[n + 3] = t));
  }
  function Zb(e) {
    let t = (0, ne.createCanvas)(e.width, e.height),
      n;
    if (e.data instanceof Uint8ClampedArray) n = e;
    else {
      n = (0, ne.createImageData)(e.width, e.height);
      let i = e.data,
        r = n.data;
      if (i instanceof Float32Array)
        for (let o = 0, s = i.length; o < s; o += 4)
          ((r[o + 0] = Math.round(Math.pow(i[o + 0], 1 / 2.2) * 255)),
            (r[o + 1] = Math.round(Math.pow(i[o + 1], 1 / 2.2) * 255)),
            (r[o + 2] = Math.round(Math.pow(i[o + 2], 1 / 2.2) * 255)),
            (r[o + 3] = Math.round(i[o + 3] * 255)));
      else {
        let o = i instanceof Uint16Array ? 8 : 0;
        for (let s = 0, a = i.length; s < a; s++) r[s] = i[s] >>> o;
      }
    }
    return (t.getContext('2d').putImageData(n, 0, 0), t);
  }
  function Kb(e, t, n, i) {
    if (!(e instanceof Uint8Array || e instanceof Uint8ClampedArray))
      throw new Error('Invalid bit depth');
    for (let r = 0, o = 0, s = 0; r < i; r++)
      for (let a = 0; a < n;) {
        let c = e[s++];
        for (let l = 0; l < 8 && a < n; l++, a++, o += 4) {
          let f = c & 128 ? 0 : 255;
          ((c = c << 1), (t[o + 0] = f), (t[o + 1] = f), (t[o + 2] = f), (t[o + 3] = 255));
        }
      }
  }
  function qb(e, t, n, i) {
    if (!n || !i) return;
    let r = new Uint8Array(n * i);
    for (let o = 0; o < r.length; o++) r[o] = e.data[o * 4 + t];
    return r;
  }
  function Yb(e, { data: t, width: n, height: i }, r, o) {
    if (!n || !i) return e.subarray(0, 0);
    let s = (4 * n) | 0,
      a = 0,
      c = (r.length * (o ? 4 : 2) * i) | 0;
    for (let l of r)
      for (let f = 0, d = l | 0; f < i; f++) {
        let u = (f * s) | 0,
          h = (u + s) | 0,
          p = (h + l - 4) | 0,
          g = (p - 4) | 0,
          m = c;
        for (d = (u + l) | 0; d < h; d = (d + 4) | 0)
          if (d < g) {
            let v = t[d];
            d = (d + 4) | 0;
            let w = t[d];
            d = (d + 4) | 0;
            let b = t[d];
            if (v === w && v === b) {
              let O = 3;
              for (; O < 128 && d < p && t[(d + 4) | 0] === v;)
                ((O = (O + 1) | 0), (d = (d + 4) | 0));
              ((e[c++] = 1 - O), (e[c++] = v));
            } else {
              let O = c,
                A = !0,
                k = 1;
              for (e[c++] = 0, e[c++] = v; d < p && k < 128;)
                if (((d = (d + 4) | 0), (v = w), (w = b), (b = t[d]), v === w && v === b)) {
                  ((d = (d - 12) | 0), (A = !1));
                  break;
                } else (k++, (e[c++] = v));
              (A &&
                (k < 127
                  ? ((e[c++] = w), (e[c++] = b), (k += 2))
                  : k < 128
                    ? ((e[c++] = w), k++, (d = (d - 4) | 0))
                    : (d = (d - 8) | 0)),
                (e[O] = k - 1));
            }
          } else
            d === p
              ? ((e[c++] = 0), (e[c++] = t[d]))
              : ((e[c++] = 1), (e[c++] = t[d]), (d = (d + 4) | 0), (e[c++] = t[d]));
        if (c > e.length) throw new Error(`RLE buffer too small (${e.length})`);
        let _ = c - m;
        (o && ((e[a++] = (_ >> 24) & 255), (e[a++] = (_ >> 16) & 255)),
          (e[a++] = (_ >> 8) & 255),
          (e[a++] = _ & 255));
      }
    return e.subarray(0, c);
  }
  function wu(e) {
    if (e instanceof Uint8Array) return e;
    let t = new Uint8Array(e.byteLength),
      n = new DataView(t.buffer);
    if (e instanceof Uint16Array) for (let i = 0; i < e.length; i++) n.setUint16(i * 2, e[i], !1);
    else for (let i = 0; i < e.length; i++) n.setFloat32(i * 4, e[i], !1);
    return t;
  }
  function Jb(e, t, n, i) {
    let r = i ? 4 : 2,
      o = new Uint8Array(n * (r + t + Math.ceil(t / 128))),
      s = r * n;
    for (let a = 0; a < n; a++) {
      let c = s,
        l = a * t,
        f = l + t,
        d = l;
      for (; d < f;) {
        let h = 1;
        for (; d + h < f && h < 128 && e[d + h] === e[d];) h++;
        if (h > 1) ((o[s++] = 257 - h), (o[s++] = e[d]), (d += h));
        else {
          let p = s++,
            g = 0;
          for (; d < f && g < 128 && !(d + 2 < f && e[d] === e[d + 1] && e[d] === e[d + 2]);)
            ((o[s++] = e[d++]), g++);
          o[p] = g - 1;
        }
      }
      let u = s - c;
      for (let h = 0; h < r; h++) o[a * r + h] = (u >>> ((r - h - 1) * 8)) & 255;
    }
    return o.subarray(0, s);
  }
  function Qb(e, t, n) {
    let i;
    if (e instanceof Uint8Array) {
      i = new Uint8Array(t * n);
      for (let r = 0, o = 0; r < n; r++)
        for (let s = 0, a = 0; s < t; s++, o++) ((i[o] = e[o] - a), (a = e[o]));
    } else if (e instanceof Uint16Array) {
      i = new Uint8Array(t * n * 2);
      for (let r = 0, o = 0; r < n; r++)
        for (let s = 0, a = 0; s < t; s++, o++) {
          let c = (e[o] - a) & 65535;
          ((i[o * 2] = c >> 8), (i[o * 2 + 1] = c & 255), (a = e[o]));
        }
    } else {
      let r = t * 4,
        o = wu(e);
      i = new Uint8Array(r * n);
      for (let s = 0; s < n; s++) {
        let a = s * r;
        for (let c = 0; c < t; c++) for (let l = 0; l < 4; l++) i[a + l * t + c] = o[a + c * 4 + l];
        for (let c = r - 1; c > 0; c--) i[a + c] -= i[a + c - 1];
      }
    }
    return (0, yu.deflate)(i);
  }
  function e1({ data: e, width: t, height: n }, i) {
    let r = t * n,
      o = new Uint8Array(r),
      s = [],
      a = 0;
    for (let c of i) {
      for (let f = 0, d = c; f < r; f++, d += 4) o[f] = e[d];
      let l = (0, yu.deflate)(o);
      (s.push(l), (a += l.byteLength));
    }
    if (s.length > 0) {
      let c = new Uint8Array(a),
        l = 0;
      for (let f of s) (c.set(f, l), (l += f.byteLength));
      return c;
    } else return s[0];
  }
  function t1(e, t) {
    let n = (0, ne.createCanvas)(100, 100);
    try {
      let i = n.getContext('2d'),
        r = (0, Pb.decodeJpeg)(e, (o, s) => i.createImageData(o, s), t.totalMemoryLimit);
      ((n.width = r.width),
        (n.height = r.height),
        i.putImageData(r, 0, 0),
        t.totalMemoryLimit !== void 0 && (t.totalMemoryLimit -= r.width * r.height * 4));
    } catch (i) {
      t.log('JPEG decompression error', i.message);
    }
    return n;
  }
  var n1 = () => {
    throw new Error(
      'Canvas not initialized, use initializeCanvas method to set up createCanvas method'
    );
  };
  ne.createCanvas = n1;
  var ba,
    i1 = (e, t) => (
      ba || (ba = (0, ne.createCanvas)(1, 1)),
      ba.getContext('2d').createImageData(e, t)
    );
  ne.createImageData = i1;
  typeof document < 'u' &&
    (ne.createCanvas = (e, t) => {
      let n = document.createElement('canvas');
      return ((n.width = e), (n.height = t), n);
    });
  function r1(e, t) {
    ((ne.createCanvas = e), (ne.createImageData = t || ne.createImageData));
  }
});
var oo = be(ro => {
  'use strict';
  ro.byteLength = s1;
  ro.toByteArray = l1;
  ro.fromByteArray = u1;
  var Rt = [],
    dt = [],
    o1 = typeof Uint8Array < 'u' ? Uint8Array : Array,
    ya = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (Ln = 0, vu = ya.length; Ln < vu; ++Ln) ((Rt[Ln] = ya[Ln]), (dt[ya.charCodeAt(Ln)] = Ln));
  var Ln, vu;
  dt[45] = 62;
  dt[95] = 63;
  function xu(e) {
    var t = e.length;
    if (t % 4 > 0) throw new Error('Invalid string. Length must be a multiple of 4');
    var n = e.indexOf('=');
    n === -1 && (n = t);
    var i = n === t ? 0 : 4 - (n % 4);
    return [n, i];
  }
  function s1(e) {
    var t = xu(e),
      n = t[0],
      i = t[1];
    return ((n + i) * 3) / 4 - i;
  }
  function a1(e, t, n) {
    return ((t + n) * 3) / 4 - n;
  }
  function l1(e) {
    var t,
      n = xu(e),
      i = n[0],
      r = n[1],
      o = new o1(a1(e, i, r)),
      s = 0,
      a = r > 0 ? i - 4 : i,
      c;
    for (c = 0; c < a; c += 4)
      ((t =
        (dt[e.charCodeAt(c)] << 18) |
        (dt[e.charCodeAt(c + 1)] << 12) |
        (dt[e.charCodeAt(c + 2)] << 6) |
        dt[e.charCodeAt(c + 3)]),
        (o[s++] = (t >> 16) & 255),
        (o[s++] = (t >> 8) & 255),
        (o[s++] = t & 255));
    return (
      r === 2 &&
        ((t = (dt[e.charCodeAt(c)] << 2) | (dt[e.charCodeAt(c + 1)] >> 4)), (o[s++] = t & 255)),
      r === 1 &&
        ((t =
          (dt[e.charCodeAt(c)] << 10) |
          (dt[e.charCodeAt(c + 1)] << 4) |
          (dt[e.charCodeAt(c + 2)] >> 2)),
        (o[s++] = (t >> 8) & 255),
        (o[s++] = t & 255)),
      o
    );
  }
  function c1(e) {
    return Rt[(e >> 18) & 63] + Rt[(e >> 12) & 63] + Rt[(e >> 6) & 63] + Rt[e & 63];
  }
  function f1(e, t, n) {
    for (var i, r = [], o = t; o < n; o += 3)
      ((i = ((e[o] << 16) & 16711680) + ((e[o + 1] << 8) & 65280) + (e[o + 2] & 255)),
        r.push(c1(i)));
    return r.join('');
  }
  function u1(e) {
    for (var t, n = e.length, i = n % 3, r = [], o = 16383, s = 0, a = n - i; s < a; s += o)
      r.push(f1(e, s, s + o > a ? a : s + o));
    return (
      i === 1
        ? ((t = e[n - 1]), r.push(Rt[t >> 2] + Rt[(t << 4) & 63] + '=='))
        : i === 2 &&
          ((t = (e[n - 2] << 8) + e[n - 1]),
          r.push(Rt[t >> 10] + Rt[(t >> 4) & 63] + Rt[(t << 2) & 63] + '=')),
      r.join('')
    );
  }
});
var wa = be(ii => {
  'use strict';
  Object.defineProperty(ii, '__esModule', { value: !0 });
  ii.stringLengthInBytes = Su;
  ii.encodeStringTo = Iu;
  ii.encodeString = p1;
  ii.decodeString = g1;
  function d1(e) {
    return (e & 4294967168) === 0 ? 1 : (e & 4294965248) === 0 ? 2 : (e & 4294901760) === 0 ? 3 : 4;
  }
  function ku(e, t) {
    let n = e.charCodeAt(t);
    if (n < 55296 || n > 57343) return n;
    if (n <= 56319 && t + 1 < e.length) {
      let i = e.charCodeAt(t + 1);
      if (i >= 56320 && i <= 57343) return ((n & 1023) << 10) + (i & 1023) + 65536;
    }
    return 65533;
  }
  function Su(e) {
    let t = 0;
    for (let n = 0; n < e.length; n++) {
      let i = e.charCodeAt(n);
      i < 128 ? (t += 1) : i < 2048 ? (t += 2) : ku(e, n) > 65535 ? ((t += 4), n++) : (t += 3);
    }
    return t;
  }
  function h1(e, t, n) {
    let i = d1(n);
    switch (i) {
      case 1:
        e[t] = n;
        break;
      case 2:
        ((e[t] = ((n >> 6) & 31) | 192), (e[t + 1] = (n & 63) | 128));
        break;
      case 3:
        ((e[t] = ((n >> 12) & 15) | 224),
          (e[t + 1] = ((n >> 6) & 63) | 128),
          (e[t + 2] = (n & 63) | 128));
        break;
      default:
        ((e[t] = ((n >> 18) & 7) | 240),
          (e[t + 1] = ((n >> 12) & 63) | 128),
          (e[t + 2] = ((n >> 6) & 63) | 128),
          (e[t + 3] = (n & 63) | 128));
        break;
    }
    return i;
  }
  function Iu(e, t, n) {
    for (let i = 0; i < n.length; i++) {
      let r = n.charCodeAt(i);
      if (r < 128) e[t++] = r;
      else {
        let o = ku(n, i);
        (o > 65535 && i++, (t += h1(e, t, o)));
      }
    }
    return t;
  }
  function p1(e) {
    if (e.length > 1e3 && typeof TextEncoder < 'u') return new TextEncoder().encode(e);
    let t = new Uint8Array(Su(e));
    return (Iu(t, 0, e), t);
  }
  function g1(e) {
    let t = [];
    function n(c) {
      (c > 65535 &&
        ((c -= 65536),
        t.push(String.fromCharCode(((c >>> 10) & 1023) | 55296)),
        (c = 56320 | (c & 1023))),
        t.push(String.fromCharCode(c)));
    }
    let i = 0,
      r = 0,
      o = 0,
      s = 128,
      a = 191;
    for (let c = 0; c < e.length; c++) {
      let l = e[c];
      if (o === 0) {
        l <= 127
          ? n(l)
          : l >= 194 && l <= 223
            ? ((o = 1), (i = l & 31))
            : l >= 224 && l <= 239
              ? (l === 224 && (s = 160), l === 237 && (a = 159), (o = 2), (i = l & 15))
              : l >= 240 && l <= 244
                ? (l === 240 && (s = 144), l === 244 && (a = 143), (o = 3), (i = l & 7))
                : n(65533);
        continue;
      }
      if (l < s || l > a) {
        ((i = 0), (o = 0), (r = 0), (s = 128), (a = 191), n(65533), c--);
        continue;
      }
      ((s = 128),
        (a = 191),
        (i = (i << 6) | (l & 63)),
        r++,
        r === o && (n(i), (i = 0), (o = 0), (r = 0)));
    }
    return (o !== 0 && n(65533), t.join(''));
  }
});
var so = be(Ji => {
  'use strict';
  Object.defineProperty(Ji, '__esModule', { value: !0 });
  Ji.setProperty = Cu;
  Ji.parseEngineData = _1;
  Ji.serializeEngineData = y1;
  var ri = vt();
  function Mu(e) {
    return e === 32 || e === 10 || e === 13 || e === 9;
  }
  function Ou(e) {
    return (e >= 48 && e <= 57) || e === 46 || e === 45;
  }
  function Cu(e, t, n) {
    t === '__proto__'
      ? Object.defineProperty(e, t, { value: n, enumerable: !0, configurable: !0, writable: !0 })
      : (e[t] = n);
  }
  function _1(e, t) {
    let n = 0;
    function i() {
      for (; n < e.length && Mu(e[n]);) n++;
    }
    function r() {
      let g = e[n];
      return (n++, g === 92 && ((g = e[n]), n++), g);
    }
    function o() {
      let g = '';
      if (e[n] === 41) return (n++, g);
      if (e[n] !== 254 || e[n + 1] !== 255) {
        for (; n < e.length && e[n] !== 41;) g += String.fromCharCode(r());
        return ((0, ri.consumeMemory)(t, g.length * 2), n++, g);
      }
      for (n += 2; n < e.length && e[n] !== 41;) {
        let m = r(),
          _ = r(),
          v = (m << 8) | _;
        g += String.fromCharCode(v);
      }
      return ((0, ri.consumeMemory)(t, g.length * 2), n++, g);
    }
    let s = null,
      a = [];
    function c(g) {
      a.length ? (l(g), a.push(g)) : (a.push(g), (s = g));
    }
    function l(g) {
      if (!a.length) throw new Error('Invalid data');
      (0, ri.consumeMemory)(t, ri.NODE_COST);
      let m = a[a.length - 1];
      if (typeof m == 'string') {
        let _ = a[a.length - 2];
        (Cu(_, m, g), d());
      } else if (Array.isArray(m)) m.push(g);
      else throw new Error('Invalid data');
    }
    function f(g) {
      a.length || c({});
      let m = a[a.length - 1];
      if (typeof m == 'string' || Array.isArray(m)) l(g === 'nil' ? null : `/${g}`);
      else if (m && typeof m == 'object')
        ((0, ri.consumeMemory)(t, ri.NODE_COST + g.length * 2), a.push(g));
      else throw new Error('Invalid data');
    }
    function d() {
      if (!a.length) throw new Error('Invalid data');
      a.pop();
    }
    i();
    let u = e.length,
      h = 0,
      p = '';
    for (; u > 0 && e[u - 1] === 0;) u--;
    for (; n < u;) {
      let g = n,
        m = e[g];
      if (m === 60 && e[g + 1] === 60) ((n += 2), c({}));
      else if (m === 62 && e[g + 1] === 62) ((n += 2), d());
      else if (m === 47) {
        n += 1;
        let _ = n;
        for (; n < e.length && !Mu(e[n]);) n++;
        let v = '';
        for (let w = _; w < n; w++) v += String.fromCharCode(e[w]);
        f(v);
      } else if (m === 40) ((n += 1), l(o()));
      else if (m === 91) ((n += 1), c([]));
      else if (m === 93) ((n += 1), d());
      else if (m === 110 && e[g + 1] === 117 && e[g + 2] === 108 && e[g + 3] === 108)
        ((n += 4), l(null));
      else if (m === 116 && e[g + 1] === 114 && e[g + 2] === 117 && e[g + 3] === 101)
        ((n += 4), l(!0));
      else if (
        m === 102 &&
        e[g + 1] === 97 &&
        e[g + 2] === 108 &&
        e[g + 3] === 115 &&
        e[g + 4] === 101
      )
        ((n += 5), l(!1));
      else if (Ou(m)) {
        let _ = '';
        for (; n < e.length && Ou(e[n]);) ((_ += String.fromCharCode(e[n])), n++);
        l(parseFloat(_));
      } else ((n += 1), h || (p = `'${String.fromCharCode(m)}' (${m}) at ${n}`), h++);
      i();
    }
    return (h && t.log(`Invalid tokens in engine data (${h} in total, first: ${p})`), s);
  }
  var m1 = [
      'Axis',
      'XY',
      'Zone',
      'WordSpacing',
      'FirstLineIndent',
      'GlyphSpacing',
      'StartIndent',
      'EndIndent',
      'SpaceBefore',
      'SpaceAfter',
      'LetterSpacing',
      'Values',
      'GridSize',
      'GridLeading',
      'PointBase',
      'BoxBounds',
      'TransformPoint0',
      'TransformPoint1',
      'TransformPoint2',
      'FontSize',
      'Leading',
      'HorizontalScale',
      'VerticalScale',
      'BaselineShift',
      'Tsume',
      'OutlineWidth',
      'AutoLeading',
    ],
    b1 = ['RunLengthArray'];
  function y1(e, t = !1) {
    let n = new Uint8Array(1024),
      i = 0,
      r = 0;
    function o(m) {
      if (i >= n.length) {
        let _ = new Uint8Array(n.length * 2);
        (_.set(n), (n = _));
      }
      ((n[i] = m), i++);
    }
    function s(m) {
      for (let _ = 0; _ < m.length; _++) o(m.charCodeAt(_));
    }
    function a() {
      if (t) s(' ');
      else for (let m = 0; m < r; m++) s('	');
    }
    function c(m, _) {
      (a(),
        s(`/${m}`),
        g(_, m, !0),
        t ||
          s(`
`));
    }
    function l(m) {
      return Number.isFinite(m) ? m : 0;
    }
    function f(m) {
      return l(m).toString();
    }
    function d(m) {
      return l(m)
        .toFixed(5)
        .replace(/(\d)0+$/g, '$1')
        .replace(/^0+\.([1-9])/g, '.$1')
        .replace(/^-0+\.0(\d)/g, '-.0$1');
    }
    function u(m, _) {
      return ((m = l(m)), (_ && m1.indexOf(_) !== -1) || (m | 0) !== m ? d(m) : f(m));
    }
    function h(m) {
      let _ = Object.keys(m);
      return (
        _.indexOf('98') !== -1 && _.unshift(..._.splice(_.indexOf('98'), 1)),
        _.indexOf('99') !== -1 && _.unshift(..._.splice(_.indexOf('99'), 1)),
        _
      );
    }
    function p(m) {
      ((m === 40 || m === 41 || m === 92) && o(92), o(m));
    }
    function g(m, _, v = !1) {
      function w() {
        v ? s(' ') : a();
      }
      if (m == null) (w(), s(t ? '/nil' : 'null'));
      else if (typeof m == 'number') (w(), s(u(m, _)));
      else if (typeof m == 'boolean') (w(), s(m ? 'true' : 'false'));
      else if (typeof m == 'string')
        if ((w(), (_ === '99' || _ === '98') && m.charAt(0) === '/')) s(m);
        else {
          (s('('), o(254), o(255));
          for (let b = 0; b < m.length; b++) {
            let O = m.charCodeAt(b);
            (p((O >> 8) & 255), p(O & 255));
          }
          s(')');
        }
      else if (Array.isArray(m))
        if ((w(), m.every(b => typeof b == 'number'))) {
          s('[');
          let b = b1.indexOf(_) !== -1;
          for (let O of m) (s(' '), s(b ? u(O) : d(O)));
          s(' ]');
        } else {
          (s('['),
            t ||
              s(`
`));
          for (let b of m)
            (g(b, _),
              t ||
                s(`
`));
          (a(), s(']'));
        }
      else if (typeof m == 'object') {
        (v &&
          !t &&
          s(`
`),
          a(),
          s('<<'),
          t ||
            s(`
`),
          r++);
        for (let b of h(m)) m[b] !== void 0 && c(b, m[b]);
        (r--, a(), s('>>'));
      }
    }
    if (t) {
      if (typeof e == 'object') for (let m of h(e)) e[m] !== void 0 && c(m, e[m]);
    } else
      (s(`

`),
        g(e));
    return n.slice(0, i);
  }
});
var fo = be(D => {
  'use strict';
  var w1 =
    (D && D.__rest) ||
    function (e, t) {
      var n = {};
      for (var i in e)
        Object.prototype.hasOwnProperty.call(e, i) && t.indexOf(i) < 0 && (n[i] = e[i]);
      if (e != null && typeof Object.getOwnPropertySymbols == 'function')
        for (var r = 0, i = Object.getOwnPropertySymbols(e); r < i.length; r++)
          t.indexOf(i[r]) < 0 &&
            Object.prototype.propertyIsEnumerable.call(e, i[r]) &&
            (n[i[r]] = e[i[r]]);
      return n;
    };
  Object.defineProperty(D, '__esModule', { value: !0 });
  D.FlCl =
    D.ExtR =
    D.ExtT =
    D.DfsM =
    D.blurType =
    D.Lns =
    D.MztT =
    D.Chnl =
    D.Dstr =
    D.ZZTy =
    D.Wvtp =
    D.SphM =
    D.RplS =
    D.Cnvr =
    D.UndA =
    D.DspM =
    D.SmBQ =
    D.SmBM =
    D.BlrQ =
    D.BlrM =
    D.strokeStyleLineAlignment =
    D.strokeStyleLineJoinType =
    D.strokeStyleLineCapType =
    D.ESliceBGColorType =
    D.ESliceOrigin =
    D.ESliceVertAlign =
    D.ESliceHorzAlign =
    D.ESliceType =
    D.FrFl =
    D.FStl =
    D.ClrS =
    D.Clry =
    D.gradientInterpolationMethodType =
    D.stdTrackID =
    D.animInterpStyleEnum =
    D.GrdT =
    D.IGSr =
    D.BETE =
    D.BESs =
    D.bvlT =
    D.BESl =
    D.BlnM =
    D.warpStyle =
    D.Annt =
    D.Ornt =
    D.textGridding =
    D.outputSettingsRoot =
    D.layerStateRoot =
    D.cameraRawFilterKeyTypes =
    D.cameraRawFilterClassID =
      void 0;
  D.patternColorHandling =
    D.presetKindType =
    D.prjM =
    D.FlMd =
    D.IntC =
    D.IntE =
    D.Drct =
    D.WndM =
    D.CntE =
      void 0;
  D.readAsciiStringOrClassId = zt;
  D.writeAsciiStringOrClassId = ht;
  D.readDescriptorStructure = Ia;
  D.writeDescriptorStructure = Ma;
  D.pathSelectionStateToReference = F1;
  D.writeClassStructure = oi;
  D.readVersionAndDescriptor = E1;
  D.writeVersionAndDescriptor = L1;
  D.horzVrtcToXY = ao;
  D.xyToHorzVrtc = lo;
  D.descBoundsToBounds = P1;
  D.boundsToDescBounds = U1;
  D.serializeEffects = Vu;
  D.parseEffects = Gu;
  D.parseTrackList = T1;
  D.serializeTrackList = R1;
  D.parseVectorContent = z1;
  D.serializeVectorContent = B1;
  D.parseColor = Un;
  D.serializeColor = Tn;
  D.parseAngle = si;
  D.parsePercent = Re;
  D.parsePercentOrAngle = Ju;
  D.parseUnits = Bt;
  D.parseUnitsOrNumber = Qu;
  D.parseUnitsToNumber = G1;
  D.unitsAngle = Rn;
  D.unitsPercent = kt;
  D.unitsPercentF = Nt;
  D.unitsValue = jt;
  D.frac = $1;
  var H = Tt(),
    v1 = so(),
    ie = vt(),
    ce = ai(),
    xa = new Map([
      ['#Ang', 'Angle'],
      ['#Rsl', 'Density'],
      ['#Rlt', 'Distance'],
      ['#Nne', 'None'],
      ['#Prc', 'Percent'],
      ['#Pxl', 'Pixels'],
      ['#Mlm', 'Millimeters'],
      ['#Pnt', 'Points'],
      ['RrPi', 'Picas'],
      ['RrIn', 'Inches'],
      ['RrCm', 'Centimeters'],
    ]),
    ka = new Map();
  xa.forEach((e, t) => ka.set(e, t));
  function U(e, t) {
    return { name: e, classID: t };
  }
  var ae = U('', 'null'),
    va = !1,
    Uu = {
      strokeStyleContent: U('', 'solidColorLayer'),
      printProofSetup: U(va ? '\u6821\u6837\u8BBE\u7F6E' : 'Proof Setup', 'proofSetup'),
      Grad: U(va ? '\u6E10\u53D8' : 'Gradient', 'Grdn'),
      Trnf: U(va ? '\u53D8\u6362' : 'Transform', 'Trnf'),
      patternFill: U('', 'patternFill'),
      ebbl: U('', 'ebbl'),
      SoFi: U('', 'SoFi'),
      GrFl: U('', 'GrFl'),
      sdwC: U('', 'RGBC'),
      hglC: U('', 'RGBC'),
      'Clr ': U('', 'RGBC'),
      tintColor: U('', 'RGBC'),
      Ofst: U('', 'Pnt '),
      ChFX: U('', 'ChFX'),
      MpgS: U('', 'ShpC'),
      DrSh: U('', 'DrSh'),
      IrSh: U('', 'IrSh'),
      OrGl: U('', 'OrGl'),
      IrGl: U('', 'IrGl'),
      TrnS: U('', 'ShpC'),
      Ptrn: U('', 'Ptrn'),
      FrFX: U('', 'FrFX'),
      phase: U('', 'Pnt '),
      frameStep: ae,
      duration: ae,
      workInTime: ae,
      workOutTime: ae,
      audioClipGroupList: ae,
      bounds: U('', 'Rctn'),
      customEnvelopeWarp: U('', 'customEnvelopeWarp'),
      warp: U('', 'warp'),
      'Sz  ': U('', 'Pnt '),
      origin: U('', 'Pnt '),
      autoExpandOffset: U('', 'Pnt '),
      keyOriginShapeBBox: U('', 'unitRect'),
      Vrsn: ae,
      psVersion: ae,
      docDefaultNewArtboardBackgroundColor: U('', 'RGBC'),
      artboardRect: U('', 'classFloatRect'),
      framedGroupRect: U('', 'classFloatRect'),
      keyOriginRRectRadii: U('', 'radii'),
      keyOriginBoxCorners: ae,
      rectangleCornerA: U('', 'Pnt '),
      rectangleCornerB: U('', 'Pnt '),
      rectangleCornerC: U('', 'Pnt '),
      rectangleCornerD: U('', 'Pnt '),
      keyOriginPolyPreviousTightBoxCorners: ae,
      keyOriginPolyTrueRectCorners: ae,
      keyOriginLineStart: U('', 'Pnt '),
      keyOriginLineEnd: U('', 'Pnt '),
      compInfo: ae,
      quiltWarp: U('', 'quiltWarp'),
      generatorSettings: ae,
      crema: ae,
      FrIn: ae,
      blendOptions: ae,
      FXRf: ae,
      Lefx: ae,
      time: ae,
      animKey: ae,
      timeScope: ae,
      inTime: ae,
      outTime: ae,
      sheetStyle: ae,
      translation: ae,
      Skew: ae,
      boundingBox: U('', 'boundingBox'),
      'Lnk ': U('', 'ExternalFileLink'),
      frameReader: U('', 'FrameReader'),
      effectParams: U('', 'motionTrackEffectParams'),
      Impr: U('None', 'none'),
      Anch: U('', 'Pnt '),
      'Fwd ': U('', 'Pnt '),
      'Bwd ': U('', 'Pnt '),
      FlrC: U('', 'Pnt '),
      meshBoundaryPath: U('', 'pathClass'),
      filterFX: U('', 'filterFXStyle'),
      Fltr: U('', 'rigidTransform'),
      FrgC: U('', 'RGBC'),
      BckC: U('', 'RGBC'),
      sdwM: U('Parameters', 'adaptCorrectTones'),
      hglM: U('Parameters', 'adaptCorrectTones'),
      customShape: U('', 'customShape'),
      origFXRefPoint: ae,
      FXRefPoint: ae,
      vectorMask: ae,
      layerSpecific: ae,
      LSpc: ae,
      textLayerSettings: U('', 'warp'),
      placedLayerSettings: ae,
      IMsk: ae,
      VMsk: ae,
      TxtC: ae,
      ClMg: U('', 'ClMg'),
      interpretation: U('', 'footageInterpretation'),
      bgColor: U('', 'NativeQuad'),
    },
    Tu = {
      'Crv ': U('', 'CrPt'),
      Clrs: U('', 'Clrt'),
      Trns: U('', 'TrnS'),
      keyDescriptorList: ae,
      keyRootDescriptorList: ae,
      solidFillMulti: U('', 'SoFi'),
      gradientFillMulti: U('', 'GrFl'),
      dropShadowMulti: U('', 'DrSh'),
      innerShadowMulti: U('', 'IrSh'),
      frameFXMulti: U('', 'FrFX'),
      FrIn: ae,
      FSts: ae,
      LaSt: ae,
      sheetTimelineOptions: ae,
      trackList: U('', 'animationTrack'),
      globalTrackList: U('', 'animationTrack'),
      keyList: ae,
      audioClipGroupList: ae,
      audioClipList: ae,
      countObjectList: U('', 'countObject'),
      countGroupList: U('', 'countGroup'),
      slices: U('', 'slice'),
      'Pts ': U('', 'Pthp'),
      SbpL: U('', 'SbpL'),
      pathComponents: U('', 'PaCm'),
      filterFXList: U('', 'filterFX'),
      puppetShapeList: U('', 'puppetShape'),
      channelDenoise: U('', 'channelDenoiseParams'),
      ShrP: U('', 'Pnt '),
      layerSettings: ae,
      list: ae,
      Adjs: U('', 'CrvA'),
      vertices: U('', 'Pnt '),
      warpedVertices: U('', 'Pnt '),
      quads: U('', 'quadIndices'),
    },
    Au = {
      TEXT: [
        'Txt ',
        'printerName',
        'Nm  ',
        'Idnt',
        'blackAndWhitePresetFileName',
        'LUT3DFileName',
        'exportOption',
        'scaleSettings',
        'BackgroundImagePath',
        'ImageSubfolderName',
        'SavedIteratedName',
        'presetFileName',
        'curvesPresetFileName',
        'mixerPresetFileName',
        'placed',
        'description',
        'reason',
        'artboardPresetName',
        'json',
        'clipID',
        'relPath',
        'fullPath',
        'mediaDescriptor',
        'Msge',
        'altTag',
        'url',
        'cellText',
        'preset',
        'KnNm',
        'FPth',
        'comment',
        'originalPath',
        'Bk  ',
        'pathUnicodeName',
      ],
      tdta: [
        'EngineData',
        'LUT3DFileData',
        'indexArray',
        'originalVertexArray',
        'deformedVertexArray',
        'LqMe',
        'bookKey',
      ],
      long: [
        'TextIndex',
        'RndS',
        'Mdpn',
        'Smth',
        'Lctn',
        'strokeStyleVersion',
        'LaID',
        'Vrsn',
        'Cnt ',
        'bookID',
        'cropRectBottom',
        'cropRectLeft',
        'cropRectRight',
        'cropRectTop',
        'Version',
        'BackgroundColorBlue',
        'BackgroundColorGreen',
        'BackgroundColorRed',
        'BackgroundColorState',
        'AttributeCase',
        'Encoding',
        'DuplicateFileNameBehavior',
        'ImageMapLocation',
        'ImageMapType',
        'Indent',
        'LineEndings',
        'SpacersEmptyCells',
        'SpacersHorizontal',
        'SpacersVertical',
        'StylesFormat',
        'TDWidthHeight',
        'TagCase',
        'ColorPolicy',
        'MetadataPolicy',
        'Brgh',
        'Cntr',
        'means',
        'vibrance',
        'Strt',
        'bwPresetKind',
        'comp',
        'compID',
        'originalCompID',
        'curvesPresetKind',
        'mixerPresetKind',
        'uOrder',
        'vOrder',
        'PgNm',
        'totalPages',
        'Crop',
        'numerator',
        'denominator',
        'frameCount',
        'Annt',
        'keyOriginType',
        'unitValueQuadVersion',
        'keyOriginIndex',
        'major',
        'minor',
        'fix',
        'docDefaultNewArtboardBackgroundType',
        'artboardBackgroundType',
        'numModifyingFX',
        'deformNumRows',
        'deformNumCols',
        'FrID',
        'FrDl',
        'FsID',
        'LCnt',
        'AFrm',
        'AFSt',
        'numBefore',
        'numAfter',
        'Spcn',
        'minOpacity',
        'maxOpacity',
        'BlnM',
        'sheetID',
        'gblA',
        'globalAltitude',
        'descVersion',
        'frameReaderType',
        'LyrI',
        'zoomOrigin',
        'fontSize',
        'Rds ',
        'sliceID',
        'topOutset',
        'leftOutset',
        'bottomOutset',
        'rightOutset',
        'filterID',
        'meshQuality',
        'meshExpansion',
        'meshRigidity',
        'VrsM',
        'VrsN',
        'NmbG',
        'WLMn',
        'WLMx',
        'AmMn',
        'AmMx',
        'SclH',
        'SclV',
        'Lvl ',
        'TlNm',
        'TlOf',
        'FlRs',
        'Thsh',
        'ShrS',
        'ShrE',
        'FlRs',
        'Vrnc',
        'Strg',
        'ExtS',
        'ExtD',
        'HrzS',
        'VrtS',
        'NmbR',
        'EdgF',
        'Ang1',
        'Ang2',
        'Ang3',
        'Ang4',
        'lastAppliedComp',
        'capturedInfo',
        'pixelSourceType',
        'framedGroupType',
        'keyOriginPolySides',
        'keyOriginLineArrConc',
        'noisePreSeed',
        'associatedLayer',
        'placedLayerCompID',
        'VAlign',
      ],
      enum: [
        'textGridding',
        'Ornt',
        'warpStyle',
        'warpRotate',
        'Inte',
        'Bltn',
        'ClrS',
        'BlrQ',
        'bvlT',
        'bvlS',
        'bvlD',
        'Md  ',
        'glwS',
        'GrdF',
        'GlwT',
        'RplS',
        'BlrM',
        'SmBM',
        'strokeStyleLineCapType',
        'strokeStyleLineJoinType',
        'strokeStyleLineAlignment',
        'strokeStyleBlendMode',
        'PntT',
        'Styl',
        'lookupType',
        'LUTFormat',
        'dataOrder',
        'tableOrder',
        'enableCompCore',
        'enableCompCoreGPU',
        'compCoreSupport',
        'compCoreGPUSupport',
        'Engn',
        'enableCompCoreThreads',
        'gs99',
        'FrDs',
        'trackID',
        'animInterpStyle',
        'horzAlign',
        'vertAlign',
        'bgColorType',
        'shapeOperation',
        'UndA',
        'Wvtp',
        'Drct',
        'WndM',
        'Edg ',
        'FlCl',
        'IntE',
        'IntC',
        'Cnvr',
        'Fl  ',
        'Dstr',
        'MztT',
        'Lns ',
        'ExtT',
        'DspM',
        'ExtR',
        'ZZTy',
        'SphM',
        'SmBQ',
        'placedLayerOCIOConversion',
        'gradientsInterpolationMethod',
        'pathSymmetryMode',
        'interpretAlpha',
        'knockout',
        'TxPT',
        'TxPR',
      ],
      bool: [
        'PstS',
        'printSixteenBit',
        'masterFXSwitch',
        'enab',
        'uglg',
        'antialiasGloss',
        'useShape',
        'useTexture',
        'uglg',
        'antialiasGloss',
        'useShape',
        'Vsbl',
        'useTexture',
        'Algn',
        'Rvrs',
        'Dthr',
        'Invr',
        'VctC',
        'ShTr',
        'layerConceals',
        'strokeEnabled',
        'fillEnabled',
        'strokeStyleScaleLock',
        'strokeStyleStrokeAdjust',
        'hardProof',
        'MpBl',
        'paperWhite',
        'useLegacy',
        'Auto',
        'Lab ',
        'useTint',
        'keyShapeInvalidated',
        'autoExpandEnabled',
        'autoNestEnabled',
        'autoPositionEnabled',
        'shrinkwrapOnSaveEnabled',
        'present',
        'showInDialog',
        'overprint',
        'sheetDisclosed',
        'lightsDisclosed',
        'meshesDisclosed',
        'materialsDisclosed',
        'hasMotion',
        'muted',
        'Effc',
        'selected',
        'autoScope',
        'fillCanvas',
        'cellTextIsHTML',
        'Smoo',
        'Clsp',
        'validAtPosition',
        'rigidType',
        'hasoptions',
        'filterMaskEnable',
        'filterMaskLinked',
        'filterMaskExtendWithWhite',
        'removeJPEGArtifact',
        'Mnch',
        'ExtF',
        'ExtM',
        'moreAccurate',
        'GpuY',
        'LIWy',
        'Cnty',
        'Lnkd',
        'showAlteredVideo',
        'lightingOn',
        'LockPPI',
        'keyOriginLineArrowSt',
        'keyOriginLineArrowEnd',
        'Expn',
        'substitutesUsed',
        'blendClipped',
        'blendInterior',
        'TxMP',
      ],
      doub: [
        'warpValue',
        'warpPerspective',
        'warpPerspectiveOther',
        'Intr',
        'Wdth',
        'Hght',
        'Gmm ',
        'strokeStyleMiterLimit',
        'strokeStyleResolution',
        'layerTime',
        'keyOriginResolution',
        'xx',
        'xy',
        'yx',
        'yy',
        'tx',
        'ty',
        'FrGA',
        'frameRate',
        'audioLevel',
        'rotation',
        'X   ',
        'Y   ',
        'redFloat',
        'greenFloat',
        'blueFloat',
        'imageResolution',
        'PuX0',
        'PuX1',
        'PuX2',
        'PuX3',
        'PuY0',
        'PuY1',
        'PuY2',
        'PuY3',
        'stylization',
        'cleanliness',
        'brushScale',
        'microBrush',
        'specularity',
        'PreferredResolution',
        'FrGL',
        'keyOriginLineWeight',
        'keyOriginLineArrWdth',
        'keyOriginLineArrLngth',
        'keyOriginPolyPixelHSF',
        'keyOriginPolyCornerRadius',
        'gradientAspectRatio',
      ],
      UntF: [
        'sdwO',
        'hglO',
        'lagl',
        'Lald',
        'srgR',
        'blur',
        'Sftn',
        'Opct',
        'Dstn',
        'Angl',
        'Ckmt',
        'Nose',
        'Inpr',
        'ShdN',
        'strokeStyleLineWidth',
        'strokeStyleLineDashOffset',
        'strokeStyleOpacity',
        'H   ',
        'Top ',
        'Left',
        'Btom',
        'Rght',
        'Rslt',
        'topRight',
        'topLeft',
        'bottomLeft',
        'bottomRight',
        'ClNs',
        'Shrp',
        'fillOpacity',
        'keyOriginPolyStarRatio',
      ],
      VlLs: [
        'Crv ',
        'Clrs',
        'Mnm ',
        'Mxm ',
        'Trns',
        'pathList',
        'keyRootDescriptorList',
        'strokeStyleLineDashSet',
        'FrLs',
        'slices',
        'LaSt',
        'Trnf',
        'nonAffineTransform',
        'keyDescriptorList',
        'guideIndeces',
        'gradientFillMulti',
        'solidFillMulti',
        'frameFXMulti',
        'innerShadowMulti',
        'dropShadowMulti',
        'FrIn',
        'FSts',
        'FsFr',
        'sheetTimelineOptions',
        'audioClipList',
        'trackList',
        'globalTrackList',
        'keyList',
        'audioClipList',
        'warpValues',
        'selectedPin',
        'Pts ',
        'SbpL',
        'pathComponents',
        'pinOffsets',
        'posFinalPins',
        'pinVertexIndices',
        'PinP',
        'PnRt',
        'PnOv',
        'PnDp',
        'filterFXList',
        'puppetShapeList',
        'ShrP',
        'channelDenoise',
        'Mtrx',
        'layerSettings',
        'list',
        'compList',
        'Adjs',
        'vertices',
        'warpedVertices',
        'quads',
        'indices',
        'Mpng',
        'textLayerSettingsWarpRect',
      ],
      ObAr: ['meshPoints', 'quiltSliceX', 'quiltSliceY'],
      'obj ': ['null', 'Chnl'],
      'Pth ': ['DspF'],
      alis: ['alis'],
    },
    x1 = [
      'Rd  ',
      'Grn ',
      'Bl  ',
      'Yllw',
      'Ylw ',
      'Cyn ',
      'Mgnt',
      'Blck',
      'Gry ',
      'Lmnc',
      'A   ',
      'B   ',
    ],
    k1 = ['Grsc', 'LbCl', 'GRYC', 'LABC'];
  D.cameraRawFilterClassID = 'Adobe Camera Raw Filter';
  D.cameraRawFilterKeyTypes = {
    CrVe: 'TEXT',
    PrVN: 'long',
    PrVe: 'long',
    WBal: 'enum',
    Ex12: 'doub',
    ShpR: 'doub',
    'Crv ': 'VlLs',
    CrvR: 'VlLs',
    CrvG: 'VlLs',
    CrvB: 'VlLs',
  };
  function Ru(e) {
    if (typeof e == 'boolean') return 'bool';
    if (typeof e == 'number' && !Number.isInteger(e)) return 'doub';
    if (Array.isArray(e)) return 'VlLs';
    if (e && typeof e == 'object') {
      if (typeof e._classID == 'string') return 'Objc';
      if (typeof e.classID == 'string') return 'type';
      if (typeof e.low == 'number' && typeof e.high == 'number') return 'comp';
      if (typeof e.units == 'string' && typeof e.value == 'number') return 'UntF';
    }
  }
  var zu = {
      'Mnm ': 'long',
      'Mxm ': 'long',
      HtmlFileNameComponents: 'long',
      SavingFileNameComponents: 'long',
      SliceFileNameComponents: 'long',
      Inpt: 'long',
      Otpt: 'long',
      FrLs: 'long',
      strokeStyleLineDashSet: 'UntF',
      Trnf: 'doub',
      nonAffineTransform: 'doub',
      keyDescriptorList: 'Objc',
      keyRootDescriptorList: 'Objc',
      pathList: 'Objc',
      gradientFillMulti: 'Objc',
      solidFillMulti: 'Objc',
      frameFXMulti: 'Objc',
      innerShadowMulti: 'Objc',
      dropShadowMulti: 'Objc',
      LaSt: 'Objc',
      FrIn: 'Objc',
      FSts: 'Objc',
      FsFr: 'long',
      blendOptions: 'Objc',
      sheetTimelineOptions: 'Objc',
      keyList: 'Objc',
      warpValues: 'doub',
      selectedPin: 'long',
      'Pts ': 'Objc',
      SbpL: 'Objc',
      pathComponents: 'Objc',
      pinOffsets: 'doub',
      posFinalPins: 'doub',
      pinVertexIndices: 'long',
      PinP: 'doub',
      PnRt: 'long',
      PnOv: 'bool',
      PnDp: 'doub',
      filterFXList: 'Objc',
      puppetShapeList: 'Objc',
      ShrP: 'Objc',
      channelDenoise: 'Objc',
      Mtrx: 'long',
      compList: 'long',
      textLayerSettingsWarpRect: 'doub',
      Chnl: 'enum',
      indices: 'long',
      Mpng: 'long',
    },
    co = {};
  for (let e of Object.keys(Au)) for (let t of Au[e]) co[t] = e;
  for (let e of Object.keys(Uu)) co[e] || (co[e] = 'Objc');
  for (let e of Object.keys(Tu)) zu[e] = 'Objc';
  var Sa = 'PixelSource.origin';
  D.layerStateRoot = 'layerState';
  function S1(e, t, n, i) {
    return e === 'presetKind'
      ? typeof t == 'string'
        ? 'enum'
        : 'long'
      : e === 'null' && n === 'slices'
        ? 'TEXT'
        : e === 'groupID'
          ? n === 'slices'
            ? 'long'
            : 'TEXT'
          : e === 'Sz  '
            ? 'Wdth' in t
              ? 'Objc'
              : 'units' in t
                ? 'UntF'
                : 'doub'
            : e === 'Type'
              ? typeof t == 'string'
                ? 'enum'
                : 'long'
              : e === 'AntA'
                ? typeof t == 'string'
                  ? 'enum'
                  : 'bool'
                : (e === 'Hrzn' || e === 'Vrtc') &&
                    (i.Type === 'keyType.Pstn' || i._classID === 'Ofst' || n === Sa)
                  ? 'long'
                  : e === 'Hrzn' ||
                      e === 'Vrtc' ||
                      e === 'Top ' ||
                      e === 'Left' ||
                      e === 'Btom' ||
                      e === 'Rght'
                    ? n === 'slices'
                      ? 'long'
                      : typeof t == 'number'
                        ? 'doub'
                        : 'UntF'
                    : e === 'Vrsn'
                      ? typeof t == 'number'
                        ? 'long'
                        : 'Objc'
                      : e === 'Rd  ' || e === 'Grn ' || e === 'Bl  '
                        ? n === 'artd'
                          ? 'long'
                          : 'doub'
                        : e === 'Trnf'
                          ? Array.isArray(t)
                            ? 'VlLs'
                            : 'Objc'
                          : e === 'alpha' && n === 'slices'
                            ? 'long'
                            : (e === 'Inpt' || e === 'Otpt') && i._classID === 'HsbP'
                              ? 'enum'
                              : (e === 'Inpt' || e === 'Otpt') && i._classID === 'LvlA'
                                ? 'VlLs'
                                : e === 'Intr' && typeof t == 'boolean'
                                  ? 'bool'
                                  : e === 'PgPs'
                                    ? 'enum'
                                    : e === 'LghD' && i._classID === 'oilPaint'
                                      ? 'long'
                                      : (0, H.ownValue)(co, e);
  }
  function zt(e) {
    let t = (0, ie.readInt32)(e);
    return (0, ie.readAsciiString)(e, t || 4);
  }
  function ht(e, t) {
    if (
      t.length === 4 &&
      t !== 'warp' &&
      t !== 'time' &&
      t !== 'hold' &&
      t !== 'list' &&
      t !== 'json'
    )
      ((0, ce.writeInt32)(e, 0), (0, ce.writeSignature)(e, t));
    else {
      (0, ce.writeInt32)(e, t.length);
      for (let n = 0; n < t.length; n++) (0, ce.writeUint8)(e, t.charCodeAt(n));
    }
  }
  function Ia(e, t, n = 0) {
    let i = Pn(e);
    (0, ie.consumeMemory)(e, ie.NODE_COST);
    let r = t ? { _name: i.name, _classID: i.classID } : {},
      o = (0, ie.readUint32)(e);
    for (let s = 0; s < o; s++) {
      let a = zt(e);
      (0, ie.consumeMemory)(e, a.length);
      let c = (0, ie.readSignature)(e),
        l = Bu(e, c, t, n + 1);
      (0, v1.setProperty)(r, a, l);
    }
    return r;
  }
  D.outputSettingsRoot = 'outputSettings';
  function Ma(e, t, n, i, r) {
    var o;
    (e.logMissingFeatures && !n && e.log('Missing classId for: ', t, n, i),
      (0, ce.writeUnicodeStringWithPadding)(e, t),
      r === D.outputSettingsRoot && n === 'null'
        ? ((0, ce.writeInt32)(e, 4), (0, ce.writeSignature)(e, n))
        : ht(e, n));
    let a = Object.keys(i).filter(c => c !== '_name' && c !== '_classID' && i[c] !== void 0);
    (0, ce.writeUint32)(e, a.length);
    for (let c of a) {
      let l = S1(c, i[c], r, i),
        f = r,
        d = (0, H.ownValue)(Uu, c);
      (n === D.cameraRawFilterClassID &&
        ((l =
          (o = (0, H.ownValue)(D.cameraRawFilterKeyTypes, c)) !== null && o !== void 0
            ? o
            : 'long'),
        (f = D.cameraRawFilterClassID)),
        c === 'bounds' && r === 'text'
          ? (d = U('', 'bounds'))
          : c === 'origin'
            ? ((l = r === 'slices' ? 'enum' : 'Objc'), n === 'PixelSource' && ((d = ae), (f = Sa)))
            : c === 'Ofst' && r === D.layerStateRoot && typeof i[c].Hrzn == 'number'
              ? ((d = ae), (f = Sa))
              : (c === 'Cyn ' || c === 'Mgnt' || c === 'Ylw ' || c === 'Blck') &&
                  i._classID === 'CMYC'
                ? (l = 'doub')
                : /^PN[a-z][a-z]$/.test(c)
                  ? (l = 'TEXT')
                  : /^PT[a-z][a-z]$/.test(c)
                    ? (l = 'long')
                    : /^PF[a-z][a-z]$/.test(c) ||
                        ((c === 'Rds ' || c === 'Thsh') &&
                          typeof i[c] == 'number' &&
                          i._classID === 'SmrB')
                      ? (l = 'doub')
                      : c === 'ClSz' || c === 'Rds ' || c === 'Amnt'
                        ? (l = typeof i[c] == 'number' ? 'long' : 'UntF')
                        : ((c === 'sdwM' || c === 'hglM') && typeof i[c] == 'string') ||
                            (c === 'blur' && typeof i[c] == 'string')
                          ? (l = 'enum')
                          : (c === 'Hght' && typeof i[c] == 'number' && i._classID === 'Embs') ||
                              (c === 'Angl' &&
                                typeof i[c] == 'number' &&
                                (i._classID === 'Embs' ||
                                  i._classID === 'smartSharpen' ||
                                  i._classID === 'Twrl' ||
                                  i._classID === 'MtnB'))
                            ? (l = 'long')
                            : c === 'Angl' && typeof i[c] == 'number'
                              ? (l = 'doub')
                              : c === 'bounds' && r === 'slices'
                                ? ((l = 'Objc'), (d = U('', 'Rct1')))
                                : c === 'Scl '
                                  ? typeof i[c] == 'object' && 'Hrzn' in i[c]
                                    ? ((l = 'Objc'), (d = ae))
                                    : typeof i[c] == 'number'
                                      ? (l = 'long')
                                      : (l = 'UntF')
                                  : c === 'audioClipGroupList' && a.length === 1
                                    ? (l = 'VlLs')
                                    : (c === 'Strt' || c === 'Brgh') && 'H   ' in i
                                      ? (l = 'doub')
                                      : c === 'Wdth' && typeof i[c] == 'object'
                                        ? (l = 'UntF')
                                        : c === 'Ofst' && typeof i[c] == 'number'
                                          ? (l = 'long')
                                          : c === 'Strt' && typeof i[c] == 'object'
                                            ? ((l = 'Objc'), (d = ae))
                                            : x1.indexOf(c) !== -1
                                              ? (l =
                                                  (n === 'RGBC' && r !== 'artd') ||
                                                  k1.indexOf(n) !== -1
                                                    ? 'doub'
                                                    : 'long')
                                              : c === 'profile'
                                                ? (l =
                                                    n === 'printOutput' || n === 'proofSetup'
                                                      ? 'TEXT'
                                                      : 'tdta')
                                                : c === 'alis' && typeof i[c] == 'string'
                                                  ? (l = /[^\x00-\xff]/.test(i[c])
                                                      ? 'TEXT'
                                                      : 'alis')
                                                  : c === 'strokeStyleContent'
                                                    ? i[c]['Clr ']
                                                      ? (d = U('', 'solidColorLayer'))
                                                      : i[c].Grad
                                                        ? (d = U('', 'gradientLayer'))
                                                        : i[c].Ptrn
                                                          ? (d = U('', 'patternLayer'))
                                                          : e.logMissingFeatures &&
                                                            e.log(
                                                              'Invalid strokeStyleContent value',
                                                              i[c]
                                                            )
                                                    : c === 'bounds' &&
                                                      r === 'quiltWarp' &&
                                                      (d = U('', 'classFloatRect')),
        d &&
          d.classID === 'RGBC' &&
          ('H   ' in i[c]
            ? (d = { classID: 'HSBC', name: '' })
            : 'Cyn ' in i[c]
              ? (d = { classID: 'CMYC', name: '' })
              : 'Lmnc' in i[c]
                ? (d = { classID: 'LbCl', name: '' })
                : 'Gry ' in i[c] && (d = { classID: 'Grsc', name: '' })),
        l || (l = Ru(i[c])),
        ht(e, c),
        (0, ce.writeSignature)(e, l || 'long'),
        ju(e, l || 'long', i[c], c, d, f),
        e.logMissingFeatures && !l && e.log(`Missing descriptor field type for: '${c}' in`, i));
    }
  }
  var I1 = 1e3;
  function Bu(e, t, n, i) {
    if (i > I1) throw new Error('Descriptor is nested too deeply');
    switch (((0, ie.consumeMemory)(e, ie.NODE_COST), t)) {
      case 'obj ':
        return A1(e);
      case 'Objc':
      case 'GlbO':
        return Ia(e, n, i + 1);
      case 'VlLs': {
        let r = (0, ie.readInt32)(e),
          o = [];
        for (let s = 0; s < r; s++) {
          let a = (0, ie.readSignature)(e);
          o.push(Bu(e, a, n, i + 1));
        }
        return o;
      }
      case 'doub':
        return (0, ie.readFloat64)(e);
      case 'UntF': {
        let r = (0, ie.readSignature)(e),
          o = (0, ie.readFloat64)(e),
          s = xa.get(r);
        if (!s) throw new Error(`Invalid units: ${r}`);
        return { units: s, value: o };
      }
      case 'UnFl': {
        let r = (0, ie.readSignature)(e),
          o = (0, ie.readFloat32)(e),
          s = xa.get(r);
        if (!s) throw new Error(`Invalid units: ${r}`);
        return { units: s, value: o };
      }
      case 'TEXT': {
        let r = (0, ie.readUnicodeString)(e);
        return ((0, ie.consumeMemory)(e, r.length * 2), r);
      }
      case 'enum': {
        let r = zt(e),
          o = zt(e);
        return ((0, ie.consumeMemory)(e, r.length + o.length), `${r}.${o}`);
      }
      case 'long':
        return (0, ie.readInt32)(e);
      case 'comp': {
        let r = (0, ie.readUint32)(e);
        return { low: (0, ie.readUint32)(e), high: r };
      }
      case 'bool':
        return !!(0, ie.readUint8)(e);
      case 'type':
      case 'GlbC':
        return Pn(e);
      case 'alis': {
        let r = (0, ie.readInt32)(e),
          o = (0, ie.readAsciiString)(e, r);
        return ((0, ie.consumeMemory)(e, o.length), o);
      }
      case 'tdta': {
        let r = (0, ie.readInt32)(e);
        if (r > e.view.byteLength - e.offset) throw new Error(`Invalid tdta length: ${r}`);
        return (0, ie.readBytes)(e, r);
      }
      case 'ObAr': {
        ((0, ie.readInt32)(e), (0, ie.readUnicodeString)(e), zt(e));
        let r = (0, ie.readInt32)(e),
          o = [];
        for (let s = 0; s < r; s++) {
          let a = zt(e);
          ((0, ie.readSignature)(e), (0, ie.readSignature)(e));
          let c = (0, ie.readInt32)(e);
          (0, ie.consumeMemory)(e, ie.NODE_COST + a.length + Math.max(0, c) * 8);
          let l = [];
          for (let f = 0; f < c; f++) l.push((0, ie.readFloat64)(e));
          o.push({ type: a, values: l });
        }
        return o;
      }
      case 'Pth ': {
        (0, ie.readInt32)(e);
        let r = (0, ie.readSignature)(e);
        (0, ie.readInt32LE)(e);
        let o = (0, ie.readInt32LE)(e),
          s = (0, ie.readUnicodeStringWithLengthLE)(e, o);
        return ((0, ie.consumeMemory)(e, s.length * 2), { sig: r, path: s });
      }
      default:
        throw new Error(`Invalid TySh descriptor OSType: ${t} at ${e.offset.toString(16)}`);
    }
  }
  var M1 = { meshPoints: 'rationalPoint', quiltSliceX: 'UntF', quiltSliceY: 'UntF' };
  function ju(e, t, n, i, r, o) {
    var s;
    switch (t) {
      case 'obj ':
        D1(e, i, n);
        break;
      case 'Objc':
      case 'GlbO': {
        if (typeof n != 'object')
          throw new Error(`Invalid struct value: ${JSON.stringify(n)}, key: ${i}`);
        if (!r && !n._classID)
          throw new Error(`Missing ext type for: '${i}' (${JSON.stringify(n)})`);
        let a = n._name || r?.name || '',
          c = n._classID || r.classID;
        Ma(e, a, c, n, o);
        break;
      }
      case 'VlLs':
        if (!Array.isArray(n))
          throw new Error(`Invalid list value: ${JSON.stringify(n)}, key: ${i}`);
        (0, ce.writeInt32)(e, n.length);
        for (let a = 0; a < n.length; a++) {
          let c =
            o === D.cameraRawFilterClassID
              ? 'long'
              : (s = (0, H.ownValue)(zu, i)) !== null && s !== void 0
                ? s
                : Ru(n[a]);
          ((0, ce.writeSignature)(e, c || 'long'),
            ju(e, c || 'long', n[a], `${i}[]`, (0, H.ownValue)(Tu, i), o),
            e.logMissingFeatures && !c && e.log(`Missing descriptor array type for: '${i}' in`, n));
        }
        break;
      case 'doub':
        if (typeof n != 'number')
          throw new Error(`Invalid number value: ${JSON.stringify(n)}, key: ${i}`);
        (0, ce.writeFloat64)(e, n);
        break;
      case 'UntF': {
        let a = ka.get(n.units);
        if (!a) throw new Error(`Invalid units: ${n.units} in ${i}`);
        ((0, ce.writeSignature)(e, a), (0, ce.writeFloat64)(e, n.value));
        break;
      }
      case 'UnFl': {
        let a = ka.get(n.units);
        if (!a) throw new Error(`Invalid units: ${n.units} in ${i}`);
        ((0, ce.writeSignature)(e, a), (0, ce.writeFloat32)(e, n.value));
        break;
      }
      case 'TEXT':
        (0, ce.writeUnicodeStringWithPadding)(e, n);
        break;
      case 'enum': {
        if (typeof n != 'string')
          throw new Error(`Invalid enum value: ${JSON.stringify(n)}, key: ${i}`);
        let [a, c] = n.split('.');
        (ht(e, a), ht(e, c));
        break;
      }
      case 'long':
        if (typeof n != 'number')
          throw new Error(`Invalid integer value: ${JSON.stringify(n)}, key: ${i}`);
        (0, ce.writeInt32)(e, Math.round(n));
        break;
      case 'comp':
        if (!n || typeof n != 'object')
          throw new Error(`Invalid large integer value: ${JSON.stringify(n)}, key: ${i}`);
        ((0, ce.writeUint32)(e, n.high >>> 0), (0, ce.writeUint32)(e, n.low >>> 0));
        break;
      case 'bool':
        if (typeof n != 'boolean')
          throw new Error(`Invalid boolean value: ${JSON.stringify(n)}, key: ${i}`);
        (0, ce.writeUint8)(e, n ? 1 : 0);
        break;
      case 'type':
      case 'GlbC':
        if (!n || typeof n != 'object')
          throw new Error(`Invalid class value: ${JSON.stringify(n)}, key: ${i}`);
        ((0, ce.writeUnicodeStringWithPadding)(e, n.name || ''), ht(e, n.classID));
        break;
      case 'alis': {
        if (typeof n != 'string')
          throw new Error(`Invalid alias value: ${JSON.stringify(n)}, key: ${i}`);
        (0, ce.writeInt32)(e, n.length);
        for (let a = 0; a < n.length; a++) (0, ce.writeUint8)(e, n.charCodeAt(a) & 255);
        break;
      }
      case 'tdta':
        ((0, ce.writeInt32)(e, n.byteLength), (0, ce.writeBytes)(e, n));
        break;
      case 'ObAr': {
        ((0, ce.writeInt32)(e, 16), (0, ce.writeUnicodeStringWithPadding)(e, ''));
        let a = (0, H.ownValue)(M1, i);
        if (!a) throw new Error(`Not implemented ObArType for: ${i}`);
        (ht(e, a), (0, ce.writeInt32)(e, n.length));
        for (let c = 0; c < n.length; c++) {
          (ht(e, n[c].type),
            (0, ce.writeSignature)(e, 'UnFl'),
            (0, ce.writeSignature)(e, '#Pxl'),
            (0, ce.writeInt32)(e, n[c].values.length));
          for (let l = 0; l < n[c].values.length; l++) (0, ce.writeFloat64)(e, n[c].values[l]);
        }
        break;
      }
      case 'Pth ': {
        let a = n.path + '\0',
          c = 12 + a.length * 2;
        ((0, ce.writeInt32)(e, c),
          (0, ce.writeSignature)(e, n.sig),
          (0, ce.writeInt32LE)(e, c),
          (0, ce.writeInt32LE)(e, a.length),
          (0, ce.writeUnicodeStringWithoutLengthLE)(e, a));
        break;
      }
      default:
        throw new Error(`Not implemented descriptor OSType: ${t}`);
    }
  }
  var O1 = ['prop', 'Clss', 'Enmr', 'rele', 'Idnt', 'indx', 'name'];
  function C1(e) {
    return !!e && typeof e == 'object' && O1.indexOf(e.type) !== -1;
  }
  function A1(e) {
    let t = (0, ie.readInt32)(e),
      n = [];
    for (let i = 0; i < t; i++) {
      let r = (0, ie.readSignature)(e);
      switch (((0, ie.consumeMemory)(e, ie.NODE_COST), r)) {
        case 'prop': {
          Pn(e);
          let o = zt(e);
          ((0, ie.consumeMemory)(e, o.length), n.push(o));
          break;
        }
        case 'Clss':
          n.push(Pn(e));
          break;
        case 'Enmr': {
          Pn(e);
          let o = zt(e),
            s = zt(e);
          ((0, ie.consumeMemory)(e, o.length + s.length), n.push(`${o}.${s}`));
          break;
        }
        case 'rele':
          (Pn(e), n.push((0, ie.readUint32)(e)));
          break;
        case 'Idnt':
        case 'indx':
          n.push((0, ie.readInt32)(e));
          break;
        case 'name': {
          Pn(e);
          let o = (0, ie.readUnicodeString)(e);
          ((0, ie.consumeMemory)(e, o.length * 2), n.push(o));
          break;
        }
        default:
          throw new Error(`Invalid descriptor reference type: ${r}`);
      }
    }
    return n;
  }
  function Nu(e) {
    if (typeof e == 'string') {
      let t = /^([a-z ]{4}|[a-z]{5,})\.([a-z ]+)$/i.exec(e);
      return t
        ? { type: 'Enmr', _name: '', _classID: t[1], typeID: t[1], enumValue: t[2] }
        : { type: 'name', _name: '', _classID: 'Lyr ', value: e };
    } else {
      if (typeof e == 'number') return { type: 'Idnt', value: e };
      if (e && typeof e == 'object' && typeof e.classID == 'string')
        return { type: 'Clss', _name: e.name || '', _classID: e.classID };
      throw new Error(`Invalid descriptor reference value: ${JSON.stringify(e)}`);
    }
  }
  function F1(e) {
    return e.map(t => {
      let n = Nu(t);
      return (n.type === 'Enmr' && (n._classID = 'Path'), n);
    });
  }
  function D1(e, t, n) {
    if (!Array.isArray(n))
      throw new Error(`Invalid reference value: ${JSON.stringify(n)}, key: ${t}`);
    (0, ce.writeInt32)(e, n.length);
    for (let i of n) {
      let r = C1(i) ? i : Nu(i);
      switch (((0, ce.writeSignature)(e, r.type), r.type)) {
        case 'prop':
          (oi(e, r._name || '', r._classID), ht(e, r.keyID));
          break;
        case 'Clss':
          oi(e, r._name || '', r._classID);
          break;
        case 'Enmr':
          (oi(e, r._name || '', r._classID), ht(e, r.typeID), ht(e, r.enumValue));
          break;
        case 'rele':
          (oi(e, r._name || '', r._classID), (0, ce.writeUint32)(e, r.value));
          break;
        case 'Idnt':
        case 'indx':
          (0, ce.writeInt32)(e, r.value);
          break;
        case 'name':
          (oi(e, r._name || '', r._classID),
            (0, ce.writeUnicodeStringWithPadding)(e, `${r.value}`));
          break;
        default:
          throw new Error(`Invalid descriptor reference type: ${r.type}`);
      }
    }
    return n;
  }
  function Pn(e) {
    let t = (0, ie.readUnicodeString)(e),
      n = zt(e);
    return ((0, ie.consumeMemory)(e, t.length * 2 + n.length), { name: t, classID: n });
  }
  function oi(e, t, n) {
    ((0, ce.writeUnicodeStringWithPadding)(e, t), ht(e, n));
  }
  function E1(e, t = !1) {
    let n = (0, ie.readUint32)(e);
    if (n !== 16) throw new Error(`Invalid descriptor version: ${n}`);
    return (0, ie.readWithinSection)(e, () => Ia(e, t));
  }
  function L1(e, t, n, i, r = '') {
    ((0, ce.writeUint32)(e, 16), Ma(e, t, n, i, r));
  }
  function ao(e) {
    return { x: e.Hrzn, y: e.Vrtc };
  }
  function lo(e) {
    return { Hrzn: e.x, Vrtc: e.y };
  }
  function P1(e) {
    return { top: Bt(e['Top ']), left: Bt(e.Left), right: Bt(e.Rght), bottom: Bt(e.Btom) };
  }
  function U1(e) {
    return {
      Left: jt(e.left, 'bounds.left'),
      'Top ': jt(e.top, 'bounds.top'),
      Rght: jt(e.right, 'bounds.right'),
      Btom: jt(e.bottom, 'bounds.bottom'),
    };
  }
  function Fu(e) {
    let t = {
      enabled: !!e.enab,
      position: D.FStl.decode(e.Styl),
      fillType: D.FrFl.decode(e.PntT),
      blendMode: D.BlnM.decode(e['Md  ']),
      opacity: Re(e.Opct),
      size: Qu(e['Sz  ']),
    };
    return (
      e.present !== void 0 && (t.present = e.present),
      e.showInDialog !== void 0 && (t.showInDialog = e.showInDialog),
      e.overprint !== void 0 && (t.overprint = e.overprint),
      e['Clr '] && (t.color = Un(e['Clr '])),
      e.Grad && (t.gradient = Xu(e)),
      e.Ptrn && (t.pattern = Zu(e)),
      t
    );
  }
  function Du(e) {
    let t = {};
    return (
      (t.enab = !!e.enabled),
      e.present !== void 0 && (t.present = !!e.present),
      e.showInDialog !== void 0 && (t.showInDialog = !!e.showInDialog),
      (t.Styl = D.FStl.encode(e.position)),
      (t.PntT = D.FrFl.encode(e.fillType)),
      (t['Md  '] = D.BlnM.encode(e.blendMode)),
      (t.Opct = kt(e.opacity)),
      (t['Sz  '] = jt(e.size, 'size')),
      e.color && (t['Clr '] = Tn(e.color)),
      e.gradient && (t = Object.assign(Object.assign({}, t), Ku(e.gradient))),
      e.pattern && (t = Object.assign(Object.assign({}, t), qu(e.pattern))),
      e.overprint !== void 0 && (t.overprint = !!e.overprint),
      t
    );
  }
  function Vu(e, t, n) {
    var i, r, o;
    let s = n
        ? {
            'Scl ': Nt((i = e.scale) !== null && i !== void 0 ? i : 1),
            masterFXSwitch: !e.disabled,
          }
        : {
            masterFXSwitch: !e.disabled,
            'Scl ': Nt((r = e.scale) !== null && r !== void 0 ? r : 1),
          },
      a = ['dropShadow', 'innerShadow', 'solidFill', 'gradientOverlay', 'stroke'];
    for (let f of a) if (e[f] && !Array.isArray(e[f])) throw new Error(`${f} should be an array`);
    let c = f => !!f && f.length > 1 && n,
      l = f => !!f && f.length >= 1 && (!n || f.length === 1);
    if (
      (l(e.dropShadow) && (s.DrSh = it(e.dropShadow[0], 'dropShadow', t)),
      c(e.dropShadow) && (s.dropShadowMulti = e.dropShadow.map(f => it(f, 'dropShadow', t))),
      l(e.innerShadow) && (s.IrSh = it(e.innerShadow[0], 'innerShadow', t)),
      c(e.innerShadow) && (s.innerShadowMulti = e.innerShadow.map(f => it(f, 'innerShadow', t))),
      e.outerGlow && (s.OrGl = it(e.outerGlow, 'outerGlow', t)),
      c(e.solidFill) && (s.solidFillMulti = e.solidFill.map(f => it(f, 'solidFill', t))),
      c(e.gradientOverlay) &&
        (s.gradientFillMulti = e.gradientOverlay.map(f => it(f, 'gradientOverlay', t))),
      c(e.stroke) && (s.frameFXMulti = e.stroke.map(f => Du(f))),
      e.innerGlow && (s.IrGl = it(e.innerGlow, 'innerGlow', t)),
      e.bevel && (s.ebbl = it(e.bevel, 'bevel', t)),
      l(e.solidFill) && (s.SoFi = it(e.solidFill[0], 'solidFill', t)),
      e.patternOverlay && (s.patternFill = it(e.patternOverlay, 'patternOverlay', t)),
      l(e.gradientOverlay) && (s.GrFl = it(e.gradientOverlay[0], 'gradientOverlay', t)),
      e.satin && (s.ChFX = it(e.satin, 'satin', t)),
      l(e.stroke) && (s.FrFX = Du((o = e.stroke) === null || o === void 0 ? void 0 : o[0])),
      n)
    ) {
      s.numModifyingFX = 0;
      for (let f of Object.keys(e)) {
        let d = e[f];
        if (!(d == null || typeof d != 'object'))
          if (Array.isArray(d)) for (let u of d) u?.enabled && s.numModifyingFX++;
          else d.enabled && s.numModifyingFX++;
      }
    }
    return s;
  }
  function Gu(e, t) {
    let n = {},
      i = e,
      {
        _name: r,
        _classID: o,
        'Scl ': s,
        masterFXSwitch: a,
        DrSh: c,
        dropShadowMulti: l,
        IrSh: f,
        innerShadowMulti: d,
        OrGl: u,
        IrGl: h,
        ebbl: p,
        SoFi: g,
        solidFillMulti: m,
        patternFill: _,
        GrFl: v,
        gradientFillMulti: w,
        ChFX: b,
        FrFX: O,
        frameFXMulti: A,
        numModifyingFX: k,
      } = i,
      M = w1(i, [
        '_name',
        '_classID',
        'Scl ',
        'masterFXSwitch',
        'DrSh',
        'dropShadowMulti',
        'IrSh',
        'innerShadowMulti',
        'OrGl',
        'IrGl',
        'ebbl',
        'SoFi',
        'solidFillMulti',
        'patternFill',
        'GrFl',
        'gradientFillMulti',
        'ChFX',
        'FrFX',
        'frameFXMulti',
        'numModifyingFX',
      ]);
    return (
      a || (n.disabled = !0),
      s && (n.scale = Re(s)),
      c && (n.dropShadow = [nt(c, t)]),
      l && (n.dropShadow = l.map(C => nt(C, t))),
      f && (n.innerShadow = [nt(f, t)]),
      d && (n.innerShadow = d.map(C => nt(C, t))),
      u && (n.outerGlow = nt(u, t)),
      h && (n.innerGlow = nt(h, t)),
      p && (n.bevel = nt(p, t, 'bevel')),
      g && (n.solidFill = [nt(g, t)]),
      m && (n.solidFill = m.map(C => nt(C, t))),
      _ && (n.patternOverlay = nt(_, t)),
      v && (n.gradientOverlay = [nt(v, t)]),
      w && (n.gradientOverlay = w.map(C => nt(C, t))),
      b && (n.satin = nt(b, t)),
      O && (n.stroke = [Fu(O)]),
      A && (n.stroke = A.map(C => Fu(C))),
      t.logMissingFeatures && Object.keys(M).length && t.log('Unhandled effect keys:', M),
      n
    );
  }
  function Eu(e, t) {
    let n = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        {
          time: { denominator: o, numerator: s },
          selected: a,
          animKey: c,
        } = r,
        l = { numerator: s, denominator: o },
        f = D.animInterpStyleEnum.decode(r.animInterpStyle);
      switch (c.Type) {
        case 'keyType.Opct':
          n.push({ interpolation: f, time: l, selected: a, type: 'opacity', value: Re(c.Opct) });
          break;
        case 'keyType.Pstn':
          n.push({
            interpolation: f,
            time: l,
            selected: a,
            type: 'position',
            x: c.Hrzn,
            y: c.Vrtc,
          });
          break;
        case 'keyType.Trnf':
          n.push({
            interpolation: f,
            time: l,
            selected: a,
            type: 'transform',
            scale: ao(c['Scl ']),
            skew: ao(c.Skew),
            rotation: c.rotation,
            translation: ao(c.translation),
          });
          break;
        case 'keyType.sheetStyle': {
          let d = { interpolation: f, time: l, selected: a, type: 'style' };
          (c.sheetStyle.Lefx && (d.style = Gu(c.sheetStyle.Lefx, t)), n.push(d));
          break;
        }
        case 'keyType.globalLighting': {
          n.push({
            interpolation: f,
            time: l,
            selected: a,
            type: 'globalLighting',
            globalAngle: c.gblA,
            globalAltitude: c.globalAltitude,
          });
          break;
        }
        default:
          throw new Error('Unsupported keyType value');
      }
    }
    return n;
  }
  function Lu(e, t) {
    let n = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        { time: o, selected: s = !1, interpolation: a } = r,
        c = D.animInterpStyleEnum.encode(a),
        l;
      switch (r.type) {
        case 'opacity':
          l = { Type: 'keyType.Opct', Opct: kt(r.value) };
          break;
        case 'position':
          l = { Type: 'keyType.Pstn', Hrzn: r.x, Vrtc: r.y };
          break;
        case 'transform':
          l = {
            Type: 'keyType.Trnf',
            'Scl ': lo(r.scale),
            Skew: lo(r.skew),
            rotation: r.rotation,
            translation: lo(r.translation),
          };
          break;
        case 'style':
          ((l = { Type: 'keyType.sheetStyle', sheetStyle: { Vrsn: 1, blendOptions: {} } }),
            r.style && (l.sheetStyle = { Vrsn: 1, Lefx: Vu(r.style, t, !1), blendOptions: {} }));
          break;
        case 'globalLighting': {
          l = {
            Type: 'keyType.globalLighting',
            gblA: r.globalAngle,
            globalAltitude: r.globalAltitude,
          };
          break;
        }
        default:
          throw new Error('Unsupported keyType value');
      }
      n.push({ Vrsn: 1, animInterpStyle: c, time: o, animKey: l, selected: s });
    }
    return n;
  }
  function T1(e, t) {
    let n = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        o = { type: D.stdTrackID.decode(r.trackID), enabled: r.enab, keys: Eu(r.keyList, t) };
      (r.effectParams &&
        (o.effectParams = {
          fillCanvas: r.effectParams.fillCanvas,
          zoomOrigin: r.effectParams.zoomOrigin,
          keys: Eu(r.effectParams.keyList, t),
        }),
        n.push(o));
    }
    return n;
  }
  function R1(e, t) {
    let n = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i];
      n.push(
        Object.assign(
          Object.assign(
            {
              trackID: D.stdTrackID.encode(r.type),
              Vrsn: 1,
              enab: !!r.enabled,
              Effc: !!r.effectParams,
            },
            r.effectParams
              ? {
                  effectParams: {
                    keyList: Lu(r.effectParams.keys, t),
                    fillCanvas: r.effectParams.fillCanvas,
                    zoomOrigin: r.effectParams.zoomOrigin,
                  },
                }
              : {}
          ),
          { keyList: Lu(r.keys, t) }
        )
      );
    }
    return n;
  }
  function nt(e, t, n) {
    let i = {};
    for (let r of Object.keys(e)) {
      let o = e[r];
      switch (r) {
        case 'enab':
          i.enabled = !!o;
          break;
        case 'uglg':
          i.useGlobalLight = !!o;
          break;
        case 'AntA':
          i.antialiased = !!o;
          break;
        case 'Algn':
          i.align = !!o;
          break;
        case 'Dthr':
          i.dither = !!o;
          break;
        case 'Invr':
          i.invert = !!o;
          break;
        case 'Rvrs':
          i.reverse = !!o;
          break;
        case 'Clr ':
          i.color = Un(o);
          break;
        case 'hglC':
          i.highlightColor = Un(o);
          break;
        case 'sdwC':
          i.shadowColor = Un(o);
          break;
        case 'Styl':
          i.position = D.FStl.decode(o);
          break;
        case 'Md  ':
          i.blendMode = D.BlnM.decode(o);
          break;
        case 'hglM':
          i.highlightBlendMode = D.BlnM.decode(o);
          break;
        case 'sdwM':
          i.shadowBlendMode = D.BlnM.decode(o);
          break;
        case 'bvlS':
          i.style = D.BESl.decode(o);
          break;
        case 'bvlD':
          i.direction = D.BESs.decode(o);
          break;
        case 'bvlT':
          i.technique = D.bvlT.decode(o);
          break;
        case 'GlwT':
          i.technique = D.BETE.decode(o);
          break;
        case 'glwS':
          i.source = D.IGSr.decode(o);
          break;
        case 'Type':
          i.type = D.GrdT.decode(o);
          break;
        case 'gs99':
        case 'gradientsInterpolationMethod':
          i.interpolationMethod = D.gradientInterpolationMethodType.decode(o);
          break;
        case 'Opct':
          i.opacity = Re(o);
          break;
        case 'hglO':
          i.highlightOpacity = Re(o);
          break;
        case 'sdwO':
          i.shadowOpacity = Re(o);
          break;
        case 'lagl':
          i.angle = si(o);
          break;
        case 'Angl':
          i.angle = si(o);
          break;
        case 'Lald':
          i.altitude = si(o);
          break;
        case 'Sftn':
          i.soften = Bt(o);
          break;
        case 'srgR':
          i.strength = Re(o);
          break;
        case 'blur':
          i.size = Bt(o);
          break;
        case 'Nose':
          i.noise = Re(o);
          break;
        case 'Inpr':
          i.range = Re(o);
          break;
        case 'Ckmt':
          i.choke = Bt(o);
          break;
        case 'ShdN':
          i.jitter = Re(o);
          break;
        case 'Dstn':
          i.distance = Bt(o);
          break;
        case 'Scl ':
          i.scale = Re(o);
          break;
        case 'Ptrn':
          i.pattern = { name: o['Nm  '], id: o.Idnt };
          break;
        case 'phase':
          i.phase = Wu(o);
          break;
        case 'Ofst':
          i.offset = { x: Re(o.Hrzn), y: Re(o.Vrtc) };
          break;
        case 'MpgS':
        case 'TrnS': {
          let s = {
            name: o['Nm  '],
            curve: o['Crv '].map(a =>
              a.Cnty !== void 0
                ? { x: a.Hrzn, y: a.Vrtc, curved: a.Cnty }
                : { x: a.Hrzn, y: a.Vrtc }
            ),
          };
          n === 'bevel' && r === 'MpgS' ? (i.shapeContour = s) : (i.contour = s);
          break;
        }
        case 'Grad':
          i.gradient = $u(o);
          break;
        case 'useTexture':
        case 'useShape':
        case 'layerConceals':
        case 'present':
        case 'showInDialog':
        case 'antialiasGloss':
          i[r] = o;
          break;
        case '_name':
        case '_classID':
          break;
        default:
          t.logMissingFeatures && t.log(`Invalid effect key: '${r}', value:`, o);
      }
    }
    return i;
  }
  function it(e, t, n) {
    let i = { enab: !1 };
    t === 'dropShadow' && (i.TrnS = { 'Nm  ': '', 'Crv ': [] });
    for (let r of Object.keys(e)) {
      let o = r,
        s = e[o];
      switch (o) {
        case 'enabled':
          i.enab = !!s;
          break;
        case 'useGlobalLight':
          i.uglg = !!s;
          break;
        case 'antialiased':
          i.AntA = !!s;
          break;
        case 'align':
          i.Algn = !!s;
          break;
        case 'dither':
          i.Dthr = !!s;
          break;
        case 'invert':
          i.Invr = !!s;
          break;
        case 'reverse':
          i.Rvrs = !!s;
          break;
        case 'color':
          i['Clr '] = Tn(s);
          break;
        case 'highlightColor':
          i.hglC = Tn(s);
          break;
        case 'shadowColor':
          i.sdwC = Tn(s);
          break;
        case 'position':
          i.Styl = D.FStl.encode(s);
          break;
        case 'blendMode':
          i['Md  '] = D.BlnM.encode(s);
          break;
        case 'highlightBlendMode':
          i.hglM = D.BlnM.encode(s);
          break;
        case 'shadowBlendMode':
          i.sdwM = D.BlnM.encode(s);
          break;
        case 'style':
          i.bvlS = D.BESl.encode(s);
          break;
        case 'direction':
          i.bvlD = D.BESs.encode(s);
          break;
        case 'technique':
          t === 'bevel' ? (i.bvlT = D.bvlT.encode(s)) : (i.GlwT = D.BETE.encode(s));
          break;
        case 'source':
          i.glwS = D.IGSr.encode(s);
          break;
        case 'type':
          i.Type = D.GrdT.encode(s);
          break;
        case 'interpolationMethod':
          i[t === 'outerGlow' || t === 'innerGlow' ? 'gradientsInterpolationMethod' : 'gs99'] =
            D.gradientInterpolationMethodType.encode(s);
          break;
        case 'opacity':
          i.Opct = kt(s);
          break;
        case 'highlightOpacity':
          i.hglO = kt(s);
          break;
        case 'shadowOpacity':
          i.sdwO = kt(s);
          break;
        case 'angle':
          t === 'gradientOverlay' || t === 'patternOverlay' ? (i.Angl = Rn(s)) : (i.lagl = Rn(s));
          break;
        case 'altitude':
          i.Lald = Rn(s);
          break;
        case 'soften':
          i.Sftn = jt(s, o);
          break;
        case 'strength':
          i.srgR = kt(s);
          break;
        case 'size':
          i.blur = jt(s, o);
          break;
        case 'noise':
          i.Nose = kt(s);
          break;
        case 'range':
          i.Inpr = kt(s);
          break;
        case 'choke':
          i.Ckmt = jt(s, o);
          break;
        case 'jitter':
          i.ShdN = kt(s);
          break;
        case 'distance':
          i.Dstn = jt(s, o);
          break;
        case 'scale':
          i['Scl '] = kt(s);
          break;
        case 'pattern':
          i.Ptrn = { 'Nm  ': s.name, Idnt: s.id };
          break;
        case 'phase':
          i.phase = { Hrzn: s.x, Vrtc: s.y };
          break;
        case 'offset':
          i.Ofst = { Hrzn: Nt(s.x), Vrtc: Nt(s.y) };
          break;
        case 'contour':
          i[t === 'satin' ? 'MpgS' : 'TrnS'] = Pu(s);
          break;
        case 'shapeContour':
          i.MpgS = Pu(s);
          break;
        case 'gradient':
          i.Grad = Hu(s);
          break;
        case 'useTexture':
        case 'useShape':
        case 'layerConceals':
        case 'present':
        case 'showInDialog':
        case 'antialiasGloss':
          i[o] = s;
          break;
        default:
          n.logMissingFeatures && n.log(`Invalid effect key: '${o}', value:`, s);
      }
    }
    return i;
  }
  function Pu(e) {
    return {
      'Nm  ': e.name,
      'Crv ': e.curve.map(t =>
        t.curved !== void 0 ? { Hrzn: t.x, Vrtc: t.y, Cnty: !!t.curved } : { Hrzn: t.x, Vrtc: t.y }
      ),
    };
  }
  function $u(e) {
    return e.GrdF === 'GrdF.CstS'
      ? {
          type: 'solid',
          name: e['Nm  '],
          smoothness: e.Intr / 4096,
          colorStops: e.Clrs.map(n => {
            let i = {
              color: n['Clr '] ? Un(n['Clr ']) : { r: 0, g: 0, b: 0 },
              location: n.Lctn / 4096,
              midpoint: n.Mdpn / 100,
            };
            if (n.Type)
              try {
                let r = D.Clry.decode(n.Type);
                r !== 'user' && (i.type = r);
              } catch {}
            return i;
          }),
          opacityStops: e.Trns.map(n => ({
            opacity: Re(n.Opct),
            location: n.Lctn / 4096,
            midpoint: n.Mdpn / 100,
          })),
        }
      : {
          type: 'noise',
          name: e['Nm  '],
          roughness: e.Smth / 4096,
          colorModel: D.ClrS.decode(e.ClrS),
          randomSeed: e.RndS,
          restrictColors: !!e.VctC,
          addTransparency: !!e.ShTr,
          min: e['Mnm '].map(t => t / 100),
          max: e['Mxm '].map(t => t / 100),
        };
  }
  function Hu(e) {
    var t, n;
    return e.type === 'solid'
      ? {
          'Nm  ': e.name || '',
          GrdF: 'GrdF.CstS',
          Intr: Math.round(((t = e.smoothness) !== null && t !== void 0 ? t : 1) * 4096),
          Clrs: e.colorStops.map(r => {
            var o, s;
            return {
              'Clr ': Tn(r.color),
              Type: D.Clry.encode((o = r.type) !== null && o !== void 0 ? o : 'user'),
              Lctn: Math.round(r.location * 4096),
              Mdpn: Math.round(((s = r.midpoint) !== null && s !== void 0 ? s : 0.5) * 100),
            };
          }),
          Trns: e.opacityStops.map(r => {
            var o;
            return {
              Opct: Nt(r.opacity),
              Lctn: Math.round(r.location * 4096),
              Mdpn: Math.round(((o = r.midpoint) !== null && o !== void 0 ? o : 0.5) * 100),
            };
          }),
        }
      : {
          GrdF: 'GrdF.ClNs',
          'Nm  ': e.name || '',
          ShTr: !!e.addTransparency,
          VctC: !!e.restrictColors,
          ClrS: D.ClrS.encode(e.colorModel),
          RndS: e.randomSeed || 0,
          Smth: Math.round(((n = e.roughness) !== null && n !== void 0 ? n : 1) * 4096),
          'Mnm ': (e.min || [0, 0, 0, 0]).map(i => Math.round(i * 100)),
          'Mxm ': (e.max || [1, 1, 1, 1]).map(i => Math.round(i * 100)),
        };
  }
  function Xu(e) {
    let t = $u(e.Grad);
    return (
      (t.style = D.GrdT.decode(e.Type)),
      e.Dthr !== void 0 && (t.dither = e.Dthr),
      e.gradientsInterpolationMethod !== void 0 &&
        (t.interpolationMethod = D.gradientInterpolationMethodType.decode(
          e.gradientsInterpolationMethod
        )),
      e.Rvrs !== void 0 && (t.reverse = e.Rvrs),
      e.Angl !== void 0 && (t.angle = si(e.Angl)),
      e['Scl '] !== void 0 && (t.scale = Re(e['Scl '])),
      e.Algn !== void 0 && (t.align = e.Algn),
      e.Ofst !== void 0 && (t.offset = { x: Re(e.Ofst.Hrzn), y: Re(e.Ofst.Vrtc) }),
      e.gradientAspectRatio !== void 0 && (t.aspectRatio = e.gradientAspectRatio),
      e.noisePreSeed !== void 0 && (t.noisePreSeed = e.noisePreSeed),
      t
    );
  }
  function Wu({ Hrzn: e, Vrtc: t }) {
    return { x: typeof e == 'number' ? e : e.value, y: typeof t == 'number' ? t : t.value };
  }
  function Zu(e) {
    let t = { name: e.Ptrn['Nm  '], id: e.Ptrn.Idnt };
    return (
      e.Algn !== void 0 && (t.align = e.Algn),
      e.Lnkd !== void 0 && (t.linked = e.Lnkd),
      e.phase !== void 0 && (t.phase = Wu(e.phase)),
      e['Scl '] !== void 0 && (t.scale = Re(e['Scl '])),
      e.Angl !== void 0 && (t.angle = si(e.Angl)),
      t
    );
  }
  function z1(e) {
    if ('Grad' in e) return Xu(e);
    if ('Ptrn' in e) return Object.assign({ type: 'pattern' }, Zu(e));
    if ('Clr ' in e) return { type: 'color', color: Un(e['Clr ']) };
    throw new Error('Invalid vector content');
  }
  function Ku(e) {
    let t = {};
    return (
      e.dither !== void 0 && (t.Dthr = e.dither),
      e.interpolationMethod !== void 0 &&
        (t.gradientsInterpolationMethod = D.gradientInterpolationMethodType.encode(
          e.interpolationMethod
        )),
      e.reverse !== void 0 && (t.Rvrs = e.reverse),
      e.aspectRatio !== void 0 && (t.gradientAspectRatio = e.aspectRatio),
      e.angle !== void 0 && (t.Angl = Rn(e.angle)),
      (t.Type = D.GrdT.encode(e.style)),
      e.align !== void 0 && (t.Algn = e.align),
      e.scale !== void 0 && (t['Scl '] = Nt(e.scale)),
      e.offset && (t.Ofst = { Hrzn: Nt(e.offset.x), Vrtc: Nt(e.offset.y) }),
      e.noisePreSeed !== void 0 && (t.noisePreSeed = e.noisePreSeed),
      (t.Grad = Hu(e)),
      t
    );
  }
  function qu(e) {
    let t = { Ptrn: { 'Nm  ': e.name || '', Idnt: e.id || '' } };
    return (
      e.align !== void 0 && (t.Algn = !!e.align),
      e.linked !== void 0 && (t.Lnkd = !!e.linked),
      e.phase !== void 0 && (t.phase = { Hrzn: e.phase.x, Vrtc: e.phase.y }),
      e.scale !== void 0 && (t['Scl '] = Nt(e.scale)),
      e.angle !== void 0 && (t.Angl = Rn(e.angle)),
      t
    );
  }
  function B1(e) {
    return e.type === 'color'
      ? { key: 'SoCo', descriptor: { 'Clr ': Tn(e.color) } }
      : e.type === 'pattern'
        ? { key: 'PtFl', descriptor: qu(e) }
        : { key: 'GdFl', descriptor: Ku(e) };
  }
  var j1 = {
    'H   ': [e => e / 360, e => e * 360],
    Strt: [e => e / 100, e => e * 100],
    Brgh: [e => e / 100, e => e * 100],
    'Cyn ': [e => (e * 255) / 100, e => (e * 100) / 255],
    Mgnt: [e => (e * 255) / 100, e => (e * 100) / 255],
    'Ylw ': [e => (e * 255) / 100, e => (e * 100) / 255],
    Blck: [e => (e * 255) / 100, e => (e * 100) / 255],
    'Gry ': [e => (e * 255) / 100, e => (e * 100) / 255],
    Lmnc: [e => e / 100, e => e * 100],
    'A   ': [H.normalizeLabAB, H.denormalizeLabAB],
    'B   ': [H.normalizeLabAB, H.denormalizeLabAB],
  };
  function xt(e, t) {
    let n = j1[e];
    if (!n) return t;
    let [i, r] = n,
      o = r(t);
    if (!isFinite(o)) return o;
    for (let s = 1; s < 17; s++) {
      let a = +o.toPrecision(s);
      if (i(a) === t) return a;
    }
    return o;
  }
  function Yu(e) {
    return e._classID === 'BkCl' || 'Bk  ' in e || 'bookID' in e;
  }
  function Un(e) {
    var t, n, i;
    let r = N1(e);
    if (Yu(e)) {
      let o = e,
        s = o.bookKey;
      r.book = {
        book: (t = o['Bk  ']) !== null && t !== void 0 ? t : '',
        name: (n = o['Nm  ']) !== null && n !== void 0 ? n : '',
        bookID: (i = o.bookID) !== null && i !== void 0 ? i : 0,
        bookKey: typeof s == 'string' ? s : s ? String.fromCharCode(...Array.from(s)) : '',
      };
    }
    return r;
  }
  function N1(e) {
    if ('H   ' in e) return { h: Ju(e['H   ']), s: e.Strt / 100, b: e.Brgh / 100 };
    if ('Rd  ' in e) return { r: e['Rd  '], g: e['Grn '], b: e['Bl  '] };
    if ('Cyn ' in e)
      return {
        c: (e['Cyn '] * 255) / 100,
        m: (e.Mgnt * 255) / 100,
        y: (e['Ylw '] * 255) / 100,
        k: (e.Blck * 255) / 100,
      };
    if ('Gry ' in e) return { k: (e['Gry '] * 255) / 100 };
    if ('Lmnc' in e)
      return {
        l: e.Lmnc / 100,
        a: (0, H.normalizeLabAB)(e['A   ']),
        b: (0, H.normalizeLabAB)(e['B   ']),
      };
    if ('redFloat' in e) return { fr: e.redFloat, fg: e.greenFloat, fb: e.blueFloat };
    if (Yu(e)) return { r: 0, g: 0, b: 0 };
    throw new Error('Unsupported color descriptor');
  }
  function Tn(e) {
    let t = V1(e);
    if (e?.book) {
      let { book: n, name: i, bookID: r, bookKey: o } = e.book,
        s = new Uint8Array(o.length);
      for (let a = 0; a < s.length; a++) s[a] = o.charCodeAt(a) & 255;
      Object.assign(t, { 'Bk  ': n, 'Nm  ': i, bookID: r, bookKey: s });
    }
    return t;
  }
  function V1(e) {
    if (e) {
      if ('r' in e)
        return {
          _name: '',
          _classID: 'RGBC',
          'Rd  ': e.r || 0,
          'Grn ': e.g || 0,
          'Bl  ': e.b || 0,
        };
      if ('fr' in e)
        return { _name: '', _classID: 'RGBC', redFloat: e.fr, greenFloat: e.fg, blueFloat: e.fb };
      if ('h' in e)
        return {
          _name: '',
          _classID: 'HSBC',
          'H   ': Rn(xt('H   ', e.h || 0)),
          Strt: xt('Strt', e.s || 0),
          Brgh: xt('Brgh', e.b || 0),
        };
      if ('c' in e)
        return {
          _name: '',
          _classID: 'CMYC',
          'Cyn ': xt('Cyn ', e.c || 0),
          Mgnt: xt('Mgnt', e.m || 0),
          'Ylw ': xt('Ylw ', e.y || 0),
          Blck: xt('Blck', e.k || 0),
        };
      if ('l' in e)
        return {
          _name: '',
          _classID: 'LbCl',
          Lmnc: xt('Lmnc', e.l || 0),
          'A   ': xt('A   ', e.a || 0),
          'B   ': xt('B   ', e.b || 0),
        };
      if ('k' in e) return { _name: '', _classID: 'Grsc', 'Gry ': xt('Gry ', e.k || 0) };
      throw new Error('Invalid color value');
    } else return { _name: '', _classID: 'RGBC', 'Rd  ': 0, 'Grn ': 0, 'Bl  ': 0 };
  }
  function si(e) {
    if (e === void 0) return 0;
    if (e.units !== 'Angle') throw new Error(`Invalid units: ${e.units}`);
    return e.value;
  }
  function Re(e) {
    if (e === void 0) return 1;
    if (e.units !== 'Percent') throw new Error(`Invalid units: ${e.units}`);
    return e.value / 100;
  }
  function Ju(e) {
    if (e === void 0) return 1;
    if (e.units === 'Percent') return e.value / 100;
    if (e.units === 'Angle') return e.value / 360;
    throw new Error(`Invalid units: ${e.units}`);
  }
  function Bt({ units: e, value: t }) {
    if (
      e !== 'Pixels' &&
      e !== 'Millimeters' &&
      e !== 'Points' &&
      e !== 'None' &&
      e !== 'Picas' &&
      e !== 'Inches' &&
      e !== 'Centimeters' &&
      e !== 'Density' &&
      e !== 'Distance'
    )
      throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: t })}`);
    return { value: t, units: e };
  }
  function Qu(e, t = 'Pixels') {
    return typeof e == 'number' ? { value: e, units: t } : Bt(e);
  }
  function G1({ units: e, value: t }, n) {
    if (e !== n) throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: t })}`);
    return t;
  }
  function Rn(e) {
    return { units: 'Angle', value: e || 0 };
  }
  function kt(e) {
    return { units: 'Percent', value: Math.round((e || 0) * 100) };
  }
  function Nt(e) {
    return { units: 'Percent', value: (e || 0) * 100 };
  }
  function jt(e, t) {
    if (e == null) return { units: 'Pixels', value: 0 };
    if (typeof e != 'object')
      throw new Error(
        `Invalid value: ${JSON.stringify(e)} (key: ${t}) (should have value and units)`
      );
    let { units: n, value: i } = e;
    if (typeof i != 'number') throw new Error(`Invalid value in ${JSON.stringify(e)} (key: ${t})`);
    if (
      n !== 'Pixels' &&
      n !== 'Millimeters' &&
      n !== 'Points' &&
      n !== 'None' &&
      n !== 'Picas' &&
      n !== 'Inches' &&
      n !== 'Centimeters' &&
      n !== 'Density' &&
      n !== 'Distance'
    )
      throw new Error(`Invalid units in ${JSON.stringify(e)} (key: ${t})`);
    return { units: n, value: i };
  }
  function $1({ numerator: e, denominator: t }) {
    return { numerator: e, denominator: t };
  }
  D.textGridding = (0, H.createEnum)('textGridding', 'none', { none: 'None', round: 'Rnd ' });
  D.Ornt = (0, H.createEnum)('Ornt', 'horizontal', { horizontal: 'Hrzn', vertical: 'Vrtc' });
  D.Annt = (0, H.createEnum)('Annt', 'sharp', {
    none: 'Anno',
    sharp: 'antiAliasSharp',
    crisp: 'AnCr',
    strong: 'AnSt',
    smooth: 'AnSm',
    platform: 'antiAliasPlatformGray',
    platformLCD: 'antiAliasPlatformLCD',
  });
  D.warpStyle = (0, H.createEnum)('warpStyle', 'none', {
    none: 'warpNone',
    arc: 'warpArc',
    arcLower: 'warpArcLower',
    arcUpper: 'warpArcUpper',
    arch: 'warpArch',
    bulge: 'warpBulge',
    shellLower: 'warpShellLower',
    shellUpper: 'warpShellUpper',
    flag: 'warpFlag',
    wave: 'warpWave',
    fish: 'warpFish',
    rise: 'warpRise',
    fisheye: 'warpFisheye',
    inflate: 'warpInflate',
    squeeze: 'warpSqueeze',
    twist: 'warpTwist',
    cylinder: 'warpCylinder',
    custom: 'warpCustom',
  });
  D.BlnM = (0, H.createEnum)('BlnM', 'normal', {
    normal: 'Nrml',
    dissolve: 'Dslv',
    darken: 'Drkn',
    multiply: 'Mltp',
    'color burn': 'CBrn',
    'linear burn': 'linearBurn',
    'darker color': 'darkerColor',
    lighten: 'Lghn',
    screen: 'Scrn',
    'color dodge': 'CDdg',
    'linear dodge': 'linearDodge',
    'lighter color': 'lighterColor',
    overlay: 'Ovrl',
    'soft light': 'SftL',
    'hard light': 'HrdL',
    'vivid light': 'vividLight',
    'linear light': 'linearLight',
    'pin light': 'pinLight',
    'hard mix': 'hardMix',
    difference: 'Dfrn',
    exclusion: 'Xclu',
    subtract: 'blendSubtraction',
    divide: 'blendDivide',
    hue: 'H   ',
    saturation: 'Strt',
    color: 'Clr ',
    luminosity: 'Lmns',
    'linear height': 'linearHeight',
    height: 'Hght',
    subtraction: 'Sbtr',
    'pass through': 'passThrough',
  });
  D.BESl = (0, H.createEnum)('BESl', 'inner bevel', {
    'inner bevel': 'InrB',
    'outer bevel': 'OtrB',
    emboss: 'Embs',
    'pillow emboss': 'PlEb',
    'stroke emboss': 'strokeEmboss',
  });
  D.bvlT = (0, H.createEnum)('bvlT', 'smooth', {
    smooth: 'SfBL',
    'chisel hard': 'PrBL',
    'chisel soft': 'Slmt',
  });
  D.BESs = (0, H.createEnum)('BESs', 'up', { up: 'In  ', down: 'Out ' });
  D.BETE = (0, H.createEnum)('BETE', 'softer', { softer: 'SfBL', precise: 'PrBL' });
  D.IGSr = (0, H.createEnum)('IGSr', 'edge', { edge: 'SrcE', center: 'SrcC' });
  D.GrdT = (0, H.createEnum)('GrdT', 'linear', {
    linear: 'Lnr ',
    radial: 'Rdl ',
    angle: 'Angl',
    reflected: 'Rflc',
    diamond: 'Dmnd',
  });
  D.animInterpStyleEnum = (0, H.createEnum)('animInterpStyle', 'linear', {
    linear: 'Lnr ',
    hold: 'hold',
  });
  D.stdTrackID = (0, H.createEnum)('stdTrackID', 'opacity', {
    opacity: 'opacityTrack',
    style: 'styleTrack',
    sheetTransform: 'sheetTransformTrack',
    sheetPosition: 'sheetPositionTrack',
    globalLighting: 'globalLightingTrack',
  });
  D.gradientInterpolationMethodType = (0, H.createEnum)(
    'gradientInterpolationMethodType',
    'perceptual',
    { perceptual: 'Perc', linear: 'Lnr ', classic: 'Gcls', smooth: 'Smoo' }
  );
  D.Clry = (0, H.createEnum)('Clry', 'user', {
    user: 'UsrS',
    foreground: 'FrgC',
    background: 'BckC',
  });
  D.ClrS = (0, H.createEnum)('ClrS', 'rgb', { rgb: 'RGBC', hsb: 'HSBl', lab: 'LbCl', hsl: 'HSLC' });
  D.FStl = (0, H.createEnum)('FStl', 'outside', {
    outside: 'OutF',
    center: 'CtrF',
    inside: 'InsF',
  });
  D.FrFl = (0, H.createEnum)('FrFl', 'color', { color: 'SClr', gradient: 'GrFl', pattern: 'Ptrn' });
  D.ESliceType = (0, H.createEnum)('ESliceType', 'image', { image: 'Img ', noImage: 'noImage' });
  D.ESliceHorzAlign = (0, H.createEnum)('ESliceHorzAlign', 'default', { default: 'default' });
  D.ESliceVertAlign = (0, H.createEnum)('ESliceVertAlign', 'default', { default: 'default' });
  D.ESliceOrigin = (0, H.createEnum)('ESliceOrigin', 'userGenerated', {
    userGenerated: 'userGenerated',
    autoGenerated: 'autoGenerated',
    layer: 'layer',
  });
  D.ESliceBGColorType = (0, H.createEnum)('ESliceBGColorType', 'none', {
    none: 'None',
    matte: 'matte',
    color: 'Clr ',
  });
  D.strokeStyleLineCapType = (0, H.createEnum)('strokeStyleLineCapType', 'butt', {
    butt: 'strokeStyleButtCap',
    round: 'strokeStyleRoundCap',
    square: 'strokeStyleSquareCap',
  });
  D.strokeStyleLineJoinType = (0, H.createEnum)('strokeStyleLineJoinType', 'miter', {
    miter: 'strokeStyleMiterJoin',
    round: 'strokeStyleRoundJoin',
    bevel: 'strokeStyleBevelJoin',
  });
  D.strokeStyleLineAlignment = (0, H.createEnum)('strokeStyleLineAlignment', 'inside', {
    inside: 'strokeStyleAlignInside',
    center: 'strokeStyleAlignCenter',
    outside: 'strokeStyleAlignOutside',
  });
  D.BlrM = (0, H.createEnum)('BlrM', 'spin', { spin: 'Spn ', zoom: 'Zm  ' });
  D.BlrQ = (0, H.createEnum)('BlrQ', 'good', { draft: 'Drft', good: 'Gd  ', best: 'Bst ' });
  D.SmBM = (0, H.createEnum)('SmBM', 'normal', {
    normal: 'SBMN',
    'edge only': 'SBME',
    'overlay edge': 'SBMO',
  });
  D.SmBQ = (0, H.createEnum)('SmBQ', 'medium', { low: 'SBQL', medium: 'SBQM', high: 'SBQH' });
  D.DspM = (0, H.createEnum)('DspM', 'stretch to fit', { 'stretch to fit': 'StrF', tile: 'Tile' });
  D.UndA = (0, H.createEnum)('UndA', 'repeat edge pixels', {
    'wrap around': 'WrpA',
    'repeat edge pixels': 'RptE',
  });
  D.Cnvr = (0, H.createEnum)('Cnvr', 'rectangular to polar', {
    'rectangular to polar': 'RctP',
    'polar to rectangular': 'PlrR',
  });
  D.RplS = (0, H.createEnum)('RplS', 'medium', { small: 'Sml ', medium: 'Mdm ', large: 'Lrg ' });
  D.SphM = (0, H.createEnum)('SphM', 'normal', {
    normal: 'Nrml',
    'horizontal only': 'HrzO',
    'vertical only': 'VrtO',
  });
  D.Wvtp = (0, H.createEnum)('Wvtp', 'sine', { sine: 'WvSn', triangle: 'WvTr', square: 'WvSq' });
  D.ZZTy = (0, H.createEnum)('ZZTy', 'pond ripples', {
    'around center': 'ArnC',
    'out from center': 'OtFr',
    'pond ripples': 'PndR',
  });
  D.Dstr = (0, H.createEnum)('Dstr', 'uniform', { uniform: 'Unfr', gaussian: 'Gsn ' });
  D.Chnl = (0, H.createEnum)('Chnl', 'composite', {
    red: 'Rd  ',
    green: 'Grn ',
    blue: 'Bl  ',
    composite: 'Cmps',
  });
  D.MztT = (0, H.createEnum)('MztT', 'fine dots', {
    'fine dots': 'FnDt',
    'medium dots': 'MdmD',
    'grainy dots': 'GrnD',
    'coarse dots': 'CrsD',
    'short lines': 'ShrL',
    'medium lines': 'MdmL',
    'long lines': 'LngL',
    'short strokes': 'ShSt',
    'medium strokes': 'MdmS',
    'long strokes': 'LngS',
  });
  D.Lns = (0, H.createEnum)('Lns ', '50-300mm zoom', {
    '50-300mm zoom': 'Zm  ',
    '32mm prime': 'Nkn ',
    '105mm prime': 'Nkn1',
    'movie prime': 'PnVs',
  });
  D.blurType = (0, H.createEnum)('blurType', 'gaussian blur', {
    'gaussian blur': 'GsnB',
    'lens blur': 'lensBlur',
    'motion blur': 'MtnB',
  });
  D.DfsM = (0, H.createEnum)('DfsM', 'normal', {
    normal: 'Nrml',
    'darken only': 'DrkO',
    'lighten only': 'LghO',
    anisotropic: 'anisotropic',
  });
  D.ExtT = (0, H.createEnum)('ExtT', 'blocks', { blocks: 'Blks', pyramids: 'Pyrm' });
  D.ExtR = (0, H.createEnum)('ExtR', 'random', { random: 'Rndm', 'level-based': 'LvlB' });
  D.FlCl = (0, H.createEnum)('FlCl', 'background color', {
    'background color': 'FlBc',
    'foreground color': 'FlFr',
    'inverse image': 'FlIn',
    'unaltered image': 'FlSm',
  });
  D.CntE = (0, H.createEnum)('CntE', 'upper', { lower: 'Lwr ', upper: 'Upr ' });
  D.WndM = (0, H.createEnum)('WndM', 'wind', { wind: 'Wnd ', blast: 'Blst', stagger: 'Stgr' });
  D.Drct = (0, H.createEnum)('Drct', 'right', { left: 'Left', right: 'Rght' });
  D.IntE = (0, H.createEnum)('IntE', 'odd lines', { 'odd lines': 'ElmO', 'even lines': 'ElmE' });
  D.IntC = (0, H.createEnum)('IntC', 'interpolation', {
    duplication: 'CrtD',
    interpolation: 'CrtI',
  });
  D.FlMd = (0, H.createEnum)('FlMd', 'wrap around', {
    'set to transparent': 'Bckg',
    'repeat edge pixels': 'Rpt ',
    'wrap around': 'Wrp ',
  });
  D.prjM = (0, H.createEnum)('prjM', 'fisheye', {
    fisheye: 'fisP',
    perspective: 'perP',
    auto: 'auto',
    'full spherical': 'fusP',
  });
  D.presetKindType = (0, H.createEnum)('presetKindType', 'custom', {
    custom: 'presetKindCustom',
    default: 'presetKindDefault',
  });
  D.patternColorHandling = (0, H.createEnum)('', 'convert', {
    convert: 'conv',
    'avoid conversion': 'avod',
    'luminance only': 'lumi',
  });
});
var Pa = be(rn => {
  'use strict';
  Object.defineProperty(rn, '__esModule', { value: !0 });
  rn.resourceHandlersMap = rn.resourceHandlers = void 0;
  rn.shouldReadResource = Z1;
  var H1 = oo(),
    li = Qi(),
    F = vt(),
    L = ai(),
    vn = Tt(),
    ud = wa(),
    J = fo();
  rn.resourceHandlers = [];
  rn.resourceHandlersMap = {};
  function X1(e) {
    let t = [],
      n = new Proxy(
        {},
        {
          get(i, r) {
            typeof r == 'string' && !t.includes(r) && t.push(r);
          },
        }
      );
    try {
      e(n);
    } catch {}
    return t;
  }
  var W1 = new Set([
    'layersGroup',
    'layerGroupsEnabledId',
    'alphaChannelNames',
    'transparencyIndex',
  ]);
  function W(e, t, n, i, r = {}) {
    var o, s;
    let a = (o = r.fields) !== null && o !== void 0 ? o : X1(t),
      c = a.some(f => W1.has(f)),
      l = {
        key: e,
        keyCount: (s = r.keyCount) !== null && s !== void 0 ? s : 1,
        has: t,
        read: n,
        write: i,
        name: r.name,
        fields: a,
        required: c,
      };
    rn.resourceHandlers.push(l);
    for (let f = 0; f < l.keyCount; f++) rn.resourceHandlersMap[l.key + f] = l;
  }
  function Z1(e, t) {
    return !t || e.required || (t.size > 0 && e.fields.some(n => t.has(n)));
  }
  var K1 = !1,
    uo = [void 0, 'PPI', 'PPCM'],
    ho = [void 0, 'Inches', 'Centimeters', 'Points', 'Picas', 'Columns'],
    ed = '0123456789abcdef';
  function td(e) {
    return e <= 57 ? e - 48 : e >= 97 ? e - 87 : e - 55;
  }
  function q1(e, t) {
    return (td(e.charCodeAt(t)) << 4) | td(e.charCodeAt(t + 1));
  }
  function Ca(e, t) {
    let n = (0, F.readBytes)(e, t);
    return (0, F.decodeUtf8)(e, n);
  }
  function Aa(e, t) {
    let n = (0, ud.encodeString)(t);
    (0, L.writeBytes)(e, n);
  }
  function dd(e) {
    let t = (0, F.readUint8)(e),
      n = (0, F.readBytes)(e, t);
    return hd(e, n);
  }
  function hd(e, t) {
    let n = !1;
    for (let i = 0; i < t.byteLength; i++)
      if (t[i] & 128) {
        n = !0;
        break;
      }
    if (n) {
      for (let i of [(0, F.getGbkStrictDecoder)(e), (0, F.getUtf8StrictDecoder)(e)])
        if (i)
          try {
            return i.decode(t);
          } catch {}
    }
    return (0, F.decodeUtf8)(e, t);
  }
  function pd(e) {
    let t = '';
    for (let n = 0; n < e.length;) {
      let i = e.codePointAt(n);
      ((t += i > 127 ? '?' : String.fromCharCode(i)), (n += i > 65535 ? 2 : 1));
    }
    return t.length > 255 ? t.substring(0, 255) : t;
  }
  function gd(e, t) {
    let n = (0, ud.encodeString)(pd(t));
    ((0, L.writeUint8)(e, n.byteLength), (0, L.writeBytes)(e, n));
  }
  W(
    1028,
    e => e.iptcData !== void 0,
    (e, t, n) => {
      t.iptcData = (0, F.readBytes)(e, n());
    },
    (e, t) => {
      (0, L.writeBytes)(e, t.iptcData);
    }
  );
  W(
    1061,
    e => e.captionDigest !== void 0,
    (e, t) => {
      let n = '';
      for (let i = 0; i < 16; i++) {
        let r = (0, F.readUint8)(e);
        ((n += ed[r >> 4]), (n += ed[r & 15]));
      }
      t.captionDigest = n;
    },
    (e, t) => {
      for (let n = 0; n < 16; n++) (0, L.writeUint8)(e, q1(t.captionDigest, n * 2));
    }
  );
  W(
    1060,
    e => e.xmpMetadata !== void 0,
    (e, t, n) => {
      t.xmpMetadata = Ca(e, n());
    },
    (e, t) => {
      Aa(e, t.xmpMetadata);
    }
  );
  var po = (0, vn.createEnum)('Inte', 'perceptual', {
    perceptual: 'Img ',
    saturation: 'Grp ',
    'relative colorimetric': 'Clrm',
    'absolute colorimetric': 'AClr',
  });
  W(
    1085,
    e => e.windowsDevMode !== void 0,
    (e, t, n) => {
      t.windowsDevMode = (0, F.readBytes)(e, n());
    },
    (e, t) => {
      (0, L.writeBytes)(e, t.windowsDevMode);
    }
  );
  W(
    1082,
    e => e.printInformation !== void 0,
    (e, t) => {
      var n, i;
      let r = (0, J.readVersionAndDescriptor)(e);
      t.printInformation = {
        printerName: r.printerName || '',
        renderingIntent: po.decode((n = r.Inte) !== null && n !== void 0 ? n : 'Inte.Img '),
      };
      let o = t.printInformation;
      (r.PstS !== void 0 && (o.printerManagesColors = r.PstS),
        r.ClrS === 'ClrS.Grys' && (o.printerProfileColorSpace = 'grayscale'),
        r['Nm  '] !== void 0 && (o.printerProfile = r['Nm  ']),
        r.MpBl !== void 0 && (o.blackPointCompensation = r.MpBl),
        r.printSixteenBit !== void 0 && (o.printSixteenBit = r.printSixteenBit),
        r.hardProof !== void 0 && (o.hardProof = r.hardProof),
        r.printProofSetup &&
          ('Bltn' in r.printProofSetup
            ? (o.proofSetup = { builtin: r.printProofSetup.Bltn.split('.')[1] })
            : (o.proofSetup = {
                profile: r.printProofSetup.profile,
                renderingIntent: po.decode(
                  (i = r.printProofSetup.Inte) !== null && i !== void 0 ? i : 'Inte.Img '
                ),
                blackPointCompensation: !!r.printProofSetup.MpBl,
                paperWhite: !!r.printProofSetup.paperWhite,
              })));
    },
    (e, t) => {
      let n = t.printInformation,
        i = {};
      (n.printerManagesColors
        ? (i.PstS = !0)
        : (n.hardProof !== void 0 && (i.hardProof = !!n.hardProof),
          (i.ClrS = n.printerProfileColorSpace === 'grayscale' ? 'ClrS.Grys' : 'ClrS.RGBC'),
          n.printerProfile !== void 0 && (i['Nm  '] = n.printerProfile)),
        (i.Inte = po.encode(n.renderingIntent)),
        !n.printerManagesColors &&
          n.blackPointCompensation !== void 0 &&
          (i.MpBl = !!n.blackPointCompensation),
        (i.printSixteenBit = !!n.printSixteenBit),
        (i.printerName = n.printerName || ''),
        n.proofSetup && 'profile' in n.proofSetup
          ? (i.printProofSetup = {
              profile: n.proofSetup.profile || '',
              Inte: po.encode(n.proofSetup.renderingIntent),
              MpBl: !!n.proofSetup.blackPointCompensation,
              paperWhite: !!n.proofSetup.paperWhite,
            })
          : n.proofSetup &&
            (i.printProofSetup = { Bltn: `builtinProof.${n.proofSetup.builtin || 'proofCMYK'}` }),
        (0, J.writeVersionAndDescriptor)(e, '', 'printOutput', i));
    }
  );
  W(
    1083,
    e => e.printStyle !== void 0,
    (e, t) => {
      let n = (0, J.readVersionAndDescriptor)(e);
      ((t.printStyle = {
        caption: n.Cptn,
        calibrationBars: n.Clbr,
        registrationMarks: n.RgsM,
        cornerCropMarks: n.CrnC,
        centerCropMarks: n.CntC,
        labels: n.Lbls,
        negative: n.Ngtv,
        emulsionDown: n.EmlD,
        interpolate: n.Intr,
        backgroundColor: (0, J.parseColor)(n.Bckg),
        border: (0, J.parseUnits)(n.BrdT),
        bleed: (0, J.parseUnits)(n['Bld ']),
        resolution: (0, J.parseUnits)(n.Rslt),
        vectorData: n.vectorData,
        pagePosition: n.PgPs === 'PgPs.PgPC' ? 'centered' : n.PgPs,
        left: (0, J.parseUnits)(n.Left),
        top: (0, J.parseUnits)(n['Top ']),
        scale: (0, J.parsePercent)(n['Scl ']),
      }),
        n.cropWhenPrinting !== void 0 &&
          ((t.printStyle.cropWhenPrinting = n.cropWhenPrinting),
          (t.printStyle.cropRect = {
            top: n.cropRectTop || 0,
            left: n.cropRectLeft || 0,
            bottom: n.cropRectBottom || 0,
            right: n.cropRectRight || 0,
          })));
    },
    (e, t) => {
      var n, i, r, o, s, a, c, l, f, d;
      let u = t.printStyle,
        h = {
          Cptn: !!u.caption,
          Clbr: !!u.calibrationBars,
          RgsM: !!u.registrationMarks,
          CrnC: !!u.cornerCropMarks,
          CntC: !!u.centerCropMarks,
          Lbls: !!u.labels,
          Ngtv: !!u.negative,
          EmlD: !!u.emulsionDown,
          Intr: !!u.interpolate,
          Bckg: (0, J.serializeColor)(u.backgroundColor || { r: 255, g: 255, b: 255 }),
          BrdT: (0, J.unitsValue)(u.border || { units: 'Distance', value: 0 }, 'border'),
          'Bld ': (0, J.unitsValue)(u.bleed || { units: 'Distance', value: 0 }, 'bleed'),
          Rslt: (0, J.unitsValue)(u.resolution || { units: 'Pixels', value: 72 }, 'resolution'),
          vectorData: (n = u.vectorData) !== null && n !== void 0 ? n : !0,
          PgPs: !u.pagePosition || u.pagePosition === 'centered' ? 'PgPs.PgPC' : u.pagePosition,
          Left: (0, J.unitsValue)(u.left || { units: 'Distance', value: 0 }, 'left'),
          'Top ': (0, J.unitsValue)(u.top || { units: 'Distance', value: 0 }, 'top'),
          'Scl ': (0, J.unitsPercentF)((i = u.scale) !== null && i !== void 0 ? i : 1),
        };
      ((u.cropWhenPrinting !== void 0 || u.cropRect) &&
        ((h.cropWhenPrinting = !!u.cropWhenPrinting),
        (h.cropRectBottom =
          (o = (r = u.cropRect) === null || r === void 0 ? void 0 : r.bottom) !== null &&
          o !== void 0
            ? o
            : 0),
        (h.cropRectLeft =
          (a = (s = u.cropRect) === null || s === void 0 ? void 0 : s.left) !== null && a !== void 0
            ? a
            : 0),
        (h.cropRectRight =
          (l = (c = u.cropRect) === null || c === void 0 ? void 0 : c.right) !== null &&
          l !== void 0
            ? l
            : 0),
        (h.cropRectTop =
          (d = (f = u.cropRect) === null || f === void 0 ? void 0 : f.top) !== null && d !== void 0
            ? d
            : 0)),
        (0, J.writeVersionAndDescriptor)(e, '', 'printOutputOptions', h));
    }
  );
  W(
    1005,
    e => e.resolutionInfo !== void 0,
    (e, t) => {
      let n = (0, F.readFixedPoint32)(e),
        i = (0, F.readUint16)(e),
        r = (0, F.readUint16)(e),
        o = (0, F.readFixedPoint32)(e),
        s = (0, F.readUint16)(e),
        a = (0, F.readUint16)(e);
      t.resolutionInfo = {
        horizontalResolution: n,
        horizontalResolutionUnit: uo[i] || 'PPI',
        widthUnit: ho[r] || 'Inches',
        verticalResolution: o,
        verticalResolutionUnit: uo[s] || 'PPI',
        heightUnit: ho[a] || 'Inches',
      };
    },
    (e, t) => {
      let n = t.resolutionInfo;
      ((0, L.writeFixedPoint32)(e, n.horizontalResolution || 0),
        (0, L.writeUint16)(e, Math.max(1, uo.indexOf(n.horizontalResolutionUnit))),
        (0, L.writeUint16)(e, Math.max(1, ho.indexOf(n.widthUnit))),
        (0, L.writeFixedPoint32)(e, n.verticalResolution || 0),
        (0, L.writeUint16)(e, Math.max(1, uo.indexOf(n.verticalResolutionUnit))),
        (0, L.writeUint16)(e, Math.max(1, ho.indexOf(n.heightUnit))));
    }
  );
  var nd = ['centered', 'size to fit', 'user defined'];
  W(
    1062,
    e => e.printScale !== void 0,
    (e, t) => {
      t.printScale = {
        style: nd[(0, F.readInt16)(e)],
        x: (0, F.readFloat32)(e),
        y: (0, F.readFloat32)(e),
        scale: (0, F.readFloat32)(e),
      };
    },
    (e, t) => {
      let { style: n, x: i, y: r, scale: o } = t.printScale;
      ((0, L.writeInt16)(e, Math.max(0, nd.indexOf(n))),
        (0, L.writeFloat32)(e, i || 0),
        (0, L.writeFloat32)(e, r || 0),
        (0, L.writeFloat32)(e, o || 0));
    }
  );
  W(
    1006,
    e => e.alphaChannelNames !== void 0,
    (e, t, n) => {
      if (t.alphaChannelNames) (0, F.skipBytes)(e, n());
      else
        for (t.alphaChannelNames = []; n() > 0;) {
          let i = dd(e);
          ((0, F.consumeMemory)(e, F.NODE_COST), t.alphaChannelNames.push(i));
        }
    },
    (e, t) => {
      for (let n of t.alphaChannelNames) gd(e, n);
    }
  );
  W(
    1045,
    e => e.alphaChannelNames !== void 0,
    (e, t, n) => {
      for (t.alphaChannelNames = []; n() > 0;)
        ((0, F.consumeMemory)(e, F.NODE_COST),
          t.alphaChannelNames.push((0, F.readUnicodeString)(e)));
    },
    (e, t) => {
      for (let n of t.alphaChannelNames) (0, L.writeUnicodeStringWithPadding)(e, n);
    }
  );
  var _d = ['selected', 'protected', 'spot'],
    Y1 = [0, 1, 2, 7, 8];
  function md(e) {
    let t = { opacity: 0, kind: 'selected' },
      n = e.view.getUint16(e.offset);
    (Y1.indexOf(n) !== -1
      ? (t.color = (0, F.readColor)(e))
      : ((0, F.skipBytes)(e, 2),
        (t.rawColor = {
          colorSpace: n,
          values: [
            (0, F.readUint16)(e),
            (0, F.readUint16)(e),
            (0, F.readUint16)(e),
            (0, F.readUint16)(e),
          ],
        })),
      (t.opacity = (0, F.readUint16)(e) / 100));
    let i = _d[(0, F.readUint8)(e)];
    if (!i) throw new Error('Invalid display info kind');
    return ((t.kind = i), t);
  }
  W(
    1007,
    () => !1,
    (e, t, n) => {
      let i = [];
      for (; n() >= 14;)
        ((0, F.consumeMemory)(e, 2 * F.NODE_COST), i.push(md(e)), (0, F.skipBytes)(e, 1));
      t.alphaChannelDisplayInfo || (t.alphaChannelDisplayInfo = i);
    },
    () => {},
    { fields: ['alphaChannelDisplayInfo'] }
  );
  W(
    1077,
    e => e.alphaChannelDisplayInfo !== void 0,
    (e, t, n) => {
      let i = (0, F.readUint32)(e);
      if (i !== 1) throw new Error(`Invalid display info version: ${i}`);
      for (t.alphaChannelDisplayInfo = []; n() >= 13;)
        ((0, F.consumeMemory)(e, 2 * F.NODE_COST), t.alphaChannelDisplayInfo.push(md(e)));
    },
    (e, t) => {
      (0, L.writeUint32)(e, 1);
      for (let n of t.alphaChannelDisplayInfo) {
        if (!n.color && n.rawColor) {
          (0, L.writeUint16)(e, n.rawColor.colorSpace);
          for (let i = 0; i < 4; i++) (0, L.writeUint16)(e, n.rawColor.values[i] | 0);
        } else (0, L.writeColor)(e, n.color || { r: 255, g: 0, b: 0 });
        ((0, L.writeUint16)(e, Math.round((0, vn.clamp)(n.opacity, 0, 1) * 100)),
          (0, L.writeUint8)(e, Math.max(0, _d.indexOf(n.kind))));
      }
    }
  );
  W(
    1053,
    e => e.alphaIdentifiers !== void 0,
    (e, t, n) => {
      for (t.alphaIdentifiers = []; n() >= 4;)
        ((0, F.consumeMemory)(e, 8), t.alphaIdentifiers.push((0, F.readUint32)(e)));
    },
    (e, t) => {
      for (let n of t.alphaIdentifiers) (0, L.writeUint32)(e, n);
    }
  );
  W(
    1010,
    e => e.backgroundColor !== void 0,
    (e, t) => (t.backgroundColor = (0, F.readColor)(e)),
    (e, t) => (0, L.writeColor)(e, t.backgroundColor)
  );
  W(
    1037,
    e => e.globalAngle !== void 0,
    (e, t) => (t.globalAngle = (0, F.readInt32)(e)),
    (e, t) => (0, L.writeInt32)(e, t.globalAngle)
  );
  W(
    1049,
    e => e.globalAltitude !== void 0,
    (e, t) => (t.globalAltitude = (0, F.readUint32)(e)),
    (e, t) => (0, L.writeUint32)(e, t.globalAltitude)
  );
  W(
    1011,
    e => e.printFlags !== void 0,
    (e, t, n) => {
      let i = () => (n() > 0 ? !!(0, F.readUint8)(e) : !1);
      t.printFlags = {
        labels: i(),
        cropMarks: i(),
        colorBars: i(),
        registrationMarks: i(),
        negative: i(),
        flip: i(),
        interpolate: i(),
        caption: i(),
        printFlags: i(),
      };
    },
    (e, t) => {
      let n = t.printFlags;
      ((0, L.writeUint8)(e, n.labels ? 1 : 0),
        (0, L.writeUint8)(e, n.cropMarks ? 1 : 0),
        (0, L.writeUint8)(e, n.colorBars ? 1 : 0),
        (0, L.writeUint8)(e, n.registrationMarks ? 1 : 0),
        (0, L.writeUint8)(e, n.negative ? 1 : 0),
        (0, L.writeUint8)(e, n.flip ? 1 : 0),
        (0, L.writeUint8)(e, n.interpolate ? 1 : 0),
        (0, L.writeUint8)(e, n.caption ? 1 : 0),
        (0, L.writeUint8)(e, n.printFlags ? 1 : 0));
    }
  );
  W(
    1034,
    e => e.copyrighted !== void 0,
    (e, t) => {
      t.copyrighted = !!(0, F.readUint8)(e);
    },
    (e, t) => {
      (0, L.writeUint8)(e, t.copyrighted ? 1 : 0);
    }
  );
  W(
    1035,
    e => e.url !== void 0,
    (e, t, n) => {
      t.url = (0, F.readAsciiString)(e, n());
    },
    (e, t) => {
      (0, L.writeAsciiString)(e, t.url);
    }
  );
  W(
    1e4,
    e => e.printFlagsInfo !== void 0,
    (e, t) => {
      let n = (0, F.readUint16)(e);
      if (n !== 1) throw new Error(`Invalid print flags information version: ${n}`);
      let i = !!(0, F.readUint8)(e);
      (0, F.skipBytes)(e, 1);
      let r = (0, F.readUint32)(e),
        o = (0, F.readUint16)(e);
      t.printFlagsInfo = { centerCropMarks: i, bleedWidth: r, bleedWidthScale: o };
    },
    (e, t) => {
      let n = t.printFlagsInfo;
      ((0, L.writeUint16)(e, 1),
        (0, L.writeUint8)(e, n.centerCropMarks ? 1 : 0),
        (0, L.writeUint8)(e, 0),
        (0, L.writeUint32)(e, n.bleedWidth | 0),
        (0, L.writeUint16)(e, n.bleedWidthScale | 0));
    }
  );
  W(
    1046,
    e => e.indexedColorCount !== void 0,
    (e, t) => {
      t.indexedColorCount = (0, F.readUint16)(e);
    },
    (e, t) => {
      (0, L.writeUint16)(e, t.indexedColorCount);
    }
  );
  W(
    1047,
    e => e.transparencyIndex !== void 0,
    (e, t) => {
      t.transparencyIndex = (0, F.readUint16)(e);
    },
    (e, t) => {
      (0, L.writeUint16)(e, t.transparencyIndex);
    }
  );
  var bd = ['lines/inch', 'lines/cm'],
    yd = ['round', 'ellipse', 'line', 'square', 'cross', void 0, 'diamond'];
  function Fa(e, t) {
    let n = [];
    for (; t() >= 18;) {
      (0, F.consumeMemory)(e, F.NODE_COST);
      let i = (0, F.readFixedPoint32)(e),
        r = bd[(0, F.readUint16)(e) - 1];
      if (!r) throw new Error('Invalid halftone screen frequency units');
      let o = (0, F.readFixedPoint32)(e),
        s = yd[(0, F.readInt16)(e)];
      if (!s) throw new Error('Invalid halftone screen shape');
      (0, F.skipBytes)(e, 4);
      let a = !!(0, F.readUint8)(e),
        c = !!(0, F.readUint8)(e);
      n.push({
        frequency: i,
        frequencyUnits: r,
        angle: o,
        shape: s,
        accurateScreens: a,
        printerDefaultScreens: c,
      });
    }
    return n;
  }
  function Da(e, t) {
    for (let n of t)
      ((0, L.writeFixedPoint32)(e, n.frequency),
        (0, L.writeUint16)(e, Math.max(0, bd.indexOf(n.frequencyUnits)) + 1),
        (0, L.writeFixedPoint32)(e, n.angle),
        (0, L.writeInt16)(e, Math.max(0, yd.indexOf(n.shape))),
        (0, L.writeZeros)(e, 4),
        (0, L.writeUint8)(e, n.accurateScreens ? 1 : 0),
        (0, L.writeUint8)(e, n.printerDefaultScreens ? 1 : 0));
  }
  W(
    1012,
    e => e.grayscaleHalftoneScreens !== void 0,
    (e, t, n) => (t.grayscaleHalftoneScreens = Fa(e, n)),
    (e, t) => Da(e, t.grayscaleHalftoneScreens)
  );
  W(
    1013,
    e => e.colorHalftoneScreens !== void 0,
    (e, t, n) => (t.colorHalftoneScreens = Fa(e, n)),
    (e, t) => Da(e, t.colorHalftoneScreens)
  );
  function Ea(e, t) {
    let n = [];
    for (; t() >= 28;) {
      (0, F.consumeMemory)(e, 2 * F.NODE_COST);
      let i = [];
      for (let o = 0; o < 13; o++) i.push((0, F.readInt16)(e));
      let r = !!(0, F.readUint16)(e);
      n.push({ curve: i, override: r });
    }
    return n;
  }
  function La(e, t) {
    var n;
    for (let i of t) {
      for (let r = 0; r < 13; r++)
        (0, L.writeInt16)(e, (n = i.curve[r]) !== null && n !== void 0 ? n : -1);
      (0, L.writeUint16)(e, i.override ? 1 : 0);
    }
  }
  W(
    1014,
    e => e.duotoneHalftoneScreens !== void 0,
    (e, t, n) => (t.duotoneHalftoneScreens = Fa(e, n)),
    (e, t) => Da(e, t.duotoneHalftoneScreens)
  );
  W(
    1017,
    e => e.duotoneTransferFunctions !== void 0,
    (e, t, n) => (t.duotoneTransferFunctions = Ea(e, n)),
    (e, t) => La(e, t.duotoneTransferFunctions)
  );
  W(
    1018,
    e => e.duotoneImageInformation !== void 0,
    (e, t, n) => (t.duotoneImageInformation = (0, F.readBytes)(e, n())),
    (e, t) => (0, L.writeBytes)(e, t.duotoneImageInformation)
  );
  W(
    1066,
    e => e.alternateDuotoneColors !== void 0,
    (e, t, n) => {
      if ((0, F.readUint16)(e) !== 1) throw new Error('Invalid alternate duotone colors version');
      let i = [],
        r = (0, F.readUint16)(e);
      for (let a = 0; a < r && n() >= 10; a++)
        ((0, F.consumeMemory)(e, F.NODE_COST), i.push((0, F.readColor)(e)));
      let o = (0, F.readUint16)(e);
      if (o * 3 > n()) throw new Error('Invalid alternate duotone colors Lab table size');
      let s = (0, F.readBytes)(e, o * 3);
      t.alternateDuotoneColors = { colors: i, labColors: s };
    },
    (e, t) => {
      let { colors: n, labColors: i } = t.alternateDuotoneColors;
      ((0, L.writeUint16)(e, 1), (0, L.writeUint16)(e, n.length));
      for (let r of n) (0, L.writeColor)(e, r);
      ((0, L.writeUint16)(e, Math.floor(i.byteLength / 3)),
        (0, L.writeBytes)(e, i.subarray(0, Math.floor(i.byteLength / 3) * 3)));
    }
  );
  W(
    1015,
    e => e.grayscaleTransferFunctions !== void 0,
    (e, t, n) => (t.grayscaleTransferFunctions = Ea(e, n)),
    (e, t) => La(e, t.grayscaleTransferFunctions)
  );
  W(
    1016,
    e => e.colorTransferFunctions !== void 0,
    (e, t, n) => (t.colorTransferFunctions = Ea(e, n)),
    (e, t) => La(e, t.colorTransferFunctions)
  );
  W(
    1080,
    e => e.countInformation !== void 0,
    (e, t) => {
      let n = (0, J.readVersionAndDescriptor)(e);
      t.countInformation = n.countGroupList.map(i => ({
        color: { r: i['Rd  '], g: i['Grn '], b: i['Bl  '] },
        name: i['Nm  '],
        size: i['Rds '],
        fontSize: i.fontSize,
        visible: i.Vsbl,
        points: i.countObjectList.map(r => ({ x: r['X   '], y: r['Y   '] })),
      }));
    },
    (e, t) => {
      let n = {
        Vrsn: 1,
        countGroupList: t.countInformation.map(i => ({
          'Rd  ': i.color.r,
          'Grn ': i.color.g,
          'Bl  ': i.color.b,
          'Nm  ': i.name,
          'Rds ': i.size,
          fontSize: i.fontSize,
          Vsbl: i.visible,
          countObjectList: i.points.map(r => ({ 'X   ': r.x, 'Y   ': r.y })),
        })),
      };
      (0, J.writeVersionAndDescriptor)(e, '', 'Cnt ', n);
    }
  );
  W(
    1024,
    e => e.layerState !== void 0,
    (e, t) => (t.layerState = (0, F.readUint16)(e)),
    (e, t) => (0, L.writeUint16)(e, t.layerState)
  );
  W(
    1026,
    e => e.layersGroup !== void 0,
    (e, t, n) => {
      for (t.layersGroup = []; n() > 0;)
        ((0, F.consumeMemory)(e, 8), t.layersGroup.push((0, F.readUint16)(e)));
    },
    (e, t) => {
      for (let n of t.layersGroup) (0, L.writeUint16)(e, n);
    }
  );
  W(
    1072,
    e => e.layerGroupsEnabledId !== void 0,
    (e, t, n) => {
      for (t.layerGroupsEnabledId = []; n() > 0;)
        ((0, F.consumeMemory)(e, 8), t.layerGroupsEnabledId.push((0, F.readUint8)(e)));
    },
    (e, t) => {
      for (let n of t.layerGroupsEnabledId) (0, L.writeUint8)(e, n);
    }
  );
  W(
    1069,
    e => e.layerSelectionIds !== void 0,
    (e, t, n) => {
      let i = (0, F.readUint16)(e);
      for (t.layerSelectionIds = []; i-- && n() >= 4;)
        ((0, F.consumeMemory)(e, 8), t.layerSelectionIds.push((0, F.readUint32)(e)));
    },
    (e, t) => {
      (0, L.writeUint16)(e, t.layerSelectionIds.length);
      for (let n of t.layerSelectionIds) (0, L.writeUint32)(e, n);
    }
  );
  W(
    1032,
    e => e.gridAndGuidesInformation !== void 0,
    (e, t, n) => {
      var i;
      let r = (0, F.readUint32)(e),
        o = (0, F.readUint32)(e),
        s = (0, F.readUint32)(e),
        a = (0, F.readUint32)(e);
      if (r !== 1) throw new Error(`Invalid 1032 resource version: ${r}`);
      let c = (i = t.gridAndGuidesInformation) === null || i === void 0 ? void 0 : i.guides,
        l = [];
      for (let f = 0; f < a && n() >= 5; f++) {
        (0, F.consumeMemory)(e, F.NODE_COST);
        let d = {
          location: (0, F.readInt32)(e) / 32,
          direction: (0, F.readUint8)(e) ? 'horizontal' : 'vertical',
        };
        (c?.length === a && c[f].color && (d.color = c[f].color),
          c?.length === a && c[f].id && (d.id = c[f].id),
          l.push(d));
      }
      t.gridAndGuidesInformation = { grid: { horizontal: o, vertical: s }, guides: l };
    },
    (e, t) => {
      let n = t.gridAndGuidesInformation,
        i = n.grid || { horizontal: 576, vertical: 576 },
        r = n.guides || [];
      ((0, L.writeUint32)(e, 1),
        (0, L.writeUint32)(e, Math.round(i.horizontal)),
        (0, L.writeUint32)(e, Math.round(i.vertical)),
        (0, L.writeUint32)(e, r.length));
      for (let o of r)
        ((0, L.writeInt32)(e, Math.round(o.location * 32)),
          (0, L.writeUint8)(e, o.direction === 'horizontal' ? 1 : 0));
    }
  );
  var J1 = { r: 74, g: 255, b: 255 };
  W(
    1092,
    e => e.gridAndGuidesInformation !== void 0,
    (e, t, n) => {
      var i;
      let r = (0, F.readUint32)(e);
      if (r !== 2) throw new Error(`Invalid 1092 resource version: ${r}`);
      let o = (0, F.readUint32)(e),
        s = (0, F.readUint32)(e),
        a = (0, F.readUint32)(e),
        c = [];
      for (let f = 0; f < a && n() >= 9; f++) {
        (0, F.consumeMemory)(e, 2 * F.NODE_COST);
        let d = (0, F.readInt32)(e) / 32,
          u = (0, F.readUint8)(e) ? 'horizontal' : 'vertical';
        (0, F.skipBytes)(e, 1);
        let h = { r: (0, F.readUint8)(e), g: (0, F.readUint8)(e), b: (0, F.readUint8)(e) };
        c.push({ location: d, direction: u, color: h });
      }
      let l = (i = t.gridAndGuidesInformation) === null || i === void 0 ? void 0 : i.guides;
      l && l.length === c.length
        ? l.forEach((f, d) => (f.color = c[d].color))
        : (t.gridAndGuidesInformation = { grid: { horizontal: o, vertical: s }, guides: c });
    },
    (e, t) => {
      let n = t.gridAndGuidesInformation,
        i = n.grid || { horizontal: 576, vertical: 576 },
        r = n.guides || [];
      ((0, L.writeUint32)(e, 2),
        (0, L.writeUint32)(e, Math.round(i.horizontal)),
        (0, L.writeUint32)(e, Math.round(i.vertical)),
        (0, L.writeUint32)(e, r.length));
      for (let o of r) {
        let s = o.color || J1;
        ((0, L.writeInt32)(e, Math.round(o.location * 32)),
          (0, L.writeUint8)(e, o.direction === 'horizontal' ? 1 : 0),
          (0, L.writeUint8)(e, 0),
          (0, L.writeUint8)(e, Math.round(s.r)),
          (0, L.writeUint8)(e, Math.round(s.g)),
          (0, L.writeUint8)(e, Math.round(s.b)));
      }
    }
  );
  var id = '00000000-0000-0000-0000-000000000000';
  W(
    1097,
    e => !!e.gridAndGuidesInformation && (e.gridAndGuidesInformation.guides || []).every(t => t.id),
    (e, t, n) => {
      var i;
      let r = (0, F.readUint32)(e),
        o = [];
      for (let a = 0; a < r && n() >= 12; a++)
        ((0, F.consumeMemory)(e, F.NODE_COST),
          o.push((0, F.readAsciiString)(e, (0, F.readUint32)(e))),
          (0, F.readUint32)(e),
          (0, F.readAsciiString)(e, (0, F.readUint32)(e)));
      let s = (i = t.gridAndGuidesInformation) === null || i === void 0 ? void 0 : i.guides;
      s && s.length === o.length && s.forEach((a, c) => (a.id = o[c]));
    },
    (e, t) => {
      let n = t.gridAndGuidesInformation.guides || [];
      (0, L.writeUint32)(e, n.length);
      for (let i of n)
        ((0, L.writeUint32)(e, i.id.length),
          (0, L.writeAsciiString)(e, i.id),
          (0, L.writeUint32)(e, 0),
          (0, L.writeUint32)(e, id.length),
          (0, L.writeAsciiString)(e, id));
    }
  );
  W(
    1065,
    e => e.layerComps !== void 0,
    (e, t) => {
      let n = (0, J.readVersionAndDescriptor)(e, !0);
      t.layerComps = { list: [] };
      for (let i of n.list)
        (t.layerComps.list.push({ id: i.compID, name: i['Nm  '], capturedInfo: i.capturedInfo }),
          i.comment !== void 0 &&
            (t.layerComps.list[t.layerComps.list.length - 1].comment = i.comment),
          i.Expn !== void 0 && (t.layerComps.list[t.layerComps.list.length - 1].expanded = i.Expn));
      n.lastAppliedComp !== void 0 && (t.layerComps.lastApplied = n.lastAppliedComp);
    },
    (e, t) => {
      let n = t.layerComps,
        i = { list: [] };
      for (let r of n.list) {
        let o = {};
        ((o._classID = 'Comp'),
          (o['Nm  '] = r.name),
          r.comment !== void 0 && (o.comment = r.comment),
          (o.compID = r.id),
          (o.capturedInfo = r.capturedInfo),
          r.expanded !== void 0 && (o.Expn = !!r.expanded),
          i.list.push(o));
      }
      (n.lastApplied !== void 0 && (i.lastAppliedComp = n.lastApplied),
        (0, J.writeVersionAndDescriptor)(e, '', 'CompList', i));
    }
  );
  vn.MOCK_HANDLERS &&
    W(
      1092,
      e => e._ir1092 !== void 0,
      (e, t, n) => {
        (K1 && console.log('image resource 1092', n()), (t._ir1092 = (0, F.readBytes)(e, n())));
      },
      (e, t) => {
        (0, L.writeBytes)(e, t._ir1092);
      }
    );
  var rd = [
    'normal',
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    'multiply',
    'screen',
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    void 0,
    'difference',
  ];
  W(
    1078,
    e => e.onionSkins !== void 0,
    (e, t) => {
      let n = (0, J.readVersionAndDescriptor)(e);
      t.onionSkins = {
        enabled: n.enab,
        framesBefore: n.numBefore,
        framesAfter: n.numAfter,
        frameSpacing: n.Spcn,
        minOpacity: n.minOpacity / 100,
        maxOpacity: n.maxOpacity / 100,
        blendMode: (0, vn.arrayItem)(rd, n.BlnM) || 'normal',
      };
    },
    (e, t) => {
      let n = t.onionSkins,
        i = {
          Vrsn: 1,
          enab: n.enabled,
          numBefore: n.framesBefore,
          numAfter: n.framesAfter,
          Spcn: n.frameSpacing,
          minOpacity: Math.round(n.minOpacity * 100),
          maxOpacity: Math.round(n.maxOpacity * 100),
          BlnM: Math.max(0, rd.indexOf(n.blendMode)),
        };
      (0, J.writeVersionAndDescriptor)(e, '', 'null', i);
    }
  );
  W(
    1075,
    e => e.timelineInformation !== void 0,
    (e, t) => {
      var n, i;
      let r = (0, J.readVersionAndDescriptor)(e);
      ((t.timelineInformation = {
        enabled: r.enab,
        frameStep: (0, J.frac)(r.frameStep),
        frameRate: r.frameRate,
        time: (0, J.frac)(r.time),
        duration: (0, J.frac)(r.duration),
        workInTime: (0, J.frac)(r.workInTime),
        workOutTime: (0, J.frac)(r.workOutTime),
        repeats: r.LCnt,
        hasMotion: r.hasMotion,
        globalTracks: (0, J.parseTrackList)(r.globalTrackList, e),
      }),
        !(
          (i =
            (n = r.audioClipGroupList) === null || n === void 0 ? void 0 : n.audioClipGroupList) ===
            null || i === void 0
        ) &&
          i.length &&
          (t.timelineInformation.audioClipGroups = r.audioClipGroupList.audioClipGroupList.map(
            o => ({
              id: o.groupID,
              muted: o.muted,
              audioClips: o.audioClipList.map(
                ({ clipID: s, timeScope: a, muted: c, audioLevel: l, frameReader: f }) => ({
                  id: s,
                  start: (0, J.frac)(a.Strt),
                  duration: (0, J.frac)(a.duration),
                  inTime: (0, J.frac)(a.inTime),
                  outTime: (0, J.frac)(a.outTime),
                  muted: c,
                  audioLevel: l,
                  frameReader: {
                    type: f.frameReaderType,
                    mediaDescriptor: f.mediaDescriptor,
                    link: {
                      name: f['Lnk ']['Nm  '],
                      fullPath: f['Lnk '].fullPath,
                      relativePath: f['Lnk '].relPath,
                    },
                  },
                })
              ),
            })
          )));
    },
    (e, t) => {
      var n;
      let i = t.timelineInformation,
        r = {
          Vrsn: 1,
          enab: i.enabled,
          frameStep: i.frameStep,
          frameRate: i.frameRate,
          time: i.time,
          duration: i.duration,
          workInTime: i.workInTime,
          workOutTime: i.workOutTime,
          LCnt: i.repeats,
          globalTrackList: (0, J.serializeTrackList)(i.globalTracks, e),
          audioClipGroupList: {
            audioClipGroupList: ((n = i.audioClipGroups) !== null && n !== void 0 ? n : []).map(
              o => ({
                groupID: o.id,
                muted: o.muted,
                audioClipList: o.audioClips.map(s => ({
                  clipID: s.id,
                  timeScope: {
                    Vrsn: 1,
                    Strt: s.start,
                    duration: s.duration,
                    inTime: s.inTime,
                    outTime: s.outTime,
                  },
                  frameReader: {
                    frameReaderType: s.frameReader.type,
                    descVersion: 1,
                    'Lnk ': {
                      descVersion: 1,
                      'Nm  ': s.frameReader.link.name,
                      fullPath: s.frameReader.link.fullPath,
                      relPath: s.frameReader.link.relativePath,
                    },
                    mediaDescriptor: s.frameReader.mediaDescriptor,
                  },
                  muted: s.muted,
                  audioLevel: s.audioLevel,
                })),
              })
            ),
          },
          hasMotion: i.hasMotion,
        };
      (0, J.writeVersionAndDescriptor)(e, '', 'null', r, 'anim');
    }
  );
  W(
    1076,
    e => e.sheetDisclosure !== void 0,
    (e, t) => {
      let n = (0, J.readVersionAndDescriptor)(e);
      ((t.sheetDisclosure = {}),
        n.sheetTimelineOptions &&
          (t.sheetDisclosure.sheetTimelineOptions = n.sheetTimelineOptions.map(i => ({
            sheetID: i.sheetID,
            sheetDisclosed: i.sheetDisclosed,
            lightsDisclosed: i.lightsDisclosed,
            meshesDisclosed: i.meshesDisclosed,
            materialsDisclosed: i.materialsDisclosed,
          }))));
    },
    (e, t) => {
      let n = t.sheetDisclosure,
        i = { Vrsn: 1 };
      (n.sheetTimelineOptions &&
        (i.sheetTimelineOptions = n.sheetTimelineOptions.map(r => ({
          Vrsn: 2,
          sheetID: r.sheetID,
          sheetDisclosed: r.sheetDisclosed,
          lightsDisclosed: r.lightsDisclosed,
          meshesDisclosed: r.meshesDisclosed,
          materialsDisclosed: r.materialsDisclosed,
        }))),
        (0, J.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  W(
    1054,
    e => e.urlsList !== void 0,
    (e, t, n) => {
      let i = (0, F.readUint32)(e);
      t.urlsList = [];
      for (let r = 0; r < i && n() >= 12; r++) {
        if (
          ((0, F.consumeMemory)(e, F.NODE_COST),
          (0, F.readSignature)(e) !== 'slic' && e.throwForMissingFeatures)
        )
          throw new Error('Unknown long');
        let s = (0, F.readUint32)(e),
          a = (0, F.readUnicodeString)(e);
        t.urlsList.push({ id: s, url: a, ref: 'slice' });
      }
    },
    (e, t) => {
      let n = t.urlsList;
      (0, L.writeUint32)(e, n.length);
      for (let i = 0; i < n.length; i++)
        ((0, L.writeSignature)(e, 'slic'),
          (0, L.writeUint32)(e, n[i].id),
          (0, L.writeUnicodeString)(e, n[i].url));
    }
  );
  function od(e) {
    return { 'Top ': e.top, Left: e.left, Btom: e.bottom, Rght: e.right };
  }
  function sd(e) {
    return { top: e['Top '], left: e.Left, bottom: e.Btom, right: e.Rght };
  }
  function go(e, t) {
    return e[Math.max(0, Math.min(e.length - 1, t))];
  }
  var ad = ['autoGenerated', 'layer', 'userGenerated'],
    ld = ['noImage', 'image'],
    _o = ['default'];
  W(
    1050,
    e => (e.slices ? e.slices.length : 0),
    (e, t, n) => {
      var i;
      let r = (0, F.readUint32)(e);
      if (r === 6) {
        t.slices || (t.slices = []);
        let o = (0, F.readInt32)(e),
          s = (0, F.readInt32)(e),
          a = (0, F.readInt32)(e),
          c = (0, F.readInt32)(e),
          l = (0, F.readUnicodeString)(e),
          f = (0, F.readUint32)(e);
        t.slices.push({
          bounds: { top: o, left: s, bottom: a, right: c },
          groupName: l,
          slices: [],
        });
        let d = t.slices[t.slices.length - 1].slices;
        for (let u = 0; u < f && n() >= 69; u++) {
          (0, F.consumeMemory)(e, 3 * F.NODE_COST);
          let h = (0, F.readUint32)(e),
            p = (0, F.readUint32)(e),
            g = go(ad, (0, F.readUint32)(e)),
            m = g == 'layer' ? (0, F.readUint32)(e) : 0,
            _ = (0, F.readUnicodeString)(e),
            v = go(ld, (0, F.readUint32)(e)),
            w = (0, F.readInt32)(e),
            b = (0, F.readInt32)(e),
            O = (0, F.readInt32)(e),
            A = (0, F.readInt32)(e),
            k = (0, F.readUnicodeString)(e),
            M = (0, F.readUnicodeString)(e),
            C = (0, F.readUnicodeString)(e),
            E = (0, F.readUnicodeString)(e),
            P = !!(0, F.readUint8)(e),
            z = (0, F.readUnicodeString)(e),
            j = go(_o, (0, F.readUint32)(e)),
            G = go(_o, (0, F.readUint32)(e)),
            $ = (0, F.readUint8)(e),
            Q = (0, F.readUint8)(e),
            ee = (0, F.readUint8)(e),
            ue = (0, F.readUint8)(e),
            B = $ + Q + ee + ue === 0 ? 'none' : $ === 0 ? 'matte' : 'color';
          d.push({
            id: h,
            groupId: p,
            origin: g,
            associatedLayerId: m,
            name: _,
            target: M,
            message: C,
            altTag: E,
            cellTextIsHTML: P,
            cellText: z,
            horizontalAlignment: j,
            verticalAlignment: G,
            type: v,
            url: k,
            bounds: { top: b, left: w, bottom: A, right: O },
            backgroundColorType: B,
            backgroundColor: { r: Q, g: ee, b: ue, a: $ },
          });
        }
        if (n()) {
          let u = (0, J.readVersionAndDescriptor)(e),
            h = new Map();
          for (let p of d) h.has(p.id) || h.set(p.id, p);
          u.slices.forEach(p => {
            let g = h.get(p.sliceID);
            g &&
              ((g.topOutset = p.topOutset),
              (g.leftOutset = p.leftOutset),
              (g.bottomOutset = p.bottomOutset),
              (g.rightOutset = p.rightOutset));
          });
        }
      } else if (r === 7 || r === 8) {
        let o = (0, J.readVersionAndDescriptor)(e);
        (t.slices || (t.slices = []),
          t.slices.push({
            groupName: (i = o.baseName) !== null && i !== void 0 ? i : '',
            bounds: sd(o.bounds),
            slices: o.slices.map(s => {
              var a;
              return Object.assign(Object.assign({}, s['Nm  '] ? { name: s['Nm  '] } : {}), {
                id: s.sliceID,
                groupId: s.groupID,
                associatedLayerId: (a = s.associatedLayer) !== null && a !== void 0 ? a : 0,
                origin: J.ESliceOrigin.decode(s.origin),
                type: J.ESliceType.decode(s.Type),
                bounds: sd(s.bounds),
                url: s.url,
                target: s.null,
                message: s.Msge,
                altTag: s.altTag,
                cellTextIsHTML: s.cellTextIsHTML,
                cellText: s.cellText,
                horizontalAlignment: J.ESliceHorzAlign.decode(s.horzAlign),
                verticalAlignment: J.ESliceVertAlign.decode(s.vertAlign),
                backgroundColorType: J.ESliceBGColorType.decode(s.bgColorType),
                backgroundColor: s.bgColor
                  ? {
                      r: s.bgColor['Rd  '],
                      g: s.bgColor['Grn '],
                      b: s.bgColor['Bl  '],
                      a: s.bgColor.alpha,
                    }
                  : { r: 0, g: 0, b: 0, a: 0 },
                topOutset: s.topOutset || 0,
                leftOutset: s.leftOutset || 0,
                bottomOutset: s.bottomOutset || 0,
                rightOutset: s.rightOutset || 0,
              });
            }),
          }));
      } else throw new Error(`Invalid slices version (${r})`);
    },
    (e, t, n) => {
      let { bounds: i, groupName: r, slices: o } = t.slices[n];
      ((0, L.writeUint32)(e, 6),
        (0, L.writeInt32)(e, i.top),
        (0, L.writeInt32)(e, i.left),
        (0, L.writeInt32)(e, i.bottom),
        (0, L.writeInt32)(e, i.right),
        (0, L.writeUnicodeString)(e, r),
        (0, L.writeUint32)(e, o.length));
      for (let a = 0; a < o.length; a++) {
        let c = o[a],
          { a: l, r: f, g: d, b: u } = c.backgroundColor;
        (c.backgroundColorType === 'none'
          ? (l = f = d = u = 0)
          : c.backgroundColorType === 'matte' && ((l = 0), (f = d = u = 255)),
          (0, L.writeUint32)(e, c.id),
          (0, L.writeUint32)(e, c.groupId),
          (0, L.writeUint32)(e, ad.indexOf(c.origin)),
          c.origin === 'layer' && (0, L.writeUint32)(e, c.associatedLayerId),
          (0, L.writeUnicodeString)(e, c.name || ''),
          (0, L.writeUint32)(e, ld.indexOf(c.type)),
          (0, L.writeInt32)(e, c.bounds.left),
          (0, L.writeInt32)(e, c.bounds.top),
          (0, L.writeInt32)(e, c.bounds.right),
          (0, L.writeInt32)(e, c.bounds.bottom),
          (0, L.writeUnicodeString)(e, c.url),
          (0, L.writeUnicodeString)(e, c.target),
          (0, L.writeUnicodeString)(e, c.message),
          (0, L.writeUnicodeString)(e, c.altTag),
          (0, L.writeUint8)(e, c.cellTextIsHTML ? 1 : 0),
          (0, L.writeUnicodeString)(e, c.cellText),
          (0, L.writeUint32)(e, _o.indexOf(c.horizontalAlignment)),
          (0, L.writeUint32)(e, _o.indexOf(c.verticalAlignment)),
          (0, L.writeUint8)(e, l),
          (0, L.writeUint8)(e, f),
          (0, L.writeUint8)(e, d),
          (0, L.writeUint8)(e, u));
      }
      let s = { bounds: od(i), slices: [] };
      (o.forEach(a => {
        let c = Object.assign(
          Object.assign(
            {
              sliceID: a.id,
              groupID: a.groupId,
              origin: J.ESliceOrigin.encode(a.origin),
              Type: J.ESliceType.encode(a.type),
              bounds: od(a.bounds),
            },
            a.name ? { 'Nm  ': a.name } : {}
          ),
          {
            url: a.url,
            null: a.target,
            Msge: a.message,
            altTag: a.altTag,
            cellTextIsHTML: a.cellTextIsHTML,
            cellText: a.cellText,
            horzAlign: J.ESliceHorzAlign.encode(a.horizontalAlignment),
            vertAlign: J.ESliceVertAlign.encode(a.verticalAlignment),
            bgColorType: J.ESliceBGColorType.encode(a.backgroundColorType),
          }
        );
        if (a.backgroundColorType === 'color') {
          let { r: l, g: f, b: d, a: u } = a.backgroundColor;
          c.bgColor = { 'Rd  ': l, 'Grn ': f, 'Bl  ': d, alpha: u };
        }
        ((c.topOutset = a.topOutset || 0),
          (c.leftOutset = a.leftOutset || 0),
          (c.bottomOutset = a.bottomOutset || 0),
          (c.rightOutset = a.rightOutset || 0),
          s.slices.push(c));
      }),
        (0, J.writeVersionAndDescriptor)(e, '', 'null', s, 'slices'));
    }
  );
  W(
    1064,
    e => e.pixelAspectRatio !== void 0,
    (e, t) => {
      if ((0, F.readUint32)(e) > 2) throw new Error('Invalid pixelAspectRatio version');
      t.pixelAspectRatio = { aspect: (0, F.readFloat64)(e) };
    },
    (e, t) => {
      ((0, L.writeUint32)(e, 2), (0, L.writeFloat64)(e, t.pixelAspectRatio.aspect));
    }
  );
  W(
    1041,
    e => e.iccUntaggedProfile !== void 0,
    (e, t) => {
      t.iccUntaggedProfile = !!(0, F.readUint8)(e);
    },
    (e, t) => {
      (0, L.writeUint8)(e, t.iccUntaggedProfile ? 1 : 0);
    }
  );
  W(
    1039,
    e => e.iccProfile !== void 0,
    (e, t, n) => {
      t.iccProfile = (0, F.readBytes)(e, n());
    },
    (e, t) => {
      (0, L.writeBytes)(e, t.iccProfile);
    }
  );
  W(
    1044,
    e => e.idsSeedNumber !== void 0,
    (e, t) => (t.idsSeedNumber = (0, F.readUint32)(e)),
    (e, t) => (0, L.writeUint32)(e, t.idsSeedNumber)
  );
  W(
    1038,
    e => e.colorSamplers !== void 0 && !e.colorSamplers.some(t => t.depth !== void 0),
    (e, t, n) => {
      var i;
      let r = (0, F.readUint32)(e);
      if (r !== 1) throw new Error(`Invalid color samplers version: ${r}`);
      if (!((i = t.colorSamplers) === null || i === void 0) && i.some(s => s.depth !== void 0))
        return (0, F.skipBytes)(e, n());
      let o = (0, F.readUint32)(e);
      t.colorSamplers = [];
      for (let s = 0; s < o && n() >= 10; s++) {
        (0, F.consumeMemory)(e, F.NODE_COST);
        let a = (0, F.readInt32)(e) / 16,
          c = (0, F.readInt32)(e) / 16,
          l = (0, F.readInt16)(e);
        t.colorSamplers.push({ x: c, y: a, colorSpace: l });
      }
    },
    (e, t) => {
      ((0, L.writeUint32)(e, 1), (0, L.writeUint32)(e, t.colorSamplers.length));
      for (let n of t.colorSamplers)
        ((0, L.writeInt32)(e, Math.round(n.y * 16)),
          (0, L.writeInt32)(e, Math.round(n.x * 16)),
          (0, L.writeInt16)(e, n.colorSpace));
    }
  );
  W(
    1073,
    e => e.colorSamplers !== void 0 && e.colorSamplers.some(t => t.depth !== void 0),
    (e, t, n) => {
      let i = (0, F.readUint32)(e);
      if (i < 1 || i > 3) throw new Error(`Invalid color samplers version: ${i}`);
      let r = (0, F.readUint32)(e);
      t.colorSamplers = [];
      for (let o = 0; o < r && n() >= 10; o++) {
        (0, F.consumeMemory)(e, F.NODE_COST);
        let s = i === 3 ? (0, F.readUint32)(e) : i,
          a = s === 1 ? (0, F.readInt32)(e) / 16 : (0, F.readFloat32)(e),
          c = s === 1 ? (0, F.readInt32)(e) / 16 : (0, F.readFloat32)(e),
          l = (0, F.readInt16)(e),
          f = i >= 2 ? (0, F.readInt16)(e) : 1;
        t.colorSamplers.push({ x: c, y: a, colorSpace: l, depth: f });
      }
    },
    (e, t) => {
      var n;
      ((0, L.writeUint32)(e, 3), (0, L.writeUint32)(e, t.colorSamplers.length));
      for (let i of t.colorSamplers)
        ((0, L.writeUint32)(e, 1),
          (0, L.writeInt32)(e, Math.round(i.y * 16)),
          (0, L.writeInt32)(e, Math.round(i.x * 16)),
          (0, L.writeInt16)(e, i.colorSpace),
          (0, L.writeInt16)(e, (n = i.depth) !== null && n !== void 0 ? n : 1));
    }
  );
  W(
    1022,
    e => e.quickMaskInfo !== void 0,
    (e, t) => {
      let n = (0, F.readUint16)(e),
        i = !!(0, F.readUint8)(e);
      t.quickMaskInfo = { channelId: n, initiallyEmpty: i };
    },
    (e, t) => {
      ((0, L.writeUint16)(e, t.quickMaskInfo.channelId),
        (0, L.writeUint8)(e, t.quickMaskInfo.initiallyEmpty ? 1 : 0));
    }
  );
  W(
    1074,
    e => e.measurementScale !== void 0,
    (e, t, n) => {
      t.measurementScale = (0, F.readBytes)(e, n());
    },
    (e, t) => {
      (0, L.writeBytes)(e, t.measurementScale);
    }
  );
  W(
    1042,
    e => e.effectsVisible !== void 0,
    (e, t) => {
      t.effectsVisible = !!(0, F.readUint8)(e);
    },
    (e, t) => {
      (0, L.writeUint8)(e, t.effectsVisible ? 1 : 0);
    }
  );
  W(
    1036,
    e => e.thumbnail !== void 0 || e.thumbnailRaw !== void 0,
    (e, t, n) => {
      let i = (0, F.readUint32)(e),
        r = (0, F.readUint32)(e),
        o = (0, F.readUint32)(e),
        s = (0, F.readUint32)(e);
      ((0, F.readUint32)(e), (0, F.readUint32)(e));
      let a = (0, F.readUint16)(e);
      if (((0, F.readUint16)(e), i === 0 && a === 24 && s >= r * 3 && s * o <= n())) {
        if (e.useRawThumbnail) {
          (e.logMissingFeatures &&
            e.log('Raw thumbnail data is not supported with useRawThumbnail option'),
            (0, F.skipBytes)(e, n()));
          return;
        }
        let f = (0, F.readBytes)(e, s * o),
          d = (0, vn.createImageData)(r, o);
        for (let u = 0, h = 0; u < o; u++)
          for (let p = 0, g = u * s; p < r; p++, g += 3, h += 4)
            ((d.data[h + 0] = f[g + 0]),
              (d.data[h + 1] = f[g + 1]),
              (d.data[h + 2] = f[g + 2]),
              (d.data[h + 3] = 255));
        ((t.thumbnail = (0, vn.imageDataToCanvas)(d)), (0, F.skipBytes)(e, n()));
        return;
      }
      if (i !== 1 || a !== 24) {
        (e.logMissingFeatures && e.log(`Invalid thumbnail data (format: ${i}, bitsPerPixel: ${a})`),
          (0, F.skipBytes)(e, n()));
        return;
      }
      let c = n(),
        l = (0, F.readBytes)(e, c);
      e.useRawThumbnail
        ? (t.thumbnailRaw = { width: r, height: o, data: l })
        : l.byteLength && (t.thumbnail = (0, vn.createCanvasFromData)(l, e));
    },
    (e, t) => {
      var n;
      let i = 0,
        r = 0,
        o = new Uint8Array(0);
      if (t.thumbnailRaw)
        ((i = t.thumbnailRaw.width), (r = t.thumbnailRaw.height), (o = t.thumbnailRaw.data));
      else
        try {
          let d =
            (n = t.thumbnail.toDataURL('image/jpeg', 1)) === null || n === void 0
              ? void 0
              : n.substring(23);
          d && ((o = (0, H1.toByteArray)(d)), (i = t.thumbnail.width), (r = t.thumbnail.height));
        } catch {}
      let s = 24,
        a = Math.floor((i * s + 31) / 32) * 4,
        c = 1,
        l = a * r * c,
        f = o.length;
      ((0, L.writeUint32)(e, 1),
        (0, L.writeUint32)(e, i),
        (0, L.writeUint32)(e, r),
        (0, L.writeUint32)(e, a),
        (0, L.writeUint32)(e, l),
        (0, L.writeUint32)(e, f),
        (0, L.writeUint16)(e, s),
        (0, L.writeUint16)(e, c),
        (0, L.writeBytes)(e, o));
    }
  );
  W(
    1057,
    e => e.versionInfo !== void 0,
    (e, t, n) => {
      if ((0, F.readUint32)(e) !== 1) throw new Error('Invalid versionInfo version');
      ((t.versionInfo = {
        hasRealMergedData: !!(0, F.readUint8)(e),
        writerName: (0, F.readUnicodeString)(e),
        readerName: (0, F.readUnicodeString)(e),
        fileVersion: (0, F.readUint32)(e),
      }),
        (0, F.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.versionInfo;
      ((0, L.writeUint32)(e, 1),
        (0, L.writeUint8)(e, n.hasRealMergedData ? 1 : 0),
        (0, L.writeUnicodeString)(e, n.writerName),
        (0, L.writeUnicodeString)(e, n.readerName),
        (0, L.writeUint32)(e, n.fileVersion));
    }
  );
  W(
    1058,
    e => e.exifData !== void 0,
    (e, t, n) => {
      t.exifData = (0, F.readBytes)(e, n());
    },
    (e, t) => {
      (0, L.writeBytes)(e, t.exifData);
    }
  );
  W(
    7e3,
    e => e.imageReadyVariables !== void 0,
    (e, t, n) => {
      t.imageReadyVariables = Ca(e, n());
    },
    (e, t) => {
      Aa(e, t.imageReadyVariables);
    }
  );
  W(
    7001,
    e => e.imageReadyDataSets !== void 0,
    (e, t, n) => {
      t.imageReadyDataSets = Ca(e, n());
    },
    (e, t) => {
      Aa(e, t.imageReadyDataSets);
    }
  );
  W(
    1088,
    e => e.pathSelectionState !== void 0,
    (e, t, n) => {
      let i = (0, J.readVersionAndDescriptor)(e);
      t.pathSelectionState = i.null;
    },
    (e, t) => {
      let n = { null: (0, J.pathSelectionStateToReference)(t.pathSelectionState) };
      (0, J.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  W(
    1025,
    e => e.workPath !== void 0,
    (e, t, n, { width: i, height: r }) => {
      ((t.workPath = { paths: [] }),
        (0, li.readVectorMask)(e, t.workPath, i, r, n()),
        (0, F.skipBytes)(e, n()));
    },
    (e, t, n, { width: i, height: r }) => {
      (0, li.writeVectorMask)(e, t.workPath, i, r);
    }
  );
  var Oa = 999;
  W(
    2e3,
    e => (e.savedPaths ? Math.min(e.savedPaths.length, Oa) : 0),
    (e, t, n, { signature: i, id: r, name: o, width: s, height: a }) => {
      var c, l;
      if (i !== '8BIM') {
        (e.logMissingFeatures && e.log(`Unhandled image resource: ${i} ${r}`),
          (0, F.skipBytes)(e, n()));
        return;
      }
      let f = (c = t.savedPaths) !== null && c !== void 0 ? c : (t.savedPaths = []),
        d = { name: hd(e, o), paths: [] };
      ((0, li.readVectorMask)(e, d, s, a, n()), (0, F.skipBytes)(e, n()));
      let u = (l = t.savedPathsOrigination) === null || l === void 0 ? void 0 : l[f.length];
      (u && (d.vectorOrigination = { keyDescriptorList: u }), f.push(d));
    },
    (e, t, n, { width: i, height: r }) => {
      (0, li.writeVectorMask)(e, t.savedPaths[n], i, r);
    },
    { keyCount: Oa, name: (e, t) => pd(e.savedPaths[t].name) }
  );
  W(
    3e3,
    e => {
      var t;
      return !!(!((t = e.savedPaths) === null || t === void 0) && t.some(n => n.vectorOrigination));
    },
    (e, t, n) => {
      ((0, J.readVersionAndDescriptor)(e).keyRootDescriptorList.forEach((r, o) => {
        var s, a;
        let c = (0, li.parseKeyDescriptorList)(r);
        if (!c.length) return;
        let l = (s = t.savedPaths) === null || s === void 0 ? void 0 : s[o];
        l
          ? (l.vectorOrigination = { keyDescriptorList: c })
          : (((a = t.savedPathsOrigination) !== null && a !== void 0
              ? a
              : (t.savedPathsOrigination = []))[o] = c);
      }),
        (0, F.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = {
        keyRootDescriptorList: t.savedPaths.slice(0, Oa).map(i => {
          var r, o;
          return (0, li.serializeKeyDescriptorList)(
            (o =
              (r = i.vectorOrigination) === null || r === void 0 ? void 0 : r.keyDescriptorList) !==
              null && o !== void 0
              ? o
              : []
          );
        }),
      };
      (0, J.writeVersionAndDescriptor)(e, '', 'null', n);
    },
    { name: () => 'OriginDataIRB' }
  );
  W(
    2999,
    e => e.clippingPath !== void 0,
    (e, t, n) => {
      let i = dd(e),
        r = (0, F.readFixedPoint32)(e);
      ((0, F.skipBytes)(e, n()), (t.clippingPath = { name: i, flatness: r }));
    },
    (e, t) => {
      (gd(e, t.clippingPath.name),
        (0, L.writeFixedPoint32)(e, t.clippingPath.flatness),
        (0, L.writeUint16)(e, 1));
    }
  );
  var cd = (0, vn.createEnum)('FrmD', 'auto', { auto: 'Auto', none: 'None', dispose: 'Disp' });
  function fd(e) {
    let t = [];
    return (
      e.outputSettings !== void 0 && t.push('mset'),
      e.animations !== void 0 && t.push('mani', 'mfri'),
      t
    );
  }
  W(
    4e3,
    e => fd(e).length,
    (e, t, n) => {
      let i = (0, F.readSignature)(e);
      if (i === 'mset')
        ((t.outputSettings = (0, J.readVersionAndDescriptor)(e, !0)), (0, F.skipBytes)(e, n()));
      else if (i === 'mfri') (0, F.skipBytes)(e, n());
      else if (i === 'mani')
        ((0, F.checkSignature)(e, 'IRFR'),
          (0, F.readSection)(e, 1, r => {
            for (; r() > 0;) {
              (0, F.checkSignature)(e, '8BIM');
              let o = (0, F.readSignature)(e);
              (0, F.readSection)(e, 1, s => {
                if (o === 'AnDs') {
                  let a = (0, J.readVersionAndDescriptor)(e);
                  ((t.animations = {
                    frames: a.FrIn.map(c => {
                      let l = {
                        id: c.FrID,
                        delay: (c.FrDl || 0) / 100,
                        dispose: c.FrDs ? cd.decode(c.FrDs) : 'auto',
                      };
                      return (
                        c.FrGA !== void 0 && (l.globalAngle = c.FrGA),
                        c.FrGL !== void 0 && (l.globalAltitude = c.FrGL),
                        l
                      );
                    }),
                    animations: a.FSts.map(c => ({
                      id: c.FsID,
                      frames: c.FsFr,
                      repeats: c.LCnt,
                      activeFrame: c.AFrm || 0,
                    })),
                  }),
                    a.AFSt !== void 0 && (t.animations.activeAnimation = a.AFSt),
                    (0, F.skipBytes)(e, s()));
                } else if (o === 'Roll') {
                  let a = (0, F.readBytes)(e, s());
                  e.logDevFeatures && e.log('#4000 Roll', a);
                } else
                  (e.logMissingFeatures && e.log('Unhandled subsection in #4000', o),
                    (0, F.skipBytes)(e, s()));
              });
            }
          }),
          (0, F.skipBytes)(e, n()));
      else if (i === 'mopt') {
        let r = (0, F.readBytes)(e, n());
        e.logDevFeatures && e.log('#4000 mopt', r);
      } else
        (e.logMissingFeatures && e.log(`Unhandled plug-in resource key: ${i}`),
          (0, F.skipBytes)(e, n()));
    },
    (e, t, n) => {
      var i, r;
      let o = fd(t)[n];
      if (o === 'mset')
        ((0, L.writeSignature)(e, 'mset'),
          (0, J.writeVersionAndDescriptor)(e, '', 'null', t.outputSettings, J.outputSettingsRoot));
      else if (o === 'mfri') {
        let s = t.animations;
        ((0, L.writeSignature)(e, 'mfri'),
          (0, L.writeUint32)(e, 2),
          (0, L.writeUint32)(e, 16),
          (0, L.writeUint32)(e, s.frames.length),
          (0, L.writeUint32)(
            e,
            (r = (i = s.animations[0]) === null || i === void 0 ? void 0 : i.activeFrame) !==
              null && r !== void 0
              ? r
              : 0
          ),
          (0, L.writeUint32)(e, s.animations.length),
          (0, L.writeUint32)(e, 0));
      } else
        o === 'mani' &&
          ((0, L.writeSignature)(e, 'mani'),
          (0, L.writeSignature)(e, 'IRFR'),
          (0, L.writeSection)(e, 1, () => {
            ((0, L.writeSignature)(e, '8BIM'),
              (0, L.writeSignature)(e, 'AnDs'),
              (0, L.writeSection)(e, 1, () => {
                let s = Object.assign(
                  Object.assign(
                    {},
                    t.animations.activeAnimation !== void 0
                      ? { AFSt: t.animations.activeAnimation }
                      : {}
                  ),
                  { FrIn: [], FSts: [] }
                );
                for (let a = 0; a < t.animations.frames.length; a++) {
                  let c = t.animations.frames[a],
                    l = { FrID: c.id };
                  (c.delay && (l.FrDl = Math.round(c.delay * 100)),
                    (l.FrDs = cd.encode(c.dispose)),
                    c.globalAngle !== void 0 && (l.FrGA = c.globalAngle),
                    c.globalAltitude !== void 0 && (l.FrGL = c.globalAltitude),
                    s.FrIn.push(l));
                }
                for (let a = 0; a < t.animations.animations.length; a++) {
                  let c = t.animations.animations[a],
                    l = {
                      FsID: c.id,
                      AFrm: c.activeFrame | 0,
                      FsFr: c.frames,
                      LCnt: c.repeats | 0,
                    };
                  s.FSts.push(l);
                }
                (0, J.writeVersionAndDescriptor)(e, '', 'null', s);
              }),
              (0, L.writeSignature)(e, '8BIM'),
              (0, L.writeSignature)(e, 'Roll'),
              (0, L.writeSection)(e, 1, () => {
                (0, L.writeZeros)(e, 8);
              }));
          }));
    },
    { keyCount: 1e3 }
  );
});
var vt = be(K => {
  'use strict';
  var Q1 =
    (K && K.__rest) ||
    function (e, t) {
      var n = {};
      for (var i in e)
        Object.prototype.hasOwnProperty.call(e, i) && t.indexOf(i) < 0 && (n[i] = e[i]);
      if (e != null && typeof Object.getOwnPropertySymbols == 'function')
        for (var r = 0, i = Object.getOwnPropertySymbols(e); r < i.length; r++)
          t.indexOf(i[r]) < 0 &&
            Object.prototype.propertyIsEnumerable.call(e, i[r]) &&
            (n[i[r]] = e[i[r]]);
      return n;
    };
  Object.defineProperty(K, '__esModule', { value: !0 });
  K.NODE_COST = K.supportedColorModes = void 0;
  K.getUtf8Decoder = Md;
  K.getUtf8StrictDecoder = iy;
  K.getGbkStrictDecoder = ry;
  K.decodeUtf8 = oy;
  K.createReader = ir;
  K.warnOrThrow = pt;
  K.readUint8 = Ce;
  K.peekUint8 = Od;
  K.readInt16 = xn;
  K.readUint16 = xe;
  K.readUint16LE = sy;
  K.readInt32 = Ge;
  K.readInt32LE = ay;
  K.readUint32 = Oe;
  K.readFloat32 = ly;
  K.readFloat64 = za;
  K.readFixedPoint32 = cy;
  K.readFixedPointPath32 = fy;
  K.readBytes = It;
  K.readSignature = rr;
  K.validSignatureAt = Cd;
  K.readPascalString = $a;
  K.readUnicodeString = Ad;
  K.readUnicodeStringWithLength = Ld;
  K.readUnicodeStringWithLengthLE = uy;
  K.readAsciiString = dy;
  K.skipBytes = Fe;
  K.checkSignature = Xa;
  K.readPsd = py;
  K.readLayerInfo = Ud;
  K.getCompositeImageData = Rd;
  K.getCompositeCanvas = wy;
  K.getLayerImageData = zd;
  K.getLayerMaskImageData = Bd;
  K.getLayerRealMaskImageData = jd;
  K.getLayerCanvas = vy;
  K.getLayerMaskCanvas = xy;
  K.getLayerRealMaskCanvas = ky;
  K.getFilterEffectsMaskImageData = Nd;
  K.getFilterEffectsMaskExtraImageData = Vd;
  K.getFilterEffectsMaskCanvas = Sy;
  K.getFilterEffectsMaskExtraCanvas = Iy;
  K.decodeLayerPixels = My;
  K.readGlobalLayerMaskInfo = $d;
  K.readAdditionalLayerInfo = Wa;
  K.readDataZip = Va;
  K.readDataRLE = vo;
  K.readSection = St;
  K.readWithinSection = Ka;
  K.readColor = zy;
  K.readPatternSafe = By;
  K.readPattern = qd;
  K.consumeMemory = kn;
  var Id = Zr(),
    $e = Tt(),
    ey = Qi(),
    ty = wa(),
    wd = Pa();
  K.supportedColorModes = [0, 1, 3, 2, 4];
  var ny = [
    'bitmap',
    'grayscale',
    'indexed',
    'RGB',
    'CMYK',
    '',
    '',
    'multichannel',
    'duotone',
    'lab',
  ];
  function tr(e) {
    let t = e.width * e.height * 4;
    for (let n = 0; n < t; n += 4) {
      let i = e.data[n];
      ((e.data[n + 1] = i), (e.data[n + 2] = i));
    }
  }
  function Ga(e, t) {
    try {
      return typeof TextDecoder < 'u' ? new TextDecoder(e, t) : null;
    } catch {
      return null;
    }
  }
  function Md(e) {
    return (
      e.utf8Decoder === void 0 && (e.utf8Decoder = Ga('utf-8', { ignoreBOM: !0 })),
      e.utf8Decoder
    );
  }
  function iy(e) {
    return (
      e.utf8StrictDecoder === void 0 &&
        (e.utf8StrictDecoder = Ga('utf-8', { ignoreBOM: !0, fatal: !0 })),
      e.utf8StrictDecoder
    );
  }
  function ry(e) {
    return (e.gbkDecoder === void 0 && (e.gbkDecoder = Ga('gbk', { fatal: !0 })), e.gbkDecoder);
  }
  function oy(e, t) {
    let n = t.byteLength > 1e3 ? Md(e) : null;
    return n ? n.decode(t) : (0, ty.decodeString)(t);
  }
  function ir(e, t, n) {
    return {
      view: new DataView(e, t, n),
      offset: 0,
      strict: !1,
      debug: !1,
      large: !1,
      globalAlpha: !1,
      log: console.log,
    };
  }
  function pt(e, t) {
    if (e.strict) throw new Error(t);
    e.debug && e.log(t);
  }
  function Ce(e) {
    return ((e.offset += 1), e.view.getUint8(e.offset - 1));
  }
  function Od(e) {
    return e.view.getUint8(e.offset);
  }
  function xn(e) {
    return ((e.offset += 2), e.view.getInt16(e.offset - 2, !1));
  }
  function xe(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !1));
  }
  function sy(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !0));
  }
  function Ge(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !1));
  }
  function ay(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !0));
  }
  function Oe(e) {
    return ((e.offset += 4), e.view.getUint32(e.offset - 4, !1));
  }
  function ly(e) {
    return ((e.offset += 4), e.view.getFloat32(e.offset - 4, !1));
  }
  function za(e) {
    return ((e.offset += 8), e.view.getFloat64(e.offset - 8, !1));
  }
  function cy(e) {
    return Ge(e) / 65536;
  }
  function fy(e) {
    return Ge(e) / (1 << 24);
  }
  function It(e, t) {
    if (!(t >= 0)) throw new Error(`Invalid length: ${t}`);
    let n = e.offset,
      i = e.view.byteLength;
    if (((e.offset += t), n + t > i)) {
      if ((pt(e, 'Reading bytes exceeding buffer length'), t > 100 * 1024 * 1024))
        throw new Error('Reading past end of file');
      kn(e, t);
      let r = new Uint8Array(t),
        o = Math.min(t, i - n);
      return (o > 0 && r.set(new Uint8Array(e.view.buffer, e.view.byteOffset + n, o)), r);
    } else return new Uint8Array(e.view.buffer, e.view.byteOffset + n, t);
  }
  function rr(e) {
    return Pd(e, 4);
  }
  function Cd(e, t) {
    let n =
      String.fromCharCode(e.view.getUint8(t)) +
      String.fromCharCode(e.view.getUint8(t + 1)) +
      String.fromCharCode(e.view.getUint8(t + 2)) +
      String.fromCharCode(e.view.getUint8(t + 3));
    return n == '8BIM' || n == '8B64';
  }
  function $a(e, t) {
    let n = Ce(e),
      i = n ? Pd(e, n) : '';
    for (; ++n % t;) e.offset++;
    return i;
  }
  function Ad(e) {
    let t = Oe(e);
    return Ld(e, t);
  }
  var er = 8192,
    Ha = 64;
  function Fd(e, t) {
    if (e.offset < 0 || e.offset + t > e.view.byteLength)
      throw new RangeError('Offset is outside the bounds of the DataView');
  }
  function Dd(e, t, n) {
    if (!(t > 0)) return '';
    Fd(e, t * 2);
    let i = e.view,
      r = e.offset,
      o = '';
    if (t <= Ha) {
      for (let a = 0; a < t; a++, r += 2) o += String.fromCharCode(i.getUint16(r, n));
      return (
        (e.offset = r),
        o.charCodeAt(o.length - 1) === 0 && (o = o.substring(0, o.length - 1)),
        o
      );
    }
    let s = new Uint16Array(Math.min(t, er));
    for (let a = 0; a < t; a += er) {
      let c = Math.min(er, t - a);
      for (let l = 0; l < c; l++, r += 2) s[l] = i.getUint16(r, n);
      o += String.fromCharCode.apply(null, c === s.length ? s : s.subarray(0, c));
    }
    return (
      (e.offset = r),
      o.charCodeAt(o.length - 1) === 0 && (o = o.substring(0, o.length - 1)),
      o
    );
  }
  function Ed(e) {
    let t = '';
    for (let n = 0; n < e.length; n += er)
      t += String.fromCharCode.apply(null, e.subarray(n, n + er));
    return t;
  }
  function Ld(e, t) {
    return Dd(e, t, !1);
  }
  function uy(e, t) {
    return Dd(e, t, !0);
  }
  function dy(e, t) {
    if (!(t > 0)) return '';
    if ((Fd(e, t), t <= Ha)) {
      let i = e.view,
        r = '';
      for (let o = 0, s = e.offset; o < t; o++, s++) r += String.fromCharCode(i.getUint8(s));
      return ((e.offset += t), r);
    }
    let n = Ed(new Uint8Array(e.view.buffer, e.view.byteOffset + e.offset, t));
    return ((e.offset += t), n);
  }
  function Fe(e, t) {
    e.offset += t;
  }
  function Xa(e, t, n) {
    let i = e.offset,
      r = rr(e);
    if (r !== t && r !== n) throw new Error(`Invalid signature: '${r}' at 0x${i.toString(16)}`);
  }
  function Pd(e, t) {
    let n = It(e, t);
    if (t > Ha) return Ed(n);
    let i = '';
    for (let r = 0; r < n.length; r++) i += String.fromCharCode(n[r]);
    return i;
  }
  function hy(e) {
    return e === '8BIM' || e === 'MeSa' || e === 'AgHg' || e === 'PHUT' || e === 'DCSR';
  }
  function py(e, t = {}) {
    var n;
    Xa(e, '8BPS');
    let i = xe(e);
    if (i !== 1 && i !== 2) throw new Error(`Invalid PSD file version: ${i}`);
    Fe(e, 6);
    let r = xe(e),
      o = Oe(e),
      s = Oe(e),
      a = xe(e),
      c = xe(e),
      l = i === 1 ? 3e4 : 3e5;
    if (s > l || o > l) throw new Error(`Invalid size: ${s}x${o}`);
    if (r < 1 || r > 57) throw new Error(`Invalid channel count: ${r}`);
    if (![1, 8, 16, 32].includes(a)) throw new Error(`Invalid bitsPerChannel: ${a}`);
    if (K.supportedColorModes.indexOf(c) === -1)
      throw new Error(`Color mode not supported: ${(n = ny[c]) !== null && n !== void 0 ? n : c}`);
    let f = { width: s, height: o, channels: r, bitsPerChannel: a, colorMode: c };
    (Object.assign(e, t), (e.large = i === 2), (e.globalAlpha = !1), (e.layersInGlobalInfo = !1));
    let d = e.imageResourcesWhitelist;
    ((e.imageResourcesWhitelistSet = d ? (d instanceof Set ? d : new Set(d)) : void 0),
      'totalMemoryLimit' in e || (e.totalMemoryLimit = 2 * 1024 * 1024 * 1024),
      St(e, 1, b => {
        if (b()) {
          if (c === 2) {
            if (b() != 768) throw new Error('Invalid color palette size');
            f.palette = [];
            for (let O = 0; O < 256; O++) f.palette.push({ r: Ce(e), g: 0, b: 0 });
            for (let O = 0; O < 256; O++) f.palette[O].g = Ce(e);
            for (let O = 0; O < 256; O++) f.palette[O].b = Ce(e);
          }
          Fe(e, b());
        }
      }));
    let u = {},
      h = 0;
    (St(e, 1, b => {
      for (; b() >= 12;) {
        let O = Hd(e, hy),
          A = xe(e),
          k = Ce(e),
          M = It(e, k);
        (Fe(e, (k + 1) % 2),
          St(e, 2, C => {
            let E = wd.resourceHandlersMap[A];
            if (E)
              if (
                (A === 1036 && !!e.skipThumbnail) ||
                !(0, wd.shouldReadResource)(E, e.imageResourcesWhitelistSet)
              )
                Fe(e, C());
              else
                try {
                  Ka(e, () =>
                    E.read(e, u, C, { signature: O, id: A, name: M, width: s, height: o })
                  );
                } catch (z) {
                  if (e.throwForMissingFeatures) throw z;
                  Fe(e, C());
                }
            else
              (e.logMissingFeatures && e.log(`Unhandled image resource: ${A} (${C()})`),
                Fe(e, C()));
          }));
      }
      ((h = b()), Fe(e, b()));
    }),
      h && !vd(e, e.offset) && vd(e, e.offset - h) && (e.offset -= h));
    let { layersGroup: p, layerGroupsEnabledId: g, savedPathsOrigination: m } = u,
      _ = Q1(u, ['layersGroup', 'layerGroupsEnabledId', 'savedPathsOrigination']);
    (Object.keys(_).length && (f.imageResources = _),
      St(
        e,
        1,
        b => {
          if (
            (St(
              e,
              2,
              O => {
                (Ud(e, f, u), Fe(e, O()));
              },
              void 0,
              e.large
            ),
            b() > 0)
          ) {
            let O = $d(e);
            O && (f.globalLayerMaskInfo = O);
          } else Fe(e, b());
          for (; b() > 0;) {
            for (; b() && Od(e) === 0;) Fe(e, 1);
            b() >= 12 ? Wa(e, f, f, u) : Fe(e, b());
          }
        },
        void 0,
        e.large
      ));
    let v = f.children && f.children.length;
    if (!(e.skipCompositeImageData && (e.skipLayerImageData || v)))
      if (e.useRawData) {
        let b = Math.min(e.offset, e.view.byteLength),
          O = new Uint8Array(e.view.buffer, e.view.byteOffset + b, e.view.byteLength - b);
        ((f.rawCompositeData = O),
          (f.rawCompositeDataInfo = { large: e.large, globalAlpha: e.globalAlpha }),
          e.layersInGlobalInfo && (f.rawCompositeDataInfo.layersInGlobalInfo = !0));
      } else {
        let b = Xd(e, f);
        e.useImageData ? (f.imageData = b) : (f.canvas = (0, $e.imageDataToCanvas)(b));
      }
    return f;
  }
  function Ud(e, t, n) {
    var i, r;
    let { layersGroup: o = [], layerGroupsEnabledId: s = [] } = n,
      a = xn(e);
    a < 0 && ((e.globalAlpha = !0), (a = -a));
    let c = [],
      l = [];
    for (let d = 0; d < a; d++) {
      let { layer: u, channels: h } = gy(e, t, n);
      (o[d] !== void 0 && (u.linkGroup = o[d]),
        s[d] !== void 0 && (u.linkGroupEnabled = !!s[d]),
        c.push(u),
        l.push(h));
    }
    for (let d = 0; d < a; d++) yy(e, t, c[d], l[d]);
    t.children || (t.children = []);
    let f = [t];
    for (let d = c.length - 1; d >= 0; d--) {
      let u = c[d],
        h = u.sectionDivider ? u.sectionDivider.type : 0;
      h === 1 || h === 2
        ? ((u.opened = h === 1),
          (u.children = []),
          delete u.canvas,
          delete u.imageData,
          !((i = u.sectionDivider) === null || i === void 0) &&
            i.key &&
            (u.blendMode =
              (r = $e.toBlendMode[u.sectionDivider.key]) !== null && r !== void 0
                ? r
                : u.blendMode),
          f[f.length - 1].children.unshift(u),
          f.push(u))
        : h === 3
          ? f.length > 1 && f.pop()
          : f[f.length - 1].children.unshift(u);
    }
  }
  function gy(e, t, n) {
    let i = {};
    if (((i.top = Ge(e)), (i.left = Ge(e)), (i.bottom = Ge(e)), (i.right = Ge(e)), !Ba(i, e)))
      throw new Error('Invalid layer size');
    let r = xe(e),
      o = [];
    for (let c = 0; c < r; c++) {
      let l = xn(e),
        f = Oe(e);
      if (e.large) {
        if (f !== 0) throw new Error('Sizes larger than 4GB are not supported');
        f = Oe(e);
      }
      o.push({ id: l, length: f });
    }
    Xa(e, '8BIM');
    let s = rr(e);
    if (!$e.toBlendMode[s]) {
      if (e.throwForMissingFeatures) throw new Error(`Invalid blend mode: '${s}'`);
      e.logMissingFeatures && e.log(`Unknown blend mode: '${s}', using normal blend mode`);
    }
    ((i.blendMode = $e.toBlendMode[s] || 'normal'),
      (i.opacity = Ce(e) / 255),
      (i.clipping = Ce(e) === 1));
    let a = Ce(e);
    return (
      (i.transparencyProtected = (a & 1) !== 0),
      (i.hidden = (a & 2) !== 0),
      a & 32 && (i.effectsOpen = !0),
      Fe(e, 1),
      St(e, 1, c => {
        _y(e, i);
        let l = by(e);
        for (l && (i.blendingRanges = l), i.name = $a(e, 1); c() > 4 && !Cd(e, e.offset);)
          e.offset++;
        for (; c() >= 12;) Wa(e, i, t, n);
        Fe(e, c());
      }),
      { layer: i, channels: o }
    );
  }
  function vd(e, t) {
    let n = e.large ? 8 : 4;
    if (t < 0 || t + n > e.view.byteLength) return !1;
    let i = e.large
      ? e.view.getUint32(t) * 4294967296 + e.view.getUint32(t + 4)
      : e.view.getUint32(t);
    return t + n + i <= e.view.byteLength;
  }
  function Ba(e, t) {
    let n = (e.right || 0) - (e.left || 0),
      i = (e.bottom || 0) - (e.top || 0),
      r = t.large ? 3e5 : 3e4;
    return n <= r && i <= r;
  }
  function _y(e, t) {
    return St(e, 1, n => {
      if (!n()) return;
      let i = {};
      if (
        ((t.mask = i),
        (i.top = Ge(e)),
        (i.left = Ge(e)),
        (i.bottom = Ge(e)),
        (i.right = Ge(e)),
        !Ba(i, e))
      )
        throw new Error('Invalid mask size');
      i.defaultColor = Ce(e);
      let r = Ce(e);
      if (
        ((i.positionRelativeToLayer = (r & 1) !== 0),
        (i.disabled = (r & 2) !== 0),
        (i.fromVectorData = (r & 8) !== 0),
        my(e, r, n()))
      ) {
        let o = {};
        t.realMask = o;
        let s = Ce(e);
        if (
          ((o.positionRelativeToLayer = (s & 1) !== 0),
          (o.disabled = (s & 2) !== 0),
          (o.fromVectorData = (s & 8) !== 0),
          (o.defaultColor = Ce(e)),
          (o.top = Ge(e)),
          (o.left = Ge(e)),
          (o.bottom = Ge(e)),
          (o.right = Ge(e)),
          !Ba(o, e))
        )
          throw new Error('Invalid realMask size');
      }
      if (r & 16) {
        let o = Ce(e);
        (o & 1 && (i.userMaskDensity = Ce(e) / 255),
          o & 2 && (i.userMaskFeather = za(e)),
          o & 4 && (i.vectorMaskDensity = Ce(e) / 255),
          o & 8 && (i.vectorMaskFeather = za(e)));
      }
      Fe(e, n());
    });
  }
  function Td(e) {
    return 1 + (e & 1 ? 1 : 0) + (e & 2 ? 8 : 0) + (e & 4 ? 1 : 0) + (e & 8 ? 8 : 0);
  }
  function xd(e, t, n) {
    if (n < 1) return !1;
    let i = e.getUint8(t);
    if (i === 0 || i & -16) return !1;
    let r = Td(i);
    if (n < r || n - r > 3) return !1;
    for (let o = r; o < n; o++) if (e.getUint8(t + o) !== 0) return !1;
    return !0;
  }
  function my(e, t, n) {
    if (n < 18) return !1;
    if (!(t & 16)) return !0;
    let { view: i, offset: r } = e;
    return xd(i, r, n)
      ? !1
      : xd(i, r + 18, n - 18)
        ? !0
        : n === 18 || n - 18 >= Td(i.getUint8(r + 18));
  }
  function mo(e) {
    return [Ce(e), Ce(e), Ce(e), Ce(e)];
  }
  function by(e) {
    return St(e, 1, t => {
      let n = mo(e),
        i = mo(e),
        r = [];
      for (; t() > 0;) {
        let o = mo(e),
          s = mo(e);
        r.push({ sourceRange: o, destRange: s });
      }
      return { compositeGrayBlendSource: n, compositeGraphBlendDestinationRange: i, ranges: r };
    });
  }
  function yy(e, t, n, i) {
    if (e.skipLayerImageData) return;
    let { colorMode: r = 3, bitsPerChannel: o = 8 } = t;
    n.rawData = { colorMode: r, bitsPerChannel: o, channels: [], large: e.large };
    for (let s of i) {
      let a = e.offset,
        c = 0,
        l;
      if (s.length >= 2) {
        if (
          ((c = xe(e)),
          c > 3 && ((e.offset -= 1), (c = xe(e))),
          c > 3 && ((e.offset -= 4), (c = xe(e))),
          c > 3)
        )
          throw new Error(`Invalid compression: ${c}`);
        s.length > 2 && (l = It(e, s.length - 2));
      }
      ((e.offset = a + s.length), n.rawData.channels.push({ id: s.id, compression: c, data: l }));
    }
    if (!e.useRawData)
      try {
        Gd(n, e);
      } catch (s) {
        if (e.throwForMissingFeatures || s.message === 'Exceeded memory limit') throw s;
        (e.logMissingFeatures && e.log(`Failed to decode layer image data: ${s.message}`),
          delete n.rawData);
      }
  }
  function nr({ data: e }, t) {
    let n = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255,
      i = (t ? 4 : 3) | 0,
      r = e.length | 0,
      o = (t ? 5 : 4) | 0;
    for (let s = i; s < r; s = (s + o) | 0) e[s] = n;
  }
  function Rd(e) {
    let t = e.rawCompositeData;
    if (!t) return;
    let n = ir(t.buffer, t.byteOffset, t.byteLength),
      i = e.rawCompositeDataInfo;
    return (
      i &&
        ((n.large = i.large),
        (n.globalAlpha = i.globalAlpha),
        (n.layersInGlobalInfo = !!i.layersInGlobalInfo)),
      Xd(n, e)
    );
  }
  function wy(e) {
    return ui(Rd(e));
  }
  function zd(e) {
    return ci(e, rt.Layer, !1, void 0);
  }
  function Bd(e) {
    return ci(e, rt.Mask, !1, void 0);
  }
  function jd(e) {
    return ci(e, rt.RealMask, !1, void 0);
  }
  function vy(e) {
    return ui(zd(e));
  }
  function xy(e) {
    return ui(Bd(e));
  }
  function ky(e) {
    return ui(jd(e));
  }
  function Nd(e) {
    let { depth: t, channels: n, colorMode: i = 3 } = e,
      r = Math.max(0, e.right - e.left),
      o = Math.max(0, e.bottom - e.top);
    if (!r || !o) return;
    let s = i === 4;
    if (s && t !== 8 && t !== 16) throw new Error('bitsPerChannel not supported');
    let a = s ? 5 : 4,
      c = n.length - 1,
      l = Math.min(s ? 4 : i === 1 ? 1 : 3, n.length - 2),
      f = on(r, o, t, a, void 0);
    for (let d = 0; d < n.length; d++) {
      let u = n[d];
      u && (d < l ? ja(u, f, r, o, t, d, a) : d === c && ja(u, f, r, o, t, a - 1, a));
    }
    if ((i === 1 && tr(f), n[c] || nr(f, s), s)) {
      let d = f;
      ((f = on(d.width, d.height, t, 4, void 0)), yo(d, f, !1));
    }
    return f;
  }
  function Vd(e) {
    let { extra: t, depth: n } = e;
    if (!t) return;
    let i = Math.max(0, t.right - t.left),
      r = Math.max(0, t.bottom - t.top);
    if (!i || !r) return;
    let o = on(i, r, n, 4, void 0);
    return (ja(t, o, i, r, n, 0, 4), tr(o), nr(o, !1), o);
  }
  function Sy(e) {
    return ui(Nd(e));
  }
  function Iy(e) {
    return ui(Vd(e));
  }
  function ja({ compressionMode: e, data: t }, n, i, r, o, s, a) {
    let c = ir(t.buffer, t.byteOffset, t.byteLength);
    Na(c, t.byteLength, n, e, i, r, o, s, !0, a);
  }
  function ui(e) {
    return e && (0, $e.imageDataToCanvas)(e);
  }
  function Ua(e, t, n) {
    t && (n ? (e.imageData = t) : (e.canvas = (0, $e.imageDataToCanvas)(t)));
  }
  function My(e, t) {
    Gd(e, { useImageData: t });
  }
  function Gd(e, t) {
    var n, i, r;
    let { throwForMissingFeatures: o, useImageData: s } = t,
      a = ci(e, rt.Layer, o, t.totalMemoryLimit, t);
    if (
      (Ua(e, a, s),
      t.totalMemoryLimit !== void 0 &&
        (t.totalMemoryLimit -= (n = a?.data.byteLength) !== null && n !== void 0 ? n : 0),
      e.mask)
    ) {
      let c = ci(e, rt.Mask, o, t.totalMemoryLimit, t);
      (Ua(e.mask, c, s),
        t.totalMemoryLimit !== void 0 &&
          (t.totalMemoryLimit -= (i = c?.data.byteLength) !== null && i !== void 0 ? i : 0));
    }
    if (e.realMask) {
      let c = ci(e, rt.RealMask, o, t.totalMemoryLimit, t);
      (Ua(e.realMask, c, s),
        t.totalMemoryLimit !== void 0 &&
          (t.totalMemoryLimit -= (r = c?.data.byteLength) !== null && r !== void 0 ? r : 0));
    }
    delete e.rawData;
  }
  var rt;
  (function (e) {
    ((e[(e.Layer = 0)] = 'Layer'), (e[(e.Mask = 1)] = 'Mask'), (e[(e.RealMask = 2)] = 'RealMask'));
  })(rt || (rt = {}));
  function ci(e, t, n, i, r) {
    var o;
    if (!e.rawData) return;
    let { colorMode: s, bitsPerChannel: a, channels: c, large: l } = e.rawData,
      f = Math.max(0, (e.right || 0) - (e.left || 0)),
      d = Math.max(0, (e.bottom || 0) - (e.top || 0)),
      u = s === 4,
      h,
      p,
      g = !1;
    if (f && d && t === rt.Layer)
      if (u) {
        if (a !== 8 && a !== 16) throw new Error('bitsPerChannel not supported');
        h = on(f, d, a, 5, i);
      } else h = on(f, d, a, 4, i);
    for (let { id: m, compression: _, data: v } of c) {
      if (!v) continue;
      let w = ir(v.buffer, v.byteOffset, v.byteLength);
      if (
        ((w.debug = !!r?.debug),
        r?.log && (w.log = r.log),
        i !== void 0 &&
          (w.totalMemoryLimit = Math.max(
            0,
            i - ((o = h?.data.byteLength) !== null && o !== void 0 ? o : 0)
          )),
        m === -2 || m === -3)
      ) {
        if ((m === -2 && t !== rt.Mask) || (m === -3 && t !== rt.RealMask)) continue;
        let b = m === -2 ? e.mask : e.realMask;
        if (!b) throw new Error(`Missing layer ${m === -2 ? 'mask' : 'real mask'} data`);
        let O = Math.max(0, (b.right || 0) - (b.left || 0)),
          A = Math.max(0, (b.bottom || 0) - (b.top || 0));
        O &&
          A &&
          ((p = on(O, A, a, 4, i)),
          i !== void 0 &&
            (w.totalMemoryLimit = Math.max(0, w.totalMemoryLimit - p.data.byteLength)),
          Na(w, v.byteLength, p, _, O, A, a, 0, l, 4),
          tr(p),
          nr(p, !1));
      } else {
        if (t !== rt.Layer) continue;
        let b = (0, $e.offsetForChannel)(m, u),
          O = h;
        if (b < 0 && ((O = void 0), n)) throw new Error(`Channel not supported: ${m}`);
        Na(w, v.byteLength, O, _, f, d, a, b, l, u ? 5 : 4);
      }
      m === -1 && (g = !0);
    }
    if (h && (s === 1 && tr(h), g || nr(h, u), u)) {
      let m = h,
        _ = i === void 0 ? void 0 : Math.max(0, i - m.data.byteLength);
      ((h = on(m.width, m.height, a, 4, _)), yo(m, h, !1));
    }
    return t === rt.Layer ? h : p;
  }
  function Na(e, t, n, i, r, o, s, a, c, l) {
    if (t)
      if (i === 0) {
        t !== r * o * Math.floor(s / 8) &&
          pt(e, `Invalid length (${t}, ${r * o * Math.floor(s / 8)})`);
        let f = It(e, t);
        Wd(f, n, s, l, a);
      } else if (i === 1) vo(e, n, r, o, s, l, [a], c);
      else if (i === 2) {
        let f = It(e, t);
        Va(f, n, r, o, s, l, a, !1, e);
      } else if (i === 3) {
        let f = It(e, t);
        Va(f, n, r, o, s, l, a, !0, e);
      } else throw new Error(`Invalid Compression type: ${i}`);
  }
  function $d(e) {
    return St(e, 1, t => {
      if (!t()) return;
      let n = xe(e),
        i = xe(e),
        r = xe(e),
        o = xe(e),
        s = xe(e),
        a = Math.min(xe(e), 100) / 100,
        c = Ce(e);
      return (
        Fe(e, t()),
        {
          overlayColorSpace: n,
          colorSpace1: i,
          colorSpace2: r,
          colorSpace3: o,
          colorSpace4: s,
          opacity: a,
          kind: c,
        }
      );
    });
  }
  var Oy = [0, 1, -1, 2, -2, 3, -3, 4, -4];
  function Hd(e, t) {
    let n = e.offset,
      i = '';
    for (let r of Oy) {
      try {
        ((e.offset = n + r), (i = rr(e)));
      } catch {}
      if (t(i)) break;
    }
    if (!t(i)) throw new Error(`Invalid signature: '${i}' at 0x${n.toString(16)}`);
    return i;
  }
  function Cy(e) {
    return e === '8BIM' || e === '8B64';
  }
  function Wa(e, t, n, i) {
    let r = Hd(e, Cy),
      o = rr(e),
      s = r === '8B64' || (e.large && $e.largeAdditionalInfoKeys.indexOf(o) !== -1);
    if (e.large && r === '8BIM' && $e.largeAdditionalInfoKeysObserved.indexOf(o) !== -1) {
      let a = e.offset + 8 <= e.view.byteLength ? e.view.getUint32(e.offset + 4) : 0,
        c = a === 943868237 || a === 943863348;
      s = e.view.getUint32(e.offset) === 0 && !c;
    }
    St(
      e,
      2,
      a => {
        let c = ey.infoHandlersMap[o];
        (c
          ? Ka(e, () => c.read(e, t, a, n, i))
          : (e.logMissingFeatures &&
              o !== 'GenI' &&
              o !== 'OCIO' &&
              o !== 'CAI ' &&
              e.log(`Unhandled additional info: ${o}`),
            Fe(e, a())),
          a() &&
            (e.logMissingFeatures && e.log(`Unread ${a()} bytes left for additional info: ${o}`),
            Fe(e, a())));
      },
      !1,
      s
    );
  }
  function on(e, t, n, i, r) {
    let o = e * t * i * Math.max(1, n / 8);
    if (r !== void 0 && o > r) throw new Error('Exceeded memory limit');
    if (n === 1 || n === 8)
      return i === 4
        ? (0, $e.createImageData)(e, t)
        : { width: e, height: t, data: new Uint8ClampedArray(e * t * i) };
    if (n === 16) return { width: e, height: t, data: new Uint16Array(e * t * i) };
    if (n === 32) return { width: e, height: t, data: new Float32Array(e * t * i) };
    throw new Error(`Invalid bitDepth (${n})`);
  }
  function Xd(e, t) {
    var n, i, r;
    let o = xe(e),
      s = (n = t.bitsPerChannel) !== null && n !== void 0 ? n : 8,
      { width: a, height: c } = t;
    if (K.supportedColorModes.indexOf(t.colorMode) === -1)
      throw new Error(`Color mode not supported: ${t.colorMode}`);
    if (o !== 0 && o !== 1 && o !== 2 && o !== 3)
      throw new Error(`Compression type not supported: ${o}`);
    let l = on(a, c, s, 4, e.totalMemoryLimit);
    switch (
      (e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit -= l.data.byteLength),
      (0, $e.resetImageData)(l),
      t.colorMode)
    ) {
      case 0: {
        if (s !== 1) throw new Error('Invalid bitsPerChannel for bitmap color mode');
        let f = Math.ceil(a / 8),
          d;
        (o === 0
          ? (d = It(e, f * c))
          : ((d = new Uint8Array(f * c)), bo(e, o, { data: d, width: f, height: c }, 8, 1, [0])),
          (0, $e.decodeBitmap)(d, l.data, a, c));
        break;
      }
      case 3:
      case 1: {
        let f = t.colorMode === 1 ? 1 : 3,
          d = Ta(e, t, f, 3);
        (bo(e, o, l, s, 4, d), t.colorMode === 1 && tr(l));
        break;
      }
      case 2: {
        if (s !== 8) throw new Error('bitsPerChannel not supported');
        if (!t.palette) throw new Error('Missing color palette');
        let f = Ta(e, t, 1, -1),
          d = { width: a, height: c, data: new Uint8Array(a * c) };
        (bo(e, o, d, 8, 1, f),
          Ey(
            d,
            l,
            t.palette,
            (r = (i = t.imageResources) === null || i === void 0 ? void 0 : i.transparencyIndex) !==
              null && r !== void 0
              ? r
              : -1
          ));
        break;
      }
      case 4: {
        if (s !== 8 && s !== 16) throw new Error('bitsPerChannel not supported');
        let f = Ta(e, t, 4, 4),
          d = on(a, c, s, 5, e.totalMemoryLimit);
        (nr(d, !0), bo(e, o, d, s, 5, f), yo(d, l, !!e.globalAlpha));
        break;
      }
      default:
        throw new Error(`Color mode not supported: ${t.colorMode}`);
    }
    return (e.globalAlpha && t.colorMode !== 4 && Dy(l), l);
  }
  function Ta(e, t, n, i) {
    var r, o, s;
    let a = (r = t.channels) !== null && r !== void 0 ? r : n + (e.globalAlpha ? 1 : 0);
    if (a < n) throw new Error(`Invalid channel count: ${a}`);
    let c =
        (s = (o = t.imageResources) === null || o === void 0 ? void 0 : o.alphaChannelNames) !==
          null && s !== void 0
          ? s
          : [],
      l = c.length,
      f = !!e.layersInGlobalInfo && c[0] === 'Transparency' && l === a - n,
      d = e.globalAlpha || f || a - n > l,
      u = [];
    for (let h = 0; h < a; h++) h < n ? u.push(h) : h === n && d && i >= 0 ? u.push(i) : u.push(-1);
    return u;
  }
  function bo(e, t, n, i, r, o) {
    if (t === 0) {
      let s = n.width * n.height * or(i);
      for (let a of o) a < 0 ? Fe(e, s) : Wd(It(e, s), n, i, r, a);
    } else if (t === 1) vo(e, n, n.width, n.height, i, r, o, e.large);
    else if (t === 2 || t === 3) Ay(e, n, i, r, o, t === 3);
    else throw new Error(`Compression not supported: ${t}`);
  }
  function Ay(e, t, n, i, r, o) {
    let { width: s, height: a } = t,
      c = or(n),
      l = s * a * c;
    wo(t.data, c);
    let f = It(e, Math.max(0, e.view.byteLength - e.offset));
    kn(e, l);
    try {
      let d = new Uint8Array(l);
      for (let u = 0, h = 0; u < r.length && h < f.length; u++) {
        u && d.fill(0);
        let p = Kd(f.subarray(h), d);
        if (u === 0 && p.overflow) {
          Fy(e, f, t, c, i, r, o);
          return;
        }
        (p.overflow
          ? pt(e, zn.message)
          : p.complete || pt(e, 'Invalid zip data: unexpected end of data'),
          r[u] >= 0 && Za(d, t, s, a, c, i, r[u], o),
          (h += p.length));
      }
    } finally {
      fi(e, l);
    }
  }
  function Fy(e, t, n, i, r, o, s) {
    let { width: a, height: c } = n,
      l = a * c * i,
      f = l * o.length;
    kn(e, f);
    try {
      let d = new Uint8Array(f),
        u = Kd(t, d);
      u.overflow
        ? pt(e, zn.message)
        : u.complete || pt(e, 'Invalid zip data: unexpected end of data');
      for (let h = 0; h < o.length; h++) {
        if (o[h] < 0) continue;
        let p = d.subarray(h * l, (h + 1) * l);
        Za(p, n, a, c, i, r, o[h], s);
      }
    } finally {
      fi(e, f);
    }
  }
  function Dy({ data: e, width: t, height: n }) {
    let i = t * n * 4;
    if (e instanceof Float32Array)
      for (let r = 0; r < i; r += 4) {
        let o = e[r + 3];
        if (o > 0 && o < 1) {
          let s = 1 / o,
            a = 1 - s;
          for (let c = 0; c < 3; c++) {
            let l = e[r + c] * s + a;
            e[r + c] = l < 0 ? 0 : l;
          }
        }
      }
    else if (e instanceof Uint16Array)
      for (let r = 0; r < i; r += 4) {
        let o = e[r + 3];
        if (o !== 0 && o !== 65535) {
          let s = 65535 / o,
            a = 65535 * (1 - s);
          for (let c = 0; c < 3; c++) {
            let l = Math.round(e[r + c] * s + a);
            e[r + c] = l < 0 ? 0 : l > 65535 ? 65535 : l;
          }
        }
      }
    else
      for (let r = 0; r < i; r += 4) {
        let o = e[r + 3];
        if (o != 0 && o != 255) {
          let a = 1 / (o / 255),
            c = 255 * (1 - a);
          ((e[r + 0] = e[r + 0] * a + c),
            (e[r + 1] = e[r + 1] * a + c),
            (e[r + 2] = e[r + 2] * a + c));
        }
      }
  }
  function Ra(e, t) {
    return ((e = Math.round(e * (t / 255))), e <= 0 ? 0 : e >= t ? t : e);
  }
  function yo(e, t, n) {
    let i = t.width * t.height * 4,
      r = e.data,
      o = t.data,
      s = r instanceof Uint16Array ? 65535 : 255,
      a = o instanceof Uint16Array ? 65535 : 255,
      c = [0, 0, 0];
    for (let l = 0, f = 0; f < i; l += 5, f += 4) {
      let d = r[l + 4],
        u = 1 - r[l] / s,
        h = 1 - r[l + 1] / s,
        p = 1 - r[l + 2] / s,
        g = 1 - r[l + 3] / s;
      if (n && d > 0 && d < s) {
        let m = s / d;
        ((u = Math.min(1, u * m)),
          (h = Math.min(1, h * m)),
          (p = Math.min(1, p * m)),
          (g = Math.min(1, g * m)));
      }
      ((0, $e.cmykToRgbValues)(u, h, p, g, c),
        (o[f] = Ra(c[0], a)),
        (o[f + 1] = Ra(c[1], a)),
        (o[f + 2] = Ra(c[2], a)),
        (o[f + 3] = s === a ? d : Math.round((d * a) / s)));
    }
  }
  function Ey(e, t, n, i) {
    let r = e.width * e.height,
      o = e.data,
      s = t.data;
    for (let a = 0, c = 0; a < r; a++, c += 4) {
      let l = o[a],
        f = n[l];
      ((s[c + 0] = f.r), (s[c + 1] = f.g), (s[c + 2] = f.b), (s[c + 3] = l === i ? 0 : 255));
    }
  }
  function or(e) {
    switch (e) {
      case 1:
      case 8:
        return 1;
      case 16:
        return 2;
      case 32:
        return 4;
      default:
        throw new Error(`Invalid bitDepth (${e})`);
    }
  }
  function wo(e, t) {
    if (e.BYTES_PER_ELEMENT !== t) throw new Error('Invalid array types');
  }
  function Wd(e, t, n, i, r) {
    let o = or(n);
    if (!t || r < 0 || r >= i) return;
    let s = t.data;
    wo(s, o);
    let a = Math.min(t.width * t.height, Math.floor(e.byteLength / o)) | 0;
    if (o === 1) for (let c = 0, l = r | 0; c < a; c++, l = (l + i) | 0) s[l] = e[c];
    else if (o === 2)
      for (let c = 0, l = 0, f = r | 0; c < a; c++, l += 2, f = (f + i) | 0)
        s[f] = (e[l] << 8) | e[l + 1];
    else {
      let c = new DataView(e.buffer, e.byteOffset, e.byteLength);
      for (let l = 0, f = 0, d = r | 0; l < a; l++, f += 4, d = (d + i) | 0)
        s[d] = c.getFloat32(f, !1);
    }
  }
  function Ly(e, t, n) {
    for (let i = 0; i < n; i++) {
      let r = i * t;
      for (let o = 1, s = r + 1; o < t; o++, s++) e[s] = e[s - 1] + e[s];
    }
  }
  var zn = new Error('Decompressed data exceeds expected size');
  function Zd(e, t, n, i = !1) {
    let r = new Uint8Array(t),
      o = 0,
      s = !1,
      a = new Id.Inflate({ chunkSize: Math.max(1024, Math.min(t, 65536)), raw: i });
    ((a.onData = c => {
      let l = c,
        f = Math.min(l.length, t - o);
      if ((f > 0 && r.set(f === l.length ? l : l.subarray(0, f), o), (o += f), f < l.length))
        throw ((s = !0), zn);
    }),
      (a.onEnd = c => {
        var l;
        ((a.err = c), (a.msg = ((l = a.strm) === null || l === void 0 ? void 0 : l.msg) || ''));
      }));
    try {
      a.push(e, !0);
    } catch (c) {
      if (c !== zn) throw c;
    }
    if (s) n && pt(n, zn.message);
    else {
      if (a.err && a.msg === 'incorrect data check' && !i)
        return (n && pt(n, `Invalid zip data: ${a.msg}`), Zd(e.subarray(2), t, n, !0));
      if (a.err) throw new Error(`Invalid zip data: ${a.msg}`);
    }
    return r;
  }
  function Kd(e, t) {
    let n = e[0],
      i = e[1];
    if (e.length < 2 || (n & 15) !== 8 || ((n << 8) | i) % 31 !== 0 || (i & 32) !== 0)
      throw new Error('Invalid zip data: incorrect header check');
    let r = 0,
      o = !1,
      s = !1,
      a = 0,
      c = new Id.Inflate({ chunkSize: Math.max(1024, Math.min(t.length, 65536)), raw: !0 });
    ((c.onData = l => {
      let f = l,
        d = Math.min(f.length, t.length - r);
      if ((d > 0 && t.set(d === f.length ? f : f.subarray(0, d), r), (r += d), d < f.length))
        throw ((o = !0), zn);
    }),
      (c.onEnd = l => {
        var f, d, u;
        ((c.err = l),
          (c.msg = ((f = c.strm) === null || f === void 0 ? void 0 : f.msg) || ''),
          (s = !0),
          (a =
            (u = (d = c.strm) === null || d === void 0 ? void 0 : d.next_in) !== null &&
            u !== void 0
              ? u
              : 0));
      }));
    try {
      c.push(e.subarray(2), !0);
    } catch (l) {
      if (l !== zn) throw l;
    }
    if (o) return { length: e.length, complete: !1, overflow: o };
    if (c.err) throw new Error(`Invalid zip data: ${c.msg}`);
    return s
      ? { length: Math.min(e.length, 2 + a + 4), complete: !0, overflow: o }
      : { length: e.length, complete: !1, overflow: o };
  }
  function Va(e, t, n, i, r, o, s, a, c) {
    let l = or(r);
    if (!t || s < 0 || s >= o) return;
    wo(t.data, l);
    let f = n * i * l;
    c && kn(c, f);
    try {
      Za(Zd(e, f, c), t, n, i, l, o, s, a);
    } finally {
      c && fi(c, f);
    }
  }
  function Za(e, t, n, i, r, o, s, a) {
    let c = t.data;
    if (r === 1)
      for (let l = 0, f = 0; l < i; l++) {
        let d = 0;
        for (let u = 0, h = s + l * n * o; u < n; u++, f++, h += o) {
          let p = e[f];
          (a && (p = d = (d + p) & 255), (c[h] = p));
        }
      }
    else if (r === 2)
      for (let l = 0, f = 0; l < i; l++) {
        let d = 0;
        for (let u = 0, h = s + l * n * o; u < n; u++, f += 2, h += o) {
          let p = (e[f] << 8) | e[f + 1];
          (a && (p = d = (d + p) & 65535), (c[h] = p));
        }
      }
    else {
      let l = new Uint32Array(c.buffer, c.byteOffset, c.length);
      if (a) {
        Ly(e, n * 4, i);
        for (let f = 0, d = s; f < i; f++) {
          let u = n * 4 * f;
          for (let h = 0; h < n; h++, u++, d += o) {
            let p = u + n,
              g = p + n,
              m = g + n;
            l[d] = ((e[u] << 24) | (e[p] << 16) | (e[g] << 8) | e[m]) >>> 0;
          }
        }
      } else {
        let f = new DataView(e.buffer, e.byteOffset, e.byteLength);
        for (let d = 0, u = 0, h = s, p = n * i; d < p; d++, u += 4, h += o)
          l[h] = f.getUint32(u, !1);
      }
    }
  }
  function Py(e, t, n, i, r) {
    let o = 0;
    for (; t < n && o < r;) {
      let s = e[t++];
      if (s > 128) {
        if (t >= n) break;
        let a = e[t++],
          c = 257 - s;
        (c > r - o && (c = r - o), i.fill(a, o, o + c), (o += c));
      } else if (s < 128) {
        let a = s + 1;
        for (a > r - o && (a = r - o), a > n - t && (a = n - t); a > 0; a--) i[o++] = e[t++];
      }
    }
    return o;
  }
  function Uy(e, t, n, i, r, o, s, a, c) {
    let l = e.length | 0;
    for (let f = 0; f < o; f++, n++) {
      let d = (i < l ? i : l) | 0;
      i += t[n];
      let u = (i < l ? i : l) | 0,
        h = (a + f * r * c) | 0,
        p = 0;
      for (; d < u && p < r;) {
        let g = e[d++] | 0;
        if (g > 128) {
          if (d >= u) break;
          let m = e[d++] | 0,
            _ = (257 - g) | 0;
          (_ > r - p && (_ = (r - p) | 0), (p = (p + _) | 0));
          for (let v = (h + _ * c) | 0; h < v; h = (h + c) | 0) s[h] = m;
        } else if (g < 128) {
          let m = (g + 1) | 0;
          (m > r - p && (m = (r - p) | 0), m > u - d && (m = (u - d) | 0), (p = (p + m) | 0));
          for (let _ = (d + m) | 0; d < _; d = (d + 1) | 0, h = (h + c) | 0) s[h] = e[d];
        }
      }
    }
  }
  function Ty(e, t, n, i, r, o) {
    if (n === 2) for (let s = 0, a = 0; s < t; s++, a += 2, r += o) i[r] = (e[a] << 8) | e[a + 1];
    else {
      let s = new DataView(e.buffer, e.byteOffset, e.byteLength);
      for (let a = 0, c = 0; a < t; a++, c += 4, r += o) i[r] = s.getFloat32(c, !1);
    }
  }
  function Ry(e, t, n, i, r, o, s, a, c, l, f) {
    let d = e.length,
      u = r * l;
    for (let h = 0; h < o; h++, n++) {
      let p = i < d ? i : d;
      i += t[n];
      let g = i < d ? i : d;
      if (p >= g) continue;
      let m = Py(e, p, g, f, u);
      Ty(f, Math.floor(m / l), l, s, a + h * r * c, c);
    }
  }
  function vo(e, t, n, i, r, o, s, a) {
    let c = t && t.data,
      l = s.length * i,
      d = l * (a ? 4 : 2),
      u = e.view.byteLength,
      h = or(r),
      p;
    kn(e, d);
    try {
      if (e.offset + d > u) throw new Error('RLE row lengths exceed buffer length');
      p = a ? new Uint32Array(l) : new Uint16Array(l);
      let v = 0;
      if (a) for (let w = 0; w < l; w++) v += p[w] = Oe(e);
      else for (let w = 0; w < l; w++) v += p[w] = xe(e);
      (v > u - e.offset && pt(e, 'RLE data exceeds buffer length'), c && wo(c, h));
    } catch (v) {
      throw (fi(e, d), v);
    }
    let g = new Uint8Array(e.view.buffer, e.view.byteOffset, u),
      m = c && h > 1 ? new Uint8Array(n * h) : void 0,
      _ = e.offset;
    for (let v = 0, w = 0; v < s.length; v++, w += i) {
      let b = s[v] | 0,
        O = _;
      for (let A = 0; A < i; A++) _ += p[w + A];
      c &&
        b >= 0 &&
        b < o &&
        (h === 1 ? Uy(g, p, w, O, n, i, c, b, o) : Ry(g, p, w, O, n, i, c, b, o, h, m));
    }
    ((e.offset = _), fi(e, d));
  }
  function St(e, t, n, i = !0, r = !1) {
    let o = Oe(e);
    if (r) {
      if (o !== 0) throw new Error('Sizes larger than 4GB are not supported');
      o = Oe(e);
    }
    if (o <= 0 && i) return;
    let s = e.offset + o;
    if (s > e.view.byteLength) throw new Error('Section exceeds file size');
    let a = e.sectionEnd;
    e.sectionEnd = s;
    let c;
    try {
      c = n(() => s - e.offset);
    } finally {
      e.sectionEnd = a;
    }
    for (
      e.offset !== s &&
      (e.offset > s ? pt(e, 'Exceeded section limits') : pt(e, 'Unread section data'));
      o % t;
    )
      (o++, s++);
    return ((e.offset = s), c);
  }
  function Ka(e, t) {
    let n = e.view,
      i = e.sectionEnd;
    if (i === void 0 || i >= n.byteLength) return t();
    e.view = new DataView(n.buffer, n.byteOffset, i);
    try {
      return t();
    } finally {
      e.view = n;
    }
  }
  function zy(e) {
    switch (xe(e)) {
      case 0: {
        let n = xe(e) / 257,
          i = xe(e) / 257,
          r = xe(e) / 257;
        return (Fe(e, 2), { r: n, g: i, b: r });
      }
      case 1: {
        let n = xe(e) / 65535,
          i = xe(e) / 65535,
          r = xe(e) / 65535;
        return (Fe(e, 2), { h: n, s: i, b: r });
      }
      case 2: {
        let n = (65535 - xe(e)) / 257,
          i = (65535 - xe(e)) / 257,
          r = (65535 - xe(e)) / 257,
          o = (65535 - xe(e)) / 257;
        return { c: n, m: i, y: r, k: o };
      }
      case 7: {
        let n = xn(e) / 1e4,
          i = xn(e),
          r = xn(e),
          o = (0, $e.normalizeLabAB)(i, 100),
          s = (0, $e.normalizeLabAB)(r, 100);
        return (Fe(e, 2), { l: n, a: o, b: s });
      }
      case 8: {
        let n = (xe(e) * 255) / 1e4;
        return (Fe(e, 6), { k: n });
      }
      default:
        throw new Error('Invalid color space');
    }
  }
  var kd = 3e4;
  function By(e) {
    let t = e.view.getUint32(e.offset);
    for (; t % 4;) t++;
    let n = e.offset + 4 + t;
    try {
      return qd(e);
    } catch (i) {
      if (e.throwForMissingFeatures) throw i;
      (e.logMissingFeatures && e.log(`Skipped pattern: ${i.message}`), (e.offset = n));
      return;
    }
  }
  function qd(e) {
    let t = Oe(e);
    for (; t % 4;) t++;
    let n = e.offset + t,
      i = Oe(e);
    if (i !== 1) throw new Error(`Invalid pattern version: ${i}`);
    let r = Oe(e),
      o = xn(e),
      s = xn(e);
    if (r !== 3 && r !== 1 && r !== 2 && r !== 4)
      throw new Error(`Unsupported pattern color mode: ${r}`);
    let a = Ad(e),
      c = $a(e, 1),
      l = [];
    if (r === 2) {
      for (let P = 0; P < 256; P++) l.push({ r: Ce(e), g: Ce(e), b: Ce(e) });
      e.view.getUint32(e.offset) !== 3 && Fe(e, 4);
    }
    let f = Oe(e);
    if (f !== 3) throw new Error(`Invalid pattern VMAL version: ${f}`);
    Oe(e);
    let d = Oe(e),
      u = Oe(e),
      h = Oe(e),
      p = Oe(e),
      g = Oe(e),
      m = p - u,
      _ = h - d;
    if (m < 0 || _ < 0) throw new Error('Invalid pattern bounds');
    if (m > kd || _ > kd) throw new Error(`Pattern too large (${m}x${_})`);
    if (g > 64) throw new Error(`Invalid pattern channel count: ${g}`);
    if (m * _ > (Math.min(n, e.view.byteLength) - e.offset) * 64)
      throw new Error('Pattern data out of bounds');
    let v = r === 3 ? 3 : r === 4 ? 4 : 1,
      w = r === 4,
      b = w ? 4 : 3,
      O = [],
      A = 0;
    for (let P = 0, z = 0; P < g + 2 && e.offset + 4 <= n; P++) {
      if (!Oe(e)) continue;
      let G = Oe(e);
      if (!G) continue;
      if (G < 23) throw new Error('Invalid pattern channel length');
      let $ = Oe(e),
        Q = Oe(e),
        ee = Oe(e),
        ue = Oe(e),
        B = Oe(e),
        T = xe(e),
        R = Ce(e),
        Z = It(e, G - 23),
        V = T === 8 || T === 16 || T === 32 ? T : $;
      if (V !== 8 && V !== 16 && V !== 32) throw new Error(`Unsupported pattern pixel depth: ${V}`);
      if (Q < d || ee < u || ue > h || B > p || ue < Q || B < ee)
        throw new Error('Pattern channel bounds outside of pattern bounds');
      let q = z < v ? z : z === v ? b : -1;
      if ((z++, q === -1)) continue;
      let te = B - ee,
        Y = ue - Q,
        oe = te * (V / 8),
        he = oe * Y;
      if (R === 0) {
        if (Z.byteLength < he) throw new Error('Pattern channel data out of bounds');
      } else if (R === 1) {
        if (he > Z.byteLength * 64) throw new Error('Pattern channel data out of bounds');
        A = Math.max(A, he);
      } else throw new Error('Invalid pattern compression mode');
      O.push({
        target: q,
        depth: V,
        compressionMode: R,
        cdata: Z,
        ctop: Q,
        cleft: ee,
        w: te,
        h: Y,
        rowBytes: oe,
        channelSize: he,
      });
    }
    let k = m * _ * 4,
      M = w ? m * _ * 5 : 0;
    (kn(e, k + M + A), fi(e, k + M + A));
    let C = new Uint8Array(k);
    for (let P = 3; P < C.byteLength; P += 4) C[P] = 255;
    let E = w ? new Uint8Array(M).fill(255) : void 0;
    for (let {
      target: P,
      depth: z,
      compressionMode: j,
      cdata: G,
      ctop: $,
      cleft: Q,
      w: ee,
      h: ue,
      rowBytes: B,
      channelSize: T,
    } of O) {
      let R = G;
      if (j === 1) {
        R = new Uint8Array(T);
        let q = ir(G.buffer, G.byteOffset, G.byteLength);
        vo(q, { data: R, width: B, height: ue }, B, ue, 8, 1, [0], !1);
      }
      z !== 8 && (R = jy(R, ee * ue, z));
      let Z = Q - u,
        V = $ - d;
      if (E) Sd(R, E, ee, ue, (Z + V * m) * 5 + P, m * 5, 5);
      else if (P === 3 || r === 3) Sd(R, C, ee, ue, (Z + V * m) * 4 + P, m * 4, 4);
      else if (r === 2) {
        let q = new Uint8Array(768);
        for (let te = 0; te < 256; te++)
          ((q[te * 3 + 0] = l[te].r), (q[te * 3 + 1] = l[te].g), (q[te * 3 + 2] = l[te].b));
        for (let te = 0; te < ue; te++)
          for (let Y = 0, oe = te * ee, he = (Z + (te + V) * m) * 4; Y < ee; Y++, oe++, he += 4) {
            let Me = R[oe] * 3;
            ((C[he + 0] = q[Me + 0]), (C[he + 1] = q[Me + 1]), (C[he + 2] = q[Me + 2]));
          }
      } else
        for (let q = 0; q < ue; q++)
          for (let te = 0, Y = q * ee, oe = (Z + (q + V) * m) * 4; te < ee; te++, Y++, oe += 4) {
            let he = R[Y];
            ((C[oe + 0] = he), (C[oe + 1] = he), (C[oe + 2] = he));
          }
    }
    return (
      E && yo({ width: m, height: _, data: E }, { width: m, height: _, data: C }, !1),
      kn(e, k),
      (e.offset = n),
      { id: c, name: a, x: o, y: s, bounds: { x: u, y: d, w: m, h: _ }, data: C }
    );
  }
  function jy(e, t, n) {
    let i = new Uint8Array(t);
    if (n === 16)
      for (let r = 0; r < t; r++) i[r] = Math.round(((e[r * 2] << 8) | e[r * 2 + 1]) / 257);
    else {
      let r = new DataView(e.buffer, e.byteOffset, e.byteLength);
      for (let o = 0; o < t; o++) {
        let s = r.getFloat32(o * 4, !1);
        i[o] = s > 0 ? (s < 1 ? Math.round(s * 255) : 255) : 0;
      }
    }
    return i;
  }
  function Sd(e, t, n, i, r, o, s) {
    for (let a = 0, c = 0; a < i; a++)
      for (let l = 0, f = r + a * o; l < n; l++, c++, f += s) t[f] = e[c];
  }
  K.NODE_COST = 64;
  function kn(e, t) {
    if (!(t >= 0)) throw new Error('Invalid size');
    if (e.totalMemoryLimit !== void 0) {
      if (e.totalMemoryLimit < t) throw new Error('Exceeded memory limit');
      e.totalMemoryLimit -= t;
    }
  }
  function fi(e, t) {
    e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit += t);
  }
});
var Qd = be(xo => {
  'use strict';
  Object.defineProperty(xo, '__esModule', { value: !0 });
  xo.readEffects = Ny;
  xo.writeEffects = Vy;
  var Jd = Tt(),
    re = vt(),
    X = ai(),
    qa = [void 0, 'outer bevel', 'inner bevel', 'emboss', 'pillow emboss', 'stroke emboss'];
  function di(e) {
    return (
      (0, re.checkSignature)(e, '8BIM'),
      Jd.toBlendMode[(0, re.readSignature)(e)] || 'normal'
    );
  }
  function pi(e, t) {
    ((0, X.writeSignature)(e, '8BIM'), (0, X.writeSignature)(e, Jd.fromBlendMode[t] || 'norm'));
  }
  function hi(e) {
    return (0, re.readUint8)(e) / 255;
  }
  function gi(e, t) {
    (0, X.writeUint8)(e, Math.round(t * 255) | 0);
  }
  function Ny(e) {
    let t = (0, re.readUint16)(e);
    if (t !== 0) throw new Error(`Invalid effects layer version: ${t}`);
    let n = (0, re.readUint16)(e),
      i = {};
    for (let r = 0; r < n; r++) {
      (0, re.checkSignature)(e, '8BIM');
      let o = (0, re.readSignature)(e);
      switch (o) {
        case 'cmnS': {
          let s = (0, re.readUint32)(e),
            a = (0, re.readUint32)(e);
          if (((0, re.readUint8)(e), (0, re.skipBytes)(e, 2), s !== 7 || a !== 0))
            throw new Error('Invalid effects common state');
          break;
        }
        case 'dsdw':
        case 'isdw': {
          let s = (0, re.readUint32)(e),
            a = (0, re.readUint32)(e);
          if (s !== 41 && s !== 51) throw new Error(`Invalid shadow size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid shadow version: ${a}`);
          let c = (0, re.readFixedPoint32)(e);
          (0, re.readFixedPoint32)(e);
          let l = (0, re.readFixedPoint32)(e),
            f = (0, re.readFixedPoint32)(e),
            d = (0, re.readColor)(e),
            u = di(e),
            h = !!(0, re.readUint8)(e),
            p = !!(0, re.readUint8)(e),
            g = hi(e);
          s >= 51 && (0, re.readColor)(e);
          let m = {
            size: { units: 'Pixels', value: c },
            distance: { units: 'Pixels', value: f },
            angle: l,
            color: d,
            blendMode: u,
            enabled: h,
            useGlobalLight: p,
            opacity: g,
          };
          o === 'dsdw' ? (i.dropShadow = [m]) : (i.innerShadow = [m]);
          break;
        }
        case 'oglw': {
          let s = (0, re.readUint32)(e),
            a = (0, re.readUint32)(e);
          if (s !== 32 && s !== 42) throw new Error(`Invalid outer glow size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid outer glow version: ${a}`);
          let c = (0, re.readFixedPoint32)(e);
          (0, re.readFixedPoint32)(e);
          let l = (0, re.readColor)(e),
            f = di(e),
            d = !!(0, re.readUint8)(e),
            u = hi(e);
          (s >= 42 && (0, re.readColor)(e),
            (i.outerGlow = {
              size: { units: 'Pixels', value: c },
              color: l,
              blendMode: f,
              enabled: d,
              opacity: u,
            }));
          break;
        }
        case 'iglw': {
          let s = (0, re.readUint32)(e),
            a = (0, re.readUint32)(e);
          if (s !== 32 && s !== 43) throw new Error(`Invalid inner glow size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid inner glow version: ${a}`);
          let c = (0, re.readFixedPoint32)(e);
          (0, re.readFixedPoint32)(e);
          let l = (0, re.readColor)(e),
            f = di(e),
            d = !!(0, re.readUint8)(e),
            u = hi(e);
          (s >= 43 && ((0, re.readUint8)(e), (0, re.readColor)(e)),
            (i.innerGlow = {
              size: { units: 'Pixels', value: c },
              color: l,
              blendMode: f,
              enabled: d,
              opacity: u,
            }));
          break;
        }
        case 'bevl': {
          let s = (0, re.readUint32)(e),
            a = (0, re.readUint32)(e);
          if (s !== 58 && s !== 78) throw new Error(`Invalid bevel size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid bevel version: ${a}`);
          let c = (0, re.readFixedPoint32)(e),
            l = (0, re.readFixedPoint32)(e),
            f = (0, re.readFixedPoint32)(e),
            d = di(e),
            u = di(e),
            h = (0, re.readColor)(e),
            p = (0, re.readColor)(e),
            g = qa[(0, re.readUint8)(e)] || 'inner bevel',
            m = hi(e),
            _ = hi(e),
            v = !!(0, re.readUint8)(e),
            w = !!(0, re.readUint8)(e),
            b = (0, re.readUint8)(e) ? 'down' : 'up';
          (s >= 78 && ((0, re.readColor)(e), (0, re.readColor)(e)),
            (i.bevel = {
              size: { units: 'Pixels', value: f },
              angle: c,
              strength: l,
              highlightBlendMode: d,
              shadowBlendMode: u,
              highlightColor: h,
              shadowColor: p,
              style: g,
              highlightOpacity: m,
              shadowOpacity: _,
              enabled: v,
              useGlobalLight: w,
              direction: b,
            }));
          break;
        }
        case 'sofi': {
          let s = (0, re.readUint32)(e),
            a = (0, re.readUint32)(e);
          if (s !== 34) throw new Error(`Invalid effects solid fill info size: ${s}`);
          if (a !== 2) throw new Error(`Invalid effects solid fill info version: ${a}`);
          let c = di(e),
            l = (0, re.readColor)(e),
            f = hi(e),
            d = !!(0, re.readUint8)(e);
          ((0, re.readColor)(e),
            (i.solidFill = [{ blendMode: c, color: l, opacity: f, enabled: d }]));
          break;
        }
        default:
          throw new Error(`Invalid effect type: '${o}'`);
      }
    }
    return i;
  }
  function Yd(e, t) {
    var n;
    ((0, X.writeUint32)(e, 51),
      (0, X.writeUint32)(e, 2),
      (0, X.writeFixedPoint32)(e, (t.size && t.size.value) || 0),
      (0, X.writeFixedPoint32)(e, 0),
      (0, X.writeFixedPoint32)(e, t.angle || 0),
      (0, X.writeFixedPoint32)(e, (t.distance && t.distance.value) || 0),
      (0, X.writeColor)(e, t.color),
      pi(e, t.blendMode),
      (0, X.writeUint8)(e, t.enabled ? 1 : 0),
      (0, X.writeUint8)(e, t.useGlobalLight ? 1 : 0),
      gi(e, (n = t.opacity) !== null && n !== void 0 ? n : 1),
      (0, X.writeColor)(e, t.color));
  }
  function Vy(e, t) {
    var n, i, r, o, s, a, c, l, f, d, u;
    let h = (n = t.dropShadow) === null || n === void 0 ? void 0 : n[0],
      p = (i = t.innerShadow) === null || i === void 0 ? void 0 : i[0],
      g = t.outerGlow,
      m = t.innerGlow,
      _ = t.bevel,
      v = (r = t.solidFill) === null || r === void 0 ? void 0 : r[0],
      w = 1;
    if (
      (h && w++,
      p && w++,
      g && w++,
      m && w++,
      _ && w++,
      v && w++,
      (0, X.writeUint16)(e, 0),
      (0, X.writeUint16)(e, w),
      (0, X.writeSignature)(e, '8BIM'),
      (0, X.writeSignature)(e, 'cmnS'),
      (0, X.writeUint32)(e, 7),
      (0, X.writeUint32)(e, 0),
      (0, X.writeUint8)(e, 1),
      (0, X.writeZeros)(e, 2),
      h && ((0, X.writeSignature)(e, '8BIM'), (0, X.writeSignature)(e, 'dsdw'), Yd(e, h)),
      p && ((0, X.writeSignature)(e, '8BIM'), (0, X.writeSignature)(e, 'isdw'), Yd(e, p)),
      g &&
        ((0, X.writeSignature)(e, '8BIM'),
        (0, X.writeSignature)(e, 'oglw'),
        (0, X.writeUint32)(e, 42),
        (0, X.writeUint32)(e, 2),
        (0, X.writeFixedPoint32)(
          e,
          ((o = g.size) === null || o === void 0 ? void 0 : o.value) || 0
        ),
        (0, X.writeFixedPoint32)(e, 0),
        (0, X.writeColor)(e, g.color),
        pi(e, g.blendMode),
        (0, X.writeUint8)(e, g.enabled ? 1 : 0),
        gi(e, (s = g.opacity) !== null && s !== void 0 ? s : 1),
        (0, X.writeColor)(e, g.color)),
      m &&
        ((0, X.writeSignature)(e, '8BIM'),
        (0, X.writeSignature)(e, 'iglw'),
        (0, X.writeUint32)(e, 43),
        (0, X.writeUint32)(e, 2),
        (0, X.writeFixedPoint32)(
          e,
          ((a = m.size) === null || a === void 0 ? void 0 : a.value) || 0
        ),
        (0, X.writeFixedPoint32)(e, 0),
        (0, X.writeColor)(e, m.color),
        pi(e, m.blendMode),
        (0, X.writeUint8)(e, m.enabled ? 1 : 0),
        gi(e, (c = m.opacity) !== null && c !== void 0 ? c : 1),
        (0, X.writeUint8)(e, 0),
        (0, X.writeColor)(e, m.color)),
      _)
    ) {
      ((0, X.writeSignature)(e, '8BIM'),
        (0, X.writeSignature)(e, 'bevl'),
        (0, X.writeUint32)(e, 78),
        (0, X.writeUint32)(e, 2),
        (0, X.writeFixedPoint32)(e, _.angle || 0),
        (0, X.writeFixedPoint32)(e, _.strength || 0),
        (0, X.writeFixedPoint32)(
          e,
          ((l = _.size) === null || l === void 0 ? void 0 : l.value) || 0
        ),
        pi(e, _.highlightBlendMode),
        pi(e, _.shadowBlendMode),
        (0, X.writeColor)(e, _.highlightColor),
        (0, X.writeColor)(e, _.shadowColor));
      let b = qa.indexOf(_.style);
      ((0, X.writeUint8)(e, b <= 0 ? qa.indexOf('inner bevel') : b),
        gi(e, (f = _.highlightOpacity) !== null && f !== void 0 ? f : 1),
        gi(e, (d = _.shadowOpacity) !== null && d !== void 0 ? d : 1),
        (0, X.writeUint8)(e, _.enabled ? 1 : 0),
        (0, X.writeUint8)(e, _.useGlobalLight ? 1 : 0),
        (0, X.writeUint8)(e, _.direction === 'down' ? 1 : 0),
        (0, X.writeColor)(e, _.highlightColor),
        (0, X.writeColor)(e, _.shadowColor));
    }
    v &&
      ((0, X.writeSignature)(e, '8BIM'),
      (0, X.writeSignature)(e, 'sofi'),
      (0, X.writeUint32)(e, 34),
      (0, X.writeUint32)(e, 2),
      pi(e, v.blendMode),
      (0, X.writeColor)(e, v.color),
      gi(e, (u = v.opacity) !== null && u !== void 0 ? u : 1),
      (0, X.writeUint8)(e, v.enabled ? 1 : 0),
      (0, X.writeColor)(e, v.color));
  }
});
var f0 = be(ar => {
  'use strict';
  Object.defineProperty(ar, '__esModule', { value: !0 });
  ar.decodeEngineData = Ky;
  ar.decodeLegacyTextData = qy;
  ar.encodeEngineData = Yy;
  var sn = Tt(),
    o0 = { name: 'MyriadPro-Regular', script: 0, type: 0, synthetic: 0 },
    ko = {
      justification: 'left',
      firstLineIndent: 0,
      startIndent: 0,
      endIndent: 0,
      spaceBefore: 0,
      spaceAfter: 0,
      autoHyphenate: !0,
      hyphenatedWordSize: 6,
      preHyphen: 2,
      postHyphen: 2,
      consecutiveHyphens: 8,
      zone: 36,
      wordSpacing: [0.8, 1, 1.33],
      letterSpacing: [0, 0, 0],
      glyphSpacing: [1, 1, 1],
      autoLeading: 1.2,
      leadingType: 0,
      hanging: !1,
      burasagari: !1,
      kinsokuOrder: 0,
      everyLineComposer: !1,
    },
    Gy = {
      font: o0,
      fontSize: 12,
      fauxBold: !1,
      fauxItalic: !1,
      autoLeading: !0,
      leading: 0,
      horizontalScale: 1,
      verticalScale: 1,
      tracking: 0,
      autoKerning: !0,
      kerning: 0,
      baselineShift: 0,
      fontCaps: 0,
      fontBaseline: 0,
      underline: !1,
      strikethrough: !1,
      ligatures: !0,
      dLigatures: !1,
      baselineDirection: 2,
      tsume: 0,
      styleRunAlignment: 2,
      language: 0,
      noBreak: !1,
      fillColor: { r: 0, g: 0, b: 0 },
      strokeColor: { r: 0, g: 0, b: 0 },
      fillFlag: !0,
      strokeFlag: !1,
      fillFirst: !0,
      yUnderline: 1,
      outlineWidth: 1,
      characterDirection: 0,
      hindiNumbers: !1,
      kashida: 1,
      diacriticPos: 2,
    },
    Bn = {
      isOn: !1,
      show: !1,
      size: 18,
      leading: 22,
      color: { r: 0, g: 0, b: 255 },
      leadingFillColor: { r: 0, g: 0, b: 255 },
      alignLineHeightToGridFlags: !1,
    },
    tl = [
      'justification',
      'firstLineIndent',
      'startIndent',
      'endIndent',
      'spaceBefore',
      'spaceAfter',
      'autoHyphenate',
      'hyphenatedWordSize',
      'preHyphen',
      'postHyphen',
      'consecutiveHyphens',
      'zone',
      'wordSpacing',
      'letterSpacing',
      'glyphSpacing',
      'autoLeading',
      'leadingType',
      'hanging',
      'burasagari',
      'kinsokuOrder',
      'everyLineComposer',
    ],
    Io = [
      'font',
      'fontSize',
      'fauxBold',
      'fauxItalic',
      'autoLeading',
      'leading',
      'horizontalScale',
      'verticalScale',
      'tracking',
      'autoKerning',
      'kerning',
      'baselineShift',
      'fontCaps',
      'fontBaseline',
      'underline',
      'strikethrough',
      'ligatures',
      'dLigatures',
      'baselineDirection',
      'tsume',
      'styleRunAlignment',
      'language',
      'noBreak',
      'fillColor',
      'strokeColor',
      'fillFlag',
      'strokeFlag',
      'fillFirst',
      'yUnderline',
      'outlineWidth',
      'characterDirection',
      'hindiNumbers',
      'kashida',
      'diacriticPos',
    ],
    Ja = ['none', 'crisp', 'strong', 'smooth', 'sharp', void 0, 'platformLCD', 'platform'],
    nl = [
      'left',
      'right',
      'center',
      'justify-left',
      'justify-right',
      'justify-center',
      'justify-all',
    ];
  function s0(e) {
    return e.substring(0, 1).toUpperCase() + e.substring(1);
  }
  function a0(e) {
    let t = e.Values;
    switch (e.Type) {
      case 0:
        return { k: t[1] * 255 };
      case 1:
        return t[0] === 1
          ? { r: t[1] * 255, g: t[2] * 255, b: t[3] * 255 }
          : { r: t[1] * 255, g: t[2] * 255, b: t[3] * 255, a: t[0] * 255 };
      case 2:
        return { c: t[1] * 255, m: t[2] * 255, y: t[3] * 255, k: t[4] * 255 };
      default:
        throw new Error('Unknown color type in text layer');
    }
  }
  function $y(e, t, n) {
    ((e = (0, sn.clamp)(e || 0, 0, 1)),
      (t = (0, sn.clamp)(t || 0, 0, 1)),
      (n = (0, sn.clamp)(n || 0, 0, 1)));
    let i = (e * 6) % 6,
      r = Math.floor(i),
      o = i - r,
      s = n * (1 - t),
      a = n * (1 - t * o),
      c = n * (1 - t * (1 - o));
    switch (r) {
      case 0:
        return [n, c, s];
      case 1:
        return [a, n, s];
      case 2:
        return [s, n, c];
      case 3:
        return [s, a, n];
      case 4:
        return [c, s, n];
      default:
        return [n, s, a];
    }
  }
  function Qa(e) {
    if (e) {
      if ('r' in e)
        return { Type: 1, Values: ['a' in e ? e.a / 255 : 1, e.r / 255, e.g / 255, e.b / 255] };
      if ('fr' in e)
        return {
          Type: 1,
          Values: [
            1,
            (0, sn.clamp)(e.fr || 0, 0, 1),
            (0, sn.clamp)(e.fg || 0, 0, 1),
            (0, sn.clamp)(e.fb || 0, 0, 1),
          ],
        };
      if ('h' in e) {
        let [t, n, i] = $y(e.h, e.s, e.b);
        return { Type: 1, Values: [1, t, n, i] };
      } else {
        if ('c' in e) return { Type: 2, Values: [1, e.c / 255, e.m / 255, e.y / 255, e.k / 255] };
        if ('l' in e)
          throw new Error(
            'LAB colors are not supported in text layers, use RGB, CMYK or grayscale color instead'
          );
        if ('k' in e) return { Type: 0, Values: [1, e.k / 255] };
        throw new Error('Invalid color type in text layer');
      }
    } else return { Type: 1, Values: [0, 0, 0, 0] };
  }
  function e0(e, t) {
    if (!e || !t || e.length !== t.length) return !1;
    for (let n = 0; n < e.length; n++) if (e[n] !== t[n]) return !1;
    return !0;
  }
  function t0(e, t) {
    if (!e || !t) return !1;
    for (let n of Object.keys(e)) if (e[n] !== t[n]) return !1;
    for (let n of Object.keys(t)) if (e[n] !== t[n]) return !1;
    return !0;
  }
  function Hy(e, t) {
    for (let n = 0; n < e.length; n++)
      if (e[n].name === t.name && (e[n].synthetic || 0) === (t.synthetic || 0)) return n;
    return (e.push(t), e.length - 1);
  }
  function l0(e, t, n) {
    var i;
    let r = {};
    for (let o of t) {
      let s = s0(o);
      if (e[s] !== void 0)
        if (o === 'justification') r[o] = (i = nl[e[s] | 0]) !== null && i !== void 0 ? i : 'left';
        else if (o === 'font') {
          let a = n[e[s] | 0];
          a && (r[o] = a);
        } else o === 'fillColor' || o === 'strokeColor' ? (r[o] = a0(e[s])) : (r[o] = e[s]);
    }
    return r;
  }
  function c0(e, t, n) {
    var i;
    let r = {};
    for (let o of t) {
      let s = s0(o);
      e[o] !== void 0 &&
        (o === 'justification'
          ? (r[s] = Math.max(0, nl.indexOf((i = e[o]) !== null && i !== void 0 ? i : 'left')))
          : o === 'font'
            ? (r[s] = Hy(n, e[o]))
            : o === 'fillColor' || o === 'strokeColor'
              ? (r[s] = Qa(e[o]))
              : (r[s] = e[o]));
    }
    return r;
  }
  function Xy(e, t) {
    return l0(e, tl, t);
  }
  function Wy(e, t) {
    return l0(e, Io, t);
  }
  function So(e, t) {
    return c0(e, tl, t);
  }
  function Ya(e, t) {
    return c0(e, Io, t);
  }
  function el(e, t, n) {
    if (t.length) {
      for (let i of n) {
        let r = t[0].style[i];
        if (r !== void 0) {
          let s = !1;
          (Array.isArray(r)
            ? (s = t.every(a => e0(a.style[i], r)))
            : typeof r == 'object'
              ? (s = t.every(a => t0(a.style[i], r)))
              : (s = t.every(a => a.style[i] === r)),
            s && (e[i] = r));
        }
        if (e[i] !== void 0)
          for (let s of t) {
            let a = !1;
            (Array.isArray(r)
              ? (a = e0(s.style[i], r))
              : typeof r == 'object'
                ? (a = t0(s.style[i], r))
                : (a = s.style[i] === r),
              a && delete s.style[i]);
          }
      }
      t.every(i => Object.keys(i.style).length === 0) && (t.length = 0);
    }
  }
  function n0(e) {
    return !!e && 'r' in e && e.r === 0 && e.g === 0 && e.b === 255;
  }
  function i0(e, t) {
    try {
      return e ? a0(e) : t;
    } catch {
      return t;
    }
  }
  function Zy(e) {
    var t, n;
    if (!e || typeof e != 'object') return;
    let i = {
      isOn: !!e.GridIsOn,
      show: !!e.ShowGrid,
      size: (t = e.GridSize) !== null && t !== void 0 ? t : Bn.size,
      leading: (n = e.GridLeading) !== null && n !== void 0 ? n : Bn.leading,
      color: i0(e.GridColor, Bn.color),
      leadingFillColor: i0(e.GridLeadingFillColor, Bn.leadingFillColor),
      alignLineHeightToGridFlags: !!e.AlignLineHeightToGridFlags,
    };
    return !i.isOn &&
      !i.show &&
      i.size === Bn.size &&
      i.leading === Bn.leading &&
      !i.alignLineHeightToGridFlags &&
      n0(i.color) &&
      n0(i.leadingFillColor)
      ? void 0
      : i;
  }
  function Ky(e) {
    var t, n, i, r, o, s, a, c, l;
    let f = e.EngineDict,
      d = e.ResourceDict,
      u = d.FontSet.map(k => ({
        name: k.Name,
        script: k.Script,
        type: k.FontType,
        synthetic: k.Synthetic,
      })),
      h = f.Editor.Text.replace(
        /\r/g,
        `
`
      ),
      p = 0;
    /\n$/.test(h) && ((h = h.substring(0, h.length - 1)), (p = 1));
    let g = {
        text: h,
        antiAlias: (t = (0, sn.arrayItem)(Ja, f.AntiAlias)) !== null && t !== void 0 ? t : 'smooth',
        useFractionalGlyphWidths: !!f.UseFractionalGlyphWidths,
        superscriptSize: d.SuperscriptSize,
        superscriptPosition: d.SuperscriptPosition,
        subscriptSize: d.SubscriptSize,
        subscriptPosition: d.SubscriptPosition,
        smallCapSize: d.SmallCapSize,
      },
      m =
        (s =
          (o =
            (r =
              (i = (n = f.Rendered) === null || n === void 0 ? void 0 : n.Shapes) === null ||
              i === void 0
                ? void 0
                : i.Children) === null || r === void 0
              ? void 0
              : r[0]) === null || o === void 0
            ? void 0
            : o.Cookie) === null || s === void 0
          ? void 0
          : s.Photoshop;
    m &&
      ((g.shapeType = m.ShapeType === 1 ? 'box' : 'point'),
      m.PointBase && (g.pointBase = m.PointBase),
      m.BoxBounds && (g.boxBounds = m.BoxBounds));
    let _ = Zy(f.GridInfo);
    _ && (g.gridInfo = _);
    let v = f.ParagraphRun;
    ((g.paragraphStyle = {}), (g.paragraphStyleRuns = []));
    for (let k = 0; k < v.RunArray.length; k++) {
      let M = v.RunArray[k],
        C = v.RunLengthArray[k],
        E = Xy(M.ParagraphSheet.Properties, u);
      g.paragraphStyleRuns.push({ length: C, style: E });
    }
    for (let k = p; g.paragraphStyleRuns.length && k > 0; k--)
      --g.paragraphStyleRuns[g.paragraphStyleRuns.length - 1].length === 0 &&
        g.paragraphStyleRuns.length === 1 &&
        g.paragraphStyleRuns.pop();
    (el(g.paragraphStyle, g.paragraphStyleRuns, tl),
      g.paragraphStyleRuns.length || delete g.paragraphStyleRuns);
    let w = f.StyleRun,
      b = Array.isArray(d.StyleSheetSet) ? d.StyleSheetSet : [],
      O =
        (c = (0, sn.arrayItem)(b, (a = d.TheNormalStyleSheet) !== null && a !== void 0 ? a : 0)) ===
          null || c === void 0
          ? void 0
          : c.StyleSheetData,
      A = (l = (0, sn.arrayItem)(u, O?.Font)) !== null && l !== void 0 ? l : u[0];
    ((g.style = {}), (g.styleRuns = []));
    for (let k = 0; k < w.RunArray.length; k++) {
      let M = w.RunLengthArray[k],
        C = Wy(w.RunArray[k].StyleSheet.StyleSheetData, u);
      (!C.font && A && (C.font = A), g.styleRuns.push({ length: M, style: C }));
    }
    for (let k = p; g.styleRuns.length && k > 0; k--)
      --g.styleRuns[g.styleRuns.length - 1].length === 0 && g.styleRuns.pop();
    return (el(g.style, g.styleRuns, Io), g.styleRuns.length || delete g.styleRuns, g);
  }
  var sr = e => e / 65536;
  function qy(e) {
    var t, n, i, r;
    let o = [],
      s = '';
    for (let l of e.lines)
      for (let { code: f, style: d } of l.chars) {
        s += String.fromCharCode(f);
        let u = o[o.length - 1];
        u && u.mark === d ? u.length++ : o.push({ length: 1, mark: d });
      }
    s.endsWith('\r') && ((s = s.slice(0, -1)), --o[o.length - 1].length === 0 && o.pop());
    let a = o.map(({ length: l, mark: f }) => {
        var d, u;
        let h = (d = e.styles.find(m => m.mark === f)) !== null && d !== void 0 ? d : e.styles[0],
          p =
            h &&
            ((u = e.faces.find(m => m.mark === h.faceMark)) !== null && u !== void 0
              ? u
              : e.faces[0]),
          g = {};
        return (
          p && (g.font = { name: p.name, script: p.script }),
          h &&
            ((g.fontSize = sr(h.size)),
            (g.autoLeading = h.leading === 0),
            h.leading && (g.leading = sr(h.leading)),
            (g.tracking = Math.round(sr(h.tracking) * 1e3)),
            (g.autoKerning = h.autoKerning),
            (g.kerning = Math.round(sr(h.kerning) * 1e3)),
            (g.baselineShift = sr(h.baselineShift))),
          (g.fillColor = e.color),
          { length: l, style: g }
        );
      }),
      c = {
        text: s.replace(
          /\r/g,
          `
`
        ),
        transform: e.transform,
        antiAlias: e.antiAlias ? 'smooth' : 'none',
        orientation:
          ((t = e.lines[0]) === null || t === void 0 ? void 0 : t.orientation) === 1
            ? 'vertical'
            : 'horizontal',
        paragraphStyle: {
          justification:
            (r =
              nl[
                ((i = (n = e.lines[0]) === null || n === void 0 ? void 0 : n.alignment) !== null &&
                i !== void 0
                  ? i
                  : 0) | 0
              ]) !== null && r !== void 0
              ? r
              : 'left',
        },
        style: {},
        styleRuns: a,
      };
    return (el(c.style, c.styleRuns, Io), c.styleRuns.length || delete c.styleRuns, c);
  }
  function r0(e, t) {
    if (!e || !t.length) return e;
    let n = 0,
      i = 0;
    return e.map(r => {
      let o = Math.max(0, r.length || 0),
        s = n + o,
        a = 0;
      for (; i < t.length && t[i] < s;) (t[i] >= n && a++, i++);
      return ((n = s), Object.assign(Object.assign({}, r), { length: o - a }));
    });
  }
  function Yy(e) {
    var t, n, i, r, o, s, a, c, l, f, d, u, h;
    let p = e.text || '',
      g = [];
    for (let B = 0; B < p.length - 1; B++)
      p.charCodeAt(B) === 13 && p.charCodeAt(B + 1) === 10 && g.push(B);
    let m = `${p.replace(/\r?\n/g, '\r')}\r`,
      _ = [{ name: 'AdobeInvisFont', script: 0, type: 0, synthetic: 0 }],
      v =
        ((t = e.style) === null || t === void 0 ? void 0 : t.font) ||
        ((i = (n = e.styleRuns) === null || n === void 0 ? void 0 : n.find(B => B.style.font)) ===
          null || i === void 0
          ? void 0
          : i.style.font) ||
        o0,
      w = [],
      b = [],
      O = r0(e.paragraphStyleRuns, g);
    if (O && O.length) {
      let B = m.length;
      for (let T of O) {
        let R = Math.min(T.length, B);
        ((B -= R),
          B === 1 && T === O[O.length - 1] && (R++, B--),
          R &&
            (b.push(R),
            w.push({
              ParagraphSheet: {
                DefaultStyleSheet: 0,
                Properties: So(
                  Object.assign(Object.assign(Object.assign({}, ko), e.paragraphStyle), T.style),
                  _
                ),
              },
              Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
            })));
      }
      B &&
        (b.push(B),
        w.push({
          ParagraphSheet: {
            DefaultStyleSheet: 0,
            Properties: So(Object.assign(Object.assign({}, ko), e.paragraphStyle), _),
          },
          Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
        }));
    } else
      for (let B = 0, T = 0; B < m.length; B++)
        m.charCodeAt(B) === 13 &&
          (b.push(B - T + 1),
          w.push({
            ParagraphSheet: {
              DefaultStyleSheet: 0,
              Properties: So(Object.assign(Object.assign({}, ko), e.paragraphStyle), _),
            },
            Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
          }),
          (T = B + 1));
    let A = Ya(Object.assign(Object.assign({}, Gy), { font: v }), _),
      k =
        !((r = e.styleRuns) === null || r === void 0) && r.length
          ? r0(e.styleRuns, g)
          : [{ length: m.length, style: e.style || {} }],
      M = [],
      C = [],
      E = m.length;
    for (let B of k) {
      let T = Math.min(B.length, E);
      ((E -= T),
        T &&
          (E === 1 && B === k[k.length - 1] && (T++, E--),
          C.push(T),
          M.push({
            StyleSheet: {
              StyleSheetData: Ya(
                Object.assign(
                  Object.assign(
                    { kerning: 0, autoKerning: !0, fillColor: { r: 0, g: 0, b: 0 } },
                    e.style
                  ),
                  B.style
                ),
                _
              ),
            },
          })));
    }
    E &&
      (C.push(E),
      M.push({
        StyleSheet: {
          StyleSheetData: Ya(
            Object.assign(
              { kerning: 0, autoKerning: !0, fillColor: { r: 0, g: 0, b: 0 } },
              e.style
            ),
            _
          ),
        },
      }));
    let P = Object.assign(Object.assign({}, Bn), e.gridInfo),
      z = Ja.indexOf((o = e.antiAlias) !== null && o !== void 0 ? o : 'sharp'),
      j = e.orientation === 'vertical' ? 2 : 0,
      G = e.orientation === 'vertical' ? 1 : 0,
      $ = e.shapeType === 'box' ? 1 : 0,
      Q = { ShapeType: $ };
    ($ === 0 ? (Q.PointBase = e.pointBase || [0, 0]) : (Q.BoxBounds = e.boxBounds || [0, 0, 0, 0]),
      (Q.Base = {
        ShapeType: $,
        TransformPoint0: [1, 0],
        TransformPoint1: [0, 1],
        TransformPoint2: [0, 0],
      }));
    let ee = {
      KinsokuSet: [
        {
          Name: 'PhotoshopKinsokuHard',
          NoStart:
            '\u3001\u3002\uFF0C\uFF0E\u30FB\uFF1A\uFF1B\uFF1F\uFF01\u30FC\u2015\u2019\u201D\uFF09\u3015\uFF3D\uFF5D\u3009\u300B\u300D\u300F\u3011\u30FD\u30FE\u309D\u309E\u3005\u3041\u3043\u3045\u3047\u3049\u3063\u3083\u3085\u3087\u308E\u30A1\u30A3\u30A5\u30A7\u30A9\u30C3\u30E3\u30E5\u30E7\u30EE\u30F5\u30F6\u309B\u309C?!)]},.:;\u2103\u2109\xA2\uFF05\u2030',
          NoEnd:
            '\u2018\u201C\uFF08\u3014\uFF3B\uFF5B\u3008\u300A\u300C\u300E\u3010([{\uFFE5\uFF04\xA3\uFF20\xA7\u3012\uFF03',
          Keep: '\u2015\u2025',
          Hanging: '\u3001\u3002.,',
        },
        {
          Name: 'PhotoshopKinsokuSoft',
          NoStart:
            '\u3001\u3002\uFF0C\uFF0E\u30FB\uFF1A\uFF1B\uFF1F\uFF01\u2019\u201D\uFF09\u3015\uFF3D\uFF5D\u3009\u300B\u300D\u300F\u3011\u30FD\u30FE\u309D\u309E\u3005',
          NoEnd: '\u2018\u201C\uFF08\u3014\uFF3B\uFF5B\u3008\u300A\u300C\u300E\u3010',
          Keep: '\u2015\u2025',
          Hanging: '\u3001\u3002.,',
        },
      ],
      MojiKumiSet: [
        { InternalName: 'Photoshop6MojiKumiSet1' },
        { InternalName: 'Photoshop6MojiKumiSet2' },
        { InternalName: 'Photoshop6MojiKumiSet3' },
        { InternalName: 'Photoshop6MojiKumiSet4' },
      ],
      TheNormalStyleSheet: 0,
      TheNormalParagraphSheet: 0,
      ParagraphSheetSet: [
        {
          Name: 'Normal RGB',
          DefaultStyleSheet: 0,
          Properties: So(Object.assign(Object.assign({}, ko), e.paragraphStyle), _),
        },
      ],
      StyleSheetSet: [{ Name: 'Normal RGB', StyleSheetData: A }],
      FontSet: _.map(B => ({
        Name: B.name,
        Script: B.script || 0,
        FontType: B.type || 0,
        Synthetic: B.synthetic || 0,
      })),
      SuperscriptSize: (s = e.superscriptSize) !== null && s !== void 0 ? s : 0.583,
      SuperscriptPosition: (a = e.superscriptPosition) !== null && a !== void 0 ? a : 0.333,
      SubscriptSize: (c = e.subscriptSize) !== null && c !== void 0 ? c : 0.583,
      SubscriptPosition: (l = e.subscriptPosition) !== null && l !== void 0 ? l : 0.333,
      SmallCapSize: (f = e.smallCapSize) !== null && f !== void 0 ? f : 0.7,
    };
    return {
      EngineDict: {
        Editor: { Text: m },
        ParagraphRun: {
          DefaultRunData: {
            ParagraphSheet: { DefaultStyleSheet: 0, Properties: {} },
            Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
          },
          RunArray: w,
          RunLengthArray: b,
          IsJoinable: 1,
        },
        StyleRun: {
          DefaultRunData: { StyleSheet: { StyleSheetData: {} } },
          RunArray: M,
          RunLengthArray: C,
          IsJoinable: 2,
        },
        GridInfo: {
          GridIsOn: !!P.isOn,
          ShowGrid: !!P.show,
          GridSize: (d = P.size) !== null && d !== void 0 ? d : 18,
          GridLeading: (u = P.leading) !== null && u !== void 0 ? u : 22,
          GridColor: Qa(P.color),
          GridLeadingFillColor: Qa(P.leadingFillColor),
          AlignLineHeightToGridFlags: !!P.alignLineHeightToGridFlags,
        },
        AntiAlias: z === -1 ? Ja.indexOf('sharp') : z,
        UseFractionalGlyphWidths:
          (h = e.useFractionalGlyphWidths) !== null && h !== void 0 ? h : !0,
        Rendered: {
          Version: 1,
          Shapes: {
            WritingDirection: j,
            Children: [
              {
                ShapeType: $,
                Procession: G,
                Lines: { WritingDirection: j, Children: [] },
                Cookie: { Photoshop: Q },
              },
            ],
          },
        },
      },
      ResourceDict: Object.assign({}, ee),
      DocumentResources: Object.assign({}, ee),
    };
  }
});
var p0 = be(al => {
  'use strict';
  Object.defineProperty(al, '__esModule', { value: !0 });
  al.decodeEngineData2 = ew;
  var Jy = so(),
    il = { 0: { uproot: !0, children: { 0: { name: 'Type' }, 1: { name: 'Values' } } } },
    sl = {
      0: { name: 'Font' },
      1: { name: 'FontSize' },
      2: { name: 'FauxBold' },
      3: { name: 'FauxItalic' },
      4: { name: 'AutoLeading' },
      5: { name: 'Leading' },
      6: { name: 'HorizontalScale' },
      7: { name: 'VerticalScale' },
      8: { name: 'Tracking' },
      9: { name: 'BaselineShift' },
      11: { name: 'Kerning?' },
      12: { name: 'FontCaps' },
      13: { name: 'FontBaseline' },
      15: { name: 'Strikethrough?' },
      16: { name: 'Underline?' },
      18: { name: 'Ligatures' },
      19: { name: 'DLigatures' },
      23: { name: 'Fractions' },
      24: { name: 'Ordinals' },
      28: { name: 'StylisticAlternates' },
      30: { name: 'OldStyle?' },
      35: { name: 'BaselineDirection' },
      38: { name: 'Language' },
      52: { name: 'NoBreak' },
      53: { name: 'FillColor', children: il },
      54: { name: 'StrokeColor', children: il },
      55: { children: { 99: { uproot: !0 } } },
      79: { children: il },
    },
    rl = {
      0: { name: 'Justification' },
      1: { name: 'FirstLineIndent' },
      2: { name: 'StartIndent' },
      3: { name: 'EndIndent' },
      4: { name: 'SpaceBefore' },
      5: { name: 'SpaceAfter' },
      7: { name: 'AutoLeading' },
      9: { name: 'AutoHyphenate' },
      10: { name: 'HyphenatedWordSize' },
      11: { name: 'PreHyphen' },
      12: { name: 'PostHyphen' },
      13: { name: 'ConsecutiveHyphens?' },
      14: { name: 'Zone' },
      15: { name: 'HypenateCapitalizedWords' },
      17: { name: 'WordSpacing' },
      18: { name: 'LetterSpacing' },
      19: { name: 'GlyphSpacing' },
      32: { name: 'StyleSheet', children: sl },
    },
    u0 = { name: 'StyleSheetData', children: sl },
    Qy = {
      0: {
        name: 'ResourceDict',
        children: {
          1: {
            name: 'FontSet',
            children: {
              0: {
                uproot: !0,
                children: {
                  0: {
                    uproot: !0,
                    children: {
                      0: { uproot: !0, children: { 0: { name: 'Name' }, 2: { name: 'FontType' } } },
                    },
                  },
                },
              },
            },
          },
          2: { name: '2', children: {} },
          3: {
            name: 'MojiKumiSet',
            children: {
              0: {
                uproot: !0,
                children: { 0: { uproot: !0, children: { 0: { name: 'InternalName' } } } },
              },
            },
          },
          4: {
            name: 'KinsokuSet',
            children: {
              0: {
                uproot: !0,
                children: {
                  0: {
                    uproot: !0,
                    children: {
                      0: { name: 'Name' },
                      5: {
                        uproot: !0,
                        children: {
                          0: { name: 'NoStart' },
                          1: { name: 'NoEnd' },
                          2: { name: 'Keep' },
                          3: { name: 'Hanging' },
                          4: { name: 'Name' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          5: {
            name: 'StyleSheetSet',
            children: {
              0: {
                uproot: !0,
                children: { 0: { uproot: !0, children: { 0: { name: 'Name' }, 6: u0 } } },
              },
            },
          },
          6: {
            name: 'ParagraphSheetSet',
            children: {
              0: {
                uproot: !0,
                children: {
                  0: {
                    uproot: !0,
                    children: {
                      0: { name: 'Name' },
                      5: { name: 'Properties', children: rl },
                      6: { name: 'DefaultStyleSheet' },
                    },
                  },
                },
              },
            },
          },
          8: {
            name: 'TextFrameSet',
            children: {
              0: {
                uproot: !0,
                children: {
                  0: {
                    name: 'path',
                    children: {
                      0: { name: 'name' },
                      1: { name: 'bezierCurve', children: { 0: { name: 'controlPoints' } } },
                      2: {
                        name: 'data',
                        children: {
                          0: { name: 'type' },
                          1: { name: 'orientation' },
                          2: { name: 'frameMatrix' },
                          4: { name: '4' },
                          6: { name: 'textRange' },
                          7: { name: 'rowGutter' },
                          8: { name: 'columnGutter' },
                          9: { name: '9' },
                          10: {
                            name: 'baselineAlignment',
                            children: { 0: { name: 'flag' }, 1: { name: 'min' } },
                          },
                          11: {
                            name: 'pathData',
                            children: {
                              1: { name: '1' },
                              0: { name: 'reversed' },
                              2: { name: '2' },
                              3: { name: '3' },
                              4: { name: 'spacing' },
                              5: { name: '5' },
                              6: { name: '6' },
                              7: { name: '7' },
                              18: { name: '18' },
                            },
                          },
                          12: { name: '12' },
                          13: { name: '13' },
                        },
                      },
                      3: { name: '3' },
                      97: { name: 'uuid' },
                    },
                  },
                },
              },
            },
          },
          9: {
            name: 'Predefined',
            children: {
              0: { children: { 0: { uproot: !0 } } },
              1: { children: { 0: { uproot: !0 } } },
            },
          },
        },
      },
      1: {
        name: 'EngineDict',
        children: {
          0: {
            name: '0',
            children: {
              3: { name: 'SuperscriptSize' },
              4: { name: 'SuperscriptPosition' },
              5: { name: 'SubscriptSize' },
              6: { name: 'SubscriptPosition' },
              7: { name: 'SmallCapSize' },
              8: { name: 'UseFractionalGlyphWidths' },
              15: { children: { 0: { uproot: !0 } } },
            },
          },
          1: {
            name: 'Editors?',
            children: {
              0: {
                name: 'Editor',
                children: {
                  0: { name: 'Text' },
                  5: {
                    name: 'ParagraphRun',
                    children: {
                      0: {
                        name: 'RunArray',
                        children: {
                          0: {
                            name: 'ParagraphSheet',
                            children: {
                              0: {
                                uproot: !0,
                                children: {
                                  0: { name: '0' },
                                  5: { name: '5', children: rl },
                                  6: { name: '6' },
                                },
                              },
                            },
                          },
                          1: { name: 'RunLength' },
                        },
                      },
                    },
                  },
                  6: {
                    name: 'StyleRun',
                    children: {
                      0: {
                        name: 'RunArray',
                        children: {
                          0: {
                            name: 'StyleSheet',
                            children: { 0: { uproot: !0, children: { 6: u0 } } },
                          },
                          1: { name: 'RunLength' },
                        },
                      },
                    },
                  },
                },
              },
              1: { name: 'FontVectorData ???' },
            },
          },
          2: { name: 'StyleSheet', children: sl },
          3: { name: 'ParagraphSheet', children: rl },
        },
      },
    },
    d0 = 256;
  function ol(e, t) {
    return Object.prototype.hasOwnProperty.call(e, t) ? e[t] : void 0;
  }
  function Mo(e, t, n) {
    var i, r;
    if (n > d0) throw new Error(`Engine data is nested too deeply (more than ${d0} levels)`);
    if (e == null) return e;
    if (Array.isArray(e)) return e.map(c => Mo(c, t, n + 1));
    if (typeof e != 'object') return e;
    let o = Object.keys(e),
      s = o.find(c => {
        var l;
        return c !== '99' && ((l = ol(t, c)) === null || l === void 0 ? void 0 : l.uproot);
      }),
      a;
    if (s !== void 0) {
      if (
        ((a = Mo(e[s], (i = ol(t, s).children) !== null && i !== void 0 ? i : {}, n + 1)),
        a === null || typeof a != 'object' || (e[99] && (a._type = e[99]), Array.isArray(a)))
      )
        return a;
    } else a = {};
    for (let c of o) {
      if (c === s) continue;
      let l = ol(t, c);
      if (c === '99') s === void 0 && (a._type = e[c]);
      else {
        let f = l?.name || c;
        (s === void 0 || !(f in a)) &&
          (0, Jy.setProperty)(
            a,
            f,
            Mo(e[c], (r = l?.children) !== null && r !== void 0 ? r : {}, n + 1)
          );
      }
    }
    return a;
  }
  function h0() {
    return { FontSet: [], StyleSheetSet: [], ParagraphSheetSet: [] };
  }
  function ew(e) {
    let t = Mo(e, Qy, 0);
    return !t || typeof t != 'object' || Array.isArray(t)
      ? { ResourceDict: h0(), EngineDict: {} }
      : ((!t.ResourceDict || typeof t.ResourceDict != 'object') && (t.ResourceDict = h0()), t);
  }
});
var Qi = be(Le => {
  'use strict';
  var tw =
    (Le && Le.__rest) ||
    function (e, t) {
      var n = {};
      for (var i in e)
        Object.prototype.hasOwnProperty.call(e, i) && t.indexOf(i) < 0 && (n[i] = e[i]);
      if (e != null && typeof Object.getOwnPropertySymbols == 'function')
        for (var r = 0, i = Object.getOwnPropertySymbols(e); r < i.length; r++)
          t.indexOf(i[r]) < 0 &&
            Object.prototype.propertyIsEnumerable.call(e, i[r]) &&
            (n[i[r]] = e[i[r]]);
      return n;
    };
  Object.defineProperty(Le, '__esModule', { value: !0 });
  Le.booleanOperations = Le.infoHandlersMap = Le.infoHandlers = void 0;
  Le.readBezierKnot = L0;
  Le.readVectorMask = P0;
  Le.writeVectorMask = U0;
  Le.parseKeyDescriptorList = T0;
  Le.serializeKeyDescriptorList = R0;
  Le.hasMultiEffects = Eo;
  var g0 = oo(),
    _0 = Qd(),
    Te = Tt(),
    x = vt(),
    S = ai(),
    I = fo(),
    gl = so(),
    _l = f0(),
    nw = p0(),
    ot = 'abcdefghijklmnopqrstuvwxyz';
  Le.infoHandlers = [];
  Le.infoHandlersMap = {};
  function N(e, t, n, i) {
    let r = { key: e, has: t, read: n, write: i };
    (Le.infoHandlers.push(r), (Le.infoHandlersMap[r.key] = r));
  }
  function Mt(e, t) {
    Le.infoHandlersMap[e] = Le.infoHandlersMap[t];
  }
  function ye(e) {
    return t => t[e] !== void 0;
  }
  function Ao(e) {
    if ((0, x.readUint32)(e))
      throw new Error(`Resource size above 4 GB limit at ${e.offset.toString(16)}`);
    return (0, x.readUint32)(e);
  }
  N(
    'TySh',
    ye('text'),
    (e, t, n) => {
      var i;
      if ((0, x.readInt16)(e) !== 1) throw new Error('Invalid TySh version');
      let r = [];
      for (let a = 0; a < 6; a++) r.push((0, x.readFloat64)(e));
      if ((0, x.readInt16)(e) !== 50) throw new Error('Invalid TySh text version');
      let o = (0, I.readVersionAndDescriptor)(e);
      if ((0, x.readInt16)(e) !== 1) throw new Error('Invalid TySh warp version');
      let s = (0, I.readVersionAndDescriptor)(e);
      if (
        ((t.text = {
          transform: r,
          left: (0, x.readFloat32)(e),
          top: (0, x.readFloat32)(e),
          right: (0, x.readFloat32)(e),
          bottom: (0, x.readFloat32)(e),
          text: o['Txt '].replace(
            /\r/g,
            `
`
          ),
          index: o.TextIndex || 0,
          gridding: I.textGridding.decode(o.textGridding),
          antiAlias: I.Annt.decode(o.AntA),
          orientation: I.Ornt.decode(o.Ornt),
          warp: {
            style: I.warpStyle.decode(s.warpStyle),
            value: s.warpValue || 0,
            perspective: s.warpPerspective || 0,
            perspectiveOther: s.warpPerspectiveOther || 0,
            rotate: I.Ornt.decode(s.warpRotate),
          },
        }),
        o.bounds && (t.text.bounds = (0, I.descBoundsToBounds)(o.bounds)),
        o.boundingBox && (t.text.boundingBox = (0, I.descBoundsToBounds)(o.boundingBox)),
        o.substitutesUsed !== void 0 && (t.text.substitutesUsed = o.substitutesUsed),
        o.TxtC && (t.text.clickPoint = (0, I.horzVrtcToXY)(o.TxtC)),
        (o.TxPT !== void 0 || o.TxPR !== void 0 || o.TxMP !== void 0) &&
          ((t.text.textOnPath = {}),
          o.TxPT !== void 0 && (t.text.textOnPath.type = o.TxPT.split('.')[1]),
          o.TxPR !== void 0 && (t.text.textOnPath.direction = o.TxPR.split('.')[1]),
          o.TxMP !== void 0 && (t.text.textOnPath.mirror = o.TxMP)),
        o.VAlign !== void 0 && (t.text.verticalAlignment = o.VAlign),
        o.EngineData)
      ) {
        let a = (0, gl.parseEngineData)(o.EngineData, e),
          c = (0, _l.decodeEngineData)(a);
        t.text = Object.assign(Object.assign(Object.assign({}, t.text), c), {
          antiAlias: (i = t.text.antiAlias) !== null && i !== void 0 ? i : c.antiAlias,
        });
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t) => {
      var n, i, r, o, s, a, c;
      let l = t.text,
        f = l.warp || {},
        d = l.transform || [1, 0, 0, 1, 0, 0],
        u = Object.assign(
          Object.assign(
            Object.assign(
              Object.assign(
                Object.assign(
                  Object.assign(
                    Object.assign(
                      Object.assign(
                        Object.assign(
                          Object.assign(
                            Object.assign(
                              { 'Txt ': (l.text || '').replace(/\r?\n/g, '\r') },
                              l.clickPoint ? { TxtC: (0, I.xyToHorzVrtc)(l.clickPoint) } : {}
                            ),
                            l.substitutesUsed !== void 0
                              ? { substitutesUsed: !!l.substitutesUsed }
                              : {}
                          ),
                          {
                            textGridding: I.textGridding.encode(l.gridding),
                            Ornt: I.Ornt.encode(l.orientation),
                            AntA: I.Annt.encode(l.antiAlias),
                          }
                        ),
                        ((n = l.textOnPath) === null || n === void 0 ? void 0 : n.type) !== void 0
                          ? { TxPT: `TxPT.${l.textOnPath.type}` }
                          : {}
                      ),
                      ((i = l.textOnPath) === null || i === void 0 ? void 0 : i.direction) !==
                        void 0
                        ? { TxPR: `TxPR.${l.textOnPath.direction}` }
                        : {}
                    ),
                    ((r = l.textOnPath) === null || r === void 0 ? void 0 : r.mirror) !== void 0
                      ? { TxMP: !!l.textOnPath.mirror }
                      : {}
                  ),
                  l.bounds ? { bounds: (0, I.boundsToDescBounds)(l.bounds) } : {}
                ),
                l.boundingBox ? { boundingBox: (0, I.boundsToDescBounds)(l.boundingBox) } : {}
              ),
              { TextIndex: l.index || 0 }
            ),
            l.verticalAlignment !== void 0 ? { VAlign: l.verticalAlignment } : {}
          ),
          { EngineData: (0, gl.serializeEngineData)((0, _l.encodeEngineData)(l)) }
        );
      (0, S.writeInt16)(e, 1);
      for (let h = 0; h < 6; h++) (0, S.writeFloat64)(e, d[h]);
      ((0, S.writeInt16)(e, 50),
        (0, I.writeVersionAndDescriptor)(e, '', 'TxLr', u, 'text'),
        (0, S.writeInt16)(e, 1),
        (0, I.writeVersionAndDescriptor)(e, '', 'warp', Do(f)),
        (0, S.writeFloat32)(e, (o = l.left) !== null && o !== void 0 ? o : 0),
        (0, S.writeFloat32)(e, (s = l.top) !== null && s !== void 0 ? s : 0),
        (0, S.writeFloat32)(e, (a = l.right) !== null && a !== void 0 ? a : 0),
        (0, S.writeFloat32)(e, (c = l.bottom) !== null && c !== void 0 ? c : 0));
    }
  );
  N(
    'tySh',
    () => !1,
    (e, t, n) => {
      if ((0, x.readInt16)(e) !== 1) throw new Error('Invalid tySh version');
      let i = [];
      for (let c = 0; c < 6; c++) i.push((0, x.readFloat64)(e));
      if ((0, x.readInt16)(e) !== 6) throw new Error('Invalid tySh font version');
      let r = {
          transform: i,
          faces: [],
          styles: [],
          lines: [],
          color: { r: 0, g: 0, b: 0 },
          antiAlias: !1,
        },
        o = (0, x.readInt16)(e);
      for (let c = 0; c < o && n() >= 15; c++) {
        (0, x.consumeMemory)(e, x.NODE_COST);
        let l = (0, x.readInt16)(e);
        (0, x.readInt32)(e);
        let f = (0, x.readPascalString)(e, 1),
          d = (0, x.readPascalString)(e, 1),
          u = (0, x.readPascalString)(e, 1),
          h = (0, x.readInt16)(e),
          p = (0, x.readInt32)(e);
        if (p < 0 || p * 4 > n()) throw new Error('Invalid tySh design axes count');
        ((0, x.skipBytes)(e, p * 4),
          r.faces.push({ mark: l, name: f, familyName: d, styleName: u, script: h }));
      }
      let s = (0, x.readInt16)(e);
      for (let c = 0; c < s && n() >= 26; c++) {
        (0, x.consumeMemory)(e, x.NODE_COST);
        let l = (0, x.readInt16)(e),
          f = (0, x.readInt16)(e),
          d = (0, x.readInt32)(e),
          u = (0, x.readInt32)(e),
          h = (0, x.readInt32)(e),
          p = (0, x.readInt32)(e),
          g = (0, x.readInt32)(e),
          m = !!(0, x.readUint8)(e);
        ((0, x.readUint8)(e),
          r.styles.push({
            mark: l,
            faceMark: f,
            size: d,
            tracking: u,
            kerning: h,
            leading: p,
            baselineShift: g,
            autoKerning: m,
          }));
      }
      ((0, x.readInt16)(e),
        (0, x.readInt32)(e),
        (0, x.readInt32)(e),
        (0, x.readInt32)(e),
        (0, x.readInt32)(e),
        (0, x.readInt32)(e),
        (0, x.readInt32)(e));
      let a = (0, x.readInt16)(e);
      for (let c = 0; c < a && n() >= 8; c++) {
        let l = (0, x.readInt32)(e),
          f = (0, x.readInt16)(e),
          d = (0, x.readInt16)(e);
        if (l < 0 || l * 4 > n()) throw new Error('Invalid tySh character count');
        (0, x.consumeMemory)(e, (2 + l) * x.NODE_COST);
        let u = [];
        for (let h = 0; h < l; h++) {
          let p = (0, x.readUint16)(e),
            g = (0, x.readInt16)(e);
          u.push({ code: p, style: g });
        }
        r.lines.push({ orientation: f, alignment: d, chars: u });
      }
      ((r.color = (0, x.readColor)(e)),
        (r.antiAlias = !!(0, x.readUint8)(e)),
        t.text || (t.text = (0, _l.decodeLegacyTextData)(r)),
        (0, x.skipBytes)(e, n()));
    },
    () => {}
  );
  N(
    'SoCo',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'color',
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.vectorFill = (0, I.parseVectorContent)(i)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let { descriptor: n } = (0, I.serializeVectorContent)(t.vectorFill);
      (0, I.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  N(
    'GdFl',
    e =>
      e.vectorFill !== void 0 &&
      e.vectorStroke === void 0 &&
      (e.vectorFill.type === 'solid' || e.vectorFill.type === 'noise'),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.vectorFill = (0, I.parseVectorContent)(i)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let { descriptor: n } = (0, I.serializeVectorContent)(t.vectorFill);
      (0, I.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  N(
    'PtFl',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'pattern',
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.vectorFill = (0, I.parseVectorContent)(i)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let { descriptor: n } = (0, I.serializeVectorContent)(t.vectorFill);
      (0, I.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  N(
    'vscg',
    e => e.vectorFill !== void 0 && e.vectorStroke !== void 0,
    (e, t, n) => {
      (0, x.readSignature)(e);
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.vectorFill = (0, I.parseVectorContent)(i)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let { descriptor: n, key: i } = (0, I.serializeVectorContent)(t.vectorFill);
      ((0, S.writeSignature)(e, i), (0, I.writeVersionAndDescriptor)(e, '', 'null', n));
    }
  );
  function L0(e, t, n) {
    let i = (0, x.readFixedPointPath32)(e) * n,
      r = (0, x.readFixedPointPath32)(e) * t,
      o = (0, x.readFixedPointPath32)(e) * n,
      s = (0, x.readFixedPointPath32)(e) * t,
      a = (0, x.readFixedPointPath32)(e) * n,
      c = (0, x.readFixedPointPath32)(e) * t;
    return [r, i, s, o, c, a];
  }
  function iw(e, t, n, i) {
    ((0, S.writeFixedPointPath32)(e, t[1] / i),
      (0, S.writeFixedPointPath32)(e, t[0] / n),
      (0, S.writeFixedPointPath32)(e, t[3] / i),
      (0, S.writeFixedPointPath32)(e, t[2] / n),
      (0, S.writeFixedPointPath32)(e, t[5] / i),
      (0, S.writeFixedPointPath32)(e, t[4] / n));
  }
  Le.booleanOperations = ['exclude', 'combine', 'subtract', 'intersect'];
  function P0(e, t, n, i, r) {
    let o = e.offset + r,
      s = t.paths,
      a;
    for (; o - e.offset >= 26;) {
      (0, x.consumeMemory)(e, x.NODE_COST);
      let c = (0, x.readUint16)(e);
      switch (c) {
        case 0:
        case 3: {
          (0, x.readUint16)(e);
          let l = (0, x.readInt16)(e),
            f = (0, x.readUint16)(e);
          ((0, x.skipBytes)(e, 18),
            (a = { open: c === 3, knots: [], fillRule: f === 2 ? 'non-zero' : 'even-odd' }),
            l !== -1 && (a.operation = Le.booleanOperations[l]),
            s.push(a));
          break;
        }
        case 1:
        case 2:
        case 4:
        case 5:
          if (!a) throw new Error('Bezier knot record without subpath length record');
          a.knots.push({ linked: c === 1 || c === 4, points: L0(e, n, i) });
          break;
        case 6:
          (0, x.skipBytes)(e, 24);
          break;
        case 7: {
          let l = (0, x.readFixedPointPath32)(e),
            f = (0, x.readFixedPointPath32)(e),
            d = (0, x.readFixedPointPath32)(e),
            u = (0, x.readFixedPointPath32)(e),
            h = (0, x.readFixedPointPath32)(e);
          ((0, x.skipBytes)(e, 4),
            (t.clipboard = { top: l, left: f, bottom: d, right: u, resolution: h }));
          break;
        }
        case 8:
          ((t.fillStartsWithAllPixels = !!(0, x.readUint16)(e)), (0, x.skipBytes)(e, 22));
          break;
        default:
          throw new Error('Invalid vmsk section');
      }
    }
    return s;
  }
  function U0(e, t, n, i, r = !1) {
    ((0, S.writeUint16)(e, 6), (0, S.writeZeros)(e, 24));
    let o = t.clipboard;
    (o &&
      ((0, S.writeUint16)(e, 7),
      (0, S.writeFixedPointPath32)(e, o.top),
      (0, S.writeFixedPointPath32)(e, o.left),
      (0, S.writeFixedPointPath32)(e, o.bottom),
      (0, S.writeFixedPointPath32)(e, o.right),
      (0, S.writeFixedPointPath32)(e, o.resolution),
      (0, S.writeZeros)(e, 4)),
      (0, S.writeUint16)(e, 8),
      (0, S.writeUint16)(e, t.fillStartsWithAllPixels ? 1 : 0),
      (0, S.writeZeros)(e, 22));
    let s = -1;
    for (let a of t.paths) {
      ((a.operation || s < 0) && s++,
        (0, S.writeUint16)(e, a.open ? 3 : 0),
        (0, S.writeUint16)(e, a.knots.length),
        (0, S.writeUint16)(e, a.operation ? Le.booleanOperations.indexOf(a.operation) : -1),
        (0, S.writeUint16)(e, a.fillRule === 'non-zero' ? 2 : 1),
        (0, S.writeZeros)(e, 4),
        (0, S.writeUint32)(e, r ? s : 0),
        (0, S.writeZeros)(e, 10));
      let c = a.open ? 4 : 1,
        l = a.open ? 5 : 2;
      for (let { linked: f, points: d } of a.knots)
        ((0, S.writeUint16)(e, f ? c : l), iw(e, d, n, i));
    }
  }
  N(
    'vmsk',
    ye('vectorMask'),
    (e, t, n, { width: i, height: r }) => {
      if ((0, x.readUint32)(e) !== 3) throw new Error('Invalid vmsk version');
      t.vectorMask = { paths: [] };
      let o = t.vectorMask,
        s = (0, x.readUint32)(e);
      ((o.invert = (s & 1) !== 0),
        (o.notLink = (s & 2) !== 0),
        (o.disable = (s & 4) !== 0),
        P0(e, o, i, r, n()),
        (0, x.skipBytes)(e, n()));
    },
    (e, t, { width: n, height: i }) => {
      let r = t.vectorMask,
        o = (r.invert ? 1 : 0) | (r.notLink ? 2 : 0) | (r.disable ? 4 : 0);
      ((0, S.writeUint32)(e, 3), (0, S.writeUint32)(e, o), U0(e, r, n, i, !0));
    }
  );
  Mt('vsms', 'vmsk');
  N(
    'vowv',
    ye('vowv'),
    (e, t) => {
      t.vowv = (0, x.readUint32)(e);
    },
    (e, t) => {
      (0, S.writeUint32)(e, t.vowv);
    }
  );
  function ll(e) {
    return [
      (0, I.horzVrtcToXY)(e.rectangleCornerA),
      (0, I.horzVrtcToXY)(e.rectangleCornerB),
      (0, I.horzVrtcToXY)(e.rectangleCornerC),
      (0, I.horzVrtcToXY)(e.rectangleCornerD),
    ];
  }
  function cl(e) {
    return {
      rectangleCornerA: (0, I.xyToHorzVrtc)(e[0]),
      rectangleCornerB: (0, I.xyToHorzVrtc)(e[1]),
      rectangleCornerC: (0, I.xyToHorzVrtc)(e[2]),
      rectangleCornerD: (0, I.xyToHorzVrtc)(e[3]),
    };
  }
  function T0(e) {
    let t = [];
    for (let n of e.keyDescriptorList) {
      let i = {};
      (n.keyShapeInvalidated != null && (i.keyShapeInvalidated = n.keyShapeInvalidated),
        n.keyOriginType != null && (i.keyOriginType = n.keyOriginType),
        n.keyOriginResolution != null && (i.keyOriginResolution = n.keyOriginResolution),
        n.keyOriginShapeBBox &&
          (i.keyOriginShapeBoundingBox = {
            top: (0, I.parseUnitsOrNumber)(n.keyOriginShapeBBox['Top ']),
            left: (0, I.parseUnitsOrNumber)(n.keyOriginShapeBBox.Left),
            bottom: (0, I.parseUnitsOrNumber)(n.keyOriginShapeBBox.Btom),
            right: (0, I.parseUnitsOrNumber)(n.keyOriginShapeBBox.Rght),
          }));
      let r = n.keyOriginRRectRadii;
      (r &&
        (i.keyOriginRRectRadii = {
          topRight: (0, I.parseUnits)(r.topRight),
          topLeft: (0, I.parseUnits)(r.topLeft),
          bottomLeft: (0, I.parseUnits)(r.bottomLeft),
          bottomRight: (0, I.parseUnits)(r.bottomRight),
        }),
        n.keyOriginBoxCorners && (i.keyOriginBoxCorners = ll(n.keyOriginBoxCorners)),
        n.keyOriginPolySides != null && (i.keyOriginPolySides = n.keyOriginPolySides),
        n.keyOriginPolyCornerRadius != null &&
          (i.keyOriginPolyCornerRadius = n.keyOriginPolyCornerRadius),
        n.keyOriginPolyStarRatio &&
          (i.keyOriginPolyStarRatio = (0, I.parsePercent)(n.keyOriginPolyStarRatio)),
        n.keyOriginPolyPreviousTightBoxCorners &&
          (i.keyOriginPolyPreviousTightBoxCorners = ll(n.keyOriginPolyPreviousTightBoxCorners)),
        n.keyOriginPolyTrueRectCorners &&
          (i.keyOriginPolyTrueRectCorners = ll(n.keyOriginPolyTrueRectCorners)),
        n.keyOriginPolyPixelHSF != null && (i.keyOriginPolyPixelHSF = n.keyOriginPolyPixelHSF),
        n.keyOriginLineStart && (i.keyOriginLineStart = (0, I.horzVrtcToXY)(n.keyOriginLineStart)),
        n.keyOriginLineEnd && (i.keyOriginLineEnd = (0, I.horzVrtcToXY)(n.keyOriginLineEnd)),
        n.keyOriginLineWeight != null && (i.keyOriginLineWeight = n.keyOriginLineWeight),
        n.keyOriginLineArrowSt != null && (i.keyOriginLineArrowStart = n.keyOriginLineArrowSt),
        n.keyOriginLineArrowEnd != null && (i.keyOriginLineArrowEnd = n.keyOriginLineArrowEnd),
        n.keyOriginLineArrWdth != null && (i.keyOriginLineArrowWidth = n.keyOriginLineArrWdth),
        n.keyOriginLineArrLngth != null && (i.keyOriginLineArrowLength = n.keyOriginLineArrLngth),
        n.keyOriginLineArrConc != null && (i.keyOriginLineArrowConcavity = n.keyOriginLineArrConc));
      let o = n.Trnf;
      (o && (i.transform = [o.xx, o.xy, o.yx, o.yy, o.tx, o.ty]), t.push(i));
    }
    return t;
  }
  function R0(e) {
    let t = { keyDescriptorList: [] };
    for (let n = 0; n < e.length; n++) {
      let i = e[n];
      t.keyDescriptorList.push({});
      let r = t.keyDescriptorList[t.keyDescriptorList.length - 1];
      (i.keyOriginType != null && (r.keyOriginType = i.keyOriginType),
        i.keyOriginResolution != null && (r.keyOriginResolution = i.keyOriginResolution));
      let o = i.keyOriginRRectRadii;
      o &&
        (r.keyOriginRRectRadii = {
          unitValueQuadVersion: 1,
          topRight: (0, I.unitsValue)(o.topRight, 'topRight'),
          topLeft: (0, I.unitsValue)(o.topLeft, 'topLeft'),
          bottomLeft: (0, I.unitsValue)(o.bottomLeft, 'bottomLeft'),
          bottomRight: (0, I.unitsValue)(o.bottomRight, 'bottomRight'),
        });
      let s = i.keyOriginShapeBoundingBox;
      s &&
        (r.keyOriginShapeBBox = {
          unitValueQuadVersion: 1,
          'Top ': (0, I.unitsValue)(s.top, 'top'),
          Left: (0, I.unitsValue)(s.left, 'left'),
          Btom: (0, I.unitsValue)(s.bottom, 'bottom'),
          Rght: (0, I.unitsValue)(s.right, 'right'),
        });
      let a = i.keyOriginBoxCorners;
      (a && a.length === 4 && (r.keyOriginBoxCorners = cl(a)),
        i.keyOriginPolySides != null && (r.keyOriginPolySides = i.keyOriginPolySides),
        i.keyOriginPolyCornerRadius != null &&
          (r.keyOriginPolyCornerRadius = i.keyOriginPolyCornerRadius),
        i.keyOriginPolyStarRatio != null &&
          (r.keyOriginPolyStarRatio = (0, I.unitsPercentF)(i.keyOriginPolyStarRatio)));
      let c = i.keyOriginPolyPreviousTightBoxCorners;
      c && c.length === 4 && (r.keyOriginPolyPreviousTightBoxCorners = cl(c));
      let l = i.keyOriginPolyTrueRectCorners;
      (l && l.length === 4 && (r.keyOriginPolyTrueRectCorners = cl(l)),
        i.keyOriginPolyPixelHSF != null && (r.keyOriginPolyPixelHSF = i.keyOriginPolyPixelHSF),
        i.keyOriginLineEnd && (r.keyOriginLineEnd = (0, I.xyToHorzVrtc)(i.keyOriginLineEnd)),
        i.keyOriginLineStart && (r.keyOriginLineStart = (0, I.xyToHorzVrtc)(i.keyOriginLineStart)),
        i.keyOriginLineWeight != null && (r.keyOriginLineWeight = i.keyOriginLineWeight),
        i.keyOriginLineArrowStart != null && (r.keyOriginLineArrowSt = !!i.keyOriginLineArrowStart),
        i.keyOriginLineArrowEnd != null && (r.keyOriginLineArrowEnd = !!i.keyOriginLineArrowEnd),
        i.keyOriginLineArrowWidth != null && (r.keyOriginLineArrWdth = i.keyOriginLineArrowWidth),
        i.keyOriginLineArrowLength != null &&
          (r.keyOriginLineArrLngth = i.keyOriginLineArrowLength),
        i.keyOriginLineArrowConcavity != null &&
          (r.keyOriginLineArrConc = i.keyOriginLineArrowConcavity));
      let f = i.transform;
      (f &&
        f.length === 6 &&
        (r.Trnf = { xx: f[0], xy: f[1], yx: f[2], yy: f[3], tx: f[4], ty: f[5] }),
        i.keyShapeInvalidated != null && (r.keyShapeInvalidated = i.keyShapeInvalidated),
        (r.keyOriginIndex = n));
    }
    return t;
  }
  N(
    'vogk',
    ye('vectorOrigination'),
    (e, t, n) => {
      if ((0, x.readInt32)(e) !== 1) throw new Error('Invalid vogk version');
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.vectorOrigination = { keyDescriptorList: T0(i) }), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = R0(t.vectorOrigination.keyDescriptorList);
      ((0, S.writeInt32)(e, 1), (0, I.writeVersionAndDescriptor)(e, '', 'null', n));
    }
  );
  N(
    'lmfx',
    e => e.effects !== void 0 && !xl(e) && Eo(e.effects),
    (e, t, n) => {
      if ((0, x.readUint32)(e) !== 0) throw new Error('Invalid lmfx version');
      let r = (0, I.readVersionAndDescriptor)(e);
      ((t.effects = (0, I.parseEffects)(r, e)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = (0, I.serializeEffects)(t.effects, e, !0);
      ((0, S.writeUint32)(e, 0), (0, I.writeVersionAndDescriptor)(e, '', 'null', n));
    }
  );
  N(
    'lrFX',
    ye('effects'),
    (e, t, n) => {
      (t.effects || (t.effects = (0, _0.readEffects)(e)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      (0, _0.writeEffects)(e, t.effects);
    }
  );
  N(
    'luni',
    ye('name'),
    (e, t, n) => {
      if (n() > 4) {
        let i = (0, x.readUint32)(e);
        n() >= i * 2
          ? (t.name = (0, x.readUnicodeStringWithLength)(e, i))
          : e.logDevFeatures && e.log('name in luni section is too long');
      } else e.logDevFeatures && e.log('empty luni section');
      (0, x.skipBytes)(e, n());
    },
    (e, t) => {
      (0, S.writeUnicodeString)(e, t.name);
    }
  );
  N(
    'lnsr',
    ye('nameSource'),
    (e, t) => (t.nameSource = (0, x.readSignature)(e)),
    (e, t) => (0, S.writeSignature)(e, t.nameSource)
  );
  function rw(e) {
    return !!(e.animationFrames || e.timeline || e.comps);
  }
  function m0(e, t) {
    if (!t.explicitLayerIds) {
      let n = new Set(),
        i = r => {
          for (let o of r ?? []) (o.id !== void 0 && n.add(o.id), i(o.children));
        };
      (i(e.children), (t.explicitLayerIds = n));
    }
    return t.explicitLayerIds;
  }
  function fl(e, t) {
    var n;
    let i = (n = t.layerToId.get(e)) !== null && n !== void 0 ? n : e.id;
    if (i === void 0) throw new Error('Missing layer id');
    return i;
  }
  N(
    'lyid',
    e => e.id !== void 0 || rw(e),
    (e, t) => {
      t.id = (0, x.readUint32)(e);
    },
    (e, t, n, i) => {
      var r;
      let o;
      if (t.id !== void 0) {
        if (((o = t.id), i.layerIds.has(o))) {
          let s = m0(n, i);
          for (; i.layerIds.has(o) || s.has(o);) o += 100;
        }
      } else {
        let s = m0(n, i);
        for (
          o = (r = i.nextGeneratedLayerId) !== null && r !== void 0 ? r : 1;
          i.layerIds.has(o) || s.has(o);
        )
          o++;
        i.nextGeneratedLayerId = o + 1;
      }
      ((0, S.writeUint32)(e, o), i.layerIds.add(o), i.layerToId.set(t, o));
    }
  );
  N(
    'lsct',
    ye('sectionDivider'),
    (e, t, n) => {
      ((t.sectionDivider = { type: (0, x.readUint32)(e) }),
        n() && ((0, x.checkSignature)(e, '8BIM'), (t.sectionDivider.key = (0, x.readSignature)(e))),
        n() && (t.sectionDivider.subType = (0, x.readUint32)(e)));
    },
    (e, t) => {
      ((0, S.writeUint32)(e, t.sectionDivider.type),
        t.sectionDivider.key &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, t.sectionDivider.key),
          t.sectionDivider.subType !== void 0 && (0, S.writeUint32)(e, t.sectionDivider.subType)));
    }
  );
  Mt('lsdk', 'lsct');
  N(
    'clbl',
    ye('blendClippendElements'),
    (e, t) => {
      ((t.blendClippendElements = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, S.writeUint8)(e, t.blendClippendElements ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  N(
    'infx',
    ye('blendInteriorElements'),
    (e, t) => {
      ((t.blendInteriorElements = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, S.writeUint8)(e, t.blendInteriorElements ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  N(
    'knko',
    ye('knockout'),
    (e, t) => {
      ((t.knockout = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, S.writeUint8)(e, t.knockout ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  N(
    'lmgm',
    ye('layerMaskAsGlobalMask'),
    (e, t) => {
      ((t.layerMaskAsGlobalMask = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, S.writeUint8)(e, t.layerMaskAsGlobalMask ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  N(
    'vmgm',
    ye('vectorMaskAsGlobalMask'),
    (e, t) => {
      ((t.vectorMaskAsGlobalMask = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, S.writeUint8)(e, t.vectorMaskAsGlobalMask ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  N(
    'ffxi',
    ye('foreignEffectId'),
    (e, t) => {
      t.foreignEffectId = (0, x.readInt32)(e);
    },
    (e, t) => {
      (0, S.writeInt32)(e, t.foreignEffectId);
    }
  );
  N(
    'shpa',
    ye('patternData'),
    (e, t, n) => {
      if ((0, x.readInt32)(e) !== 0) throw new Error('Invalid shpa version');
      let i = (0, x.readInt32)(e);
      t.patternData = [];
      for (let r = 0; r < i && n() > 0; r++) {
        (0, x.consumeMemory)(e, 2 * x.NODE_COST);
        let o = (0, x.readSignature)(e),
          s = (0, x.readSignature)(e),
          a = (0, x.readInt32)(e),
          c = !!(0, x.readUint8)(e);
        (0, x.skipBytes)(e, 3);
        let l = [];
        for (let f = 0; f < a && n() > 0; f++) {
          (0, x.consumeMemory)(e, x.NODE_COST);
          let d = I.patternColorHandling.decode('.' + (0, x.readSignature)(e));
          (0, x.readPascalString)(e, 1);
          let u = (0, x.readUnicodeString)(e),
            h = (0, x.readPascalString)(e, 1);
          l.push({ colorHandling: d, name: u, id: h });
        }
        t.patternData.push({ signature: o, key: s, copyOnSheetDuplication: c, patterns: l });
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t) => {
      let n = t.patternData;
      ((0, S.writeInt32)(e, 0), (0, S.writeInt32)(e, n.length));
      for (let i of n) {
        ((0, S.writeSignature)(e, i.signature),
          (0, S.writeSignature)(e, i.key),
          (0, S.writeInt32)(e, i.patterns.length),
          (0, S.writeUint8)(e, i.copyOnSheetDuplication ? 1 : 0),
          (0, S.writeZeros)(e, 3));
        for (let r of i.patterns)
          ((0, S.writeSignature)(e, I.patternColorHandling.encode(r.colorHandling).split('.')[1]),
            (0, S.writePascalString)(e, r.name.replace(/[^\x20-\x7e]/g, '?'), 1),
            (0, S.writeUnicodeString)(e, r.name),
            (0, S.writePascalString)(e, r.id, 1));
      }
    }
  );
  N(
    'lspf',
    ye('protected'),
    (e, t) => {
      let n = (0, x.readUint32)(e);
      ((t.protected = {
        transparency: (n & 1) !== 0,
        composite: (n & 2) !== 0,
        position: (n & 4) !== 0,
      }),
        n & 8 && (t.protected.artboards = !0),
        n & 2147483648 && (t.protected.all = !0));
    },
    (e, t) => {
      let n =
        (t.protected.transparency ? 1 : 0) |
        (t.protected.composite ? 2 : 0) |
        (t.protected.position ? 4 : 0) |
        (t.protected.artboards ? 8 : 0) |
        (t.protected.all ? 2147483648 : 0);
      (0, S.writeUint32)(e, n >>> 0);
    }
  );
  N(
    'lclr',
    ye('layerColor'),
    (e, t) => {
      let n = (0, x.readUint16)(e);
      ((0, x.skipBytes)(e, 6), (t.layerColor = Te.layerColors[n]));
    },
    (e, t) => {
      let n = Te.layerColors.indexOf(t.layerColor);
      ((0, S.writeUint16)(e, n === -1 ? 0 : n), (0, S.writeZeros)(e, 6));
    }
  );
  function yl(e) {
    let t = {};
    return (
      e.exportAs &&
        ((t.exportAs = {}),
        e.exportAs.exportOption !== void 0 && (t.exportAs.exportOption = e.exportAs.exportOption),
        e.exportAs.scaleSettings !== void 0 &&
          (t.exportAs.scaleSettings = e.exportAs.scaleSettings)),
      e.generator_45_assets && (t.assets = e.generator_45_assets.json),
      e.layerTime !== void 0 && (t.layerTime = e.layerTime),
      e.crema && (t.crema = e.crema.json),
      t
    );
  }
  function z0(e) {
    let t = { _name: '', _classID: e.assets !== void 0 ? 'generatorSettings' : 'null' };
    return (
      e.exportAs &&
        ((t.exportAs = { _name: '', _classID: 'null' }),
        e.exportAs.exportOption !== void 0 && (t.exportAs.exportOption = e.exportAs.exportOption),
        e.exportAs.scaleSettings !== void 0 &&
          (t.exportAs.scaleSettings = e.exportAs.scaleSettings)),
      e.assets !== void 0 &&
        (t.generator_45_assets = { _name: '', _classID: 'generatorSettings', json: e.assets }),
      e.layerTime !== void 0 && (t.layerTime = e.layerTime),
      e.crema !== void 0 && (t.crema = { _name: '', _classID: 'null', json: e.crema }),
      { generatorSettings: t }
    );
  }
  function ml(e) {
    return e.width !== void 0;
  }
  var B0 = (0, Te.createEnum)('knockout', 'none', {
    none: 'none',
    shallow: 'shallow',
    deep: 'deep',
  });
  function b0(e, t) {
    (e['Md  '] !== void 0 && (t.blendMode = I.BlnM.decode(e['Md  '])),
      e.Opct !== void 0 && (t.opacity = (0, I.parsePercent)(e.Opct)),
      e.fillOpacity !== void 0 && (t.fillOpacity = (0, I.parsePercent)(e.fillOpacity)),
      e.blendInterior !== void 0 && (t.blendInteriorElements = e.blendInterior),
      e.blendClipped !== void 0 && (t.blendClippedElements = e.blendClipped),
      e.knockout !== void 0 && (t.knockout = B0.decode(e.knockout)));
  }
  function y0(e) {
    let t = {};
    return (
      e.blendMode !== void 0 && (t['Md  '] = I.BlnM.encode(e.blendMode)),
      e.opacity !== void 0 && (t.Opct = (0, I.unitsPercentF)(e.opacity)),
      e.fillOpacity !== void 0 && (t.fillOpacity = (0, I.unitsPercentF)(e.fillOpacity)),
      e.blendInteriorElements !== void 0 && (t.blendInterior = !!e.blendInteriorElements),
      e.blendClippedElements !== void 0 && (t.blendClipped = !!e.blendClippedElements),
      e.knockout !== void 0 && (t.knockout = B0.encode(e.knockout)),
      Object.keys(t).length ? t : void 0
    );
  }
  function w0(e, t) {
    let n = e.textLayerSettings;
    (n &&
      (t.text = {
        warp: {
          style: I.warpStyle.decode(n.warpStyle),
          value: n.warpValue || 0,
          perspective: n.warpPerspective || 0,
          perspectiveOther: n.warpPerspectiveOther || 0,
          rotate: I.Ornt.decode(n.warpRotate),
        },
        warpRect: n.textLayerSettingsWarpRect || [0, 0, 0, 0],
      }),
      e.placedLayerSettings && (t.placedLayerCompId = e.placedLayerSettings.placedLayerCompID));
  }
  function v0(e) {
    let t = {},
      n = e.text;
    return (
      n &&
        (t.textLayerSettings = {
          warpStyle: I.warpStyle.encode(n.warp.style),
          warpValue: n.warp.value || 0,
          warpPerspective: n.warp.perspective || 0,
          warpPerspectiveOther: n.warp.perspectiveOther || 0,
          warpRotate: I.Ornt.encode(n.warp.rotate),
          textLayerSettingsWarpRect: n.warpRect || [0, 0, 0, 0],
        }),
      e.placedLayerCompId !== void 0 &&
        (t.placedLayerSettings = { placedLayerCompID: e.placedLayerCompId }),
      Object.keys(t).length ? t : void 0
    );
  }
  N(
    'shmd',
    e =>
      e.timestamp !== void 0 ||
      e.animationFrames !== void 0 ||
      e.animationFrameFlags !== void 0 ||
      e.timeline !== void 0 ||
      e.comps !== void 0 ||
      (e.generatorSettings !== void 0 && !ml(e)),
    (e, t, n) => {
      let i = (0, x.readUint32)(e);
      for (let r = 0; r < i && n() >= 16; r++) {
        let o = (0, x.readSignature)(e);
        if (o !== '8BIM' && o !== '8ELE') throw new Error(`Invalid shmd signature: '${o}'`);
        let s = (0, x.readSignature)(e);
        ((0, x.readUint8)(e), (0, x.skipBytes)(e, 3));
        let a = e.offset + 4 + e.view.getUint32(e.offset);
        try {
          (0, x.readSection)(e, 1, c => {
            var l, f, d;
            if (s === 'cust') {
              let u = (0, I.readVersionAndDescriptor)(e);
              u.layerTime !== void 0 && (t.timestamp = u.layerTime);
            } else if (s === 'mlst') {
              let u = (0, I.readVersionAndDescriptor)(e);
              t.animationFrames = [];
              for (let h = 0; h < u.LaSt.length; h++) {
                let p = u.LaSt[h],
                  g = { frames: p.FrLs };
                (p.enab !== void 0 && (g.enable = p.enab),
                  p.Ofst && (g.offset = (0, I.horzVrtcToXY)(p.Ofst)),
                  !((l = p.IMsk) === null || l === void 0) &&
                    l.Ofst &&
                    (g.maskOffset = (0, I.horzVrtcToXY)(p.IMsk.Ofst)),
                  !((f = p.VMsk) === null || f === void 0) &&
                    f.Ofst &&
                    (g.vectorMaskOffset = (0, I.horzVrtcToXY)(p.VMsk.Ofst)),
                  p.FXRf && (g.referencePoint = (0, I.horzVrtcToXY)(p.FXRf)),
                  p.Lefx && (g.effects = (0, I.parseEffects)(p.Lefx, e)),
                  p.blendOptions && b0(p.blendOptions, g),
                  p.LSpc && w0(p.LSpc, g),
                  t.animationFrames.push(g));
              }
            } else if (s === 'mdyn') {
              (0, x.readUint16)(e);
              let u = (0, x.readUint8)(e),
                h = (0, x.readUint8)(e);
              t.animationFrameFlags = {
                propagateFrameOne: !u,
                unifyLayerPosition: (h & 1) !== 0,
                unifyLayerStyle: (h & 2) !== 0,
                unifyLayerVisibility: (h & 4) !== 0,
              };
            } else if (s === 'tmln') {
              let u = (0, I.readVersionAndDescriptor)(e),
                h = u.timeScope,
                p = {
                  start: (0, I.frac)(h.Strt),
                  duration: (0, I.frac)(h.duration),
                  inTime: (0, I.frac)(h.inTime),
                  outTime: (0, I.frac)(h.outTime),
                  autoScope: u.autoScope,
                  audioLevel: u.audioLevel,
                };
              (u.trackList && (p.tracks = (0, I.parseTrackList)(u.trackList, e)), (t.timeline = p));
            } else if (s === 'cmls') {
              let u = (0, I.readVersionAndDescriptor)(e);
              ((t.comps = { settings: [] }),
                u.origFXRefPoint &&
                  (t.comps.originalEffectsReferencePoint = {
                    x: u.origFXRefPoint.Hrzn,
                    y: u.origFXRefPoint.Vrtc,
                  }));
              for (let h of u.layerSettings) {
                t.comps.settings.push({ compList: h.compList });
                let p = t.comps.settings[t.comps.settings.length - 1];
                ('enab' in h && (p.enabled = h.enab),
                  h.Ofst && (p.offset = { x: h.Ofst.Hrzn, y: h.Ofst.Vrtc }),
                  !((d = h.vectorMask) === null || d === void 0) &&
                    d.Ofst &&
                    (p.vectorMaskOffset = (0, I.horzVrtcToXY)(h.vectorMask.Ofst)),
                  h.Lefx && (p.effects = (0, I.parseEffects)(h.Lefx, e)),
                  h.blendOptions && b0(h.blendOptions, p),
                  h.FXRefPoint &&
                    (p.effectsReferencePoint = { x: h.FXRefPoint.Hrzn, y: h.FXRefPoint.Vrtc }),
                  h.layerSpecific && w0(h.layerSpecific, p));
              }
            } else if (s === 'extn') {
              let u = (0, I.readVersionAndDescriptor)(e);
              u.generatorSettings && (t.generatorSettings = yl(u.generatorSettings));
            } else e.logMissingFeatures && e.log('Unhandled "shmd" section key', s);
            (0, x.skipBytes)(e, c());
          });
        } catch (c) {
          if (e.throwForMissingFeatures) throw c;
          (e.logMissingFeatures && e.log(`Failed to read "shmd" section key ${s}: ${c.message}`),
            (e.offset = a));
        }
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t, n, i) => {
      let { animationFrames: r, animationFrameFlags: o, timestamp: s, timeline: a, comps: c } = t,
        l = ml(t) ? void 0 : t.generatorSettings,
        f = 0;
      (r && f++,
        o && f++,
        a && f++,
        s !== void 0 && f++,
        c && f++,
        l && f++,
        (0, S.writeUint32)(e, f),
        r &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'mlst'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              let d = { LaID: fl(t, i), LaSt: [] };
              for (let u = 0; u < r.length; u++) {
                let h = r[u],
                  p = {};
                (h.enable !== void 0 && (p.enab = h.enable),
                  (p.FrLs = h.frames),
                  h.offset && (p.Ofst = (0, I.xyToHorzVrtc)(h.offset)),
                  h.maskOffset && (p.IMsk = { Ofst: (0, I.xyToHorzVrtc)(h.maskOffset) }),
                  h.vectorMaskOffset &&
                    (p.VMsk = { Ofst: (0, I.xyToHorzVrtc)(h.vectorMaskOffset) }),
                  h.referencePoint && (p.FXRf = (0, I.xyToHorzVrtc)(h.referencePoint)));
                let g = v0(h);
                (g && (p.LSpc = g),
                  h.effects && (p.Lefx = (0, I.serializeEffects)(h.effects, e, Eo(h.effects))));
                let m = y0(h);
                (m && (p.blendOptions = m), d.LaSt.push(p));
              }
              (0, I.writeVersionAndDescriptor)(e, '', 'null', d, I.layerStateRoot);
            },
            !0
          )),
        o &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'mdyn'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(e, 2, () => {
            ((0, S.writeUint16)(e, 0),
              (0, S.writeUint8)(e, o.propagateFrameOne ? 0 : 15),
              (0, S.writeUint8)(
                e,
                (o.unifyLayerPosition ? 1 : 0) |
                  (o.unifyLayerStyle ? 2 : 0) |
                  (o.unifyLayerVisibility ? 4 : 0)
              ));
          })),
        a &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'tmln'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              let d = {
                Vrsn: 1,
                timeScope: {
                  Vrsn: 1,
                  Strt: a.start,
                  duration: a.duration,
                  inTime: a.inTime,
                  outTime: a.outTime,
                },
                autoScope: a.autoScope,
                audioLevel: a.audioLevel,
              };
              (a.tracks && (d.trackList = (0, I.serializeTrackList)(a.tracks, e)),
                (d.LyrI = fl(t, i)),
                (0, I.writeVersionAndDescriptor)(e, '', 'null', d, 'anim'));
            },
            !0
          )),
        s !== void 0 &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'cust'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              let d = { layerTime: s };
              (0, I.writeVersionAndDescriptor)(e, '', 'metadata', d);
            },
            !0
          )),
        c &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'cmls'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              let d = {};
              (c.originalEffectsReferencePoint &&
                (d.origFXRefPoint = {
                  Hrzn: c.originalEffectsReferencePoint.x,
                  Vrtc: c.originalEffectsReferencePoint.y,
                }),
                (d.LyrI = fl(t, i)),
                (d.layerSettings = []));
              for (let u of c.settings) {
                let h = {};
                if (
                  (u.enabled !== void 0 && (h.enab = u.enabled),
                  u.offset && (h.Ofst = (0, I.xyToHorzVrtc)(u.offset)),
                  u.vectorMaskOffset &&
                    (h.vectorMask = { Ofst: (0, I.xyToHorzVrtc)(u.vectorMaskOffset) }),
                  u.effects)
                ) {
                  let m = (0, I.serializeEffects)(u.effects, e, !0),
                    { numModifyingFX: _ } = m,
                    v = tw(m, ['numModifyingFX']);
                  h.Lefx = v;
                }
                let p = y0(u);
                (p && (h.blendOptions = p),
                  u.effectsReferencePoint &&
                    (h.FXRefPoint = {
                      Hrzn: u.effectsReferencePoint.x,
                      Vrtc: u.effectsReferencePoint.y,
                    }));
                let g = v0(u);
                (g && (h.layerSpecific = g), (h.compList = u.compList), d.layerSettings.push(h));
              }
              (0, I.writeVersionAndDescriptor)(e, '', 'null', d, I.layerStateRoot);
            },
            !0
          )),
        l &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'extn'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              (0, I.writeVersionAndDescriptor)(e, '', 'null', z0(l));
            },
            !0
          )));
    }
  );
  N(
    'PxSc',
    ye('pixelSource'),
    (e, t) => {
      let n = (0, I.readVersionAndDescriptor)(e, !0);
      n.pixelSourceType === 1986285651
        ? (t.pixelSource = {
            type: 'vdPS',
            origin: { x: n.origin.Hrzn, y: n.origin.Vrtc },
            interpretation: {
              interpretAlpha: n.interpretation.interpretAlpha.split('.')[1],
              profile: n.interpretation.profile,
            },
            frameReader: {
              type: 'QTFR',
              link: {
                name: n.frameReader['Lnk ']['Nm  '],
                fullPath: n.frameReader['Lnk '].fullPath,
                originalPath: n.frameReader['Lnk '].originalPath,
                relativePath: n.frameReader['Lnk '].relPath,
                alias: n.frameReader['Lnk '].alis,
              },
              mediaDescriptor: n.frameReader.mediaDescriptor,
            },
            showAlteredVideo: n.showAlteredVideo,
          })
        : e.log('Unknown pixelSourceType');
    },
    (e, t) => {
      let n = t.pixelSource,
        i = {
          _name: '',
          _classID: 'PixelSource',
          pixelSourceType: 1986285651,
          descVersion: 1,
          origin: { Hrzn: n.origin.x, Vrtc: n.origin.y },
          interpretation: {
            _name: '',
            _classID: 'footageInterpretation',
            Vrsn: 1,
            interpretAlpha: `alphaInterpretation.${n.interpretation.interpretAlpha}`,
            profile: n.interpretation.profile,
          },
          frameReader: {
            _name: '',
            _classID: 'FrameReader',
            frameReaderType: 1364477522,
            descVersion: 1,
            'Lnk ': {
              _name: '',
              _classID: 'ExternalFileLink',
              descVersion: 2,
              'Nm  ': n.frameReader.link.name,
              fullPath: n.frameReader.link.fullPath,
              originalPath: n.frameReader.link.originalPath,
              alis: n.frameReader.link.alias,
              relPath: n.frameReader.link.relativePath,
            },
            mediaDescriptor: n.frameReader.mediaDescriptor,
          },
          showAlteredVideo: n.showAlteredVideo,
        };
      (0, I.writeVersionAndDescriptor)(e, '', 'PixelSource', i);
    }
  );
  N(
    'vstk',
    ye('vectorStroke'),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.vectorStroke = {
        strokeEnabled: i.strokeEnabled,
        fillEnabled: i.fillEnabled,
        lineWidth: (0, I.parseUnits)(i.strokeStyleLineWidth),
        lineDashOffset: (0, I.parseUnits)(i.strokeStyleLineDashOffset),
        miterLimit: i.strokeStyleMiterLimit,
        lineCapType: I.strokeStyleLineCapType.decode(i.strokeStyleLineCapType),
        lineJoinType: I.strokeStyleLineJoinType.decode(i.strokeStyleLineJoinType),
        lineAlignment: I.strokeStyleLineAlignment.decode(i.strokeStyleLineAlignment),
        scaleLock: i.strokeStyleScaleLock,
        strokeAdjust: i.strokeStyleStrokeAdjust,
        lineDashSet: (i.strokeStyleLineDashSet || []).map(I.parseUnits),
        blendMode: I.BlnM.decode(i.strokeStyleBlendMode),
        opacity: (0, I.parsePercent)(i.strokeStyleOpacity),
        content: (0, I.parseVectorContent)(i.strokeStyleContent),
        resolution: i.strokeStyleResolution,
      }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n, i, r;
      let o = t.vectorStroke,
        s = {
          strokeStyleVersion: 2,
          strokeEnabled: !!o.strokeEnabled,
          fillEnabled: !!o.fillEnabled,
          strokeStyleLineWidth: o.lineWidth || { value: 3, units: 'Points' },
          strokeStyleLineDashOffset: o.lineDashOffset || { value: 0, units: 'Points' },
          strokeStyleMiterLimit: (n = o.miterLimit) !== null && n !== void 0 ? n : 100,
          strokeStyleLineCapType: I.strokeStyleLineCapType.encode(o.lineCapType),
          strokeStyleLineJoinType: I.strokeStyleLineJoinType.encode(o.lineJoinType),
          strokeStyleLineAlignment: I.strokeStyleLineAlignment.encode(o.lineAlignment),
          strokeStyleScaleLock: !!o.scaleLock,
          strokeStyleStrokeAdjust: !!o.strokeAdjust,
          strokeStyleLineDashSet: o.lineDashSet || [],
          strokeStyleBlendMode: I.BlnM.encode(o.blendMode),
          strokeStyleOpacity: (0, I.unitsPercent)((i = o.opacity) !== null && i !== void 0 ? i : 1),
          strokeStyleContent: (0, I.serializeVectorContent)(
            o.content || { type: 'color', color: { r: 0, g: 0, b: 0 } }
          ).descriptor,
          strokeStyleResolution: (r = o.resolution) !== null && r !== void 0 ? r : 72,
        };
      (0, I.writeVersionAndDescriptor)(e, '', 'strokeStyle', s);
    }
  );
  N(
    'artb',
    ye('artboard'),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e),
        r = i.artboardRect;
      ((t.artboard = {
        rect: { top: r['Top '], left: r.Left, bottom: r.Btom, right: r.Rght },
        guideIndices: i.guideIndeces,
        presetName: i.artboardPresetName,
      }),
        i['Clr '] && (t.artboard.color = (0, I.parseColor)(i['Clr '])),
        i.artboardBackgroundType !== void 0 &&
          (t.artboard.backgroundType = i.artboardBackgroundType),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n;
      let i = t.artboard,
        r = i.rect,
        o = {
          artboardRect: { 'Top ': r.top, Left: r.left, Btom: r.bottom, Rght: r.right },
          guideIndeces: i.guideIndices || [],
          artboardPresetName: i.presetName || '',
          'Clr ': (0, I.serializeColor)(i.color),
          artboardBackgroundType: (n = i.backgroundType) !== null && n !== void 0 ? n : 1,
        };
      (0, I.writeVersionAndDescriptor)(e, '', 'artboard', o);
    }
  );
  N(
    'sn2P',
    ye('usingAlignedRendering'),
    (e, t) => (t.usingAlignedRendering = !!(0, x.readUint32)(e)),
    (e, t) => (0, S.writeUint32)(e, t.usingAlignedRendering ? 1 : 0)
  );
  var bi = ['unknown', 'vector', 'raster', 'image stack'];
  function j0(e) {
    var t, n, i, r, o, s;
    let a = Object.assign(
      Object.assign(
        { style: I.warpStyle.decode(e.warpStyle) },
        e.warpValues ? { values: e.warpValues } : { value: e.warpValue || 0 }
      ),
      {
        perspective: e.warpPerspective || 0,
        perspectiveOther: e.warpPerspectiveOther || 0,
        rotate: I.Ornt.decode(e.warpRotate),
        bounds: e.bounds && {
          top: (0, I.parseUnitsOrNumber)(e.bounds['Top ']),
          left: (0, I.parseUnitsOrNumber)(e.bounds.Left),
          bottom: (0, I.parseUnitsOrNumber)(e.bounds.Btom),
          right: (0, I.parseUnitsOrNumber)(e.bounds.Rght),
        },
        uOrder: e.uOrder,
        vOrder: e.vOrder,
      }
    );
    (e.deformNumRows != null || e.deformNumCols != null) &&
      ((a.deformNumRows = e.deformNumRows), (a.deformNumCols = e.deformNumCols));
    let c = e.customEnvelopeWarp;
    if (c) {
      a.customEnvelopeWarp = { meshPoints: [] };
      let l =
          ((t = c.meshPoints.find(d => d.type === 'Hrzn')) === null || t === void 0
            ? void 0
            : t.values) || [],
        f =
          ((n = c.meshPoints.find(d => d.type === 'Vrtc')) === null || n === void 0
            ? void 0
            : n.values) || [];
      for (let d = 0; d < l.length; d++) a.customEnvelopeWarp.meshPoints.push({ x: l[d], y: f[d] });
      (c.quiltSliceX || c.quiltSliceY) &&
        ((a.customEnvelopeWarp.quiltSliceX =
          ((r = (i = c.quiltSliceX) === null || i === void 0 ? void 0 : i[0]) === null ||
          r === void 0
            ? void 0
            : r.values) || []),
        (a.customEnvelopeWarp.quiltSliceY =
          ((s = (o = c.quiltSliceY) === null || o === void 0 ? void 0 : o[0]) === null ||
          s === void 0
            ? void 0
            : s.values) || []));
    }
    return a;
  }
  function wl(e) {
    var t, n;
    return (
      e.deformNumCols != null ||
      e.deformNumRows != null ||
      ((t = e.customEnvelopeWarp) === null || t === void 0 ? void 0 : t.quiltSliceX) ||
      ((n = e.customEnvelopeWarp) === null || n === void 0 ? void 0 : n.quiltSliceY)
    );
  }
  function Do(e) {
    let t = e.bounds,
      n = Object.assign(
        Object.assign(
          { warpStyle: I.warpStyle.encode(e.style) },
          e.values ? { warpValues: e.values } : { warpValue: e.value || 0 }
        ),
        {
          warpPerspective: e.perspective || 0,
          warpPerspectiveOther: e.perspectiveOther || 0,
          warpRotate: I.Ornt.encode(e.rotate),
          bounds: {
            'Top ': (0, I.unitsValue)((t && t.top) || { units: 'Pixels', value: 0 }, 'bounds.top'),
            Left: (0, I.unitsValue)((t && t.left) || { units: 'Pixels', value: 0 }, 'bounds.left'),
            Btom: (0, I.unitsValue)(
              (t && t.bottom) || { units: 'Pixels', value: 0 },
              'bounds.bottom'
            ),
            Rght: (0, I.unitsValue)(
              (t && t.right) || { units: 'Pixels', value: 0 },
              'bounds.right'
            ),
          },
          uOrder: e.uOrder || 0,
          vOrder: e.vOrder || 0,
        }
      ),
      i = wl(e);
    if (i) {
      let o = n;
      ((o.deformNumRows = e.deformNumRows || 0), (o.deformNumCols = e.deformNumCols || 0));
    }
    let r = e.customEnvelopeWarp;
    if (r) {
      let o = r.meshPoints || [];
      if (i) {
        let s = n;
        s.customEnvelopeWarp = {
          _name: '',
          _classID: 'customEnvelopeWarp',
          quiltSliceX: [{ type: 'quiltSliceX', values: r.quiltSliceX || [] }],
          quiltSliceY: [{ type: 'quiltSliceY', values: r.quiltSliceY || [] }],
          meshPoints: [
            { type: 'Hrzn', values: o.map(a => a.x) },
            { type: 'Vrtc', values: o.map(a => a.y) },
          ],
        };
      } else
        n.customEnvelopeWarp = {
          _name: '',
          _classID: 'customEnvelopeWarp',
          meshPoints: [
            { type: 'Hrzn', values: o.map(s => s.x) },
            { type: 'Vrtc', values: o.map(s => s.y) },
          ],
        };
    }
    return n;
  }
  N(
    'PlLd',
    e => !!e.placedLayer && !e.placedLayer.external,
    (e, t, n) => {
      if ((0, x.readSignature)(e) !== 'plcL') throw new Error('Invalid PlLd signature');
      if ((0, x.readInt32)(e) !== 3) throw new Error('Invalid PlLd version');
      let i = (0, x.readPascalString)(e, 1),
        r = (0, x.readInt32)(e),
        o = (0, x.readInt32)(e);
      (0, x.readInt32)(e);
      let s = (0, x.readInt32)(e);
      if (!bi[s]) throw new Error('Invalid PlLd type');
      let a = [];
      for (let f = 0; f < 8; f++) a.push((0, x.readFloat64)(e));
      let c = (0, x.readInt32)(e);
      if (c !== 0) throw new Error(`Invalid Warp version ${c}`);
      let l = (0, I.readVersionAndDescriptor)(e);
      ((t.placedLayer = t.placedLayer || {
        id: i,
        type: bi[s],
        pageNumber: r,
        totalPages: o,
        transform: a,
        warp: j0(l),
      }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.placedLayer;
      if (
        ((0, S.writeSignature)(e, 'plcL'),
        (0, S.writeInt32)(e, 3),
        !n.id ||
          typeof n.id != 'string' ||
          !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(n.id))
      )
        throw new Error(
          'Placed layer ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
        );
      if (
        ((0, S.writePascalString)(e, n.id, 1),
        (0, S.writeInt32)(e, n.pageNumber || 1),
        (0, S.writeInt32)(e, n.totalPages || 1),
        (0, S.writeInt32)(e, 16),
        bi.indexOf(n.type) === -1)
      )
        throw new Error('Invalid placedLayer type');
      (0, S.writeInt32)(e, bi.indexOf(n.type));
      for (let s = 0; s < 8; s++) (0, S.writeFloat64)(e, n.transform[s]);
      (0, S.writeInt32)(e, 0);
      let i = V0(n),
        o = wl(i) ? 'quiltWarp' : 'warp';
      (0, I.writeVersionAndDescriptor)(e, '', o, Do(i), o);
    }
  );
  var ow = ['_name', '_classID', 'presetKind', 'Adjs'],
    sw = ['_name', '_classID', 'Chnl', 'Inpt', 'Otpt', 'Gmm '];
  function aw(e) {
    let t = Math.floor(e.byteLength / 4);
    return new Float32Array(e.buffer.slice(e.byteOffset, e.byteOffset + t * 4), 0, t);
  }
  function lw(e) {
    let t = Math.floor(e.byteLength / 4);
    return new Uint32Array(e.buffer.slice(e.byteOffset, e.byteOffset + t * 4), 0, t);
  }
  function ul(e) {
    return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
  }
  function Fo(e) {
    let t = [];
    for (let n = 0; n < e.length; n += 2) t.push({ x: e[n], y: e[n + 1] });
    return t;
  }
  function lr(e) {
    let t = [];
    for (let n = 0; n < e.length; n++) t.push(e[n].x, e[n].y);
    return t;
  }
  function x0(e) {
    return Fo(aw(e));
  }
  function cr(e) {
    return { x: (0, I.parseUnits)(e.Hrzn), y: (0, I.parseUnits)(e.Vrtc) };
  }
  function fr(e) {
    return {
      _name: '',
      _classID: 'Pnt ',
      Hrzn: (0, I.unitsValue)(e.x, 'x'),
      Vrtc: (0, I.unitsValue)(e.y, 'y'),
    };
  }
  var dl = [
      ['red', 'R'],
      ['orange', 'O'],
      ['yellow', 'Y'],
      ['green', 'G'],
      ['aqua', 'A'],
      ['blue', 'B'],
      ['purple', 'P'],
      ['magenta', 'M'],
    ],
    bl = [
      ['version', 'CrVe'],
      ['processVersion', 'PrVN'],
      ['processVersionCode', 'PrVe'],
      ['whiteBalance', 'WBal'],
      ['temperature', 'Temp'],
      ['tint', 'Tint'],
      ['exposure', 'Ex12'],
      ['contrast', 'Cr12'],
      ['highlights', 'Hi12'],
      ['shadows', 'Sh12'],
      ['whites', 'Wh12'],
      ['blacks', 'Bk12'],
      ['texture', 'CrTx'],
      ['clarity', 'Cl12'],
      ['dehaze', 'Dhze'],
      ['vibrance', 'Vibr'],
      ['saturation', 'Strt'],
      ['parametricCurve.shadows', 'PC_S'],
      ['parametricCurve.darks', 'PC_D'],
      ['parametricCurve.lights', 'PC_L'],
      ['parametricCurve.highlights', 'PC_H'],
      ['parametricCurve.shadowSplit', 'PC_1'],
      ['parametricCurve.midtoneSplit', 'PC_2'],
      ['parametricCurve.highlightSplit', 'PC_3'],
      ['pointCurve.composite', 'Crv '],
      ['pointCurve.red', 'CrvR'],
      ['pointCurve.green', 'CrvG'],
      ['pointCurve.blue', 'CrvB'],
      ...dl.map(([e, t]) => [`hsl.hue.${e}`, `HA_${t}`]),
      ...dl.map(([e, t]) => [`hsl.saturation.${e}`, `SA_${t}`]),
      ...dl.map(([e, t]) => [`hsl.luminance.${e}`, `LA_${t}`]),
      ['colorGrading.shadows.hue', 'STSH'],
      ['colorGrading.shadows.saturation', 'STSS'],
      ['colorGrading.shadows.luminance', 'CgSL'],
      ['colorGrading.midtones.hue', 'CgMH'],
      ['colorGrading.midtones.saturation', 'CgMS'],
      ['colorGrading.midtones.luminance', 'CgML'],
      ['colorGrading.highlights.hue', 'STHH'],
      ['colorGrading.highlights.saturation', 'STHS'],
      ['colorGrading.highlights.luminance', 'CgHL'],
      ['colorGrading.global.hue', 'CgGH'],
      ['colorGrading.global.saturation', 'CgGS'],
      ['colorGrading.global.luminance', 'CgGL'],
      ['colorGrading.blending', 'CgBl'],
      ['colorGrading.balance', 'STB '],
      ['sharpening.amount', 'Shrp'],
      ['sharpening.radius', 'ShpR'],
      ['sharpening.detail', 'ShpD'],
      ['sharpening.masking', 'ShpM'],
      ['noiseReduction.luminance', 'LNR '],
      ['noiseReduction.luminanceDetail', 'LNRD'],
      ['noiseReduction.luminanceContrast', 'LNRC'],
      ['noiseReduction.color', 'CNR '],
      ['noiseReduction.colorDetail', 'CNRD'],
      ['noiseReduction.colorSmoothness', 'CNRS'],
      ['grain.amount', 'GRNA'],
      ['grain.size', 'GRNS'],
      ['grain.roughness', 'GRNF'],
      ['postCropVignette.amount', 'PCVA'],
      ['postCropVignette.midpoint', 'PCVM'],
      ['postCropVignette.feather', 'PCVF'],
      ['postCropVignette.roundness', 'PCVR'],
    ],
    N0 = ['Crv ', 'CrvR', 'CrvG', 'CrvB'],
    cw = 2783;
  function fw(e, t) {
    var n;
    let i = {};
    for (let [r, o] of bl) {
      let s = e[o];
      if (s === void 0) continue;
      if (o === 'WBal') s = s.split('.')[1];
      else if (N0.includes(o)) {
        let l = s;
        s = [];
        for (let f = 0; f + 1 < l.length; f += 2) s.push({ input: l[f], output: l[f + 1] });
      }
      let a = r.split('.'),
        c = i;
      for (let l = 0; l < a.length - 1; l++)
        c = c[a[l]] = (n = c[a[l]]) !== null && n !== void 0 ? n : {};
      c[a[a.length - 1]] = s;
    }
    for (let r of Object.keys(e))
      r !== '_name' &&
        r !== '_classID' &&
        !bl.some(o => o[1] === r) &&
        t.logMissingFeatures &&
        t.log(`Unhandled Camera Raw Filter setting: ${r}`);
    return i;
  }
  function uw(e) {
    let t = { _name: '', _classID: I.cameraRawFilterClassID };
    for (let [n, i] of bl) {
      let r = e;
      for (let o of n.split('.')) r = r?.[o];
      r !== void 0 &&
        (i === 'WBal'
          ? (r = `WBal.${r}`)
          : N0.includes(i)
            ? (r = r.flatMap(o => [Math.round(o.input), Math.round(o.output)]))
            : typeof r == 'number' && i !== 'Ex12' && i !== 'ShpR' && (r = Math.round(r)),
        (t[i] = r));
    }
    return t;
  }
  function dw(e, t) {
    let n = {
      name: e['Nm  '],
      opacity: (0, I.parsePercent)(e.blendOptions.Opct),
      blendMode: I.BlnM.decode(e.blendOptions['Md  ']),
      enabled: e.enab,
      hasOptions: e.hasoptions,
      foregroundColor: (0, I.parseColor)(e.FrgC),
      backgroundColor: (0, I.parseColor)(e.BckC),
    };
    if ('Fltr' in e && e.Fltr._classID === I.cameraRawFilterClassID)
      return Object.assign(Object.assign({}, n), { type: 'camera raw', filter: fw(e.Fltr, t) });
    if ('Fltr' in e)
      switch (e.Fltr._classID) {
        case 'boxblur':
          return Object.assign(Object.assign({}, n), {
            type: 'box blur',
            filter: { radius: (0, I.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'GsnB':
          return Object.assign(Object.assign({}, n), {
            type: 'gaussian blur',
            filter: { radius: (0, I.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'MtnB':
          return Object.assign(Object.assign({}, n), {
            type: 'motion blur',
            filter: { angle: e.Fltr.Angl, distance: (0, I.parseUnits)(e.Fltr.Dstn) },
          });
        case 'RdlB':
          return Object.assign(Object.assign({}, n), {
            type: 'radial blur',
            filter: {
              amount: e.Fltr.Amnt,
              method: I.BlrM.decode(e.Fltr.BlrM),
              quality: I.BlrQ.decode(e.Fltr.BlrQ),
            },
          });
        case 'shapeBlur':
          return Object.assign(Object.assign({}, n), {
            type: 'shape blur',
            filter: {
              radius: (0, I.parseUnits)(e.Fltr['Rds ']),
              customShape: { name: e.Fltr.customShape['Nm  '], id: e.Fltr.customShape.Idnt },
            },
          });
        case 'SmrB':
          return Object.assign(Object.assign({}, n), {
            type: 'smart blur',
            filter: {
              radius: e.Fltr['Rds '],
              threshold: e.Fltr.Thsh,
              quality: I.SmBQ.decode(e.Fltr.SmBQ),
              mode: I.SmBM.decode(e.Fltr.SmBM),
            },
          });
        case 'surfaceBlur':
          return Object.assign(Object.assign({}, n), {
            type: 'surface blur',
            filter: { radius: (0, I.parseUnits)(e.Fltr['Rds ']), threshold: e.Fltr.Thsh },
          });
        case 'Dspl':
          return Object.assign(Object.assign({}, n), {
            type: 'displace',
            filter: {
              horizontalScale: e.Fltr.HrzS,
              verticalScale: e.Fltr.VrtS,
              displacementMap: I.DspM.decode(e.Fltr.DspM),
              undefinedAreas: I.UndA.decode(e.Fltr.UndA),
              displacementFile: { signature: e.Fltr.DspF.sig, path: e.Fltr.DspF.path },
            },
          });
        case 'Pnch':
          return Object.assign(Object.assign({}, n), {
            type: 'pinch',
            filter: { amount: e.Fltr.Amnt },
          });
        case 'Plr ':
          return Object.assign(Object.assign({}, n), {
            type: 'polar coordinates',
            filter: { conversion: I.Cnvr.decode(e.Fltr.Cnvr) },
          });
        case 'Rple':
          return Object.assign(Object.assign({}, n), {
            type: 'ripple',
            filter: { amount: e.Fltr.Amnt, size: I.RplS.decode(e.Fltr.RplS) },
          });
        case 'Shr ':
          return Object.assign(Object.assign({}, n), {
            type: 'shear',
            filter: {
              shearPoints: e.Fltr.ShrP.map(i => ({ x: i.Hrzn, y: i.Vrtc })),
              shearStart: e.Fltr.ShrS,
              shearEnd: e.Fltr.ShrE,
              undefinedAreas: I.UndA.decode(e.Fltr.UndA),
            },
          });
        case 'Sphr':
          return Object.assign(Object.assign({}, n), {
            type: 'spherize',
            filter: { amount: e.Fltr.Amnt, mode: I.SphM.decode(e.Fltr.SphM) },
          });
        case 'Twrl':
          return Object.assign(Object.assign({}, n), {
            type: 'twirl',
            filter: { angle: e.Fltr.Angl },
          });
        case 'Wave':
          return Object.assign(Object.assign({}, n), {
            type: 'wave',
            filter: {
              numberOfGenerators: e.Fltr.NmbG,
              type: I.Wvtp.decode(e.Fltr.Wvtp),
              wavelength: { min: e.Fltr.WLMn, max: e.Fltr.WLMx },
              amplitude: { min: e.Fltr.AmMn, max: e.Fltr.AmMx },
              scale: { x: e.Fltr.SclH, y: e.Fltr.SclV },
              randomSeed: e.Fltr.RndS,
              undefinedAreas: I.UndA.decode(e.Fltr.UndA),
            },
          });
        case 'ZgZg':
          return Object.assign(Object.assign({}, n), {
            type: 'zigzag',
            filter: { amount: e.Fltr.Amnt, ridges: e.Fltr.NmbR, style: I.ZZTy.decode(e.Fltr.ZZTy) },
          });
        case 'AdNs':
          return Object.assign(Object.assign({}, n), {
            type: 'add noise',
            filter: {
              amount: (0, I.parsePercent)(e.Fltr.Nose),
              distribution: I.Dstr.decode(e.Fltr.Dstr),
              monochromatic: e.Fltr.Mnch,
              randomSeed: e.Fltr.FlRs,
            },
          });
        case 'DstS':
          return Object.assign(Object.assign({}, n), {
            type: 'dust and scratches',
            filter: { radius: e.Fltr['Rds '], threshold: e.Fltr.Thsh },
          });
        case 'Mdn ':
          return Object.assign(Object.assign({}, n), {
            type: 'median',
            filter: { radius: (0, I.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'denoise':
          return Object.assign(Object.assign({}, n), {
            type: 'reduce noise',
            filter: {
              preset: e.Fltr.preset,
              removeJpegArtifact: e.Fltr.removeJPEGArtifact,
              reduceColorNoise: (0, I.parsePercent)(e.Fltr.ClNs),
              sharpenDetails: (0, I.parsePercent)(e.Fltr.Shrp),
              channelDenoise: e.Fltr.channelDenoise.map(i =>
                Object.assign(
                  { channels: i.Chnl.map(I.Chnl.decode), amount: i.Amnt },
                  i.EdgF ? { preserveDetails: i.EdgF } : {}
                )
              ),
            },
          });
        case 'ClrH':
          return Object.assign(Object.assign({}, n), {
            type: 'color halftone',
            filter: {
              radius: e.Fltr['Rds '],
              angle1: e.Fltr.Ang1,
              angle2: e.Fltr.Ang2,
              angle3: e.Fltr.Ang3,
              angle4: e.Fltr.Ang4,
            },
          });
        case 'Crst':
          return Object.assign(Object.assign({}, n), {
            type: 'crystallize',
            filter: { cellSize: e.Fltr.ClSz, randomSeed: e.Fltr.FlRs },
          });
        case 'Mztn':
          return Object.assign(Object.assign({}, n), {
            type: 'mezzotint',
            filter: { type: I.MztT.decode(e.Fltr.MztT), randomSeed: e.Fltr.FlRs },
          });
        case 'Msc ':
          return Object.assign(Object.assign({}, n), {
            type: 'mosaic',
            filter: { cellSize: (0, I.parseUnits)(e.Fltr.ClSz) },
          });
        case 'Pntl':
          return Object.assign(Object.assign({}, n), {
            type: 'pointillize',
            filter: { cellSize: e.Fltr.ClSz, randomSeed: e.Fltr.FlRs },
          });
        case 'Clds':
          return Object.assign(Object.assign({}, n), {
            type: 'clouds',
            filter: { randomSeed: e.Fltr.FlRs },
          });
        case 'DfrC':
          return Object.assign(Object.assign({}, n), {
            type: 'difference clouds',
            filter: { randomSeed: e.Fltr.FlRs },
          });
        case 'Fbrs':
          return Object.assign(Object.assign({}, n), {
            type: 'fibers',
            filter: { variance: e.Fltr.Vrnc, strength: e.Fltr.Strg, randomSeed: e.Fltr.RndS },
          });
        case 'LnsF':
          return Object.assign(Object.assign({}, n), {
            type: 'lens flare',
            filter: {
              brightness: e.Fltr.Brgh,
              position: { x: e.Fltr.FlrC.Hrzn, y: e.Fltr.FlrC.Vrtc },
              lensType: I.Lns.decode(e.Fltr['Lns ']),
            },
          });
        case 'smartSharpen':
          return Object.assign(Object.assign({}, n), {
            type: 'smart sharpen',
            filter: {
              amount: (0, I.parsePercent)(e.Fltr.Amnt),
              radius: (0, I.parseUnits)(e.Fltr['Rds ']),
              threshold: e.Fltr.Thsh,
              angle: e.Fltr.Angl,
              moreAccurate: e.Fltr.moreAccurate,
              blur: I.blurType.decode(e.Fltr.blur),
              preset: e.Fltr.preset,
              shadow: {
                fadeAmount: (0, I.parsePercent)(e.Fltr.sdwM.Amnt),
                tonalWidth: (0, I.parsePercent)(e.Fltr.sdwM.Wdth),
                radius: e.Fltr.sdwM['Rds '],
              },
              highlight: {
                fadeAmount: (0, I.parsePercent)(e.Fltr.hglM.Amnt),
                tonalWidth: (0, I.parsePercent)(e.Fltr.hglM.Wdth),
                radius: e.Fltr.hglM['Rds '],
              },
            },
          });
        case 'UnsM':
          return Object.assign(Object.assign({}, n), {
            type: 'unsharp mask',
            filter: {
              amount: (0, I.parsePercent)(e.Fltr.Amnt),
              radius: (0, I.parseUnits)(e.Fltr['Rds ']),
              threshold: e.Fltr.Thsh,
            },
          });
        case 'Dfs ':
          return Object.assign(Object.assign({}, n), {
            type: 'diffuse',
            filter: { mode: I.DfsM.decode(e.Fltr['Md  ']), randomSeed: e.Fltr.FlRs },
          });
        case 'Embs':
          return Object.assign(Object.assign({}, n), {
            type: 'emboss',
            filter: { angle: e.Fltr.Angl, height: e.Fltr.Hght, amount: e.Fltr.Amnt },
          });
        case 'Extr':
          return Object.assign(Object.assign({}, n), {
            type: 'extrude',
            filter: {
              type: I.ExtT.decode(e.Fltr.ExtT),
              size: e.Fltr.ExtS,
              depth: e.Fltr.ExtD,
              depthMode: I.ExtR.decode(e.Fltr.ExtR),
              randomSeed: e.Fltr.FlRs,
              solidFrontFaces: e.Fltr.ExtF,
              maskIncompleteBlocks: e.Fltr.ExtM,
            },
          });
        case 'Tls ':
          return Object.assign(Object.assign({}, n), {
            type: 'tiles',
            filter: {
              numberOfTiles: e.Fltr.TlNm,
              maximumOffset: e.Fltr.TlOf,
              fillEmptyAreaWith: I.FlCl.decode(e.Fltr.FlCl),
              randomSeed: e.Fltr.FlRs,
            },
          });
        case 'TrcC':
          return Object.assign(Object.assign({}, n), {
            type: 'trace contour',
            filter: { level: e.Fltr['Lvl '], edge: I.CntE.decode(e.Fltr['Edg ']) },
          });
        case 'Wnd ':
          return Object.assign(Object.assign({}, n), {
            type: 'wind',
            filter: { method: I.WndM.decode(e.Fltr.WndM), direction: I.Drct.decode(e.Fltr.Drct) },
          });
        case 'Dntr':
          return Object.assign(Object.assign({}, n), {
            type: 'de-interlace',
            filter: {
              eliminate: I.IntE.decode(e.Fltr.IntE),
              newFieldsBy: I.IntC.decode(e.Fltr.IntC),
            },
          });
        case 'Cstm':
          return Object.assign(Object.assign({}, n), {
            type: 'custom',
            filter: { scale: e.Fltr['Scl '], offset: e.Fltr.Ofst, matrix: e.Fltr.Mtrx },
          });
        case 'HghP':
          return Object.assign(Object.assign({}, n), {
            type: 'high pass',
            filter: { radius: (0, I.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Mxm ':
          return Object.assign(Object.assign({}, n), {
            type: 'maximum',
            filter: { radius: (0, I.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Mnm ':
          return Object.assign(Object.assign({}, n), {
            type: 'minimum',
            filter: { radius: (0, I.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Ofst':
          return Object.assign(Object.assign({}, n), {
            type: 'offset',
            filter: {
              horizontal: e.Fltr.Hrzn,
              vertical: e.Fltr.Vrtc,
              undefinedAreas: I.FlMd.decode(e.Fltr['Fl  ']),
            },
          });
        case 'rigidTransform':
          return Object.assign(Object.assign({}, n), {
            type: 'puppet',
            filter: {
              rigidType: e.Fltr.rigidType,
              bounds: [
                { x: e.Fltr.PuX0, y: e.Fltr.PuY0 },
                { x: e.Fltr.PuX1, y: e.Fltr.PuY1 },
                { x: e.Fltr.PuX2, y: e.Fltr.PuY2 },
                { x: e.Fltr.PuX3, y: e.Fltr.PuY3 },
              ],
              puppetShapeList: (e.Fltr.puppetShapeList || []).map(i => ({
                rigidType: i.rigidType,
                originalVertexArray: x0(i.originalVertexArray),
                deformedVertexArray: x0(i.deformedVertexArray),
                indexArray: Array.from(lw(i.indexArray)),
                pinOffsets: Fo(i.pinOffsets),
                posFinalPins: Fo(i.posFinalPins),
                pinVertexIndices: i.pinVertexIndices,
                selectedPin: i.selectedPin,
                pinPosition: Fo(i.PinP),
                pinRotation: i.PnRt,
                pinOverlay: i.PnOv,
                pinDepth: i.PnDp,
                meshQuality: i.meshQuality,
                meshExpansion: i.meshExpansion,
                meshRigidity: i.meshRigidity,
                imageResolution: i.imageResolution,
                meshBoundaryPath: {
                  pathComponents: i.meshBoundaryPath.pathComponents.map(r => ({
                    shapeOperation: r.shapeOperation.split('.')[1],
                    paths: r.SbpL.map(o => ({
                      closed: o.Clsp,
                      points: o['Pts '].map(s => ({
                        anchor: cr(s.Anch),
                        forward: cr(s['Fwd ']),
                        backward: cr(s['Bwd ']),
                        smooth: s.Smoo,
                      })),
                    })),
                  })),
                },
              })),
            },
          });
        case 'PbPl': {
          let i = [],
            r = e.Fltr;
          for (let o = 0; o < ot.length && r[`PN${ot[o]}a`]; o++)
            for (let s = 0; s < ot.length && r[`PN${ot[o]}${ot[s]}`]; s++)
              i.push({ name: r[`PN${ot[o]}${ot[s]}`], value: r[`PF${ot[o]}${ot[s]}`] });
          return Object.assign(Object.assign({}, n), {
            type: 'oil paint plugin',
            filter: { name: e.Fltr.KnNm, gpu: e.Fltr.GpuY, lighting: e.Fltr.LIWy, parameters: i },
          });
        }
        case 'HsbP':
          return Object.assign(Object.assign({}, n), {
            type: 'hsb/hsl',
            filter: { inputMode: I.ClrS.decode(e.Fltr.Inpt), rowOrder: I.ClrS.decode(e.Fltr.Otpt) },
          });
        case 'oilPaint':
          return Object.assign(Object.assign({}, n), {
            type: 'oil paint',
            filter: {
              lightingOn: e.Fltr.lightingOn,
              stylization: e.Fltr.stylization,
              cleanliness: e.Fltr.cleanliness,
              brushScale: e.Fltr.brushScale,
              microBrush: e.Fltr.microBrush,
              lightDirection: e.Fltr.LghD,
              specularity: e.Fltr.specularity,
            },
          });
        case 'LqFy':
          return Object.assign(Object.assign({}, n), {
            type: 'liquify',
            filter: { liquifyMesh: e.Fltr.LqMe },
          });
        case 'perspectiveWarpTransform':
          return Object.assign(Object.assign({}, n), {
            type: 'perspective warp',
            filter: {
              vertices: e.Fltr.vertices.map(cr),
              warpedVertices: e.Fltr.warpedVertices.map(cr),
              quads: e.Fltr.quads.map(i => i.indices),
            },
          });
        case 'Crvs':
          return Object.assign(Object.assign({}, n), {
            type: 'curves',
            filter: Object.assign(
              Object.assign(
                {},
                e.Fltr.presetKind !== void 0
                  ? { presetKind: I.presetKindType.decode(e.Fltr.presetKind) }
                  : {}
              ),
              e.Fltr.Adjs
                ? {
                    adjustments: e.Fltr.Adjs.map(i => {
                      let r = i.Chnl.map(I.Chnl.decode);
                      if (i['Crv '])
                        return {
                          channels: r,
                          curve: i['Crv '].map(o => {
                            let s = { x: o.Hrzn, y: o.Vrtc };
                            return (o.Cnty && (s.curved = !0), s);
                          }),
                        };
                      if (i.Mpng) return { channels: r, values: i.Mpng };
                      throw new Error('Unknown curve adjustment');
                    }),
                  }
                : {}
            ),
          });
        case 'Lvls': {
          let i = e.Fltr.Adjs,
            r = (o, s) => Object.keys(o).every(a => s.indexOf(a) !== -1);
          if (!r(e.Fltr, ow) || (i && !i.every(o => r(o, sw)))) {
            if (t.throwForMissingFeatures) throw new Error('Unknown levels filter settings');
            t.logMissingFeatures && t.log('Skipped levels smart filter with unknown settings');
            return;
          }
          return Object.assign(Object.assign({}, n), {
            type: 'levels',
            filter: Object.assign(
              Object.assign(
                {},
                e.Fltr.presetKind !== void 0
                  ? { presetKind: I.presetKindType.decode(e.Fltr.presetKind) }
                  : {}
              ),
              i
                ? {
                    adjustments: i.map(o => {
                      let s = { channels: o.Chnl.map(I.Chnl.decode) };
                      return (
                        o.Inpt && ((s.shadowInput = o.Inpt[0]), (s.highlightInput = o.Inpt[1])),
                        o.Otpt && ((s.shadowOutput = o.Otpt[0]), (s.highlightOutput = o.Otpt[1])),
                        o['Gmm '] !== void 0 && (s.midtoneInput = o['Gmm ']),
                        s
                      );
                    }),
                  }
                : {}
            ),
          });
        }
        case 'BrgC':
          return Object.assign(Object.assign({}, n), {
            type: 'brightness/contrast',
            filter: {
              brightness: e.Fltr.Brgh,
              contrast: e.Fltr.Cntr,
              useLegacy: !!e.Fltr.useLegacy,
            },
          });
        default:
          if (t.throwForMissingFeatures)
            throw new Error(`Unknown filter classId: ${e.Fltr._classID}`);
          t.logMissingFeatures &&
            t.log(`Unhandled smart filter: ${e.Fltr._classID} (${e['Nm  ']})`);
          return;
      }
    else
      switch (e.filterID) {
        case 1098281575:
          return Object.assign(Object.assign({}, n), { type: 'average' });
        case 1114403360:
          return Object.assign(Object.assign({}, n), { type: 'blur' });
        case 1114403405:
          return Object.assign(Object.assign({}, n), { type: 'blur more' });
        case 1148416099:
          return Object.assign(Object.assign({}, n), { type: 'despeckle' });
        case 1180922912:
          return Object.assign(Object.assign({}, n), { type: 'facet' });
        case 1181902701:
          return Object.assign(Object.assign({}, n), { type: 'fragment' });
        case 1399353968:
          return Object.assign(Object.assign({}, n), { type: 'sharpen' });
        case 1399353925:
          return Object.assign(Object.assign({}, n), { type: 'sharpen edges' });
        case 1399353933:
          return Object.assign(Object.assign({}, n), { type: 'sharpen more' });
        case 1181639749:
          return Object.assign(Object.assign({}, n), { type: 'find edges' });
        case 1399616122:
          return Object.assign(Object.assign({}, n), { type: 'solarize' });
        case 1314149187:
          return Object.assign(Object.assign({}, n), { type: 'ntsc colors' });
        case 1231976050:
          return Object.assign(Object.assign({}, n), { type: 'invert' });
        default:
          if (t.throwForMissingFeatures) throw new Error(`Unknown filterID: ${e.filterID}`);
          t.logMissingFeatures && t.log(`Unhandled smart filter: ${e.filterID} (${e['Nm  ']})`);
          return;
      }
  }
  function hw(e, t) {
    return {
      enabled: e.enab,
      validAtPosition: e.validAtPosition,
      maskEnabled: e.filterMaskEnable,
      maskLinked: e.filterMaskLinked,
      maskExtendWithWhite: e.filterMaskExtendWithWhite,
      list: e.filterFXList.map(n => dw(n, t)).filter(n => !!n),
    };
  }
  function Vt(e) {
    return (0, I.unitsValue)(e.radius, 'radius');
  }
  function pw(e) {
    let t = {
      _name: '',
      _classID: 'filterFX',
      'Nm  ': e.name,
      blendOptions: {
        _name: '',
        _classID: 'blendOptions',
        Opct: (0, I.unitsPercentF)(e.opacity),
        'Md  ': I.BlnM.encode(e.blendMode),
      },
      enab: e.enabled,
      hasoptions: e.hasOptions,
      FrgC: (0, I.serializeColor)(e.foregroundColor),
      BckC: (0, I.serializeColor)(e.backgroundColor),
    };
    switch (e.type) {
      case 'average':
        return Object.assign(Object.assign({}, t), { filterID: 1098281575 });
      case 'blur':
        return Object.assign(Object.assign({}, t), { filterID: 1114403360 });
      case 'blur more':
        return Object.assign(Object.assign({}, t), { filterID: 1114403405 });
      case 'box blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Box Blur', _classID: 'boxblur', 'Rds ': Vt(e.filter) },
          filterID: 697,
        });
      case 'gaussian blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Gaussian Blur', _classID: 'GsnB', 'Rds ': Vt(e.filter) },
          filterID: 1198747202,
        });
      case 'motion blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Motion Blur',
            _classID: 'MtnB',
            Angl: e.filter.angle,
            Dstn: (0, I.unitsValue)(e.filter.distance, 'distance'),
          },
          filterID: 1299476034,
        });
      case 'radial blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Radial Blur',
            _classID: 'RdlB',
            Amnt: e.filter.amount,
            BlrM: I.BlrM.encode(e.filter.method),
            BlrQ: I.BlrQ.encode(e.filter.quality),
          },
          filterID: 1382313026,
        });
      case 'shape blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Shape Blur',
            _classID: 'shapeBlur',
            'Rds ': Vt(e.filter),
            customShape: {
              _name: '',
              _classID: 'customShape',
              'Nm  ': e.filter.customShape.name,
              Idnt: e.filter.customShape.id,
            },
          },
          filterID: 702,
        });
      case 'smart blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Smart Blur',
            _classID: 'SmrB',
            'Rds ': e.filter.radius,
            Thsh: e.filter.threshold,
            SmBQ: I.SmBQ.encode(e.filter.quality),
            SmBM: I.SmBM.encode(e.filter.mode),
          },
          filterID: 1399681602,
        });
      case 'surface blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Surface Blur',
            _classID: 'surfaceBlur',
            'Rds ': Vt(e.filter),
            Thsh: e.filter.threshold,
          },
          filterID: 701,
        });
      case 'displace':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Displace',
            _classID: 'Dspl',
            HrzS: e.filter.horizontalScale,
            VrtS: e.filter.verticalScale,
            DspM: I.DspM.encode(e.filter.displacementMap),
            UndA: I.UndA.encode(e.filter.undefinedAreas),
            DspF: {
              sig: e.filter.displacementFile.signature,
              path: e.filter.displacementFile.path,
            },
          },
          filterID: 1148416108,
        });
      case 'pinch':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Pinch', _classID: 'Pnch', Amnt: e.filter.amount },
          filterID: 1349411688,
        });
      case 'polar coordinates':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Polar Coordinates',
            _classID: 'Plr ',
            Cnvr: I.Cnvr.encode(e.filter.conversion),
          },
          filterID: 1349284384,
        });
      case 'ripple':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Ripple',
            _classID: 'Rple',
            Amnt: e.filter.amount,
            RplS: I.RplS.encode(e.filter.size),
          },
          filterID: 1383099493,
        });
      case 'shear':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Shear',
            _classID: 'Shr ',
            ShrP: e.filter.shearPoints.map(n => ({
              _name: '',
              _classID: 'Pnt ',
              Hrzn: n.x,
              Vrtc: n.y,
            })),
            UndA: I.UndA.encode(e.filter.undefinedAreas),
            ShrS: e.filter.shearStart,
            ShrE: e.filter.shearEnd,
          },
          filterID: 1399353888,
        });
      case 'spherize':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Spherize',
            _classID: 'Sphr',
            Amnt: e.filter.amount,
            SphM: I.SphM.encode(e.filter.mode),
          },
          filterID: 1399875698,
        });
      case 'twirl':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Twirl', _classID: 'Twrl', Angl: e.filter.angle },
          filterID: 1417114220,
        });
      case 'wave':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Wave',
            _classID: 'Wave',
            Wvtp: I.Wvtp.encode(e.filter.type),
            NmbG: e.filter.numberOfGenerators,
            WLMn: e.filter.wavelength.min,
            WLMx: e.filter.wavelength.max,
            AmMn: e.filter.amplitude.min,
            AmMx: e.filter.amplitude.max,
            SclH: e.filter.scale.x,
            SclV: e.filter.scale.y,
            UndA: I.UndA.encode(e.filter.undefinedAreas),
            RndS: e.filter.randomSeed,
          },
          filterID: 1466005093,
        });
      case 'zigzag':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'ZigZag',
            _classID: 'ZgZg',
            Amnt: e.filter.amount,
            NmbR: e.filter.ridges,
            ZZTy: I.ZZTy.encode(e.filter.style),
          },
          filterID: 1516722791,
        });
      case 'add noise':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Add Noise',
            _classID: 'AdNs',
            Dstr: I.Dstr.encode(e.filter.distribution),
            Nose: (0, I.unitsPercentF)(e.filter.amount),
            Mnch: e.filter.monochromatic,
            FlRs: e.filter.randomSeed,
          },
          filterID: 1097092723,
        });
      case 'despeckle':
        return Object.assign(Object.assign({}, t), { filterID: 1148416099 });
      case 'dust and scratches':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Dust & Scratches',
            _classID: 'DstS',
            'Rds ': e.filter.radius,
            Thsh: e.filter.threshold,
          },
          filterID: 1148417107,
        });
      case 'median':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Median', _classID: 'Mdn ', 'Rds ': Vt(e.filter) },
          filterID: 1298427424,
        });
      case 'reduce noise':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Reduce Noise',
            _classID: 'denoise',
            ClNs: (0, I.unitsPercentF)(e.filter.reduceColorNoise),
            Shrp: (0, I.unitsPercentF)(e.filter.sharpenDetails),
            removeJPEGArtifact: e.filter.removeJpegArtifact,
            channelDenoise: e.filter.channelDenoise.map(n =>
              Object.assign(
                {
                  _name: '',
                  _classID: 'channelDenoiseParams',
                  Chnl: n.channels.map(i => I.Chnl.encode(i)),
                  Amnt: n.amount,
                },
                n.preserveDetails ? { EdgF: n.preserveDetails } : {}
              )
            ),
            preset: e.filter.preset,
          },
          filterID: 633,
        });
      case 'color halftone':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Color Halftone',
            _classID: 'ClrH',
            'Rds ': e.filter.radius,
            Ang1: e.filter.angle1,
            Ang2: e.filter.angle2,
            Ang3: e.filter.angle3,
            Ang4: e.filter.angle4,
          },
          filterID: 1131180616,
        });
      case 'crystallize':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Crystallize',
            _classID: 'Crst',
            ClSz: e.filter.cellSize,
            FlRs: e.filter.randomSeed,
          },
          filterID: 1131574132,
        });
      case 'facet':
        return Object.assign(Object.assign({}, t), { filterID: 1180922912 });
      case 'fragment':
        return Object.assign(Object.assign({}, t), { filterID: 1181902701 });
      case 'mezzotint':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Mezzotint',
            _classID: 'Mztn',
            MztT: I.MztT.encode(e.filter.type),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1299870830,
        });
      case 'mosaic':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Mosaic',
            _classID: 'Msc ',
            ClSz: (0, I.unitsValue)(e.filter.cellSize, 'cellSize'),
          },
          filterID: 1299407648,
        });
      case 'pointillize':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Pointillize',
            _classID: 'Pntl',
            ClSz: e.filter.cellSize,
            FlRs: e.filter.randomSeed,
          },
          filterID: 1349416044,
        });
      case 'clouds':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Clouds', _classID: 'Clds', FlRs: e.filter.randomSeed },
          filterID: 1131177075,
        });
      case 'difference clouds':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Difference Clouds', _classID: 'DfrC', FlRs: e.filter.randomSeed },
          filterID: 1147564611,
        });
      case 'fibers':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Fibers',
            _classID: 'Fbrs',
            Vrnc: e.filter.variance,
            Strg: e.filter.strength,
            RndS: e.filter.randomSeed,
          },
          filterID: 1180856947,
        });
      case 'lens flare':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Lens Flare',
            _classID: 'LnsF',
            Brgh: e.filter.brightness,
            FlrC: {
              _name: '',
              _classID: 'Pnt ',
              Hrzn: e.filter.position.x,
              Vrtc: e.filter.position.y,
            },
            'Lns ': I.Lns.encode(e.filter.lensType),
          },
          filterID: 1282306886,
        });
      case 'sharpen':
        return Object.assign(Object.assign({}, t), { filterID: 1399353968 });
      case 'sharpen edges':
        return Object.assign(Object.assign({}, t), { filterID: 1399353925 });
      case 'sharpen more':
        return Object.assign(Object.assign({}, t), { filterID: 1399353933 });
      case 'smart sharpen':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Smart Sharpen',
            _classID: 'smartSharpen',
            Amnt: (0, I.unitsPercentF)(e.filter.amount),
            'Rds ': Vt(e.filter),
            Thsh: e.filter.threshold,
            Angl: e.filter.angle,
            moreAccurate: e.filter.moreAccurate,
            blur: I.blurType.encode(e.filter.blur),
            preset: e.filter.preset,
            sdwM: {
              _name: 'Parameters',
              _classID: 'adaptCorrectTones',
              Amnt: (0, I.unitsPercentF)(e.filter.shadow.fadeAmount),
              Wdth: (0, I.unitsPercentF)(e.filter.shadow.tonalWidth),
              'Rds ': e.filter.shadow.radius,
            },
            hglM: {
              _name: 'Parameters',
              _classID: 'adaptCorrectTones',
              Amnt: (0, I.unitsPercentF)(e.filter.highlight.fadeAmount),
              Wdth: (0, I.unitsPercentF)(e.filter.highlight.tonalWidth),
              'Rds ': e.filter.highlight.radius,
            },
          },
          filterID: 698,
        });
      case 'unsharp mask':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Unsharp Mask',
            _classID: 'UnsM',
            Amnt: (0, I.unitsPercentF)(e.filter.amount),
            'Rds ': Vt(e.filter),
            Thsh: e.filter.threshold,
          },
          filterID: 1433301837,
        });
      case 'diffuse':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Diffuse',
            _classID: 'Dfs ',
            'Md  ': I.DfsM.encode(e.filter.mode),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1147564832,
        });
      case 'emboss':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Emboss',
            _classID: 'Embs',
            Angl: e.filter.angle,
            Hght: e.filter.height,
            Amnt: e.filter.amount,
          },
          filterID: 1164796531,
        });
      case 'extrude':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Extrude',
            _classID: 'Extr',
            ExtS: e.filter.size,
            ExtD: e.filter.depth,
            ExtF: e.filter.solidFrontFaces,
            ExtM: e.filter.maskIncompleteBlocks,
            ExtT: I.ExtT.encode(e.filter.type),
            ExtR: I.ExtR.encode(e.filter.depthMode),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1165522034,
        });
      case 'find edges':
        return Object.assign(Object.assign({}, t), { filterID: 1181639749 });
      case 'solarize':
        return Object.assign(Object.assign({}, t), { filterID: 1399616122 });
      case 'tiles':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Tiles',
            _classID: 'Tls ',
            TlNm: e.filter.numberOfTiles,
            TlOf: e.filter.maximumOffset,
            FlCl: I.FlCl.encode(e.filter.fillEmptyAreaWith),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1416393504,
        });
      case 'trace contour':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Trace Contour',
            _classID: 'TrcC',
            'Lvl ': e.filter.level,
            'Edg ': I.CntE.encode(e.filter.edge),
          },
          filterID: 1416782659,
        });
      case 'wind':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Wind',
            _classID: 'Wnd ',
            WndM: I.WndM.encode(e.filter.method),
            Drct: I.Drct.encode(e.filter.direction),
          },
          filterID: 1466852384,
        });
      case 'de-interlace':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'De-Interlace',
            _classID: 'Dntr',
            IntE: I.IntE.encode(e.filter.eliminate),
            IntC: I.IntC.encode(e.filter.newFieldsBy),
          },
          filterID: 1148089458,
        });
      case 'ntsc colors':
        return Object.assign(Object.assign({}, t), { filterID: 1314149187 });
      case 'invert':
        return Object.assign(Object.assign({}, t), { filterID: 1231976050 });
      case 'custom':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Custom',
            _classID: 'Cstm',
            'Scl ': e.filter.scale,
            Ofst: e.filter.offset,
            Mtrx: e.filter.matrix,
          },
          filterID: 1131639917,
        });
      case 'high pass':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'High Pass', _classID: 'HghP', 'Rds ': Vt(e.filter) },
          filterID: 1214736464,
        });
      case 'maximum':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Maximum', _classID: 'Mxm ', 'Rds ': Vt(e.filter) },
          filterID: 1299737888,
        });
      case 'minimum':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Minimum', _classID: 'Mnm ', 'Rds ': Vt(e.filter) },
          filterID: 1299082528,
        });
      case 'offset':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Offset',
            _classID: 'Ofst',
            Hrzn: e.filter.horizontal,
            Vrtc: e.filter.vertical,
            'Fl  ': I.FlMd.encode(e.filter.undefinedAreas),
          },
          filterID: 1332114292,
        });
      case 'puppet':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Rigid Transform',
            _classID: 'rigidTransform',
            null: ['Ordn.Trgt'],
            rigidType: e.filter.rigidType,
            puppetShapeList: (e.filter.puppetShapeList || []).map(n => ({
              _name: '',
              _classID: 'puppetShape',
              rigidType: n.rigidType,
              VrsM: 1,
              VrsN: 0,
              originalVertexArray: ul(new Float32Array(lr(n.originalVertexArray))),
              deformedVertexArray: ul(new Float32Array(lr(n.deformedVertexArray))),
              indexArray: ul(new Uint32Array(n.indexArray)),
              pinOffsets: lr(n.pinOffsets),
              posFinalPins: lr(n.posFinalPins),
              pinVertexIndices: n.pinVertexIndices,
              PinP: lr(n.pinPosition),
              PnRt: n.pinRotation,
              PnOv: n.pinOverlay,
              PnDp: n.pinDepth,
              meshQuality: n.meshQuality,
              meshExpansion: n.meshExpansion,
              meshRigidity: n.meshRigidity,
              imageResolution: n.imageResolution,
              meshBoundaryPath: {
                _name: '',
                _classID: 'pathClass',
                pathComponents: n.meshBoundaryPath.pathComponents.map(i => ({
                  _name: '',
                  _classID: 'PaCm',
                  shapeOperation: `shapeOperation.${i.shapeOperation}`,
                  SbpL: i.paths.map(r => ({
                    _name: '',
                    _classID: 'Sbpl',
                    Clsp: r.closed,
                    'Pts ': r.points.map(o => ({
                      _name: '',
                      _classID: 'Pthp',
                      Anch: fr(o.anchor),
                      'Fwd ': fr(o.forward),
                      'Bwd ': fr(o.backward),
                      Smoo: o.smooth,
                    })),
                  })),
                })),
              },
              selectedPin: n.selectedPin,
            })),
            PuX0: e.filter.bounds[0].x,
            PuX1: e.filter.bounds[1].x,
            PuX2: e.filter.bounds[2].x,
            PuX3: e.filter.bounds[3].x,
            PuY0: e.filter.bounds[0].y,
            PuY1: e.filter.bounds[1].y,
            PuY2: e.filter.bounds[2].y,
            PuY3: e.filter.bounds[3].y,
          },
          filterID: 991,
        });
      case 'oil paint plugin': {
        let n = {};
        for (let i = 0; i < e.filter.parameters.length; i++) {
          let { name: r, value: o } = e.filter.parameters[i],
            s = `${ot[Math.floor(i / ot.length)]}${ot[i % ot.length]}`;
          ((n[`PN${s}`] = r), (n[`PT${s}`] = 0), (n[`PF${s}`] = o));
        }
        return Object.assign(Object.assign({}, t), {
          Fltr: Object.assign(
            {
              _name: 'Oil Paint Plugin',
              _classID: 'PbPl',
              KnNm: e.filter.name,
              GpuY: e.filter.gpu,
              LIWy: e.filter.lighting,
              FPth: '1',
            },
            n
          ),
          filterID: 1348620396,
        });
      }
      case 'oil paint':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Oil Paint',
            _classID: 'oilPaint',
            lightingOn: e.filter.lightingOn,
            stylization: e.filter.stylization,
            cleanliness: e.filter.cleanliness,
            brushScale: e.filter.brushScale,
            microBrush: e.filter.microBrush,
            LghD: e.filter.lightDirection,
            specularity: e.filter.specularity,
          },
          filterID: 1122,
        });
      case 'liquify':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Liquify', _classID: 'LqFy', LqMe: e.filter.liquifyMesh },
          filterID: 1282492025,
        });
      case 'perspective warp':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Perspective Warp',
            _classID: 'perspectiveWarpTransform',
            vertices: e.filter.vertices.map(fr),
            warpedVertices: e.filter.warpedVertices.map(fr),
            quads: e.filter.quads.map(n => ({ _name: '', _classID: 'quadIndices', indices: n })),
          },
          filterID: 442,
        });
      case 'curves':
        return Object.assign(Object.assign({}, t), {
          Fltr: Object.assign(
            Object.assign(
              { _name: 'Curves', _classID: 'Crvs' },
              e.filter.presetKind !== void 0
                ? { presetKind: I.presetKindType.encode(e.filter.presetKind) }
                : {}
            ),
            e.filter.adjustments
              ? {
                  Adjs: e.filter.adjustments.map(n =>
                    'curve' in n
                      ? {
                          _name: '',
                          _classID: 'CrvA',
                          Chnl: n.channels.map(I.Chnl.encode),
                          'Crv ': n.curve.map(i =>
                            Object.assign(
                              { _name: '', _classID: 'Pnt ', Hrzn: i.x, Vrtc: i.y },
                              i.curved ? { Cnty: !0 } : {}
                            )
                          ),
                        }
                      : {
                          _name: '',
                          _classID: 'CrvA',
                          Chnl: n.channels.map(I.Chnl.encode),
                          Mpng: n.values,
                        }
                  ),
                }
              : {}
          ),
          filterID: 1131574899,
        });
      case 'levels':
        return Object.assign(Object.assign({}, t), {
          Fltr: Object.assign(
            Object.assign(
              { _name: 'Levels', _classID: 'Lvls' },
              e.filter.presetKind !== void 0
                ? { presetKind: I.presetKindType.encode(e.filter.presetKind) }
                : {}
            ),
            e.filter.adjustments
              ? {
                  Adjs: e.filter.adjustments.map(n => {
                    var i, r, o, s;
                    let a = { _name: '', _classID: 'LvlA', Chnl: n.channels.map(I.Chnl.encode) };
                    return (
                      (n.shadowInput !== void 0 || n.highlightInput !== void 0) &&
                        (a.Inpt = [
                          Math.round((i = n.shadowInput) !== null && i !== void 0 ? i : 0),
                          Math.round((r = n.highlightInput) !== null && r !== void 0 ? r : 255),
                        ]),
                      (n.shadowOutput !== void 0 || n.highlightOutput !== void 0) &&
                        (a.Otpt = [
                          Math.round((o = n.shadowOutput) !== null && o !== void 0 ? o : 0),
                          Math.round((s = n.highlightOutput) !== null && s !== void 0 ? s : 255),
                        ]),
                      n.midtoneInput !== void 0 && (a['Gmm '] = n.midtoneInput),
                      a
                    );
                  }),
                }
              : {}
          ),
          filterID: 1282829427,
        });
      case 'camera raw':
        return Object.assign(Object.assign({}, t), { Fltr: uw(e.filter), filterID: cw });
      case 'brightness/contrast':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Brightness/Contrast',
            _classID: 'BrgC',
            Brgh: e.filter.brightness,
            Cntr: e.filter.contrast,
            useLegacy: !!e.filter.useLegacy,
          },
          filterID: 1114793795,
        });
      case 'hsb/hsl':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'HSB/HSL',
            _classID: 'HsbP',
            Inpt: I.ClrS.encode(e.filter.inputMode),
            Otpt: I.ClrS.encode(e.filter.rowOrder),
          },
          filterID: 1215521360,
        });
      default:
        throw new Error(`Unknown filter type: ${e.type}`);
    }
  }
  function V0(e) {
    if (e.warp) return e.warp;
    if (!e.width || !e.height)
      throw new Error('You must provide width and height of the linked image in placedLayer');
    let t = e.width,
      n = e.height,
      i = 0,
      r = t / 3,
      o = (t * 2) / 3,
      s = t,
      a = 0,
      c = n / 3,
      l = (n * 2) / 3,
      f = n;
    return {
      style: 'custom',
      value: 0,
      perspective: 0,
      perspectiveOther: 0,
      rotate: 'horizontal',
      bounds: {
        top: { value: 0, units: 'Pixels' },
        left: { value: 0, units: 'Pixels' },
        bottom: { value: n, units: 'Pixels' },
        right: { value: t, units: 'Pixels' },
      },
      uOrder: 4,
      vOrder: 4,
      customEnvelopeWarp: {
        meshPoints: [
          { x: i, y: a },
          { x: r, y: a },
          { x: o, y: a },
          { x: s, y: a },
          { x: i, y: c },
          { x: r, y: c },
          { x: o, y: c },
          { x: s, y: c },
          { x: i, y: l },
          { x: r, y: l },
          { x: o, y: l },
          { x: s, y: l },
          { x: i, y: f },
          { x: r, y: f },
          { x: o, y: f },
          { x: s, y: f },
        ],
      },
    };
  }
  N(
    'SoLd',
    e => !!e.placedLayer && !e.placedLayer.external,
    (e, t, n) => {
      if ((0, x.readSignature)(e) !== 'soLD') throw new Error('Invalid SoLd type');
      let i = (0, x.readInt32)(e);
      if (i !== 4 && i !== 5) throw new Error('Invalid SoLd version');
      let r = (0, I.readVersionAndDescriptor)(e, !0);
      ((t.placedLayer = {
        id: r.Idnt,
        placed: r.placed,
        type: (0, Te.arrayItem)(bi, r.Type),
        pageNumber: r.PgNm,
        totalPages: r.totalPages,
        frameStep: (0, I.frac)(r.frameStep),
        duration: (0, I.frac)(r.duration),
        frameCount: r.frameCount,
        transform: r.Trnf,
        width: r['Sz  '].Wdth,
        height: r['Sz  '].Hght,
        resolution: (0, I.parseUnits)(r.Rslt),
        warp: j0(r.quiltWarp || r.warp),
      }),
        r.nonAffineTransform &&
          r.nonAffineTransform.some((o, s) => o !== r.Trnf[s]) &&
          (t.placedLayer.nonAffineTransform = r.nonAffineTransform),
        r.Crop && (t.placedLayer.crop = r.Crop),
        r.comp && (t.placedLayer.comp = r.comp),
        r.compInfo &&
          (t.placedLayer.compInfo = {
            compID: r.compInfo.compID,
            originalCompID: r.compInfo.originalCompID,
          }),
        r.filterFX && (t.placedLayer.filter = hw(r.filterFX, e)),
        r.Impr && (t.placedLayer.imported = !0),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n, i;
      ((0, S.writeSignature)(e, 'soLD'), (0, S.writeInt32)(e, 4));
      let r = t.placedLayer;
      if (
        !r.id ||
        typeof r.id != 'string' ||
        !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(r.id)
      )
        throw new Error(
          'Placed layer ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
        );
      let o = bi.indexOf(r.type);
      if (o === -1) throw new Error('Invalid placedLayer type');
      let s = V0(r),
        a = s.bounds,
        c = r.width || (a ? a.right.value - a.left.value : 0),
        l = r.height || (a ? a.bottom.value - a.top.value : 0),
        f = Object.assign(
          Object.assign(
            {
              Idnt: r.id,
              placed: (n = r.placed) !== null && n !== void 0 ? n : r.id,
              PgNm: r.pageNumber || 1,
              totalPages: r.totalPages || 1,
            },
            r.crop ? { Crop: r.crop } : {}
          ),
          {
            frameStep: r.frameStep || { numerator: 0, denominator: 600 },
            duration: r.duration || { numerator: 0, denominator: 600 },
            frameCount: r.frameCount || 0,
            Annt: 16,
            Type: o,
            Trnf: r.transform,
            nonAffineTransform:
              (i = r.nonAffineTransform) !== null && i !== void 0 ? i : r.transform,
            warp: Do(s),
            'Sz  ': { _name: '', _classID: 'Pnt ', Wdth: c, Hght: l },
            Rslt: r.resolution
              ? (0, I.unitsValue)(r.resolution, 'resolution')
              : { units: 'Density', value: 72 },
          }
        );
      if (
        (r.filter &&
          (f.filterFX = {
            _name: '',
            _classID: 'filterFXStyle',
            enab: r.filter.enabled,
            validAtPosition: r.filter.validAtPosition,
            filterMaskEnable: r.filter.maskEnabled,
            filterMaskLinked: r.filter.maskLinked,
            filterMaskExtendWithWhite: r.filter.maskExtendWithWhite,
            filterFXList: r.filter.list.map(d => pw(d)),
          }),
        r.warp && wl(r.warp))
      ) {
        let d = Do(r.warp);
        ((f.quiltWarp = d),
          (f.warp = {
            warpStyle: 'warpStyle.warpNone',
            warpValue: d.warpValue,
            warpPerspective: d.warpPerspective,
            warpPerspectiveOther: d.warpPerspectiveOther,
            warpRotate: d.warpRotate,
            bounds: d.bounds,
            uOrder: d.uOrder,
            vOrder: d.vOrder,
          }));
      } else delete f.quiltWarp;
      (r.comp && (f.comp = r.comp),
        r.compInfo && (f.compInfo = r.compInfo),
        r.imported && (f.Impr = {}),
        (0, I.writeVersionAndDescriptor)(e, '', 'null', f, f.quiltWarp ? 'quiltWarp' : 'warp'));
    }
  );
  var k0 = Le.infoHandlersMap.SoLd;
  N(
    'SoLE',
    e => {
      var t;
      return !!(!((t = e.placedLayer) === null || t === void 0) && t.external);
    },
    (e, t, n, i, r) => {
      (k0.read(e, t, n, i, r), (t.placedLayer.external = !0));
    },
    k0.write
  );
  N(
    'fxrp',
    ye('referencePoint'),
    (e, t) => {
      t.referencePoint = { x: (0, x.readFloat64)(e), y: (0, x.readFloat64)(e) };
    },
    (e, t) => {
      ((0, S.writeFloat64)(e, t.referencePoint.x), (0, S.writeFloat64)(e, t.referencePoint.y));
    }
  );
  function vl(e, t) {
    N(
      e,
      () => !1,
      (n, i, r, o, s) => {
        var a;
        if (
          !n.layersInGlobalInfo &&
          (o.bitsPerChannel === t || !(!((a = o.children) === null || a === void 0) && a.length))
        ) {
          let c = o.children;
          o.children = [];
          try {
            (0, x.readLayerInfo)(n, o, s);
          } catch (l) {
            throw ((o.children = c), l);
          }
          n.layersInGlobalInfo = !0;
        }
        (0, x.skipBytes)(n, r());
      },
      () => {}
    );
  }
  vl('Lr16', 16);
  vl('Lr32', 32);
  vl('Layr', void 0);
  for (let e of ['Mtrn', 'Mt16', 'Mt32'])
    N(
      e,
      () => !1,
      (t, n, i) => {
        ((t.globalAlpha = !0), (0, x.skipBytes)(t, i()));
      },
      () => {}
    );
  N(
    'LMsk',
    ye('userMask'),
    (e, t) => {
      if (
        ((t.userMask = { colorSpace: (0, x.readColor)(e), opacity: (0, x.readUint16)(e) / 100 }),
        (0, x.readUint8)(e) !== 128)
      )
        throw new Error('Invalid flag value');
      (0, x.skipBytes)(e, 1);
    },
    (e, t) => {
      let n = t.userMask;
      ((0, S.writeColor)(e, n.colorSpace),
        (0, S.writeUint16)(e, Math.round((0, Te.clamp)(n.opacity, 0, 1) * 100)),
        (0, S.writeUint8)(e, 128),
        (0, S.writeZeros)(e, 1));
    }
  );
  N(
    'Patt',
    e => !!(e.patterns && e.patterns.length > 0),
    (e, t, n) => {
      for (; n() > 0;) {
        let i = (0, x.readPatternSafe)(e);
        i && (t.patterns === void 0 && (t.patterns = []), t.patterns.push(i));
      }
    },
    (e, t, n, i) => {
      let r = t.patterns || [];
      for (let o of r) (0, S.writePattern)(e, o);
    }
  );
  Mt('Pat2', 'Patt');
  Mt('Pat3', 'Patt');
  Te.MOCK_HANDLERS &&
    N(
      'CAI ',
      e => e._CAI_ !== void 0,
      (e, t, n) => {
        t._CAI_ = (0, x.readBytes)(e, n());
      },
      (e, t) => {
        (0, S.writeBytes)(e, t._CAI_);
      }
    );
  Te.MOCK_HANDLERS &&
    N(
      'OCIO',
      e => e._OCIO !== void 0,
      (e, t, n) => {
        t._OCIO = (0, x.readBytes)(e, n());
      },
      (e, t) => {
        (0, S.writeBytes)(e, t._OCIO);
      }
    );
  Te.MOCK_HANDLERS &&
    N(
      'GenI',
      e => e._GenI !== void 0,
      (e, t, n) => {
        t._GenI = (0, x.readBytes)(e, n());
      },
      (e, t) => {
        (0, S.writeBytes)(e, t._GenI);
      }
    );
  function S0(e) {
    let t = (0, x.readInt32)(e),
      n = (0, x.readInt32)(e),
      i = (0, x.readInt32)(e),
      r = (0, x.readInt32)(e);
    return { top: t, left: n, bottom: i, right: r };
  }
  function I0(e, t) {
    ((0, S.writeInt32)(e, t.top),
      (0, S.writeInt32)(e, t.left),
      (0, S.writeInt32)(e, t.bottom),
      (0, S.writeInt32)(e, t.right));
  }
  N(
    'Anno',
    e => e.annotations !== void 0,
    (e, t, n) => {
      let i = (0, x.readUint16)(e),
        r = (0, x.readUint16)(e);
      if (i !== 2 || r !== 1) throw new Error('Invalid Anno version');
      let o = (0, x.readUint32)(e),
        s = [];
      for (let a = 0; a < o && n() > 0; a++) {
        (0, x.consumeMemory)(e, 4 * x.NODE_COST);
        let c = e.offset,
          l = (0, x.readUint32)(e),
          f = (0, x.readSignature)(e),
          d = !!(0, x.readUint8)(e);
        ((0, x.readUint8)(e), (0, x.readUint16)(e));
        let u = S0(e),
          h = S0(e),
          p = (0, x.readColor)(e),
          g = (0, x.readPascalString)(e, 2),
          m = (0, x.readPascalString)(e, 2),
          _ = (0, x.readPascalString)(e, 2);
        ((0, x.readUint32)(e), (0, x.readSignature)(e));
        let v = (0, x.readUint32)(e),
          w;
        if (f === 'txtA') {
          let b = e.offset;
          (v >= 2 && (0, x.readUint16)(e) === 65279
            ? (w = (0, x.readUnicodeStringWithLength)(e, Math.floor((v - 2) / 2)))
            : ((e.offset = b), (w = (0, x.readAsciiString)(e, v))),
            (w = w.replace(
              /\r/g,
              `
`
            )));
        } else if (f === 'sndA') w = (0, x.readBytes)(e, v);
        else throw new Error('Unknown annotation type');
        (s.push({
          type: f === 'txtA' ? 'text' : 'sound',
          open: d,
          iconLocation: u,
          popupLocation: h,
          color: p,
          author: g,
          name: m,
          date: _,
          data: w,
        }),
          l >= e.offset - c && (e.offset = c + l));
      }
      ((t.annotations = s), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.annotations;
      ((0, S.writeUint16)(e, 2), (0, S.writeUint16)(e, 1), (0, S.writeUint32)(e, n.length));
      for (let i of n) {
        let r = i.type === 'sound';
        if (r && !(i.data instanceof Uint8Array))
          throw new Error('Sound annotation data should be Uint8Array');
        if (!r && typeof i.data != 'string')
          throw new Error('Text annotation data should be string');
        let o = e.offset;
        ((0, S.writeUint32)(e, 0),
          (0, S.writeSignature)(e, r ? 'sndA' : 'txtA'),
          (0, S.writeUint8)(e, i.open ? 1 : 0),
          (0, S.writeUint8)(e, 28),
          (0, S.writeUint16)(e, 1),
          I0(e, i.iconLocation),
          I0(e, i.popupLocation),
          (0, S.writeColor)(e, i.color),
          (0, S.writePascalString)(e, i.author || '', 2),
          (0, S.writePascalString)(e, i.name || '', 2),
          (0, S.writePascalString)(e, i.date || '', 2));
        let s = e.offset;
        ((0, S.writeUint32)(e, 0),
          (0, S.writeSignature)(e, r ? 'sndM' : 'txtC'),
          (0, S.writeUint32)(e, 0));
        let a = e.offset;
        if (r) (0, S.writeBytes)(e, i.data);
        else {
          (0, S.writeUint16)(e, 65279);
          let c = i.data.replace(/\n/g, '\r');
          for (let l = 0; l < c.length; l++) (0, S.writeUint16)(e, c.charCodeAt(l));
        }
        (e.view.setUint32(o, e.offset - o, !1),
          e.view.setUint32(s, e.offset - s, !1),
          e.view.setUint32(a - 4, e.offset - a, !1));
      }
    }
  );
  function M0(e) {
    let t = (0, x.readSignature)(e);
    return /^[\0 ]*$/.test(t) ? '' : t.trim();
  }
  function G0(e) {
    N(
      e,
      t => {
        let n = t;
        return !(
          !n.linkedFiles ||
          !n.linkedFiles.length ||
          (e === 'lnkE' && !n.linkedFiles.some(i => i.linkedFile))
        );
      },
      (t, n, i, r) => {
        let o = n;
        for (o.linkedFiles = o.linkedFiles || []; i() > 8;) {
          let s = Ao(t),
            a = t.offset,
            c = (0, x.readSignature)(t),
            l = (0, x.readInt32)(t),
            f = (0, x.readPascalString)(t, 1),
            d = (0, x.readUnicodeString)(t),
            u = M0(t),
            h = M0(t),
            p = Ao(t),
            m = (0, x.readUint8)(t) ? (0, I.readVersionAndDescriptor)(t) : void 0,
            _ = c === 'liFE' ? (0, I.readVersionAndDescriptor)(t) : void 0,
            v = { id: f, name: d };
          if (
            (u && (v.type = u),
            h && (v.creator = h),
            m &&
              (v.descriptor = {
                compInfo: { compID: m.compInfo.compID, originalCompID: m.compInfo.originalCompID },
              }),
            c === 'liFE' && l > 3)
          ) {
            let b = (0, x.readInt32)(t),
              O = (0, x.readUint8)(t),
              A = (0, x.readUint8)(t),
              k = (0, x.readUint8)(t),
              M = (0, x.readUint8)(t),
              C = (0, x.readFloat64)(t),
              E = Math.floor(C),
              P = (C - E) * 1e3;
            try {
              v.time = new Date(Date.UTC(b, O, A, k, M, E, P)).toISOString();
            } catch {
              v.time = new Date(0).toISOString();
            }
          }
          let w = c === 'liFE' ? Ao(t) : 0;
          if (c === 'liFD' && p > i()) throw new Error('Invalid linked file data size');
          if (
            (c === 'liFA' && (0, x.skipBytes)(t, 8),
            c === 'liFD' && (v.data = (0, x.readBytes)(t, p)),
            l >= 5 && (v.childDocumentID = (0, x.readUnicodeString)(t)),
            l >= 6 && (v.assetModTime = (0, x.readFloat64)(t)),
            l >= 7 && (v.assetLockedState = (0, x.readUint8)(t)),
            c === 'liFE' && l === 2)
          ) {
            if (w > i()) throw new Error('Invalid linked file size');
            v.data = (0, x.readBytes)(t, w);
          }
          for (
            t.skipLinkedFilesData && (v.data = void 0),
              e === 'lnkE' &&
                ((v.linkedFile = {
                  fileSize: w,
                  name: _?.['Nm  '] || '',
                  fullPath: _?.fullPath || '',
                  originalPath: _?.originalPath || '',
                  relativePath: _?.relPath || '',
                }),
                _?.alis !== void 0 && (v.linkedFile.alias = _.alis)),
              o.linkedFiles.push(v);
            s % 4;
          )
            s++;
          t.offset = a + s;
        }
        (0, x.skipBytes)(t, i());
      },
      (t, n) => {
        var i, r, o, s, a, c, l, f, d, u, h;
        let p = n;
        for (let g of p.linkedFiles) {
          if ((e === 'lnkE') != !!g.linkedFile) continue;
          let m = e === 'lnkE',
            _ = 2;
          (g.assetLockedState != null
            ? (_ = 7)
            : g.assetModTime != null
              ? (_ = 6)
              : g.childDocumentID != null
                ? (_ = 5)
                : m && !g.data && (_ = 4),
            (0, S.writeUint64)(t, 0));
          let v = t.offset;
          if (
            ((0, S.writeSignature)(t, m ? 'liFE' : g.data ? 'liFD' : 'liFA'),
            (0, S.writeInt32)(t, _),
            !g.id ||
              typeof g.id != 'string' ||
              !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(g.id))
          )
            throw new Error(
              'Linked file ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
            );
          if (
            ((0, S.writePascalString)(t, g.id, 1),
            (0, S.writeUnicodeStringWithPadding)(t, g.name || ''),
            (0, S.writeSignature)(t, g.type ? `${g.type}    `.substring(0, 4) : '    '),
            (0, S.writeSignature)(t, g.creator ? `${g.creator}    `.substring(0, 4) : '\0\0\0\0'),
            (0, S.writeUint64)(t, !m && g.data ? g.data.byteLength : 0),
            g.descriptor && g.descriptor.compInfo)
          ) {
            let b = {
              compInfo: {
                compID: g.descriptor.compInfo.compID,
                originalCompID: g.descriptor.compInfo.originalCompID,
              },
            };
            ((0, S.writeUint8)(t, 1), (0, I.writeVersionAndDescriptor)(t, '', 'null', b));
          } else (0, S.writeUint8)(t, 0);
          if (m) {
            let b = Object.assign(
              Object.assign(
                {
                  descVersion: 2,
                  'Nm  ':
                    (r = (i = g.linkedFile) === null || i === void 0 ? void 0 : i.name) !== null &&
                    r !== void 0
                      ? r
                      : '',
                  fullPath:
                    (s = (o = g.linkedFile) === null || o === void 0 ? void 0 : o.fullPath) !==
                      null && s !== void 0
                      ? s
                      : '',
                },
                ((a = g.linkedFile) === null || a === void 0 ? void 0 : a.alias) !== void 0
                  ? { alis: g.linkedFile.alias }
                  : {}
              ),
              {
                originalPath:
                  (l = (c = g.linkedFile) === null || c === void 0 ? void 0 : c.originalPath) !==
                    null && l !== void 0
                    ? l
                    : '',
                relPath:
                  (d = (f = g.linkedFile) === null || f === void 0 ? void 0 : f.relativePath) !==
                    null && d !== void 0
                    ? d
                    : '',
              }
            );
            (0, I.writeVersionAndDescriptor)(t, '', 'ExternalFileLink', b);
          }
          if (m && _ > 3) {
            let b = g.time ? new Date(g.time) : new Date();
            ((0, S.writeInt32)(t, b.getUTCFullYear()),
              (0, S.writeUint8)(t, b.getUTCMonth()),
              (0, S.writeUint8)(t, b.getUTCDate()),
              (0, S.writeUint8)(t, b.getUTCHours()),
              (0, S.writeUint8)(t, b.getUTCMinutes()),
              (0, S.writeFloat64)(t, b.getUTCSeconds() + b.getUTCMilliseconds() / 1e3));
          }
          (m
            ? (0, S.writeUint64)(
                t,
                (_ === 2
                  ? (u = g.data) === null || u === void 0
                    ? void 0
                    : u.byteLength
                  : (h = g.linkedFile) === null || h === void 0
                    ? void 0
                    : h.fileSize) || 0
              )
            : g.data
              ? (0, S.writeBytes)(t, g.data)
              : (0, S.writeZeros)(t, 8),
            _ >= 5 && (0, S.writeUnicodeStringWithPadding)(t, g.childDocumentID || ''),
            _ >= 6 && (0, S.writeFloat64)(t, g.assetModTime || 0),
            _ >= 7 && (0, S.writeUint8)(t, g.assetLockedState || 0),
            m && _ === 2 && g.data && (0, S.writeBytes)(t, g.data));
          let w = t.offset - v;
          for (t.view.setUint32(v - 4, w, !1); w % 4;) (w++, (0, S.writeUint8)(t, 0));
        }
      }
    );
  }
  G0('lnk2');
  G0('lnkE');
  Mt('lnkD', 'lnk2');
  Mt('lnk3', 'lnk2');
  N(
    'pths',
    e => {
      var t;
      return ((t = e.imageResources) === null || t === void 0 ? void 0 : t.savedPaths) !== void 0;
    },
    (e, t, n, i) => {
      var r, o;
      if (!n()) return;
      if (e.imageResourcesWhitelistSet && !e.imageResourcesWhitelistSet.has('savedPaths')) {
        (0, x.skipBytes)(e, n());
        return;
      }
      let s = (0, I.readVersionAndDescriptor)(e, !0),
        a = (r = i.imageResources) !== null && r !== void 0 ? r : (i.imageResources = {}),
        c = (o = a.savedPaths) !== null && o !== void 0 ? o : (a.savedPaths = []);
      for (let l = 0; l < s.pathList.length && l < c.length; l++) {
        let { pathUnicodeName: f, pathSymmetryClass: d } = s.pathList[l],
          u = c[l];
        (a.clippingPath && a.clippingPath.name === u.name && (a.clippingPath.name = f),
          (u.name = f),
          d && (u.symmetryMode = d.pathSymmetryMode.split('.')[1]));
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t, n) => {
      let i = {
        pathList: n.imageResources.savedPaths.map(r =>
          Object.assign(
            { _name: '', _classID: 'pathInfoClass', pathUnicodeName: r.name },
            r.symmetryMode
              ? {
                  pathSymmetryClass: {
                    _name: '',
                    _classID: 'pathSymmetryClass',
                    pathSymmetryMode: `pathSymmetryModeEnum.${r.symmetryMode}`,
                  },
                }
              : {}
          )
        ),
      };
      (0, I.writeVersionAndDescriptor)(e, '', 'pathsDataClass', i);
    }
  );
  N(
    'lyvr',
    ye('version'),
    (e, t) => (t.version = (0, x.readUint32)(e)),
    (e, t) => (0, S.writeUint32)(e, t.version)
  );
  N(
    'lfxs',
    e => e.effects !== void 0 && xl(e),
    (e, t, n) => {
      if ((0, x.readUint32)(e) !== 0) throw new Error('Invalid lfxs version');
      let r = (0, I.readVersionAndDescriptor)(e);
      ((t.effects = (0, I.parseEffects)(r, e)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = (0, I.serializeEffects)(t.effects, e, !0);
      ((0, S.writeUint32)(e, 0), (0, I.writeVersionAndDescriptor)(e, '', 'null', n));
    }
  );
  function Be(e) {
    return t => !!t.adjustment && t.adjustment.type === e;
  }
  N(
    'brit',
    Be('brightness/contrast'),
    (e, t, n) => {
      (t.adjustment ||
        (t.adjustment = {
          type: 'brightness/contrast',
          brightness: (0, x.readInt16)(e),
          contrast: (0, x.readInt16)(e),
          meanValue: (0, x.readInt16)(e),
          labColorOnly: !!(0, x.readUint8)(e),
          useLegacy: !0,
        }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n;
      let i = t.adjustment;
      ((0, S.writeInt16)(e, i.brightness || 0),
        (0, S.writeInt16)(e, i.contrast || 0),
        (0, S.writeInt16)(e, (n = i.meanValue) !== null && n !== void 0 ? n : 127),
        (0, S.writeUint8)(e, i.labColorOnly ? 1 : 0),
        (0, S.writeZeros)(e, 1));
    }
  );
  function O0(e) {
    let t = (0, x.readInt16)(e),
      n = (0, x.readInt16)(e),
      i = (0, x.readInt16)(e),
      r = (0, x.readInt16)(e),
      o = (0, x.readInt16)(e) / 100;
    return {
      shadowInput: t,
      highlightInput: n,
      shadowOutput: i,
      highlightOutput: r,
      midtoneInput: o,
    };
  }
  var C0 = {
    shadowInput: 0,
    highlightInput: 255,
    shadowOutput: 0,
    highlightOutput: 255,
    midtoneInput: 1,
  };
  function gw(e) {
    return (
      e.shadowInput === 0 &&
      e.highlightInput === 255 &&
      e.shadowOutput === 0 &&
      e.highlightOutput === 255 &&
      e.midtoneInput === 1
    );
  }
  function A0(e, t) {
    ((0, S.writeInt16)(e, t.shadowInput),
      (0, S.writeInt16)(e, t.highlightInput),
      (0, S.writeInt16)(e, t.shadowOutput),
      (0, S.writeInt16)(e, t.highlightOutput),
      (0, S.writeInt16)(e, Math.round(t.midtoneInput * 100)));
  }
  N(
    'levl',
    Be('levels'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 2) throw new Error('Invalid levl version');
      let i = [];
      for (let r = 0; r < 29 && n() >= 10; r++) i.push(O0(e));
      if (n() >= 8) {
        let r = (0, x.readSignature)(e),
          o;
        if (r === 'ls\0') o = (0, x.readUint16)(e);
        else {
          if (r !== 'Lvls') throw new Error('Invalid levl signature');
          if ((0, x.readUint16)(e) !== 3) throw new Error('Invalid levl version');
          o = (0, x.readUint16)(e);
        }
        for (; i.length < o && n() >= 10;) ((0, x.consumeMemory)(e, x.NODE_COST), i.push(O0(e)));
      }
      for (; i.length && gw(i[i.length - 1]);) i.pop();
      ((t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
        type: 'levels',
        channels: i,
      })),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment.channels || [];
      (0, S.writeUint16)(e, 2);
      for (let i = 0; i < 29; i++) A0(e, n[i] || C0);
      ((0, S.writeSignature)(e, 'Lvls'), (0, S.writeUint16)(e, 3), (0, S.writeUint16)(e, 62));
      for (let i = 29; i < 62; i++) A0(e, n[i] || C0);
    }
  );
  function _w(e) {
    let t = (0, x.readUint16)(e);
    (0, x.consumeMemory)(e, (1 + t) * x.NODE_COST);
    let n = [];
    for (let i = 0; i < t; i++) {
      let r = (0, x.readInt16)(e),
        o = (0, x.readInt16)(e);
      n.push({ input: o, output: r });
    }
    return n;
  }
  function mw(e, t) {
    (0, S.writeUint16)(e, t.length);
    for (let n of t) ((0, S.writeUint16)(e, n.output), (0, S.writeUint16)(e, n.input));
  }
  N(
    'curv',
    Be('curves'),
    (e, t, n) => {
      let i = !!(0, x.readUint8)(e),
        r = (0, x.readUint16)(e);
      if (r !== 1 && r !== 4) throw new Error('Invalid curv version');
      let o = (0, x.readUint32)(e),
        s = [],
        a = () => (i ? Array.from((0, x.readBytes)(e, 256)) : _w(e));
      if (r === 1) {
        for (let c = 0; c < 32; c++)
          if (o & (1 << c)) {
            for (; s.length < c;) s.push([]);
            s.push(a());
          }
      } else {
        if (o > 64) throw new Error('Invalid curv channel count');
        for (let c = 0; c < o; c++) s.push(a());
      }
      if (r === 1 && n() >= 10 && (0, x.readSignature)(e) === 'Crv ') {
        (0, x.readUint16)(e);
        let c = (0, x.readUint32)(e);
        for (let l = 0; l < c && n() >= 2; l++) {
          let f = (0, x.readUint16)(e),
            d = a();
          for (; s.length < f;) s.push([]);
          s[f] = d;
        }
      }
      ((t.adjustment = Object.assign(
        Object.assign(Object.assign({}, t.adjustment), { type: 'curves' }),
        i ? { values: s } : { channels: s }
      )),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n;
      let i = t.adjustment,
        r = !!i.values,
        o = (r ? i.values : i.channels) || [],
        s = [],
        a = 0;
      for (let l = 0; l < o.length; l++)
        !((n = o[l]) === null || n === void 0) && n.length && (l < 32 && (a |= 1 << l), s.push(l));
      let c = l => {
        var f;
        if (r)
          for (let d = 0; d < 256; d++)
            (0, S.writeUint8)(
              e,
              (0, Te.clamp)(Math.round((f = l[d]) !== null && f !== void 0 ? f : d), 0, 255)
            );
        else mw(e, l);
      };
      ((0, S.writeUint8)(e, r ? 1 : 0), (0, S.writeUint16)(e, 1), (0, S.writeUint32)(e, a >>> 0));
      for (let l of s) l < 32 && c(o[l]);
      ((0, S.writeSignature)(e, 'Crv '), (0, S.writeUint16)(e, 4), (0, S.writeUint32)(e, s.length));
      for (let l of s) ((0, S.writeUint16)(e, l), c(o[l]));
    }
  );
  N(
    'expA',
    Be('exposure'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 1) throw new Error('Invalid expA version');
      ((t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
        type: 'exposure',
        exposure: (0, x.readFloat32)(e),
        offset: (0, x.readFloat32)(e),
        gamma: (0, x.readFloat32)(e),
      })),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, S.writeUint16)(e, 1),
        (0, S.writeFloat32)(e, n.exposure),
        (0, S.writeFloat32)(e, n.offset),
        (0, S.writeFloat32)(e, n.gamma),
        (0, S.writeZeros)(e, 2));
    }
  );
  N(
    'vibA',
    Be('vibrance'),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.adjustment = { type: 'vibrance' }),
        i.vibrance !== void 0 && (t.adjustment.vibrance = i.vibrance),
        i.Strt !== void 0 && (t.adjustment.saturation = i.Strt),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment,
        i = {};
      (n.vibrance !== void 0 && (i.vibrance = n.vibrance),
        n.saturation !== void 0 && (i.Strt = n.saturation),
        (0, I.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  function _i(e) {
    return {
      a: (0, x.readInt16)(e),
      b: (0, x.readInt16)(e),
      c: (0, x.readInt16)(e),
      d: (0, x.readInt16)(e),
      hue: (0, x.readInt16)(e),
      saturation: (0, x.readInt16)(e),
      lightness: (0, x.readInt16)(e),
    };
  }
  function mi(e, t) {
    let n = t || {};
    ((0, S.writeInt16)(e, n.a || 0),
      (0, S.writeInt16)(e, n.b || 0),
      (0, S.writeInt16)(e, n.c || 0),
      (0, S.writeInt16)(e, n.d || 0),
      (0, S.writeInt16)(e, n.hue || 0),
      (0, S.writeInt16)(e, n.saturation || 0),
      (0, S.writeInt16)(e, n.lightness || 0));
  }
  N(
    'hue2',
    Be('hue/saturation'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 2) throw new Error('Invalid hue2 version');
      let i = !!(0, x.readUint8)(e);
      (0, x.skipBytes)(e, 1);
      let r = (0, x.readInt16)(e),
        o = (0, x.readInt16)(e),
        s = (0, x.readInt16)(e);
      ((t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
        type: 'hue/saturation',
        colorize: i,
        colorization: { hue: r < 0 ? r + 360 : r, saturation: o, lightness: s },
        master: {
          hue: (0, x.readInt16)(e),
          saturation: (0, x.readInt16)(e),
          lightness: (0, x.readInt16)(e),
        },
        reds: _i(e),
        yellows: _i(e),
        greens: _i(e),
        cyans: _i(e),
        blues: _i(e),
        magentas: _i(e),
      })),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n, i, r, o, s, a, c, l, f, d, u, h;
      let p = t.adjustment;
      ((0, S.writeUint16)(e, 2), (0, S.writeUint8)(e, p.colorize ? 1 : 0), (0, S.writeUint8)(e, 0));
      let g = Math.round(
        (i = (n = p.colorization) === null || n === void 0 ? void 0 : n.hue) !== null &&
          i !== void 0
          ? i
          : 0
      );
      ((0, S.writeInt16)(e, g > 180 ? g - 360 : g),
        (0, S.writeInt16)(
          e,
          Math.round(
            (o = (r = p.colorization) === null || r === void 0 ? void 0 : r.saturation) !== null &&
              o !== void 0
              ? o
              : 0
          )
        ),
        (0, S.writeInt16)(
          e,
          Math.round(
            (a = (s = p.colorization) === null || s === void 0 ? void 0 : s.lightness) !== null &&
              a !== void 0
              ? a
              : 0
          )
        ),
        (0, S.writeInt16)(
          e,
          Math.round(
            (l = (c = p.master) === null || c === void 0 ? void 0 : c.hue) !== null && l !== void 0
              ? l
              : 0
          )
        ),
        (0, S.writeInt16)(
          e,
          Math.round(
            (d = (f = p.master) === null || f === void 0 ? void 0 : f.saturation) !== null &&
              d !== void 0
              ? d
              : 0
          )
        ),
        (0, S.writeInt16)(
          e,
          Math.round(
            (h = (u = p.master) === null || u === void 0 ? void 0 : u.lightness) !== null &&
              h !== void 0
              ? h
              : 0
          )
        ),
        mi(e, p.reds),
        mi(e, p.yellows),
        mi(e, p.greens),
        mi(e, p.cyans),
        mi(e, p.blues),
        mi(e, p.magentas));
    }
  );
  function hl(e) {
    return {
      cyanRed: (0, x.readInt16)(e),
      magentaGreen: (0, x.readInt16)(e),
      yellowBlue: (0, x.readInt16)(e),
    };
  }
  function pl(e, t) {
    ((0, S.writeInt16)(e, t.cyanRed || 0),
      (0, S.writeInt16)(e, t.magentaGreen || 0),
      (0, S.writeInt16)(e, t.yellowBlue || 0));
  }
  N(
    'blnc',
    Be('color balance'),
    (e, t, n) => {
      ((t.adjustment = {
        type: 'color balance',
        shadows: hl(e),
        midtones: hl(e),
        highlights: hl(e),
        preserveLuminosity: !!(0, x.readUint8)(e),
      }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      (pl(e, n.shadows || {}),
        pl(e, n.midtones || {}),
        pl(e, n.highlights || {}),
        (0, S.writeUint8)(e, n.preserveLuminosity ? 1 : 0),
        (0, S.writeZeros)(e, 1));
    }
  );
  N(
    'blwh',
    Be('black & white'),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      ((t.adjustment = {
        type: 'black & white',
        reds: i['Rd  '],
        yellows: i.Yllw,
        greens: i['Grn '],
        cyans: i['Cyn '],
        blues: i['Bl  '],
        magentas: i.Mgnt,
        useTint: !!i.useTint,
        presetKind: i.bwPresetKind,
        presetFileName: i.blackAndWhitePresetFileName,
      }),
        i.tintColor !== void 0 && (t.adjustment.tintColor = (0, I.parseColor)(i.tintColor)),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment,
        i = {
          'Rd  ': n.reds || 0,
          Yllw: n.yellows || 0,
          'Grn ': n.greens || 0,
          'Cyn ': n.cyans || 0,
          'Bl  ': n.blues || 0,
          Mgnt: n.magentas || 0,
          useTint: !!n.useTint,
          tintColor: (0, I.serializeColor)(n.tintColor),
          bwPresetKind: n.presetKind || 0,
          blackAndWhitePresetFileName: n.presetFileName || '',
        };
      (0, I.writeVersionAndDescriptor)(e, '', 'null', i);
    }
  );
  N(
    'phfl',
    Be('photo filter'),
    (e, t, n) => {
      let i = (0, x.readUint16)(e);
      if (i !== 2 && i !== 3) throw new Error('Invalid phfl version');
      let r;
      if (i === 2) r = (0, x.readColor)(e);
      else {
        let o = (0, x.readInt32)(e) / 32768,
          s = (0, x.readInt32)(e) / 32768,
          a = (0, x.readInt32)(e) / 32768;
        if (!(o >= 0 && s >= 0 && a >= 0 && o <= 2 && s <= 2 && a <= 2))
          throw new Error('Invalid phfl XYZ color');
        let c = l => (l > 216 / 24389 ? Math.cbrt(l) : ((24389 / 27) * l + 16) / 116);
        r = {
          l: Math.max(0, 116 * c(s) - 16) / 100,
          a: (0, Te.normalizeLabAB)(500 * (c(o) - c(s))),
          b: (0, Te.normalizeLabAB)(200 * (c(s) - c(a))),
        };
      }
      ((t.adjustment = {
        type: 'photo filter',
        color: r,
        density: (0, x.readUint32)(e) / 100,
        preserveLuminosity: !!(0, x.readUint8)(e),
      }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, S.writeUint16)(e, 2),
        (0, S.writeColor)(e, n.color || { l: 0, a: 0, b: 0 }),
        (0, S.writeUint32)(e, Math.round(Math.max(0, n.density || 0) * 100)),
        (0, S.writeUint8)(e, n.preserveLuminosity ? 1 : 0),
        (0, S.writeZeros)(e, 3));
    }
  );
  function Oo(e) {
    let t = (0, x.readInt16)(e),
      n = (0, x.readInt16)(e),
      i = (0, x.readInt16)(e);
    (0, x.skipBytes)(e, 2);
    let r = (0, x.readInt16)(e);
    return { red: t, green: n, blue: i, constant: r };
  }
  function ur(e, t) {
    let n = t || {};
    ((0, S.writeInt16)(e, n.red),
      (0, S.writeInt16)(e, n.green),
      (0, S.writeInt16)(e, n.blue),
      (0, S.writeZeros)(e, 2),
      (0, S.writeInt16)(e, n.constant));
  }
  N(
    'mixr',
    Be('channel mixer'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 1) throw new Error('Invalid mixr version');
      let i = (t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
        type: 'channel mixer',
        monochrome: !!(0, x.readUint16)(e),
      }));
      (i.monochrome || ((i.red = Oo(e)), (i.green = Oo(e)), (i.blue = Oo(e))),
        (i.gray = Oo(e)),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, S.writeUint16)(e, 1),
        (0, S.writeUint16)(e, n.monochrome ? 1 : 0),
        n.monochrome
          ? (ur(e, n.gray), (0, S.writeZeros)(e, 30))
          : (ur(e, n.red), ur(e, n.green), ur(e, n.blue), ur(e, n.gray)));
    }
  );
  var F0 = (0, Te.createEnum)('colorLookupType', '3dlut', {
      '3dlut': '3DLUT',
      abstractProfile: 'abstractProfile',
      deviceLinkProfile: 'deviceLinkProfile',
    }),
    D0 = (0, Te.createEnum)('LUTFormatType', 'look', {
      look: 'LUTFormatLOOK',
      cube: 'LUTFormatCUBE',
      '3dl': 'LUTFormat3DL',
    }),
    Co = (0, Te.createEnum)('colorLookupOrder', 'rgb', { rgb: 'rgbOrder', bgr: 'bgrOrder' });
  N(
    'clrL',
    Be('color lookup'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 1) throw new Error('Invalid clrL version');
      let i = (0, I.readVersionAndDescriptor)(e);
      t.adjustment = { type: 'color lookup' };
      let r = t.adjustment;
      (i.lookupType !== void 0 && (r.lookupType = F0.decode(i.lookupType)),
        i['Nm  '] !== void 0 && (r.name = i['Nm  ']),
        i.Dthr !== void 0 && (r.dither = i.Dthr),
        i.profile !== void 0 && (r.profile = i.profile),
        i.LUTFormat !== void 0 && (r.lutFormat = D0.decode(i.LUTFormat)),
        i.dataOrder !== void 0 && (r.dataOrder = Co.decode(i.dataOrder)),
        i.tableOrder !== void 0 && (r.tableOrder = Co.decode(i.tableOrder)),
        i.LUT3DFileData !== void 0 && (r.lut3DFileData = i.LUT3DFileData),
        i.LUT3DFileName !== void 0 && (r.lut3DFileName = i.LUT3DFileName),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment,
        i = {};
      (n.lookupType !== void 0 && (i.lookupType = F0.encode(n.lookupType)),
        n.name !== void 0 && (i['Nm  '] = n.name),
        n.dither !== void 0 && (i.Dthr = n.dither),
        n.profile !== void 0 && (i.profile = n.profile),
        n.lutFormat !== void 0 && (i.LUTFormat = D0.encode(n.lutFormat)),
        n.dataOrder !== void 0 && (i.dataOrder = Co.encode(n.dataOrder)),
        n.tableOrder !== void 0 && (i.tableOrder = Co.encode(n.tableOrder)),
        n.lut3DFileData !== void 0 && (i.LUT3DFileData = n.lut3DFileData),
        n.lut3DFileName !== void 0 && (i.LUT3DFileName = n.lut3DFileName),
        (0, S.writeUint16)(e, 1),
        (0, I.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  N(
    'nvrt',
    Be('invert'),
    (e, t, n) => {
      ((t.adjustment = { type: 'invert' }), (0, x.skipBytes)(e, n()));
    },
    () => {}
  );
  N(
    'post',
    Be('posterize'),
    (e, t, n) => {
      ((t.adjustment = { type: 'posterize', levels: (0, x.readUint16)(e) }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n;
      let i = t.adjustment;
      ((0, S.writeUint16)(e, (n = i.levels) !== null && n !== void 0 ? n : 4),
        (0, S.writeZeros)(e, 2));
    }
  );
  N(
    'thrs',
    Be('threshold'),
    (e, t, n) => {
      ((t.adjustment = { type: 'threshold', level: (0, x.readUint16)(e) }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n;
      let i = t.adjustment;
      ((0, S.writeUint16)(e, (n = i.level) !== null && n !== void 0 ? n : 128),
        (0, S.writeZeros)(e, 2));
    }
  );
  var E0 = ['', '', '', 'rgb', 'hsb', '', 'lab'];
  N(
    'grdm',
    Be('gradient map'),
    (e, t, n) => {
      let i = (0, x.readUint16)(e);
      if (i !== 1 && i !== 3) throw new Error('Invalid grdm version');
      let r = { type: 'gradient map', gradientType: 'solid' };
      ((r.reverse = !!(0, x.readUint8)(e)), (r.dither = !!(0, x.readUint8)(e)));
      let o = !!(0, x.readUint8)(e);
      if ((e.offset--, o)) {
        let d = (0, x.readSignature)(e);
        r.method = I.gradientInterpolationMethodType.decode(`gradientInterpolationMethodType.${d}`);
      }
      ((r.name = (0, x.readUnicodeString)(e)), (r.colorStops = []), (r.opacityStops = []));
      let s = (0, x.readUint16)(e);
      for (let d = 0; d < s && n() >= 20; d++)
        ((0, x.consumeMemory)(e, 2 * x.NODE_COST),
          r.colorStops.push({
            location: (0, x.readUint32)(e),
            midpoint: (0, x.readUint32)(e) / 100,
            color: (0, x.readColor)(e),
          }),
          (0, x.skipBytes)(e, 2));
      let a = (0, x.readUint16)(e);
      for (let d = 0; d < a && n() >= 10; d++)
        ((0, x.consumeMemory)(e, x.NODE_COST),
          r.opacityStops.push({
            location: (0, x.readUint32)(e),
            midpoint: (0, x.readUint32)(e) / 100,
            opacity: (0, x.readUint16)(e) / 255,
          }));
      if ((0, x.readUint16)(e) !== 2) throw new Error('Invalid grdm expansion count');
      let l = (0, x.readUint16)(e);
      if (((r.smoothness = l / 4096), (0, x.readUint16)(e) !== 32))
        throw new Error('Invalid grdm length');
      ((r.gradientType = (0, x.readUint16)(e) ? 'noise' : 'solid'),
        (r.randomSeed = (0, x.readUint32)(e)),
        (r.addTransparency = !!(0, x.readUint16)(e)),
        (r.restrictColors = !!(0, x.readUint16)(e)),
        (r.roughness = (0, x.readUint32)(e) / 4096),
        (r.colorModel = E0[(0, x.readUint16)(e)] || 'rgb'),
        (r.min = [
          (0, x.readUint16)(e) / 32768,
          (0, x.readUint16)(e) / 32768,
          (0, x.readUint16)(e) / 32768,
          (0, x.readUint16)(e) / 32768,
        ]),
        (r.max = [
          (0, x.readUint16)(e) / 32768,
          (0, x.readUint16)(e) / 32768,
          (0, x.readUint16)(e) / 32768,
          (0, x.readUint16)(e) / 32768,
        ]),
        (0, x.skipBytes)(e, n()));
      for (let d of r.colorStops) d.location /= 4096;
      for (let d of r.opacityStops) d.location /= 4096;
      t.adjustment = r;
    },
    (e, t) => {
      var n, i, r;
      let o = t.adjustment;
      ((0, S.writeUint16)(e, o.method !== void 0 ? 3 : 1),
        (0, S.writeUint8)(e, o.reverse ? 1 : 0),
        (0, S.writeUint8)(e, o.dither ? 1 : 0),
        o.method !== void 0 &&
          (0, S.writeSignature)(
            e,
            I.gradientInterpolationMethodType.encode(o.method).split('.')[1]
          ),
        (0, S.writeUnicodeStringWithPadding)(e, o.name || ''),
        (0, S.writeUint16)(e, (o.colorStops && o.colorStops.length) || 0));
      let s = Math.round(
        (0, Te.clamp)((n = o.smoothness) !== null && n !== void 0 ? n : 1, 0, 1) * 4096
      );
      for (let c of o.colorStops || [])
        ((0, S.writeUint32)(e, Math.round((0, Te.clamp)(c.location, 0, 1) * 4096)),
          (0, S.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, S.writeColor)(e, c.color),
          (0, S.writeZeros)(e, 2));
      (0, S.writeUint16)(e, (o.opacityStops && o.opacityStops.length) || 0);
      for (let c of o.opacityStops || [])
        ((0, S.writeUint32)(e, Math.round((0, Te.clamp)(c.location, 0, 1) * 4096)),
          (0, S.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, S.writeUint16)(e, Math.round((0, Te.clamp)(c.opacity, 0, 1) * 255)));
      ((0, S.writeUint16)(e, 2),
        (0, S.writeUint16)(e, s),
        (0, S.writeUint16)(e, 32),
        (0, S.writeUint16)(e, o.gradientType === 'noise' ? 1 : 0),
        (0, S.writeUint32)(e, o.randomSeed || 0),
        (0, S.writeUint16)(e, o.addTransparency ? 1 : 0),
        (0, S.writeUint16)(e, o.restrictColors ? 1 : 0),
        (0, S.writeUint32)(
          e,
          Math.round(((i = o.roughness) !== null && i !== void 0 ? i : 1) * 4096)
        ));
      let a = E0.indexOf((r = o.colorModel) !== null && r !== void 0 ? r : 'rgb');
      (0, S.writeUint16)(e, a === -1 ? 3 : a);
      for (let c = 0; c < 4; c++)
        (0, S.writeUint16)(e, Math.round(((o.min && o.min[c]) || 0) * 32768));
      for (let c = 0; c < 4; c++)
        (0, S.writeUint16)(e, Math.round(((o.max && o.max[c]) || 0) * 32768));
      (0, S.writeZeros)(e, 4);
    }
  );
  function an(e) {
    return {
      c: (0, x.readInt16)(e),
      m: (0, x.readInt16)(e),
      y: (0, x.readInt16)(e),
      k: (0, x.readInt16)(e),
    };
  }
  function ln(e, t) {
    let n = t || {};
    ((0, S.writeInt16)(e, n.c),
      (0, S.writeInt16)(e, n.m),
      (0, S.writeInt16)(e, n.y),
      (0, S.writeInt16)(e, n.k));
  }
  N(
    'selc',
    Be('selective color'),
    (e, t) => {
      if ((0, x.readUint16)(e) !== 1) throw new Error('Invalid selc version');
      let n = (0, x.readUint16)(e) ? 'absolute' : 'relative';
      ((0, x.skipBytes)(e, 8),
        (t.adjustment = {
          type: 'selective color',
          mode: n,
          reds: an(e),
          yellows: an(e),
          greens: an(e),
          cyans: an(e),
          blues: an(e),
          magentas: an(e),
          whites: an(e),
          neutrals: an(e),
          blacks: an(e),
        }));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, S.writeUint16)(e, 1),
        (0, S.writeUint16)(e, n.mode === 'absolute' ? 1 : 0),
        (0, S.writeZeros)(e, 8),
        ln(e, n.reds),
        ln(e, n.yellows),
        ln(e, n.greens),
        ln(e, n.cyans),
        ln(e, n.blues),
        ln(e, n.magentas),
        ln(e, n.whites),
        ln(e, n.neutrals),
        ln(e, n.blacks));
    }
  );
  N(
    'CgEd',
    e => {
      let t = e.adjustment;
      return t
        ? (t.type === 'brightness/contrast' && !t.useLegacy) ||
            ((t.type === 'levels' ||
              t.type === 'curves' ||
              t.type === 'exposure' ||
              t.type === 'channel mixer' ||
              t.type === 'hue/saturation') &&
              t.presetFileName !== void 0)
        : !1;
    },
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      if (i.Vrsn !== 1) throw new Error('Invalid CgEd version');
      ('presetFileName' in i
        ? (t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
            presetKind: i.presetKind,
            presetFileName: i.presetFileName,
          }))
        : 'curvesPresetFileName' in i
          ? (t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
              presetKind: i.curvesPresetKind,
              presetFileName: i.curvesPresetFileName,
            }))
          : 'mixerPresetFileName' in i
            ? (t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
                presetKind: i.mixerPresetKind,
                presetFileName: i.mixerPresetFileName,
              }))
            : (t.adjustment = {
                type: 'brightness/contrast',
                brightness: i.Brgh,
                contrast: i.Cntr,
                meanValue: i.means,
                useLegacy: !!i.useLegacy,
                labColorOnly: !!i['Lab '],
                auto: !!i.Auto,
              }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n, i, r, o;
      let s = t.adjustment;
      if (s.type === 'levels' || s.type === 'exposure' || s.type === 'hue/saturation') {
        let a = {
          Vrsn: 1,
          presetKind: (n = s.presetKind) !== null && n !== void 0 ? n : 1,
          presetFileName: s.presetFileName || '',
        };
        (0, I.writeVersionAndDescriptor)(e, '', 'null', a);
      } else if (s.type === 'curves') {
        let a = {
          Vrsn: 1,
          curvesPresetKind: (i = s.presetKind) !== null && i !== void 0 ? i : 1,
          curvesPresetFileName: s.presetFileName || '',
        };
        (0, I.writeVersionAndDescriptor)(e, '', 'null', a);
      } else if (s.type === 'channel mixer') {
        let a = {
          Vrsn: 1,
          mixerPresetKind: (r = s.presetKind) !== null && r !== void 0 ? r : 1,
          mixerPresetFileName: s.presetFileName || '',
        };
        (0, I.writeVersionAndDescriptor)(e, '', 'null', a);
      } else if (s.type === 'brightness/contrast') {
        let a = {
          Vrsn: 1,
          Brgh: s.brightness || 0,
          Cntr: s.contrast || 0,
          means: (o = s.meanValue) !== null && o !== void 0 ? o : 127,
          'Lab ': !!s.labColorOnly,
          useLegacy: !!s.useLegacy,
          Auto: !!s.auto,
        };
        (0, I.writeVersionAndDescriptor)(e, '', 'null', a);
      } else throw new Error('Unhandled CgEd case');
    }
  );
  function bw(e) {
    let t = [];
    function n(i) {
      var r;
      if (i.children)
        for (let o of i.children)
          (((r = o.text) === null || r === void 0 ? void 0 : r.index) !== void 0 &&
            (t[o.text.index] = o),
            n(o));
    }
    return (n(e), t);
  }
  N(
    'Txt2',
    ye('engineData'),
    (e, t, n, i) => {
      let r = (0, x.readBytes)(e, n());
      t.engineData = (0, g0.fromByteArray)(r);
      let o = bw(i),
        s = (0, gl.parseEngineData)(r, e),
        c = (0, nw.decodeEngineData2)(s).ResourceDict.TextFrameSet;
      if (c)
        for (let l = 0; l < c.length; l++) {
          let f = o[l];
          c[l].path && f?.text && (f.text.textPath = c[l].path);
        }
    },
    (e, t) => {
      let n = (0, g0.toByteArray)(t.engineData);
      (0, S.writeBytes)(e, n);
    }
  );
  N(
    'FEid',
    ye('filterEffectsMasks'),
    (e, t, n, i) => {
      let r = (0, x.readInt32)(e);
      if (r < 1 || r > 3) throw new Error(`Invalid filterEffects version ${r}`);
      for (t.filterEffectsMasks = []; n() > 8;) {
        if ((0, x.readUint32)(e)) throw new Error('filterEffects: 64 bit length is not supported');
        let o = (0, x.readUint32)(e),
          s = e.offset + o,
          a = (0, x.readPascalString)(e, 1),
          c = (0, x.readInt32)(e);
        if (c !== 1) throw new Error(`Invalid filterEffect version ${c}`);
        if ((0, x.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
        (0, x.readUint32)(e);
        let l = (0, x.readInt32)(e),
          f = (0, x.readInt32)(e),
          d = (0, x.readInt32)(e),
          u = (0, x.readInt32)(e),
          h = (0, x.readInt32)(e),
          p = (0, x.readInt32)(e),
          g = [];
        for (let _ = 0; _ < p + 2; _++)
          if ((0, x.readInt32)(e)) {
            if ((0, x.readUint32)(e))
              throw new Error('filterEffect: 64 bit length is not supported');
            let w = (0, x.readUint32)(e);
            if (!w) throw new Error('filterEffect: Empty channel');
            let b = (0, x.readUint16)(e);
            if (w - 2 > n()) throw new Error('filterEffect: Invalid channel length');
            let O = (0, x.readBytes)(e, w - 2);
            g.push({ compressionMode: b, data: O });
          } else g.push(void 0);
        if (
          (t.filterEffectsMasks.push({
            id: a,
            top: l,
            left: f,
            bottom: d,
            right: u,
            depth: h,
            colorMode: i.colorMode,
            channels: g,
          }),
          e.offset < s && (0, x.readUint8)(e))
        ) {
          let _ = (0, x.readInt32)(e),
            v = (0, x.readInt32)(e),
            w = (0, x.readInt32)(e),
            b = (0, x.readInt32)(e);
          if ((0, x.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
          let O = (0, x.readUint32)(e),
            A = (0, x.readUint16)(e);
          if (O - 2 > n()) throw new Error('filterEffect: Invalid extra channel length');
          let k = (0, x.readBytes)(e, O - 2);
          t.filterEffectsMasks[t.filterEffectsMasks.length - 1].extra = {
            top: _,
            left: v,
            bottom: w,
            right: b,
            compressionMode: A,
            data: k,
          };
        }
        e.offset = s;
        let m = o;
        for (; m % 4;) (e.offset++, m++);
      }
    },
    (e, t) => {
      (0, S.writeInt32)(e, 3);
      for (let n of t.filterEffectsMasks) {
        ((0, S.writeUint32)(e, 0), (0, S.writeUint32)(e, 0));
        let i = e.offset;
        ((0, S.writePascalString)(e, n.id, 1),
          (0, S.writeInt32)(e, 1),
          (0, S.writeUint32)(e, 0),
          (0, S.writeUint32)(e, 0));
        let r = e.offset;
        ((0, S.writeInt32)(e, n.top),
          (0, S.writeInt32)(e, n.left),
          (0, S.writeInt32)(e, n.bottom),
          (0, S.writeInt32)(e, n.right),
          (0, S.writeInt32)(e, n.depth));
        let o = Math.max(0, n.channels.length - 2);
        (0, S.writeInt32)(e, o);
        for (let c = 0; c < o + 2; c++) {
          let l = n.channels[c];
          ((0, S.writeInt32)(e, l ? 1 : 0),
            l &&
              ((0, S.writeUint32)(e, 0),
              (0, S.writeUint32)(e, l.data.length + 2),
              (0, S.writeUint16)(e, l.compressionMode),
              (0, S.writeBytes)(e, l.data)));
        }
        e.view.setUint32(r - 4, e.offset - r, !1);
        let s = n.extra;
        s &&
          ((0, S.writeUint8)(e, 1),
          (0, S.writeInt32)(e, s.top),
          (0, S.writeInt32)(e, s.left),
          (0, S.writeInt32)(e, s.bottom),
          (0, S.writeInt32)(e, s.right),
          (0, S.writeUint32)(e, 0),
          (0, S.writeUint32)(e, s.data.byteLength + 2),
          (0, S.writeUint16)(e, s.compressionMode),
          (0, S.writeBytes)(e, s.data));
        let a = e.offset - i;
        for (e.view.setUint32(i - 4, a, !1); a % 4;) ((0, S.writeZeros)(e, 1), a++);
      }
    }
  );
  Mt('FXid', 'FEid');
  Mt('FELS', 'FEid');
  Mt('hue ', 'hue2');
  Mt('plLd', 'PlLd');
  Mt('abdd', 'artb');
  N(
    'FMsk',
    ye('filterMask'),
    (e, t) => {
      t.filterMask = { colorSpace: (0, x.readColor)(e), opacity: (0, x.readUint16)(e) / 100 };
    },
    (e, t) => {
      var n;
      ((0, S.writeColor)(e, t.filterMask.colorSpace),
        (0, S.writeUint16)(
          e,
          Math.round(
            (0, Te.clamp)((n = t.filterMask.opacity) !== null && n !== void 0 ? n : 1, 0, 1) * 100
          )
        ));
    }
  );
  N(
    'artd',
    e => e.artboards !== void 0,
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e),
        r = (t.artboards = { count: i['Cnt '] });
      (i.autoExpandOffset &&
        (r.autoExpandOffset = {
          horizontal: i.autoExpandOffset.Hrzn,
          vertical: i.autoExpandOffset.Vrtc,
        }),
        i.origin && (r.origin = { horizontal: i.origin.Hrzn, vertical: i.origin.Vrtc }),
        i.autoExpandEnabled !== void 0 && (r.autoExpandEnabled = i.autoExpandEnabled),
        i.autoNestEnabled !== void 0 && (r.autoNestEnabled = i.autoNestEnabled),
        i.autoPositionEnabled !== void 0 && (r.autoPositionEnabled = i.autoPositionEnabled),
        (r.shrinkwrapOnSaveEnabled = !!i.shrinkwrapOnSaveEnabled),
        i.docDefaultNewArtboardBackgroundColor &&
          (r.docDefaultNewArtboardBackgroundColor = (0, I.parseColor)(
            i.docDefaultNewArtboardBackgroundColor
          )),
        i.docDefaultNewArtboardBackgroundType !== void 0 &&
          (r.docDefaultNewArtboardBackgroundType = i.docDefaultNewArtboardBackgroundType),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n, i, r, o, s;
      let a = t.artboards,
        c = {
          'Cnt ': a.count,
          autoExpandOffset: a.autoExpandOffset
            ? { Hrzn: a.autoExpandOffset.horizontal, Vrtc: a.autoExpandOffset.vertical }
            : { Hrzn: 0, Vrtc: 0 },
          origin: a.origin
            ? { Hrzn: a.origin.horizontal, Vrtc: a.origin.vertical }
            : { Hrzn: 0, Vrtc: 0 },
          autoExpandEnabled: (n = a.autoExpandEnabled) !== null && n !== void 0 ? n : !0,
          autoNestEnabled: (i = a.autoNestEnabled) !== null && i !== void 0 ? i : !0,
          autoPositionEnabled: (r = a.autoPositionEnabled) !== null && r !== void 0 ? r : !0,
          shrinkwrapOnSaveEnabled:
            (o = a.shrinkwrapOnSaveEnabled) !== null && o !== void 0 ? o : !0,
          docDefaultNewArtboardBackgroundColor: (0, I.serializeColor)(
            a.docDefaultNewArtboardBackgroundColor
          ),
          docDefaultNewArtboardBackgroundType:
            (s = a.docDefaultNewArtboardBackgroundType) !== null && s !== void 0 ? s : 1,
        };
      (0, I.writeVersionAndDescriptor)(e, '', 'null', c, 'artd');
    }
  );
  function xl(e) {
    return !!e.children;
  }
  function Eo(e) {
    return Object.keys(e)
      .map(t => e[t])
      .some(t => Array.isArray(t) && t.length > 1);
  }
  N(
    'lfx2',
    e => e.effects !== void 0 && !xl(e) && !Eo(e.effects),
    (e, t, n) => {
      if ((0, x.readUint32)(e) !== 0) throw new Error('Invalid lfx2 version');
      let r = (0, I.readVersionAndDescriptor)(e);
      ((t.effects = (0, I.parseEffects)(r, e)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = (0, I.serializeEffects)(t.effects, e, !0);
      ((0, S.writeUint32)(e, 0), (0, I.writeVersionAndDescriptor)(e, '', 'null', n));
    }
  );
  N(
    'cinf',
    ye('compositorUsed'),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      function r(o) {
        return o.split('.')[1];
      }
      ((t.compositorUsed = { description: i.description, reason: i.reason, engine: r(i.Engn) }),
        i.Vrsn && (t.compositorUsed.version = i.Vrsn),
        i.psVersion && (t.compositorUsed.photoshopVersion = i.psVersion),
        i.enableCompCore && (t.compositorUsed.enableCompCore = r(i.enableCompCore)),
        i.enableCompCoreGPU && (t.compositorUsed.enableCompCoreGPU = r(i.enableCompCoreGPU)),
        i.enableCompCoreThreads &&
          (t.compositorUsed.enableCompCoreThreads = r(i.enableCompCoreThreads)),
        i.compCoreSupport && (t.compositorUsed.compCoreSupport = r(i.compCoreSupport)),
        i.compCoreGPUSupport && (t.compositorUsed.compCoreGPUSupport = r(i.compCoreGPUSupport)),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.compositorUsed,
        i = { Vrsn: n.version || { major: 1, minor: 0, fix: 0 } };
      (n.photoshopVersion && (i.psVersion = n.photoshopVersion),
        (i.description = n.description),
        (i.reason = n.reason),
        (i.Engn = `Engn.${n.engine}`),
        n.enableCompCore && (i.enableCompCore = `enable.${n.enableCompCore}`),
        n.enableCompCoreGPU && (i.enableCompCoreGPU = `enable.${n.enableCompCoreGPU}`),
        n.enableCompCoreThreads && (i.enableCompCoreThreads = `enable.${n.enableCompCoreThreads}`),
        n.compCoreSupport && (i.compCoreSupport = `reason.${n.compCoreSupport}`),
        n.compCoreGPUSupport && (i.compCoreGPUSupport = `reason.${n.compCoreGPUSupport}`),
        (0, I.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  N(
    'extn',
    e => e.generatorSettings !== void 0 && ml(e),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      (i.generatorSettings && (t.generatorSettings = yl(i.generatorSettings)),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      (0, I.writeVersionAndDescriptor)(e, '', 'null', z0(t.generatorSettings));
    }
  );
  N(
    'extd',
    () => !1,
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e);
      (i.generatorSettings &&
        t.generatorSettings === void 0 &&
        (t.generatorSettings = yl(i.generatorSettings)),
        (0, x.skipBytes)(e, n()));
    },
    () => {}
  );
  N(
    'frgb',
    ye('framedGroup'),
    (e, t, n) => {
      let i = (0, I.readVersionAndDescriptor)(e),
        r = i.framedGroupRect;
      ((t.framedGroup = {
        rect: { top: r['Top '], left: r.Left, bottom: r.Btom, right: r.Rght },
        type: i.framedGroupType,
      }),
        i.LockPPI !== void 0 && (t.framedGroup.lockPPI = i.LockPPI),
        i.PreferredResolution !== void 0 &&
          (t.framedGroup.preferredResolution = i.PreferredResolution),
        i.SavedIteratedName !== void 0 && (t.framedGroup.savedIteratedName = i.SavedIteratedName),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.framedGroup,
        i = n.rect,
        r = {
          framedGroupRect: {
            _name: '',
            _classID: 'classFloatRect',
            'Top ': i.top,
            Left: i.left,
            Btom: i.bottom,
            Rght: i.right,
          },
          framedGroupType: n.type,
        };
      (n.lockPPI !== void 0 && (r.LockPPI = n.lockPPI),
        n.preferredResolution !== void 0 && (r.PreferredResolution = n.preferredResolution),
        n.savedIteratedName !== void 0 && (r.SavedIteratedName = n.savedIteratedName),
        (0, I.writeVersionAndDescriptor)(e, '', 'framedGroup', r));
    }
  );
  N(
    'anFX',
    ye('animationEffects'),
    (e, t, n) => {
      t.animationEffects = (0, x.readBytes)(e, n());
    },
    (e, t) => {
      (0, S.writeBytes)(e, t.animationEffects);
    }
  );
  N(
    'PxSD',
    ye('pixelSourceData'),
    (e, t, n) => {
      for (t.pixelSourceData = []; n() >= 8;) {
        let i = Ao(e);
        if (i > n()) throw new Error('Invalid PxSD data length');
        ((0, x.consumeMemory)(e, x.NODE_COST), t.pixelSourceData.push((0, x.readBytes)(e, i)));
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t) => {
      for (let n of t.pixelSourceData)
        ((0, S.writeUint32)(e, 0), (0, S.writeUint32)(e, n.byteLength), (0, S.writeBytes)(e, n));
    }
  );
  N(
    'iOpa',
    ye('fillOpacity'),
    (e, t) => {
      ((t.fillOpacity = (0, x.readUint8)(e) / 255), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, S.writeUint8)(e, Math.round((0, Te.clamp)(t.fillOpacity, 0, 1) * 255)),
        (0, S.writeZeros)(e, 3));
    }
  );
  N(
    'brst',
    ye('channelBlendingRestrictions'),
    (e, t, n) => {
      for (t.channelBlendingRestrictions = []; n() >= 4;)
        ((0, x.consumeMemory)(e, 8), t.channelBlendingRestrictions.push((0, x.readInt32)(e)));
    },
    (e, t) => {
      for (let n of t.channelBlendingRestrictions) (0, S.writeInt32)(e, n);
    }
  );
  N(
    'tsly',
    ye('transparencyShapesLayer'),
    (e, t) => {
      ((t.transparencyShapesLayer = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, S.writeUint8)(e, t.transparencyShapesLayer ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
});
var ai = be(ke => {
  'use strict';
  Object.defineProperty(ke, '__esModule', { value: !0 });
  ke.createWriter = vw;
  ke.getWriterBuffer = xw;
  ke.getWriterBufferNoCopy = kw;
  ke.writeUint8 = Ie;
  ke.writeInt16 = Sn;
  ke.writeUint16 = le;
  ke.writeUint16LE = K0;
  ke.writeInt32 = He;
  ke.writeInt32LE = Sw;
  ke.writeUint32 = Se;
  ke.writeFloat32 = Iw;
  ke.writeFloat64 = Ml;
  ke.writeFixedPoint32 = Mw;
  ke.writeFixedPointPath32 = Ow;
  ke.writeBytes = dr;
  ke.writeZeros = yi;
  ke.writeSignature = cn;
  ke.writeAsciiString = Cw;
  ke.writePascalString = Uo;
  ke.writeUnicodeStringWithoutLength = q0;
  ke.writeUnicodeStringWithoutLengthLE = Aw;
  ke.writeUnicodeString = Y0;
  ke.writeUnicodeStringWithPadding = Fw;
  ke.getRLEChannelBound = To;
  ke.writeUint64 = J0;
  ke.writeSection = st;
  ke.writePsd = Lw;
  ke.writeColor = Zw;
  ke.writePattern = Kw;
  var ge = Tt(),
    yw = Zr(),
    $0 = Qi(),
    ww = Pa(),
    Po = vt();
  function vw(e = 4096) {
    let t = new ArrayBuffer(e),
      n = new DataView(t);
    return { buffer: t, view: n, offset: 0, tempBuffer: void 0, log: console.log };
  }
  function xw(e) {
    return e.buffer.slice(0, e.offset);
  }
  function kw(e) {
    return new Uint8Array(e.buffer, 0, e.offset);
  }
  function Ie(e, t) {
    let n = fn(e, 1);
    e.view.setUint8(n, t);
  }
  function Sn(e, t) {
    let n = fn(e, 2);
    e.view.setInt16(n, t, !1);
  }
  function le(e, t) {
    let n = fn(e, 2);
    e.view.setUint16(n, t, !1);
  }
  function K0(e, t) {
    let n = fn(e, 2);
    e.view.setUint16(n, t, !0);
  }
  function He(e, t) {
    let n = fn(e, 4);
    e.view.setInt32(n, t, !1);
  }
  function Sw(e, t) {
    let n = fn(e, 4);
    e.view.setInt32(n, t, !0);
  }
  function Se(e, t) {
    let n = fn(e, 4);
    e.view.setUint32(n, t, !1);
  }
  function Iw(e, t) {
    let n = fn(e, 4);
    e.view.setFloat32(n, t, !1);
  }
  function Ml(e, t) {
    let n = fn(e, 8);
    e.view.setFloat64(n, t, !1);
  }
  function Mw(e, t) {
    He(e, t * 65536);
  }
  function Ow(e, t) {
    He(e, t * (1 << 24));
  }
  function dr(e, t) {
    t &&
      (Fl(e, e.offset + t.length),
      new Uint8Array(e.buffer).set(t, e.offset),
      (e.offset += t.length));
  }
  function yi(e, t) {
    for (let n = 0; n < t; n++) Ie(e, 0);
  }
  function cn(e, t) {
    if (t.length !== 4) throw new Error(`Invalid signature: '${t}'`);
    for (let n = 0; n < 4; n++) Ie(e, t.charCodeAt(n));
  }
  function Cw(e, t) {
    for (let n = 0; n < t.length; n++) Ie(e, t.charCodeAt(n));
  }
  function Uo(e, t, n) {
    let i = t.length;
    if (i > 255) throw new Error('String too long');
    Ie(e, i);
    for (let r = 0; r < i; r++) {
      let o = t.charCodeAt(r);
      Ie(e, o < 128 ? o : 63);
    }
    for (; ++i % n;) Ie(e, 0);
  }
  function q0(e, t) {
    for (let n = 0; n < t.length; n++) le(e, t.charCodeAt(n));
  }
  function Aw(e, t) {
    for (let n = 0; n < t.length; n++) K0(e, t.charCodeAt(n));
  }
  function Y0(e, t) {
    (Se(e, t.length), q0(e, t));
  }
  function Fw(e, t) {
    Se(e, t.length + 1);
    for (let n = 0; n < t.length; n++) le(e, t.charCodeAt(n));
    le(e, 0);
  }
  function To(e, t, n) {
    return t * ((n ? 4 : 2) + e + Math.ceil(e / 128));
  }
  function Cl(e = [], t) {
    let n = 0;
    for (let i of e) {
      for (let r of [i, i.mask, i.realMask])
        if (r) {
          let { width: o, height: s } = Dl(r);
          n = Math.max(n, To(o, s, t));
        }
      i.children && (n = Math.max(n, Cl(i.children, t)));
    }
    return n;
  }
  function J0(e, t) {
    (Se(e, Math.floor(t / 4294967296)), Se(e, t >>> 0));
  }
  function st(e, t, n, i = !1, r = !1) {
    let o = e.offset;
    (r && Se(e, 0), Se(e, 0));
    let s = e.offset;
    n();
    let a = e.offset - s,
      c = a;
    for (; c % t;) (Ie(e, 0), c++);
    if ((i && (a = c), r))
      (e.view.setUint32(o, Math.floor(a / 4294967296), !1), e.view.setUint32(o + 4, a >>> 0, !1));
    else {
      if (a > 4294967295) throw new Error('Section too large, use PSB format instead');
      e.view.setUint32(o, a, !1);
    }
  }
  function kl(e, t) {
    let n = e && e.data.BYTES_PER_ELEMENT;
    if (n !== void 0 && n !== 1 && n !== 2 && !(e.data instanceof Float32Array))
      throw new Error(
        `${t} has incorrect bitDepth (only Uint8Array, Uint8ClampedArray, Uint16Array and Float32Array data is supported for writing)`
      );
  }
  var Dw = { 0: [1], 1: [8, 16, 32], 2: [8], 3: [8, 16, 32], 4: [8, 16] },
    Sl = {
      0: 'Bitmap',
      1: 'Grayscale',
      2: 'Indexed',
      3: 'RGB',
      4: 'CMYK',
      7: 'Multichannel',
      8: 'Duotone',
      9: 'Lab',
    };
  function Q0(e) {
    return e === 3 ? 3 : e === 4 ? 4 : 1;
  }
  var Ew = [
    104, 100, 114, 116, 0, 0, 0, 3, 62, 107, 133, 31, 0, 0, 0, 2, 0, 0, 0, 7, 0, 76, 0, 105, 0, 110,
    0, 101, 0, 97, 0, 114, 0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 0, 255, 0, 255, 1, 1, 0, 0, 0, 0, 0, 0, 0,
    0, 65, 128, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 63, 128, 0, 0, 104, 100, 114, 97, 0, 0, 0, 6, 0, 0, 0,
    0, 65, 160, 0, 0, 65, 240, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 63, 128, 0, 0, 0, 0, 0, 0, 0, 0,
  ];
  function eh(e) {
    var t, n, i;
    ((t = e.children) === null || t === void 0 || t.forEach(eh),
      kl(e.imageData, 'imageData'),
      'mask' in e &&
        kl((n = e.mask) === null || n === void 0 ? void 0 : n.imageData, 'mask imageData'),
      'realMask' in e &&
        kl((i = e.realMask) === null || i === void 0 ? void 0 : i.imageData, 'realMask imageData'));
  }
  function Lw(e, t, n = {}) {
    var i, r, o, s;
    if (!(+t.width > 0 && +t.height > 0)) throw new Error('Invalid document size');
    if ((t.width > 3e4 || t.height > 3e4) && !n.psb)
      throw new Error('Document size is too large (max is 30000x30000, use PSB format instead)');
    let a = (i = t.colorMode) !== null && i !== void 0 ? i : 3,
      c = (r = t.bitsPerChannel) !== null && r !== void 0 ? r : a === 0 ? 1 : 8,
      l = Dw[a];
    if (!l)
      throw new Error(
        `${(o = Sl[a]) !== null && o !== void 0 ? o : a} color mode is not supported for writing`
      );
    if (l.indexOf(c) === -1)
      throw new Error(`bitsPerChannel ${c} is not supported for writing in ${Sl[a]} color mode`);
    let f = a !== 0 && a !== 2;
    if (!f && !((s = t.children) === null || s === void 0) && s.length)
      throw new Error(`Layers are not supported in ${Sl[a]} color mode`);
    if (a === 2 && !t.palette) throw new Error('Missing color palette for Indexed color mode');
    (n.log && (e.log = n.log), n.logMissingFeatures && (e.logMissingFeatures = !0));
    let d = [];
    (rh(d, t.children), !d.length && f && d.push({}), eh(t));
    let u = Object.assign({}, t.imageResources),
      h = Object.assign(Object.assign({}, n), {
        layerIds: new Set(),
        layerToId: new Map(),
        colorMode: a,
        bitsPerChannel: c,
      }),
      p = c === 16 || c === 32;
    h.generateThumbnail && (u.thumbnail = Gw(t));
    let g = t.imageData;
    if (
      (!g &&
        t.canvas &&
        (g = t.canvas.getContext('2d').getImageData(0, 0, t.canvas.width, t.canvas.height)),
      !g && t.rawCompositeData && (g = (0, Po.getCompositeImageData)(t)),
      g && (t.width !== g.width || t.height !== g.height))
    )
      throw new Error('Document canvas must have the same size as document');
    let m = !!g && f && (0, ge.hasAlpha)(g);
    if (
      ((e.tempBuffer = new Uint8Array(Cl(t.children, !!n.psb))),
      cn(e, '8BPS'),
      le(e, n.psb ? 2 : 1),
      yi(e, 6),
      le(e, Q0(a) + (m ? 1 : 0)),
      Se(e, t.height),
      Se(e, t.width),
      le(e, c),
      le(e, a),
      st(e, 1, () => {
        var _, v, w, b, O, A;
        if (a === 2) {
          let k = t.palette;
          for (let M = 0; M < 256; M++)
            Ie(
              e,
              (v = (_ = k[M]) === null || _ === void 0 ? void 0 : _.r) !== null && v !== void 0
                ? v
                : 0
            );
          for (let M = 0; M < 256; M++)
            Ie(
              e,
              (b = (w = k[M]) === null || w === void 0 ? void 0 : w.g) !== null && b !== void 0
                ? b
                : 0
            );
          for (let M = 0; M < 256; M++)
            Ie(
              e,
              (A = (O = k[M]) === null || O === void 0 ? void 0 : O.b) !== null && A !== void 0
                ? A
                : 0
            );
        } else c === 32 && dr(e, new Uint8Array(Ew));
      }),
      (u.layersGroup = d.map(_ => _.linkGroup || 0)),
      (u.layerGroupsEnabledId = d.map(_ => (_.linkGroupEnabled == !1 ? 0 : 1))),
      st(e, 1, () => {
        for (let _ of ww.resourceHandlers) {
          let v = _.has(u),
            w = v === !1 ? 0 : v === !0 ? 1 : v;
          for (let b = 0; b < w; b++) {
            let O = _.keyCount > 1 ? _.key + b : _.key,
              A = _.name ? _.name(u, b) : '';
            (cn(e, '8BIM'), le(e, O), Uo(e, A, 2), st(e, 2, () => _.write(e, u, b, t)));
          }
        }
      }),
      st(
        e,
        2,
        () => {
          (p || !f ? st(e, 4, () => {}, !0, h.psb) : zw(e, d, t, m, h),
            Nw(e, t.globalLayerMaskInfo),
            p &&
              (m && H0(e, c === 16 ? 'Mt16' : 'Mt32', !!h.psb, () => {}),
              H0(e, c === 16 ? 'Lr16' : 'Lr32', !!h.psb, () => {
                nh(e, d, t, m, h);
              })),
            ih(e, t, t, h));
        },
        void 0,
        !!h.psb
      ),
      (e.tempBuffer = void 0),
      a === 3 && c === 8 && (!g || Ro(g)))
    ) {
      le(e, 1);
      let _ = m ? [0, 1, 2, 3] : [0, 1, 2],
        v = Rw(g, t.width, t.height, m),
        w = _.length * To(v.width, v.height, !!n.psb);
      Fl(e, e.offset + w);
      let b = new Uint8Array(e.buffer, e.offset, w);
      e.offset += (0, ge.writeDataRLE)(b, v, _, !!n.psb).length;
    } else Pw(e, t, g, a, c, m, !!n.psb);
  }
  function H0(e, t, n, i) {
    (cn(e, n ? '8B64' : '8BIM'), cn(e, t), st(e, 4, i, !1, n));
  }
  function Ro(e) {
    return e.data.BYTES_PER_ELEMENT === 1;
  }
  function Al(e, t, n, i) {
    let { data: r, width: o, height: s } = e,
      a = o * s,
      c = r instanceof Float32Array,
      l = c ? 1 : r instanceof Uint16Array ? 65535 : 255,
      f = n === 32,
      d = f ? 1 : n === 16 ? 65535 : 255,
      u = Q0(t),
      h = () => (f ? new Float32Array(a) : n === 16 ? new Uint16Array(a) : new Uint8Array(a)),
      p = [];
    for (let A = 0; A < u; A++) p.push(h());
    let g = h(),
      m = A => (c ? Math.pow((0, ge.clamp)(A, 0, 1), 1 / 2.2) : A / l),
      _ = A => (f ? Math.pow(A, 2.2) : Math.round((0, ge.clamp)(A, 0, 1) * d)),
      v = c === f && l === d,
      w = A => (v ? (f ? A : Math.round(A)) : _(m(A))),
      b = A => (v ? A : f ? A / l : Math.round((0, ge.clamp)(A / l, 0, 1) * d)),
      O = [0, 0, 0, 0];
    for (let A = 0, k = 0; A < a; A++, k += 4) {
      let M = r[k + 3],
        C = b(M);
      g[A] = C;
      let E = i && M !== l && M > 0 ? (0, ge.clamp)(M / l, 0, 1) : 1;
      if (t === 4) {
        (0, ge.rgbToCmykValues)(m(r[k]), m(r[k + 1]), m(r[k + 2]), O);
        for (let P = 0; P < 4; P++) p[P][A] = Math.round((1 - (0, ge.clamp)(O[P] * E, 0, 1)) * d);
      } else
        for (let P = 0; P < u; P++) {
          let z;
          if (t === 3) z = w(r[k + P]);
          else {
            let j = r[k],
              G = r[k + 1],
              $ = r[k + 2];
            z = w(j === G && G === $ ? j : 0.299 * j + 0.587 * G + 0.114 * $);
          }
          (E !== 1 && (z = f ? z * E + 1 - E : Math.round(z * E + d * (1 - E))), (p[P][A] = z));
        }
    }
    return { colors: p, alpha: g };
  }
  function th(e, t, n, i) {
    return e instanceof Uint8Array
      ? i.compress
        ? { data: (0, yw.deflate)(e), compression: 2 }
        : { data: (0, ge.writeDataRLEBytes)(e, t, n, !!i.psb), compression: 1 }
      : { data: (0, ge.writeDataZipWithPrediction)(e, t, n), compression: 3 };
  }
  function Pw(e, t, n, i, r, o, s) {
    var a;
    let { width: c, height: l } = t,
      f = n ?? { data: new Uint8Array(c * l * 4), width: c, height: l },
      d = [];
    if (i === 0 || i === 2) {
      let u =
          i === 0
            ? Uw(f)
            : Tw(
                f,
                t.palette,
                (a = t.imageResources) === null || a === void 0 ? void 0 : a.transparencyIndex
              ),
        h = i === 0 ? Math.ceil(c / 8) : c;
      i === 0 ? (le(e, 0), d.push(u)) : (le(e, 1), d.push((0, ge.writeDataRLEBytes)(u, h, l, s)));
    } else {
      let { colors: u, alpha: h } = Al(f, i, r, o),
        p = o ? [...u, h] : u;
      if (r === 8) {
        let g = p.map(_ => (0, ge.writeDataRLEBytes)(_, c, l, s)),
          m = l * (s ? 4 : 2);
        le(e, 1);
        for (let _ of g) d.push(_.subarray(0, m));
        for (let _ of g) d.push(_.subarray(m));
      } else {
        le(e, 0);
        for (let g of p) d.push((0, ge.planarToBytes)(g));
      }
    }
    for (let u of d) dr(e, u);
  }
  function Uw({ data: e, width: t, height: n }) {
    let i = Math.ceil(t / 8),
      r = new Uint8Array(i * n),
      o = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255;
    for (let s = 0, a = 0; s < n; s++)
      for (let c = 0; c < t; c++, a += 4) {
        let l = e[a + 3] / o;
        ((0.299 * e[a] + 0.587 * e[a + 1] + 0.114 * e[a + 2]) / o) * l + (1 - l) < 0.5 &&
          (r[s * i + (c >> 3)] |= 128 >> (c & 7));
      }
    return r;
  }
  function Tw({ data: e, width: t, height: n }, i, r) {
    let o = t * n,
      s = new Uint8Array(o),
      a = e instanceof Uint16Array ? 8 : 0,
      c = new Map();
    for (let l = 0; l < i.length && l < 256; l++) {
      let f = (i[l].r << 16) | (i[l].g << 8) | i[l].b;
      l !== r && !c.has(f) && c.set(f, l);
    }
    for (let l = 0, f = 0; l < o; l++, f += 4) {
      let d = v =>
          e instanceof Float32Array
            ? Math.round(Math.pow((0, ge.clamp)(v, 0, 1), 0.45454545454545453) * 255)
            : v >>> a,
        u = e instanceof Float32Array ? e[f + 3] * 255 : e[f + 3] >>> a;
      if (r !== void 0 && r >= 0 && u < 128) {
        s[l] = r;
        continue;
      }
      let h = d(e[f]),
        p = d(e[f + 1]),
        g = d(e[f + 2]),
        m = (h << 16) | (p << 8) | g,
        _ = c.get(m);
      if (_ === void 0) {
        let v = 1 / 0;
        _ = 0;
        for (let w = 0; w < i.length && w < 256; w++) {
          if (w === r) continue;
          let b = i[w].r - h,
            O = i[w].g - p,
            A = i[w].b - g,
            k = b * b + O * O + A * A;
          k < v && ((v = k), (_ = w));
        }
        c.set(m, _);
      }
      s[l] = _;
    }
    return s;
  }
  function Rw(e, t, n, i) {
    if (!e) return { data: new Uint8Array(t * n * 4), width: t, height: n };
    let r = t * n * 4,
      o = e.data,
      s;
    if (i)
      for (let a = 0; a < r; a += 4) {
        let c = o[a + 3];
        if (c != 0 && c != 255) {
          s || (s = new Uint8Array(o.buffer, o.byteOffset, r).slice());
          let l = c / 255,
            f = 255 * (1 - l);
          ((s[a + 0] = o[a + 0] * l + f),
            (s[a + 1] = o[a + 1] * l + f),
            (s[a + 2] = o[a + 2] * l + f));
        }
      }
    return s ? { data: s, width: t, height: n } : e;
  }
  function zw(e, t, n, i, r) {
    st(e, 4, () => nh(e, t, n, i, r), !0, r.psb);
  }
  function nh(e, t, n, i, r) {
    var o;
    Sn(e, i ? -t.length : t.length);
    let s = t.map((a, c) => $w(e, a, c === 0, r));
    for (let a of s) {
      let { layer: c, top: l, left: f, bottom: d, right: u, channels: h } = a;
      (He(e, l), He(e, f), He(e, d), He(e, u), le(e, h.length));
      for (let g of h) (Sn(e, g.id), r.psb ? J0(e, g.length) : Se(e, g.length));
      (cn(e, '8BIM'),
        cn(e, ge.fromBlendMode[c.blendMode] || 'norm'),
        Ie(
          e,
          Math.round((0, ge.clamp)((o = c.opacity) !== null && o !== void 0 ? o : 1, 0, 1) * 255)
        ),
        Ie(e, c.clipping ? 1 : 0));
      let p = 8;
      (c.transparencyProtected && (p |= 1),
        c.hidden && (p |= 2),
        (c.vectorMask || (c.sectionDivider && c.sectionDivider.type !== 0) || c.adjustment) &&
          (p |= 16),
        c.effectsOpen && (p |= 32),
        Ie(e, p),
        Ie(e, 0),
        st(e, 1, () => {
          (Bw(e, c, a), jw(e, c), Uo(e, (c.name || '').substring(0, 255), 4), ih(e, c, n, r));
        }));
    }
    for (let a of s) for (let c of a.channels) (le(e, c.compression), c.data && dr(e, c.data));
  }
  function Ol(e) {
    return e.mask ? { mask: e.mask, realMask: e.realMask } : { mask: e.realMask, realMask: void 0 };
  }
  function Bw(e, t, n) {
    let { mask: i, realMask: r } = Ol(t);
    st(
      e,
      4,
      () => {
        if (!i && !r) return;
        let o = 0,
          s = 0,
          a = 0;
        i &&
          (i.userMaskDensity !== void 0 && (o |= 1),
          i.userMaskFeather !== void 0 && (o |= 2),
          i.vectorMaskDensity !== void 0 && (o |= 4),
          i.vectorMaskFeather !== void 0 && (o |= 8),
          i.disabled && (s |= 2),
          i.positionRelativeToLayer && (s |= 1),
          i.fromVectorData && (s |= 8),
          o && (s |= 16));
        let c = n.mask || {};
        if (
          (He(e, c.top || 0),
          He(e, c.left || 0),
          He(e, c.bottom || 0),
          He(e, c.right || 0),
          Ie(e, (i && i.defaultColor) || 0),
          Ie(e, s),
          r)
        ) {
          (r.disabled && (a |= 2),
            r.positionRelativeToLayer && (a |= 1),
            r.fromVectorData && (a |= 8));
          let l = n.realMask || {};
          (Ie(e, a),
            Ie(e, r.defaultColor || 0),
            He(e, l.top || 0),
            He(e, l.left || 0),
            He(e, l.bottom || 0),
            He(e, l.right || 0));
        }
        o &&
          i &&
          (Ie(e, o),
          i.userMaskDensity !== void 0 && Ie(e, Math.round(i.userMaskDensity * 255)),
          i.userMaskFeather !== void 0 && Ml(e, i.userMaskFeather),
          i.vectorMaskDensity !== void 0 && Ie(e, Math.round(i.vectorMaskDensity * 255)),
          i.vectorMaskFeather !== void 0 && Ml(e, i.vectorMaskFeather));
      },
      !0
    );
  }
  function Lo(e, t) {
    (Ie(e, t[0]), Ie(e, t[1]), Ie(e, t[2]), Ie(e, t[3]));
  }
  function jw(e, t) {
    st(e, 1, () => {
      let n = t.blendingRanges;
      if (n) {
        (Lo(e, n.compositeGrayBlendSource), Lo(e, n.compositeGraphBlendDestinationRange));
        for (let i of n.ranges) (Lo(e, i.sourceRange), Lo(e, i.destRange));
      }
    });
  }
  function Nw(e, t) {
    st(e, 1, () => {
      t &&
        (le(e, t.overlayColorSpace),
        le(e, t.colorSpace1),
        le(e, t.colorSpace2),
        le(e, t.colorSpace3),
        le(e, t.colorSpace4),
        le(e, Math.round((0, ge.clamp)(t.opacity, 0, 1) * 100)),
        Ie(e, t.kind),
        yi(e, 3));
    });
  }
  function ih(e, t, n, i) {
    for (let r of $0.infoHandlers) {
      let o = r.key;
      if (
        !(o === 'Txt2' && i.invalidateTextLayers) &&
        (o === 'vmsk' && $0.infoHandlersMap.vscg.has(t) && (o = 'vsms'), r.has(t))
      ) {
        let s = i.psb && ge.largeAdditionalInfoKeys.indexOf(o) !== -1,
          a = o !== 'Txt2' && o !== 'cinf' && o !== 'extn' && o !== 'CAI ' && o !== 'OCIO',
          c =
            o === 'levl' ||
            o === 'Txt2' ||
            o === 'luni' ||
            o === 'vmsk' ||
            o === 'artb' ||
            o === 'artd' ||
            o === 'vogk' ||
            o === 'SoLd' ||
            o === 'SoLE' ||
            o === 'lnk2' ||
            o === 'vscg' ||
            o === 'vsms' ||
            o === 'GdFl' ||
            o === 'lmfx' ||
            o === 'lrFX' ||
            o === 'cinf' ||
            o === 'PlLd' ||
            o === 'Anno' ||
            o === 'CAI ' ||
            o === 'OCIO' ||
            o === 'GenI' ||
            o === 'FEid' ||
            o === 'curv' ||
            o === 'CgEd' ||
            o === 'vibA' ||
            o === 'blwh' ||
            o === 'grdm';
        (cn(e, s ? '8B64' : '8BIM'),
          cn(e, o),
          st(
            e,
            c ? 4 : 2,
            () => {
              r.write(e, t, n, i);
            },
            a,
            s
          ));
      }
    }
  }
  function rh(e, t) {
    if (t)
      for (let n of t) {
        if (n.children && n.canvas)
          throw new Error("Invalid layer, cannot have both 'canvas' and 'children' properties");
        if (n.children && n.imageData)
          throw new Error("Invalid layer, cannot have both 'imageData' and 'children' properties");
        n.children
          ? (e.push({ name: '</Layer group>', sectionDivider: { type: 3 } }),
            rh(e, n.children),
            e.push(
              Object.assign(Object.assign({}, n), {
                blendMode: n.blendMode === 'pass through' ? 'normal' : n.blendMode,
                sectionDivider: {
                  type: n.opened === !1 ? 2 : 1,
                  key: ge.fromBlendMode[n.blendMode] || 'pass',
                  subType: 0,
                },
              })
            ))
          : e.push(Object.assign({}, n));
      }
  }
  function Vw(e, t) {
    let n = Math.max(e.buffer.byteLength * 2, t),
      i = new ArrayBuffer(n),
      r = new Uint8Array(i),
      o = new Uint8Array(e.buffer);
    (r.set(o), (e.buffer = i), (e.view = new DataView(e.buffer)));
  }
  function Fl(e, t) {
    t > e.buffer.byteLength && Vw(e, t);
  }
  function fn(e, t) {
    let n = e.offset;
    return (Fl(e, (e.offset += t)), n);
  }
  function Gw(e) {
    let t = (0, ge.createCanvas)(10, 10),
      n = 1;
    e.width > e.height
      ? ((t.width = 160),
        (t.height = Math.max(1, Math.floor(e.height * (t.width / e.width)))),
        (n = t.width / e.width))
      : ((t.height = 160),
        (t.width = Math.max(1, Math.floor(e.width * (t.height / e.height)))),
        (n = t.height / e.height));
    let i = t.getContext('2d');
    return (
      i.scale(n, n),
      e.imageData
        ? i.drawImage((0, ge.imageDataToCanvas)(e.imageData), 0, 0)
        : e.canvas && i.drawImage(e.canvas, 0, 0),
      t
    );
  }
  function X0(e, t, n, i, r) {
    var o;
    let s = n.top | 0,
      a = n.left | 0,
      c = n.right | 0,
      l = n.bottom | 0,
      { width: f, height: d } = Dl(n),
      u = n.imageData;
    if (
      (!u && n.canvas && f && d && (u = n.canvas.getContext('2d').getImageData(0, 0, f, d)),
      u && (u.width !== f || u.height !== d))
    )
      throw new Error('Invalid imageData dimentions');
    ((c = a + f), (l = s + d));
    let h,
      p,
      g = (o = i.bitsPerChannel) !== null && o !== void 0 ? o : 8;
    if (!u) ((h = new Uint8Array(0)), (p = 1));
    else if (g !== 8 || !Ro(u)) {
      let { colors: m } = Al(u, 3, g, !1);
      ({ data: h, compression: p } = th(m[0], f, d, i));
    } else
      i.compress
        ? ((h = (0, ge.writeDataZipWithoutPrediction)(u, [0])), (p = 2))
        : ((h = (0, ge.writeDataRLE)(e, u, [0], !!i.psb).slice()), (p = 1));
    (t.channels.push({ id: r ? -3 : -2, compression: p, data: h, length: 2 + h.length }),
      (t[r ? 'realMask' : 'mask'] = { top: s, left: a, right: c, bottom: l }));
  }
  function Il(e) {
    return e
      ? { top: e.top || 0, left: e.left || 0, right: e.right || 0, bottom: e.bottom || 0 }
      : void 0;
  }
  function $w(e, t, n, i) {
    var r, o;
    let s = t;
    if (t.rawData) {
      let { colorMode: d, bitsPerChannel: u, large: h } = t.rawData,
        p = i;
      if (
        h === !!i.psb &&
        d === ((r = p.colorMode) !== null && r !== void 0 ? r : 3) &&
        u === ((o = p.bitsPerChannel) !== null && o !== void 0 ? o : 8)
      ) {
        let { mask: m, realMask: _ } = Ol(t);
        return Object.assign(
          Object.assign(
            {
              layer: t,
              channels: t.rawData.channels.map(v => {
                var w, b;
                return Object.assign(Object.assign({}, v), {
                  length:
                    2 +
                    ((b = (w = v.data) === null || w === void 0 ? void 0 : w.byteLength) !== null &&
                    b !== void 0
                      ? b
                      : 0),
                });
              }),
            },
            Il(t)
          ),
          { mask: Il(m), realMask: Il(_) }
        );
      }
      s = Object.assign(Object.assign({}, t), {
        rawData: void 0,
        canvas: void 0,
        imageData: (0, Po.getLayerImageData)(t),
        mask:
          t.mask &&
          Object.assign(Object.assign({}, t.mask), {
            canvas: void 0,
            imageData: (0, Po.getLayerMaskImageData)(t),
          }),
        realMask:
          t.realMask &&
          Object.assign(Object.assign({}, t.realMask), {
            canvas: void 0,
            imageData: (0, Po.getLayerRealMaskImageData)(t),
          }),
      });
      let g = Cl([Object.assign(Object.assign({}, s), { children: void 0 })], !!i.psb);
      e.tempBuffer.byteLength < g && (e.tempBuffer = new Uint8Array(g));
    }
    let a = e.tempBuffer,
      { mask: c, realMask: l } = Ol(s),
      f = Xw(a, s, n, i);
    return (c && X0(a, f, c, i, !1), l && X0(a, f, l, i, !0), (f.layer = t), f);
  }
  function Dl({ canvas: e, imageData: t }) {
    var n, i, r, o;
    let s =
        (i = (n = t?.width) !== null && n !== void 0 ? n : e?.width) !== null && i !== void 0
          ? i
          : 0,
      a =
        (o = (r = t?.height) !== null && r !== void 0 ? r : e?.height) !== null && o !== void 0
          ? o
          : 0;
    return { width: s, height: a };
  }
  function Hw(e, t, n, i, r) {
    let o = Ro(e)
        ? (0, ge.createImageData)(i, r)
        : { width: i, height: r, data: new e.data.constructor(i * r * 4) },
      s = e.data,
      a = o.data;
    for (let c = 0; c < r; c++)
      for (let l = 0; l < i; l++) {
        let f = (l + t + (c + n) * e.width) * 4,
          d = (l + c * i) * 4;
        ((a[d] = s[f]), (a[d + 1] = s[f + 1]), (a[d + 2] = s[f + 2]), (a[d + 3] = s[f + 3]));
      }
    return o;
  }
  function Xw(e, t, n, i) {
    var r, o;
    let s = t.top | 0,
      a = t.left | 0,
      c = t.right | 0,
      l = t.bottom | 0,
      f = [
        { id: -1, compression: 0, data: void 0, length: 2 },
        { id: 0, compression: 0, data: void 0, length: 2 },
        { id: 1, compression: 0, data: void 0, length: 2 },
        { id: 2, compression: 0, data: void 0, length: 2 },
      ],
      { width: d, height: u } = Dl(t);
    if (!(t.canvas || t.imageData) || !d || !u)
      return (
        (t.right === void 0 || c > a) && (c = a),
        (t.bottom === void 0 || l > s) && (l = s),
        { layer: t, top: s, left: a, right: c, bottom: l, channels: f }
      );
    ((c = a + d), (l = s + u));
    let h = t.imageData || t.canvas.getContext('2d').getImageData(0, 0, d, u);
    if (i.trimImageData) {
      let _ = Ww(h);
      if (_.left !== 0 || _.top !== 0 || _.right !== h.width || _.bottom !== h.height) {
        if (
          ((a += _.left),
          (s += _.top),
          (c -= h.width - _.right),
          (l -= h.height - _.bottom),
          (d = c - a),
          (u = l - s),
          !d || !u)
        )
          return { layer: t, top: s, left: a, right: c, bottom: l, channels: f };
        h = Hw(h, _.left, _.top, d, u);
      }
    }
    let p = [0, 1, 2];
    (!n || i.noBackground || t.mask || (0, ge.hasAlpha)(h)) && p.unshift(-1);
    let g = (r = i.colorMode) !== null && r !== void 0 ? r : 3,
      m = (o = i.bitsPerChannel) !== null && o !== void 0 ? o : 8;
    if (g !== 3 || m !== 8 || !Ro(h)) {
      let { colors: _, alpha: v } = Al(h, g, m, !1),
        w = p[0] === -1 ? [-1] : [];
      for (let b = 0; b < _.length; b++) w.push(b);
      return (
        (f = w.map(b => {
          let { data: O, compression: A } = th(b === -1 ? v : _[b], d, u, i);
          return { id: b, compression: A, data: O, length: 2 + O.length };
        })),
        { layer: t, top: s, left: a, right: c, bottom: l, channels: f }
      );
    }
    return (
      (f = p.map(_ => {
        let v = (0, ge.offsetForChannel)(_, !1),
          w,
          b;
        return (
          i.compress
            ? ((w = (0, ge.writeDataZipWithoutPrediction)(h, [v])), (b = 2))
            : ((w = (0, ge.writeDataRLE)(e, h, [v], !!i.psb).slice()), (b = 1)),
          { id: _, compression: b, data: w, length: 2 + w.length }
        );
      })),
      { layer: t, top: s, left: a, right: c, bottom: l, channels: f }
    );
  }
  function W0({ data: e, width: t }, n, i, r) {
    let o = ((n * t + i) * 4 + 3) | 0,
      s = (o + (r - i) * 4) | 0;
    for (let a = o; a < s; a = (a + 4) | 0) if (e[a] !== 0) return !1;
    return !0;
  }
  function Z0({ data: e, width: t }, n, i, r) {
    let o = (t * 4) | 0,
      s = (i * o + n * 4 + 3) | 0;
    for (let a = i, c = s; a < r; a++, c = (c + o) | 0) if (e[c] !== 0) return !1;
    return !0;
  }
  function Ww(e) {
    let t = 0,
      n = 0,
      i = e.width,
      r = e.height;
    for (; t < r && W0(e, t, n, i);) t++;
    for (; r > t && W0(e, r - 1, n, i);) r--;
    for (; n < i && Z0(e, n, t, r);) n++;
    for (; i > n && Z0(e, i - 1, t, r);) i--;
    return { top: t, left: n, right: i, bottom: r };
  }
  function Zw(e, t) {
    t
      ? 'r' in t
        ? (le(e, 0),
          le(e, Math.round(t.r * 257)),
          le(e, Math.round(t.g * 257)),
          le(e, Math.round(t.b * 257)),
          le(e, 0))
        : 'fr' in t
          ? (le(e, 0),
            le(e, Math.round(t.fr * 255 * 257)),
            le(e, Math.round(t.fg * 255 * 257)),
            le(e, Math.round(t.fb * 255 * 257)),
            le(e, 0))
          : 'l' in t
            ? (le(e, 7),
              Sn(e, Math.round(t.l * 1e4)),
              Sn(e, Math.round((0, ge.denormalizeLabAB)(t.a, 100))),
              Sn(e, Math.round((0, ge.denormalizeLabAB)(t.b, 100))),
              le(e, 0))
            : 'h' in t
              ? (le(e, 1),
                le(e, Math.round(t.h * 65535)),
                le(e, Math.round(t.s * 65535)),
                le(e, Math.round(t.b * 65535)),
                le(e, 0))
              : 'c' in t
                ? (le(e, 2),
                  le(e, 65535 - Math.round((0, ge.clamp)(t.c, 0, 255) * 257)),
                  le(e, 65535 - Math.round((0, ge.clamp)(t.m, 0, 255) * 257)),
                  le(e, 65535 - Math.round((0, ge.clamp)(t.y, 0, 255) * 257)),
                  le(e, 65535 - Math.round((0, ge.clamp)(t.k, 0, 255) * 257)))
                : (le(e, 8), le(e, Math.round((t.k * 1e4) / 255)), yi(e, 6))
      : (le(e, 0), yi(e, 8));
  }
  function Kw(e, t) {
    let n = t.bounds.w,
      i = t.bounds.h,
      r = { width: n, height: i, data: t.data };
    Se(e, 0);
    let o = e.offset;
    (Se(e, 1),
      Se(e, 3),
      Sn(e, t.x),
      Sn(e, t.y),
      Y0(e, t.name + '\0'),
      Uo(e, t.id, 1),
      Se(e, 3),
      Se(e, 0));
    let s = e.offset,
      a = t.bounds.y,
      c = t.bounds.x,
      l = a + i,
      f = c + n;
    (Se(e, a), Se(e, c), Se(e, l), Se(e, f), Se(e, 24));
    let d = new Uint8Array(To(n, i, !1));
    for (let p = 0; p < 26; p++) {
      let g = p < 3 ? p : p === 25 ? 3 : -1;
      if (g < 0) {
        Se(e, 0);
        continue;
      }
      let m = (0, ge.writeDataRLE)(d, r, [g], !1);
      (Se(e, 1),
        Se(e, m.length + 4 + 16 + 2 + 1),
        Se(e, 8),
        Se(e, a),
        Se(e, c),
        Se(e, l),
        Se(e, f),
        le(e, 8),
        Ie(e, 1),
        dr(e, m));
    }
    let u = e.offset - s,
      h = e.offset - o;
    for (; h % 4;) (yi(e, 1), h++);
    (e.view.setUint32(s - 4, u, !1), e.view.setUint32(o - 4, h, !1));
  }
});
var uh = be(El => {
  'use strict';
  Object.defineProperty(El, '__esModule', { value: !0 });
  El.readAbr = ev;
  var _e = fo(),
    zo = Tt(),
    me = vt(),
    qw = [
      'off',
      'fade',
      'pen pressure',
      'pen tilt',
      'stylus wheel',
      'initial direction',
      'direction',
      'initial rotation',
      'rotation',
    ],
    oh = [
      'round point',
      'round blunt',
      'round curve',
      'round angle',
      'round fan',
      'flat point',
      'flat blunt',
      'flat curve',
      'flat angle',
      'flat fan',
    ],
    Yw = [
      'erodible point',
      'erodible flat',
      'erodible round',
      'erodible square',
      'erodible triangle',
      'custom',
    ],
    sh = 1e4,
    Jw = new Map([
      ['_', 'brush'],
      ['MixB', 'mixer brush'],
      ['SmTl', 'smudge brush'],
    ]);
  function Gt(e, t) {
    return e === void 0 ? t : (0, _e.parsePercent)(e);
  }
  function je(e) {
    var t, n;
    return {
      control: (t = (0, zo.arrayItem)(qw, e?.bVTy)) !== null && t !== void 0 ? t : 'off',
      steps: (n = e?.fStp) !== null && n !== void 0 ? n : 25,
      jitter: Gt(e?.jitter, 0),
      minimum: Gt(e?.['Mnm '], 0),
    };
  }
  function ah(e) {
    var t;
    switch (e._classID) {
      case 'computedBrush':
        return {
          type: 'computed',
          size: (0, _e.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, _e.parseAngle)(e.Angl),
          roundness: (0, _e.parsePercent)(e.Rndn),
          spacingOn: e.Intr,
          spacing: (0, _e.parsePercent)(e.Spcn),
          flipX: e.flipX,
          flipY: e.flipY,
          hardness: (0, _e.parsePercent)(e.Hrdn),
        };
      case 'sampledBrush':
        return {
          type: 'sampled',
          size: (0, _e.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, _e.parseAngle)(e.Angl),
          roundness: (0, _e.parsePercent)(e.Rndn),
          spacingOn: !!e.Intr,
          spacing: (0, _e.parsePercent)(e.Spcn),
          flipX: !!e.flipX,
          flipY: !!e.flipY,
          name: (t = e['Nm  ']) !== null && t !== void 0 ? t : '',
          sampledData: e.sampledData,
        };
      case 'dBrush':
        return {
          type: 'dynamic',
          shape: (0, zo.arrayItem)(oh, e['Shp ']),
          angle: (0, _e.parseAngle)(e.Angl),
          size: (0, _e.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          density: (0, _e.parsePercent)(e.Dnst),
          length: (0, _e.parsePercent)(e.Lngt),
          clumping: (0, _e.parsePercent)(e.clumping),
          thickness: (0, _e.parsePercent)(e.thickness),
          stiffness: (0, _e.parsePercent)(e.stiffness),
          physics: e.physics,
          spacing: (0, _e.parsePercent)(e.Spcn),
          spacingOn: e.Intr,
          flipX: e.flipX,
          flipY: e.flipY,
        };
      case 'dTips':
        return Object.assign(
          Object.assign(
            {
              type: 'tips',
              angle: (0, _e.parseAngle)(e.Angl),
              size: (0, _e.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
              shape: (0, zo.arrayItem)(oh, e['Shp ']),
              physics: e.physics,
              spacing: (0, _e.parsePercent)(e.Spcn),
              spacingOn: e.Intr,
              flipX: e.flipX,
              flipY: e.flipY,
              tipsType: (0, zo.arrayItem)(Yw, e.dtipsType),
              tipsLengthRatio: (0, _e.parsePercent)(e.dtipsLengthRatio),
              tipsHardness: (0, _e.parsePercent)(e.dtipsHardness),
            },
            e.dtipsGridSize && e.dtipsErodibleTipHeightMap
              ? {
                  tipsGridSize: e.dtipsGridSize,
                  tipsErodibleTipHeightMap: Qw(e.dtipsErodibleTipHeightMap),
                }
              : {}
          ),
          {
            tipsAirbrushCutoffAngle: e.dtipsAirbrushCutoffAngle,
            tipsAirbrushGranularity: (0, _e.parsePercent)(e.dtipsAirbrushGranularity),
            tipsAirbrushStreakiness: (0, _e.parsePercent)(e.dtipsAirbrushStreakiness),
            tipsAirbrushSplatSize: (0, _e.parsePercent)(e.dtipsAirbrushSplatSize),
            tipsAirbrushSplatCount: e.dtipsAirbrushSplatCount,
          }
        );
      default:
        throw new Error(`Unknown brush classId: ${e._classID}`);
    }
  }
  function Qw(e) {
    let t = [];
    for (let n = 0; n < e.byteLength; n++) t.push(e[n]);
    return t;
  }
  function lh(e, t) {
    let n = (0, me.createReader)(e.view.buffer, e.view.byteOffset + e.offset, t - e.offset);
    n.totalMemoryLimit = e.totalMemoryLimit;
    try {
      return (0, _e.readVersionAndDescriptor)(n, !0);
    } finally {
      e.totalMemoryLimit = n.totalMemoryLimit;
    }
  }
  function ev(e, t = {}) {
    let n = (0, me.createReader)(e.buffer, e.byteOffset, e.byteLength);
    ((n.logMissingFeatures = t.logMissingFeatures),
      (n.throwForMissingFeatures = t.throwForMissingFeatures),
      (n.totalMemoryLimit = 'totalMemoryLimit' in t ? t.totalMemoryLimit : 2 * 1024 * 1024 * 1024));
    let i = (f, d) => {
      if (t.throwForMissingFeatures) throw f;
      t.logMissingFeatures && n.log(`Skipped ${d}: ${f.message}`);
    };
    if (n.view.byteLength < 4) throw new Error('Invalid ABR file');
    let r = (0, me.readInt16)(n),
      o = [],
      s = [],
      a = [],
      c = [],
      l;
    if (r === 1 || r === 2) nv(n, r, o, s, i);
    else if (r === 6 || r === 7 || r === 9 || r === 10) {
      let f = (0, me.readInt16)(n);
      if (f !== 1 && f !== 2) throw new Error('Unsupported ABR minor version');
      for (; n.offset + 12 <= n.view.byteLength;) {
        (0, me.checkSignature)(n, '8BIM');
        let d = (0, me.readSignature)(n),
          u = (0, me.readUint32)(n),
          h = Math.min(n.offset + u, n.view.byteLength);
        try {
          switch (d) {
            case 'samp': {
              for (; n.offset + 4 <= h;) {
                let p = (0, me.readUint32)(n);
                for (; p & 3;) p++;
                let g = Math.min(n.offset + p, h);
                try {
                  let m = tv(n, g, f);
                  o.push(m);
                } catch (m) {
                  i(m, 'brush sample');
                }
                n.offset = g;
              }
              break;
            }
            case 'desc': {
              let p = lh(n, h);
              for (let [g, m] of (p.Brsh || []).entries())
                try {
                  let _ = iv(m);
                  (s.push(_), (c[g] = _));
                } catch (_) {
                  i(_, `brush "${m['Nm  ']}"`);
                }
              break;
            }
            case 'patt': {
              for (; n.offset + 4 <= h;) {
                let p = (0, me.readPatternSafe)(n);
                p && a.push(p);
              }
              break;
            }
            case 'phry': {
              l = lh(n, h).hierarchy;
              break;
            }
            default:
              t.logMissingFeatures && n.log(`Unhandled brush section: ${d}`);
              break;
          }
        } catch (p) {
          i(p, `brush section ${d}`);
        }
        for (n.offset = h; n.offset % 4;) n.offset++;
      }
    } else throw new Error(`Unsupported ABR version (${r})`);
    if (l) {
      let f = [],
        d = 0;
      for (let u of l)
        if (u._classID === 'Grup') f.push(u['Nm  ']);
        else if (u._classID === 'groupEnd') f.pop();
        else if (u._classID === 'preset') {
          let h = c[d];
          (h && f.length && (h.group = f.slice()), d++);
        }
    }
    return { samples: o, patterns: a, brushes: s };
  }
  function tv(e, t, n) {
    let i = (0, me.readPascalString)(e, 1);
    return ((0, me.skipBytes)(e, n === 1 ? 10 : 264), fh(e, t, i));
  }
  function fh(e, t, n) {
    let i = (0, me.readInt32)(e),
      r = (0, me.readInt32)(e),
      o = (0, me.readInt32)(e) - i,
      s = (0, me.readInt32)(e) - r;
    if (s <= 0 || o <= 0) throw new Error('Invalid bounds');
    if (s > sh || o > sh) throw new Error(`Brush sample too large (${s}x${o})`);
    let a = (0, me.readInt16)(e),
      c = (0, me.readUint8)(e);
    if (a !== 8 && a !== 16) throw new Error('Invalid depth');
    if (c !== 0 && c !== 1) throw new Error('Invalid compression');
    let l = s * (a === 16 ? 2 : 1);
    if ((c === 0 ? o * l : o * (2 + Math.ceil(l / 128) * 2)) > t - e.offset)
      throw new Error('Brush sample data out of bounds');
    (0, me.consumeMemory)(e, s * o * (a === 16 ? 3 : 1));
    let d = new Uint8Array(s * o);
    if (a === 8)
      if (c === 0) d.set((0, me.readBytes)(e, d.byteLength));
      else if (c === 1)
        (0, me.readDataRLE)(e, { width: s, height: o, data: d }, s, o, a, 1, [0], !1);
      else throw new Error('Invalid compression');
    else if (a === 16) {
      let u = new Uint16Array(s * o);
      if (c === 0) for (let g = 0; g < u.length; g++) u[g] = (0, me.readUint16)(e);
      else if (c === 1)
        (0, me.readDataRLE)(e, { width: s, height: o, data: u }, s, o, a, 1, [0], !1);
      else throw new Error('Invalid compression');
      let h = 0;
      for (let g = 0; g < u.length; g++) h = Math.max(h, u[g]);
      let p = h > 32768 ? 255 / 65535 : 255 / 32768;
      for (let g = 0; g < d.byteLength; g++) d[g] = Math.round(u[g] * p);
    } else throw new Error('Invalid depth');
    return { id: n, bounds: { x: r, y: i, w: s, h: o }, alpha: d };
  }
  function nv(e, t, n, i, r) {
    let o = (0, me.readUint16)(e);
    for (let s = 0; s < o; s++) {
      let a = (0, me.readUint16)(e),
        c = (0, me.readUint32)(e),
        l = e.offset + c;
      if (l > e.view.byteLength) {
        r(new Error('Brush data out of bounds'), `brush ${s + 1}`);
        break;
      }
      try {
        if (a === 1) {
          (0, me.skipBytes)(e, 4);
          let f = (0, me.readUint16)(e),
            d = (0, me.readUint16)(e),
            u = (0, me.readUint16)(e),
            h = (0, me.readInt16)(e),
            p = (0, me.readUint16)(e);
          if (e.offset > l) throw new Error('Brush data out of bounds');
          i.push(
            ch('', {
              type: 'computed',
              size: d,
              angle: h,
              roundness: u / 100,
              spacingOn: f !== 0,
              spacing: f / 100,
              flipX: !1,
              flipY: !1,
              hardness: p / 100,
            })
          );
        } else if (a === 2) {
          (0, me.skipBytes)(e, 4);
          let f = (0, me.readUint16)(e),
            d = t === 2 ? (0, me.readUnicodeString)(e) : '';
          (0, me.skipBytes)(e, 9);
          let u = fh(e, l, `brush-${s + 1}`);
          (n.push(u),
            i.push(
              ch(d, {
                type: 'sampled',
                size: Math.max(u.bounds.w, u.bounds.h),
                angle: 0,
                roundness: 1,
                spacingOn: f !== 0,
                spacing: f / 100,
                flipX: !1,
                flipY: !1,
                name: d,
                sampledData: u.id,
              })
            ));
        } else throw new Error(`Unknown brush type: ${a}`);
      } catch (f) {
        r(f, `brush ${s + 1}`);
      }
      e.offset = l;
    }
  }
  function ch(e, t) {
    return {
      name: e,
      shape: t,
      spacing: 1,
      wetEdges: !1,
      noise: !1,
      buildUp: !1,
      useBrushSize: !0,
    };
  }
  function iv(e) {
    var t, n, i, r, o, s, a, c, l, f, d, u;
    let h = {
      name: (t = e['Nm  ']) !== null && t !== void 0 ? t : '',
      shape: ah(e.Brsh),
      spacing: (0, _e.parsePercent)(e.Spcn),
      wetEdges: !!e.Wtdg,
      noise: !!e.Nose,
      buildUp: !!e['Rpt '],
      useBrushSize: (n = e.useBrushSize) !== null && n !== void 0 ? n : !0,
    };
    (e.interpretation != null && (h.interpretation = e.interpretation),
      e.protectTexture != null && (h.protectTexture = e.protectTexture),
      e.useTipDynamics &&
        (h.shapeDynamics = {
          tiltScale: Gt(e.tiltScale, 2),
          sizeDynamics: je(e.szVr),
          angleDynamics: je(e.angleDynamics),
          roundnessDynamics: je(e.roundnessDynamics),
          flipX: !!e.flipX,
          flipY: !!e.flipY,
          brushProjection: !!e.brushProjection,
          minimumDiameter: Gt(e.minimumDiameter, 0),
          minimumRoundness: Gt(e.minimumRoundness, 0.25),
        }),
      e.useScatter &&
        (h.scatter = {
          count: (i = e['Cnt ']) !== null && i !== void 0 ? i : 1,
          bothAxes: !!e.bothAxes,
          countDynamics: je(e.countDynamics),
          scatterDynamics: je(e.scatterDynamics),
        }),
      e.useTexture &&
        e.Txtr &&
        (h.texture = {
          id: e.Txtr.Idnt,
          name: e.Txtr['Nm  '],
          blendMode: _e.BlnM.decode(e.textureBlendMode || 'BlnM.Nrml'),
          depth: (0, _e.parsePercent)(e.textureDepth),
          depthMinimum: Gt(e.minimumDepth, 0),
          depthDynamics: je(e.textureDepthDynamics),
          scale: (0, _e.parsePercent)(e.textureScale),
          invert: !!e.InvT,
          brightness: (r = e.textureBrightness) !== null && r !== void 0 ? r : 0,
          contrast: (o = e.textureContrast) !== null && o !== void 0 ? o : 0,
          textureEachTip: !!e.TxtC,
        }));
    let p = e.dualBrush;
    (p &&
      p.useDualBrush &&
      (h.dualBrush = {
        flip: !!p.Flip,
        shape: ah(p.Brsh),
        blendMode: _e.BlnM.decode(p.BlnM || 'BlnM.Nrml'),
        useScatter: !!p.useScatter,
        spacing: (0, _e.parsePercent)(p.Spcn),
        count: (s = p['Cnt ']) !== null && s !== void 0 ? s : 1,
        bothAxes: !!p.bothAxes,
        countDynamics: je(p.countDynamics),
        scatterDynamics: je(p.scatterDynamics),
      }),
      e.useColorDynamics &&
        (h.colorDynamics = {
          foregroundBackground: je(e.clVr),
          hue: Gt(e['H   '], 0),
          saturation: Gt(e.Strt, 0),
          brightness: Gt(e.Brgh, 0),
          purity: Gt(e.purity, 0),
          perTip: !!e.colorDynamicsPerTip,
        }),
      e.usePaintDynamics &&
        ((h.transfer = { flowDynamics: je(e.prVr), opacityDynamics: je(e.opVr) }),
        e.wtVr && (h.transfer.wetnessDynamics = je(e.wtVr)),
        e.mxVr && (h.transfer.mixDynamics = je(e.mxVr))),
      e.useBrushPose &&
        (h.brushPose = {
          overrideAngle: !!e.overridePoseAngle,
          overrideTiltX: !!e.overridePoseTiltX,
          overrideTiltY: !!e.overridePoseTiltY,
          overridePressure: !!e.overridePosePressure,
          pressure: (0, _e.parsePercent)(e.brushPosePressure),
          tiltX: (a = e.brushPoseTiltX) !== null && a !== void 0 ? a : 0,
          tiltY: (c = e.brushPoseTiltY) !== null && c !== void 0 ? c : 0,
          angle: (l = e.brushPoseAngle) !== null && l !== void 0 ? l : 0,
        }));
    let g = e.toolOptions;
    return (
      g &&
        ((h.toolOptions = {
          type: Jw.get(g._classID) || 'brush',
          brushPreset: !!g.brushPreset,
          flow: (f = g.flow) !== null && f !== void 0 ? f : 100,
          smooth: (d = g.Smoo) !== null && d !== void 0 ? d : 0,
          mode: _e.BlnM.decode(g['Md  '] || 'BlnM.Nrml'),
          opacity: (u = g.Opct) !== null && u !== void 0 ? u : 100,
          smoothing: !!g.smoothing,
          smoothingValue: g.smoothingValue || 0,
          smoothingRadiusMode: !!g.smoothingRadiusMode,
          smoothingCatchup: !!g.smoothingCatchup,
          smoothingCatchupAtEnd: !!g.smoothingCatchupAtEnd,
          smoothingZoomCompensation: !!g.smoothingZoomCompensation,
          pressureSmoothing: !!g.pressureSmoothing,
          usePressureOverridesSize: !!g.usePressureOverridesSize,
          usePressureOverridesOpacity: !!g.usePressureOverridesOpacity,
          useLegacy: !!g.useLegacy,
        }),
        g.prVr && (h.toolOptions.flowDynamics = je(g.prVr)),
        g.opVr && (h.toolOptions.opacityDynamics = je(g.opVr)),
        g.szVr && (h.toolOptions.sizeDynamics = je(g.szVr)),
        'wetness' in g && (h.toolOptions.wetness = g.wetness),
        'dryness' in g && (h.toolOptions.dryness = g.dryness),
        'mix' in g && (h.toolOptions.mix = g.mix),
        'autoFill' in g && (h.toolOptions.autoFill = g.autoFill),
        'autoClean' in g && (h.toolOptions.autoClean = g.autoClean),
        'loadSolidColorOnly' in g && (h.toolOptions.loadSolidColorOnly = g.loadSolidColorOnly),
        'sampleAllLayers' in g && (h.toolOptions.sampleAllLayers = g.sampleAllLayers),
        'SmdF' in g && (h.toolOptions.smudgeFingerPainting = g.SmdF),
        'SmdS' in g && (h.toolOptions.smudgeSampleAllLayers = g.SmdS),
        'Prs ' in g && (h.toolOptions.strength = g['Prs '])),
      h
    );
  }
});
var dh = be(Ll => {
  'use strict';
  Object.defineProperty(Ll, '__esModule', { value: !0 });
  Ll.readCsh = ov;
  var rv = Qi(),
    gt = vt();
  function ov(e, t = {}) {
    let n = (0, gt.createReader)(e.buffer, e.byteOffset, e.byteLength);
    n.totalMemoryLimit = 'totalMemoryLimit' in t ? t.totalMemoryLimit : 2 * 1024 * 1024 * 1024;
    let i = { shapes: [] };
    if (((0, gt.checkSignature)(n, 'cush'), (0, gt.readUint32)(n) !== 2))
      throw new Error('Invalid version');
    let r = (0, gt.readUint32)(n);
    for (let o = 0; o < r; o++) {
      let s = (0, gt.readUnicodeString)(n);
      for (; n.offset % 4;) n.offset++;
      if ((0, gt.readUint32)(n) !== 1) throw new Error('Invalid shape version');
      let a = (0, gt.readUint32)(n),
        c = n.offset + a,
        l = (0, gt.readPascalString)(n, 1),
        f = (0, gt.readUint32)(n),
        d = (0, gt.readUint32)(n),
        u = (0, gt.readUint32)(n),
        p = (0, gt.readUint32)(n) - d,
        g = u - f,
        m = { paths: [] };
      ((0, rv.readVectorMask)(n, m, p, g, c - n.offset),
        i.shapes.push(Object.assign({ name: s, id: l, width: p, height: g }, m)),
        (n.offset = c));
    }
    return i;
  }
});
var hh = be(Pl => {
  'use strict';
  Object.defineProperty(Pl, '__esModule', { value: !0 });
  Pl.readAse = sv;
  var Xe = vt();
  function sv(e, t = {}) {
    let n = (0, Xe.createReader)(e.buffer, e.byteOffset, e.byteLength);
    if (
      ((n.totalMemoryLimit = 'totalMemoryLimit' in t ? t.totalMemoryLimit : 2 * 1024 * 1024 * 1024),
      (0, Xe.readSignature)(n) !== 'ASEF')
    )
      throw new Error('Invalid signature');
    let r = (0, Xe.readUint16)(n);
    if (((0, Xe.readUint16)(n), r !== 1)) throw new Error('Invalid version');
    let o = (0, Xe.readUint32)(n),
      s = { colors: [] },
      a = s;
    for (let c = 0; c < o && n.offset + 6 <= n.view.byteLength; c++) {
      let l = (0, Xe.readUint16)(n),
        f = (0, Xe.readUint32)(n),
        d = Math.min(n.offset + f, n.view.byteLength),
        u = (0, Xe.createReader)(n.view.buffer, n.view.byteOffset + n.offset, d - n.offset);
      u.totalMemoryLimit = n.totalMemoryLimit;
      try {
        switch (l) {
          case 1: {
            let h = av(u);
            if (h) a.colors.push(h);
            else {
              if (t.throwForMissingFeatures) throw new Error('Unsupported color mode');
              t.logMissingFeatures && n.log('Skipped color with unsupported color mode');
            }
            break;
          }
          case 49153: {
            let h = (0, Xe.readUint16)(u),
              p = (0, Xe.readUnicodeStringWithLength)(u, h);
            s.colors.push((a = { name: p, colors: [] }));
            break;
          }
          case 49154:
            a = s;
            break;
          default:
            if (t.throwForMissingFeatures) throw new Error(`Invalid block type: ${l}`);
            t.logMissingFeatures && n.log(`Skipped unknown block type: ${l}`);
        }
      } catch (h) {
        if (t.throwForMissingFeatures) throw h;
        t.logMissingFeatures && n.log(`Skipped invalid block: ${h.message}`);
      }
      ((n.totalMemoryLimit = u.totalMemoryLimit), (n.offset = d));
    }
    return s;
  }
  function av(e) {
    let t = (0, Xe.readUint16)(e),
      n = (0, Xe.readUnicodeStringWithLength)(e, t),
      i = (0, Xe.readSignature)(e),
      r = () => {
        let s = (0, Xe.readFloat32)(e);
        return isFinite(s) ? s : 0;
      },
      o = () => {
        let s = e.offset + 2 <= e.view.byteLength ? (0, Xe.readUint16)(e) : 2;
        return lv[s] || 'normal';
      };
    switch (i) {
      case 'RGB ':
        return { name: n, color: { r: r(), g: r(), b: r(), type: o() } };
      case 'CMYK':
        return { name: n, color: { c: r(), m: r(), y: r(), k: r(), type: o() } };
      case 'Gray':
        return { name: n, color: { k: r(), type: o() } };
      case 'LAB ':
        return { name: n, color: { l: r(), a: r(), b: r(), type: o() } };
      default:
        return;
    }
  }
  var lv = ['global', 'spot', 'normal'];
});
var yh = be(_t => {
  'use strict';
  Object.defineProperty(_t, '__esModule', { value: !0 });
  _t.Compression =
    _t.ChannelID =
    _t.LayerCompCapturedInfo =
    _t.SectionDividerType =
    _t.ColorMode =
      void 0;
  var ph;
  (function (e) {
    ((e[(e.Bitmap = 0)] = 'Bitmap'),
      (e[(e.Grayscale = 1)] = 'Grayscale'),
      (e[(e.Indexed = 2)] = 'Indexed'),
      (e[(e.RGB = 3)] = 'RGB'),
      (e[(e.CMYK = 4)] = 'CMYK'),
      (e[(e.Multichannel = 7)] = 'Multichannel'),
      (e[(e.Duotone = 8)] = 'Duotone'),
      (e[(e.Lab = 9)] = 'Lab'));
  })(ph || (_t.ColorMode = ph = {}));
  var gh;
  (function (e) {
    ((e[(e.Other = 0)] = 'Other'),
      (e[(e.OpenFolder = 1)] = 'OpenFolder'),
      (e[(e.ClosedFolder = 2)] = 'ClosedFolder'),
      (e[(e.BoundingSectionDivider = 3)] = 'BoundingSectionDivider'));
  })(gh || (_t.SectionDividerType = gh = {}));
  var _h;
  (function (e) {
    ((e[(e.None = 0)] = 'None'),
      (e[(e.Visibility = 1)] = 'Visibility'),
      (e[(e.Position = 2)] = 'Position'),
      (e[(e.Appearance = 4)] = 'Appearance'));
  })(_h || (_t.LayerCompCapturedInfo = _h = {}));
  var mh;
  (function (e) {
    ((e[(e.Color0 = 0)] = 'Color0'),
      (e[(e.Color1 = 1)] = 'Color1'),
      (e[(e.Color2 = 2)] = 'Color2'),
      (e[(e.Color3 = 3)] = 'Color3'),
      (e[(e.Transparency = -1)] = 'Transparency'),
      (e[(e.UserMask = -2)] = 'UserMask'),
      (e[(e.RealUserMask = -3)] = 'RealUserMask'));
  })(mh || (_t.ChannelID = mh = {}));
  var bh;
  (function (e) {
    ((e[(e.RawData = 0)] = 'RawData'),
      (e[(e.RleCompressed = 1)] = 'RleCompressed'),
      (e[(e.ZipWithoutPrediction = 2)] = 'ZipWithoutPrediction'),
      (e[(e.ZipWithPrediction = 3)] = 'ZipWithPrediction'));
  })(bh || (_t.Compression = bh = {}));
});
var vh = be(fe => {
  'use strict';
  var cv =
      (fe && fe.__createBinding) ||
      (Object.create
        ? function (e, t, n, i) {
            i === void 0 && (i = n);
            var r = Object.getOwnPropertyDescriptor(t, n);
            ((!r || ('get' in r ? !t.__esModule : r.writable || r.configurable)) &&
              (r = {
                enumerable: !0,
                get: function () {
                  return t[n];
                },
              }),
              Object.defineProperty(e, i, r));
          }
        : function (e, t, n, i) {
            (i === void 0 && (i = n), (e[i] = t[n]));
          }),
    Bo =
      (fe && fe.__exportStar) ||
      function (e, t) {
        for (var n in e)
          n !== 'default' && !Object.prototype.hasOwnProperty.call(t, n) && cv(t, e, n);
      };
  Object.defineProperty(fe, '__esModule', { value: !0 });
  fe.getFilterEffectsMaskExtraCanvas =
    fe.getFilterEffectsMaskCanvas =
    fe.getFilterEffectsMaskExtraImageData =
    fe.getFilterEffectsMaskImageData =
    fe.getCompositeCanvas =
    fe.getCompositeImageData =
    fe.getLayerRealMaskCanvas =
    fe.getLayerMaskCanvas =
    fe.getLayerCanvas =
    fe.getLayerRealMaskImageData =
    fe.getLayerMaskImageData =
    fe.getLayerImageData =
    fe.decodeLayerPixels =
    fe.byteArrayToBase64 =
    fe.initializeCanvas =
      void 0;
  fe.readPsd = dv;
  fe.writePsd = hv;
  fe.writePsdUint8Array = wh;
  fe.writePsdBuffer = pv;
  var wi = ai(),
    Ne = vt();
  Object.defineProperty(fe, 'decodeLayerPixels', {
    enumerable: !0,
    get: function () {
      return Ne.decodeLayerPixels;
    },
  });
  Object.defineProperty(fe, 'getLayerImageData', {
    enumerable: !0,
    get: function () {
      return Ne.getLayerImageData;
    },
  });
  Object.defineProperty(fe, 'getLayerMaskImageData', {
    enumerable: !0,
    get: function () {
      return Ne.getLayerMaskImageData;
    },
  });
  Object.defineProperty(fe, 'getLayerRealMaskImageData', {
    enumerable: !0,
    get: function () {
      return Ne.getLayerRealMaskImageData;
    },
  });
  Object.defineProperty(fe, 'getLayerCanvas', {
    enumerable: !0,
    get: function () {
      return Ne.getLayerCanvas;
    },
  });
  Object.defineProperty(fe, 'getLayerMaskCanvas', {
    enumerable: !0,
    get: function () {
      return Ne.getLayerMaskCanvas;
    },
  });
  Object.defineProperty(fe, 'getLayerRealMaskCanvas', {
    enumerable: !0,
    get: function () {
      return Ne.getLayerRealMaskCanvas;
    },
  });
  Object.defineProperty(fe, 'getCompositeImageData', {
    enumerable: !0,
    get: function () {
      return Ne.getCompositeImageData;
    },
  });
  Object.defineProperty(fe, 'getCompositeCanvas', {
    enumerable: !0,
    get: function () {
      return Ne.getCompositeCanvas;
    },
  });
  Object.defineProperty(fe, 'getFilterEffectsMaskImageData', {
    enumerable: !0,
    get: function () {
      return Ne.getFilterEffectsMaskImageData;
    },
  });
  Object.defineProperty(fe, 'getFilterEffectsMaskExtraImageData', {
    enumerable: !0,
    get: function () {
      return Ne.getFilterEffectsMaskExtraImageData;
    },
  });
  Object.defineProperty(fe, 'getFilterEffectsMaskCanvas', {
    enumerable: !0,
    get: function () {
      return Ne.getFilterEffectsMaskCanvas;
    },
  });
  Object.defineProperty(fe, 'getFilterEffectsMaskExtraCanvas', {
    enumerable: !0,
    get: function () {
      return Ne.getFilterEffectsMaskExtraCanvas;
    },
  });
  var fv = oo();
  Bo(uh(), fe);
  Bo(dh(), fe);
  Bo(hh(), fe);
  var uv = Tt();
  Object.defineProperty(fe, 'initializeCanvas', {
    enumerable: !0,
    get: function () {
      return uv.initializeCanvas;
    },
  });
  Bo(yh(), fe);
  fe.byteArrayToBase64 = fv.fromByteArray;
  function dv(e, t) {
    let n =
      'buffer' in e
        ? (0, Ne.createReader)(e.buffer, e.byteOffset, e.byteLength)
        : (0, Ne.createReader)(e);
    return (0, Ne.readPsd)(n, t);
  }
  function hv(e, t) {
    let n = (0, wi.createWriter)();
    return ((0, wi.writePsd)(n, e, t), (0, wi.getWriterBuffer)(n));
  }
  function wh(e, t) {
    let n = (0, wi.createWriter)();
    return ((0, wi.writePsd)(n, e, t), (0, wi.getWriterBufferNoCopy)(n));
  }
  function pv(e, t) {
    if (typeof Buffer > 'u') throw new Error('Buffer not supported on this platform');
    return Buffer.from(wh(e, t));
  }
});
var Qe = Uint8Array,
  $n = Uint16Array,
  l_ = Int32Array,
  Cc = new Qe([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0,
  ]),
  Ac = new Qe([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13, 0, 0,
  ]),
  c_ = new Qe([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  Fc = function (e, t) {
    for (var n = new $n(31), i = 0; i < 31; ++i) n[i] = t += 1 << e[i - 1];
    for (var r = new l_(n[30]), i = 1; i < 30; ++i)
      for (var o = n[i]; o < n[i + 1]; ++o) r[o] = ((o - n[i]) << 5) | i;
    return { b: n, r };
  },
  Dc = Fc(Cc, 2),
  Ec = Dc.b,
  f_ = Dc.r;
((Ec[28] = 258), (f_[258] = 28));
var Lc = Fc(Ac, 0),
  u_ = Lc.b,
  px = Lc.r,
  ks = new $n(32768);
for (we = 0; we < 32768; ++we)
  ((Yt = ((we & 43690) >> 1) | ((we & 21845) << 1)),
    (Yt = ((Yt & 52428) >> 2) | ((Yt & 13107) << 2)),
    (Yt = ((Yt & 61680) >> 4) | ((Yt & 3855) << 4)),
    (ks[we] = (((Yt & 65280) >> 8) | ((Yt & 255) << 8)) >> 1));
var Yt,
  we,
  Ei = function (e, t, n) {
    for (var i = e.length, r = 0, o = new $n(t); r < i; ++r) e[r] && ++o[e[r] - 1];
    var s = new $n(t);
    for (r = 1; r < t; ++r) s[r] = (s[r - 1] + o[r - 1]) << 1;
    var a;
    if (n) {
      a = new $n(1 << t);
      var c = 15 - t;
      for (r = 0; r < i; ++r)
        if (e[r])
          for (
            var l = (r << 4) | e[r], f = t - e[r], d = s[e[r] - 1]++ << f, u = d | ((1 << f) - 1);
            d <= u;
            ++d
          )
            a[ks[d] >> c] = l;
    } else for (a = new $n(i), r = 0; r < i; ++r) e[r] && (a[r] = ks[s[e[r] - 1]++] >> (15 - e[r]));
    return a;
  },
  Pi = new Qe(288);
for (we = 0; we < 144; ++we) Pi[we] = 8;
var we;
for (we = 144; we < 256; ++we) Pi[we] = 9;
var we;
for (we = 256; we < 280; ++we) Pi[we] = 7;
var we;
for (we = 280; we < 288; ++we) Pi[we] = 8;
var we,
  Pc = new Qe(32);
for (we = 0; we < 32; ++we) Pc[we] = 5;
var we;
var d_ = Ei(Pi, 9, 1);
var h_ = Ei(Pc, 5, 1),
  vs = function (e) {
    for (var t = e[0], n = 1; n < e.length; ++n) e[n] > t && (t = e[n]);
    return t;
  },
  yt = function (e, t, n) {
    var i = (t / 8) | 0;
    return ((e[i] | (e[i + 1] << 8)) >> (t & 7)) & n;
  },
  xs = function (e, t) {
    var n = (t / 8) | 0;
    return (e[n] | (e[n + 1] << 8) | (e[n + 2] << 16)) >> (t & 7);
  },
  p_ = function (e) {
    return ((e + 7) / 8) | 0;
  },
  Is = function (e, t, n) {
    return (
      (t == null || t < 0) && (t = 0),
      (n == null || n > e.length) && (n = e.length),
      new Qe(e.subarray(t, n))
    );
  };
var g_ = [
    'unexpected EOF',
    'invalid block type',
    'invalid length/literal',
    'invalid distance',
    'stream finished',
    'no stream handler',
    ,
    'no callback',
    'invalid UTF-8 data',
    'invalid extra field',
    'date not in range 1980-2099',
    'filename too long',
    'stream finishing',
    'invalid zip data',
    'comment too long',
  ],
  Je = function (e, t, n) {
    var i = new Error(t || g_[e]);
    if (((i.code = e), Error.captureStackTrace && Error.captureStackTrace(i, Je), !n)) throw i;
    return i;
  },
  __ = function (e, t, n, i) {
    var r = e.length,
      o = i ? i.length : 0,
      s = r * 8,
      a = !n,
      c = t.i,
      l = a || c != 2,
      f = t.f || 0,
      d = t.p || 0,
      u = t.b || 0,
      h = t.l,
      p = t.d,
      g = t.m,
      m = t.n;
    if (!r || (f && !h)) return a ? new Qe(0) : n.subarray(0, t.b || 0);
    a && (n = new Qe(r * 3));
    var _ = function (Ke) {
      var lt = n.length;
      if (Ke > lt) {
        var hn = new Qe(Math.max(lt * 2, Ke));
        (hn.set(n), (n = hn));
      }
    };
    do {
      if (!h) {
        f = yt(e, d, 1);
        var v = yt(e, d + 1, 3);
        if (((d += 3), v))
          if (v == 1) ((h = d_), (p = h_), (g = 9), (m = 5));
          else if (v == 2) {
            var A = yt(e, d, 31) + 257,
              k = yt(e, d + 10, 15) + 4,
              M = A + yt(e, d + 5, 31) + 1;
            d += 14;
            for (var C = new Qe(M), E = new Qe(19), P = 0; P < k; ++P)
              E[c_[P]] = yt(e, d + P * 3, 7);
            d += k * 3;
            for (var z = vs(E), j = (1 << z) - 1, G = Ei(E, z, 1), P = 0; P < M;) {
              var $ = G[yt(e, d, j)];
              d += $ & 15;
              var w = $ >> 4;
              if (w < 16) C[P++] = w;
              else {
                var Q = 0,
                  ee = 0;
                for (
                  w == 16
                    ? ((ee = 3 + yt(e, d, 3)), (d += 2), (Q = C[P - 1]))
                    : w == 17
                      ? ((ee = 3 + yt(e, d, 7)), (d += 3))
                      : w == 18 && ((ee = 11 + yt(e, d, 127)), (d += 7));
                  ee--;
                )
                  C[P++] = Q;
              }
            }
            var ue = C.subarray(0, A),
              B = C.subarray(A);
            ((g = vs(ue)), (m = vs(B)), (h = Ei(ue, g, 1)), (p = Ei(B, m, 1)));
          } else Je(1);
        else {
          var w = p_(d) + 4,
            b = e[w - 4] | (e[w - 3] << 8),
            O = w + b;
          if (O > r) {
            c && Je(0);
            break;
          }
          (l && _(u + b),
            n.set(e.subarray(w, Math.min(O, w + n.length - u)), u),
            (t.b = u += b),
            (t.p = d = O * 8),
            (t.f = f));
          continue;
        }
        if (d > s) {
          c && Je(0);
          break;
        }
      }
      l && _(u + 131072);
      for (var T = (1 << g) - 1, R = (1 << m) - 1, Z = d; ; Z = d) {
        var Q = h[xs(e, d) & T],
          V = Q >> 4;
        if (((d += Q & 15), d > s)) {
          c && Je(0);
          break;
        }
        if ((Q || Je(2), V < 256)) n[u++] = V;
        else if (V == 256) {
          ((Z = d), (h = null));
          break;
        } else {
          var q = V - 254;
          if (V > 264) {
            var P = V - 257,
              te = Cc[P];
            ((q = yt(e, d, (1 << te) - 1) + Ec[P]), (d += te));
          }
          var Y = p[xs(e, d) & R],
            oe = Y >> 4;
          (Y || Je(3), (d += Y & 15));
          var B = u_[oe];
          if (oe > 3) {
            var te = Ac[oe];
            ((B += xs(e, d) & ((1 << te) - 1)), (d += te));
          }
          if (d > s) {
            c && Je(0);
            break;
          }
          l && _(u + 131072);
          var he = u + q;
          if (u < B) {
            var Me = o - B,
              Ee = Math.min(B, he);
            for (Me + u < 0 && Je(3); u < Ee; ++u) n[u] = i[Me + u];
          }
          for (; u < he; ++u) n[u] = n[u - B];
        }
      }
      ((t.l = h), (t.p = Z), (t.b = u), (t.f = f), h && ((f = 1), (t.m = g), (t.d = p), (t.n = m)));
    } while (!f && (l || u < n.length));
    return u != n.length && a ? Is(n, 0, u) : n.subarray(0, u);
  };
var m_ = new Qe(0);
var Ct = function (e, t) {
    return e[t] | (e[t + 1] << 8);
  },
  ct = function (e, t) {
    return (e[t] | (e[t + 1] << 8) | (e[t + 2] << 16) | (e[t + 3] << 24)) >>> 0;
  },
  Li = function (e, t) {
    return ct(e, t) + ct(e, t + 4) * 4294967296;
  };
function b_(e, t) {
  return __(e, { i: 2 }, t && t.out, t && t.dictionary);
}
var Ss = typeof TextDecoder < 'u' && new TextDecoder(),
  y_ = 0;
try {
  (Ss.decode(m_, { stream: !0 }), (y_ = 1));
} catch {}
var w_ = function (e) {
  for (var t = '', n = 0; ;) {
    var i = e[n++],
      r = (i > 127) + (i > 223) + (i > 239);
    if (n + r > e.length) return { s: t, r: Is(e, n - 1) };
    r
      ? r == 3
        ? ((i =
            (((i & 15) << 18) | ((e[n++] & 63) << 12) | ((e[n++] & 63) << 6) | (e[n++] & 63)) -
            65536),
          (t += String.fromCharCode(55296 | (i >> 10), 56320 | (i & 1023))))
        : r & 1
          ? (t += String.fromCharCode(((i & 31) << 6) | (e[n++] & 63)))
          : (t += String.fromCharCode(((i & 15) << 12) | ((e[n++] & 63) << 6) | (e[n++] & 63)))
      : (t += String.fromCharCode(i));
  }
};
function Oc(e, t) {
  if (t) {
    for (var n = '', i = 0; i < e.length; i += 16384)
      n += String.fromCharCode.apply(null, e.subarray(i, i + 16384));
    return n;
  } else {
    if (Ss) return Ss.decode(e);
    var r = w_(e),
      o = r.s,
      n = r.r;
    return (n.length && Je(8), o);
  }
}
var v_ = function (e, t) {
    return t + 30 + Ct(e, t + 26) + Ct(e, t + 28);
  },
  x_ = function (e, t, n) {
    return t ? Oc(e) : n ? n(e) : Oc(e, !0);
  },
  k_ = function (e) {
    return new Date(
      (e >> 25) + 1980,
      ((e >> 21) & 15) - 1,
      (e >> 16) & 31,
      (e >> 11) & 31,
      (e >> 5) & 63,
      (e & 31) << 1
    );
  },
  S_ = function (e, t, n) {
    var i = Ct(e, t + 28),
      r = Ct(e, t + 30),
      o = x_(e.subarray(t + 46, t + 46 + i), Ct(e, t + 8) & 2048, n),
      s = t + 46 + i,
      a = I_(e, s, r, ct(e, t + 20), ct(e, t + 24), ct(e, t + 42)),
      c = a[0],
      l = a[1],
      f = a[2];
    return [Ct(e, t + 10), k_(ct(e, t + 12)), c, l, o, s + r + Ct(e, t + 32), ct(e, t + 38), f];
  },
  I_ = function (e, t, n, i, r, o) {
    var s = i == 4294967295,
      a = r == 4294967295,
      c = o == 4294967295,
      l = t + n,
      f = s + a + c;
    if (f) {
      for (; t + 4 < l; t += 4 + Ct(e, t + 2))
        if (Ct(e, t) == 1)
          return [
            s ? Li(e, t + 4 + 8 * a) : i,
            a ? Li(e, t + 4) : r,
            c ? Li(e, t + 4 + 8 * (a + s)) : o,
            1,
          ];
    }
    return [i, r, o, 0];
  };
function Uc(e, t) {
  for (var n = Object.create(null), i = e.length, r = i - 22; ct(e, r) != 101010256; --r)
    (r < 0 || i - r > 65558) && Je(13);
  var o = Ct(e, r + 8),
    s = ct(e, r + 16);
  if (ct(e, r - 20) == 117853008) {
    var a = Li(e, r - 12);
    ct(e, a) == 101075792 && ((o = ct(e, a + 32)), (s = Li(e, a + 48)));
  }
  if (!o) return n;
  for (var c = t && t.filter, l = t && t.filenameDecoder, f = 0; f < o; ++f) {
    var d = S_(e, s, l),
      u = d[0],
      h = d[1],
      p = d[2],
      g = d[3],
      m = d[4],
      _ = d[5],
      v = d[6],
      w = d[7],
      b = v_(e, w);
    ((s = _),
      (s > i || b + p > i || (u == 8 && g > p * 1032)) && Je(13),
      (!c || c({ name: m, compression: u, mtime: h, attrs: v, size: p, originalSize: g })) &&
        (u
          ? u == 8
            ? (n[m] = b_(e.subarray(b, b + p), { out: new Qe(g) }))
            : Je(14, 'unknown compression type ' + u)
          : (n[m] = Is(e, b, b + p))));
  }
  return n;
}
var yr = a_(vh());
var xh = 4,
  kh = 0,
  Sh = 1,
  gv = 2;
function ki(e) {
  let t = e.length;
  for (; --t >= 0;) e[t] = 0;
}
var _v = 0,
  mv = 1,
  bv = 2,
  yv = 29,
  Ql = 256,
  wv = 286,
  ec = 30,
  op = 19,
  sp = 573,
  ap = 15,
  Ul = 16;
var lp = 256,
  cp = 16,
  fp = 17,
  up = 18,
  vv = new Uint8Array([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ]),
  xv = new Uint8Array([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
  ]),
  qx = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
  dp = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  kv = 512,
  hp = new Array(288 * 2);
ki(hp);
var pp = new Array(ec * 2);
ki(pp);
var Wl = new Array(kv);
ki(Wl);
var tc = new Array(256);
ki(tc);
var gp = new Array(yv);
ki(gp);
var _p = new Array(ec);
ki(_p);
var mp = e => (e < 256 ? Wl[e] : Wl[256 + (e >>> 7)]),
  $o = (e, t) => {
    ((e.pending_buf[e.pending++] = t & 255), (e.pending_buf[e.pending++] = (t >>> 8) & 255));
  },
  at = (e, t, n) => {
    e.bi_valid > Ul - n
      ? ((e.bi_buf |= (t << e.bi_valid) & 65535),
        $o(e, e.bi_buf),
        (e.bi_buf = t >> (Ul - e.bi_valid)),
        (e.bi_valid += n - Ul))
      : ((e.bi_buf |= (t << e.bi_valid) & 65535), (e.bi_valid += n));
  },
  dn = (e, t, n) => {
    at(e, n[t * 2], n[t * 2 + 1]);
  },
  Sv = (e, t) => {
    let n = 0;
    do ((n |= e & 1), (e >>>= 1), (n <<= 1));
    while (--t > 0);
    return n >>> 1;
  };
var Iv = (e, t) => {
    let n = t.dyn_tree,
      i = t.max_code,
      r = t.stat_desc.static_tree,
      o = t.stat_desc.has_stree,
      s = t.stat_desc.extra_bits,
      a = t.stat_desc.extra_base,
      c = t.stat_desc.max_length,
      l,
      f,
      d,
      u,
      h,
      p,
      g = 0;
    for (u = 0; u <= ap; u++) e.bl_count[u] = 0;
    for (n[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < sp; l++)
      ((f = e.heap[l]),
        (u = n[n[f * 2 + 1] * 2 + 1] + 1),
        u > c && ((u = c), g++),
        (n[f * 2 + 1] = u),
        !(f > i) &&
          (e.bl_count[u]++,
          (h = 0),
          f >= a && (h = s[f - a]),
          (p = n[f * 2]),
          (e.opt_len += p * (u + h)),
          o && (e.static_len += p * (r[f * 2 + 1] + h))));
    if (g !== 0) {
      do {
        for (u = c - 1; e.bl_count[u] === 0;) u--;
        (e.bl_count[u]--, (e.bl_count[u + 1] += 2), e.bl_count[c]--, (g -= 2));
      } while (g > 0);
      for (u = c; u !== 0; u--)
        for (f = e.bl_count[u]; f !== 0;)
          ((d = e.heap[--l]),
            !(d > i) &&
              (n[d * 2 + 1] !== u &&
                ((e.opt_len += (u - n[d * 2 + 1]) * n[d * 2]), (n[d * 2 + 1] = u)),
              f--));
    }
  },
  Mv = (e, t, n) => {
    let i = new Array(16),
      r = 0,
      o,
      s;
    for (o = 1; o <= ap; o++) ((r = (r + n[o - 1]) << 1), (i[o] = r));
    for (s = 0; s <= t; s++) {
      let a = e[s * 2 + 1];
      a !== 0 && (e[s * 2] = Sv(i[a]++, a));
    }
  };
var Ov = e => {
    let t;
    for (t = 0; t < wv; t++) e.dyn_ltree[t * 2] = 0;
    for (t = 0; t < ec; t++) e.dyn_dtree[t * 2] = 0;
    for (t = 0; t < op; t++) e.bl_tree[t * 2] = 0;
    ((e.dyn_ltree[lp * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
  },
  bp = e => {
    (e.bi_valid > 8 ? $o(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
      (e.bi_buf = 0),
      (e.bi_valid = 0));
  },
  Ih = (e, t, n, i) => {
    let r = t * 2,
      o = n * 2;
    return e[r] < e[o] || (e[r] === e[o] && i[t] <= i[n]);
  },
  Tl = (e, t, n) => {
    let i = e.heap[n],
      r = n << 1;
    for (
      ;
      r <= e.heap_len &&
      (r < e.heap_len && Ih(t, e.heap[r + 1], e.heap[r], e.depth) && r++,
      !Ih(t, i, e.heap[r], e.depth));
    )
      ((e.heap[n] = e.heap[r]), (n = r), (r <<= 1));
    e.heap[n] = i;
  },
  Mh = (e, t, n) => {
    let i,
      r,
      o = 0,
      s,
      a;
    if (e.sym_next !== 0)
      do
        ((i = e.pending_buf[e.sym_buf + o++] & 255),
          (i += (e.pending_buf[e.sym_buf + o++] & 255) << 8),
          (r = e.pending_buf[e.sym_buf + o++]),
          i === 0
            ? dn(e, r, t)
            : ((s = tc[r]),
              dn(e, s + Ql + 1, t),
              (a = vv[s]),
              a !== 0 && ((r -= gp[s]), at(e, r, a)),
              i--,
              (s = mp(i)),
              dn(e, s, n),
              (a = xv[s]),
              a !== 0 && ((i -= _p[s]), at(e, i, a))));
      while (o < e.sym_next);
    dn(e, lp, t);
  },
  Zl = (e, t) => {
    let n = t.dyn_tree,
      i = t.stat_desc.static_tree,
      r = t.stat_desc.has_stree,
      o = t.stat_desc.elems,
      s,
      a,
      c = -1,
      l;
    for (e.heap_len = 0, e.heap_max = sp, s = 0; s < o; s++)
      n[s * 2] !== 0 ? ((e.heap[++e.heap_len] = c = s), (e.depth[s] = 0)) : (n[s * 2 + 1] = 0);
    for (; e.heap_len < 2;)
      ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
        (n[l * 2] = 1),
        (e.depth[l] = 0),
        e.opt_len--,
        r && (e.static_len -= i[l * 2 + 1]));
    for (t.max_code = c, s = e.heap_len >> 1; s >= 1; s--) Tl(e, n, s);
    l = o;
    do
      ((s = e.heap[1]),
        (e.heap[1] = e.heap[e.heap_len--]),
        Tl(e, n, 1),
        (a = e.heap[1]),
        (e.heap[--e.heap_max] = s),
        (e.heap[--e.heap_max] = a),
        (n[l * 2] = n[s * 2] + n[a * 2]),
        (e.depth[l] = (e.depth[s] >= e.depth[a] ? e.depth[s] : e.depth[a]) + 1),
        (n[s * 2 + 1] = n[a * 2 + 1] = l),
        (e.heap[1] = l++),
        Tl(e, n, 1));
    while (e.heap_len >= 2);
    ((e.heap[--e.heap_max] = e.heap[1]), Iv(e, t), Mv(n, c, e.bl_count));
  },
  Oh = (e, t, n) => {
    let i,
      r = -1,
      o,
      s = t[1],
      a = 0,
      c = 7,
      l = 4;
    for (s === 0 && ((c = 138), (l = 3)), t[(n + 1) * 2 + 1] = 65535, i = 0; i <= n; i++)
      ((o = s),
        (s = t[(i + 1) * 2 + 1]),
        !(++a < c && o === s) &&
          (a < l
            ? (e.bl_tree[o * 2] += a)
            : o !== 0
              ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[cp * 2]++)
              : a <= 10
                ? e.bl_tree[fp * 2]++
                : e.bl_tree[up * 2]++,
          (a = 0),
          (r = o),
          s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
  },
  Ch = (e, t, n) => {
    let i,
      r = -1,
      o,
      s = t[1],
      a = 0,
      c = 7,
      l = 4;
    for (s === 0 && ((c = 138), (l = 3)), i = 0; i <= n; i++)
      if (((o = s), (s = t[(i + 1) * 2 + 1]), !(++a < c && o === s))) {
        if (a < l)
          do dn(e, o, e.bl_tree);
          while (--a !== 0);
        else
          o !== 0
            ? (o !== r && (dn(e, o, e.bl_tree), a--), dn(e, cp, e.bl_tree), at(e, a - 3, 2))
            : a <= 10
              ? (dn(e, fp, e.bl_tree), at(e, a - 3, 3))
              : (dn(e, up, e.bl_tree), at(e, a - 11, 7));
        ((a = 0),
          (r = o),
          s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
      }
  },
  Cv = e => {
    let t;
    for (
      Oh(e, e.dyn_ltree, e.l_desc.max_code),
        Oh(e, e.dyn_dtree, e.d_desc.max_code),
        Zl(e, e.bl_desc),
        t = op - 1;
      t >= 3 && e.bl_tree[dp[t] * 2 + 1] === 0;
      t--
    );
    return ((e.opt_len += 3 * (t + 1) + 5 + 5 + 4), t);
  },
  Av = (e, t, n, i) => {
    let r;
    for (at(e, t - 257, 5), at(e, n - 1, 5), at(e, i - 4, 4), r = 0; r < i; r++)
      at(e, e.bl_tree[dp[r] * 2 + 1], 3);
    (Ch(e, e.dyn_ltree, t - 1), Ch(e, e.dyn_dtree, n - 1));
  },
  Fv = e => {
    let t = 4093624447,
      n;
    for (n = 0; n <= 31; n++, t >>>= 1) if (t & 1 && e.dyn_ltree[n * 2] !== 0) return kh;
    if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return Sh;
    for (n = 32; n < Ql; n++) if (e.dyn_ltree[n * 2] !== 0) return Sh;
    return kh;
  };
var Kl = (e, t, n, i) => {
  (at(e, (_v << 1) + (i ? 1 : 0), 3),
    bp(e),
    $o(e, n),
    $o(e, ~n),
    n && e.pending_buf.set(e.window.subarray(t, t + n), e.pending),
    (e.pending += n));
};
var Dv = (e, t, n, i) => {
    let r,
      o,
      s = 0;
    (e.level > 0
      ? (e.strm.data_type === gv && (e.strm.data_type = Fv(e)),
        Zl(e, e.l_desc),
        Zl(e, e.d_desc),
        (s = Cv(e)),
        (r = (e.opt_len + 3 + 7) >>> 3),
        (o = (e.static_len + 3 + 7) >>> 3),
        (o <= r || e.strategy === xh) && (r = o))
      : (r = o = n + 5),
      n + 4 <= r && t !== -1
        ? Kl(e, t, n, i)
        : e.strategy === xh || o === r
          ? (at(e, (mv << 1) + (i ? 1 : 0), 3), Mh(e, hp, pp))
          : (at(e, (bv << 1) + (i ? 1 : 0), 3),
            Av(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, s + 1),
            Mh(e, e.dyn_ltree, e.dyn_dtree)),
      Ov(e),
      i && bp(e));
  },
  hr = (e, t, n) => (
    (e.pending_buf[e.sym_buf + e.sym_next++] = t),
    (e.pending_buf[e.sym_buf + e.sym_next++] = t >> 8),
    (e.pending_buf[e.sym_buf + e.sym_next++] = n),
    t === 0
      ? e.dyn_ltree[n * 2]++
      : (e.matches++, t--, e.dyn_ltree[(tc[n] + Ql + 1) * 2]++, e.dyn_dtree[mp(t) * 2]++),
    e.sym_next === e.sym_end
  ),
  Ho = (e, t, n, i) => {
    let r = (e & 65535) | 0,
      o = ((e >>> 16) & 65535) | 0,
      s = 0;
    for (; n !== 0;) {
      ((s = n > 2e3 ? 2e3 : n), (n -= s));
      do ((r = (r + t[i++]) | 0), (o = (o + r) | 0));
      while (--s);
      ((r %= 65521), (o %= 65521));
    }
    return r | (o << 16) | 0;
  },
  Ev = () => {
    let e = new Uint32Array(2048),
      t;
    for (let n = 0; n < 256; n++) {
      t = n;
      for (let i = 0; i < 8; i++) t = t & 1 ? 3988292384 ^ (t >>> 1) : t >>> 1;
      e[n] = t;
    }
    for (let n = 0; n < 256; n++) {
      t = e[n];
      for (let i = 256; i < 256 * 8; i += 256) ((t = e[t & 255] ^ (t >>> 8)), (e[i + n] = t));
    }
    return e;
  },
  Lv = Ev(),
  Ot = (e, t, n, i) => {
    let r = Lv,
      o = i + n,
      s = i;
    e ^= -1;
    for (let a = o - 7; s < a; s += 8)
      ((e ^= t[s] | (t[s + 1] << 8) | (t[s + 2] << 16) | (t[s + 3] << 24)),
        (e =
          r[1792 + (e & 255)] ^
          r[1536 + ((e >>> 8) & 255)] ^
          r[1280 + ((e >>> 16) & 255)] ^
          r[1024 + (e >>> 24)] ^
          r[768 + t[s + 4]] ^
          r[512 + t[s + 5]] ^
          r[256 + t[s + 6]] ^
          r[t[s + 7]]));
    for (; s < o; s++) e = (e >>> 8) ^ r[(e ^ t[s]) & 255];
    return e ^ -1;
  },
  Rl = {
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
var Pe = 3,
  zl = 258,
  Ht = 262;
var In = 1,
  nc = 2,
  ic = 3,
  rc = 4;
var Pv = e => {
    let t,
      n,
      i,
      r = e.w_size;
    ((t = e.hash_size), (i = t));
    do ((n = e.head[--i]), (e.head[i] = n >= r ? n - r : 0));
    while (--t);
    ((t = r), (i = t));
    do ((n = e.prev[--i]), (e.prev[i] = n >= r ? n - r : 0));
    while (--t);
  },
  oc = (e, t, n) => ((t << e.hash_shift) ^ n) & e.hash_mask,
  xi = (e, t) => {
    let n;
    if (e.legacy_hash) n = e.ins_h = oc(e, e.ins_h, e.window[t + Pe - 1]);
    else {
      let r = e.window,
        o = r[t] | (r[t + 1] << 8) | (r[t + 2] << 16) | (r[t + 3] << 24);
      n = e.ins_h = ((Math.imul(o, 66521) + 66521) >>> 16) & e.hash_mask;
    }
    let i = (e.prev[t & e.w_mask] = e.head[n]);
    return ((e.head[n] = t), i);
  },
  ql = e => {
    let t = e.state,
      n = t.pending;
    (n > e.avail_out && (n = e.avail_out),
      n !== 0 &&
        (e.output.set(t.pending_buf.subarray(t.pending_out, t.pending_out + n), e.next_out),
        (e.next_out += n),
        (t.pending_out += n),
        (e.total_out += n),
        (e.avail_out -= n),
        (t.pending -= n),
        t.pending === 0 && (t.pending_out = 0)));
  },
  jn = (e, t) => {
    (Dv(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, t),
      (e.block_start = e.strstart),
      ql(e.strm));
  };
var Yl = (e, t, n, i) => {
    let r = e.avail_in;
    return (
      r > i && (r = i),
      r === 0
        ? 0
        : ((e.avail_in -= r),
          t.set(e.input.subarray(e.next_in, e.next_in + r), n),
          e.state.wrap === 1
            ? (e.adler = Ho(e.adler, t, r, n))
            : e.state.wrap === 2 && (e.adler = Ot(e.adler, t, r, n)),
          (e.next_in += r),
          (e.total_in += r),
          r)
    );
  },
  yp = (e, t) => {
    let n = e.max_chain_length,
      i = e.strstart,
      r,
      o,
      s = e.prev_length,
      a = e.nice_match,
      c = e.strstart > e.w_size - Ht ? e.strstart - (e.w_size - Ht) : 0,
      l = e.window,
      f = e.w_mask,
      d = e.prev,
      u = e.strstart + zl,
      h = l[i + s - 1],
      p = l[i + s];
    (e.prev_length >= e.good_match && (n >>= 2), a > e.lookahead && (a = e.lookahead));
    do
      if (
        ((r = t), !(l[r + s] !== p || l[r + s - 1] !== h || l[r] !== l[i] || l[++r] !== l[i + 1]))
      ) {
        ((i += 2), r++);
        do;
        while (
          l[++i] === l[++r] &&
          l[++i] === l[++r] &&
          l[++i] === l[++r] &&
          l[++i] === l[++r] &&
          l[++i] === l[++r] &&
          l[++i] === l[++r] &&
          l[++i] === l[++r] &&
          l[++i] === l[++r] &&
          i < u
        );
        if (((o = zl - (u - i)), (i = u - zl), o > s)) {
          if (((e.match_start = t), (s = o), o >= a)) break;
          ((h = l[i + s - 1]), (p = l[i + s]));
        }
      }
    while ((t = d[t & f]) > c && --n !== 0);
    return s <= e.lookahead ? s : e.lookahead;
  },
  wp = e => {
    let t = e.w_size,
      n,
      i,
      r;
    do {
      if (
        ((i = e.window_size - e.lookahead - e.strstart),
        e.strstart >= t + (t - Ht) &&
          (e.window.set(e.window.subarray(t, t + t - i), 0),
          (e.match_start -= t),
          (e.strstart -= t),
          (e.block_start -= t),
          e.insert > e.strstart && (e.insert = e.strstart),
          Pv(e),
          (i += t)),
        e.strm.avail_in === 0)
      )
        break;
      if (
        ((n = Yl(e.strm, e.window, e.strstart + e.lookahead, i)), (e.lookahead += n), e.legacy_hash)
      ) {
        if (e.lookahead + e.insert >= Pe)
          for (
            r = e.strstart - e.insert,
              e.ins_h = e.window[r],
              e.ins_h = oc(e, e.ins_h, e.window[r + 1]);
            e.insert && (xi(e, r), r++, e.insert--, !(e.lookahead + e.insert < Pe));
          );
      } else if (e.lookahead + e.insert > Pe)
        for (
          r = e.strstart - e.insert;
          e.insert && (xi(e, r), r++, e.insert--, !(e.lookahead + e.insert <= Pe));
        );
    } while (e.lookahead < Ht && e.strm.avail_in !== 0);
  },
  Uv = (e, t) => {
    let n = e.pending_buf_size - 5 > e.w_size ? e.w_size : e.pending_buf_size - 5,
      i,
      r,
      o,
      s = 0,
      a = e.strm.avail_in;
    do {
      if (
        ((i = 65535),
        (o = (e.bi_valid + 42) >> 3),
        e.strm.avail_out < o ||
          ((o = e.strm.avail_out - o),
          (r = e.strstart - e.block_start),
          i > r + e.strm.avail_in && (i = r + e.strm.avail_in),
          i > o && (i = o),
          i < n && ((i === 0 && t !== 4) || t === 0 || i !== r + e.strm.avail_in)))
      )
        break;
      ((s = t === 4 && i === r + e.strm.avail_in ? 1 : 0),
        Kl(e, 0, 0, s),
        (e.pending_buf[e.pending - 4] = i),
        (e.pending_buf[e.pending - 3] = i >> 8),
        (e.pending_buf[e.pending - 2] = ~i),
        (e.pending_buf[e.pending - 1] = ~i >> 8),
        ql(e.strm),
        r &&
          (r > i && (r = i),
          e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
          (e.strm.next_out += r),
          (e.strm.avail_out -= r),
          (e.strm.total_out += r),
          (e.block_start += r),
          (i -= r)),
        i &&
          (Yl(e.strm, e.strm.output, e.strm.next_out, i),
          (e.strm.next_out += i),
          (e.strm.avail_out -= i),
          (e.strm.total_out += i)));
    } while (s === 0);
    return (
      (a -= e.strm.avail_in),
      a &&
        (a >= e.w_size
          ? ((e.matches = 2),
            e.window.set(e.strm.input.subarray(e.strm.next_in - e.w_size, e.strm.next_in), 0),
            (e.strstart = e.w_size),
            (e.insert = e.strstart))
          : (e.window_size - e.strstart <= a &&
              ((e.strstart -= e.w_size),
              e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
              e.matches < 2 && e.matches++,
              e.insert > e.strstart && (e.insert = e.strstart)),
            e.window.set(e.strm.input.subarray(e.strm.next_in - a, e.strm.next_in), e.strstart),
            (e.strstart += a),
            (e.insert += a > e.w_size - e.insert ? e.w_size - e.insert : a)),
        (e.block_start = e.strstart)),
      e.high_water < e.strstart && (e.high_water = e.strstart),
      s
        ? rc
        : t !== 0 && t !== 4 && e.strm.avail_in === 0 && e.strstart === e.block_start
          ? nc
          : ((o = e.window_size - e.strstart),
            e.strm.avail_in > o &&
              e.block_start >= e.w_size &&
              ((e.block_start -= e.w_size),
              (e.strstart -= e.w_size),
              e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
              e.matches < 2 && e.matches++,
              (o += e.w_size),
              e.insert > e.strstart && (e.insert = e.strstart)),
            o > e.strm.avail_in && (o = e.strm.avail_in),
            o &&
              (Yl(e.strm, e.window, e.strstart, o),
              (e.strstart += o),
              (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
            e.high_water < e.strstart && (e.high_water = e.strstart),
            (o = (e.bi_valid + 42) >> 3),
            (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
            (n = o > e.w_size ? e.w_size : o),
            (r = e.strstart - e.block_start),
            (r >= n || ((r || t === 4) && t !== 0 && e.strm.avail_in === 0 && r <= o)) &&
              ((i = r > o ? o : r),
              (s = t === 4 && e.strm.avail_in === 0 && i === r ? 1 : 0),
              Kl(e, e.block_start, i, s),
              (e.block_start += i),
              ql(e.strm)),
            s ? ic : In)
    );
  },
  Bl = (e, t) => {
    let n, i;
    for (;;) {
      if (e.lookahead < Ht) {
        if ((wp(e), e.lookahead < Ht && t === 0)) return In;
        if (e.lookahead === 0) break;
      }
      if (
        ((n = 0),
        e.lookahead >= Pe && (n = xi(e, e.strstart)),
        n !== 0 && e.strstart - n <= e.w_size - Ht && (e.match_length = yp(e, n)),
        e.match_length >= Pe)
      )
        if (
          ((i = hr(e, e.strstart - e.match_start, e.match_length - Pe)),
          (e.lookahead -= e.match_length),
          e.match_length <= e.max_lazy_match && e.lookahead >= Pe)
        ) {
          e.match_length--;
          do (e.strstart++, (n = xi(e, e.strstart)));
          while (--e.match_length !== 0);
          e.strstart++;
        } else
          ((e.strstart += e.match_length),
            (e.match_length = 0),
            e.legacy_hash &&
              ((e.ins_h = e.window[e.strstart]),
              (e.ins_h = oc(e, e.ins_h, e.window[e.strstart + 1]))));
      else ((i = hr(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
      if (i && (jn(e, !1), e.strm.avail_out === 0)) return In;
    }
    return (
      (e.insert = e.strstart < Pe - 1 ? e.strstart : Pe - 1),
      t === 4
        ? (jn(e, !0), e.strm.avail_out === 0 ? ic : rc)
        : e.sym_next && (jn(e, !1), e.strm.avail_out === 0)
          ? In
          : nc
    );
  },
  vi = (e, t) => {
    let n, i, r;
    for (;;) {
      if (e.lookahead < Ht) {
        if ((wp(e), e.lookahead < Ht && t === 0)) return In;
        if (e.lookahead === 0) break;
      }
      if (
        ((n = 0),
        e.lookahead >= Pe && (n = xi(e, e.strstart)),
        (e.prev_length = e.match_length),
        (e.prev_match = e.match_start),
        (e.match_length = Pe - 1),
        n !== 0 &&
          e.prev_length < e.max_lazy_match &&
          e.strstart - n <= e.w_size - Ht &&
          ((e.match_length = yp(e, n)),
          e.match_length <= 5 &&
            (e.strategy === 1 || (e.match_length === Pe && e.strstart - e.match_start > 4096)) &&
            (e.match_length = Pe - 1)),
        e.prev_length >= Pe && e.match_length <= e.prev_length)
      ) {
        ((r = e.strstart + e.lookahead - Pe),
          (i = hr(e, e.strstart - 1 - e.prev_match, e.prev_length - Pe)),
          (e.lookahead -= e.prev_length - 1),
          (e.prev_length -= 2));
        do ++e.strstart <= r && (n = xi(e, e.strstart));
        while (--e.prev_length !== 0);
        if (
          ((e.match_available = 0),
          (e.match_length = Pe - 1),
          e.strstart++,
          i && (jn(e, !1), e.strm.avail_out === 0))
        )
          return In;
      } else if (e.match_available) {
        if (
          ((i = hr(e, 0, e.window[e.strstart - 1])),
          i && jn(e, !1),
          e.strstart++,
          e.lookahead--,
          e.strm.avail_out === 0)
        )
          return In;
      } else ((e.match_available = 1), e.strstart++, e.lookahead--);
    }
    return (
      e.match_available && ((i = hr(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
      (e.insert = e.strstart < Pe - 1 ? e.strstart : Pe - 1),
      t === 4
        ? (jn(e, !0), e.strm.avail_out === 0 ? ic : rc)
        : e.sym_next && (jn(e, !1), e.strm.avail_out === 0)
          ? In
          : nc
    );
  };
var $t = class {
    constructor(e, t, n, i, r) {
      ((this.good_length = e),
        (this.max_lazy = t),
        (this.nice_length = n),
        (this.max_chain = i),
        (this.func = r));
    }
  },
  Yx = [
    new $t(0, 0, 0, 0, Uv),
    new $t(4, 4, 8, 4, Bl),
    new $t(4, 5, 16, 8, Bl),
    new $t(4, 6, 32, 32, Bl),
    new $t(4, 4, 16, 16, vi),
    new $t(8, 16, 32, 32, vi),
    new $t(8, 16, 128, 128, vi),
    new $t(8, 32, 128, 256, vi),
    new $t(32, 128, 258, 1024, vi),
    new $t(32, 258, 258, 4096, vi),
  ];
var jo = 16209,
  Tv = 16191;
function Rv(e, t) {
  let n,
    i,
    r,
    o,
    s,
    a,
    c,
    l,
    f,
    d,
    u,
    h,
    p,
    g,
    m,
    _,
    v,
    w,
    b,
    O,
    A,
    k,
    M,
    C,
    E = e.state;
  ((n = e.next_in),
    (M = e.input),
    (i = n + (e.avail_in - 5)),
    (r = e.next_out),
    (C = e.output),
    (o = r - (t - e.avail_out)),
    (s = r + (e.avail_out - 257)),
    (a = E.dmax),
    (c = E.wsize),
    (l = E.whave),
    (f = E.wnext),
    (d = E.window),
    (u = E.hold),
    (h = E.bits),
    (p = E.lencode),
    (g = E.distcode),
    (m = (1 << E.lenbits) - 1),
    (_ = (1 << E.distbits) - 1));
  e: do {
    (h < 15 && ((u += M[n++] << h), (h += 8), (u += M[n++] << h), (h += 8)), (v = p[u & m]));
    t: for (;;) {
      if (((w = v >>> 24), (u >>>= w), (h -= w), (w = (v >>> 16) & 255), w === 0))
        C[r++] = v & 65535;
      else if (w & 16) {
        ((b = v & 65535),
          (w &= 15),
          w &&
            (h < w && ((u += M[n++] << h), (h += 8)),
            (b += u & ((1 << w) - 1)),
            (u >>>= w),
            (h -= w)),
          h < 15 && ((u += M[n++] << h), (h += 8), (u += M[n++] << h), (h += 8)),
          (v = g[u & _]));
        n: for (;;) {
          if (((w = v >>> 24), (u >>>= w), (h -= w), (w = (v >>> 16) & 255), w & 16)) {
            if (
              ((O = v & 65535),
              (w &= 15),
              h < w && ((u += M[n++] << h), (h += 8), h < w && ((u += M[n++] << h), (h += 8))),
              (O += u & ((1 << w) - 1)),
              O > a)
            ) {
              ((e.msg = 'invalid distance too far back'), (E.mode = jo));
              break e;
            }
            if (((u >>>= w), (h -= w), (w = r - o), O > w)) {
              if (((w = O - w), w > l && E.sane)) {
                ((e.msg = 'invalid distance too far back'), (E.mode = jo));
                break e;
              }
              if (((A = 0), (k = d), f === 0)) {
                if (((A += c - w), w < b)) {
                  b -= w;
                  do C[r++] = d[A++];
                  while (--w);
                  ((A = r - O), (k = C));
                }
              } else if (f < w) {
                if (((A += c + f - w), (w -= f), w < b)) {
                  b -= w;
                  do C[r++] = d[A++];
                  while (--w);
                  if (((A = 0), f < b)) {
                    ((w = f), (b -= w));
                    do C[r++] = d[A++];
                    while (--w);
                    ((A = r - O), (k = C));
                  }
                }
              } else if (((A += f - w), w < b)) {
                b -= w;
                do C[r++] = d[A++];
                while (--w);
                ((A = r - O), (k = C));
              }
              for (; b > 2;) ((C[r++] = k[A++]), (C[r++] = k[A++]), (C[r++] = k[A++]), (b -= 3));
              b && ((C[r++] = k[A++]), b > 1 && (C[r++] = k[A++]));
            } else {
              A = r - O;
              do ((C[r++] = C[A++]), (C[r++] = C[A++]), (C[r++] = C[A++]), (b -= 3));
              while (b > 2);
              b && ((C[r++] = C[A++]), b > 1 && (C[r++] = C[A++]));
            }
          } else if ((w & 64) === 0) {
            v = g[(v & 65535) + (u & ((1 << w) - 1))];
            continue n;
          } else {
            ((e.msg = 'invalid distance code'), (E.mode = jo));
            break e;
          }
          break;
        }
      } else if ((w & 64) === 0) {
        v = p[(v & 65535) + (u & ((1 << w) - 1))];
        continue t;
      } else if (w & 32) {
        E.mode = Tv;
        break e;
      } else {
        ((e.msg = 'invalid literal/length code'), (E.mode = jo));
        break e;
      }
      break;
    }
  } while (n < i && r < s);
  ((b = h >> 3),
    (n -= b),
    (h -= b << 3),
    (u &= (1 << h) - 1),
    (e.next_in = n),
    (e.next_out = r),
    (e.avail_in = n < i ? 5 + (i - n) : 5 - (n - i)),
    (e.avail_out = r < s ? 257 + (s - r) : 257 - (r - s)),
    (E.hold = u),
    (E.bits = h));
}
var No = 15,
  Ah = 852,
  Fh = 592,
  Dh = 0,
  jl = 1,
  Eh = 2,
  zv = new Uint16Array([
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
    163, 195, 227, 258, 0, 0,
  ]),
  Bv = new Uint8Array([
    16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20, 20,
    21, 21, 21, 21, 16, 199, 75,
  ]),
  jv = new Uint16Array([
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
    3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
  ]),
  Nv = new Uint8Array([
    16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 26,
    27, 27, 28, 28, 29, 29, 64, 64,
  ]),
  pr = (e, t, n, i, r, o, s, a) => {
    let c = a.bits,
      l = 0,
      f = 0,
      d = 0,
      u = 0,
      h = 0,
      p = 0,
      g = 0,
      m = 0,
      _ = 0,
      v = 0,
      w,
      b,
      O,
      A,
      k,
      M = null,
      C,
      E = new Uint16Array(16),
      P = new Uint16Array(16),
      z = null,
      j,
      G,
      $;
    for (l = 0; l <= No; l++) E[l] = 0;
    for (f = 0; f < i; f++) E[t[n + f]]++;
    for (h = c, u = No; u >= 1 && E[u] === 0; u--);
    if ((h > u && (h = u), u === 0))
      return ((r[o++] = 20971520), (r[o++] = 20971520), (a.bits = 1), 0);
    for (d = 1; d < u && E[d] === 0; d++);
    for (h < d && (h = d), m = 1, l = 1; l <= No; l++)
      if (((m <<= 1), (m -= E[l]), m < 0)) return -1;
    if (m > 0 && (e === Dh || u !== 1)) return -1;
    for (P[1] = 0, l = 1; l < No; l++) P[l + 1] = P[l] + E[l];
    for (f = 0; f < i; f++) t[n + f] !== 0 && (s[P[t[n + f]]++] = f);
    if (
      (e === Dh
        ? ((M = z = s), (C = 20))
        : e === jl
          ? ((M = zv), (z = Bv), (C = 257))
          : ((M = jv), (z = Nv), (C = 0)),
      (v = 0),
      (f = 0),
      (l = d),
      (k = o),
      (p = h),
      (g = 0),
      (O = -1),
      (_ = 1 << h),
      (A = _ - 1),
      (e === jl && _ > Ah) || (e === Eh && _ > Fh))
    )
      return 1;
    for (;;) {
      ((j = l - g),
        s[f] + 1 < C
          ? ((G = 0), ($ = s[f]))
          : s[f] >= C
            ? ((G = z[s[f] - C]), ($ = M[s[f] - C]))
            : ((G = 96), ($ = 0)),
        (w = 1 << (l - g)),
        (b = 1 << p),
        (d = b));
      do ((b -= w), (r[k + (v >> g) + b] = (j << 24) | (G << 16) | $ | 0));
      while (b !== 0);
      for (w = 1 << (l - 1); v & w;) w >>= 1;
      if ((w !== 0 ? ((v &= w - 1), (v += w)) : (v = 0), f++, --E[l] === 0)) {
        if (l === u) break;
        l = t[n + s[f]];
      }
      if (l > h && (v & A) !== O) {
        for (
          g === 0 && (g = h), k += d, p = l - g, m = 1 << p;
          p + g < u && ((m -= E[p + g]), !(m <= 0));
        )
          (p++, (m <<= 1));
        if (((_ += 1 << p), (e === jl && _ > Ah) || (e === Eh && _ > Fh))) return 1;
        ((O = v & A), (r[O] = (h << 24) | (p << 16) | (k - o) | 0));
      }
    }
    return (v !== 0 && (r[k + v] = ((l - g) << 24) | 4194304), (a.bits = h), 0);
  },
  Vv = 0,
  vp = 1,
  xp = 2,
  Wo = 16180,
  Lh = 16181,
  Ph = 16182,
  Uh = 16183,
  Th = 16184,
  Rh = 16185,
  zh = 16186,
  Bh = 16187,
  jh = 16188,
  Nh = 16189,
  Xo = 16190,
  un = 16191,
  Nl = 16192,
  Vh = 16193,
  Vl = 16194,
  Gh = 16195,
  $h = 16196,
  Hh = 16197,
  Xh = 16198,
  Vo = 16199,
  Go = 16200,
  Wh = 16201,
  Zh = 16202,
  Kh = 16203,
  qh = 16204,
  Yh = 16205,
  Gl = 16206,
  Jh = 16207,
  Qh = 16208,
  De = 16209,
  Jl = 16210,
  kp = 16211,
  Gv = 852,
  $v = 592;
var ep = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24),
  Hv = class {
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
  Si = e => {
    if (!e) return 1;
    let t = e.state;
    return !t || t.strm !== e || t.mode < Wo || t.mode > kp ? 1 : 0;
  },
  Xv = e => {
    if (Si(e)) return -2;
    let t = e.state;
    return (
      (e.total_in = e.total_out = t.total = 0),
      (e.msg = ''),
      t.wrap && (e.adler = t.wrap & 1),
      (t.mode = Wo),
      (t.last = 0),
      (t.havedict = 0),
      (t.flags = -1),
      (t.dmax = 32768),
      (t.head = null),
      (t.hold = 0),
      (t.bits = 0),
      (t.lencode = t.lendyn = new Int32Array(Gv)),
      (t.distcode = t.distdyn = new Int32Array($v)),
      (t.sane = 1),
      (t.back = -1),
      0
    );
  },
  Sp = e => {
    if (Si(e)) return -2;
    let t = e.state;
    return ((t.wsize = 0), (t.whave = 0), (t.wnext = 0), Xv(e));
  },
  Wv = (e, t) => {
    let n;
    if (Si(e)) return -2;
    let i = e.state;
    return (
      t < 0 ? ((n = 0), (t = -t)) : ((n = (t >> 4) + 5), t < 48 && (t &= 15)),
      t && (t < 8 || t > 15)
        ? -2
        : (i.window !== null && i.wbits !== t && (i.window = null),
          (i.wrap = n),
          (i.wbits = t),
          Sp(e))
    );
  },
  Zv = (e, t) => {
    if (!e) return -2;
    let n = new Hv();
    ((e.state = n), (n.strm = e), (n.window = null), (n.mode = Wo));
    let i = Wv(e, t);
    return (i !== 0 && (e.state = null), i);
  };
var tp = !0,
  $l,
  Hl,
  Kv = e => {
    if (tp) {
      (($l = new Int32Array(512)), (Hl = new Int32Array(32)));
      let t = 0;
      for (; t < 144;) e.lens[t++] = 8;
      for (; t < 256;) e.lens[t++] = 9;
      for (; t < 280;) e.lens[t++] = 7;
      for (; t < 288;) e.lens[t++] = 8;
      for (pr(vp, e.lens, 0, 288, $l, 0, e.work, { bits: 9 }), t = 0; t < 32;) e.lens[t++] = 5;
      (pr(xp, e.lens, 0, 32, Hl, 0, e.work, { bits: 5 }), (tp = !1));
    }
    ((e.lencode = $l), (e.lenbits = 9), (e.distcode = Hl), (e.distbits = 5));
  },
  Ip = (e, t, n, i) => {
    let r,
      o = e.state;
    return (
      o.window === null && (o.window = new Uint8Array(1 << o.wbits)),
      o.wsize === 0 && ((o.wsize = 1 << o.wbits), (o.wnext = 0), (o.whave = 0)),
      i >= o.wsize
        ? (o.window.set(t.subarray(n - o.wsize, n), 0), (o.wnext = 0), (o.whave = o.wsize))
        : ((r = o.wsize - o.wnext),
          r > i && (r = i),
          o.window.set(t.subarray(n - i, n - i + r), o.wnext),
          (i -= r),
          i
            ? (o.window.set(t.subarray(n - i, n), 0), (o.wnext = i), (o.whave = o.wsize))
            : ((o.wnext += r),
              o.wnext === o.wsize && (o.wnext = 0),
              o.whave < o.wsize && (o.whave += r))),
      0
    );
  },
  Xl = (e, t) => {
    let n,
      i,
      r,
      o,
      s,
      a,
      c,
      l,
      f,
      d,
      u,
      h,
      p,
      g,
      m = 0,
      _,
      v,
      w,
      b,
      O,
      A,
      k,
      M,
      C = new Uint8Array(4),
      E,
      P,
      z = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
    if (Si(e) || !e.output || (!e.input && e.avail_in !== 0)) return -2;
    ((n = e.state),
      n.mode === un && (n.mode = Nl),
      (s = e.next_out),
      (r = e.output),
      (c = e.avail_out),
      (o = e.next_in),
      (i = e.input),
      (a = e.avail_in),
      (l = n.hold),
      (f = n.bits),
      (d = a),
      (u = c),
      (M = 0));
    e: for (;;)
      switch (n.mode) {
        case Wo:
          if (n.wrap === 0) {
            n.mode = Nl;
            break;
          }
          for (; f < 16;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if (n.wrap & 2 && l === 35615) {
            (n.wbits === 0 && (n.wbits = 15),
              (n.check = 0),
              (C[0] = l & 255),
              (C[1] = (l >>> 8) & 255),
              (n.check = Ot(n.check, C, 2, 0)),
              (l = 0),
              (f = 0),
              (n.mode = Lh));
            break;
          }
          if ((n.head && (n.head.done = !1), !(n.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)) {
            ((e.msg = 'incorrect header check'), (n.mode = De));
            break;
          }
          if ((l & 15) !== 8) {
            ((e.msg = 'unknown compression method'), (n.mode = De));
            break;
          }
          if (
            ((l >>>= 4),
            (f -= 4),
            (k = (l & 15) + 8),
            n.wbits === 0 && (n.wbits = k),
            k > 15 || k > n.wbits)
          ) {
            ((e.msg = 'invalid window size'), (n.mode = De));
            break;
          }
          ((n.dmax = 1 << n.wbits),
            (n.flags = 0),
            (e.adler = n.check = 1),
            (n.mode = l & 512 ? Nh : un),
            (l = 0),
            (f = 0));
          break;
        case Lh:
          for (; f < 16;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if (((n.flags = l), (n.flags & 255) !== 8)) {
            ((e.msg = 'unknown compression method'), (n.mode = De));
            break;
          }
          if (n.flags & 57344) {
            ((e.msg = 'unknown header flags set'), (n.mode = De));
            break;
          }
          (n.head && (n.head.text = (l >> 8) & 1),
            n.flags & 512 &&
              n.wrap & 4 &&
              ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (n.check = Ot(n.check, C, 2, 0))),
            (l = 0),
            (f = 0),
            (n.mode = Ph));
        case Ph:
          for (; f < 32;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          (n.head && (n.head.time = l >>> 0),
            n.flags & 512 &&
              n.wrap & 4 &&
              ((C[0] = l & 255),
              (C[1] = (l >>> 8) & 255),
              (C[2] = (l >>> 16) & 255),
              (C[3] = (l >>> 24) & 255),
              (n.check = Ot(n.check, C, 4, 0))),
            (l = 0),
            (f = 0),
            (n.mode = Uh));
        case Uh:
          for (; f < 16;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          (n.head && ((n.head.xflags = l & 255), (n.head.os = l >> 8)),
            n.flags & 512 &&
              n.wrap & 4 &&
              ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (n.check = Ot(n.check, C, 2, 0))),
            (l = 0),
            (f = 0),
            (n.mode = Th));
        case Th:
          if (n.flags & 1024) {
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.length = l),
              n.head && (n.head.extra_len = l),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (n.check = Ot(n.check, C, 2, 0))),
              (l = 0),
              (f = 0));
          } else n.head && (n.head.extra = null);
          n.mode = Rh;
        case Rh:
          if (
            n.flags & 1024 &&
            ((h = n.length),
            h > a && (h = a),
            h &&
              (n.head &&
                ((k = n.head.extra_len - n.length),
                n.head.extra || (n.head.extra = new Uint8Array(n.head.extra_len)),
                n.head.extra.set(i.subarray(o, o + h), k)),
              n.flags & 512 && n.wrap & 4 && (n.check = Ot(n.check, i, h, o)),
              (a -= h),
              (o += h),
              (n.length -= h)),
            n.length)
          )
            break e;
          ((n.length = 0), (n.mode = zh));
        case zh:
          if (n.flags & 2048) {
            if (a === 0) break e;
            h = 0;
            do
              ((k = i[o + h++]),
                n.head &&
                  k &&
                  n.length < 65536 &&
                  ((n.head.name += String.fromCharCode(k)), n.length++));
            while (k && h < a);
            if (
              (n.flags & 512 && n.wrap & 4 && (n.check = Ot(n.check, i, h, o)),
              (a -= h),
              (o += h),
              k)
            )
              break e;
          } else n.head && (n.head.name = null);
          ((n.length = 0), (n.mode = Bh));
        case Bh:
          if (n.flags & 4096) {
            if (a === 0) break e;
            h = 0;
            do
              ((k = i[o + h++]),
                n.head &&
                  k &&
                  n.length < 65536 &&
                  ((n.head.comment += String.fromCharCode(k)), n.length++));
            while (k && h < a);
            if (
              (n.flags & 512 && n.wrap & 4 && (n.check = Ot(n.check, i, h, o)),
              (a -= h),
              (o += h),
              k)
            )
              break e;
          } else n.head && (n.head.comment = null);
          n.mode = jh;
        case jh:
          if (n.flags & 512) {
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (n.wrap & 4 && l !== (n.check & 65535)) {
              ((e.msg = 'header crc mismatch'), (n.mode = De));
              break;
            }
            ((l = 0), (f = 0));
          }
          (n.head && ((n.head.hcrc = (n.flags >> 9) & 1), (n.head.done = !0)),
            (e.adler = n.check = 0),
            (n.mode = un));
          break;
        case Nh:
          for (; f < 32;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          ((e.adler = n.check = ep(l)), (l = 0), (f = 0), (n.mode = Xo));
        case Xo:
          if (n.havedict === 0)
            return (
              (e.next_out = s),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = a),
              (n.hold = l),
              (n.bits = f),
              2
            );
          ((e.adler = n.check = 1), (n.mode = un));
        case un:
          if (t === 5 || t === 6) break e;
        case Nl:
          if (n.last) {
            ((l >>>= f & 7), (f -= f & 7), (n.mode = Gl));
            break;
          }
          for (; f < 3;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          switch (((n.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
            case 0:
              n.mode = Vh;
              break;
            case 1:
              if ((Kv(n), (n.mode = Vo), t === 6)) {
                ((l >>>= 2), (f -= 2));
                break e;
              }
              break;
            case 2:
              n.mode = $h;
              break;
            case 3:
              ((e.msg = 'invalid block type'), (n.mode = De));
          }
          ((l >>>= 2), (f -= 2));
          break;
        case Vh:
          for (l >>>= f & 7, f -= f & 7; f < 32;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
            ((e.msg = 'invalid stored block lengths'), (n.mode = De));
            break;
          }
          if (((n.length = l & 65535), (l = 0), (f = 0), (n.mode = Vl), t === 6)) break e;
        case Vl:
          n.mode = Gh;
        case Gh:
          if (((h = n.length), h)) {
            if ((h > a && (h = a), h > c && (h = c), h === 0)) break e;
            (r.set(i.subarray(o, o + h), s),
              (a -= h),
              (o += h),
              (c -= h),
              (s += h),
              (n.length -= h));
            break;
          }
          n.mode = un;
          break;
        case $h:
          for (; f < 14;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if (
            ((n.nlen = (l & 31) + 257),
            (l >>>= 5),
            (f -= 5),
            (n.ndist = (l & 31) + 1),
            (l >>>= 5),
            (f -= 5),
            (n.ncode = (l & 15) + 4),
            (l >>>= 4),
            (f -= 4),
            n.nlen > 286 || n.ndist > 30)
          ) {
            ((e.msg = 'too many length or distance symbols'), (n.mode = De));
            break;
          }
          ((n.have = 0), (n.mode = Hh));
        case Hh:
          for (; n.have < n.ncode;) {
            for (; f < 3;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.lens[z[n.have++]] = l & 7), (l >>>= 3), (f -= 3));
          }
          for (; n.have < 19;) n.lens[z[n.have++]] = 0;
          if (
            ((n.lencode = n.lendyn),
            (n.lenbits = 7),
            (E = { bits: n.lenbits }),
            (M = pr(Vv, n.lens, 0, 19, n.lencode, 0, n.work, E)),
            (n.lenbits = E.bits),
            M)
          ) {
            ((e.msg = 'invalid code lengths set'), (n.mode = De));
            break;
          }
          ((n.have = 0), (n.mode = Xh));
        case Xh:
          for (; n.have < n.nlen + n.ndist;) {
            for (
              ;
              (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
                (_ = m >>> 24),
                (v = (m >>> 16) & 255),
                (w = m & 65535),
                !(_ <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (w < 16) ((l >>>= _), (f -= _), (n.lens[n.have++] = w));
            else {
              if (w === 16) {
                for (P = _ + 2; f < P;) {
                  if (a === 0) break e;
                  (a--, (l += i[o++] << f), (f += 8));
                }
                if (((l >>>= _), (f -= _), n.have === 0)) {
                  ((e.msg = 'invalid bit length repeat'), (n.mode = De));
                  break;
                }
                ((k = n.lens[n.have - 1]), (h = 3 + (l & 3)), (l >>>= 2), (f -= 2));
              } else if (w === 17) {
                for (P = _ + 3; f < P;) {
                  if (a === 0) break e;
                  (a--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= _), (f -= _), (k = 0), (h = 3 + (l & 7)), (l >>>= 3), (f -= 3));
              } else {
                for (P = _ + 7; f < P;) {
                  if (a === 0) break e;
                  (a--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= _), (f -= _), (k = 0), (h = 11 + (l & 127)), (l >>>= 7), (f -= 7));
              }
              if (n.have + h > n.nlen + n.ndist) {
                ((e.msg = 'invalid bit length repeat'), (n.mode = De));
                break;
              }
              for (; h--;) n.lens[n.have++] = k;
            }
          }
          if (n.mode === De) break;
          if (n.lens[256] === 0) {
            ((e.msg = 'invalid code -- missing end-of-block'), (n.mode = De));
            break;
          }
          if (
            ((n.lenbits = 9),
            (E = { bits: n.lenbits }),
            (M = pr(vp, n.lens, 0, n.nlen, n.lencode, 0, n.work, E)),
            (n.lenbits = E.bits),
            M)
          ) {
            ((e.msg = 'invalid literal/lengths set'), (n.mode = De));
            break;
          }
          if (
            ((n.distbits = 6),
            (n.distcode = n.distdyn),
            (E = { bits: n.distbits }),
            (M = pr(xp, n.lens, n.nlen, n.ndist, n.distcode, 0, n.work, E)),
            (n.distbits = E.bits),
            M)
          ) {
            ((e.msg = 'invalid distances set'), (n.mode = De));
            break;
          }
          if (((n.mode = Vo), t === 6)) break e;
        case Vo:
          n.mode = Go;
        case Go:
          if (a >= 6 && c >= 258) {
            ((e.next_out = s),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = a),
              (n.hold = l),
              (n.bits = f),
              Rv(e, u),
              (s = e.next_out),
              (r = e.output),
              (c = e.avail_out),
              (o = e.next_in),
              (i = e.input),
              (a = e.avail_in),
              (l = n.hold),
              (f = n.bits),
              n.mode === un && (n.back = -1));
            break;
          }
          for (
            n.back = 0;
            (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
              (_ = m >>> 24),
              (v = (m >>> 16) & 255),
              (w = m & 65535),
              !(_ <= f);
          ) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if (v && (v & 240) === 0) {
            for (
              b = _, O = v, A = w;
              (m = n.lencode[A + ((l & ((1 << (b + O)) - 1)) >> b)]),
                (_ = m >>> 24),
                (v = (m >>> 16) & 255),
                (w = m & 65535),
                !(b + _ <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= b), (f -= b), (n.back += b));
          }
          if (((l >>>= _), (f -= _), (n.back += _), (n.length = w), v === 0)) {
            n.mode = Yh;
            break;
          }
          if (v & 32) {
            ((n.back = -1), (n.mode = un));
            break;
          }
          if (v & 64) {
            ((e.msg = 'invalid literal/length code'), (n.mode = De));
            break;
          }
          ((n.extra = v & 15), (n.mode = Wh));
        case Wh:
          if (n.extra) {
            for (P = n.extra; f < P;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.length += l & ((1 << n.extra) - 1)),
              (l >>>= n.extra),
              (f -= n.extra),
              (n.back += n.extra));
          }
          ((n.was = n.length), (n.mode = Zh));
        case Zh:
          for (
            ;
            (m = n.distcode[l & ((1 << n.distbits) - 1)]),
              (_ = m >>> 24),
              (v = (m >>> 16) & 255),
              (w = m & 65535),
              !(_ <= f);
          ) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if ((v & 240) === 0) {
            for (
              b = _, O = v, A = w;
              (m = n.distcode[A + ((l & ((1 << (b + O)) - 1)) >> b)]),
                (_ = m >>> 24),
                (v = (m >>> 16) & 255),
                (w = m & 65535),
                !(b + _ <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= b), (f -= b), (n.back += b));
          }
          if (((l >>>= _), (f -= _), (n.back += _), v & 64)) {
            ((e.msg = 'invalid distance code'), (n.mode = De));
            break;
          }
          ((n.offset = w), (n.extra = v & 15), (n.mode = Kh));
        case Kh:
          if (n.extra) {
            for (P = n.extra; f < P;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.offset += l & ((1 << n.extra) - 1)),
              (l >>>= n.extra),
              (f -= n.extra),
              (n.back += n.extra));
          }
          if (n.offset > n.dmax) {
            ((e.msg = 'invalid distance too far back'), (n.mode = De));
            break;
          }
          n.mode = qh;
        case qh:
          if (c === 0) break e;
          if (((h = u - c), n.offset > h)) {
            if (((h = n.offset - h), h > n.whave && n.sane)) {
              ((e.msg = 'invalid distance too far back'), (n.mode = De));
              break;
            }
            (h > n.wnext ? ((h -= n.wnext), (p = n.wsize - h)) : (p = n.wnext - h),
              h > n.length && (h = n.length),
              (g = n.window));
          } else ((g = r), (p = s - n.offset), (h = n.length));
          (h > c && (h = c), (c -= h), (n.length -= h));
          do r[s++] = g[p++];
          while (--h);
          n.length === 0 && (n.mode = Go);
          break;
        case Yh:
          if (c === 0) break e;
          ((r[s++] = n.length), c--, (n.mode = Go));
          break;
        case Gl:
          if (n.wrap) {
            for (; f < 32;) {
              if (a === 0) break e;
              (a--, (l |= i[o++] << f), (f += 8));
            }
            if (
              ((u -= c),
              (e.total_out += u),
              (n.total += u),
              n.wrap & 4 &&
                u &&
                (e.adler = n.check = n.flags ? Ot(n.check, r, u, s - u) : Ho(n.check, r, u, s - u)),
              (u = c),
              n.wrap & 4 && (n.flags ? l : ep(l)) !== n.check)
            ) {
              ((e.msg = 'incorrect data check'), (n.mode = De));
              break;
            }
            ((l = 0), (f = 0));
          }
          n.mode = Jh;
        case Jh:
          if (n.wrap && n.flags) {
            for (; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (n.wrap & 4 && l !== (n.total & 4294967295)) {
              ((e.msg = 'incorrect length check'), (n.mode = De));
              break;
            }
            ((l = 0), (f = 0));
          }
          n.mode = Qh;
        case Qh:
          M = 1;
          break e;
        case De:
          M = -3;
          break e;
        case Jl:
          return -4;
        case kp:
        default:
          return -2;
      }
    return (
      (e.next_out = s),
      (e.avail_out = c),
      (e.next_in = o),
      (e.avail_in = a),
      (n.hold = l),
      (n.bits = f),
      (n.wsize || (u !== e.avail_out && n.mode < De && (n.mode < Gl || t !== 4))) &&
      Ip(e, e.output, e.next_out, u - e.avail_out)
        ? ((n.mode = Jl), -4)
        : ((d -= e.avail_in),
          (u -= e.avail_out),
          (e.total_in += d),
          (e.total_out += u),
          (n.total += u),
          n.wrap & 4 &&
            u &&
            (e.adler = n.check =
              n.flags ? Ot(n.check, r, u, e.next_out - u) : Ho(n.check, r, u, e.next_out - u)),
          (e.data_type =
            n.bits +
            (n.last ? 64 : 0) +
            (n.mode === un ? 128 : 0) +
            (n.mode === Vo || n.mode === Vl ? 256 : 0)),
          ((d === 0 && u === 0) || t === 4) && M === 0 && (M = -5),
          M)
    );
  },
  np = e => {
    if (Si(e)) return -2;
    let t = e.state;
    return (t.window && (t.window = null), (e.state = null), 0);
  };
var ip = (e, t) => {
    let n = t.length,
      i,
      r,
      o;
    return Si(e) || ((i = e.state), i.wrap !== 0 && i.mode !== Xo)
      ? -2
      : i.mode === Xo && ((r = 1), (r = Ho(r, t, n, 0)), r !== i.check)
        ? -3
        : ((o = Ip(e, t, n, n)), o ? ((i.mode = Jl), -4) : ((i.havedict = 1), 0));
  },
  qv = class {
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
var Yv = e => {
  let t = new Uint8Array(e.reduce((i, r) => i + r.length, 0)),
    n = 0;
  for (let i of e) (t.set(i, n), (n += i.length));
  return t;
};
var rp = Object.prototype.toString,
  Jv = { chunkSize: 1024 * 64, windowBits: 15, raw: !1, dictionary: new Uint8Array(0) },
  Qv = class {
    constructor(e = {}) {
      qt(this, 'options');
      qt(this, 'err');
      qt(this, 'msg');
      qt(this, 'ended');
      qt(this, 'started');
      qt(this, 'chunks');
      qt(this, 'strm');
      qt(this, 'result');
      this.options = Object.assign({}, Jv, e);
      let t = this.options;
      (t.raw &&
        t.windowBits >= 0 &&
        t.windowBits < 16 &&
        ((t.windowBits = -t.windowBits), t.windowBits === 0 && (t.windowBits = -15)),
        t.windowBits >= 0 && t.windowBits < 16 && !e.windowBits && (t.windowBits += 32),
        t.windowBits > 15 && t.windowBits < 48 && (t.windowBits & 15) === 0 && (t.windowBits |= 15),
        (this.err = 0),
        (this.msg = ''),
        (this.ended = !1),
        (this.started = !1),
        (this.chunks = []),
        (this.result = new Uint8Array(0)),
        (this.strm = new qv()),
        (this.strm.avail_out = 0));
      let n = Zv(this.strm, t.windowBits);
      if (n !== 0) throw new Error(Rl[n]);
      rp.call(t.dictionary) === '[object ArrayBuffer]' &&
        (t.dictionary = new Uint8Array(t.dictionary));
      let i = t.dictionary;
      if (t.raw && i.length && ((n = ip(this.strm, i)), n !== 0)) throw new Error(Rl[n]);
    }
    push(e, t = !1) {
      let n = this.strm,
        i = this.options.chunkSize,
        r,
        o,
        s;
      if (this.ended) return this.err === 0;
      for (
        typeof t == 'number' ? (o = t) : (o = t === !0 ? 4 : 0),
          rp.call(e) === '[object ArrayBuffer]' ? (n.input = new Uint8Array(e)) : (n.input = e),
          n.next_in = 0,
          n.avail_in = n.input.length,
          this.started || ((this.started = !0), this.onStart(n));
        ;
      ) {
        if (
          (n.avail_out === 0 &&
            ((n.output = new Uint8Array(i)), (n.next_out = 0), (n.avail_out = i)),
          (r = Xl(n, o)),
          r === 2)
        ) {
          let a = this.options.dictionary;
          a.length && ((r = ip(n, a)), r === 0 ? (r = Xl(n, o)) : r === -3 && (r = 2));
        }
        for (
          ;
          n.avail_in > 0 &&
          r === 1 &&
          n.state.wrap & 2 &&
          n.state.flags !== 0 &&
          n.input[n.next_in] !== 0;
        )
          (Sp(n), (r = Xl(n, o)));
        if (r === -2 || r === -3 || r === 2 || r === -4) break;
        if (
          ((s = n.avail_out),
          n.next_out &&
            (n.avail_out === 0 || r === 1 || o > 0) &&
            (this.onData(
              n.output.length === n.next_out ? n.output : n.output.subarray(0, n.next_out)
            ),
            (n.avail_out = 0),
            (n.next_out = 0)),
          !((r === 0 || r === -5) && s === 0))
        ) {
          if (r === 1) {
            r = np(this.strm);
            break;
          }
          if (n.avail_in === 0) {
            if (o === 4) {
              ((r = np(this.strm)), r === 0 && (r = -5));
              break;
            }
            return !0;
          }
        }
      }
      return (
        (this.err = r),
        (this.msg = n.msg || Rl[r]),
        (this.ended = !0),
        this.onEnd(r),
        r === 0
      );
    }
    onStart(e) {}
    onData(e) {
      this.chunks.push(e);
    }
    onEnd(e) {
      (e === 0 && (this.result = Yv(this.chunks)), (this.chunks = []));
    }
  };
function Mp(e, t = {}) {
  let n = new Qv(t);
  if ((n.push(e, !0), n.err)) throw new Error(n.msg);
  let i = n.result;
  return t.toText ? new TextDecoder().decode(i) : i;
}
async function Op(e) {
  let t = new DataView(e.buffer, e.byteOffset, e.byteLength),
    n = t.getUint32(16),
    i = t.getUint32(20);
  if (!n || !i || n * i > 15e7) throw new Error('Embedded PNG exceeds the preview limit');
  let r = new Blob([new Uint8Array(e)], { type: 'image/png' }),
    o = await createImageBitmap(r);
  try {
    let a = new OffscreenCanvas(o.width, o.height).getContext('2d');
    if (!a) throw new Error('Native PNG preview canvas unavailable');
    a.drawImage(o, 0, 0);
    let c = a.getImageData(0, 0, o.width, o.height);
    return { width: o.width, height: o.height, data: new Uint8Array(c.data.buffer) };
  } finally {
    o.close();
  }
}
async function Cp(e, t) {
  let n = [];
  for (let i of e) n.push(await t(i));
  return n;
}
var Pp = [
    { id: 'normal', label: 'Normal', arithmetic: !1 },
    { id: 'multiply', label: 'Multiply', arithmetic: !1 },
    { id: 'screen', label: 'Screen', arithmetic: !1 },
    { id: 'overlay', label: 'Overlay', arithmetic: !1 },
    { id: 'darken', label: 'Darken', arithmetic: !1 },
    { id: 'lighten', label: 'Lighten', arithmetic: !1 },
    { id: 'difference', label: 'Difference', arithmetic: !1 },
    { id: 'exclusion', label: 'Exclusion', arithmetic: !1 },
    { id: 'add', label: 'Add', arithmetic: !0 },
    { id: 'subtract', label: 'Subtract', arithmetic: !0 },
    { id: 'raw-difference', label: 'Difference (raw)', arithmetic: !0 },
    { id: 'raw-multiply', label: 'Multiply (raw)', arithmetic: !0 },
    { id: 'divide', label: 'Divide', arithmetic: !0 },
    { id: 'min', label: 'Darken (min)', arithmetic: !0 },
    { id: 'max', label: 'Lighten (max)', arithmetic: !0 },
    { id: 'average', label: 'Average', arithmetic: !0 },
    { id: 'mask', label: 'Brightness Mask', arithmetic: !1, mask: !0 },
  ],
  e2 = new Set(Pp.map(e => e.id)),
  ac = new Set(Pp.filter(e => e.arithmetic).map(e => e.id)),
  t2 = new Set([
    'normal',
    'multiply',
    'screen',
    'overlay',
    'darken',
    'lighten',
    'difference',
    'exclusion',
  ]);
function n2(e, t) {
  if (!t) return !0;
  let n = t.threshold ?? 0;
  switch (t.op) {
    case 'gt':
      return e > n;
    case 'ge':
      return e >= n;
    case 'lt':
      return e < n;
    case 'le':
      return e <= n;
    case 'eq':
      return e === n;
    case 'isfinite':
      return Number.isFinite(e);
    case 'isnan':
      return !Number.isFinite(e);
    default:
      return !0;
  }
}
function i2(e, t, n) {
  switch (n) {
    case 'add':
      return e + t;
    case 'subtract':
      return e - t;
    case 'difference':
    case 'raw-difference':
      return Math.abs(e - t);
    case 'raw-multiply':
      return e * t;
    case 'divide':
      return t === 0 ? NaN : e / t;
    case 'min':
      return Math.min(e, t);
    case 'max':
      return Math.max(e, t);
    case 'average':
      return (e + t) * 0.5;
    default:
      return t;
  }
}
function r2(e, t, n, i = 1) {
  let r = Number.isFinite(i) && i > 0 ? i : 1;
  switch (n) {
    case 'multiply':
      return (e * t) / r;
    case 'screen':
      return r - ((r - e) * (r - t)) / r;
    case 'overlay':
      return e <= r * 0.5 ? (2 * e * t) / r : r - (2 * (r - e) * (r - t)) / r;
    case 'darken':
      return Math.min(e, t);
    case 'lighten':
      return Math.max(e, t);
    case 'difference':
      return Math.abs(e - t);
    case 'exclusion':
      return e + t - (2 * e * t) / r;
    default:
      return t;
  }
}
function Xt(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : Number.isFinite(e) && Number.isFinite(t) ? e + (t - e) * n : NaN;
}
function Nn(e, t, n, i, r) {
  return i <= 0 || n >= 1
    ? t
    : !Number.isFinite(e) || !Number.isFinite(t)
      ? NaN
      : (t * n + e * i * (1 - n)) / r;
}
function Up(e, t, n, i, r, o, s) {
  if (r <= 0) return t;
  if (n === 'normal') return Nn(e, t, i, r, o);
  if (!Number.isFinite(e) || !Number.isFinite(t)) return NaN;
  let a = r2(e, t, n, s);
  return ((1 - i) * r * e + (1 - r) * i * t + r * i * a) / o;
}
function gr(e, t, n, i, r) {
  let o = t[n] > 0,
    s = r === 4 ? 3 : r;
  for (let a = 0; a < s; a++) e[i + a] = NaN;
  return ((t[n] = 1), r === 4 && (e[i + 3] = 1), o ? 0 : 1);
}
function o2(e) {
  return e.some(t => ac.has(t.blendMode ?? 'normal'))
    ? e.some(t => t.channels >= 3)
      ? 3
      : 1
    : e.some(t => t.channels === 2 || t.channels === 4)
      ? 4
      : e.some(t => t.channels >= 3)
        ? 3
        : 1;
}
function s2(e, t, n, i, r, o = 1) {
  let s = (n * e.width + t) * e.channels,
    a = e.data;
  if (e.channels === 1) {
    let c = a[s] * o;
    for (let l = 0; l < i; l++) r[l] = l === 3 ? e.typeMax || 1 : c;
  } else if (e.channels === 2) {
    let c = a[s] * o;
    for (let l = 0; l < i; l++) r[l] = l === 3 ? a[s + 1] : c;
  } else
    for (let c = 0; c < i; c++) {
      let l = a[s + Math.min(c, e.channels - 1)];
      r[c] = c === 3 ? l : l * o;
    }
}
function a2(e, t, n, i, r, o, s, a, c, l, f, d, u, h) {
  let p = e.data,
    g = e.channels,
    m = d >= 1,
    _ = h / (e.typeMax || h);
  if (i === 4 && g <= 2) {
    for (let v = s; v < c; v++) {
      let w = v * r + o,
        b = w * 4,
        O = ((v - f) * e.width + (o - l)) * g;
      for (let A = o; A < a; A++, w++, b += 4, O += g) {
        let k = g === 2 ? Number(p[O + 1]) / (e.typeMax || h) : 1;
        if (!Number.isFinite(k)) {
          u += gr(t, n, w, b, 4);
          continue;
        }
        let M = Math.max(0, Math.min(1, k * d));
        if (M <= 0) continue;
        let C = Number(p[O]) * _,
          E = n[w],
          P = M + E * (1 - M);
        (E <= 0
          ? ((t[b] = t[b + 1] = t[b + 2] = C), u++)
          : ((t[b] = Nn(t[b], C, M, E, P)),
            (t[b + 1] = Nn(t[b + 1], C, M, E, P)),
            (t[b + 2] = Nn(t[b + 2], C, M, E, P))),
          (n[w] = P),
          (t[b + 3] = P));
      }
    }
    return u;
  }
  if (i === 4 && g >= 3) {
    for (let v = s; v < c; v++) {
      let w = v * r + o,
        b = w * 4,
        O = ((v - f) * e.width + (o - l)) * g;
      for (let A = o; A < a; A++, w++, b += 4, O += g) {
        let k = g === 4 ? Number(p[O + 3]) / (e.typeMax || 255) : 1;
        if (!Number.isFinite(k)) {
          u += gr(t, n, w, b, 4);
          continue;
        }
        let M = Math.max(0, Math.min(1, k * d));
        if (M <= 0) continue;
        let C = n[w],
          E = M + C * (1 - M),
          P = p[O] * _,
          z = p[O + 1] * _,
          j = p[O + 2] * _;
        (C <= 0
          ? ((t[b] = P), (t[b + 1] = z), (t[b + 2] = j), u++)
          : ((t[b] = Nn(t[b], P, M, C, E)),
            (t[b + 1] = Nn(t[b + 1], z, M, C, E)),
            (t[b + 2] = Nn(t[b + 2], j, M, C, E))),
          (n[w] = E),
          (t[b + 3] = E));
      }
    }
    return u;
  }
  if (i === 1 && g === 1) {
    for (let v = s; v < c; v++) {
      let w = v * r + o,
        b = (v - f) * e.width + (o - l);
      for (let O = o; O < a; O++, w++, b++) {
        let A = p[b] * _;
        n[w] ? (t[w] = Xt(t[w], A, d)) : ((t[w] = A), (n[w] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && g === 1) {
    for (let v = s; v < c; v++) {
      let w = v * r + o,
        b = w * 3,
        O = (v - f) * e.width + (o - l);
      for (let A = o; A < a; A++, w++, b += 3, O++) {
        let k = p[O] * _;
        n[w]
          ? m
            ? ((t[b] = k), (t[b + 1] = k), (t[b + 2] = k))
            : ((t[b] = Xt(t[b], k, d)),
              (t[b + 1] = Xt(t[b + 1], k, d)),
              (t[b + 2] = Xt(t[b + 2], k, d)))
          : ((t[b] = k), (t[b + 1] = k), (t[b + 2] = k), (n[w] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && g === 4) {
    for (let v = s; v < c; v++) {
      let w = v * r + o,
        b = w * 3,
        O = ((v - f) * e.width + (o - l)) * 4;
      for (let A = o; A < a; A++, w++, b += 3, O += 4) {
        let k = Number(p[O + 3]) / (e.typeMax || 255);
        if (!Number.isFinite(k)) {
          u += gr(t, n, w, b, 3);
          continue;
        }
        let M = Math.max(0, Math.min(1, k * d));
        if (M <= 0) continue;
        let C = p[O] * _,
          E = p[O + 1] * _,
          P = p[O + 2] * _;
        n[w]
          ? ((t[b] = Xt(t[b], C, M)),
            (t[b + 1] = Xt(t[b + 1], E, M)),
            (t[b + 2] = Xt(t[b + 2], P, M)))
          : ((t[b] = C), (t[b + 1] = E), (t[b + 2] = P), (n[w] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && g >= 3)
    for (let v = s; v < c; v++) {
      let w = v * r + o,
        b = w * 3,
        O = ((v - f) * e.width + (o - l)) * g;
      for (let A = o; A < a; A++, w++, b += 3, O += g) {
        let k = p[O] * _,
          M = p[O + 1] * _,
          C = p[O + 2] * _;
        n[w]
          ? m
            ? ((t[b] = k), (t[b + 1] = M), (t[b + 2] = C))
            : ((t[b] = Xt(t[b], k, d)),
              (t[b + 1] = Xt(t[b + 1], M, d)),
              (t[b + 2] = Xt(t[b + 2], C, d)))
          : ((t[b] = k), (t[b + 1] = M), (t[b + 2] = C), (n[w] = 1), u++);
      }
    }
  return u;
}
function l2(e, t, n, i, r, o, s) {
  let a = e.data,
    c = e.typeMax || s,
    l = s / c;
  for (let f = 0, d = 0; f < n.length; f++, d += 4) {
    let u = Math.max(0, Math.min(1, (Number(a[d + 3]) / c) * r));
    if (!Number.isFinite(u)) {
      o += gr(t, n, f, d, 4);
      continue;
    }
    if (u <= 0) continue;
    let h = n[f],
      p = u + h * (1 - u);
    if (h <= 0) ((t[d] = a[d] * l), (t[d + 1] = a[d + 1] * l), (t[d + 2] = a[d + 2] * l), o++);
    else
      for (let g = 0; g < 3; g++) {
        let m = Number(a[d + g]) * l,
          _ = t[d + g];
        t[d + g] = Up(_, m, i, u, h, p, s);
      }
    ((n[f] = p), (t[d + 3] = p));
  }
  return o;
}
function lc(e, t, n) {
  let i = e.rasterMask;
  if (!i) return 1;
  let r = t - Math.round(i.offsetX ?? e.offsetX ?? 0),
    o = n - Math.round(i.offsetY ?? e.offsetY ?? 0);
  if (r < 0 || o < 0 || r >= i.width || o >= i.height) return i.invert ? 1 : 0;
  let s = Math.max(1, i.channels ?? 1),
    a = Number(i.data[(o * i.width + r) * s]),
    c = Number.isFinite(a) ? a / (i.typeMax || 255) : 0;
  return ((c = Math.max(0, Math.min(1, c))), i.invert ? 1 - c : c);
}
function Tp(e, t, n) {
  let i = t - Math.round(e.offsetX ?? 0),
    r = n - Math.round(e.offsetY ?? 0);
  if (i < 0 || r < 0 || i >= e.width || r >= e.height || !e.data) return 0;
  let o = (r * e.width + i) * e.channels,
    s = lc(e, t, n) * Math.max(0, Math.min(1, e.opacity ?? 1));
  if (s <= 0) return 0;
  let a =
    e.channels === 2 || e.channels === 4
      ? Number(e.data[o + e.channels - 1]) / (e.typeMax || 255)
      : 1;
  return Number.isFinite(a) ? Math.max(0, Math.min(1, a * s)) : NaN;
}
function c2(e, t, n) {
  let i = new Float32Array(t * n),
    r = Math.max(0, Math.round(e.offsetX ?? 0)),
    o = Math.max(0, Math.round(e.offsetY ?? 0)),
    s = Math.min(t, Math.round(e.offsetX ?? 0) + e.width),
    a = Math.min(n, Math.round(e.offsetY ?? 0) + e.height);
  for (let c = o; c < a; c++) for (let l = r; l < s; l++) i[c * t + l] = Tp(e, l, c);
  return i;
}
var Ap = new WeakMap(),
  Zo = { groupHits: 0, groupMisses: 0, clippingHits: 0, clippingMisses: 0 };
function Rp(e, t, n, i, r = new Set()) {
  let o = e.filter(a => (a.parentId || void 0) === i),
    s = [];
  for (let a of o) {
    if (a.kind !== 'group') {
      (a.data || (a.kind === 'adjustment' && a.adjustment)) && s.push(a);
      continue;
    }
    let c = a.id || '';
    if (!c || r.has(c)) continue;
    let l = new Set(r);
    l.add(c);
    let f = Rp(e, t, n, c, l),
      d = f.map(p => Bp(p)),
      u = Ap.get(a),
      h;
    (u && u.width === t && u.height === n && jp(u.snapshots, d)
      ? (Zo.groupHits++, (h = u.surface))
      : (Zo.groupMisses++,
        (h = Np(f, t, n)),
        Ap.set(a, { snapshots: d, width: t, height: n, surface: h })),
      s.push({
        ...a,
        kind: 'raster',
        parentId: void 0,
        data: h.data,
        width: t,
        height: n,
        channels: h.channels,
        isFloat: h.isFloat,
        typeMax: h.typeMax,
        offsetX: a.offsetX ?? 0,
        offsetY: a.offsetY ?? 0,
      }));
  }
  return s;
}
function f2(e, t) {
  let n = e
    .filter(i => Number.isFinite(i.input) && Number.isFinite(i.output))
    .sort((i, r) => i.input - r.input)
    .filter((i, r, o) => r === 0 || i.input !== o[r - 1].input);
  if (!n.length) return t;
  if (t <= n[0].input) return n[0].output;
  for (let i = 1; i < n.length; i++)
    if (t <= n[i].input) {
      let r = n[i - 1],
        o = n[i],
        s = o.input - r.input;
      if (!s) return o.output;
      let a = n[Math.max(0, i - 2)],
        c = n[Math.min(n.length - 1, i + 1)],
        l = (_, v) => (v.output - _.output) / Math.max(1e-6, v.input - _.input),
        f = l(r, o),
        d = i === 1 ? f : (l(a, r) + f) / 2,
        u = i === n.length - 1 ? f : (f + l(o, c)) / 2;
      ((!f || d * f < 0) && (d = 0), (!f || u * f < 0) && (u = 0));
      let h = (t - r.input) / s,
        p = h * h,
        g = p * h,
        m =
          (2 * g - 3 * p + 1) * r.output +
          (g - 2 * p + h) * s * d +
          (-2 * g + 3 * p) * o.output +
          (g - p) * s * u;
      return Math.max(Math.min(r.output, o.output), Math.min(Math.max(r.output, o.output), m));
    }
  return n[n.length - 1].output;
}
function Fp(e, t, n) {
  if (!t) return e;
  if (Array.isArray(t)) return (f2(t, (e * 255) / n) * n) / 255;
  let i = (e * 255) / n,
    r = t.shadowInput ?? 0,
    o = t.highlightInput ?? 255,
    s = Math.max(0.01, t.midtoneInput ?? 1),
    a = Math.max(0, Math.min(1, (i - r) / Math.max(1e-6, o - r))),
    c = t.shadowOutput ?? 0,
    l = t.highlightOutput ?? 255;
  return ((c + Math.pow(a, 1 / s) * (l - c)) * n) / 255;
}
function sc(e, t, n) {
  let i = Math.max(e, t, n),
    r = Math.min(e, t, n),
    o = i - r,
    s = 0,
    a = (i + r) / 2;
  o && (s = 60 * (i === e ? ((t - n) / o) % 6 : i === t ? (n - e) / o + 2 : (e - t) / o + 4));
  let c = o ? o / (1 - Math.abs(2 * a - 1)) : 0;
  return [(s + 360) % 360, c, a];
}
function u2(e, t, n) {
  let i = (1 - Math.abs(2 * n - 1)) * t,
    r = i * (1 - Math.abs(((e / 60) % 2) - 1)),
    o = n - i / 2,
    [s, a, c] =
      e < 60
        ? [i, r, 0]
        : e < 120
          ? [r, i, 0]
          : e < 180
            ? [0, i, r]
            : e < 240
              ? [0, r, i]
              : e < 300
                ? [r, 0, i]
                : [i, 0, r];
  return [s + o, a + o, c + o];
}
function zp(e, t) {
  let n = Math.abs(((e - t + 540) % 360) - 180);
  return n <= 30 ? 1 : n >= 60 ? 0 : (60 - n) / 30;
}
var Dp = new WeakMap();
function d2(e, t) {
  if (e.type === 'hue/saturation') return h2(e);
  let n = Dp.get(e);
  n || ((n = new Map()), Dp.set(e, n));
  let i = n.get(t);
  if (i) return i;
  let r;
  return (
    e.type === 'levels' || e.type === 'curves'
      ? (r = {
          kind: 'lut',
          tables: ['red', 'green', 'blue'].map(a => {
            let c = new Float32Array(256);
            for (let l = 0; l < 256; l++) {
              let f = (l * t) / 255;
              c[l] = Fp(Fp(f, e.rgb, t), e[a], t);
            }
            return c;
          }),
        })
      : (r = { kind: 'direct', value: e }),
    n.set(t, r),
    r
  );
}
function Ep(e, t) {
  if (!e) return null;
  let n = ['a', 'b', 'c', 'd'].every(a => Number.isFinite(e[a])),
    i = 0,
    r = 0,
    o = 0,
    s = 0;
  if (n) {
    for (i = e.a, r = e.b, o = e.c, s = e.d; r < i;) r += 360;
    for (; o < r;) o += 360;
    for (; s < o;) s += 360;
  }
  return {
    hue: e.hue || 0,
    saturationStep: (e.saturation || 0) / 100,
    lightnessStep: (e.lightness || 0) / 100,
    center: t,
    configured: n,
    a: i,
    b: r,
    c: o,
    d: s,
  };
}
function h2(e) {
  let t =
      e.colorize && e.colorizeEnabled !== !1
        ? {
            hue: (e.colorize.hue + 360) % 360,
            saturation: Math.max(0, Math.min(1, e.colorize.saturation / 100)),
            delta: Math.max(-1, Math.min(1, e.colorize.lightness / 100)),
          }
        : null,
    n = [
      ['reds', 0],
      ['yellows', 60],
      ['greens', 120],
      ['cyans', 180],
      ['blues', 240],
      ['magentas', 300],
    ],
    i = [];
  for (let [r, o] of n) {
    let s = Ep(e[r], o);
    s && i.push(s);
  }
  return { kind: 'hue', colorize: t, master: Ep(e.master, 0), bands: i };
}
function p2(e, t) {
  if (!t.configured) return zp(e, t.center);
  let n = t.a,
    i = t.b,
    r = t.c,
    o = t.d,
    s = 0;
  for (let a = e - 360; a <= e + 720; a += 360)
    a < n ||
      a > o ||
      (s = Math.max(
        s,
        a < i ? (a - n) / Math.max(1e-6, i - n) : a <= r ? 1 : (o - a) / Math.max(1e-6, o - r)
      ));
  return Math.max(0, Math.min(1, s));
}
function g2(e, t, n) {
  let i = Math.max(0, Math.min(255, (t * 255) / n)),
    r = Math.floor(i),
    o = Math.min(255, r + 1),
    s = i - r;
  return e[r] + (e[o] - e[r]) * s;
}
function Wt(e) {
  return Math.max(0, Math.min(1, e));
}
function _2(e, t, n = !1) {
  let i = [
      { position: 0, color: { r: 0, g: 0, b: 0 } },
      { position: 1, color: { r: 255, g: 255, b: 255 } },
    ],
    r = (e?.length ? e : i)
      .map(a => ({ ...a, position: Wt(a.position) }))
      .sort((a, c) => a.position - c.position),
    o = n ? 1 - t : t;
  if (o <= r[0].position) {
    let a = r[0].color;
    return [a.r / 255, a.g / 255, a.b / 255];
  }
  for (let a = 1; a < r.length; a++)
    if (o <= r[a].position) {
      let c = r[a - 1],
        l = r[a],
        f = (o - c.position) / Math.max(1e-6, l.position - c.position);
      return [
        c.color.r + (l.color.r - c.color.r) * f,
        c.color.g + (l.color.g - c.color.g) * f,
        c.color.b + (l.color.b - c.color.b) * f,
      ].map(d => d / 255);
    }
  let s = r[r.length - 1].color;
  return [s.r / 255, s.g / 255, s.b / 255];
}
function m2(e, t, n, i) {
  let r = t,
    o = n,
    s = i,
    a = () => 0.2126 * r + 0.7152 * o + 0.0722 * s;
  if (e.type === 'brightness/contrast') {
    let c = (e.brightness || 0) / 100,
      l = Math.max(-0.99, Math.min(0.99, (e.contrast || 0) / 100)),
      f = (1 + l) / (1 - l);
    ((r = (r - 0.5) * f + 0.5 + c), (o = (o - 0.5) * f + 0.5 + c), (s = (s - 0.5) * f + 0.5 + c));
  } else if (e.type === 'exposure') {
    let c = Math.pow(2, e.exposure || 0),
      l = e.offset || 0,
      f = Math.max(0.01, e.gamma ?? 1);
    ((r = Math.pow(Math.max(0, r * c + l), 1 / f)),
      (o = Math.pow(Math.max(0, o * c + l), 1 / f)),
      (s = Math.pow(Math.max(0, s * c + l), 1 / f)));
  } else if (e.type === 'invert') ((r = 1 - r), (o = 1 - o), (s = 1 - s));
  else if (e.type === 'channel mixer') {
    let c = (l, f) => {
      let d = l || f;
      return (
        (r * (d.red ?? 0)) / 100 +
        (o * (d.green ?? 0)) / 100 +
        (s * (d.blue ?? 0)) / 100 +
        (d.constant ?? 0) / 100
      );
    };
    e.monochrome
      ? (r = o = s = c(e.gray, { red: 40, green: 40, blue: 20 }))
      : ([r, o, s] = [
          c(e.red, { red: 100 }),
          c(e.green, { green: 100 }),
          c(e.blue, { blue: 100 }),
        ]);
  } else if (e.type === 'color balance') {
    let c = sc(r, o, s)[2],
      l = a(),
      f = [
        { value: e.shadows, weight: Wt((0.5 - l) * 2) },
        { value: e.midtones, weight: 1 - Math.abs(l - 0.5) * 2 },
        { value: e.highlights, weight: Wt((l - 0.5) * 2) },
      ];
    for (let { value: d, weight: u } of f)
      d &&
        u > 0 &&
        ((r += ((d.cyanRed || 0) / 100) * u),
        (o += ((d.magentaGreen || 0) / 100) * u),
        (s += ((d.yellowBlue || 0) / 100) * u));
    if (e.preserveLuminosity) {
      let [d, u] = sc(Wt(r), Wt(o), Wt(s));
      [r, o, s] = u2(d, u, c);
    }
  } else if (e.type === 'black & white') {
    let [c, l] = sc(r, o, s),
      f = [0, 60, 120, 180, 240, 300],
      d = [
        e.reds ?? 40,
        e.yellows ?? 60,
        e.greens ?? 40,
        e.cyans ?? 60,
        e.blues ?? 20,
        e.magentas ?? 80,
      ],
      u = 0,
      h = 0;
    for (let g = 0; g < f.length; g++) {
      let m = zp(c, f[g]);
      ((u += d[g] * m), (h += m));
    }
    r = o = s = a() + (((h ? u / h : 50) - 50) / 100) * l * 0.5;
  } else if (e.type === 'threshold') r = o = s = a() * 255 >= (e.level ?? 128) ? 1 : 0;
  else if (e.type === 'posterize') {
    let c = Math.max(2, Math.min(255, Math.round(e.levels ?? 4))),
      l = f => Math.round(f * (c - 1)) / (c - 1);
    ((r = l(r)), (o = l(o)), (s = l(s)));
  } else e.type === 'gradient map' && ([r, o, s] = _2(e.stops, Wt(a()), e.reverse));
  return [Wt(r), Wt(o), Wt(s)];
}
function b2(e, t, n, i, r, o) {
  let s = n === 4 ? 3 : n;
  if (i.kind === 'lut') {
    for (let a = 0; a < s; a++) {
      let c = e[t + a],
        l = g2(i.tables[Math.min(a, 2)], c, r);
      e[t + a] = c + (l - c) * o;
    }
    return;
  }
  if (i.kind === 'direct') {
    if (s >= 3) {
      let a = e[t],
        c = e[t + 1],
        l = e[t + 2],
        f = m2(i.value, a / r, c / r, l / r);
      ((e[t] = a + (f[0] * r - a) * o),
        (e[t + 1] = c + (f[1] * r - c) * o),
        (e[t + 2] = l + (f[2] * r - l) * o));
    }
    return;
  }
  if (s >= 3) {
    let a = e[t],
      c = e[t + 1],
      l = e[t + 2],
      f = a / r,
      d = c / r,
      u = l / r,
      h = Math.max(f, d, u),
      p = Math.min(f, d, u),
      g = h - p,
      m = 0,
      _ = (h + p) / 2;
    g && (m = 60 * (h === f ? ((d - u) / g) % 6 : h === d ? (u - f) / g + 2 : (f - d) / g + 4));
    let v = g ? g / (1 - Math.abs(2 * _ - 1)) : 0;
    if (((m = (m + 360) % 360), i.colorize)) {
      ((m = i.colorize.hue), (v = i.colorize.saturation));
      let z = i.colorize.delta;
      _ = z < 0 ? _ * (1 + z) : _ + (1 - _) * z;
    } else {
      let z = m,
        j = i.master;
      j &&
        ((m = (m + j.hue * 1 + 360) % 360),
        (v = Math.max(0, Math.min(1, v + j.saturationStep * 1))),
        (_ = Math.max(0, Math.min(1, _ + j.lightnessStep * 1))));
      let G = i.bands;
      for (let $ = 0; $ < G.length; $++) {
        let Q = G[$],
          ee = p2(z, Q);
        ee <= 0 ||
          ((m = (m + Q.hue * ee + 360) % 360),
          (v = Math.max(0, Math.min(1, v + Q.saturationStep * ee))),
          (_ = Math.max(0, Math.min(1, _ + Q.lightnessStep * ee))));
      }
    }
    let w = (1 - Math.abs(2 * _ - 1)) * v,
      b = w * (1 - Math.abs(((m / 60) % 2) - 1)),
      O = _ - w / 2,
      A,
      k,
      M;
    m < 60
      ? ((A = w), (k = b), (M = 0))
      : m < 120
        ? ((A = b), (k = w), (M = 0))
        : m < 180
          ? ((A = 0), (k = w), (M = b))
          : m < 240
            ? ((A = 0), (k = b), (M = w))
            : m < 300
              ? ((A = b), (k = 0), (M = w))
              : ((A = w), (k = 0), (M = b));
    let C = (A + O) * r,
      E = (k + O) * r,
      P = (M + O) * r;
    ((e[t] = a + (C - a) * o), (e[t + 1] = c + (E - c) * o), (e[t + 2] = l + (P - l) * o));
  }
}
var Lp = new WeakMap();
function Bp(e, t = !1) {
  return {
    id: e.id,
    data: e.data,
    adjustment: e.adjustment,
    visible: t ? !0 : e.visible,
    opacity: t ? 1 : e.opacity,
    blendMode: t ? 'normal' : e.blendMode,
    offsetX: e.offsetX,
    offsetY: e.offsetY,
    clipped: t ? !1 : e.clipped,
    width: e.width,
    height: e.height,
    channels: e.channels,
    isFloat: e.isFloat,
    typeMax: e.typeMax,
    maskCondition: e.maskCondition,
    mask: e.rasterMask,
    maskData: e.rasterMask?.data,
  };
}
function jp(e, t) {
  if (e.length !== t.length) return !1;
  for (let n = 0; n < e.length; n++) {
    let i = e[n],
      r = t[n];
    if (
      i.id !== r.id ||
      i.data !== r.data ||
      i.adjustment !== r.adjustment ||
      i.visible !== r.visible ||
      i.opacity !== r.opacity ||
      i.blendMode !== r.blendMode ||
      i.offsetX !== r.offsetX ||
      i.offsetY !== r.offsetY ||
      i.clipped !== r.clipped ||
      i.width !== r.width ||
      i.height !== r.height ||
      i.channels !== r.channels ||
      i.isFloat !== r.isFloat ||
      i.typeMax !== r.typeMax ||
      i.maskCondition !== r.maskCondition ||
      i.mask !== r.mask ||
      i.maskData !== r.maskData
    )
      return !1;
  }
  return !0;
}
function y2(e, t, n) {
  let i = [];
  for (let r = 0; r < e.length;) {
    let o = e[r];
    if (o.clipped || !o.data) {
      (i.push(o), r++);
      continue;
    }
    let s = r + 1;
    for (; s < e.length && e[s].clipped;) s++;
    if (s === r + 1) {
      (i.push(o), r++);
      continue;
    }
    let a = e.slice(r, s),
      c = a.map((d, u) => Bp(d, u === 0)),
      l = Lp.get(o),
      f;
    if (l && l.width === t && l.height === n && jp(l.snapshots, c))
      (Zo.clippingHits++, (f = l.surface));
    else {
      Zo.clippingMisses++;
      let d = { ...o, visible: !0, opacity: 1, blendMode: 'normal', clipped: !1 };
      ((f = Vp([d, ...a.slice(1)], t, n)),
        Lp.set(o, { snapshots: c, width: t, height: n, surface: f }));
    }
    (i.push({
      ...o,
      data: f.data,
      width: t,
      height: n,
      channels: f.channels,
      isFloat: f.isFloat,
      typeMax: f.typeMax,
      offsetX: 0,
      offsetY: 0,
      rasterMask: void 0,
      clipped: !1,
    }),
      (r = s));
  }
  return i;
}
function Np(e, t, n) {
  return Vp(y2(e, t, n), t, n);
}
function Vp(e, t, n) {
  let i = e.filter(
      _ =>
        _ &&
        _.visible !== !1 &&
        (_.opacity ?? 1) > 0 &&
        (_.data || (_.kind === 'adjustment' && _.adjustment))
    ),
    r = i.length ? o2(i) : 1,
    o = i.find(_ => _.data)?.typeMax ?? 1,
    s = t * n,
    a = new Float32Array(s * r);
  r !== 4 && a.fill(NaN);
  let c = new Float32Array(s),
    l = new Float32Array(r),
    f = 0,
    d = null;
  for (let _ = 0; _ < i.length; _++) {
    let v = i[_],
      w = Math.round(v.offsetX ?? 0),
      b = Math.round(v.offsetY ?? 0),
      O = Math.max(0, Math.min(1, v.opacity ?? 1)),
      A = e2.has(v.blendMode ?? 'normal') ? (v.blendMode ?? 'normal') : 'normal',
      k = ac.has(A),
      M = t2.has(A),
      C = A === 'mask',
      E = Math.max(0, w),
      P = Math.max(0, b),
      z = Math.min(t, w + v.width),
      j = Math.min(n, b + v.height),
      G = v.clipped ? d : null;
    if (!(v.clipped && !G)) {
      if (v.kind === 'adjustment' && v.adjustment) {
        let $ = o,
          Q = d2(v.adjustment, $);
        for (let ee = 0; ee < n; ee++)
          for (let ue = 0; ue < t; ue++) {
            let B = ee * t + ue;
            if (!c[B]) continue;
            let T = G ? (G[B] > 0 ? 1 : 0) : 1,
              R = O * lc(v, ue, ee) * T;
            R > 0 && b2(a, B * r, r, Q, $, R);
          }
        continue;
      }
      if (A === 'normal' && !v.rasterMask && !v.clipped)
        f = a2(v, a, c, r, t, E, P, z, j, w, b, O, f, o);
      else if (
        M &&
        r === 4 &&
        v.channels === 4 &&
        !v.rasterMask &&
        !v.clipped &&
        w === 0 &&
        b === 0 &&
        v.width === t &&
        v.height === n
      )
        f = l2(v, a, c, A, O, f, o);
      else
        for (let $ = P; $ < j; $++) {
          let Q = $ - b;
          for (let ee = E; ee < z; ee++) {
            let ue = ee - w,
              B = $ * t + ee,
              T = B * r,
              R = !k && !C ? o / (v.typeMax || o) : 1;
            if ((s2(v, ue, Q, r, l, R), C)) {
              let Me = v.channels >= 3 ? 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] : l[0];
              if (c[B] && !n2(Me, v.maskCondition)) {
                for (let Ee = 0; Ee < r; Ee++) a[T + Ee] = r === 4 ? 0 : NaN;
                ((c[B] = 0), f--);
              }
              continue;
            }
            let Z = lc(v, ee, $),
              V = G ? G[B] : 1;
            if (k) {
              let Me = O * Z * V;
              if (Me <= 0) continue;
              if (!c[B]) {
                for (let Ee = 0; Ee < r; Ee++) a[T + Ee] = l[Ee];
                ((c[B] = 1), f++);
                continue;
              }
              for (let Ee = 0; Ee < r; Ee++) {
                let Ke = a[T + Ee],
                  lt = i2(Ke, l[Ee], A);
                a[T + Ee] =
                  Me >= 1
                    ? lt
                    : Number.isFinite(lt) && Number.isFinite(Ke)
                      ? Ke + (lt - Ke) * Me
                      : NaN;
              }
              continue;
            }
            if (!M) continue;
            let q = Tp(v, ee, $);
            if (q <= 0 || V <= 0) continue;
            if (!Number.isFinite(q) || !Number.isFinite(V)) {
              f += gr(a, c, B, T, r);
              continue;
            }
            let te = q * V;
            if (te <= 0) continue;
            let Y = c[B],
              oe = te + Y * (1 - te),
              he = r === 4 ? 3 : r;
            for (let Me = 0; Me < he; Me++) {
              let Ee = l[Me],
                Ke = a[T + Me];
              a[T + Me] = Up(Ke, Ee, A, te, Y, oe, o);
            }
            (Y || f++, (c[B] = oe), r === 4 && (a[T + 3] = oe));
          }
        }
      v.clipped || (d = i[_ + 1]?.clipped ? c2(v, t, n) : null);
    }
  }
  let u = i.some(_ => _.isFloat) || i.some(_ => ac.has(_.blendMode ?? 'normal')),
    h = o;
  if (r === 4) for (let _ = 0; _ < s; _++) a[_ * 4 + 3] *= h;
  let p = 1 / 0,
    g = -1 / 0,
    m = r === 4 ? 3 : r;
  for (let _ = 0; _ < s; _++)
    if (c[_])
      for (let v = 0; v < m; v++) {
        let w = a[_ * r + v];
        Number.isFinite(w) && ((p = Math.min(p, w)), (g = Math.max(g, w)));
      }
  return (
    p === 1 / 0 && ((p = 0), (g = 0)),
    {
      data: a,
      width: t,
      height: n,
      channels: r,
      isFloat: u,
      typeMax: h,
      stats: { min: p, max: g },
      coveredCount: f,
    }
  );
}
function _r(e, t, n) {
  return Np(Rp(e, t, n), t, n);
}
var w2 = 15e7,
  Jp = 600 * 1024 * 1024,
  Gp = 512 * 1024 * 1024,
  $p = 768 * 1024 * 1024,
  cc = [137, 80, 78, 71, 13, 10, 26, 10],
  Hp = !1;
function v2() {
  Hp ||
    ((0, yr.initializeCanvas)(
      (e, t) => ({ width: e, height: t }),
      (e, t) => ({ width: e, height: t, data: new Uint8ClampedArray(e * t * 4) })
    ),
    (Hp = !0));
}
function wr(e, t, n = 4) {
  if (!Number.isSafeInteger(e) || !Number.isSafeInteger(t) || e <= 0 || t <= 0)
    throw new Error(`Invalid preview dimensions: ${e}x${t}`);
  let i = e * t;
  if (!Number.isSafeInteger(i) || i > w2 || i * n > Jp)
    throw new Error(`Preview dimensions exceed the safety limit: ${e}x${t}`);
}
var x2 = null;
function Qp(e) {
  x2 = e;
}
var dc = Op;
function Mn(e, t) {
  let n = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return e.match(new RegExp(`\\b${n}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
}
function Mi(e) {
  return e ? new TextDecoder('utf-8', { fatal: !1 }).decode(e) : '';
}
function k2(e, t) {
  let n = 0;
  for (; t.exec(e);) n++;
  return n;
}
function eg(e) {
  return e.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, t => {
    let n = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
    if (n[t]) return n[t];
    let i = /^&#x([0-9a-f]+);$/i.exec(t),
      r = /^&#(\d+);$/.exec(t),
      o = i ? parseInt(i[1], 16) : r ? parseInt(r[1], 10) : NaN;
    return Number.isFinite(o) && o >= 0 && o <= 1114111 ? String.fromCodePoint(o) : t;
  });
}
function hc(e) {
  let t = {},
    n = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    i;
  for (; (i = n.exec(e));) t[i[1]] = eg(i[2] ?? i[3] ?? '');
  return t;
}
function S2(e) {
  let t = [],
    n = [],
    i = /<\s*(\/?)\s*(stack|layer)\b([^>]*?)(\/?)\s*>/gi,
    r,
    o = 0;
  for (; (r = i.exec(e));) {
    let s = r[1] === '/',
      a = r[2].toLowerCase();
    if (s) {
      a === 'stack' && n.length && n.pop();
      continue;
    }
    let c = { tag: a, attrs: hc(r[3]), children: [] };
    if (++o > 1e5) throw new Error('OpenRaster layer tree exceeds the node safety limit');
    let l = n[n.length - 1];
    if (((l ? l.children : t).push(c), a === 'stack' && r[4] !== '/')) {
      if (n.length >= 4096) throw new Error('OpenRaster group nesting exceeds the safety limit');
      n.push(c);
    }
  }
  return t.length === 1 && t[0].tag === 'stack' && !t[0].attrs.name ? t[0].children : t;
}
function Oi(e, t) {
  let n = Number(e);
  return Number.isFinite(n) ? n : t;
}
function I2(e) {
  return e !== 'hidden';
}
function tg(e) {
  if (!e || e === 'svg:src-over' || e === 'normal') return 'normal';
  let t = e.replace(/^svg:/, '').replace(/^krita:/, '');
  return (
    {
      multiply: 'multiply',
      screen: 'screen',
      overlay: 'overlay',
      darken: 'darken',
      'darken-only': 'darken',
      lighten: 'lighten',
      'lighten-only': 'lighten',
      difference: 'difference',
      exclusion: 'exclusion',
    }[t] || e
  );
}
function ng(e) {
  return tg(e);
}
function M2(e, t, n) {
  switch (n) {
    case 'multiply':
      return (e * t) / 255;
    case 'screen':
      return 255 - ((255 - e) * (255 - t)) / 255;
    case 'overlay':
      return e <= 127.5 ? (2 * e * t) / 255 : 255 - (2 * (255 - e) * (255 - t)) / 255;
    case 'darken':
      return Math.min(e, t);
    case 'lighten':
      return Math.max(e, t);
    case 'difference':
      return Math.abs(e - t);
    case 'exclusion':
      return e + t - (2 * e * t) / 255;
    default:
      return t;
  }
}
var O2 = new Set(['multiply', 'screen', 'overlay', 'darken', 'lighten', 'difference', 'exclusion']);
function C2(e, t, n, i = 'normal') {
  let r = Math.min(e.length, t.length) / 4,
    o = !O2.has(i);
  for (let s = 0; s < r; s++) {
    let a = s * 4,
      c = (t[a + 3] / 255) * n;
    if (c <= 0) continue;
    let l = e[a + 3] / 255,
      f = c + l * (1 - c);
    if (o && (l === 0 || c === 1)) {
      ((e[a] = t[a]),
        (e[a + 1] = t[a + 1]),
        (e[a + 2] = t[a + 2]),
        (e[a + 3] = Math.round(f * 255)));
      continue;
    }
    for (let d = 0; d < 3; d++) {
      let u = t[a + d],
        h = e[a + d],
        p = o ? u : M2(h, u, i);
      e[a + d] = f > 0 ? Math.round(((1 - c) * l * h + (1 - l) * c * u + l * c * p) / f) : 0;
    }
    e[a + 3] = Math.round(f * 255);
  }
}
function A2(e, t, n, i) {
  let r = new Uint8Array(e.length),
    o = Math.max(0, -i.x),
    s = Math.min(i.width, t - i.x);
  if (s <= o) return r;
  for (let a = 0; a < i.height; a++) {
    let c = i.y + a;
    if (c < 0 || c >= n) continue;
    let l = (a * i.width + o) * 4;
    r.set(i.data.subarray(l, l + (s - o) * 4), (c * t + i.x + o) * 4);
  }
  return r;
}
function F2(e, t) {
  let n = 0,
    i = 0,
    r = 0,
    o = Math.min(e.length, t.length) / 4;
  for (let s = 0; s < o; s++) {
    let a = !1;
    for (let c = 0; c < 4; c++) {
      let l = Math.abs(e[s * 4 + c] - t[s * 4 + c]);
      ((n += l), (i = Math.max(i, l)), a || (a = l > 1));
    }
    a && r++;
  }
  return {
    available: !0,
    meanAbsoluteError: o ? n / (o * 4) : 0,
    maxAbsoluteError: i,
    differentPixelRatio: o ? r / o : 0,
  };
}
function ig(e, t, n) {
  let i = e['tiff-visualizer/numeric-layers.json'];
  if (i)
    try {
      let r = JSON.parse(new TextDecoder().decode(i));
      if (r?.version !== 1 || !Array.isArray(r.layers))
        throw new Error('unsupported manifest version');
      let o = 0;
      for (let s of r.layers) {
        let a = t.find(u => u.sourcePath === s.sourcePath),
          c = e[s.dataPath];
        if (
          !a ||
          !c ||
          !Number.isInteger(s.width) ||
          !Number.isInteger(s.height) ||
          !Number.isInteger(s.channels) ||
          s.width <= 0 ||
          s.height <= 0 ||
          s.channels < 1 ||
          s.channels > 4
        )
          continue;
        let l = s.width * s.height * s.channels,
          f = c.slice().buffer,
          d;
        (s.storage === 'uint8'
          ? (d = new Uint8Array(f))
          : s.storage === 'uint16'
            ? (d = new Uint16Array(f))
            : s.storage === 'float64'
              ? (d = new Float64Array(f))
              : (d = new Float32Array(f)),
          d.length === l &&
            (Object.assign(a, {
              data: d,
              width: s.width,
              height: s.height,
              channels: s.channels,
              isFloat: s.isFloat,
              typeMax: s.typeMax,
              sourceNumericType: s.numericType,
              x: s.x,
              y: s.y,
              support: 'native',
            }),
            o++));
      }
      o &&
        n.push(
          `${o} high-precision raster layer${o === 1 ? '' : 's'} restored with exact TIFF Visualizer sample data`
        );
    } catch (r) {
      n.push(
        `TIFF Visualizer high-precision layer metadata could not be restored: ${r instanceof Error ? r.message : String(r)}`
      );
    }
}
async function D2(e, t, n, i, r, o, s = !1) {
  let a = S2(i),
    c = new Set(),
    l = M =>
      M.forEach(C => {
        (C.tag === 'layer' &&
          C.attrs.src &&
          c.add(C.attrs.src.replace(/\\/g, '/').replace(/^\.\//, '')),
          l(C.children));
      });
  l(a);
  let f = pc(e, M => c.has(M) || M.startsWith('tiff-visualizer/')),
    d = [],
    u = [];
  i.trim() || u.push('OpenRaster stack.xml is missing; only the integrated preview is available');
  let h = 0,
    p = new Set([
      'normal',
      'multiply',
      'screen',
      'overlay',
      'darken',
      'lighten',
      'difference',
      'exclusion',
    ]),
    g = async (M, C = [], E = [], P = void 0, z = 0, j = 0) =>
      Cp(M, async G => {
        let $ = `ora-node-${h++}`,
          Q = G.attrs.name || (G.tag === 'stack' ? 'Group' : `Layer ${h}`),
          ee = z + Math.trunc(Oi(G.attrs.x, 0)),
          ue = j + Math.trunc(Oi(G.attrs.y, 0)),
          B = Math.max(0, Math.min(1, Oi(G.attrs.opacity, 1))),
          T = I2(G.attrs.visibility),
          R = tg(G.attrs['composite-op']),
          Z = p.has(R) ? 'native' : 'approximate';
        p.has(R) ||
          u.push(`\u201C${Q}\u201D uses ${R}; reconstruction currently approximates it as normal`);
        let V = {
          id: $,
          name: Q,
          kind: G.tag === 'stack' ? 'group' : 'raster',
          support: Z,
          visible: T,
          opacity: B,
          blendMode: R,
          left: ee,
          top: ue,
        };
        if (G.tag === 'stack')
          return (
            d.push({
              nodeId: $,
              name: Q,
              sourcePath: '',
              kind: 'group',
              parentId: P,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: B,
              visible: T,
              blendMode: R,
              groupPath: C,
              groupIds: E,
              support: Z,
            }),
            (V.children = await g(G.children, [...C, Q], [...E, $], $, ee, ue)),
            V
          );
        let q = (G.attrs.src || '').replace(/\\/g, '/').replace(/^\.\//, ''),
          te = f[q];
        if (!te)
          return (
            (V.support = 'unsupported'),
            (V.warnings = [`Missing layer entry: ${q || '(none)'}`]),
            u.push(`Layer \u201C${Q}\u201D has no decodable source entry`),
            V
          );
        try {
          let Y = await dc(te);
          ((V.width = Y.width),
            (V.height = Y.height),
            d.push({
              nodeId: $,
              name: Q,
              sourcePath: q,
              kind: 'raster',
              parentId: P,
              data: Y.data,
              width: Y.width,
              height: Y.height,
              x: ee,
              y: ue,
              opacity: B,
              visible: T,
              blendMode: R,
              groupPath: C,
              groupIds: E,
              support: Z,
            }));
        } catch (Y) {
          ((V.support = 'unsupported'),
            (V.warnings = [Y instanceof Error ? Y.message : String(Y)]),
            u.push(`Layer \u201C${Q}\u201D could not be decoded`));
        }
        return V;
      }),
    m = await g(a);
  ig(f, d, u);
  let _ = new Map(d.map(M => [M.nodeId, M])),
    v = M => {
      let C = new Uint8Array(r * o * 4);
      for (let E of [...M].reverse()) {
        if (!E.visible || E.opacity <= 0) continue;
        let P =
          E.kind === 'group'
            ? v(E.children || [])
            : (() => {
                let z = _.get(E.id);
                return z ? A2(C, r, o, z) : new Uint8Array(C.length);
              })();
        C2(C, P, E.opacity, p.has(E.blendMode || 'normal') ? E.blendMode : 'normal');
      }
      return C;
    },
    w = v(m),
    b = !s && n.width === r && n.height === o,
    A =
      d.filter(M => M.kind !== 'group' && M.data).length === 0
        ? { available: !1 }
        : b
          ? F2(n.data, w)
          : { available: !0 };
  b &&
    (A.differentPixelRatio || 0) > 0.01 &&
    u.push(
      `Reconstruction differs from the integrated preview in ${((A.differentPixelRatio || 0) * 100).toFixed(2)}% of pixels`
    );
  let k = {
    format: 'ora',
    width: r,
    height: o,
    bitDepth: 8,
    colorMode: 'RGBA',
    previewKind: 'merged',
    previewIsAuthoritative: t === 'mergedimage.png' && (s || (n.width === r && n.height === o)),
    previewWidth: n.width,
    previewHeight: n.height,
    layerCount: d.length,
    root: m,
    warnings: u,
    reconstruction: A,
  };
  return {
    ...n,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    ...(s ? {} : { integratedData: n.data }),
    ...(d.length ? { reconstructedData: w } : {}),
    layerAssets: d,
    formatLabel: 'OpenRaster integrated preview',
    formatType: 'ora',
    document: k,
    metadata: {
      container: 'ZIP',
      previewEntry: t,
      previewAuthoritative: k.previewIsAuthoritative,
      layerCount: d.length,
      documentWidth: r,
      documentHeight: o,
      reconstructionMeanError: A.meanAbsoluteError ?? 0,
      reconstructionDifferentPixels: A.differentPixelRatio ?? 0,
      layersOnly: s,
    },
  };
}
function E2(e) {
  let t = [],
    n = [],
    i = /<\s*(\/?)\s*(layer|mask)\b([^>]*?)(\/?)\s*>/gi,
    r,
    o = 0;
  for (; (r = i.exec(e));) {
    let s = r[1] === '/',
      a = r[2].toLowerCase();
    if (s) {
      a === 'layer' && n.length && n.pop();
      continue;
    }
    if (++o > 1e5) throw new Error('Krita layer tree exceeds the node safety limit');
    let c = hc(r[3]);
    if (a === 'mask') {
      n[n.length - 1]?.masks.push(c);
      continue;
    }
    let l = { attrs: c, children: [], masks: [] },
      f = n[n.length - 1];
    ((f ? f.children : t).push(l), r[4] !== '/' && n.push(l));
  }
  return t;
}
function mt(e, t, n, i = '') {
  let r = n.replace(/\\/g, '/').replace(/^\/+/, '') + i;
  return (
    [`${t}/layers/${r}`, `layers/${r}`].find(s => !!e[s]) ||
    Object.keys(e).find(s => s.endsWith(`/layers/${r}`))
  );
}
function L2(e) {
  let t = {},
    n = /<(?:param|property)\b([^>]*)>([\s\S]*?)<\/(?:param|property)\s*>/gi,
    i,
    r = 0;
  for (; (i = n.exec(e));) {
    if (++r > 1e4) throw new Error('Filter configuration exceeds the parameter safety limit');
    let o = hc(i[1]).name;
    o && (t[o] = eg(i[2].replace(/<[^>]*>/g, '').trim()));
  }
  return t;
}
function We(e, t, n) {
  for (let i of t) {
    let r = Number(e[i]);
    if (Number.isFinite(r)) return r;
  }
  return n;
}
function Xp(e, t, n = !1) {
  for (let i of t) if (i in e) return /^(?:1|true|yes|on)$/i.test(e[i]);
  return n;
}
function Wp(e, t) {
  let n = (e || Mn(t, 'name') || '').toLowerCase().replace(/[^a-z0-9]+/g, ''),
    i = L2(t);
  if (n === 'levels') {
    let r = (i.lightness || '').split(';').map(Number),
      o =
        r.length >= 5 && r.every(Number.isFinite)
          ? r
          : [
              We(i, ['blackvalue'], 0) / 255,
              We(i, ['whitevalue'], 255) / 255,
              We(i, ['gammavalue'], 1),
              We(i, ['outblackvalue'], 0) / 255,
              We(i, ['outwhitevalue'], 255) / 255,
            ];
    return {
      type: 'levels',
      rgb: {
        shadowInput: o[0] * 255,
        highlightInput: o[1] * 255,
        midtoneInput: o[2],
        shadowOutput: o[3] * 255,
        highlightOutput: o[4] * 255,
      },
    };
  }
  if (['hsvadjustment', 'huesaturation', 'hsladjustment'].includes(n)) {
    let r = Xp(i, ['colorize']),
      o = {
        hue: We(i, ['h', 'hue'], 0),
        saturation: We(i, ['s', 'saturation'], r ? 100 : 0),
        lightness: We(i, ['v', 'l', 'lightness', 'value'], 0),
      };
    return r
      ? {
          type: 'hue/saturation',
          master: { hue: 0, saturation: 0, lightness: 0 },
          colorize: o,
          colorizeEnabled: !0,
        }
      : {
          type: 'hue/saturation',
          master: o,
          colorize: { hue: 0, saturation: 100, lightness: 0 },
          colorizeEnabled: !1,
        };
  }
  if (n === 'invert') return { type: 'invert' };
  if (n === 'threshold')
    return { type: 'threshold', level: We(i, ['threshold', 'level', 'value'], 128) };
  if (n === 'posterize')
    return { type: 'posterize', levels: We(i, ['steps', 'levels', 'value'], 4) };
  if (['brightnesscontrast', 'brightnessandcontrast'].includes(n))
    return {
      type: 'brightness/contrast',
      brightness: We(i, ['brightness'], 0),
      contrast: We(i, ['contrast'], 0),
    };
  if (n === 'colorbalance') {
    let r = o => ({
      cyanRed: We(i, [`${o}_cyan_red`, `${o}CyanRed`, `cyan_red_${o}`], 0),
      magentaGreen: We(i, [`${o}_magenta_green`, `${o}MagentaGreen`, `magenta_green_${o}`], 0),
      yellowBlue: We(i, [`${o}_yellow_blue`, `${o}YellowBlue`, `yellow_blue_${o}`], 0),
    });
    return {
      type: 'color balance',
      shadows: r('shadows'),
      midtones: r('midtones'),
      highlights: r('highlights'),
      preserveLuminosity: Xp(i, ['preserve_luminosity', 'preserveLuminosity'], !0),
    };
  }
}
function P2(e, t) {
  let n = new Uint8Array(t),
    i = 0,
    r = 0;
  for (; i < e.length && r < n.length;) {
    let o = e[i++];
    if (o < 32) {
      let c = o + 1;
      if (i + c > e.length || r + c > n.length) throw new Error('Invalid Krita LZF literal');
      (n.set(e.subarray(i, i + c), r), (i += c), (r += c));
      continue;
    }
    let s = o >> 5,
      a = r - ((o & 31) << 8) - 1;
    if (s === 7) {
      if (i >= e.length) throw new Error('Invalid Krita LZF length');
      s += e[i++];
    }
    if (i >= e.length) throw new Error('Invalid Krita LZF back-reference');
    if (((a -= e[i++]), (s += 2), a < 0 || r + s > n.length))
      throw new Error('Invalid Krita LZF range');
    for (let c = 0; c < s; c++) n[r++] = n[a++];
  }
  if (r !== t) throw new Error(`Krita LZF tile decoded to ${r} bytes instead of ${t}`);
  return n;
}
var U2 = new TextDecoder('ascii');
function Ii(e, t) {
  let n = t.offset;
  for (; t.offset < e.length && e[t.offset] !== 10;) t.offset++;
  let i = U2.decode(e.subarray(n, t.offset)).replace(/\r$/, '');
  return (t.offset < e.length && t.offset++, i);
}
function mr(e, t, n, i, r) {
  let o = { offset: 0 },
    s = Ii(e, o);
  if (s !== 'VERSION 2')
    throw new Error(`Unsupported Krita tile stream: ${s || 'missing version'}`);
  let a = Number(Ii(e, o).split(/\s+/)[1]),
    c = Number(Ii(e, o).split(/\s+/)[1]),
    l = Number(Ii(e, o).split(/\s+/)[1]),
    f = Number(Ii(e, o).split(/\s+/)[1]);
  if (a !== 64 || c !== 64 || l !== i || !Number.isSafeInteger(f) || f < 0 || f > 1e6)
    throw new Error(`Unsupported Krita tile geometry or pixel size (${a}x${c}, ${l} B)`);
  let d = i === 4 ? 4 : 1,
    u = new Uint8Array(t * n * d);
  if (r?.length) {
    let p = i === 4 ? [r[2] || 0, r[1] || 0, r[0] || 0, r[3] || 0] : [r[0] || 0];
    if (u.length && p.some(g => g)) {
      u.set(p, 0);
      for (let g = p.length; g < u.length; g *= 2) u.copyWithin(g, 0, Math.min(g, u.length - g));
    }
  }
  let h = a * c * l;
  for (let p = 0; p < f; p++) {
    let g = Ii(e, o).split(',');
    if (g.length !== 4 || g[2] !== 'LZF') throw new Error('Invalid Krita tile header');
    let m = Number(g[0]),
      _ = Number(g[1]),
      v = Number(g[3]);
    if (
      !Number.isSafeInteger(m) ||
      !Number.isSafeInteger(_) ||
      !Number.isSafeInteger(v) ||
      v < 1 ||
      o.offset + v > e.length
    )
      throw new Error('Invalid Krita tile payload size');
    let w = e.subarray(o.offset, o.offset + v);
    o.offset += v;
    let b;
    if (w[0] === 0) {
      if (w.length !== h + 1) throw new Error('Invalid raw Krita tile size');
      b = w.subarray(1);
    } else if (w[0] === 1) b = P2(w.subarray(1), h);
    else throw new Error(`Unsupported Krita tile compression flag: ${w[0]}`);
    let O = a * c,
      A = Math.max(0, -m),
      k = Math.min(a, t - m);
    for (let M = 0; M < c; M++) {
      let C = _ + M;
      if (!(C < 0 || C >= n))
        for (let E = A; E < k; E++) {
          let P = M * a + E,
            z = (C * t + m + E) * d;
          l === 4
            ? ((u[z] = b[2 * O + P]),
              (u[z + 1] = b[O + P]),
              (u[z + 2] = b[P]),
              (u[z + 3] = b[3 * O + P]))
            : (u[z] = b[P]);
        }
    }
  }
  return u;
}
function T2(e, t, n, i, r, o, s = !1) {
  let a = E2(i),
    c = Mn(i, 'name') || '',
    l = new Set(),
    f = w =>
      w.forEach(b => {
        b.attrs.filename && l.add(b.attrs.filename);
        for (let O of b.masks) O.filename && l.add(O.filename);
        f(b.children);
      });
  f(a);
  let d = pc(
      e,
      w =>
        w.startsWith('tiff-visualizer/') ||
        [...l].some(
          b =>
            w.endsWith(`/layers/${b}`) ||
            w === `layers/${b}` ||
            w.endsWith(`/layers/${b}.defaultpixel`) ||
            w === `layers/${b}.defaultpixel` ||
            w.endsWith(`/layers/${b}.filterconfig`) ||
            w === `layers/${b}.filterconfig` ||
            w.endsWith(`/layers/${b}.pixelselection`) ||
            w === `layers/${b}.pixelselection` ||
            w.endsWith(`/layers/${b}.pixelselection.defaultpixel`) ||
            w === `layers/${b}.pixelselection.defaultpixel`
        )
    ),
    u = [],
    h = [],
    p = 0,
    g = new Set([
      'normal',
      'multiply',
      'screen',
      'overlay',
      'darken',
      'lighten',
      'difference',
      'exclusion',
    ]),
    m = (w, b, O = [], A = []) =>
      w.map(k => {
        let M = k.attrs,
          C = M.uuid || `kra-node-${p++}`,
          E = M.name || `Layer ${p}`,
          P = Math.trunc(Oi(M.x, 0)),
          z = Math.trunc(Oi(M.y, 0)),
          j = (M.nodetype || '').toLowerCase(),
          G =
            j === 'grouplayer'
              ? 'group'
              : j === 'paintlayer'
                ? 'raster'
                : j.includes('vector')
                  ? 'vector'
                  : j === 'adjustmentlayer'
                    ? 'adjustment'
                    : 'unknown',
          $ = Math.max(0, Math.min(1, Oi(M.opacity, 255) / 255)),
          Q = M.visible !== '0',
          ee = ng(M.compositeop),
          ue =
            G === 'group' || G === 'raster'
              ? g.has(ee)
                ? 'native'
                : 'approximate'
              : 'unsupported',
          B = {
            id: C,
            name: E,
            kind: G,
            support: ue,
            visible: Q,
            opacity: $,
            blendMode: ee,
            left: P,
            top: z,
          };
        if (G === 'group') {
          M.passthrough === '1' &&
            ((ue = 'approximate'),
            (B.support = ue),
            h.push(
              `Pass-through group \u201C${E}\u201D is currently reconstructed as an isolated group`
            ));
          let R = {
              nodeId: C,
              name: E,
              sourcePath: '',
              kind: 'group',
              parentId: b,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: $,
              visible: Q,
              blendMode: ee,
              groupPath: O,
              groupIds: A,
              support: ue,
            },
            Z = k.masks.find(
              V =>
                (V.nodetype || '').toLowerCase() === 'transparencymask' &&
                V.visible !== '0' &&
                V.filename
            );
          if (Z?.filename)
            try {
              let V = mt(d, c, Z.filename, '.pixelselection');
              if (!V) throw new Error('missing pixel data');
              let q = mt(d, c, Z.filename, '.pixelselection.defaultpixel');
              R.rasterMask = {
                data: mr(d[V], r, o, 1, q ? d[q] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            } catch (V) {
              h.push(
                `Transparency mask for group \u201C${E}\u201D could not be decoded: ${V instanceof Error ? V.message : String(V)}`
              );
            }
          return (u.push(R), (B.children = m(k.children, C, [...O, E], [...A, C])), B);
        }
        if (G === 'adjustment' && M.filename) {
          let R = mt(d, c, M.filename, '.filterconfig'),
            Z = R ? Wp(M.filtername, Mi(d[R])) : void 0;
          if (Z) {
            B.support = 'approximate';
            let V = {
                nodeId: C,
                name: E,
                sourcePath: R || '',
                kind: 'adjustment',
                adjustment: Z,
                parentId: b,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: $,
                visible: Q,
                blendMode: ee,
                groupPath: O,
                groupIds: A,
                support: 'approximate',
              },
              q = mt(d, c, M.filename, '.pixelselection');
            if (q) {
              let te = mt(d, c, M.filename, '.pixelselection.defaultpixel');
              V.rasterMask = {
                data: mr(d[q], r, o, 1, te ? d[te] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            }
            u.push(V);
          } else
            ((B.support = 'unsupported'),
              h.push(
                `Krita adjustment layer \u201C${E}\u201D uses unsupported filter \u201C${M.filtername || 'unknown'}\u201D`
              ));
          return B;
        }
        if (G !== 'raster' || !M.filename)
          return (
            h.push(`Krita ${j || 'unknown'} node \u201C${E}\u201D is not an ordinary paint layer`),
            B
          );
        let T = mt(d, c, M.filename);
        try {
          if (!T) throw new Error(`Missing paint data for ${M.filename}`);
          let R = mt(d, c, M.filename, '.defaultpixel'),
            Z = mr(d[T], r, o, 4, R ? d[R] : void 0),
            V = {
              nodeId: C,
              name: E,
              sourcePath: T,
              kind: 'raster',
              parentId: b,
              data: Z,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: $,
              visible: Q,
              blendMode: ee,
              groupPath: O,
              groupIds: A,
              support: ue,
              clipped: M.alphainheritance === '1' || M.inheritalpha === '1' || M.clipping === '1',
            },
            q = k.masks.find(
              Y =>
                (Y.nodetype || '').toLowerCase() === 'transparencymask' &&
                Y.visible !== '0' &&
                Y.filename
            );
          if (q?.filename) {
            let Y = mt(d, c, q.filename, '.pixelselection');
            if (Y) {
              let oe = mt(d, c, q.filename, '.pixelselection.defaultpixel');
              V.rasterMask = {
                data: mr(d[Y], r, o, 1, oe ? d[oe] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            } else h.push(`Transparency mask for \u201C${E}\u201D has no pixel data`);
          }
          let te = [];
          for (let Y = 0; Y < k.masks.length; Y++) {
            let oe = k.masks[Y];
            if (
              (oe.nodetype || '').toLowerCase() !== 'filtermask' ||
              oe.visible === '0' ||
              !oe.filename
            )
              continue;
            let he = mt(d, c, oe.filename, '.filterconfig'),
              Me = he ? Wp(oe.filtername, Mi(d[he])) : void 0;
            if (!Me) {
              h.push(
                `Krita filter mask \u201C${oe.name || oe.filename}\u201D uses unsupported filter \u201C${oe.filtername || 'unknown'}\u201D`
              );
              continue;
            }
            let Ee = {
                nodeId: oe.uuid || `${C}-filter-${Y}`,
                name: oe.name || oe.filtername || `Filter ${Y + 1}`,
                sourcePath: he || '',
                kind: 'adjustment',
                adjustment: Me,
                parentId: b,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: 1,
                visible: !0,
                blendMode: 'normal',
                groupPath: O,
                groupIds: A,
                support: 'approximate',
                clipped: !0,
              },
              Ke = mt(d, c, oe.filename, '.pixelselection');
            if (Ke) {
              let lt = mt(d, c, oe.filename, '.pixelselection.defaultpixel');
              Ee.rasterMask = {
                data: mr(d[Ke], r, o, 1, lt ? d[lt] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            }
            te.push(Ee);
          }
          u.push(...te, V);
        } catch (R) {
          ((ue = 'unsupported'),
            (B.support = ue),
            (B.warnings = [R instanceof Error ? R.message : String(R)]),
            h.push(`Krita paint layer \u201C${E}\u201D could not be decoded: ${B.warnings[0]}`));
        }
        return B;
      }),
    _ = m(a);
  ig(d, u, h);
  let v = {
    format: 'kra',
    width: r,
    height: o,
    bitDepth: 8,
    colorMode: Mn(i, 'colorspacename') || 'RGBA',
    previewKind: 'merged',
    previewIsAuthoritative: t === 'mergedimage.png' && n.width === r && n.height === o,
    previewWidth: n.width,
    previewHeight: n.height,
    layerCount: gc(_),
    root: _,
    warnings: h,
  };
  return {
    ...n,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    layerAssets: u,
    formatLabel: 'Krita integrated preview',
    formatType: 'kra',
    document: v,
    metadata: {
      container: 'ZIP',
      previewEntry: t,
      previewAuthoritative: v.previewIsAuthoritative,
      layerCount: v.layerCount,
      editableNodeCount: u.length,
      documentWidth: r,
      documentHeight: o,
      layersOnly: s,
    },
  };
}
function pc(e, t) {
  let n = 0;
  return Uc(new Uint8Array(e), {
    filter(i) {
      let r = i.name.replace(/\\/g, '/');
      if (r.startsWith('/') || r.split('/').includes('..'))
        throw new Error(`Unsafe ZIP entry path: ${i.name}`);
      if (!t(r)) return !1;
      if (i.originalSize > Gp) throw new Error(`ZIP entry is too large: ${i.name}`);
      if (((n += i.originalSize), n > Gp))
        throw new Error('Selected ZIP preview entries exceed the memory limit');
      return !0;
    },
  });
}
async function Zp(e, t, n = {}) {
  let i = n.previewOnly === !0,
    r = n.layersOnly === !0,
    o =
      e === 'ora'
        ? new Set(['mergedimage.png', 'Thumbnails/thumbnail.png', 'stack.xml', 'mimetype'])
        : new Set([
            'mergedimage.png',
            'preview.png',
            'documentinfo.xml',
            'maindoc.xml',
            'mimetype',
          ]),
    s = pc(t, w => o.has(w)),
    a =
      e === 'ora'
        ? s['mergedimage.png']
          ? 'mergedimage.png'
          : 'Thumbnails/thumbnail.png'
        : s['mergedimage.png']
          ? 'mergedimage.png'
          : 'preview.png',
    c = s[a];
  if (!r && !c) throw new Error(`${e.toUpperCase()} contains no integrated preview image`);
  let f = Mi(s[e === 'ora' ? 'stack.xml' : 'maindoc.xml']),
    d = k2(f, /<layer\b/gi),
    u = c && !r ? await dc(c) : void 0,
    h = Number(Mn(f, 'w') || Mn(f, 'width') || u?.width),
    p = Number(Mn(f, 'h') || Mn(f, 'height') || u?.height);
  wr(h, p, 4);
  let g = u || { width: h, height: p, data: new Uint8Array() },
    m = g.width === h && g.height === p;
  if (i) {
    let w = [];
    if (
      (f.trim() ||
        w.push(
          `${e === 'ora' ? 'OpenRaster stack.xml' : 'Krita maindoc.xml'} is missing; only the integrated preview is available`
        ),
      e === 'ora')
    ) {
      let O = Mi(s.mimetype).trim();
      O !== 'image/openraster' &&
        w.push(O ? `Unexpected OpenRaster MIME marker: ${O}` : 'OpenRaster MIME marker is missing');
    }
    let b = {
      format: e,
      width: h,
      height: p,
      bitDepth: 8,
      colorMode: (e === 'kra' && Mn(f, 'colorspacename')) || 'RGBA',
      previewKind: 'merged',
      previewIsAuthoritative: a === 'mergedimage.png' && m,
      previewWidth: g.width,
      previewHeight: g.height,
      layerCount: d,
      root: [],
      warnings: w,
    };
    return {
      ...g,
      channels: 4,
      bitDepth: 8,
      sampleFormat: 1,
      layerAssets: [],
      formatLabel: e === 'ora' ? 'OpenRaster integrated preview' : 'Krita integrated preview',
      formatType: e,
      document: b,
      metadata: {
        container: 'ZIP',
        previewEntry: a,
        previewAuthoritative: b.previewIsAuthoritative,
        layerCount: d,
        documentWidth: h,
        documentHeight: p,
        previewOnly: i,
      },
    };
  }
  if (e === 'ora' && m) {
    let w = await D2(t, a, g, f, h, p, r),
      b = Mi(s.mimetype).trim();
    return (
      b !== 'image/openraster' &&
        w.document.warnings.unshift(
          b ? `Unexpected OpenRaster MIME marker: ${b}` : 'OpenRaster MIME marker is missing'
        ),
      w
    );
  }
  if (e === 'kra') return T2(t, a, g, f, h, p, r);
  let _ = [];
  if (
    (e === 'ora' &&
      !f.trim() &&
      _.push('OpenRaster stack.xml is missing; only the integrated preview is available'),
    e === 'ora')
  ) {
    let w = Mi(s.mimetype).trim();
    w !== 'image/openraster' &&
      _.push(w ? `Unexpected OpenRaster MIME marker: ${w}` : 'OpenRaster MIME marker is missing');
  }
  m || _.push(`Embedded preview is ${g.width}x${g.height}; document canvas is ${h}x${p}`);
  let v = {
    format: e,
    width: h,
    height: p,
    bitDepth: 8,
    colorMode: 'RGBA preview',
    previewKind: 'merged',
    previewIsAuthoritative: a === 'mergedimage.png' && m,
    previewWidth: g.width,
    previewHeight: g.height,
    layerCount: d,
    root: [],
    warnings: _,
  };
  return {
    ...g,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    formatLabel: e === 'ora' ? 'OpenRaster integrated preview' : 'Krita integrated preview',
    formatType: e,
    document: v,
    metadata: {
      container: 'ZIP',
      previewEntry: a,
      previewAuthoritative: v.previewIsAuthoritative,
      layerCount: d,
      documentWidth: h,
      documentHeight: p,
    },
  };
}
function rg(e) {
  return Array.isArray(e.children)
    ? 'group'
    : e.text
      ? 'text'
      : e.placedLayer || e.linkedFile
        ? 'smart-object'
        : e.vectorMask || e.vectorFill || e.vectorStroke
          ? 'vector'
          : e.adjustment
            ? 'adjustment'
            : 'raster';
}
function og(e, t = 'layer') {
  return Array.isArray(e)
    ? e.map((n, i) => {
        let r = rg(n),
          o = !!sg(n.adjustment),
          s = og(n.children, `${t}-${i}`),
          a = {
            id: `${t}-${i}`,
            name: String(n.name || `Layer ${i + 1}`),
            kind: r,
            support:
              r === 'group'
                ? n.blendMode === 'pass through'
                  ? 'approximate'
                  : 'native'
                : r === 'adjustment'
                  ? o
                    ? 'approximate'
                    : 'unsupported'
                  : n.imageData?.data
                    ? r === 'raster'
                      ? 'native'
                      : 'cached-raster'
                    : 'unsupported',
            visible: !n.hidden,
            opacity: Number.isFinite(n.opacity) ? Math.max(0, Math.min(1, n.opacity)) : 1,
            blendMode: n.blendMode || 'normal',
            left: n.left,
            top: n.top,
            width: Number.isFinite(n.right) && Number.isFinite(n.left) ? n.right - n.left : void 0,
            height: Number.isFinite(n.bottom) && Number.isFinite(n.top) ? n.bottom - n.top : void 0,
          };
        return (s.length && (a.children = s), a);
      })
    : [];
}
function Kp(e, t, n, i) {
  if (!e?.imageData?.data || e.disabled) return;
  let r = e.imageData.data,
    o = e.imageData.width * e.imageData.height,
    s = Math.max(1, Math.floor(r.length / Math.max(1, o))),
    a = new Uint8Array(o),
    c = i === 32 ? 1 : i === 16 ? 65535 : 255;
  for (let f = 0; f < o; f++)
    a[f] = Math.max(0, Math.min(255, Math.round((Number(r[f * s]) * 255) / c)));
  let l = !!e.positionRelativeToLayer;
  return {
    data: a,
    width: e.imageData.width,
    height: e.imageData.height,
    channels: 1,
    typeMax: 255,
    x: Math.trunc(Number(e.left || 0) + (l ? t : 0)),
    y: Math.trunc(Number(e.top || 0) + (l ? n : 0)),
  };
}
var R2 = ['rgb', 'red', 'green', 'blue'],
  z2 = {
    shadowInput: 0,
    highlightInput: 255,
    shadowOutput: 0,
    highlightOutput: 255,
    midtoneInput: 1,
  };
function B2(e) {
  if (!Array.isArray(e.channels)) return e;
  let { channels: t, ...n } = e;
  return (
    R2.forEach((i, r) => {
      let o = t[r];
      e.type === 'levels'
        ? (n[i] = o ? { ...o } : { ...z2 })
        : Array.isArray(o) && o.length && (n[i] = o);
    }),
    n
  );
}
function sg(e) {
  if (
    !(
      !e ||
      ![
        'levels',
        'curves',
        'hue/saturation',
        'brightness/contrast',
        'exposure',
        'invert',
        'channel mixer',
        'color balance',
        'black & white',
        'threshold',
        'posterize',
        'gradient map',
      ].includes(e.type)
    ) &&
    !(e.type === 'curves' && !e.channels && e.values)
  ) {
    if (
      ((e.type === 'levels' || e.type === 'curves') && (e = B2(e)), e.type === 'hue/saturation')
    ) {
      let { colorize: t, colorization: n, ...i } = e;
      return {
        ...i,
        colorizeEnabled: t === !0,
        colorize: {
          hue: Number(n?.hue || 0),
          saturation: Number(n?.saturation ?? 100),
          lightness: Number(n?.lightness || 0),
        },
      };
    }
    if (e.type === 'gradient map') {
      let t = n => {
        if (Number.isFinite(n?.r)) return { r: n.r, g: n.g, b: n.b };
        if (Number.isFinite(n?.fr)) return { r: n.fr * 255, g: n.fg * 255, b: n.fb * 255 };
        if (Number.isFinite(n?.k)) {
          let i = 255 - n.k;
          return { r: i, g: i, b: i };
        }
        return { r: 0, g: 0, b: 0 };
      };
      return {
        type: 'gradient map',
        reverse: !!e.reverse,
        stops: Array.isArray(e.colorStops)
          ? e.colorStops.map(n => ({
              position: Math.max(0, Math.min(1, Number(n.location || 0) / 4096)),
              color: t(n.color),
            }))
          : void 0,
      };
    }
    return e;
  }
}
function ag(e, t, n, i, r = [], o = [], s = 'psd') {
  if (!Array.isArray(e)) return [];
  let a = [];
  for (let c = 0; c < e.length; c++) {
    let l = e[c],
      f = Number.isFinite(l.id) ? `psd-${l.id}` : `${s}-${c}`,
      d = String(l.name || `Layer ${c + 1}`),
      u = rg(l),
      h = Number.isFinite(l.opacity) ? Math.max(0, Math.min(1, Number(l.opacity))) : 1,
      p = !l.hidden,
      g = ng(l.blendMode);
    if (u === 'group') {
      (a.push({
        nodeId: f,
        name: d,
        sourcePath: '',
        kind: 'group',
        parentId: i,
        width: 1,
        height: 1,
        x: 0,
        y: 0,
        opacity: h,
        visible: p,
        blendMode: g,
        groupPath: r,
        groupIds: o,
        support: l.blendMode === 'pass through' ? 'approximate' : 'native',
      }),
        a.push(...ag(l.children, t, n, f, [...r, d], [...o, f], f)));
      continue;
    }
    let m = Math.trunc(Number(l.left || 0)),
      _ = Math.trunc(Number(l.top || 0)),
      v = l.effects ? Object.keys(l.effects).filter(A => A !== 'scale') : [];
    v.length &&
      t.push(
        `PSD layer effects on \u201C${d}\u201D (${v.join(', ')}) are not reconstructed; cached pixels or the integrated preview may include them`
      );
    let w = l.realMask || l.mask;
    ((w?.userMaskFeather || w?.vectorMaskFeather) &&
      t.push(`PSD mask feathering on \u201C${d}\u201D is not reconstructed`),
      w?.userMaskDensity !== void 0 &&
        w.userMaskDensity !== 100 &&
        t.push(`PSD mask density on \u201C${d}\u201D is approximated`));
    let b = sg(l.adjustment);
    if (l.adjustment) {
      let A = !!b;
      (A ||
        t.push(
          `PSD adjustment \u201C${d}\u201D (${l.adjustment.type || 'unknown'}) is inspect-only`
        ),
        a.push({
          nodeId: f,
          name: d,
          sourcePath: '',
          kind: 'adjustment',
          adjustment: b,
          parentId: i,
          width: 1,
          height: 1,
          x: 0,
          y: 0,
          opacity: h,
          visible: p,
          blendMode: g,
          groupPath: r,
          groupIds: o,
          support: A ? 'approximate' : 'unsupported',
          clipped: !!l.clipping,
          rasterMask: Kp(l.realMask || l.mask, m, _, n),
        }));
      continue;
    }
    if (!l.imageData?.data) {
      t.push(`PSD ${u} layer \u201C${d}\u201D has no cached raster pixels`);
      continue;
    }
    let O = l.imageData.data;
    a.push({
      nodeId: f,
      name: d,
      sourcePath: '',
      kind: 'raster',
      parentId: i,
      data: O,
      width: l.imageData.width,
      height: l.imageData.height,
      channels: 4,
      isFloat: n === 32,
      typeMax: n === 32 ? 1 : n === 16 ? 65535 : 255,
      sourceNumericType: n === 32 ? 'float32' : n === 16 ? 'uint16' : 'uint8',
      x: m,
      y: _,
      opacity: h,
      visible: p,
      blendMode: g,
      groupPath: r,
      groupIds: o,
      support: u === 'raster' ? 'native' : 'cached-raster',
      clipped: !!l.clipping,
      rasterMask: Kp(l.realMask || l.mask, m, _, n),
    });
  }
  return a;
}
function gc(e) {
  let t = 0;
  for (let n of e) t += 1 + gc(n.children || []);
  return t;
}
function qp(e, t, n = {}) {
  v2();
  let i = '',
    r,
    o = n.previewOnly === !0,
    s = n.layersOnly === !0,
    a = s || (o && n.skipComposite === !0);
  try {
    r = (0, yr.readPsd)(e, {
      useImageData: !0,
      skipLayerImageData: o,
      skipCompositeImageData: a,
      skipThumbnail: !0,
      skipLinkedFilesData: !0,
      logMissingFeatures: !1,
      totalMemoryLimit: $p,
    });
  } catch (_) {
    if (o || s) throw _;
    ((i = `PSD editable layers were unavailable: ${_ instanceof Error ? _.message : String(_)}`),
      (r = (0, yr.readPsd)(e, {
        useImageData: !0,
        skipLayerImageData: !0,
        skipThumbnail: !0,
        skipLinkedFilesData: !0,
        logMissingFeatures: !1,
        totalMemoryLimit: $p,
      })));
  }
  if (!a && !r.imageData?.data) throw new Error('PSD contains no decodable composite image');
  let c = Number(r.bitsPerChannel || 8);
  wr(r.width, r.height, c === 32 ? 16 : c === 16 ? 8 : 4);
  let l = a ? new Uint8Array() : r.imageData.data,
    f = og(r.children),
    d = gc(f),
    h =
      {
        0: 'Bitmap',
        1: 'Grayscale',
        2: 'Indexed',
        3: 'RGB',
        4: 'CMYK',
        7: 'Multichannel',
        8: 'Duotone',
        9: 'Lab',
      }[Number(r.colorMode)] || `Mode ${r.colorMode}`,
    p = [];
  (i && p.push(i),
    Number(r.colorMode) !== 3 &&
      p.push(
        `${h} is converted to RGB by the PSD decoder; exact Photoshop color-management parity is unavailable`
      ),
    c !== 8 &&
      p.push(
        `${c}-bit PSD layers depend on decoder conversion and may not match Photoshop exactly`
      ));
  let g = o ? [] : ag(r.children, p, c),
    m = {
      format: t ? 'psb' : 'psd',
      width: r.width,
      height: r.height,
      bitDepth: c,
      colorMode: h,
      previewKind: 'integrated',
      previewIsAuthoritative: !0,
      previewWidth: r.width,
      previewHeight: r.height,
      layerCount: d,
      root: f,
      warnings: p,
    };
  return {
    width: r.width,
    height: r.height,
    channels: 4,
    bitDepth: c,
    sampleFormat: c === 32 ? 3 : 1,
    data: l,
    layerAssets: g,
    layerOrder: 'bottom-to-top',
    formatLabel: `${t ? 'Photoshop PSB' : 'Photoshop PSD'} composite`,
    formatType: t ? 'psb' : 'psd',
    document: m,
    metadata: {
      colorMode: h,
      bitDepth: c,
      layerCount: d,
      editableNodeCount: g.length,
      previewAuthoritative: !0,
      decoder: 'ag-psd',
      previewOnly: o,
      layersOnly: s,
    },
  };
}
function j2(e, t) {
  let n = t + 8;
  for (; n + 12 <= e.length;) {
    let i = new DataView(e.buffer, e.byteOffset + n, 4).getUint32(0, !1);
    if (i > Jp || n + 12 + i > e.length) return null;
    let r = e[n + 4],
      o = e[n + 5],
      s = e[n + 6],
      a = e[n + 7];
    if (((n += 12 + i), r === 73 && o === 69 && s === 78 && a === 68)) return n;
  }
  return null;
}
async function N2(e) {
  let t = new Uint8Array(e);
  if (t.length < 4 || t[0] !== 0 || t[1] !== 255 || t[2] !== 75 || t[3] !== 65)
    throw new Error('Invalid Affinity document signature');
  let n = null;
  for (let s = 4; s <= t.length - cc.length; s++) {
    let a = !0;
    for (let u = 0; u < cc.length; u++)
      if (t[s + u] !== cc[u]) {
        a = !1;
        break;
      }
    if (!a || s + 24 > t.length) continue;
    let c = new DataView(t.buffer, t.byteOffset + s + 16, 8),
      l = c.getUint32(0, !1),
      f = c.getUint32(4, !1);
    try {
      wr(l, f, 4);
    } catch {
      continue;
    }
    let d = j2(t, s);
    d &&
      ((!n || l * f > n.width * n.height) && (n = { bytes: t.slice(s, d), width: l, height: f }),
      (s = d - 1));
  }
  if (!n) throw new Error('Affinity document contains no supported embedded PNG preview');
  let i = await dc(n.bytes),
    r = [
      'Affinity document layers are proprietary and were not decoded',
      'Embedded preview may be smaller or older than the document canvas',
    ],
    o = {
      format: 'affinity',
      width: i.width,
      height: i.height,
      bitDepth: 8,
      colorMode: 'Unknown (embedded RGBA preview)',
      previewKind: 'embedded',
      previewIsAuthoritative: !1,
      previewWidth: i.width,
      previewHeight: i.height,
      layerCount: 0,
      root: [],
      warnings: r,
    };
  return {
    ...i,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    formatLabel: 'Affinity embedded preview',
    formatType: 'affinity',
    document: o,
    metadata: {
      previewAuthoritative: !1,
      previewWidth: i.width,
      previewHeight: i.height,
      decoder: 'embedded PNG scanner',
    },
  };
}
var fc = class {
  constructor(t, n) {
    ((this.view = new DataView(t)),
      (this.bytes = new Uint8Array(t)),
      (this.version = n),
      (this.pointerBytes = n >= 11 ? 8 : 4));
  }
  check(t, n) {
    if (
      !Number.isSafeInteger(t) ||
      !Number.isSafeInteger(n) ||
      t < 0 ||
      n < 0 ||
      t + n > this.view.byteLength
    )
      throw new Error('XCF structure points outside the file');
  }
  u8(t) {
    return (this.check(t, 1), this.view.getUint8(t));
  }
  u32(t) {
    return (this.check(t, 4), this.view.getUint32(t, !1));
  }
  i32(t) {
    return (this.check(t, 4), this.view.getInt32(t, !1));
  }
  f32(t) {
    return (this.check(t, 4), this.view.getFloat32(t, !1));
  }
  pointer(t) {
    if (this.pointerBytes === 4) return this.u32(t);
    this.check(t, 8);
    let n = this.view.getBigUint64(t, !1);
    if (n > BigInt(Number.MAX_SAFE_INTEGER))
      throw new Error('XCF pointer exceeds JavaScript safe integer range');
    return Number(n);
  }
  string(t) {
    let n = this.u32(t);
    return (
      (t += 4),
      n === 0
        ? { value: '', next: t }
        : (this.check(t, n),
          {
            value: new TextDecoder().decode(this.bytes.subarray(t, t + Math.max(0, n - 1))),
            next: t + n,
          })
    );
  }
};
function Yp(e, t) {
  let n = { next: t },
    i = t;
  for (let r = 0; r < 1e5; r++) {
    let o = e.u32(i),
      s = e.u32(i + 4);
    if (((i += 8), o === 0)) return ((n.next = i), n);
    if ((e.check(i, s), o === 17 && s >= 1)) n.compression = e.u8(i);
    else if (o === 6 && s >= 4) n.opacity = e.u32(i) / 255;
    else if (o === 33 && s >= 4) n.opacity = e.f32(i);
    else if (o === 8 && s >= 4) n.visible = e.u32(i) !== 0;
    else if (o === 15 && s >= 8) ((n.offsetX = e.i32(i)), (n.offsetY = e.i32(i + 4)));
    else if (o === 7 && s >= 4) n.mode = e.u32(i);
    else if (o === 29) n.group = !0;
    else if (o === 30 && s % 4 === 0) {
      n.itemPath = [];
      for (let a = 0; a < s; a += 4) n.itemPath.push(e.u32(i + a));
    } else if (o === 1 && s >= 4) {
      let a = Math.min(256, e.u32(i));
      (e.check(i + 4, a * 3), (n.colormap = e.bytes.slice(i + 4, i + 4 + a * 3)));
    }
    i += s;
  }
  throw new Error('XCF property list exceeds the safety limit');
}
function V2(e, t) {
  let n = t['tiff-visualizer-adjustment'];
  if (typeof n == 'string')
    try {
      let o = JSON.parse(n);
      if (o && typeof o == 'object' && typeof o.type == 'string') return o;
    } catch {}
  let i = e
      .toLowerCase()
      .replace(/^(?:gegl|gimp):/, '')
      .replace(/_/g, '-'),
    r = (o, s) => {
      for (let a of o) {
        let c = Number(t[a]);
        if (Number.isFinite(c)) return c;
      }
      return s;
    };
  if (i === 'brightness-contrast')
    return {
      type: 'brightness/contrast',
      brightness: r(['brightness'], 0) * 100,
      contrast: r(['contrast'], 0) * 100,
    };
  if (i === 'exposure')
    return {
      type: 'exposure',
      exposure: r(['exposure'], 0),
      offset: -r(['black-level', 'black_level'], 0),
      gamma: 1,
    };
  if (['invert', 'invert-linear', 'invert-gamma', 'value-invert'].includes(i))
    return { type: 'invert' };
  if (i === 'threshold') return { type: 'threshold', level: r(['value', 'threshold'], 0.5) * 255 };
  if (i === 'posterize') return { type: 'posterize', levels: r(['levels'], 4) };
  if (['hue-chroma', 'hue-saturation'].includes(i))
    return {
      type: 'hue/saturation',
      master: {
        hue: r(['hue'], 0),
        saturation: r(['chroma', 'saturation'], 0),
        lightness: r(['lightness'], 0),
      },
      colorize: { hue: 0, saturation: 100, lightness: 0 },
      colorizeEnabled: !1,
    };
  if (i === 'saturation')
    return {
      type: 'hue/saturation',
      master: { hue: 0, saturation: (r(['scale'], 1) - 1) * 100, lightness: 0 },
      colorize: { hue: 0, saturation: 100, lightness: 0 },
      colorizeEnabled: !1,
    };
  if (i === 'levels')
    return {
      type: 'levels',
      rgb: {
        shadowInput: r(['in-low', 'in_low'], 0) * 255,
        highlightInput: r(['in-high', 'in_high'], 1) * 255,
        midtoneInput: 1,
        shadowOutput: r(['out-low', 'out_low'], 0) * 255,
        highlightOutput: r(['out-high', 'out_high'], 1) * 255,
      },
    };
  if (['channel-mixer', 'mono-mixer'].includes(i)) {
    let o = (s, a) => r(s, a) * 100;
    return i === 'mono-mixer'
      ? {
          type: 'channel mixer',
          monochrome: !0,
          gray: {
            red: o(['red', 'red-gain'], 0.4),
            green: o(['green', 'green-gain'], 0.4),
            blue: o(['blue', 'blue-gain'], 0.2),
            constant: 0,
          },
        }
      : {
          type: 'channel mixer',
          red: {
            red: o(['rr-gain', 'red-red'], 1),
            green: o(['rg-gain', 'red-green'], 0),
            blue: o(['rb-gain', 'red-blue'], 0),
            constant: o(['red-offset'], 0),
          },
          green: {
            red: o(['gr-gain', 'green-red'], 0),
            green: o(['gg-gain', 'green-green'], 1),
            blue: o(['gb-gain', 'green-blue'], 0),
            constant: o(['green-offset'], 0),
          },
          blue: {
            red: o(['br-gain', 'blue-red'], 0),
            green: o(['bg-gain', 'blue-green'], 0),
            blue: o(['bb-gain', 'blue-blue'], 1),
            constant: o(['blue-offset'], 0),
          },
        };
  }
  if (i === 'color-balance') {
    let o = s => ({
      cyanRed: r([`${s}-cyan-red`, `${s}-cyan_red`], 0) * 100,
      magentaGreen: r([`${s}-magenta-green`, `${s}-magenta_green`], 0) * 100,
      yellowBlue: r([`${s}-yellow-blue`, `${s}-yellow_blue`], 0) * 100,
    });
    return {
      type: 'color balance',
      shadows: o('shadows'),
      midtones: o('midtones'),
      highlights: o('highlights'),
      preserveLuminosity: t['preserve-luminosity'] !== !1,
    };
  }
}
function G2(e, t) {
  let n = t,
    i = e.string(n);
  ((n = i.next), (n = e.string(n).next));
  let o = e.string(n);
  ((n = o.next), e.version >= 22 && (n = e.string(n).next));
  let s = !0,
    a = 1,
    c = {};
  for (let l = 0; l < 1e5; l++) {
    let f = e.u32(n),
      d = e.u32(n + 4);
    if (((n += 8), f === 0)) break;
    e.check(n, d);
    let u = n + d;
    if (f === 8 && d >= 4) s = e.u32(n) !== 0;
    else if (f === 33 && d >= 4) a = Math.max(0, Math.min(1, e.f32(n)));
    else if (f === 45 && d >= 8) {
      let h = e.string(n),
        p = h.next,
        g = e.u32(p);
      if (((p += 4), [1, 5].includes(g) && p + 4 <= u)) c[h.value] = e.i32(p);
      else if ([2, 7].includes(g) && p + 4 <= u) c[h.value] = g === 2 ? e.u32(p) !== 0 : e.u32(p);
      else if (g === 3 && p + 4 <= u) c[h.value] = e.f32(p);
      else if ([4, 6].includes(g) && p + 4 <= u) {
        let m = e.string(p);
        m.next <= u && (c[h.value] = m.value);
      }
    }
    n = u;
  }
  return {
    name: i.value || o.value,
    operation: o.value,
    visible: s,
    opacity: a,
    adjustment: V2(o.value, c),
  };
}
function $2(e, t, n, i) {
  let r = new Uint8Array(n * i),
    o = e.bytes,
    s = o.length,
    a = () => new Error('XCF structure points outside the file');
  if (!Number.isSafeInteger(t) || t < 0) throw a();
  let c = t;
  for (let l = 0; l < i; l++) {
    let f = 0;
    for (; f < n;) {
      if (c >= s) throw a();
      let d = o[c++];
      if (d <= 126) {
        if (c >= s) throw a();
        let u = d + 1,
          h = o[c++];
        if (f + u > n) throw new Error('Invalid XCF RLE run');
        for (let p = 0; p < u; p++) r[f++ * i + l] = h;
      } else if (d === 127) {
        if (c + 2 >= s) throw a();
        let u = o[c] * 256 + o[c + 1];
        c += 2;
        let h = o[c++];
        if (u <= 0 || f + u > n) throw new Error('Invalid XCF long RLE run');
        for (let p = 0; p < u; p++) r[f++ * i + l] = h;
      } else {
        let u = 256 - d;
        if (d === 128) {
          if (c + 1 >= s) throw a();
          ((u = o[c] * 256 + o[c + 1]), (c += 2));
        }
        if (u <= 0 || f + u > n) throw new Error('Invalid XCF RLE literal');
        e.check(c, u);
        for (let h = 0; h < u; h++) r[f++ * i + l] = o[c++];
      }
    }
  }
  return r;
}
function H2(e, t, n, i, r, o) {
  let s = n * i;
  if (r === 0) return (e.check(t, s), e.bytes.slice(t, t + s));
  if (r === 1) return $2(e, t, n, i);
  if (r === 2) {
    let a = o && o > t ? o : e.view.byteLength;
    e.check(t, a - t);
    let c = Mp(e.bytes.subarray(t, a));
    if (c.length !== s) throw new Error('XCF zlib tile decoded to an unexpected size');
    return c;
  }
  throw new Error(`Unsupported XCF compression: ${r}`);
}
function X2(e, t, n, i, r, o, s, a, c, l) {
  let f = c === 1 || c === 3 || c === 5;
  for (let d = 0; d < o; d++) {
    let u = d * r * a,
      h = ((i + d) * s + n) * 4;
    for (let p = 0; p < r; p++, u += a, h += 4)
      if (c === 0 || c === 1)
        ((e[h] = t[u]),
          (e[h + 1] = t[u + 1]),
          (e[h + 2] = t[u + 2]),
          (e[h + 3] = f ? t[u + 3] : 255));
      else if (c === 2 || c === 3) {
        let g = t[u];
        ((e[h] = g), (e[h + 1] = g), (e[h + 2] = g), (e[h + 3] = f ? t[u + 1] : 255));
      } else {
        let g = t[u] * 3;
        ((e[h] = l?.[g] || 0),
          (e[h + 1] = l?.[g + 1] || 0),
          (e[h + 2] = l?.[g + 2] || 0),
          (e[h + 3] = f ? t[u + 1] : 255));
      }
  }
}
function br(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(255, Math.round(e))) : 0;
}
function W2(e) {
  return (
    {
      0: 'normal',
      3: 'multiply',
      4: 'screen',
      5: 'overlay',
      6: 'difference',
      9: 'darken',
      10: 'lighten',
    }[e] || `gimp-${e}`
  );
}
function Z2(e) {
  let t = lg(e);
  return t.finish(_r(t.stack, t.width, t.height));
}
function lg(e) {
  let t = new TextDecoder('ascii').decode(new Uint8Array(e, 0, Math.min(14, e.byteLength)));
  if (!t.startsWith('gimp xcf ')) throw new Error('Invalid XCF signature');
  let n = t.slice(9, 13),
    i = n === 'file' ? 0 : Number(n.slice(1));
  if (!Number.isInteger(i) || i < 0 || i > 25) throw new Error(`Unsupported XCF version tag: ${n}`);
  let r = new fc(e, i),
    o = 14,
    s = r.u32(o),
    a = r.u32(o + 4),
    c = r.u32(o + 8);
  o += 12;
  let l = i >= 4 ? r.u32(o) : 150;
  if ((i >= 4 && (o += 4), wr(s, a, 4), l !== 150 && !(i === 4 && l === 0)))
    throw new Error(
      `XCF preview currently supports 8-bit gamma integer data; file precision is ${l}`
    );
  let f = Yp(r, o);
  o = f.next;
  let d = f.compression ?? 1,
    u = [];
  for (let k = 0; k < 1e5; k++, o += r.pointerBytes) {
    let M = r.pointer(o);
    if (!M) {
      o += r.pointerBytes;
      break;
    }
    u.push(M);
  }
  let h = [],
    p = [],
    g = new Map();
  for (let k = 0; k < u.length; k++) {
    let M = u[k],
      C = r.u32(M),
      E = r.u32(M + 4),
      P = r.u32(M + 8);
    ((M += 12), wr(C, E, 4));
    let z = r.string(M);
    M = z.next;
    let j = Yp(r, M);
    M = j.next;
    let G = r.pointer(M);
    M += r.pointerBytes;
    let $ = r.pointer(M);
    M += r.pointerBytes;
    let Q = [];
    if (i >= 20)
      for (let Y = 0; Y < 1e4; Y++, M += r.pointerBytes) {
        let oe = r.pointer(M);
        if (!oe) break;
        try {
          Q.push(G2(r, oe));
        } catch (he) {
          p.push(
            `An effect on layer \u201C${z.value || `Layer ${k + 1}`}\u201D could not be decoded: ${he instanceof Error ? he.message : String(he)}`
          );
        }
      }
    let ee = j.mode ?? 0,
      ue = j.itemPath || [k],
      B = ue.slice(0, -1).join('/'),
      T = g.get(B),
      R = W2(ee),
      Z = {
        id: `xcf-layer-${k}`,
        name: z.value || `Layer ${k + 1}`,
        kind: j.group ? 'group' : 'raster',
        support: j.group || R !== `gimp-${ee}` ? 'native' : 'approximate',
        visible: j.visible !== !1,
        opacity: j.opacity ?? 1,
        blendMode: R,
        left: j.offsetX || 0,
        top: j.offsetY || 0,
        width: C,
        height: E,
      },
      V;
    if (!j.group && G) {
      let Y = r.u32(G),
        oe = r.u32(G + 4),
        he = r.u32(G + 8);
      if (Y !== C || oe !== E || he < 1 || he > 4)
        throw new Error('Unsupported XCF layer hierarchy');
      let Me = r.pointer(G + 12);
      if (!Me) throw new Error('XCF layer has no pixel level');
      let Ee = r.u32(Me),
        Ke = r.u32(Me + 4);
      if (Ee !== C || Ke !== E) throw new Error('Unsupported XCF level dimensions');
      let lt = Me + 8,
        hn = [];
      for (let Kt = 0; Kt < 1e6; Kt++, lt += r.pointerBytes) {
        let Di = r.pointer(lt);
        if (!Di) break;
        hn.push(Di);
      }
      let Jg = Math.ceil(C / 64) * Math.ceil(E / 64);
      if (hn.length !== Jg) throw new Error('XCF tile count does not match layer dimensions');
      V = new Uint8Array(C * E * 4);
      let kc = Math.ceil(C / 64);
      for (let Kt = 0; Kt < hn.length; Kt++) {
        let Di = (Kt % kc) * 64,
          Sc = Math.floor(Kt / kc) * 64,
          Ic = Math.min(64, C - Di),
          Mc = Math.min(64, E - Sc),
          Qg = H2(r, hn[Kt], Ic * Mc, he, d, hn[Kt + 1]);
        X2(V, Qg, Di, Sc, Ic, Mc, C, he, P, f.colormap);
      }
    }
    (R.startsWith('gimp-') && !j.group
      ? p.push(`Layer \u201C${Z.name}\u201D blend mode ${ee} is approximated as normal`)
      : ee !== 0 &&
        !j.group &&
        p.push(
          `Layer \u201C${Z.name}\u201D uses ${R}; the quick preview is flattened normally, while Layers View preserves the blend mode`
        ),
      j.group &&
        p.push(
          `Group \u201C${Z.name}\u201D is composited as an isolated editable surface after opening Layers View`
        ),
      $ &&
        p.push(
          `Layer mask on \u201C${Z.name}\u201D is present but is not yet decoded by the XCF importer`
        ));
    for (let Y of Q)
      Y.adjustment ||
        p.push(
          `Layer effect \u201C${Y.name}\u201D (${Y.operation}) on \u201C${Z.name}\u201D is not supported by the compositor`
        );
    !j.group && !V && p.push(`Layer \u201C${Z.name}\u201D has no decodable raster payload`);
    let q = T?.names || [],
      te = T?.ids || [];
    (h.push({
      node: Z,
      pixels: V,
      effects: Q,
      type: P,
      opacity: j.opacity ?? 1,
      x: j.offsetX || 0,
      y: j.offsetY || 0,
      width: C,
      height: E,
      mode: ee,
      parentId: T?.id,
      groupPath: q,
      groupIds: te,
    }),
      j.group && g.set(ue.join('/'), { id: Z.id, names: [...q, Z.name], ids: [...te, Z.id] }));
  }
  let m = c === 0 ? 'RGB' : c === 1 ? 'Grayscale' : 'Indexed',
    _ = new Map();
  for (let k of h) {
    let M = _.get(k.parentId) || [];
    (M.push(k.node), _.set(k.parentId, M));
  }
  for (let k of h) k.node.kind === 'group' && (k.node.children = _.get(k.node.id) || []);
  let v = _.get(void 0) || h.map(k => k.node),
    w = [];
  for (let k = h.length - 1; k >= 0; k--) {
    let M = h[k];
    M.node.kind === 'group'
      ? w.push({
          nodeId: M.node.id,
          name: M.node.name,
          sourcePath: '',
          kind: 'group',
          parentId: M.parentId,
          width: s,
          height: a,
          x: 0,
          y: 0,
          opacity: M.opacity,
          visible: M.node.visible,
          blendMode: M.node.blendMode || 'normal',
          groupPath: M.groupPath,
          groupIds: M.groupIds,
          support: M.node.support,
        })
      : M.pixels &&
        w.push({
          nodeId: M.node.id,
          name: M.node.name,
          sourcePath: `xcf-layer-${k}`,
          kind: 'raster',
          parentId: M.parentId,
          data: M.pixels,
          width: M.width,
          height: M.height,
          x: M.x,
          y: M.y,
          opacity: M.opacity,
          visible: M.node.visible,
          blendMode: M.node.blendMode || 'normal',
          groupPath: M.groupPath,
          groupIds: M.groupIds,
          support: M.node.support,
        });
    for (let C = 0; C < M.effects.length; C++) {
      let E = M.effects[C];
      E.adjustment &&
        w.push({
          nodeId: `${M.node.id}-effect-${C}`,
          name: E.name,
          sourcePath: `xcf-effect-${k}-${C}`,
          kind: 'adjustment',
          adjustment: E.adjustment,
          parentId: M.parentId,
          width: s,
          height: a,
          x: 0,
          y: 0,
          opacity: E.opacity,
          visible: E.visible,
          blendMode: 'normal',
          groupPath: M.groupPath,
          groupIds: M.groupIds,
          support: 'approximate',
          clipped: !0,
        });
    }
  }
  let b = {
    format: 'xcf',
    width: s,
    height: a,
    bitDepth: 8,
    colorMode: m,
    previewKind: 'reconstructed',
    previewIsAuthoritative: p.length === 0,
    previewWidth: s,
    previewHeight: a,
    layerCount: h.length,
    root: v,
    warnings: p,
  };
  return {
    stack: w.map(k => ({
      id: k.nodeId,
      data: k.data,
      width: k.width,
      height: k.height,
      channels: 4,
      isFloat: !1,
      typeMax: 255,
      offsetX: k.x,
      offsetY: k.y,
      opacity: k.opacity,
      visible: k.visible,
      blendMode: k.blendMode,
      kind: k.kind,
      adjustment: k.adjustment,
      parentId: k.parentId,
      clipped: k.clipped,
    })),
    width: s,
    height: a,
    finish: k => {
      let M = new Uint8Array(s * a * 4),
        C = k.channels,
        E = k.data;
      for (let P = 0; P < s * a; P++) {
        let z = P * C,
          j = P * 4;
        C === 1
          ? ((M[j] = M[j + 1] = M[j + 2] = br(E[z])), (M[j + 3] = Number.isFinite(E[z]) ? 255 : 0))
          : ((M[j] = br(E[z])),
            (M[j + 1] = br(E[z + Math.min(1, C - 1)])),
            (M[j + 2] = br(E[z + Math.min(2, C - 1)])),
            (M[j + 3] = C >= 4 ? br(E[z + 3]) : 255));
      }
      return {
        width: s,
        height: a,
        channels: 4,
        bitDepth: 8,
        sampleFormat: 1,
        data: M,
        formatLabel: 'GIMP XCF reconstructed preview',
        formatType: 'xcf',
        document: b,
        layerAssets: w,
        layerOrder: 'bottom-to-top',
        metadata: {
          xcfVersion: i,
          colorMode: m,
          precision: l,
          compression: d,
          layerCount: h.length,
          previewAuthoritative: b.previewIsAuthoritative,
        },
      };
    },
  };
}
var uc = null;
function cg(e) {
  uc = e;
}
async function fg(e, t, n = {}) {
  if (e !== 'xcf' || !uc) return K2(e, t, n);
  let i = performance.now(),
    r = lg(t),
    o = performance.now() - i,
    s = (await uc(r.stack, r.width, r.height)) ?? _r(r.stack, r.width, r.height),
    a = r.finish(s);
  return (
    (a.decodeTimings = [
      { name: 'decode-xcf-preview', durationMs: performance.now() - i },
      { name: 'decode-xcf-layers', durationMs: o },
    ]),
    a
  );
}
async function K2(e, t, n = {}) {
  let i = performance.now(),
    r;
  switch (e) {
    case 'ora':
      r = await Zp('ora', t, n);
      break;
    case 'kra':
      r = await Zp('kra', t, n);
      break;
    case 'psd':
      r = qp(t, !1, n);
      break;
    case 'psb':
      r = qp(t, !0, n);
      break;
    case 'xcf':
      r = Z2(t);
      break;
    case 'affinity':
      r = await N2(t);
      break;
    default:
      throw new Error(`Unknown layered document format: ${e}`);
  }
  return (
    (r.decodeTimings = [{ name: `decode-${e}-preview`, durationMs: performance.now() - i }]),
    r
  );
}
function ug(e, t, n, i, r) {
  let o = i * t * n,
    s = o + r * t * n,
    a = e;
  return typeof a.slice == 'function' ? a.slice(o, s) : Array.prototype.slice.call(e, o, s);
}
function dg(e, t, n) {
  let i = Math.round(e),
    r = Math.max(0, -i),
    o = Math.min(t, n - i);
  return o > r
    ? { first: r, rows: o - r, offsetY: i + r }
    : { first: 0, rows: Math.min(1, t), offsetY: -1 };
}
function hg(e) {
  return e.every(t => t.kind !== 'group' || (!t.offsetX && !t.offsetY));
}
function pg(e, t, n) {
  let i = n - t;
  return e.map(r => {
    let o = q2(r.rasterMask, r, t, i);
    if (r.kind === 'group') return { ...r, data: void 0, rasterMask: o };
    let s = (r.offsetY || 0) - t;
    if (!r.data) return { ...r, offsetY: s, rasterMask: o };
    let a = dg(s, r.height, i);
    return {
      ...r,
      data: ug(r.data, r.width, r.channels, a.first, a.rows),
      height: a.rows,
      offsetY: a.offsetY,
      rasterMask: o,
    };
  });
}
function q2(e, t, n, i) {
  if (!e) return;
  let r = e.offsetX ?? t.offsetX ?? 0,
    o = (e.offsetY ?? t.offsetY ?? 0) - n,
    s = dg(o, e.height, i);
  return {
    ...e,
    data: ug(e.data, e.width, e.channels ?? 1, s.first, s.rows),
    height: s.rows,
    offsetX: r,
    offsetY: s.offsetY,
  };
}
function _c(e) {
  let { data: t, channels: n } = e,
    i = 1 / 0,
    r = -1 / 0,
    o = n === 4 ? 3 : n;
  for (let s = 0; s < t.length; s += n)
    if (!(n === 4 && !t[s + 3]))
      for (let a = 0; a < o; a++) {
        let c = t[s + a];
        Number.isFinite(c) && ((i = Math.min(i, c)), (r = Math.max(r, c)));
      }
  return { min: i, max: r };
}
function gg(e, t, n, i) {
  let { channels: r, isFloat: o, typeMax: s } = e[0],
    a = new Float32Array(t * n * r),
    c = 0,
    l = 0;
  for (let u of e) {
    if (u.channels !== r || u.width !== t) throw new Error('Composite bands disagree');
    (a.set(u.data, c), (c += u.data.length), (l += u.coveredCount));
  }
  if (c !== a.length) throw new Error('Composite bands do not cover the canvas');
  let f = 1 / 0,
    d = -1 / 0;
  for (let u of i ?? [_c({ data: a, channels: r })])
    (u.min < f && (f = u.min), u.max > d && (d = u.max));
  return (
    f === 1 / 0 && ((f = 0), (d = 0)),
    {
      data: a,
      width: t,
      height: n,
      channels: r,
      isFloat: o,
      typeMax: s,
      stats: { min: f, max: d },
      coveredCount: l,
    }
  );
}
var Fi = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), _g.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), _g.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_decodedarray_free(t, 0);
  }
  get bits_per_sample() {
    return y.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get can_reuse_source() {
    return y.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
  }
  get channels() {
    return y.decodedarray_channels(this.__wbg_ptr) >>> 0;
  }
  copy_data_as_f32_into(t) {
    let n = y.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
    if (n[1]) throw se(n[0]);
  }
  copy_data_as_u16_into(t) {
    let n = y.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
    if (n[1]) throw se(n[0]);
  }
  copy_data_as_u8_into(t) {
    let n = y.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
    if (n[1]) throw se(n[0]);
  }
  get data_len() {
    return y.decodedarray_data_len(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return y.decodedarray_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return y.decodedarray_data_min(this.__wbg_ptr);
  }
  discard_data() {
    y.decodedarray_discard_data(this.__wbg_ptr);
  }
  get format_label() {
    let t, n;
    try {
      let i = y.decodedarray_format_label(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get height() {
    return y.decodedarray_height(this.__wbg_ptr) >>> 0;
  }
  get metadata_json() {
    let t, n;
    try {
      let i = y.decodedarray_metadata_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get non_finite_count() {
    return y.decodedarray_non_finite_count(this.__wbg_ptr);
  }
  get sample_format() {
    return y.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return y.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get source_data_offset() {
    return y.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
  }
  get source_numeric_type() {
    let t, n;
    try {
      let i = y.decodedarray_source_numeric_type(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  take_data_as_f32() {
    let t = y.decodedarray_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw se(t[2]);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  take_data_as_u16() {
    let t = y.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (t[3]) throw se(t[2]);
    var n = wc(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 2, 2), n);
  }
  take_data_as_u8() {
    let t = y.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (t[3]) throw se(t[2]);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get type_max() {
    return y.decodedarray_type_max(this.__wbg_ptr);
  }
  get type_min() {
    return y.decodedarray_type_min(this.__wbg_ptr);
  }
  get valid_count() {
    return y.decodedarray_valid_count(this.__wbg_ptr);
  }
  get width() {
    return y.decodedarray_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Fi.prototype[Symbol.dispose] = Fi.prototype.free);
var qo = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), mg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), mg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_demosaicresult_free(t, 0);
  }
  get channels() {
    return y.demosaicresult_channels(this.__wbg_ptr) >>> 0;
  }
  get gain_b() {
    return y.demosaicresult_gain_b(this.__wbg_ptr);
  }
  get gain_g() {
    return y.demosaicresult_gain_g(this.__wbg_ptr);
  }
  get gain_r() {
    return y.demosaicresult_gain_r(this.__wbg_ptr);
  }
  get height() {
    return y.demosaicresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = y.demosaicresult_take_data(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get width() {
    return y.demosaicresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (qo.prototype[Symbol.dispose] = qo.prototype.free);
var Yo = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), bg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), bg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_exrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, n;
    try {
      let i = y.exrresult_all_tags_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get channel_names_csv() {
    let t, n;
    try {
      let i = y.exrresult_channel_names_csv(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get channels() {
    return y.exrresult_channels(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return y.exrresult_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return y.exrresult_data_min(this.__wbg_ptr);
  }
  get data_type() {
    return y.exrresult_data_type(this.__wbg_ptr) >>> 0;
  }
  get displayed_channels_csv() {
    let t, n;
    try {
      let i = y.exrresult_displayed_channels_csv(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get format() {
    return y.exrresult_format(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return y.exrresult_height(this.__wbg_ptr) >>> 0;
  }
  get memory() {
    return y.exrresult_memory(this.__wbg_ptr);
  }
  pack_pixels(t, n) {
    let i = y.exrresult_pack_pixels(this.__wbg_ptr, t, n);
    if (i[2]) throw se(i[1]);
    return i[0] >>> 0;
  }
  get planar() {
    return y.exrresult_planar(this.__wbg_ptr) !== 0;
  }
  take_data_as_f32() {
    let t = y.exrresult_take_data_as_f32(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get timing_pack_ms() {
    return y.exrresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_read_ms() {
    return y.exrresult_timing_read_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return y.exrresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return y.exrresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Yo.prototype[Symbol.dispose] = Yo.prototype.free);
var Jo = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), yg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), yg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_exrzipplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, n;
    try {
      let i = y.exrzipplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get channel_kinds() {
    let t = y.exrzipplanjs_channel_kinds(this.__wbg_ptr);
    var n = Cr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get channel_name() {
    let t, n;
    try {
      let i = y.exrzipplanjs_channel_name(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get channel_names() {
    let t = y.exrzipplanjs_channel_names(this.__wbg_ptr);
    var n = $g(t[0], t[1]);
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get counts() {
    let t = y.exrzipplanjs_counts(this.__wbg_ptr);
    var n = Cr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get data_y() {
    return y.exrzipplanjs_data_y(this.__wbg_ptr);
  }
  get displayed_names() {
    let t = y.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var n = $g(t[0], t[1]);
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get height() {
    return y.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = y.exrzipplanjs_offsets(this.__wbg_ptr);
    var n = Cr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get selection() {
    let t = y.exrzipplanjs_selection(this.__wbg_ptr);
    var n = Pr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  take_compressed() {
    let t = y.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get width() {
    return y.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
  }
  get y_coordinates() {
    let t = y.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var n = Pr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
};
Symbol.dispose && (Jo.prototype[Symbol.dispose] = Jo.prototype.free);
var Qo = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), wg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), wg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_f32rangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let n = y.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
    if (n[2]) throw se(n[1]);
    return n[0] >>> 0;
  }
  get max() {
    return y.f32rangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return y.f32rangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = y.f32rangeresult_take_data(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
};
Symbol.dispose && (Qo.prototype[Symbol.dispose] = Qo.prototype.free);
var es = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), vg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), vg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_hdrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, n;
    try {
      let i = y.hdrresult_all_tags_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get channels() {
    return y.hdrresult_channels(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = y.hdrresult_take_data_as_f32(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  take_metadata_as_f64() {
    let t = y.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
    var n = Gn(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 8, 8), n);
  }
};
Symbol.dispose && (es.prototype[Symbol.dispose] = es.prototype.free);
var ts = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), xg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), xg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_hdrscanlineplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, n;
    try {
      let i = y.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get exposure() {
    return y.hdrscanlineplanjs_exposure(this.__wbg_ptr);
  }
  get gamma() {
    return y.hdrscanlineplanjs_gamma(this.__wbg_ptr);
  }
  get height() {
    return y.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = y.hdrscanlineplanjs_offsets(this.__wbg_ptr);
    var n = Gn(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 8, 8), n);
  }
  get width() {
    return y.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ts.prototype[Symbol.dispose] = ts.prototype.free);
var ns = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), kg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), kg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_histogramresult_free(t, 0);
  }
  get counts() {
    let t = y.histogramresult_counts(this.__wbg_ptr);
    var n = Pr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get max() {
    return y.histogramresult_max(this.__wbg_ptr);
  }
  get min() {
    return y.histogramresult_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return y.histogramresult_non_finite_count(this.__wbg_ptr) >>> 0;
  }
  get total() {
    return y.histogramresult_total(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ns.prototype[Symbol.dispose] = ns.prototype.free);
var is = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Sg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Sg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_imagestats_free(t, 0);
  }
  get max() {
    return y.imagestats_max(this.__wbg_ptr);
  }
  get mean() {
    return y.imagestats_mean(this.__wbg_ptr);
  }
  get min() {
    return y.imagestats_min(this.__wbg_ptr);
  }
  get non_finite_count() {
    return y.imagestats_non_finite_count(this.__wbg_ptr);
  }
  get std() {
    return y.imagestats_std(this.__wbg_ptr);
  }
  get total_count() {
    return y.imagestats_total_count(this.__wbg_ptr);
  }
  get valid_count() {
    return y.imagestats_valid_count(this.__wbg_ptr);
  }
};
Symbol.dispose && (is.prototype[Symbol.dispose] = is.prototype.free);
var rs = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Ig.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ig.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_jpegresult_free(t, 0);
  }
  get channels() {
    return y.jpegresult_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return y.jpegresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u8() {
    let t = y.jpegresult_take_data_as_u8(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get width() {
    return y.jpegresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (rs.prototype[Symbol.dispose] = rs.prototype.free);
var os = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Mg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Mg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_labelresult_free(t, 0);
  }
  get count() {
    return y.labelresult_count(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return y.labelresult_height(this.__wbg_ptr) >>> 0;
  }
  take_labels_as_i32() {
    let t = y.labelresult_take_labels_as_i32(this.__wbg_ptr);
    if (t[3]) throw se(t[2]);
    var n = Pr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get width() {
    return y.labelresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (os.prototype[Symbol.dispose] = os.prototype.free);
var ss = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Og.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Og.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_lowbitpngjs_free(t, 0);
  }
  get bit_depth() {
    return y.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return y.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return y.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return y.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = y.lowbitpngjs_take_data(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  set bit_depth(t) {
    y.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
  }
  set color_type(t) {
    y.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
  }
  set height(t) {
    y.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
  }
  set width(t) {
    y.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
  }
};
Symbol.dispose && (ss.prototype[Symbol.dispose] = ss.prototype.free);
var as = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Cg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_niftidataset_free(t, 0);
  }
  decode(t) {
    let n = vc(t, y.__wbindgen_malloc, y.__wbindgen_realloc),
      i = de,
      r = y.niftidataset_decode(this.__wbg_ptr, n, i);
    if (r[2]) throw se(r[1]);
    return Fi.__wrap(r[0]);
  }
  constructor(t) {
    let n = Zt(t, y.__wbindgen_malloc),
      i = de,
      r = y.niftidataset_new(n, i);
    if (r[2]) throw se(r[1]);
    return ((this.__wbg_ptr = r[0]), Cg.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (as.prototype[Symbol.dispose] = as.prototype.free);
var ls = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ag.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_numpydataset_free(t, 0);
  }
  decode(t) {
    let n = vc(t, y.__wbindgen_malloc, y.__wbindgen_realloc),
      i = de,
      r = y.numpydataset_decode(this.__wbg_ptr, n, i);
    if (r[2]) throw se(r[1]);
    return Fi.__wrap(r[0]);
  }
  constructor(t) {
    let n = Zt(t, y.__wbindgen_malloc),
      i = de,
      r = y.numpydataset_new(n, i);
    if (r[2]) throw se(r[1]);
    return ((this.__wbg_ptr = r[0]), Ag.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (ls.prototype[Symbol.dispose] = ls.prototype.free);
var cs = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Fg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Fg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_pngresult_free(t, 0);
  }
  get bit_depth() {
    return y.pngresult_bit_depth(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return y.pngresult_channels(this.__wbg_ptr) >>> 0;
  }
  get color_type() {
    return y.pngresult_color_type(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return y.pngresult_height(this.__wbg_ptr) >>> 0;
  }
  take_data_as_u16() {
    let t = y.pngresult_take_data_as_u16(this.__wbg_ptr);
    var n = wc(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 2, 2), n);
  }
  get timing_convert_ms() {
    return y.pngresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return y.pngresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_read_info_ms() {
    return y.pngresult_timing_read_info_ms(this.__wbg_ptr);
  }
  get timing_total_ms() {
    return y.pngresult_timing_total_ms(this.__wbg_ptr);
  }
  get width() {
    return y.pngresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (cs.prototype[Symbol.dispose] = cs.prototype.free);
var Fr = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Dg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Dg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_pngrgba8js_free(t, 0);
  }
  get height() {
    return y.pngrgba8js_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = y.pngrgba8js_take_data(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get width() {
    return y.pngrgba8js_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Fr.prototype[Symbol.dispose] = Fr.prototype.free);
var fs = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Eg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Eg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_psdcompositeplanjs_free(t, 0);
  }
  get compression() {
    return y.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get global_alpha() {
    return y.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
  }
  get grayscale() {
    return y.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
  }
  get height() {
    return y.psdcompositeplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get row_counts() {
    let t = y.psdcompositeplanjs_row_counts(this.__wbg_ptr);
    var n = Cr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get row_offsets() {
    let t = y.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var n = Gn(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 8, 8), n);
  }
  get targets() {
    let t = y.psdcompositeplanjs_targets(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get width() {
    return y.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (fs.prototype[Symbol.dispose] = fs.prototype.free);
var us = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Lg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Lg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_rawrangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let n = y.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
    if (n[2]) throw se(n[1]);
    return n[0] >>> 0;
  }
  get has_range() {
    return y.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
  }
  get max() {
    return y.rawrangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return y.rawrangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = y.rawrangeresult_take_data(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  take_planes() {
    let t = y.rawrangeresult_take_planes(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
};
Symbol.dispose && (us.prototype[Symbol.dispose] = us.prototype.free);
var ds = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Pg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_rgbalayercompositor_free(t, 0);
  }
  add_arithmetic_f32_surface(t, n, i, r) {
    let o = +n,
      s = +i,
      a = +r,
      c = bt(t, y.__wbindgen_malloc),
      l = de,
      f = y.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, c, l, o, s, a);
    if (f[1]) throw se(f[0]);
  }
  add_channels_f32(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = bt(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_channels_f64(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = Q2(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_channels_i16(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = Ci(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_channels_i32(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = yc(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_channels_i8(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = Zt(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_channels_u16(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = Ci(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_channels_u32(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = yc(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_channels_u8(t, n, i, r, o, s, a, c, l) {
    let f = +n,
      d = +i,
      u = +r,
      h = +o,
      p = +s,
      g = +a,
      m = +c,
      _ = +l,
      v = Zt(t, y.__wbindgen_malloc),
      w = de,
      b = y.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, v, w, f, d, u, h, p, g, m, _);
    if (b[1]) throw se(b[0]);
  }
  add_f32(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = bt(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_add_f32(this.__wbg_ptr, m, _, l, f, d, u, h, p, g);
    if (v[1]) throw se(v[0]);
  }
  add_u16(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = Ci(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_add_u16(this.__wbg_ptr, m, _, l, f, d, u, h, p, g);
    if (v[1]) throw se(v[0]);
  }
  add_u8(t, n, i, r, o, s, a) {
    let c = +n,
      l = +i,
      f = +r,
      d = +o,
      u = +s,
      h = +a,
      p = Zt(t, y.__wbindgen_malloc),
      g = de,
      m = y.rgbalayercompositor_add_u8(this.__wbg_ptr, p, g, c, l, f, d, u, h);
    if (m[1]) throw se(m[0]);
  }
  apply_brightness_mask_f32_surface(t, n, i, r) {
    let o = +n,
      s = +i,
      a = +r,
      c = bt(t, y.__wbindgen_malloc),
      l = de,
      f = y.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, c, l, o, s, a);
    if (f[1]) throw se(f[0]);
  }
  begin_isolated_f32(t, n, i, r, o, s) {
    let a = +n,
      c = +i,
      l = +r,
      f = +o,
      d = +s,
      u = bt(t, y.__wbindgen_malloc),
      h = de,
      p = y.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, u, h, a, c, l, f, d);
    if (p[1]) throw se(p[0]);
  }
  begin_isolated_u16(t, n, i, r, o, s) {
    let a = +n,
      c = +i,
      l = +r,
      f = +o,
      d = +s,
      u = Ci(t, y.__wbindgen_malloc),
      h = de,
      p = y.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, u, h, a, c, l, f, d);
    if (p[1]) throw se(p[0]);
  }
  begin_isolated_u8(t, n, i, r, o) {
    let s = +n,
      a = +i,
      c = +r,
      l = +o,
      f = Zt(t, y.__wbindgen_malloc),
      d = de,
      u = y.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, f, d, s, a, c, l);
    if (u[1]) throw se(u[0]);
  }
  get covered_count() {
    return y.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
  }
  finish_isolated(t, n) {
    let i = y.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, n);
    if (i[1]) throw se(i[0]);
  }
  isolated_add_arithmetic_f32_surface(t, n, i, r) {
    let o = +n,
      s = +i,
      a = +r,
      c = bt(t, y.__wbindgen_malloc),
      l = de,
      f = y.rgbalayercompositor_isolated_add_arithmetic_f32_surface(this.__wbg_ptr, c, l, o, s, a);
    if (f[1]) throw se(f[0]);
  }
  isolated_add_f32_surface(t, n, i, r) {
    let o = +n,
      s = +i,
      a = +r,
      c = bt(t, y.__wbindgen_malloc),
      l = de,
      f = y.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, c, l, o, s, a);
    if (f[1]) throw se(f[0]);
  }
  isolated_apply_alpha_mask_f32(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = bt(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_isolated_apply_alpha_mask_f32(
        this.__wbg_ptr,
        m,
        _,
        l,
        f,
        d,
        u,
        h,
        p,
        g
      );
    if (v[1]) throw se(v[0]);
  }
  isolated_apply_alpha_mask_u16(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = Ci(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_isolated_apply_alpha_mask_u16(
        this.__wbg_ptr,
        m,
        _,
        l,
        f,
        d,
        u,
        h,
        p,
        g
      );
    if (v[1]) throw se(v[0]);
  }
  isolated_apply_alpha_mask_u8(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = Zt(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_isolated_apply_alpha_mask_u8(
        this.__wbg_ptr,
        m,
        _,
        l,
        f,
        d,
        u,
        h,
        p,
        g
      );
    if (v[1]) throw se(v[0]);
  }
  isolated_apply_direct(t, n, i) {
    let r = +t,
      o = +i,
      s = bt(n, y.__wbindgen_malloc),
      a = de,
      c = y.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, r, s, a, o);
    if (c[1]) throw se(c[0]);
  }
  isolated_apply_hue(t, n, i, r, o) {
    let s = y.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, n, i, r, o);
    if (s[1]) throw se(s[0]);
  }
  isolated_apply_lut(t, n) {
    let i = +n,
      r = bt(t, y.__wbindgen_malloc),
      o = de,
      s = y.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, r, o, i);
    if (s[1]) throw se(s[0]);
  }
  isolated_apply_selective_hue(t, n) {
    let i = +n,
      r = bt(t, y.__wbindgen_malloc),
      o = de,
      s = y.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, r, o, i);
    if (s[1]) throw se(s[0]);
  }
  isolated_begin_masked_adjustment() {
    let t = y.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (t[1]) throw se(t[0]);
  }
  isolated_finish_masked_adjustment_f32(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = bt(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
        this.__wbg_ptr,
        m,
        _,
        l,
        f,
        d,
        u,
        h,
        p,
        g
      );
    if (v[1]) throw se(v[0]);
  }
  isolated_finish_masked_adjustment_u16(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = Ci(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
        this.__wbg_ptr,
        m,
        _,
        l,
        f,
        d,
        u,
        h,
        p,
        g
      );
    if (v[1]) throw se(v[0]);
  }
  isolated_finish_masked_adjustment_u8(t, n, i, r, o, s, a, c) {
    let l = +n,
      f = +i,
      d = +r,
      u = +o,
      h = +s,
      p = +a,
      g = +c,
      m = Zt(t, y.__wbindgen_malloc),
      _ = de,
      v = y.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
        this.__wbg_ptr,
        m,
        _,
        l,
        f,
        d,
        u,
        h,
        p,
        g
      );
    if (v[1]) throw se(v[0]);
  }
  get max_value() {
    return y.rgbalayercompositor_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return y.rgbalayercompositor_min_value(this.__wbg_ptr);
  }
  constructor(t, n, i) {
    let r = y.rgbalayercompositor_new(t, n, i);
    if (r[2]) throw se(r[1]);
    return ((this.__wbg_ptr = r[0]), Pg.register(this, this.__wbg_ptr, this), this);
  }
  take_data() {
    let t = y.rgbalayercompositor_take_data(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  take_data_as_channels(t) {
    let n = y.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
    if (n[3]) throw se(n[2]);
    var i = Ye(n[0], n[1]).slice();
    return (y.__wbindgen_free(n[0], n[1] * 4, 4), i);
  }
  take_isolated_surface() {
    let t = y.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (t[3]) throw se(t[2]);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
};
Symbol.dispose && (ds.prototype[Symbol.dispose] = ds.prototype.free);
var hs = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Ug.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ug.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_stabilitycurveresult_free(t, 0);
  }
  get area_fractions() {
    let t = y.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var n = Gn(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 8, 8), n);
  }
  get bins() {
    let t = y.stabilitycurveresult_bins(this.__wbg_ptr);
    var n = Pr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get object_counts() {
    let t = y.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var n = Cr(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get plateau_width() {
    return y.stabilitycurveresult_plateau_width(this.__wbg_ptr);
  }
  get suggested_bin() {
    return y.stabilitycurveresult_suggested_bin(this.__wbg_ptr);
  }
  get values() {
    let t = y.stabilitycurveresult_values(this.__wbg_ptr);
    var n = Gn(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 8, 8), n);
  }
};
Symbol.dispose && (hs.prototype[Symbol.dispose] = hs.prototype.free);
var ps = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Tg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Tg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tgaresult_free(t, 0);
  }
  get has_alpha() {
    return y.tgaresult_has_alpha(this.__wbg_ptr) !== 0;
  }
  get height() {
    return y.tgaresult_height(this.__wbg_ptr) >>> 0;
  }
  get is_grey() {
    return y.tgaresult_is_grey(this.__wbg_ptr) !== 0;
  }
  get pixel_depth() {
    return y.tgaresult_pixel_depth(this.__wbg_ptr) >>> 0;
  }
  get run_length() {
    return y.tgaresult_run_length(this.__wbg_ptr) !== 0;
  }
  take_rgba() {
    let t = y.tgaresult_take_rgba(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get width() {
    return y.tgaresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ps.prototype[Symbol.dispose] = ps.prototype.free);
var gs = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Rg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Rg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tifffloatstripplanjs_free(t, 0);
  }
  get bits_per_sample() {
    return y.tifffloatstripplanjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get block_count() {
    return y.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
  }
  get blocks_across() {
    return y.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
  }
  get blocks_per_unit() {
    return y.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return y.tifffloatstripplanjs_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return y.tifffloatstripplanjs_compression(this.__wbg_ptr) >>> 0;
  }
  get counts() {
    let t = y.tifffloatstripplanjs_counts(this.__wbg_ptr);
    var n = Gn(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 8, 8), n);
  }
  get height() {
    return y.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get jpeg_tables() {
    let t = y.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get lerc_additional_compression() {
    return y.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
  }
  get little_endian() {
    return y.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
  }
  get offsets() {
    let t = y.tifffloatstripplanjs_offsets(this.__wbg_ptr);
    var n = Gn(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 8, 8), n);
  }
  get orientation() {
    return y.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
  }
  get photometric_interpretation() {
    return y.tifffloatstripplanjs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return y.tifffloatstripplanjs_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  get predictor() {
    return y.tifffloatstripplanjs_predictor(this.__wbg_ptr) >>> 0;
  }
  preview_input() {
    let t = y.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
    return Dr.__wrap(t);
  }
  get rows_per_strip() {
    return y.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return y.tifffloatstripplanjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  get strip_count() {
    return y.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return y.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return y.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
  }
  get width() {
    return y.tifffloatstripplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (gs.prototype[Symbol.dispose] = gs.prototype.free);
var Dr = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), zg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), zg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tiffpreviewinput_free(t, 0);
  }
  input_ptr(t) {
    let n = y.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
    if (n[2]) throw se(n[1]);
    return n[0] >>> 0;
  }
  get memory() {
    return y.tiffpreviewinput_memory(this.__wbg_ptr);
  }
  sample(t, n, i, r) {
    let o = +n,
      s = +i,
      a = +r,
      c = yc(t, y.__wbindgen_malloc),
      l = de,
      f = y.tiffpreviewinput_sample(this.__wbg_ptr, c, l, o, s, a);
    if (f[2]) throw se(f[1]);
    return Er.__wrap(f[0]);
  }
};
Symbol.dispose && (Dr.prototype[Symbol.dispose] = Dr.prototype.free);
var Er = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Bg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Bg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tiffpreviewrangeresult_free(t, 0);
  }
  get max() {
    return y.tiffpreviewrangeresult_max(this.__wbg_ptr);
  }
  get min() {
    return y.tiffpreviewrangeresult_min(this.__wbg_ptr);
  }
  take_data() {
    let t = y.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
};
Symbol.dispose && (Er.prototype[Symbol.dispose] = Er.prototype.free);
var _s = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), jg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tiffregiondecoder_free(t, 0);
  }
  decode(t, n, i, r, o) {
    let s = y.tiffregiondecoder_decode(this.__wbg_ptr, t, n, i, r, o);
    if (s[2]) throw se(s[1]);
    return Lr.__wrap(s[0]);
  }
  constructor(t) {
    let n = Zt(t, y.__wbindgen_malloc),
      i = de,
      r = y.tiffregiondecoder_new(n, i);
    return ((this.__wbg_ptr = r), jg.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (_s.prototype[Symbol.dispose] = _s.prototype.free);
var Lr = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Ng.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Ng.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tiffregionjs_free(t, 0);
  }
  get bits_per_sample() {
    return y.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get blocks_decoded() {
    return y.tiffregionjs_blocks_decoded(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return y.tiffregionjs_channels(this.__wbg_ptr) >>> 0;
  }
  get height() {
    return y.tiffregionjs_height(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return y.tiffregionjs_sample_format(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = y.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get width() {
    return y.tiffregionjs_width(this.__wbg_ptr) >>> 0;
  }
  get x() {
    return y.tiffregionjs_x(this.__wbg_ptr) >>> 0;
  }
  get y() {
    return y.tiffregionjs_y(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Lr.prototype[Symbol.dispose] = Lr.prototype.free);
var ms = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Vg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Vg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, n;
    try {
      let i = y.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get bits_per_sample() {
    return y.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return y.tiffresult_channels(this.__wbg_ptr) >>> 0;
  }
  get compression() {
    return y.tiffresult_compression(this.__wbg_ptr) >>> 0;
  }
  get data_len() {
    return y.tiffresult_data_len(this.__wbg_ptr) >>> 0;
  }
  get direct_decode() {
    return y.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
  }
  get geo_json() {
    let t, n;
    try {
      let i = y.tiffresult_geo_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get_data_as_f32() {
    let t = y.tiffresult_get_data_as_f32(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  get_data_bytes() {
    let t = y.tiffresult_get_data_bytes(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get height() {
    return y.tiffresult_height(this.__wbg_ptr) >>> 0;
  }
  get max_value() {
    return y.tiffresult_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return y.tiffresult_min_value(this.__wbg_ptr);
  }
  get ome_xml() {
    let t, n;
    try {
      let i = y.tiffresult_ome_xml(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get page_directory_json() {
    let t, n;
    try {
      let i = y.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get photometric_interpretation() {
    return y.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return y.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
  }
  planes_f32() {
    let t = y.tiffresult_planes_f32(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  planes_u8() {
    let t = y.tiffresult_planes_u8(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get predictor() {
    return y.tiffresult_predictor(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return y.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
  get sample_format() {
    return y.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return y.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get strip_byte_count_max() {
    return y.tiffresult_strip_byte_count_max(this.__wbg_ptr);
  }
  get strip_byte_count_total() {
    return y.tiffresult_strip_byte_count_total(this.__wbg_ptr);
  }
  get strip_count() {
    return y.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
  }
  take_data_as_f32() {
    let t = y.tiffresult_take_data_as_f32(this.__wbg_ptr);
    var n = Ye(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 4, 4), n);
  }
  take_data_as_u8() {
    let t = y.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var n = Ze(t[0], t[1]).slice();
    return (y.__wbindgen_free(t[0], t[1] * 1, 1), n);
  }
  get tile_count() {
    return y.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
  }
  get tile_length() {
    return y.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
  }
  get tile_width() {
    return y.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
  }
  get timing_convert_ms() {
    return y.tiffresult_timing_convert_ms(this.__wbg_ptr);
  }
  get timing_decode_ms() {
    return y.tiffresult_timing_decode_ms(this.__wbg_ptr);
  }
  get timing_metadata_ms() {
    return y.tiffresult_timing_metadata_ms(this.__wbg_ptr);
  }
  get timing_pack_ms() {
    return y.tiffresult_timing_pack_ms(this.__wbg_ptr);
  }
  get timing_stats_ms() {
    return y.tiffresult_timing_stats_ms(this.__wbg_ptr);
  }
  get width() {
    return y.tiffresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ms.prototype[Symbol.dispose] = ms.prototype.free);
var bs = class e {
  static __wrap(t) {
    let n = Object.create(e.prototype);
    return ((n.__wbg_ptr = t), Gg.register(n, n.__wbg_ptr, n), n);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), Gg.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    y.__wbg_tiffstripmetadatajs_free(t, 0);
  }
  get all_tags_json() {
    let t, n;
    try {
      let i = y.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get geo_json() {
    let t, n;
    try {
      let i = y.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get ome_xml() {
    let t, n;
    try {
      let i = y.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get page_count() {
    return y.tiffstripmetadatajs_page_count(this.__wbg_ptr) >>> 0;
  }
  get page_directory_json() {
    let t, n;
    try {
      let i = y.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
      return ((t = i[0]), (n = i[1]), Ue(i[0], i[1]));
    } finally {
      y.__wbindgen_free(t, n, 1);
    }
  }
  get photometric_interpretation() {
    return y.tiffstripmetadatajs_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get rows_per_strip() {
    return y.tiffstripmetadatajs_rows_per_strip(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (bs.prototype[Symbol.dispose] = bs.prototype.free);
function Hg(e) {
  let t = Zt(e, y.__wbindgen_malloc),
    n = de,
    i = y.decode_png_rgba8(t, n);
  if (i[2]) throw se(i[1]);
  return Fr.__wrap(i[0]);
}
function Y2() {
  return {
    __proto__: null,
    './tiff_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, n, i) {
        new Uint8Array(i.buffer, i.byteOffset, i.byteLength).set(Ze(t, n));
      },
      __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
        return y.memory;
      },
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, n) {
        throw new Error(Ue(t, n));
      },
      __wbg_error_757e9472f8410341: function (t, n) {
        let i, r;
        try {
          ((i = t), (r = n), console.error(Ue(t, n)));
        } finally {
          y.__wbindgen_free(i, r, 1);
        }
      },
      __wbg_length_186163212ffe79c3: function (t) {
        return t.length;
      },
      __wbg_length_2bed110acaa683b2: function (t) {
        return t.length;
      },
      __wbg_length_6e9d2869242cabf3: function (t) {
        return t.length;
      },
      __wbg_new_bb74001155cb8ca8: function () {
        return new Error();
      },
      __wbg_now_463ac581d2fc7ea3: function () {
        return Date.now();
      },
      __wbg_set_669b50d3c3710b6b: function (t, n, i) {
        t.set(wc(n, i));
      },
      __wbg_set_d0e2abd6ed08e04c: function (t, n, i) {
        t.set(Ye(n, i));
      },
      __wbg_set_feb3714f475485ba: function (t, n, i) {
        t.set(Ze(n, i));
      },
      __wbg_stack_575c4e0918581b9c: function (t, n) {
        let i = n.stack,
          r = vc(i, y.__wbindgen_malloc, y.__wbindgen_realloc),
          o = de;
        (bc().setInt32((t >>> 0) + 4, o, !0), bc().setInt32((t >>> 0) + 0, r, !0));
      },
      __wbg_subarray_58f388a9247ac0bb: function (t, n, i) {
        return t.subarray(n >>> 0, i >>> 0);
      },
      __wbg_subarray_5f379e2a5196a620: function (t, n, i) {
        return t.subarray(n >>> 0, i >>> 0);
      },
      __wbg_subarray_7343a34544ab34ea: function (t, n, i) {
        return t.subarray(n >>> 0, i >>> 0);
      },
      __wbindgen_generic_0000000000000001: function (t, n) {
        return Ue(t, n);
      },
      __wbindgen_init_externref_table: function () {
        let t = y.__wbindgen_externrefs;
        (t.set(0, void 0),
          t.set(1024, void 0),
          t.set(1025, null),
          t.set(1026, !0),
          t.set(1027, !1));
      },
    },
  };
}
var _g =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_decodedarray_free(e, 1)),
  mg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_demosaicresult_free(e, 1)),
  bg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_exrresult_free(e, 1)),
  yg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_exrzipplanjs_free(e, 1)),
  wg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_f32rangeresult_free(e, 1)),
  vg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_hdrresult_free(e, 1)),
  xg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_hdrscanlineplanjs_free(e, 1)),
  kg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_histogramresult_free(e, 1)),
  Sg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_imagestats_free(e, 1)),
  Ig =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_jpegresult_free(e, 1)),
  Mg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_labelresult_free(e, 1)),
  Og =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_lowbitpngjs_free(e, 1)),
  Cg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_niftidataset_free(e, 1)),
  Ag =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_numpydataset_free(e, 1)),
  Fg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_pngresult_free(e, 1)),
  Dg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_pngrgba8js_free(e, 1)),
  Eg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_psdcompositeplanjs_free(e, 1)),
  Lg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_rawrangeresult_free(e, 1)),
  Pg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_rgbalayercompositor_free(e, 1)),
  Ug =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_stabilitycurveresult_free(e, 1)),
  Tg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tgaresult_free(e, 1)),
  Rg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tifffloatstripplanjs_free(e, 1)),
  zg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tiffpreviewinput_free(e, 1)),
  Bg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tiffpreviewrangeresult_free(e, 1)),
  jg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tiffregiondecoder_free(e, 1)),
  Ng =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tiffregionjs_free(e, 1)),
  Vg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tiffresult_free(e, 1)),
  Gg =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => y.__wbg_tiffstripmetadatajs_free(e, 1));
function Ye(e, t) {
  return ((e = e >>> 0), Xg().subarray(e / 4, e / 4 + t));
}
function Gn(e, t) {
  return ((e = e >>> 0), Wg().subarray(e / 8, e / 8 + t));
}
function Pr(e, t) {
  return ((e = e >>> 0), J2().subarray(e / 4, e / 4 + t));
}
function $g(e, t) {
  e = e >>> 0;
  let n = bc(),
    i = [];
  for (let r = e; r < e + 4 * t; r += 4) i.push(y.__wbindgen_externrefs.get(n.getUint32(r, !0)));
  return (y.__externref_drop_slice(e, t), i);
}
function wc(e, t) {
  return ((e = e >>> 0), Zg().subarray(e / 2, e / 2 + t));
}
function Cr(e, t) {
  return ((e = e >>> 0), Kg().subarray(e / 4, e / 4 + t));
}
function Ze(e, t) {
  return ((e = e >>> 0), Ai().subarray(e / 1, e / 1 + t));
}
var Vn = null;
function bc() {
  return (
    (Vn === null ||
      Vn.buffer.detached === !0 ||
      (Vn.buffer.detached === void 0 && Vn.buffer !== y.memory.buffer)) &&
      (Vn = new DataView(y.memory.buffer)),
    Vn
  );
}
var xr = null;
function Xg() {
  return ((xr === null || xr.byteLength === 0) && (xr = new Float32Array(y.memory.buffer)), xr);
}
var kr = null;
function Wg() {
  return ((kr === null || kr.byteLength === 0) && (kr = new Float64Array(y.memory.buffer)), kr);
}
var Sr = null;
function J2() {
  return ((Sr === null || Sr.byteLength === 0) && (Sr = new Int32Array(y.memory.buffer)), Sr);
}
function Ue(e, t) {
  return ((e = e >>> 0), tx(Ai().subarray(e, e + t)));
}
var Ir = null;
function Zg() {
  return ((Ir === null || Ir.byteLength === 0) && (Ir = new Uint16Array(y.memory.buffer)), Ir);
}
var Mr = null;
function Kg() {
  return ((Mr === null || Mr.byteLength === 0) && (Mr = new Uint32Array(y.memory.buffer)), Mr);
}
var Or = null;
function Ai() {
  return ((Or === null || Or.byteLength === 0) && (Or = new Uint8Array(y.memory.buffer)), Or);
}
function Ci(e, t) {
  let n = t(e.length * 2, 2) >>> 0;
  return (Zg().set(e, n / 2), (de = e.length), n);
}
function yc(e, t) {
  let n = t(e.length * 4, 4) >>> 0;
  return (Kg().set(e, n / 4), (de = e.length), n);
}
function Zt(e, t) {
  let n = t(e.length * 1, 1) >>> 0;
  return (Ai().set(e, n / 1), (de = e.length), n);
}
function bt(e, t) {
  let n = t(e.length * 4, 4) >>> 0;
  return (Xg().set(e, n / 4), (de = e.length), n);
}
function Q2(e, t) {
  let n = t(e.length * 8, 8) >>> 0;
  return (Wg().set(e, n / 8), (de = e.length), n);
}
function vc(e, t, n) {
  if (n === void 0) {
    let a = Ar.encode(e),
      c = t(a.length, 1) >>> 0;
    return (
      Ai()
        .subarray(c, c + a.length)
        .set(a),
      (de = a.length),
      c
    );
  }
  let i = e.length,
    r = t(i, 1) >>> 0,
    o = Ai(),
    s = 0;
  for (; s < i; s++) {
    let a = e.charCodeAt(s);
    if (a > 127) break;
    o[r + s] = a;
  }
  if (s !== i) {
    (s !== 0 && (e = e.slice(s)), (r = n(r, i, (i = s + e.length * 3), 1) >>> 0));
    let a = Ai().subarray(r + s, r + i),
      c = Ar.encodeInto(e, a);
    ((s += c.written), (r = n(r, i, s, 1) >>> 0));
  }
  return ((de = s), r);
}
function se(e) {
  let t = y.__wbindgen_externrefs.get(e);
  return (y.__externref_table_dealloc(e), t);
}
var Ko = new TextDecoder('utf-8', { ignoreBOM: !0 });
Ko.decode();
var ex = 2146435072,
  mc = 0;
function tx(e) {
  return (
    (mc += e.length),
    mc >= ex && ((Ko = new TextDecoder('utf-8', { ignoreBOM: !0 })), Ko.decode(), (mc = e.length)),
    Ko.decode(e)
  );
}
var Ar = new TextEncoder();
'encodeInto' in Ar ||
  (Ar.encodeInto = function (e, t) {
    let n = Ar.encode(e);
    return (t.set(n), { read: e.length, written: n.length });
  });
var de = 0,
  nx,
  ix,
  y;
function rx(e, t) {
  return (
    (ix = e),
    (y = e.exports),
    (nx = t),
    (Vn = null),
    (xr = null),
    (kr = null),
    (Sr = null),
    (Ir = null),
    (Mr = null),
    (Or = null),
    y.__wbindgen_start(),
    y
  );
}
async function ox(e, t) {
  if (typeof Response == 'function' && e instanceof Response) {
    if (!e.ok)
      throw new Error(`failed to fetch Wasm: ${e.status} ${e.statusText} fetching '${e.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(e, t);
      } catch (r) {
        if (n(e.type) && e.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            r
          );
        else throw r;
      }
    let i = await e.arrayBuffer();
    return await WebAssembly.instantiate(i, t);
  } else {
    let i = await WebAssembly.instantiate(e, t);
    return i instanceof WebAssembly.Instance ? { instance: i, module: e } : i;
  }
  function n(i) {
    switch (i) {
      case 'basic':
      case 'cors':
      case 'default':
        return !0;
    }
    return !1;
  }
}
var vr;
async function qg(e) {
  return y !== void 0
    ? y
    : (vr === void 0 &&
        ((vr = sx(e)),
        vr.catch(() => {
          vr = void 0;
        })),
      vr);
}
async function sx(e) {
  (e !== void 0 &&
    (Object.getPrototypeOf(e) === Object.prototype
      ? ({ module_or_path: e } = e)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    e === void 0 && (e = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = Y2();
  (typeof e == 'string' ||
    (typeof Request == 'function' && e instanceof Request) ||
    (typeof URL == 'function' && e instanceof URL)) &&
    (e = fetch(e));
  let { instance: n, module: i } = await ox(await e, t);
  return rx(n, i);
}
function ys(e, t = new Set(), n = 0) {
  if (e == null || n > 5) return [...t];
  if (e instanceof ArrayBuffer) t.add(e);
  else if (ArrayBuffer.isView(e) && e.buffer instanceof ArrayBuffer) t.add(e.buffer);
  else if (Array.isArray(e)) for (let i of e) ys(i, t, n + 1);
  else if (typeof e == 'object' && e.constructor === Object)
    for (let i of Object.values(e)) ys(i, t, n + 1);
  return [...t];
}
var Yg = Promise.resolve();
function ax(e) {
  return qg({ module_or_path: e }).then(
    () => {
      Qp(t => {
        let n;
        try {
          n = Hg(t);
        } catch {
          return null;
        }
        let i = { width: n.width, height: n.height, data: n.take_data() };
        return (n.free(), i);
      });
    },
    t => console.warn('[LayeredDecodeWorker] PNG decoding stays in JavaScript:', t)
  );
}
var lx = 1e6,
  cx = 15e3,
  Ur = null,
  fx = 1;
function xc() {
  if (!Ur) {
    let e = Math.max(2, Math.min(8, (self.navigator?.hardwareConcurrency || 4) - 2));
    Ur = Array.from({ length: e }, () => new Worker(self.location.href, { type: 'module' }));
  }
  return Ur;
}
function ux(e, t, n, i) {
  let r = fx++;
  return new Promise((o, s) => {
    let a = setTimeout(() => c(new Error('band composite timed out')), cx),
      c = (d, u) => {
        (clearTimeout(a),
          e.removeEventListener('message', l),
          e.removeEventListener('error', f),
          d ? s(d) : o(u));
      },
      l = d => {
        d.data?.bandId === r && (d.data.error ? c(new Error(d.data.error)) : c(null, d.data));
      },
      f = d => c(new Error(d.message || 'band worker failed'));
    (e.addEventListener('message', l),
      e.addEventListener('error', f),
      e.postMessage({ type: 'composite-band', bandId: r, layers: t, width: n, rows: i }, ys(t)));
  });
}
async function dx(e, t, n) {
  if (t * n < lx || !hg(e) || typeof Worker != 'function') return null;
  try {
    let i = xc(),
      r = Math.min(i.length, n),
      o = await Promise.all(
        i.slice(0, r).map((s, a) => {
          let c = Math.round((a * n) / r),
            l = Math.round(((a + 1) * n) / r);
          return ux(s, pg(e, c, l), t, l - c);
        })
      );
    return gg(
      o.map(s => s.result),
      t,
      n,
      o.map(s => s.range)
    );
  } catch (i) {
    return (
      console.warn('[LayeredDecodeWorker] Composite bands failed, compositing on one thread:', i),
      Ur?.forEach(r => r.terminate()),
      (Ur = null),
      null
    );
  }
}
cg(dx);
self.onmessage = async e => {
  let t = e.data;
  if (t.type === 'composite-band') {
    try {
      let s = _r(t.layers, t.width, t.rows);
      self.postMessage({ bandId: t.bandId, result: s, range: _c(s) }, [s.data.buffer]);
    } catch (s) {
      self.postMessage({ bandId: t.bandId, error: String(s?.message || s) });
    }
    return;
  }
  if (t.type === 'init') {
    if (
      (t.tiffWasmModule instanceof WebAssembly.Module && (Yg = ax(t.tiffWasmModule)),
      t.prewarmBands && typeof Worker == 'function')
    )
      try {
        xc();
      } catch {}
    self.postMessage({ type: 'ready', caps: { layered: !0 } });
    return;
  }
  let { id: n, format: i, buffer: r, options: o } = t;
  if (i === 'xcf' && typeof Worker == 'function')
    try {
      xc();
    } catch {}
  try {
    await Yg;
    let s = await fg(i, r, o || {});
    (o?.returnSource && (s.sourceBuffer = r),
      self.postMessage({ id: n, ok: !0, result: s }, ys(s)));
  } catch (s) {
    self.postMessage({ id: n, ok: !1, error: String(s?.message || s), buffer: r }, [r]);
  }
};
