var g0 = Object.create;
var dl = Object.defineProperty;
var m0 = Object.getOwnPropertyDescriptor;
var b0 = Object.getOwnPropertyNames;
var y0 = Object.getPrototypeOf,
  w0 = Object.prototype.hasOwnProperty;
var he = (e, n) => () => (n || e((n = { exports: {} }).exports, n), n.exports);
var _0 = (e, n, t, i) => {
  if ((n && typeof n == 'object') || typeof n == 'function')
    for (let r of b0(n))
      !w0.call(e, r) &&
        r !== t &&
        dl(e, r, { get: () => n[r], enumerable: !(i = m0(n, r)) || i.enumerable });
  return e;
};
var v0 = (e, n, t) => (
  (t = e != null ? g0(y0(e)) : {}),
  _0(n || !e || !e.__esModule ? dl(t, 'default', { value: e, enumerable: !0 }) : t, e)
);
var jl = he((g2, qn) => {
  'use strict';
  function Yn(e) {
    let n = e.length;
    for (; --n >= 0;) e[n] = 0;
  }
  var z0 = 0,
    Il = 1,
    N0 = 2,
    j0 = 3,
    V0 = 258,
    ea = 29,
    Ti = 256,
    Oi = Ti + 1 + ea,
    Wn = 30,
    ta = 19,
    Dl = 2 * Oi + 1,
    An = 15,
    Ko = 16,
    G0 = 7,
    na = 256,
    El = 16,
    Fl = 17,
    Ml = 18,
    Jo = new Uint8Array([
      0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
    ]),
    Fr = new Uint8Array([
      0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
      13,
    ]),
    $0 = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
    Cl = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
    H0 = 512,
    Ht = new Array((Oi + 2) * 2);
  Yn(Ht);
  var Ci = new Array(Wn * 2);
  Yn(Ci);
  var Li = new Array(H0);
  Yn(Li);
  var Pi = new Array(V0 - j0 + 1);
  Yn(Pi);
  var ia = new Array(ea);
  Yn(ia);
  var Mr = new Array(Wn);
  Yn(Mr);
  function Wo(e, n, t, i, r) {
    ((this.static_tree = e),
      (this.extra_bits = n),
      (this.extra_base = t),
      (this.elems = i),
      (this.max_length = r),
      (this.has_stree = e && e.length));
  }
  var Ol, Ll, Pl;
  function Yo(e, n) {
    ((this.dyn_tree = e), (this.max_code = 0), (this.stat_desc = n));
  }
  var Ul = e => (e < 256 ? Li[e] : Li[256 + (e >>> 7)]),
    Ui = (e, n) => {
      ((e.pending_buf[e.pending++] = n & 255), (e.pending_buf[e.pending++] = (n >>> 8) & 255));
    },
    Ke = (e, n, t) => {
      e.bi_valid > Ko - t
        ? ((e.bi_buf |= (n << e.bi_valid) & 65535),
          Ui(e, e.bi_buf),
          (e.bi_buf = n >> (Ko - e.bi_valid)),
          (e.bi_valid += t - Ko))
        : ((e.bi_buf |= (n << e.bi_valid) & 65535), (e.bi_valid += t));
    },
    At = (e, n, t) => {
      Ke(e, t[n * 2], t[n * 2 + 1]);
    },
    Tl = (e, n) => {
      let t = 0;
      do ((t |= e & 1), (e >>>= 1), (t <<= 1));
      while (--n > 0);
      return t >>> 1;
    },
    Z0 = e => {
      e.bi_valid === 16
        ? (Ui(e, e.bi_buf), (e.bi_buf = 0), (e.bi_valid = 0))
        : e.bi_valid >= 8 &&
          ((e.pending_buf[e.pending++] = e.bi_buf & 255), (e.bi_buf >>= 8), (e.bi_valid -= 8));
    },
    X0 = (e, n) => {
      let t = n.dyn_tree,
        i = n.max_code,
        r = n.stat_desc.static_tree,
        o = n.stat_desc.has_stree,
        a = n.stat_desc.extra_bits,
        s = n.stat_desc.extra_base,
        c = n.stat_desc.max_length,
        l,
        f,
        h,
        u,
        d,
        p,
        _ = 0;
      for (u = 0; u <= An; u++) e.bl_count[u] = 0;
      for (t[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < Dl; l++)
        ((f = e.heap[l]),
          (u = t[t[f * 2 + 1] * 2 + 1] + 1),
          u > c && ((u = c), _++),
          (t[f * 2 + 1] = u),
          !(f > i) &&
            (e.bl_count[u]++,
            (d = 0),
            f >= s && (d = a[f - s]),
            (p = t[f * 2]),
            (e.opt_len += p * (u + d)),
            o && (e.static_len += p * (r[f * 2 + 1] + d))));
      if (_ !== 0) {
        do {
          for (u = c - 1; e.bl_count[u] === 0;) u--;
          (e.bl_count[u]--, (e.bl_count[u + 1] += 2), e.bl_count[c]--, (_ -= 2));
        } while (_ > 0);
        for (u = c; u !== 0; u--)
          for (f = e.bl_count[u]; f !== 0;)
            ((h = e.heap[--l]),
              !(h > i) &&
                (t[h * 2 + 1] !== u &&
                  ((e.opt_len += (u - t[h * 2 + 1]) * t[h * 2]), (t[h * 2 + 1] = u)),
                f--));
      }
    },
    Rl = (e, n, t) => {
      let i = new Array(An + 1),
        r = 0,
        o,
        a;
      for (o = 1; o <= An; o++) ((r = (r + t[o - 1]) << 1), (i[o] = r));
      for (a = 0; a <= n; a++) {
        let s = e[a * 2 + 1];
        s !== 0 && (e[a * 2] = Tl(i[s]++, s));
      }
    },
    K0 = () => {
      let e,
        n,
        t,
        i,
        r,
        o = new Array(An + 1);
      for (t = 0, i = 0; i < ea - 1; i++) for (ia[i] = t, e = 0; e < 1 << Jo[i]; e++) Pi[t++] = i;
      for (Pi[t - 1] = i, r = 0, i = 0; i < 16; i++)
        for (Mr[i] = r, e = 0; e < 1 << Fr[i]; e++) Li[r++] = i;
      for (r >>= 7; i < Wn; i++)
        for (Mr[i] = r << 7, e = 0; e < 1 << (Fr[i] - 7); e++) Li[256 + r++] = i;
      for (n = 0; n <= An; n++) o[n] = 0;
      for (e = 0; e <= 143;) ((Ht[e * 2 + 1] = 8), e++, o[8]++);
      for (; e <= 255;) ((Ht[e * 2 + 1] = 9), e++, o[9]++);
      for (; e <= 279;) ((Ht[e * 2 + 1] = 7), e++, o[7]++);
      for (; e <= 287;) ((Ht[e * 2 + 1] = 8), e++, o[8]++);
      for (Rl(Ht, Oi + 1, o), e = 0; e < Wn; e++) ((Ci[e * 2 + 1] = 5), (Ci[e * 2] = Tl(e, 5)));
      ((Ol = new Wo(Ht, Jo, Ti + 1, Oi, An)),
        (Ll = new Wo(Ci, Fr, 0, Wn, An)),
        (Pl = new Wo(new Array(0), $0, 0, ta, G0)));
    },
    Bl = e => {
      let n;
      for (n = 0; n < Oi; n++) e.dyn_ltree[n * 2] = 0;
      for (n = 0; n < Wn; n++) e.dyn_dtree[n * 2] = 0;
      for (n = 0; n < ta; n++) e.bl_tree[n * 2] = 0;
      ((e.dyn_ltree[na * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
    },
    zl = e => {
      (e.bi_valid > 8 ? Ui(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
        (e.bi_buf = 0),
        (e.bi_valid = 0));
    },
    vl = (e, n, t, i) => {
      let r = n * 2,
        o = t * 2;
      return e[r] < e[o] || (e[r] === e[o] && i[n] <= i[t]);
    },
    qo = (e, n, t) => {
      let i = e.heap[t],
        r = t << 1;
      for (
        ;
        r <= e.heap_len &&
        (r < e.heap_len && vl(n, e.heap[r + 1], e.heap[r], e.depth) && r++,
        !vl(n, i, e.heap[r], e.depth));
      )
        ((e.heap[t] = e.heap[r]), (t = r), (r <<= 1));
      e.heap[t] = i;
    },
    xl = (e, n, t) => {
      let i,
        r,
        o = 0,
        a,
        s;
      if (e.sym_next !== 0)
        do
          ((i = e.pending_buf[e.sym_buf + o++] & 255),
            (i += (e.pending_buf[e.sym_buf + o++] & 255) << 8),
            (r = e.pending_buf[e.sym_buf + o++]),
            i === 0
              ? At(e, r, n)
              : ((a = Pi[r]),
                At(e, a + Ti + 1, n),
                (s = Jo[a]),
                s !== 0 && ((r -= ia[a]), Ke(e, r, s)),
                i--,
                (a = Ul(i)),
                At(e, a, t),
                (s = Fr[a]),
                s !== 0 && ((i -= Mr[a]), Ke(e, i, s))));
        while (o < e.sym_next);
      At(e, na, n);
    },
    Qo = (e, n) => {
      let t = n.dyn_tree,
        i = n.stat_desc.static_tree,
        r = n.stat_desc.has_stree,
        o = n.stat_desc.elems,
        a,
        s,
        c = -1,
        l;
      for (e.heap_len = 0, e.heap_max = Dl, a = 0; a < o; a++)
        t[a * 2] !== 0 ? ((e.heap[++e.heap_len] = c = a), (e.depth[a] = 0)) : (t[a * 2 + 1] = 0);
      for (; e.heap_len < 2;)
        ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
          (t[l * 2] = 1),
          (e.depth[l] = 0),
          e.opt_len--,
          r && (e.static_len -= i[l * 2 + 1]));
      for (n.max_code = c, a = e.heap_len >> 1; a >= 1; a--) qo(e, t, a);
      l = o;
      do
        ((a = e.heap[1]),
          (e.heap[1] = e.heap[e.heap_len--]),
          qo(e, t, 1),
          (s = e.heap[1]),
          (e.heap[--e.heap_max] = a),
          (e.heap[--e.heap_max] = s),
          (t[l * 2] = t[a * 2] + t[s * 2]),
          (e.depth[l] = (e.depth[a] >= e.depth[s] ? e.depth[a] : e.depth[s]) + 1),
          (t[a * 2 + 1] = t[s * 2 + 1] = l),
          (e.heap[1] = l++),
          qo(e, t, 1));
      while (e.heap_len >= 2);
      ((e.heap[--e.heap_max] = e.heap[1]), X0(e, n), Rl(t, c, e.bl_count));
    },
    Sl = (e, n, t) => {
      let i,
        r = -1,
        o,
        a = n[1],
        s = 0,
        c = 7,
        l = 4;
      for (a === 0 && ((c = 138), (l = 3)), n[(t + 1) * 2 + 1] = 65535, i = 0; i <= t; i++)
        ((o = a),
          (a = n[(i + 1) * 2 + 1]),
          !(++s < c && o === a) &&
            (s < l
              ? (e.bl_tree[o * 2] += s)
              : o !== 0
                ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[El * 2]++)
                : s <= 10
                  ? e.bl_tree[Fl * 2]++
                  : e.bl_tree[Ml * 2]++,
            (s = 0),
            (r = o),
            a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
    },
    kl = (e, n, t) => {
      let i,
        r = -1,
        o,
        a = n[1],
        s = 0,
        c = 7,
        l = 4;
      for (a === 0 && ((c = 138), (l = 3)), i = 0; i <= t; i++)
        if (((o = a), (a = n[(i + 1) * 2 + 1]), !(++s < c && o === a))) {
          if (s < l)
            do At(e, o, e.bl_tree);
            while (--s !== 0);
          else
            o !== 0
              ? (o !== r && (At(e, o, e.bl_tree), s--), At(e, El, e.bl_tree), Ke(e, s - 3, 2))
              : s <= 10
                ? (At(e, Fl, e.bl_tree), Ke(e, s - 3, 3))
                : (At(e, Ml, e.bl_tree), Ke(e, s - 11, 7));
          ((s = 0),
            (r = o),
            a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
        }
    },
    W0 = e => {
      let n;
      for (
        Sl(e, e.dyn_ltree, e.l_desc.max_code),
          Sl(e, e.dyn_dtree, e.d_desc.max_code),
          Qo(e, e.bl_desc),
          n = ta - 1;
        n >= 3 && e.bl_tree[Cl[n] * 2 + 1] === 0;
        n--
      );
      return ((e.opt_len += 3 * (n + 1) + 5 + 5 + 4), n);
    },
    Y0 = (e, n, t, i) => {
      let r;
      for (Ke(e, n - 257, 5), Ke(e, t - 1, 5), Ke(e, i - 4, 4), r = 0; r < i; r++)
        Ke(e, e.bl_tree[Cl[r] * 2 + 1], 3);
      (kl(e, e.dyn_ltree, n - 1), kl(e, e.dyn_dtree, t - 1));
    },
    q0 = e => {
      let n = 4093624447,
        t;
      for (t = 0; t <= 31; t++, n >>>= 1) if (n & 1 && e.dyn_ltree[t * 2] !== 0) return 0;
      if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return 1;
      for (t = 32; t < Ti; t++) if (e.dyn_ltree[t * 2] !== 0) return 1;
      return 0;
    },
    Al = !1,
    J0 = e => {
      (Al || (K0(), (Al = !0)),
        (e.l_desc = new Yo(e.dyn_ltree, Ol)),
        (e.d_desc = new Yo(e.dyn_dtree, Ll)),
        (e.bl_desc = new Yo(e.bl_tree, Pl)),
        (e.bi_buf = 0),
        (e.bi_valid = 0),
        Bl(e));
    },
    Nl = (e, n, t, i) => {
      (Ke(e, (z0 << 1) + (i ? 1 : 0), 3),
        zl(e),
        Ui(e, t),
        Ui(e, ~t),
        t && e.pending_buf.set(e.window.subarray(n, n + t), e.pending),
        (e.pending += t));
    },
    Q0 = e => {
      (Ke(e, Il << 1, 3), At(e, na, Ht), Z0(e));
    },
    ep = (e, n, t, i) => {
      let r,
        o,
        a = 0;
      (e.level > 0
        ? (e.strm.data_type === 2 && (e.strm.data_type = q0(e)),
          Qo(e, e.l_desc),
          Qo(e, e.d_desc),
          (a = W0(e)),
          (r = (e.opt_len + 3 + 7) >>> 3),
          (o = (e.static_len + 3 + 7) >>> 3),
          o <= r && (r = o))
        : (r = o = t + 5),
        t + 4 <= r && n !== -1
          ? Nl(e, n, t, i)
          : e.strategy === 4 || o === r
            ? (Ke(e, (Il << 1) + (i ? 1 : 0), 3), xl(e, Ht, Ci))
            : (Ke(e, (N0 << 1) + (i ? 1 : 0), 3),
              Y0(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, a + 1),
              xl(e, e.dyn_ltree, e.dyn_dtree)),
        Bl(e),
        i && zl(e));
    },
    tp = (e, n, t) => (
      (e.pending_buf[e.sym_buf + e.sym_next++] = n),
      (e.pending_buf[e.sym_buf + e.sym_next++] = n >> 8),
      (e.pending_buf[e.sym_buf + e.sym_next++] = t),
      n === 0
        ? e.dyn_ltree[t * 2]++
        : (e.matches++, n--, e.dyn_ltree[(Pi[t] + Ti + 1) * 2]++, e.dyn_dtree[Ul(n) * 2]++),
      e.sym_next === e.sym_end
    );
  qn.exports._tr_init = J0;
  qn.exports._tr_stored_block = Nl;
  qn.exports._tr_flush_block = ep;
  qn.exports._tr_tally = tp;
  qn.exports._tr_align = Q0;
});
var ra = he((m2, Vl) => {
  'use strict';
  var np = (e, n, t, i) => {
    let r = (e & 65535) | 0,
      o = ((e >>> 16) & 65535) | 0,
      a = 0;
    for (; t !== 0;) {
      ((a = t > 2e3 ? 2e3 : t), (t -= a));
      do ((r = (r + n[i++]) | 0), (o = (o + r) | 0));
      while (--a);
      ((r %= 65521), (o %= 65521));
    }
    return r | (o << 16) | 0;
  };
  Vl.exports = np;
});
var oa = he((b2, Gl) => {
  'use strict';
  var ip = () => {
      let e,
        n = [];
      for (var t = 0; t < 256; t++) {
        e = t;
        for (var i = 0; i < 8; i++) e = e & 1 ? 3988292384 ^ (e >>> 1) : e >>> 1;
        n[t] = e;
      }
      return n;
    },
    rp = new Uint32Array(ip()),
    op = (e, n, t, i) => {
      let r = rp,
        o = i + t;
      e ^= -1;
      for (let a = i; a < o; a++) e = (e >>> 8) ^ r[(e ^ n[a]) & 255];
      return e ^ -1;
    };
  Gl.exports = op;
});
var Cr = he((y2, $l) => {
  'use strict';
  $l.exports = {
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
var rn = he((w2, Hl) => {
  'use strict';
  Hl.exports = {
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
var tc = he((_2, Ft) => {
  'use strict';
  var {
      _tr_init: ap,
      _tr_stored_block: la,
      _tr_flush_block: sp,
      _tr_tally: ln,
      _tr_align: lp,
    } = jl(),
    Wl = ra(),
    on = oa(),
    cp = Cr(),
    {
      Z_NO_FLUSH: cn,
      Z_PARTIAL_FLUSH: fp,
      Z_FULL_FLUSH: up,
      Z_FINISH: ct,
      Z_BLOCK: Zl,
      Z_OK: Pe,
      Z_STREAM_END: Xl,
      Z_STREAM_ERROR: Dt,
      Z_DATA_ERROR: dp,
      Z_BUF_ERROR: aa,
      Z_DEFAULT_COMPRESSION: hp,
      Z_FILTERED: pp,
      Z_HUFFMAN_ONLY: Or,
      Z_RLE: gp,
      Z_FIXED: mp,
      Z_DEFAULT_STRATEGY: bp,
      Z_UNKNOWN: yp,
      Z_DEFLATED: Lr,
    } = rn(),
    wp = 9,
    _p = 15,
    vp = 8,
    xp = 29,
    Sp = 256,
    ca = Sp + 1 + xp,
    kp = 30,
    Ap = 19,
    Ip = 2 * ca + 1,
    Dp = 15,
    fe = 3,
    sn = 258,
    Et = sn + fe + 1,
    Ep = 32,
    Qn = 42,
    ga = 57,
    fa = 69,
    ua = 73,
    da = 91,
    ha = 103,
    In = 113,
    Bi = 666,
    Ve = 1,
    ti = 2,
    En = 3,
    ni = 4,
    Fp = 3,
    Dn = (e, n) => ((e.msg = cp[n]), n),
    Kl = e => e * 2 - (e > 4 ? 9 : 0),
    an = e => {
      let n = e.length;
      for (; --n >= 0;) e[n] = 0;
    },
    Mp = e => {
      let n,
        t,
        i,
        r = e.w_size;
      ((n = e.hash_size), (i = n));
      do ((t = e.head[--i]), (e.head[i] = t >= r ? t - r : 0));
      while (--n);
      ((n = r), (i = n));
      do ((t = e.prev[--i]), (e.prev[i] = t >= r ? t - r : 0));
      while (--n);
    },
    Cp = (e, n, t) => ((n << e.hash_shift) ^ t) & e.hash_mask,
    fn = Cp,
    Je = e => {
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
    Qe = (e, n) => {
      (sp(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, n),
        (e.block_start = e.strstart),
        Je(e.strm));
    },
    me = (e, n) => {
      e.pending_buf[e.pending++] = n;
    },
    Ri = (e, n) => {
      ((e.pending_buf[e.pending++] = (n >>> 8) & 255), (e.pending_buf[e.pending++] = n & 255));
    },
    pa = (e, n, t, i) => {
      let r = e.avail_in;
      return (
        r > i && (r = i),
        r === 0
          ? 0
          : ((e.avail_in -= r),
            n.set(e.input.subarray(e.next_in, e.next_in + r), t),
            e.state.wrap === 1
              ? (e.adler = Wl(e.adler, n, r, t))
              : e.state.wrap === 2 && (e.adler = on(e.adler, n, r, t)),
            (e.next_in += r),
            (e.total_in += r),
            r)
      );
    },
    Yl = (e, n) => {
      let t = e.max_chain_length,
        i = e.strstart,
        r,
        o,
        a = e.prev_length,
        s = e.nice_match,
        c = e.strstart > e.w_size - Et ? e.strstart - (e.w_size - Et) : 0,
        l = e.window,
        f = e.w_mask,
        h = e.prev,
        u = e.strstart + sn,
        d = l[i + a - 1],
        p = l[i + a];
      (e.prev_length >= e.good_match && (t >>= 2), s > e.lookahead && (s = e.lookahead));
      do
        if (
          ((r = n), !(l[r + a] !== p || l[r + a - 1] !== d || l[r] !== l[i] || l[++r] !== l[i + 1]))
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
          if (((o = sn - (u - i)), (i = u - sn), o > a)) {
            if (((e.match_start = n), (a = o), o >= s)) break;
            ((d = l[i + a - 1]), (p = l[i + a]));
          }
        }
      while ((n = h[n & f]) > c && --t !== 0);
      return a <= e.lookahead ? a : e.lookahead;
    },
    ei = e => {
      let n = e.w_size,
        t,
        i,
        r;
      do {
        if (
          ((i = e.window_size - e.lookahead - e.strstart),
          e.strstart >= n + (n - Et) &&
            (e.window.set(e.window.subarray(n, n + n - i), 0),
            (e.match_start -= n),
            (e.strstart -= n),
            (e.block_start -= n),
            e.insert > e.strstart && (e.insert = e.strstart),
            Mp(e),
            (i += n)),
          e.strm.avail_in === 0)
        )
          break;
        if (
          ((t = pa(e.strm, e.window, e.strstart + e.lookahead, i)),
          (e.lookahead += t),
          e.lookahead + e.insert >= fe)
        )
          for (
            r = e.strstart - e.insert,
              e.ins_h = e.window[r],
              e.ins_h = fn(e, e.ins_h, e.window[r + 1]);
            e.insert &&
            ((e.ins_h = fn(e, e.ins_h, e.window[r + fe - 1])),
            (e.prev[r & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = r),
            r++,
            e.insert--,
            !(e.lookahead + e.insert < fe));
          );
      } while (e.lookahead < Et && e.strm.avail_in !== 0);
    },
    ql = (e, n) => {
      let t = e.pending_buf_size - 5 > e.w_size ? e.w_size : e.pending_buf_size - 5,
        i,
        r,
        o,
        a = 0,
        s = e.strm.avail_in;
      do {
        if (
          ((i = 65535),
          (o = (e.bi_valid + 42) >> 3),
          e.strm.avail_out < o ||
            ((o = e.strm.avail_out - o),
            (r = e.strstart - e.block_start),
            i > r + e.strm.avail_in && (i = r + e.strm.avail_in),
            i > o && (i = o),
            i < t && ((i === 0 && n !== ct) || n === cn || i !== r + e.strm.avail_in)))
        )
          break;
        ((a = n === ct && i === r + e.strm.avail_in ? 1 : 0),
          la(e, 0, 0, a),
          (e.pending_buf[e.pending - 4] = i),
          (e.pending_buf[e.pending - 3] = i >> 8),
          (e.pending_buf[e.pending - 2] = ~i),
          (e.pending_buf[e.pending - 1] = ~i >> 8),
          Je(e.strm),
          r &&
            (r > i && (r = i),
            e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
            (e.strm.next_out += r),
            (e.strm.avail_out -= r),
            (e.strm.total_out += r),
            (e.block_start += r),
            (i -= r)),
          i &&
            (pa(e.strm, e.strm.output, e.strm.next_out, i),
            (e.strm.next_out += i),
            (e.strm.avail_out -= i),
            (e.strm.total_out += i)));
      } while (a === 0);
      return (
        (s -= e.strm.avail_in),
        s &&
          (s >= e.w_size
            ? ((e.matches = 2),
              e.window.set(e.strm.input.subarray(e.strm.next_in - e.w_size, e.strm.next_in), 0),
              (e.strstart = e.w_size),
              (e.insert = e.strstart))
            : (e.window_size - e.strstart <= s &&
                ((e.strstart -= e.w_size),
                e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
                e.matches < 2 && e.matches++,
                e.insert > e.strstart && (e.insert = e.strstart)),
              e.window.set(e.strm.input.subarray(e.strm.next_in - s, e.strm.next_in), e.strstart),
              (e.strstart += s),
              (e.insert += s > e.w_size - e.insert ? e.w_size - e.insert : s)),
          (e.block_start = e.strstart)),
        e.high_water < e.strstart && (e.high_water = e.strstart),
        a
          ? ni
          : n !== cn && n !== ct && e.strm.avail_in === 0 && e.strstart === e.block_start
            ? ti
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
                (pa(e.strm, e.window, e.strstart, o),
                (e.strstart += o),
                (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
              e.high_water < e.strstart && (e.high_water = e.strstart),
              (o = (e.bi_valid + 42) >> 3),
              (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
              (t = o > e.w_size ? e.w_size : o),
              (r = e.strstart - e.block_start),
              (r >= t || ((r || n === ct) && n !== cn && e.strm.avail_in === 0 && r <= o)) &&
                ((i = r > o ? o : r),
                (a = n === ct && e.strm.avail_in === 0 && i === r ? 1 : 0),
                la(e, e.block_start, i, a),
                (e.block_start += i),
                Je(e.strm)),
              a ? En : Ve)
      );
    },
    sa = (e, n) => {
      let t, i;
      for (;;) {
        if (e.lookahead < Et) {
          if ((ei(e), e.lookahead < Et && n === cn)) return Ve;
          if (e.lookahead === 0) break;
        }
        if (
          ((t = 0),
          e.lookahead >= fe &&
            ((e.ins_h = fn(e, e.ins_h, e.window[e.strstart + fe - 1])),
            (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          t !== 0 && e.strstart - t <= e.w_size - Et && (e.match_length = Yl(e, t)),
          e.match_length >= fe)
        )
          if (
            ((i = ln(e, e.strstart - e.match_start, e.match_length - fe)),
            (e.lookahead -= e.match_length),
            e.match_length <= e.max_lazy_match && e.lookahead >= fe)
          ) {
            e.match_length--;
            do
              (e.strstart++,
                (e.ins_h = fn(e, e.ins_h, e.window[e.strstart + fe - 1])),
                (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
                (e.head[e.ins_h] = e.strstart));
            while (--e.match_length !== 0);
            e.strstart++;
          } else
            ((e.strstart += e.match_length),
              (e.match_length = 0),
              (e.ins_h = e.window[e.strstart]),
              (e.ins_h = fn(e, e.ins_h, e.window[e.strstart + 1])));
        else ((i = ln(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
        if (i && (Qe(e, !1), e.strm.avail_out === 0)) return Ve;
      }
      return (
        (e.insert = e.strstart < fe - 1 ? e.strstart : fe - 1),
        n === ct
          ? (Qe(e, !0), e.strm.avail_out === 0 ? En : ni)
          : e.sym_next && (Qe(e, !1), e.strm.avail_out === 0)
            ? Ve
            : ti
      );
    },
    Jn = (e, n) => {
      let t, i, r;
      for (;;) {
        if (e.lookahead < Et) {
          if ((ei(e), e.lookahead < Et && n === cn)) return Ve;
          if (e.lookahead === 0) break;
        }
        if (
          ((t = 0),
          e.lookahead >= fe &&
            ((e.ins_h = fn(e, e.ins_h, e.window[e.strstart + fe - 1])),
            (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          (e.prev_length = e.match_length),
          (e.prev_match = e.match_start),
          (e.match_length = fe - 1),
          t !== 0 &&
            e.prev_length < e.max_lazy_match &&
            e.strstart - t <= e.w_size - Et &&
            ((e.match_length = Yl(e, t)),
            e.match_length <= 5 &&
              (e.strategy === pp || (e.match_length === fe && e.strstart - e.match_start > 4096)) &&
              (e.match_length = fe - 1)),
          e.prev_length >= fe && e.match_length <= e.prev_length)
        ) {
          ((r = e.strstart + e.lookahead - fe),
            (i = ln(e, e.strstart - 1 - e.prev_match, e.prev_length - fe)),
            (e.lookahead -= e.prev_length - 1),
            (e.prev_length -= 2));
          do
            ++e.strstart <= r &&
              ((e.ins_h = fn(e, e.ins_h, e.window[e.strstart + fe - 1])),
              (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
              (e.head[e.ins_h] = e.strstart));
          while (--e.prev_length !== 0);
          if (
            ((e.match_available = 0),
            (e.match_length = fe - 1),
            e.strstart++,
            i && (Qe(e, !1), e.strm.avail_out === 0))
          )
            return Ve;
        } else if (e.match_available) {
          if (
            ((i = ln(e, 0, e.window[e.strstart - 1])),
            i && Qe(e, !1),
            e.strstart++,
            e.lookahead--,
            e.strm.avail_out === 0)
          )
            return Ve;
        } else ((e.match_available = 1), e.strstart++, e.lookahead--);
      }
      return (
        e.match_available && ((i = ln(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
        (e.insert = e.strstart < fe - 1 ? e.strstart : fe - 1),
        n === ct
          ? (Qe(e, !0), e.strm.avail_out === 0 ? En : ni)
          : e.sym_next && (Qe(e, !1), e.strm.avail_out === 0)
            ? Ve
            : ti
      );
    },
    Op = (e, n) => {
      let t,
        i,
        r,
        o,
        a = e.window;
      for (;;) {
        if (e.lookahead <= sn) {
          if ((ei(e), e.lookahead <= sn && n === cn)) return Ve;
          if (e.lookahead === 0) break;
        }
        if (
          ((e.match_length = 0),
          e.lookahead >= fe &&
            e.strstart > 0 &&
            ((r = e.strstart - 1), (i = a[r]), i === a[++r] && i === a[++r] && i === a[++r]))
        ) {
          o = e.strstart + sn;
          do;
          while (
            i === a[++r] &&
            i === a[++r] &&
            i === a[++r] &&
            i === a[++r] &&
            i === a[++r] &&
            i === a[++r] &&
            i === a[++r] &&
            i === a[++r] &&
            r < o
          );
          ((e.match_length = sn - (o - r)),
            e.match_length > e.lookahead && (e.match_length = e.lookahead));
        }
        if (
          (e.match_length >= fe
            ? ((t = ln(e, 1, e.match_length - fe)),
              (e.lookahead -= e.match_length),
              (e.strstart += e.match_length),
              (e.match_length = 0))
            : ((t = ln(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++),
          t && (Qe(e, !1), e.strm.avail_out === 0))
        )
          return Ve;
      }
      return (
        (e.insert = 0),
        n === ct
          ? (Qe(e, !0), e.strm.avail_out === 0 ? En : ni)
          : e.sym_next && (Qe(e, !1), e.strm.avail_out === 0)
            ? Ve
            : ti
      );
    },
    Lp = (e, n) => {
      let t;
      for (;;) {
        if (e.lookahead === 0 && (ei(e), e.lookahead === 0)) {
          if (n === cn) return Ve;
          break;
        }
        if (
          ((e.match_length = 0),
          (t = ln(e, 0, e.window[e.strstart])),
          e.lookahead--,
          e.strstart++,
          t && (Qe(e, !1), e.strm.avail_out === 0))
        )
          return Ve;
      }
      return (
        (e.insert = 0),
        n === ct
          ? (Qe(e, !0), e.strm.avail_out === 0 ? En : ni)
          : e.sym_next && (Qe(e, !1), e.strm.avail_out === 0)
            ? Ve
            : ti
      );
    };
  function It(e, n, t, i, r) {
    ((this.good_length = e),
      (this.max_lazy = n),
      (this.nice_length = t),
      (this.max_chain = i),
      (this.func = r));
  }
  var zi = [
      new It(0, 0, 0, 0, ql),
      new It(4, 4, 8, 4, sa),
      new It(4, 5, 16, 8, sa),
      new It(4, 6, 32, 32, sa),
      new It(4, 4, 16, 16, Jn),
      new It(8, 16, 32, 32, Jn),
      new It(8, 16, 128, 128, Jn),
      new It(8, 32, 128, 256, Jn),
      new It(32, 128, 258, 1024, Jn),
      new It(32, 258, 258, 4096, Jn),
    ],
    Pp = e => {
      ((e.window_size = 2 * e.w_size),
        an(e.head),
        (e.max_lazy_match = zi[e.level].max_lazy),
        (e.good_match = zi[e.level].good_length),
        (e.nice_match = zi[e.level].nice_length),
        (e.max_chain_length = zi[e.level].max_chain),
        (e.strstart = 0),
        (e.block_start = 0),
        (e.lookahead = 0),
        (e.insert = 0),
        (e.match_length = e.prev_length = fe - 1),
        (e.match_available = 0),
        (e.ins_h = 0));
    };
  function Up() {
    ((this.strm = null),
      (this.status = 0),
      (this.pending_buf = null),
      (this.pending_buf_size = 0),
      (this.pending_out = 0),
      (this.pending = 0),
      (this.wrap = 0),
      (this.gzhead = null),
      (this.gzindex = 0),
      (this.method = Lr),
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
      (this.dyn_ltree = new Uint16Array(Ip * 2)),
      (this.dyn_dtree = new Uint16Array((2 * kp + 1) * 2)),
      (this.bl_tree = new Uint16Array((2 * Ap + 1) * 2)),
      an(this.dyn_ltree),
      an(this.dyn_dtree),
      an(this.bl_tree),
      (this.l_desc = null),
      (this.d_desc = null),
      (this.bl_desc = null),
      (this.bl_count = new Uint16Array(Dp + 1)),
      (this.heap = new Uint16Array(2 * ca + 1)),
      an(this.heap),
      (this.heap_len = 0),
      (this.heap_max = 0),
      (this.depth = new Uint16Array(2 * ca + 1)),
      an(this.depth),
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
  var Ni = e => {
      if (!e) return 1;
      let n = e.state;
      return !n ||
        n.strm !== e ||
        (n.status !== Qn &&
          n.status !== ga &&
          n.status !== fa &&
          n.status !== ua &&
          n.status !== da &&
          n.status !== ha &&
          n.status !== In &&
          n.status !== Bi)
        ? 1
        : 0;
    },
    Jl = e => {
      if (Ni(e)) return Dn(e, Dt);
      ((e.total_in = e.total_out = 0), (e.data_type = yp));
      let n = e.state;
      return (
        (n.pending = 0),
        (n.pending_out = 0),
        n.wrap < 0 && (n.wrap = -n.wrap),
        (n.status = n.wrap === 2 ? ga : n.wrap ? Qn : In),
        (e.adler = n.wrap === 2 ? 0 : 1),
        (n.last_flush = -2),
        ap(n),
        Pe
      );
    },
    Ql = e => {
      let n = Jl(e);
      return (n === Pe && Pp(e.state), n);
    },
    Tp = (e, n) => (Ni(e) || e.state.wrap !== 2 ? Dt : ((e.state.gzhead = n), Pe)),
    ec = (e, n, t, i, r, o) => {
      if (!e) return Dt;
      let a = 1;
      if (
        (n === hp && (n = 6),
        i < 0 ? ((a = 0), (i = -i)) : i > 15 && ((a = 2), (i -= 16)),
        r < 1 ||
          r > wp ||
          t !== Lr ||
          i < 8 ||
          i > 15 ||
          n < 0 ||
          n > 9 ||
          o < 0 ||
          o > mp ||
          (i === 8 && a !== 1))
      )
        return Dn(e, Dt);
      i === 8 && (i = 9);
      let s = new Up();
      return (
        (e.state = s),
        (s.strm = e),
        (s.status = Qn),
        (s.wrap = a),
        (s.gzhead = null),
        (s.w_bits = i),
        (s.w_size = 1 << s.w_bits),
        (s.w_mask = s.w_size - 1),
        (s.hash_bits = r + 7),
        (s.hash_size = 1 << s.hash_bits),
        (s.hash_mask = s.hash_size - 1),
        (s.hash_shift = ~~((s.hash_bits + fe - 1) / fe)),
        (s.window = new Uint8Array(s.w_size * 2)),
        (s.head = new Uint16Array(s.hash_size)),
        (s.prev = new Uint16Array(s.w_size)),
        (s.lit_bufsize = 1 << (r + 6)),
        (s.pending_buf_size = s.lit_bufsize * 4),
        (s.pending_buf = new Uint8Array(s.pending_buf_size)),
        (s.sym_buf = s.lit_bufsize),
        (s.sym_end = (s.lit_bufsize - 1) * 3),
        (s.level = n),
        (s.strategy = o),
        (s.method = t),
        Ql(e)
      );
    },
    Rp = (e, n) => ec(e, n, Lr, _p, vp, bp),
    Bp = (e, n) => {
      if (Ni(e) || n > Zl || n < 0) return e ? Dn(e, Dt) : Dt;
      let t = e.state;
      if (!e.output || (e.avail_in !== 0 && !e.input) || (t.status === Bi && n !== ct))
        return Dn(e, e.avail_out === 0 ? aa : Dt);
      let i = t.last_flush;
      if (((t.last_flush = n), t.pending !== 0)) {
        if ((Je(e), e.avail_out === 0)) return ((t.last_flush = -1), Pe);
      } else if (e.avail_in === 0 && Kl(n) <= Kl(i) && n !== ct) return Dn(e, aa);
      if (t.status === Bi && e.avail_in !== 0) return Dn(e, aa);
      if ((t.status === Qn && t.wrap === 0 && (t.status = In), t.status === Qn)) {
        let r = (Lr + ((t.w_bits - 8) << 4)) << 8,
          o = -1;
        if (
          (t.strategy >= Or || t.level < 2
            ? (o = 0)
            : t.level < 6
              ? (o = 1)
              : t.level === 6
                ? (o = 2)
                : (o = 3),
          (r |= o << 6),
          t.strstart !== 0 && (r |= Ep),
          (r += 31 - (r % 31)),
          Ri(t, r),
          t.strstart !== 0 && (Ri(t, e.adler >>> 16), Ri(t, e.adler & 65535)),
          (e.adler = 1),
          (t.status = In),
          Je(e),
          t.pending !== 0)
        )
          return ((t.last_flush = -1), Pe);
      }
      if (t.status === ga) {
        if (((e.adler = 0), me(t, 31), me(t, 139), me(t, 8), t.gzhead))
          (me(
            t,
            (t.gzhead.text ? 1 : 0) +
              (t.gzhead.hcrc ? 2 : 0) +
              (t.gzhead.extra ? 4 : 0) +
              (t.gzhead.name ? 8 : 0) +
              (t.gzhead.comment ? 16 : 0)
          ),
            me(t, t.gzhead.time & 255),
            me(t, (t.gzhead.time >> 8) & 255),
            me(t, (t.gzhead.time >> 16) & 255),
            me(t, (t.gzhead.time >> 24) & 255),
            me(t, t.level === 9 ? 2 : t.strategy >= Or || t.level < 2 ? 4 : 0),
            me(t, t.gzhead.os & 255),
            t.gzhead.extra &&
              t.gzhead.extra.length &&
              (me(t, t.gzhead.extra.length & 255), me(t, (t.gzhead.extra.length >> 8) & 255)),
            t.gzhead.hcrc && (e.adler = on(e.adler, t.pending_buf, t.pending, 0)),
            (t.gzindex = 0),
            (t.status = fa));
        else if (
          (me(t, 0),
          me(t, 0),
          me(t, 0),
          me(t, 0),
          me(t, 0),
          me(t, t.level === 9 ? 2 : t.strategy >= Or || t.level < 2 ? 4 : 0),
          me(t, Fp),
          (t.status = In),
          Je(e),
          t.pending !== 0)
        )
          return ((t.last_flush = -1), Pe);
      }
      if (t.status === fa) {
        if (t.gzhead.extra) {
          let r = t.pending,
            o = (t.gzhead.extra.length & 65535) - t.gzindex;
          for (; t.pending + o > t.pending_buf_size;) {
            let s = t.pending_buf_size - t.pending;
            if (
              (t.pending_buf.set(t.gzhead.extra.subarray(t.gzindex, t.gzindex + s), t.pending),
              (t.pending = t.pending_buf_size),
              t.gzhead.hcrc &&
                t.pending > r &&
                (e.adler = on(e.adler, t.pending_buf, t.pending - r, r)),
              (t.gzindex += s),
              Je(e),
              t.pending !== 0)
            )
              return ((t.last_flush = -1), Pe);
            ((r = 0), (o -= s));
          }
          let a = new Uint8Array(t.gzhead.extra);
          (t.pending_buf.set(a.subarray(t.gzindex, t.gzindex + o), t.pending),
            (t.pending += o),
            t.gzhead.hcrc &&
              t.pending > r &&
              (e.adler = on(e.adler, t.pending_buf, t.pending - r, r)),
            (t.gzindex = 0));
        }
        t.status = ua;
      }
      if (t.status === ua) {
        if (t.gzhead.name) {
          let r = t.pending,
            o;
          do {
            if (t.pending === t.pending_buf_size) {
              if (
                (t.gzhead.hcrc &&
                  t.pending > r &&
                  (e.adler = on(e.adler, t.pending_buf, t.pending - r, r)),
                Je(e),
                t.pending !== 0)
              )
                return ((t.last_flush = -1), Pe);
              r = 0;
            }
            (t.gzindex < t.gzhead.name.length
              ? (o = t.gzhead.name.charCodeAt(t.gzindex++) & 255)
              : (o = 0),
              me(t, o));
          } while (o !== 0);
          (t.gzhead.hcrc &&
            t.pending > r &&
            (e.adler = on(e.adler, t.pending_buf, t.pending - r, r)),
            (t.gzindex = 0));
        }
        t.status = da;
      }
      if (t.status === da) {
        if (t.gzhead.comment) {
          let r = t.pending,
            o;
          do {
            if (t.pending === t.pending_buf_size) {
              if (
                (t.gzhead.hcrc &&
                  t.pending > r &&
                  (e.adler = on(e.adler, t.pending_buf, t.pending - r, r)),
                Je(e),
                t.pending !== 0)
              )
                return ((t.last_flush = -1), Pe);
              r = 0;
            }
            (t.gzindex < t.gzhead.comment.length
              ? (o = t.gzhead.comment.charCodeAt(t.gzindex++) & 255)
              : (o = 0),
              me(t, o));
          } while (o !== 0);
          t.gzhead.hcrc &&
            t.pending > r &&
            (e.adler = on(e.adler, t.pending_buf, t.pending - r, r));
        }
        t.status = ha;
      }
      if (t.status === ha) {
        if (t.gzhead.hcrc) {
          if (t.pending + 2 > t.pending_buf_size && (Je(e), t.pending !== 0))
            return ((t.last_flush = -1), Pe);
          (me(t, e.adler & 255), me(t, (e.adler >> 8) & 255), (e.adler = 0));
        }
        if (((t.status = In), Je(e), t.pending !== 0)) return ((t.last_flush = -1), Pe);
      }
      if (e.avail_in !== 0 || t.lookahead !== 0 || (n !== cn && t.status !== Bi)) {
        let r =
          t.level === 0
            ? ql(t, n)
            : t.strategy === Or
              ? Lp(t, n)
              : t.strategy === gp
                ? Op(t, n)
                : zi[t.level].func(t, n);
        if (((r === En || r === ni) && (t.status = Bi), r === Ve || r === En))
          return (e.avail_out === 0 && (t.last_flush = -1), Pe);
        if (
          r === ti &&
          (n === fp
            ? lp(t)
            : n !== Zl &&
              (la(t, 0, 0, !1),
              n === up &&
                (an(t.head),
                t.lookahead === 0 && ((t.strstart = 0), (t.block_start = 0), (t.insert = 0)))),
          Je(e),
          e.avail_out === 0)
        )
          return ((t.last_flush = -1), Pe);
      }
      return n !== ct
        ? Pe
        : t.wrap <= 0
          ? Xl
          : (t.wrap === 2
              ? (me(t, e.adler & 255),
                me(t, (e.adler >> 8) & 255),
                me(t, (e.adler >> 16) & 255),
                me(t, (e.adler >> 24) & 255),
                me(t, e.total_in & 255),
                me(t, (e.total_in >> 8) & 255),
                me(t, (e.total_in >> 16) & 255),
                me(t, (e.total_in >> 24) & 255))
              : (Ri(t, e.adler >>> 16), Ri(t, e.adler & 65535)),
            Je(e),
            t.wrap > 0 && (t.wrap = -t.wrap),
            t.pending !== 0 ? Pe : Xl);
    },
    zp = e => {
      if (Ni(e)) return Dt;
      let n = e.state.status;
      return ((e.state = null), n === In ? Dn(e, dp) : Pe);
    },
    Np = (e, n) => {
      let t = n.length;
      if (Ni(e)) return Dt;
      let i = e.state,
        r = i.wrap;
      if (r === 2 || (r === 1 && i.status !== Qn) || i.lookahead) return Dt;
      if ((r === 1 && (e.adler = Wl(e.adler, n, t, 0)), (i.wrap = 0), t >= i.w_size)) {
        r === 0 && (an(i.head), (i.strstart = 0), (i.block_start = 0), (i.insert = 0));
        let c = new Uint8Array(i.w_size);
        (c.set(n.subarray(t - i.w_size, t), 0), (n = c), (t = i.w_size));
      }
      let o = e.avail_in,
        a = e.next_in,
        s = e.input;
      for (e.avail_in = t, e.next_in = 0, e.input = n, ei(i); i.lookahead >= fe;) {
        let c = i.strstart,
          l = i.lookahead - (fe - 1);
        do
          ((i.ins_h = fn(i, i.ins_h, i.window[c + fe - 1])),
            (i.prev[c & i.w_mask] = i.head[i.ins_h]),
            (i.head[i.ins_h] = c),
            c++);
        while (--l);
        ((i.strstart = c), (i.lookahead = fe - 1), ei(i));
      }
      return (
        (i.strstart += i.lookahead),
        (i.block_start = i.strstart),
        (i.insert = i.lookahead),
        (i.lookahead = 0),
        (i.match_length = i.prev_length = fe - 1),
        (i.match_available = 0),
        (e.next_in = a),
        (e.input = s),
        (e.avail_in = o),
        (i.wrap = r),
        Pe
      );
    };
  Ft.exports.deflateInit = Rp;
  Ft.exports.deflateInit2 = ec;
  Ft.exports.deflateReset = Ql;
  Ft.exports.deflateResetKeep = Jl;
  Ft.exports.deflateSetHeader = Tp;
  Ft.exports.deflate = Bp;
  Ft.exports.deflateEnd = zp;
  Ft.exports.deflateSetDictionary = Np;
  Ft.exports.deflateInfo = 'pako deflate (from Nodeca project)';
});
var ba = he((v2, ma) => {
  'use strict';
  var jp = (e, n) => Object.prototype.hasOwnProperty.call(e, n);
  ma.exports.assign = function (e) {
    let n = Array.prototype.slice.call(arguments, 1);
    for (; n.length;) {
      let t = n.shift();
      if (t) {
        if (typeof t != 'object') throw new TypeError(t + 'must be non-object');
        for (let i in t) jp(t, i) && (e[i] = t[i]);
      }
    }
    return e;
  };
  ma.exports.flattenChunks = e => {
    let n = 0;
    for (let i = 0, r = e.length; i < r; i++) n += e[i].length;
    let t = new Uint8Array(n);
    for (let i = 0, r = 0, o = e.length; i < o; i++) {
      let a = e[i];
      (t.set(a, r), (r += a.length));
    }
    return t;
  };
});
var ya = he((x2, Pr) => {
  'use strict';
  var nc = !0;
  try {
    String.fromCharCode.apply(null, new Uint8Array(1));
  } catch {
    nc = !1;
  }
  var ji = new Uint8Array(256);
  for (let e = 0; e < 256; e++)
    ji[e] = e >= 252 ? 6 : e >= 248 ? 5 : e >= 240 ? 4 : e >= 224 ? 3 : e >= 192 ? 2 : 1;
  ji[254] = ji[254] = 1;
  Pr.exports.string2buf = e => {
    if (typeof TextEncoder == 'function' && TextEncoder.prototype.encode)
      return new TextEncoder().encode(e);
    let n,
      t,
      i,
      r,
      o,
      a = e.length,
      s = 0;
    for (r = 0; r < a; r++)
      ((t = e.charCodeAt(r)),
        (t & 64512) === 55296 &&
          r + 1 < a &&
          ((i = e.charCodeAt(r + 1)),
          (i & 64512) === 56320 && ((t = 65536 + ((t - 55296) << 10) + (i - 56320)), r++)),
        (s += t < 128 ? 1 : t < 2048 ? 2 : t < 65536 ? 3 : 4));
    for (n = new Uint8Array(s), o = 0, r = 0; o < s; r++)
      ((t = e.charCodeAt(r)),
        (t & 64512) === 55296 &&
          r + 1 < a &&
          ((i = e.charCodeAt(r + 1)),
          (i & 64512) === 56320 && ((t = 65536 + ((t - 55296) << 10) + (i - 56320)), r++)),
        t < 128
          ? (n[o++] = t)
          : t < 2048
            ? ((n[o++] = 192 | (t >>> 6)), (n[o++] = 128 | (t & 63)))
            : t < 65536
              ? ((n[o++] = 224 | (t >>> 12)),
                (n[o++] = 128 | ((t >>> 6) & 63)),
                (n[o++] = 128 | (t & 63)))
              : ((n[o++] = 240 | (t >>> 18)),
                (n[o++] = 128 | ((t >>> 12) & 63)),
                (n[o++] = 128 | ((t >>> 6) & 63)),
                (n[o++] = 128 | (t & 63))));
    return n;
  };
  var Vp = (e, n) => {
    if (n < 65534 && e.subarray && nc)
      return String.fromCharCode.apply(null, e.length === n ? e : e.subarray(0, n));
    let t = '';
    for (let i = 0; i < n; i++) t += String.fromCharCode(e[i]);
    return t;
  };
  Pr.exports.buf2string = (e, n) => {
    let t = n || e.length;
    if (typeof TextDecoder == 'function' && TextDecoder.prototype.decode)
      return new TextDecoder().decode(e.subarray(0, n));
    let i,
      r,
      o = new Array(t * 2);
    for (r = 0, i = 0; i < t;) {
      let a = e[i++];
      if (a < 128) {
        o[r++] = a;
        continue;
      }
      let s = ji[a];
      if (s > 4) {
        ((o[r++] = 65533), (i += s - 1));
        continue;
      }
      for (a &= s === 2 ? 31 : s === 3 ? 15 : 7; s > 1 && i < t;)
        ((a = (a << 6) | (e[i++] & 63)), s--);
      if (s > 1) {
        o[r++] = 65533;
        continue;
      }
      a < 65536
        ? (o[r++] = a)
        : ((a -= 65536), (o[r++] = 55296 | ((a >> 10) & 1023)), (o[r++] = 56320 | (a & 1023)));
    }
    return Vp(o, r);
  };
  Pr.exports.utf8border = (e, n) => {
    ((n = n || e.length), n > e.length && (n = e.length));
    let t = n - 1;
    for (; t >= 0 && (e[t] & 192) === 128;) t--;
    return t < 0 || t === 0 ? n : t + ji[e[t]] > n ? t : n;
  };
});
var wa = he((S2, ic) => {
  'use strict';
  function Gp() {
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
  ic.exports = Gp;
});
var sc = he((k2, ii) => {
  'use strict';
  var Vi = tc(),
    rc = ba(),
    oc = ya(),
    _a = Cr(),
    $p = wa(),
    ac = Object.prototype.toString,
    {
      Z_NO_FLUSH: Hp,
      Z_SYNC_FLUSH: Zp,
      Z_FULL_FLUSH: Xp,
      Z_FINISH: Kp,
      Z_OK: Ur,
      Z_STREAM_END: Wp,
      Z_DEFAULT_COMPRESSION: Yp,
      Z_DEFAULT_STRATEGY: qp,
      Z_DEFLATED: Jp,
    } = rn();
  function Gi(e) {
    this.options = rc.assign(
      { level: Yp, method: Jp, chunkSize: 16384, windowBits: 15, memLevel: 8, strategy: qp },
      e || {}
    );
    let n = this.options;
    (n.raw && n.windowBits > 0
      ? (n.windowBits = -n.windowBits)
      : n.gzip && n.windowBits > 0 && n.windowBits < 16 && (n.windowBits += 16),
      (this.err = 0),
      (this.msg = ''),
      (this.ended = !1),
      (this.chunks = []),
      (this.strm = new $p()),
      (this.strm.avail_out = 0));
    let t = Vi.deflateInit2(this.strm, n.level, n.method, n.windowBits, n.memLevel, n.strategy);
    if (t !== Ur) throw new Error(_a[t]);
    if ((n.header && Vi.deflateSetHeader(this.strm, n.header), n.dictionary)) {
      let i;
      if (
        (typeof n.dictionary == 'string'
          ? (i = oc.string2buf(n.dictionary))
          : ac.call(n.dictionary) === '[object ArrayBuffer]'
            ? (i = new Uint8Array(n.dictionary))
            : (i = n.dictionary),
        (t = Vi.deflateSetDictionary(this.strm, i)),
        t !== Ur)
      )
        throw new Error(_a[t]);
      this._dict_set = !0;
    }
  }
  Gi.prototype.push = function (e, n) {
    let t = this.strm,
      i = this.options.chunkSize,
      r,
      o;
    if (this.ended) return !1;
    for (
      n === ~~n ? (o = n) : (o = n === !0 ? Kp : Hp),
        typeof e == 'string'
          ? (t.input = oc.string2buf(e))
          : ac.call(e) === '[object ArrayBuffer]'
            ? (t.input = new Uint8Array(e))
            : (t.input = e),
        t.next_in = 0,
        t.avail_in = t.input.length;
      ;
    ) {
      if (
        (t.avail_out === 0 && ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
        (o === Zp || o === Xp) && t.avail_out <= 6)
      ) {
        (this.onData(t.output.subarray(0, t.next_out)), (t.avail_out = 0));
        continue;
      }
      if (((r = Vi.deflate(t, o)), r === Wp))
        return (
          t.next_out > 0 && this.onData(t.output.subarray(0, t.next_out)),
          (r = Vi.deflateEnd(this.strm)),
          this.onEnd(r),
          (this.ended = !0),
          r === Ur
        );
      if (t.avail_out === 0) {
        this.onData(t.output);
        continue;
      }
      if (o > 0 && t.next_out > 0) {
        (this.onData(t.output.subarray(0, t.next_out)), (t.avail_out = 0));
        continue;
      }
      if (t.avail_in === 0) break;
    }
    return !0;
  };
  Gi.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  Gi.prototype.onEnd = function (e) {
    (e === Ur && (this.result = rc.flattenChunks(this.chunks)),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function va(e, n) {
    let t = new Gi(n);
    if ((t.push(e, !0), t.err)) throw t.msg || _a[t.err];
    return t.result;
  }
  function Qp(e, n) {
    return ((n = n || {}), (n.raw = !0), va(e, n));
  }
  function eg(e, n) {
    return ((n = n || {}), (n.gzip = !0), va(e, n));
  }
  ii.exports.Deflate = Gi;
  ii.exports.deflate = va;
  ii.exports.deflateRaw = Qp;
  ii.exports.gzip = eg;
  ii.exports.constants = rn();
});
var cc = he((A2, lc) => {
  'use strict';
  lc.exports = function (n, t) {
    let i,
      r,
      o,
      a,
      s,
      c,
      l,
      f,
      h,
      u,
      d,
      p,
      _,
      m,
      g,
      w,
      y,
      b,
      I,
      M,
      x,
      A,
      E,
      D,
      C = n.state;
    ((i = n.next_in),
      (E = n.input),
      (r = i + (n.avail_in - 5)),
      (o = n.next_out),
      (D = n.output),
      (a = o - (t - n.avail_out)),
      (s = o + (n.avail_out - 257)),
      (c = C.dmax),
      (l = C.wsize),
      (f = C.whave),
      (h = C.wnext),
      (u = C.window),
      (d = C.hold),
      (p = C.bits),
      (_ = C.lencode),
      (m = C.distcode),
      (g = (1 << C.lenbits) - 1),
      (w = (1 << C.distbits) - 1));
    e: do {
      (p < 15 && ((d += E[i++] << p), (p += 8), (d += E[i++] << p), (p += 8)), (y = _[d & g]));
      t: for (;;) {
        if (((b = y >>> 24), (d >>>= b), (p -= b), (b = (y >>> 16) & 255), b === 0))
          D[o++] = y & 65535;
        else if (b & 16) {
          ((I = y & 65535),
            (b &= 15),
            b &&
              (p < b && ((d += E[i++] << p), (p += 8)),
              (I += d & ((1 << b) - 1)),
              (d >>>= b),
              (p -= b)),
            p < 15 && ((d += E[i++] << p), (p += 8), (d += E[i++] << p), (p += 8)),
            (y = m[d & w]));
          n: for (;;) {
            if (((b = y >>> 24), (d >>>= b), (p -= b), (b = (y >>> 16) & 255), b & 16)) {
              if (
                ((M = y & 65535),
                (b &= 15),
                p < b && ((d += E[i++] << p), (p += 8), p < b && ((d += E[i++] << p), (p += 8))),
                (M += d & ((1 << b) - 1)),
                M > c)
              ) {
                ((n.msg = 'invalid distance too far back'), (C.mode = 16209));
                break e;
              }
              if (((d >>>= b), (p -= b), (b = o - a), M > b)) {
                if (((b = M - b), b > f && C.sane)) {
                  ((n.msg = 'invalid distance too far back'), (C.mode = 16209));
                  break e;
                }
                if (((x = 0), (A = u), h === 0)) {
                  if (((x += l - b), b < I)) {
                    I -= b;
                    do D[o++] = u[x++];
                    while (--b);
                    ((x = o - M), (A = D));
                  }
                } else if (h < b) {
                  if (((x += l + h - b), (b -= h), b < I)) {
                    I -= b;
                    do D[o++] = u[x++];
                    while (--b);
                    if (((x = 0), h < I)) {
                      ((b = h), (I -= b));
                      do D[o++] = u[x++];
                      while (--b);
                      ((x = o - M), (A = D));
                    }
                  }
                } else if (((x += h - b), b < I)) {
                  I -= b;
                  do D[o++] = u[x++];
                  while (--b);
                  ((x = o - M), (A = D));
                }
                for (; I > 2;) ((D[o++] = A[x++]), (D[o++] = A[x++]), (D[o++] = A[x++]), (I -= 3));
                I && ((D[o++] = A[x++]), I > 1 && (D[o++] = A[x++]));
              } else {
                x = o - M;
                do ((D[o++] = D[x++]), (D[o++] = D[x++]), (D[o++] = D[x++]), (I -= 3));
                while (I > 2);
                I && ((D[o++] = D[x++]), I > 1 && (D[o++] = D[x++]));
              }
            } else if ((b & 64) === 0) {
              y = m[(y & 65535) + (d & ((1 << b) - 1))];
              continue n;
            } else {
              ((n.msg = 'invalid distance code'), (C.mode = 16209));
              break e;
            }
            break;
          }
        } else if ((b & 64) === 0) {
          y = _[(y & 65535) + (d & ((1 << b) - 1))];
          continue t;
        } else if (b & 32) {
          C.mode = 16191;
          break e;
        } else {
          ((n.msg = 'invalid literal/length code'), (C.mode = 16209));
          break e;
        }
        break;
      }
    } while (i < r && o < s);
    ((I = p >> 3),
      (i -= I),
      (p -= I << 3),
      (d &= (1 << p) - 1),
      (n.next_in = i),
      (n.next_out = o),
      (n.avail_in = i < r ? 5 + (r - i) : 5 - (i - r)),
      (n.avail_out = o < s ? 257 + (s - o) : 257 - (o - s)),
      (C.hold = d),
      (C.bits = p));
  };
});
var uc = he((I2, fc) => {
  'use strict';
  var tg = new Uint16Array([
      3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
      163, 195, 227, 258, 0, 0,
    ]),
    ng = new Uint8Array([
      16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20,
      20, 21, 21, 21, 21, 16, 72, 78,
    ]),
    ig = new Uint16Array([
      1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
      2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
    ]),
    rg = new Uint8Array([
      16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26,
      26, 27, 27, 28, 28, 29, 29, 64, 64,
    ]),
    og = (e, n, t, i, r, o, a, s) => {
      let c = s.bits,
        l = 0,
        f = 0,
        h = 0,
        u = 0,
        d = 0,
        p = 0,
        _ = 0,
        m = 0,
        g = 0,
        w = 0,
        y,
        b,
        I,
        M,
        x,
        A = null,
        E,
        D = new Uint16Array(16),
        C = new Uint16Array(16),
        N = null,
        z,
        H,
        T;
      for (l = 0; l <= 15; l++) D[l] = 0;
      for (f = 0; f < i; f++) D[n[t + f]]++;
      for (d = c, u = 15; u >= 1 && D[u] === 0; u--);
      if ((d > u && (d = u), u === 0))
        return (
          (r[o++] = (1 << 24) | (64 << 16) | 0),
          (r[o++] = (1 << 24) | (64 << 16) | 0),
          (s.bits = 1),
          0
        );
      for (h = 1; h < u && D[h] === 0; h++);
      for (d < h && (d = h), m = 1, l = 1; l <= 15; l++)
        if (((m <<= 1), (m -= D[l]), m < 0)) return -1;
      if (m > 0 && (e === 0 || u !== 1)) return -1;
      for (C[1] = 0, l = 1; l < 15; l++) C[l + 1] = C[l] + D[l];
      for (f = 0; f < i; f++) n[t + f] !== 0 && (a[C[n[t + f]]++] = f);
      if (
        (e === 0
          ? ((A = N = a), (E = 20))
          : e === 1
            ? ((A = tg), (N = ng), (E = 257))
            : ((A = ig), (N = rg), (E = 0)),
        (w = 0),
        (f = 0),
        (l = h),
        (x = o),
        (p = d),
        (_ = 0),
        (I = -1),
        (g = 1 << d),
        (M = g - 1),
        (e === 1 && g > 852) || (e === 2 && g > 592))
      )
        return 1;
      for (;;) {
        ((z = l - _),
          a[f] + 1 < E
            ? ((H = 0), (T = a[f]))
            : a[f] >= E
              ? ((H = N[a[f] - E]), (T = A[a[f] - E]))
              : ((H = 96), (T = 0)),
          (y = 1 << (l - _)),
          (b = 1 << p),
          (h = b));
        do ((b -= y), (r[x + (w >> _) + b] = (z << 24) | (H << 16) | T | 0));
        while (b !== 0);
        for (y = 1 << (l - 1); w & y;) y >>= 1;
        if ((y !== 0 ? ((w &= y - 1), (w += y)) : (w = 0), f++, --D[l] === 0)) {
          if (l === u) break;
          l = n[t + a[f]];
        }
        if (l > d && (w & M) !== I) {
          for (
            _ === 0 && (_ = d), x += h, p = l - _, m = 1 << p;
            p + _ < u && ((m -= D[p + _]), !(m <= 0));
          )
            (p++, (m <<= 1));
          if (((g += 1 << p), (e === 1 && g > 852) || (e === 2 && g > 592))) return 1;
          ((I = w & M), (r[I] = (d << 24) | (p << 16) | (x - o) | 0));
        }
      }
      return (w !== 0 && (r[x + w] = ((l - _) << 24) | (64 << 16) | 0), (s.bits = d), 0);
    };
  fc.exports = og;
});
var Zc = he((D2, _t) => {
  'use strict';
  var Da = ra(),
    Mt = oa(),
    ag = cc(),
    $i = uc(),
    sg = 0,
    Rc = 1,
    Bc = 2,
    {
      Z_FINISH: dc,
      Z_BLOCK: lg,
      Z_TREES: Tr,
      Z_OK: Fn,
      Z_STREAM_END: cg,
      Z_NEED_DICT: fg,
      Z_STREAM_ERROR: ft,
      Z_DATA_ERROR: zc,
      Z_MEM_ERROR: Ea,
      Z_BUF_ERROR: ug,
      Z_DEFLATED: hc,
    } = rn(),
    Nr = 16180,
    pc = 16181,
    gc = 16182,
    mc = 16183,
    bc = 16184,
    yc = 16185,
    wc = 16186,
    _c = 16187,
    vc = 16188,
    xc = 16189,
    zr = 16190,
    Zt = 16191,
    xa = 16192,
    Sc = 16193,
    Sa = 16194,
    kc = 16195,
    Ac = 16196,
    Ic = 16197,
    Dc = 16198,
    Rr = 16199,
    Br = 16200,
    Ec = 16201,
    Fc = 16202,
    Mc = 16203,
    Cc = 16204,
    Oc = 16205,
    ka = 16206,
    Lc = 16207,
    Pc = 16208,
    Ae = 16209,
    Fa = 16210,
    Nc = 16211,
    dg = 852,
    hg = 592,
    pg = 15,
    gg = pg,
    Uc = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24);
  function mg() {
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
  var Mn = e => {
      if (!e) return 1;
      let n = e.state;
      return !n || n.strm !== e || n.mode < Nr || n.mode > Nc ? 1 : 0;
    },
    jc = e => {
      if (Mn(e)) return ft;
      let n = e.state;
      return (
        (e.total_in = e.total_out = n.total = 0),
        (e.msg = ''),
        n.wrap && (e.adler = n.wrap & 1),
        (n.mode = Nr),
        (n.last = 0),
        (n.havedict = 0),
        (n.flags = -1),
        (n.dmax = 32768),
        (n.head = null),
        (n.hold = 0),
        (n.bits = 0),
        (n.lencode = n.lendyn = new Int32Array(dg)),
        (n.distcode = n.distdyn = new Int32Array(hg)),
        (n.sane = 1),
        (n.back = -1),
        Fn
      );
    },
    Vc = e => {
      if (Mn(e)) return ft;
      let n = e.state;
      return ((n.wsize = 0), (n.whave = 0), (n.wnext = 0), jc(e));
    },
    Gc = (e, n) => {
      let t;
      if (Mn(e)) return ft;
      let i = e.state;
      return (
        n < 0 ? ((t = 0), (n = -n)) : ((t = (n >> 4) + 5), n < 48 && (n &= 15)),
        n && (n < 8 || n > 15)
          ? ft
          : (i.window !== null && i.wbits !== n && (i.window = null),
            (i.wrap = t),
            (i.wbits = n),
            Vc(e))
      );
    },
    $c = (e, n) => {
      if (!e) return ft;
      let t = new mg();
      ((e.state = t), (t.strm = e), (t.window = null), (t.mode = Nr));
      let i = Gc(e, n);
      return (i !== Fn && (e.state = null), i);
    },
    bg = e => $c(e, gg),
    Tc = !0,
    Aa,
    Ia,
    yg = e => {
      if (Tc) {
        ((Aa = new Int32Array(512)), (Ia = new Int32Array(32)));
        let n = 0;
        for (; n < 144;) e.lens[n++] = 8;
        for (; n < 256;) e.lens[n++] = 9;
        for (; n < 280;) e.lens[n++] = 7;
        for (; n < 288;) e.lens[n++] = 8;
        for ($i(Rc, e.lens, 0, 288, Aa, 0, e.work, { bits: 9 }), n = 0; n < 32;) e.lens[n++] = 5;
        ($i(Bc, e.lens, 0, 32, Ia, 0, e.work, { bits: 5 }), (Tc = !1));
      }
      ((e.lencode = Aa), (e.lenbits = 9), (e.distcode = Ia), (e.distbits = 5));
    },
    Hc = (e, n, t, i) => {
      let r,
        o = e.state;
      return (
        o.window === null &&
          ((o.wsize = 1 << o.wbits),
          (o.wnext = 0),
          (o.whave = 0),
          (o.window = new Uint8Array(o.wsize))),
        i >= o.wsize
          ? (o.window.set(n.subarray(t - o.wsize, t), 0), (o.wnext = 0), (o.whave = o.wsize))
          : ((r = o.wsize - o.wnext),
            r > i && (r = i),
            o.window.set(n.subarray(t - i, t - i + r), o.wnext),
            (i -= r),
            i
              ? (o.window.set(n.subarray(t - i, t), 0), (o.wnext = i), (o.whave = o.wsize))
              : ((o.wnext += r),
                o.wnext === o.wsize && (o.wnext = 0),
                o.whave < o.wsize && (o.whave += r))),
        0
      );
    },
    wg = (e, n) => {
      let t,
        i,
        r,
        o,
        a,
        s,
        c,
        l,
        f,
        h,
        u,
        d,
        p,
        _,
        m = 0,
        g,
        w,
        y,
        b,
        I,
        M,
        x,
        A,
        E = new Uint8Array(4),
        D,
        C,
        N = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
      if (Mn(e) || !e.output || (!e.input && e.avail_in !== 0)) return ft;
      ((t = e.state),
        t.mode === Zt && (t.mode = xa),
        (a = e.next_out),
        (r = e.output),
        (c = e.avail_out),
        (o = e.next_in),
        (i = e.input),
        (s = e.avail_in),
        (l = t.hold),
        (f = t.bits),
        (h = s),
        (u = c),
        (A = Fn));
      e: for (;;)
        switch (t.mode) {
          case Nr:
            if (t.wrap === 0) {
              t.mode = xa;
              break;
            }
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (t.wrap & 2 && l === 35615) {
              (t.wbits === 0 && (t.wbits = 15),
                (t.check = 0),
                (E[0] = l & 255),
                (E[1] = (l >>> 8) & 255),
                (t.check = Mt(t.check, E, 2, 0)),
                (l = 0),
                (f = 0),
                (t.mode = pc));
              break;
            }
            if (
              (t.head && (t.head.done = !1), !(t.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)
            ) {
              ((e.msg = 'incorrect header check'), (t.mode = Ae));
              break;
            }
            if ((l & 15) !== hc) {
              ((e.msg = 'unknown compression method'), (t.mode = Ae));
              break;
            }
            if (
              ((l >>>= 4),
              (f -= 4),
              (x = (l & 15) + 8),
              t.wbits === 0 && (t.wbits = x),
              x > 15 || x > t.wbits)
            ) {
              ((e.msg = 'invalid window size'), (t.mode = Ae));
              break;
            }
            ((t.dmax = 1 << t.wbits),
              (t.flags = 0),
              (e.adler = t.check = 1),
              (t.mode = l & 512 ? xc : Zt),
              (l = 0),
              (f = 0));
            break;
          case pc:
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (((t.flags = l), (t.flags & 255) !== hc)) {
              ((e.msg = 'unknown compression method'), (t.mode = Ae));
              break;
            }
            if (t.flags & 57344) {
              ((e.msg = 'unknown header flags set'), (t.mode = Ae));
              break;
            }
            (t.head && (t.head.text = (l >> 8) & 1),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((E[0] = l & 255), (E[1] = (l >>> 8) & 255), (t.check = Mt(t.check, E, 2, 0))),
              (l = 0),
              (f = 0),
              (t.mode = gc));
          case gc:
            for (; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            (t.head && (t.head.time = l),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((E[0] = l & 255),
                (E[1] = (l >>> 8) & 255),
                (E[2] = (l >>> 16) & 255),
                (E[3] = (l >>> 24) & 255),
                (t.check = Mt(t.check, E, 4, 0))),
              (l = 0),
              (f = 0),
              (t.mode = mc));
          case mc:
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            (t.head && ((t.head.xflags = l & 255), (t.head.os = l >> 8)),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((E[0] = l & 255), (E[1] = (l >>> 8) & 255), (t.check = Mt(t.check, E, 2, 0))),
              (l = 0),
              (f = 0),
              (t.mode = bc));
          case bc:
            if (t.flags & 1024) {
              for (; f < 16;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.length = l),
                t.head && (t.head.extra_len = l),
                t.flags & 512 &&
                  t.wrap & 4 &&
                  ((E[0] = l & 255), (E[1] = (l >>> 8) & 255), (t.check = Mt(t.check, E, 2, 0))),
                (l = 0),
                (f = 0));
            } else t.head && (t.head.extra = null);
            t.mode = yc;
          case yc:
            if (
              t.flags & 1024 &&
              ((d = t.length),
              d > s && (d = s),
              d &&
                (t.head &&
                  ((x = t.head.extra_len - t.length),
                  t.head.extra || (t.head.extra = new Uint8Array(t.head.extra_len)),
                  t.head.extra.set(i.subarray(o, o + d), x)),
                t.flags & 512 && t.wrap & 4 && (t.check = Mt(t.check, i, d, o)),
                (s -= d),
                (o += d),
                (t.length -= d)),
              t.length)
            )
              break e;
            ((t.length = 0), (t.mode = wc));
          case wc:
            if (t.flags & 2048) {
              if (s === 0) break e;
              d = 0;
              do
                ((x = i[o + d++]),
                  t.head && x && t.length < 65536 && (t.head.name += String.fromCharCode(x)));
              while (x && d < s);
              if (
                (t.flags & 512 && t.wrap & 4 && (t.check = Mt(t.check, i, d, o)),
                (s -= d),
                (o += d),
                x)
              )
                break e;
            } else t.head && (t.head.name = null);
            ((t.length = 0), (t.mode = _c));
          case _c:
            if (t.flags & 4096) {
              if (s === 0) break e;
              d = 0;
              do
                ((x = i[o + d++]),
                  t.head && x && t.length < 65536 && (t.head.comment += String.fromCharCode(x)));
              while (x && d < s);
              if (
                (t.flags & 512 && t.wrap & 4 && (t.check = Mt(t.check, i, d, o)),
                (s -= d),
                (o += d),
                x)
              )
                break e;
            } else t.head && (t.head.comment = null);
            t.mode = vc;
          case vc:
            if (t.flags & 512) {
              for (; f < 16;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              if (t.wrap & 4 && l !== (t.check & 65535)) {
                ((e.msg = 'header crc mismatch'), (t.mode = Ae));
                break;
              }
              ((l = 0), (f = 0));
            }
            (t.head && ((t.head.hcrc = (t.flags >> 9) & 1), (t.head.done = !0)),
              (e.adler = t.check = 0),
              (t.mode = Zt));
            break;
          case xc:
            for (; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((e.adler = t.check = Uc(l)), (l = 0), (f = 0), (t.mode = zr));
          case zr:
            if (t.havedict === 0)
              return (
                (e.next_out = a),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = s),
                (t.hold = l),
                (t.bits = f),
                fg
              );
            ((e.adler = t.check = 1), (t.mode = Zt));
          case Zt:
            if (n === lg || n === Tr) break e;
          case xa:
            if (t.last) {
              ((l >>>= f & 7), (f -= f & 7), (t.mode = ka));
              break;
            }
            for (; f < 3;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            switch (((t.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
              case 0:
                t.mode = Sc;
                break;
              case 1:
                if ((yg(t), (t.mode = Rr), n === Tr)) {
                  ((l >>>= 2), (f -= 2));
                  break e;
                }
                break;
              case 2:
                t.mode = Ac;
                break;
              case 3:
                ((e.msg = 'invalid block type'), (t.mode = Ae));
            }
            ((l >>>= 2), (f -= 2));
            break;
          case Sc:
            for (l >>>= f & 7, f -= f & 7; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
              ((e.msg = 'invalid stored block lengths'), (t.mode = Ae));
              break;
            }
            if (((t.length = l & 65535), (l = 0), (f = 0), (t.mode = Sa), n === Tr)) break e;
          case Sa:
            t.mode = kc;
          case kc:
            if (((d = t.length), d)) {
              if ((d > s && (d = s), d > c && (d = c), d === 0)) break e;
              (r.set(i.subarray(o, o + d), a),
                (s -= d),
                (o += d),
                (c -= d),
                (a += d),
                (t.length -= d));
              break;
            }
            t.mode = Zt;
            break;
          case Ac:
            for (; f < 14;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (
              ((t.nlen = (l & 31) + 257),
              (l >>>= 5),
              (f -= 5),
              (t.ndist = (l & 31) + 1),
              (l >>>= 5),
              (f -= 5),
              (t.ncode = (l & 15) + 4),
              (l >>>= 4),
              (f -= 4),
              t.nlen > 286 || t.ndist > 30)
            ) {
              ((e.msg = 'too many length or distance symbols'), (t.mode = Ae));
              break;
            }
            ((t.have = 0), (t.mode = Ic));
          case Ic:
            for (; t.have < t.ncode;) {
              for (; f < 3;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.lens[N[t.have++]] = l & 7), (l >>>= 3), (f -= 3));
            }
            for (; t.have < 19;) t.lens[N[t.have++]] = 0;
            if (
              ((t.lencode = t.lendyn),
              (t.lenbits = 7),
              (D = { bits: t.lenbits }),
              (A = $i(sg, t.lens, 0, 19, t.lencode, 0, t.work, D)),
              (t.lenbits = D.bits),
              A)
            ) {
              ((e.msg = 'invalid code lengths set'), (t.mode = Ae));
              break;
            }
            ((t.have = 0), (t.mode = Dc));
          case Dc:
            for (; t.have < t.nlen + t.ndist;) {
              for (
                ;
                (m = t.lencode[l & ((1 << t.lenbits) - 1)]),
                  (g = m >>> 24),
                  (w = (m >>> 16) & 255),
                  (y = m & 65535),
                  !(g <= f);
              ) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              if (y < 16) ((l >>>= g), (f -= g), (t.lens[t.have++] = y));
              else {
                if (y === 16) {
                  for (C = g + 2; f < C;) {
                    if (s === 0) break e;
                    (s--, (l += i[o++] << f), (f += 8));
                  }
                  if (((l >>>= g), (f -= g), t.have === 0)) {
                    ((e.msg = 'invalid bit length repeat'), (t.mode = Ae));
                    break;
                  }
                  ((x = t.lens[t.have - 1]), (d = 3 + (l & 3)), (l >>>= 2), (f -= 2));
                } else if (y === 17) {
                  for (C = g + 3; f < C;) {
                    if (s === 0) break e;
                    (s--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= g), (f -= g), (x = 0), (d = 3 + (l & 7)), (l >>>= 3), (f -= 3));
                } else {
                  for (C = g + 7; f < C;) {
                    if (s === 0) break e;
                    (s--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= g), (f -= g), (x = 0), (d = 11 + (l & 127)), (l >>>= 7), (f -= 7));
                }
                if (t.have + d > t.nlen + t.ndist) {
                  ((e.msg = 'invalid bit length repeat'), (t.mode = Ae));
                  break;
                }
                for (; d--;) t.lens[t.have++] = x;
              }
            }
            if (t.mode === Ae) break;
            if (t.lens[256] === 0) {
              ((e.msg = 'invalid code -- missing end-of-block'), (t.mode = Ae));
              break;
            }
            if (
              ((t.lenbits = 9),
              (D = { bits: t.lenbits }),
              (A = $i(Rc, t.lens, 0, t.nlen, t.lencode, 0, t.work, D)),
              (t.lenbits = D.bits),
              A)
            ) {
              ((e.msg = 'invalid literal/lengths set'), (t.mode = Ae));
              break;
            }
            if (
              ((t.distbits = 6),
              (t.distcode = t.distdyn),
              (D = { bits: t.distbits }),
              (A = $i(Bc, t.lens, t.nlen, t.ndist, t.distcode, 0, t.work, D)),
              (t.distbits = D.bits),
              A)
            ) {
              ((e.msg = 'invalid distances set'), (t.mode = Ae));
              break;
            }
            if (((t.mode = Rr), n === Tr)) break e;
          case Rr:
            t.mode = Br;
          case Br:
            if (s >= 6 && c >= 258) {
              ((e.next_out = a),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = s),
                (t.hold = l),
                (t.bits = f),
                ag(e, u),
                (a = e.next_out),
                (r = e.output),
                (c = e.avail_out),
                (o = e.next_in),
                (i = e.input),
                (s = e.avail_in),
                (l = t.hold),
                (f = t.bits),
                t.mode === Zt && (t.back = -1));
              break;
            }
            for (
              t.back = 0;
              (m = t.lencode[l & ((1 << t.lenbits) - 1)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(g <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (w && (w & 240) === 0) {
              for (
                b = g, I = w, M = y;
                (m = t.lencode[M + ((l & ((1 << (b + I)) - 1)) >> b)]),
                  (g = m >>> 24),
                  (w = (m >>> 16) & 255),
                  (y = m & 65535),
                  !(b + g <= f);
              ) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= b), (f -= b), (t.back += b));
            }
            if (((l >>>= g), (f -= g), (t.back += g), (t.length = y), w === 0)) {
              t.mode = Oc;
              break;
            }
            if (w & 32) {
              ((t.back = -1), (t.mode = Zt));
              break;
            }
            if (w & 64) {
              ((e.msg = 'invalid literal/length code'), (t.mode = Ae));
              break;
            }
            ((t.extra = w & 15), (t.mode = Ec));
          case Ec:
            if (t.extra) {
              for (C = t.extra; f < C;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.length += l & ((1 << t.extra) - 1)),
                (l >>>= t.extra),
                (f -= t.extra),
                (t.back += t.extra));
            }
            ((t.was = t.length), (t.mode = Fc));
          case Fc:
            for (
              ;
              (m = t.distcode[l & ((1 << t.distbits) - 1)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(g <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if ((w & 240) === 0) {
              for (
                b = g, I = w, M = y;
                (m = t.distcode[M + ((l & ((1 << (b + I)) - 1)) >> b)]),
                  (g = m >>> 24),
                  (w = (m >>> 16) & 255),
                  (y = m & 65535),
                  !(b + g <= f);
              ) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= b), (f -= b), (t.back += b));
            }
            if (((l >>>= g), (f -= g), (t.back += g), w & 64)) {
              ((e.msg = 'invalid distance code'), (t.mode = Ae));
              break;
            }
            ((t.offset = y), (t.extra = w & 15), (t.mode = Mc));
          case Mc:
            if (t.extra) {
              for (C = t.extra; f < C;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.offset += l & ((1 << t.extra) - 1)),
                (l >>>= t.extra),
                (f -= t.extra),
                (t.back += t.extra));
            }
            if (t.offset > t.dmax) {
              ((e.msg = 'invalid distance too far back'), (t.mode = Ae));
              break;
            }
            t.mode = Cc;
          case Cc:
            if (c === 0) break e;
            if (((d = u - c), t.offset > d)) {
              if (((d = t.offset - d), d > t.whave && t.sane)) {
                ((e.msg = 'invalid distance too far back'), (t.mode = Ae));
                break;
              }
              (d > t.wnext ? ((d -= t.wnext), (p = t.wsize - d)) : (p = t.wnext - d),
                d > t.length && (d = t.length),
                (_ = t.window));
            } else ((_ = r), (p = a - t.offset), (d = t.length));
            (d > c && (d = c), (c -= d), (t.length -= d));
            do r[a++] = _[p++];
            while (--d);
            t.length === 0 && (t.mode = Br);
            break;
          case Oc:
            if (c === 0) break e;
            ((r[a++] = t.length), c--, (t.mode = Br));
            break;
          case ka:
            if (t.wrap) {
              for (; f < 32;) {
                if (s === 0) break e;
                (s--, (l |= i[o++] << f), (f += 8));
              }
              if (
                ((u -= c),
                (e.total_out += u),
                (t.total += u),
                t.wrap & 4 &&
                  u &&
                  (e.adler = t.check =
                    t.flags ? Mt(t.check, r, u, a - u) : Da(t.check, r, u, a - u)),
                (u = c),
                t.wrap & 4 && (t.flags ? l : Uc(l)) !== t.check)
              ) {
                ((e.msg = 'incorrect data check'), (t.mode = Ae));
                break;
              }
              ((l = 0), (f = 0));
            }
            t.mode = Lc;
          case Lc:
            if (t.wrap && t.flags) {
              for (; f < 32;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              if (t.wrap & 4 && l !== (t.total & 4294967295)) {
                ((e.msg = 'incorrect length check'), (t.mode = Ae));
                break;
              }
              ((l = 0), (f = 0));
            }
            t.mode = Pc;
          case Pc:
            A = cg;
            break e;
          case Ae:
            A = zc;
            break e;
          case Fa:
            return Ea;
          case Nc:
          default:
            return ft;
        }
      return (
        (e.next_out = a),
        (e.avail_out = c),
        (e.next_in = o),
        (e.avail_in = s),
        (t.hold = l),
        (t.bits = f),
        (t.wsize || (u !== e.avail_out && t.mode < Ae && (t.mode < ka || n !== dc))) &&
        Hc(e, e.output, e.next_out, u - e.avail_out)
          ? ((t.mode = Fa), Ea)
          : ((h -= e.avail_in),
            (u -= e.avail_out),
            (e.total_in += h),
            (e.total_out += u),
            (t.total += u),
            t.wrap & 4 &&
              u &&
              (e.adler = t.check =
                t.flags ? Mt(t.check, r, u, e.next_out - u) : Da(t.check, r, u, e.next_out - u)),
            (e.data_type =
              t.bits +
              (t.last ? 64 : 0) +
              (t.mode === Zt ? 128 : 0) +
              (t.mode === Rr || t.mode === Sa ? 256 : 0)),
            ((h === 0 && u === 0) || n === dc) && A === Fn && (A = ug),
            A)
      );
    },
    _g = e => {
      if (Mn(e)) return ft;
      let n = e.state;
      return (n.window && (n.window = null), (e.state = null), Fn);
    },
    vg = (e, n) => {
      if (Mn(e)) return ft;
      let t = e.state;
      return (t.wrap & 2) === 0 ? ft : ((t.head = n), (n.done = !1), Fn);
    },
    xg = (e, n) => {
      let t = n.length,
        i,
        r,
        o;
      return Mn(e) || ((i = e.state), i.wrap !== 0 && i.mode !== zr)
        ? ft
        : i.mode === zr && ((r = 1), (r = Da(r, n, t, 0)), r !== i.check)
          ? zc
          : ((o = Hc(e, n, t, t)), o ? ((i.mode = Fa), Ea) : ((i.havedict = 1), Fn));
    };
  _t.exports.inflateReset = Vc;
  _t.exports.inflateReset2 = Gc;
  _t.exports.inflateResetKeep = jc;
  _t.exports.inflateInit = bg;
  _t.exports.inflateInit2 = $c;
  _t.exports.inflate = wg;
  _t.exports.inflateEnd = _g;
  _t.exports.inflateGetHeader = vg;
  _t.exports.inflateSetDictionary = xg;
  _t.exports.inflateInfo = 'pako inflate (from Nodeca project)';
});
var Kc = he((E2, Xc) => {
  'use strict';
  function Sg() {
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
  Xc.exports = Sg;
});
var Jc = he((F2, ri) => {
  'use strict';
  var Xt = Zc(),
    Yc = ba(),
    Oa = ya(),
    La = Cr(),
    kg = wa(),
    Ag = Kc(),
    qc = Object.prototype.toString,
    {
      Z_NO_FLUSH: Ig,
      Z_FINISH: Dg,
      Z_OK: Hi,
      Z_STREAM_END: Ma,
      Z_NEED_DICT: Ca,
      Z_STREAM_ERROR: Eg,
      Z_DATA_ERROR: Wc,
      Z_MEM_ERROR: Fg,
    } = rn();
  function Zi(e) {
    this.options = Yc.assign({ chunkSize: 1024 * 64, windowBits: 15, to: '' }, e || {});
    let n = this.options;
    (n.raw &&
      n.windowBits >= 0 &&
      n.windowBits < 16 &&
      ((n.windowBits = -n.windowBits), n.windowBits === 0 && (n.windowBits = -15)),
      n.windowBits >= 0 && n.windowBits < 16 && !(e && e.windowBits) && (n.windowBits += 32),
      n.windowBits > 15 && n.windowBits < 48 && (n.windowBits & 15) === 0 && (n.windowBits |= 15),
      (this.err = 0),
      (this.msg = ''),
      (this.ended = !1),
      (this.chunks = []),
      (this.strm = new kg()),
      (this.strm.avail_out = 0));
    let t = Xt.inflateInit2(this.strm, n.windowBits);
    if (t !== Hi) throw new Error(La[t]);
    if (
      ((this.header = new Ag()),
      Xt.inflateGetHeader(this.strm, this.header),
      n.dictionary &&
        (typeof n.dictionary == 'string'
          ? (n.dictionary = Oa.string2buf(n.dictionary))
          : qc.call(n.dictionary) === '[object ArrayBuffer]' &&
            (n.dictionary = new Uint8Array(n.dictionary)),
        n.raw && ((t = Xt.inflateSetDictionary(this.strm, n.dictionary)), t !== Hi)))
    )
      throw new Error(La[t]);
  }
  Zi.prototype.push = function (e, n) {
    let t = this.strm,
      i = this.options.chunkSize,
      r = this.options.dictionary,
      o,
      a,
      s;
    if (this.ended) return !1;
    for (
      n === ~~n ? (a = n) : (a = n === !0 ? Dg : Ig),
        qc.call(e) === '[object ArrayBuffer]' ? (t.input = new Uint8Array(e)) : (t.input = e),
        t.next_in = 0,
        t.avail_in = t.input.length;
      ;
    ) {
      for (
        t.avail_out === 0 && ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
          o = Xt.inflate(t, a),
          o === Ca &&
            r &&
            ((o = Xt.inflateSetDictionary(t, r)),
            o === Hi ? (o = Xt.inflate(t, a)) : o === Wc && (o = Ca));
        t.avail_in > 0 && o === Ma && t.state.wrap > 0 && e[t.next_in] !== 0;
      )
        (Xt.inflateReset(t), (o = Xt.inflate(t, a)));
      switch (o) {
        case Eg:
        case Wc:
        case Ca:
        case Fg:
          return (this.onEnd(o), (this.ended = !0), !1);
      }
      if (((s = t.avail_out), t.next_out && (t.avail_out === 0 || o === Ma)))
        if (this.options.to === 'string') {
          let c = Oa.utf8border(t.output, t.next_out),
            l = t.next_out - c,
            f = Oa.buf2string(t.output, c);
          ((t.next_out = l),
            (t.avail_out = i - l),
            l && t.output.set(t.output.subarray(c, c + l), 0),
            this.onData(f));
        } else
          this.onData(t.output.length === t.next_out ? t.output : t.output.subarray(0, t.next_out));
      if (!(o === Hi && s === 0)) {
        if (o === Ma) return ((o = Xt.inflateEnd(this.strm)), this.onEnd(o), (this.ended = !0), !0);
        if (t.avail_in === 0) break;
      }
    }
    return !0;
  };
  Zi.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  Zi.prototype.onEnd = function (e) {
    (e === Hi &&
      (this.options.to === 'string'
        ? (this.result = this.chunks.join(''))
        : (this.result = Yc.flattenChunks(this.chunks))),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function Pa(e, n) {
    let t = new Zi(n);
    if ((t.push(e), t.err)) throw t.msg || La[t.err];
    return t.result;
  }
  function Mg(e, n) {
    return ((n = n || {}), (n.raw = !0), Pa(e, n));
  }
  ri.exports.Inflate = Zi;
  ri.exports.inflate = Pa;
  ri.exports.inflateRaw = Mg;
  ri.exports.ungzip = Pa;
  ri.exports.constants = rn();
});
var Ua = he((M2, Ct) => {
  'use strict';
  var { Deflate: Cg, deflate: Og, deflateRaw: Lg, gzip: Pg } = sc(),
    { Inflate: Ug, inflate: Tg, inflateRaw: Rg, ungzip: Bg } = Jc(),
    zg = rn();
  Ct.exports.Deflate = Cg;
  Ct.exports.deflate = Og;
  Ct.exports.deflateRaw = Lg;
  Ct.exports.gzip = Pg;
  Ct.exports.Inflate = Ug;
  Ct.exports.inflate = Tg;
  Ct.exports.inflateRaw = Rg;
  Ct.exports.ungzip = Bg;
  Ct.exports.constants = zg;
});
var ef = he(Ra => {
  'use strict';
  Object.defineProperty(Ra, '__esModule', { value: !0 });
  Ra.decodeJpeg = Zg;
  var Xi = new Int32Array([
      0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27,
      20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58,
      59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
    ]),
    jr = 4017,
    Vr = 799,
    Gr = 3406,
    $r = 2276,
    Hr = 1567,
    Zr = 3784,
    oi = 5793,
    Xr = 2896,
    Ng = 100,
    Qc = 64 * 1024 * 1024,
    Ta = 0;
  function ai(e) {
    let n = Ta + e;
    if (n > Qc) {
      let t = Math.ceil((n - Qc) / 1024 / 1024);
      throw new Error(`Max memory limit exceeded by at least ${t}MB`);
    }
    Ta = n;
  }
  function jg(e, n) {
    let t = 16;
    for (; t > 0 && !e[t - 1];) t--;
    let i = [{ children: [], index: 0 }],
      r = 0,
      o = i[0];
    for (let a = 0; a < t; a++) {
      for (let s = 0; s < e[a]; s++) {
        for (o = i.pop(), o.children[o.index] = n[r]; o.index > 0;) {
          if (i.length === 0) throw new Error('Could not recreate Huffman Table');
          o = i.pop();
        }
        for (o.index++, i.push(o); i.length <= a;) {
          let c = { children: [], index: 0 };
          (i.push(c), (o.children[o.index] = c.children), (o = c));
        }
        r++;
      }
      if (a + 1 < t) {
        let s = { children: [], index: 0 };
        (i.push(s), (o.children[o.index] = s.children), (o = s));
      }
    }
    return i[0].children;
  }
  function Vg(e, n, t, i, r, o, a, s, c) {
    let l = t.mcusPerLine,
      f = t.progressive,
      h = n,
      u = 0,
      d = 0;
    function p() {
      if (d > 0) return (d--, (u >> d) & 1);
      if (((u = e[n++]), u == 255)) {
        let R = e[n++];
        if (R) throw new Error(`unexpected marker: ${((u << 8) | R).toString(16)}`);
      }
      return ((d = 7), u >>> 7);
    }
    function _(R) {
      let P = R;
      for (;;) {
        if (((P = P[p()]), typeof P == 'number')) return P;
        if (P === void 0) throw new Error('invalid huffman sequence');
      }
    }
    function m(R) {
      let P = 0;
      for (; R > 0;) ((P = (P << 1) | p()), R--);
      return P;
    }
    function g(R) {
      let P = m(R);
      return P >= 1 << (R - 1) ? P : P + (-1 << R) + 1;
    }
    function w(R, P) {
      let B = _(R.huffmanTableDC),
        j = B === 0 ? 0 : g(B);
      P[0] = R.pred += j;
      let K = 1;
      for (; K < 64;) {
        let te = _(R.huffmanTableAC),
          X = te & 15,
          oe = te >> 4;
        if (X === 0) {
          if (oe < 15) break;
          K += 16;
          continue;
        }
        K += oe;
        let Se = Xi[K];
        ((P[Se] = g(X)), K++);
      }
    }
    function y(R, P) {
      let B = _(R.huffmanTableDC),
        j = B === 0 ? 0 : g(B) << c;
      P[0] = R.pred += j;
    }
    function b(R, P) {
      P[0] |= p() << c;
    }
    let I = 0;
    function M(R, P) {
      if (I > 0) {
        I--;
        return;
      }
      let B = o,
        j = a;
      for (; B <= j;) {
        let K = _(R.huffmanTableAC),
          te = K & 15,
          X = K >> 4;
        if (te === 0) {
          if (X < 15) {
            I = m(X) + (1 << X) - 1;
            break;
          }
          B += 16;
          continue;
        }
        B += X;
        let oe = Xi[B];
        ((P[oe] = g(te) * (1 << c)), B++);
      }
    }
    let x = 0,
      A = 0;
    function E(R, P) {
      let B = o,
        j = a,
        K = 0;
      for (; B <= j;) {
        let te = Xi[B],
          X = P[te] < 0 ? -1 : 1;
        switch (x) {
          case 0:
            let oe = _(R.huffmanTableAC),
              Se = oe & 15;
            if (((K = oe >> 4), Se === 0))
              K < 15 ? ((I = m(K) + (1 << K)), (x = 4)) : ((K = 16), (x = 1));
            else {
              if (Se !== 1) throw new Error('invalid ACn encoding');
              ((A = g(Se)), (x = K ? 2 : 3));
            }
            continue;
          case 1:
          case 2:
            P[te] ? (P[te] += (p() << c) * X) : (K--, K === 0 && (x = x == 2 ? 3 : 0));
            break;
          case 3:
            P[te] ? (P[te] += (p() << c) * X) : ((P[te] = A << c), (x = 0));
            break;
          case 4:
            P[te] && (P[te] += (p() << c) * X);
            break;
        }
        B++;
      }
      x === 4 && (I--, I === 0 && (x = 0));
    }
    function D(R, P, B, j, K) {
      let te = (B / l) | 0,
        X = B % l,
        oe = te * R.v + j,
        Se = X * R.h + K;
      R.blocks[oe] !== void 0 && P(R, R.blocks[oe][Se]);
    }
    function C(R, P, B) {
      let j = (B / R.blocksPerLine) | 0,
        K = B % R.blocksPerLine;
      R.blocks[j] !== void 0 && P(R, R.blocks[j][K]);
    }
    let N = i.length,
      z,
      H;
    f ? (o === 0 ? (H = s === 0 ? y : b) : (H = s === 0 ? M : E)) : (H = w);
    let T = 0,
      $;
    (N == 1 ? ($ = i[0].blocksPerLine * i[0].blocksPerColumn) : ($ = l * t.mcusPerColumn),
      r || (r = $));
    let Z, se, q;
    for (; T < $;) {
      for (let R = 0; R < N; R++) i[R].pred = 0;
      if (((I = 0), N == 1)) {
        z = i[0];
        for (let R = 0; R < r; R++) (C(z, H, T), T++);
      } else
        for (let R = 0; R < r; R++) {
          for (let P = 0; P < N; P++) {
            ((z = i[P]), (Z = z.h), (se = z.v));
            for (let B = 0; B < se; B++) for (let j = 0; j < Z; j++) D(z, H, T, B, j);
          }
          if ((T++, T === $)) break;
        }
      if (T === $)
        do {
          if (e[n] === 255 && e[n + 1] !== 0) break;
          n += 1;
        } while (n < e.length - 2);
      if (((d = 0), (q = (e[n] << 8) | e[n + 1]), q < 65280))
        throw new Error('marker was not found');
      if (q >= 65488 && q <= 65495) n += 2;
      else break;
    }
    return n - h;
  }
  function Gg(e) {
    let n = [],
      t = e.blocksPerLine,
      i = e.blocksPerColumn,
      r = t << 3,
      o = new Int32Array(64),
      a = new Uint8Array(64);
    function s(c, l, f) {
      let h = e.quantizationTable,
        u = f;
      for (let d = 0; d < 64; d++) u[d] = c[d] * h[d];
      for (let d = 0; d < 8; ++d) {
        let p = 8 * d;
        if (
          u[1 + p] == 0 &&
          u[2 + p] == 0 &&
          u[3 + p] == 0 &&
          u[4 + p] == 0 &&
          u[5 + p] == 0 &&
          u[6 + p] == 0 &&
          u[7 + p] == 0
        ) {
          let A = (oi * u[0 + p] + 512) >> 10;
          ((u[0 + p] = A),
            (u[1 + p] = A),
            (u[2 + p] = A),
            (u[3 + p] = A),
            (u[4 + p] = A),
            (u[5 + p] = A),
            (u[6 + p] = A),
            (u[7 + p] = A));
          continue;
        }
        let _ = (oi * u[0 + p] + 128) >> 8,
          m = (oi * u[4 + p] + 128) >> 8,
          g = u[2 + p],
          w = u[6 + p],
          y = (Xr * (u[1 + p] - u[7 + p]) + 128) >> 8,
          b = (Xr * (u[1 + p] + u[7 + p]) + 128) >> 8,
          I = u[3 + p] << 4,
          M = u[5 + p] << 4,
          x = (_ - m + 1) >> 1;
        ((_ = (_ + m + 1) >> 1),
          (m = x),
          (x = (g * Zr + w * Hr + 128) >> 8),
          (g = (g * Hr - w * Zr + 128) >> 8),
          (w = x),
          (x = (y - M + 1) >> 1),
          (y = (y + M + 1) >> 1),
          (M = x),
          (x = (b + I + 1) >> 1),
          (I = (b - I + 1) >> 1),
          (b = x),
          (x = (_ - w + 1) >> 1),
          (_ = (_ + w + 1) >> 1),
          (w = x),
          (x = (m - g + 1) >> 1),
          (m = (m + g + 1) >> 1),
          (g = x),
          (x = (y * $r + b * Gr + 2048) >> 12),
          (y = (y * Gr - b * $r + 2048) >> 12),
          (b = x),
          (x = (I * Vr + M * jr + 2048) >> 12),
          (I = (I * jr - M * Vr + 2048) >> 12),
          (M = x),
          (u[0 + p] = _ + b),
          (u[7 + p] = _ - b),
          (u[1 + p] = m + M),
          (u[6 + p] = m - M),
          (u[2 + p] = g + I),
          (u[5 + p] = g - I),
          (u[3 + p] = w + y),
          (u[4 + p] = w - y));
      }
      for (let d = 0; d < 8; ++d) {
        let p = d;
        if (
          u[8 + p] == 0 &&
          u[16 + p] == 0 &&
          u[24 + p] == 0 &&
          u[32 + p] == 0 &&
          u[40 + p] == 0 &&
          u[48 + p] == 0 &&
          u[56 + p] == 0
        ) {
          let A = (oi * f[d + 0] + 8192) >> 14;
          ((u[0 + p] = A),
            (u[8 + p] = A),
            (u[16 + p] = A),
            (u[24 + p] = A),
            (u[32 + p] = A),
            (u[40 + p] = A),
            (u[48 + p] = A),
            (u[56 + p] = A));
          continue;
        }
        let _ = (oi * u[0 + p] + 2048) >> 12,
          m = (oi * u[32 + p] + 2048) >> 12,
          g = u[16 + p],
          w = u[48 + p],
          y = (Xr * (u[8 + p] - u[56 + p]) + 2048) >> 12,
          b = (Xr * (u[8 + p] + u[56 + p]) + 2048) >> 12,
          I = u[24 + p],
          M = u[40 + p],
          x = (_ - m + 1) >> 1;
        ((_ = (_ + m + 1) >> 1),
          (m = x),
          (x = (g * Zr + w * Hr + 2048) >> 12),
          (g = (g * Hr - w * Zr + 2048) >> 12),
          (w = x),
          (x = (y - M + 1) >> 1),
          (y = (y + M + 1) >> 1),
          (M = x),
          (x = (b + I + 1) >> 1),
          (I = (b - I + 1) >> 1),
          (b = x),
          (x = (_ - w + 1) >> 1),
          (_ = (_ + w + 1) >> 1),
          (w = x),
          (x = (m - g + 1) >> 1),
          (m = (m + g + 1) >> 1),
          (g = x),
          (x = (y * $r + b * Gr + 2048) >> 12),
          (y = (y * Gr - b * $r + 2048) >> 12),
          (b = x),
          (x = (I * Vr + M * jr + 2048) >> 12),
          (I = (I * jr - M * Vr + 2048) >> 12),
          (M = x),
          (u[0 + p] = _ + b),
          (u[56 + p] = _ - b),
          (u[8 + p] = m + M),
          (u[48 + p] = m - M),
          (u[16 + p] = g + I),
          (u[40 + p] = g - I),
          (u[24 + p] = w + y),
          (u[32 + p] = w - y));
      }
      for (let d = 0; d < 64; ++d) {
        let p = 128 + ((u[d] + 8) >> 4);
        l[d] = p < 0 ? 0 : p > 255 ? 255 : p;
      }
    }
    ai(r * i * 8);
    for (let c = 0; c < i; c++) {
      let l = c << 3;
      for (let f = 0; f < 8; f++) n.push(new Uint8Array(r));
      for (let f = 0; f < t; f++) {
        s(e.blocks[c][f], a, o);
        let h = 0,
          u = f << 3;
        for (let d = 0; d < 8; d++) {
          let p = n[l + d];
          for (let _ = 0; _ < 8; _++) p[u + _] = a[h++];
        }
      }
    }
    return n;
  }
  function Kt(e) {
    return e < 0 ? 0 : e > 255 ? 255 : e;
  }
  function $g(e) {
    let n = {
        width: 0,
        height: 0,
        adobe: void 0,
        components: [],
        exifBuffer: void 0,
        jfif: void 0,
      },
      t = Ng * 1e3 * 1e3,
      i = 0;
    function r() {
      let g = (e[i] << 8) | e[i + 1];
      return ((i += 2), g);
    }
    function o() {
      let g = r(),
        w = e.subarray(i, i + g - 2);
      return ((i += w.length), w);
    }
    function a(g) {
      let w = 0,
        y = 0;
      for (let M in g.components)
        if (g.components.hasOwnProperty(M)) {
          let x = g.components[M];
          (w < x.h && (w = x.h), y < x.v && (y = x.v));
        }
      let b = Math.ceil(g.samplesPerLine / 8 / w),
        I = Math.ceil(g.scanLines / 8 / y);
      for (let M in g.components)
        if (g.components.hasOwnProperty(M)) {
          let x = g.components[M],
            A = Math.ceil((Math.ceil(g.samplesPerLine / 8) * x.h) / w),
            E = Math.ceil((Math.ceil(g.scanLines / 8) * x.v) / y),
            D = b * x.h,
            C = I * x.v,
            N = C * D,
            z = [];
          ai(N * 256);
          for (let H = 0; H < C; H++) {
            let T = [];
            for (let $ = 0; $ < D; $++) T.push(new Int32Array(64));
            z.push(T);
          }
          ((x.blocksPerLine = A), (x.blocksPerColumn = E), (x.blocks = z));
        }
      ((g.maxH = w), (g.maxV = y), (g.mcusPerLine = b), (g.mcusPerColumn = I));
    }
    let s = null,
      c = null,
      l,
      f = 0,
      h = [],
      u = [],
      d = [],
      p = [],
      _ = r(),
      m = -1;
    if (_ != 65496) throw new Error('SOI not found');
    for (_ = r(); _ != 65497;) {
      switch (_) {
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
          let g = o();
          (_ === 65504 &&
            g[0] === 74 &&
            g[1] === 70 &&
            g[2] === 73 &&
            g[3] === 70 &&
            g[4] === 0 &&
            (s = {
              version: { major: g[5], minor: g[6] },
              densityUnits: g[7],
              xDensity: (g[8] << 8) | g[9],
              yDensity: (g[10] << 8) | g[11],
              thumbWidth: g[12],
              thumbHeight: g[13],
              thumbData: g.subarray(14, 14 + 3 * g[12] * g[13]),
            }),
            _ === 65505 &&
              g[0] === 69 &&
              g[1] === 120 &&
              g[2] === 105 &&
              g[3] === 102 &&
              g[4] === 0 &&
              (n.exifBuffer = g.subarray(5, g.length)),
            _ === 65518 &&
              g[0] === 65 &&
              g[1] === 100 &&
              g[2] === 111 &&
              g[3] === 98 &&
              g[4] === 101 &&
              g[5] === 0 &&
              (c = {
                version: g[6],
                flags0: (g[7] << 8) | g[8],
                flags1: (g[9] << 8) | g[10],
                transformCode: g[11],
              }));
          break;
        }
        case 65499: {
          let w = r() + i - 2;
          for (; i < w;) {
            let y = e[i++];
            ai(256);
            let b = new Int32Array(64);
            if (y >> 4 === 0)
              for (let I = 0; I < 64; I++) {
                let M = Xi[I];
                b[M] = e[i++];
              }
            else if (y >> 4 === 1)
              for (let I = 0; I < 64; I++) {
                let M = Xi[I];
                b[M] = r();
              }
            else throw new Error('DQT: invalid table spec');
            h[y & 15] = b;
          }
          break;
        }
        case 65472:
        case 65473:
        case 65474: {
          (r(),
            (l = {
              extended: _ === 65473,
              progressive: _ === 65474,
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
          let g = l.scanLines * l.samplesPerLine;
          if (g > t) {
            let y = Math.ceil((g - t) / 1e6);
            throw new Error(`maxResolutionInMP limit exceeded by ${y}MP`);
          }
          let w = e[i++];
          for (let y = 0; y < w; y++) {
            let b = e[i],
              I = e[i + 1] >> 4,
              M = e[i + 1] & 15,
              x = e[i + 2];
            (l.componentsOrder.push(b),
              (l.components[b] = {
                h: I,
                v: M,
                quantizationIdx: x,
                blocksPerColumn: 0,
                blocksPerLine: 0,
                blocks: [],
                pred: 0,
              }),
              (i += 3));
          }
          (a(l), u.push(l));
          break;
        }
        case 65476: {
          let g = r();
          for (let w = 2; w < g;) {
            let y = e[i++],
              b = new Uint8Array(16),
              I = 0;
            for (let E = 0; E < 16; E++, i++) I += b[E] = e[i];
            ai(16 + I);
            let M = new Uint8Array(I);
            for (let E = 0; E < I; E++, i++) M[E] = e[i];
            w += 17 + I;
            let x = y & 15,
              A = y >> 4 === 0 ? p : d;
            A[x] = jg(b, M);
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
          r();
          let g = e[i++],
            w = [];
          for (let x = 0; x < g; x++) {
            let A = l.components[e[i++]],
              E = e[i++];
            ((A.huffmanTableDC = p[E >> 4]), (A.huffmanTableAC = d[E & 15]), w.push(A));
          }
          let y = e[i++],
            b = e[i++],
            I = e[i++],
            M = Vg(e, i, l, w, f, y, b, I >> 4, I & 15);
          i += M;
          break;
        }
        case 65535:
          e[i] !== 255 && i--;
          break;
        default: {
          if (e[i - 3] == 255 && e[i - 2] >= 192 && e[i - 2] <= 254) {
            i -= 3;
            break;
          } else if (_ === 224 || _ == 225) {
            if (m !== -1)
              throw new Error(
                `first unknown JPEG marker at offset ${m.toString(16)}, second unknown JPEG marker ${_.toString(16)} at offset ${(i - 1).toString(16)}`
              );
            m = i - 1;
            let g = r();
            if (e[i + g - 2] === 255) {
              i += g - 2;
              break;
            }
          }
          throw new Error('unknown JPEG marker ' + _.toString(16));
        }
      }
      _ = r();
    }
    if (u.length != 1) throw new Error('only single frame JPEGs supported');
    for (let g = 0; g < u.length; g++) {
      let w = u[g].components;
      for (let y in w)
        ((w[y].quantizationTable = h[w[y].quantizationIdx]), delete w[y].quantizationIdx);
    }
    ((n.width = l.samplesPerLine),
      (n.height = l.scanLines),
      (n.jfif = s),
      (n.adobe = c),
      (n.components = []));
    for (let g = 0; g < l.componentsOrder.length; g++) {
      let w = l.components[l.componentsOrder[g]];
      n.components.push({ lines: Gg(w), scaleX: w.h / l.maxH, scaleY: w.v / l.maxV });
    }
    return n;
  }
  function Hg(e) {
    let n = 0,
      t = !1,
      i = e.width,
      r = e.height,
      o = i * r * e.components.length;
    ai(o);
    let a = new Uint8Array(o);
    switch (e.components.length) {
      case 1: {
        let s = e.components[0];
        for (let c = 0; c < r; c++) {
          let l = s.lines[0 | (c * s.scaleY)];
          for (let f = 0; f < i; f++) {
            let h = l[0 | (f * s.scaleX)];
            a[n++] = h;
          }
        }
        break;
      }
      case 2: {
        let s = e.components[0],
          c = e.components[1];
        for (let l = 0; l < r; l++) {
          let f = s.lines[0 | (l * s.scaleY)],
            h = c.lines[0 | (l * c.scaleY)];
          for (let u = 0; u < i; u++) {
            let d = f[0 | (u * s.scaleX)];
            a[n++] = d;
            let p = h[0 | (u * c.scaleX)];
            a[n++] = p;
          }
        }
        break;
      }
      case 3: {
        ((t = !0), e.adobe && e.adobe.transformCode && (t = !0));
        let s = e.components[0],
          c = e.components[1],
          l = e.components[2];
        for (let f = 0; f < r; f++) {
          let h = s.lines[0 | (f * s.scaleY)],
            u = c.lines[0 | (f * c.scaleY)],
            d = l.lines[0 | (f * l.scaleY)];
          for (let p = 0; p < i; p++) {
            let _, m, g, w, y, b;
            (t
              ? ((_ = h[0 | (p * s.scaleX)]),
                (m = u[0 | (p * c.scaleX)]),
                (g = d[0 | (p * l.scaleX)]),
                (w = Kt(_ + 1.402 * (g - 128))),
                (y = Kt(_ - 0.3441363 * (m - 128) - 0.71413636 * (g - 128))),
                (b = Kt(_ + 1.772 * (m - 128))))
              : ((w = h[0 | (p * s.scaleX)]),
                (y = u[0 | (p * c.scaleX)]),
                (b = d[0 | (p * l.scaleX)])),
              (a[n++] = w),
              (a[n++] = y),
              (a[n++] = b));
          }
        }
        break;
      }
      case 4: {
        if (!e.adobe) throw new Error('Unsupported color mode (4 components)');
        ((t = !1), e.adobe && e.adobe.transformCode && (t = !0));
        let s = e.components[0],
          c = e.components[1],
          l = e.components[2],
          f = e.components[3];
        for (let h = 0; h < r; h++) {
          let u = s.lines[0 | (h * s.scaleY)],
            d = c.lines[0 | (h * c.scaleY)],
            p = l.lines[0 | (h * l.scaleY)],
            _ = f.lines[0 | (h * f.scaleY)];
          for (let m = 0; m < i; m++) {
            let g, w, y, b, I, M, x;
            (t
              ? ((g = u[0 | (m * s.scaleX)]),
                (w = d[0 | (m * c.scaleX)]),
                (y = p[0 | (m * l.scaleX)]),
                (b = _[0 | (m * f.scaleX)]),
                (I = 255 - Kt(g + 1.402 * (y - 128))),
                (M = 255 - Kt(g - 0.3441363 * (w - 128) - 0.71413636 * (y - 128))),
                (x = 255 - Kt(g + 1.772 * (w - 128))))
              : ((I = u[0 | (m * s.scaleX)]),
                (M = d[0 | (m * c.scaleX)]),
                (x = p[0 | (m * l.scaleX)]),
                (b = _[0 | (m * f.scaleX)])),
              (a[n++] = 255 - I),
              (a[n++] = 255 - M),
              (a[n++] = 255 - x),
              (a[n++] = 255 - b));
          }
        }
        break;
      }
      default:
        throw new Error('Unsupported color mode');
    }
    return a;
  }
  function Zg(e, n) {
    if (((Ta = 0), e.length === 0)) throw new Error('Empty jpeg buffer');
    let t = $g(e);
    ai(t.width * t.height * 4);
    let i = Hg(t),
      r = n(t.width, t.height),
      o = r.width,
      a = r.height,
      s = r.data,
      c = 0,
      l = 0;
    switch (t.components.length) {
      case 1:
        for (let f = 0; f < a; f++)
          for (let h = 0; h < o; h++) {
            let u = i[c++];
            ((s[l++] = u), (s[l++] = u), (s[l++] = u), (s[l++] = 255));
          }
        break;
      case 2:
        for (let f = 0; f < a; f++)
          for (let h = 0; h < o; h++) {
            let u = i[c++],
              d = i[c++];
            ((s[l++] = u), (s[l++] = u), (s[l++] = u), (s[l++] = d));
          }
        break;
      case 3:
        for (let f = 0; f < a; f++)
          for (let h = 0; h < o; h++) {
            let u = i[c++],
              d = i[c++],
              p = i[c++];
            ((s[l++] = u), (s[l++] = d), (s[l++] = p), (s[l++] = 255));
          }
        break;
      case 4:
        for (let f = 0; f < a; f++)
          for (let h = 0; h < o; h++) {
            let u = i[c++],
              d = i[c++],
              p = i[c++],
              _ = i[c++],
              m = 255 - Kt(u * (1 - _ / 255) + _),
              g = 255 - Kt(d * (1 - _ / 255) + _),
              w = 255 - Kt(p * (1 - _ / 255) + _);
            ((s[l++] = m), (s[l++] = g), (s[l++] = w), (s[l++] = 255));
          }
        break;
      default:
        throw new Error('Unsupported color mode');
    }
    return r;
  }
});
var un = he(Q => {
  'use strict';
  Object.defineProperty(Q, '__esModule', { value: !0 });
  Q.createImageData =
    Q.createCanvas =
    Q.MaskParams =
    Q.LayerMaskFlags =
    Q.ColorSpace =
    Q.largeAdditionalInfoKeys =
    Q.layerColors =
    Q.toBlendMode =
    Q.fromBlendMode =
    Q.RAW_IMAGE_DATA =
    Q.MOCK_HANDLERS =
      void 0;
  Q.revMap = of;
  Q.createEnum = Wg;
  Q.offsetForChannel = Yg;
  Q.clamp = qg;
  Q.hasAlpha = Jg;
  Q.resetImageData = Qg;
  Q.imageDataToCanvas = em;
  Q.decodeBitmap = tm;
  Q.writeDataRaw = nm;
  Q.writeDataRLE = im;
  Q.writeDataZipWithoutPrediction = rm;
  Q.createCanvasFromData = om;
  Q.initializeCanvas = lm;
  var Xg = Ua(),
    Kg = ef();
  Q.MOCK_HANDLERS = !1;
  Q.RAW_IMAGE_DATA = !1;
  Q.fromBlendMode = {};
  Q.toBlendMode = {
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
  Object.keys(Q.toBlendMode).forEach(e => (Q.fromBlendMode[Q.toBlendMode[e]] = e));
  Q.layerColors = ['none', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray'];
  Q.largeAdditionalInfoKeys = [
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
  ];
  function of(e) {
    let n = {};
    return (Object.keys(e).forEach(t => (n[e[t]] = t)), n);
  }
  function Wg(e, n, t) {
    let i = of(t);
    return {
      decode: a => {
        let s = a.split('.')[1];
        if (s && !i[s]) {
          if (Object.prototype.hasOwnProperty.call(t, s)) return s;
          let c = s.replace(/([A-Z])/g, ' $1').toLowerCase();
          if (Object.prototype.hasOwnProperty.call(t, c)) return c;
          throw new Error(`Unrecognized value for enum: '${a}'`);
        }
        return i[s] || n;
      },
      encode: a => {
        if (a && !t[a]) throw new Error(`Invalid value for enum: '${a}'`);
        return `${e}.${a ? t[a] : t[n]}`;
      },
    };
  }
  var tf;
  (function (e) {
    ((e[(e.RGB = 0)] = 'RGB'),
      (e[(e.HSB = 1)] = 'HSB'),
      (e[(e.CMYK = 2)] = 'CMYK'),
      (e[(e.Lab = 7)] = 'Lab'),
      (e[(e.Grayscale = 8)] = 'Grayscale'));
  })(tf || (Q.ColorSpace = tf = {}));
  var nf;
  (function (e) {
    ((e[(e.PositionRelativeToLayer = 1)] = 'PositionRelativeToLayer'),
      (e[(e.LayerMaskDisabled = 2)] = 'LayerMaskDisabled'),
      (e[(e.InvertLayerMaskWhenBlending = 4)] = 'InvertLayerMaskWhenBlending'),
      (e[(e.LayerMaskFromRenderingOtherData = 8)] = 'LayerMaskFromRenderingOtherData'),
      (e[(e.MaskHasParametersAppliedToIt = 16)] = 'MaskHasParametersAppliedToIt'));
  })(nf || (Q.LayerMaskFlags = nf = {}));
  var rf;
  (function (e) {
    ((e[(e.UserMaskDensity = 1)] = 'UserMaskDensity'),
      (e[(e.UserMaskFeather = 2)] = 'UserMaskFeather'),
      (e[(e.VectorMaskDensity = 4)] = 'VectorMaskDensity'),
      (e[(e.VectorMaskFeather = 8)] = 'VectorMaskFeather'));
  })(rf || (Q.MaskParams = rf = {}));
  function Yg(e, n) {
    switch (e) {
      case 0:
        return 0;
      case 1:
        return 1;
      case 2:
        return 2;
      case 3:
        return n ? 3 : e + 1;
      case -1:
        return n ? 4 : 3;
      default:
        return e + 1;
    }
  }
  function qg(e, n, t) {
    return e < n ? n : e > t ? t : e;
  }
  function Jg(e) {
    let n = e.width * e.height * 4;
    for (let t = 3; t < n; t += 4) if (e.data[t] !== 255) return !0;
    return !1;
  }
  function Qg({ data: e }) {
    let n = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255;
    for (let t = 0, i = e.length | 0; t < i; t = (t + 4) | 0)
      ((e[t + 0] = 0), (e[t + 1] = 0), (e[t + 2] = 0), (e[t + 3] = n));
  }
  function em(e) {
    let n = (0, Q.createCanvas)(e.width, e.height),
      t;
    if (e.data instanceof Uint8ClampedArray) t = e;
    else {
      t = (0, Q.createImageData)(e.width, e.height);
      let i = e.data,
        r = t.data;
      if (i instanceof Float32Array)
        for (let o = 0, a = i.length; o < a; o += 4)
          ((r[o + 0] = Math.round(Math.pow(i[o + 0], 1 / 2.2) * 255)),
            (r[o + 1] = Math.round(Math.pow(i[o + 1], 1 / 2.2) * 255)),
            (r[o + 2] = Math.round(Math.pow(i[o + 2], 1 / 2.2) * 255)),
            (r[o + 3] = Math.round(i[o + 3] * 255)));
      else {
        let o = i instanceof Uint16Array ? 8 : 0;
        for (let a = 0, s = i.length; a < s; a++) r[a] = i[a] >>> o;
      }
    }
    return (n.getContext('2d').putImageData(t, 0, 0), n);
  }
  function tm(e, n, t, i) {
    if (!(e instanceof Uint8Array || e instanceof Uint8ClampedArray))
      throw new Error('Invalid bit depth');
    for (let r = 0, o = 0, a = 0; r < i; r++)
      for (let s = 0; s < t;) {
        let c = e[a++];
        for (let l = 0; l < 8 && s < t; l++, s++, o += 4) {
          let f = c & 128 ? 0 : 255;
          ((c = c << 1), (n[o + 0] = f), (n[o + 1] = f), (n[o + 2] = f), (n[o + 3] = 255));
        }
      }
  }
  function nm(e, n, t, i) {
    if (!t || !i) return;
    let r = new Uint8Array(t * i);
    for (let o = 0; o < r.length; o++) r[o] = e.data[o * 4 + n];
    return r;
  }
  function im(e, { data: n, width: t, height: i }, r, o) {
    if (!t || !i) return;
    let a = (4 * t) | 0,
      s = 0,
      c = (r.length * (o ? 4 : 2) * i) | 0;
    for (let l of r)
      for (let f = 0, h = l | 0; f < i; f++) {
        let u = (f * a) | 0,
          d = (u + a) | 0,
          p = (d + l - 4) | 0,
          _ = (p - 4) | 0,
          m = c;
        for (h = (u + l) | 0; h < d; h = (h + 4) | 0)
          if (h < _) {
            let w = n[h];
            h = (h + 4) | 0;
            let y = n[h];
            h = (h + 4) | 0;
            let b = n[h];
            if (w === y && w === b) {
              let I = 3;
              for (; I < 128 && h < p && n[(h + 4) | 0] === w;)
                ((I = (I + 1) | 0), (h = (h + 4) | 0));
              ((e[c++] = 1 - I), (e[c++] = w));
            } else {
              let I = c,
                M = !0,
                x = 1;
              for (e[c++] = 0, e[c++] = w; h < p && x < 128;)
                if (((h = (h + 4) | 0), (w = y), (y = b), (b = n[h]), w === y && w === b)) {
                  ((h = (h - 12) | 0), (M = !1));
                  break;
                } else (x++, (e[c++] = w));
              (M &&
                (x < 127
                  ? ((e[c++] = y), (e[c++] = b), (x += 2))
                  : x < 128
                    ? ((e[c++] = y), x++, (h = (h - 4) | 0))
                    : (h = (h - 8) | 0)),
                (e[I] = x - 1));
            }
          } else
            h === p
              ? ((e[c++] = 0), (e[c++] = n[h]))
              : ((e[c++] = 1), (e[c++] = n[h]), (h = (h + 4) | 0), (e[c++] = n[h]));
        let g = c - m;
        (o && ((e[s++] = (g >> 24) & 255), (e[s++] = (g >> 16) & 255)),
          (e[s++] = (g >> 8) & 255),
          (e[s++] = g & 255));
      }
    return e.slice(0, c);
  }
  function rm({ data: e, width: n, height: t }, i) {
    let r = n * t,
      o = new Uint8Array(r),
      a = [],
      s = 0;
    for (let c of i) {
      for (let f = 0, h = c; f < r; f++, h += 4) o[f] = e[h];
      let l = (0, Xg.deflate)(o);
      (a.push(l), (s += l.byteLength));
    }
    if (a.length > 0) {
      let c = new Uint8Array(s),
        l = 0;
      for (let f of a) (c.set(f, l), (l += f.byteLength));
      return c;
    } else return a[0];
  }
  function om(e) {
    let n = (0, Q.createCanvas)(100, 100);
    try {
      let t = n.getContext('2d'),
        i = (0, Kg.decodeJpeg)(e, (r, o) => t.createImageData(r, o));
      ((n.width = i.width), (n.height = i.height), t.putImageData(i, 0, 0));
    } catch (t) {
      console.error('JPEG decompression error', t.message);
    }
    return n;
  }
  var am = () => {
    throw new Error(
      'Canvas not initialized, use initializeCanvas method to set up createCanvas method'
    );
  };
  Q.createCanvas = am;
  var Ba,
    sm = (e, n) => (
      Ba || (Ba = (0, Q.createCanvas)(1, 1)),
      Ba.getContext('2d').createImageData(e, n)
    );
  Q.createImageData = sm;
  typeof document < 'u' &&
    (Q.createCanvas = (e, n) => {
      let t = document.createElement('canvas');
      return ((t.width = e), (t.height = n), t);
    });
  function lm(e, n) {
    ((Q.createCanvas = e), (Q.createImageData = n || Q.createImageData));
  }
});
var Wr = he(Kr => {
  'use strict';
  Kr.byteLength = fm;
  Kr.toByteArray = dm;
  Kr.fromByteArray = gm;
  var Ot = [],
    ut = [],
    cm = typeof Uint8Array < 'u' ? Uint8Array : Array,
    za = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (Cn = 0, af = za.length; Cn < af; ++Cn) ((Ot[Cn] = za[Cn]), (ut[za.charCodeAt(Cn)] = Cn));
  var Cn, af;
  ut[45] = 62;
  ut[95] = 63;
  function sf(e) {
    var n = e.length;
    if (n % 4 > 0) throw new Error('Invalid string. Length must be a multiple of 4');
    var t = e.indexOf('=');
    t === -1 && (t = n);
    var i = t === n ? 0 : 4 - (t % 4);
    return [t, i];
  }
  function fm(e) {
    var n = sf(e),
      t = n[0],
      i = n[1];
    return ((t + i) * 3) / 4 - i;
  }
  function um(e, n, t) {
    return ((n + t) * 3) / 4 - t;
  }
  function dm(e) {
    var n,
      t = sf(e),
      i = t[0],
      r = t[1],
      o = new cm(um(e, i, r)),
      a = 0,
      s = r > 0 ? i - 4 : i,
      c;
    for (c = 0; c < s; c += 4)
      ((n =
        (ut[e.charCodeAt(c)] << 18) |
        (ut[e.charCodeAt(c + 1)] << 12) |
        (ut[e.charCodeAt(c + 2)] << 6) |
        ut[e.charCodeAt(c + 3)]),
        (o[a++] = (n >> 16) & 255),
        (o[a++] = (n >> 8) & 255),
        (o[a++] = n & 255));
    return (
      r === 2 &&
        ((n = (ut[e.charCodeAt(c)] << 2) | (ut[e.charCodeAt(c + 1)] >> 4)), (o[a++] = n & 255)),
      r === 1 &&
        ((n =
          (ut[e.charCodeAt(c)] << 10) |
          (ut[e.charCodeAt(c + 1)] << 4) |
          (ut[e.charCodeAt(c + 2)] >> 2)),
        (o[a++] = (n >> 8) & 255),
        (o[a++] = n & 255)),
      o
    );
  }
  function hm(e) {
    return Ot[(e >> 18) & 63] + Ot[(e >> 12) & 63] + Ot[(e >> 6) & 63] + Ot[e & 63];
  }
  function pm(e, n, t) {
    for (var i, r = [], o = n; o < t; o += 3)
      ((i = ((e[o] << 16) & 16711680) + ((e[o + 1] << 8) & 65280) + (e[o + 2] & 255)),
        r.push(hm(i)));
    return r.join('');
  }
  function gm(e) {
    for (var n, t = e.length, i = t % 3, r = [], o = 16383, a = 0, s = t - i; a < s; a += o)
      r.push(pm(e, a, a + o > s ? s : a + o));
    return (
      i === 1
        ? ((n = e[t - 1]), r.push(Ot[n >> 2] + Ot[(n << 4) & 63] + '=='))
        : i === 2 &&
          ((n = (e[t - 2] << 8) + e[t - 1]),
          r.push(Ot[n >> 10] + Ot[(n >> 4) & 63] + Ot[(n << 2) & 63] + '=')),
      r.join('')
    );
  }
});
var df = he(si => {
  'use strict';
  Object.defineProperty(si, '__esModule', { value: !0 });
  si.stringLengthInBytes = ff;
  si.encodeStringTo = uf;
  si.encodeString = bm;
  si.decodeString = ym;
  function lf(e) {
    return (e & 4294967168) === 0 ? 1 : (e & 4294965248) === 0 ? 2 : (e & 4294901760) === 0 ? 3 : 4;
  }
  function cf(e, n) {
    let t = e.charCodeAt(n);
    if (t >= 55296 && t <= 56319 && n + 1 < e.length) {
      let i = e.charCodeAt(n + 1);
      if (i >= 56320 && i <= 57343)
        return { code: ((t & 1023) << 10) + (i & 1023) + 65536, size: 2 };
    }
    return t >= 55296 && t <= 57343 ? { code: 65533, size: 1 } : { code: t, size: 1 };
  }
  function ff(e) {
    let n = 0;
    for (let t = 0; t < e.length;) {
      let { code: i, size: r } = cf(e, t);
      ((n += lf(i)), (t += r));
    }
    return n;
  }
  function mm(e, n, t) {
    let i = lf(t);
    switch (i) {
      case 1:
        e[n] = t;
        break;
      case 2:
        ((e[n] = ((t >> 6) & 31) | 192), (e[n + 1] = (t & 63) | 128));
        break;
      case 3:
        ((e[n] = ((t >> 12) & 15) | 224),
          (e[n + 1] = ((t >> 6) & 63) | 128),
          (e[n + 2] = (t & 63) | 128));
        break;
      default:
        ((e[n] = ((t >> 18) & 7) | 240),
          (e[n + 1] = ((t >> 12) & 63) | 128),
          (e[n + 2] = ((t >> 6) & 63) | 128),
          (e[n + 3] = (t & 63) | 128));
        break;
    }
    return i;
  }
  function uf(e, n, t) {
    for (let i = 0; i < t.length;) {
      let { code: r, size: o } = cf(t, i);
      ((n += mm(e, n, r)), (i += o));
    }
    return n;
  }
  function bm(e) {
    if (e.length > 1e3 && typeof TextEncoder < 'u') return new TextEncoder().encode(e);
    let n = new Uint8Array(ff(e));
    return (uf(n, 0, e), n);
  }
  function ym(e) {
    if (e.byteLength > 1e3 && typeof TextDecoder < 'u') return new TextDecoder().decode(e);
    let n = [];
    function t(c) {
      (c > 65535 &&
        ((c -= 65536),
        n.push(String.fromCharCode(((c >>> 10) & 1023) | 55296)),
        (c = 56320 | (c & 1023))),
        n.push(String.fromCharCode(c)));
    }
    let i = 0,
      r = 0,
      o = 0,
      a = 128,
      s = 191;
    for (let c = 0; c < e.length; c++) {
      let l = e[c];
      if (o === 0) {
        l <= 127
          ? t(l)
          : l >= 194 && l <= 223
            ? ((o = 1), (i = l & 31))
            : l >= 224 && l <= 239
              ? (l === 224 && (a = 160), l === 237 && (s = 159), (o = 2), (i = l & 15))
              : l >= 240 && l <= 244
                ? (l === 240 && (a = 144), l === 244 && (s = 143), (o = 3), (i = l & 7))
                : t(65533);
        continue;
      }
      if (l < a || l > s) {
        ((i = 0), (o = 0), (r = 0), (a = 128), (s = 191), t(65533), c--);
        continue;
      }
      ((a = 128),
        (s = 191),
        (i = (i << 6) | (l & 63)),
        r++,
        r === o && (t(i), (i = 0), (o = 0), (r = 0)));
    }
    return (o !== 0 && t(65533), n.join(''));
  }
});
var eo = he(F => {
  'use strict';
  var wm =
    (F && F.__rest) ||
    function (e, n) {
      var t = {};
      for (var i in e)
        Object.prototype.hasOwnProperty.call(e, i) && n.indexOf(i) < 0 && (t[i] = e[i]);
      if (e != null && typeof Object.getOwnPropertySymbols == 'function')
        for (var r = 0, i = Object.getOwnPropertySymbols(e); r < i.length; r++)
          n.indexOf(i[r]) < 0 &&
            Object.prototype.propertyIsEnumerable.call(e, i[r]) &&
            (t[i[r]] = e[i[r]]);
      return t;
    };
  Object.defineProperty(F, '__esModule', { value: !0 });
  F.IntC =
    F.IntE =
    F.Drct =
    F.WndM =
    F.CntE =
    F.FlCl =
    F.ExtR =
    F.ExtT =
    F.DfsM =
    F.blurType =
    F.Lns =
    F.MztT =
    F.Chnl =
    F.Dstr =
    F.ZZTy =
    F.Wvtp =
    F.SphM =
    F.RplS =
    F.Cnvr =
    F.UndA =
    F.DspM =
    F.SmBQ =
    F.SmBM =
    F.BlrQ =
    F.BlrM =
    F.strokeStyleLineAlignment =
    F.strokeStyleLineJoinType =
    F.strokeStyleLineCapType =
    F.ESliceBGColorType =
    F.ESliceOrigin =
    F.ESliceVertAlign =
    F.ESliceHorzAlign =
    F.ESliceType =
    F.FrFl =
    F.FStl =
    F.ClrS =
    F.gradientInterpolationMethodType =
    F.stdTrackID =
    F.animInterpStyleEnum =
    F.GrdT =
    F.IGSr =
    F.BETE =
    F.BESs =
    F.bvlT =
    F.BESl =
    F.BlnM =
    F.warpStyle =
    F.Annt =
    F.Ornt =
    F.textGridding =
      void 0;
  F.presetKindType = F.prjM = F.FlMd = void 0;
  F.setLogErrors = vm;
  F.readAsciiStringOrClassId = Lt;
  F.readDescriptorStructure = Va;
  F.writeDescriptorStructure = Ga;
  F.readVersionAndDescriptor = Dm;
  F.writeVersionAndDescriptor = Em;
  F.horzVrtcToXY = qr;
  F.xyToHorzVrtc = Jr;
  F.descBoundsToBounds = Fm;
  F.boundsToDescBounds = Mm;
  F.serializeEffects = kf;
  F.parseEffects = Af;
  F.parseTrackList = Cm;
  F.serializeTrackList = Om;
  F.parseVectorContent = Lm;
  F.serializeVectorContent = Pm;
  F.parseColor = Ln;
  F.serializeColor = Pn;
  F.parseAngle = Yi;
  F.parsePercent = Oe;
  F.parsePercentOrAngle = Of;
  F.parseUnits = vt;
  F.parseUnitsOrNumber = Um;
  F.parseUnitsToNumber = Tm;
  F.unitsAngle = li;
  F.unitsPercent = Ue;
  F.unitsPercentF = ja;
  F.unitsValue = Pt;
  F.frac = Rm;
  var Y = un(),
    ae = dn(),
    ce = ci();
  function _m(e) {
    let n = {};
    return (Object.keys(e).forEach(t => (n[e[t]] = t)), n);
  }
  var Ki = {
      '#Ang': 'Angle',
      '#Rsl': 'Density',
      '#Rlt': 'Distance',
      '#Nne': 'None',
      '#Prc': 'Percent',
      '#Pxl': 'Pixels',
      '#Mlm': 'Millimeters',
      '#Pnt': 'Points',
      RrPi: 'Picas',
      RrIn: 'Inches',
      RrCm: 'Centimeters',
    },
    Yr = _m(Ki),
    Wi = !1;
  function vm(e) {
    Wi = e;
  }
  function U(e, n) {
    return { name: e, classID: n };
  }
  var le = U('', 'null'),
    Na = !1,
    wf = {
      strokeStyleContent: U('', 'solidColorLayer'),
      printProofSetup: U(Na ? '\u6821\u6837\u8BBE\u7F6E' : 'Proof Setup', 'proofSetup'),
      Grad: U(Na ? '\u6E10\u53D8' : 'Gradient', 'Grdn'),
      Trnf: U(Na ? '\u53D8\u6362' : 'Transform', 'Trnf'),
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
      frameStep: le,
      duration: le,
      workInTime: le,
      workOutTime: le,
      audioClipGroupList: le,
      bounds: U('', 'Rctn'),
      customEnvelopeWarp: U('', 'customEnvelopeWarp'),
      warp: U('', 'warp'),
      'Sz  ': U('', 'Pnt '),
      origin: U('', 'Pnt '),
      autoExpandOffset: U('', 'Pnt '),
      keyOriginShapeBBox: U('', 'unitRect'),
      Vrsn: le,
      psVersion: le,
      docDefaultNewArtboardBackgroundColor: U('', 'RGBC'),
      artboardRect: U('', 'classFloatRect'),
      keyOriginRRectRadii: U('', 'radii'),
      keyOriginBoxCorners: le,
      rectangleCornerA: U('', 'Pnt '),
      rectangleCornerB: U('', 'Pnt '),
      rectangleCornerC: U('', 'Pnt '),
      rectangleCornerD: U('', 'Pnt '),
      compInfo: le,
      quiltWarp: U('', 'quiltWarp'),
      generatorSettings: le,
      crema: le,
      FrIn: le,
      blendOptions: le,
      FXRf: le,
      Lefx: le,
      time: le,
      animKey: le,
      timeScope: le,
      inTime: le,
      outTime: le,
      sheetStyle: le,
      translation: le,
      Skew: le,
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
      origFXRefPoint: le,
      FXRefPoint: le,
      ClMg: U('', 'ClMg'),
    },
    _f = {
      'Crv ': U('', 'CrPt'),
      Clrs: U('', 'Clrt'),
      Trns: U('', 'TrnS'),
      keyDescriptorList: le,
      solidFillMulti: U('', 'SoFi'),
      gradientFillMulti: U('', 'GrFl'),
      dropShadowMulti: U('', 'DrSh'),
      innerShadowMulti: U('', 'IrSh'),
      frameFXMulti: U('', 'FrFX'),
      FrIn: le,
      FSts: le,
      LaSt: le,
      sheetTimelineOptions: le,
      trackList: U('', 'animationTrack'),
      globalTrackList: U('', 'animationTrack'),
      keyList: le,
      audioClipGroupList: le,
      audioClipList: le,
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
      layerSettings: le,
      list: le,
      Adjs: U('', 'CrvA'),
    },
    hf = {
      TEXT: [
        'Txt ',
        'printerName',
        'Nm  ',
        'Idnt',
        'blackAndWhitePresetFileName',
        'LUT3DFileName',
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
      ],
      tdta: [
        'EngineData',
        'LUT3DFileData',
        'indexArray',
        'originalVertexArray',
        'deformedVertexArray',
        'LqMe',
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
      ],
      doub: [
        'warpValue',
        'warpPerspective',
        'warpPerspectiveOther',
        'Intr',
        'Wdth',
        'Hght',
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
      ],
      VlLs: [
        'Crv ',
        'Clrs',
        'Mnm ',
        'Mxm ',
        'Trns',
        'pathList',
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
      ],
      ObAr: ['meshPoints', 'quiltSliceX', 'quiltSliceY'],
      'obj ': ['null', 'Chnl'],
      'Pth ': ['DspF'],
    },
    xm = [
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
    vf = {
      'Mnm ': 'long',
      'Mxm ': 'long',
      FrLs: 'long',
      strokeStyleLineDashSet: 'UntF',
      Trnf: 'doub',
      nonAffineTransform: 'doub',
      keyDescriptorList: 'Objc',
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
      Chnl: 'enum',
    },
    Qr = {};
  for (let e of Object.keys(hf)) for (let n of hf[e]) Qr[n] = e;
  for (let e of Object.keys(wf)) Qr[e] || (Qr[e] = 'Objc');
  for (let e of Object.keys(_f)) vf[e] = 'Objc';
  function Sm(e, n, t, i) {
    return e === 'presetKind'
      ? typeof n == 'string'
        ? 'enum'
        : 'long'
      : e === 'null' && t === 'slices'
        ? 'TEXT'
        : e === 'groupID'
          ? t === 'slices'
            ? 'long'
            : 'TEXT'
          : e === 'Sz  '
            ? 'Wdth' in n
              ? 'Objc'
              : 'units' in n
                ? 'UntF'
                : 'doub'
            : e === 'Type'
              ? typeof n == 'string'
                ? 'enum'
                : 'long'
              : e === 'AntA'
                ? typeof n == 'string'
                  ? 'enum'
                  : 'bool'
                : (e === 'Hrzn' || e === 'Vrtc') &&
                    (i.Type === 'keyType.Pstn' || i._classID === 'Ofst')
                  ? 'long'
                  : e === 'Hrzn' ||
                      e === 'Vrtc' ||
                      e === 'Top ' ||
                      e === 'Left' ||
                      e === 'Btom' ||
                      e === 'Rght'
                    ? t === 'slices'
                      ? 'long'
                      : typeof n == 'number'
                        ? 'doub'
                        : 'UntF'
                    : e === 'Vrsn'
                      ? typeof n == 'number'
                        ? 'long'
                        : 'Objc'
                      : e === 'Rd  ' || e === 'Grn ' || e === 'Bl  '
                        ? t === 'artd'
                          ? 'long'
                          : 'doub'
                        : e === 'Trnf'
                          ? Array.isArray(n)
                            ? 'VlLs'
                            : 'Objc'
                          : Qr[e];
  }
  function Lt(e) {
    let n = (0, ae.readInt32)(e);
    return (0, ae.readAsciiString)(e, n || 4);
  }
  function Wt(e, n) {
    if (n.length === 4 && n !== 'warp' && n !== 'time' && n !== 'hold' && n !== 'list')
      ((0, ce.writeInt32)(e, 0), (0, ce.writeSignature)(e, n));
    else {
      (0, ce.writeInt32)(e, n.length);
      for (let t = 0; t < n.length; t++) (0, ce.writeUint8)(e, n.charCodeAt(t));
    }
  }
  function Va(e, n) {
    let t = On(e),
      i = n ? { _name: t.name, _classID: t.classID } : {},
      r = (0, ae.readUint32)(e);
    for (let o = 0; o < r; o++) {
      let a = Lt(e),
        s = (0, ae.readSignature)(e),
        c = xf(e, s, n);
      i[a] = c;
    }
    return i;
  }
  function Ga(e, n, t, i, r) {
    (Wi && !t && console.log('Missing classId for: ', n, t, i),
      (0, ce.writeUnicodeStringWithPadding)(e, n),
      Wt(e, t));
    let o = Object.keys(i),
      a = o.length;
    ('_name' in i && a--, '_classID' in i && a--, (0, ce.writeUint32)(e, a));
    for (let s of o) {
      if (s === '_name' || s === '_classID') continue;
      let c = Sm(s, i[s], r, i),
        l = wf[s];
      (s === 'bounds' && r === 'text'
        ? (l = U('', 'bounds'))
        : s === 'origin'
          ? (c = r === 'slices' ? 'enum' : 'Objc')
          : (s === 'Cyn ' || s === 'Mgnt' || s === 'Ylw ' || s === 'Blck') && i._classID === 'CMYC'
            ? (c = 'doub')
            : /^PN[a-z][a-z]$/.test(s)
              ? (c = 'TEXT')
              : /^PT[a-z][a-z]$/.test(s)
                ? (c = 'long')
                : /^PF[a-z][a-z]$/.test(s) ||
                    ((s === 'Rds ' || s === 'Thsh') &&
                      typeof i[s] == 'number' &&
                      i._classID === 'SmrB')
                  ? (c = 'doub')
                  : s === 'ClSz' || s === 'Rds ' || s === 'Amnt'
                    ? (c = typeof i[s] == 'number' ? 'long' : 'UntF')
                    : ((s === 'sdwM' || s === 'hglM') && typeof i[s] == 'string') ||
                        (s === 'blur' && typeof i[s] == 'string')
                      ? (c = 'enum')
                      : (s === 'Hght' && typeof i[s] == 'number' && i._classID === 'Embs') ||
                          (s === 'Angl' &&
                            typeof i[s] == 'number' &&
                            (i._classID === 'Embs' ||
                              i._classID === 'smartSharpen' ||
                              i._classID === 'Twrl' ||
                              i._classID === 'MtnB'))
                        ? (c = 'long')
                        : s === 'Angl' && typeof i[s] == 'number'
                          ? (c = 'doub')
                          : s === 'bounds' && r === 'slices'
                            ? ((c = 'Objc'), (l = U('', 'Rct1')))
                            : s === 'Scl '
                              ? typeof i[s] == 'object' && 'Hrzn' in i[s]
                                ? ((c = 'Objc'), (l = le))
                                : typeof i[s] == 'number'
                                  ? (c = 'long')
                                  : (c = 'UntF')
                              : s === 'audioClipGroupList' && o.length === 1
                                ? (c = 'VlLs')
                                : (s === 'Strt' || s === 'Brgh') && 'H   ' in i
                                  ? (c = 'doub')
                                  : s === 'Wdth' && typeof i[s] == 'object'
                                    ? (c = 'UntF')
                                    : s === 'Ofst' && typeof i[s] == 'number'
                                      ? (c = 'long')
                                      : s === 'Strt' && typeof i[s] == 'object'
                                        ? ((c = 'Objc'), (l = le))
                                        : xm.indexOf(s) !== -1
                                          ? (c = t === 'RGBC' && r !== 'artd' ? 'doub' : 'long')
                                          : s === 'profile'
                                            ? (c = t === 'printOutput' ? 'TEXT' : 'tdta')
                                            : s === 'strokeStyleContent'
                                              ? i[s]['Clr ']
                                                ? (l = U('', 'solidColorLayer'))
                                                : i[s].Grad
                                                  ? (l = U('', 'gradientLayer'))
                                                  : i[s].Ptrn
                                                    ? (l = U('', 'patternLayer'))
                                                    : Wi &&
                                                      console.log(
                                                        'Invalid strokeStyleContent value',
                                                        i[s]
                                                      )
                                              : s === 'bounds' &&
                                                r === 'quiltWarp' &&
                                                (l = U('', 'classFloatRect')),
        l && l.classID === 'RGBC' && 'H   ' in i[s] && (l = { classID: 'HSBC', name: '' }),
        Wt(e, s),
        (0, ce.writeSignature)(e, c || 'long'),
        Sf(e, c || 'long', i[s], s, l, r),
        Wi && !c && console.log(`Missing descriptor field type for: '${s}' in`, i));
    }
  }
  function xf(e, n, t) {
    switch (n) {
      case 'obj ':
        return Am(e);
      case 'Objc':
      case 'GlbO':
        return Va(e, t);
      case 'VlLs': {
        let i = (0, ae.readInt32)(e),
          r = [];
        for (let o = 0; o < i; o++) {
          let a = (0, ae.readSignature)(e);
          r.push(xf(e, a, t));
        }
        return r;
      }
      case 'doub':
        return (0, ae.readFloat64)(e);
      case 'UntF': {
        let i = (0, ae.readSignature)(e),
          r = (0, ae.readFloat64)(e);
        if (!Ki[i]) throw new Error(`Invalid units: ${i}`);
        return { units: Ki[i], value: r };
      }
      case 'UnFl': {
        let i = (0, ae.readSignature)(e),
          r = (0, ae.readFloat32)(e);
        if (!Ki[i]) throw new Error(`Invalid units: ${i}`);
        return { units: Ki[i], value: r };
      }
      case 'TEXT':
        return (0, ae.readUnicodeString)(e);
      case 'enum': {
        let i = Lt(e),
          r = Lt(e);
        return `${i}.${r}`;
      }
      case 'long':
        return (0, ae.readInt32)(e);
      case 'comp': {
        let i = (0, ae.readUint32)(e),
          r = (0, ae.readUint32)(e);
        return { low: i, high: r };
      }
      case 'bool':
        return !!(0, ae.readUint8)(e);
      case 'type':
      case 'GlbC':
        return On(e);
      case 'alis': {
        let i = (0, ae.readInt32)(e);
        return (0, ae.readAsciiString)(e, i);
      }
      case 'tdta': {
        let i = (0, ae.readInt32)(e);
        return (0, ae.readBytes)(e, i);
      }
      case 'ObAr': {
        ((0, ae.readInt32)(e), (0, ae.readUnicodeString)(e), Lt(e));
        let i = (0, ae.readInt32)(e),
          r = [];
        for (let o = 0; o < i; o++) {
          let a = Lt(e);
          ((0, ae.readSignature)(e), (0, ae.readSignature)(e));
          let s = (0, ae.readInt32)(e),
            c = [];
          for (let l = 0; l < s; l++) c.push((0, ae.readFloat64)(e));
          r.push({ type: a, values: c });
        }
        return r;
      }
      case 'Pth ': {
        (0, ae.readInt32)(e);
        let i = (0, ae.readSignature)(e);
        (0, ae.readInt32LE)(e);
        let r = (0, ae.readInt32LE)(e),
          o = (0, ae.readUnicodeStringWithLengthLE)(e, r);
        return { sig: i, path: o };
      }
      default:
        throw new Error(`Invalid TySh descriptor OSType: ${n} at ${e.offset.toString(16)}`);
    }
  }
  var km = { meshPoints: 'rationalPoint', quiltSliceX: 'UntF', quiltSliceY: 'UntF' };
  function Sf(e, n, t, i, r, o) {
    switch (n) {
      case 'obj ':
        Im(e, i, t);
        break;
      case 'Objc':
      case 'GlbO': {
        if (typeof t != 'object')
          throw new Error(`Invalid struct value: ${JSON.stringify(t)}, key: ${i}`);
        if (!r) throw new Error(`Missing ext type for: '${i}' (${JSON.stringify(t)})`);
        let a = t._name || r.name,
          s = t._classID || r.classID;
        Ga(e, a, s, t, o);
        break;
      }
      case 'VlLs':
        if (!Array.isArray(t))
          throw new Error(`Invalid list value: ${JSON.stringify(t)}, key: ${i}`);
        (0, ce.writeInt32)(e, t.length);
        for (let a = 0; a < t.length; a++) {
          let s = vf[i];
          ((0, ce.writeSignature)(e, s || 'long'),
            Sf(e, s || 'long', t[a], `${i}[]`, _f[i], o),
            Wi && !s && console.log(`Missing descriptor array type for: '${i}' in`, t));
        }
        break;
      case 'doub':
        if (typeof t != 'number')
          throw new Error(`Invalid number value: ${JSON.stringify(t)}, key: ${i}`);
        (0, ce.writeFloat64)(e, t);
        break;
      case 'UntF':
        if (!Yr[t.units]) throw new Error(`Invalid units: ${t.units} in ${i}`);
        ((0, ce.writeSignature)(e, Yr[t.units]), (0, ce.writeFloat64)(e, t.value));
        break;
      case 'UnFl':
        if (!Yr[t.units]) throw new Error(`Invalid units: ${t.units} in ${i}`);
        ((0, ce.writeSignature)(e, Yr[t.units]), (0, ce.writeFloat32)(e, t.value));
        break;
      case 'TEXT':
        (0, ce.writeUnicodeStringWithPadding)(e, t);
        break;
      case 'enum': {
        if (typeof t != 'string')
          throw new Error(`Invalid enum value: ${JSON.stringify(t)}, key: ${i}`);
        let [a, s] = t.split('.');
        (Wt(e, a), Wt(e, s));
        break;
      }
      case 'long':
        if (typeof t != 'number')
          throw new Error(`Invalid integer value: ${JSON.stringify(t)}, key: ${i}`);
        (0, ce.writeInt32)(e, t);
        break;
      case 'bool':
        if (typeof t != 'boolean')
          throw new Error(`Invalid boolean value: ${JSON.stringify(t)}, key: ${i}`);
        (0, ce.writeUint8)(e, t ? 1 : 0);
        break;
      case 'tdta':
        ((0, ce.writeInt32)(e, t.byteLength), (0, ce.writeBytes)(e, t));
        break;
      case 'ObAr': {
        ((0, ce.writeInt32)(e, 16), (0, ce.writeUnicodeStringWithPadding)(e, ''));
        let a = km[i];
        if (!a) throw new Error(`Not implemented ObArType for: ${i}`);
        (Wt(e, a), (0, ce.writeInt32)(e, t.length));
        for (let s = 0; s < t.length; s++) {
          (Wt(e, t[s].type),
            (0, ce.writeSignature)(e, 'UnFl'),
            (0, ce.writeSignature)(e, '#Pxl'),
            (0, ce.writeInt32)(e, t[s].values.length));
          for (let c = 0; c < t[s].values.length; c++) (0, ce.writeFloat64)(e, t[s].values[c]);
        }
        break;
      }
      case 'Pth ': {
        let a = 12 + t.path.length * 2;
        ((0, ce.writeInt32)(e, a),
          (0, ce.writeSignature)(e, t.sig),
          (0, ce.writeInt32LE)(e, a),
          (0, ce.writeInt32LE)(e, t.path.length),
          (0, ce.writeUnicodeStringWithoutLengthLE)(e, t.path));
        break;
      }
      default:
        throw new Error(`Not implemented descriptor OSType: ${n}`);
    }
  }
  function Am(e) {
    let n = (0, ae.readInt32)(e),
      t = [];
    for (let i = 0; i < n; i++) {
      let r = (0, ae.readSignature)(e);
      switch (r) {
        case 'prop': {
          On(e);
          let o = Lt(e);
          t.push(o);
          break;
        }
        case 'Clss':
          t.push(On(e));
          break;
        case 'Enmr': {
          On(e);
          let o = Lt(e),
            a = Lt(e);
          t.push(`${o}.${a}`);
          break;
        }
        case 'rele': {
          (On(e), t.push((0, ae.readUint32)(e)));
          break;
        }
        case 'Idnt':
          t.push((0, ae.readInt32)(e));
          break;
        case 'indx':
          t.push((0, ae.readInt32)(e));
          break;
        case 'name': {
          (On(e), t.push((0, ae.readUnicodeString)(e)));
          break;
        }
        default:
          throw new Error(`Invalid descriptor reference type: ${r}`);
      }
    }
    return t;
  }
  function Im(e, n, t) {
    (0, ce.writeInt32)(e, t.length);
    for (let i = 0; i < t.length; i++) {
      let r = t[i],
        o = 'unknown';
      switch (
        (typeof r == 'string' && (/^[a-z ]+\.[a-z ]+$/i.test(r) ? (o = 'Enmr') : (o = 'name')),
        (0, ce.writeSignature)(e, o),
        o)
      ) {
        case 'Enmr': {
          let [a, s] = r.split('.');
          (pf(e, '\0', a), Wt(e, a), Wt(e, s));
          break;
        }
        case 'name': {
          (pf(e, '\0', 'Lyr '), (0, ce.writeUnicodeString)(e, r + '\0'));
          break;
        }
        default:
          throw new Error(`Invalid descriptor reference type: ${o}`);
      }
    }
    return t;
  }
  function On(e) {
    let n = (0, ae.readUnicodeString)(e),
      t = Lt(e);
    return { name: n, classID: t };
  }
  function pf(e, n, t) {
    ((0, ce.writeUnicodeString)(e, n), Wt(e, t));
  }
  function Dm(e, n = !1) {
    let t = (0, ae.readUint32)(e);
    if (t !== 16) throw new Error(`Invalid descriptor version: ${t}`);
    return Va(e, n);
  }
  function Em(e, n, t, i, r = '') {
    ((0, ce.writeUint32)(e, 16), Ga(e, n, t, i, r));
  }
  function qr(e) {
    return { x: e.Hrzn, y: e.Vrtc };
  }
  function Jr(e) {
    return { Hrzn: e.x, Vrtc: e.y };
  }
  function Fm(e) {
    return { top: vt(e['Top ']), left: vt(e.Left), right: vt(e.Rght), bottom: vt(e.Btom) };
  }
  function Mm(e) {
    return {
      Left: Pt(e.left, 'bounds.left'),
      'Top ': Pt(e.top, 'bounds.top'),
      Rght: Pt(e.right, 'bounds.right'),
      Btom: Pt(e.bottom, 'bounds.bottom'),
    };
  }
  function gf(e) {
    let n = {
      enabled: !!e.enab,
      position: F.FStl.decode(e.Styl),
      fillType: F.FrFl.decode(e.PntT),
      blendMode: F.BlnM.decode(e['Md  ']),
      opacity: Oe(e.Opct),
      size: vt(e['Sz  ']),
    };
    return (
      e.present !== void 0 && (n.present = e.present),
      e.showInDialog !== void 0 && (n.showInDialog = e.showInDialog),
      e.overprint !== void 0 && (n.overprint = e.overprint),
      e['Clr '] && (n.color = Ln(e['Clr '])),
      e.Grad && (n.gradient = Ef(e)),
      e.Ptrn && (n.pattern = Ff(e)),
      n
    );
  }
  function mf(e) {
    let n = {};
    return (
      (n.enab = !!e.enabled),
      e.present !== void 0 && (n.present = !!e.present),
      e.showInDialog !== void 0 && (n.showInDialog = !!e.showInDialog),
      (n.Styl = F.FStl.encode(e.position)),
      (n.PntT = F.FrFl.encode(e.fillType)),
      (n['Md  '] = F.BlnM.encode(e.blendMode)),
      (n.Opct = Ue(e.opacity)),
      (n['Sz  '] = Pt(e.size, 'size')),
      e.color && (n['Clr '] = Pn(e.color)),
      e.gradient && (n = Object.assign(Object.assign({}, n), Mf(e.gradient))),
      e.pattern && (n = Object.assign(Object.assign({}, n), Cf(e.pattern))),
      e.overprint !== void 0 && (n.overprint = !!e.overprint),
      n
    );
  }
  function kf(e, n, t) {
    var i, r, o;
    let a = t
        ? {
            'Scl ': ja((i = e.scale) !== null && i !== void 0 ? i : 1),
            masterFXSwitch: !e.disabled,
          }
        : {
            masterFXSwitch: !e.disabled,
            'Scl ': ja((r = e.scale) !== null && r !== void 0 ? r : 1),
          },
      s = ['dropShadow', 'innerShadow', 'solidFill', 'gradientOverlay', 'stroke'];
    for (let f of s) if (e[f] && !Array.isArray(e[f])) throw new Error(`${f} should be an array`);
    let c = f => !!f && f.length > 1 && t,
      l = f => !!f && f.length >= 1 && (!t || f.length === 1);
    if (
      (l(e.dropShadow) && (a.DrSh = tt(e.dropShadow[0], 'dropShadow', n)),
      c(e.dropShadow) && (a.dropShadowMulti = e.dropShadow.map(f => tt(f, 'dropShadow', n))),
      l(e.innerShadow) && (a.IrSh = tt(e.innerShadow[0], 'innerShadow', n)),
      c(e.innerShadow) && (a.innerShadowMulti = e.innerShadow.map(f => tt(f, 'innerShadow', n))),
      e.outerGlow && (a.OrGl = tt(e.outerGlow, 'outerGlow', n)),
      c(e.solidFill) && (a.solidFillMulti = e.solidFill.map(f => tt(f, 'solidFill', n))),
      c(e.gradientOverlay) &&
        (a.gradientFillMulti = e.gradientOverlay.map(f => tt(f, 'gradientOverlay', n))),
      c(e.stroke) && (a.frameFXMulti = e.stroke.map(f => mf(f))),
      e.innerGlow && (a.IrGl = tt(e.innerGlow, 'innerGlow', n)),
      e.bevel && (a.ebbl = tt(e.bevel, 'bevel', n)),
      l(e.solidFill) && (a.SoFi = tt(e.solidFill[0], 'solidFill', n)),
      e.patternOverlay && (a.patternFill = tt(e.patternOverlay, 'patternOverlay', n)),
      l(e.gradientOverlay) && (a.GrFl = tt(e.gradientOverlay[0], 'gradientOverlay', n)),
      e.satin && (a.ChFX = tt(e.satin, 'satin', n)),
      l(e.stroke) && (a.FrFX = mf((o = e.stroke) === null || o === void 0 ? void 0 : o[0])),
      t)
    ) {
      a.numModifyingFX = 0;
      for (let f of Object.keys(e)) {
        let h = e[f];
        if (Array.isArray(h)) for (let u of h) u.enabled && a.numModifyingFX++;
        else h.enabled && a.numModifyingFX++;
      }
    }
    return a;
  }
  function Af(e, n) {
    let t = {},
      {
        masterFXSwitch: i,
        DrSh: r,
        dropShadowMulti: o,
        IrSh: a,
        innerShadowMulti: s,
        OrGl: c,
        IrGl: l,
        ebbl: f,
        SoFi: h,
        solidFillMulti: u,
        patternFill: d,
        GrFl: p,
        gradientFillMulti: _,
        ChFX: m,
        FrFX: g,
        frameFXMulti: w,
        numModifyingFX: y,
      } = e,
      b = wm(e, [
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
      i || (t.disabled = !0),
      e['Scl '] && (t.scale = Oe(e['Scl '])),
      r && (t.dropShadow = [et(r, n)]),
      o && (t.dropShadow = o.map(I => et(I, n))),
      a && (t.innerShadow = [et(a, n)]),
      s && (t.innerShadow = s.map(I => et(I, n))),
      c && (t.outerGlow = et(c, n)),
      l && (t.innerGlow = et(l, n)),
      f && (t.bevel = et(f, n)),
      h && (t.solidFill = [et(h, n)]),
      u && (t.solidFill = u.map(I => et(I, n))),
      d && (t.patternOverlay = et(d, n)),
      p && (t.gradientOverlay = [et(p, n)]),
      _ && (t.gradientOverlay = _.map(I => et(I, n))),
      m && (t.satin = et(m, n)),
      g && (t.stroke = [gf(g)]),
      w && (t.stroke = w.map(I => gf(I))),
      n && Object.keys(b).length > 1 && console.log('Unhandled effect keys:', b),
      t
    );
  }
  function bf(e, n) {
    let t = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        {
          time: { denominator: o, numerator: a },
          selected: s,
          animKey: c,
        } = r,
        l = { numerator: a, denominator: o },
        f = F.animInterpStyleEnum.decode(r.animInterpStyle);
      switch (c.Type) {
        case 'keyType.Opct':
          t.push({ interpolation: f, time: l, selected: s, type: 'opacity', value: Oe(c.Opct) });
          break;
        case 'keyType.Pstn':
          t.push({
            interpolation: f,
            time: l,
            selected: s,
            type: 'position',
            x: c.Hrzn,
            y: c.Vrtc,
          });
          break;
        case 'keyType.Trnf':
          t.push({
            interpolation: f,
            time: l,
            selected: s,
            type: 'transform',
            scale: qr(c['Scl ']),
            skew: qr(c.Skew),
            rotation: c.rotation,
            translation: qr(c.translation),
          });
          break;
        case 'keyType.sheetStyle': {
          let h = { interpolation: f, time: l, selected: s, type: 'style' };
          (c.sheetStyle.Lefx && (h.style = Af(c.sheetStyle.Lefx, n)), t.push(h));
          break;
        }
        case 'keyType.globalLighting': {
          t.push({
            interpolation: f,
            time: l,
            selected: s,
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
    return t;
  }
  function yf(e) {
    let n = [];
    for (let t = 0; t < e.length; t++) {
      let i = e[t],
        { time: r, selected: o = !1, interpolation: a } = i,
        s = F.animInterpStyleEnum.encode(a),
        c;
      switch (i.type) {
        case 'opacity':
          c = { Type: 'keyType.Opct', Opct: Ue(i.value) };
          break;
        case 'position':
          c = { Type: 'keyType.Pstn', Hrzn: i.x, Vrtc: i.y };
          break;
        case 'transform':
          c = {
            Type: 'keyType.Trnf',
            'Scl ': Jr(i.scale),
            Skew: Jr(i.skew),
            rotation: i.rotation,
            translation: Jr(i.translation),
          };
          break;
        case 'style':
          ((c = { Type: 'keyType.sheetStyle', sheetStyle: { Vrsn: 1, blendOptions: {} } }),
            i.style && (c.sheetStyle = { Vrsn: 1, Lefx: kf(i.style, !1, !1), blendOptions: {} }));
          break;
        case 'globalLighting': {
          c = {
            Type: 'keyType.globalLighting',
            gblA: i.globalAngle,
            globalAltitude: i.globalAltitude,
          };
          break;
        }
        default:
          throw new Error('Unsupported keyType value');
      }
      n.push({ Vrsn: 1, animInterpStyle: s, time: r, animKey: c, selected: o });
    }
    return n;
  }
  function Cm(e, n) {
    let t = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        o = { type: F.stdTrackID.decode(r.trackID), enabled: r.enab, keys: bf(r.keyList, n) };
      (r.effectParams &&
        (o.effectParams = {
          fillCanvas: r.effectParams.fillCanvas,
          zoomOrigin: r.effectParams.zoomOrigin,
          keys: bf(r.effectParams.keyList, n),
        }),
        t.push(o));
    }
    return t;
  }
  function Om(e) {
    let n = [];
    for (let t = 0; t < e.length; t++) {
      let i = e[t];
      n.push(
        Object.assign(
          Object.assign(
            {
              trackID: F.stdTrackID.encode(i.type),
              Vrsn: 1,
              enab: !!i.enabled,
              Effc: !!i.effectParams,
            },
            i.effectParams
              ? {
                  effectParams: {
                    keyList: yf(i.keys),
                    fillCanvas: i.effectParams.fillCanvas,
                    zoomOrigin: i.effectParams.zoomOrigin,
                  },
                }
              : {}
          ),
          { keyList: yf(i.keys) }
        )
      );
    }
    return n;
  }
  function et(e, n) {
    let t = {};
    for (let i of Object.keys(e)) {
      let r = e[i];
      switch (i) {
        case 'enab':
          t.enabled = !!r;
          break;
        case 'uglg':
          t.useGlobalLight = !!r;
          break;
        case 'AntA':
          t.antialiased = !!r;
          break;
        case 'Algn':
          t.align = !!r;
          break;
        case 'Dthr':
          t.dither = !!r;
          break;
        case 'Invr':
          t.invert = !!r;
          break;
        case 'Rvrs':
          t.reverse = !!r;
          break;
        case 'Clr ':
          t.color = Ln(r);
          break;
        case 'hglC':
          t.highlightColor = Ln(r);
          break;
        case 'sdwC':
          t.shadowColor = Ln(r);
          break;
        case 'Styl':
          t.position = F.FStl.decode(r);
          break;
        case 'Md  ':
          t.blendMode = F.BlnM.decode(r);
          break;
        case 'hglM':
          t.highlightBlendMode = F.BlnM.decode(r);
          break;
        case 'sdwM':
          t.shadowBlendMode = F.BlnM.decode(r);
          break;
        case 'bvlS':
          t.style = F.BESl.decode(r);
          break;
        case 'bvlD':
          t.direction = F.BESs.decode(r);
          break;
        case 'bvlT':
          t.technique = F.bvlT.decode(r);
          break;
        case 'GlwT':
          t.technique = F.BETE.decode(r);
          break;
        case 'glwS':
          t.source = F.IGSr.decode(r);
          break;
        case 'Type':
          t.type = F.GrdT.decode(r);
          break;
        case 'gs99':
          t.interpolationMethod = F.gradientInterpolationMethodType.decode(r);
          break;
        case 'Opct':
          t.opacity = Oe(r);
          break;
        case 'hglO':
          t.highlightOpacity = Oe(r);
          break;
        case 'sdwO':
          t.shadowOpacity = Oe(r);
          break;
        case 'lagl':
          t.angle = Yi(r);
          break;
        case 'Angl':
          t.angle = Yi(r);
          break;
        case 'Lald':
          t.altitude = Yi(r);
          break;
        case 'Sftn':
          t.soften = vt(r);
          break;
        case 'srgR':
          t.strength = Oe(r);
          break;
        case 'blur':
          t.size = vt(r);
          break;
        case 'Nose':
          t.noise = Oe(r);
          break;
        case 'Inpr':
          t.range = Oe(r);
          break;
        case 'Ckmt':
          t.choke = vt(r);
          break;
        case 'ShdN':
          t.jitter = Oe(r);
          break;
        case 'Dstn':
          t.distance = vt(r);
          break;
        case 'Scl ':
          t.scale = Oe(r);
          break;
        case 'Ptrn':
          t.pattern = { name: r['Nm  '], id: r.Idnt };
          break;
        case 'phase':
          t.phase = { x: r.Hrzn, y: r.Vrtc };
          break;
        case 'Ofst':
          t.offset = { x: Oe(r.Hrzn), y: Oe(r.Vrtc) };
          break;
        case 'MpgS':
        case 'TrnS':
          t.contour = { name: r['Nm  '], curve: r['Crv '].map(o => ({ x: o.Hrzn, y: o.Vrtc })) };
          break;
        case 'Grad':
          t.gradient = If(r);
          break;
        case 'useTexture':
        case 'useShape':
        case 'layerConceals':
        case 'present':
        case 'showInDialog':
        case 'antialiasGloss':
          t[i] = r;
          break;
        case '_name':
        case '_classID':
          break;
        default:
          n && console.log(`Invalid effect key: '${i}', value:`, r);
      }
    }
    return t;
  }
  function tt(e, n, t) {
    let i = { enab: !1 };
    n === 'dropShadow' && (i.TrnS = { 'Nm  ': '', 'Crv ': [] });
    for (let r of Object.keys(e)) {
      let o = r,
        a = e[o];
      switch (o) {
        case 'enabled':
          i.enab = !!a;
          break;
        case 'useGlobalLight':
          i.uglg = !!a;
          break;
        case 'antialiased':
          i.AntA = !!a;
          break;
        case 'align':
          i.Algn = !!a;
          break;
        case 'dither':
          i.Dthr = !!a;
          break;
        case 'invert':
          i.Invr = !!a;
          break;
        case 'reverse':
          i.Rvrs = !!a;
          break;
        case 'color':
          i['Clr '] = Pn(a);
          break;
        case 'highlightColor':
          i.hglC = Pn(a);
          break;
        case 'shadowColor':
          i.sdwC = Pn(a);
          break;
        case 'position':
          i.Styl = F.FStl.encode(a);
          break;
        case 'blendMode':
          i['Md  '] = F.BlnM.encode(a);
          break;
        case 'highlightBlendMode':
          i.hglM = F.BlnM.encode(a);
          break;
        case 'shadowBlendMode':
          i.sdwM = F.BlnM.encode(a);
          break;
        case 'style':
          i.bvlS = F.BESl.encode(a);
          break;
        case 'direction':
          i.bvlD = F.BESs.encode(a);
          break;
        case 'technique':
          n === 'bevel' ? (i.bvlT = F.bvlT.encode(a)) : (i.GlwT = F.BETE.encode(a));
          break;
        case 'source':
          i.glwS = F.IGSr.encode(a);
          break;
        case 'type':
          i.Type = F.GrdT.encode(a);
          break;
        case 'interpolationMethod':
          i.gs99 = F.gradientInterpolationMethodType.encode(a);
          break;
        case 'opacity':
          i.Opct = Ue(a);
          break;
        case 'highlightOpacity':
          i.hglO = Ue(a);
          break;
        case 'shadowOpacity':
          i.sdwO = Ue(a);
          break;
        case 'angle':
          n === 'gradientOverlay' || n === 'patternFill' ? (i.Angl = li(a)) : (i.lagl = li(a));
          break;
        case 'altitude':
          i.Lald = li(a);
          break;
        case 'soften':
          i.Sftn = Pt(a, o);
          break;
        case 'strength':
          i.srgR = Ue(a);
          break;
        case 'size':
          i.blur = Pt(a, o);
          break;
        case 'noise':
          i.Nose = Ue(a);
          break;
        case 'range':
          i.Inpr = Ue(a);
          break;
        case 'choke':
          i.Ckmt = Pt(a, o);
          break;
        case 'jitter':
          i.ShdN = Ue(a);
          break;
        case 'distance':
          i.Dstn = Pt(a, o);
          break;
        case 'scale':
          i['Scl '] = Ue(a);
          break;
        case 'pattern':
          i.Ptrn = { 'Nm  ': a.name, Idnt: a.id };
          break;
        case 'phase':
          i.phase = { Hrzn: a.x, Vrtc: a.y };
          break;
        case 'offset':
          i.Ofst = { Hrzn: Ue(a.x), Vrtc: Ue(a.y) };
          break;
        case 'contour': {
          i[n === 'satin' ? 'MpgS' : 'TrnS'] = {
            'Nm  ': a.name,
            'Crv ': a.curve.map(s => ({ Hrzn: s.x, Vrtc: s.y })),
          };
          break;
        }
        case 'gradient':
          i.Grad = Df(a);
          break;
        case 'useTexture':
        case 'useShape':
        case 'layerConceals':
        case 'present':
        case 'showInDialog':
        case 'antialiasGloss':
          i[o] = a;
          break;
        default:
          t && console.log(`Invalid effect key: '${o}', value:`, a);
      }
    }
    return i;
  }
  function If(e) {
    if (e.GrdF === 'GrdF.CstS') {
      let n = e.Intr || 4096;
      return {
        type: 'solid',
        name: e['Nm  '],
        smoothness: e.Intr / 4096,
        colorStops: e.Clrs.map(t => ({
          color: Ln(t['Clr ']),
          location: t.Lctn / n,
          midpoint: t.Mdpn / 100,
        })),
        opacityStops: e.Trns.map(t => ({
          opacity: Oe(t.Opct),
          location: t.Lctn / n,
          midpoint: t.Mdpn / 100,
        })),
      };
    } else
      return {
        type: 'noise',
        name: e['Nm  '],
        roughness: e.Smth / 4096,
        colorModel: F.ClrS.decode(e.ClrS),
        randomSeed: e.RndS,
        restrictColors: !!e.VctC,
        addTransparency: !!e.ShTr,
        min: e['Mnm '].map(n => n / 100),
        max: e['Mxm '].map(n => n / 100),
      };
  }
  function Df(e) {
    var n, t;
    if (e.type === 'solid') {
      let i = Math.round(((n = e.smoothness) !== null && n !== void 0 ? n : 1) * 4096);
      return {
        'Nm  ': e.name || '',
        GrdF: 'GrdF.CstS',
        Intr: i,
        Clrs: e.colorStops.map(r => {
          var o;
          return {
            'Clr ': Pn(r.color),
            Type: 'Clry.UsrS',
            Lctn: Math.round(r.location * i),
            Mdpn: Math.round(((o = r.midpoint) !== null && o !== void 0 ? o : 0.5) * 100),
          };
        }),
        Trns: e.opacityStops.map(r => {
          var o;
          return {
            Opct: Ue(r.opacity),
            Lctn: Math.round(r.location * i),
            Mdpn: Math.round(((o = r.midpoint) !== null && o !== void 0 ? o : 0.5) * 100),
          };
        }),
      };
    } else
      return {
        GrdF: 'GrdF.ClNs',
        'Nm  ': e.name || '',
        ShTr: !!e.addTransparency,
        VctC: !!e.restrictColors,
        ClrS: F.ClrS.encode(e.colorModel),
        RndS: e.randomSeed || 0,
        Smth: Math.round(((t = e.roughness) !== null && t !== void 0 ? t : 1) * 4096),
        'Mnm ': (e.min || [0, 0, 0, 0]).map(i => i * 100),
        'Mxm ': (e.max || [1, 1, 1, 1]).map(i => i * 100),
      };
  }
  function Ef(e) {
    let n = If(e.Grad);
    return (
      (n.style = F.GrdT.decode(e.Type)),
      e.Dthr !== void 0 && (n.dither = e.Dthr),
      e.gradientsInterpolationMethod !== void 0 &&
        (n.interpolationMethod = F.gradientInterpolationMethodType.decode(
          e.gradientsInterpolationMethod
        )),
      e.Rvrs !== void 0 && (n.reverse = e.Rvrs),
      e.Angl !== void 0 && (n.angle = Yi(e.Angl)),
      e['Scl '] !== void 0 && (n.scale = Oe(e['Scl '])),
      e.Algn !== void 0 && (n.align = e.Algn),
      e.Ofst !== void 0 && (n.offset = { x: Oe(e.Ofst.Hrzn), y: Oe(e.Ofst.Vrtc) }),
      n
    );
  }
  function Ff(e) {
    let n = { name: e.Ptrn['Nm  '], id: e.Ptrn.Idnt };
    return (
      e.Lnkd !== void 0 && (n.linked = e.Lnkd),
      e.phase !== void 0 && (n.phase = { x: e.phase.Hrzn, y: e.phase.Vrtc }),
      n
    );
  }
  function Lm(e) {
    if ('Grad' in e) return Ef(e);
    if ('Ptrn' in e) return Object.assign({ type: 'pattern' }, Ff(e));
    if ('Clr ' in e) return { type: 'color', color: Ln(e['Clr ']) };
    throw new Error('Invalid vector content');
  }
  function Mf(e) {
    let n = {};
    return (
      e.dither !== void 0 && (n.Dthr = e.dither),
      e.interpolationMethod !== void 0 &&
        (n.gradientsInterpolationMethod = F.gradientInterpolationMethodType.encode(
          e.interpolationMethod
        )),
      e.reverse !== void 0 && (n.Rvrs = e.reverse),
      e.angle !== void 0 && (n.Angl = li(e.angle)),
      (n.Type = F.GrdT.encode(e.style)),
      e.align !== void 0 && (n.Algn = e.align),
      e.scale !== void 0 && (n['Scl '] = Ue(e.scale)),
      e.offset && (n.Ofst = { Hrzn: Ue(e.offset.x), Vrtc: Ue(e.offset.y) }),
      (n.Grad = Df(e)),
      n
    );
  }
  function Cf(e) {
    let n = { Ptrn: { 'Nm  ': e.name || '', Idnt: e.id || '' } };
    return (
      e.linked !== void 0 && (n.Lnkd = !!e.linked),
      e.phase !== void 0 && (n.phase = { Hrzn: e.phase.x, Vrtc: e.phase.y }),
      n
    );
  }
  function Pm(e) {
    return e.type === 'color'
      ? { key: 'SoCo', descriptor: { 'Clr ': Pn(e.color) } }
      : e.type === 'pattern'
        ? { key: 'PtFl', descriptor: Cf(e) }
        : { key: 'GdFl', descriptor: Mf(e) };
  }
  function Ln(e) {
    if ('H   ' in e) return { h: Of(e['H   ']), s: e.Strt, b: e.Brgh };
    if ('Rd  ' in e) return { r: e['Rd  '], g: e['Grn '], b: e['Bl  '] };
    if ('Cyn ' in e) return { c: e['Cyn '], m: e.Mgnt, y: e['Ylw '], k: e.Blck };
    if ('Gry ' in e) return { k: e['Gry '] };
    if ('Lmnc' in e) return { l: e.Lmnc, a: e['A   '], b: e['B   '] };
    if ('redFloat' in e) return { fr: e.redFloat, fg: e.greenFloat, fb: e.blueFloat };
    throw new Error('Unsupported color descriptor');
  }
  function Pn(e) {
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
          'H   ': li(e.h * 360),
          Strt: e.s || 0,
          Brgh: e.b || 0,
        };
      if ('c' in e)
        return {
          _name: '',
          _classID: 'CMYC',
          'Cyn ': e.c || 0,
          Mgnt: e.m || 0,
          'Ylw ': e.y || 0,
          Blck: e.k || 0,
        };
      if ('l' in e)
        return { _name: '', _classID: 'LABC', Lmnc: e.l || 0, 'A   ': e.a || 0, 'B   ': e.b || 0 };
      if ('k' in e) return { _name: '', _classID: 'GRYC', 'Gry ': e.k };
      throw new Error('Invalid color value');
    } else return { _name: '', _classID: 'RGBC', 'Rd  ': 0, 'Grn ': 0, 'Bl  ': 0 };
  }
  function Yi(e) {
    if (e === void 0) return 0;
    if (e.units !== 'Angle') throw new Error(`Invalid units: ${e.units}`);
    return e.value;
  }
  function Oe(e) {
    if (e === void 0) return 1;
    if (e.units !== 'Percent') throw new Error(`Invalid units: ${e.units}`);
    return e.value / 100;
  }
  function Of(e) {
    if (e === void 0) return 1;
    if (e.units === 'Percent') return e.value / 100;
    if (e.units === 'Angle') return e.value / 360;
    throw new Error(`Invalid units: ${e.units}`);
  }
  function vt({ units: e, value: n }) {
    if (
      e !== 'Pixels' &&
      e !== 'Millimeters' &&
      e !== 'Points' &&
      e !== 'None' &&
      e !== 'Picas' &&
      e !== 'Inches' &&
      e !== 'Centimeters' &&
      e !== 'Density'
    )
      throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: n })}`);
    return { value: n, units: e };
  }
  function Um(e, n = 'Pixels') {
    return typeof e == 'number' ? { value: e, units: n } : vt(e);
  }
  function Tm({ units: e, value: n }, t) {
    if (e !== t) throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: n })}`);
    return n;
  }
  function li(e) {
    return { units: 'Angle', value: e || 0 };
  }
  function Ue(e) {
    return { units: 'Percent', value: Math.round((e || 0) * 100) };
  }
  function ja(e) {
    return { units: 'Percent', value: (e || 0) * 100 };
  }
  function Pt(e, n) {
    if (e == null) return { units: 'Pixels', value: 0 };
    if (typeof e != 'object')
      throw new Error(
        `Invalid value: ${JSON.stringify(e)} (key: ${n}) (should have value and units)`
      );
    let { units: t, value: i } = e;
    if (typeof i != 'number') throw new Error(`Invalid value in ${JSON.stringify(e)} (key: ${n})`);
    if (
      t !== 'Pixels' &&
      t !== 'Millimeters' &&
      t !== 'Points' &&
      t !== 'None' &&
      t !== 'Picas' &&
      t !== 'Inches' &&
      t !== 'Centimeters' &&
      t !== 'Density'
    )
      throw new Error(`Invalid units in ${JSON.stringify(e)} (key: ${n})`);
    return { units: t, value: i };
  }
  function Rm({ numerator: e, denominator: n }) {
    return { numerator: e, denominator: n };
  }
  F.textGridding = (0, Y.createEnum)('textGridding', 'none', { none: 'None', round: 'Rnd ' });
  F.Ornt = (0, Y.createEnum)('Ornt', 'horizontal', { horizontal: 'Hrzn', vertical: 'Vrtc' });
  F.Annt = (0, Y.createEnum)('Annt', 'sharp', {
    none: 'Anno',
    sharp: 'antiAliasSharp',
    crisp: 'AnCr',
    strong: 'AnSt',
    smooth: 'AnSm',
    platform: 'antiAliasPlatformGray',
    platformLCD: 'antiAliasPlatformLCD',
  });
  F.warpStyle = (0, Y.createEnum)('warpStyle', 'none', {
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
  F.BlnM = (0, Y.createEnum)('BlnM', 'normal', {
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
    'pass through': '????',
  });
  F.BESl = (0, Y.createEnum)('BESl', 'inner bevel', {
    'inner bevel': 'InrB',
    'outer bevel': 'OtrB',
    emboss: 'Embs',
    'pillow emboss': 'PlEb',
    'stroke emboss': 'strokeEmboss',
  });
  F.bvlT = (0, Y.createEnum)('bvlT', 'smooth', {
    smooth: 'SfBL',
    'chisel hard': 'PrBL',
    'chisel soft': 'Slmt',
  });
  F.BESs = (0, Y.createEnum)('BESs', 'up', { up: 'In  ', down: 'Out ' });
  F.BETE = (0, Y.createEnum)('BETE', 'softer', { softer: 'SfBL', precise: 'PrBL' });
  F.IGSr = (0, Y.createEnum)('IGSr', 'edge', { edge: 'SrcE', center: 'SrcC' });
  F.GrdT = (0, Y.createEnum)('GrdT', 'linear', {
    linear: 'Lnr ',
    radial: 'Rdl ',
    angle: 'Angl',
    reflected: 'Rflc',
    diamond: 'Dmnd',
  });
  F.animInterpStyleEnum = (0, Y.createEnum)('animInterpStyle', 'linear', {
    linear: 'Lnr ',
    hold: 'hold',
  });
  F.stdTrackID = (0, Y.createEnum)('stdTrackID', 'opacity', {
    opacity: 'opacityTrack',
    style: 'styleTrack',
    sheetTransform: 'sheetTransformTrack',
    sheetPosition: 'sheetPositionTrack',
    globalLighting: 'globalLightingTrack',
  });
  F.gradientInterpolationMethodType = (0, Y.createEnum)(
    'gradientInterpolationMethodType',
    'perceptual',
    { perceptual: 'Perc', linear: 'Lnr ', classic: 'Gcls', smooth: 'Smoo' }
  );
  F.ClrS = (0, Y.createEnum)('ClrS', 'rgb', { rgb: 'RGBC', hsb: 'HSBl', lab: 'LbCl', hsl: 'HSLC' });
  F.FStl = (0, Y.createEnum)('FStl', 'outside', {
    outside: 'OutF',
    center: 'CtrF',
    inside: 'InsF',
  });
  F.FrFl = (0, Y.createEnum)('FrFl', 'color', { color: 'SClr', gradient: 'GrFl', pattern: 'Ptrn' });
  F.ESliceType = (0, Y.createEnum)('ESliceType', 'image', { image: 'Img ', noImage: 'noImage' });
  F.ESliceHorzAlign = (0, Y.createEnum)('ESliceHorzAlign', 'default', { default: 'default' });
  F.ESliceVertAlign = (0, Y.createEnum)('ESliceVertAlign', 'default', { default: 'default' });
  F.ESliceOrigin = (0, Y.createEnum)('ESliceOrigin', 'userGenerated', {
    userGenerated: 'userGenerated',
    autoGenerated: 'autoGenerated',
    layer: 'layer',
  });
  F.ESliceBGColorType = (0, Y.createEnum)('ESliceBGColorType', 'none', {
    none: 'None',
    matte: 'matte',
    color: 'Clr ',
  });
  F.strokeStyleLineCapType = (0, Y.createEnum)('strokeStyleLineCapType', 'butt', {
    butt: 'strokeStyleButtCap',
    round: 'strokeStyleRoundCap',
    square: 'strokeStyleSquareCap',
  });
  F.strokeStyleLineJoinType = (0, Y.createEnum)('strokeStyleLineJoinType', 'miter', {
    miter: 'strokeStyleMiterJoin',
    round: 'strokeStyleRoundJoin',
    bevel: 'strokeStyleBevelJoin',
  });
  F.strokeStyleLineAlignment = (0, Y.createEnum)('strokeStyleLineAlignment', 'inside', {
    inside: 'strokeStyleAlignInside',
    center: 'strokeStyleAlignCenter',
    outside: 'strokeStyleAlignOutside',
  });
  F.BlrM = (0, Y.createEnum)('BlrM', 'spin', { spin: 'Spn ', zoom: 'Zm  ' });
  F.BlrQ = (0, Y.createEnum)('BlrQ', 'good', { draft: 'Drft', good: 'Gd  ', best: 'Bst ' });
  F.SmBM = (0, Y.createEnum)('SmBM', 'normal', {
    normal: 'SBMN',
    'edge only': 'SBME',
    'overlay edge': 'SBMO',
  });
  F.SmBQ = (0, Y.createEnum)('SmBQ', 'medium', { low: 'SBQL', medium: 'SBQM', high: 'SBQH' });
  F.DspM = (0, Y.createEnum)('DspM', 'stretch to fit', { 'stretch to fit': 'StrF', tile: 'Tile' });
  F.UndA = (0, Y.createEnum)('UndA', 'repeat edge pixels', {
    'wrap around': 'WrpA',
    'repeat edge pixels': 'RptE',
  });
  F.Cnvr = (0, Y.createEnum)('Cnvr', 'rectangular to polar', {
    'rectangular to polar': 'RctP',
    'polar to rectangular': 'PlrR',
  });
  F.RplS = (0, Y.createEnum)('RplS', 'medium', { small: 'Sml ', medium: 'Mdm ', large: 'Lrg ' });
  F.SphM = (0, Y.createEnum)('SphM', 'normal', {
    normal: 'Nrml',
    'horizontal only': 'HrzO',
    'vertical only': 'VrtO',
  });
  F.Wvtp = (0, Y.createEnum)('Wvtp', 'sine', { sine: 'WvSn', triangle: 'WvTr', square: 'WvSq' });
  F.ZZTy = (0, Y.createEnum)('ZZTy', 'pond ripples', {
    'around center': 'ArnC',
    'out from center': 'OtFr',
    'pond ripples': 'PndR',
  });
  F.Dstr = (0, Y.createEnum)('Dstr', 'uniform', { uniform: 'Unfr', gaussian: 'Gsn ' });
  F.Chnl = (0, Y.createEnum)('Chnl', 'composite', {
    red: 'Rd  ',
    green: 'Grn ',
    blue: 'Bl  ',
    composite: 'Cmps',
  });
  F.MztT = (0, Y.createEnum)('MztT', 'fine dots', {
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
  F.Lns = (0, Y.createEnum)('Lns ', '50-300mm zoom', {
    '50-300mm zoom': 'Zm  ',
    '32mm prime': 'Nkn ',
    '105mm prime': 'Nkn1',
    'movie prime': 'PnVs',
  });
  F.blurType = (0, Y.createEnum)('blurType', 'gaussian blur', {
    'gaussian blur': 'GsnB',
    'lens blur': 'lensBlur',
    'motion blur': 'MtnB',
  });
  F.DfsM = (0, Y.createEnum)('DfsM', 'normal', {
    normal: 'Nrml',
    'darken only': 'DrkO',
    'lighten only': 'LghO',
    anisotropic: 'anisotropic',
  });
  F.ExtT = (0, Y.createEnum)('ExtT', 'blocks', { blocks: 'Blks', pyramids: 'Pyrm' });
  F.ExtR = (0, Y.createEnum)('ExtR', 'random', { random: 'Rndm', 'level-based': 'LvlB' });
  F.FlCl = (0, Y.createEnum)('FlCl', 'background color', {
    'background color': 'FlBc',
    'foreground color': 'FlFr',
    'inverse image': 'FlIn',
    'unaltered image': 'FlSm',
  });
  F.CntE = (0, Y.createEnum)('CntE', 'upper', { lower: 'Lwr ', upper: 'Upr ' });
  F.WndM = (0, Y.createEnum)('WndM', 'wind', { wind: 'Wnd ', blast: 'Blst', stagger: 'Stgr' });
  F.Drct = (0, Y.createEnum)('Drct', 'right', { left: 'Left', right: 'Rght' });
  F.IntE = (0, Y.createEnum)('IntE', 'odd lines', { 'odd lines': 'ElmO', 'even lines': 'ElmE' });
  F.IntC = (0, Y.createEnum)('IntC', 'interpolation', {
    duplication: 'CrtD',
    interpolation: 'CrtI',
  });
  F.FlMd = (0, Y.createEnum)('FlMd', 'wrap around', {
    'set to transparent': 'Bckg',
    'repeat edge pixels': 'Rpt ',
    'wrap around': 'Wrp ',
  });
  F.prjM = (0, Y.createEnum)('prjM', 'fisheye', {
    fisheye: 'fisP',
    perspective: 'perP',
    auto: 'auto',
    'full spherical': 'fusP',
  });
  F.presetKindType = (0, Y.createEnum)('presetKindType', 'custom', {
    custom: 'presetKindCustom',
    default: 'presetKindDefault',
  });
});
var Za = he(hn => {
  'use strict';
  Object.defineProperty(hn, '__esModule', { value: !0 });
  hn.resourceHandlersMap = hn.resourceHandlers = void 0;
  var Bm = Wr(),
    O = dn(),
    L = ci(),
    Te = un(),
    ao = df(),
    re = eo();
  hn.resourceHandlers = [];
  hn.resourceHandlersMap = {};
  function ee(e, n, t, i) {
    let r = { key: e, has: n, read: t, write: i };
    (hn.resourceHandlers.push(r), (hn.resourceHandlersMap[r.key] = r));
  }
  var dt = !1,
    to = [void 0, 'PPI', 'PPCM'],
    no = [void 0, 'Inches', 'Centimeters', 'Points', 'Picas', 'Columns'],
    Lf = '0123456789abcdef';
  function Pf(e) {
    return e <= 57 ? e - 48 : e >= 97 ? e - 87 : e - 55;
  }
  function zm(e, n) {
    return (Pf(e.charCodeAt(n)) << 4) | Pf(e.charCodeAt(n + 1));
  }
  function $a(e, n) {
    let t = (0, O.readBytes)(e, n);
    return (0, ao.decodeString)(t);
  }
  function Ha(e, n) {
    let t = (0, ao.encodeString)(n);
    (0, L.writeBytes)(e, t);
  }
  function Nm(e) {
    let n = (0, O.readUint8)(e),
      t = (0, O.readBytes)(e, n),
      i = !1;
    for (let r = 0; r < t.byteLength; r++)
      if (t[r] & 128) {
        i = !0;
        break;
      }
    if (i)
      try {
        return new TextDecoder('gbk').decode(t);
      } catch {}
    return (0, ao.decodeString)(t);
  }
  function jm(e, n) {
    let t = '';
    for (let r = 0, o = n.codePointAt(r++); o !== void 0; o = n.codePointAt(r++))
      t += o > 127 ? '?' : String.fromCodePoint(o);
    let i = (0, ao.encodeString)(t);
    ((0, L.writeUint8)(e, i.byteLength), (0, L.writeBytes)(e, i));
  }
  Te.MOCK_HANDLERS &&
    ee(
      1028,
      e => e._ir1028 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1028', t()), (n._ir1028 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1028);
      }
    );
  ee(
    1061,
    e => e.captionDigest !== void 0,
    (e, n) => {
      let t = '';
      for (let i = 0; i < 16; i++) {
        let r = (0, O.readUint8)(e);
        ((t += Lf[r >> 4]), (t += Lf[r & 15]));
      }
      n.captionDigest = t;
    },
    (e, n) => {
      for (let t = 0; t < 16; t++) (0, L.writeUint8)(e, zm(n.captionDigest, t * 2));
    }
  );
  ee(
    1060,
    e => e.xmpMetadata !== void 0,
    (e, n, t) => {
      n.xmpMetadata = $a(e, t());
    },
    (e, n) => {
      Ha(e, n.xmpMetadata);
    }
  );
  var io = (0, Te.createEnum)('Inte', 'perceptual', {
    perceptual: 'Img ',
    saturation: 'Grp ',
    'relative colorimetric': 'Clrm',
    'absolute colorimetric': 'AClr',
  });
  Te.MOCK_HANDLERS &&
    ee(
      1085,
      e => e._ir1085 !== void 0,
      (e, n, t) => {
        n._ir1085 = (0, O.readBytes)(e, t());
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1085);
      }
    );
  ee(
    1082,
    e => e.printInformation !== void 0,
    (e, n) => {
      var t, i;
      let r = (0, re.readVersionAndDescriptor)(e);
      n.printInformation = {
        printerName: r.printerName || '',
        renderingIntent: io.decode((t = r.Inte) !== null && t !== void 0 ? t : 'Inte.Img '),
      };
      let o = n.printInformation;
      (r.PstS !== void 0 && (o.printerManagesColors = r.PstS),
        r['Nm  '] !== void 0 && (o.printerProfile = r['Nm  ']),
        r.MpBl !== void 0 && (o.blackPointCompensation = r.MpBl),
        r.printSixteenBit !== void 0 && (o.printSixteenBit = r.printSixteenBit),
        r.hardProof !== void 0 && (o.hardProof = r.hardProof),
        r.printProofSetup &&
          ('Bltn' in r.printProofSetup
            ? (o.proofSetup = { builtin: r.printProofSetup.Bltn.split('.')[1] })
            : (o.proofSetup = {
                profile: r.printProofSetup.profile,
                renderingIntent: io.decode(
                  (i = r.printProofSetup.Inte) !== null && i !== void 0 ? i : 'Inte.Img '
                ),
                blackPointCompensation: !!r.printProofSetup.MpBl,
                paperWhite: !!r.printProofSetup.paperWhite,
              })));
    },
    (e, n) => {
      var t, i;
      let r = n.printInformation,
        o = {};
      (r.printerManagesColors
        ? (o.PstS = !0)
        : (r.hardProof !== void 0 && (o.hardProof = !!r.hardProof),
          (o.ClrS = 'ClrS.RGBC'),
          (o['Nm  '] = (t = r.printerProfile) !== null && t !== void 0 ? t : 'CIE RGB')),
        (o.Inte = io.encode(r.renderingIntent)),
        r.printerManagesColors || (o.MpBl = !!r.blackPointCompensation),
        (o.printSixteenBit = !!r.printSixteenBit),
        (o.printerName = r.printerName || ''),
        r.proofSetup && 'profile' in r.proofSetup
          ? (o.printProofSetup = {
              profile: r.proofSetup.profile || '',
              Inte: io.encode(r.proofSetup.renderingIntent),
              MpBl: !!r.proofSetup.blackPointCompensation,
              paperWhite: !!r.proofSetup.paperWhite,
            })
          : (o.printProofSetup = {
              Bltn:
                !((i = r.proofSetup) === null || i === void 0) && i.builtin
                  ? `builtinProof.${r.proofSetup.builtin}`
                  : 'builtinProof.proofCMYK',
            }),
        (0, re.writeVersionAndDescriptor)(e, '', 'printOutput', o));
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      1083,
      e => e._ir1083 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1083', t()), (n._ir1083 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1083);
      }
    );
  ee(
    1005,
    e => e.resolutionInfo !== void 0,
    (e, n) => {
      let t = (0, O.readFixedPoint32)(e),
        i = (0, O.readUint16)(e),
        r = (0, O.readUint16)(e),
        o = (0, O.readFixedPoint32)(e),
        a = (0, O.readUint16)(e),
        s = (0, O.readUint16)(e);
      n.resolutionInfo = {
        horizontalResolution: t,
        horizontalResolutionUnit: to[i] || 'PPI',
        widthUnit: no[r] || 'Inches',
        verticalResolution: o,
        verticalResolutionUnit: to[a] || 'PPI',
        heightUnit: no[s] || 'Inches',
      };
    },
    (e, n) => {
      let t = n.resolutionInfo;
      ((0, L.writeFixedPoint32)(e, t.horizontalResolution || 0),
        (0, L.writeUint16)(e, Math.max(1, to.indexOf(t.horizontalResolutionUnit))),
        (0, L.writeUint16)(e, Math.max(1, no.indexOf(t.widthUnit))),
        (0, L.writeFixedPoint32)(e, t.verticalResolution || 0),
        (0, L.writeUint16)(e, Math.max(1, to.indexOf(t.verticalResolutionUnit))),
        (0, L.writeUint16)(e, Math.max(1, no.indexOf(t.heightUnit))));
    }
  );
  var Uf = ['centered', 'size to fit', 'user defined'];
  ee(
    1062,
    e => e.printScale !== void 0,
    (e, n) => {
      n.printScale = {
        style: Uf[(0, O.readInt16)(e)],
        x: (0, O.readFloat32)(e),
        y: (0, O.readFloat32)(e),
        scale: (0, O.readFloat32)(e),
      };
    },
    (e, n) => {
      let { style: t, x: i, y: r, scale: o } = n.printScale;
      ((0, L.writeInt16)(e, Math.max(0, Uf.indexOf(t))),
        (0, L.writeFloat32)(e, i || 0),
        (0, L.writeFloat32)(e, r || 0),
        (0, L.writeFloat32)(e, o || 0));
    }
  );
  ee(
    1006,
    e => e.alphaChannelNames !== void 0,
    (e, n, t) => {
      if (n.alphaChannelNames) (0, O.skipBytes)(e, t());
      else
        for (n.alphaChannelNames = []; t() > 0;) {
          let i = Nm(e);
          n.alphaChannelNames.push(i);
        }
    },
    (e, n) => {
      for (let t of n.alphaChannelNames) jm(e, t);
    }
  );
  ee(
    1045,
    e => e.alphaChannelNames !== void 0,
    (e, n, t) => {
      for (n.alphaChannelNames = []; t() > 0;)
        n.alphaChannelNames.push((0, O.readUnicodeString)(e));
    },
    (e, n) => {
      for (let t of n.alphaChannelNames) (0, L.writeUnicodeStringWithPadding)(e, t);
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      1077,
      e => e._ir1077 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1077', t()), (n._ir1077 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1077);
      }
    );
  ee(
    1053,
    e => e.alphaIdentifiers !== void 0,
    (e, n, t) => {
      for (n.alphaIdentifiers = []; t() >= 4;) n.alphaIdentifiers.push((0, O.readUint32)(e));
    },
    (e, n) => {
      for (let t of n.alphaIdentifiers) (0, L.writeUint32)(e, t);
    }
  );
  ee(
    1010,
    e => e.backgroundColor !== void 0,
    (e, n) => (n.backgroundColor = (0, O.readColor)(e)),
    (e, n) => (0, L.writeColor)(e, n.backgroundColor)
  );
  ee(
    1037,
    e => e.globalAngle !== void 0,
    (e, n) => (n.globalAngle = (0, O.readInt32)(e)),
    (e, n) => (0, L.writeInt32)(e, n.globalAngle)
  );
  ee(
    1049,
    e => e.globalAltitude !== void 0,
    (e, n) => (n.globalAltitude = (0, O.readUint32)(e)),
    (e, n) => (0, L.writeUint32)(e, n.globalAltitude)
  );
  ee(
    1011,
    e => e.printFlags !== void 0,
    (e, n) => {
      n.printFlags = {
        labels: !!(0, O.readUint8)(e),
        cropMarks: !!(0, O.readUint8)(e),
        colorBars: !!(0, O.readUint8)(e),
        registrationMarks: !!(0, O.readUint8)(e),
        negative: !!(0, O.readUint8)(e),
        flip: !!(0, O.readUint8)(e),
        interpolate: !!(0, O.readUint8)(e),
        caption: !!(0, O.readUint8)(e),
        printFlags: !!(0, O.readUint8)(e),
      };
    },
    (e, n) => {
      let t = n.printFlags;
      ((0, L.writeUint8)(e, t.labels ? 1 : 0),
        (0, L.writeUint8)(e, t.cropMarks ? 1 : 0),
        (0, L.writeUint8)(e, t.colorBars ? 1 : 0),
        (0, L.writeUint8)(e, t.registrationMarks ? 1 : 0),
        (0, L.writeUint8)(e, t.negative ? 1 : 0),
        (0, L.writeUint8)(e, t.flip ? 1 : 0),
        (0, L.writeUint8)(e, t.interpolate ? 1 : 0),
        (0, L.writeUint8)(e, t.caption ? 1 : 0),
        (0, L.writeUint8)(e, t.printFlags ? 1 : 0));
    }
  );
  ee(
    1034,
    e => e.copyrighted !== void 0,
    (e, n) => {
      n.copyrighted = !!(0, O.readUint8)(e);
    },
    (e, n) => {
      (0, L.writeUint8)(e, n.copyrighted ? 1 : 0);
    }
  );
  ee(
    1035,
    e => e.url !== void 0,
    (e, n, t) => {
      n.url = (0, O.readAsciiString)(e, t());
    },
    (e, n) => {
      (0, L.writeAsciiString)(e, n.url);
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      1e4,
      e => e._ir10000 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 10000', t()), (n._ir10000 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir10000);
      }
    );
  Te.MOCK_HANDLERS &&
    ee(
      1013,
      e => e._ir1013 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1013', t()), (n._ir1013 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1013);
      }
    );
  Te.MOCK_HANDLERS &&
    ee(
      1016,
      e => e._ir1016 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1016', t()), (n._ir1016 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1016);
      }
    );
  ee(
    1080,
    e => e.countInformation !== void 0,
    (e, n) => {
      let t = (0, re.readVersionAndDescriptor)(e);
      n.countInformation = t.countGroupList.map(i => ({
        color: { r: i['Rd  '], g: i['Grn '], b: i['Bl  '] },
        name: i['Nm  '],
        size: i['Rds '],
        fontSize: i.fontSize,
        visible: i.Vsbl,
        points: i.countObjectList.map(r => ({ x: r['X   '], y: r['Y   '] })),
      }));
    },
    (e, n) => {
      let t = {
        Vrsn: 1,
        countGroupList: n.countInformation.map(i => ({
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
      (0, re.writeVersionAndDescriptor)(e, '', 'Cnt ', t);
    }
  );
  ee(
    1024,
    e => e.layerState !== void 0,
    (e, n) => (n.layerState = (0, O.readUint16)(e)),
    (e, n) => (0, L.writeUint16)(e, n.layerState)
  );
  ee(
    1026,
    e => e.layersGroup !== void 0,
    (e, n, t) => {
      for (n.layersGroup = []; t() > 0;) n.layersGroup.push((0, O.readUint16)(e));
    },
    (e, n) => {
      for (let t of n.layersGroup) (0, L.writeUint16)(e, t);
    }
  );
  ee(
    1072,
    e => e.layerGroupsEnabledId !== void 0,
    (e, n, t) => {
      for (n.layerGroupsEnabledId = []; t() > 0;) n.layerGroupsEnabledId.push((0, O.readUint8)(e));
    },
    (e, n) => {
      for (let t of n.layerGroupsEnabledId) (0, L.writeUint8)(e, t);
    }
  );
  ee(
    1069,
    e => e.layerSelectionIds !== void 0,
    (e, n) => {
      let t = (0, O.readUint16)(e);
      for (n.layerSelectionIds = []; t--;) n.layerSelectionIds.push((0, O.readUint32)(e));
    },
    (e, n) => {
      (0, L.writeUint16)(e, n.layerSelectionIds.length);
      for (let t of n.layerSelectionIds) (0, L.writeUint32)(e, t);
    }
  );
  ee(
    1032,
    e => e.gridAndGuidesInformation !== void 0,
    (e, n) => {
      let t = (0, O.readUint32)(e),
        i = (0, O.readUint32)(e),
        r = (0, O.readUint32)(e),
        o = (0, O.readUint32)(e);
      if (t !== 1) throw new Error(`Invalid 1032 resource version: ${t}`);
      n.gridAndGuidesInformation = { grid: { horizontal: i, vertical: r }, guides: [] };
      for (let a = 0; a < o; a++)
        n.gridAndGuidesInformation.guides.push({
          location: (0, O.readUint32)(e) / 32,
          direction: (0, O.readUint8)(e) ? 'horizontal' : 'vertical',
        });
    },
    (e, n) => {
      let t = n.gridAndGuidesInformation,
        i = t.grid || { horizontal: 576, vertical: 576 },
        r = t.guides || [];
      ((0, L.writeUint32)(e, 1),
        (0, L.writeUint32)(e, i.horizontal),
        (0, L.writeUint32)(e, i.vertical),
        (0, L.writeUint32)(e, r.length));
      for (let o of r)
        ((0, L.writeUint32)(e, o.location * 32),
          (0, L.writeUint8)(e, o.direction === 'horizontal' ? 1 : 0));
    }
  );
  ee(
    1065,
    e => e.layerComps !== void 0,
    (e, n) => {
      let t = (0, re.readVersionAndDescriptor)(e, !0);
      n.layerComps = { list: [] };
      for (let i of t.list)
        (n.layerComps.list.push({ id: i.compID, name: i['Nm  '], capturedInfo: i.capturedInfo }),
          'comment' in i && (n.layerComps.list[n.layerComps.list.length - 1].comment = i.comment));
      'lastAppliedComp' in t && (n.layerComps.lastApplied = t.lastAppliedComp);
    },
    (e, n) => {
      let t = n.layerComps,
        i = { list: [] };
      for (let r of t.list) {
        let o = {};
        ((o._classID = 'Comp'),
          (o['Nm  '] = r.name),
          'comment' in r && (o.comment = r.comment),
          (o.compID = r.id),
          (o.capturedInfo = r.capturedInfo),
          i.list.push(o));
      }
      ('lastApplied' in t && (i.lastAppliedComp = t.lastApplied),
        (0, re.writeVersionAndDescriptor)(e, '', 'CompList', i));
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      1092,
      e => e._ir1092 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1092', t()), (n._ir1092 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1092);
      }
    );
  var Tf = [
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
  ee(
    1078,
    e => e.onionSkins !== void 0,
    (e, n) => {
      let t = (0, re.readVersionAndDescriptor)(e);
      n.onionSkins = {
        enabled: t.enab,
        framesBefore: t.numBefore,
        framesAfter: t.numAfter,
        frameSpacing: t.Spcn,
        minOpacity: t.minOpacity / 100,
        maxOpacity: t.maxOpacity / 100,
        blendMode: Tf[t.BlnM] || 'normal',
      };
    },
    (e, n) => {
      let t = n.onionSkins,
        i = {
          Vrsn: 1,
          enab: t.enabled,
          numBefore: t.framesBefore,
          numAfter: t.framesAfter,
          Spcn: t.frameSpacing,
          minOpacity: (t.minOpacity * 100) | 0,
          maxOpacity: (t.maxOpacity * 100) | 0,
          BlnM: Math.max(0, Tf.indexOf(t.blendMode)),
        };
      (0, re.writeVersionAndDescriptor)(e, '', 'null', i);
    }
  );
  ee(
    1075,
    e => e.timelineInformation !== void 0,
    (e, n) => {
      var t, i;
      let r = (0, re.readVersionAndDescriptor)(e);
      ((n.timelineInformation = {
        enabled: r.enab,
        frameStep: (0, re.frac)(r.frameStep),
        frameRate: r.frameRate,
        time: (0, re.frac)(r.time),
        duration: (0, re.frac)(r.duration),
        workInTime: (0, re.frac)(r.workInTime),
        workOutTime: (0, re.frac)(r.workOutTime),
        repeats: r.LCnt,
        hasMotion: r.hasMotion,
        globalTracks: (0, re.parseTrackList)(r.globalTrackList, !!e.logMissingFeatures),
      }),
        !(
          (i =
            (t = r.audioClipGroupList) === null || t === void 0 ? void 0 : t.audioClipGroupList) ===
            null || i === void 0
        ) &&
          i.length &&
          (n.timelineInformation.audioClipGroups = r.audioClipGroupList.audioClipGroupList.map(
            o => ({
              id: o.groupID,
              muted: o.muted,
              audioClips: o.audioClipList.map(
                ({ clipID: a, timeScope: s, muted: c, audioLevel: l, frameReader: f }) => ({
                  id: a,
                  start: (0, re.frac)(s.Strt),
                  duration: (0, re.frac)(s.duration),
                  inTime: (0, re.frac)(s.inTime),
                  outTime: (0, re.frac)(s.outTime),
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
    (e, n) => {
      var t;
      let i = n.timelineInformation,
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
          globalTrackList: (0, re.serializeTrackList)(i.globalTracks),
          audioClipGroupList: {
            audioClipGroupList:
              (t = i.audioClipGroups) === null || t === void 0
                ? void 0
                : t.map(o => ({
                    groupID: o.id,
                    muted: o.muted,
                    audioClipList: o.audioClips.map(a => ({
                      clipID: a.id,
                      timeScope: {
                        Vrsn: 1,
                        Strt: a.start,
                        duration: a.duration,
                        inTime: a.inTime,
                        outTime: a.outTime,
                      },
                      frameReader: {
                        frameReaderType: a.frameReader.type,
                        descVersion: 1,
                        'Lnk ': {
                          descVersion: 1,
                          'Nm  ': a.frameReader.link.name,
                          fullPath: a.frameReader.link.fullPath,
                          relPath: a.frameReader.link.relativePath,
                        },
                        mediaDescriptor: a.frameReader.mediaDescriptor,
                      },
                      muted: a.muted,
                      audioLevel: a.audioLevel,
                    })),
                  })),
          },
          hasMotion: i.hasMotion,
        };
      (0, re.writeVersionAndDescriptor)(e, '', 'null', r, 'anim');
    }
  );
  ee(
    1076,
    e => e.sheetDisclosure !== void 0,
    (e, n) => {
      let t = (0, re.readVersionAndDescriptor)(e);
      ((n.sheetDisclosure = {}),
        t.sheetTimelineOptions &&
          (n.sheetDisclosure.sheetTimelineOptions = t.sheetTimelineOptions.map(i => ({
            sheetID: i.sheetID,
            sheetDisclosed: i.sheetDisclosed,
            lightsDisclosed: i.lightsDisclosed,
            meshesDisclosed: i.meshesDisclosed,
            materialsDisclosed: i.materialsDisclosed,
          }))));
    },
    (e, n) => {
      let t = n.sheetDisclosure,
        i = { Vrsn: 1 };
      (t.sheetTimelineOptions &&
        (i.sheetTimelineOptions = t.sheetTimelineOptions.map(r => ({
          Vrsn: 2,
          sheetID: r.sheetID,
          sheetDisclosed: r.sheetDisclosed,
          lightsDisclosed: r.lightsDisclosed,
          meshesDisclosed: r.meshesDisclosed,
          materialsDisclosed: r.materialsDisclosed,
        }))),
        (0, re.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  ee(
    1054,
    e => e.urlsList !== void 0,
    (e, n) => {
      let t = (0, O.readUint32)(e);
      n.urlsList = [];
      for (let i = 0; i < t; i++) {
        if ((0, O.readSignature)(e) !== 'slic' && e.throwForMissingFeatures)
          throw new Error('Unknown long');
        let o = (0, O.readUint32)(e),
          a = (0, O.readUnicodeString)(e);
        n.urlsList.push({ id: o, url: a, ref: 'slice' });
      }
    },
    (e, n) => {
      let t = n.urlsList;
      (0, L.writeUint32)(e, t.length);
      for (let i = 0; i < t.length; i++)
        ((0, L.writeSignature)(e, 'slic'),
          (0, L.writeUint32)(e, t[i].id),
          (0, L.writeUnicodeString)(e, t[i].url));
    }
  );
  function Rf(e) {
    return { 'Top ': e.top, Left: e.left, Btom: e.bottom, Rght: e.right };
  }
  function Bf(e) {
    return { top: e['Top '], left: e.Left, bottom: e.Btom, right: e.Rght };
  }
  function ro(e, n) {
    return e[Math.max(0, Math.min(e.length - 1, n))];
  }
  var zf = ['autoGenerated', 'layer', 'userGenerated'],
    Nf = ['noImage', 'image'],
    oo = ['default'];
  ee(
    1050,
    e => (e.slices ? e.slices.length : 0),
    (e, n) => {
      let t = (0, O.readUint32)(e);
      if (t === 6) {
        n.slices || (n.slices = []);
        let i = (0, O.readInt32)(e),
          r = (0, O.readInt32)(e),
          o = (0, O.readInt32)(e),
          a = (0, O.readInt32)(e),
          s = (0, O.readUnicodeString)(e),
          c = (0, O.readUint32)(e);
        n.slices.push({
          bounds: { top: i, left: r, bottom: o, right: a },
          groupName: s,
          slices: [],
        });
        let l = n.slices[n.slices.length - 1].slices;
        for (let h = 0; h < c; h++) {
          let u = (0, O.readUint32)(e),
            d = (0, O.readUint32)(e),
            p = ro(zf, (0, O.readUint32)(e)),
            _ = p == 'layer' ? (0, O.readUint32)(e) : 0,
            m = (0, O.readUnicodeString)(e),
            g = ro(Nf, (0, O.readUint32)(e)),
            w = (0, O.readInt32)(e),
            y = (0, O.readInt32)(e),
            b = (0, O.readInt32)(e),
            I = (0, O.readInt32)(e),
            M = (0, O.readUnicodeString)(e),
            x = (0, O.readUnicodeString)(e),
            A = (0, O.readUnicodeString)(e),
            E = (0, O.readUnicodeString)(e),
            D = !!(0, O.readUint8)(e),
            C = (0, O.readUnicodeString)(e),
            N = ro(oo, (0, O.readUint32)(e)),
            z = ro(oo, (0, O.readUint32)(e)),
            H = (0, O.readUint8)(e),
            T = (0, O.readUint8)(e),
            $ = (0, O.readUint8)(e),
            Z = (0, O.readUint8)(e),
            se = H + T + $ + Z === 0 ? 'none' : H === 0 ? 'matte' : 'color';
          l.push({
            id: u,
            groupId: d,
            origin: p,
            associatedLayerId: _,
            name: m,
            target: x,
            message: A,
            altTag: E,
            cellTextIsHTML: D,
            cellText: C,
            horizontalAlignment: N,
            verticalAlignment: z,
            type: g,
            url: M,
            bounds: { top: y, left: w, bottom: I, right: b },
            backgroundColorType: se,
            backgroundColor: { r: T, g: $, b: Z, a: H },
          });
        }
        (0, re.readVersionAndDescriptor)(e).slices.forEach(h => {
          let u = l.find(d => h.sliceID == d.id);
          u &&
            ((u.topOutset = h.topOutset),
            (u.leftOutset = h.leftOutset),
            (u.bottomOutset = h.bottomOutset),
            (u.rightOutset = h.rightOutset));
        });
      } else if (t === 7 || t === 8) {
        let i = (0, re.readVersionAndDescriptor)(e);
        (n.slices || (n.slices = []),
          n.slices.push({
            groupName: i.baseName,
            bounds: Bf(i.bounds),
            slices: i.slices.map(r =>
              Object.assign(Object.assign({}, r['Nm  '] ? { name: r['Nm  '] } : {}), {
                id: r.sliceID,
                groupId: r.groupID,
                associatedLayerId: 0,
                origin: re.ESliceOrigin.decode(r.origin),
                type: re.ESliceType.decode(r.Type),
                bounds: Bf(r.bounds),
                url: r.url,
                target: r.null,
                message: r.Msge,
                altTag: r.altTag,
                cellTextIsHTML: r.cellTextIsHTML,
                cellText: r.cellText,
                horizontalAlignment: re.ESliceHorzAlign.decode(r.horzAlign),
                verticalAlignment: re.ESliceVertAlign.decode(r.vertAlign),
                backgroundColorType: re.ESliceBGColorType.decode(r.bgColorType),
                backgroundColor: r.bgColor
                  ? {
                      r: r.bgColor['Rd  '],
                      g: r.bgColor['Grn '],
                      b: r.bgColor['Bl  '],
                      a: r.bgColor.alpha,
                    }
                  : { r: 0, g: 0, b: 0, a: 0 },
                topOutset: r.topOutset || 0,
                leftOutset: r.leftOutset || 0,
                bottomOutset: r.bottomOutset || 0,
                rightOutset: r.rightOutset || 0,
              })
            ),
          }));
      } else throw new Error(`Invalid slices version (${t})`);
    },
    (e, n, t) => {
      let { bounds: i, groupName: r, slices: o } = n.slices[t];
      ((0, L.writeUint32)(e, 6),
        (0, L.writeInt32)(e, i.top),
        (0, L.writeInt32)(e, i.left),
        (0, L.writeInt32)(e, i.bottom),
        (0, L.writeInt32)(e, i.right),
        (0, L.writeUnicodeString)(e, r),
        (0, L.writeUint32)(e, o.length));
      for (let s = 0; s < o.length; s++) {
        let c = o[s],
          { a: l, r: f, g: h, b: u } = c.backgroundColor;
        (c.backgroundColorType === 'none'
          ? (l = f = h = u = 0)
          : c.backgroundColorType === 'matte' && ((l = 0), (f = h = u = 255)),
          (0, L.writeUint32)(e, c.id),
          (0, L.writeUint32)(e, c.groupId),
          (0, L.writeUint32)(e, zf.indexOf(c.origin)),
          c.origin === 'layer' && (0, L.writeUint32)(e, c.associatedLayerId),
          (0, L.writeUnicodeString)(e, c.name || ''),
          (0, L.writeUint32)(e, Nf.indexOf(c.type)),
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
          (0, L.writeUint32)(e, oo.indexOf(c.horizontalAlignment)),
          (0, L.writeUint32)(e, oo.indexOf(c.verticalAlignment)),
          (0, L.writeUint8)(e, l),
          (0, L.writeUint8)(e, f),
          (0, L.writeUint8)(e, h),
          (0, L.writeUint8)(e, u));
      }
      let a = { bounds: Rf(i), slices: [] };
      (o.forEach(s => {
        let c = Object.assign(
          Object.assign(
            {
              sliceID: s.id,
              groupID: s.groupId,
              origin: re.ESliceOrigin.encode(s.origin),
              Type: re.ESliceType.encode(s.type),
              bounds: Rf(s.bounds),
            },
            s.name ? { 'Nm  ': s.name } : {}
          ),
          {
            url: s.url,
            null: s.target,
            Msge: s.message,
            altTag: s.altTag,
            cellTextIsHTML: s.cellTextIsHTML,
            cellText: s.cellText,
            horzAlign: re.ESliceHorzAlign.encode(s.horizontalAlignment),
            vertAlign: re.ESliceVertAlign.encode(s.verticalAlignment),
            bgColorType: re.ESliceBGColorType.encode(s.backgroundColorType),
          }
        );
        if (s.backgroundColorType === 'color') {
          let { r: l, g: f, b: h, a: u } = s.backgroundColor;
          c.bgColor = { 'Rd  ': l, 'Grn ': f, 'Bl  ': h, alpha: u };
        }
        ((c.topOutset = s.topOutset || 0),
          (c.leftOutset = s.leftOutset || 0),
          (c.bottomOutset = s.bottomOutset || 0),
          (c.rightOutset = s.rightOutset || 0),
          a.slices.push(c));
      }),
        (0, re.writeVersionAndDescriptor)(e, '', 'null', a, 'slices'));
    }
  );
  ee(
    1064,
    e => e.pixelAspectRatio !== void 0,
    (e, n) => {
      if ((0, O.readUint32)(e) > 2) throw new Error('Invalid pixelAspectRatio version');
      n.pixelAspectRatio = { aspect: (0, O.readFloat64)(e) };
    },
    (e, n) => {
      ((0, L.writeUint32)(e, 2), (0, L.writeFloat64)(e, n.pixelAspectRatio.aspect));
    }
  );
  ee(
    1041,
    e => e.iccUntaggedProfile !== void 0,
    (e, n) => {
      n.iccUntaggedProfile = !!(0, O.readUint8)(e);
    },
    (e, n) => {
      (0, L.writeUint8)(e, n.iccUntaggedProfile ? 1 : 0);
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      1039,
      e => e._ir1039 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1039', t()), (n._ir1039 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1039);
      }
    );
  ee(
    1044,
    e => e.idsSeedNumber !== void 0,
    (e, n) => (n.idsSeedNumber = (0, O.readUint32)(e)),
    (e, n) => (0, L.writeUint32)(e, n.idsSeedNumber)
  );
  ee(
    1036,
    e => e.thumbnail !== void 0 || e.thumbnailRaw !== void 0,
    (e, n, t) => {
      let i = (0, O.readUint32)(e),
        r = (0, O.readUint32)(e),
        o = (0, O.readUint32)(e);
      ((0, O.readUint32)(e), (0, O.readUint32)(e), (0, O.readUint32)(e));
      let a = (0, O.readUint16)(e),
        s = (0, O.readUint16)(e);
      if (i !== 1 || a !== 24 || s !== 1) {
        (e.logMissingFeatures &&
          e.log(`Invalid thumbnail data (format: ${i}, bitsPerPixel: ${a}, planes: ${s})`),
          (0, O.skipBytes)(e, t()));
        return;
      }
      let c = t(),
        l = (0, O.readBytes)(e, c);
      e.useRawThumbnail
        ? (n.thumbnailRaw = { width: r, height: o, data: l })
        : l.byteLength && (n.thumbnail = (0, Te.createCanvasFromData)(l));
    },
    (e, n) => {
      var t;
      let i = 0,
        r = 0,
        o = new Uint8Array(0);
      if (n.thumbnailRaw)
        ((i = n.thumbnailRaw.width), (r = n.thumbnailRaw.height), (o = n.thumbnailRaw.data));
      else
        try {
          let h =
            (t = n.thumbnail.toDataURL('image/jpeg', 1)) === null || t === void 0
              ? void 0
              : t.substring(23);
          h && ((o = (0, Bm.toByteArray)(h)), (i = n.thumbnail.width), (r = n.thumbnail.height));
        } catch {}
      let a = 24,
        s = Math.floor((i * a + 31) / 32) * 4,
        c = 1,
        l = s * r * c,
        f = o.length;
      ((0, L.writeUint32)(e, 1),
        (0, L.writeUint32)(e, i),
        (0, L.writeUint32)(e, r),
        (0, L.writeUint32)(e, s),
        (0, L.writeUint32)(e, l),
        (0, L.writeUint32)(e, f),
        (0, L.writeUint16)(e, a),
        (0, L.writeUint16)(e, c),
        (0, L.writeBytes)(e, o));
    }
  );
  ee(
    1057,
    e => e.versionInfo !== void 0,
    (e, n, t) => {
      if ((0, O.readUint32)(e) !== 1) throw new Error('Invalid versionInfo version');
      ((n.versionInfo = {
        hasRealMergedData: !!(0, O.readUint8)(e),
        writerName: (0, O.readUnicodeString)(e),
        readerName: (0, O.readUnicodeString)(e),
        fileVersion: (0, O.readUint32)(e),
      }),
        (0, O.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.versionInfo;
      ((0, L.writeUint32)(e, 1),
        (0, L.writeUint8)(e, t.hasRealMergedData ? 1 : 0),
        (0, L.writeUnicodeString)(e, t.writerName),
        (0, L.writeUnicodeString)(e, t.readerName),
        (0, L.writeUint32)(e, t.fileVersion));
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      1058,
      e => e._ir1058 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1058', t()), (n._ir1058 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1058);
      }
    );
  ee(
    7e3,
    e => e.imageReadyVariables !== void 0,
    (e, n, t) => {
      n.imageReadyVariables = $a(e, t());
    },
    (e, n) => {
      Ha(e, n.imageReadyVariables);
    }
  );
  ee(
    7001,
    e => e.imageReadyDataSets !== void 0,
    (e, n, t) => {
      n.imageReadyDataSets = $a(e, t());
    },
    (e, n) => {
      Ha(e, n.imageReadyDataSets);
    }
  );
  ee(
    1088,
    e => e.pathSelectionState !== void 0,
    (e, n, t) => {
      let i = (0, re.readVersionAndDescriptor)(e);
      n.pathSelectionState = i.null;
    },
    (e, n) => {
      let t = { null: n.pathSelectionState };
      (0, re.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      1025,
      e => e._ir1025 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 1025', t()), (n._ir1025 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir1025);
      }
    );
  var jf = (0, Te.createEnum)('FrmD', 'auto', { auto: 'Auto', none: 'None', dispose: 'Disp' });
  ee(
    4e3,
    e => e.animations !== void 0,
    (e, n, t) => {
      let i = (0, O.readSignature)(e);
      if (i === 'mani')
        ((0, O.checkSignature)(e, 'IRFR'),
          (0, O.readSection)(e, 1, r => {
            for (; r() > 0;) {
              (0, O.checkSignature)(e, '8BIM');
              let o = (0, O.readSignature)(e);
              (0, O.readSection)(e, 1, a => {
                if (o === 'AnDs') {
                  let s = (0, re.readVersionAndDescriptor)(e);
                  n.animations = {
                    frames: s.FrIn.map(c => ({
                      id: c.FrID,
                      delay: (c.FrDl || 0) / 100,
                      dispose: c.FrDs ? jf.decode(c.FrDs) : 'auto',
                    })),
                    animations: s.FSts.map(c => ({
                      id: c.FsID,
                      frames: c.FsFr,
                      repeats: c.LCnt,
                      activeFrame: c.AFrm || 0,
                    })),
                  };
                } else if (o === 'Roll') {
                  let s = (0, O.readBytes)(e, a());
                  e.logDevFeatures && e.log('#4000 Roll', s);
                } else e.logMissingFeatures && e.log('Unhandled subsection in #4000', o);
              });
            }
          }));
      else if (i === 'mopt') {
        let r = (0, O.readBytes)(e, t());
        e.logDevFeatures && e.log('#4000 mopt', r);
      } else e.logMissingFeatures && e.log('Unhandled key in #4000:', i);
    },
    (e, n) => {
      n.animations &&
        ((0, L.writeSignature)(e, 'mani'),
        (0, L.writeSignature)(e, 'IRFR'),
        (0, L.writeSection)(e, 1, () => {
          ((0, L.writeSignature)(e, '8BIM'),
            (0, L.writeSignature)(e, 'AnDs'),
            (0, L.writeSection)(e, 1, () => {
              let t = { FrIn: [], FSts: [] };
              for (let i = 0; i < n.animations.frames.length; i++) {
                let r = n.animations.frames[i],
                  o = { FrID: r.id };
                (r.delay && (o.FrDl = (r.delay * 100) | 0),
                  (o.FrDs = jf.encode(r.dispose)),
                  t.FrIn.push(o));
              }
              for (let i = 0; i < n.animations.animations.length; i++) {
                let r = n.animations.animations[i],
                  o = { FsID: r.id, AFrm: r.activeFrame | 0, FsFr: r.frames, LCnt: r.repeats | 0 };
                t.FSts.push(o);
              }
              (0, re.writeVersionAndDescriptor)(e, '', 'null', t);
            }));
        }));
    }
  );
  Te.MOCK_HANDLERS &&
    ee(
      4001,
      e => e._ir4001 !== void 0,
      (e, n, t) => {
        if (Te.MOCK_HANDLERS) {
          (dt && console.log('image resource 4001', t()), (n._ir4001 = (0, O.readBytes)(e, t())));
          return;
        }
        let i = (0, O.readSignature)(e);
        if (i === 'mfri') {
          if ((0, O.readUint32)(e) !== 2) throw new Error('Invalid mfri version');
          let o = (0, O.readUint32)(e),
            a = (0, O.readBytes)(e, o);
          e.logDevFeatures && e.log('mfri', a);
        } else if (i === 'mset') {
          let r = (0, re.readVersionAndDescriptor)(e);
          e.logDevFeatures && e.log('mset', r);
        } else e.logMissingFeatures && e.log('Unhandled key in #4001', i);
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir4001);
      }
    );
  Te.MOCK_HANDLERS &&
    ee(
      4002,
      e => e._ir4002 !== void 0,
      (e, n, t) => {
        (dt && console.log('image resource 4002', t()), (n._ir4002 = (0, O.readBytes)(e, t())));
      },
      (e, n) => {
        (0, L.writeBytes)(e, n._ir4002);
      }
    );
});
var dn = he(J => {
  'use strict';
  var Vm =
    (J && J.__rest) ||
    function (e, n) {
      var t = {};
      for (var i in e)
        Object.prototype.hasOwnProperty.call(e, i) && n.indexOf(i) < 0 && (t[i] = e[i]);
      if (e != null && typeof Object.getOwnPropertySymbols == 'function')
        for (var r = 0, i = Object.getOwnPropertySymbols(e); r < i.length; r++)
          n.indexOf(i[r]) < 0 &&
            Object.prototype.propertyIsEnumerable.call(e, i[r]) &&
            (t[i[r]] = e[i[r]]);
      return t;
    };
  Object.defineProperty(J, '__esModule', { value: !0 });
  J.supportedColorModes = void 0;
  J.createReader = uo;
  J.warnOrThrow = co;
  J.readUint8 = ke;
  J.peekUint8 = Hf;
  J.readInt16 = gn;
  J.readUint16 = pe;
  J.readUint16LE = Zf;
  J.readInt32 = Ge;
  J.readInt32LE = Xm;
  J.readUint32 = xe;
  J.readFloat32 = Km;
  J.readFloat64 = Wa;
  J.readFixedPoint32 = Wm;
  J.readFixedPointPath32 = Ym;
  J.readBytes = Ut;
  J.readSignature = qi;
  J.validSignatureAt = Xf;
  J.readPascalString = ho;
  J.readUnicodeString = Kf;
  J.readUnicodeStringWithLength = Wf;
  J.readUnicodeStringWithLengthLE = qm;
  J.readAsciiString = Jm;
  J.skipBytes = Fe;
  J.checkSignature = es;
  J.readPsd = e1;
  J.readLayerInfo = qf;
  J.getCompositeImageData = Jf;
  J.getCompositeCanvas = o1;
  J.getLayerImageData = Qf;
  J.getLayerMaskImageData = eu;
  J.getLayerRealMaskImageData = tu;
  J.getLayerCanvas = a1;
  J.getLayerMaskCanvas = s1;
  J.getLayerRealMaskCanvas = l1;
  J.decodeLayerPixels = c1;
  J.readGlobalLayerMaskInfo = iu;
  J.readAdditionalLayerInfo = ts;
  J.readDataZip = Qa;
  J.readDataRLE = pn;
  J.readSection = xt;
  J.readColor = p1;
  J.readPattern = g1;
  var Gm = Ua(),
    Re = un(),
    $m = go(),
    Hm = Za();
  J.supportedColorModes = [0, 1, 3, 2];
  var Zm = [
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
  function lo(e) {
    let n = e.width * e.height * 4;
    for (let t = 0; t < n; t += 4) {
      let i = e.data[t];
      ((e.data[t + 1] = i), (e.data[t + 2] = i));
    }
  }
  function uo(e, n, t) {
    return {
      view: new DataView(e, n, t),
      offset: 0,
      strict: !1,
      debug: !1,
      large: !1,
      globalAlpha: !1,
      log: console.log,
    };
  }
  function co(e, n) {
    if (e.strict) throw new Error(n);
    e.debug && e.log(n);
  }
  function ke(e) {
    return ((e.offset += 1), e.view.getUint8(e.offset - 1));
  }
  function Hf(e) {
    return e.view.getUint8(e.offset);
  }
  function gn(e) {
    return ((e.offset += 2), e.view.getInt16(e.offset - 2, !1));
  }
  function pe(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !1));
  }
  function Zf(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !0));
  }
  function Ge(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !1));
  }
  function Xm(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !0));
  }
  function xe(e) {
    return ((e.offset += 4), e.view.getUint32(e.offset - 4, !1));
  }
  function Km(e) {
    return ((e.offset += 4), e.view.getFloat32(e.offset - 4, !1));
  }
  function Wa(e) {
    return ((e.offset += 8), e.view.getFloat64(e.offset - 8, !1));
  }
  function Wm(e) {
    return Ge(e) / 65536;
  }
  function Ym(e) {
    return Ge(e) / (1 << 24);
  }
  function Ut(e, n) {
    let t = e.view.byteOffset + e.offset;
    if (((e.offset += n), t + n > e.view.buffer.byteLength)) {
      if ((co(e, 'Reading bytes exceeding buffer length'), n > 100 * 1024 * 1024))
        throw new Error('Reading past end of file');
      let i = new Uint8Array(n),
        r = Math.min(n, e.view.byteLength - t);
      return (r > 0 && i.set(new Uint8Array(e.view.buffer, t, r)), i);
    } else return new Uint8Array(e.view.buffer, t, n);
  }
  function qi(e) {
    return Yf(e, 4);
  }
  function Xf(e, n) {
    let t =
      String.fromCharCode(e.view.getUint8(n)) +
      String.fromCharCode(e.view.getUint8(n + 1)) +
      String.fromCharCode(e.view.getUint8(n + 2)) +
      String.fromCharCode(e.view.getUint8(n + 3));
    return t == '8BIM' || t == '8B64';
  }
  function ho(e, n) {
    let t = ke(e),
      i = t ? Yf(e, t) : '';
    for (; ++t % n;) e.offset++;
    return i;
  }
  function Kf(e) {
    let n = xe(e);
    return Wf(e, n);
  }
  function Wf(e, n) {
    let t = '';
    for (; n--;) {
      let i = pe(e);
      (i || n > 0) && (t += String.fromCharCode(i));
    }
    return t;
  }
  function qm(e, n) {
    let t = '';
    for (; n--;) {
      let i = Zf(e);
      (i || n > 0) && (t += String.fromCharCode(i));
    }
    return t;
  }
  function Jm(e, n) {
    let t = '';
    for (; n--;) t += String.fromCharCode(ke(e));
    return t;
  }
  function Fe(e, n) {
    e.offset += n;
  }
  function es(e, n, t) {
    let i = e.offset,
      r = qi(e);
    if (r !== n && r !== t) throw new Error(`Invalid signature: '${r}' at 0x${i.toString(16)}`);
  }
  function Yf(e, n) {
    let t = Ut(e, n),
      i = '';
    for (let r = 0; r < t.length; r++) i += String.fromCharCode(t[r]);
    return i;
  }
  function Qm(e) {
    return e === '8BIM' || e === 'MeSa' || e === 'AgHg' || e === 'PHUT' || e === 'DCSR';
  }
  function e1(e, n = {}) {
    var t;
    es(e, '8BPS');
    let i = pe(e);
    if (i !== 1 && i !== 2) throw new Error(`Invalid PSD file version: ${i}`);
    Fe(e, 6);
    let r = pe(e),
      o = xe(e),
      a = xe(e),
      s = pe(e),
      c = pe(e),
      l = i === 1 ? 3e4 : 3e5;
    if (a > l || o > l) throw new Error(`Invalid size: ${a}x${o}`);
    if (r > 16) throw new Error(`Invalid channel count: ${r}`);
    if (![1, 8, 16, 32].includes(s)) throw new Error(`Invalid bitsPerChannel: ${s}`);
    if (J.supportedColorModes.indexOf(c) === -1)
      throw new Error(`Color mode not supported: ${(t = Zm[c]) !== null && t !== void 0 ? t : c}`);
    let f = { width: a, height: o, channels: r, bitsPerChannel: s, colorMode: c };
    (Object.assign(e, n),
      (e.large = i === 2),
      (e.globalAlpha = !1),
      'totalMemoryLimit' in e || (e.totalMemoryLimit = 2 * 1024 * 1024 * 1024),
      xt(e, 1, g => {
        if (g()) {
          if (c === 2) {
            if (g() != 768) throw new Error('Invalid color palette size');
            f.palette = [];
            for (let w = 0; w < 256; w++) f.palette.push({ r: ke(e), g: 0, b: 0 });
            for (let w = 0; w < 256; w++) f.palette[w].g = ke(e);
            for (let w = 0; w < 256; w++) f.palette[w].b = ke(e);
          }
          Fe(e, g());
        }
      }));
    let h = {};
    xt(e, 1, g => {
      for (; g() > 0;) {
        ru(e, Qm);
        let w = pe(e);
        (ho(e, 2),
          xt(e, 2, y => {
            let b = Hm.resourceHandlersMap[w],
              I = w === 1036 && !!e.skipThumbnail;
            if (b && !I)
              try {
                b.read(e, h, y);
              } catch (M) {
                if (e.throwForMissingFeatures) throw M;
                Fe(e, y());
              }
            else Fe(e, y());
          }));
      }
    });
    let { layersGroup: u, layerGroupsEnabledId: d } = h,
      p = Vm(h, ['layersGroup', 'layerGroupsEnabledId']);
    (Object.keys(p).length && (f.imageResources = p),
      xt(
        e,
        1,
        g => {
          if (
            (xt(
              e,
              2,
              w => {
                (qf(e, f, h), Fe(e, w()));
              },
              void 0,
              e.large
            ),
            g() > 0)
          ) {
            let w = iu(e);
            w && (f.globalLayerMaskInfo = w);
          } else Fe(e, g());
          for (; g() > 0;) {
            for (; g() && Hf(e) === 0;) Fe(e, 1);
            g() >= 12 ? ts(e, f, f, h) : Fe(e, g());
          }
        },
        void 0,
        e.large
      ));
    let _ = f.children && f.children.length;
    if (!(e.skipCompositeImageData && (e.skipLayerImageData || _)))
      if (e.useRawData)
        f.rawCompositeData = new Uint8Array(e.view.buffer, e.view.byteOffset + e.offset);
      else {
        let g = ou(e, f);
        e.useImageData ? (f.imageData = g) : (f.canvas = (0, Re.imageDataToCanvas)(g));
      }
    return f;
  }
  function qf(e, n, t) {
    var i, r;
    let { layersGroup: o = [], layerGroupsEnabledId: a = [] } = t,
      s = gn(e);
    s < 0 && ((e.globalAlpha = !0), (s = -s));
    let c = [],
      l = [];
    for (let h = 0; h < s; h++) {
      let { layer: u, channels: d } = t1(e, n, t);
      (o[h] !== void 0 && (u.linkGroup = o[h]),
        a[h] !== void 0 && (u.linkGroupEnabled = !!a[h]),
        c.push(u),
        l.push(d));
    }
    for (let h = 0; h < s; h++) r1(e, n, c[h], l[h]);
    n.children || (n.children = []);
    let f = [n];
    for (let h = c.length - 1; h >= 0; h--) {
      let u = c[h],
        d = u.sectionDivider ? u.sectionDivider.type : 0;
      d === 1 || d === 2
        ? ((u.opened = d === 1),
          (u.children = []),
          !((i = u.sectionDivider) === null || i === void 0) &&
            i.key &&
            (u.blendMode =
              (r = Re.toBlendMode[u.sectionDivider.key]) !== null && r !== void 0
                ? r
                : u.blendMode),
          f[f.length - 1].children.unshift(u),
          f.push(u))
        : d === 3
          ? f.pop()
          : f[f.length - 1].children.unshift(u);
    }
  }
  function t1(e, n, t) {
    let i = {};
    if (((i.top = Ge(e)), (i.left = Ge(e)), (i.bottom = Ge(e)), (i.right = Ge(e)), !Ya(i, e)))
      throw new Error('Invalid layer size');
    let r = pe(e),
      o = [];
    for (let c = 0; c < r; c++) {
      let l = gn(e),
        f = xe(e);
      if (e.large) {
        if (f !== 0) throw new Error('Sizes larger than 4GB are not supported');
        f = xe(e);
      }
      o.push({ id: l, length: f });
    }
    es(e, '8BIM');
    let a = qi(e);
    if (!Re.toBlendMode[a]) throw new Error(`Invalid blend mode: '${a}'`);
    ((i.blendMode = Re.toBlendMode[a]), (i.opacity = ke(e) / 255), (i.clipping = ke(e) === 1));
    let s = ke(e);
    return (
      (i.transparencyProtected = (s & 1) !== 0),
      (i.hidden = (s & 2) !== 0),
      s & 32 && (i.effectsOpen = !0),
      Fe(e, 1),
      xt(e, 1, c => {
        n1(e, i);
        let l = i1(e);
        for (l && (i.blendingRanges = l), i.name = ho(e, 1); c() > 4 && !Xf(e, e.offset);)
          e.offset++;
        for (; c() >= 12;) ts(e, i, n, t);
        Fe(e, c());
      }),
      { layer: i, channels: o }
    );
  }
  function Ya(e, n) {
    let t = (e.right || 0) - (e.left || 0),
      i = (e.bottom || 0) - (e.top || 0),
      r = n.large ? 3e5 : 3e4;
    return t >= 0 && i >= 0 && t <= r && i <= r;
  }
  function n1(e, n) {
    return xt(e, 1, t => {
      if (!t()) return;
      let i = {};
      if (
        ((n.mask = i),
        (i.top = Ge(e)),
        (i.left = Ge(e)),
        (i.bottom = Ge(e)),
        (i.right = Ge(e)),
        !Ya(i, e))
      )
        throw new Error('Invalid mask size');
      i.defaultColor = ke(e);
      let r = ke(e);
      if (
        ((i.positionRelativeToLayer = (r & 1) !== 0),
        (i.disabled = (r & 2) !== 0),
        (i.fromVectorData = (r & 8) !== 0),
        t() >= 18)
      ) {
        let o = {};
        n.realMask = o;
        let a = ke(e);
        if (
          ((o.positionRelativeToLayer = (a & 1) !== 0),
          (o.disabled = (a & 2) !== 0),
          (o.fromVectorData = (a & 8) !== 0),
          (o.defaultColor = ke(e)),
          (o.top = Ge(e)),
          (o.left = Ge(e)),
          (o.bottom = Ge(e)),
          (o.right = Ge(e)),
          !Ya(o, e))
        )
          throw new Error('Invalid realMask size');
      }
      if (r & 16) {
        let o = ke(e);
        (o & 1 && (i.userMaskDensity = ke(e) / 255),
          o & 2 && (i.userMaskFeather = Wa(e)),
          o & 4 && (i.vectorMaskDensity = ke(e) / 255),
          o & 8 && (i.vectorMaskFeather = Wa(e)));
      }
      Fe(e, t());
    });
  }
  function so(e) {
    return [ke(e), ke(e), ke(e), ke(e)];
  }
  function i1(e) {
    return xt(e, 1, n => {
      let t = so(e),
        i = so(e),
        r = [];
      for (; n() > 0;) {
        let o = so(e),
          a = so(e);
        r.push({ sourceRange: o, destRange: a });
      }
      return { compositeGrayBlendSource: t, compositeGraphBlendDestinationRange: i, ranges: r };
    });
  }
  function r1(e, n, t, i) {
    if (e.skipLayerImageData) return;
    let { colorMode: r = 3, bitsPerChannel: o = 8 } = n;
    t.rawData = { colorMode: r, bitsPerChannel: o, channels: [], large: e.large };
    for (let a of i) {
      let s = e.offset,
        c = 0,
        l;
      if (a.length === 1) throw new Error('Invalid channel length');
      if (a.length) {
        if (
          ((c = pe(e)),
          c > 3 && ((e.offset -= 1), (c = pe(e))),
          c > 3 && ((e.offset -= 3), (c = pe(e))),
          c > 3)
        )
          throw new Error(`Invalid compression: ${c}`);
        a.length > 2 && (l = Ut(e, a.length - 2));
      }
      ((e.offset = s + a.length), t.rawData.channels.push({ id: a.id, compression: c, data: l }));
    }
    e.useRawData || nu(t, e);
  }
  function Vf({ data: e }, n) {
    let t = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255,
      i = (n ? 4 : 3) | 0,
      r = e.length | 0,
      o = (n ? 5 : 4) | 0;
    for (let a = i; a < r; a = (a + o) | 0) e[a] = t;
  }
  function Jf(e) {
    let n = e.rawCompositeData;
    if (!n) return;
    let t = uo(n.buffer, n.byteOffset, n.byteLength);
    return ou(t, e);
  }
  function o1(e) {
    return po(Jf(e));
  }
  function Qf(e) {
    return fi(e, nt.Layer, !1, void 0);
  }
  function eu(e) {
    return fi(e, nt.Mask, !1, void 0);
  }
  function tu(e) {
    return fi(e, nt.RealMask, !1, void 0);
  }
  function a1(e) {
    return po(Qf(e));
  }
  function s1(e) {
    return po(eu(e));
  }
  function l1(e) {
    return po(tu(e));
  }
  function po(e) {
    return e && (0, Re.imageDataToCanvas)(e);
  }
  function Xa(e, n, t) {
    n && (t ? (e.imageData = n) : (e.canvas = (0, Re.imageDataToCanvas)(n)));
  }
  function c1(e, n) {
    nu(e, { useImageData: n });
  }
  function nu(e, n) {
    var t, i, r;
    let { throwForMissingFeatures: o, useImageData: a } = n,
      s = fi(e, nt.Layer, o, n.totalMemoryLimit);
    if (
      (Xa(e, s, a),
      n.totalMemoryLimit !== void 0 &&
        (n.totalMemoryLimit -= (t = s?.data.byteLength) !== null && t !== void 0 ? t : 0),
      e.mask)
    ) {
      let c = fi(e, nt.Mask, o, n.totalMemoryLimit);
      (Xa(e.mask, c, a),
        n.totalMemoryLimit !== void 0 &&
          (n.totalMemoryLimit -= (i = c?.data.byteLength) !== null && i !== void 0 ? i : 0));
    }
    if (e.realMask) {
      let c = fi(e, nt.RealMask, o, n.totalMemoryLimit);
      (Xa(e.realMask, c, a),
        n.totalMemoryLimit !== void 0 &&
          (n.totalMemoryLimit -= (r = c?.data.byteLength) !== null && r !== void 0 ? r : 0));
    }
    delete e.rawData;
  }
  var nt;
  (function (e) {
    ((e[(e.Layer = 0)] = 'Layer'), (e[(e.Mask = 1)] = 'Mask'), (e[(e.RealMask = 2)] = 'RealMask'));
  })(nt || (nt = {}));
  function fi(e, n, t, i) {
    if (!e.rawData) return;
    let { colorMode: r, bitsPerChannel: o, channels: a, large: s } = e.rawData,
      c = Math.max(0, (e.right || 0) - (e.left || 0)),
      l = Math.max(0, (e.bottom || 0) - (e.top || 0)),
      f = r === 4,
      h,
      u,
      d = !1;
    if (c && l && n === nt.Layer)
      if (f) {
        if (o !== 8) throw new Error('bitsPerChannel Not supproted');
        h = { width: c, height: l, data: new Uint8ClampedArray(c * l * 5) };
      } else h = qa(c, l, o, 4, i);
    Re.RAW_IMAGE_DATA && ((e.imageDataRaw = []), (e.imageDataRawCompression = []));
    for (let { id: p, compression: _, data: m } of a) {
      if (!m) continue;
      let g = uo(m.buffer, m.byteOffset, m.byteLength);
      if (p === -2 || p === -3) {
        if ((p === -2 && n !== nt.Mask) || (p === -3 && n !== nt.RealMask)) continue;
        let w = p === -2 ? e.mask : e.realMask;
        if (!w) throw new Error(`Missing layer ${p === -2 ? 'mask' : 'real mask'} data`);
        let y = Math.max(0, (w.right || 0) - (w.left || 0)),
          b = Math.max(0, (w.bottom || 0) - (w.top || 0));
        y &&
          b &&
          ((u = qa(y, b, o, 4, i)),
          Gf(g, m.byteLength, u, _, y, b, o, 0, s, 4),
          Re.RAW_IMAGE_DATA &&
            (p === -2
              ? ((e.maskDataRawCompression = _), (e.maskDataRaw = m))
              : ((e.realMaskDataRawCompression = _), (e.realMaskDataRaw = m))),
          lo(u),
          Vf(u, !1));
      } else {
        if (n !== nt.Layer) continue;
        let w = (0, Re.offsetForChannel)(p, f),
          y = h;
        if (w < 0 && ((y = void 0), t)) throw new Error(`Channel not supported: ${p}`);
        (Gf(g, m.byteLength, y, _, c, l, o, w, s, f ? 5 : 4),
          Re.RAW_IMAGE_DATA && ((e.imageDataRawCompression[p] = _), (e.imageDataRaw[p] = m)),
          y && r === 1 && lo(y));
      }
      p === -1 && (d = !0);
    }
    if (h && (d || Vf(h, f), f)) {
      let p = h;
      ((h = (0, Re.createImageData)(p.width, p.height)), au(p, h, !1));
    }
    return n === nt.Layer ? h : u;
  }
  function Gf(e, n, t, i, r, o, a, s, c, l) {
    if (n)
      if (i === 0) {
        n !== r * o * Math.floor(a / 8) &&
          e.log(`Invalid length (${n}, ${r * o * Math.floor(a / 8)})`);
        let f = Ut(e, n);
        lu(f, t, a, l, s);
      } else if (i === 1) pn(e, t, r, o, a, l, [s], c);
      else if (i === 2) {
        let f = Ut(e, n);
        Qa(f, t, r, o, a, l, s, !1);
      } else if (i === 3) {
        let f = Ut(e, n);
        Qa(f, t, r, o, a, l, s, !0);
      } else throw new Error(`Invalid Compression type: ${i}`);
  }
  function iu(e) {
    return xt(e, 1, n => {
      if (!n()) return;
      let t = pe(e),
        i = pe(e),
        r = pe(e),
        o = pe(e),
        a = pe(e),
        s = pe(e) / 255,
        c = ke(e);
      return (
        Fe(e, n()),
        {
          overlayColorSpace: t,
          colorSpace1: i,
          colorSpace2: r,
          colorSpace3: o,
          colorSpace4: a,
          opacity: s,
          kind: c,
        }
      );
    });
  }
  var f1 = [0, 1, -1, 2, -2, 3, -3, 4, -4];
  function ru(e, n) {
    let t = e.offset,
      i = '';
    for (let r of f1) {
      try {
        ((e.offset = t + r), (i = qi(e)));
      } catch {}
      if (n(i)) break;
    }
    if (!n(i)) throw new Error(`Invalid signature: '${i}' at 0x${t.toString(16)}`);
    return i;
  }
  function u1(e) {
    return e === '8BIM' || e === '8B64';
  }
  function ts(e, n, t, i) {
    let r = ru(e, u1),
      o = qi(e),
      a = r === '8B64' || (e.large && Re.largeAdditionalInfoKeys.indexOf(o) !== -1);
    xt(
      e,
      2,
      s => {
        let c = $m.infoHandlersMap[o];
        if (c)
          try {
            c.read(e, n, s, t, i);
          } catch (l) {
            if (e.throwForMissingFeatures) throw l;
          }
        else (e.logMissingFeatures && e.log(`Unhandled additional info: ${o}`), Fe(e, s()));
        s() &&
          (e.logMissingFeatures && e.log(`Unread ${s()} bytes left for additional info: ${o}`),
          Fe(e, s()));
      },
      !1,
      a
    );
  }
  function qa(e, n, t, i, r) {
    let o = e * n * i * Math.max(1, t / 8);
    if (r !== void 0 && o > r) throw new Error('Exceeded memory limit');
    if (t === 1 || t === 8)
      return i === 4
        ? (0, Re.createImageData)(e, n)
        : { width: e, height: n, data: new Uint8ClampedArray(e * n * i) };
    if (t === 16) return { width: e, height: n, data: new Uint16Array(e * n * i) };
    if (t === 32) return { width: e, height: n, data: new Float32Array(e * n * i) };
    throw new Error(`Invalid bitDepth (${t})`);
  }
  function ou(e, n) {
    var t;
    let i = pe(e),
      r = (t = n.bitsPerChannel) !== null && t !== void 0 ? t : 8;
    if (J.supportedColorModes.indexOf(n.colorMode) === -1)
      throw new Error(`Color mode not supported: ${n.colorMode}`);
    if (i !== 0 && i !== 1) throw new Error(`Compression type not supported: ${i}`);
    let o = qa(n.width, n.height, r, 4, e.totalMemoryLimit);
    switch (
      (e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit -= o.data.byteLength),
      (0, Re.resetImageData)(o),
      n.colorMode)
    ) {
      case 0: {
        if (r !== 1) throw new Error('Invalid bitsPerChannel for bitmap color mode');
        let a;
        if (i === 0) a = Ut(e, Math.ceil(n.width / 8) * n.height);
        else if (i === 1)
          ((a = new Uint8Array(n.width * n.height)),
            pn(
              e,
              { data: a, width: n.width, height: n.height },
              n.width,
              n.height,
              8,
              1,
              [0],
              e.large
            ));
        else throw new Error(`Compression not supported: ${i}`);
        (0, Re.decodeBitmap)(a, o.data, n.width, n.height);
        break;
      }
      case 3:
      case 1: {
        let a = n.colorMode === 1 ? [0] : [0, 1, 2];
        if (n.channels && n.channels > 3) for (let s = 3; s < n.channels; s++) a.push(s);
        else e.globalAlpha && a.push(3);
        if (i === 0)
          for (let s = 0; s < a.length; s++) {
            let c = Ut(e, n.width * n.height * Math.floor(r / 8));
            lu(c, o, r, 4, a[s]);
          }
        else if (i === 1) {
          let s = e.offset;
          (pn(e, o, n.width, n.height, r, 4, a, e.large),
            Re.RAW_IMAGE_DATA &&
              (n.imageDataRaw = new Uint8Array(
                e.view.buffer,
                e.view.byteOffset + s,
                e.offset - s
              )));
        } else throw new Error(`Compression not supported: ${i}`);
        n.colorMode === 1 && lo(o);
        break;
      }
      case 2: {
        if (r !== 8) throw new Error('bitsPerChannel Not supproted');
        if (n.channels !== 1) throw new Error('Invalid channel count');
        if (!n.palette) throw new Error('Missing color palette');
        if (i === 0) throw new Error(`Compression not supported: ${i}`);
        if (i === 1) {
          let a = { width: o.width, height: o.height, data: new Uint8Array(o.width * o.height) };
          (pn(e, a, n.width, n.height, r, 1, [0], e.large), d1(a, o, n.palette));
        } else throw new Error(`Compression not supported: ${i}`);
        break;
      }
      case 4: {
        if (r !== 8) throw new Error('bitsPerChannel Not supproted');
        if (n.channels !== 4) throw new Error('Invalid channel count');
        let a = [0, 1, 2, 3];
        if ((e.globalAlpha && a.push(4), i === 0))
          throw new Error(`Compression not supported: ${i}`);
        if (i === 1) {
          let s = {
              width: o.width,
              height: o.height,
              data: new Uint8Array(o.width * o.height * 5),
            },
            c = e.offset;
          (pn(e, s, n.width, n.height, r, 5, a, e.large),
            au(s, o, !0),
            Re.RAW_IMAGE_DATA &&
              (n.imageDataRaw = new Uint8Array(
                e.view.buffer,
                e.view.byteOffset + c,
                e.offset - c
              )));
        } else throw new Error(`Compression not supported: ${i}`);
        break;
      }
      default:
        throw new Error(`Color mode not supported: ${n.colorMode}`);
    }
    if (e.globalAlpha) {
      if (n.bitsPerChannel !== 8) throw new Error('bitsPerChannel Not supproted');
      let a = o.data,
        s = o.width * o.height * 4;
      for (let c = 0; c < s; c += 4) {
        let l = a[c + 3];
        if (l != 0 && l != 255) {
          let h = 1 / (l / 255),
            u = 255 * (1 - h);
          ((a[c + 0] = a[c + 0] * h + u),
            (a[c + 1] = a[c + 1] * h + u),
            (a[c + 2] = a[c + 2] * h + u));
        }
      }
    }
    return o;
  }
  function au(e, n, t) {
    let i = n.width * n.height * 4,
      r = e.data,
      o = n.data;
    for (let a = 0, s = 0; s < i; a += 5, s += 4) {
      let c = r[a],
        l = r[a + 1],
        f = r[a + 2],
        h = r[a + 3];
      ((o[s] = (((c * h) | 0) / 255) | 0),
        (o[s + 1] = (((l * h) | 0) / 255) | 0),
        (o[s + 2] = (((f * h) | 0) / 255) | 0),
        (o[s + 3] = t ? 255 - r[a + 4] : r[a + 4]));
    }
  }
  function d1(e, n, t) {
    let i = e.width * e.height,
      r = e.data,
      o = n.data;
    for (let a = 0, s = 0; a < i; a++, s += 4) {
      let c = t[r[a]];
      ((o[s + 0] = c.r), (o[s + 1] = c.g), (o[s + 2] = c.b), (o[s + 3] = 255));
    }
  }
  function h1(e, n) {
    if (e.byteLength / e.length !== n.byteLength / n.length) throw new Error('Invalid array types');
  }
  function su(e, n) {
    if (n === 8) return e;
    if (n === 16) {
      for (let t = 0; t < e.byteLength; t += 2) {
        let i = e[t];
        ((e[t] = e[t + 1]), (e[t + 1] = i));
      }
      if (e.byteOffset % 2) {
        let t = new Uint16Array(e.byteLength / 2);
        return (new Uint8Array(t.buffer, t.byteOffset, t.byteLength).set(e), t);
      } else return new Uint16Array(e.buffer, e.byteOffset, e.byteLength / 2);
    } else if (n === 32)
      if (e.byteOffset % 4) {
        let t = new Float32Array(e.byteLength / 4);
        return (new Uint8Array(t.buffer, t.byteOffset, t.byteLength).set(e), t);
      } else return new Float32Array(e.buffer, e.byteOffset, e.byteLength / 4);
    else throw new Error(`Invalid bitDepth (${n})`);
  }
  function Ja(e, n, t, i) {
    h1(e.data, n);
    let r = e.width * e.height,
      o = e.data;
    for (let a = 0, s = t | 0; a < r; a++, s = (s + i) | 0) o[s] = n[a];
  }
  function lu(e, n, t, i, r) {
    if (t == 32)
      for (let a = 0; a < e.byteLength; a += 4) {
        let s = e[a + 0],
          c = e[a + 1],
          l = e[a + 2],
          f = e[a + 3];
        ((e[a + 0] = f), (e[a + 1] = l), (e[a + 2] = c), (e[a + 3] = s));
      }
    let o = su(e, t);
    n && r < i && Ja(n, o, r, i);
  }
  function Ka(e, n, t, i) {
    for (let r = 0; r < t; r++) {
      let o = r * n;
      for (let a = 1, s = o + 1; a < n; a++, s++) e[s] = (e[s - 1] + e[s]) % i;
    }
  }
  function Qa(e, n, t, i, r, o, a, s) {
    let c = (0, Gm.inflate)(e);
    if (n && a < o) {
      let l = su(c, r);
      if (r === 8) (s && Ka(c, t, i, 256), Ja(n, c, a, o));
      else if (r === 16) (s && Ka(l, t, i, 65536), Ja(n, l, a, o));
      else if (r === 32) {
        s && Ka(c, t * 4, i, 256);
        let f = a,
          h = new Uint32Array(n.data.buffer, n.data.byteOffset, n.data.length);
        for (let u = 0; u < i; u++) {
          let d = t * 4 * u;
          for (let p = 0; p < t; p++, d++, f += o) {
            let _ = d + t,
              m = _ + t,
              g = m + t;
            h[f] = ((c[d] << 24) | (c[_] << 16) | (c[m] << 8) | c[g]) >>> 0;
          }
        }
      } else throw new Error('Invalid bitDepth');
    }
  }
  function pn(e, n, t, i, r, o, a, s) {
    let c = n && n.data,
      l;
    if (s) {
      (fo(e, a.length * i * 4), (l = new Uint32Array(a.length * i)));
      for (let h = 0, u = 0; h < a.length; h++) for (let d = 0; d < i; d++, u++) l[u] = xe(e);
    } else {
      (fo(e, a.length * i * 2), (l = new Uint16Array(a.length * i)));
      for (let h = 0, u = 0; h < a.length; h++) for (let d = 0; d < i; d++, u++) l[u] = pe(e);
    }
    let f = (o - 1) | 0;
    for (let h = 0, u = 0; h < a.length; h++) {
      let d = a[h] | 0,
        p = h > f || d > f;
      if (!c || p) for (let _ = 0; _ < i; _++, u++) Fe(e, l[u]);
      else
        for (let _ = 0, m = d | 0; _ < i; _++, u++) {
          let g = l[u],
            w = Ut(e, g);
          for (let y = 0, b = 0; y < g; y++) {
            let I = w[y];
            if (I > 128) {
              let M = w[++y];
              I = (256 - I) | 0;
              for (let x = 0; x <= I && b < t; x = (x + 1) | 0, b = (b + 1) | 0)
                ((c[m] = M), (m = (m + o) | 0));
            } else if (I < 128)
              for (let M = 0; M <= I && b < t; M = (M + 1) | 0, b = (b + 1) | 0)
                ((c[m] = w[++y]), (m = (m + o) | 0));
          }
        }
    }
    cu(e, l.byteLength);
  }
  function xt(e, n, t, i = !0, r = !1) {
    let o = xe(e);
    if (r) {
      if (o !== 0) throw new Error('Sizes larger than 4GB are not supported');
      o = xe(e);
    }
    if (o <= 0 && i) return;
    let a = e.offset + o;
    if (a > e.view.byteLength) throw new Error('Section exceeds file size');
    let s = t(() => a - e.offset);
    for (
      e.offset !== a &&
      (e.offset > a ? co(e, 'Exceeded section limits') : co(e, 'Unread section data'));
      o % n;
    )
      (o++, a++);
    return ((e.offset = a), s);
  }
  function p1(e) {
    switch (pe(e)) {
      case 0: {
        let t = pe(e) / 257,
          i = pe(e) / 257,
          r = pe(e) / 257;
        return (Fe(e, 2), { r: t, g: i, b: r });
      }
      case 1: {
        let t = pe(e) / 65535,
          i = pe(e) / 65535,
          r = pe(e) / 65535;
        return (Fe(e, 2), { h: t, s: i, b: r });
      }
      case 2: {
        let t = pe(e) / 257,
          i = pe(e) / 257,
          r = pe(e) / 257,
          o = pe(e) / 257;
        return { c: t, m: i, y: r, k: o };
      }
      case 7: {
        let t = gn(e) / 1e4,
          i = gn(e),
          r = gn(e),
          o = i < 0 ? i / 12800 : i / 12700,
          a = r < 0 ? r / 12800 : r / 12700;
        return (Fe(e, 2), { l: t, a: o, b: a });
      }
      case 8: {
        let t = (pe(e) * 255) / 1e4;
        return (Fe(e, 6), { k: t });
      }
      default:
        throw new Error('Invalid color space');
    }
  }
  function g1(e) {
    let n = xe(e);
    for (; n % 4;) n++;
    let t = e.offset + n,
      i = xe(e);
    if (i !== 1) throw new Error(`Invalid pattern version: ${i}`);
    let r = xe(e),
      o = gn(e),
      a = gn(e);
    if (r !== 3 && r !== 1 && r !== 2) throw new Error(`Unsupported pattern color mode: ${r}`);
    let s = Kf(e),
      c = ho(e, 1),
      l = [];
    if (r === 2) {
      for (let b = 0; b < 256; b++) l.push({ r: ke(e), g: ke(e), b: ke(e) });
      Fe(e, 4);
    }
    let f = xe(e);
    if (f !== 3) throw new Error(`Invalid pattern VMAL version: ${f}`);
    xe(e);
    let h = xe(e),
      u = xe(e),
      d = xe(e),
      p = xe(e),
      _ = xe(e),
      m = p - u,
      g = d - h,
      w = m * g * 4;
    fo(e, w);
    let y = new Uint8Array(w);
    for (let b = 3; b < y.byteLength; b += 4) y[b] = 255;
    for (let b = 0, I = 0; b < _ + 2; b++) {
      if (!xe(e)) continue;
      let x = xe(e),
        A = xe(e),
        E = xe(e),
        D = xe(e),
        C = xe(e),
        N = xe(e),
        z = pe(e),
        H = ke(e),
        T = x - 23,
        $ = Ut(e, T);
      if (A !== 8 || z !== 8) throw new Error('16bit pixel depth not supported for patterns');
      let Z = N - D,
        se = C - E,
        q = D - u,
        R = E - h;
      if (H === 0) {
        if (r === 3 && I < 3)
          for (let P = 0; P < se; P++)
            for (let B = 0; B < Z; B++) {
              let j = B + P * Z,
                K = (q + B + (P + R) * m) * 4;
              y[K + I] = $[j];
            }
        else if (r === 1 && I < 1)
          for (let P = 0; P < se; P++)
            for (let B = 0; B < Z; B++) {
              let j = B + P * Z,
                K = (q + B + (P + R) * m) * 4,
                te = $[j];
              ((y[K + 0] = te), (y[K + 1] = te), (y[K + 2] = te));
            }
        else if (r === 2)
          for (let P = 0; P < se; P++)
            for (let B = 0; B < Z; B++) {
              let j = B + P * Z,
                K = (q + B + (P + R) * m) * 4,
                te = $[j],
                X = l[te];
              ((y[K + 0] = X.r), (y[K + 1] = X.g), (y[K + 2] = X.b));
            }
        else if (e.throwForMissingFeatures) throw new Error('Invalid color pattern');
      } else if (H === 1) {
        fo(e, Z * se);
        let P = { data: y, width: m, height: g },
          B = { data: new Uint8Array(Z * se), width: Z, height: se },
          j = uo($.buffer, $.byteOffset, $.byteLength);
        if (
          (r === 3 && I < 3 && (pn(j, B, Z, se, 8, 1, [0], !1), $f(B, P, q, R, I)),
          r === 1 && I < 1 && (pn(j, B, Z, se, 8, 1, [0], !1), $f(B, P, q, R, 0), lo(P)),
          r === 2)
        )
          throw new Error('Indexed pattern color mode not implemented');
        cu(e, Z * se);
      } else throw new Error('Invalid pattern compression mode');
      I++;
    }
    return (
      (e.offset = t),
      { id: c, name: s, x: o, y: a, bounds: { x: u, y: h, w: m, h: g }, data: y }
    );
  }
  function $f(e, n, t, i, r) {
    let o = e.width,
      a = e.height,
      s = n.width;
    for (let c = 0; c < a; c++)
      for (let l = 0; l < o; l++) {
        let f = l + c * o,
          h = (t + l + (c + i) * s) * 4,
          u = e.data[f];
        n.data[h + r] = u;
      }
  }
  function fo(e, n) {
    if (e.totalMemoryLimit !== void 0) {
      if (e.totalMemoryLimit < n) throw new Error('Exceeded memory limit');
      e.totalMemoryLimit -= n;
    }
  }
  function cu(e, n) {
    e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit += n);
  }
});
var hu = he(mo => {
  'use strict';
  Object.defineProperty(mo, '__esModule', { value: !0 });
  mo.readEffects = m1;
  mo.writeEffects = b1;
  var uu = un(),
    W = dn(),
    G = ci(),
    du = [void 0, 'outer bevel', 'inner bevel', 'emboss', 'pillow emboss', 'stroke emboss'];
  function ui(e) {
    return ((0, W.checkSignature)(e, '8BIM'), uu.toBlendMode[(0, W.readSignature)(e)] || 'normal');
  }
  function hi(e, n) {
    ((0, G.writeSignature)(e, '8BIM'), (0, G.writeSignature)(e, uu.fromBlendMode[n] || 'norm'));
  }
  function di(e) {
    return (0, W.readUint8)(e) / 255;
  }
  function pi(e, n) {
    (0, G.writeUint8)(e, Math.round(n * 255) | 0);
  }
  function m1(e) {
    let n = (0, W.readUint16)(e);
    if (n !== 0) throw new Error(`Invalid effects layer version: ${n}`);
    let t = (0, W.readUint16)(e),
      i = {};
    for (let r = 0; r < t; r++) {
      (0, W.checkSignature)(e, '8BIM');
      let o = (0, W.readSignature)(e);
      switch (o) {
        case 'cmnS': {
          let a = (0, W.readUint32)(e),
            s = (0, W.readUint32)(e),
            c = !!(0, W.readUint8)(e);
          if (((0, W.skipBytes)(e, 2), a !== 7 || s !== 0 || !c))
            throw new Error('Invalid effects common state');
          break;
        }
        case 'dsdw':
        case 'isdw': {
          let a = (0, W.readUint32)(e),
            s = (0, W.readUint32)(e);
          if (a !== 41 && a !== 51) throw new Error(`Invalid shadow size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid shadow version: ${s}`);
          let c = (0, W.readFixedPoint32)(e);
          (0, W.readFixedPoint32)(e);
          let l = (0, W.readFixedPoint32)(e),
            f = (0, W.readFixedPoint32)(e),
            h = (0, W.readColor)(e),
            u = ui(e),
            d = !!(0, W.readUint8)(e),
            p = !!(0, W.readUint8)(e),
            _ = di(e);
          a >= 51 && (0, W.readColor)(e);
          let m = {
            size: { units: 'Pixels', value: c },
            distance: { units: 'Pixels', value: f },
            angle: l,
            color: h,
            blendMode: u,
            enabled: d,
            useGlobalLight: p,
            opacity: _,
          };
          o === 'dsdw' ? (i.dropShadow = [m]) : (i.innerShadow = [m]);
          break;
        }
        case 'oglw': {
          let a = (0, W.readUint32)(e),
            s = (0, W.readUint32)(e);
          if (a !== 32 && a !== 42) throw new Error(`Invalid outer glow size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid outer glow version: ${s}`);
          let c = (0, W.readFixedPoint32)(e);
          (0, W.readFixedPoint32)(e);
          let l = (0, W.readColor)(e),
            f = ui(e),
            h = !!(0, W.readUint8)(e),
            u = di(e);
          (a >= 42 && (0, W.readColor)(e),
            (i.outerGlow = {
              size: { units: 'Pixels', value: c },
              color: l,
              blendMode: f,
              enabled: h,
              opacity: u,
            }));
          break;
        }
        case 'iglw': {
          let a = (0, W.readUint32)(e),
            s = (0, W.readUint32)(e);
          if (a !== 32 && a !== 43) throw new Error(`Invalid inner glow size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid inner glow version: ${s}`);
          let c = (0, W.readFixedPoint32)(e);
          (0, W.readFixedPoint32)(e);
          let l = (0, W.readColor)(e),
            f = ui(e),
            h = !!(0, W.readUint8)(e),
            u = di(e);
          (a >= 43 && ((0, W.readUint8)(e), (0, W.readColor)(e)),
            (i.innerGlow = {
              size: { units: 'Pixels', value: c },
              color: l,
              blendMode: f,
              enabled: h,
              opacity: u,
            }));
          break;
        }
        case 'bevl': {
          let a = (0, W.readUint32)(e),
            s = (0, W.readUint32)(e);
          if (a !== 58 && a !== 78) throw new Error(`Invalid bevel size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid bevel version: ${s}`);
          let c = (0, W.readFixedPoint32)(e),
            l = (0, W.readFixedPoint32)(e),
            f = (0, W.readFixedPoint32)(e),
            h = ui(e),
            u = ui(e),
            d = (0, W.readColor)(e),
            p = (0, W.readColor)(e),
            _ = du[(0, W.readUint8)(e)] || 'inner bevel',
            m = di(e),
            g = di(e),
            w = !!(0, W.readUint8)(e),
            y = !!(0, W.readUint8)(e),
            b = (0, W.readUint8)(e) ? 'down' : 'up';
          (a >= 78 && ((0, W.readColor)(e), (0, W.readColor)(e)),
            (i.bevel = {
              size: { units: 'Pixels', value: f },
              angle: c,
              strength: l,
              highlightBlendMode: h,
              shadowBlendMode: u,
              highlightColor: d,
              shadowColor: p,
              style: _,
              highlightOpacity: m,
              shadowOpacity: g,
              enabled: w,
              useGlobalLight: y,
              direction: b,
            }));
          break;
        }
        case 'sofi': {
          let a = (0, W.readUint32)(e),
            s = (0, W.readUint32)(e);
          if (a !== 34) throw new Error(`Invalid effects solid fill info size: ${a}`);
          if (s !== 2) throw new Error(`Invalid effects solid fill info version: ${s}`);
          let c = ui(e),
            l = (0, W.readColor)(e),
            f = di(e),
            h = !!(0, W.readUint8)(e);
          ((0, W.readColor)(e),
            (i.solidFill = [{ blendMode: c, color: l, opacity: f, enabled: h }]));
          break;
        }
        default:
          throw new Error(`Invalid effect type: '${o}'`);
      }
    }
    return i;
  }
  function fu(e, n) {
    var t;
    ((0, G.writeUint32)(e, 51),
      (0, G.writeUint32)(e, 2),
      (0, G.writeFixedPoint32)(e, (n.size && n.size.value) || 0),
      (0, G.writeFixedPoint32)(e, 0),
      (0, G.writeFixedPoint32)(e, n.angle || 0),
      (0, G.writeFixedPoint32)(e, (n.distance && n.distance.value) || 0),
      (0, G.writeColor)(e, n.color),
      hi(e, n.blendMode),
      (0, G.writeUint8)(e, n.enabled ? 1 : 0),
      (0, G.writeUint8)(e, n.useGlobalLight ? 1 : 0),
      pi(e, (t = n.opacity) !== null && t !== void 0 ? t : 1),
      (0, G.writeColor)(e, n.color));
  }
  function b1(e, n) {
    var t, i, r, o, a, s;
    let c = (t = n.dropShadow) === null || t === void 0 ? void 0 : t[0],
      l = (i = n.innerShadow) === null || i === void 0 ? void 0 : i[0],
      f = n.outerGlow,
      h = n.innerGlow,
      u = n.bevel,
      d = (r = n.solidFill) === null || r === void 0 ? void 0 : r[0],
      p = 1;
    if (
      (c && p++,
      l && p++,
      f && p++,
      h && p++,
      u && p++,
      d && p++,
      (0, G.writeUint16)(e, 0),
      (0, G.writeUint16)(e, p),
      (0, G.writeSignature)(e, '8BIM'),
      (0, G.writeSignature)(e, 'cmnS'),
      (0, G.writeUint32)(e, 7),
      (0, G.writeUint32)(e, 0),
      (0, G.writeUint8)(e, 1),
      (0, G.writeZeros)(e, 2),
      c && ((0, G.writeSignature)(e, '8BIM'), (0, G.writeSignature)(e, 'dsdw'), fu(e, c)),
      l && ((0, G.writeSignature)(e, '8BIM'), (0, G.writeSignature)(e, 'isdw'), fu(e, l)),
      f &&
        ((0, G.writeSignature)(e, '8BIM'),
        (0, G.writeSignature)(e, 'oglw'),
        (0, G.writeUint32)(e, 42),
        (0, G.writeUint32)(e, 2),
        (0, G.writeFixedPoint32)(
          e,
          ((o = f.size) === null || o === void 0 ? void 0 : o.value) || 0
        ),
        (0, G.writeFixedPoint32)(e, 0),
        (0, G.writeColor)(e, f.color),
        hi(e, f.blendMode),
        (0, G.writeUint8)(e, f.enabled ? 1 : 0),
        pi(e, f.opacity || 0),
        (0, G.writeColor)(e, f.color)),
      h &&
        ((0, G.writeSignature)(e, '8BIM'),
        (0, G.writeSignature)(e, 'iglw'),
        (0, G.writeUint32)(e, 43),
        (0, G.writeUint32)(e, 2),
        (0, G.writeFixedPoint32)(
          e,
          ((a = h.size) === null || a === void 0 ? void 0 : a.value) || 0
        ),
        (0, G.writeFixedPoint32)(e, 0),
        (0, G.writeColor)(e, h.color),
        hi(e, h.blendMode),
        (0, G.writeUint8)(e, h.enabled ? 1 : 0),
        pi(e, h.opacity || 0),
        (0, G.writeUint8)(e, 0),
        (0, G.writeColor)(e, h.color)),
      u)
    ) {
      ((0, G.writeSignature)(e, '8BIM'),
        (0, G.writeSignature)(e, 'bevl'),
        (0, G.writeUint32)(e, 78),
        (0, G.writeUint32)(e, 2),
        (0, G.writeFixedPoint32)(e, u.angle || 0),
        (0, G.writeFixedPoint32)(e, u.strength || 0),
        (0, G.writeFixedPoint32)(
          e,
          ((s = u.size) === null || s === void 0 ? void 0 : s.value) || 0
        ),
        hi(e, u.highlightBlendMode),
        hi(e, u.shadowBlendMode),
        (0, G.writeColor)(e, u.highlightColor),
        (0, G.writeColor)(e, u.shadowColor));
      let _ = du.indexOf(u.style);
      ((0, G.writeUint8)(e, _ <= 0 ? 1 : _),
        pi(e, u.highlightOpacity || 0),
        pi(e, u.shadowOpacity || 0),
        (0, G.writeUint8)(e, u.enabled ? 1 : 0),
        (0, G.writeUint8)(e, u.useGlobalLight ? 1 : 0),
        (0, G.writeUint8)(e, u.direction === 'down' ? 1 : 0),
        (0, G.writeColor)(e, u.highlightColor),
        (0, G.writeColor)(e, u.shadowColor));
    }
    d &&
      ((0, G.writeSignature)(e, '8BIM'),
      (0, G.writeSignature)(e, 'sofi'),
      (0, G.writeUint32)(e, 34),
      (0, G.writeUint32)(e, 2),
      hi(e, d.blendMode),
      (0, G.writeColor)(e, d.color),
      pi(e, d.opacity || 0),
      (0, G.writeUint8)(e, d.enabled ? 1 : 0),
      (0, G.writeColor)(e, d.color));
  }
});
var mu = he(bo => {
  'use strict';
  Object.defineProperty(bo, '__esModule', { value: !0 });
  bo.parseEngineData = y1;
  bo.serializeEngineData = v1;
  function pu(e) {
    return e === 32 || e === 10 || e === 13 || e === 9;
  }
  function gu(e) {
    return (e >= 48 && e <= 57) || e === 46 || e === 45;
  }
  function y1(e) {
    let n = 0;
    function t() {
      for (; n < e.length && pu(e[n]);) n++;
    }
    function i() {
      let u = e[n];
      return (n++, u === 92 && ((u = e[n]), n++), u);
    }
    function r() {
      let u = '';
      if (e[n] === 41) return (n++, u);
      if (e[n] !== 254 || e[n + 1] !== 255) throw new Error('Invalid utf-16 BOM');
      for (n += 2; n < e.length && e[n] !== 41;) {
        let d = i(),
          p = i(),
          _ = (d << 8) | p;
        u += String.fromCharCode(_);
      }
      return (n++, u);
    }
    let o = null,
      a = [];
    function s(u) {
      a.length ? (c(u), a.push(u)) : (a.push(u), (o = u));
    }
    function c(u) {
      if (!a.length) throw new Error('Invalid data');
      let d = a[a.length - 1];
      if (typeof d == 'string') ((a[a.length - 2][d] = u), f());
      else if (Array.isArray(d)) d.push(u);
      else throw new Error('Invalid data');
    }
    function l(u) {
      a.length || s({});
      let d = a[a.length - 1];
      if (d && typeof d == 'string') c(u === 'nil' ? null : `/${u}`);
      else if (d && typeof d == 'object') a.push(u);
      else throw new Error('Invalid data');
    }
    function f() {
      if (!a.length) throw new Error('Invalid data');
      a.pop();
    }
    t();
    let h = e.length;
    for (; h > 0 && e[h - 1] === 0;) h--;
    for (; n < h;) {
      let u = n,
        d = e[u];
      if (d === 60 && e[u + 1] === 60) ((n += 2), s({}));
      else if (d === 62 && e[u + 1] === 62) ((n += 2), f());
      else if (d === 47) {
        n += 1;
        let p = n;
        for (; n < e.length && !pu(e[n]);) n++;
        let _ = '';
        for (let m = p; m < n; m++) _ += String.fromCharCode(e[m]);
        l(_);
      } else if (d === 40) ((n += 1), c(r()));
      else if (d === 91) ((n += 1), s([]));
      else if (d === 93) ((n += 1), f());
      else if (d === 110 && e[u + 1] === 117 && e[u + 2] === 108 && e[u + 3] === 108)
        ((n += 4), c(null));
      else if (d === 116 && e[u + 1] === 114 && e[u + 2] === 117 && e[u + 3] === 101)
        ((n += 4), c(!0));
      else if (
        d === 102 &&
        e[u + 1] === 97 &&
        e[u + 2] === 108 &&
        e[u + 3] === 115 &&
        e[u + 4] === 101
      )
        ((n += 5), c(!1));
      else if (gu(d)) {
        let p = '';
        for (; n < e.length && gu(e[n]);) ((p += String.fromCharCode(e[n])), n++);
        c(parseFloat(p));
      } else ((n += 1), console.log(`Invalid token '${String.fromCharCode(d)}' (${d}) at ${n}`));
      t();
    }
    return o;
  }
  var w1 = [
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
    _1 = ['RunLengthArray'];
  function v1(e, n = !1) {
    let t = new Uint8Array(1024),
      i = 0,
      r = 0;
    function o(_) {
      if (i >= t.length) {
        let m = new Uint8Array(t.length * 2);
        (m.set(t), (t = m));
      }
      ((t[i] = _), i++);
    }
    function a(_) {
      for (let m = 0; m < _.length; m++) o(_.charCodeAt(m));
    }
    function s() {
      if (n) a(' ');
      else for (let _ = 0; _ < r; _++) a('	');
    }
    function c(_, m) {
      (s(),
        a(`/${_}`),
        p(m, _, !0),
        n ||
          a(`
`));
    }
    function l(_) {
      return _.toString();
    }
    function f(_) {
      return _.toFixed(5)
        .replace(/(\d)0+$/g, '$1')
        .replace(/^0+\.([1-9])/g, '.$1')
        .replace(/^-0+\.0(\d)/g, '-.0$1');
    }
    function h(_, m) {
      return (m && w1.indexOf(m) !== -1) || (_ | 0) !== _ ? f(_) : l(_);
    }
    function u(_) {
      let m = Object.keys(_);
      return (
        m.indexOf('98') !== -1 && m.unshift(...m.splice(m.indexOf('98'), 1)),
        m.indexOf('99') !== -1 && m.unshift(...m.splice(m.indexOf('99'), 1)),
        m
      );
    }
    function d(_) {
      ((_ === 40 || _ === 41 || _ === 92) && o(92), o(_));
    }
    function p(_, m, g = !1) {
      function w() {
        g ? a(' ') : s();
      }
      if (_ === null) (w(), a(n ? '/nil' : 'null'));
      else if (typeof _ == 'number') (w(), a(h(_, m)));
      else if (typeof _ == 'boolean') (w(), a(_ ? 'true' : 'false'));
      else if (typeof _ == 'string')
        if ((w(), (m === '99' || m === '98') && _.charAt(0) === '/')) a(_);
        else {
          (a('('), o(254), o(255));
          for (let y = 0; y < _.length; y++) {
            let b = _.charCodeAt(y);
            (d((b >> 8) & 255), d(b & 255));
          }
          a(')');
        }
      else if (Array.isArray(_))
        if ((w(), _.every(y => typeof y == 'number'))) {
          a('[');
          let y = _1.indexOf(m) !== -1;
          for (let b of _) (a(' '), a(y ? h(b) : f(b)));
          a(' ]');
        } else {
          (a('['),
            n ||
              a(`
`));
          for (let y of _)
            (p(y, m),
              n ||
                a(`
`));
          (s(), a(']'));
        }
      else if (typeof _ == 'object') {
        (g &&
          !n &&
          a(`
`),
          s(),
          a('<<'),
          n ||
            a(`
`),
          r++);
        for (let y of u(_)) c(y, _[y]);
        (r--, s(), a('>>'));
      }
    }
    if (n) {
      if (typeof e == 'object') for (let _ of u(e)) c(_, e[_]);
    } else
      (a(`

`),
        p(e));
    return t.slice(0, i);
  }
});
var Iu = he(_o => {
  'use strict';
  Object.defineProperty(_o, '__esModule', { value: !0 });
  _o.decodeEngineData = E1;
  _o.encodeEngineData = F1;
  var _u = { name: 'MyriadPro-Regular', script: 0, type: 0, synthetic: 0 },
    yo = {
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
    x1 = {
      font: _u,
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
    S1 = {
      isOn: !1,
      show: !1,
      size: 18,
      leading: 22,
      color: { r: 0, g: 0, b: 255 },
      leadingFillColor: { r: 0, g: 0, b: 255 },
      alignLineHeightToGridFlags: !1,
    },
    rs = [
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
    os = [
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
    vu = ['none', 'crisp', 'strong', 'smooth', 'sharp'],
    xu = [
      'left',
      'right',
      'center',
      'justify-left',
      'justify-right',
      'justify-center',
      'justify-all',
    ];
  function Su(e) {
    return e.substring(0, 1).toUpperCase() + e.substring(1);
  }
  function k1(e) {
    let n = e.Values;
    switch (e.Type) {
      case 0:
        return { k: n[1] * 255 };
      case 1:
        return n[0] === 1
          ? { r: n[1] * 255, g: n[2] * 255, b: n[3] * 255 }
          : { r: n[1] * 255, g: n[2] * 255, b: n[3] * 255, a: n[0] * 255 };
      case 2:
        return { c: n[1] * 255, m: n[2] * 255, y: n[3] * 255, k: n[4] * 255 };
      default:
        throw new Error('Unknown color type in text layer');
    }
  }
  function is(e) {
    if (e) {
      if ('r' in e)
        return { Type: 1, Values: ['a' in e ? e.a / 255 : 1, e.r / 255, e.g / 255, e.b / 255] };
      if ('c' in e) return { Type: 2, Values: [1, e.c / 255, e.m / 255, e.y / 255, e.k / 255] };
      if ('k' in e) return { Type: 0, Values: [1, e.k / 255] };
      throw new Error('Invalid color type in text layer');
    } else return { Type: 1, Values: [0, 0, 0, 0] };
  }
  function bu(e, n) {
    if (!e || !n || e.length !== n.length) return !1;
    for (let t = 0; t < e.length; t++) if (e[t] !== n[t]) return !1;
    return !0;
  }
  function yu(e, n) {
    if (!e || !n) return !1;
    for (let t of Object.keys(e)) if (e[t] !== n[t]) return !1;
    for (let t of Object.keys(n)) if (e[t] !== n[t]) return !1;
    return !0;
  }
  function A1(e, n) {
    for (let t = 0; t < e.length; t++) if (e[t].name === n.name) return t;
    return (e.push(n), e.length - 1);
  }
  function ku(e, n, t) {
    let i = {};
    for (let r of n) {
      let o = Su(r);
      e[o] !== void 0 &&
        (r === 'justification'
          ? (i[r] = xu[e[o]])
          : r === 'font'
            ? (i[r] = t[e[o]])
            : r === 'fillColor' || r === 'strokeColor'
              ? (i[r] = k1(e[o]))
              : (i[r] = e[o]));
    }
    return i;
  }
  function Au(e, n, t) {
    var i;
    let r = {};
    for (let o of n) {
      let a = Su(o);
      e[o] !== void 0 &&
        (o === 'justification'
          ? (r[a] = xu.indexOf((i = e[o]) !== null && i !== void 0 ? i : 'left'))
          : o === 'font'
            ? (r[a] = A1(t, e[o]))
            : o === 'fillColor' || o === 'strokeColor'
              ? (r[a] = is(e[o]))
              : (r[a] = e[o]));
    }
    return r;
  }
  function I1(e, n) {
    return ku(e, rs, n);
  }
  function D1(e, n) {
    return ku(e, os, n);
  }
  function wo(e, n) {
    return Au(e, rs, n);
  }
  function ns(e, n) {
    return Au(e, os, n);
  }
  function wu(e, n, t) {
    if (n.length) {
      for (let i of t) {
        let r = n[0].style[i];
        if (r !== void 0) {
          let a = !1;
          (Array.isArray(r)
            ? (a = n.every(s => bu(s.style[i], r)))
            : typeof r == 'object'
              ? (a = n.every(s => yu(s.style[i], r)))
              : (a = n.every(s => s.style[i] === r)),
            a && (e[i] = r));
        }
        if (e[i] !== void 0)
          for (let a of n) {
            let s = !1;
            (Array.isArray(r)
              ? (s = bu(a.style[i], r))
              : typeof r == 'object'
                ? (s = yu(a.style[i], r))
                : (s = a.style[i] === r),
              s && delete a.style[i]);
          }
      }
      n.every(i => Object.keys(i.style).length === 0) && (n.length = 0);
    }
  }
  function E1(e) {
    var n, t, i, r, o, a;
    let s = e.EngineDict,
      c = e.ResourceDict,
      l = c.FontSet.map(m => ({
        name: m.Name,
        script: m.Script,
        type: m.FontType,
        synthetic: m.Synthetic,
      })),
      f = s.Editor.Text.replace(
        /\r/g,
        `
`
      ),
      h = 0;
    for (; /\n$/.test(f);) ((f = f.substring(0, f.length - 1)), h++);
    let u = {
        text: f,
        antiAlias: (n = vu[s.AntiAlias]) !== null && n !== void 0 ? n : 'smooth',
        useFractionalGlyphWidths: !!s.UseFractionalGlyphWidths,
        superscriptSize: c.SuperscriptSize,
        superscriptPosition: c.SuperscriptPosition,
        subscriptSize: c.SubscriptSize,
        subscriptPosition: c.SubscriptPosition,
        smallCapSize: c.SmallCapSize,
      },
      d =
        (a =
          (o =
            (r =
              (i = (t = s.Rendered) === null || t === void 0 ? void 0 : t.Shapes) === null ||
              i === void 0
                ? void 0
                : i.Children) === null || r === void 0
              ? void 0
              : r[0]) === null || o === void 0
            ? void 0
            : o.Cookie) === null || a === void 0
          ? void 0
          : a.Photoshop;
    d &&
      ((u.shapeType = d.ShapeType === 1 ? 'box' : 'point'),
      d.PointBase && (u.pointBase = d.PointBase),
      d.BoxBounds && (u.boxBounds = d.BoxBounds));
    let p = s.ParagraphRun;
    ((u.paragraphStyle = {}), (u.paragraphStyleRuns = []));
    for (let m = 0; m < p.RunArray.length; m++) {
      let g = p.RunArray[m],
        w = p.RunLengthArray[m],
        y = I1(g.ParagraphSheet.Properties, l);
      u.paragraphStyleRuns.push({ length: w, style: y });
    }
    for (let m = h; u.paragraphStyleRuns.length && m > 0; m--)
      --u.paragraphStyleRuns[u.paragraphStyleRuns.length - 1].length === 0 &&
        u.paragraphStyleRuns.pop();
    (wu(u.paragraphStyle, u.paragraphStyleRuns, rs),
      u.paragraphStyleRuns.length || delete u.paragraphStyleRuns);
    let _ = s.StyleRun;
    ((u.style = {}), (u.styleRuns = []));
    for (let m = 0; m < _.RunArray.length; m++) {
      let g = _.RunLengthArray[m],
        w = D1(_.RunArray[m].StyleSheet.StyleSheetData, l);
      (w.font || (w.font = l[0]), u.styleRuns.push({ length: g, style: w }));
    }
    for (let m = h; u.styleRuns.length && m > 0; m--)
      --u.styleRuns[u.styleRuns.length - 1].length === 0 && u.styleRuns.pop();
    return (wu(u.style, u.styleRuns, os), u.styleRuns.length || delete u.styleRuns, u);
  }
  function F1(e) {
    var n, t, i, r, o, a, s, c, l, f, h, u;
    let d = `${(e.text || '').replace(/\r?\n/g, '\r')}\r`,
      p = [{ name: 'AdobeInvisFont', script: 0, type: 0, synthetic: 0 }],
      _ =
        ((n = e.style) === null || n === void 0 ? void 0 : n.font) ||
        ((i = (t = e.styleRuns) === null || t === void 0 ? void 0 : t.find(T => T.style.font)) ===
          null || i === void 0
          ? void 0
          : i.style.font) ||
        _u,
      m = [],
      g = [],
      w = e.paragraphStyleRuns;
    if (w && w.length) {
      let T = d.length;
      for (let $ of w) {
        let Z = Math.min($.length, T);
        ((T -= Z),
          Z &&
            (T === 1 && $ === w[w.length - 1] && (Z++, T--),
            g.push(Z),
            m.push({
              ParagraphSheet: {
                DefaultStyleSheet: 0,
                Properties: wo(
                  Object.assign(Object.assign(Object.assign({}, yo), e.paragraphStyle), $.style),
                  p
                ),
              },
              Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
            })));
      }
      T &&
        (g.push(T),
        m.push({
          ParagraphSheet: {
            DefaultStyleSheet: 0,
            Properties: wo(Object.assign(Object.assign({}, yo), e.paragraphStyle), p),
          },
          Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
        }));
    } else
      for (let T = 0, $ = 0; T < d.length; T++)
        d.charCodeAt(T) === 13 &&
          (g.push(T - $ + 1),
          m.push({
            ParagraphSheet: {
              DefaultStyleSheet: 0,
              Properties: wo(Object.assign(Object.assign({}, yo), e.paragraphStyle), p),
            },
            Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
          }),
          ($ = T + 1));
    let y = ns(Object.assign(Object.assign({}, x1), { font: _ }), p),
      b = e.styleRuns || [{ length: d.length, style: e.style || {} }],
      I = [],
      M = [],
      x = d.length;
    for (let T of b) {
      let $ = Math.min(T.length, x);
      ((x -= $),
        $ &&
          (x === 1 && T === b[b.length - 1] && ($++, x--),
          M.push($),
          I.push({
            StyleSheet: {
              StyleSheetData: ns(
                Object.assign(
                  Object.assign(
                    { kerning: 0, autoKerning: !0, fillColor: { r: 0, g: 0, b: 0 } },
                    e.style
                  ),
                  T.style
                ),
                p
              ),
            },
          })));
    }
    x &&
      b.length &&
      (M.push(x),
      I.push({
        StyleSheet: {
          StyleSheetData: ns(
            Object.assign(
              { kerning: 0, autoKerning: !0, fillColor: { r: 0, g: 0, b: 0 } },
              e.style
            ),
            p
          ),
        },
      }));
    let A = Object.assign(Object.assign({}, S1), e.gridInfo),
      E = e.orientation === 'vertical' ? 2 : 0,
      D = e.orientation === 'vertical' ? 1 : 0,
      C = e.shapeType === 'box' ? 1 : 0,
      N = { ShapeType: C };
    (C === 0 ? (N.PointBase = e.pointBase || [0, 0]) : (N.BoxBounds = e.boxBounds || [0, 0, 0, 0]),
      (N.Base = {
        ShapeType: C,
        TransformPoint0: [1, 0],
        TransformPoint1: [0, 1],
        TransformPoint2: [0, 0],
      }));
    let z = {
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
          Properties: wo(Object.assign(Object.assign({}, yo), e.paragraphStyle), p),
        },
      ],
      StyleSheetSet: [{ Name: 'Normal RGB', StyleSheetData: y }],
      FontSet: p.map(T => ({
        Name: T.name,
        Script: T.script || 0,
        FontType: T.type || 0,
        Synthetic: T.synthetic || 0,
      })),
      SuperscriptSize: (r = e.superscriptSize) !== null && r !== void 0 ? r : 0.583,
      SuperscriptPosition: (o = e.superscriptPosition) !== null && o !== void 0 ? o : 0.333,
      SubscriptSize: (a = e.subscriptSize) !== null && a !== void 0 ? a : 0.583,
      SubscriptPosition: (s = e.subscriptPosition) !== null && s !== void 0 ? s : 0.333,
      SmallCapSize: (c = e.smallCapSize) !== null && c !== void 0 ? c : 0.7,
    };
    return {
      EngineDict: {
        Editor: { Text: d },
        ParagraphRun: {
          DefaultRunData: {
            ParagraphSheet: { DefaultStyleSheet: 0, Properties: {} },
            Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
          },
          RunArray: m,
          RunLengthArray: g,
          IsJoinable: 1,
        },
        StyleRun: {
          DefaultRunData: { StyleSheet: { StyleSheetData: {} } },
          RunArray: I,
          RunLengthArray: M,
          IsJoinable: 2,
        },
        GridInfo: {
          GridIsOn: !!A.isOn,
          ShowGrid: !!A.show,
          GridSize: (l = A.size) !== null && l !== void 0 ? l : 18,
          GridLeading: (f = A.leading) !== null && f !== void 0 ? f : 22,
          GridColor: is(A.color),
          GridLeadingFillColor: is(A.color),
          AlignLineHeightToGridFlags: !!A.alignLineHeightToGridFlags,
        },
        AntiAlias: vu.indexOf((h = e.antiAlias) !== null && h !== void 0 ? h : 'sharp'),
        UseFractionalGlyphWidths:
          (u = e.useFractionalGlyphWidths) !== null && u !== void 0 ? u : !0,
        Rendered: {
          Version: 1,
          Shapes: {
            WritingDirection: E,
            Children: [
              {
                ShapeType: C,
                Procession: D,
                Lines: { WritingDirection: E, Children: [] },
                Cookie: { Photoshop: N },
              },
            ],
          },
        },
      },
      ResourceDict: Object.assign({}, z),
      DocumentResources: Object.assign({}, z),
    };
  }
});
var Eu = he(cs => {
  'use strict';
  Object.defineProperty(cs, '__esModule', { value: !0 });
  cs.decodeEngineData2 = C1;
  var as = { 0: { uproot: !0, children: { 0: { name: 'Type' }, 1: { name: 'Values' } } } },
    ls = {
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
      53: { name: 'FillColor', children: as },
      54: { name: 'StrokeColor', children: as },
      55: { children: { 99: { uproot: !0 } } },
      79: { children: as },
    },
    ss = {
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
      32: { name: 'StyleSheet', children: ls },
    },
    Du = { name: 'StyleSheetData', children: ls },
    M1 = {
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
                children: { 0: { uproot: !0, children: { 0: { name: 'Name' }, 6: Du } } },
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
                      5: { name: 'Properties', children: ss },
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
                                  5: { name: '5', children: ss },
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
                            children: { 0: { uproot: !0, children: { 6: Du } } },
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
          2: { name: 'StyleSheet', children: ls },
          3: { name: 'ParagraphSheet', children: ss },
        },
      },
    };
  function Ji(e, n) {
    var t, i;
    if (e === null) return e;
    if (Array.isArray(e)) return e.map(o => Ji(o, n));
    if (typeof e != 'object') return e;
    let r = {};
    for (let o of Object.keys(e))
      if (n[o])
        if (n[o].uproot) {
          (o !== '99' && (r = Ji(e[o], (t = n[o].children) !== null && t !== void 0 ? t : {})),
            e[99] && (r._type = e[99]));
          break;
        } else r[n[o].name || o] = Ji(e[o], (i = n[o].children) !== null && i !== void 0 ? i : {});
      else o === '99' ? (r._type = e[o]) : (r[o] = Ji(e[o], {}));
    return r;
  }
  function C1(e) {
    return Ji(e, M1);
  }
});
var go = he(Be => {
  'use strict';
  Object.defineProperty(Be, '__esModule', { value: !0 });
  Be.booleanOperations = Be.infoHandlersMap = Be.infoHandlers = void 0;
  Be.readBezierKnot = Bu;
  Be.readVectorMask = zu;
  Be.hasMultiEffects = bs;
  var Fu = Wr(),
    Mu = hu(),
    rt = un(),
    v = dn(),
    S = ci(),
    k = eo(),
    gs = mu(),
    Cu = Iu(),
    O1 = Eu(),
    it = 'abcdefghijklmnopqrstuvwxyz';
  Be.infoHandlers = [];
  Be.infoHandlersMap = {};
  function V(e, n, t, i) {
    let r = { key: e, has: n, read: t, write: i };
    (Be.infoHandlers.push(r), (Be.infoHandlersMap[r.key] = r));
  }
  function bn(e, n) {
    Be.infoHandlersMap[e] = Be.infoHandlersMap[n];
  }
  function be(e) {
    return n => n[e] !== void 0;
  }
  function fs(e) {
    if ((0, v.readUint32)(e))
      throw new Error(`Resource size above 4 GB limit at ${e.offset.toString(16)}`);
    return (0, v.readUint32)(e);
  }
  function us(e, n) {
    ((0, S.writeUint32)(e, 0), (0, S.writeUint32)(e, n));
  }
  V(
    'TySh',
    be('text'),
    (e, n, t) => {
      if ((0, v.readInt16)(e) !== 1) throw new Error('Invalid TySh version');
      let i = [];
      for (let a = 0; a < 6; a++) i.push((0, v.readFloat64)(e));
      if ((0, v.readInt16)(e) !== 50) throw new Error('Invalid TySh text version');
      let r = (0, k.readVersionAndDescriptor)(e);
      if ((0, v.readInt16)(e) !== 1) throw new Error('Invalid TySh warp version');
      let o = (0, k.readVersionAndDescriptor)(e);
      if (
        ((n.text = {
          transform: i,
          left: (0, v.readFloat32)(e),
          top: (0, v.readFloat32)(e),
          right: (0, v.readFloat32)(e),
          bottom: (0, v.readFloat32)(e),
          text: r['Txt '].replace(
            /\r/g,
            `
`
          ),
          index: r.TextIndex || 0,
          gridding: k.textGridding.decode(r.textGridding),
          antiAlias: k.Annt.decode(r.AntA),
          orientation: k.Ornt.decode(r.Ornt),
          warp: {
            style: k.warpStyle.decode(o.warpStyle),
            value: o.warpValue || 0,
            perspective: o.warpPerspective || 0,
            perspectiveOther: o.warpPerspectiveOther || 0,
            rotate: k.Ornt.decode(o.warpRotate),
          },
        }),
        r.bounds && (n.text.bounds = (0, k.descBoundsToBounds)(r.bounds)),
        r.boundingBox && (n.text.boundingBox = (0, k.descBoundsToBounds)(r.boundingBox)),
        r.EngineData)
      ) {
        let a = (0, gs.parseEngineData)(r.EngineData),
          s = (0, Cu.decodeEngineData)(a);
        n.text = Object.assign(Object.assign({}, n.text), s);
      }
      (0, v.skipBytes)(e, t());
    },
    (e, n) => {
      let t = n.text,
        i = t.warp || {},
        r = t.transform || [1, 0, 0, 1, 0, 0],
        o = Object.assign(
          Object.assign(
            Object.assign(
              {
                'Txt ': (t.text || '').replace(/\r?\n/g, '\r'),
                textGridding: k.textGridding.encode(t.gridding),
                Ornt: k.Ornt.encode(t.orientation),
                AntA: k.Annt.encode(t.antiAlias),
              },
              t.bounds ? { bounds: (0, k.boundsToDescBounds)(t.bounds) } : {}
            ),
            t.boundingBox ? { boundingBox: (0, k.boundsToDescBounds)(t.boundingBox) } : {}
          ),
          {
            TextIndex: t.index || 0,
            EngineData: (0, gs.serializeEngineData)((0, Cu.encodeEngineData)(t)),
          }
        );
      (0, S.writeInt16)(e, 1);
      for (let a = 0; a < 6; a++) (0, S.writeFloat64)(e, r[a]);
      ((0, S.writeInt16)(e, 50),
        (0, k.writeVersionAndDescriptor)(e, '', 'TxLr', o, 'text'),
        (0, S.writeInt16)(e, 1),
        (0, k.writeVersionAndDescriptor)(e, '', 'warp', Io(i)),
        (0, S.writeFloat32)(e, t.left),
        (0, S.writeFloat32)(e, t.top),
        (0, S.writeFloat32)(e, t.right),
        (0, S.writeFloat32)(e, t.bottom));
    }
  );
  V(
    'SoCo',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'color',
    (e, n) => {
      let t = (0, k.readVersionAndDescriptor)(e);
      n.vectorFill = (0, k.parseVectorContent)(t);
    },
    (e, n) => {
      let { descriptor: t } = (0, k.serializeVectorContent)(n.vectorFill);
      (0, k.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  V(
    'GdFl',
    e =>
      e.vectorFill !== void 0 &&
      e.vectorStroke === void 0 &&
      (e.vectorFill.type === 'solid' || e.vectorFill.type === 'noise'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorFill = (0, k.parseVectorContent)(i)), (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let { descriptor: t } = (0, k.serializeVectorContent)(n.vectorFill);
      (0, k.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  V(
    'PtFl',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'pattern',
    (e, n) => {
      let t = (0, k.readVersionAndDescriptor)(e);
      n.vectorFill = (0, k.parseVectorContent)(t);
    },
    (e, n) => {
      let { descriptor: t } = (0, k.serializeVectorContent)(n.vectorFill);
      (0, k.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  V(
    'vscg',
    e => e.vectorFill !== void 0 && e.vectorStroke !== void 0,
    (e, n, t) => {
      (0, v.readSignature)(e);
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorFill = (0, k.parseVectorContent)(i)), (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let { descriptor: t, key: i } = (0, k.serializeVectorContent)(n.vectorFill);
      ((0, S.writeSignature)(e, i), (0, k.writeVersionAndDescriptor)(e, '', 'null', t));
    }
  );
  function Bu(e, n, t) {
    let i = (0, v.readFixedPointPath32)(e) * t,
      r = (0, v.readFixedPointPath32)(e) * n,
      o = (0, v.readFixedPointPath32)(e) * t,
      a = (0, v.readFixedPointPath32)(e) * n,
      s = (0, v.readFixedPointPath32)(e) * t,
      c = (0, v.readFixedPointPath32)(e) * n;
    return [r, i, a, o, c, s];
  }
  function L1(e, n, t, i) {
    ((0, S.writeFixedPointPath32)(e, n[1] / i),
      (0, S.writeFixedPointPath32)(e, n[0] / t),
      (0, S.writeFixedPointPath32)(e, n[3] / i),
      (0, S.writeFixedPointPath32)(e, n[2] / t),
      (0, S.writeFixedPointPath32)(e, n[5] / i),
      (0, S.writeFixedPointPath32)(e, n[4] / t));
  }
  Be.booleanOperations = ['exclude', 'combine', 'subtract', 'intersect'];
  function zu(e, n, t, i, r) {
    let o = e.offset + r,
      a = n.paths,
      s;
    for (; o - e.offset >= 26;) {
      let c = (0, v.readUint16)(e);
      switch (c) {
        case 0:
        case 3: {
          (0, v.readUint16)(e);
          let l = (0, v.readInt16)(e),
            f = (0, v.readUint16)(e);
          ((0, v.skipBytes)(e, 18),
            (s = { open: c === 3, knots: [], fillRule: f === 2 ? 'non-zero' : 'even-odd' }),
            l !== -1 && (s.operation = Be.booleanOperations[l]),
            a.push(s));
          break;
        }
        case 1:
        case 2:
        case 4:
        case 5:
          s.knots.push({ linked: c === 1 || c === 4, points: Bu(e, t, i) });
          break;
        case 6:
          (0, v.skipBytes)(e, 24);
          break;
        case 7: {
          let l = (0, v.readFixedPointPath32)(e),
            f = (0, v.readFixedPointPath32)(e),
            h = (0, v.readFixedPointPath32)(e),
            u = (0, v.readFixedPointPath32)(e),
            d = (0, v.readFixedPointPath32)(e);
          ((0, v.skipBytes)(e, 4),
            (n.clipboard = { top: l, left: f, bottom: h, right: u, resolution: d }));
          break;
        }
        case 8:
          ((n.fillStartsWithAllPixels = !!(0, v.readUint16)(e)), (0, v.skipBytes)(e, 22));
          break;
        default:
          throw new Error('Invalid vmsk section');
      }
    }
    return a;
  }
  V(
    'vmsk',
    be('vectorMask'),
    (e, n, t, { width: i, height: r }) => {
      if ((0, v.readUint32)(e) !== 3) throw new Error('Invalid vmsk version');
      n.vectorMask = { paths: [] };
      let o = n.vectorMask,
        a = (0, v.readUint32)(e);
      ((o.invert = (a & 1) !== 0),
        (o.notLink = (a & 2) !== 0),
        (o.disable = (a & 4) !== 0),
        zu(e, o, i, r, t()),
        (0, v.skipBytes)(e, t()));
    },
    (e, n, { width: t, height: i }) => {
      let r = n.vectorMask,
        o = (r.invert ? 1 : 0) | (r.notLink ? 2 : 0) | (r.disable ? 4 : 0);
      ((0, S.writeUint32)(e, 3),
        (0, S.writeUint32)(e, o),
        (0, S.writeUint16)(e, 6),
        (0, S.writeZeros)(e, 24));
      let a = r.clipboard;
      (a &&
        ((0, S.writeUint16)(e, 7),
        (0, S.writeFixedPointPath32)(e, a.top),
        (0, S.writeFixedPointPath32)(e, a.left),
        (0, S.writeFixedPointPath32)(e, a.bottom),
        (0, S.writeFixedPointPath32)(e, a.right),
        (0, S.writeFixedPointPath32)(e, a.resolution),
        (0, S.writeZeros)(e, 4)),
        (0, S.writeUint16)(e, 8),
        (0, S.writeUint16)(e, r.fillStartsWithAllPixels ? 1 : 0),
        (0, S.writeZeros)(e, 22));
      for (let s of r.paths) {
        ((0, S.writeUint16)(e, s.open ? 3 : 0),
          (0, S.writeUint16)(e, s.knots.length),
          (0, S.writeUint16)(e, s.operation ? Be.booleanOperations.indexOf(s.operation) : -1),
          (0, S.writeUint16)(e, s.fillRule === 'non-zero' ? 2 : 1),
          (0, S.writeZeros)(e, 18));
        let c = s.open ? 4 : 1,
          l = s.open ? 5 : 2;
        for (let { linked: f, points: h } of s.knots)
          ((0, S.writeUint16)(e, f ? c : l), L1(e, h, t, i));
      }
    }
  );
  bn('vsms', 'vmsk');
  V(
    'vowv',
    be('vowv'),
    (e, n) => {
      n.vowv = (0, v.readUint32)(e);
    },
    (e, n) => {
      (0, S.writeUint32)(e, n.vowv);
    }
  );
  V(
    'vogk',
    be('vectorOrigination'),
    (e, n, t) => {
      if ((0, v.readInt32)(e) !== 1) throw new Error('Invalid vogk version');
      let i = (0, k.readVersionAndDescriptor)(e);
      n.vectorOrigination = { keyDescriptorList: [] };
      for (let r of i.keyDescriptorList) {
        let o = {};
        (r.keyShapeInvalidated != null && (o.keyShapeInvalidated = r.keyShapeInvalidated),
          r.keyOriginType != null && (o.keyOriginType = r.keyOriginType),
          r.keyOriginResolution != null && (o.keyOriginResolution = r.keyOriginResolution),
          r.keyOriginShapeBBox &&
            (o.keyOriginShapeBoundingBox = {
              top: (0, k.parseUnitsOrNumber)(r.keyOriginShapeBBox['Top ']),
              left: (0, k.parseUnitsOrNumber)(r.keyOriginShapeBBox.Left),
              bottom: (0, k.parseUnitsOrNumber)(r.keyOriginShapeBBox.Btom),
              right: (0, k.parseUnitsOrNumber)(r.keyOriginShapeBBox.Rght),
            }));
        let a = r.keyOriginRRectRadii;
        a &&
          (o.keyOriginRRectRadii = {
            topRight: (0, k.parseUnits)(a.topRight),
            topLeft: (0, k.parseUnits)(a.topLeft),
            bottomLeft: (0, k.parseUnits)(a.bottomLeft),
            bottomRight: (0, k.parseUnits)(a.bottomRight),
          });
        let s = r.keyOriginBoxCorners;
        s &&
          (o.keyOriginBoxCorners = [
            { x: s.rectangleCornerA.Hrzn, y: s.rectangleCornerA.Vrtc },
            { x: s.rectangleCornerB.Hrzn, y: s.rectangleCornerB.Vrtc },
            { x: s.rectangleCornerC.Hrzn, y: s.rectangleCornerC.Vrtc },
            { x: s.rectangleCornerD.Hrzn, y: s.rectangleCornerD.Vrtc },
          ]);
        let c = r.Trnf;
        (c && (o.transform = [c.xx, c.xy, c.yx, c.yy, c.tx, c.ty]),
          n.vectorOrigination.keyDescriptorList.push(o));
      }
      (0, v.skipBytes)(e, t());
    },
    (e, n) => {
      let t = n.vectorOrigination,
        i = { keyDescriptorList: [] };
      for (let r = 0; r < t.keyDescriptorList.length; r++) {
        let o = t.keyDescriptorList[r];
        i.keyDescriptorList.push({});
        let a = i.keyDescriptorList[i.keyDescriptorList.length - 1];
        (o.keyOriginType != null && (a.keyOriginType = o.keyOriginType),
          o.keyOriginResolution != null && (a.keyOriginResolution = o.keyOriginResolution));
        let s = o.keyOriginRRectRadii;
        s &&
          (a.keyOriginRRectRadii = {
            unitValueQuadVersion: 1,
            topRight: (0, k.unitsValue)(s.topRight, 'topRight'),
            topLeft: (0, k.unitsValue)(s.topLeft, 'topLeft'),
            bottomLeft: (0, k.unitsValue)(s.bottomLeft, 'bottomLeft'),
            bottomRight: (0, k.unitsValue)(s.bottomRight, 'bottomRight'),
          });
        let c = o.keyOriginShapeBoundingBox;
        c &&
          (a.keyOriginShapeBBox = {
            unitValueQuadVersion: 1,
            'Top ': (0, k.unitsValue)(c.top, 'top'),
            Left: (0, k.unitsValue)(c.left, 'left'),
            Btom: (0, k.unitsValue)(c.bottom, 'bottom'),
            Rght: (0, k.unitsValue)(c.right, 'right'),
          });
        let l = o.keyOriginBoxCorners;
        l &&
          l.length === 4 &&
          (a.keyOriginBoxCorners = {
            rectangleCornerA: { Hrzn: l[0].x, Vrtc: l[0].y },
            rectangleCornerB: { Hrzn: l[1].x, Vrtc: l[1].y },
            rectangleCornerC: { Hrzn: l[2].x, Vrtc: l[2].y },
            rectangleCornerD: { Hrzn: l[3].x, Vrtc: l[3].y },
          });
        let f = o.transform;
        (f &&
          f.length === 6 &&
          (a.Trnf = { xx: f[0], xy: f[1], yx: f[2], yy: f[3], tx: f[4], ty: f[5] }),
          o.keyShapeInvalidated != null && (a.keyShapeInvalidated = o.keyShapeInvalidated),
          (a.keyOriginIndex = r));
      }
      ((0, S.writeInt32)(e, 1), (0, k.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  V(
    'lmfx',
    e => e.effects !== void 0 && bs(e.effects),
    (e, n, t) => {
      if ((0, v.readUint32)(e) !== 0) throw new Error('Invalid lmfx version');
      let r = (0, k.readVersionAndDescriptor)(e);
      ((n.effects = (0, k.parseEffects)(r, !!e.logMissingFeatures)), (0, v.skipBytes)(e, t()));
    },
    (e, n, t, i) => {
      let r = (0, k.serializeEffects)(n.effects, !!i.logMissingFeatures, !0);
      ((0, S.writeUint32)(e, 0), (0, k.writeVersionAndDescriptor)(e, '', 'null', r));
    }
  );
  V(
    'lrFX',
    be('effects'),
    (e, n, t) => {
      (n.effects || (n.effects = (0, Mu.readEffects)(e)), (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      (0, Mu.writeEffects)(e, n.effects);
    }
  );
  V(
    'luni',
    be('name'),
    (e, n, t) => {
      if (t() > 4) {
        let i = (0, v.readUint32)(e);
        t() >= i * 2
          ? (n.name = (0, v.readUnicodeStringWithLength)(e, i))
          : e.logDevFeatures && e.log('name in luni section is too long');
      } else e.logDevFeatures && e.log('empty luni section');
      (0, v.skipBytes)(e, t());
    },
    (e, n) => {
      (0, S.writeUnicodeString)(e, n.name);
    }
  );
  V(
    'lnsr',
    be('nameSource'),
    (e, n) => (n.nameSource = (0, v.readSignature)(e)),
    (e, n) => (0, S.writeSignature)(e, n.nameSource)
  );
  V(
    'lyid',
    be('id'),
    (e, n) => {
      n.id = (0, v.readUint32)(e);
    },
    (e, n, t, i) => {
      let r = n.id;
      for (; i.layerIds.has(r);) r += 100;
      ((0, S.writeUint32)(e, r), i.layerIds.add(r), i.layerToId.set(n, r));
    }
  );
  V(
    'lsct',
    be('sectionDivider'),
    (e, n, t) => {
      ((n.sectionDivider = { type: (0, v.readUint32)(e) }),
        t() && ((0, v.checkSignature)(e, '8BIM'), (n.sectionDivider.key = (0, v.readSignature)(e))),
        t() && (n.sectionDivider.subType = (0, v.readUint32)(e)));
    },
    (e, n) => {
      ((0, S.writeUint32)(e, n.sectionDivider.type),
        n.sectionDivider.key &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, n.sectionDivider.key),
          n.sectionDivider.subType !== void 0 && (0, S.writeUint32)(e, n.sectionDivider.subType)));
    }
  );
  bn('lsdk', 'lsct');
  V(
    'clbl',
    be('blendClippendElements'),
    (e, n) => {
      ((n.blendClippendElements = !!(0, v.readUint8)(e)), (0, v.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, S.writeUint8)(e, n.blendClippendElements ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  V(
    'infx',
    be('blendInteriorElements'),
    (e, n) => {
      ((n.blendInteriorElements = !!(0, v.readUint8)(e)), (0, v.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, S.writeUint8)(e, n.blendInteriorElements ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  V(
    'knko',
    be('knockout'),
    (e, n) => {
      ((n.knockout = !!(0, v.readUint8)(e)), (0, v.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, S.writeUint8)(e, n.knockout ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  V(
    'lmgm',
    be('layerMaskAsGlobalMask'),
    (e, n) => {
      ((n.layerMaskAsGlobalMask = !!(0, v.readUint8)(e)), (0, v.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, S.writeUint8)(e, n.layerMaskAsGlobalMask ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
  V(
    'lspf',
    be('protected'),
    (e, n) => {
      let t = (0, v.readUint32)(e);
      ((n.protected = {
        transparency: (t & 1) !== 0,
        composite: (t & 2) !== 0,
        position: (t & 4) !== 0,
      }),
        t & 8 && (n.protected.artboards = !0));
    },
    (e, n) => {
      let t =
        (n.protected.transparency ? 1 : 0) |
        (n.protected.composite ? 2 : 0) |
        (n.protected.position ? 4 : 0) |
        (n.protected.artboards ? 8 : 0);
      (0, S.writeUint32)(e, t);
    }
  );
  V(
    'lclr',
    be('layerColor'),
    (e, n) => {
      let t = (0, v.readUint16)(e);
      ((0, v.skipBytes)(e, 6), (n.layerColor = rt.layerColors[t]));
    },
    (e, n) => {
      let t = rt.layerColors.indexOf(n.layerColor);
      ((0, S.writeUint16)(e, t === -1 ? 0 : t), (0, S.writeZeros)(e, 6));
    }
  );
  V(
    'shmd',
    e =>
      e.timestamp !== void 0 ||
      e.animationFrames !== void 0 ||
      e.animationFrameFlags !== void 0 ||
      e.timeline !== void 0 ||
      e.comps !== void 0,
    (e, n, t) => {
      let i = (0, v.readUint32)(e);
      for (let r = 0; r < i; r++) {
        (0, v.checkSignature)(e, '8BIM');
        let o = (0, v.readSignature)(e);
        ((0, v.readUint8)(e),
          (0, v.skipBytes)(e, 3),
          (0, v.readSection)(e, 1, a => {
            if (o === 'cust') {
              let s = (0, k.readVersionAndDescriptor)(e);
              s.layerTime !== void 0 && (n.timestamp = s.layerTime);
            } else if (o === 'mlst') {
              let s = (0, k.readVersionAndDescriptor)(e);
              n.animationFrames = [];
              for (let c = 0; c < s.LaSt.length; c++) {
                let l = s.LaSt[c],
                  f = { frames: l.FrLs };
                (l.enab !== void 0 && (f.enable = l.enab),
                  l.Ofst && (f.offset = (0, k.horzVrtcToXY)(l.Ofst)),
                  l.FXRf && (f.referencePoint = (0, k.horzVrtcToXY)(l.FXRf)),
                  l.Lefx && (f.effects = (0, k.parseEffects)(l.Lefx, !!e.logMissingFeatures)),
                  l.blendOptions &&
                    l.blendOptions.Opct &&
                    (f.opacity = (0, k.parsePercent)(l.blendOptions.Opct)),
                  n.animationFrames.push(f));
              }
            } else if (o === 'mdyn') {
              (0, v.readUint16)(e);
              let s = (0, v.readUint8)(e),
                c = (0, v.readUint8)(e);
              n.animationFrameFlags = {
                propagateFrameOne: !s,
                unifyLayerPosition: (c & 1) !== 0,
                unifyLayerStyle: (c & 2) !== 0,
                unifyLayerVisibility: (c & 4) !== 0,
              };
            } else if (o === 'tmln') {
              let s = (0, k.readVersionAndDescriptor)(e),
                c = s.timeScope,
                l = {
                  start: (0, k.frac)(c.Strt),
                  duration: (0, k.frac)(c.duration),
                  inTime: (0, k.frac)(c.inTime),
                  outTime: (0, k.frac)(c.outTime),
                  autoScope: s.autoScope,
                  audioLevel: s.audioLevel,
                };
              (s.trackList &&
                (l.tracks = (0, k.parseTrackList)(s.trackList, !!e.logMissingFeatures)),
                (n.timeline = l));
            } else if (o === 'cmls') {
              let s = (0, k.readVersionAndDescriptor)(e);
              ((n.comps = { settings: [] }),
                s.origFXRefPoint &&
                  (n.comps.originalEffectsReferencePoint = {
                    x: s.origFXRefPoint.Hrzn,
                    y: s.origFXRefPoint.Vrtc,
                  }));
              for (let c of s.layerSettings) {
                n.comps.settings.push({ compList: c.compList });
                let l = n.comps.settings[n.comps.settings.length - 1];
                ('enab' in c && (l.enabled = c.enab),
                  c.Ofst && (l.offset = { x: c.Ofst.Hrzn, y: c.Ofst.Vrtc }),
                  c.FXRefPoint &&
                    (l.effectsReferencePoint = { x: c.FXRefPoint.Hrzn, y: c.FXRefPoint.Vrtc }));
              }
            } else if (o === 'extn') {
              let s = (0, k.readVersionAndDescriptor)(e);
              e.logMissingFeatures && e.log('Unhandled "shmd" section key', o);
            } else e.logMissingFeatures && e.log('Unhandled "shmd" section key', o);
            (0, v.skipBytes)(e, a());
          }));
      }
      (0, v.skipBytes)(e, t());
    },
    (e, n, t, i) => {
      let { animationFrames: r, animationFrameFlags: o, timestamp: a, timeline: s, comps: c } = n,
        l = 0;
      (r && l++,
        o && l++,
        s && l++,
        a !== void 0 && l++,
        c && l++,
        (0, S.writeUint32)(e, l),
        r &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'mlst'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              var f;
              let h = { LaID: (f = n.id) !== null && f !== void 0 ? f : 0, LaSt: [] };
              for (let u = 0; u < r.length; u++) {
                let d = r[u],
                  p = {};
                (d.enable !== void 0 && (p.enab = d.enable),
                  (p.FrLs = d.frames),
                  d.offset && (p.Ofst = (0, k.xyToHorzVrtc)(d.offset)),
                  d.referencePoint && (p.FXRf = (0, k.xyToHorzVrtc)(d.referencePoint)),
                  d.effects && (p.Lefx = (0, k.serializeEffects)(d.effects, !1, !1)),
                  d.opacity !== void 0 &&
                    (p.blendOptions = { Opct: (0, k.unitsPercent)(d.opacity) }),
                  h.LaSt.push(p));
              }
              (0, k.writeVersionAndDescriptor)(e, '', 'null', h);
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
        s &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'tmln'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              let f = {
                Vrsn: 1,
                timeScope: {
                  Vrsn: 1,
                  Strt: s.start,
                  duration: s.duration,
                  inTime: s.inTime,
                  outTime: s.outTime,
                },
                autoScope: s.autoScope,
                audioLevel: s.audioLevel,
              };
              s.tracks && (f.trackList = (0, k.serializeTrackList)(s.tracks));
              let h = i.layerToId.get(n) || n.id;
              if (!h)
                throw new Error(
                  'You need to provide layer.id value whan writing document with animations'
                );
              ((f.LyrI = h), (0, k.writeVersionAndDescriptor)(e, '', 'null', f, 'anim'));
            },
            !0
          )),
        a !== void 0 &&
          ((0, S.writeSignature)(e, '8BIM'),
          (0, S.writeSignature)(e, 'cust'),
          (0, S.writeUint8)(e, 0),
          (0, S.writeZeros)(e, 3),
          (0, S.writeSection)(
            e,
            2,
            () => {
              let f = { layerTime: a };
              (0, k.writeVersionAndDescriptor)(e, '', 'metadata', f);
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
              let f = i.layerToId.get(n) || n.id;
              if (!f)
                throw new Error(
                  'You need to provide layer.id value whan writing document with layer comps'
                );
              let h = {};
              (c.originalEffectsReferencePoint &&
                (h.origFXRefPoint = {
                  Hrzn: c.originalEffectsReferencePoint.x,
                  Vrtc: c.originalEffectsReferencePoint.y,
                }),
                (h.LyrI = f),
                (h.layerSettings = []));
              for (let u of c.settings) {
                let d = {};
                (u.enabled !== void 0 && (d.enab = u.enabled),
                  u.offset && (d.Ofst = { Hrzn: u.offset.x, Vrtc: u.offset.y }),
                  u.effectsReferencePoint &&
                    (d.FXRefPoint = {
                      Hrzn: u.effectsReferencePoint.x,
                      Vrtc: u.effectsReferencePoint.y,
                    }),
                  (d.compList = u.compList),
                  h.layerSettings.push(d));
              }
              (0, k.writeVersionAndDescriptor)(e, '', 'null', h);
            },
            !0
          )));
    }
  );
  V(
    'PxSc',
    () => !1,
    (e, n) => {
      let t = (0, k.readVersionAndDescriptor)(e, !0);
      t.pixelSourceType === 1986285651
        ? (n.pixelSource = {
            type: 'vdPS',
            origin: { x: t.origin.Hrzn, y: t.origin.Vrtc },
            interpretation: {
              interpretAlpha: t.interpretation.interpretAlpha.split('.')[1],
              profile: t.interpretation.profile,
            },
            frameReader: {
              type: 'QTFR',
              link: {
                name: t.frameReader['Lnk ']['Nm  '],
                fullPath: t.frameReader['Lnk '].fullPath,
                originalPath: t.frameReader['Lnk '].originalPath,
                relativePath: t.frameReader['Lnk '].relPath,
                alias: t.frameReader['Lnk '].alis,
              },
              mediaDescriptor: t.frameReader.mediaDescriptor,
            },
            showAlteredVideo: t.showAlteredVideo,
          })
        : e.log('Unknown pixelSourceType');
    },
    (e, n) => {
      let t = n.pixelSource,
        i = {
          _name: '',
          _classID: 'PixelSource',
          pixelSourceType: 1986285651,
          descVersion: 1,
          origin: { Hrzn: t.origin.x, Vrtc: t.origin.y },
          interpretation: {
            _name: '',
            _classID: 'footageInterpretation',
            Vrsn: 1,
            interpretAlpha: `alphaInterpretation.${t.interpretation.interpretAlpha}`,
            profile: t.interpretation.profile,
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
              'Nm  ': t.frameReader.link.name,
              fullPath: t.frameReader.link.fullPath,
              originalPath: t.frameReader.link.originalPath,
              alis: t.frameReader.link.alias,
              relPath: t.frameReader.link.relativePath,
            },
            mediaDescriptor: t.frameReader.mediaDescriptor,
          },
          showAlteredVideo: t.showAlteredVideo,
        };
      (0, k.writeVersionAndDescriptor)(e, '', 'PixelSource', i);
    }
  );
  V(
    'vstk',
    be('vectorStroke'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorStroke = {
        strokeEnabled: i.strokeEnabled,
        fillEnabled: i.fillEnabled,
        lineWidth: (0, k.parseUnits)(i.strokeStyleLineWidth),
        lineDashOffset: (0, k.parseUnits)(i.strokeStyleLineDashOffset),
        miterLimit: i.strokeStyleMiterLimit,
        lineCapType: k.strokeStyleLineCapType.decode(i.strokeStyleLineCapType),
        lineJoinType: k.strokeStyleLineJoinType.decode(i.strokeStyleLineJoinType),
        lineAlignment: k.strokeStyleLineAlignment.decode(i.strokeStyleLineAlignment),
        scaleLock: i.strokeStyleScaleLock,
        strokeAdjust: i.strokeStyleStrokeAdjust,
        lineDashSet: i.strokeStyleLineDashSet.map(k.parseUnits),
        blendMode: k.BlnM.decode(i.strokeStyleBlendMode),
        opacity: (0, k.parsePercent)(i.strokeStyleOpacity),
        content: (0, k.parseVectorContent)(i.strokeStyleContent),
        resolution: i.strokeStyleResolution,
      }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t, i, r;
      let o = n.vectorStroke,
        a = {
          strokeStyleVersion: 2,
          strokeEnabled: !!o.strokeEnabled,
          fillEnabled: !!o.fillEnabled,
          strokeStyleLineWidth: o.lineWidth || { value: 3, units: 'Points' },
          strokeStyleLineDashOffset: o.lineDashOffset || { value: 0, units: 'Points' },
          strokeStyleMiterLimit: (t = o.miterLimit) !== null && t !== void 0 ? t : 100,
          strokeStyleLineCapType: k.strokeStyleLineCapType.encode(o.lineCapType),
          strokeStyleLineJoinType: k.strokeStyleLineJoinType.encode(o.lineJoinType),
          strokeStyleLineAlignment: k.strokeStyleLineAlignment.encode(o.lineAlignment),
          strokeStyleScaleLock: !!o.scaleLock,
          strokeStyleStrokeAdjust: !!o.strokeAdjust,
          strokeStyleLineDashSet: o.lineDashSet || [],
          strokeStyleBlendMode: k.BlnM.encode(o.blendMode),
          strokeStyleOpacity: (0, k.unitsPercent)((i = o.opacity) !== null && i !== void 0 ? i : 1),
          strokeStyleContent: (0, k.serializeVectorContent)(
            o.content || { type: 'color', color: { r: 0, g: 0, b: 0 } }
          ).descriptor,
          strokeStyleResolution: (r = o.resolution) !== null && r !== void 0 ? r : 72,
        };
      (0, k.writeVersionAndDescriptor)(e, '', 'strokeStyle', a);
    }
  );
  V(
    'artb',
    be('artboard'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e),
        r = i.artboardRect;
      ((n.artboard = {
        rect: { top: r['Top '], left: r.Left, bottom: r.Btom, right: r.Rght },
        guideIndices: i.guideIndeces,
        presetName: i.artboardPresetName,
        color: (0, k.parseColor)(i['Clr ']),
        backgroundType: i.artboardBackgroundType,
      }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.artboard,
        r = i.rect,
        o = {
          artboardRect: { 'Top ': r.top, Left: r.left, Btom: r.bottom, Rght: r.right },
          guideIndeces: i.guideIndices || [],
          artboardPresetName: i.presetName || '',
          'Clr ': (0, k.serializeColor)(i.color),
          artboardBackgroundType: (t = i.backgroundType) !== null && t !== void 0 ? t : 1,
        };
      (0, k.writeVersionAndDescriptor)(e, '', 'artboard', o);
    }
  );
  V(
    'sn2P',
    be('usingAlignedRendering'),
    (e, n) => (n.usingAlignedRendering = !!(0, v.readUint32)(e)),
    (e, n) => (0, S.writeUint32)(e, n.usingAlignedRendering ? 1 : 0)
  );
  var gi = ['unknown', 'vector', 'raster', 'image stack'];
  function Nu(e) {
    var n, t, i, r, o, a;
    let s = Object.assign(
      Object.assign(
        { style: k.warpStyle.decode(e.warpStyle) },
        e.warpValues ? { values: e.warpValues } : { value: e.warpValue || 0 }
      ),
      {
        perspective: e.warpPerspective || 0,
        perspectiveOther: e.warpPerspectiveOther || 0,
        rotate: k.Ornt.decode(e.warpRotate),
        bounds: e.bounds && {
          top: (0, k.parseUnitsOrNumber)(e.bounds['Top ']),
          left: (0, k.parseUnitsOrNumber)(e.bounds.Left),
          bottom: (0, k.parseUnitsOrNumber)(e.bounds.Btom),
          right: (0, k.parseUnitsOrNumber)(e.bounds.Rght),
        },
        uOrder: e.uOrder,
        vOrder: e.vOrder,
      }
    );
    (e.deformNumRows != null || e.deformNumCols != null) &&
      ((s.deformNumRows = e.deformNumRows), (s.deformNumCols = e.deformNumCols));
    let c = e.customEnvelopeWarp;
    if (c) {
      s.customEnvelopeWarp = { meshPoints: [] };
      let l =
          ((n = c.meshPoints.find(h => h.type === 'Hrzn')) === null || n === void 0
            ? void 0
            : n.values) || [],
        f =
          ((t = c.meshPoints.find(h => h.type === 'Vrtc')) === null || t === void 0
            ? void 0
            : t.values) || [];
      for (let h = 0; h < l.length; h++) s.customEnvelopeWarp.meshPoints.push({ x: l[h], y: f[h] });
      (c.quiltSliceX || c.quiltSliceY) &&
        ((s.customEnvelopeWarp.quiltSliceX =
          ((r = (i = c.quiltSliceX) === null || i === void 0 ? void 0 : i[0]) === null ||
          r === void 0
            ? void 0
            : r.values) || []),
        (s.customEnvelopeWarp.quiltSliceY =
          ((a = (o = c.quiltSliceY) === null || o === void 0 ? void 0 : o[0]) === null ||
          a === void 0
            ? void 0
            : a.values) || []));
    }
    return s;
  }
  function ms(e) {
    var n, t;
    return (
      e.deformNumCols != null ||
      e.deformNumRows != null ||
      ((n = e.customEnvelopeWarp) === null || n === void 0 ? void 0 : n.quiltSliceX) ||
      ((t = e.customEnvelopeWarp) === null || t === void 0 ? void 0 : t.quiltSliceY)
    );
  }
  function Io(e) {
    let n = e.bounds,
      t = Object.assign(
        Object.assign(
          { warpStyle: k.warpStyle.encode(e.style) },
          e.values ? { warpValues: e.values } : { warpValue: e.value || 0 }
        ),
        {
          warpPerspective: e.perspective || 0,
          warpPerspectiveOther: e.perspectiveOther || 0,
          warpRotate: k.Ornt.encode(e.rotate),
          bounds: {
            'Top ': (0, k.unitsValue)((n && n.top) || { units: 'Pixels', value: 0 }, 'bounds.top'),
            Left: (0, k.unitsValue)((n && n.left) || { units: 'Pixels', value: 0 }, 'bounds.left'),
            Btom: (0, k.unitsValue)(
              (n && n.bottom) || { units: 'Pixels', value: 0 },
              'bounds.bottom'
            ),
            Rght: (0, k.unitsValue)(
              (n && n.right) || { units: 'Pixels', value: 0 },
              'bounds.right'
            ),
          },
          uOrder: e.uOrder || 0,
          vOrder: e.vOrder || 0,
        }
      ),
      i = ms(e);
    if (i) {
      let o = t;
      ((o.deformNumRows = e.deformNumRows || 0), (o.deformNumCols = e.deformNumCols || 0));
    }
    let r = e.customEnvelopeWarp;
    if (r) {
      let o = r.meshPoints || [];
      if (i) {
        let a = t;
        a.customEnvelopeWarp = {
          _name: '',
          _classID: 'customEnvelopeWarp',
          quiltSliceX: [{ type: 'quiltSliceX', values: r.quiltSliceX || [] }],
          quiltSliceY: [{ type: 'quiltSliceY', values: r.quiltSliceY || [] }],
          meshPoints: [
            { type: 'Hrzn', values: o.map(s => s.x) },
            { type: 'Vrtc', values: o.map(s => s.y) },
          ],
        };
      } else
        t.customEnvelopeWarp = {
          _name: '',
          _classID: 'customEnvelopeWarp',
          meshPoints: [
            { type: 'Hrzn', values: o.map(a => a.x) },
            { type: 'Vrtc', values: o.map(a => a.y) },
          ],
        };
    }
    return t;
  }
  V(
    'PlLd',
    be('placedLayer'),
    (e, n, t) => {
      if ((0, v.readSignature)(e) !== 'plcL') throw new Error('Invalid PlLd signature');
      if ((0, v.readInt32)(e) !== 3) throw new Error('Invalid PlLd version');
      let i = (0, v.readPascalString)(e, 1),
        r = (0, v.readInt32)(e),
        o = (0, v.readInt32)(e);
      (0, v.readInt32)(e);
      let a = (0, v.readInt32)(e);
      if (!gi[a]) throw new Error('Invalid PlLd type');
      let s = [];
      for (let f = 0; f < 8; f++) s.push((0, v.readFloat64)(e));
      let c = (0, v.readInt32)(e);
      if (c !== 0) throw new Error(`Invalid Warp version ${c}`);
      let l = (0, k.readVersionAndDescriptor)(e);
      ((n.placedLayer = n.placedLayer || {
        id: i,
        type: gi[a],
        pageNumber: r,
        totalPages: o,
        transform: s,
        warp: Nu(l),
      }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.placedLayer;
      if (
        ((0, S.writeSignature)(e, 'plcL'),
        (0, S.writeInt32)(e, 3),
        !t.id ||
          typeof t.id != 'string' ||
          !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(t.id))
      )
        throw new Error(
          'Placed layer ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
        );
      if (
        ((0, S.writePascalString)(e, t.id, 1),
        (0, S.writeInt32)(e, t.pageNumber || 1),
        (0, S.writeInt32)(e, t.totalPages || 1),
        (0, S.writeInt32)(e, 16),
        gi.indexOf(t.type) === -1)
      )
        throw new Error('Invalid placedLayer type');
      (0, S.writeInt32)(e, gi.indexOf(t.type));
      for (let a = 0; a < 8; a++) (0, S.writeFloat64)(e, t.transform[a]);
      (0, S.writeInt32)(e, 0);
      let i = ju(t),
        o = ms(i) ? 'quiltWarp' : 'warp';
      (0, k.writeVersionAndDescriptor)(e, '', o, Io(i), o);
    }
  );
  function P1(e) {
    return new Float32Array(e.buffer.slice(e.byteOffset), 0, e.byteLength / 4);
  }
  function U1(e) {
    return new Uint32Array(e.buffer.slice(e.byteOffset), 0, e.byteLength / 4);
  }
  function ds(e) {
    return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
  }
  function Ao(e) {
    let n = [];
    for (let t = 0; t < e.length; t += 2) n.push({ x: e[t], y: e[t + 1] });
    return n;
  }
  function Qi(e) {
    let n = [];
    for (let t = 0; t < e.length; t++) n.push(e[t].x, e[t].y);
    return n;
  }
  function Ou(e) {
    return Ao(P1(e));
  }
  function er(e) {
    return { x: (0, k.parseUnits)(e.Hrzn), y: (0, k.parseUnits)(e.Vrtc) };
  }
  function tr(e) {
    return {
      _name: '',
      _classID: 'Pnt ',
      Hrzn: (0, k.unitsValue)(e.x, 'x'),
      Vrtc: (0, k.unitsValue)(e.y, 'y'),
    };
  }
  function T1(e, n) {
    let t = {
      name: e['Nm  '],
      opacity: (0, k.parsePercent)(e.blendOptions.Opct),
      blendMode: k.BlnM.decode(e.blendOptions['Md  ']),
      enabled: e.enab,
      hasOptions: e.hasoptions,
      foregroundColor: (0, k.parseColor)(e.FrgC),
      backgroundColor: (0, k.parseColor)(e.BckC),
    };
    if ('Fltr' in e)
      switch (e.Fltr._classID) {
        case 'boxblur':
          return Object.assign(Object.assign({}, t), {
            type: 'box blur',
            filter: { radius: (0, k.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'GsnB':
          return Object.assign(Object.assign({}, t), {
            type: 'gaussian blur',
            filter: { radius: (0, k.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'MtnB':
          return Object.assign(Object.assign({}, t), {
            type: 'motion blur',
            filter: { angle: e.Fltr.Angl, distance: (0, k.parseUnits)(e.Fltr.Dstn) },
          });
        case 'RdlB':
          return Object.assign(Object.assign({}, t), {
            type: 'radial blur',
            filter: {
              amount: e.Fltr.Amnt,
              method: k.BlrM.decode(e.Fltr.BlrM),
              quality: k.BlrQ.decode(e.Fltr.BlrQ),
            },
          });
        case 'shapeBlur':
          return Object.assign(Object.assign({}, t), {
            type: 'shape blur',
            filter: {
              radius: (0, k.parseUnits)(e.Fltr['Rds ']),
              customShape: { name: e.Fltr.customShape['Nm  '], id: e.Fltr.customShape.Idnt },
            },
          });
        case 'SmrB':
          return Object.assign(Object.assign({}, t), {
            type: 'smart blur',
            filter: {
              radius: e.Fltr['Rds '],
              threshold: e.Fltr.Thsh,
              quality: k.SmBQ.decode(e.Fltr.SmBQ),
              mode: k.SmBM.decode(e.Fltr.SmBM),
            },
          });
        case 'surfaceBlur':
          return Object.assign(Object.assign({}, t), {
            type: 'surface blur',
            filter: { radius: (0, k.parseUnits)(e.Fltr['Rds ']), threshold: e.Fltr.Thsh },
          });
        case 'Dspl':
          return Object.assign(Object.assign({}, t), {
            type: 'displace',
            filter: {
              horizontalScale: e.Fltr.HrzS,
              verticalScale: e.Fltr.VrtS,
              displacementMap: k.DspM.decode(e.Fltr.DspM),
              undefinedAreas: k.UndA.decode(e.Fltr.UndA),
              displacementFile: { signature: e.Fltr.DspF.sig, path: e.Fltr.DspF.path },
            },
          });
        case 'Pnch':
          return Object.assign(Object.assign({}, t), {
            type: 'pinch',
            filter: { amount: e.Fltr.Amnt },
          });
        case 'Plr ':
          return Object.assign(Object.assign({}, t), {
            type: 'polar coordinates',
            filter: { conversion: k.Cnvr.decode(e.Fltr.Cnvr) },
          });
        case 'Rple':
          return Object.assign(Object.assign({}, t), {
            type: 'ripple',
            filter: { amount: e.Fltr.Amnt, size: k.RplS.decode(e.Fltr.RplS) },
          });
        case 'Shr ':
          return Object.assign(Object.assign({}, t), {
            type: 'shear',
            filter: {
              shearPoints: e.Fltr.ShrP.map(i => ({ x: i.Hrzn, y: i.Vrtc })),
              shearStart: e.Fltr.ShrS,
              shearEnd: e.Fltr.ShrE,
              undefinedAreas: k.UndA.decode(e.Fltr.UndA),
            },
          });
        case 'Sphr':
          return Object.assign(Object.assign({}, t), {
            type: 'spherize',
            filter: { amount: e.Fltr.Amnt, mode: k.SphM.decode(e.Fltr.SphM) },
          });
        case 'Twrl':
          return Object.assign(Object.assign({}, t), {
            type: 'twirl',
            filter: { angle: e.Fltr.Angl },
          });
        case 'Wave':
          return Object.assign(Object.assign({}, t), {
            type: 'wave',
            filter: {
              numberOfGenerators: e.Fltr.NmbG,
              type: k.Wvtp.decode(e.Fltr.Wvtp),
              wavelength: { min: e.Fltr.WLMn, max: e.Fltr.WLMx },
              amplitude: { min: e.Fltr.AmMn, max: e.Fltr.AmMx },
              scale: { x: e.Fltr.SclH, y: e.Fltr.SclV },
              randomSeed: e.Fltr.RndS,
              undefinedAreas: k.UndA.decode(e.Fltr.UndA),
            },
          });
        case 'ZgZg':
          return Object.assign(Object.assign({}, t), {
            type: 'zigzag',
            filter: { amount: e.Fltr.Amnt, ridges: e.Fltr.NmbR, style: k.ZZTy.decode(e.Fltr.ZZTy) },
          });
        case 'AdNs':
          return Object.assign(Object.assign({}, t), {
            type: 'add noise',
            filter: {
              amount: (0, k.parsePercent)(e.Fltr.Nose),
              distribution: k.Dstr.decode(e.Fltr.Dstr),
              monochromatic: e.Fltr.Mnch,
              randomSeed: e.Fltr.FlRs,
            },
          });
        case 'DstS':
          return Object.assign(Object.assign({}, t), {
            type: 'dust and scratches',
            filter: { radius: e.Fltr['Rds '], threshold: e.Fltr.Thsh },
          });
        case 'Mdn ':
          return Object.assign(Object.assign({}, t), {
            type: 'median',
            filter: { radius: (0, k.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'denoise':
          return Object.assign(Object.assign({}, t), {
            type: 'reduce noise',
            filter: {
              preset: e.Fltr.preset,
              removeJpegArtifact: e.Fltr.removeJPEGArtifact,
              reduceColorNoise: (0, k.parsePercent)(e.Fltr.ClNs),
              sharpenDetails: (0, k.parsePercent)(e.Fltr.Shrp),
              channelDenoise: e.Fltr.channelDenoise.map(i =>
                Object.assign(
                  { channels: i.Chnl.map(k.Chnl.decode), amount: i.Amnt },
                  i.EdgF ? { preserveDetails: i.EdgF } : {}
                )
              ),
            },
          });
        case 'ClrH':
          return Object.assign(Object.assign({}, t), {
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
          return Object.assign(Object.assign({}, t), {
            type: 'crystallize',
            filter: { cellSize: e.Fltr.ClSz, randomSeed: e.Fltr.FlRs },
          });
        case 'Mztn':
          return Object.assign(Object.assign({}, t), {
            type: 'mezzotint',
            filter: { type: k.MztT.decode(e.Fltr.MztT), randomSeed: e.Fltr.FlRs },
          });
        case 'Msc ':
          return Object.assign(Object.assign({}, t), {
            type: 'mosaic',
            filter: { cellSize: (0, k.parseUnits)(e.Fltr.ClSz) },
          });
        case 'Pntl':
          return Object.assign(Object.assign({}, t), {
            type: 'pointillize',
            filter: { cellSize: e.Fltr.ClSz, randomSeed: e.Fltr.FlRs },
          });
        case 'Clds':
          return Object.assign(Object.assign({}, t), {
            type: 'clouds',
            filter: { randomSeed: e.Fltr.FlRs },
          });
        case 'DfrC':
          return Object.assign(Object.assign({}, t), {
            type: 'difference clouds',
            filter: { randomSeed: e.Fltr.FlRs },
          });
        case 'Fbrs':
          return Object.assign(Object.assign({}, t), {
            type: 'fibers',
            filter: { variance: e.Fltr.Vrnc, strength: e.Fltr.Strg, randomSeed: e.Fltr.RndS },
          });
        case 'LnsF':
          return Object.assign(Object.assign({}, t), {
            type: 'lens flare',
            filter: {
              brightness: e.Fltr.Brgh,
              position: { x: e.Fltr.FlrC.Hrzn, y: e.Fltr.FlrC.Vrtc },
              lensType: k.Lns.decode(e.Fltr['Lns ']),
            },
          });
        case 'smartSharpen':
          return Object.assign(Object.assign({}, t), {
            type: 'smart sharpen',
            filter: {
              amount: (0, k.parsePercent)(e.Fltr.Amnt),
              radius: (0, k.parseUnits)(e.Fltr['Rds ']),
              threshold: e.Fltr.Thsh,
              angle: e.Fltr.Angl,
              moreAccurate: e.Fltr.moreAccurate,
              blur: k.blurType.decode(e.Fltr.blur),
              preset: e.Fltr.preset,
              shadow: {
                fadeAmount: (0, k.parsePercent)(e.Fltr.sdwM.Amnt),
                tonalWidth: (0, k.parsePercent)(e.Fltr.sdwM.Wdth),
                radius: e.Fltr.sdwM['Rds '],
              },
              highlight: {
                fadeAmount: (0, k.parsePercent)(e.Fltr.hglM.Amnt),
                tonalWidth: (0, k.parsePercent)(e.Fltr.hglM.Wdth),
                radius: e.Fltr.hglM['Rds '],
              },
            },
          });
        case 'UnsM':
          return Object.assign(Object.assign({}, t), {
            type: 'unsharp mask',
            filter: {
              amount: (0, k.parsePercent)(e.Fltr.Amnt),
              radius: (0, k.parseUnits)(e.Fltr['Rds ']),
              threshold: e.Fltr.Thsh,
            },
          });
        case 'Dfs ':
          return Object.assign(Object.assign({}, t), {
            type: 'diffuse',
            filter: { mode: k.DfsM.decode(e.Fltr['Md  ']), randomSeed: e.Fltr.FlRs },
          });
        case 'Embs':
          return Object.assign(Object.assign({}, t), {
            type: 'emboss',
            filter: { angle: e.Fltr.Angl, height: e.Fltr.Hght, amount: e.Fltr.Amnt },
          });
        case 'Extr':
          return Object.assign(Object.assign({}, t), {
            type: 'extrude',
            filter: {
              type: k.ExtT.decode(e.Fltr.ExtT),
              size: e.Fltr.ExtS,
              depth: e.Fltr.ExtD,
              depthMode: k.ExtR.decode(e.Fltr.ExtR),
              randomSeed: e.Fltr.FlRs,
              solidFrontFaces: e.Fltr.ExtF,
              maskIncompleteBlocks: e.Fltr.ExtM,
            },
          });
        case 'Tls ':
          return Object.assign(Object.assign({}, t), {
            type: 'tiles',
            filter: {
              numberOfTiles: e.Fltr.TlNm,
              maximumOffset: e.Fltr.TlOf,
              fillEmptyAreaWith: k.FlCl.decode(e.Fltr.FlCl),
              randomSeed: e.Fltr.FlRs,
            },
          });
        case 'TrcC':
          return Object.assign(Object.assign({}, t), {
            type: 'trace contour',
            filter: { level: e.Fltr['Lvl '], edge: k.CntE.decode(e.Fltr['Edg ']) },
          });
        case 'Wnd ':
          return Object.assign(Object.assign({}, t), {
            type: 'wind',
            filter: { method: k.WndM.decode(e.Fltr.WndM), direction: k.Drct.decode(e.Fltr.Drct) },
          });
        case 'Dntr':
          return Object.assign(Object.assign({}, t), {
            type: 'de-interlace',
            filter: {
              eliminate: k.IntE.decode(e.Fltr.IntE),
              newFieldsBy: k.IntC.decode(e.Fltr.IntC),
            },
          });
        case 'Cstm':
          return Object.assign(Object.assign({}, t), {
            type: 'custom',
            filter: { scale: e.Fltr['Scl '], offset: e.Fltr.Ofst, matrix: e.Fltr.Mtrx },
          });
        case 'HghP':
          return Object.assign(Object.assign({}, t), {
            type: 'high pass',
            filter: { radius: (0, k.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Mxm ':
          return Object.assign(Object.assign({}, t), {
            type: 'maximum',
            filter: { radius: (0, k.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Mnm ':
          return Object.assign(Object.assign({}, t), {
            type: 'minimum',
            filter: { radius: (0, k.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Ofst':
          return Object.assign(Object.assign({}, t), {
            type: 'offset',
            filter: {
              horizontal: e.Fltr.Hrzn,
              vertical: e.Fltr.Vrtc,
              undefinedAreas: k.FlMd.decode(e.Fltr['Fl  ']),
            },
          });
        case 'rigidTransform':
          return Object.assign(Object.assign({}, t), {
            type: 'puppet',
            filter: {
              rigidType: e.Fltr.rigidType,
              bounds: [
                { x: e.Fltr.PuX0, y: e.Fltr.PuY0 },
                { x: e.Fltr.PuX1, y: e.Fltr.PuY1 },
                { x: e.Fltr.PuX2, y: e.Fltr.PuY2 },
                { x: e.Fltr.PuX3, y: e.Fltr.PuY3 },
              ],
              puppetShapeList: e.Fltr.puppetShapeList.map(i => ({
                rigidType: i.rigidType,
                originalVertexArray: Ou(i.originalVertexArray),
                deformedVertexArray: Ou(i.deformedVertexArray),
                indexArray: Array.from(U1(i.indexArray)),
                pinOffsets: Ao(i.pinOffsets),
                posFinalPins: Ao(i.posFinalPins),
                pinVertexIndices: i.pinVertexIndices,
                selectedPin: i.selectedPin,
                pinPosition: Ao(i.PinP),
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
                      points: o['Pts '].map(a => ({
                        anchor: er(a.Anch),
                        forward: er(a['Fwd ']),
                        backward: er(a['Bwd ']),
                        smooth: a.Smoo,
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
          for (let o = 0; o < it.length && r[`PN${it[o]}a`]; o++)
            for (let a = 0; a < it.length && r[`PN${it[o]}${it[a]}`]; a++)
              i.push({ name: r[`PN${it[o]}${it[a]}`], value: r[`PF${it[o]}${it[a]}`] });
          return Object.assign(Object.assign({}, t), {
            type: 'oil paint plugin',
            filter: { name: e.Fltr.KnNm, gpu: e.Fltr.GpuY, lighting: e.Fltr.LIWy, parameters: i },
          });
        }
        case 'HsbP':
          return Object.assign(Object.assign({}, t), {
            type: 'hsb/hsl',
            filter: { inputMode: k.ClrS.decode(e.Fltr.Inpt), rowOrder: k.ClrS.decode(e.Fltr.Otpt) },
          });
        case 'oilPaint':
          return Object.assign(Object.assign({}, t), {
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
          return Object.assign(Object.assign({}, t), {
            type: 'liquify',
            filter: { liquifyMesh: e.Fltr.LqMe },
          });
        case 'perspectiveWarpTransform':
          return Object.assign(Object.assign({}, t), {
            type: 'perspective warp',
            filter: {
              vertices: e.Fltr.vertices.map(er),
              warpedVertices: e.Fltr.warpedVertices.map(er),
              quads: e.Fltr.quads.map(i => i.indices),
            },
          });
        case 'Crvs':
          return Object.assign(Object.assign({}, t), {
            type: 'curves',
            filter: Object.assign(
              { presetKind: k.presetKindType.decode(e.Fltr.presetKind) },
              e.Fltr.Adjs
                ? {
                    adjustments: e.Fltr.Adjs.map(i => {
                      let r = i.Chnl.map(k.Chnl.decode);
                      if (i['Crv '])
                        return {
                          channels: r,
                          curve: i['Crv '].map(o => {
                            let a = { x: o.Hrzn, y: o.Vrtc };
                            return (o.Cnty && (a.curved = !0), a);
                          }),
                        };
                      if (i.Mpng) return { channels: r, values: i.Mpng };
                      throw new Error('Unknown curve adjustment');
                    }),
                  }
                : {}
            ),
          });
        case 'BrgC':
          return Object.assign(Object.assign({}, t), {
            type: 'brightness/contrast',
            filter: {
              brightness: e.Fltr.Brgh,
              contrast: e.Fltr.Cntr,
              useLegacy: !!e.Fltr.useLegacy,
            },
          });
        default:
          if (n.throwForMissingFeatures)
            throw new Error(`Unknown filter classId: ${e.Fltr._classID}`);
          return;
      }
    else
      switch (e.filterID) {
        case 1098281575:
          return Object.assign(Object.assign({}, t), { type: 'average' });
        case 1114403360:
          return Object.assign(Object.assign({}, t), { type: 'blur' });
        case 1114403405:
          return Object.assign(Object.assign({}, t), { type: 'blur more' });
        case 1148416099:
          return Object.assign(Object.assign({}, t), { type: 'despeckle' });
        case 1180922912:
          return Object.assign(Object.assign({}, t), { type: 'facet' });
        case 1181902701:
          return Object.assign(Object.assign({}, t), { type: 'fragment' });
        case 1399353968:
          return Object.assign(Object.assign({}, t), { type: 'sharpen' });
        case 1399353925:
          return Object.assign(Object.assign({}, t), { type: 'sharpen edges' });
        case 1399353933:
          return Object.assign(Object.assign({}, t), { type: 'sharpen more' });
        case 1181639749:
          return Object.assign(Object.assign({}, t), { type: 'find edges' });
        case 1399616122:
          return Object.assign(Object.assign({}, t), { type: 'solarize' });
        case 1314149187:
          return Object.assign(Object.assign({}, t), { type: 'ntsc colors' });
        case 1231976050:
          return Object.assign(Object.assign({}, t), { type: 'invert' });
        default:
          if (n.throwForMissingFeatures) throw new Error(`Unknown filterID: ${e.filterID}`);
      }
  }
  function R1(e, n) {
    return {
      enabled: e.enab,
      validAtPosition: e.validAtPosition,
      maskEnabled: e.filterMaskEnable,
      maskLinked: e.filterMaskLinked,
      maskExtendWithWhite: e.filterMaskExtendWithWhite,
      list: e.filterFXList.map(t => T1(t, n)).filter(t => !!t),
    };
  }
  function Tt(e) {
    return (0, k.unitsValue)(e.radius, 'radius');
  }
  function B1(e) {
    let n = {
      _name: '',
      _classID: 'filterFX',
      'Nm  ': e.name,
      blendOptions: {
        _name: '',
        _classID: 'blendOptions',
        Opct: (0, k.unitsPercentF)(e.opacity),
        'Md  ': k.BlnM.encode(e.blendMode),
      },
      enab: e.enabled,
      hasoptions: e.hasOptions,
      FrgC: (0, k.serializeColor)(e.foregroundColor),
      BckC: (0, k.serializeColor)(e.backgroundColor),
    };
    switch (e.type) {
      case 'average':
        return Object.assign(Object.assign({}, n), { filterID: 1098281575 });
      case 'blur':
        return Object.assign(Object.assign({}, n), { filterID: 1114403360 });
      case 'blur more':
        return Object.assign(Object.assign({}, n), { filterID: 1114403405 });
      case 'box blur':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Box Blur', _classID: 'boxblur', 'Rds ': Tt(e.filter) },
          filterID: 697,
        });
      case 'gaussian blur':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Gaussian Blur', _classID: 'GsnB', 'Rds ': Tt(e.filter) },
          filterID: 1198747202,
        });
      case 'motion blur':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Motion Blur',
            _classID: 'MtnB',
            Angl: e.filter.angle,
            Dstn: (0, k.unitsValue)(e.filter.distance, 'distance'),
          },
          filterID: 1299476034,
        });
      case 'radial blur':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Radial Blur',
            _classID: 'RdlB',
            Amnt: e.filter.amount,
            BlrM: k.BlrM.encode(e.filter.method),
            BlrQ: k.BlrQ.encode(e.filter.quality),
          },
          filterID: 1382313026,
        });
      case 'shape blur':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Shape Blur',
            _classID: 'shapeBlur',
            'Rds ': Tt(e.filter),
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
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Smart Blur',
            _classID: 'SmrB',
            'Rds ': e.filter.radius,
            Thsh: e.filter.threshold,
            SmBQ: k.SmBQ.encode(e.filter.quality),
            SmBM: k.SmBM.encode(e.filter.mode),
          },
          filterID: 1399681602,
        });
      case 'surface blur':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Surface Blur',
            _classID: 'surfaceBlur',
            'Rds ': Tt(e.filter),
            Thsh: e.filter.threshold,
          },
          filterID: 701,
        });
      case 'displace':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Displace',
            _classID: 'Dspl',
            HrzS: e.filter.horizontalScale,
            VrtS: e.filter.verticalScale,
            DspM: k.DspM.encode(e.filter.displacementMap),
            UndA: k.UndA.encode(e.filter.undefinedAreas),
            DspF: {
              sig: e.filter.displacementFile.signature,
              path: e.filter.displacementFile.path,
            },
          },
          filterID: 1148416108,
        });
      case 'pinch':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Pinch', _classID: 'Pnch', Amnt: e.filter.amount },
          filterID: 1349411688,
        });
      case 'polar coordinates':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Polar Coordinates',
            _classID: 'Plr ',
            Cnvr: k.Cnvr.encode(e.filter.conversion),
          },
          filterID: 1349284384,
        });
      case 'ripple':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Ripple',
            _classID: 'Rple',
            Amnt: e.filter.amount,
            RplS: k.RplS.encode(e.filter.size),
          },
          filterID: 1383099493,
        });
      case 'shear':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Shear',
            _classID: 'Shr ',
            ShrP: e.filter.shearPoints.map(t => ({
              _name: '',
              _classID: 'Pnt ',
              Hrzn: t.x,
              Vrtc: t.y,
            })),
            UndA: k.UndA.encode(e.filter.undefinedAreas),
            ShrS: e.filter.shearStart,
            ShrE: e.filter.shearEnd,
          },
          filterID: 1399353888,
        });
      case 'spherize':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Spherize',
            _classID: 'Sphr',
            Amnt: e.filter.amount,
            SphM: k.SphM.encode(e.filter.mode),
          },
          filterID: 1399875698,
        });
      case 'twirl':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Twirl', _classID: 'Twrl', Angl: e.filter.angle },
          filterID: 1417114220,
        });
      case 'wave':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Wave',
            _classID: 'Wave',
            Wvtp: k.Wvtp.encode(e.filter.type),
            NmbG: e.filter.numberOfGenerators,
            WLMn: e.filter.wavelength.min,
            WLMx: e.filter.wavelength.max,
            AmMn: e.filter.amplitude.min,
            AmMx: e.filter.amplitude.max,
            SclH: e.filter.scale.x,
            SclV: e.filter.scale.y,
            UndA: k.UndA.encode(e.filter.undefinedAreas),
            RndS: e.filter.randomSeed,
          },
          filterID: 1466005093,
        });
      case 'zigzag':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'ZigZag',
            _classID: 'ZgZg',
            Amnt: e.filter.amount,
            NmbR: e.filter.ridges,
            ZZTy: k.ZZTy.encode(e.filter.style),
          },
          filterID: 1516722791,
        });
      case 'add noise':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Add Noise',
            _classID: 'AdNs',
            Dstr: k.Dstr.encode(e.filter.distribution),
            Nose: (0, k.unitsPercentF)(e.filter.amount),
            Mnch: e.filter.monochromatic,
            FlRs: e.filter.randomSeed,
          },
          filterID: 1097092723,
        });
      case 'despeckle':
        return Object.assign(Object.assign({}, n), { filterID: 1148416099 });
      case 'dust and scratches':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Dust & Scratches',
            _classID: 'DstS',
            'Rds ': e.filter.radius,
            Thsh: e.filter.threshold,
          },
          filterID: 1148417107,
        });
      case 'median':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Median', _classID: 'Mdn ', 'Rds ': Tt(e.filter) },
          filterID: 1298427424,
        });
      case 'reduce noise':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Reduce Noise',
            _classID: 'denoise',
            ClNs: (0, k.unitsPercentF)(e.filter.reduceColorNoise),
            Shrp: (0, k.unitsPercentF)(e.filter.sharpenDetails),
            removeJPEGArtifact: e.filter.removeJpegArtifact,
            channelDenoise: e.filter.channelDenoise.map(t =>
              Object.assign(
                {
                  _name: '',
                  _classID: 'channelDenoiseParams',
                  Chnl: t.channels.map(i => k.Chnl.encode(i)),
                  Amnt: t.amount,
                },
                t.preserveDetails ? { EdgF: t.preserveDetails } : {}
              )
            ),
            preset: e.filter.preset,
          },
          filterID: 633,
        });
      case 'color halftone':
        return Object.assign(Object.assign({}, n), {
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
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Crystallize',
            _classID: 'Crst',
            ClSz: e.filter.cellSize,
            FlRs: e.filter.randomSeed,
          },
          filterID: 1131574132,
        });
      case 'facet':
        return Object.assign(Object.assign({}, n), { filterID: 1180922912 });
      case 'fragment':
        return Object.assign(Object.assign({}, n), { filterID: 1181902701 });
      case 'mezzotint':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Mezzotint',
            _classID: 'Mztn',
            MztT: k.MztT.encode(e.filter.type),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1299870830,
        });
      case 'mosaic':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Mosaic',
            _classID: 'Msc ',
            ClSz: (0, k.unitsValue)(e.filter.cellSize, 'cellSize'),
          },
          filterID: 1299407648,
        });
      case 'pointillize':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Pointillize',
            _classID: 'Pntl',
            ClSz: e.filter.cellSize,
            FlRs: e.filter.randomSeed,
          },
          filterID: 1349416044,
        });
      case 'clouds':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Clouds', _classID: 'Clds', FlRs: e.filter.randomSeed },
          filterID: 1131177075,
        });
      case 'difference clouds':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Difference Clouds', _classID: 'DfrC', FlRs: e.filter.randomSeed },
          filterID: 1147564611,
        });
      case 'fibers':
        return Object.assign(Object.assign({}, n), {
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
        return Object.assign(Object.assign({}, n), {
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
            'Lns ': k.Lns.encode(e.filter.lensType),
          },
          filterID: 1282306886,
        });
      case 'sharpen':
        return Object.assign(Object.assign({}, n), { filterID: 1399353968 });
      case 'sharpen edges':
        return Object.assign(Object.assign({}, n), { filterID: 1399353925 });
      case 'sharpen more':
        return Object.assign(Object.assign({}, n), { filterID: 1399353933 });
      case 'smart sharpen':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Smart Sharpen',
            _classID: 'smartSharpen',
            Amnt: (0, k.unitsPercentF)(e.filter.amount),
            'Rds ': Tt(e.filter),
            Thsh: e.filter.threshold,
            Angl: e.filter.angle,
            moreAccurate: e.filter.moreAccurate,
            blur: k.blurType.encode(e.filter.blur),
            preset: e.filter.preset,
            sdwM: {
              _name: 'Parameters',
              _classID: 'adaptCorrectTones',
              Amnt: (0, k.unitsPercentF)(e.filter.shadow.fadeAmount),
              Wdth: (0, k.unitsPercentF)(e.filter.shadow.tonalWidth),
              'Rds ': e.filter.shadow.radius,
            },
            hglM: {
              _name: 'Parameters',
              _classID: 'adaptCorrectTones',
              Amnt: (0, k.unitsPercentF)(e.filter.highlight.fadeAmount),
              Wdth: (0, k.unitsPercentF)(e.filter.highlight.tonalWidth),
              'Rds ': e.filter.highlight.radius,
            },
          },
          filterID: 698,
        });
      case 'unsharp mask':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Unsharp Mask',
            _classID: 'UnsM',
            Amnt: (0, k.unitsPercentF)(e.filter.amount),
            'Rds ': Tt(e.filter),
            Thsh: e.filter.threshold,
          },
          filterID: 1433301837,
        });
      case 'diffuse':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Diffuse',
            _classID: 'Dfs ',
            'Md  ': k.DfsM.encode(e.filter.mode),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1147564832,
        });
      case 'emboss':
        return Object.assign(Object.assign({}, n), {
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
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Extrude',
            _classID: 'Extr',
            ExtS: e.filter.size,
            ExtD: e.filter.depth,
            ExtF: e.filter.solidFrontFaces,
            ExtM: e.filter.maskIncompleteBlocks,
            ExtT: k.ExtT.encode(e.filter.type),
            ExtR: k.ExtR.encode(e.filter.depthMode),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1165522034,
        });
      case 'find edges':
        return Object.assign(Object.assign({}, n), { filterID: 1181639749 });
      case 'solarize':
        return Object.assign(Object.assign({}, n), { filterID: 1399616122 });
      case 'tiles':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Tiles',
            _classID: 'Tls ',
            TlNm: e.filter.numberOfTiles,
            TlOf: e.filter.maximumOffset,
            FlCl: k.FlCl.encode(e.filter.fillEmptyAreaWith),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1416393504,
        });
      case 'trace contour':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Trace Contour',
            _classID: 'TrcC',
            'Lvl ': e.filter.level,
            'Edg ': k.CntE.encode(e.filter.edge),
          },
          filterID: 1416782659,
        });
      case 'wind':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Wind',
            _classID: 'Wnd ',
            WndM: k.WndM.encode(e.filter.method),
            Drct: k.Drct.encode(e.filter.direction),
          },
          filterID: 1466852384,
        });
      case 'de-interlace':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'De-Interlace',
            _classID: 'Dntr',
            IntE: k.IntE.encode(e.filter.eliminate),
            IntC: k.IntC.encode(e.filter.newFieldsBy),
          },
          filterID: 1148089458,
        });
      case 'ntsc colors':
        return Object.assign(Object.assign({}, n), { filterID: 1314149187 });
      case 'invert':
        return Object.assign(Object.assign({}, n), { filterID: 1231976050 });
      case 'custom':
        return Object.assign(Object.assign({}, n), {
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
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'High Pass', _classID: 'HghP', 'Rds ': Tt(e.filter) },
          filterID: 1214736464,
        });
      case 'maximum':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Maximum', _classID: 'Mxm ', 'Rds ': Tt(e.filter) },
          filterID: 1299737888,
        });
      case 'minimum':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Minimum', _classID: 'Mnm ', 'Rds ': Tt(e.filter) },
          filterID: 1299082528,
        });
      case 'offset':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Offset',
            _classID: 'Ofst',
            Hrzn: e.filter.horizontal,
            Vrtc: e.filter.vertical,
            'Fl  ': k.FlMd.encode(e.filter.undefinedAreas),
          },
          filterID: 1332114292,
        });
      case 'puppet':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Rigid Transform',
            _classID: 'rigidTransform',
            null: ['Ordn.Trgt'],
            rigidType: e.filter.rigidType,
            puppetShapeList: e.filter.puppetShapeList.map(t => ({
              _name: '',
              _classID: 'puppetShape',
              rigidType: t.rigidType,
              VrsM: 1,
              VrsN: 0,
              originalVertexArray: ds(new Float32Array(Qi(t.originalVertexArray))),
              deformedVertexArray: ds(new Float32Array(Qi(t.deformedVertexArray))),
              indexArray: ds(new Uint32Array(t.indexArray)),
              pinOffsets: Qi(t.pinOffsets),
              posFinalPins: Qi(t.posFinalPins),
              pinVertexIndices: t.pinVertexIndices,
              PinP: Qi(t.pinPosition),
              PnRt: t.pinRotation,
              PnOv: t.pinOverlay,
              PnDp: t.pinDepth,
              meshQuality: t.meshQuality,
              meshExpansion: t.meshExpansion,
              meshRigidity: t.meshRigidity,
              imageResolution: t.imageResolution,
              meshBoundaryPath: {
                _name: '',
                _classID: 'pathClass',
                pathComponents: t.meshBoundaryPath.pathComponents.map(i => ({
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
                      Anch: tr(o.anchor),
                      'Fwd ': tr(o.forward),
                      'Bwd ': tr(o.backward),
                      Smoo: o.smooth,
                    })),
                  })),
                })),
              },
              selectedPin: t.selectedPin,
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
        let t = {};
        for (let i = 0; i < e.filter.parameters.length; i++) {
          let { name: r, value: o } = e.filter.parameters[i],
            a = `${it[Math.floor(i / it.length)]}${it[i % it.length]}`;
          ((t[`PN${a}`] = r), (t[`PT${a}`] = 0), (t[`PF${a}`] = o));
        }
        return Object.assign(Object.assign({}, n), {
          Fltr: Object.assign(
            {
              _name: 'Oil Paint Plugin',
              _classID: 'PbPl',
              KnNm: e.filter.name,
              GpuY: e.filter.gpu,
              LIWy: e.filter.lighting,
              FPth: '1',
            },
            t
          ),
          filterID: 1348620396,
        });
      }
      case 'oil paint':
        return Object.assign(Object.assign({}, n), {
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
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Liquify', _classID: 'LqFy', LqMe: e.filter.liquifyMesh },
          filterID: 1282492025,
        });
      case 'perspective warp':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Perspective Warp',
            _classID: 'perspectiveWarpTransform',
            vertices: e.filter.vertices.map(tr),
            warpedVertices: e.filter.warpedVertices.map(tr),
            quads: e.filter.quads.map(t => ({ indices: t })),
          },
          filterID: 442,
        });
      case 'curves':
        return Object.assign(Object.assign({}, n), {
          Fltr: Object.assign(
            {
              _name: 'Curves',
              _classID: 'Crvs',
              presetKind: k.presetKindType.encode(e.filter.presetKind),
            },
            e.filter.adjustments
              ? {
                  Adjs: e.filter.adjustments.map(t =>
                    'curve' in t
                      ? {
                          _name: '',
                          _classID: 'CrvA',
                          Chnl: t.channels.map(k.Chnl.encode),
                          'Crv ': t.curve.map(i =>
                            Object.assign(
                              { _name: '', _classID: 'Pnt ', Hrzn: i.x, Vrtc: i.y },
                              i.curved ? { Cnty: !0 } : {}
                            )
                          ),
                        }
                      : {
                          _name: '',
                          _classID: 'CrvA',
                          Chnl: t.channels.map(k.Chnl.encode),
                          Mpng: t.values,
                        }
                  ),
                }
              : {}
          ),
          filterID: 1131574899,
        });
      case 'brightness/contrast':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'Brightness/Contrast',
            _classID: 'BrgC',
            Brgh: e.filter.brightness,
            Cntr: e.filter.contrast,
            useLegacy: !!e.filter.useLegacy,
          },
          filterID: 1114793795,
        });
      default:
        throw new Error(`Unknow filter type: ${e.type}`);
    }
  }
  function ju(e) {
    if (e.warp) return e.warp;
    if (!e.width || !e.height)
      throw new Error('You must provide width and height of the linked image in placedLayer');
    let n = e.width,
      t = e.height,
      i = 0,
      r = n / 3,
      o = (n * 2) / 3,
      a = n,
      s = 0,
      c = t / 3,
      l = (t * 2) / 3,
      f = t;
    return {
      style: 'custom',
      value: 0,
      perspective: 0,
      perspectiveOther: 0,
      rotate: 'horizontal',
      bounds: {
        top: { value: 0, units: 'Pixels' },
        left: { value: 0, units: 'Pixels' },
        bottom: { value: t, units: 'Pixels' },
        right: { value: n, units: 'Pixels' },
      },
      uOrder: 4,
      vOrder: 4,
      customEnvelopeWarp: {
        meshPoints: [
          { x: i, y: s },
          { x: r, y: s },
          { x: o, y: s },
          { x: a, y: s },
          { x: i, y: c },
          { x: r, y: c },
          { x: o, y: c },
          { x: a, y: c },
          { x: i, y: l },
          { x: r, y: l },
          { x: o, y: l },
          { x: a, y: l },
          { x: i, y: f },
          { x: r, y: f },
          { x: o, y: f },
          { x: a, y: f },
        ],
      },
    };
  }
  V(
    'SoLd',
    be('placedLayer'),
    (e, n, t) => {
      if ((0, v.readSignature)(e) !== 'soLD') throw new Error('Invalid SoLd type');
      let i = (0, v.readInt32)(e);
      if (i !== 4 && i !== 5) throw new Error('Invalid SoLd version');
      let r = (0, k.readVersionAndDescriptor)(e, !0);
      ((n.placedLayer = {
        id: r.Idnt,
        placed: r.placed,
        type: gi[r.Type],
        pageNumber: r.PgNm,
        totalPages: r.totalPages,
        frameStep: (0, k.frac)(r.frameStep),
        duration: (0, k.frac)(r.duration),
        frameCount: r.frameCount,
        transform: r.Trnf,
        width: r['Sz  '].Wdth,
        height: r['Sz  '].Hght,
        resolution: (0, k.parseUnits)(r.Rslt),
        warp: Nu(r.quiltWarp || r.warp),
      }),
        r.nonAffineTransform &&
          r.nonAffineTransform.some((o, a) => o !== r.Trnf[a]) &&
          (n.placedLayer.nonAffineTransform = r.nonAffineTransform),
        r.Crop && (n.placedLayer.crop = r.Crop),
        r.comp && (n.placedLayer.comp = r.comp),
        r.compInfo &&
          (n.placedLayer.compInfo = {
            compID: r.compInfo.compID,
            originalCompID: r.compInfo.originalCompID,
          }),
        r.filterFX && (n.placedLayer.filter = R1(r.filterFX, e)),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t, i;
      ((0, S.writeSignature)(e, 'soLD'), (0, S.writeInt32)(e, 4));
      let r = n.placedLayer;
      if (
        !r.id ||
        typeof r.id != 'string' ||
        !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(r.id)
      )
        throw new Error(
          'Placed layer ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
        );
      let o = Object.assign(
        Object.assign(
          {
            Idnt: r.id,
            placed: (t = r.placed) !== null && t !== void 0 ? t : r.id,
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
          Type: gi.indexOf(r.type),
          Trnf: r.transform,
          nonAffineTransform: (i = r.nonAffineTransform) !== null && i !== void 0 ? i : r.transform,
          warp: Io(ju(r)),
          'Sz  ': { _name: '', _classID: 'Pnt ', Wdth: r.width || 0, Hght: r.height || 0 },
          Rslt: r.resolution
            ? (0, k.unitsValue)(r.resolution, 'resolution')
            : { units: 'Density', value: 72 },
        }
      );
      if (
        (r.filter &&
          (o.filterFX = {
            _name: '',
            _classID: 'filterFXStyle',
            enab: r.filter.enabled,
            validAtPosition: r.filter.validAtPosition,
            filterMaskEnable: r.filter.maskEnabled,
            filterMaskLinked: r.filter.maskLinked,
            filterMaskExtendWithWhite: r.filter.maskExtendWithWhite,
            filterFXList: r.filter.list.map(a => B1(a)),
          }),
        r.warp && ms(r.warp))
      ) {
        let a = Io(r.warp);
        ((o.quiltWarp = a),
          (o.warp = {
            warpStyle: 'warpStyle.warpNone',
            warpValue: a.warpValue,
            warpPerspective: a.warpPerspective,
            warpPerspectiveOther: a.warpPerspectiveOther,
            warpRotate: a.warpRotate,
            bounds: a.bounds,
            uOrder: a.uOrder,
            vOrder: a.vOrder,
          }));
      } else delete o.quiltWarp;
      (r.comp && (o.comp = r.comp),
        r.compInfo && (o.compInfo = r.compInfo),
        (0, k.writeVersionAndDescriptor)(e, '', 'null', o, o.quiltWarp ? 'quiltWarp' : 'warp'));
    }
  );
  bn('SoLE', 'SoLd');
  V(
    'fxrp',
    be('referencePoint'),
    (e, n) => {
      n.referencePoint = { x: (0, v.readFloat64)(e), y: (0, v.readFloat64)(e) };
    },
    (e, n) => {
      ((0, S.writeFloat64)(e, n.referencePoint.x), (0, S.writeFloat64)(e, n.referencePoint.y));
    }
  );
  V(
    'Lr16',
    () => !1,
    (e, n, t, i, r) => {
      (0, v.readLayerInfo)(e, i, r);
    },
    (e, n) => {}
  );
  V(
    'Lr32',
    () => !1,
    (e, n, t, i, r) => {
      (0, v.readLayerInfo)(e, i, r);
    },
    (e, n) => {}
  );
  V(
    'LMsk',
    be('userMask'),
    (e, n) => {
      if (
        ((n.userMask = { colorSpace: (0, v.readColor)(e), opacity: (0, v.readUint16)(e) / 255 }),
        (0, v.readUint8)(e) !== 128)
      )
        throw new Error('Invalid flag value');
      (0, v.skipBytes)(e, 1);
    },
    (e, n) => {
      let t = n.userMask;
      ((0, S.writeColor)(e, t.colorSpace),
        (0, S.writeUint16)(e, (0, rt.clamp)(t.opacity, 0, 1) * 255),
        (0, S.writeUint8)(e, 128),
        (0, S.writeZeros)(e, 1));
    }
  );
  rt.MOCK_HANDLERS
    ? V(
        'Patt',
        e => e._Patt !== void 0,
        (e, n, t) => {
          n._Patt = (0, v.readBytes)(e, t());
        },
        (e, n) => !1
      )
    : V(
        'Patt',
        e => !!(e.patterns && e.patterns.length > 0),
        (e, n, t) => {
          for (; t() > 0;) {
            let i = (0, v.readPattern)(e);
            (n.patterns === void 0 && (n.patterns = []), n.patterns.push(i));
          }
        },
        (e, n, t, i) => {
          let r = n.patterns || [];
          for (let o of r) (0, S.writePattern)(e, o);
        }
      );
  bn('Pat2', 'Patt');
  bn('Pat3', 'Patt');
  rt.MOCK_HANDLERS &&
    V(
      'CAI ',
      e => e._CAI_ !== void 0,
      (e, n, t) => {
        n._CAI_ = (0, v.readBytes)(e, t());
      },
      (e, n) => {
        (0, S.writeBytes)(e, n._CAI_);
      }
    );
  rt.MOCK_HANDLERS &&
    V(
      'OCIO',
      e => e._OCIO !== void 0,
      (e, n, t) => {
        n._OCIO = (0, v.readBytes)(e, t());
      },
      (e, n) => {
        (0, S.writeBytes)(e, n._OCIO);
      }
    );
  rt.MOCK_HANDLERS &&
    V(
      'GenI',
      e => e._GenI !== void 0,
      (e, n, t) => {
        n._GenI = (0, v.readBytes)(e, t());
      },
      (e, n) => {
        (0, S.writeBytes)(e, n._GenI);
      }
    );
  function Lu(e) {
    let n = (0, v.readInt32)(e),
      t = (0, v.readInt32)(e),
      i = (0, v.readInt32)(e),
      r = (0, v.readInt32)(e);
    return { top: n, left: t, bottom: i, right: r };
  }
  function Pu(e, n) {
    ((0, S.writeInt32)(e, n.top),
      (0, S.writeInt32)(e, n.left),
      (0, S.writeInt32)(e, n.bottom),
      (0, S.writeInt32)(e, n.right));
  }
  V(
    'Anno',
    e => e.annotations !== void 0,
    (e, n, t) => {
      let i = (0, v.readUint16)(e),
        r = (0, v.readUint16)(e);
      if (i !== 2 || r !== 1) throw new Error('Invalid Anno version');
      let o = (0, v.readUint32)(e),
        a = [];
      for (let s = 0; s < o; s++) {
        (0, v.readUint32)(e);
        let c = (0, v.readSignature)(e),
          l = !!(0, v.readUint8)(e);
        ((0, v.readUint8)(e), (0, v.readUint16)(e));
        let f = Lu(e),
          h = Lu(e),
          u = (0, v.readColor)(e),
          d = (0, v.readPascalString)(e, 2),
          p = (0, v.readPascalString)(e, 2),
          _ = (0, v.readPascalString)(e, 2);
        ((0, v.readUint32)(e), (0, v.readSignature)(e));
        let m = (0, v.readUint32)(e),
          g;
        if (c === 'txtA')
          (m >= 2 && (0, v.readUint16)(e) === 65279
            ? (g = (0, v.readUnicodeStringWithLength)(e, (m - 2) / 2))
            : ((e.offset -= 2), (g = (0, v.readAsciiString)(e, m))),
            (g = g.replace(
              /\r/g,
              `
`
            )));
        else if (c === 'sndA') g = (0, v.readBytes)(e, m);
        else throw new Error('Unknown annotation type');
        a.push({
          type: c === 'txtA' ? 'text' : 'sound',
          open: l,
          iconLocation: f,
          popupLocation: h,
          color: u,
          author: d,
          name: p,
          date: _,
          data: g,
        });
      }
      ((n.annotations = a), (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.annotations;
      ((0, S.writeUint16)(e, 2), (0, S.writeUint16)(e, 1), (0, S.writeUint32)(e, t.length));
      for (let i of t) {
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
          Pu(e, i.iconLocation),
          Pu(e, i.popupLocation),
          (0, S.writeColor)(e, i.color),
          (0, S.writePascalString)(e, i.author || '', 2),
          (0, S.writePascalString)(e, i.name || '', 2),
          (0, S.writePascalString)(e, i.date || '', 2));
        let a = e.offset;
        ((0, S.writeUint32)(e, 0),
          (0, S.writeSignature)(e, r ? 'sndM' : 'txtC'),
          (0, S.writeUint32)(e, 0));
        let s = e.offset;
        if (r) (0, S.writeBytes)(e, i.data);
        else {
          (0, S.writeUint16)(e, 65279);
          let c = i.data.replace(/\n/g, '\r');
          for (let l = 0; l < c.length; l++) (0, S.writeUint16)(e, c.charCodeAt(l));
        }
        (e.view.setUint32(o, e.offset - o, !1),
          e.view.setUint32(a, e.offset - a, !1),
          e.view.setUint32(s - 4, e.offset - s, !1));
      }
    }
  );
  function Vu(e) {
    V(
      e,
      n => {
        let t = n;
        return !(
          !t.linkedFiles ||
          !t.linkedFiles.length ||
          (e === 'lnkE' && !t.linkedFiles.some(i => i.linkedFile))
        );
      },
      (n, t, i, r) => {
        let o = t;
        for (o.linkedFiles = o.linkedFiles || []; i() > 8;) {
          let a = fs(n),
            s = n.offset,
            c = (0, v.readSignature)(n),
            l = (0, v.readInt32)(n),
            f = (0, v.readPascalString)(n, 1),
            h = (0, v.readUnicodeString)(n),
            u = (0, v.readSignature)(n).trim(),
            d = (0, v.readSignature)(n).trim(),
            p = fs(n),
            m = (0, v.readUint8)(n) ? (0, k.readVersionAndDescriptor)(n) : void 0,
            g = c === 'liFE' ? (0, k.readVersionAndDescriptor)(n) : void 0,
            w = { id: f, name: h };
          if (
            (u && (w.type = u),
            d && (w.creator = d),
            m &&
              (w.descriptor = {
                compInfo: { compID: m.compInfo.compID, originalCompID: m.compInfo.originalCompID },
              }),
            c === 'liFE' && l > 3)
          ) {
            let b = (0, v.readInt32)(n),
              I = (0, v.readUint8)(n),
              M = (0, v.readUint8)(n),
              x = (0, v.readUint8)(n),
              A = (0, v.readUint8)(n),
              E = (0, v.readFloat64)(n),
              D = Math.floor(E),
              C = (E - D) * 1e3;
            w.time = new Date(Date.UTC(b, I, M, x, A, D, C)).toISOString();
          }
          let y = c === 'liFE' ? fs(n) : 0;
          for (
            c === 'liFA' && (0, v.skipBytes)(n, 8),
              c === 'liFD' && (w.data = (0, v.readBytes)(n, p)),
              l >= 5 && (w.childDocumentID = (0, v.readUnicodeString)(n)),
              l >= 6 && (w.assetModTime = (0, v.readFloat64)(n)),
              l >= 7 && (w.assetLockedState = (0, v.readUint8)(n)),
              c === 'liFE' && l === 2 && (w.data = (0, v.readBytes)(n, y)),
              n.skipLinkedFilesData && (w.data = void 0),
              e === 'lnkE' &&
                (w.linkedFile = {
                  fileSize: y,
                  name: g?.['Nm  '] || '',
                  fullPath: g?.fullPath || '',
                  originalPath: g?.originalPath || '',
                  relativePath: g?.relPath || '',
                }),
              o.linkedFiles.push(w);
            a % 4;
          )
            a++;
          n.offset = s + a;
        }
        (0, v.skipBytes)(n, i());
      },
      (n, t) => {
        var i, r, o, a, s, c, l, f, h;
        let u = t;
        for (let d of u.linkedFiles) {
          if ((e === 'lnkE') != !!d.linkedFile) continue;
          let p = 2;
          (d.assetLockedState != null
            ? (p = 7)
            : d.assetModTime != null
              ? (p = 6)
              : d.childDocumentID != null
                ? (p = 5)
                : e === 'lnkE' && (p = 3),
            us(n, 0));
          let _ = n.offset;
          if (
            ((0, S.writeSignature)(n, e === 'lnkE' ? 'liFE' : d.data ? 'liFD' : 'liFA'),
            (0, S.writeInt32)(n, p),
            !d.id ||
              typeof d.id != 'string' ||
              !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(d.id))
          )
            throw new Error(
              'Linked file ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
            );
          if (
            ((0, S.writePascalString)(n, d.id, 1),
            (0, S.writeUnicodeStringWithPadding)(n, d.name || ''),
            (0, S.writeSignature)(n, d.type ? `${d.type}    `.substring(0, 4) : '    '),
            (0, S.writeSignature)(n, d.creator ? `${d.creator}    `.substring(0, 4) : '\0\0\0\0'),
            us(n, d.data ? d.data.byteLength : 0),
            d.descriptor && d.descriptor.compInfo)
          ) {
            let g = {
              compInfo: {
                compID: d.descriptor.compInfo.compID,
                originalCompID: d.descriptor.compInfo.originalCompID,
              },
            };
            ((0, S.writeUint8)(n, 1), (0, k.writeVersionAndDescriptor)(n, '', 'null', g));
          } else (0, S.writeUint8)(n, 0);
          if (e === 'lnkE') {
            let g = {
              descVersion: 2,
              'Nm  ':
                (r = (i = d.linkedFile) === null || i === void 0 ? void 0 : i.name) !== null &&
                r !== void 0
                  ? r
                  : '',
              fullPath:
                (a = (o = d.linkedFile) === null || o === void 0 ? void 0 : o.fullPath) !== null &&
                a !== void 0
                  ? a
                  : '',
              originalPath:
                (c = (s = d.linkedFile) === null || s === void 0 ? void 0 : s.originalPath) !==
                  null && c !== void 0
                  ? c
                  : '',
              relPath:
                (f = (l = d.linkedFile) === null || l === void 0 ? void 0 : l.relativePath) !==
                  null && f !== void 0
                  ? f
                  : '',
            };
            (0, k.writeVersionAndDescriptor)(n, '', 'ExternalFileLink', g);
            let w = d.time ? new Date(d.time) : new Date();
            ((0, S.writeInt32)(n, w.getUTCFullYear()),
              (0, S.writeUint8)(n, w.getUTCMonth()),
              (0, S.writeUint8)(n, w.getUTCDate()),
              (0, S.writeUint8)(n, w.getUTCHours()),
              (0, S.writeUint8)(n, w.getUTCMinutes()),
              (0, S.writeFloat64)(n, w.getUTCSeconds() + w.getUTCMilliseconds() / 1e3));
          }
          (d.data
            ? (0, S.writeBytes)(n, d.data)
            : us(n, ((h = d.linkedFile) === null || h === void 0 ? void 0 : h.fileSize) || 0),
            p >= 5 && (0, S.writeUnicodeStringWithPadding)(n, d.childDocumentID || ''),
            p >= 6 && (0, S.writeFloat64)(n, d.assetModTime || 0),
            p >= 7 && (0, S.writeUint8)(n, d.assetLockedState || 0));
          let m = n.offset - _;
          for (n.view.setUint32(_ - 4, m, !1); m % 4;) (m++, (0, S.writeUint8)(n, 0));
        }
      }
    );
  }
  Vu('lnk2');
  Vu('lnkE');
  bn('lnkD', 'lnk2');
  bn('lnk3', 'lnk2');
  V(
    'pths',
    be('pathList'),
    (e, n) => {
      let t = (0, k.readVersionAndDescriptor)(e, !0);
      n.pathList = [];
    },
    (e, n) => {
      let t = { pathList: [] };
      (0, k.writeVersionAndDescriptor)(e, '', 'pathsDataClass', t);
    }
  );
  V(
    'lyvr',
    be('version'),
    (e, n) => (n.version = (0, v.readUint32)(e)),
    (e, n) => (0, S.writeUint32)(e, n.version)
  );
  V(
    'lfxs',
    () => !1,
    (e, n, t) => {
      if ((0, v.readUint32)(e) !== 0) throw new Error('Invalid lfxs version');
      let r = (0, k.readVersionAndDescriptor)(e);
      ((n.effects = (0, k.parseEffects)(r, !!e.logMissingFeatures)), (0, v.skipBytes)(e, t()));
    },
    (e, n, t, i) => {
      let r = (0, k.serializeEffects)(n.effects, !!i.logMissingFeatures, !0);
      ((0, S.writeUint32)(e, 0), (0, k.writeVersionAndDescriptor)(e, '', 'null', r));
    }
  );
  function Ne(e) {
    return n => !!n.adjustment && n.adjustment.type === e;
  }
  V(
    'brit',
    Ne('brightness/contrast'),
    (e, n, t) => {
      (n.adjustment ||
        (n.adjustment = {
          type: 'brightness/contrast',
          brightness: (0, v.readInt16)(e),
          contrast: (0, v.readInt16)(e),
          meanValue: (0, v.readInt16)(e),
          labColorOnly: !!(0, v.readUint8)(e),
          useLegacy: !0,
        }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.adjustment;
      ((0, S.writeInt16)(e, i.brightness || 0),
        (0, S.writeInt16)(e, i.contrast || 0),
        (0, S.writeInt16)(e, (t = i.meanValue) !== null && t !== void 0 ? t : 127),
        (0, S.writeUint8)(e, i.labColorOnly ? 1 : 0),
        (0, S.writeZeros)(e, 1));
    }
  );
  function vo(e) {
    let n = (0, v.readInt16)(e),
      t = (0, v.readInt16)(e),
      i = (0, v.readInt16)(e),
      r = (0, v.readInt16)(e),
      o = (0, v.readInt16)(e) / 100;
    return {
      shadowInput: n,
      highlightInput: t,
      shadowOutput: i,
      highlightOutput: r,
      midtoneInput: o,
    };
  }
  function nr(e, n) {
    ((0, S.writeInt16)(e, n.shadowInput),
      (0, S.writeInt16)(e, n.highlightInput),
      (0, S.writeInt16)(e, n.shadowOutput),
      (0, S.writeInt16)(e, n.highlightOutput),
      (0, S.writeInt16)(e, Math.round(n.midtoneInput * 100)));
  }
  V(
    'levl',
    Ne('levels'),
    (e, n, t) => {
      if ((0, v.readUint16)(e) !== 2) throw new Error('Invalid levl version');
      ((n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'levels',
        rgb: vo(e),
        red: vo(e),
        green: vo(e),
        blue: vo(e),
      })),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment,
        i = {
          shadowInput: 0,
          highlightInput: 255,
          shadowOutput: 0,
          highlightOutput: 255,
          midtoneInput: 1,
        };
      ((0, S.writeUint16)(e, 2),
        nr(e, t.rgb || i),
        nr(e, t.red || i),
        nr(e, t.green || i),
        nr(e, t.blue || i));
      for (let r = 0; r < 59; r++) nr(e, i);
    }
  );
  function xo(e) {
    let n = (0, v.readUint16)(e),
      t = [];
    for (let i = 0; i < n; i++) {
      let r = (0, v.readInt16)(e),
        o = (0, v.readInt16)(e);
      t.push({ input: o, output: r });
    }
    return t;
  }
  function mn(e, n) {
    (0, S.writeUint16)(e, n.length);
    for (let t of n) ((0, S.writeUint16)(e, t.output), (0, S.writeUint16)(e, t.input));
  }
  V(
    'curv',
    Ne('curves'),
    (e, n, t) => {
      if (((0, v.readUint8)(e), (0, v.readUint16)(e) !== 1))
        throw new Error('Invalid curv version');
      (0, v.readUint16)(e);
      let i = (0, v.readUint16)(e),
        r = { type: 'curves' };
      (i & 1 && (r.rgb = xo(e)),
        i & 2 && (r.red = xo(e)),
        i & 4 && (r.green = xo(e)),
        i & 8 && (r.blue = xo(e)),
        (n.adjustment = Object.assign(Object.assign({}, n.adjustment), r)),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment,
        { rgb: i, red: r, green: o, blue: a } = t,
        s = 0,
        c = 0;
      (i && i.length && ((s |= 1), c++),
        r && r.length && ((s |= 2), c++),
        o && o.length && ((s |= 4), c++),
        a && a.length && ((s |= 8), c++),
        (0, S.writeUint8)(e, 0),
        (0, S.writeUint16)(e, 1),
        (0, S.writeUint16)(e, 0),
        (0, S.writeUint16)(e, s),
        i && i.length && mn(e, i),
        r && r.length && mn(e, r),
        o && o.length && mn(e, o),
        a && a.length && mn(e, a),
        (0, S.writeSignature)(e, 'Crv '),
        (0, S.writeUint16)(e, 4),
        (0, S.writeUint16)(e, 0),
        (0, S.writeUint16)(e, c),
        i && i.length && ((0, S.writeUint16)(e, 0), mn(e, i)),
        r && r.length && ((0, S.writeUint16)(e, 1), mn(e, r)),
        o && o.length && ((0, S.writeUint16)(e, 2), mn(e, o)),
        a && a.length && ((0, S.writeUint16)(e, 3), mn(e, a)));
    }
  );
  V(
    'expA',
    Ne('exposure'),
    (e, n, t) => {
      if ((0, v.readUint16)(e) !== 1) throw new Error('Invalid expA version');
      ((n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'exposure',
        exposure: (0, v.readFloat32)(e),
        offset: (0, v.readFloat32)(e),
        gamma: (0, v.readFloat32)(e),
      })),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, S.writeUint16)(e, 1),
        (0, S.writeFloat32)(e, t.exposure),
        (0, S.writeFloat32)(e, t.offset),
        (0, S.writeFloat32)(e, t.gamma),
        (0, S.writeZeros)(e, 2));
    }
  );
  V(
    'vibA',
    Ne('vibrance'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.adjustment = { type: 'vibrance' }),
        i.vibrance !== void 0 && (n.adjustment.vibrance = i.vibrance),
        i.Strt !== void 0 && (n.adjustment.saturation = i.Strt),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment,
        i = {};
      (t.vibrance !== void 0 && (i.vibrance = t.vibrance),
        t.saturation !== void 0 && (i.Strt = t.saturation),
        (0, k.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  function Un(e) {
    return {
      a: (0, v.readInt16)(e),
      b: (0, v.readInt16)(e),
      c: (0, v.readInt16)(e),
      d: (0, v.readInt16)(e),
      hue: (0, v.readInt16)(e),
      saturation: (0, v.readInt16)(e),
      lightness: (0, v.readInt16)(e),
    };
  }
  function Tn(e, n) {
    let t = n || {};
    ((0, S.writeInt16)(e, t.a || 0),
      (0, S.writeInt16)(e, t.b || 0),
      (0, S.writeInt16)(e, t.c || 0),
      (0, S.writeInt16)(e, t.d || 0),
      (0, S.writeInt16)(e, t.hue || 0),
      (0, S.writeInt16)(e, t.saturation || 0),
      (0, S.writeInt16)(e, t.lightness || 0));
  }
  V(
    'hue2',
    Ne('hue/saturation'),
    (e, n, t) => {
      if ((0, v.readUint16)(e) !== 2) throw new Error('Invalid hue2 version');
      ((n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'hue/saturation',
        master: Un(e),
        reds: Un(e),
        yellows: Un(e),
        greens: Un(e),
        cyans: Un(e),
        blues: Un(e),
        magentas: Un(e),
      })),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, S.writeUint16)(e, 2),
        Tn(e, t.master),
        Tn(e, t.reds),
        Tn(e, t.yellows),
        Tn(e, t.greens),
        Tn(e, t.cyans),
        Tn(e, t.blues),
        Tn(e, t.magentas));
    }
  );
  function hs(e) {
    return {
      cyanRed: (0, v.readInt16)(e),
      magentaGreen: (0, v.readInt16)(e),
      yellowBlue: (0, v.readInt16)(e),
    };
  }
  function ps(e, n) {
    ((0, S.writeInt16)(e, n.cyanRed || 0),
      (0, S.writeInt16)(e, n.magentaGreen || 0),
      (0, S.writeInt16)(e, n.yellowBlue || 0));
  }
  V(
    'blnc',
    Ne('color balance'),
    (e, n, t) => {
      ((n.adjustment = {
        type: 'color balance',
        shadows: hs(e),
        midtones: hs(e),
        highlights: hs(e),
        preserveLuminosity: !!(0, v.readUint8)(e),
      }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      (ps(e, t.shadows || {}),
        ps(e, t.midtones || {}),
        ps(e, t.highlights || {}),
        (0, S.writeUint8)(e, t.preserveLuminosity ? 1 : 0),
        (0, S.writeZeros)(e, 1));
    }
  );
  V(
    'blwh',
    Ne('black & white'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.adjustment = {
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
        i.tintColor !== void 0 && (n.adjustment.tintColor = (0, k.parseColor)(i.tintColor)),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment,
        i = {
          'Rd  ': t.reds || 0,
          Yllw: t.yellows || 0,
          'Grn ': t.greens || 0,
          'Cyn ': t.cyans || 0,
          'Bl  ': t.blues || 0,
          Mgnt: t.magentas || 0,
          useTint: !!t.useTint,
          tintColor: (0, k.serializeColor)(t.tintColor),
          bwPresetKind: t.presetKind || 0,
          blackAndWhitePresetFileName: t.presetFileName || '',
        };
      (0, k.writeVersionAndDescriptor)(e, '', 'null', i);
    }
  );
  V(
    'phfl',
    Ne('photo filter'),
    (e, n, t) => {
      let i = (0, v.readUint16)(e);
      if (i !== 2 && i !== 3) throw new Error('Invalid phfl version');
      let r;
      (i === 2
        ? (r = (0, v.readColor)(e))
        : (r = {
            l: (0, v.readInt32)(e) / 100,
            a: (0, v.readInt32)(e) / 100,
            b: (0, v.readInt32)(e) / 100,
          }),
        (n.adjustment = {
          type: 'photo filter',
          color: r,
          density: (0, v.readUint32)(e) / 100,
          preserveLuminosity: !!(0, v.readUint8)(e),
        }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, S.writeUint16)(e, 2),
        (0, S.writeColor)(e, t.color || { l: 0, a: 0, b: 0 }),
        (0, S.writeUint32)(e, (t.density || 0) * 100),
        (0, S.writeUint8)(e, t.preserveLuminosity ? 1 : 0),
        (0, S.writeZeros)(e, 3));
    }
  );
  function So(e) {
    let n = (0, v.readInt16)(e),
      t = (0, v.readInt16)(e),
      i = (0, v.readInt16)(e);
    (0, v.skipBytes)(e, 2);
    let r = (0, v.readInt16)(e);
    return { red: n, green: t, blue: i, constant: r };
  }
  function ir(e, n) {
    let t = n || {};
    ((0, S.writeInt16)(e, t.red),
      (0, S.writeInt16)(e, t.green),
      (0, S.writeInt16)(e, t.blue),
      (0, S.writeZeros)(e, 2),
      (0, S.writeInt16)(e, t.constant));
  }
  V(
    'mixr',
    Ne('channel mixer'),
    (e, n, t) => {
      if ((0, v.readUint16)(e) !== 1) throw new Error('Invalid mixr version');
      let i = (n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'channel mixer',
        monochrome: !!(0, v.readUint16)(e),
      }));
      (i.monochrome || ((i.red = So(e)), (i.green = So(e)), (i.blue = So(e))),
        (i.gray = So(e)),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, S.writeUint16)(e, 1),
        (0, S.writeUint16)(e, t.monochrome ? 1 : 0),
        t.monochrome
          ? (ir(e, t.gray), (0, S.writeZeros)(e, 30))
          : (ir(e, t.red), ir(e, t.green), ir(e, t.blue), ir(e, t.gray)));
    }
  );
  var Uu = (0, rt.createEnum)('colorLookupType', '3dlut', {
      '3dlut': '3DLUT',
      abstractProfile: 'abstractProfile',
      deviceLinkProfile: 'deviceLinkProfile',
    }),
    Tu = (0, rt.createEnum)('LUTFormatType', 'look', {
      look: 'LUTFormatLOOK',
      cube: 'LUTFormatCUBE',
      '3dl': 'LUTFormat3DL',
    }),
    ko = (0, rt.createEnum)('colorLookupOrder', 'rgb', { rgb: 'rgbOrder', bgr: 'bgrOrder' });
  V(
    'clrL',
    Ne('color lookup'),
    (e, n, t) => {
      if ((0, v.readUint16)(e) !== 1) throw new Error('Invalid clrL version');
      let i = (0, k.readVersionAndDescriptor)(e);
      n.adjustment = { type: 'color lookup' };
      let r = n.adjustment;
      (i.lookupType !== void 0 && (r.lookupType = Uu.decode(i.lookupType)),
        i['Nm  '] !== void 0 && (r.name = i['Nm  ']),
        i.Dthr !== void 0 && (r.dither = i.Dthr),
        i.profile !== void 0 && (r.profile = i.profile),
        i.LUTFormat !== void 0 && (r.lutFormat = Tu.decode(i.LUTFormat)),
        i.dataOrder !== void 0 && (r.dataOrder = ko.decode(i.dataOrder)),
        i.tableOrder !== void 0 && (r.tableOrder = ko.decode(i.tableOrder)),
        i.LUT3DFileData !== void 0 && (r.lut3DFileData = i.LUT3DFileData),
        i.LUT3DFileName !== void 0 && (r.lut3DFileName = i.LUT3DFileName),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment,
        i = {};
      (t.lookupType !== void 0 && (i.lookupType = Uu.encode(t.lookupType)),
        t.name !== void 0 && (i['Nm  '] = t.name),
        t.dither !== void 0 && (i.Dthr = t.dither),
        t.profile !== void 0 && (i.profile = t.profile),
        t.lutFormat !== void 0 && (i.LUTFormat = Tu.encode(t.lutFormat)),
        t.dataOrder !== void 0 && (i.dataOrder = ko.encode(t.dataOrder)),
        t.tableOrder !== void 0 && (i.tableOrder = ko.encode(t.tableOrder)),
        t.lut3DFileData !== void 0 && (i.LUT3DFileData = t.lut3DFileData),
        t.lut3DFileName !== void 0 && (i.LUT3DFileName = t.lut3DFileName),
        (0, S.writeUint16)(e, 1),
        (0, k.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  V(
    'nvrt',
    Ne('invert'),
    (e, n, t) => {
      ((n.adjustment = { type: 'invert' }), (0, v.skipBytes)(e, t()));
    },
    () => {}
  );
  V(
    'post',
    Ne('posterize'),
    (e, n, t) => {
      ((n.adjustment = { type: 'posterize', levels: (0, v.readUint16)(e) }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.adjustment;
      ((0, S.writeUint16)(e, (t = i.levels) !== null && t !== void 0 ? t : 4),
        (0, S.writeZeros)(e, 2));
    }
  );
  V(
    'thrs',
    Ne('threshold'),
    (e, n, t) => {
      ((n.adjustment = { type: 'threshold', level: (0, v.readUint16)(e) }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.adjustment;
      ((0, S.writeUint16)(e, (t = i.level) !== null && t !== void 0 ? t : 128),
        (0, S.writeZeros)(e, 2));
    }
  );
  var Ru = ['', '', '', 'rgb', 'hsb', '', 'lab'];
  V(
    'grdm',
    Ne('gradient map'),
    (e, n, t) => {
      let i = (0, v.readUint16)(e);
      if (i !== 1 && i !== 3) throw new Error('Invalid grdm version');
      let r = { type: 'gradient map', gradientType: 'solid' };
      ((r.reverse = !!(0, v.readUint8)(e)), (r.dither = !!(0, v.readUint8)(e)));
      let o = !!(0, v.readUint8)(e);
      if ((e.offset--, o)) {
        let h = (0, v.readSignature)(e);
        r.method = k.gradientInterpolationMethodType.decode(h);
      }
      ((r.name = (0, v.readUnicodeString)(e)), (r.colorStops = []), (r.opacityStops = []));
      let a = (0, v.readUint16)(e);
      for (let h = 0; h < a; h++)
        (r.colorStops.push({
          location: (0, v.readUint32)(e),
          midpoint: (0, v.readUint32)(e) / 100,
          color: (0, v.readColor)(e),
        }),
          (0, v.skipBytes)(e, 2));
      let s = (0, v.readUint16)(e);
      for (let h = 0; h < s; h++)
        r.opacityStops.push({
          location: (0, v.readUint32)(e),
          midpoint: (0, v.readUint32)(e) / 100,
          opacity: (0, v.readUint16)(e) / 255,
        });
      if ((0, v.readUint16)(e) !== 2) throw new Error('Invalid grdm expansion count');
      let l = (0, v.readUint16)(e);
      if (((r.smoothness = l / 4096), (0, v.readUint16)(e) !== 32))
        throw new Error('Invalid grdm length');
      ((r.gradientType = (0, v.readUint16)(e) ? 'noise' : 'solid'),
        (r.randomSeed = (0, v.readUint32)(e)),
        (r.addTransparency = !!(0, v.readUint16)(e)),
        (r.restrictColors = !!(0, v.readUint16)(e)),
        (r.roughness = (0, v.readUint32)(e) / 4096),
        (r.colorModel = Ru[(0, v.readUint16)(e)] || 'rgb'),
        (r.min = [
          (0, v.readUint16)(e) / 32768,
          (0, v.readUint16)(e) / 32768,
          (0, v.readUint16)(e) / 32768,
          (0, v.readUint16)(e) / 32768,
        ]),
        (r.max = [
          (0, v.readUint16)(e) / 32768,
          (0, v.readUint16)(e) / 32768,
          (0, v.readUint16)(e) / 32768,
          (0, v.readUint16)(e) / 32768,
        ]),
        (0, v.skipBytes)(e, t()));
      for (let h of r.colorStops) h.location /= l;
      for (let h of r.opacityStops) h.location /= l;
      n.adjustment = r;
    },
    (e, n) => {
      var t, i, r;
      let o = n.adjustment;
      ((0, S.writeUint16)(e, o.method !== void 0 ? 3 : 1),
        (0, S.writeUint8)(e, o.reverse ? 1 : 0),
        (0, S.writeUint8)(e, o.dither ? 1 : 0),
        o.method !== void 0 &&
          (0, S.writeSignature)(e, k.gradientInterpolationMethodType.encode(o.method)),
        (0, S.writeUnicodeStringWithPadding)(e, o.name || ''),
        (0, S.writeUint16)(e, (o.colorStops && o.colorStops.length) || 0));
      let a = Math.round(((t = o.smoothness) !== null && t !== void 0 ? t : 1) * 4096);
      for (let c of o.colorStops || [])
        ((0, S.writeUint32)(e, Math.round(c.location * a)),
          (0, S.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, S.writeColor)(e, c.color),
          (0, S.writeZeros)(e, 2));
      (0, S.writeUint16)(e, (o.opacityStops && o.opacityStops.length) || 0);
      for (let c of o.opacityStops || [])
        ((0, S.writeUint32)(e, Math.round(c.location * a)),
          (0, S.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, S.writeUint16)(e, Math.round(c.opacity * 255)));
      ((0, S.writeUint16)(e, 2),
        (0, S.writeUint16)(e, a),
        (0, S.writeUint16)(e, 32),
        (0, S.writeUint16)(e, o.gradientType === 'noise' ? 1 : 0),
        (0, S.writeUint32)(e, o.randomSeed || 0),
        (0, S.writeUint16)(e, o.addTransparency ? 1 : 0),
        (0, S.writeUint16)(e, o.restrictColors ? 1 : 0),
        (0, S.writeUint32)(
          e,
          Math.round(((i = o.roughness) !== null && i !== void 0 ? i : 1) * 4096)
        ));
      let s = Ru.indexOf((r = o.colorModel) !== null && r !== void 0 ? r : 'rgb');
      (0, S.writeUint16)(e, s === -1 ? 3 : s);
      for (let c = 0; c < 4; c++)
        (0, S.writeUint16)(e, Math.round(((o.min && o.min[c]) || 0) * 32768));
      for (let c = 0; c < 4; c++)
        (0, S.writeUint16)(e, Math.round(((o.max && o.max[c]) || 0) * 32768));
      (0, S.writeZeros)(e, 4);
    }
  );
  function Yt(e) {
    return {
      c: (0, v.readInt16)(e),
      m: (0, v.readInt16)(e),
      y: (0, v.readInt16)(e),
      k: (0, v.readInt16)(e),
    };
  }
  function qt(e, n) {
    let t = n || {};
    ((0, S.writeInt16)(e, t.c),
      (0, S.writeInt16)(e, t.m),
      (0, S.writeInt16)(e, t.y),
      (0, S.writeInt16)(e, t.k));
  }
  V(
    'selc',
    Ne('selective color'),
    (e, n) => {
      if ((0, v.readUint16)(e) !== 1) throw new Error('Invalid selc version');
      let t = (0, v.readUint16)(e) ? 'absolute' : 'relative';
      ((0, v.skipBytes)(e, 8),
        (n.adjustment = {
          type: 'selective color',
          mode: t,
          reds: Yt(e),
          yellows: Yt(e),
          greens: Yt(e),
          cyans: Yt(e),
          blues: Yt(e),
          magentas: Yt(e),
          whites: Yt(e),
          neutrals: Yt(e),
          blacks: Yt(e),
        }));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, S.writeUint16)(e, 1),
        (0, S.writeUint16)(e, t.mode === 'absolute' ? 1 : 0),
        (0, S.writeZeros)(e, 8),
        qt(e, t.reds),
        qt(e, t.yellows),
        qt(e, t.greens),
        qt(e, t.cyans),
        qt(e, t.blues),
        qt(e, t.magentas),
        qt(e, t.whites),
        qt(e, t.neutrals),
        qt(e, t.blacks));
    }
  );
  V(
    'CgEd',
    e => {
      let n = e.adjustment;
      return n
        ? (n.type === 'brightness/contrast' && !n.useLegacy) ||
            ((n.type === 'levels' ||
              n.type === 'curves' ||
              n.type === 'exposure' ||
              n.type === 'channel mixer' ||
              n.type === 'hue/saturation') &&
              n.presetFileName !== void 0)
        : !1;
    },
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      if (i.Vrsn !== 1) throw new Error('Invalid CgEd version');
      ('presetFileName' in i
        ? (n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
            presetKind: i.presetKind,
            presetFileName: i.presetFileName,
          }))
        : 'curvesPresetFileName' in i
          ? (n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
              presetKind: i.curvesPresetKind,
              presetFileName: i.curvesPresetFileName,
            }))
          : 'mixerPresetFileName' in i
            ? (n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
                presetKind: i.mixerPresetKind,
                presetFileName: i.mixerPresetFileName,
              }))
            : (n.adjustment = {
                type: 'brightness/contrast',
                brightness: i.Brgh,
                contrast: i.Cntr,
                meanValue: i.means,
                useLegacy: !!i.useLegacy,
                labColorOnly: !!i['Lab '],
                auto: !!i.Auto,
              }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t, i, r, o;
      let a = n.adjustment;
      if (a.type === 'levels' || a.type === 'exposure' || a.type === 'hue/saturation') {
        let s = {
          Vrsn: 1,
          presetKind: (t = a.presetKind) !== null && t !== void 0 ? t : 1,
          presetFileName: a.presetFileName || '',
        };
        (0, k.writeVersionAndDescriptor)(e, '', 'null', s);
      } else if (a.type === 'curves') {
        let s = {
          Vrsn: 1,
          curvesPresetKind: (i = a.presetKind) !== null && i !== void 0 ? i : 1,
          curvesPresetFileName: a.presetFileName || '',
        };
        (0, k.writeVersionAndDescriptor)(e, '', 'null', s);
      } else if (a.type === 'channel mixer') {
        let s = {
          Vrsn: 1,
          mixerPresetKind: (r = a.presetKind) !== null && r !== void 0 ? r : 1,
          mixerPresetFileName: a.presetFileName || '',
        };
        (0, k.writeVersionAndDescriptor)(e, '', 'null', s);
      } else if (a.type === 'brightness/contrast') {
        let s = {
          Vrsn: 1,
          Brgh: a.brightness || 0,
          Cntr: a.contrast || 0,
          means: (o = a.meanValue) !== null && o !== void 0 ? o : 127,
          'Lab ': !!a.labColorOnly,
          useLegacy: !!a.useLegacy,
          Auto: !!a.auto,
        };
        (0, k.writeVersionAndDescriptor)(e, '', 'null', s);
      } else throw new Error('Unhandled CgEd case');
    }
  );
  function z1(e) {
    let n = [];
    function t(i) {
      var r;
      if (i.children)
        for (let o of i.children)
          (((r = o.text) === null || r === void 0 ? void 0 : r.index) !== void 0 &&
            (n[o.text.index] = o),
            t(o));
    }
    return (t(e), n);
  }
  V(
    'Txt2',
    be('engineData'),
    (e, n, t, i) => {
      let r = (0, v.readBytes)(e, t());
      n.engineData = (0, Fu.fromByteArray)(r);
      let o = z1(i),
        a = (0, gs.parseEngineData)(r),
        c = (0, O1.decodeEngineData2)(a).ResourceDict.TextFrameSet;
      if (c)
        for (let l = 0; l < c.length; l++) {
          let f = o[l];
          c[l].path && f?.text && (f.text.textPath = c[l].path);
        }
    },
    (e, n) => {
      let t = (0, Fu.toByteArray)(n.engineData);
      (0, S.writeBytes)(e, t);
    }
  );
  V(
    'FEid',
    be('filterEffectsMasks'),
    (e, n, t) => {
      let i = (0, v.readInt32)(e);
      if (i < 1 || i > 3) throw new Error(`Invalid filterEffects version ${i}`);
      for (n.filterEffectsMasks = []; t() > 8;) {
        if ((0, v.readUint32)(e)) throw new Error('filterEffects: 64 bit length is not supported');
        let r = (0, v.readUint32)(e),
          o = e.offset + r,
          a = (0, v.readPascalString)(e, 1),
          s = (0, v.readInt32)(e);
        if (s !== 1) throw new Error(`Invalid filterEffect version ${s}`);
        if ((0, v.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
        (0, v.readUint32)(e);
        let c = (0, v.readInt32)(e),
          l = (0, v.readInt32)(e),
          f = (0, v.readInt32)(e),
          h = (0, v.readInt32)(e),
          u = (0, v.readInt32)(e),
          d = (0, v.readInt32)(e),
          p = [];
        for (let m = 0; m < d + 2; m++)
          if ((0, v.readInt32)(e)) {
            if ((0, v.readUint32)(e))
              throw new Error('filterEffect: 64 bit length is not supported');
            let w = (0, v.readUint32)(e);
            if (!w) throw new Error('filterEffect: Empty channel');
            let y = (0, v.readUint16)(e),
              b = (0, v.readBytes)(e, w - 2);
            p.push({ compressionMode: y, data: b });
          } else p.push(void 0);
        if (
          (n.filterEffectsMasks.push({
            id: a,
            top: c,
            left: l,
            bottom: f,
            right: h,
            depth: u,
            channels: p,
          }),
          e.offset < o && (0, v.readUint8)(e))
        ) {
          let m = (0, v.readInt32)(e),
            g = (0, v.readInt32)(e),
            w = (0, v.readInt32)(e),
            y = (0, v.readInt32)(e);
          if ((0, v.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
          let b = (0, v.readUint32)(e),
            I = (0, v.readUint16)(e),
            M = (0, v.readBytes)(e, b - 2);
          n.filterEffectsMasks[n.filterEffectsMasks.length - 1].extra = {
            top: m,
            left: g,
            bottom: w,
            right: y,
            compressionMode: I,
            data: M,
          };
        }
        e.offset = o;
        let _ = r;
        for (; _ % 4;) (e.offset++, _++);
      }
    },
    (e, n) => {
      var t;
      (0, S.writeInt32)(e, 3);
      for (let i of n.filterEffectsMasks) {
        ((0, S.writeUint32)(e, 0), (0, S.writeUint32)(e, 0));
        let r = e.offset;
        ((0, S.writePascalString)(e, i.id, 1),
          (0, S.writeInt32)(e, 1),
          (0, S.writeUint32)(e, 0),
          (0, S.writeUint32)(e, 0));
        let o = e.offset;
        ((0, S.writeInt32)(e, i.top),
          (0, S.writeInt32)(e, i.left),
          (0, S.writeInt32)(e, i.bottom),
          (0, S.writeInt32)(e, i.right),
          (0, S.writeInt32)(e, i.depth));
        let a = Math.max(0, i.channels.length - 2);
        (0, S.writeInt32)(e, a);
        for (let l = 0; l < a + 2; l++) {
          let f = i.channels[l];
          ((0, S.writeInt32)(e, f ? 1 : 0),
            f &&
              ((0, S.writeUint32)(e, 0),
              (0, S.writeUint32)(e, f.data.length + 2),
              (0, S.writeUint16)(e, f.compressionMode),
              (0, S.writeBytes)(e, f.data)));
        }
        e.view.setUint32(o - 4, e.offset - o, !1);
        let s =
          (t = n.filterEffectsMasks[n.filterEffectsMasks.length - 1]) === null || t === void 0
            ? void 0
            : t.extra;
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
        let c = e.offset - r;
        for (e.view.setUint32(r - 4, c, !1); c % 4;) ((0, S.writeZeros)(e, 1), c++);
      }
    }
  );
  bn('FXid', 'FEid');
  V(
    'FMsk',
    be('filterMask'),
    (e, n) => {
      n.filterMask = { colorSpace: (0, v.readColor)(e), opacity: (0, v.readUint16)(e) / 255 };
    },
    (e, n) => {
      var t;
      ((0, S.writeColor)(e, n.filterMask.colorSpace),
        (0, S.writeUint16)(
          e,
          (0, rt.clamp)((t = n.filterMask.opacity) !== null && t !== void 0 ? t : 1, 0, 1) * 255
        ));
    }
  );
  V(
    'artd',
    e => e.artboards !== void 0,
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.artboards = {
        count: i['Cnt '],
        autoExpandOffset: {
          horizontal: i.autoExpandOffset.Hrzn,
          vertical: i.autoExpandOffset.Vrtc,
        },
        origin: { horizontal: i.origin.Hrzn, vertical: i.origin.Vrtc },
        autoExpandEnabled: i.autoExpandEnabled,
        autoNestEnabled: i.autoNestEnabled,
        autoPositionEnabled: i.autoPositionEnabled,
        shrinkwrapOnSaveEnabled: !!i.shrinkwrapOnSaveEnabled,
        docDefaultNewArtboardBackgroundColor: (0, k.parseColor)(
          i.docDefaultNewArtboardBackgroundColor
        ),
        docDefaultNewArtboardBackgroundType: i.docDefaultNewArtboardBackgroundType,
      }),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      var t, i, r, o, a;
      let s = n.artboards,
        c = {
          'Cnt ': s.count,
          autoExpandOffset: s.autoExpandOffset
            ? { Hrzn: s.autoExpandOffset.horizontal, Vrtc: s.autoExpandOffset.vertical }
            : { Hrzn: 0, Vrtc: 0 },
          origin: s.origin
            ? { Hrzn: s.origin.horizontal, Vrtc: s.origin.vertical }
            : { Hrzn: 0, Vrtc: 0 },
          autoExpandEnabled: (t = s.autoExpandEnabled) !== null && t !== void 0 ? t : !0,
          autoNestEnabled: (i = s.autoNestEnabled) !== null && i !== void 0 ? i : !0,
          autoPositionEnabled: (r = s.autoPositionEnabled) !== null && r !== void 0 ? r : !0,
          shrinkwrapOnSaveEnabled:
            (o = s.shrinkwrapOnSaveEnabled) !== null && o !== void 0 ? o : !0,
          docDefaultNewArtboardBackgroundColor: (0, k.serializeColor)(
            s.docDefaultNewArtboardBackgroundColor
          ),
          docDefaultNewArtboardBackgroundType:
            (a = s.docDefaultNewArtboardBackgroundType) !== null && a !== void 0 ? a : 1,
        };
      (0, k.writeVersionAndDescriptor)(e, '', 'null', c, 'artd');
    }
  );
  function bs(e) {
    return Object.keys(e)
      .map(n => e[n])
      .some(n => Array.isArray(n) && n.length > 1);
  }
  V(
    'lfx2',
    e => e.effects !== void 0 && !bs(e.effects),
    (e, n, t) => {
      if ((0, v.readUint32)(e) !== 0) throw new Error('Invalid lfx2 version');
      let r = (0, k.readVersionAndDescriptor)(e);
      ((n.effects = (0, k.parseEffects)(r, !!e.logMissingFeatures)), (0, v.skipBytes)(e, t()));
    },
    (e, n, t, i) => {
      let r = (0, k.serializeEffects)(n.effects, !!i.logMissingFeatures, !0);
      ((0, S.writeUint32)(e, 0), (0, k.writeVersionAndDescriptor)(e, '', 'null', r));
    }
  );
  V(
    'cinf',
    be('compositorUsed'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      function r(o) {
        return o.split('.')[1];
      }
      ((n.compositorUsed = { description: i.description, reason: i.reason, engine: r(i.Engn) }),
        i.Vrsn && (n.compositorUsed.version = i.Vrsn),
        i.psVersion && (n.compositorUsed.photoshopVersion = i.psVersion),
        i.enableCompCore && (n.compositorUsed.enableCompCore = r(i.enableCompCore)),
        i.enableCompCoreGPU && (n.compositorUsed.enableCompCoreGPU = r(i.enableCompCoreGPU)),
        i.enableCompCoreThreads &&
          (n.compositorUsed.enableCompCoreThreads = r(i.enableCompCoreThreads)),
        i.compCoreSupport && (n.compositorUsed.compCoreSupport = r(i.compCoreSupport)),
        i.compCoreGPUSupport && (n.compositorUsed.compCoreGPUSupport = r(i.compCoreGPUSupport)),
        (0, v.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.compositorUsed,
        i = { Vrsn: t.version || { major: 1, minor: 0, fix: 0 } };
      (t.photoshopVersion && (i.psVersion = t.photoshopVersion),
        (i.description = t.description),
        (i.reason = t.reason),
        (i.Engn = `Engn.${t.engine}`),
        t.enableCompCore && (i.enableCompCore = `enable.${t.enableCompCore}`),
        t.enableCompCoreGPU && (i.enableCompCoreGPU = `enable.${t.enableCompCoreGPU}`),
        t.enableCompCoreThreads && (i.enableCompCoreThreads = `enable.${t.enableCompCoreThreads}`),
        t.compCoreSupport && (i.compCoreSupport = `reason.${t.compCoreSupport}`),
        t.compCoreGPUSupport && (i.compCoreGPUSupport = `reason.${t.compCoreGPUSupport}`),
        (0, k.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  V(
    'extn',
    e => e._extn !== void 0,
    (e, n) => {
      let t = (0, k.readVersionAndDescriptor)(e);
      rt.MOCK_HANDLERS && (n._extn = t);
    },
    (e, n) => {
      rt.MOCK_HANDLERS && (0, k.writeVersionAndDescriptor)(e, '', 'null', n._extn);
    }
  );
  V(
    'iOpa',
    be('fillOpacity'),
    (e, n) => {
      ((n.fillOpacity = (0, v.readUint8)(e) / 255), (0, v.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, S.writeUint8)(e, n.fillOpacity * 255), (0, S.writeZeros)(e, 3));
    }
  );
  V(
    'brst',
    be('channelBlendingRestrictions'),
    (e, n, t) => {
      for (n.channelBlendingRestrictions = []; t() > 4;)
        n.channelBlendingRestrictions.push((0, v.readInt32)(e));
    },
    (e, n) => {
      for (let t of n.channelBlendingRestrictions) (0, S.writeInt32)(e, t);
    }
  );
  V(
    'tsly',
    be('transparencyShapesLayer'),
    (e, n) => {
      ((n.transparencyShapesLayer = !!(0, v.readUint8)(e)), (0, v.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, S.writeUint8)(e, n.transparencyShapesLayer ? 1 : 0), (0, S.writeZeros)(e, 3));
    }
  );
});
var ci = he(we => {
  'use strict';
  Object.defineProperty(we, '__esModule', { value: !0 });
  we.createWriter = V1;
  we.getWriterBuffer = G1;
  we.getWriterBufferNoCopy = $1;
  we.writeUint8 = _e;
  we.writeInt16 = yn;
  we.writeUint16 = ie;
  we.writeUint16LE = Zu;
  we.writeInt32 = $e;
  we.writeInt32LE = H1;
  we.writeUint32 = ve;
  we.writeFloat32 = Z1;
  we.writeFloat64 = ws;
  we.writeFixedPoint32 = X1;
  we.writeFixedPointPath32 = K1;
  we.writeBytes = or;
  we.writeZeros = Rn;
  we.writeSignature = Bn;
  we.writeAsciiString = W1;
  we.writePascalString = Eo;
  we.writeUnicodeStringWithoutLength = Xu;
  we.writeUnicodeStringWithoutLengthLE = Y1;
  we.writeUnicodeString = Ku;
  we.writeUnicodeStringWithPadding = q1;
  we.writeSection = St;
  we.writePsd = J1;
  we.writeColor = cb;
  we.writePattern = fb;
  var Me = un(),
    N1 = go(),
    j1 = Za();
  function V1(e = 4096) {
    let n = new ArrayBuffer(e),
      t = new DataView(n);
    return { buffer: n, view: t, offset: 0, tempBuffer: void 0 };
  }
  function G1(e) {
    return e.buffer.slice(0, e.offset);
  }
  function $1(e) {
    return new Uint8Array(e.buffer, 0, e.offset);
  }
  function _e(e, n) {
    let t = Jt(e, 1);
    e.view.setUint8(t, n);
  }
  function yn(e, n) {
    let t = Jt(e, 2);
    e.view.setInt16(t, n, !1);
  }
  function ie(e, n) {
    let t = Jt(e, 2);
    e.view.setUint16(t, n, !1);
  }
  function Zu(e, n) {
    let t = Jt(e, 2);
    e.view.setUint16(t, n, !0);
  }
  function $e(e, n) {
    let t = Jt(e, 4);
    e.view.setInt32(t, n, !1);
  }
  function H1(e, n) {
    let t = Jt(e, 4);
    e.view.setInt32(t, n, !0);
  }
  function ve(e, n) {
    let t = Jt(e, 4);
    e.view.setUint32(t, n, !1);
  }
  function Z1(e, n) {
    let t = Jt(e, 4);
    e.view.setFloat32(t, n, !1);
  }
  function ws(e, n) {
    let t = Jt(e, 8);
    e.view.setFloat64(t, n, !1);
  }
  function X1(e, n) {
    $e(e, n * 65536);
  }
  function K1(e, n) {
    $e(e, n * (1 << 24));
  }
  function or(e, n) {
    n &&
      (Qu(e, e.offset + n.length),
      new Uint8Array(e.buffer).set(n, e.offset),
      (e.offset += n.length));
  }
  function Rn(e, n) {
    for (let t = 0; t < n; t++) _e(e, 0);
  }
  function Bn(e, n) {
    if (n.length !== 4) throw new Error(`Invalid signature: '${n}'`);
    for (let t = 0; t < 4; t++) _e(e, n.charCodeAt(t));
  }
  function W1(e, n) {
    for (let t = 0; t < n.length; t++) _e(e, n.charCodeAt(t));
  }
  function Eo(e, n, t) {
    let i = n.length;
    if (i > 255) throw new Error('String too long');
    _e(e, i);
    for (let r = 0; r < i; r++) {
      let o = n.charCodeAt(r);
      _e(e, o < 128 ? o : 63);
    }
    for (; ++i % t;) _e(e, 0);
  }
  function Xu(e, n) {
    for (let t = 0; t < n.length; t++) ie(e, n.charCodeAt(t));
  }
  function Y1(e, n) {
    for (let t = 0; t < n.length; t++) Zu(e, n.charCodeAt(t));
  }
  function Ku(e, n) {
    (ve(e, n.length), Xu(e, n));
  }
  function q1(e, n) {
    ve(e, n.length + 1);
    for (let t = 0; t < n.length; t++) ie(e, n.charCodeAt(t));
    ie(e, 0);
  }
  function Wu(e = []) {
    let n = 0;
    for (let t of e) {
      let { width: i, height: r } = rr(t);
      if (((n = Math.max(n, 2 * r + 2 * i * r)), t.mask)) {
        let { width: o, height: a } = rr(t.mask);
        n = Math.max(n, 2 * a + 2 * o * a);
      }
      if (t.realMask) {
        let { width: o, height: a } = rr(t.realMask);
        n = Math.max(n, 2 * a + 2 * o * a);
      }
      t.children && (n = Math.max(n, Wu(t.children)));
    }
    return n;
  }
  function St(e, n, t, i = !1, r = !1) {
    r && ve(e, 0);
    let o = e.offset;
    (ve(e, 0), t());
    let a = e.offset - o - 4,
      s = a;
    for (; s % n;) (_e(e, 0), s++);
    (i && (a = s), e.view.setUint32(o, a, !1));
  }
  function Yu(e) {
    var n;
    (n = e.children) === null || n === void 0 || n.forEach(Yu);
    let t = e.imageData;
    if (t && (t.data instanceof Uint32Array || t.data instanceof Uint16Array))
      throw new Error('imageData has incorrect bitDepth');
    if ('mask' in e && e.mask) {
      let i = e.mask.imageData;
      if (i && (i.data instanceof Uint32Array || i.data instanceof Uint16Array))
        throw new Error('mask imageData has incorrect bitDepth');
    }
  }
  function J1(e, n, t = {}) {
    var i;
    if (!(+n.width > 0 && +n.height > 0)) throw new Error('Invalid document size');
    if ((n.width > 3e4 || n.height > 3e4) && !t.psb)
      throw new Error('Document size is too large (max is 30000x30000, use PSB format instead)');
    let r = (i = n.bitsPerChannel) !== null && i !== void 0 ? i : 8;
    if (r !== 8) throw new Error('bitsPerChannel other than 8 are not supported for writing');
    Yu(n);
    let o = Object.assign({}, n.imageResources),
      a = Object.assign(Object.assign({}, t), { layerIds: new Set(), layerToId: new Map() });
    a.generateThumbnail && (o.thumbnail = rb(n));
    let s = n.imageData;
    if (
      (!s &&
        n.canvas &&
        (s = n.canvas.getContext('2d').getImageData(0, 0, n.canvas.width, n.canvas.height)),
      s && (n.width !== s.width || n.height !== s.height))
    )
      throw new Error('Document canvas must have the same size as document');
    let c = !!s && (0, Me.hasAlpha)(s),
      l = Math.max(Wu(n.children), 8 * n.width * n.height + 2 * n.height);
    ((e.tempBuffer = new Uint8Array(l)),
      Bn(e, '8BPS'),
      ie(e, t.psb ? 2 : 1),
      Rn(e, 6),
      ie(e, c ? 4 : 3),
      ve(e, n.height),
      ve(e, n.width),
      ie(e, r),
      ie(e, 3),
      St(e, 1, () => {
        var _, m, g;
        if (n.palette) {
          for (let w = 0; w < 256; w++)
            _e(e, ((_ = n.palette[w]) === null || _ === void 0 ? void 0 : _.r) || 0);
          for (let w = 0; w < 256; w++)
            _e(e, ((m = n.palette[w]) === null || m === void 0 ? void 0 : m.g) || 0);
          for (let w = 0; w < 256; w++)
            _e(e, ((g = n.palette[w]) === null || g === void 0 ? void 0 : g.b) || 0);
        }
      }));
    let f = [];
    (Ju(f, n.children),
      f.length || f.push({}),
      (o.layersGroup = f.map(_ => _.linkGroup || 0)),
      (o.layerGroupsEnabledId = f.map(_ => (_.linkGroupEnabled == !1 ? 0 : 1))),
      St(e, 1, () => {
        for (let _ of j1.resourceHandlers) {
          let m = _.has(o),
            g = m === !1 ? 0 : m === !0 ? 1 : m;
          for (let w = 0; w < g; w++)
            (Bn(e, '8BIM'), ie(e, _.key), Eo(e, '', 2), St(e, 2, () => _.write(e, o, w)));
        }
      }),
      St(
        e,
        2,
        () => {
          (Q1(e, f, n, c, a), nb(e, n.globalLayerMaskInfo), qu(e, n, n, a));
        },
        void 0,
        !!a.psb
      ));
    let h = c ? [0, 1, 2, 3] : [0, 1, 2],
      u = s ? s.width : n.width,
      d = s ? s.height : n.height,
      p = { data: new Uint8Array(u * d * 4), width: u, height: d };
    if ((ie(e, 1), Me.RAW_IMAGE_DATA && n.imageDataRaw))
      (console.log('writing raw image data'), or(e, n.imageDataRaw));
    else {
      if (
        (s && p.data.set(new Uint8Array(s.data.buffer, s.data.byteOffset, s.data.byteLength)), c)
      ) {
        let _ = p.width * p.height * 4,
          m = p.data;
        for (let g = 0; g < _; g += 4) {
          let w = m[g + 3];
          if (w != 0 && w != 255) {
            let y = w / 255,
              b = 255 * (1 - y);
            ((m[g + 0] = m[g + 0] * y + b),
              (m[g + 1] = m[g + 1] * y + b),
              (m[g + 2] = m[g + 2] * y + b));
          }
        }
      }
      or(e, (0, Me.writeDataRLE)(e.tempBuffer, p, h, !!t.psb));
    }
  }
  function Q1(e, n, t, i, r) {
    St(
      e,
      4,
      () => {
        var o;
        yn(e, i ? -n.length : n.length);
        let a = n.map((s, c) => ob(e.tempBuffer, s, c === 0, r));
        for (let s of a) {
          let { layer: c, top: l, left: f, bottom: h, right: u, channels: d } = s;
          ($e(e, l), $e(e, f), $e(e, h), $e(e, u), ie(e, d.length));
          for (let _ of d) (yn(e, _.id), r.psb && ve(e, 0), ve(e, _.length));
          (Bn(e, '8BIM'),
            Bn(e, Me.fromBlendMode[c.blendMode] || 'norm'),
            _e(
              e,
              Math.round(
                (0, Me.clamp)((o = c.opacity) !== null && o !== void 0 ? o : 1, 0, 1) * 255
              )
            ),
            _e(e, c.clipping ? 1 : 0));
          let p = 8;
          (c.transparencyProtected && (p |= 1),
            c.hidden && (p |= 2),
            (c.vectorMask || (c.sectionDivider && c.sectionDivider.type !== 0) || c.adjustment) &&
              (p |= 16),
            c.effectsOpen && (p |= 32),
            _e(e, p),
            _e(e, 0),
            St(e, 1, () => {
              (eb(e, c, s), tb(e, c), Eo(e, (c.name || '').substring(0, 255), 4), qu(e, c, t, r));
            }));
        }
        for (let s of a) for (let c of s.channels) (ie(e, c.compression), c.data && or(e, c.data));
      },
      !0,
      r.psb
    );
  }
  function eb(e, { mask: n, realMask: t }, i) {
    St(e, 1, () => {
      if (!n && !t) return;
      let r = 0,
        o = 0,
        a = 0;
      n &&
        (n.userMaskDensity !== void 0 && (r |= 1),
        n.userMaskFeather !== void 0 && (r |= 2),
        n.vectorMaskDensity !== void 0 && (r |= 4),
        n.vectorMaskFeather !== void 0 && (r |= 8),
        n.disabled && (o |= 2),
        n.positionRelativeToLayer && (o |= 1),
        n.fromVectorData && (o |= 8),
        r && (o |= 16));
      let s = i.mask || {};
      if (
        ($e(e, s.top || 0),
        $e(e, s.left || 0),
        $e(e, s.bottom || 0),
        $e(e, s.right || 0),
        _e(e, (n && n.defaultColor) || 0),
        _e(e, o),
        t)
      ) {
        (t.disabled && (a |= 2),
          t.positionRelativeToLayer && (a |= 1),
          t.fromVectorData && (a |= 8));
        let c = i.realMask || {};
        (_e(e, a),
          _e(e, t.defaultColor || 0),
          $e(e, c.top || 0),
          $e(e, c.left || 0),
          $e(e, c.bottom || 0),
          $e(e, c.right || 0));
      }
      (r &&
        n &&
        (_e(e, r),
        n.userMaskDensity !== void 0 && _e(e, Math.round(n.userMaskDensity * 255)),
        n.userMaskFeather !== void 0 && ws(e, n.userMaskFeather),
        n.vectorMaskDensity !== void 0 && _e(e, Math.round(n.vectorMaskDensity * 255)),
        n.vectorMaskFeather !== void 0 && ws(e, n.vectorMaskFeather)),
        Rn(e, 2));
    });
  }
  function Do(e, n) {
    (_e(e, n[0]), _e(e, n[1]), _e(e, n[2]), _e(e, n[3]));
  }
  function tb(e, n) {
    St(e, 1, () => {
      let t = n.blendingRanges;
      if (t) {
        (Do(e, t.compositeGrayBlendSource), Do(e, t.compositeGraphBlendDestinationRange));
        for (let i of t.ranges) (Do(e, i.sourceRange), Do(e, i.destRange));
      }
    });
  }
  function nb(e, n) {
    St(e, 1, () => {
      n &&
        (ie(e, n.overlayColorSpace),
        ie(e, n.colorSpace1),
        ie(e, n.colorSpace2),
        ie(e, n.colorSpace3),
        ie(e, n.colorSpace4),
        ie(e, Math.round(n.opacity * 255)),
        _e(e, n.kind),
        Rn(e, 3));
    });
  }
  function qu(e, n, t, i) {
    for (let r of N1.infoHandlers) {
      let o = r.key;
      if (
        !(o === 'Txt2' && i.invalidateTextLayers) &&
        (o === 'vmsk' && i.psb && (o = 'vsms'), r.has(n))
      ) {
        let a = i.psb && Me.largeAdditionalInfoKeys.indexOf(o) !== -1,
          s = o !== 'Txt2' && o !== 'cinf' && o !== 'extn' && o !== 'CAI ' && o !== 'OCIO',
          c =
            o === 'Txt2' ||
            o === 'luni' ||
            o === 'vmsk' ||
            o === 'artb' ||
            o === 'artd' ||
            o === 'vogk' ||
            o === 'SoLd' ||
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
        (Bn(e, a ? '8B64' : '8BIM'),
          Bn(e, o),
          St(
            e,
            c ? 4 : 2,
            () => {
              r.write(e, n, t, i);
            },
            s,
            a
          ));
      }
    }
  }
  function Ju(e, n) {
    if (n)
      for (let t of n) {
        if (t.children && t.canvas)
          throw new Error("Invalid layer, cannot have both 'canvas' and 'children' properties");
        if (t.children && t.imageData)
          throw new Error("Invalid layer, cannot have both 'imageData' and 'children' properties");
        t.children
          ? (e.push({ name: '</Layer group>', sectionDivider: { type: 3 } }),
            Ju(e, t.children),
            e.push(
              Object.assign(Object.assign({}, t), {
                blendMode: t.blendMode === 'pass through' ? 'normal' : t.blendMode,
                sectionDivider: {
                  type: t.opened === !1 ? 2 : 1,
                  key: Me.fromBlendMode[t.blendMode] || 'pass',
                  subType: 0,
                },
              })
            ))
          : e.push(Object.assign({}, t));
      }
  }
  function ib(e, n) {
    let t = e.buffer.byteLength;
    do t *= 2;
    while (n > t);
    let i = new ArrayBuffer(t),
      r = new Uint8Array(i),
      o = new Uint8Array(e.buffer);
    (r.set(o), (e.buffer = i), (e.view = new DataView(e.buffer)));
  }
  function Qu(e, n) {
    n > e.buffer.byteLength && ib(e, n);
  }
  function Jt(e, n) {
    let t = e.offset;
    return (Qu(e, (e.offset += n)), t);
  }
  function rb(e) {
    let n = (0, Me.createCanvas)(10, 10),
      t = 1;
    e.width > e.height
      ? ((n.width = 160),
        (n.height = Math.floor(e.height * (n.width / e.width))),
        (t = n.width / e.width))
      : ((n.height = 160),
        (n.width = Math.floor(e.width * (n.height / e.height))),
        (t = n.height / e.height));
    let i = n.getContext('2d');
    return (
      i.scale(t, t),
      e.imageData
        ? i.drawImage((0, Me.imageDataToCanvas)(e.imageData), 0, 0)
        : e.canvas && i.drawImage(e.canvas, 0, 0),
      n
    );
  }
  function Gu(e, n, t, i, r, o) {
    let a = i.top | 0,
      s = i.left | 0,
      c = i.right | 0,
      l = i.bottom | 0,
      { width: f, height: h } = rr(i),
      u = i.imageData;
    if (
      (!u && i.canvas && f && h && (u = i.canvas.getContext('2d').getImageData(0, 0, f, h)),
      u && (u.width !== f || u.height !== h))
    )
      throw new Error('Invalid imageData dimentions');
    ((c = s + f), (l = a + h));
    let d, p;
    (Me.RAW_IMAGE_DATA && t[o ? 'realMaskDataRaw' : 'maskDataRaw']
      ? ((d = t[o ? 'realMaskDataRaw' : 'maskDataRaw']),
        (p = t[o ? 'realMaskDataRawCompression' : 'maskDataRawCompression']))
      : u
        ? r.compress
          ? ((d = (0, Me.writeDataZipWithoutPrediction)(u, [0])), (p = 2))
          : ((d = (0, Me.writeDataRLE)(e, u, [0], !!r.psb)), (p = 1))
        : ((d = new Uint8Array(0)), (p = 1)),
      n.channels.push({ id: o ? -3 : -2, compression: p, data: d, length: 2 + d.length }),
      (n[o ? 'realMask' : 'mask'] = { top: a, left: s, right: c, bottom: l }));
  }
  function ys(e) {
    return e
      ? { top: e.top || 0, left: e.left || 0, right: e.right || 0, bottom: e.bottom || 0 }
      : void 0;
  }
  function ob(e, n, t, i) {
    if (n.rawData)
      return Object.assign(
        Object.assign(
          {
            layer: n,
            channels: n.rawData.channels.map(o => {
              var a, s;
              return Object.assign(Object.assign({}, o), {
                length:
                  2 +
                  ((s = (a = o.data) === null || a === void 0 ? void 0 : a.byteLength) !== null &&
                  s !== void 0
                    ? s
                    : 0),
              });
            }),
          },
          ys(n)
        ),
        { mask: ys(n.mask), realMask: ys(n.realMask) }
      );
    let r = sb(e, n, t, i);
    return (n.mask && Gu(e, r, n, n.mask, i, !1), n.realMask && Gu(e, r, n, n.realMask, i, !0), r);
  }
  function rr({ canvas: e, imageData: n }) {
    var t, i, r, o;
    let a =
        (i = (t = n?.width) !== null && t !== void 0 ? t : e?.width) !== null && i !== void 0
          ? i
          : 0,
      s =
        (o = (r = n?.height) !== null && r !== void 0 ? r : e?.height) !== null && o !== void 0
          ? o
          : 0;
    return { width: a, height: s };
  }
  function ab(e, n, t, i, r) {
    if (e.data instanceof Uint32Array || e.data instanceof Uint16Array)
      throw new Error('imageData has incorrect bit depth');
    let o = (0, Me.createImageData)(i, r),
      a = e.data,
      s = o.data;
    for (let c = 0; c < r; c++)
      for (let l = 0; l < i; l++) {
        let f = (l + n + (c + t) * e.width) * 4,
          h = (l + c * i) * 4;
        ((s[h] = a[f]), (s[h + 1] = a[f + 1]), (s[h + 2] = a[f + 2]), (s[h + 3] = a[f + 3]));
      }
    return o;
  }
  function sb(e, n, t, i) {
    var r;
    let o = n.top | 0,
      a = n.left | 0,
      s = n.right | 0,
      c = n.bottom | 0,
      l = [
        { id: -1, compression: 0, data: void 0, length: 2 },
        { id: 0, compression: 0, data: void 0, length: 2 },
        { id: 1, compression: 0, data: void 0, length: 2 },
        { id: 2, compression: 0, data: void 0, length: 2 },
      ],
      { width: f, height: h } = rr(n);
    if (!(n.canvas || n.imageData) || !f || !h)
      return ((s = a), (c = o), { layer: n, top: o, left: a, right: s, bottom: c, channels: l });
    ((s = a + f), (c = o + h));
    let u = n.imageData || n.canvas.getContext('2d').getImageData(0, 0, f, h);
    if (i.trimImageData) {
      let p = lb(u);
      if (p.left !== 0 || p.top !== 0 || p.right !== u.width || p.bottom !== u.height) {
        if (
          ((a += p.left),
          (o += p.top),
          (s -= u.width - p.right),
          (c -= u.height - p.bottom),
          (f = s - a),
          (h = c - o),
          !f || !h)
        )
          return { layer: n, top: o, left: a, right: s, bottom: c, channels: l };
        u = ab(u, p.left, p.top, f, h);
      }
    }
    let d = [0, 1, 2];
    return (
      (!t ||
        i.noBackground ||
        n.mask ||
        (0, Me.hasAlpha)(u) ||
        (Me.RAW_IMAGE_DATA && !((r = n.imageDataRaw) === null || r === void 0) && r[-1])) &&
        d.unshift(-1),
      (l = d.map(p => {
        let _ = (0, Me.offsetForChannel)(p, !1),
          m,
          g;
        return (
          Me.RAW_IMAGE_DATA && n.imageDataRaw
            ? ((m = n.imageDataRaw[p]), (g = n.imageDataRawCompression[p]))
            : i.compress
              ? ((m = (0, Me.writeDataZipWithoutPrediction)(u, [_])), (g = 2))
              : ((m = (0, Me.writeDataRLE)(e, u, [_], !!i.psb)), (g = 1)),
          { id: p, compression: g, data: m, length: 2 + m.length }
        );
      })),
      { layer: n, top: o, left: a, right: s, bottom: c, channels: l }
    );
  }
  function $u({ data: e, width: n }, t, i, r) {
    let o = ((t * n + i) * 4 + 3) | 0,
      a = (o + (r - i) * 4) | 0;
    for (let s = o; s < a; s = (s + 4) | 0) if (e[s] !== 0) return !1;
    return !0;
  }
  function Hu({ data: e, width: n }, t, i, r) {
    let o = (n * 4) | 0,
      a = (i * o + t * 4 + 3) | 0;
    for (let s = i, c = a; s < r; s++, c = (c + o) | 0) if (e[c] !== 0) return !1;
    return !0;
  }
  function lb(e) {
    let n = 0,
      t = 0,
      i = e.width,
      r = e.height;
    for (; n < r && $u(e, n, t, i);) n++;
    for (; r > n && $u(e, r - 1, t, i);) r--;
    for (; t < i && Hu(e, t, n, r);) t++;
    for (; i > t && Hu(e, i - 1, n, r);) i--;
    return { top: n, left: t, right: i, bottom: r };
  }
  function cb(e, n) {
    n
      ? 'r' in n
        ? (ie(e, 0),
          ie(e, Math.round(n.r * 257)),
          ie(e, Math.round(n.g * 257)),
          ie(e, Math.round(n.b * 257)),
          ie(e, 0))
        : 'fr' in n
          ? (ie(e, 0),
            ie(e, Math.round(n.fr * 255 * 257)),
            ie(e, Math.round(n.fg * 255 * 257)),
            ie(e, Math.round(n.fb * 255 * 257)),
            ie(e, 0))
          : 'l' in n
            ? (ie(e, 7),
              yn(e, Math.round(n.l * 1e4)),
              yn(e, Math.round(n.a < 0 ? n.a * 12800 : n.a * 12700)),
              yn(e, Math.round(n.b < 0 ? n.b * 12800 : n.b * 12700)),
              ie(e, 0))
            : 'h' in n
              ? (ie(e, 1),
                ie(e, Math.round(n.h * 65535)),
                ie(e, Math.round(n.s * 65535)),
                ie(e, Math.round(n.b * 65535)),
                ie(e, 0))
              : 'c' in n
                ? (ie(e, 2),
                  ie(e, Math.round(n.c * 257)),
                  ie(e, Math.round(n.m * 257)),
                  ie(e, Math.round(n.y * 257)),
                  ie(e, Math.round(n.k * 257)))
                : (ie(e, 8), ie(e, Math.round((n.k * 1e4) / 255)), Rn(e, 6))
      : (ie(e, 0), Rn(e, 8));
  }
  function fb(e, n) {
    let t = n.bounds.w,
      i = n.bounds.h,
      r = { width: t, height: i, data: n.data };
    ve(e, 0);
    let o = e.offset;
    (ve(e, 1),
      ve(e, 3),
      yn(e, n.x),
      yn(e, n.y),
      Ku(e, n.name + '\0'),
      Eo(e, n.id, 1),
      ve(e, 3),
      ve(e, 0));
    let a = e.offset,
      s = n.bounds.y,
      c = n.bounds.x,
      l = s + i,
      f = c + t;
    (ve(e, s), ve(e, c), ve(e, l), ve(e, f), ve(e, 24));
    for (let d = 0; d < 26; d++) {
      let p = d < 3 ? d : d === 25 ? 3 : -1;
      if (p < 0) {
        ve(e, 0);
        continue;
      }
      let _ = new Uint8Array(t * i + 2 * i + 2 * t + 16),
        m = (0, Me.writeDataRLE)(_, r, [p], !1);
      (ve(e, 1),
        ve(e, m.length + 4 + 16 + 2 + 1),
        ve(e, 8),
        ve(e, s),
        ve(e, c),
        ve(e, l),
        ve(e, f),
        ie(e, 8),
        _e(e, 1),
        or(e, m));
    }
    let h = e.offset - a,
      u = e.offset - o;
    for (; u % 4;) (Rn(e, 1), u++);
    (e.view.setUint32(a - 4, h, !1), e.view.setUint32(o - 4, u, !1));
  }
});
var nd = he(_s => {
  'use strict';
  Object.defineProperty(_s, '__esModule', { value: !0 });
  _s.readAbr = gb;
  var ne = eo(),
    Ce = dn(),
    ub = [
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
    ed = [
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
    db = [
      'erodible point',
      'erodible flat',
      'erodible round',
      'erodible square',
      'erodible triangle',
      'custom',
    ],
    hb = { _: 'brush', MixB: 'mixer brush', SmTl: 'smudge brush' };
  function je(e) {
    return {
      control: ub[e.bVTy],
      steps: e.fStp,
      jitter: (0, ne.parsePercent)(e.jitter),
      minimum: (0, ne.parsePercent)(e['Mnm ']),
    };
  }
  function td(e) {
    switch (e._classID) {
      case 'computedBrush':
        return {
          type: 'computed',
          size: (0, ne.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, ne.parseAngle)(e.Angl),
          roundness: (0, ne.parsePercent)(e.Rndn),
          spacingOn: e.Intr,
          spacing: (0, ne.parsePercent)(e.Spcn),
          flipX: e.flipX,
          flipY: e.flipY,
          hardness: (0, ne.parsePercent)(e.Hrdn),
        };
      case 'sampledBrush':
        return {
          type: 'sampled',
          size: (0, ne.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, ne.parseAngle)(e.Angl),
          roundness: (0, ne.parsePercent)(e.Rndn),
          spacingOn: e.Intr,
          spacing: (0, ne.parsePercent)(e.Spcn),
          flipX: e.flipX,
          flipY: e.flipY,
          name: e['Nm  '],
          sampledData: e.sampledData,
        };
      case 'dBrush':
        return {
          type: 'dynamic',
          shape: ed[e['Shp ']],
          angle: (0, ne.parseAngle)(e.Angl),
          size: (0, ne.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          density: (0, ne.parsePercent)(e.Dnst),
          length: (0, ne.parsePercent)(e.Lngt),
          clumping: (0, ne.parsePercent)(e.clumping),
          thickness: (0, ne.parsePercent)(e.thickness),
          stiffness: (0, ne.parsePercent)(e.stiffness),
          physics: e.physics,
          spacing: (0, ne.parsePercent)(e.Spcn),
          spacingOn: e.Intr,
          flipX: e.flipX,
          flipY: e.flipY,
        };
      case 'dTips':
        return Object.assign(
          Object.assign(
            {
              type: 'tips',
              angle: (0, ne.parseAngle)(e.Angl),
              size: (0, ne.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
              shape: ed[e['Shp ']],
              physics: e.physics,
              spacing: (0, ne.parsePercent)(e.Spcn),
              spacingOn: e.Intr,
              flipX: e.flipX,
              flipY: e.flipY,
              tipsType: db[e.dtipsType],
              tipsLengthRatio: (0, ne.parsePercent)(e.dtipsLengthRatio),
              tipsHardness: (0, ne.parsePercent)(e.dtipsHardness),
            },
            e.dtipsGridSize && e.dtipsErodibleTipHeightMap
              ? {
                  tipsGridSize: e.dtipsGridSize,
                  tipsErodibleTipHeightMap: pb(e.dtipsErodibleTipHeightMap),
                }
              : {}
          ),
          {
            tipsAirbrushCutoffAngle: e.dtipsAirbrushCutoffAngle,
            tipsAirbrushGranularity: (0, ne.parsePercent)(e.dtipsAirbrushGranularity),
            tipsAirbrushStreakiness: (0, ne.parsePercent)(e.dtipsAirbrushStreakiness),
            tipsAirbrushSplatSize: (0, ne.parsePercent)(e.dtipsAirbrushSplatSize),
            tipsAirbrushSplatCount: e.dtipsAirbrushSplatCount,
          }
        );
      default:
        throw new Error(`Unknown brush classId: ${e._classID}`);
    }
  }
  function pb(e) {
    let n = [];
    for (let t = 0; t < e.byteLength; t++) n.push(e[t]);
    return n;
  }
  function gb(e, n = {}) {
    var t, i, r, o;
    let a = (0, Ce.createReader)(e.buffer, e.byteOffset, e.byteLength),
      s = (0, Ce.readInt16)(a),
      c = [],
      l = [],
      f = [];
    if (s === 1 || s === 2) throw new Error(`Unsupported ABR version (${s})`);
    if (s === 6 || s === 7 || s === 9 || s === 10) {
      let h = (0, Ce.readInt16)(a);
      if (h !== 1 && h !== 2) throw new Error('Unsupported ABR minor version');
      for (; a.offset < a.view.byteLength;) {
        (0, Ce.checkSignature)(a, '8BIM');
        let u = (0, Ce.readSignature)(a),
          d = (0, Ce.readUint32)(a),
          p = a.offset + d;
        switch (u) {
          case 'samp': {
            for (; a.offset < p;) {
              let _ = (0, Ce.readUint32)(a);
              for (; _ & 3;) _++;
              let m = a.offset + _,
                g = (0, Ce.readPascalString)(a, 1);
              (0, Ce.skipBytes)(a, h === 1 ? 10 : 264);
              let w = (0, Ce.readInt32)(a),
                y = (0, Ce.readInt32)(a),
                b = (0, Ce.readInt32)(a) - w,
                I = (0, Ce.readInt32)(a) - y;
              if (I <= 0 || b <= 0) throw new Error('Invalid bounds');
              let M = (0, Ce.readInt16)(a),
                x = (0, Ce.readUint8)(a),
                A = new Uint8Array(I * b);
              if (M === 8)
                if (x === 0) A.set((0, Ce.readBytes)(a, A.byteLength));
                else if (x === 1)
                  (0, Ce.readDataRLE)(a, { width: I, height: b, data: A }, I, b, M, 1, [0], !1);
                else throw new Error('Invalid compression');
              else if (M === 16)
                if (x === 0)
                  for (let E = 0; E < A.byteLength; E++) A[E] = (0, Ce.readUint16)(a) >> 8;
                else
                  throw x === 1
                    ? new Error('not implemented (16bit RLE)')
                    : new Error('Invalid compression');
              else throw new Error('Invalid depth');
              (c.push({ id: g, bounds: { x: y, y: w, w: I, h: b }, alpha: A }), (a.offset = m));
            }
            break;
          }
          case 'desc': {
            let _ = (0, ne.readVersionAndDescriptor)(a, !0);
            for (let m of _.Brsh) {
              let g = {
                name: m['Nm  '],
                shape: td(m.Brsh),
                spacing: (0, ne.parsePercent)(m.Spcn),
                wetEdges: m.Wtdg,
                noise: m.Nose,
                useBrushSize: m.useBrushSize,
              };
              (m.interpretation != null && (g.interpretation = m.interpretation),
                m.protectTexture != null && (g.protectTexture = m.protectTexture),
                m.useTipDynamics &&
                  (g.shapeDynamics = {
                    tiltScale: (0, ne.parsePercent)(m.tiltScale),
                    sizeDynamics: je(m.szVr),
                    angleDynamics: je(m.angleDynamics),
                    roundnessDynamics: je(m.roundnessDynamics),
                    flipX: m.flipX,
                    flipY: m.flipY,
                    brushProjection: m.brushProjection,
                    minimumDiameter: (0, ne.parsePercent)(m.minimumDiameter),
                    minimumRoundness: (0, ne.parsePercent)(m.minimumRoundness),
                  }),
                m.useScatter &&
                  (g.scatter = {
                    count: m['Cnt '],
                    bothAxes: m.bothAxes,
                    countDynamics: je(m.countDynamics),
                    scatterDynamics: je(m.scatterDynamics),
                  }),
                m.useTexture &&
                  m.Txtr &&
                  (g.texture = {
                    id: m.Txtr.Idnt,
                    name: m.Txtr['Nm  '],
                    blendMode: ne.BlnM.decode(m.textureBlendMode),
                    depth: (0, ne.parsePercent)(m.textureDepth),
                    depthMinimum: (0, ne.parsePercent)(m.minimumDepth),
                    depthDynamics: je(m.textureDepthDynamics),
                    scale: (0, ne.parsePercent)(m.textureScale),
                    invert: m.InvT,
                    brightness: m.textureBrightness,
                    contrast: m.textureContrast,
                    textureEachTip: !!m.TxtC,
                  }));
              let w = m.dualBrush;
              (w &&
                w.useDualBrush &&
                (g.dualBrush = {
                  flip: w.Flip,
                  shape: td(w.Brsh),
                  blendMode: ne.BlnM.decode(w.BlnM),
                  useScatter: w.useScatter,
                  spacing: (0, ne.parsePercent)(w.Spcn),
                  count: w['Cnt '],
                  bothAxes: w.bothAxes,
                  countDynamics: je(w.countDynamics),
                  scatterDynamics: je(w.scatterDynamics),
                }),
                m.useColorDynamics &&
                  (g.colorDynamics = {
                    foregroundBackground: je(m.clVr),
                    hue: (0, ne.parsePercent)(m['H   ']),
                    saturation: (0, ne.parsePercent)(m.Strt),
                    brightness: (0, ne.parsePercent)(m.Brgh),
                    purity: (0, ne.parsePercent)(m.purity),
                    perTip: m.colorDynamicsPerTip,
                  }),
                m.usePaintDynamics &&
                  (g.transfer = {
                    flowDynamics: je(m.prVr),
                    opacityDynamics: je(m.opVr),
                    wetnessDynamics: je(m.wtVr),
                    mixDynamics: je(m.mxVr),
                  }),
                m.useBrushPose &&
                  (g.brushPose = {
                    overrideAngle: m.overridePoseAngle,
                    overrideTiltX: m.overridePoseTiltX,
                    overrideTiltY: m.overridePoseTiltY,
                    overridePressure: m.overridePosePressure,
                    pressure: (0, ne.parsePercent)(m.brushPosePressure),
                    tiltX: m.brushPoseTiltX,
                    tiltY: m.brushPoseTiltY,
                    angle: m.brushPoseAngle,
                  }));
              let y = m.toolOptions;
              (y &&
                ((g.toolOptions = {
                  type: hb[y._classID] || 'brush',
                  brushPreset: y.brushPreset,
                  flow: (t = y.flow) !== null && t !== void 0 ? t : 100,
                  smooth: (i = y.Smoo) !== null && i !== void 0 ? i : 0,
                  mode: ne.BlnM.decode(y['Md  '] || 'BlnM.Nrml'),
                  opacity: (r = y.Opct) !== null && r !== void 0 ? r : 100,
                  smoothing: !!y.smoothing,
                  smoothingValue: y.smoothingValue || 0,
                  smoothingRadiusMode: !!y.smoothingRadiusMode,
                  smoothingCatchup: !!y.smoothingCatchup,
                  smoothingCatchupAtEnd: !!y.smoothingCatchupAtEnd,
                  smoothingZoomCompensation: !!y.smoothingZoomCompensation,
                  pressureSmoothing: !!y.pressureSmoothing,
                  usePressureOverridesSize: !!y.usePressureOverridesSize,
                  usePressureOverridesOpacity: !!y.usePressureOverridesOpacity,
                  useLegacy: !!y.useLegacy,
                }),
                y.prVr && (g.toolOptions.flowDynamics = je(y.prVr)),
                y.opVr && (g.toolOptions.opacityDynamics = je(y.opVr)),
                y.szVr && (g.toolOptions.sizeDynamics = je(y.szVr)),
                'wetness' in y && (g.toolOptions.wetness = y.wetness),
                'dryness' in y && (g.toolOptions.dryness = y.dryness),
                'mix' in y && (g.toolOptions.mix = y.mix),
                'autoFill' in y && (g.toolOptions.autoFill = y.autoFill),
                'autoClean' in y && (g.toolOptions.autoClean = y.autoClean),
                'loadSolidColorOnly' in y &&
                  (g.toolOptions.loadSolidColorOnly = y.loadSolidColorOnly),
                'sampleAllLayers' in y && (g.toolOptions.sampleAllLayers = y.sampleAllLayers),
                'SmdF' in y && (g.toolOptions.smudgeFingerPainting = y.SmdF),
                'SmdS' in y && (g.toolOptions.smudgeSampleAllLayers = y.SmdS),
                'Prs ' in y && (g.toolOptions.strength = y['Prs '])),
                l.push(g));
            }
            break;
          }
          case 'patt': {
            for (; a.offset < p;) f.push((0, Ce.readPattern)(a));
            a.offset = p;
            break;
          }
          case 'phry': {
            let _ = (0, ne.readVersionAndDescriptor)(a);
            n.logMissingFeatures && !((o = _.hierarchy) === null || o === void 0) && o.length;
            break;
          }
          default:
            throw new Error(`Invalid brush type: ${u}`);
        }
        for (; d % 4;) (a.offset++, d++);
      }
    } else throw new Error(`Unsupported ABR version (${s})`);
    return { samples: c, patterns: f, brushes: l };
  }
});
var id = he(vs => {
  'use strict';
  Object.defineProperty(vs, '__esModule', { value: !0 });
  vs.readCsh = bb;
  var mb = go(),
    ht = dn();
  function bb(e) {
    let n = (0, ht.createReader)(e.buffer, e.byteOffset, e.byteLength),
      t = { shapes: [] };
    if (((0, ht.checkSignature)(n, 'cush'), (0, ht.readUint32)(n) !== 2))
      throw new Error('Invalid version');
    let i = (0, ht.readUint32)(n);
    for (let r = 0; r < i; r++) {
      let o = (0, ht.readUnicodeString)(n);
      for (; n.offset % 4;) n.offset++;
      if ((0, ht.readUint32)(n) !== 1) throw new Error('Invalid shape version');
      let a = (0, ht.readUint32)(n),
        s = n.offset + a,
        c = (0, ht.readPascalString)(n, 1),
        l = (0, ht.readUint32)(n),
        f = (0, ht.readUint32)(n),
        h = (0, ht.readUint32)(n),
        d = (0, ht.readUint32)(n) - f,
        p = h - l,
        _ = { paths: [] };
      ((0, mb.readVectorMask)(n, _, d, p, s - n.offset),
        t.shapes.push(Object.assign({ name: o, id: c, width: d, height: p }, _)),
        (n.offset = s));
    }
    return t;
  }
});
var cd = he(pt => {
  'use strict';
  Object.defineProperty(pt, '__esModule', { value: !0 });
  pt.Compression =
    pt.ChannelID =
    pt.LayerCompCapturedInfo =
    pt.SectionDividerType =
    pt.ColorMode =
      void 0;
  var rd;
  (function (e) {
    ((e[(e.Bitmap = 0)] = 'Bitmap'),
      (e[(e.Grayscale = 1)] = 'Grayscale'),
      (e[(e.Indexed = 2)] = 'Indexed'),
      (e[(e.RGB = 3)] = 'RGB'),
      (e[(e.CMYK = 4)] = 'CMYK'),
      (e[(e.Multichannel = 7)] = 'Multichannel'),
      (e[(e.Duotone = 8)] = 'Duotone'),
      (e[(e.Lab = 9)] = 'Lab'));
  })(rd || (pt.ColorMode = rd = {}));
  var od;
  (function (e) {
    ((e[(e.Other = 0)] = 'Other'),
      (e[(e.OpenFolder = 1)] = 'OpenFolder'),
      (e[(e.ClosedFolder = 2)] = 'ClosedFolder'),
      (e[(e.BoundingSectionDivider = 3)] = 'BoundingSectionDivider'));
  })(od || (pt.SectionDividerType = od = {}));
  var ad;
  (function (e) {
    ((e[(e.None = 0)] = 'None'),
      (e[(e.Visibility = 1)] = 'Visibility'),
      (e[(e.Position = 2)] = 'Position'),
      (e[(e.Appearance = 4)] = 'Appearance'));
  })(ad || (pt.LayerCompCapturedInfo = ad = {}));
  var sd;
  (function (e) {
    ((e[(e.Color0 = 0)] = 'Color0'),
      (e[(e.Color1 = 1)] = 'Color1'),
      (e[(e.Color2 = 2)] = 'Color2'),
      (e[(e.Color3 = 3)] = 'Color3'),
      (e[(e.Transparency = -1)] = 'Transparency'),
      (e[(e.UserMask = -2)] = 'UserMask'),
      (e[(e.RealUserMask = -3)] = 'RealUserMask'));
  })(sd || (pt.ChannelID = sd = {}));
  var ld;
  (function (e) {
    ((e[(e.RawData = 0)] = 'RawData'),
      (e[(e.RleCompressed = 1)] = 'RleCompressed'),
      (e[(e.ZipWithoutPrediction = 2)] = 'ZipWithoutPrediction'),
      (e[(e.ZipWithPrediction = 3)] = 'ZipWithPrediction'));
  })(ld || (pt.Compression = ld = {}));
});
var ud = he(ue => {
  'use strict';
  var yb =
      (ue && ue.__createBinding) ||
      (Object.create
        ? function (e, n, t, i) {
            i === void 0 && (i = t);
            var r = Object.getOwnPropertyDescriptor(n, t);
            ((!r || ('get' in r ? !n.__esModule : r.writable || r.configurable)) &&
              (r = {
                enumerable: !0,
                get: function () {
                  return n[t];
                },
              }),
              Object.defineProperty(e, i, r));
          }
        : function (e, n, t, i) {
            (i === void 0 && (i = t), (e[i] = n[t]));
          }),
    xs =
      (ue && ue.__exportStar) ||
      function (e, n) {
        for (var t in e)
          t !== 'default' && !Object.prototype.hasOwnProperty.call(n, t) && yb(n, e, t);
      };
  Object.defineProperty(ue, '__esModule', { value: !0 });
  ue.getCompositeCanvas =
    ue.getCompositeImageData =
    ue.getLayerRealMaskCanvas =
    ue.getLayerMaskCanvas =
    ue.getLayerCanvas =
    ue.getLayerRealMaskImageData =
    ue.getLayerMaskImageData =
    ue.getLayerImageData =
    ue.decodeLayerPixels =
    ue.byteArrayToBase64 =
    ue.initializeCanvas =
      void 0;
  ue.readPsd = vb;
  ue.writePsd = xb;
  ue.writePsdUint8Array = fd;
  ue.writePsdBuffer = Sb;
  var mi = ci(),
    gt = dn();
  Object.defineProperty(ue, 'decodeLayerPixels', {
    enumerable: !0,
    get: function () {
      return gt.decodeLayerPixels;
    },
  });
  Object.defineProperty(ue, 'getLayerImageData', {
    enumerable: !0,
    get: function () {
      return gt.getLayerImageData;
    },
  });
  Object.defineProperty(ue, 'getLayerMaskImageData', {
    enumerable: !0,
    get: function () {
      return gt.getLayerMaskImageData;
    },
  });
  Object.defineProperty(ue, 'getLayerRealMaskImageData', {
    enumerable: !0,
    get: function () {
      return gt.getLayerRealMaskImageData;
    },
  });
  Object.defineProperty(ue, 'getLayerCanvas', {
    enumerable: !0,
    get: function () {
      return gt.getLayerCanvas;
    },
  });
  Object.defineProperty(ue, 'getLayerMaskCanvas', {
    enumerable: !0,
    get: function () {
      return gt.getLayerMaskCanvas;
    },
  });
  Object.defineProperty(ue, 'getLayerRealMaskCanvas', {
    enumerable: !0,
    get: function () {
      return gt.getLayerRealMaskCanvas;
    },
  });
  Object.defineProperty(ue, 'getCompositeImageData', {
    enumerable: !0,
    get: function () {
      return gt.getCompositeImageData;
    },
  });
  Object.defineProperty(ue, 'getCompositeCanvas', {
    enumerable: !0,
    get: function () {
      return gt.getCompositeCanvas;
    },
  });
  var wb = Wr();
  xs(nd(), ue);
  xs(id(), ue);
  var _b = un();
  Object.defineProperty(ue, 'initializeCanvas', {
    enumerable: !0,
    get: function () {
      return _b.initializeCanvas;
    },
  });
  xs(cd(), ue);
  ue.byteArrayToBase64 = wb.fromByteArray;
  function vb(e, n) {
    let t =
      'buffer' in e
        ? (0, gt.createReader)(e.buffer, e.byteOffset, e.byteLength)
        : (0, gt.createReader)(e);
    return (0, gt.readPsd)(t, n);
  }
  function xb(e, n) {
    let t = (0, mi.createWriter)();
    return ((0, mi.writePsd)(t, e, n), (0, mi.getWriterBuffer)(t));
  }
  function fd(e, n) {
    let t = (0, mi.createWriter)();
    return ((0, mi.writePsd)(t, e, n), (0, mi.getWriterBufferNoCopy)(t));
  }
  function Sb(e, n) {
    if (typeof Buffer > 'u') throw new Error('Buffer not supported on this platform');
    return Buffer.from(fd(e, n));
  }
});
var qe = Uint8Array,
  Kn = Uint16Array,
  x0 = Int32Array,
  hl = new qe([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0,
  ]),
  pl = new qe([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13, 0, 0,
  ]),
  S0 = new qe([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  gl = function (e, n) {
    for (var t = new Kn(31), i = 0; i < 31; ++i) t[i] = n += 1 << e[i - 1];
    for (var r = new x0(t[30]), i = 1; i < 30; ++i)
      for (var o = t[i]; o < t[i + 1]; ++o) r[o] = ((o - t[i]) << 5) | i;
    return { b: t, r };
  },
  ml = gl(hl, 2),
  bl = ml.b,
  k0 = ml.r;
((bl[28] = 258), (k0[258] = 28));
var yl = gl(pl, 0),
  A0 = yl.b,
  h2 = yl.r,
  Ho = new Kn(32768);
for (ge = 0; ge < 32768; ++ge)
  (($t = ((ge & 43690) >> 1) | ((ge & 21845) << 1)),
    ($t = (($t & 52428) >> 2) | (($t & 13107) << 2)),
    ($t = (($t & 61680) >> 4) | (($t & 3855) << 4)),
    (Ho[ge] = ((($t & 65280) >> 8) | (($t & 255) << 8)) >> 1));
var $t,
  ge,
  Fi = function (e, n, t) {
    for (var i = e.length, r = 0, o = new Kn(n); r < i; ++r) e[r] && ++o[e[r] - 1];
    var a = new Kn(n);
    for (r = 1; r < n; ++r) a[r] = (a[r - 1] + o[r - 1]) << 1;
    var s;
    if (t) {
      s = new Kn(1 << n);
      var c = 15 - n;
      for (r = 0; r < i; ++r)
        if (e[r])
          for (
            var l = (r << 4) | e[r], f = n - e[r], h = a[e[r] - 1]++ << f, u = h | ((1 << f) - 1);
            h <= u;
            ++h
          )
            s[Ho[h] >> c] = l;
    } else for (s = new Kn(i), r = 0; r < i; ++r) e[r] && (s[r] = Ho[a[e[r] - 1]++] >> (15 - e[r]));
    return s;
  },
  Mi = new qe(288);
for (ge = 0; ge < 144; ++ge) Mi[ge] = 8;
var ge;
for (ge = 144; ge < 256; ++ge) Mi[ge] = 9;
var ge;
for (ge = 256; ge < 280; ++ge) Mi[ge] = 7;
var ge;
for (ge = 280; ge < 288; ++ge) Mi[ge] = 8;
var ge,
  wl = new qe(32);
for (ge = 0; ge < 32; ++ge) wl[ge] = 5;
var ge;
var I0 = Fi(Mi, 9, 1);
var D0 = Fi(wl, 5, 1),
  Vo = function (e) {
    for (var n = e[0], t = 1; t < e.length; ++t) e[t] > n && (n = e[t]);
    return n;
  },
  wt = function (e, n, t) {
    var i = (n / 8) | 0;
    return ((e[i] | (e[i + 1] << 8)) >> (n & 7)) & t;
  },
  Go = function (e, n) {
    var t = (n / 8) | 0;
    return (e[t] | (e[t + 1] << 8) | (e[t + 2] << 16)) >> (n & 7);
  },
  E0 = function (e) {
    return ((e + 7) / 8) | 0;
  },
  Xo = function (e, n, t) {
    return (
      (n == null || n < 0) && (n = 0),
      (t == null || t > e.length) && (t = e.length),
      new qe(e.subarray(n, t))
    );
  };
var F0 = [
    'unexpected EOF',
    'invalid block type',
    'invalid length/literal',
    'invalid distance',
    'stream finished',
    'no stream handler',
    ,
    'no callback',
    'invalid UTF-8 data',
    'extra field too long',
    'date not in range 1980-2099',
    'filename too long',
    'stream finishing',
    'invalid zip data',
  ],
  Ye = function (e, n, t) {
    var i = new Error(n || F0[e]);
    if (((i.code = e), Error.captureStackTrace && Error.captureStackTrace(i, Ye), !t)) throw i;
    return i;
  },
  M0 = function (e, n, t, i) {
    var r = e.length,
      o = i ? i.length : 0;
    if (!r || (n.f && !n.l)) return t || new qe(0);
    var a = !t,
      s = a || n.i != 2,
      c = n.i;
    a && (t = new qe(r * 3));
    var l = function (Xe) {
        var st = t.length;
        if (Xe > st) {
          var nn = new qe(Math.max(st * 2, Xe));
          (nn.set(t), (t = nn));
        }
      },
      f = n.f || 0,
      h = n.p || 0,
      u = n.b || 0,
      d = n.l,
      p = n.d,
      _ = n.m,
      m = n.n,
      g = r * 8;
    do {
      if (!d) {
        f = wt(e, h, 1);
        var w = wt(e, h + 1, 3);
        if (((h += 3), w))
          if (w == 1) ((d = I0), (p = D0), (_ = 9), (m = 5));
          else if (w == 2) {
            var M = wt(e, h, 31) + 257,
              x = wt(e, h + 10, 15) + 4,
              A = M + wt(e, h + 5, 31) + 1;
            h += 14;
            for (var E = new qe(A), D = new qe(19), C = 0; C < x; ++C)
              D[S0[C]] = wt(e, h + C * 3, 7);
            h += x * 3;
            for (var N = Vo(D), z = (1 << N) - 1, H = Fi(D, N, 1), C = 0; C < A;) {
              var T = H[wt(e, h, z)];
              h += T & 15;
              var y = T >> 4;
              if (y < 16) E[C++] = y;
              else {
                var $ = 0,
                  Z = 0;
                for (
                  y == 16
                    ? ((Z = 3 + wt(e, h, 3)), (h += 2), ($ = E[C - 1]))
                    : y == 17
                      ? ((Z = 3 + wt(e, h, 7)), (h += 3))
                      : y == 18 && ((Z = 11 + wt(e, h, 127)), (h += 7));
                  Z--;
                )
                  E[C++] = $;
              }
            }
            var se = E.subarray(0, M),
              q = E.subarray(M);
            ((_ = Vo(se)), (m = Vo(q)), (d = Fi(se, _, 1)), (p = Fi(q, m, 1)));
          } else Ye(1);
        else {
          var y = E0(h) + 4,
            b = e[y - 4] | (e[y - 3] << 8),
            I = y + b;
          if (I > r) {
            c && Ye(0);
            break;
          }
          (s && l(u + b), t.set(e.subarray(y, I), u), (n.b = u += b), (n.p = h = I * 8), (n.f = f));
          continue;
        }
        if (h > g) {
          c && Ye(0);
          break;
        }
      }
      s && l(u + 131072);
      for (var R = (1 << _) - 1, P = (1 << m) - 1, B = h; ; B = h) {
        var $ = d[Go(e, h) & R],
          j = $ >> 4;
        if (((h += $ & 15), h > g)) {
          c && Ye(0);
          break;
        }
        if (($ || Ye(2), j < 256)) t[u++] = j;
        else if (j == 256) {
          ((B = h), (d = null));
          break;
        } else {
          var K = j - 254;
          if (j > 264) {
            var C = j - 257,
              te = hl[C];
            ((K = wt(e, h, (1 << te) - 1) + bl[C]), (h += te));
          }
          var X = p[Go(e, h) & P],
            oe = X >> 4;
          (X || Ye(3), (h += X & 15));
          var q = A0[oe];
          if (oe > 3) {
            var te = pl[oe];
            ((q += Go(e, h) & ((1 << te) - 1)), (h += te));
          }
          if (h > g) {
            c && Ye(0);
            break;
          }
          s && l(u + 131072);
          var Se = u + K;
          if (u < q) {
            var Ee = o - q,
              De = Math.min(q, Se);
            for (Ee + u < 0 && Ye(3); u < De; ++u) t[u] = i[Ee + u];
          }
          for (; u < Se; ++u) t[u] = t[u - q];
        }
      }
      ((n.l = d), (n.p = B), (n.b = u), (n.f = f), d && ((f = 1), (n.m = _), (n.d = p), (n.n = m)));
    } while (!f);
    return u != t.length && a ? Xo(t, 0, u) : t.subarray(0, u);
  };
var C0 = new qe(0);
var kt = function (e, n) {
    return e[n] | (e[n + 1] << 8);
  },
  lt = function (e, n) {
    return (e[n] | (e[n + 1] << 8) | (e[n + 2] << 16) | (e[n + 3] << 24)) >>> 0;
  },
  $o = function (e, n) {
    return lt(e, n) + lt(e, n + 4) * 4294967296;
  };
function O0(e, n) {
  return M0(e, { i: 2 }, n && n.out, n && n.dictionary);
}
var Zo = typeof TextDecoder < 'u' && new TextDecoder(),
  L0 = 0;
try {
  (Zo.decode(C0, { stream: !0 }), (L0 = 1));
} catch {}
var P0 = function (e) {
  for (var n = '', t = 0; ;) {
    var i = e[t++],
      r = (i > 127) + (i > 223) + (i > 239);
    if (t + r > e.length) return { s: n, r: Xo(e, t - 1) };
    r
      ? r == 3
        ? ((i =
            (((i & 15) << 18) | ((e[t++] & 63) << 12) | ((e[t++] & 63) << 6) | (e[t++] & 63)) -
            65536),
          (n += String.fromCharCode(55296 | (i >> 10), 56320 | (i & 1023))))
        : r & 1
          ? (n += String.fromCharCode(((i & 31) << 6) | (e[t++] & 63)))
          : (n += String.fromCharCode(((i & 15) << 12) | ((e[t++] & 63) << 6) | (e[t++] & 63)))
      : (n += String.fromCharCode(i));
  }
};
function U0(e, n) {
  if (n) {
    for (var t = '', i = 0; i < e.length; i += 16384)
      t += String.fromCharCode.apply(null, e.subarray(i, i + 16384));
    return t;
  } else {
    if (Zo) return Zo.decode(e);
    var r = P0(e),
      o = r.s,
      t = r.r;
    return (t.length && Ye(8), o);
  }
}
var T0 = function (e, n) {
    return n + 30 + kt(e, n + 26) + kt(e, n + 28);
  },
  R0 = function (e, n, t) {
    var i = kt(e, n + 28),
      r = kt(e, n + 30),
      o = U0(e.subarray(n + 46, n + 46 + i), !(kt(e, n + 8) & 2048)),
      a = n + 46 + i,
      s = B0(e, a, r, t, lt(e, n + 20), lt(e, n + 24), lt(e, n + 42)),
      c = s[0],
      l = s[1],
      f = s[2];
    return [kt(e, n + 10), c, l, o, a + r + kt(e, n + 32), f];
  },
  B0 = function (e, n, t, i, r, o, a) {
    var s = r == 4294967295,
      c = o == 4294967295,
      l = a == 4294967295,
      f = n + t,
      h = s + c + l;
    if (i && h) {
      for (; n + 4 < f; n += 4 + kt(e, n + 2))
        if (kt(e, n) == 1)
          return [
            s ? $o(e, n + 4 + 8 * c) : r,
            c ? $o(e, n + 4) : o,
            l ? $o(e, n + 4 + 8 * (c + s)) : a,
            1,
          ];
      i < 2 && Ye(13);
    }
    return [r, o, a, 0];
  };
function _l(e, n) {
  for (var t = {}, i = e.length - 22; lt(e, i) != 101010256; --i)
    (!i || e.length - i > 65558) && Ye(13);
  var r = kt(e, i + 8);
  if (!r) return {};
  var o = lt(e, i + 16),
    a = lt(e, i - 20) == 117853008;
  if (a) {
    var s = lt(e, i - 12);
    ((a = lt(e, s) == 101075792), a && ((r = lt(e, s + 32)), (o = lt(e, s + 48))));
  }
  for (var c = n && n.filter, l = 0; l < r; ++l) {
    var f = R0(e, o, a),
      h = f[0],
      u = f[1],
      d = f[2],
      p = f[3],
      _ = f[4],
      m = f[5],
      g = T0(e, m);
    ((o = _),
      (!c || c({ name: p, size: u, originalSize: d, compression: h })) &&
        (h
          ? h == 8
            ? (t[p] = O0(e.subarray(g, g + u), { out: new qe(d) }))
            : Ye(14, 'unknown compression type ' + h)
          : (t[p] = Xo(e, g, g + u))));
  }
  return t;
}
var Dr = v0(ud());
function xi(e) {
  let n = e.length;
  for (; --n >= 0;) e[n] = 0;
}
var kb = 0,
  Yd = 1,
  Ab = 2,
  Ib = 3,
  Db = 258,
  Zs = 29,
  _r = 256,
  dr = _r + 1 + Zs,
  wi = 30,
  Xs = 19,
  qd = 2 * dr + 1,
  zn = 15,
  Ss = 16,
  Eb = 7,
  Ks = 256,
  Jd = 16,
  Qd = 17,
  eh = 18,
  Rs = new Uint8Array([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ]),
  Po = new Uint8Array([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
  ]),
  Fb = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
  th = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  Mb = 512,
  en = new Array((dr + 2) * 2);
xi(en);
var cr = new Array(wi * 2);
xi(cr);
var hr = new Array(Mb);
xi(hr);
var pr = new Array(Db - Ib + 1);
xi(pr);
var Ws = new Array(Zs);
xi(Ws);
var Uo = new Array(wi);
xi(Uo);
function ks(e, n, t, i, r) {
  ((this.static_tree = e),
    (this.extra_bits = n),
    (this.extra_base = t),
    (this.elems = i),
    (this.max_length = r),
    (this.has_stree = e && e.length));
}
var nh, ih, rh;
function As(e, n) {
  ((this.dyn_tree = e), (this.max_code = 0), (this.stat_desc = n));
}
var oh = e => (e < 256 ? hr[e] : hr[256 + (e >>> 7)]),
  gr = (e, n) => {
    ((e.pending_buf[e.pending++] = n & 255), (e.pending_buf[e.pending++] = (n >>> 8) & 255));
  },
  We = (e, n, t) => {
    e.bi_valid > Ss - t
      ? ((e.bi_buf |= (n << e.bi_valid) & 65535),
        gr(e, e.bi_buf),
        (e.bi_buf = n >> (Ss - e.bi_valid)),
        (e.bi_valid += t - Ss))
      : ((e.bi_buf |= (n << e.bi_valid) & 65535), (e.bi_valid += t));
  },
  Bt = (e, n, t) => {
    We(e, t[n * 2], t[n * 2 + 1]);
  },
  ah = (e, n) => {
    let t = 0;
    do ((t |= e & 1), (e >>>= 1), (t <<= 1));
    while (--n > 0);
    return t >>> 1;
  },
  Cb = e => {
    e.bi_valid === 16
      ? (gr(e, e.bi_buf), (e.bi_buf = 0), (e.bi_valid = 0))
      : e.bi_valid >= 8 &&
        ((e.pending_buf[e.pending++] = e.bi_buf & 255), (e.bi_buf >>= 8), (e.bi_valid -= 8));
  },
  Ob = (e, n) => {
    let t = n.dyn_tree,
      i = n.max_code,
      r = n.stat_desc.static_tree,
      o = n.stat_desc.has_stree,
      a = n.stat_desc.extra_bits,
      s = n.stat_desc.extra_base,
      c = n.stat_desc.max_length,
      l,
      f,
      h,
      u,
      d,
      p,
      _ = 0;
    for (u = 0; u <= zn; u++) e.bl_count[u] = 0;
    for (t[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < qd; l++)
      ((f = e.heap[l]),
        (u = t[t[f * 2 + 1] * 2 + 1] + 1),
        u > c && ((u = c), _++),
        (t[f * 2 + 1] = u),
        !(f > i) &&
          (e.bl_count[u]++,
          (d = 0),
          f >= s && (d = a[f - s]),
          (p = t[f * 2]),
          (e.opt_len += p * (u + d)),
          o && (e.static_len += p * (r[f * 2 + 1] + d))));
    if (_ !== 0) {
      do {
        for (u = c - 1; e.bl_count[u] === 0;) u--;
        (e.bl_count[u]--, (e.bl_count[u + 1] += 2), e.bl_count[c]--, (_ -= 2));
      } while (_ > 0);
      for (u = c; u !== 0; u--)
        for (f = e.bl_count[u]; f !== 0;)
          ((h = e.heap[--l]),
            !(h > i) &&
              (t[h * 2 + 1] !== u &&
                ((e.opt_len += (u - t[h * 2 + 1]) * t[h * 2]), (t[h * 2 + 1] = u)),
              f--));
    }
  },
  sh = (e, n, t) => {
    let i = new Array(zn + 1),
      r = 0,
      o,
      a;
    for (o = 1; o <= zn; o++) ((r = (r + t[o - 1]) << 1), (i[o] = r));
    for (a = 0; a <= n; a++) {
      let s = e[a * 2 + 1];
      s !== 0 && (e[a * 2] = ah(i[s]++, s));
    }
  },
  Lb = () => {
    let e,
      n,
      t,
      i,
      r,
      o = new Array(zn + 1);
    for (t = 0, i = 0; i < Zs - 1; i++) for (Ws[i] = t, e = 0; e < 1 << Rs[i]; e++) pr[t++] = i;
    for (pr[t - 1] = i, r = 0, i = 0; i < 16; i++)
      for (Uo[i] = r, e = 0; e < 1 << Po[i]; e++) hr[r++] = i;
    for (r >>= 7; i < wi; i++)
      for (Uo[i] = r << 7, e = 0; e < 1 << (Po[i] - 7); e++) hr[256 + r++] = i;
    for (n = 0; n <= zn; n++) o[n] = 0;
    for (e = 0; e <= 143;) ((en[e * 2 + 1] = 8), e++, o[8]++);
    for (; e <= 255;) ((en[e * 2 + 1] = 9), e++, o[9]++);
    for (; e <= 279;) ((en[e * 2 + 1] = 7), e++, o[7]++);
    for (; e <= 287;) ((en[e * 2 + 1] = 8), e++, o[8]++);
    for (sh(en, dr + 1, o), e = 0; e < wi; e++) ((cr[e * 2 + 1] = 5), (cr[e * 2] = ah(e, 5)));
    ((nh = new ks(en, Rs, _r + 1, dr, zn)),
      (ih = new ks(cr, Po, 0, wi, zn)),
      (rh = new ks(new Array(0), Fb, 0, Xs, Eb)));
  },
  lh = e => {
    let n;
    for (n = 0; n < dr; n++) e.dyn_ltree[n * 2] = 0;
    for (n = 0; n < wi; n++) e.dyn_dtree[n * 2] = 0;
    for (n = 0; n < Xs; n++) e.bl_tree[n * 2] = 0;
    ((e.dyn_ltree[Ks * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
  },
  ch = e => {
    (e.bi_valid > 8 ? gr(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
      (e.bi_buf = 0),
      (e.bi_valid = 0));
  },
  dd = (e, n, t, i) => {
    let r = n * 2,
      o = t * 2;
    return e[r] < e[o] || (e[r] === e[o] && i[n] <= i[t]);
  },
  Is = (e, n, t) => {
    let i = e.heap[t],
      r = t << 1;
    for (
      ;
      r <= e.heap_len &&
      (r < e.heap_len && dd(n, e.heap[r + 1], e.heap[r], e.depth) && r++,
      !dd(n, i, e.heap[r], e.depth));
    )
      ((e.heap[t] = e.heap[r]), (t = r), (r <<= 1));
    e.heap[t] = i;
  },
  hd = (e, n, t) => {
    let i,
      r,
      o = 0,
      a,
      s;
    if (e.sym_next !== 0)
      do
        ((i = e.pending_buf[e.sym_buf + o++] & 255),
          (i += (e.pending_buf[e.sym_buf + o++] & 255) << 8),
          (r = e.pending_buf[e.sym_buf + o++]),
          i === 0
            ? Bt(e, r, n)
            : ((a = pr[r]),
              Bt(e, a + _r + 1, n),
              (s = Rs[a]),
              s !== 0 && ((r -= Ws[a]), We(e, r, s)),
              i--,
              (a = oh(i)),
              Bt(e, a, t),
              (s = Po[a]),
              s !== 0 && ((i -= Uo[a]), We(e, i, s))));
      while (o < e.sym_next);
    Bt(e, Ks, n);
  },
  Bs = (e, n) => {
    let t = n.dyn_tree,
      i = n.stat_desc.static_tree,
      r = n.stat_desc.has_stree,
      o = n.stat_desc.elems,
      a,
      s,
      c = -1,
      l;
    for (e.heap_len = 0, e.heap_max = qd, a = 0; a < o; a++)
      t[a * 2] !== 0 ? ((e.heap[++e.heap_len] = c = a), (e.depth[a] = 0)) : (t[a * 2 + 1] = 0);
    for (; e.heap_len < 2;)
      ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
        (t[l * 2] = 1),
        (e.depth[l] = 0),
        e.opt_len--,
        r && (e.static_len -= i[l * 2 + 1]));
    for (n.max_code = c, a = e.heap_len >> 1; a >= 1; a--) Is(e, t, a);
    l = o;
    do
      ((a = e.heap[1]),
        (e.heap[1] = e.heap[e.heap_len--]),
        Is(e, t, 1),
        (s = e.heap[1]),
        (e.heap[--e.heap_max] = a),
        (e.heap[--e.heap_max] = s),
        (t[l * 2] = t[a * 2] + t[s * 2]),
        (e.depth[l] = (e.depth[a] >= e.depth[s] ? e.depth[a] : e.depth[s]) + 1),
        (t[a * 2 + 1] = t[s * 2 + 1] = l),
        (e.heap[1] = l++),
        Is(e, t, 1));
    while (e.heap_len >= 2);
    ((e.heap[--e.heap_max] = e.heap[1]), Ob(e, n), sh(t, c, e.bl_count));
  },
  pd = (e, n, t) => {
    let i,
      r = -1,
      o,
      a = n[1],
      s = 0,
      c = 7,
      l = 4;
    for (a === 0 && ((c = 138), (l = 3)), n[(t + 1) * 2 + 1] = 65535, i = 0; i <= t; i++)
      ((o = a),
        (a = n[(i + 1) * 2 + 1]),
        !(++s < c && o === a) &&
          (s < l
            ? (e.bl_tree[o * 2] += s)
            : o !== 0
              ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[Jd * 2]++)
              : s <= 10
                ? e.bl_tree[Qd * 2]++
                : e.bl_tree[eh * 2]++,
          (s = 0),
          (r = o),
          a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
  },
  gd = (e, n, t) => {
    let i,
      r = -1,
      o,
      a = n[1],
      s = 0,
      c = 7,
      l = 4;
    for (a === 0 && ((c = 138), (l = 3)), i = 0; i <= t; i++)
      if (((o = a), (a = n[(i + 1) * 2 + 1]), !(++s < c && o === a))) {
        if (s < l)
          do Bt(e, o, e.bl_tree);
          while (--s !== 0);
        else
          o !== 0
            ? (o !== r && (Bt(e, o, e.bl_tree), s--), Bt(e, Jd, e.bl_tree), We(e, s - 3, 2))
            : s <= 10
              ? (Bt(e, Qd, e.bl_tree), We(e, s - 3, 3))
              : (Bt(e, eh, e.bl_tree), We(e, s - 11, 7));
        ((s = 0),
          (r = o),
          a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
      }
  },
  Pb = e => {
    let n;
    for (
      pd(e, e.dyn_ltree, e.l_desc.max_code),
        pd(e, e.dyn_dtree, e.d_desc.max_code),
        Bs(e, e.bl_desc),
        n = Xs - 1;
      n >= 3 && e.bl_tree[th[n] * 2 + 1] === 0;
      n--
    );
    return ((e.opt_len += 3 * (n + 1) + 5 + 5 + 4), n);
  },
  Ub = (e, n, t, i) => {
    let r;
    for (We(e, n - 257, 5), We(e, t - 1, 5), We(e, i - 4, 4), r = 0; r < i; r++)
      We(e, e.bl_tree[th[r] * 2 + 1], 3);
    (gd(e, e.dyn_ltree, n - 1), gd(e, e.dyn_dtree, t - 1));
  },
  Tb = e => {
    let n = 4093624447,
      t;
    for (t = 0; t <= 31; t++, n >>>= 1) if (n & 1 && e.dyn_ltree[t * 2] !== 0) return 0;
    if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return 1;
    for (t = 32; t < _r; t++) if (e.dyn_ltree[t * 2] !== 0) return 1;
    return 0;
  },
  md = !1,
  Rb = e => {
    (md || (Lb(), (md = !0)),
      (e.l_desc = new As(e.dyn_ltree, nh)),
      (e.d_desc = new As(e.dyn_dtree, ih)),
      (e.bl_desc = new As(e.bl_tree, rh)),
      (e.bi_buf = 0),
      (e.bi_valid = 0),
      lh(e));
  },
  fh = (e, n, t, i) => {
    (We(e, (kb << 1) + (i ? 1 : 0), 3),
      ch(e),
      gr(e, t),
      gr(e, ~t),
      t && e.pending_buf.set(e.window.subarray(n, n + t), e.pending),
      (e.pending += t));
  },
  Bb = e => {
    (We(e, Yd << 1, 3), Bt(e, Ks, en), Cb(e));
  },
  zb = (e, n, t, i) => {
    let r,
      o,
      a = 0;
    (e.level > 0
      ? (e.strm.data_type === 2 && (e.strm.data_type = Tb(e)),
        Bs(e, e.l_desc),
        Bs(e, e.d_desc),
        (a = Pb(e)),
        (r = (e.opt_len + 3 + 7) >>> 3),
        (o = (e.static_len + 3 + 7) >>> 3),
        o <= r && (r = o))
      : (r = o = t + 5),
      t + 4 <= r && n !== -1
        ? fh(e, n, t, i)
        : e.strategy === 4 || o === r
          ? (We(e, (Yd << 1) + (i ? 1 : 0), 3), hd(e, en, cr))
          : (We(e, (Ab << 1) + (i ? 1 : 0), 3),
            Ub(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, a + 1),
            hd(e, e.dyn_ltree, e.dyn_dtree)),
      lh(e),
      i && ch(e));
  },
  Nb = (e, n, t) => (
    (e.pending_buf[e.sym_buf + e.sym_next++] = n),
    (e.pending_buf[e.sym_buf + e.sym_next++] = n >> 8),
    (e.pending_buf[e.sym_buf + e.sym_next++] = t),
    n === 0
      ? e.dyn_ltree[t * 2]++
      : (e.matches++, n--, e.dyn_ltree[(pr[t] + _r + 1) * 2]++, e.dyn_dtree[oh(n) * 2]++),
    e.sym_next === e.sym_end
  ),
  jb = Rb,
  Vb = fh,
  Gb = zb,
  $b = Nb,
  Hb = Bb,
  Zb = { _tr_init: jb, _tr_stored_block: Vb, _tr_flush_block: Gb, _tr_tally: $b, _tr_align: Hb },
  Xb = (e, n, t, i) => {
    let r = (e & 65535) | 0,
      o = ((e >>> 16) & 65535) | 0,
      a = 0;
    for (; t !== 0;) {
      ((a = t > 2e3 ? 2e3 : t), (t -= a));
      do ((r = (r + n[i++]) | 0), (o = (o + r) | 0));
      while (--a);
      ((r %= 65521), (o %= 65521));
    }
    return r | (o << 16) | 0;
  },
  mr = Xb,
  Kb = () => {
    let e,
      n = [];
    for (var t = 0; t < 256; t++) {
      e = t;
      for (var i = 0; i < 8; i++) e = e & 1 ? 3988292384 ^ (e >>> 1) : e >>> 1;
      n[t] = e;
    }
    return n;
  },
  Wb = new Uint32Array(Kb()),
  Yb = (e, n, t, i) => {
    let r = Wb,
      o = i + t;
    e ^= -1;
    for (let a = i; a < o; a++) e = (e >>> 8) ^ r[(e ^ n[a]) & 255];
    return e ^ -1;
  },
  Le = Yb,
  Vn = {
    2: 'need dictionary',
    1: 'stream end',
    0: '',
    '-1': 'file error',
    '-2': 'stream error',
    '-3': 'data error',
    '-4': 'insufficient memory',
    '-5': 'buffer error',
    '-6': 'incompatible version',
  },
  Hn = {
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
  },
  { _tr_init: qb, _tr_stored_block: zs, _tr_flush_block: Jb, _tr_tally: vn, _tr_align: Qb } = Zb,
  {
    Z_NO_FLUSH: xn,
    Z_PARTIAL_FLUSH: ey,
    Z_FULL_FLUSH: ty,
    Z_FINISH: mt,
    Z_BLOCK: bd,
    Z_OK: ze,
    Z_STREAM_END: yd,
    Z_STREAM_ERROR: zt,
    Z_DATA_ERROR: ny,
    Z_BUF_ERROR: Ds,
    Z_DEFAULT_COMPRESSION: iy,
    Z_FILTERED: ry,
    Z_HUFFMAN_ONLY: Fo,
    Z_RLE: oy,
    Z_FIXED: ay,
    Z_DEFAULT_STRATEGY: sy,
    Z_UNKNOWN: ly,
    Z_DEFLATED: Bo,
  } = Hn,
  cy = 9,
  fy = 15,
  uy = 8,
  dy = 29,
  hy = 256,
  Ns = hy + 1 + dy,
  py = 30,
  gy = 19,
  my = 2 * Ns + 1,
  by = 15,
  de = 3,
  _n = 258,
  Nt = _n + de + 1,
  yy = 32,
  _i = 42,
  Ys = 57,
  js = 69,
  Vs = 73,
  Gs = 91,
  $s = 103,
  Nn = 113,
  sr = 666,
  He = 1,
  Si = 2,
  Gn = 3,
  ki = 4,
  wy = 3,
  jn = (e, n) => ((e.msg = Vn[n]), n),
  wd = e => e * 2 - (e > 4 ? 9 : 0),
  wn = e => {
    let n = e.length;
    for (; --n >= 0;) e[n] = 0;
  },
  _y = e => {
    let n,
      t,
      i,
      r = e.w_size;
    ((n = e.hash_size), (i = n));
    do ((t = e.head[--i]), (e.head[i] = t >= r ? t - r : 0));
    while (--n);
    ((n = r), (i = n));
    do ((t = e.prev[--i]), (e.prev[i] = t >= r ? t - r : 0));
    while (--n);
  },
  vy = (e, n, t) => ((n << e.hash_shift) ^ t) & e.hash_mask,
  Sn = vy,
  ot = e => {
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
  at = (e, n) => {
    (Jb(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, n),
      (e.block_start = e.strstart),
      ot(e.strm));
  },
  ye = (e, n) => {
    e.pending_buf[e.pending++] = n;
  },
  ar = (e, n) => {
    ((e.pending_buf[e.pending++] = (n >>> 8) & 255), (e.pending_buf[e.pending++] = n & 255));
  },
  Hs = (e, n, t, i) => {
    let r = e.avail_in;
    return (
      r > i && (r = i),
      r === 0
        ? 0
        : ((e.avail_in -= r),
          n.set(e.input.subarray(e.next_in, e.next_in + r), t),
          e.state.wrap === 1
            ? (e.adler = mr(e.adler, n, r, t))
            : e.state.wrap === 2 && (e.adler = Le(e.adler, n, r, t)),
          (e.next_in += r),
          (e.total_in += r),
          r)
    );
  },
  uh = (e, n) => {
    let t = e.max_chain_length,
      i = e.strstart,
      r,
      o,
      a = e.prev_length,
      s = e.nice_match,
      c = e.strstart > e.w_size - Nt ? e.strstart - (e.w_size - Nt) : 0,
      l = e.window,
      f = e.w_mask,
      h = e.prev,
      u = e.strstart + _n,
      d = l[i + a - 1],
      p = l[i + a];
    (e.prev_length >= e.good_match && (t >>= 2), s > e.lookahead && (s = e.lookahead));
    do
      if (
        ((r = n), !(l[r + a] !== p || l[r + a - 1] !== d || l[r] !== l[i] || l[++r] !== l[i + 1]))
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
        if (((o = _n - (u - i)), (i = u - _n), o > a)) {
          if (((e.match_start = n), (a = o), o >= s)) break;
          ((d = l[i + a - 1]), (p = l[i + a]));
        }
      }
    while ((n = h[n & f]) > c && --t !== 0);
    return a <= e.lookahead ? a : e.lookahead;
  },
  vi = e => {
    let n = e.w_size,
      t,
      i,
      r;
    do {
      if (
        ((i = e.window_size - e.lookahead - e.strstart),
        e.strstart >= n + (n - Nt) &&
          (e.window.set(e.window.subarray(n, n + n - i), 0),
          (e.match_start -= n),
          (e.strstart -= n),
          (e.block_start -= n),
          e.insert > e.strstart && (e.insert = e.strstart),
          _y(e),
          (i += n)),
        e.strm.avail_in === 0)
      )
        break;
      if (
        ((t = Hs(e.strm, e.window, e.strstart + e.lookahead, i)),
        (e.lookahead += t),
        e.lookahead + e.insert >= de)
      )
        for (
          r = e.strstart - e.insert,
            e.ins_h = e.window[r],
            e.ins_h = Sn(e, e.ins_h, e.window[r + 1]);
          e.insert &&
          ((e.ins_h = Sn(e, e.ins_h, e.window[r + de - 1])),
          (e.prev[r & e.w_mask] = e.head[e.ins_h]),
          (e.head[e.ins_h] = r),
          r++,
          e.insert--,
          !(e.lookahead + e.insert < de));
        );
    } while (e.lookahead < Nt && e.strm.avail_in !== 0);
  },
  dh = (e, n) => {
    let t = e.pending_buf_size - 5 > e.w_size ? e.w_size : e.pending_buf_size - 5,
      i,
      r,
      o,
      a = 0,
      s = e.strm.avail_in;
    do {
      if (
        ((i = 65535),
        (o = (e.bi_valid + 42) >> 3),
        e.strm.avail_out < o ||
          ((o = e.strm.avail_out - o),
          (r = e.strstart - e.block_start),
          i > r + e.strm.avail_in && (i = r + e.strm.avail_in),
          i > o && (i = o),
          i < t && ((i === 0 && n !== mt) || n === xn || i !== r + e.strm.avail_in)))
      )
        break;
      ((a = n === mt && i === r + e.strm.avail_in ? 1 : 0),
        zs(e, 0, 0, a),
        (e.pending_buf[e.pending - 4] = i),
        (e.pending_buf[e.pending - 3] = i >> 8),
        (e.pending_buf[e.pending - 2] = ~i),
        (e.pending_buf[e.pending - 1] = ~i >> 8),
        ot(e.strm),
        r &&
          (r > i && (r = i),
          e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
          (e.strm.next_out += r),
          (e.strm.avail_out -= r),
          (e.strm.total_out += r),
          (e.block_start += r),
          (i -= r)),
        i &&
          (Hs(e.strm, e.strm.output, e.strm.next_out, i),
          (e.strm.next_out += i),
          (e.strm.avail_out -= i),
          (e.strm.total_out += i)));
    } while (a === 0);
    return (
      (s -= e.strm.avail_in),
      s &&
        (s >= e.w_size
          ? ((e.matches = 2),
            e.window.set(e.strm.input.subarray(e.strm.next_in - e.w_size, e.strm.next_in), 0),
            (e.strstart = e.w_size),
            (e.insert = e.strstart))
          : (e.window_size - e.strstart <= s &&
              ((e.strstart -= e.w_size),
              e.window.set(e.window.subarray(e.w_size, e.w_size + e.strstart), 0),
              e.matches < 2 && e.matches++,
              e.insert > e.strstart && (e.insert = e.strstart)),
            e.window.set(e.strm.input.subarray(e.strm.next_in - s, e.strm.next_in), e.strstart),
            (e.strstart += s),
            (e.insert += s > e.w_size - e.insert ? e.w_size - e.insert : s)),
        (e.block_start = e.strstart)),
      e.high_water < e.strstart && (e.high_water = e.strstart),
      a
        ? ki
        : n !== xn && n !== mt && e.strm.avail_in === 0 && e.strstart === e.block_start
          ? Si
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
              (Hs(e.strm, e.window, e.strstart, o),
              (e.strstart += o),
              (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
            e.high_water < e.strstart && (e.high_water = e.strstart),
            (o = (e.bi_valid + 42) >> 3),
            (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
            (t = o > e.w_size ? e.w_size : o),
            (r = e.strstart - e.block_start),
            (r >= t || ((r || n === mt) && n !== xn && e.strm.avail_in === 0 && r <= o)) &&
              ((i = r > o ? o : r),
              (a = n === mt && e.strm.avail_in === 0 && i === r ? 1 : 0),
              zs(e, e.block_start, i, a),
              (e.block_start += i),
              ot(e.strm)),
            a ? Gn : He)
    );
  },
  Es = (e, n) => {
    let t, i;
    for (;;) {
      if (e.lookahead < Nt) {
        if ((vi(e), e.lookahead < Nt && n === xn)) return He;
        if (e.lookahead === 0) break;
      }
      if (
        ((t = 0),
        e.lookahead >= de &&
          ((e.ins_h = Sn(e, e.ins_h, e.window[e.strstart + de - 1])),
          (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
          (e.head[e.ins_h] = e.strstart)),
        t !== 0 && e.strstart - t <= e.w_size - Nt && (e.match_length = uh(e, t)),
        e.match_length >= de)
      )
        if (
          ((i = vn(e, e.strstart - e.match_start, e.match_length - de)),
          (e.lookahead -= e.match_length),
          e.match_length <= e.max_lazy_match && e.lookahead >= de)
        ) {
          e.match_length--;
          do
            (e.strstart++,
              (e.ins_h = Sn(e, e.ins_h, e.window[e.strstart + de - 1])),
              (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
              (e.head[e.ins_h] = e.strstart));
          while (--e.match_length !== 0);
          e.strstart++;
        } else
          ((e.strstart += e.match_length),
            (e.match_length = 0),
            (e.ins_h = e.window[e.strstart]),
            (e.ins_h = Sn(e, e.ins_h, e.window[e.strstart + 1])));
      else ((i = vn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
      if (i && (at(e, !1), e.strm.avail_out === 0)) return He;
    }
    return (
      (e.insert = e.strstart < de - 1 ? e.strstart : de - 1),
      n === mt
        ? (at(e, !0), e.strm.avail_out === 0 ? Gn : ki)
        : e.sym_next && (at(e, !1), e.strm.avail_out === 0)
          ? He
          : Si
    );
  },
  bi = (e, n) => {
    let t, i, r;
    for (;;) {
      if (e.lookahead < Nt) {
        if ((vi(e), e.lookahead < Nt && n === xn)) return He;
        if (e.lookahead === 0) break;
      }
      if (
        ((t = 0),
        e.lookahead >= de &&
          ((e.ins_h = Sn(e, e.ins_h, e.window[e.strstart + de - 1])),
          (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
          (e.head[e.ins_h] = e.strstart)),
        (e.prev_length = e.match_length),
        (e.prev_match = e.match_start),
        (e.match_length = de - 1),
        t !== 0 &&
          e.prev_length < e.max_lazy_match &&
          e.strstart - t <= e.w_size - Nt &&
          ((e.match_length = uh(e, t)),
          e.match_length <= 5 &&
            (e.strategy === ry || (e.match_length === de && e.strstart - e.match_start > 4096)) &&
            (e.match_length = de - 1)),
        e.prev_length >= de && e.match_length <= e.prev_length)
      ) {
        ((r = e.strstart + e.lookahead - de),
          (i = vn(e, e.strstart - 1 - e.prev_match, e.prev_length - de)),
          (e.lookahead -= e.prev_length - 1),
          (e.prev_length -= 2));
        do
          ++e.strstart <= r &&
            ((e.ins_h = Sn(e, e.ins_h, e.window[e.strstart + de - 1])),
            (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart));
        while (--e.prev_length !== 0);
        if (
          ((e.match_available = 0),
          (e.match_length = de - 1),
          e.strstart++,
          i && (at(e, !1), e.strm.avail_out === 0))
        )
          return He;
      } else if (e.match_available) {
        if (
          ((i = vn(e, 0, e.window[e.strstart - 1])),
          i && at(e, !1),
          e.strstart++,
          e.lookahead--,
          e.strm.avail_out === 0)
        )
          return He;
      } else ((e.match_available = 1), e.strstart++, e.lookahead--);
    }
    return (
      e.match_available && ((i = vn(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
      (e.insert = e.strstart < de - 1 ? e.strstart : de - 1),
      n === mt
        ? (at(e, !0), e.strm.avail_out === 0 ? Gn : ki)
        : e.sym_next && (at(e, !1), e.strm.avail_out === 0)
          ? He
          : Si
    );
  },
  xy = (e, n) => {
    let t,
      i,
      r,
      o,
      a = e.window;
    for (;;) {
      if (e.lookahead <= _n) {
        if ((vi(e), e.lookahead <= _n && n === xn)) return He;
        if (e.lookahead === 0) break;
      }
      if (
        ((e.match_length = 0),
        e.lookahead >= de &&
          e.strstart > 0 &&
          ((r = e.strstart - 1), (i = a[r]), i === a[++r] && i === a[++r] && i === a[++r]))
      ) {
        o = e.strstart + _n;
        do;
        while (
          i === a[++r] &&
          i === a[++r] &&
          i === a[++r] &&
          i === a[++r] &&
          i === a[++r] &&
          i === a[++r] &&
          i === a[++r] &&
          i === a[++r] &&
          r < o
        );
        ((e.match_length = _n - (o - r)),
          e.match_length > e.lookahead && (e.match_length = e.lookahead));
      }
      if (
        (e.match_length >= de
          ? ((t = vn(e, 1, e.match_length - de)),
            (e.lookahead -= e.match_length),
            (e.strstart += e.match_length),
            (e.match_length = 0))
          : ((t = vn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++),
        t && (at(e, !1), e.strm.avail_out === 0))
      )
        return He;
    }
    return (
      (e.insert = 0),
      n === mt
        ? (at(e, !0), e.strm.avail_out === 0 ? Gn : ki)
        : e.sym_next && (at(e, !1), e.strm.avail_out === 0)
          ? He
          : Si
    );
  },
  Sy = (e, n) => {
    let t;
    for (;;) {
      if (e.lookahead === 0 && (vi(e), e.lookahead === 0)) {
        if (n === xn) return He;
        break;
      }
      if (
        ((e.match_length = 0),
        (t = vn(e, 0, e.window[e.strstart])),
        e.lookahead--,
        e.strstart++,
        t && (at(e, !1), e.strm.avail_out === 0))
      )
        return He;
    }
    return (
      (e.insert = 0),
      n === mt
        ? (at(e, !0), e.strm.avail_out === 0 ? Gn : ki)
        : e.sym_next && (at(e, !1), e.strm.avail_out === 0)
          ? He
          : Si
    );
  };
function Rt(e, n, t, i, r) {
  ((this.good_length = e),
    (this.max_lazy = n),
    (this.nice_length = t),
    (this.max_chain = i),
    (this.func = r));
}
var lr = [
    new Rt(0, 0, 0, 0, dh),
    new Rt(4, 4, 8, 4, Es),
    new Rt(4, 5, 16, 8, Es),
    new Rt(4, 6, 32, 32, Es),
    new Rt(4, 4, 16, 16, bi),
    new Rt(8, 16, 32, 32, bi),
    new Rt(8, 16, 128, 128, bi),
    new Rt(8, 32, 128, 256, bi),
    new Rt(32, 128, 258, 1024, bi),
    new Rt(32, 258, 258, 4096, bi),
  ],
  ky = e => {
    ((e.window_size = 2 * e.w_size),
      wn(e.head),
      (e.max_lazy_match = lr[e.level].max_lazy),
      (e.good_match = lr[e.level].good_length),
      (e.nice_match = lr[e.level].nice_length),
      (e.max_chain_length = lr[e.level].max_chain),
      (e.strstart = 0),
      (e.block_start = 0),
      (e.lookahead = 0),
      (e.insert = 0),
      (e.match_length = e.prev_length = de - 1),
      (e.match_available = 0),
      (e.ins_h = 0));
  };
function Ay() {
  ((this.strm = null),
    (this.status = 0),
    (this.pending_buf = null),
    (this.pending_buf_size = 0),
    (this.pending_out = 0),
    (this.pending = 0),
    (this.wrap = 0),
    (this.gzhead = null),
    (this.gzindex = 0),
    (this.method = Bo),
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
    (this.dyn_ltree = new Uint16Array(my * 2)),
    (this.dyn_dtree = new Uint16Array((2 * py + 1) * 2)),
    (this.bl_tree = new Uint16Array((2 * gy + 1) * 2)),
    wn(this.dyn_ltree),
    wn(this.dyn_dtree),
    wn(this.bl_tree),
    (this.l_desc = null),
    (this.d_desc = null),
    (this.bl_desc = null),
    (this.bl_count = new Uint16Array(by + 1)),
    (this.heap = new Uint16Array(2 * Ns + 1)),
    wn(this.heap),
    (this.heap_len = 0),
    (this.heap_max = 0),
    (this.depth = new Uint16Array(2 * Ns + 1)),
    wn(this.depth),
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
var vr = e => {
    if (!e) return 1;
    let n = e.state;
    return !n ||
      n.strm !== e ||
      (n.status !== _i &&
        n.status !== Ys &&
        n.status !== js &&
        n.status !== Vs &&
        n.status !== Gs &&
        n.status !== $s &&
        n.status !== Nn &&
        n.status !== sr)
      ? 1
      : 0;
  },
  hh = e => {
    if (vr(e)) return jn(e, zt);
    ((e.total_in = e.total_out = 0), (e.data_type = ly));
    let n = e.state;
    return (
      (n.pending = 0),
      (n.pending_out = 0),
      n.wrap < 0 && (n.wrap = -n.wrap),
      (n.status = n.wrap === 2 ? Ys : n.wrap ? _i : Nn),
      (e.adler = n.wrap === 2 ? 0 : 1),
      (n.last_flush = -2),
      qb(n),
      ze
    );
  },
  ph = e => {
    let n = hh(e);
    return (n === ze && ky(e.state), n);
  },
  Iy = (e, n) => (vr(e) || e.state.wrap !== 2 ? zt : ((e.state.gzhead = n), ze)),
  gh = (e, n, t, i, r, o) => {
    if (!e) return zt;
    let a = 1;
    if (
      (n === iy && (n = 6),
      i < 0 ? ((a = 0), (i = -i)) : i > 15 && ((a = 2), (i -= 16)),
      r < 1 ||
        r > cy ||
        t !== Bo ||
        i < 8 ||
        i > 15 ||
        n < 0 ||
        n > 9 ||
        o < 0 ||
        o > ay ||
        (i === 8 && a !== 1))
    )
      return jn(e, zt);
    i === 8 && (i = 9);
    let s = new Ay();
    return (
      (e.state = s),
      (s.strm = e),
      (s.status = _i),
      (s.wrap = a),
      (s.gzhead = null),
      (s.w_bits = i),
      (s.w_size = 1 << s.w_bits),
      (s.w_mask = s.w_size - 1),
      (s.hash_bits = r + 7),
      (s.hash_size = 1 << s.hash_bits),
      (s.hash_mask = s.hash_size - 1),
      (s.hash_shift = ~~((s.hash_bits + de - 1) / de)),
      (s.window = new Uint8Array(s.w_size * 2)),
      (s.head = new Uint16Array(s.hash_size)),
      (s.prev = new Uint16Array(s.w_size)),
      (s.lit_bufsize = 1 << (r + 6)),
      (s.pending_buf_size = s.lit_bufsize * 4),
      (s.pending_buf = new Uint8Array(s.pending_buf_size)),
      (s.sym_buf = s.lit_bufsize),
      (s.sym_end = (s.lit_bufsize - 1) * 3),
      (s.level = n),
      (s.strategy = o),
      (s.method = t),
      ph(e)
    );
  },
  Dy = (e, n) => gh(e, n, Bo, fy, uy, sy),
  Ey = (e, n) => {
    if (vr(e) || n > bd || n < 0) return e ? jn(e, zt) : zt;
    let t = e.state;
    if (!e.output || (e.avail_in !== 0 && !e.input) || (t.status === sr && n !== mt))
      return jn(e, e.avail_out === 0 ? Ds : zt);
    let i = t.last_flush;
    if (((t.last_flush = n), t.pending !== 0)) {
      if ((ot(e), e.avail_out === 0)) return ((t.last_flush = -1), ze);
    } else if (e.avail_in === 0 && wd(n) <= wd(i) && n !== mt) return jn(e, Ds);
    if (t.status === sr && e.avail_in !== 0) return jn(e, Ds);
    if ((t.status === _i && t.wrap === 0 && (t.status = Nn), t.status === _i)) {
      let r = (Bo + ((t.w_bits - 8) << 4)) << 8,
        o = -1;
      if (
        (t.strategy >= Fo || t.level < 2
          ? (o = 0)
          : t.level < 6
            ? (o = 1)
            : t.level === 6
              ? (o = 2)
              : (o = 3),
        (r |= o << 6),
        t.strstart !== 0 && (r |= yy),
        (r += 31 - (r % 31)),
        ar(t, r),
        t.strstart !== 0 && (ar(t, e.adler >>> 16), ar(t, e.adler & 65535)),
        (e.adler = 1),
        (t.status = Nn),
        ot(e),
        t.pending !== 0)
      )
        return ((t.last_flush = -1), ze);
    }
    if (t.status === Ys) {
      if (((e.adler = 0), ye(t, 31), ye(t, 139), ye(t, 8), t.gzhead))
        (ye(
          t,
          (t.gzhead.text ? 1 : 0) +
            (t.gzhead.hcrc ? 2 : 0) +
            (t.gzhead.extra ? 4 : 0) +
            (t.gzhead.name ? 8 : 0) +
            (t.gzhead.comment ? 16 : 0)
        ),
          ye(t, t.gzhead.time & 255),
          ye(t, (t.gzhead.time >> 8) & 255),
          ye(t, (t.gzhead.time >> 16) & 255),
          ye(t, (t.gzhead.time >> 24) & 255),
          ye(t, t.level === 9 ? 2 : t.strategy >= Fo || t.level < 2 ? 4 : 0),
          ye(t, t.gzhead.os & 255),
          t.gzhead.extra &&
            t.gzhead.extra.length &&
            (ye(t, t.gzhead.extra.length & 255), ye(t, (t.gzhead.extra.length >> 8) & 255)),
          t.gzhead.hcrc && (e.adler = Le(e.adler, t.pending_buf, t.pending, 0)),
          (t.gzindex = 0),
          (t.status = js));
      else if (
        (ye(t, 0),
        ye(t, 0),
        ye(t, 0),
        ye(t, 0),
        ye(t, 0),
        ye(t, t.level === 9 ? 2 : t.strategy >= Fo || t.level < 2 ? 4 : 0),
        ye(t, wy),
        (t.status = Nn),
        ot(e),
        t.pending !== 0)
      )
        return ((t.last_flush = -1), ze);
    }
    if (t.status === js) {
      if (t.gzhead.extra) {
        let r = t.pending,
          o = (t.gzhead.extra.length & 65535) - t.gzindex;
        for (; t.pending + o > t.pending_buf_size;) {
          let s = t.pending_buf_size - t.pending;
          if (
            (t.pending_buf.set(t.gzhead.extra.subarray(t.gzindex, t.gzindex + s), t.pending),
            (t.pending = t.pending_buf_size),
            t.gzhead.hcrc &&
              t.pending > r &&
              (e.adler = Le(e.adler, t.pending_buf, t.pending - r, r)),
            (t.gzindex += s),
            ot(e),
            t.pending !== 0)
          )
            return ((t.last_flush = -1), ze);
          ((r = 0), (o -= s));
        }
        let a = new Uint8Array(t.gzhead.extra);
        (t.pending_buf.set(a.subarray(t.gzindex, t.gzindex + o), t.pending),
          (t.pending += o),
          t.gzhead.hcrc &&
            t.pending > r &&
            (e.adler = Le(e.adler, t.pending_buf, t.pending - r, r)),
          (t.gzindex = 0));
      }
      t.status = Vs;
    }
    if (t.status === Vs) {
      if (t.gzhead.name) {
        let r = t.pending,
          o;
        do {
          if (t.pending === t.pending_buf_size) {
            if (
              (t.gzhead.hcrc &&
                t.pending > r &&
                (e.adler = Le(e.adler, t.pending_buf, t.pending - r, r)),
              ot(e),
              t.pending !== 0)
            )
              return ((t.last_flush = -1), ze);
            r = 0;
          }
          (t.gzindex < t.gzhead.name.length
            ? (o = t.gzhead.name.charCodeAt(t.gzindex++) & 255)
            : (o = 0),
            ye(t, o));
        } while (o !== 0);
        (t.gzhead.hcrc && t.pending > r && (e.adler = Le(e.adler, t.pending_buf, t.pending - r, r)),
          (t.gzindex = 0));
      }
      t.status = Gs;
    }
    if (t.status === Gs) {
      if (t.gzhead.comment) {
        let r = t.pending,
          o;
        do {
          if (t.pending === t.pending_buf_size) {
            if (
              (t.gzhead.hcrc &&
                t.pending > r &&
                (e.adler = Le(e.adler, t.pending_buf, t.pending - r, r)),
              ot(e),
              t.pending !== 0)
            )
              return ((t.last_flush = -1), ze);
            r = 0;
          }
          (t.gzindex < t.gzhead.comment.length
            ? (o = t.gzhead.comment.charCodeAt(t.gzindex++) & 255)
            : (o = 0),
            ye(t, o));
        } while (o !== 0);
        t.gzhead.hcrc && t.pending > r && (e.adler = Le(e.adler, t.pending_buf, t.pending - r, r));
      }
      t.status = $s;
    }
    if (t.status === $s) {
      if (t.gzhead.hcrc) {
        if (t.pending + 2 > t.pending_buf_size && (ot(e), t.pending !== 0))
          return ((t.last_flush = -1), ze);
        (ye(t, e.adler & 255), ye(t, (e.adler >> 8) & 255), (e.adler = 0));
      }
      if (((t.status = Nn), ot(e), t.pending !== 0)) return ((t.last_flush = -1), ze);
    }
    if (e.avail_in !== 0 || t.lookahead !== 0 || (n !== xn && t.status !== sr)) {
      let r =
        t.level === 0
          ? dh(t, n)
          : t.strategy === Fo
            ? Sy(t, n)
            : t.strategy === oy
              ? xy(t, n)
              : lr[t.level].func(t, n);
      if (((r === Gn || r === ki) && (t.status = sr), r === He || r === Gn))
        return (e.avail_out === 0 && (t.last_flush = -1), ze);
      if (
        r === Si &&
        (n === ey
          ? Qb(t)
          : n !== bd &&
            (zs(t, 0, 0, !1),
            n === ty &&
              (wn(t.head),
              t.lookahead === 0 && ((t.strstart = 0), (t.block_start = 0), (t.insert = 0)))),
        ot(e),
        e.avail_out === 0)
      )
        return ((t.last_flush = -1), ze);
    }
    return n !== mt
      ? ze
      : t.wrap <= 0
        ? yd
        : (t.wrap === 2
            ? (ye(t, e.adler & 255),
              ye(t, (e.adler >> 8) & 255),
              ye(t, (e.adler >> 16) & 255),
              ye(t, (e.adler >> 24) & 255),
              ye(t, e.total_in & 255),
              ye(t, (e.total_in >> 8) & 255),
              ye(t, (e.total_in >> 16) & 255),
              ye(t, (e.total_in >> 24) & 255))
            : (ar(t, e.adler >>> 16), ar(t, e.adler & 65535)),
          ot(e),
          t.wrap > 0 && (t.wrap = -t.wrap),
          t.pending !== 0 ? ze : yd);
  },
  Fy = e => {
    if (vr(e)) return zt;
    let n = e.state.status;
    return ((e.state = null), n === Nn ? jn(e, ny) : ze);
  },
  My = (e, n) => {
    let t = n.length;
    if (vr(e)) return zt;
    let i = e.state,
      r = i.wrap;
    if (r === 2 || (r === 1 && i.status !== _i) || i.lookahead) return zt;
    if ((r === 1 && (e.adler = mr(e.adler, n, t, 0)), (i.wrap = 0), t >= i.w_size)) {
      r === 0 && (wn(i.head), (i.strstart = 0), (i.block_start = 0), (i.insert = 0));
      let c = new Uint8Array(i.w_size);
      (c.set(n.subarray(t - i.w_size, t), 0), (n = c), (t = i.w_size));
    }
    let o = e.avail_in,
      a = e.next_in,
      s = e.input;
    for (e.avail_in = t, e.next_in = 0, e.input = n, vi(i); i.lookahead >= de;) {
      let c = i.strstart,
        l = i.lookahead - (de - 1);
      do
        ((i.ins_h = Sn(i, i.ins_h, i.window[c + de - 1])),
          (i.prev[c & i.w_mask] = i.head[i.ins_h]),
          (i.head[i.ins_h] = c),
          c++);
      while (--l);
      ((i.strstart = c), (i.lookahead = de - 1), vi(i));
    }
    return (
      (i.strstart += i.lookahead),
      (i.block_start = i.strstart),
      (i.insert = i.lookahead),
      (i.lookahead = 0),
      (i.match_length = i.prev_length = de - 1),
      (i.match_available = 0),
      (e.next_in = a),
      (e.input = s),
      (e.avail_in = o),
      (i.wrap = r),
      ze
    );
  },
  Cy = Dy,
  Oy = gh,
  Ly = ph,
  Py = hh,
  Uy = Iy,
  Ty = Ey,
  Ry = Fy,
  By = My,
  zy = 'pako deflate (from Nodeca project)',
  fr = {
    deflateInit: Cy,
    deflateInit2: Oy,
    deflateReset: Ly,
    deflateResetKeep: Py,
    deflateSetHeader: Uy,
    deflate: Ty,
    deflateEnd: Ry,
    deflateSetDictionary: By,
    deflateInfo: zy,
  },
  Ny = (e, n) => Object.prototype.hasOwnProperty.call(e, n),
  jy = function (e) {
    let n = Array.prototype.slice.call(arguments, 1);
    for (; n.length;) {
      let t = n.shift();
      if (t) {
        if (typeof t != 'object') throw new TypeError(t + 'must be non-object');
        for (let i in t) Ny(t, i) && (e[i] = t[i]);
      }
    }
    return e;
  },
  Vy = e => {
    let n = 0;
    for (let i = 0, r = e.length; i < r; i++) n += e[i].length;
    let t = new Uint8Array(n);
    for (let i = 0, r = 0, o = e.length; i < o; i++) {
      let a = e[i];
      (t.set(a, r), (r += a.length));
    }
    return t;
  },
  zo = { assign: jy, flattenChunks: Vy },
  mh = !0;
try {
  String.fromCharCode.apply(null, new Uint8Array(1));
} catch {
  mh = !1;
}
var br = new Uint8Array(256);
for (let e = 0; e < 256; e++)
  br[e] = e >= 252 ? 6 : e >= 248 ? 5 : e >= 240 ? 4 : e >= 224 ? 3 : e >= 192 ? 2 : 1;
br[254] = br[254] = 1;
var Gy = e => {
    if (typeof TextEncoder == 'function' && TextEncoder.prototype.encode)
      return new TextEncoder().encode(e);
    let n,
      t,
      i,
      r,
      o,
      a = e.length,
      s = 0;
    for (r = 0; r < a; r++)
      ((t = e.charCodeAt(r)),
        (t & 64512) === 55296 &&
          r + 1 < a &&
          ((i = e.charCodeAt(r + 1)),
          (i & 64512) === 56320 && ((t = 65536 + ((t - 55296) << 10) + (i - 56320)), r++)),
        (s += t < 128 ? 1 : t < 2048 ? 2 : t < 65536 ? 3 : 4));
    for (n = new Uint8Array(s), o = 0, r = 0; o < s; r++)
      ((t = e.charCodeAt(r)),
        (t & 64512) === 55296 &&
          r + 1 < a &&
          ((i = e.charCodeAt(r + 1)),
          (i & 64512) === 56320 && ((t = 65536 + ((t - 55296) << 10) + (i - 56320)), r++)),
        t < 128
          ? (n[o++] = t)
          : t < 2048
            ? ((n[o++] = 192 | (t >>> 6)), (n[o++] = 128 | (t & 63)))
            : t < 65536
              ? ((n[o++] = 224 | (t >>> 12)),
                (n[o++] = 128 | ((t >>> 6) & 63)),
                (n[o++] = 128 | (t & 63)))
              : ((n[o++] = 240 | (t >>> 18)),
                (n[o++] = 128 | ((t >>> 12) & 63)),
                (n[o++] = 128 | ((t >>> 6) & 63)),
                (n[o++] = 128 | (t & 63))));
    return n;
  },
  $y = (e, n) => {
    if (n < 65534 && e.subarray && mh)
      return String.fromCharCode.apply(null, e.length === n ? e : e.subarray(0, n));
    let t = '';
    for (let i = 0; i < n; i++) t += String.fromCharCode(e[i]);
    return t;
  },
  Hy = (e, n) => {
    let t = n || e.length;
    if (typeof TextDecoder == 'function' && TextDecoder.prototype.decode)
      return new TextDecoder().decode(e.subarray(0, n));
    let i,
      r,
      o = new Array(t * 2);
    for (r = 0, i = 0; i < t;) {
      let a = e[i++];
      if (a < 128) {
        o[r++] = a;
        continue;
      }
      let s = br[a];
      if (s > 4) {
        ((o[r++] = 65533), (i += s - 1));
        continue;
      }
      for (a &= s === 2 ? 31 : s === 3 ? 15 : 7; s > 1 && i < t;)
        ((a = (a << 6) | (e[i++] & 63)), s--);
      if (s > 1) {
        o[r++] = 65533;
        continue;
      }
      a < 65536
        ? (o[r++] = a)
        : ((a -= 65536), (o[r++] = 55296 | ((a >> 10) & 1023)), (o[r++] = 56320 | (a & 1023)));
    }
    return $y(o, r);
  },
  Zy = (e, n) => {
    ((n = n || e.length), n > e.length && (n = e.length));
    let t = n - 1;
    for (; t >= 0 && (e[t] & 192) === 128;) t--;
    return t < 0 || t === 0 ? n : t + br[e[t]] > n ? t : n;
  },
  yr = { string2buf: Gy, buf2string: Hy, utf8border: Zy };
function Xy() {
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
var bh = Xy,
  yh = Object.prototype.toString,
  {
    Z_NO_FLUSH: Ky,
    Z_SYNC_FLUSH: Wy,
    Z_FULL_FLUSH: Yy,
    Z_FINISH: qy,
    Z_OK: To,
    Z_STREAM_END: Jy,
    Z_DEFAULT_COMPRESSION: Qy,
    Z_DEFAULT_STRATEGY: ew,
    Z_DEFLATED: tw,
  } = Hn;
function xr(e) {
  this.options = zo.assign(
    { level: Qy, method: tw, chunkSize: 16384, windowBits: 15, memLevel: 8, strategy: ew },
    e || {}
  );
  let n = this.options;
  (n.raw && n.windowBits > 0
    ? (n.windowBits = -n.windowBits)
    : n.gzip && n.windowBits > 0 && n.windowBits < 16 && (n.windowBits += 16),
    (this.err = 0),
    (this.msg = ''),
    (this.ended = !1),
    (this.chunks = []),
    (this.strm = new bh()),
    (this.strm.avail_out = 0));
  let t = fr.deflateInit2(this.strm, n.level, n.method, n.windowBits, n.memLevel, n.strategy);
  if (t !== To) throw new Error(Vn[t]);
  if ((n.header && fr.deflateSetHeader(this.strm, n.header), n.dictionary)) {
    let i;
    if (
      (typeof n.dictionary == 'string'
        ? (i = yr.string2buf(n.dictionary))
        : yh.call(n.dictionary) === '[object ArrayBuffer]'
          ? (i = new Uint8Array(n.dictionary))
          : (i = n.dictionary),
      (t = fr.deflateSetDictionary(this.strm, i)),
      t !== To)
    )
      throw new Error(Vn[t]);
    this._dict_set = !0;
  }
}
xr.prototype.push = function (e, n) {
  let t = this.strm,
    i = this.options.chunkSize,
    r,
    o;
  if (this.ended) return !1;
  for (
    n === ~~n ? (o = n) : (o = n === !0 ? qy : Ky),
      typeof e == 'string'
        ? (t.input = yr.string2buf(e))
        : yh.call(e) === '[object ArrayBuffer]'
          ? (t.input = new Uint8Array(e))
          : (t.input = e),
      t.next_in = 0,
      t.avail_in = t.input.length;
    ;
  ) {
    if (
      (t.avail_out === 0 && ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
      (o === Wy || o === Yy) && t.avail_out <= 6)
    ) {
      (this.onData(t.output.subarray(0, t.next_out)), (t.avail_out = 0));
      continue;
    }
    if (((r = fr.deflate(t, o)), r === Jy))
      return (
        t.next_out > 0 && this.onData(t.output.subarray(0, t.next_out)),
        (r = fr.deflateEnd(this.strm)),
        this.onEnd(r),
        (this.ended = !0),
        r === To
      );
    if (t.avail_out === 0) {
      this.onData(t.output);
      continue;
    }
    if (o > 0 && t.next_out > 0) {
      (this.onData(t.output.subarray(0, t.next_out)), (t.avail_out = 0));
      continue;
    }
    if (t.avail_in === 0) break;
  }
  return !0;
};
xr.prototype.onData = function (e) {
  this.chunks.push(e);
};
xr.prototype.onEnd = function (e) {
  (e === To && (this.result = zo.flattenChunks(this.chunks)),
    (this.chunks = []),
    (this.err = e),
    (this.msg = this.strm.msg));
};
function qs(e, n) {
  let t = new xr(n);
  if ((t.push(e, !0), t.err)) throw t.msg || Vn[t.err];
  return t.result;
}
function nw(e, n) {
  return ((n = n || {}), (n.raw = !0), qs(e, n));
}
function iw(e, n) {
  return ((n = n || {}), (n.gzip = !0), qs(e, n));
}
var rw = xr,
  ow = qs,
  aw = nw,
  sw = iw,
  lw = Hn,
  cw = { Deflate: rw, deflate: ow, deflateRaw: aw, gzip: sw, constants: lw },
  Mo = 16209,
  fw = 16191,
  uw = function (n, t) {
    let i,
      r,
      o,
      a,
      s,
      c,
      l,
      f,
      h,
      u,
      d,
      p,
      _,
      m,
      g,
      w,
      y,
      b,
      I,
      M,
      x,
      A,
      E,
      D,
      C = n.state;
    ((i = n.next_in),
      (E = n.input),
      (r = i + (n.avail_in - 5)),
      (o = n.next_out),
      (D = n.output),
      (a = o - (t - n.avail_out)),
      (s = o + (n.avail_out - 257)),
      (c = C.dmax),
      (l = C.wsize),
      (f = C.whave),
      (h = C.wnext),
      (u = C.window),
      (d = C.hold),
      (p = C.bits),
      (_ = C.lencode),
      (m = C.distcode),
      (g = (1 << C.lenbits) - 1),
      (w = (1 << C.distbits) - 1));
    e: do {
      (p < 15 && ((d += E[i++] << p), (p += 8), (d += E[i++] << p), (p += 8)), (y = _[d & g]));
      t: for (;;) {
        if (((b = y >>> 24), (d >>>= b), (p -= b), (b = (y >>> 16) & 255), b === 0))
          D[o++] = y & 65535;
        else if (b & 16) {
          ((I = y & 65535),
            (b &= 15),
            b &&
              (p < b && ((d += E[i++] << p), (p += 8)),
              (I += d & ((1 << b) - 1)),
              (d >>>= b),
              (p -= b)),
            p < 15 && ((d += E[i++] << p), (p += 8), (d += E[i++] << p), (p += 8)),
            (y = m[d & w]));
          n: for (;;) {
            if (((b = y >>> 24), (d >>>= b), (p -= b), (b = (y >>> 16) & 255), b & 16)) {
              if (
                ((M = y & 65535),
                (b &= 15),
                p < b && ((d += E[i++] << p), (p += 8), p < b && ((d += E[i++] << p), (p += 8))),
                (M += d & ((1 << b) - 1)),
                M > c)
              ) {
                ((n.msg = 'invalid distance too far back'), (C.mode = Mo));
                break e;
              }
              if (((d >>>= b), (p -= b), (b = o - a), M > b)) {
                if (((b = M - b), b > f && C.sane)) {
                  ((n.msg = 'invalid distance too far back'), (C.mode = Mo));
                  break e;
                }
                if (((x = 0), (A = u), h === 0)) {
                  if (((x += l - b), b < I)) {
                    I -= b;
                    do D[o++] = u[x++];
                    while (--b);
                    ((x = o - M), (A = D));
                  }
                } else if (h < b) {
                  if (((x += l + h - b), (b -= h), b < I)) {
                    I -= b;
                    do D[o++] = u[x++];
                    while (--b);
                    if (((x = 0), h < I)) {
                      ((b = h), (I -= b));
                      do D[o++] = u[x++];
                      while (--b);
                      ((x = o - M), (A = D));
                    }
                  }
                } else if (((x += h - b), b < I)) {
                  I -= b;
                  do D[o++] = u[x++];
                  while (--b);
                  ((x = o - M), (A = D));
                }
                for (; I > 2;) ((D[o++] = A[x++]), (D[o++] = A[x++]), (D[o++] = A[x++]), (I -= 3));
                I && ((D[o++] = A[x++]), I > 1 && (D[o++] = A[x++]));
              } else {
                x = o - M;
                do ((D[o++] = D[x++]), (D[o++] = D[x++]), (D[o++] = D[x++]), (I -= 3));
                while (I > 2);
                I && ((D[o++] = D[x++]), I > 1 && (D[o++] = D[x++]));
              }
            } else if ((b & 64) === 0) {
              y = m[(y & 65535) + (d & ((1 << b) - 1))];
              continue n;
            } else {
              ((n.msg = 'invalid distance code'), (C.mode = Mo));
              break e;
            }
            break;
          }
        } else if ((b & 64) === 0) {
          y = _[(y & 65535) + (d & ((1 << b) - 1))];
          continue t;
        } else if (b & 32) {
          C.mode = fw;
          break e;
        } else {
          ((n.msg = 'invalid literal/length code'), (C.mode = Mo));
          break e;
        }
        break;
      }
    } while (i < r && o < s);
    ((I = p >> 3),
      (i -= I),
      (p -= I << 3),
      (d &= (1 << p) - 1),
      (n.next_in = i),
      (n.next_out = o),
      (n.avail_in = i < r ? 5 + (r - i) : 5 - (i - r)),
      (n.avail_out = o < s ? 257 + (s - o) : 257 - (o - s)),
      (C.hold = d),
      (C.bits = p));
  },
  yi = 15,
  _d = 852,
  vd = 592,
  xd = 0,
  Fs = 1,
  Sd = 2,
  dw = new Uint16Array([
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
    163, 195, 227, 258, 0, 0,
  ]),
  hw = new Uint8Array([
    16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20, 20,
    21, 21, 21, 21, 16, 72, 78,
  ]),
  pw = new Uint16Array([
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
    3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
  ]),
  gw = new Uint8Array([
    16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 26,
    27, 27, 28, 28, 29, 29, 64, 64,
  ]),
  mw = (e, n, t, i, r, o, a, s) => {
    let c = s.bits,
      l = 0,
      f = 0,
      h = 0,
      u = 0,
      d = 0,
      p = 0,
      _ = 0,
      m = 0,
      g = 0,
      w = 0,
      y,
      b,
      I,
      M,
      x,
      A = null,
      E,
      D = new Uint16Array(yi + 1),
      C = new Uint16Array(yi + 1),
      N = null,
      z,
      H,
      T;
    for (l = 0; l <= yi; l++) D[l] = 0;
    for (f = 0; f < i; f++) D[n[t + f]]++;
    for (d = c, u = yi; u >= 1 && D[u] === 0; u--);
    if ((d > u && (d = u), u === 0))
      return (
        (r[o++] = (1 << 24) | (64 << 16) | 0),
        (r[o++] = (1 << 24) | (64 << 16) | 0),
        (s.bits = 1),
        0
      );
    for (h = 1; h < u && D[h] === 0; h++);
    for (d < h && (d = h), m = 1, l = 1; l <= yi; l++)
      if (((m <<= 1), (m -= D[l]), m < 0)) return -1;
    if (m > 0 && (e === xd || u !== 1)) return -1;
    for (C[1] = 0, l = 1; l < yi; l++) C[l + 1] = C[l] + D[l];
    for (f = 0; f < i; f++) n[t + f] !== 0 && (a[C[n[t + f]]++] = f);
    if (
      (e === xd
        ? ((A = N = a), (E = 20))
        : e === Fs
          ? ((A = dw), (N = hw), (E = 257))
          : ((A = pw), (N = gw), (E = 0)),
      (w = 0),
      (f = 0),
      (l = h),
      (x = o),
      (p = d),
      (_ = 0),
      (I = -1),
      (g = 1 << d),
      (M = g - 1),
      (e === Fs && g > _d) || (e === Sd && g > vd))
    )
      return 1;
    for (;;) {
      ((z = l - _),
        a[f] + 1 < E
          ? ((H = 0), (T = a[f]))
          : a[f] >= E
            ? ((H = N[a[f] - E]), (T = A[a[f] - E]))
            : ((H = 96), (T = 0)),
        (y = 1 << (l - _)),
        (b = 1 << p),
        (h = b));
      do ((b -= y), (r[x + (w >> _) + b] = (z << 24) | (H << 16) | T | 0));
      while (b !== 0);
      for (y = 1 << (l - 1); w & y;) y >>= 1;
      if ((y !== 0 ? ((w &= y - 1), (w += y)) : (w = 0), f++, --D[l] === 0)) {
        if (l === u) break;
        l = n[t + a[f]];
      }
      if (l > d && (w & M) !== I) {
        for (
          _ === 0 && (_ = d), x += h, p = l - _, m = 1 << p;
          p + _ < u && ((m -= D[p + _]), !(m <= 0));
        )
          (p++, (m <<= 1));
        if (((g += 1 << p), (e === Fs && g > _d) || (e === Sd && g > vd))) return 1;
        ((I = w & M), (r[I] = (d << 24) | (p << 16) | (x - o) | 0));
      }
    }
    return (w !== 0 && (r[x + w] = ((l - _) << 24) | (64 << 16) | 0), (s.bits = d), 0);
  },
  ur = mw,
  bw = 0,
  wh = 1,
  _h = 2,
  {
    Z_FINISH: kd,
    Z_BLOCK: yw,
    Z_TREES: Co,
    Z_OK: $n,
    Z_STREAM_END: ww,
    Z_NEED_DICT: _w,
    Z_STREAM_ERROR: bt,
    Z_DATA_ERROR: vh,
    Z_MEM_ERROR: xh,
    Z_BUF_ERROR: vw,
    Z_DEFLATED: Ad,
  } = Hn,
  No = 16180,
  Id = 16181,
  Dd = 16182,
  Ed = 16183,
  Fd = 16184,
  Md = 16185,
  Cd = 16186,
  Od = 16187,
  Ld = 16188,
  Pd = 16189,
  Ro = 16190,
  Qt = 16191,
  Ms = 16192,
  Ud = 16193,
  Cs = 16194,
  Td = 16195,
  Rd = 16196,
  Bd = 16197,
  zd = 16198,
  Oo = 16199,
  Lo = 16200,
  Nd = 16201,
  jd = 16202,
  Vd = 16203,
  Gd = 16204,
  $d = 16205,
  Os = 16206,
  Hd = 16207,
  Zd = 16208,
  Ie = 16209,
  Sh = 16210,
  kh = 16211,
  xw = 852,
  Sw = 592,
  kw = 15,
  Aw = kw,
  Xd = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24);
function Iw() {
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
var Zn = e => {
    if (!e) return 1;
    let n = e.state;
    return !n || n.strm !== e || n.mode < No || n.mode > kh ? 1 : 0;
  },
  Ah = e => {
    if (Zn(e)) return bt;
    let n = e.state;
    return (
      (e.total_in = e.total_out = n.total = 0),
      (e.msg = ''),
      n.wrap && (e.adler = n.wrap & 1),
      (n.mode = No),
      (n.last = 0),
      (n.havedict = 0),
      (n.flags = -1),
      (n.dmax = 32768),
      (n.head = null),
      (n.hold = 0),
      (n.bits = 0),
      (n.lencode = n.lendyn = new Int32Array(xw)),
      (n.distcode = n.distdyn = new Int32Array(Sw)),
      (n.sane = 1),
      (n.back = -1),
      $n
    );
  },
  Ih = e => {
    if (Zn(e)) return bt;
    let n = e.state;
    return ((n.wsize = 0), (n.whave = 0), (n.wnext = 0), Ah(e));
  },
  Dh = (e, n) => {
    let t;
    if (Zn(e)) return bt;
    let i = e.state;
    return (
      n < 0 ? ((t = 0), (n = -n)) : ((t = (n >> 4) + 5), n < 48 && (n &= 15)),
      n && (n < 8 || n > 15)
        ? bt
        : (i.window !== null && i.wbits !== n && (i.window = null),
          (i.wrap = t),
          (i.wbits = n),
          Ih(e))
    );
  },
  Eh = (e, n) => {
    if (!e) return bt;
    let t = new Iw();
    ((e.state = t), (t.strm = e), (t.window = null), (t.mode = No));
    let i = Dh(e, n);
    return (i !== $n && (e.state = null), i);
  },
  Dw = e => Eh(e, Aw),
  Kd = !0,
  Ls,
  Ps,
  Ew = e => {
    if (Kd) {
      ((Ls = new Int32Array(512)), (Ps = new Int32Array(32)));
      let n = 0;
      for (; n < 144;) e.lens[n++] = 8;
      for (; n < 256;) e.lens[n++] = 9;
      for (; n < 280;) e.lens[n++] = 7;
      for (; n < 288;) e.lens[n++] = 8;
      for (ur(wh, e.lens, 0, 288, Ls, 0, e.work, { bits: 9 }), n = 0; n < 32;) e.lens[n++] = 5;
      (ur(_h, e.lens, 0, 32, Ps, 0, e.work, { bits: 5 }), (Kd = !1));
    }
    ((e.lencode = Ls), (e.lenbits = 9), (e.distcode = Ps), (e.distbits = 5));
  },
  Fh = (e, n, t, i) => {
    let r,
      o = e.state;
    return (
      o.window === null &&
        ((o.wsize = 1 << o.wbits),
        (o.wnext = 0),
        (o.whave = 0),
        (o.window = new Uint8Array(o.wsize))),
      i >= o.wsize
        ? (o.window.set(n.subarray(t - o.wsize, t), 0), (o.wnext = 0), (o.whave = o.wsize))
        : ((r = o.wsize - o.wnext),
          r > i && (r = i),
          o.window.set(n.subarray(t - i, t - i + r), o.wnext),
          (i -= r),
          i
            ? (o.window.set(n.subarray(t - i, t), 0), (o.wnext = i), (o.whave = o.wsize))
            : ((o.wnext += r),
              o.wnext === o.wsize && (o.wnext = 0),
              o.whave < o.wsize && (o.whave += r))),
      0
    );
  },
  Fw = (e, n) => {
    let t,
      i,
      r,
      o,
      a,
      s,
      c,
      l,
      f,
      h,
      u,
      d,
      p,
      _,
      m = 0,
      g,
      w,
      y,
      b,
      I,
      M,
      x,
      A,
      E = new Uint8Array(4),
      D,
      C,
      N = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
    if (Zn(e) || !e.output || (!e.input && e.avail_in !== 0)) return bt;
    ((t = e.state),
      t.mode === Qt && (t.mode = Ms),
      (a = e.next_out),
      (r = e.output),
      (c = e.avail_out),
      (o = e.next_in),
      (i = e.input),
      (s = e.avail_in),
      (l = t.hold),
      (f = t.bits),
      (h = s),
      (u = c),
      (A = $n));
    e: for (;;)
      switch (t.mode) {
        case No:
          if (t.wrap === 0) {
            t.mode = Ms;
            break;
          }
          for (; f < 16;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if (t.wrap & 2 && l === 35615) {
            (t.wbits === 0 && (t.wbits = 15),
              (t.check = 0),
              (E[0] = l & 255),
              (E[1] = (l >>> 8) & 255),
              (t.check = Le(t.check, E, 2, 0)),
              (l = 0),
              (f = 0),
              (t.mode = Id));
            break;
          }
          if ((t.head && (t.head.done = !1), !(t.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)) {
            ((e.msg = 'incorrect header check'), (t.mode = Ie));
            break;
          }
          if ((l & 15) !== Ad) {
            ((e.msg = 'unknown compression method'), (t.mode = Ie));
            break;
          }
          if (
            ((l >>>= 4),
            (f -= 4),
            (x = (l & 15) + 8),
            t.wbits === 0 && (t.wbits = x),
            x > 15 || x > t.wbits)
          ) {
            ((e.msg = 'invalid window size'), (t.mode = Ie));
            break;
          }
          ((t.dmax = 1 << t.wbits),
            (t.flags = 0),
            (e.adler = t.check = 1),
            (t.mode = l & 512 ? Pd : Qt),
            (l = 0),
            (f = 0));
          break;
        case Id:
          for (; f < 16;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if (((t.flags = l), (t.flags & 255) !== Ad)) {
            ((e.msg = 'unknown compression method'), (t.mode = Ie));
            break;
          }
          if (t.flags & 57344) {
            ((e.msg = 'unknown header flags set'), (t.mode = Ie));
            break;
          }
          (t.head && (t.head.text = (l >> 8) & 1),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((E[0] = l & 255), (E[1] = (l >>> 8) & 255), (t.check = Le(t.check, E, 2, 0))),
            (l = 0),
            (f = 0),
            (t.mode = Dd));
        case Dd:
          for (; f < 32;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          (t.head && (t.head.time = l),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((E[0] = l & 255),
              (E[1] = (l >>> 8) & 255),
              (E[2] = (l >>> 16) & 255),
              (E[3] = (l >>> 24) & 255),
              (t.check = Le(t.check, E, 4, 0))),
            (l = 0),
            (f = 0),
            (t.mode = Ed));
        case Ed:
          for (; f < 16;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          (t.head && ((t.head.xflags = l & 255), (t.head.os = l >> 8)),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((E[0] = l & 255), (E[1] = (l >>> 8) & 255), (t.check = Le(t.check, E, 2, 0))),
            (l = 0),
            (f = 0),
            (t.mode = Fd));
        case Fd:
          if (t.flags & 1024) {
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.length = l),
              t.head && (t.head.extra_len = l),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((E[0] = l & 255), (E[1] = (l >>> 8) & 255), (t.check = Le(t.check, E, 2, 0))),
              (l = 0),
              (f = 0));
          } else t.head && (t.head.extra = null);
          t.mode = Md;
        case Md:
          if (
            t.flags & 1024 &&
            ((d = t.length),
            d > s && (d = s),
            d &&
              (t.head &&
                ((x = t.head.extra_len - t.length),
                t.head.extra || (t.head.extra = new Uint8Array(t.head.extra_len)),
                t.head.extra.set(i.subarray(o, o + d), x)),
              t.flags & 512 && t.wrap & 4 && (t.check = Le(t.check, i, d, o)),
              (s -= d),
              (o += d),
              (t.length -= d)),
            t.length)
          )
            break e;
          ((t.length = 0), (t.mode = Cd));
        case Cd:
          if (t.flags & 2048) {
            if (s === 0) break e;
            d = 0;
            do
              ((x = i[o + d++]),
                t.head && x && t.length < 65536 && (t.head.name += String.fromCharCode(x)));
            while (x && d < s);
            if (
              (t.flags & 512 && t.wrap & 4 && (t.check = Le(t.check, i, d, o)),
              (s -= d),
              (o += d),
              x)
            )
              break e;
          } else t.head && (t.head.name = null);
          ((t.length = 0), (t.mode = Od));
        case Od:
          if (t.flags & 4096) {
            if (s === 0) break e;
            d = 0;
            do
              ((x = i[o + d++]),
                t.head && x && t.length < 65536 && (t.head.comment += String.fromCharCode(x)));
            while (x && d < s);
            if (
              (t.flags & 512 && t.wrap & 4 && (t.check = Le(t.check, i, d, o)),
              (s -= d),
              (o += d),
              x)
            )
              break e;
          } else t.head && (t.head.comment = null);
          t.mode = Ld;
        case Ld:
          if (t.flags & 512) {
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (t.wrap & 4 && l !== (t.check & 65535)) {
              ((e.msg = 'header crc mismatch'), (t.mode = Ie));
              break;
            }
            ((l = 0), (f = 0));
          }
          (t.head && ((t.head.hcrc = (t.flags >> 9) & 1), (t.head.done = !0)),
            (e.adler = t.check = 0),
            (t.mode = Qt));
          break;
        case Pd:
          for (; f < 32;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          ((e.adler = t.check = Xd(l)), (l = 0), (f = 0), (t.mode = Ro));
        case Ro:
          if (t.havedict === 0)
            return (
              (e.next_out = a),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = s),
              (t.hold = l),
              (t.bits = f),
              _w
            );
          ((e.adler = t.check = 1), (t.mode = Qt));
        case Qt:
          if (n === yw || n === Co) break e;
        case Ms:
          if (t.last) {
            ((l >>>= f & 7), (f -= f & 7), (t.mode = Os));
            break;
          }
          for (; f < 3;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          switch (((t.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
            case 0:
              t.mode = Ud;
              break;
            case 1:
              if ((Ew(t), (t.mode = Oo), n === Co)) {
                ((l >>>= 2), (f -= 2));
                break e;
              }
              break;
            case 2:
              t.mode = Rd;
              break;
            case 3:
              ((e.msg = 'invalid block type'), (t.mode = Ie));
          }
          ((l >>>= 2), (f -= 2));
          break;
        case Ud:
          for (l >>>= f & 7, f -= f & 7; f < 32;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
            ((e.msg = 'invalid stored block lengths'), (t.mode = Ie));
            break;
          }
          if (((t.length = l & 65535), (l = 0), (f = 0), (t.mode = Cs), n === Co)) break e;
        case Cs:
          t.mode = Td;
        case Td:
          if (((d = t.length), d)) {
            if ((d > s && (d = s), d > c && (d = c), d === 0)) break e;
            (r.set(i.subarray(o, o + d), a),
              (s -= d),
              (o += d),
              (c -= d),
              (a += d),
              (t.length -= d));
            break;
          }
          t.mode = Qt;
          break;
        case Rd:
          for (; f < 14;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if (
            ((t.nlen = (l & 31) + 257),
            (l >>>= 5),
            (f -= 5),
            (t.ndist = (l & 31) + 1),
            (l >>>= 5),
            (f -= 5),
            (t.ncode = (l & 15) + 4),
            (l >>>= 4),
            (f -= 4),
            t.nlen > 286 || t.ndist > 30)
          ) {
            ((e.msg = 'too many length or distance symbols'), (t.mode = Ie));
            break;
          }
          ((t.have = 0), (t.mode = Bd));
        case Bd:
          for (; t.have < t.ncode;) {
            for (; f < 3;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.lens[N[t.have++]] = l & 7), (l >>>= 3), (f -= 3));
          }
          for (; t.have < 19;) t.lens[N[t.have++]] = 0;
          if (
            ((t.lencode = t.lendyn),
            (t.lenbits = 7),
            (D = { bits: t.lenbits }),
            (A = ur(bw, t.lens, 0, 19, t.lencode, 0, t.work, D)),
            (t.lenbits = D.bits),
            A)
          ) {
            ((e.msg = 'invalid code lengths set'), (t.mode = Ie));
            break;
          }
          ((t.have = 0), (t.mode = zd));
        case zd:
          for (; t.have < t.nlen + t.ndist;) {
            for (
              ;
              (m = t.lencode[l & ((1 << t.lenbits) - 1)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(g <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (y < 16) ((l >>>= g), (f -= g), (t.lens[t.have++] = y));
            else {
              if (y === 16) {
                for (C = g + 2; f < C;) {
                  if (s === 0) break e;
                  (s--, (l += i[o++] << f), (f += 8));
                }
                if (((l >>>= g), (f -= g), t.have === 0)) {
                  ((e.msg = 'invalid bit length repeat'), (t.mode = Ie));
                  break;
                }
                ((x = t.lens[t.have - 1]), (d = 3 + (l & 3)), (l >>>= 2), (f -= 2));
              } else if (y === 17) {
                for (C = g + 3; f < C;) {
                  if (s === 0) break e;
                  (s--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= g), (f -= g), (x = 0), (d = 3 + (l & 7)), (l >>>= 3), (f -= 3));
              } else {
                for (C = g + 7; f < C;) {
                  if (s === 0) break e;
                  (s--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= g), (f -= g), (x = 0), (d = 11 + (l & 127)), (l >>>= 7), (f -= 7));
              }
              if (t.have + d > t.nlen + t.ndist) {
                ((e.msg = 'invalid bit length repeat'), (t.mode = Ie));
                break;
              }
              for (; d--;) t.lens[t.have++] = x;
            }
          }
          if (t.mode === Ie) break;
          if (t.lens[256] === 0) {
            ((e.msg = 'invalid code -- missing end-of-block'), (t.mode = Ie));
            break;
          }
          if (
            ((t.lenbits = 9),
            (D = { bits: t.lenbits }),
            (A = ur(wh, t.lens, 0, t.nlen, t.lencode, 0, t.work, D)),
            (t.lenbits = D.bits),
            A)
          ) {
            ((e.msg = 'invalid literal/lengths set'), (t.mode = Ie));
            break;
          }
          if (
            ((t.distbits = 6),
            (t.distcode = t.distdyn),
            (D = { bits: t.distbits }),
            (A = ur(_h, t.lens, t.nlen, t.ndist, t.distcode, 0, t.work, D)),
            (t.distbits = D.bits),
            A)
          ) {
            ((e.msg = 'invalid distances set'), (t.mode = Ie));
            break;
          }
          if (((t.mode = Oo), n === Co)) break e;
        case Oo:
          t.mode = Lo;
        case Lo:
          if (s >= 6 && c >= 258) {
            ((e.next_out = a),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = s),
              (t.hold = l),
              (t.bits = f),
              uw(e, u),
              (a = e.next_out),
              (r = e.output),
              (c = e.avail_out),
              (o = e.next_in),
              (i = e.input),
              (s = e.avail_in),
              (l = t.hold),
              (f = t.bits),
              t.mode === Qt && (t.back = -1));
            break;
          }
          for (
            t.back = 0;
            (m = t.lencode[l & ((1 << t.lenbits) - 1)]),
              (g = m >>> 24),
              (w = (m >>> 16) & 255),
              (y = m & 65535),
              !(g <= f);
          ) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if (w && (w & 240) === 0) {
            for (
              b = g, I = w, M = y;
              (m = t.lencode[M + ((l & ((1 << (b + I)) - 1)) >> b)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(b + g <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= b), (f -= b), (t.back += b));
          }
          if (((l >>>= g), (f -= g), (t.back += g), (t.length = y), w === 0)) {
            t.mode = $d;
            break;
          }
          if (w & 32) {
            ((t.back = -1), (t.mode = Qt));
            break;
          }
          if (w & 64) {
            ((e.msg = 'invalid literal/length code'), (t.mode = Ie));
            break;
          }
          ((t.extra = w & 15), (t.mode = Nd));
        case Nd:
          if (t.extra) {
            for (C = t.extra; f < C;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.length += l & ((1 << t.extra) - 1)),
              (l >>>= t.extra),
              (f -= t.extra),
              (t.back += t.extra));
          }
          ((t.was = t.length), (t.mode = jd));
        case jd:
          for (
            ;
            (m = t.distcode[l & ((1 << t.distbits) - 1)]),
              (g = m >>> 24),
              (w = (m >>> 16) & 255),
              (y = m & 65535),
              !(g <= f);
          ) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if ((w & 240) === 0) {
            for (
              b = g, I = w, M = y;
              (m = t.distcode[M + ((l & ((1 << (b + I)) - 1)) >> b)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(b + g <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= b), (f -= b), (t.back += b));
          }
          if (((l >>>= g), (f -= g), (t.back += g), w & 64)) {
            ((e.msg = 'invalid distance code'), (t.mode = Ie));
            break;
          }
          ((t.offset = y), (t.extra = w & 15), (t.mode = Vd));
        case Vd:
          if (t.extra) {
            for (C = t.extra; f < C;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.offset += l & ((1 << t.extra) - 1)),
              (l >>>= t.extra),
              (f -= t.extra),
              (t.back += t.extra));
          }
          if (t.offset > t.dmax) {
            ((e.msg = 'invalid distance too far back'), (t.mode = Ie));
            break;
          }
          t.mode = Gd;
        case Gd:
          if (c === 0) break e;
          if (((d = u - c), t.offset > d)) {
            if (((d = t.offset - d), d > t.whave && t.sane)) {
              ((e.msg = 'invalid distance too far back'), (t.mode = Ie));
              break;
            }
            (d > t.wnext ? ((d -= t.wnext), (p = t.wsize - d)) : (p = t.wnext - d),
              d > t.length && (d = t.length),
              (_ = t.window));
          } else ((_ = r), (p = a - t.offset), (d = t.length));
          (d > c && (d = c), (c -= d), (t.length -= d));
          do r[a++] = _[p++];
          while (--d);
          t.length === 0 && (t.mode = Lo);
          break;
        case $d:
          if (c === 0) break e;
          ((r[a++] = t.length), c--, (t.mode = Lo));
          break;
        case Os:
          if (t.wrap) {
            for (; f < 32;) {
              if (s === 0) break e;
              (s--, (l |= i[o++] << f), (f += 8));
            }
            if (
              ((u -= c),
              (e.total_out += u),
              (t.total += u),
              t.wrap & 4 &&
                u &&
                (e.adler = t.check = t.flags ? Le(t.check, r, u, a - u) : mr(t.check, r, u, a - u)),
              (u = c),
              t.wrap & 4 && (t.flags ? l : Xd(l)) !== t.check)
            ) {
              ((e.msg = 'incorrect data check'), (t.mode = Ie));
              break;
            }
            ((l = 0), (f = 0));
          }
          t.mode = Hd;
        case Hd:
          if (t.wrap && t.flags) {
            for (; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (t.wrap & 4 && l !== (t.total & 4294967295)) {
              ((e.msg = 'incorrect length check'), (t.mode = Ie));
              break;
            }
            ((l = 0), (f = 0));
          }
          t.mode = Zd;
        case Zd:
          A = ww;
          break e;
        case Ie:
          A = vh;
          break e;
        case Sh:
          return xh;
        case kh:
        default:
          return bt;
      }
    return (
      (e.next_out = a),
      (e.avail_out = c),
      (e.next_in = o),
      (e.avail_in = s),
      (t.hold = l),
      (t.bits = f),
      (t.wsize || (u !== e.avail_out && t.mode < Ie && (t.mode < Os || n !== kd))) &&
        Fh(e, e.output, e.next_out, u - e.avail_out),
      (h -= e.avail_in),
      (u -= e.avail_out),
      (e.total_in += h),
      (e.total_out += u),
      (t.total += u),
      t.wrap & 4 &&
        u &&
        (e.adler = t.check =
          t.flags ? Le(t.check, r, u, e.next_out - u) : mr(t.check, r, u, e.next_out - u)),
      (e.data_type =
        t.bits +
        (t.last ? 64 : 0) +
        (t.mode === Qt ? 128 : 0) +
        (t.mode === Oo || t.mode === Cs ? 256 : 0)),
      ((h === 0 && u === 0) || n === kd) && A === $n && (A = vw),
      A
    );
  },
  Mw = e => {
    if (Zn(e)) return bt;
    let n = e.state;
    return (n.window && (n.window = null), (e.state = null), $n);
  },
  Cw = (e, n) => {
    if (Zn(e)) return bt;
    let t = e.state;
    return (t.wrap & 2) === 0 ? bt : ((t.head = n), (n.done = !1), $n);
  },
  Ow = (e, n) => {
    let t = n.length,
      i,
      r,
      o;
    return Zn(e) || ((i = e.state), i.wrap !== 0 && i.mode !== Ro)
      ? bt
      : i.mode === Ro && ((r = 1), (r = mr(r, n, t, 0)), r !== i.check)
        ? vh
        : ((o = Fh(e, n, t, t)), o ? ((i.mode = Sh), xh) : ((i.havedict = 1), $n));
  },
  Lw = Ih,
  Pw = Dh,
  Uw = Ah,
  Tw = Dw,
  Rw = Eh,
  Bw = Fw,
  zw = Mw,
  Nw = Cw,
  jw = Ow,
  Vw = 'pako inflate (from Nodeca project)',
  tn = {
    inflateReset: Lw,
    inflateReset2: Pw,
    inflateResetKeep: Uw,
    inflateInit: Tw,
    inflateInit2: Rw,
    inflate: Bw,
    inflateEnd: zw,
    inflateGetHeader: Nw,
    inflateSetDictionary: jw,
    inflateInfo: Vw,
  };
function Gw() {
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
var $w = Gw,
  Mh = Object.prototype.toString,
  {
    Z_NO_FLUSH: Hw,
    Z_FINISH: Zw,
    Z_OK: wr,
    Z_STREAM_END: Us,
    Z_NEED_DICT: Ts,
    Z_STREAM_ERROR: Xw,
    Z_DATA_ERROR: Wd,
    Z_MEM_ERROR: Kw,
  } = Hn;
function Sr(e) {
  this.options = zo.assign({ chunkSize: 1024 * 64, windowBits: 15, to: '' }, e || {});
  let n = this.options;
  (n.raw &&
    n.windowBits >= 0 &&
    n.windowBits < 16 &&
    ((n.windowBits = -n.windowBits), n.windowBits === 0 && (n.windowBits = -15)),
    n.windowBits >= 0 && n.windowBits < 16 && !(e && e.windowBits) && (n.windowBits += 32),
    n.windowBits > 15 && n.windowBits < 48 && (n.windowBits & 15) === 0 && (n.windowBits |= 15),
    (this.err = 0),
    (this.msg = ''),
    (this.ended = !1),
    (this.chunks = []),
    (this.strm = new bh()),
    (this.strm.avail_out = 0));
  let t = tn.inflateInit2(this.strm, n.windowBits);
  if (t !== wr) throw new Error(Vn[t]);
  if (
    ((this.header = new $w()),
    tn.inflateGetHeader(this.strm, this.header),
    n.dictionary &&
      (typeof n.dictionary == 'string'
        ? (n.dictionary = yr.string2buf(n.dictionary))
        : Mh.call(n.dictionary) === '[object ArrayBuffer]' &&
          (n.dictionary = new Uint8Array(n.dictionary)),
      n.raw && ((t = tn.inflateSetDictionary(this.strm, n.dictionary)), t !== wr)))
  )
    throw new Error(Vn[t]);
}
Sr.prototype.push = function (e, n) {
  let t = this.strm,
    i = this.options.chunkSize,
    r = this.options.dictionary,
    o,
    a,
    s;
  if (this.ended) return !1;
  for (
    n === ~~n ? (a = n) : (a = n === !0 ? Zw : Hw),
      Mh.call(e) === '[object ArrayBuffer]' ? (t.input = new Uint8Array(e)) : (t.input = e),
      t.next_in = 0,
      t.avail_in = t.input.length;
    ;
  ) {
    for (
      t.avail_out === 0 && ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
        o = tn.inflate(t, a),
        o === Ts &&
          r &&
          ((o = tn.inflateSetDictionary(t, r)),
          o === wr ? (o = tn.inflate(t, a)) : o === Wd && (o = Ts));
      t.avail_in > 0 && o === Us && t.state.wrap > 0 && e[t.next_in] !== 0;
    )
      (tn.inflateReset(t), (o = tn.inflate(t, a)));
    switch (o) {
      case Xw:
      case Wd:
      case Ts:
      case Kw:
        return (this.onEnd(o), (this.ended = !0), !1);
    }
    if (((s = t.avail_out), t.next_out && (t.avail_out === 0 || o === Us)))
      if (this.options.to === 'string') {
        let c = yr.utf8border(t.output, t.next_out),
          l = t.next_out - c,
          f = yr.buf2string(t.output, c);
        ((t.next_out = l),
          (t.avail_out = i - l),
          l && t.output.set(t.output.subarray(c, c + l), 0),
          this.onData(f));
      } else
        this.onData(t.output.length === t.next_out ? t.output : t.output.subarray(0, t.next_out));
    if (!(o === wr && s === 0)) {
      if (o === Us) return ((o = tn.inflateEnd(this.strm)), this.onEnd(o), (this.ended = !0), !0);
      if (t.avail_in === 0) break;
    }
  }
  return !0;
};
Sr.prototype.onData = function (e) {
  this.chunks.push(e);
};
Sr.prototype.onEnd = function (e) {
  (e === wr &&
    (this.options.to === 'string'
      ? (this.result = this.chunks.join(''))
      : (this.result = zo.flattenChunks(this.chunks))),
    (this.chunks = []),
    (this.err = e),
    (this.msg = this.strm.msg));
};
function Js(e, n) {
  let t = new Sr(n);
  if ((t.push(e), t.err)) throw t.msg || Vn[t.err];
  return t.result;
}
function Ww(e, n) {
  return ((n = n || {}), (n.raw = !0), Js(e, n));
}
var Yw = Sr,
  qw = Js,
  Jw = Ww,
  Qw = Js,
  e_ = Hn,
  t_ = { Inflate: Yw, inflate: qw, inflateRaw: Jw, ungzip: Qw, constants: e_ },
  { Deflate: n_, deflate: i_, deflateRaw: r_, gzip: o_ } = cw,
  { Inflate: a_, inflate: s_, inflateRaw: l_, ungzip: c_ } = t_,
  f_ = n_,
  u_ = i_,
  d_ = r_,
  h_ = o_,
  p_ = a_,
  g_ = s_,
  m_ = l_,
  b_ = c_,
  y_ = Hn,
  Ch = {
    Deflate: f_,
    deflate: u_,
    deflateRaw: d_,
    gzip: h_,
    Inflate: p_,
    inflate: g_,
    inflateRaw: m_,
    ungzip: b_,
    constants: y_,
  };
async function Oh(e) {
  let n = new DataView(e.buffer, e.byteOffset, e.byteLength),
    t = n.getUint32(16),
    i = n.getUint32(20);
  if (!t || !i || t * i > 15e7) throw new Error('Embedded PNG exceeds the preview limit');
  let r = new Blob([new Uint8Array(e)], { type: 'image/png' }),
    o = await createImageBitmap(r);
  try {
    let s = new OffscreenCanvas(o.width, o.height).getContext('2d');
    if (!s) throw new Error('Native PNG preview canvas unavailable');
    s.drawImage(o, 0, 0);
    let c = s.getImageData(0, 0, o.width, o.height);
    return { width: o.width, height: o.height, data: new Uint8Array(c.data.buffer) };
  } finally {
    o.close();
  }
}
async function Lh(e, n) {
  let t = [];
  for (let i of e) t.push(await n(i));
  return t;
}
var zh = [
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
  w_ = new Set(zh.map(e => e.id)),
  el = new Set(zh.filter(e => e.arithmetic).map(e => e.id)),
  __ = new Set([
    'normal',
    'multiply',
    'screen',
    'overlay',
    'darken',
    'lighten',
    'difference',
    'exclusion',
  ]);
function v_(e, n) {
  if (!n) return !0;
  let t = n.threshold ?? 0;
  switch (n.op) {
    case 'gt':
      return e > t;
    case 'ge':
      return e >= t;
    case 'lt':
      return e < t;
    case 'le':
      return e <= t;
    case 'eq':
      return e === t;
    case 'isfinite':
      return Number.isFinite(e);
    case 'isnan':
      return !Number.isFinite(e);
    default:
      return !0;
  }
}
function x_(e, n, t) {
  switch (t) {
    case 'add':
      return e + n;
    case 'subtract':
      return e - n;
    case 'difference':
    case 'raw-difference':
      return Math.abs(e - n);
    case 'raw-multiply':
      return e * n;
    case 'divide':
      return n === 0 ? NaN : e / n;
    case 'min':
      return Math.min(e, n);
    case 'max':
      return Math.max(e, n);
    case 'average':
      return (e + n) * 0.5;
    case 'normal':
    default:
      return n;
  }
}
function S_(e, n, t, i = 1) {
  let r = Number.isFinite(i) && i > 0 ? i : 1;
  switch (t) {
    case 'multiply':
      return (e * n) / r;
    case 'screen':
      return r - ((r - e) * (r - n)) / r;
    case 'overlay':
      return e <= r * 0.5 ? (2 * e * n) / r : r - (2 * (r - e) * (r - n)) / r;
    case 'darken':
      return Math.min(e, n);
    case 'lighten':
      return Math.max(e, n);
    case 'difference':
      return Math.abs(e - n);
    case 'exclusion':
      return e + n - (2 * e * n) / r;
    case 'normal':
    default:
      return n;
  }
}
function jt(e, n, t) {
  return t <= 0 ? e : t >= 1 ? n : Number.isFinite(e) && Number.isFinite(n) ? e + (n - e) * t : NaN;
}
function Xn(e, n, t, i, r) {
  return i <= 0 || t >= 1
    ? n
    : !Number.isFinite(e) || !Number.isFinite(n)
      ? NaN
      : (n * t + e * i * (1 - t)) / r;
}
function Nh(e, n, t, i, r, o, a) {
  if (r <= 0) return n;
  if (t === 'normal') return Xn(e, n, i, r, o);
  if (!Number.isFinite(e) || !Number.isFinite(n)) return NaN;
  let s = S_(e, n, t, a);
  return ((1 - i) * r * e + (1 - r) * i * n + r * i * s) / o;
}
function kr(e, n, t, i, r) {
  let o = n[t] > 0,
    a = r === 4 ? 3 : r;
  for (let s = 0; s < a; s++) e[i + s] = NaN;
  return ((n[t] = 1), r === 4 && (e[i + 3] = 1), o ? 0 : 1);
}
function k_(e) {
  return e.some(n => el.has(n.blendMode ?? 'normal'))
    ? e.some(n => n.channels >= 3)
      ? 3
      : 1
    : e.some(n => n.channels === 2 || n.channels === 4)
      ? 4
      : e.some(n => n.channels >= 3)
        ? 3
        : 1;
}
function A_(e, n, t, i, r, o = 1) {
  let a = (t * e.width + n) * e.channels,
    s = e.data;
  if (e.channels === 1) {
    let c = s[a] * o;
    for (let l = 0; l < i; l++) r[l] = l === 3 ? e.typeMax || 1 : c;
  } else if (e.channels === 2) {
    let c = s[a] * o;
    for (let l = 0; l < i; l++) r[l] = l === 3 ? s[a + 1] : c;
  } else
    for (let c = 0; c < i; c++) {
      let l = s[a + Math.min(c, e.channels - 1)];
      r[c] = c === 3 ? l : l * o;
    }
}
function I_(e, n, t, i, r, o, a, s, c, l, f, h, u, d) {
  let p = e.data,
    _ = e.channels,
    m = h >= 1,
    g = d / (e.typeMax || d);
  if (i === 4 && _ <= 2) {
    for (let w = a; w < c; w++) {
      let y = w * r + o,
        b = y * 4,
        I = ((w - f) * e.width + (o - l)) * _;
      for (let M = o; M < s; M++, y++, b += 4, I += _) {
        let x = _ === 2 ? Number(p[I + 1]) / (e.typeMax || d) : 1;
        if (!Number.isFinite(x)) {
          u += kr(n, t, y, b, 4);
          continue;
        }
        let A = Math.max(0, Math.min(1, x * h));
        if (A <= 0) continue;
        let E = Number(p[I]) * g,
          D = t[y],
          C = A + D * (1 - A);
        (D <= 0
          ? ((n[b] = n[b + 1] = n[b + 2] = E), u++)
          : ((n[b] = Xn(n[b], E, A, D, C)),
            (n[b + 1] = Xn(n[b + 1], E, A, D, C)),
            (n[b + 2] = Xn(n[b + 2], E, A, D, C))),
          (t[y] = C),
          (n[b + 3] = C));
      }
    }
    return u;
  }
  if (i === 4 && _ >= 3) {
    for (let w = a; w < c; w++) {
      let y = w * r + o,
        b = y * 4,
        I = ((w - f) * e.width + (o - l)) * _;
      for (let M = o; M < s; M++, y++, b += 4, I += _) {
        let x = _ === 4 ? Number(p[I + 3]) / (e.typeMax || 255) : 1;
        if (!Number.isFinite(x)) {
          u += kr(n, t, y, b, 4);
          continue;
        }
        let A = Math.max(0, Math.min(1, x * h));
        if (A <= 0) continue;
        let E = t[y],
          D = A + E * (1 - A),
          C = p[I] * g,
          N = p[I + 1] * g,
          z = p[I + 2] * g;
        (E <= 0
          ? ((n[b] = C), (n[b + 1] = N), (n[b + 2] = z), u++)
          : ((n[b] = Xn(n[b], C, A, E, D)),
            (n[b + 1] = Xn(n[b + 1], N, A, E, D)),
            (n[b + 2] = Xn(n[b + 2], z, A, E, D))),
          (t[y] = D),
          (n[b + 3] = D));
      }
    }
    return u;
  }
  if (i === 1 && _ === 1) {
    for (let w = a; w < c; w++) {
      let y = w * r + o,
        b = (w - f) * e.width + (o - l);
      for (let I = o; I < s; I++, y++, b++) {
        let M = p[b] * g;
        t[y] ? (n[y] = jt(n[y], M, h)) : ((n[y] = M), (t[y] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && _ === 1) {
    for (let w = a; w < c; w++) {
      let y = w * r + o,
        b = y * 3,
        I = (w - f) * e.width + (o - l);
      for (let M = o; M < s; M++, y++, b += 3, I++) {
        let x = p[I] * g;
        t[y]
          ? m
            ? ((n[b] = x), (n[b + 1] = x), (n[b + 2] = x))
            : ((n[b] = jt(n[b], x, h)),
              (n[b + 1] = jt(n[b + 1], x, h)),
              (n[b + 2] = jt(n[b + 2], x, h)))
          : ((n[b] = x), (n[b + 1] = x), (n[b + 2] = x), (t[y] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && _ === 4) {
    for (let w = a; w < c; w++) {
      let y = w * r + o,
        b = y * 3,
        I = ((w - f) * e.width + (o - l)) * 4;
      for (let M = o; M < s; M++, y++, b += 3, I += 4) {
        let x = Number(p[I + 3]) / (e.typeMax || 255);
        if (!Number.isFinite(x)) {
          u += kr(n, t, y, b, 3);
          continue;
        }
        let A = Math.max(0, Math.min(1, x * h));
        if (A <= 0) continue;
        let E = p[I] * g,
          D = p[I + 1] * g,
          C = p[I + 2] * g;
        t[y]
          ? ((n[b] = jt(n[b], E, A)),
            (n[b + 1] = jt(n[b + 1], D, A)),
            (n[b + 2] = jt(n[b + 2], C, A)))
          : ((n[b] = E), (n[b + 1] = D), (n[b + 2] = C), (t[y] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && _ >= 3)
    for (let w = a; w < c; w++) {
      let y = w * r + o,
        b = y * 3,
        I = ((w - f) * e.width + (o - l)) * _;
      for (let M = o; M < s; M++, y++, b += 3, I += _) {
        let x = p[I] * g,
          A = p[I + 1] * g,
          E = p[I + 2] * g;
        t[y]
          ? m
            ? ((n[b] = x), (n[b + 1] = A), (n[b + 2] = E))
            : ((n[b] = jt(n[b], x, h)),
              (n[b + 1] = jt(n[b + 1], A, h)),
              (n[b + 2] = jt(n[b + 2], E, h)))
          : ((n[b] = x), (n[b + 1] = A), (n[b + 2] = E), (t[y] = 1), u++);
      }
    }
  return u;
}
function D_(e, n, t, i, r, o, a) {
  let s = e.data,
    c = e.typeMax || a,
    l = a / c;
  for (let f = 0, h = 0; f < t.length; f++, h += 4) {
    let u = Math.max(0, Math.min(1, (Number(s[h + 3]) / c) * r));
    if (!Number.isFinite(u)) {
      o += kr(n, t, f, h, 4);
      continue;
    }
    if (u <= 0) continue;
    let d = t[f],
      p = u + d * (1 - u);
    if (d <= 0) ((n[h] = s[h] * l), (n[h + 1] = s[h + 1] * l), (n[h + 2] = s[h + 2] * l), o++);
    else
      for (let _ = 0; _ < 3; _++) {
        let m = Number(s[h + _]) * l,
          g = n[h + _];
        n[h + _] = Nh(g, m, i, u, d, p, a);
      }
    ((t[f] = p), (n[h + 3] = p));
  }
  return o;
}
function tl(e, n, t) {
  let i = e.rasterMask;
  if (!i) return 1;
  let r = n - Math.round(i.offsetX ?? e.offsetX ?? 0),
    o = t - Math.round(i.offsetY ?? e.offsetY ?? 0);
  if (r < 0 || o < 0 || r >= i.width || o >= i.height) return i.invert ? 1 : 0;
  let a = Math.max(1, i.channels ?? 1),
    s = Number(i.data[(o * i.width + r) * a]),
    c = Number.isFinite(s) ? s / (i.typeMax || 255) : 0;
  return ((c = Math.max(0, Math.min(1, c))), i.invert ? 1 - c : c);
}
function jh(e, n, t) {
  let i = n - Math.round(e.offsetX ?? 0),
    r = t - Math.round(e.offsetY ?? 0);
  if (i < 0 || r < 0 || i >= e.width || r >= e.height || !e.data) return 0;
  let o = (r * e.width + i) * e.channels,
    a = tl(e, n, t) * Math.max(0, Math.min(1, e.opacity ?? 1));
  if (a <= 0) return 0;
  let s =
    e.channels === 2 || e.channels === 4
      ? Number(e.data[o + e.channels - 1]) / (e.typeMax || 255)
      : 1;
  return Number.isFinite(s) ? Math.max(0, Math.min(1, s * a)) : NaN;
}
function E_(e, n, t) {
  let i = new Float32Array(n * t),
    r = Math.max(0, Math.round(e.offsetX ?? 0)),
    o = Math.max(0, Math.round(e.offsetY ?? 0)),
    a = Math.min(n, Math.round(e.offsetX ?? 0) + e.width),
    s = Math.min(t, Math.round(e.offsetY ?? 0) + e.height);
  for (let c = o; c < s; c++) for (let l = r; l < a; l++) i[c * n + l] = jh(e, l, c);
  return i;
}
var Ph = new WeakMap(),
  jo = { groupHits: 0, groupMisses: 0, clippingHits: 0, clippingMisses: 0 };
function Vh(e, n, t, i, r = new Set()) {
  let o = e.filter(s => (s.parentId || void 0) === i),
    a = [];
  for (let s of o) {
    if (s.kind !== 'group') {
      (s.data || (s.kind === 'adjustment' && s.adjustment)) && a.push(s);
      continue;
    }
    let c = s.id || '';
    if (!c || r.has(c)) continue;
    let l = new Set(r);
    l.add(c);
    let f = Vh(e, n, t, c, l),
      h = f.map(p => $h(p)),
      u = Ph.get(s),
      d;
    (u && u.width === n && u.height === t && Hh(u.snapshots, h)
      ? (jo.groupHits++, (d = u.surface))
      : (jo.groupMisses++,
        (d = Zh(f, n, t)),
        Ph.set(s, { snapshots: h, width: n, height: t, surface: d })),
      a.push({
        ...s,
        kind: 'raster',
        parentId: void 0,
        data: d.data,
        width: n,
        height: t,
        channels: d.channels,
        isFloat: d.isFloat,
        typeMax: d.typeMax,
        offsetX: s.offsetX ?? 0,
        offsetY: s.offsetY ?? 0,
      }));
  }
  return a;
}
function F_(e, n) {
  let t = e
    .filter(i => Number.isFinite(i.input) && Number.isFinite(i.output))
    .sort((i, r) => i.input - r.input)
    .filter((i, r, o) => r === 0 || i.input !== o[r - 1].input);
  if (!t.length) return n;
  if (n <= t[0].input) return t[0].output;
  for (let i = 1; i < t.length; i++)
    if (n <= t[i].input) {
      let r = t[i - 1],
        o = t[i],
        a = o.input - r.input;
      if (!a) return o.output;
      let s = t[Math.max(0, i - 2)],
        c = t[Math.min(t.length - 1, i + 1)],
        l = (g, w) => (w.output - g.output) / Math.max(1e-6, w.input - g.input),
        f = l(r, o),
        h = i === 1 ? f : (l(s, r) + f) / 2,
        u = i === t.length - 1 ? f : (f + l(o, c)) / 2;
      ((!f || h * f < 0) && (h = 0), (!f || u * f < 0) && (u = 0));
      let d = (n - r.input) / a,
        p = d * d,
        _ = p * d,
        m =
          (2 * _ - 3 * p + 1) * r.output +
          (_ - 2 * p + d) * a * h +
          (-2 * _ + 3 * p) * o.output +
          (_ - p) * a * u;
      return Math.max(Math.min(r.output, o.output), Math.min(Math.max(r.output, o.output), m));
    }
  return t[t.length - 1].output;
}
function Uh(e, n, t) {
  if (!n) return e;
  if (Array.isArray(n)) return (F_(n, (e * 255) / t) * t) / 255;
  let i = (e * 255) / t,
    r = n.shadowInput ?? 0,
    o = n.highlightInput ?? 255,
    a = Math.max(0.01, n.midtoneInput ?? 1),
    s = Math.max(0, Math.min(1, (i - r) / Math.max(1e-6, o - r))),
    c = n.shadowOutput ?? 0,
    l = n.highlightOutput ?? 255;
  return ((c + Math.pow(s, 1 / a) * (l - c)) * t) / 255;
}
function Qs(e, n, t) {
  let i = Math.max(e, n, t),
    r = Math.min(e, n, t),
    o = i - r,
    a = 0,
    s = (i + r) / 2;
  o && (a = 60 * (i === e ? ((n - t) / o) % 6 : i === n ? (t - e) / o + 2 : (e - n) / o + 4));
  let c = o ? o / (1 - Math.abs(2 * s - 1)) : 0;
  return [(a + 360) % 360, c, s];
}
function M_(e, n, t) {
  let i = (1 - Math.abs(2 * t - 1)) * n,
    r = i * (1 - Math.abs(((e / 60) % 2) - 1)),
    o = t - i / 2,
    [a, s, c] =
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
  return [a + o, s + o, c + o];
}
function Gh(e, n) {
  let t = Math.abs(((e - n + 540) % 360) - 180);
  return t <= 30 ? 1 : t >= 60 ? 0 : (60 - t) / 30;
}
var Th = new WeakMap();
function C_(e, n) {
  if (e.type === 'hue/saturation') return O_(e);
  let t = Th.get(e);
  t || ((t = new Map()), Th.set(e, t));
  let i = t.get(n);
  if (i) return i;
  let r;
  return (
    e.type === 'levels' || e.type === 'curves'
      ? (r = {
          kind: 'lut',
          tables: ['red', 'green', 'blue'].map(s => {
            let c = new Float32Array(256);
            for (let l = 0; l < 256; l++) {
              let f = (l * n) / 255;
              c[l] = Uh(Uh(f, e.rgb, n), e[s], n);
            }
            return c;
          }),
        })
      : (r = { kind: 'direct', value: e }),
    t.set(n, r),
    r
  );
}
function Rh(e, n) {
  if (!e) return null;
  let t = ['a', 'b', 'c', 'd'].every(s => Number.isFinite(e[s])),
    i = 0,
    r = 0,
    o = 0,
    a = 0;
  if (t) {
    for (i = e.a, r = e.b, o = e.c, a = e.d; r < i;) r += 360;
    for (; o < r;) o += 360;
    for (; a < o;) a += 360;
  }
  return {
    hue: e.hue || 0,
    saturationStep: (e.saturation || 0) / 100,
    lightnessStep: (e.lightness || 0) / 100,
    center: n,
    configured: t,
    a: i,
    b: r,
    c: o,
    d: a,
  };
}
function O_(e) {
  let n =
      e.colorize && e.colorizeEnabled !== !1
        ? {
            hue: (e.colorize.hue + 360) % 360,
            saturation: Math.max(0, Math.min(1, e.colorize.saturation / 100)),
            delta: Math.max(-1, Math.min(1, e.colorize.lightness / 100)),
          }
        : null,
    t = [
      ['reds', 0],
      ['yellows', 60],
      ['greens', 120],
      ['cyans', 180],
      ['blues', 240],
      ['magentas', 300],
    ],
    i = [];
  for (let [r, o] of t) {
    let a = Rh(e[r], o);
    a && i.push(a);
  }
  return { kind: 'hue', colorize: n, master: Rh(e.master, 0), bands: i };
}
function L_(e, n) {
  if (!n.configured) return Gh(e, n.center);
  let t = n.a,
    i = n.b,
    r = n.c,
    o = n.d,
    a = 0;
  for (let s = e - 360; s <= e + 720; s += 360)
    s < t ||
      s > o ||
      (a = Math.max(
        a,
        s < i ? (s - t) / Math.max(1e-6, i - t) : s <= r ? 1 : (o - s) / Math.max(1e-6, o - r)
      ));
  return Math.max(0, Math.min(1, a));
}
function P_(e, n, t) {
  let i = Math.max(0, Math.min(255, (n * 255) / t)),
    r = Math.floor(i),
    o = Math.min(255, r + 1),
    a = i - r;
  return e[r] + (e[o] - e[r]) * a;
}
function Vt(e) {
  return Math.max(0, Math.min(1, e));
}
function U_(e, n, t = !1) {
  let i = [
      { position: 0, color: { r: 0, g: 0, b: 0 } },
      { position: 1, color: { r: 255, g: 255, b: 255 } },
    ],
    r = (e?.length ? e : i)
      .map(s => ({ ...s, position: Vt(s.position) }))
      .sort((s, c) => s.position - c.position),
    o = t ? 1 - n : n;
  if (o <= r[0].position) {
    let s = r[0].color;
    return [s.r / 255, s.g / 255, s.b / 255];
  }
  for (let s = 1; s < r.length; s++)
    if (o <= r[s].position) {
      let c = r[s - 1],
        l = r[s],
        f = (o - c.position) / Math.max(1e-6, l.position - c.position);
      return [
        c.color.r + (l.color.r - c.color.r) * f,
        c.color.g + (l.color.g - c.color.g) * f,
        c.color.b + (l.color.b - c.color.b) * f,
      ].map(h => h / 255);
    }
  let a = r[r.length - 1].color;
  return [a.r / 255, a.g / 255, a.b / 255];
}
function T_(e, n, t, i) {
  let r = n,
    o = t,
    a = i,
    s = () => 0.2126 * r + 0.7152 * o + 0.0722 * a;
  if (e.type === 'brightness/contrast') {
    let c = (e.brightness || 0) / 100,
      l = Math.max(-0.99, Math.min(0.99, (e.contrast || 0) / 100)),
      f = (1 + l) / (1 - l);
    ((r = (r - 0.5) * f + 0.5 + c), (o = (o - 0.5) * f + 0.5 + c), (a = (a - 0.5) * f + 0.5 + c));
  } else if (e.type === 'exposure') {
    let c = Math.pow(2, e.exposure || 0),
      l = e.offset || 0,
      f = Math.max(0.01, e.gamma ?? 1);
    ((r = Math.pow(Math.max(0, r * c + l), 1 / f)),
      (o = Math.pow(Math.max(0, o * c + l), 1 / f)),
      (a = Math.pow(Math.max(0, a * c + l), 1 / f)));
  } else if (e.type === 'invert') ((r = 1 - r), (o = 1 - o), (a = 1 - a));
  else if (e.type === 'channel mixer') {
    let c = (l, f) => {
      let h = l || f;
      return (
        (r * (h.red ?? 0)) / 100 +
        (o * (h.green ?? 0)) / 100 +
        (a * (h.blue ?? 0)) / 100 +
        (h.constant ?? 0) / 100
      );
    };
    e.monochrome
      ? (r = o = a = c(e.gray, { red: 40, green: 40, blue: 20 }))
      : ([r, o, a] = [
          c(e.red, { red: 100 }),
          c(e.green, { green: 100 }),
          c(e.blue, { blue: 100 }),
        ]);
  } else if (e.type === 'color balance') {
    let c = Qs(r, o, a)[2],
      l = s(),
      f = [
        { value: e.shadows, weight: Vt((0.5 - l) * 2) },
        { value: e.midtones, weight: 1 - Math.abs(l - 0.5) * 2 },
        { value: e.highlights, weight: Vt((l - 0.5) * 2) },
      ];
    for (let { value: h, weight: u } of f)
      h &&
        u > 0 &&
        ((r += ((h.cyanRed || 0) / 100) * u),
        (o += ((h.magentaGreen || 0) / 100) * u),
        (a += ((h.yellowBlue || 0) / 100) * u));
    if (e.preserveLuminosity) {
      let [h, u] = Qs(Vt(r), Vt(o), Vt(a));
      [r, o, a] = M_(h, u, c);
    }
  } else if (e.type === 'black & white') {
    let [c, l] = Qs(r, o, a),
      f = [0, 60, 120, 180, 240, 300],
      h = [
        e.reds ?? 40,
        e.yellows ?? 60,
        e.greens ?? 40,
        e.cyans ?? 60,
        e.blues ?? 20,
        e.magentas ?? 80,
      ],
      u = 0,
      d = 0;
    for (let _ = 0; _ < f.length; _++) {
      let m = Gh(c, f[_]);
      ((u += h[_] * m), (d += m));
    }
    r = o = a = s() + (((d ? u / d : 50) - 50) / 100) * l * 0.5;
  } else if (e.type === 'threshold') r = o = a = s() * 255 >= (e.level ?? 128) ? 1 : 0;
  else if (e.type === 'posterize') {
    let c = Math.max(2, Math.min(255, Math.round(e.levels ?? 4))),
      l = f => Math.round(f * (c - 1)) / (c - 1);
    ((r = l(r)), (o = l(o)), (a = l(a)));
  } else e.type === 'gradient map' && ([r, o, a] = U_(e.stops, Vt(s()), e.reverse));
  return [Vt(r), Vt(o), Vt(a)];
}
function R_(e, n, t, i, r, o) {
  let a = t === 4 ? 3 : t;
  if (i.kind === 'lut') {
    for (let s = 0; s < a; s++) {
      let c = e[n + s],
        l = P_(i.tables[Math.min(s, 2)], c, r);
      e[n + s] = c + (l - c) * o;
    }
    return;
  }
  if (i.kind === 'direct') {
    if (a >= 3) {
      let s = e[n],
        c = e[n + 1],
        l = e[n + 2],
        f = T_(i.value, s / r, c / r, l / r);
      ((e[n] = s + (f[0] * r - s) * o),
        (e[n + 1] = c + (f[1] * r - c) * o),
        (e[n + 2] = l + (f[2] * r - l) * o));
    }
    return;
  }
  if (a >= 3) {
    let s = e[n],
      c = e[n + 1],
      l = e[n + 2],
      f = s / r,
      h = c / r,
      u = l / r,
      d = Math.max(f, h, u),
      p = Math.min(f, h, u),
      _ = d - p,
      m = 0,
      g = (d + p) / 2;
    _ && (m = 60 * (d === f ? ((h - u) / _) % 6 : d === h ? (u - f) / _ + 2 : (f - h) / _ + 4));
    let w = _ ? _ / (1 - Math.abs(2 * g - 1)) : 0;
    if (((m = (m + 360) % 360), i.colorize)) {
      ((m = i.colorize.hue), (w = i.colorize.saturation));
      let N = i.colorize.delta;
      g = N < 0 ? g * (1 + N) : g + (1 - g) * N;
    } else {
      let N = m,
        z = i.master;
      z &&
        ((m = (m + z.hue * 1 + 360) % 360),
        (w = Math.max(0, Math.min(1, w + z.saturationStep * 1))),
        (g = Math.max(0, Math.min(1, g + z.lightnessStep * 1))));
      let H = i.bands;
      for (let T = 0; T < H.length; T++) {
        let $ = H[T],
          Z = L_(N, $);
        Z <= 0 ||
          ((m = (m + $.hue * Z + 360) % 360),
          (w = Math.max(0, Math.min(1, w + $.saturationStep * Z))),
          (g = Math.max(0, Math.min(1, g + $.lightnessStep * Z))));
      }
    }
    let y = (1 - Math.abs(2 * g - 1)) * w,
      b = y * (1 - Math.abs(((m / 60) % 2) - 1)),
      I = g - y / 2,
      M,
      x,
      A;
    m < 60
      ? ((M = y), (x = b), (A = 0))
      : m < 120
        ? ((M = b), (x = y), (A = 0))
        : m < 180
          ? ((M = 0), (x = y), (A = b))
          : m < 240
            ? ((M = 0), (x = b), (A = y))
            : m < 300
              ? ((M = b), (x = 0), (A = y))
              : ((M = y), (x = 0), (A = b));
    let E = (M + I) * r,
      D = (x + I) * r,
      C = (A + I) * r;
    ((e[n] = s + (E - s) * o), (e[n + 1] = c + (D - c) * o), (e[n + 2] = l + (C - l) * o));
  }
}
var Bh = new WeakMap();
function $h(e, n = !1) {
  return {
    id: e.id,
    data: e.data,
    adjustment: e.adjustment,
    visible: n ? !0 : e.visible,
    opacity: n ? 1 : e.opacity,
    blendMode: n ? 'normal' : e.blendMode,
    offsetX: e.offsetX,
    offsetY: e.offsetY,
    clipped: n ? !1 : e.clipped,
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
function Hh(e, n) {
  if (e.length !== n.length) return !1;
  for (let t = 0; t < e.length; t++) {
    let i = e[t],
      r = n[t];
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
function B_(e, n, t) {
  let i = [];
  for (let r = 0; r < e.length;) {
    let o = e[r];
    if (o.clipped || !o.data) {
      (i.push(o), r++);
      continue;
    }
    let a = r + 1;
    for (; a < e.length && e[a].clipped;) a++;
    if (a === r + 1) {
      (i.push(o), r++);
      continue;
    }
    let s = e.slice(r, a),
      c = s.map((h, u) => $h(h, u === 0)),
      l = Bh.get(o),
      f;
    if (l && l.width === n && l.height === t && Hh(l.snapshots, c))
      (jo.clippingHits++, (f = l.surface));
    else {
      jo.clippingMisses++;
      let h = { ...o, visible: !0, opacity: 1, blendMode: 'normal', clipped: !1 };
      ((f = Xh([h, ...s.slice(1)], n, t)),
        Bh.set(o, { snapshots: c, width: n, height: t, surface: f }));
    }
    (i.push({
      ...o,
      data: f.data,
      width: n,
      height: t,
      channels: f.channels,
      isFloat: f.isFloat,
      typeMax: f.typeMax,
      offsetX: 0,
      offsetY: 0,
      rasterMask: void 0,
      clipped: !1,
    }),
      (r = a));
  }
  return i;
}
function Zh(e, n, t) {
  return Xh(B_(e, n, t), n, t);
}
function Xh(e, n, t) {
  let i = e.filter(
      g =>
        g &&
        g.visible !== !1 &&
        (g.opacity ?? 1) > 0 &&
        (g.data || (g.kind === 'adjustment' && g.adjustment))
    ),
    r = i.length ? k_(i) : 1,
    o = i.find(g => g.data)?.typeMax ?? 1,
    a = n * t,
    s = new Float32Array(a * r);
  r !== 4 && s.fill(NaN);
  let c = new Float32Array(a),
    l = new Float32Array(r),
    f = 0,
    h = null;
  for (let g = 0; g < i.length; g++) {
    let w = i[g],
      y = Math.round(w.offsetX ?? 0),
      b = Math.round(w.offsetY ?? 0),
      I = Math.max(0, Math.min(1, w.opacity ?? 1)),
      M = w_.has(w.blendMode ?? 'normal') ? (w.blendMode ?? 'normal') : 'normal',
      x = el.has(M),
      A = __.has(M),
      E = M === 'mask',
      D = Math.max(0, y),
      C = Math.max(0, b),
      N = Math.min(n, y + w.width),
      z = Math.min(t, b + w.height),
      H = w.clipped ? h : null;
    if (!(w.clipped && !H)) {
      if (w.kind === 'adjustment' && w.adjustment) {
        let T = o,
          $ = C_(w.adjustment, T);
        for (let Z = 0; Z < t; Z++)
          for (let se = 0; se < n; se++) {
            let q = Z * n + se;
            if (!c[q]) continue;
            let R = H ? (H[q] > 0 ? 1 : 0) : 1,
              P = I * tl(w, se, Z) * R;
            P > 0 && R_(s, q * r, r, $, T, P);
          }
        continue;
      }
      if (M === 'normal' && !w.rasterMask && !w.clipped)
        f = I_(w, s, c, r, n, D, C, N, z, y, b, I, f, o);
      else if (
        A &&
        r === 4 &&
        w.channels === 4 &&
        !w.rasterMask &&
        !w.clipped &&
        y === 0 &&
        b === 0 &&
        w.width === n &&
        w.height === t
      )
        f = D_(w, s, c, M, I, f, o);
      else
        for (let T = C; T < z; T++) {
          let $ = T - b;
          for (let Z = D; Z < N; Z++) {
            let se = Z - y,
              q = T * n + Z,
              R = q * r,
              P = !x && !E ? o / (w.typeMax || o) : 1;
            if ((A_(w, se, $, r, l, P), E)) {
              let Ee = w.channels >= 3 ? 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] : l[0];
              if (c[q] && !v_(Ee, w.maskCondition)) {
                for (let De = 0; De < r; De++) s[R + De] = r === 4 ? 0 : NaN;
                ((c[q] = 0), f--);
              }
              continue;
            }
            let B = tl(w, Z, T),
              j = H ? H[q] : 1;
            if (x) {
              let Ee = I * B * j;
              if (Ee <= 0) continue;
              if (!c[q]) {
                for (let De = 0; De < r; De++) s[R + De] = l[De];
                ((c[q] = 1), f++);
                continue;
              }
              for (let De = 0; De < r; De++) {
                let Xe = s[R + De],
                  st = x_(Xe, l[De], M);
                s[R + De] =
                  Ee >= 1
                    ? st
                    : Number.isFinite(st) && Number.isFinite(Xe)
                      ? Xe + (st - Xe) * Ee
                      : NaN;
              }
              continue;
            }
            if (!A) continue;
            let K = jh(w, Z, T);
            if (K <= 0 || j <= 0) continue;
            if (!Number.isFinite(K) || !Number.isFinite(j)) {
              f += kr(s, c, q, R, r);
              continue;
            }
            let te = K * j;
            if (te <= 0) continue;
            let X = c[q],
              oe = te + X * (1 - te),
              Se = r === 4 ? 3 : r;
            for (let Ee = 0; Ee < Se; Ee++) {
              let De = l[Ee],
                Xe = s[R + Ee];
              s[R + Ee] = Nh(Xe, De, M, te, X, oe, o);
            }
            (X || f++, (c[q] = oe), r === 4 && (s[R + 3] = oe));
          }
        }
      w.clipped || (h = i[g + 1]?.clipped ? E_(w, n, t) : null);
    }
  }
  let u = i.some(g => g.isFloat) || i.some(g => el.has(g.blendMode ?? 'normal')),
    d = o;
  if (r === 4) for (let g = 0; g < a; g++) s[g * 4 + 3] *= d;
  let p = 1 / 0,
    _ = -1 / 0,
    m = r === 4 ? 3 : r;
  for (let g = 0; g < a; g++)
    if (c[g])
      for (let w = 0; w < m; w++) {
        let y = s[g * r + w];
        Number.isFinite(y) && ((p = Math.min(p, y)), (_ = Math.max(_, y)));
      }
  return (
    p === 1 / 0 && ((p = 0), (_ = 0)),
    {
      data: s,
      width: n,
      height: t,
      channels: r,
      isFloat: u,
      typeMax: d,
      stats: { min: p, max: _ },
      coveredCount: f,
    }
  );
}
function Kh(e, n, t) {
  return Zh(Vh(e, n, t), n, t);
}
var z_ = 15e7,
  r0 = 600 * 1024 * 1024,
  Wh = 512 * 1024 * 1024,
  Yh = 768 * 1024 * 1024,
  nl = [137, 80, 78, 71, 13, 10, 26, 10],
  qh = !1;
function N_() {
  qh ||
    ((0, Dr.initializeCanvas)(
      (e, n) => ({ width: e, height: n }),
      (e, n) => ({ width: e, height: n, data: new Uint8ClampedArray(e * n * 4) })
    ),
    (qh = !0));
}
function Er(e, n, t = 4) {
  if (!Number.isSafeInteger(e) || !Number.isSafeInteger(n) || e <= 0 || n <= 0)
    throw new Error(`Invalid preview dimensions: ${e}x${n}`);
  let i = e * n;
  if (!Number.isSafeInteger(i) || i > z_ || i * t > r0)
    throw new Error(`Preview dimensions exceed the safety limit: ${e}x${n}`);
}
var rl = Oh;
function kn(e, n) {
  let t = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return e.match(new RegExp(`\\b${t}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
}
function Ii(e) {
  return e ? new TextDecoder('utf-8', { fatal: !1 }).decode(e) : '';
}
function j_(e, n) {
  let t = 0;
  for (; n.exec(e);) t++;
  return t;
}
function o0(e) {
  return e.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, n => {
    let t = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
    if (t[n]) return t[n];
    let i = /^&#x([0-9a-f]+);$/i.exec(n),
      r = /^&#(\d+);$/.exec(n),
      o = i ? parseInt(i[1], 16) : r ? parseInt(r[1], 10) : NaN;
    return Number.isFinite(o) && o >= 0 && o <= 1114111 ? String.fromCodePoint(o) : n;
  });
}
function ol(e) {
  let n = {},
    t = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    i;
  for (; (i = t.exec(e));) n[i[1]] = o0(i[2] ?? i[3] ?? '');
  return n;
}
function V_(e) {
  let n = [],
    t = [],
    i = /<\s*(\/?)\s*(stack|layer)\b([^>]*?)(\/?)\s*>/gi,
    r,
    o = 0;
  for (; (r = i.exec(e));) {
    let a = r[1] === '/',
      s = r[2].toLowerCase();
    if (a) {
      s === 'stack' && t.length && t.pop();
      continue;
    }
    let c = { tag: s, attrs: ol(r[3]), children: [] };
    if (++o > 1e5) throw new Error('OpenRaster layer tree exceeds the node safety limit');
    let l = t[t.length - 1];
    if (((l ? l.children : n).push(c), s === 'stack' && r[4] !== '/')) {
      if (t.length >= 4096) throw new Error('OpenRaster group nesting exceeds the safety limit');
      t.push(c);
    }
  }
  return n.length === 1 && n[0].tag === 'stack' && !n[0].attrs.name ? n[0].children : n;
}
function Di(e, n) {
  let t = Number(e);
  return Number.isFinite(t) ? t : n;
}
function G_(e) {
  return e !== 'hidden';
}
function a0(e) {
  if (!e || e === 'svg:src-over' || e === 'normal') return 'normal';
  let n = e.replace(/^svg:/, '').replace(/^krita:/, '');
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
    }[n] || e
  );
}
function s0(e) {
  return a0(e);
}
function $_(e, n, t) {
  switch (t) {
    case 'multiply':
      return (e * n) / 255;
    case 'screen':
      return 255 - ((255 - e) * (255 - n)) / 255;
    case 'overlay':
      return e <= 127.5 ? (2 * e * n) / 255 : 255 - (2 * (255 - e) * (255 - n)) / 255;
    case 'darken':
      return Math.min(e, n);
    case 'lighten':
      return Math.max(e, n);
    case 'difference':
      return Math.abs(e - n);
    case 'exclusion':
      return e + n - (2 * e * n) / 255;
    default:
      return n;
  }
}
var H_ = new Set(['multiply', 'screen', 'overlay', 'darken', 'lighten', 'difference', 'exclusion']);
function Z_(e, n, t, i = 'normal') {
  let r = Math.min(e.length, n.length) / 4,
    o = !H_.has(i);
  for (let a = 0; a < r; a++) {
    let s = a * 4,
      c = (n[s + 3] / 255) * t;
    if (c <= 0) continue;
    let l = e[s + 3] / 255,
      f = c + l * (1 - c);
    if (o && (l === 0 || c === 1)) {
      ((e[s] = n[s]),
        (e[s + 1] = n[s + 1]),
        (e[s + 2] = n[s + 2]),
        (e[s + 3] = Math.round(f * 255)));
      continue;
    }
    for (let h = 0; h < 3; h++) {
      let u = n[s + h],
        d = e[s + h],
        p = o ? u : $_(d, u, i);
      e[s + h] = f > 0 ? Math.round(((1 - c) * l * d + (1 - l) * c * u + l * c * p) / f) : 0;
    }
    e[s + 3] = Math.round(f * 255);
  }
}
function X_(e, n, t, i) {
  let r = new Uint8Array(e.length),
    o = Math.max(0, -i.x),
    a = Math.min(i.width, n - i.x);
  if (a <= o) return r;
  for (let s = 0; s < i.height; s++) {
    let c = i.y + s;
    if (c < 0 || c >= t) continue;
    let l = (s * i.width + o) * 4;
    r.set(i.data.subarray(l, l + (a - o) * 4), (c * n + i.x + o) * 4);
  }
  return r;
}
function K_(e, n) {
  let t = 0,
    i = 0,
    r = 0,
    o = Math.min(e.length, n.length) / 4;
  for (let a = 0; a < o; a++) {
    let s = !1;
    for (let c = 0; c < 4; c++) {
      let l = Math.abs(e[a * 4 + c] - n[a * 4 + c]);
      ((t += l), (i = Math.max(i, l)), s || (s = l > 1));
    }
    s && r++;
  }
  return {
    available: !0,
    meanAbsoluteError: o ? t / (o * 4) : 0,
    maxAbsoluteError: i,
    differentPixelRatio: o ? r / o : 0,
  };
}
function l0(e, n, t) {
  let i = e['tiff-visualizer/numeric-layers.json'];
  if (i)
    try {
      let r = JSON.parse(new TextDecoder().decode(i));
      if (r?.version !== 1 || !Array.isArray(r.layers))
        throw new Error('unsupported manifest version');
      let o = 0;
      for (let a of r.layers) {
        let s = n.find(u => u.sourcePath === a.sourcePath),
          c = e[a.dataPath];
        if (
          !s ||
          !c ||
          !Number.isInteger(a.width) ||
          !Number.isInteger(a.height) ||
          !Number.isInteger(a.channels) ||
          a.width <= 0 ||
          a.height <= 0 ||
          a.channels < 1 ||
          a.channels > 4
        )
          continue;
        let l = a.width * a.height * a.channels,
          f = c.slice().buffer,
          h;
        (a.storage === 'uint8'
          ? (h = new Uint8Array(f))
          : a.storage === 'uint16'
            ? (h = new Uint16Array(f))
            : a.storage === 'float64'
              ? (h = new Float64Array(f))
              : (h = new Float32Array(f)),
          h.length === l &&
            (Object.assign(s, {
              data: h,
              width: a.width,
              height: a.height,
              channels: a.channels,
              isFloat: a.isFloat,
              typeMax: a.typeMax,
              sourceNumericType: a.numericType,
              x: a.x,
              y: a.y,
              support: 'native',
            }),
            o++));
      }
      o &&
        t.push(
          `${o} high-precision raster layer${o === 1 ? '' : 's'} restored with exact TIFF Visualizer sample data`
        );
    } catch (r) {
      t.push(
        `TIFF Visualizer high-precision layer metadata could not be restored: ${r instanceof Error ? r.message : String(r)}`
      );
    }
}
async function W_(e, n, t, i, r, o, a = !1) {
  let s = V_(i),
    c = new Set(),
    l = A =>
      A.forEach(E => {
        (E.tag === 'layer' &&
          E.attrs.src &&
          c.add(E.attrs.src.replace(/\\/g, '/').replace(/^\.\//, '')),
          l(E.children));
      });
  l(s);
  let f = al(e, A => c.has(A) || A.startsWith('tiff-visualizer/')),
    h = [],
    u = [];
  i.trim() || u.push('OpenRaster stack.xml is missing; only the integrated preview is available');
  let d = 0,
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
    _ = async (A, E = [], D = [], C = void 0, N = 0, z = 0) =>
      Lh(A, async H => {
        let T = `ora-node-${d++}`,
          $ = H.attrs.name || (H.tag === 'stack' ? 'Group' : `Layer ${d}`),
          Z = N + Math.trunc(Di(H.attrs.x, 0)),
          se = z + Math.trunc(Di(H.attrs.y, 0)),
          q = Math.max(0, Math.min(1, Di(H.attrs.opacity, 1))),
          R = G_(H.attrs.visibility),
          P = a0(H.attrs['composite-op']),
          B = p.has(P) ? 'native' : 'approximate';
        p.has(P) ||
          u.push(`\u201C${$}\u201D uses ${P}; reconstruction currently approximates it as normal`);
        let j = {
          id: T,
          name: $,
          kind: H.tag === 'stack' ? 'group' : 'raster',
          support: B,
          visible: R,
          opacity: q,
          blendMode: P,
          left: Z,
          top: se,
        };
        if (H.tag === 'stack')
          return (
            h.push({
              nodeId: T,
              name: $,
              sourcePath: '',
              kind: 'group',
              parentId: C,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: q,
              visible: R,
              blendMode: P,
              groupPath: E,
              groupIds: D,
              support: B,
            }),
            (j.children = await _(H.children, [...E, $], [...D, T], T, Z, se)),
            j
          );
        let K = (H.attrs.src || '').replace(/\\/g, '/').replace(/^\.\//, ''),
          te = f[K];
        if (!te)
          return (
            (j.support = 'unsupported'),
            (j.warnings = [`Missing layer entry: ${K || '(none)'}`]),
            u.push(`Layer \u201C${$}\u201D has no decodable source entry`),
            j
          );
        try {
          let X = await rl(te);
          ((j.width = X.width),
            (j.height = X.height),
            h.push({
              nodeId: T,
              name: $,
              sourcePath: K,
              kind: 'raster',
              parentId: C,
              data: X.data,
              width: X.width,
              height: X.height,
              x: Z,
              y: se,
              opacity: q,
              visible: R,
              blendMode: P,
              groupPath: E,
              groupIds: D,
              support: B,
            }));
        } catch (X) {
          ((j.support = 'unsupported'),
            (j.warnings = [X instanceof Error ? X.message : String(X)]),
            u.push(`Layer \u201C${$}\u201D could not be decoded`));
        }
        return j;
      }),
    m = await _(s);
  l0(f, h, u);
  let g = new Map(h.map(A => [A.nodeId, A])),
    w = A => {
      let E = new Uint8Array(r * o * 4);
      for (let D of [...A].reverse()) {
        if (!D.visible || D.opacity <= 0) continue;
        let C =
          D.kind === 'group'
            ? w(D.children || [])
            : (() => {
                let N = g.get(D.id);
                return N ? X_(E, r, o, N) : new Uint8Array(E.length);
              })();
        Z_(E, C, D.opacity, p.has(D.blendMode || 'normal') ? D.blendMode : 'normal');
      }
      return E;
    },
    y = w(m),
    b = !a && t.width === r && t.height === o,
    M =
      h.filter(A => A.kind !== 'group' && A.data).length === 0
        ? { available: !1 }
        : b
          ? K_(t.data, y)
          : { available: !0 };
  b &&
    (M.differentPixelRatio || 0) > 0.01 &&
    u.push(
      `Reconstruction differs from the integrated preview in ${((M.differentPixelRatio || 0) * 100).toFixed(2)}% of pixels`
    );
  let x = {
    format: 'ora',
    width: r,
    height: o,
    bitDepth: 8,
    colorMode: 'RGBA',
    previewKind: 'merged',
    previewIsAuthoritative: n === 'mergedimage.png' && (a || (t.width === r && t.height === o)),
    previewWidth: t.width,
    previewHeight: t.height,
    layerCount: h.length,
    root: m,
    warnings: u,
    reconstruction: M,
  };
  return {
    ...t,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    ...(a ? {} : { integratedData: t.data }),
    ...(h.length ? { reconstructedData: y } : {}),
    layerAssets: h,
    formatLabel: 'OpenRaster integrated preview',
    formatType: 'ora',
    document: x,
    metadata: {
      container: 'ZIP',
      previewEntry: n,
      previewAuthoritative: x.previewIsAuthoritative,
      layerCount: h.length,
      documentWidth: r,
      documentHeight: o,
      reconstructionMeanError: M.meanAbsoluteError ?? 0,
      reconstructionDifferentPixels: M.differentPixelRatio ?? 0,
      layersOnly: a,
    },
  };
}
function Y_(e) {
  let n = [],
    t = [],
    i = /<\s*(\/?)\s*(layer|mask)\b([^>]*?)(\/?)\s*>/gi,
    r,
    o = 0;
  for (; (r = i.exec(e));) {
    let a = r[1] === '/',
      s = r[2].toLowerCase();
    if (a) {
      s === 'layer' && t.length && t.pop();
      continue;
    }
    if (++o > 1e5) throw new Error('Krita layer tree exceeds the node safety limit');
    let c = ol(r[3]);
    if (s === 'mask') {
      t[t.length - 1]?.masks.push(c);
      continue;
    }
    let l = { attrs: c, children: [], masks: [] },
      f = t[t.length - 1];
    ((f ? f.children : n).push(l), r[4] !== '/' && t.push(l));
  }
  return n;
}
function yt(e, n, t, i = '') {
  let r = t.replace(/\\/g, '/').replace(/^\/+/, '') + i;
  return (
    [`${n}/layers/${r}`, `layers/${r}`].find(a => !!e[a]) ||
    Object.keys(e).find(a => a.endsWith(`/layers/${r}`))
  );
}
function q_(e) {
  let n = {},
    t = /<(?:param|property)\b([^>]*)>([\s\S]*?)<\/(?:param|property)\s*>/gi,
    i,
    r = 0;
  for (; (i = t.exec(e));) {
    if (++r > 1e4) throw new Error('Filter configuration exceeds the parameter safety limit');
    let o = ol(i[1]).name;
    o && (n[o] = o0(i[2].replace(/<[^>]*>/g, '').trim()));
  }
  return n;
}
function Ze(e, n, t) {
  for (let i of n) {
    let r = Number(e[i]);
    if (Number.isFinite(r)) return r;
  }
  return t;
}
function Jh(e, n, t = !1) {
  for (let i of n) if (i in e) return /^(?:1|true|yes|on)$/i.test(e[i]);
  return t;
}
function Qh(e, n) {
  let t = (e || kn(n, 'name') || '').toLowerCase().replace(/[^a-z0-9]+/g, ''),
    i = q_(n);
  if (t === 'levels') {
    let r = (i.lightness || '').split(';').map(Number),
      o =
        r.length >= 5 && r.every(Number.isFinite)
          ? r
          : [
              Ze(i, ['blackvalue'], 0) / 255,
              Ze(i, ['whitevalue'], 255) / 255,
              Ze(i, ['gammavalue'], 1),
              Ze(i, ['outblackvalue'], 0) / 255,
              Ze(i, ['outwhitevalue'], 255) / 255,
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
  if (['hsvadjustment', 'huesaturation', 'hsladjustment'].includes(t)) {
    let r = Jh(i, ['colorize']),
      o = {
        hue: Ze(i, ['h', 'hue'], 0),
        saturation: Ze(i, ['s', 'saturation'], r ? 100 : 0),
        lightness: Ze(i, ['v', 'l', 'lightness', 'value'], 0),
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
  if (t === 'invert') return { type: 'invert' };
  if (t === 'threshold')
    return { type: 'threshold', level: Ze(i, ['threshold', 'level', 'value'], 128) };
  if (t === 'posterize')
    return { type: 'posterize', levels: Ze(i, ['steps', 'levels', 'value'], 4) };
  if (['brightnesscontrast', 'brightnessandcontrast'].includes(t))
    return {
      type: 'brightness/contrast',
      brightness: Ze(i, ['brightness'], 0),
      contrast: Ze(i, ['contrast'], 0),
    };
  if (t === 'colorbalance') {
    let r = o => ({
      cyanRed: Ze(i, [`${o}_cyan_red`, `${o}CyanRed`, `cyan_red_${o}`], 0),
      magentaGreen: Ze(i, [`${o}_magenta_green`, `${o}MagentaGreen`, `magenta_green_${o}`], 0),
      yellowBlue: Ze(i, [`${o}_yellow_blue`, `${o}YellowBlue`, `yellow_blue_${o}`], 0),
    });
    return {
      type: 'color balance',
      shadows: r('shadows'),
      midtones: r('midtones'),
      highlights: r('highlights'),
      preserveLuminosity: Jh(i, ['preserve_luminosity', 'preserveLuminosity'], !0),
    };
  }
}
function J_(e, n) {
  let t = new Uint8Array(n),
    i = 0,
    r = 0;
  for (; i < e.length && r < t.length;) {
    let o = e[i++];
    if (o < 32) {
      let c = o + 1;
      if (i + c > e.length || r + c > t.length) throw new Error('Invalid Krita LZF literal');
      (t.set(e.subarray(i, i + c), r), (i += c), (r += c));
      continue;
    }
    let a = o >> 5,
      s = r - ((o & 31) << 8) - 1;
    if (a === 7) {
      if (i >= e.length) throw new Error('Invalid Krita LZF length');
      a += e[i++];
    }
    if (i >= e.length) throw new Error('Invalid Krita LZF back-reference');
    if (((s -= e[i++]), (a += 2), s < 0 || r + a > t.length))
      throw new Error('Invalid Krita LZF range');
    for (let c = 0; c < a; c++) t[r++] = t[s++];
  }
  if (r !== n) throw new Error(`Krita LZF tile decoded to ${r} bytes instead of ${n}`);
  return t;
}
var Q_ = new TextDecoder('ascii');
function Ai(e, n) {
  let t = n.offset;
  for (; n.offset < e.length && e[n.offset] !== 10;) n.offset++;
  let i = Q_.decode(e.subarray(t, n.offset)).replace(/\r$/, '');
  return (n.offset < e.length && n.offset++, i);
}
function Ar(e, n, t, i, r) {
  let o = { offset: 0 },
    a = Ai(e, o);
  if (a !== 'VERSION 2')
    throw new Error(`Unsupported Krita tile stream: ${a || 'missing version'}`);
  let s = Number(Ai(e, o).split(/\s+/)[1]),
    c = Number(Ai(e, o).split(/\s+/)[1]),
    l = Number(Ai(e, o).split(/\s+/)[1]),
    f = Number(Ai(e, o).split(/\s+/)[1]);
  if (s !== 64 || c !== 64 || l !== i || !Number.isSafeInteger(f) || f < 0 || f > 1e6)
    throw new Error(`Unsupported Krita tile geometry or pixel size (${s}x${c}, ${l} B)`);
  let h = i === 4 ? 4 : 1,
    u = new Uint8Array(n * t * h);
  if (r?.length) {
    let p = i === 4 ? [r[2] || 0, r[1] || 0, r[0] || 0, r[3] || 0] : [r[0] || 0];
    if (u.length && p.some(_ => _)) {
      u.set(p, 0);
      for (let _ = p.length; _ < u.length; _ *= 2) u.copyWithin(_, 0, Math.min(_, u.length - _));
    }
  }
  let d = s * c * l;
  for (let p = 0; p < f; p++) {
    let _ = Ai(e, o).split(',');
    if (_.length !== 4 || _[2] !== 'LZF') throw new Error('Invalid Krita tile header');
    let m = Number(_[0]),
      g = Number(_[1]),
      w = Number(_[3]);
    if (
      !Number.isSafeInteger(m) ||
      !Number.isSafeInteger(g) ||
      !Number.isSafeInteger(w) ||
      w < 1 ||
      o.offset + w > e.length
    )
      throw new Error('Invalid Krita tile payload size');
    let y = e.subarray(o.offset, o.offset + w);
    o.offset += w;
    let b;
    if (y[0] === 0) {
      if (y.length !== d + 1) throw new Error('Invalid raw Krita tile size');
      b = y.subarray(1);
    } else if (y[0] === 1) b = J_(y.subarray(1), d);
    else throw new Error(`Unsupported Krita tile compression flag: ${y[0]}`);
    let I = s * c,
      M = Math.max(0, -m),
      x = Math.min(s, n - m);
    for (let A = 0; A < c; A++) {
      let E = g + A;
      if (!(E < 0 || E >= t))
        for (let D = M; D < x; D++) {
          let C = A * s + D,
            N = (E * n + m + D) * h;
          l === 4
            ? ((u[N] = b[2 * I + C]),
              (u[N + 1] = b[I + C]),
              (u[N + 2] = b[C]),
              (u[N + 3] = b[3 * I + C]))
            : (u[N] = b[C]);
        }
    }
  }
  return u;
}
function e2(e, n, t, i, r, o, a = !1) {
  let s = Y_(i),
    c = kn(i, 'name') || '',
    l = new Set(),
    f = y =>
      y.forEach(b => {
        b.attrs.filename && l.add(b.attrs.filename);
        for (let I of b.masks) I.filename && l.add(I.filename);
        f(b.children);
      });
  f(s);
  let h = al(
      e,
      y =>
        y.startsWith('tiff-visualizer/') ||
        [...l].some(
          b =>
            y.endsWith(`/layers/${b}`) ||
            y === `layers/${b}` ||
            y.endsWith(`/layers/${b}.defaultpixel`) ||
            y === `layers/${b}.defaultpixel` ||
            y.endsWith(`/layers/${b}.filterconfig`) ||
            y === `layers/${b}.filterconfig` ||
            y.endsWith(`/layers/${b}.pixelselection`) ||
            y === `layers/${b}.pixelselection` ||
            y.endsWith(`/layers/${b}.pixelselection.defaultpixel`) ||
            y === `layers/${b}.pixelselection.defaultpixel`
        )
    ),
    u = [],
    d = [],
    p = 0,
    _ = new Set([
      'normal',
      'multiply',
      'screen',
      'overlay',
      'darken',
      'lighten',
      'difference',
      'exclusion',
    ]),
    m = (y, b, I = [], M = []) =>
      y.map(x => {
        let A = x.attrs,
          E = A.uuid || `kra-node-${p++}`,
          D = A.name || `Layer ${p}`,
          C = Math.trunc(Di(A.x, 0)),
          N = Math.trunc(Di(A.y, 0)),
          z = (A.nodetype || '').toLowerCase(),
          H =
            z === 'grouplayer'
              ? 'group'
              : z === 'paintlayer'
                ? 'raster'
                : z.includes('vector')
                  ? 'vector'
                  : z === 'adjustmentlayer'
                    ? 'adjustment'
                    : 'unknown',
          T = Math.max(0, Math.min(1, Di(A.opacity, 255) / 255)),
          $ = A.visible !== '0',
          Z = s0(A.compositeop),
          se =
            H === 'group' || H === 'raster' ? (_.has(Z) ? 'native' : 'approximate') : 'unsupported',
          q = {
            id: E,
            name: D,
            kind: H,
            support: se,
            visible: $,
            opacity: T,
            blendMode: Z,
            left: C,
            top: N,
          };
        if (H === 'group') {
          A.passthrough === '1' &&
            ((se = 'approximate'),
            (q.support = se),
            d.push(
              `Pass-through group \u201C${D}\u201D is currently reconstructed as an isolated group`
            ));
          let P = {
              nodeId: E,
              name: D,
              sourcePath: '',
              kind: 'group',
              parentId: b,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: T,
              visible: $,
              blendMode: Z,
              groupPath: I,
              groupIds: M,
              support: se,
            },
            B = x.masks.find(
              j =>
                (j.nodetype || '').toLowerCase() === 'transparencymask' &&
                j.visible !== '0' &&
                j.filename
            );
          if (B?.filename)
            try {
              let j = yt(h, c, B.filename, '.pixelselection');
              if (!j) throw new Error('missing pixel data');
              let K = yt(h, c, B.filename, '.pixelselection.defaultpixel');
              P.rasterMask = {
                data: Ar(h[j], r, o, 1, K ? h[K] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            } catch (j) {
              d.push(
                `Transparency mask for group \u201C${D}\u201D could not be decoded: ${j instanceof Error ? j.message : String(j)}`
              );
            }
          return (u.push(P), (q.children = m(x.children, E, [...I, D], [...M, E])), q);
        }
        if (H === 'adjustment' && A.filename) {
          let P = yt(h, c, A.filename, '.filterconfig'),
            B = P ? Qh(A.filtername, Ii(h[P])) : void 0;
          if (B) {
            q.support = 'approximate';
            let j = {
                nodeId: E,
                name: D,
                sourcePath: P || '',
                kind: 'adjustment',
                adjustment: B,
                parentId: b,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: T,
                visible: $,
                blendMode: Z,
                groupPath: I,
                groupIds: M,
                support: 'approximate',
              },
              K = yt(h, c, A.filename, '.pixelselection');
            if (K) {
              let te = yt(h, c, A.filename, '.pixelselection.defaultpixel');
              j.rasterMask = {
                data: Ar(h[K], r, o, 1, te ? h[te] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            }
            u.push(j);
          } else
            ((q.support = 'unsupported'),
              d.push(
                `Krita adjustment layer \u201C${D}\u201D uses unsupported filter \u201C${A.filtername || 'unknown'}\u201D`
              ));
          return q;
        }
        if (H !== 'raster' || !A.filename)
          return (
            d.push(`Krita ${z || 'unknown'} node \u201C${D}\u201D is not an ordinary paint layer`),
            q
          );
        let R = yt(h, c, A.filename);
        try {
          if (!R) throw new Error(`Missing paint data for ${A.filename}`);
          let P = yt(h, c, A.filename, '.defaultpixel'),
            B = Ar(h[R], r, o, 4, P ? h[P] : void 0),
            j = {
              nodeId: E,
              name: D,
              sourcePath: R,
              kind: 'raster',
              parentId: b,
              data: B,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: T,
              visible: $,
              blendMode: Z,
              groupPath: I,
              groupIds: M,
              support: se,
              clipped: A.alphainheritance === '1' || A.inheritalpha === '1' || A.clipping === '1',
            },
            K = x.masks.find(
              X =>
                (X.nodetype || '').toLowerCase() === 'transparencymask' &&
                X.visible !== '0' &&
                X.filename
            );
          if (K?.filename) {
            let X = yt(h, c, K.filename, '.pixelselection');
            if (X) {
              let oe = yt(h, c, K.filename, '.pixelselection.defaultpixel');
              j.rasterMask = {
                data: Ar(h[X], r, o, 1, oe ? h[oe] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            } else d.push(`Transparency mask for \u201C${D}\u201D has no pixel data`);
          }
          let te = [];
          for (let X = 0; X < x.masks.length; X++) {
            let oe = x.masks[X];
            if (
              (oe.nodetype || '').toLowerCase() !== 'filtermask' ||
              oe.visible === '0' ||
              !oe.filename
            )
              continue;
            let Se = yt(h, c, oe.filename, '.filterconfig'),
              Ee = Se ? Qh(oe.filtername, Ii(h[Se])) : void 0;
            if (!Ee) {
              d.push(
                `Krita filter mask \u201C${oe.name || oe.filename}\u201D uses unsupported filter \u201C${oe.filtername || 'unknown'}\u201D`
              );
              continue;
            }
            let De = {
                nodeId: oe.uuid || `${E}-filter-${X}`,
                name: oe.name || oe.filtername || `Filter ${X + 1}`,
                sourcePath: Se || '',
                kind: 'adjustment',
                adjustment: Ee,
                parentId: b,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: 1,
                visible: !0,
                blendMode: 'normal',
                groupPath: I,
                groupIds: M,
                support: 'approximate',
                clipped: !0,
              },
              Xe = yt(h, c, oe.filename, '.pixelselection');
            if (Xe) {
              let st = yt(h, c, oe.filename, '.pixelselection.defaultpixel');
              De.rasterMask = {
                data: Ar(h[Xe], r, o, 1, st ? h[st] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            }
            te.push(De);
          }
          u.push(...te, j);
        } catch (P) {
          ((se = 'unsupported'),
            (q.support = se),
            (q.warnings = [P instanceof Error ? P.message : String(P)]),
            d.push(`Krita paint layer \u201C${D}\u201D could not be decoded: ${q.warnings[0]}`));
        }
        return q;
      }),
    g = m(s);
  l0(h, u, d);
  let w = {
    format: 'kra',
    width: r,
    height: o,
    bitDepth: 8,
    colorMode: kn(i, 'colorspacename') || 'RGBA',
    previewKind: 'merged',
    previewIsAuthoritative: n === 'mergedimage.png' && t.width === r && t.height === o,
    previewWidth: t.width,
    previewHeight: t.height,
    layerCount: sl(g),
    root: g,
    warnings: d,
  };
  return {
    ...t,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    layerAssets: u,
    formatLabel: 'Krita integrated preview',
    formatType: 'kra',
    document: w,
    metadata: {
      container: 'ZIP',
      previewEntry: n,
      previewAuthoritative: w.previewIsAuthoritative,
      layerCount: w.layerCount,
      editableNodeCount: u.length,
      documentWidth: r,
      documentHeight: o,
      layersOnly: a,
    },
  };
}
function al(e, n) {
  let t = 0;
  return _l(new Uint8Array(e), {
    filter(i) {
      let r = i.name.replace(/\\/g, '/');
      if (r.startsWith('/') || r.split('/').includes('..'))
        throw new Error(`Unsafe ZIP entry path: ${i.name}`);
      if (!n(r)) return !1;
      if (i.originalSize > Wh) throw new Error(`ZIP entry is too large: ${i.name}`);
      if (((t += i.originalSize), t > Wh))
        throw new Error('Selected ZIP preview entries exceed the memory limit');
      return !0;
    },
  });
}
async function e0(e, n, t = {}) {
  let i = t.previewOnly === !0,
    r = t.layersOnly === !0,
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
    a = al(n, y => o.has(y)),
    s =
      e === 'ora'
        ? a['mergedimage.png']
          ? 'mergedimage.png'
          : 'Thumbnails/thumbnail.png'
        : a['mergedimage.png']
          ? 'mergedimage.png'
          : 'preview.png',
    c = a[s];
  if (!r && !c) throw new Error(`${e.toUpperCase()} contains no integrated preview image`);
  let f = Ii(a[e === 'ora' ? 'stack.xml' : 'maindoc.xml']),
    h = j_(f, /<layer\b/gi),
    u = c && !r ? await rl(c) : void 0,
    d = Number(kn(f, 'w') || kn(f, 'width') || u?.width),
    p = Number(kn(f, 'h') || kn(f, 'height') || u?.height);
  Er(d, p, 4);
  let _ = u || { width: d, height: p, data: new Uint8Array() },
    m = _.width === d && _.height === p;
  if (i) {
    let y = [];
    if (
      (f.trim() ||
        y.push(
          `${e === 'ora' ? 'OpenRaster stack.xml' : 'Krita maindoc.xml'} is missing; only the integrated preview is available`
        ),
      e === 'ora')
    ) {
      let I = Ii(a.mimetype).trim();
      I !== 'image/openraster' &&
        y.push(I ? `Unexpected OpenRaster MIME marker: ${I}` : 'OpenRaster MIME marker is missing');
    }
    let b = {
      format: e,
      width: d,
      height: p,
      bitDepth: 8,
      colorMode: (e === 'kra' && kn(f, 'colorspacename')) || 'RGBA',
      previewKind: 'merged',
      previewIsAuthoritative: s === 'mergedimage.png' && m,
      previewWidth: _.width,
      previewHeight: _.height,
      layerCount: h,
      root: [],
      warnings: y,
    };
    return {
      ..._,
      channels: 4,
      bitDepth: 8,
      sampleFormat: 1,
      layerAssets: [],
      formatLabel: e === 'ora' ? 'OpenRaster integrated preview' : 'Krita integrated preview',
      formatType: e,
      document: b,
      metadata: {
        container: 'ZIP',
        previewEntry: s,
        previewAuthoritative: b.previewIsAuthoritative,
        layerCount: h,
        documentWidth: d,
        documentHeight: p,
        previewOnly: i,
      },
    };
  }
  if (e === 'ora' && m) {
    let y = await W_(n, s, _, f, d, p, r),
      b = Ii(a.mimetype).trim();
    return (
      b !== 'image/openraster' &&
        y.document.warnings.unshift(
          b ? `Unexpected OpenRaster MIME marker: ${b}` : 'OpenRaster MIME marker is missing'
        ),
      y
    );
  }
  if (e === 'kra') return e2(n, s, _, f, d, p, r);
  let g = [];
  if (
    (e === 'ora' &&
      !f.trim() &&
      g.push('OpenRaster stack.xml is missing; only the integrated preview is available'),
    e === 'ora')
  ) {
    let y = Ii(a.mimetype).trim();
    y !== 'image/openraster' &&
      g.push(y ? `Unexpected OpenRaster MIME marker: ${y}` : 'OpenRaster MIME marker is missing');
  }
  m || g.push(`Embedded preview is ${_.width}x${_.height}; document canvas is ${d}x${p}`);
  let w = {
    format: e,
    width: d,
    height: p,
    bitDepth: 8,
    colorMode: 'RGBA preview',
    previewKind: 'merged',
    previewIsAuthoritative: s === 'mergedimage.png' && m,
    previewWidth: _.width,
    previewHeight: _.height,
    layerCount: h,
    root: [],
    warnings: g,
  };
  return {
    ..._,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    formatLabel: e === 'ora' ? 'OpenRaster integrated preview' : 'Krita integrated preview',
    formatType: e,
    document: w,
    metadata: {
      container: 'ZIP',
      previewEntry: s,
      previewAuthoritative: w.previewIsAuthoritative,
      layerCount: h,
      documentWidth: d,
      documentHeight: p,
    },
  };
}
function c0(e) {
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
function f0(e, n = 'layer') {
  return Array.isArray(e)
    ? e.map((t, i) => {
        let r = c0(t),
          o = !!u0(t.adjustment),
          a = f0(t.children, `${n}-${i}`),
          s = {
            id: `${n}-${i}`,
            name: String(t.name || `Layer ${i + 1}`),
            kind: r,
            support:
              r === 'group'
                ? t.blendMode === 'pass through'
                  ? 'approximate'
                  : 'native'
                : r === 'adjustment'
                  ? o
                    ? 'approximate'
                    : 'unsupported'
                  : t.imageData?.data
                    ? r === 'raster'
                      ? 'native'
                      : 'cached-raster'
                    : 'unsupported',
            visible: !t.hidden,
            opacity: Number.isFinite(t.opacity) ? Math.max(0, Math.min(1, t.opacity)) : 1,
            blendMode: t.blendMode || 'normal',
            left: t.left,
            top: t.top,
            width: Number.isFinite(t.right) && Number.isFinite(t.left) ? t.right - t.left : void 0,
            height: Number.isFinite(t.bottom) && Number.isFinite(t.top) ? t.bottom - t.top : void 0,
          };
        return (a.length && (s.children = a), s);
      })
    : [];
}
function t0(e, n, t, i) {
  if (!e?.imageData?.data || e.disabled) return;
  let r = e.imageData.data,
    o = e.imageData.width * e.imageData.height,
    a = Math.max(1, Math.floor(r.length / Math.max(1, o))),
    s = new Uint8Array(o),
    c = i === 32 ? 1 : i === 16 ? 65535 : 255;
  for (let f = 0; f < o; f++)
    s[f] = Math.max(0, Math.min(255, Math.round((Number(r[f * a]) * 255) / c)));
  let l = !!e.positionRelativeToLayer;
  return {
    data: s,
    width: e.imageData.width,
    height: e.imageData.height,
    channels: 1,
    typeMax: 255,
    x: Math.trunc(Number(e.left || 0) + (l ? n : 0)),
    y: Math.trunc(Number(e.top || 0) + (l ? t : 0)),
  };
}
function u0(e) {
  if (!(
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
  )) {
    if (e.type === 'hue/saturation' && Number(e.master?.a) === 256)
      return {
        ...e,
        colorizeEnabled: !0,
        colorize: {
          hue: Number(e.master?.b || 0),
          saturation: Number(e.master?.c || 0),
          lightness: Number(e.master?.d || 0),
        },
      };
    if (e.type === 'gradient map') {
      let n = t => {
        if (Number.isFinite(t?.r)) return { r: t.r, g: t.g, b: t.b };
        if (Number.isFinite(t?.fr)) return { r: t.fr * 255, g: t.fg * 255, b: t.fb * 255 };
        if (Number.isFinite(t?.k)) {
          let i = 255 - t.k;
          return { r: i, g: i, b: i };
        }
        return { r: 0, g: 0, b: 0 };
      };
      return {
        type: 'gradient map',
        reverse: !!e.reverse,
        stops: Array.isArray(e.colorStops)
          ? e.colorStops.map(t => ({
              position: Math.max(0, Math.min(1, Number(t.location || 0) / 4096)),
              color: n(t.color),
            }))
          : void 0,
      };
    }
    return e;
  }
}
function d0(e, n, t, i, r = [], o = [], a = 'psd') {
  if (!Array.isArray(e)) return [];
  let s = [];
  for (let c = 0; c < e.length; c++) {
    let l = e[c],
      f = Number.isFinite(l.id) ? `psd-${l.id}` : `${a}-${c}`,
      h = String(l.name || `Layer ${c + 1}`),
      u = c0(l),
      d = Number.isFinite(l.opacity) ? Math.max(0, Math.min(1, Number(l.opacity))) : 1,
      p = !l.hidden,
      _ = s0(l.blendMode);
    if (u === 'group') {
      (s.push({
        nodeId: f,
        name: h,
        sourcePath: '',
        kind: 'group',
        parentId: i,
        width: 1,
        height: 1,
        x: 0,
        y: 0,
        opacity: d,
        visible: p,
        blendMode: _,
        groupPath: r,
        groupIds: o,
        support: l.blendMode === 'pass through' ? 'approximate' : 'native',
      }),
        s.push(...d0(l.children, n, t, f, [...r, h], [...o, f], f)));
      continue;
    }
    let m = Math.trunc(Number(l.left || 0)),
      g = Math.trunc(Number(l.top || 0)),
      w = l.effects ? Object.keys(l.effects).filter(M => M !== 'scale') : [];
    w.length &&
      n.push(
        `PSD layer effects on \u201C${h}\u201D (${w.join(', ')}) are not reconstructed; cached pixels or the integrated preview may include them`
      );
    let y = l.realMask || l.mask;
    ((y?.userMaskFeather || y?.vectorMaskFeather) &&
      n.push(`PSD mask feathering on \u201C${h}\u201D is not reconstructed`),
      y?.userMaskDensity !== void 0 &&
        y.userMaskDensity !== 100 &&
        n.push(`PSD mask density on \u201C${h}\u201D is approximated`));
    let b = u0(l.adjustment);
    if (l.adjustment) {
      let M = !!b;
      (M ||
        n.push(
          `PSD adjustment \u201C${h}\u201D (${l.adjustment.type || 'unknown'}) is inspect-only`
        ),
        s.push({
          nodeId: f,
          name: h,
          sourcePath: '',
          kind: 'adjustment',
          adjustment: b,
          parentId: i,
          width: 1,
          height: 1,
          x: 0,
          y: 0,
          opacity: d,
          visible: p,
          blendMode: _,
          groupPath: r,
          groupIds: o,
          support: M ? 'approximate' : 'unsupported',
          clipped: !!l.clipping,
          rasterMask: t0(l.realMask || l.mask, m, g, t),
        }));
      continue;
    }
    if (!l.imageData?.data) {
      n.push(`PSD ${u} layer \u201C${h}\u201D has no cached raster pixels`);
      continue;
    }
    let I = l.imageData.data;
    s.push({
      nodeId: f,
      name: h,
      sourcePath: '',
      kind: 'raster',
      parentId: i,
      data: I,
      width: l.imageData.width,
      height: l.imageData.height,
      channels: 4,
      isFloat: t === 32,
      typeMax: t === 32 ? 1 : t === 16 ? 65535 : 255,
      sourceNumericType: t === 32 ? 'float32' : t === 16 ? 'uint16' : 'uint8',
      x: m,
      y: g,
      opacity: d,
      visible: p,
      blendMode: _,
      groupPath: r,
      groupIds: o,
      support: u === 'raster' ? 'native' : 'cached-raster',
      clipped: !!l.clipping,
      rasterMask: t0(l.realMask || l.mask, m, g, t),
    });
  }
  return s;
}
function sl(e) {
  let n = 0;
  for (let t of e) n += 1 + sl(t.children || []);
  return n;
}
function n0(e, n, t = {}) {
  N_();
  let i = '',
    r,
    o = t.previewOnly === !0,
    a = t.layersOnly === !0,
    s = a || (o && t.skipComposite === !0);
  try {
    r = (0, Dr.readPsd)(e, {
      useImageData: !0,
      skipLayerImageData: o,
      skipCompositeImageData: s,
      skipThumbnail: !0,
      skipLinkedFilesData: !0,
      logMissingFeatures: !1,
      totalMemoryLimit: Yh,
    });
  } catch (g) {
    if (o || a) throw g;
    ((i = `PSD editable layers were unavailable: ${g instanceof Error ? g.message : String(g)}`),
      (r = (0, Dr.readPsd)(e, {
        useImageData: !0,
        skipLayerImageData: !0,
        skipThumbnail: !0,
        skipLinkedFilesData: !0,
        logMissingFeatures: !1,
        totalMemoryLimit: Yh,
      })));
  }
  if (!s && !r.imageData?.data) throw new Error('PSD contains no decodable composite image');
  let c = Number(r.bitsPerChannel || 8);
  Er(r.width, r.height, c === 32 ? 16 : c === 16 ? 8 : 4);
  let l = s ? new Uint8Array() : r.imageData.data,
    f = f0(r.children),
    h = sl(f),
    d =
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
        `${d} is converted to RGB by the PSD decoder; exact Photoshop color-management parity is unavailable`
      ),
    c !== 8 &&
      p.push(
        `${c}-bit PSD layers depend on decoder conversion and may not match Photoshop exactly`
      ));
  let _ = o ? [] : d0(r.children, p, c),
    m = {
      format: n ? 'psb' : 'psd',
      width: r.width,
      height: r.height,
      bitDepth: c,
      colorMode: d,
      previewKind: 'integrated',
      previewIsAuthoritative: !0,
      previewWidth: r.width,
      previewHeight: r.height,
      layerCount: h,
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
    layerAssets: _,
    layerOrder: 'bottom-to-top',
    formatLabel: `${n ? 'Photoshop PSB' : 'Photoshop PSD'} composite`,
    formatType: n ? 'psb' : 'psd',
    document: m,
    metadata: {
      colorMode: d,
      bitDepth: c,
      layerCount: h,
      editableNodeCount: _.length,
      previewAuthoritative: !0,
      decoder: 'ag-psd',
      previewOnly: o,
      layersOnly: a,
    },
  };
}
function t2(e, n) {
  let t = n + 8;
  for (; t + 12 <= e.length;) {
    let i = new DataView(e.buffer, e.byteOffset + t, 4).getUint32(0, !1);
    if (i > r0 || t + 12 + i > e.length) return null;
    let r = e[t + 4],
      o = e[t + 5],
      a = e[t + 6],
      s = e[t + 7];
    if (((t += 12 + i), r === 73 && o === 69 && a === 78 && s === 68)) return t;
  }
  return null;
}
async function n2(e) {
  let n = new Uint8Array(e);
  if (n.length < 4 || n[0] !== 0 || n[1] !== 255 || n[2] !== 75 || n[3] !== 65)
    throw new Error('Invalid Affinity document signature');
  let t = null;
  for (let a = 4; a <= n.length - nl.length; a++) {
    let s = !0;
    for (let u = 0; u < nl.length; u++)
      if (n[a + u] !== nl[u]) {
        s = !1;
        break;
      }
    if (!s || a + 24 > n.length) continue;
    let c = new DataView(n.buffer, n.byteOffset + a + 16, 8),
      l = c.getUint32(0, !1),
      f = c.getUint32(4, !1);
    try {
      Er(l, f, 4);
    } catch {
      continue;
    }
    let h = t2(n, a);
    h &&
      ((!t || l * f > t.width * t.height) && (t = { bytes: n.slice(a, h), width: l, height: f }),
      (a = h - 1));
  }
  if (!t) throw new Error('Affinity document contains no supported embedded PNG preview');
  let i = await rl(t.bytes),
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
var il = class {
  constructor(n, t) {
    ((this.view = new DataView(n)),
      (this.bytes = new Uint8Array(n)),
      (this.version = t),
      (this.pointerBytes = t >= 11 ? 8 : 4));
  }
  check(n, t) {
    if (
      !Number.isSafeInteger(n) ||
      !Number.isSafeInteger(t) ||
      n < 0 ||
      t < 0 ||
      n + t > this.view.byteLength
    )
      throw new Error('XCF structure points outside the file');
  }
  u8(n) {
    return (this.check(n, 1), this.view.getUint8(n));
  }
  u32(n) {
    return (this.check(n, 4), this.view.getUint32(n, !1));
  }
  i32(n) {
    return (this.check(n, 4), this.view.getInt32(n, !1));
  }
  f32(n) {
    return (this.check(n, 4), this.view.getFloat32(n, !1));
  }
  pointer(n) {
    if (this.pointerBytes === 4) return this.u32(n);
    this.check(n, 8);
    let t = this.view.getBigUint64(n, !1);
    if (t > BigInt(Number.MAX_SAFE_INTEGER))
      throw new Error('XCF pointer exceeds JavaScript safe integer range');
    return Number(t);
  }
  string(n) {
    let t = this.u32(n);
    return (
      (n += 4),
      t === 0
        ? { value: '', next: n }
        : (this.check(n, t),
          {
            value: new TextDecoder().decode(this.bytes.subarray(n, n + Math.max(0, t - 1))),
            next: n + t,
          })
    );
  }
};
function i0(e, n) {
  let t = { next: n },
    i = n;
  for (let r = 0; r < 1e5; r++) {
    let o = e.u32(i),
      a = e.u32(i + 4);
    if (((i += 8), o === 0)) return ((t.next = i), t);
    if ((e.check(i, a), o === 17 && a >= 1)) t.compression = e.u8(i);
    else if (o === 6 && a >= 4) t.opacity = e.u32(i) / 255;
    else if (o === 33 && a >= 4) t.opacity = e.f32(i);
    else if (o === 8 && a >= 4) t.visible = e.u32(i) !== 0;
    else if (o === 15 && a >= 8) ((t.offsetX = e.i32(i)), (t.offsetY = e.i32(i + 4)));
    else if (o === 7 && a >= 4) t.mode = e.u32(i);
    else if (o === 29) t.group = !0;
    else if (o === 30 && a % 4 === 0) {
      t.itemPath = [];
      for (let s = 0; s < a; s += 4) t.itemPath.push(e.u32(i + s));
    } else if (o === 1 && a >= 4) {
      let s = Math.min(256, e.u32(i));
      (e.check(i + 4, s * 3), (t.colormap = e.bytes.slice(i + 4, i + 4 + s * 3)));
    }
    i += a;
  }
  throw new Error('XCF property list exceeds the safety limit');
}
function i2(e, n) {
  let t = n['tiff-visualizer-adjustment'];
  if (typeof t == 'string')
    try {
      let o = JSON.parse(t);
      if (o && typeof o == 'object' && typeof o.type == 'string') return o;
    } catch {}
  let i = e
      .toLowerCase()
      .replace(/^(?:gegl|gimp):/, '')
      .replace(/_/g, '-'),
    r = (o, a) => {
      for (let s of o) {
        let c = Number(n[s]);
        if (Number.isFinite(c)) return c;
      }
      return a;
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
    let o = (a, s) => r(a, s) * 100;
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
    let o = a => ({
      cyanRed: r([`${a}-cyan-red`, `${a}-cyan_red`], 0) * 100,
      magentaGreen: r([`${a}-magenta-green`, `${a}-magenta_green`], 0) * 100,
      yellowBlue: r([`${a}-yellow-blue`, `${a}-yellow_blue`], 0) * 100,
    });
    return {
      type: 'color balance',
      shadows: o('shadows'),
      midtones: o('midtones'),
      highlights: o('highlights'),
      preserveLuminosity: n['preserve-luminosity'] !== !1,
    };
  }
}
function r2(e, n) {
  let t = n,
    i = e.string(t);
  ((t = i.next), (t = e.string(t).next));
  let o = e.string(t);
  ((t = o.next), e.version >= 22 && (t = e.string(t).next));
  let a = !0,
    s = 1,
    c = {};
  for (let l = 0; l < 1e5; l++) {
    let f = e.u32(t),
      h = e.u32(t + 4);
    if (((t += 8), f === 0)) break;
    e.check(t, h);
    let u = t + h;
    if (f === 8 && h >= 4) a = e.u32(t) !== 0;
    else if (f === 33 && h >= 4) s = Math.max(0, Math.min(1, e.f32(t)));
    else if (f === 45 && h >= 8) {
      let d = e.string(t),
        p = d.next,
        _ = e.u32(p);
      if (((p += 4), [1, 5].includes(_) && p + 4 <= u)) c[d.value] = e.i32(p);
      else if ([2, 7].includes(_) && p + 4 <= u) c[d.value] = _ === 2 ? e.u32(p) !== 0 : e.u32(p);
      else if (_ === 3 && p + 4 <= u) c[d.value] = e.f32(p);
      else if ([4, 6].includes(_) && p + 4 <= u) {
        let m = e.string(p);
        m.next <= u && (c[d.value] = m.value);
      }
    }
    t = u;
  }
  return {
    name: i.value || o.value,
    operation: o.value,
    visible: a,
    opacity: s,
    adjustment: i2(o.value, c),
  };
}
function o2(e, n, t, i) {
  let r = new Uint8Array(t * i),
    o = e.bytes,
    a = o.length,
    s = () => new Error('XCF structure points outside the file');
  if (!Number.isSafeInteger(n) || n < 0) throw s();
  let c = n;
  for (let l = 0; l < i; l++) {
    let f = 0;
    for (; f < t;) {
      if (c >= a) throw s();
      let h = o[c++];
      if (h <= 126) {
        if (c >= a) throw s();
        let u = h + 1,
          d = o[c++];
        if (f + u > t) throw new Error('Invalid XCF RLE run');
        for (let p = 0; p < u; p++) r[f++ * i + l] = d;
      } else if (h === 127) {
        if (c + 2 >= a) throw s();
        let u = o[c] * 256 + o[c + 1];
        c += 2;
        let d = o[c++];
        if (u <= 0 || f + u > t) throw new Error('Invalid XCF long RLE run');
        for (let p = 0; p < u; p++) r[f++ * i + l] = d;
      } else {
        let u = 256 - h;
        if (h === 128) {
          if (c + 1 >= a) throw s();
          ((u = o[c] * 256 + o[c + 1]), (c += 2));
        }
        if (u <= 0 || f + u > t) throw new Error('Invalid XCF RLE literal');
        e.check(c, u);
        for (let d = 0; d < u; d++) r[f++ * i + l] = o[c++];
      }
    }
  }
  return r;
}
function a2(e, n, t, i, r, o) {
  let a = t * i;
  if (r === 0) return (e.check(n, a), e.bytes.slice(n, n + a));
  if (r === 1) return o2(e, n, t, i);
  if (r === 2) {
    let s = o && o > n ? o : e.view.byteLength;
    e.check(n, s - n);
    let c = Ch.inflate(e.bytes.subarray(n, s));
    if (c.length !== a) throw new Error('XCF zlib tile decoded to an unexpected size');
    return c;
  }
  throw new Error(`Unsupported XCF compression: ${r}`);
}
function s2(e, n, t, i, r, o, a, s, c, l) {
  let f = c === 1 || c === 3 || c === 5;
  for (let h = 0; h < o; h++) {
    let u = h * r * s,
      d = ((i + h) * a + t) * 4;
    for (let p = 0; p < r; p++, u += s, d += 4)
      if (c === 0 || c === 1)
        ((e[d] = n[u]),
          (e[d + 1] = n[u + 1]),
          (e[d + 2] = n[u + 2]),
          (e[d + 3] = f ? n[u + 3] : 255));
      else if (c === 2 || c === 3) {
        let _ = n[u];
        ((e[d] = _), (e[d + 1] = _), (e[d + 2] = _), (e[d + 3] = f ? n[u + 1] : 255));
      } else {
        let _ = n[u] * 3;
        ((e[d] = l?.[_] || 0),
          (e[d + 1] = l?.[_ + 1] || 0),
          (e[d + 2] = l?.[_ + 2] || 0),
          (e[d + 3] = f ? n[u + 1] : 255));
      }
  }
}
function Ir(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(255, Math.round(e))) : 0;
}
function l2(e) {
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
function c2(e) {
  let n = f2(e);
  return n.finish(Kh(n.stack, n.width, n.height));
}
function f2(e) {
  let n = new TextDecoder('ascii').decode(new Uint8Array(e, 0, Math.min(14, e.byteLength)));
  if (!n.startsWith('gimp xcf ')) throw new Error('Invalid XCF signature');
  let t = n.slice(9, 13),
    i = t === 'file' ? 0 : Number(t.slice(1));
  if (!Number.isInteger(i) || i < 0 || i > 25) throw new Error(`Unsupported XCF version tag: ${t}`);
  let r = new il(e, i),
    o = 14,
    a = r.u32(o),
    s = r.u32(o + 4),
    c = r.u32(o + 8);
  o += 12;
  let l = i >= 4 ? r.u32(o) : 150;
  if ((i >= 4 && (o += 4), Er(a, s, 4), l !== 150 && !(i === 4 && l === 0)))
    throw new Error(
      `XCF preview currently supports 8-bit gamma integer data; file precision is ${l}`
    );
  let f = i0(r, o);
  o = f.next;
  let h = f.compression ?? 1,
    u = [];
  for (let x = 0; x < 1e5; x++, o += r.pointerBytes) {
    let A = r.pointer(o);
    if (!A) {
      o += r.pointerBytes;
      break;
    }
    u.push(A);
  }
  let d = [],
    p = [],
    _ = new Map();
  for (let x = 0; x < u.length; x++) {
    let A = u[x],
      E = r.u32(A),
      D = r.u32(A + 4),
      C = r.u32(A + 8);
    ((A += 12), Er(E, D, 4));
    let N = r.string(A);
    A = N.next;
    let z = i0(r, A);
    A = z.next;
    let H = r.pointer(A);
    A += r.pointerBytes;
    let T = r.pointer(A);
    A += r.pointerBytes;
    let $ = [];
    if (i >= 20)
      for (let X = 0; X < 1e4; X++, A += r.pointerBytes) {
        let oe = r.pointer(A);
        if (!oe) break;
        try {
          $.push(r2(r, oe));
        } catch (Se) {
          p.push(
            `An effect on layer \u201C${N.value || `Layer ${x + 1}`}\u201D could not be decoded: ${Se instanceof Error ? Se.message : String(Se)}`
          );
        }
      }
    let Z = z.mode ?? 0,
      se = z.itemPath || [x],
      q = se.slice(0, -1).join('/'),
      R = _.get(q),
      P = l2(Z),
      B = {
        id: `xcf-layer-${x}`,
        name: N.value || `Layer ${x + 1}`,
        kind: z.group ? 'group' : 'raster',
        support: z.group || P !== `gimp-${Z}` ? 'native' : 'approximate',
        visible: z.visible !== !1,
        opacity: z.opacity ?? 1,
        blendMode: P,
        left: z.offsetX || 0,
        top: z.offsetY || 0,
        width: E,
        height: D,
      },
      j;
    if (!z.group && H) {
      let X = r.u32(H),
        oe = r.u32(H + 4),
        Se = r.u32(H + 8);
      if (X !== E || oe !== D || Se < 1 || Se > 4)
        throw new Error('Unsupported XCF layer hierarchy');
      let Ee = r.pointer(H + 12);
      if (!Ee) throw new Error('XCF layer has no pixel level');
      let De = r.u32(Ee),
        Xe = r.u32(Ee + 4);
      if (De !== E || Xe !== D) throw new Error('Unsupported XCF level dimensions');
      let st = Ee + 8,
        nn = [];
      for (let Gt = 0; Gt < 1e6; Gt++, st += r.pointerBytes) {
        let Ei = r.pointer(st);
        if (!Ei) break;
        nn.push(Ei);
      }
      let h0 = Math.ceil(E / 64) * Math.ceil(D / 64);
      if (nn.length !== h0) throw new Error('XCF tile count does not match layer dimensions');
      j = new Uint8Array(E * D * 4);
      let ll = Math.ceil(E / 64);
      for (let Gt = 0; Gt < nn.length; Gt++) {
        let Ei = (Gt % ll) * 64,
          cl = Math.floor(Gt / ll) * 64,
          fl = Math.min(64, E - Ei),
          ul = Math.min(64, D - cl),
          p0 = a2(r, nn[Gt], fl * ul, Se, h, nn[Gt + 1]);
        s2(j, p0, Ei, cl, fl, ul, E, Se, C, f.colormap);
      }
    }
    (P.startsWith('gimp-') && !z.group
      ? p.push(`Layer \u201C${B.name}\u201D blend mode ${Z} is approximated as normal`)
      : Z !== 0 &&
        !z.group &&
        p.push(
          `Layer \u201C${B.name}\u201D uses ${P}; the quick preview is flattened normally, while Layers View preserves the blend mode`
        ),
      z.group &&
        p.push(
          `Group \u201C${B.name}\u201D is composited as an isolated editable surface after opening Layers View`
        ),
      T &&
        p.push(
          `Layer mask on \u201C${B.name}\u201D is present but is not yet decoded by the XCF importer`
        ));
    for (let X of $)
      X.adjustment ||
        p.push(
          `Layer effect \u201C${X.name}\u201D (${X.operation}) on \u201C${B.name}\u201D is not supported by the compositor`
        );
    !z.group && !j && p.push(`Layer \u201C${B.name}\u201D has no decodable raster payload`);
    let K = R?.names || [],
      te = R?.ids || [];
    (d.push({
      node: B,
      pixels: j,
      effects: $,
      type: C,
      opacity: z.opacity ?? 1,
      x: z.offsetX || 0,
      y: z.offsetY || 0,
      width: E,
      height: D,
      mode: Z,
      parentId: R?.id,
      groupPath: K,
      groupIds: te,
    }),
      z.group && _.set(se.join('/'), { id: B.id, names: [...K, B.name], ids: [...te, B.id] }));
  }
  let m = c === 0 ? 'RGB' : c === 1 ? 'Grayscale' : 'Indexed',
    g = new Map();
  for (let x of d) {
    let A = g.get(x.parentId) || [];
    (A.push(x.node), g.set(x.parentId, A));
  }
  for (let x of d) x.node.kind === 'group' && (x.node.children = g.get(x.node.id) || []);
  let w = g.get(void 0) || d.map(x => x.node),
    y = [];
  for (let x = d.length - 1; x >= 0; x--) {
    let A = d[x];
    A.node.kind === 'group'
      ? y.push({
          nodeId: A.node.id,
          name: A.node.name,
          sourcePath: '',
          kind: 'group',
          parentId: A.parentId,
          width: a,
          height: s,
          x: 0,
          y: 0,
          opacity: A.opacity,
          visible: A.node.visible,
          blendMode: A.node.blendMode || 'normal',
          groupPath: A.groupPath,
          groupIds: A.groupIds,
          support: A.node.support,
        })
      : A.pixels &&
        y.push({
          nodeId: A.node.id,
          name: A.node.name,
          sourcePath: `xcf-layer-${x}`,
          kind: 'raster',
          parentId: A.parentId,
          data: A.pixels,
          width: A.width,
          height: A.height,
          x: A.x,
          y: A.y,
          opacity: A.opacity,
          visible: A.node.visible,
          blendMode: A.node.blendMode || 'normal',
          groupPath: A.groupPath,
          groupIds: A.groupIds,
          support: A.node.support,
        });
    for (let E = 0; E < A.effects.length; E++) {
      let D = A.effects[E];
      D.adjustment &&
        y.push({
          nodeId: `${A.node.id}-effect-${E}`,
          name: D.name,
          sourcePath: `xcf-effect-${x}-${E}`,
          kind: 'adjustment',
          adjustment: D.adjustment,
          parentId: A.parentId,
          width: a,
          height: s,
          x: 0,
          y: 0,
          opacity: D.opacity,
          visible: D.visible,
          blendMode: 'normal',
          groupPath: A.groupPath,
          groupIds: A.groupIds,
          support: 'approximate',
          clipped: !0,
        });
    }
  }
  let b = {
    format: 'xcf',
    width: a,
    height: s,
    bitDepth: 8,
    colorMode: m,
    previewKind: 'reconstructed',
    previewIsAuthoritative: p.length === 0,
    previewWidth: a,
    previewHeight: s,
    layerCount: d.length,
    root: w,
    warnings: p,
  };
  return {
    stack: y.map(x => ({
      id: x.nodeId,
      data: x.data,
      width: x.width,
      height: x.height,
      channels: 4,
      isFloat: !1,
      typeMax: 255,
      offsetX: x.x,
      offsetY: x.y,
      opacity: x.opacity,
      visible: x.visible,
      blendMode: x.blendMode,
      kind: x.kind,
      adjustment: x.adjustment,
      parentId: x.parentId,
      clipped: x.clipped,
    })),
    width: a,
    height: s,
    finish: x => {
      let A = new Uint8Array(a * s * 4),
        E = x.channels,
        D = x.data;
      for (let C = 0; C < a * s; C++) {
        let N = C * E,
          z = C * 4;
        E === 1
          ? ((A[z] = A[z + 1] = A[z + 2] = Ir(D[N])), (A[z + 3] = Number.isFinite(D[N]) ? 255 : 0))
          : ((A[z] = Ir(D[N])),
            (A[z + 1] = Ir(D[N + Math.min(1, E - 1)])),
            (A[z + 2] = Ir(D[N + Math.min(2, E - 1)])),
            (A[z + 3] = E >= 4 ? Ir(D[N + 3]) : 255));
      }
      return {
        width: a,
        height: s,
        channels: 4,
        bitDepth: 8,
        sampleFormat: 1,
        data: A,
        formatLabel: 'GIMP XCF reconstructed preview',
        formatType: 'xcf',
        document: b,
        layerAssets: y,
        layerOrder: 'bottom-to-top',
        metadata: {
          xcfVersion: i,
          colorMode: m,
          precision: l,
          compression: h,
          layerCount: d.length,
          previewAuthoritative: b.previewIsAuthoritative,
        },
      };
    },
  };
}
async function u2(e, n, t = {}) {
  let i = performance.now(),
    r;
  switch (e) {
    case 'ora':
      r = await e0('ora', n, t);
      break;
    case 'kra':
      r = await e0('kra', n, t);
      break;
    case 'psd':
      r = n0(n, !1, t);
      break;
    case 'psb':
      r = n0(n, !0, t);
      break;
    case 'xcf':
      r = c2(n);
      break;
    case 'affinity':
      r = await n2(n);
      break;
    default:
      throw new Error(`Unknown layered document format: ${e}`);
  }
  return (
    (r.decodeTimings = [{ name: `decode-${e}-preview`, durationMs: performance.now() - i }]),
    r
  );
}
export { u2 as decodeLayeredPreview };
/*! Bundled license information:

pako/dist/pako.esm.mjs:
  (*! pako 2.1.0 https://github.com/nodeca/pako @license (MIT AND Zlib) *)
*/
