var np = Object.create;
var wo = Object.defineProperty;
var ip = Object.getOwnPropertyDescriptor;
var rp = Object.getOwnPropertyNames;
var op = Object.getPrototypeOf,
  ap = Object.prototype.hasOwnProperty;
var sp = (e, n, t) =>
  n in e ? wo(e, n, { enumerable: !0, configurable: !0, writable: !0, value: t }) : (e[n] = t);
var ge = (e, n) => () => {
  try {
    return (n || e((n = { exports: {} }).exports, n), n.exports);
  } catch (t) {
    throw ((n = 0), t);
  }
};
var lp = (e, n, t, i) => {
  if ((n && typeof n == 'object') || typeof n == 'function')
    for (let r of rp(n))
      !ap.call(e, r) &&
        r !== t &&
        wo(e, r, { get: () => n[r], enumerable: !(i = ip(n, r)) || i.enumerable });
  return e;
};
var cp = (e, n, t) => (
  (t = e != null ? np(op(e)) : {}),
  lp(n || !e || !e.__esModule ? wo(t, 'default', { value: e, enumerable: !0 }) : t, e)
);
var Vt = (e, n, t) => sp(e, typeof n != 'symbol' ? n + '' : n, t);
var Wl = ge((t2, Rn) => {
  'use strict';
  function Tn(e) {
    let n = e.length;
    for (; --n >= 0;) e[n] = 0;
  }
  var Op = 0,
    Ll = 1,
    Ap = 2,
    Dp = 3,
    Fp = 258,
    Eo = 29,
    Ci = 256,
    xi = Ci + 1 + Eo,
    Un = 30,
    Lo = 19,
    Pl = 2 * xi + 1,
    vn = 15,
    Mo = 16,
    Ep = 7,
    Po = 256,
    Ul = 16,
    Tl = 17,
    Rl = 18,
    Do = new Uint8Array([
      0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
    ]),
    sr = new Uint8Array([
      0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
      13,
    ]),
    Lp = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
    Bl = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
    Pp = 512,
    $t = new Array((xi + 2) * 2);
  Tn($t);
  var Si = new Array(Un * 2);
  Tn(Si);
  var ki = new Array(Pp);
  Tn(ki);
  var Ii = new Array(Fp - Dp + 1);
  Tn(Ii);
  var Uo = new Array(Eo);
  Tn(Uo);
  var lr = new Array(Un);
  Tn(lr);
  function Co(e, n, t, i, r) {
    ((this.static_tree = e),
      (this.extra_bits = n),
      (this.extra_base = t),
      (this.elems = i),
      (this.max_length = r),
      (this.has_stree = e && e.length));
  }
  var zl, jl, Nl;
  function Oo(e, n) {
    ((this.dyn_tree = e), (this.max_code = 0), (this.stat_desc = n));
  }
  var Vl = e => (e < 256 ? ki[e] : ki[256 + (e >>> 7)]),
    Mi = (e, n) => {
      ((e.pending_buf[e.pending++] = n & 255), (e.pending_buf[e.pending++] = (n >>> 8) & 255));
    },
    He = (e, n, t) => {
      e.bi_valid > Mo - t
        ? ((e.bi_buf |= (n << e.bi_valid) & 65535),
          Mi(e, e.bi_buf),
          (e.bi_buf = n >> (Mo - e.bi_valid)),
          (e.bi_valid += t - Mo))
        : ((e.bi_buf |= (n << e.bi_valid) & 65535), (e.bi_valid += t));
    },
    St = (e, n, t) => {
      He(e, t[n * 2], t[n * 2 + 1]);
    },
    Gl = (e, n) => {
      let t = 0;
      do ((t |= e & 1), (e >>>= 1), (t <<= 1));
      while (--n > 0);
      return t >>> 1;
    },
    Up = e => {
      e.bi_valid === 16
        ? (Mi(e, e.bi_buf), (e.bi_buf = 0), (e.bi_valid = 0))
        : e.bi_valid >= 8 &&
          ((e.pending_buf[e.pending++] = e.bi_buf & 255), (e.bi_buf >>= 8), (e.bi_valid -= 8));
    },
    Tp = (e, n) => {
      let t = n.dyn_tree,
        i = n.max_code,
        r = n.stat_desc.static_tree,
        o = n.stat_desc.has_stree,
        a = n.stat_desc.extra_bits,
        s = n.stat_desc.extra_base,
        c = n.stat_desc.max_length,
        l,
        f,
        d,
        u,
        h,
        p,
        g = 0;
      for (u = 0; u <= vn; u++) e.bl_count[u] = 0;
      for (t[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < Pl; l++)
        ((f = e.heap[l]),
          (u = t[t[f * 2 + 1] * 2 + 1] + 1),
          u > c && ((u = c), g++),
          (t[f * 2 + 1] = u),
          !(f > i) &&
            (e.bl_count[u]++,
            (h = 0),
            f >= s && (h = a[f - s]),
            (p = t[f * 2]),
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
                (t[d * 2 + 1] !== u &&
                  ((e.opt_len += (u - t[d * 2 + 1]) * t[d * 2]), (t[d * 2 + 1] = u)),
                f--));
      }
    },
    $l = (e, n, t) => {
      let i = new Array(vn + 1),
        r = 0,
        o,
        a;
      for (o = 1; o <= vn; o++) ((r = (r + t[o - 1]) << 1), (i[o] = r));
      for (a = 0; a <= n; a++) {
        let s = e[a * 2 + 1];
        s !== 0 && (e[a * 2] = Gl(i[s]++, s));
      }
    },
    Rp = () => {
      let e,
        n,
        t,
        i,
        r,
        o = new Array(vn + 1);
      for (t = 0, i = 0; i < Eo - 1; i++) for (Uo[i] = t, e = 0; e < 1 << Do[i]; e++) Ii[t++] = i;
      for (Ii[t - 1] = i, r = 0, i = 0; i < 16; i++)
        for (lr[i] = r, e = 0; e < 1 << sr[i]; e++) ki[r++] = i;
      for (r >>= 7; i < Un; i++)
        for (lr[i] = r << 7, e = 0; e < 1 << (sr[i] - 7); e++) ki[256 + r++] = i;
      for (n = 0; n <= vn; n++) o[n] = 0;
      for (e = 0; e <= 143;) (($t[e * 2 + 1] = 8), e++, o[8]++);
      for (; e <= 255;) (($t[e * 2 + 1] = 9), e++, o[9]++);
      for (; e <= 279;) (($t[e * 2 + 1] = 7), e++, o[7]++);
      for (; e <= 287;) (($t[e * 2 + 1] = 8), e++, o[8]++);
      for ($l($t, xi + 1, o), e = 0; e < Un; e++) ((Si[e * 2 + 1] = 5), (Si[e * 2] = Gl(e, 5)));
      ((zl = new Co($t, Do, Ci + 1, xi, vn)),
        (jl = new Co(Si, sr, 0, Un, vn)),
        (Nl = new Co(new Array(0), Lp, 0, Lo, Ep)));
    },
    Hl = e => {
      let n;
      for (n = 0; n < xi; n++) e.dyn_ltree[n * 2] = 0;
      for (n = 0; n < Un; n++) e.dyn_dtree[n * 2] = 0;
      for (n = 0; n < Lo; n++) e.bl_tree[n * 2] = 0;
      ((e.dyn_ltree[Po * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
    },
    Xl = e => {
      (e.bi_valid > 8 ? Mi(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
        (e.bi_buf = 0),
        (e.bi_valid = 0));
    },
    Ol = (e, n, t, i) => {
      let r = n * 2,
        o = t * 2;
      return e[r] < e[o] || (e[r] === e[o] && i[n] <= i[t]);
    },
    Ao = (e, n, t) => {
      let i = e.heap[t],
        r = t << 1;
      for (
        ;
        r <= e.heap_len &&
        (r < e.heap_len && Ol(n, e.heap[r + 1], e.heap[r], e.depth) && r++,
        !Ol(n, i, e.heap[r], e.depth));
      )
        ((e.heap[t] = e.heap[r]), (t = r), (r <<= 1));
      e.heap[t] = i;
    },
    Al = (e, n, t) => {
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
              ? St(e, r, n)
              : ((a = Ii[r]),
                St(e, a + Ci + 1, n),
                (s = Do[a]),
                s !== 0 && ((r -= Uo[a]), He(e, r, s)),
                i--,
                (a = Vl(i)),
                St(e, a, t),
                (s = sr[a]),
                s !== 0 && ((i -= lr[a]), He(e, i, s))));
        while (o < e.sym_next);
      St(e, Po, n);
    },
    Fo = (e, n) => {
      let t = n.dyn_tree,
        i = n.stat_desc.static_tree,
        r = n.stat_desc.has_stree,
        o = n.stat_desc.elems,
        a,
        s,
        c = -1,
        l;
      for (e.heap_len = 0, e.heap_max = Pl, a = 0; a < o; a++)
        t[a * 2] !== 0 ? ((e.heap[++e.heap_len] = c = a), (e.depth[a] = 0)) : (t[a * 2 + 1] = 0);
      for (; e.heap_len < 2;)
        ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
          (t[l * 2] = 1),
          (e.depth[l] = 0),
          e.opt_len--,
          r && (e.static_len -= i[l * 2 + 1]));
      for (n.max_code = c, a = e.heap_len >> 1; a >= 1; a--) Ao(e, t, a);
      l = o;
      do
        ((a = e.heap[1]),
          (e.heap[1] = e.heap[e.heap_len--]),
          Ao(e, t, 1),
          (s = e.heap[1]),
          (e.heap[--e.heap_max] = a),
          (e.heap[--e.heap_max] = s),
          (t[l * 2] = t[a * 2] + t[s * 2]),
          (e.depth[l] = (e.depth[a] >= e.depth[s] ? e.depth[a] : e.depth[s]) + 1),
          (t[a * 2 + 1] = t[s * 2 + 1] = l),
          (e.heap[1] = l++),
          Ao(e, t, 1));
      while (e.heap_len >= 2);
      ((e.heap[--e.heap_max] = e.heap[1]), Tp(e, n), $l(t, c, e.bl_count));
    },
    Dl = (e, n, t) => {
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
                ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[Ul * 2]++)
                : s <= 10
                  ? e.bl_tree[Tl * 2]++
                  : e.bl_tree[Rl * 2]++,
            (s = 0),
            (r = o),
            a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
    },
    Fl = (e, n, t) => {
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
            do St(e, o, e.bl_tree);
            while (--s !== 0);
          else
            o !== 0
              ? (o !== r && (St(e, o, e.bl_tree), s--), St(e, Ul, e.bl_tree), He(e, s - 3, 2))
              : s <= 10
                ? (St(e, Tl, e.bl_tree), He(e, s - 3, 3))
                : (St(e, Rl, e.bl_tree), He(e, s - 11, 7));
          ((s = 0),
            (r = o),
            a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
        }
    },
    Bp = e => {
      let n;
      for (
        Dl(e, e.dyn_ltree, e.l_desc.max_code),
          Dl(e, e.dyn_dtree, e.d_desc.max_code),
          Fo(e, e.bl_desc),
          n = Lo - 1;
        n >= 3 && e.bl_tree[Bl[n] * 2 + 1] === 0;
        n--
      );
      return ((e.opt_len += 3 * (n + 1) + 5 + 5 + 4), n);
    },
    zp = (e, n, t, i) => {
      let r;
      for (He(e, n - 257, 5), He(e, t - 1, 5), He(e, i - 4, 4), r = 0; r < i; r++)
        He(e, e.bl_tree[Bl[r] * 2 + 1], 3);
      (Fl(e, e.dyn_ltree, n - 1), Fl(e, e.dyn_dtree, t - 1));
    },
    jp = e => {
      let n = 4093624447,
        t;
      for (t = 0; t <= 31; t++, n >>>= 1) if (n & 1 && e.dyn_ltree[t * 2] !== 0) return 0;
      if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return 1;
      for (t = 32; t < Ci; t++) if (e.dyn_ltree[t * 2] !== 0) return 1;
      return 0;
    },
    El = !1,
    Np = e => {
      (El || (Rp(), (El = !0)),
        (e.l_desc = new Oo(e.dyn_ltree, zl)),
        (e.d_desc = new Oo(e.dyn_dtree, jl)),
        (e.bl_desc = new Oo(e.bl_tree, Nl)),
        (e.bi_buf = 0),
        (e.bi_valid = 0),
        Hl(e));
    },
    Zl = (e, n, t, i) => {
      (He(e, (Op << 1) + (i ? 1 : 0), 3),
        Xl(e),
        Mi(e, t),
        Mi(e, ~t),
        t && e.pending_buf.set(e.window.subarray(n, n + t), e.pending),
        (e.pending += t));
    },
    Vp = e => {
      (He(e, Ll << 1, 3), St(e, Po, $t), Up(e));
    },
    Gp = (e, n, t, i) => {
      let r,
        o,
        a = 0;
      (e.level > 0
        ? (e.strm.data_type === 2 && (e.strm.data_type = jp(e)),
          Fo(e, e.l_desc),
          Fo(e, e.d_desc),
          (a = Bp(e)),
          (r = (e.opt_len + 3 + 7) >>> 3),
          (o = (e.static_len + 3 + 7) >>> 3),
          o <= r && (r = o))
        : (r = o = t + 5),
        t + 4 <= r && n !== -1
          ? Zl(e, n, t, i)
          : e.strategy === 4 || o === r
            ? (He(e, (Ll << 1) + (i ? 1 : 0), 3), Al(e, $t, Si))
            : (He(e, (Ap << 1) + (i ? 1 : 0), 3),
              zp(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, a + 1),
              Al(e, e.dyn_ltree, e.dyn_dtree)),
        Hl(e),
        i && Xl(e));
    },
    $p = (e, n, t) => (
      (e.pending_buf[e.sym_buf + e.sym_next++] = n),
      (e.pending_buf[e.sym_buf + e.sym_next++] = n >> 8),
      (e.pending_buf[e.sym_buf + e.sym_next++] = t),
      n === 0
        ? e.dyn_ltree[t * 2]++
        : (e.matches++, n--, e.dyn_ltree[(Ii[t] + Ci + 1) * 2]++, e.dyn_dtree[Vl(n) * 2]++),
      e.sym_next === e.sym_end
    );
  Rn.exports._tr_init = Np;
  Rn.exports._tr_stored_block = Zl;
  Rn.exports._tr_flush_block = Gp;
  Rn.exports._tr_tally = $p;
  Rn.exports._tr_align = Vp;
});
var To = ge((n2, Kl) => {
  'use strict';
  var Hp = (e, n, t, i) => {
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
  Kl.exports = Hp;
});
var Ro = ge((i2, ql) => {
  'use strict';
  var Xp = () => {
      let e,
        n = [];
      for (var t = 0; t < 256; t++) {
        e = t;
        for (var i = 0; i < 8; i++) e = e & 1 ? 3988292384 ^ (e >>> 1) : e >>> 1;
        n[t] = e;
      }
      return n;
    },
    Zp = new Uint32Array(Xp()),
    Wp = (e, n, t, i) => {
      let r = Zp,
        o = i + t;
      e ^= -1;
      for (let a = i; a < o; a++) e = (e >>> 8) ^ r[(e ^ n[a]) & 255];
      return e ^ -1;
    };
  ql.exports = Wp;
});
var cr = ge((r2, Yl) => {
  'use strict';
  Yl.exports = {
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
var an = ge((o2, Jl) => {
  'use strict';
  Jl.exports = {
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
var lc = ge((a2, Mt) => {
  'use strict';
  var {
      _tr_init: Kp,
      _tr_stored_block: jo,
      _tr_flush_block: qp,
      _tr_tally: fn,
      _tr_align: Yp,
    } = Wl(),
    nc = To(),
    sn = Ro(),
    Jp = cr(),
    {
      Z_NO_FLUSH: un,
      Z_PARTIAL_FLUSH: Qp,
      Z_FULL_FLUSH: eg,
      Z_FINISH: rt,
      Z_BLOCK: Ql,
      Z_OK: Pe,
      Z_STREAM_END: ec,
      Z_STREAM_ERROR: kt,
      Z_DATA_ERROR: tg,
      Z_BUF_ERROR: Bo,
      Z_DEFAULT_COMPRESSION: ng,
      Z_FILTERED: ig,
      Z_HUFFMAN_ONLY: fr,
      Z_RLE: rg,
      Z_FIXED: og,
      Z_DEFAULT_STRATEGY: ag,
      Z_UNKNOWN: sg,
      Z_DEFLATED: ur,
    } = an(),
    lg = 9,
    cg = 15,
    fg = 8,
    ug = 29,
    dg = 256,
    No = dg + 1 + ug,
    hg = 30,
    pg = 19,
    gg = 2 * No + 1,
    mg = 15,
    ue = 3,
    cn = 258,
    It = cn + ue + 1,
    yg = 32,
    zn = 42,
    Zo = 57,
    Vo = 69,
    Go = 73,
    $o = 91,
    Ho = 103,
    wn = 113,
    Ai = 666,
    Be = 1,
    Nn = 2,
    Sn = 3,
    Vn = 4,
    bg = 3,
    _n = (e, n) => ((e.msg = Jp[n]), n),
    tc = e => e * 2 - (e > 4 ? 9 : 0),
    ln = e => {
      let n = e.length;
      for (; --n >= 0;) e[n] = 0;
    },
    vg = e => {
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
    wg = (e, n, t) => ((n << e.hash_shift) ^ t) & e.hash_mask,
    dn = wg,
    We = e => {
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
    Ke = (e, n) => {
      (qp(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, n),
        (e.block_start = e.strstart),
        We(e.strm));
    },
    be = (e, n) => {
      e.pending_buf[e.pending++] = n;
    },
    Oi = (e, n) => {
      ((e.pending_buf[e.pending++] = (n >>> 8) & 255), (e.pending_buf[e.pending++] = n & 255));
    },
    Xo = (e, n, t, i) => {
      let r = e.avail_in;
      return (
        r > i && (r = i),
        r === 0
          ? 0
          : ((e.avail_in -= r),
            n.set(e.input.subarray(e.next_in, e.next_in + r), t),
            e.state.wrap === 1
              ? (e.adler = nc(e.adler, n, r, t))
              : e.state.wrap === 2 && (e.adler = sn(e.adler, n, r, t)),
            (e.next_in += r),
            (e.total_in += r),
            r)
      );
    },
    ic = (e, n) => {
      let t = e.max_chain_length,
        i = e.strstart,
        r,
        o,
        a = e.prev_length,
        s = e.nice_match,
        c = e.strstart > e.w_size - It ? e.strstart - (e.w_size - It) : 0,
        l = e.window,
        f = e.w_mask,
        d = e.prev,
        u = e.strstart + cn,
        h = l[i + a - 1],
        p = l[i + a];
      (e.prev_length >= e.good_match && (t >>= 2), s > e.lookahead && (s = e.lookahead));
      do
        if (
          ((r = n), !(l[r + a] !== p || l[r + a - 1] !== h || l[r] !== l[i] || l[++r] !== l[i + 1]))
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
          if (((o = cn - (u - i)), (i = u - cn), o > a)) {
            if (((e.match_start = n), (a = o), o >= s)) break;
            ((h = l[i + a - 1]), (p = l[i + a]));
          }
        }
      while ((n = d[n & f]) > c && --t !== 0);
      return a <= e.lookahead ? a : e.lookahead;
    },
    jn = e => {
      let n = e.w_size,
        t,
        i,
        r;
      do {
        if (
          ((i = e.window_size - e.lookahead - e.strstart),
          e.strstart >= n + (n - It) &&
            (e.window.set(e.window.subarray(n, n + n - i), 0),
            (e.match_start -= n),
            (e.strstart -= n),
            (e.block_start -= n),
            e.insert > e.strstart && (e.insert = e.strstart),
            vg(e),
            (i += n)),
          e.strm.avail_in === 0)
        )
          break;
        if (
          ((t = Xo(e.strm, e.window, e.strstart + e.lookahead, i)),
          (e.lookahead += t),
          e.lookahead + e.insert >= ue)
        )
          for (
            r = e.strstart - e.insert,
              e.ins_h = e.window[r],
              e.ins_h = dn(e, e.ins_h, e.window[r + 1]);
            e.insert &&
            ((e.ins_h = dn(e, e.ins_h, e.window[r + ue - 1])),
            (e.prev[r & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = r),
            r++,
            e.insert--,
            !(e.lookahead + e.insert < ue));
          );
      } while (e.lookahead < It && e.strm.avail_in !== 0);
    },
    rc = (e, n) => {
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
            i < t && ((i === 0 && n !== rt) || n === un || i !== r + e.strm.avail_in)))
        )
          break;
        ((a = n === rt && i === r + e.strm.avail_in ? 1 : 0),
          jo(e, 0, 0, a),
          (e.pending_buf[e.pending - 4] = i),
          (e.pending_buf[e.pending - 3] = i >> 8),
          (e.pending_buf[e.pending - 2] = ~i),
          (e.pending_buf[e.pending - 1] = ~i >> 8),
          We(e.strm),
          r &&
            (r > i && (r = i),
            e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
            (e.strm.next_out += r),
            (e.strm.avail_out -= r),
            (e.strm.total_out += r),
            (e.block_start += r),
            (i -= r)),
          i &&
            (Xo(e.strm, e.strm.output, e.strm.next_out, i),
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
          ? Vn
          : n !== un && n !== rt && e.strm.avail_in === 0 && e.strstart === e.block_start
            ? Nn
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
                (Xo(e.strm, e.window, e.strstart, o),
                (e.strstart += o),
                (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
              e.high_water < e.strstart && (e.high_water = e.strstart),
              (o = (e.bi_valid + 42) >> 3),
              (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
              (t = o > e.w_size ? e.w_size : o),
              (r = e.strstart - e.block_start),
              (r >= t || ((r || n === rt) && n !== un && e.strm.avail_in === 0 && r <= o)) &&
                ((i = r > o ? o : r),
                (a = n === rt && e.strm.avail_in === 0 && i === r ? 1 : 0),
                jo(e, e.block_start, i, a),
                (e.block_start += i),
                We(e.strm)),
              a ? Sn : Be)
      );
    },
    zo = (e, n) => {
      let t, i;
      for (;;) {
        if (e.lookahead < It) {
          if ((jn(e), e.lookahead < It && n === un)) return Be;
          if (e.lookahead === 0) break;
        }
        if (
          ((t = 0),
          e.lookahead >= ue &&
            ((e.ins_h = dn(e, e.ins_h, e.window[e.strstart + ue - 1])),
            (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          t !== 0 && e.strstart - t <= e.w_size - It && (e.match_length = ic(e, t)),
          e.match_length >= ue)
        )
          if (
            ((i = fn(e, e.strstart - e.match_start, e.match_length - ue)),
            (e.lookahead -= e.match_length),
            e.match_length <= e.max_lazy_match && e.lookahead >= ue)
          ) {
            e.match_length--;
            do
              (e.strstart++,
                (e.ins_h = dn(e, e.ins_h, e.window[e.strstart + ue - 1])),
                (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
                (e.head[e.ins_h] = e.strstart));
            while (--e.match_length !== 0);
            e.strstart++;
          } else
            ((e.strstart += e.match_length),
              (e.match_length = 0),
              (e.ins_h = e.window[e.strstart]),
              (e.ins_h = dn(e, e.ins_h, e.window[e.strstart + 1])));
        else ((i = fn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
        if (i && (Ke(e, !1), e.strm.avail_out === 0)) return Be;
      }
      return (
        (e.insert = e.strstart < ue - 1 ? e.strstart : ue - 1),
        n === rt
          ? (Ke(e, !0), e.strm.avail_out === 0 ? Sn : Vn)
          : e.sym_next && (Ke(e, !1), e.strm.avail_out === 0)
            ? Be
            : Nn
      );
    },
    Bn = (e, n) => {
      let t, i, r;
      for (;;) {
        if (e.lookahead < It) {
          if ((jn(e), e.lookahead < It && n === un)) return Be;
          if (e.lookahead === 0) break;
        }
        if (
          ((t = 0),
          e.lookahead >= ue &&
            ((e.ins_h = dn(e, e.ins_h, e.window[e.strstart + ue - 1])),
            (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          (e.prev_length = e.match_length),
          (e.prev_match = e.match_start),
          (e.match_length = ue - 1),
          t !== 0 &&
            e.prev_length < e.max_lazy_match &&
            e.strstart - t <= e.w_size - It &&
            ((e.match_length = ic(e, t)),
            e.match_length <= 5 &&
              (e.strategy === ig || (e.match_length === ue && e.strstart - e.match_start > 4096)) &&
              (e.match_length = ue - 1)),
          e.prev_length >= ue && e.match_length <= e.prev_length)
        ) {
          ((r = e.strstart + e.lookahead - ue),
            (i = fn(e, e.strstart - 1 - e.prev_match, e.prev_length - ue)),
            (e.lookahead -= e.prev_length - 1),
            (e.prev_length -= 2));
          do
            ++e.strstart <= r &&
              ((e.ins_h = dn(e, e.ins_h, e.window[e.strstart + ue - 1])),
              (t = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
              (e.head[e.ins_h] = e.strstart));
          while (--e.prev_length !== 0);
          if (
            ((e.match_available = 0),
            (e.match_length = ue - 1),
            e.strstart++,
            i && (Ke(e, !1), e.strm.avail_out === 0))
          )
            return Be;
        } else if (e.match_available) {
          if (
            ((i = fn(e, 0, e.window[e.strstart - 1])),
            i && Ke(e, !1),
            e.strstart++,
            e.lookahead--,
            e.strm.avail_out === 0)
          )
            return Be;
        } else ((e.match_available = 1), e.strstart++, e.lookahead--);
      }
      return (
        e.match_available && ((i = fn(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
        (e.insert = e.strstart < ue - 1 ? e.strstart : ue - 1),
        n === rt
          ? (Ke(e, !0), e.strm.avail_out === 0 ? Sn : Vn)
          : e.sym_next && (Ke(e, !1), e.strm.avail_out === 0)
            ? Be
            : Nn
      );
    },
    _g = (e, n) => {
      let t,
        i,
        r,
        o,
        a = e.window;
      for (;;) {
        if (e.lookahead <= cn) {
          if ((jn(e), e.lookahead <= cn && n === un)) return Be;
          if (e.lookahead === 0) break;
        }
        if (
          ((e.match_length = 0),
          e.lookahead >= ue &&
            e.strstart > 0 &&
            ((r = e.strstart - 1), (i = a[r]), i === a[++r] && i === a[++r] && i === a[++r]))
        ) {
          o = e.strstart + cn;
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
          ((e.match_length = cn - (o - r)),
            e.match_length > e.lookahead && (e.match_length = e.lookahead));
        }
        if (
          (e.match_length >= ue
            ? ((t = fn(e, 1, e.match_length - ue)),
              (e.lookahead -= e.match_length),
              (e.strstart += e.match_length),
              (e.match_length = 0))
            : ((t = fn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++),
          t && (Ke(e, !1), e.strm.avail_out === 0))
        )
          return Be;
      }
      return (
        (e.insert = 0),
        n === rt
          ? (Ke(e, !0), e.strm.avail_out === 0 ? Sn : Vn)
          : e.sym_next && (Ke(e, !1), e.strm.avail_out === 0)
            ? Be
            : Nn
      );
    },
    Sg = (e, n) => {
      let t;
      for (;;) {
        if (e.lookahead === 0 && (jn(e), e.lookahead === 0)) {
          if (n === un) return Be;
          break;
        }
        if (
          ((e.match_length = 0),
          (t = fn(e, 0, e.window[e.strstart])),
          e.lookahead--,
          e.strstart++,
          t && (Ke(e, !1), e.strm.avail_out === 0))
        )
          return Be;
      }
      return (
        (e.insert = 0),
        n === rt
          ? (Ke(e, !0), e.strm.avail_out === 0 ? Sn : Vn)
          : e.sym_next && (Ke(e, !1), e.strm.avail_out === 0)
            ? Be
            : Nn
      );
    };
  function xt(e, n, t, i, r) {
    ((this.good_length = e),
      (this.max_lazy = n),
      (this.nice_length = t),
      (this.max_chain = i),
      (this.func = r));
  }
  var Di = [
      new xt(0, 0, 0, 0, rc),
      new xt(4, 4, 8, 4, zo),
      new xt(4, 5, 16, 8, zo),
      new xt(4, 6, 32, 32, zo),
      new xt(4, 4, 16, 16, Bn),
      new xt(8, 16, 32, 32, Bn),
      new xt(8, 16, 128, 128, Bn),
      new xt(8, 32, 128, 256, Bn),
      new xt(32, 128, 258, 1024, Bn),
      new xt(32, 258, 258, 4096, Bn),
    ],
    xg = e => {
      ((e.window_size = 2 * e.w_size),
        ln(e.head),
        (e.max_lazy_match = Di[e.level].max_lazy),
        (e.good_match = Di[e.level].good_length),
        (e.nice_match = Di[e.level].nice_length),
        (e.max_chain_length = Di[e.level].max_chain),
        (e.strstart = 0),
        (e.block_start = 0),
        (e.lookahead = 0),
        (e.insert = 0),
        (e.match_length = e.prev_length = ue - 1),
        (e.match_available = 0),
        (e.ins_h = 0));
    };
  function kg() {
    ((this.strm = null),
      (this.status = 0),
      (this.pending_buf = null),
      (this.pending_buf_size = 0),
      (this.pending_out = 0),
      (this.pending = 0),
      (this.wrap = 0),
      (this.gzhead = null),
      (this.gzindex = 0),
      (this.method = ur),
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
      (this.dyn_ltree = new Uint16Array(gg * 2)),
      (this.dyn_dtree = new Uint16Array((2 * hg + 1) * 2)),
      (this.bl_tree = new Uint16Array((2 * pg + 1) * 2)),
      ln(this.dyn_ltree),
      ln(this.dyn_dtree),
      ln(this.bl_tree),
      (this.l_desc = null),
      (this.d_desc = null),
      (this.bl_desc = null),
      (this.bl_count = new Uint16Array(mg + 1)),
      (this.heap = new Uint16Array(2 * No + 1)),
      ln(this.heap),
      (this.heap_len = 0),
      (this.heap_max = 0),
      (this.depth = new Uint16Array(2 * No + 1)),
      ln(this.depth),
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
  var Fi = e => {
      if (!e) return 1;
      let n = e.state;
      return !n ||
        n.strm !== e ||
        (n.status !== zn &&
          n.status !== Zo &&
          n.status !== Vo &&
          n.status !== Go &&
          n.status !== $o &&
          n.status !== Ho &&
          n.status !== wn &&
          n.status !== Ai)
        ? 1
        : 0;
    },
    oc = e => {
      if (Fi(e)) return _n(e, kt);
      ((e.total_in = e.total_out = 0), (e.data_type = sg));
      let n = e.state;
      return (
        (n.pending = 0),
        (n.pending_out = 0),
        n.wrap < 0 && (n.wrap = -n.wrap),
        (n.status = n.wrap === 2 ? Zo : n.wrap ? zn : wn),
        (e.adler = n.wrap === 2 ? 0 : 1),
        (n.last_flush = -2),
        Kp(n),
        Pe
      );
    },
    ac = e => {
      let n = oc(e);
      return (n === Pe && xg(e.state), n);
    },
    Ig = (e, n) => (Fi(e) || e.state.wrap !== 2 ? kt : ((e.state.gzhead = n), Pe)),
    sc = (e, n, t, i, r, o) => {
      if (!e) return kt;
      let a = 1;
      if (
        (n === ng && (n = 6),
        i < 0 ? ((a = 0), (i = -i)) : i > 15 && ((a = 2), (i -= 16)),
        r < 1 ||
          r > lg ||
          t !== ur ||
          i < 8 ||
          i > 15 ||
          n < 0 ||
          n > 9 ||
          o < 0 ||
          o > og ||
          (i === 8 && a !== 1))
      )
        return _n(e, kt);
      i === 8 && (i = 9);
      let s = new kg();
      return (
        (e.state = s),
        (s.strm = e),
        (s.status = zn),
        (s.wrap = a),
        (s.gzhead = null),
        (s.w_bits = i),
        (s.w_size = 1 << s.w_bits),
        (s.w_mask = s.w_size - 1),
        (s.hash_bits = r + 7),
        (s.hash_size = 1 << s.hash_bits),
        (s.hash_mask = s.hash_size - 1),
        (s.hash_shift = ~~((s.hash_bits + ue - 1) / ue)),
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
        ac(e)
      );
    },
    Mg = (e, n) => sc(e, n, ur, cg, fg, ag),
    Cg = (e, n) => {
      if (Fi(e) || n > Ql || n < 0) return e ? _n(e, kt) : kt;
      let t = e.state;
      if (!e.output || (e.avail_in !== 0 && !e.input) || (t.status === Ai && n !== rt))
        return _n(e, e.avail_out === 0 ? Bo : kt);
      let i = t.last_flush;
      if (((t.last_flush = n), t.pending !== 0)) {
        if ((We(e), e.avail_out === 0)) return ((t.last_flush = -1), Pe);
      } else if (e.avail_in === 0 && tc(n) <= tc(i) && n !== rt) return _n(e, Bo);
      if (t.status === Ai && e.avail_in !== 0) return _n(e, Bo);
      if ((t.status === zn && t.wrap === 0 && (t.status = wn), t.status === zn)) {
        let r = (ur + ((t.w_bits - 8) << 4)) << 8,
          o = -1;
        if (
          (t.strategy >= fr || t.level < 2
            ? (o = 0)
            : t.level < 6
              ? (o = 1)
              : t.level === 6
                ? (o = 2)
                : (o = 3),
          (r |= o << 6),
          t.strstart !== 0 && (r |= yg),
          (r += 31 - (r % 31)),
          Oi(t, r),
          t.strstart !== 0 && (Oi(t, e.adler >>> 16), Oi(t, e.adler & 65535)),
          (e.adler = 1),
          (t.status = wn),
          We(e),
          t.pending !== 0)
        )
          return ((t.last_flush = -1), Pe);
      }
      if (t.status === Zo) {
        if (((e.adler = 0), be(t, 31), be(t, 139), be(t, 8), t.gzhead))
          (be(
            t,
            (t.gzhead.text ? 1 : 0) +
              (t.gzhead.hcrc ? 2 : 0) +
              (t.gzhead.extra ? 4 : 0) +
              (t.gzhead.name ? 8 : 0) +
              (t.gzhead.comment ? 16 : 0)
          ),
            be(t, t.gzhead.time & 255),
            be(t, (t.gzhead.time >> 8) & 255),
            be(t, (t.gzhead.time >> 16) & 255),
            be(t, (t.gzhead.time >> 24) & 255),
            be(t, t.level === 9 ? 2 : t.strategy >= fr || t.level < 2 ? 4 : 0),
            be(t, t.gzhead.os & 255),
            t.gzhead.extra &&
              t.gzhead.extra.length &&
              (be(t, t.gzhead.extra.length & 255), be(t, (t.gzhead.extra.length >> 8) & 255)),
            t.gzhead.hcrc && (e.adler = sn(e.adler, t.pending_buf, t.pending, 0)),
            (t.gzindex = 0),
            (t.status = Vo));
        else if (
          (be(t, 0),
          be(t, 0),
          be(t, 0),
          be(t, 0),
          be(t, 0),
          be(t, t.level === 9 ? 2 : t.strategy >= fr || t.level < 2 ? 4 : 0),
          be(t, bg),
          (t.status = wn),
          We(e),
          t.pending !== 0)
        )
          return ((t.last_flush = -1), Pe);
      }
      if (t.status === Vo) {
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
                (e.adler = sn(e.adler, t.pending_buf, t.pending - r, r)),
              (t.gzindex += s),
              We(e),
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
              (e.adler = sn(e.adler, t.pending_buf, t.pending - r, r)),
            (t.gzindex = 0));
        }
        t.status = Go;
      }
      if (t.status === Go) {
        if (t.gzhead.name) {
          let r = t.pending,
            o;
          do {
            if (t.pending === t.pending_buf_size) {
              if (
                (t.gzhead.hcrc &&
                  t.pending > r &&
                  (e.adler = sn(e.adler, t.pending_buf, t.pending - r, r)),
                We(e),
                t.pending !== 0)
              )
                return ((t.last_flush = -1), Pe);
              r = 0;
            }
            (t.gzindex < t.gzhead.name.length
              ? (o = t.gzhead.name.charCodeAt(t.gzindex++) & 255)
              : (o = 0),
              be(t, o));
          } while (o !== 0);
          (t.gzhead.hcrc &&
            t.pending > r &&
            (e.adler = sn(e.adler, t.pending_buf, t.pending - r, r)),
            (t.gzindex = 0));
        }
        t.status = $o;
      }
      if (t.status === $o) {
        if (t.gzhead.comment) {
          let r = t.pending,
            o;
          do {
            if (t.pending === t.pending_buf_size) {
              if (
                (t.gzhead.hcrc &&
                  t.pending > r &&
                  (e.adler = sn(e.adler, t.pending_buf, t.pending - r, r)),
                We(e),
                t.pending !== 0)
              )
                return ((t.last_flush = -1), Pe);
              r = 0;
            }
            (t.gzindex < t.gzhead.comment.length
              ? (o = t.gzhead.comment.charCodeAt(t.gzindex++) & 255)
              : (o = 0),
              be(t, o));
          } while (o !== 0);
          t.gzhead.hcrc &&
            t.pending > r &&
            (e.adler = sn(e.adler, t.pending_buf, t.pending - r, r));
        }
        t.status = Ho;
      }
      if (t.status === Ho) {
        if (t.gzhead.hcrc) {
          if (t.pending + 2 > t.pending_buf_size && (We(e), t.pending !== 0))
            return ((t.last_flush = -1), Pe);
          (be(t, e.adler & 255), be(t, (e.adler >> 8) & 255), (e.adler = 0));
        }
        if (((t.status = wn), We(e), t.pending !== 0)) return ((t.last_flush = -1), Pe);
      }
      if (e.avail_in !== 0 || t.lookahead !== 0 || (n !== un && t.status !== Ai)) {
        let r =
          t.level === 0
            ? rc(t, n)
            : t.strategy === fr
              ? Sg(t, n)
              : t.strategy === rg
                ? _g(t, n)
                : Di[t.level].func(t, n);
        if (((r === Sn || r === Vn) && (t.status = Ai), r === Be || r === Sn))
          return (e.avail_out === 0 && (t.last_flush = -1), Pe);
        if (
          r === Nn &&
          (n === Qp
            ? Yp(t)
            : n !== Ql &&
              (jo(t, 0, 0, !1),
              n === eg &&
                (ln(t.head),
                t.lookahead === 0 && ((t.strstart = 0), (t.block_start = 0), (t.insert = 0)))),
          We(e),
          e.avail_out === 0)
        )
          return ((t.last_flush = -1), Pe);
      }
      return n !== rt
        ? Pe
        : t.wrap <= 0
          ? ec
          : (t.wrap === 2
              ? (be(t, e.adler & 255),
                be(t, (e.adler >> 8) & 255),
                be(t, (e.adler >> 16) & 255),
                be(t, (e.adler >> 24) & 255),
                be(t, e.total_in & 255),
                be(t, (e.total_in >> 8) & 255),
                be(t, (e.total_in >> 16) & 255),
                be(t, (e.total_in >> 24) & 255))
              : (Oi(t, e.adler >>> 16), Oi(t, e.adler & 65535)),
            We(e),
            t.wrap > 0 && (t.wrap = -t.wrap),
            t.pending !== 0 ? Pe : ec);
    },
    Og = e => {
      if (Fi(e)) return kt;
      let n = e.state.status;
      return ((e.state = null), n === wn ? _n(e, tg) : Pe);
    },
    Ag = (e, n) => {
      let t = n.length;
      if (Fi(e)) return kt;
      let i = e.state,
        r = i.wrap;
      if (r === 2 || (r === 1 && i.status !== zn) || i.lookahead) return kt;
      if ((r === 1 && (e.adler = nc(e.adler, n, t, 0)), (i.wrap = 0), t >= i.w_size)) {
        r === 0 && (ln(i.head), (i.strstart = 0), (i.block_start = 0), (i.insert = 0));
        let c = new Uint8Array(i.w_size);
        (c.set(n.subarray(t - i.w_size, t), 0), (n = c), (t = i.w_size));
      }
      let o = e.avail_in,
        a = e.next_in,
        s = e.input;
      for (e.avail_in = t, e.next_in = 0, e.input = n, jn(i); i.lookahead >= ue;) {
        let c = i.strstart,
          l = i.lookahead - (ue - 1);
        do
          ((i.ins_h = dn(i, i.ins_h, i.window[c + ue - 1])),
            (i.prev[c & i.w_mask] = i.head[i.ins_h]),
            (i.head[i.ins_h] = c),
            c++);
        while (--l);
        ((i.strstart = c), (i.lookahead = ue - 1), jn(i));
      }
      return (
        (i.strstart += i.lookahead),
        (i.block_start = i.strstart),
        (i.insert = i.lookahead),
        (i.lookahead = 0),
        (i.match_length = i.prev_length = ue - 1),
        (i.match_available = 0),
        (e.next_in = a),
        (e.input = s),
        (e.avail_in = o),
        (i.wrap = r),
        Pe
      );
    };
  Mt.exports.deflateInit = Mg;
  Mt.exports.deflateInit2 = sc;
  Mt.exports.deflateReset = ac;
  Mt.exports.deflateResetKeep = oc;
  Mt.exports.deflateSetHeader = Ig;
  Mt.exports.deflate = Cg;
  Mt.exports.deflateEnd = Og;
  Mt.exports.deflateSetDictionary = Ag;
  Mt.exports.deflateInfo = 'pako deflate (from Nodeca project)';
});
var Ko = ge((s2, Wo) => {
  'use strict';
  var Dg = (e, n) => Object.prototype.hasOwnProperty.call(e, n);
  Wo.exports.assign = function (e) {
    let n = Array.prototype.slice.call(arguments, 1);
    for (; n.length;) {
      let t = n.shift();
      if (t) {
        if (typeof t != 'object') throw new TypeError(t + 'must be non-object');
        for (let i in t) Dg(t, i) && (e[i] = t[i]);
      }
    }
    return e;
  };
  Wo.exports.flattenChunks = e => {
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
var qo = ge((l2, dr) => {
  'use strict';
  var cc = !0;
  try {
    String.fromCharCode.apply(null, new Uint8Array(1));
  } catch {
    cc = !1;
  }
  var Ei = new Uint8Array(256);
  for (let e = 0; e < 256; e++)
    Ei[e] = e >= 252 ? 6 : e >= 248 ? 5 : e >= 240 ? 4 : e >= 224 ? 3 : e >= 192 ? 2 : 1;
  Ei[254] = Ei[254] = 1;
  dr.exports.string2buf = e => {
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
  var Fg = (e, n) => {
    if (n < 65534 && e.subarray && cc)
      return String.fromCharCode.apply(null, e.length === n ? e : e.subarray(0, n));
    let t = '';
    for (let i = 0; i < n; i++) t += String.fromCharCode(e[i]);
    return t;
  };
  dr.exports.buf2string = (e, n) => {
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
      let s = Ei[a];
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
    return Fg(o, r);
  };
  dr.exports.utf8border = (e, n) => {
    ((n = n || e.length), n > e.length && (n = e.length));
    let t = n - 1;
    for (; t >= 0 && (e[t] & 192) === 128;) t--;
    return t < 0 || t === 0 ? n : t + Ei[e[t]] > n ? t : n;
  };
});
var Yo = ge((c2, fc) => {
  'use strict';
  function Eg() {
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
  fc.exports = Eg;
});
var pc = ge((f2, Gn) => {
  'use strict';
  var Li = lc(),
    uc = Ko(),
    dc = qo(),
    Jo = cr(),
    Lg = Yo(),
    hc = Object.prototype.toString,
    {
      Z_NO_FLUSH: Pg,
      Z_SYNC_FLUSH: Ug,
      Z_FULL_FLUSH: Tg,
      Z_FINISH: Rg,
      Z_OK: hr,
      Z_STREAM_END: Bg,
      Z_DEFAULT_COMPRESSION: zg,
      Z_DEFAULT_STRATEGY: jg,
      Z_DEFLATED: Ng,
    } = an();
  function Pi(e) {
    this.options = uc.assign(
      { level: zg, method: Ng, chunkSize: 16384, windowBits: 15, memLevel: 8, strategy: jg },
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
      (this.strm = new Lg()),
      (this.strm.avail_out = 0));
    let t = Li.deflateInit2(this.strm, n.level, n.method, n.windowBits, n.memLevel, n.strategy);
    if (t !== hr) throw new Error(Jo[t]);
    if ((n.header && Li.deflateSetHeader(this.strm, n.header), n.dictionary)) {
      let i;
      if (
        (typeof n.dictionary == 'string'
          ? (i = dc.string2buf(n.dictionary))
          : hc.call(n.dictionary) === '[object ArrayBuffer]'
            ? (i = new Uint8Array(n.dictionary))
            : (i = n.dictionary),
        (t = Li.deflateSetDictionary(this.strm, i)),
        t !== hr)
      )
        throw new Error(Jo[t]);
      this._dict_set = !0;
    }
  }
  Pi.prototype.push = function (e, n) {
    let t = this.strm,
      i = this.options.chunkSize,
      r,
      o;
    if (this.ended) return !1;
    for (
      n === ~~n ? (o = n) : (o = n === !0 ? Rg : Pg),
        typeof e == 'string'
          ? (t.input = dc.string2buf(e))
          : hc.call(e) === '[object ArrayBuffer]'
            ? (t.input = new Uint8Array(e))
            : (t.input = e),
        t.next_in = 0,
        t.avail_in = t.input.length;
      ;
    ) {
      if (
        (t.avail_out === 0 && ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
        (o === Ug || o === Tg) && t.avail_out <= 6)
      ) {
        (this.onData(t.output.subarray(0, t.next_out)), (t.avail_out = 0));
        continue;
      }
      if (((r = Li.deflate(t, o)), r === Bg))
        return (
          t.next_out > 0 && this.onData(t.output.subarray(0, t.next_out)),
          (r = Li.deflateEnd(this.strm)),
          this.onEnd(r),
          (this.ended = !0),
          r === hr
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
  Pi.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  Pi.prototype.onEnd = function (e) {
    (e === hr && (this.result = uc.flattenChunks(this.chunks)),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function Qo(e, n) {
    let t = new Pi(n);
    if ((t.push(e, !0), t.err)) throw t.msg || Jo[t.err];
    return t.result;
  }
  function Vg(e, n) {
    return ((n = n || {}), (n.raw = !0), Qo(e, n));
  }
  function Gg(e, n) {
    return ((n = n || {}), (n.gzip = !0), Qo(e, n));
  }
  Gn.exports.Deflate = Pi;
  Gn.exports.deflate = Qo;
  Gn.exports.deflateRaw = Vg;
  Gn.exports.gzip = Gg;
  Gn.exports.constants = an();
});
var mc = ge((u2, gc) => {
  'use strict';
  gc.exports = function (n, t) {
    let i,
      r,
      o,
      a,
      s,
      c,
      l,
      f,
      d,
      u,
      h,
      p,
      g,
      b,
      m,
      _,
      v,
      y,
      M,
      O,
      S,
      I,
      C,
      F,
      L = n.state;
    ((i = n.next_in),
      (C = n.input),
      (r = i + (n.avail_in - 5)),
      (o = n.next_out),
      (F = n.output),
      (a = o - (t - n.avail_out)),
      (s = o + (n.avail_out - 257)),
      (c = L.dmax),
      (l = L.wsize),
      (f = L.whave),
      (d = L.wnext),
      (u = L.window),
      (h = L.hold),
      (p = L.bits),
      (g = L.lencode),
      (b = L.distcode),
      (m = (1 << L.lenbits) - 1),
      (_ = (1 << L.distbits) - 1));
    e: do {
      (p < 15 && ((h += C[i++] << p), (p += 8), (h += C[i++] << p), (p += 8)), (v = g[h & m]));
      t: for (;;) {
        if (((y = v >>> 24), (h >>>= y), (p -= y), (y = (v >>> 16) & 255), y === 0))
          F[o++] = v & 65535;
        else if (y & 16) {
          ((M = v & 65535),
            (y &= 15),
            y &&
              (p < y && ((h += C[i++] << p), (p += 8)),
              (M += h & ((1 << y) - 1)),
              (h >>>= y),
              (p -= y)),
            p < 15 && ((h += C[i++] << p), (p += 8), (h += C[i++] << p), (p += 8)),
            (v = b[h & _]));
          n: for (;;) {
            if (((y = v >>> 24), (h >>>= y), (p -= y), (y = (v >>> 16) & 255), y & 16)) {
              if (
                ((O = v & 65535),
                (y &= 15),
                p < y && ((h += C[i++] << p), (p += 8), p < y && ((h += C[i++] << p), (p += 8))),
                (O += h & ((1 << y) - 1)),
                O > c)
              ) {
                ((n.msg = 'invalid distance too far back'), (L.mode = 16209));
                break e;
              }
              if (((h >>>= y), (p -= y), (y = o - a), O > y)) {
                if (((y = O - y), y > f && L.sane)) {
                  ((n.msg = 'invalid distance too far back'), (L.mode = 16209));
                  break e;
                }
                if (((S = 0), (I = u), d === 0)) {
                  if (((S += l - y), y < M)) {
                    M -= y;
                    do F[o++] = u[S++];
                    while (--y);
                    ((S = o - O), (I = F));
                  }
                } else if (d < y) {
                  if (((S += l + d - y), (y -= d), y < M)) {
                    M -= y;
                    do F[o++] = u[S++];
                    while (--y);
                    if (((S = 0), d < M)) {
                      ((y = d), (M -= y));
                      do F[o++] = u[S++];
                      while (--y);
                      ((S = o - O), (I = F));
                    }
                  }
                } else if (((S += d - y), y < M)) {
                  M -= y;
                  do F[o++] = u[S++];
                  while (--y);
                  ((S = o - O), (I = F));
                }
                for (; M > 2;) ((F[o++] = I[S++]), (F[o++] = I[S++]), (F[o++] = I[S++]), (M -= 3));
                M && ((F[o++] = I[S++]), M > 1 && (F[o++] = I[S++]));
              } else {
                S = o - O;
                do ((F[o++] = F[S++]), (F[o++] = F[S++]), (F[o++] = F[S++]), (M -= 3));
                while (M > 2);
                M && ((F[o++] = F[S++]), M > 1 && (F[o++] = F[S++]));
              }
            } else if ((y & 64) === 0) {
              v = b[(v & 65535) + (h & ((1 << y) - 1))];
              continue n;
            } else {
              ((n.msg = 'invalid distance code'), (L.mode = 16209));
              break e;
            }
            break;
          }
        } else if ((y & 64) === 0) {
          v = g[(v & 65535) + (h & ((1 << y) - 1))];
          continue t;
        } else if (y & 32) {
          L.mode = 16191;
          break e;
        } else {
          ((n.msg = 'invalid literal/length code'), (L.mode = 16209));
          break e;
        }
        break;
      }
    } while (i < r && o < s);
    ((M = p >> 3),
      (i -= M),
      (p -= M << 3),
      (h &= (1 << p) - 1),
      (n.next_in = i),
      (n.next_out = o),
      (n.avail_in = i < r ? 5 + (r - i) : 5 - (i - r)),
      (n.avail_out = o < s ? 257 + (s - o) : 257 - (o - s)),
      (L.hold = h),
      (L.bits = p));
  };
});
var bc = ge((d2, yc) => {
  'use strict';
  var $g = new Uint16Array([
      3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
      163, 195, 227, 258, 0, 0,
    ]),
    Hg = new Uint8Array([
      16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20,
      20, 21, 21, 21, 21, 16, 72, 78,
    ]),
    Xg = new Uint16Array([
      1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
      2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
    ]),
    Zg = new Uint8Array([
      16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26,
      26, 27, 27, 28, 28, 29, 29, 64, 64,
    ]),
    Wg = (e, n, t, i, r, o, a, s) => {
      let c = s.bits,
        l = 0,
        f = 0,
        d = 0,
        u = 0,
        h = 0,
        p = 0,
        g = 0,
        b = 0,
        m = 0,
        _ = 0,
        v,
        y,
        M,
        O,
        S,
        I = null,
        C,
        F = new Uint16Array(16),
        L = new Uint16Array(16),
        R = null,
        z,
        V,
        G;
      for (l = 0; l <= 15; l++) F[l] = 0;
      for (f = 0; f < i; f++) F[n[t + f]]++;
      for (h = c, u = 15; u >= 1 && F[u] === 0; u--);
      if ((h > u && (h = u), u === 0))
        return (
          (r[o++] = (1 << 24) | (64 << 16) | 0),
          (r[o++] = (1 << 24) | (64 << 16) | 0),
          (s.bits = 1),
          0
        );
      for (d = 1; d < u && F[d] === 0; d++);
      for (h < d && (h = d), b = 1, l = 1; l <= 15; l++)
        if (((b <<= 1), (b -= F[l]), b < 0)) return -1;
      if (b > 0 && (e === 0 || u !== 1)) return -1;
      for (L[1] = 0, l = 1; l < 15; l++) L[l + 1] = L[l] + F[l];
      for (f = 0; f < i; f++) n[t + f] !== 0 && (a[L[n[t + f]]++] = f);
      if (
        (e === 0
          ? ((I = R = a), (C = 20))
          : e === 1
            ? ((I = $g), (R = Hg), (C = 257))
            : ((I = Xg), (R = Zg), (C = 0)),
        (_ = 0),
        (f = 0),
        (l = d),
        (S = o),
        (p = h),
        (g = 0),
        (M = -1),
        (m = 1 << h),
        (O = m - 1),
        (e === 1 && m > 852) || (e === 2 && m > 592))
      )
        return 1;
      for (;;) {
        ((z = l - g),
          a[f] + 1 < C
            ? ((V = 0), (G = a[f]))
            : a[f] >= C
              ? ((V = R[a[f] - C]), (G = I[a[f] - C]))
              : ((V = 96), (G = 0)),
          (v = 1 << (l - g)),
          (y = 1 << p),
          (d = y));
        do ((y -= v), (r[S + (_ >> g) + y] = (z << 24) | (V << 16) | G | 0));
        while (y !== 0);
        for (v = 1 << (l - 1); _ & v;) v >>= 1;
        if ((v !== 0 ? ((_ &= v - 1), (_ += v)) : (_ = 0), f++, --F[l] === 0)) {
          if (l === u) break;
          l = n[t + a[f]];
        }
        if (l > h && (_ & O) !== M) {
          for (
            g === 0 && (g = h), S += d, p = l - g, b = 1 << p;
            p + g < u && ((b -= F[p + g]), !(b <= 0));
          )
            (p++, (b <<= 1));
          if (((m += 1 << p), (e === 1 && m > 852) || (e === 2 && m > 592))) return 1;
          ((M = _ & O), (r[M] = (h << 24) | (p << 16) | (S - o) | 0));
        }
      }
      return (_ !== 0 && (r[S + _] = ((l - g) << 24) | (64 << 16) | 0), (s.bits = h), 0);
    };
  yc.exports = Wg;
});
var Qc = ge((h2, ht) => {
  'use strict';
  var oa = To(),
    Ct = Ro(),
    Kg = mc(),
    Ui = bc(),
    qg = 0,
    $c = 1,
    Hc = 2,
    {
      Z_FINISH: vc,
      Z_BLOCK: Yg,
      Z_TREES: pr,
      Z_OK: xn,
      Z_STREAM_END: Jg,
      Z_NEED_DICT: Qg,
      Z_STREAM_ERROR: ot,
      Z_DATA_ERROR: Xc,
      Z_MEM_ERROR: aa,
      Z_BUF_ERROR: em,
      Z_DEFLATED: wc,
    } = an(),
    br = 16180,
    _c = 16181,
    Sc = 16182,
    xc = 16183,
    kc = 16184,
    Ic = 16185,
    Mc = 16186,
    Cc = 16187,
    Oc = 16188,
    Ac = 16189,
    yr = 16190,
    Ht = 16191,
    ea = 16192,
    Dc = 16193,
    ta = 16194,
    Fc = 16195,
    Ec = 16196,
    Lc = 16197,
    Pc = 16198,
    gr = 16199,
    mr = 16200,
    Uc = 16201,
    Tc = 16202,
    Rc = 16203,
    Bc = 16204,
    zc = 16205,
    na = 16206,
    jc = 16207,
    Nc = 16208,
    Me = 16209,
    sa = 16210,
    Zc = 16211,
    tm = 852,
    nm = 592,
    im = 15,
    rm = im,
    Vc = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24);
  function om() {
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
  var kn = e => {
      if (!e) return 1;
      let n = e.state;
      return !n || n.strm !== e || n.mode < br || n.mode > Zc ? 1 : 0;
    },
    Wc = e => {
      if (kn(e)) return ot;
      let n = e.state;
      return (
        (e.total_in = e.total_out = n.total = 0),
        (e.msg = ''),
        n.wrap && (e.adler = n.wrap & 1),
        (n.mode = br),
        (n.last = 0),
        (n.havedict = 0),
        (n.flags = -1),
        (n.dmax = 32768),
        (n.head = null),
        (n.hold = 0),
        (n.bits = 0),
        (n.lencode = n.lendyn = new Int32Array(tm)),
        (n.distcode = n.distdyn = new Int32Array(nm)),
        (n.sane = 1),
        (n.back = -1),
        xn
      );
    },
    Kc = e => {
      if (kn(e)) return ot;
      let n = e.state;
      return ((n.wsize = 0), (n.whave = 0), (n.wnext = 0), Wc(e));
    },
    qc = (e, n) => {
      let t;
      if (kn(e)) return ot;
      let i = e.state;
      return (
        n < 0 ? ((t = 0), (n = -n)) : ((t = (n >> 4) + 5), n < 48 && (n &= 15)),
        n && (n < 8 || n > 15)
          ? ot
          : (i.window !== null && i.wbits !== n && (i.window = null),
            (i.wrap = t),
            (i.wbits = n),
            Kc(e))
      );
    },
    Yc = (e, n) => {
      if (!e) return ot;
      let t = new om();
      ((e.state = t), (t.strm = e), (t.window = null), (t.mode = br));
      let i = qc(e, n);
      return (i !== xn && (e.state = null), i);
    },
    am = e => Yc(e, rm),
    Gc = !0,
    ia,
    ra,
    sm = e => {
      if (Gc) {
        ((ia = new Int32Array(512)), (ra = new Int32Array(32)));
        let n = 0;
        for (; n < 144;) e.lens[n++] = 8;
        for (; n < 256;) e.lens[n++] = 9;
        for (; n < 280;) e.lens[n++] = 7;
        for (; n < 288;) e.lens[n++] = 8;
        for (Ui($c, e.lens, 0, 288, ia, 0, e.work, { bits: 9 }), n = 0; n < 32;) e.lens[n++] = 5;
        (Ui(Hc, e.lens, 0, 32, ra, 0, e.work, { bits: 5 }), (Gc = !1));
      }
      ((e.lencode = ia), (e.lenbits = 9), (e.distcode = ra), (e.distbits = 5));
    },
    Jc = (e, n, t, i) => {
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
    lm = (e, n) => {
      let t,
        i,
        r,
        o,
        a,
        s,
        c,
        l,
        f,
        d,
        u,
        h,
        p,
        g,
        b = 0,
        m,
        _,
        v,
        y,
        M,
        O,
        S,
        I,
        C = new Uint8Array(4),
        F,
        L,
        R = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
      if (kn(e) || !e.output || (!e.input && e.avail_in !== 0)) return ot;
      ((t = e.state),
        t.mode === Ht && (t.mode = ea),
        (a = e.next_out),
        (r = e.output),
        (c = e.avail_out),
        (o = e.next_in),
        (i = e.input),
        (s = e.avail_in),
        (l = t.hold),
        (f = t.bits),
        (d = s),
        (u = c),
        (I = xn));
      e: for (;;)
        switch (t.mode) {
          case br:
            if (t.wrap === 0) {
              t.mode = ea;
              break;
            }
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (t.wrap & 2 && l === 35615) {
              (t.wbits === 0 && (t.wbits = 15),
                (t.check = 0),
                (C[0] = l & 255),
                (C[1] = (l >>> 8) & 255),
                (t.check = Ct(t.check, C, 2, 0)),
                (l = 0),
                (f = 0),
                (t.mode = _c));
              break;
            }
            if (
              (t.head && (t.head.done = !1), !(t.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)
            ) {
              ((e.msg = 'incorrect header check'), (t.mode = Me));
              break;
            }
            if ((l & 15) !== wc) {
              ((e.msg = 'unknown compression method'), (t.mode = Me));
              break;
            }
            if (
              ((l >>>= 4),
              (f -= 4),
              (S = (l & 15) + 8),
              t.wbits === 0 && (t.wbits = S),
              S > 15 || S > t.wbits)
            ) {
              ((e.msg = 'invalid window size'), (t.mode = Me));
              break;
            }
            ((t.dmax = 1 << t.wbits),
              (t.flags = 0),
              (e.adler = t.check = 1),
              (t.mode = l & 512 ? Ac : Ht),
              (l = 0),
              (f = 0));
            break;
          case _c:
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (((t.flags = l), (t.flags & 255) !== wc)) {
              ((e.msg = 'unknown compression method'), (t.mode = Me));
              break;
            }
            if (t.flags & 57344) {
              ((e.msg = 'unknown header flags set'), (t.mode = Me));
              break;
            }
            (t.head && (t.head.text = (l >> 8) & 1),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (t.check = Ct(t.check, C, 2, 0))),
              (l = 0),
              (f = 0),
              (t.mode = Sc));
          case Sc:
            for (; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            (t.head && (t.head.time = l),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((C[0] = l & 255),
                (C[1] = (l >>> 8) & 255),
                (C[2] = (l >>> 16) & 255),
                (C[3] = (l >>> 24) & 255),
                (t.check = Ct(t.check, C, 4, 0))),
              (l = 0),
              (f = 0),
              (t.mode = xc));
          case xc:
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            (t.head && ((t.head.xflags = l & 255), (t.head.os = l >> 8)),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (t.check = Ct(t.check, C, 2, 0))),
              (l = 0),
              (f = 0),
              (t.mode = kc));
          case kc:
            if (t.flags & 1024) {
              for (; f < 16;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.length = l),
                t.head && (t.head.extra_len = l),
                t.flags & 512 &&
                  t.wrap & 4 &&
                  ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (t.check = Ct(t.check, C, 2, 0))),
                (l = 0),
                (f = 0));
            } else t.head && (t.head.extra = null);
            t.mode = Ic;
          case Ic:
            if (
              t.flags & 1024 &&
              ((h = t.length),
              h > s && (h = s),
              h &&
                (t.head &&
                  ((S = t.head.extra_len - t.length),
                  t.head.extra || (t.head.extra = new Uint8Array(t.head.extra_len)),
                  t.head.extra.set(i.subarray(o, o + h), S)),
                t.flags & 512 && t.wrap & 4 && (t.check = Ct(t.check, i, h, o)),
                (s -= h),
                (o += h),
                (t.length -= h)),
              t.length)
            )
              break e;
            ((t.length = 0), (t.mode = Mc));
          case Mc:
            if (t.flags & 2048) {
              if (s === 0) break e;
              h = 0;
              do
                ((S = i[o + h++]),
                  t.head && S && t.length < 65536 && (t.head.name += String.fromCharCode(S)));
              while (S && h < s);
              if (
                (t.flags & 512 && t.wrap & 4 && (t.check = Ct(t.check, i, h, o)),
                (s -= h),
                (o += h),
                S)
              )
                break e;
            } else t.head && (t.head.name = null);
            ((t.length = 0), (t.mode = Cc));
          case Cc:
            if (t.flags & 4096) {
              if (s === 0) break e;
              h = 0;
              do
                ((S = i[o + h++]),
                  t.head && S && t.length < 65536 && (t.head.comment += String.fromCharCode(S)));
              while (S && h < s);
              if (
                (t.flags & 512 && t.wrap & 4 && (t.check = Ct(t.check, i, h, o)),
                (s -= h),
                (o += h),
                S)
              )
                break e;
            } else t.head && (t.head.comment = null);
            t.mode = Oc;
          case Oc:
            if (t.flags & 512) {
              for (; f < 16;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              if (t.wrap & 4 && l !== (t.check & 65535)) {
                ((e.msg = 'header crc mismatch'), (t.mode = Me));
                break;
              }
              ((l = 0), (f = 0));
            }
            (t.head && ((t.head.hcrc = (t.flags >> 9) & 1), (t.head.done = !0)),
              (e.adler = t.check = 0),
              (t.mode = Ht));
            break;
          case Ac:
            for (; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((e.adler = t.check = Vc(l)), (l = 0), (f = 0), (t.mode = yr));
          case yr:
            if (t.havedict === 0)
              return (
                (e.next_out = a),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = s),
                (t.hold = l),
                (t.bits = f),
                Qg
              );
            ((e.adler = t.check = 1), (t.mode = Ht));
          case Ht:
            if (n === Yg || n === pr) break e;
          case ea:
            if (t.last) {
              ((l >>>= f & 7), (f -= f & 7), (t.mode = na));
              break;
            }
            for (; f < 3;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            switch (((t.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
              case 0:
                t.mode = Dc;
                break;
              case 1:
                if ((sm(t), (t.mode = gr), n === pr)) {
                  ((l >>>= 2), (f -= 2));
                  break e;
                }
                break;
              case 2:
                t.mode = Ec;
                break;
              case 3:
                ((e.msg = 'invalid block type'), (t.mode = Me));
            }
            ((l >>>= 2), (f -= 2));
            break;
          case Dc:
            for (l >>>= f & 7, f -= f & 7; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
              ((e.msg = 'invalid stored block lengths'), (t.mode = Me));
              break;
            }
            if (((t.length = l & 65535), (l = 0), (f = 0), (t.mode = ta), n === pr)) break e;
          case ta:
            t.mode = Fc;
          case Fc:
            if (((h = t.length), h)) {
              if ((h > s && (h = s), h > c && (h = c), h === 0)) break e;
              (r.set(i.subarray(o, o + h), a),
                (s -= h),
                (o += h),
                (c -= h),
                (a += h),
                (t.length -= h));
              break;
            }
            t.mode = Ht;
            break;
          case Ec:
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
              ((e.msg = 'too many length or distance symbols'), (t.mode = Me));
              break;
            }
            ((t.have = 0), (t.mode = Lc));
          case Lc:
            for (; t.have < t.ncode;) {
              for (; f < 3;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.lens[R[t.have++]] = l & 7), (l >>>= 3), (f -= 3));
            }
            for (; t.have < 19;) t.lens[R[t.have++]] = 0;
            if (
              ((t.lencode = t.lendyn),
              (t.lenbits = 7),
              (F = { bits: t.lenbits }),
              (I = Ui(qg, t.lens, 0, 19, t.lencode, 0, t.work, F)),
              (t.lenbits = F.bits),
              I)
            ) {
              ((e.msg = 'invalid code lengths set'), (t.mode = Me));
              break;
            }
            ((t.have = 0), (t.mode = Pc));
          case Pc:
            for (; t.have < t.nlen + t.ndist;) {
              for (
                ;
                (b = t.lencode[l & ((1 << t.lenbits) - 1)]),
                  (m = b >>> 24),
                  (_ = (b >>> 16) & 255),
                  (v = b & 65535),
                  !(m <= f);
              ) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              if (v < 16) ((l >>>= m), (f -= m), (t.lens[t.have++] = v));
              else {
                if (v === 16) {
                  for (L = m + 2; f < L;) {
                    if (s === 0) break e;
                    (s--, (l += i[o++] << f), (f += 8));
                  }
                  if (((l >>>= m), (f -= m), t.have === 0)) {
                    ((e.msg = 'invalid bit length repeat'), (t.mode = Me));
                    break;
                  }
                  ((S = t.lens[t.have - 1]), (h = 3 + (l & 3)), (l >>>= 2), (f -= 2));
                } else if (v === 17) {
                  for (L = m + 3; f < L;) {
                    if (s === 0) break e;
                    (s--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= m), (f -= m), (S = 0), (h = 3 + (l & 7)), (l >>>= 3), (f -= 3));
                } else {
                  for (L = m + 7; f < L;) {
                    if (s === 0) break e;
                    (s--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= m), (f -= m), (S = 0), (h = 11 + (l & 127)), (l >>>= 7), (f -= 7));
                }
                if (t.have + h > t.nlen + t.ndist) {
                  ((e.msg = 'invalid bit length repeat'), (t.mode = Me));
                  break;
                }
                for (; h--;) t.lens[t.have++] = S;
              }
            }
            if (t.mode === Me) break;
            if (t.lens[256] === 0) {
              ((e.msg = 'invalid code -- missing end-of-block'), (t.mode = Me));
              break;
            }
            if (
              ((t.lenbits = 9),
              (F = { bits: t.lenbits }),
              (I = Ui($c, t.lens, 0, t.nlen, t.lencode, 0, t.work, F)),
              (t.lenbits = F.bits),
              I)
            ) {
              ((e.msg = 'invalid literal/lengths set'), (t.mode = Me));
              break;
            }
            if (
              ((t.distbits = 6),
              (t.distcode = t.distdyn),
              (F = { bits: t.distbits }),
              (I = Ui(Hc, t.lens, t.nlen, t.ndist, t.distcode, 0, t.work, F)),
              (t.distbits = F.bits),
              I)
            ) {
              ((e.msg = 'invalid distances set'), (t.mode = Me));
              break;
            }
            if (((t.mode = gr), n === pr)) break e;
          case gr:
            t.mode = mr;
          case mr:
            if (s >= 6 && c >= 258) {
              ((e.next_out = a),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = s),
                (t.hold = l),
                (t.bits = f),
                Kg(e, u),
                (a = e.next_out),
                (r = e.output),
                (c = e.avail_out),
                (o = e.next_in),
                (i = e.input),
                (s = e.avail_in),
                (l = t.hold),
                (f = t.bits),
                t.mode === Ht && (t.back = -1));
              break;
            }
            for (
              t.back = 0;
              (b = t.lencode[l & ((1 << t.lenbits) - 1)]),
                (m = b >>> 24),
                (_ = (b >>> 16) & 255),
                (v = b & 65535),
                !(m <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (_ && (_ & 240) === 0) {
              for (
                y = m, M = _, O = v;
                (b = t.lencode[O + ((l & ((1 << (y + M)) - 1)) >> y)]),
                  (m = b >>> 24),
                  (_ = (b >>> 16) & 255),
                  (v = b & 65535),
                  !(y + m <= f);
              ) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= y), (f -= y), (t.back += y));
            }
            if (((l >>>= m), (f -= m), (t.back += m), (t.length = v), _ === 0)) {
              t.mode = zc;
              break;
            }
            if (_ & 32) {
              ((t.back = -1), (t.mode = Ht));
              break;
            }
            if (_ & 64) {
              ((e.msg = 'invalid literal/length code'), (t.mode = Me));
              break;
            }
            ((t.extra = _ & 15), (t.mode = Uc));
          case Uc:
            if (t.extra) {
              for (L = t.extra; f < L;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.length += l & ((1 << t.extra) - 1)),
                (l >>>= t.extra),
                (f -= t.extra),
                (t.back += t.extra));
            }
            ((t.was = t.length), (t.mode = Tc));
          case Tc:
            for (
              ;
              (b = t.distcode[l & ((1 << t.distbits) - 1)]),
                (m = b >>> 24),
                (_ = (b >>> 16) & 255),
                (v = b & 65535),
                !(m <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if ((_ & 240) === 0) {
              for (
                y = m, M = _, O = v;
                (b = t.distcode[O + ((l & ((1 << (y + M)) - 1)) >> y)]),
                  (m = b >>> 24),
                  (_ = (b >>> 16) & 255),
                  (v = b & 65535),
                  !(y + m <= f);
              ) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= y), (f -= y), (t.back += y));
            }
            if (((l >>>= m), (f -= m), (t.back += m), _ & 64)) {
              ((e.msg = 'invalid distance code'), (t.mode = Me));
              break;
            }
            ((t.offset = v), (t.extra = _ & 15), (t.mode = Rc));
          case Rc:
            if (t.extra) {
              for (L = t.extra; f < L;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              ((t.offset += l & ((1 << t.extra) - 1)),
                (l >>>= t.extra),
                (f -= t.extra),
                (t.back += t.extra));
            }
            if (t.offset > t.dmax) {
              ((e.msg = 'invalid distance too far back'), (t.mode = Me));
              break;
            }
            t.mode = Bc;
          case Bc:
            if (c === 0) break e;
            if (((h = u - c), t.offset > h)) {
              if (((h = t.offset - h), h > t.whave && t.sane)) {
                ((e.msg = 'invalid distance too far back'), (t.mode = Me));
                break;
              }
              (h > t.wnext ? ((h -= t.wnext), (p = t.wsize - h)) : (p = t.wnext - h),
                h > t.length && (h = t.length),
                (g = t.window));
            } else ((g = r), (p = a - t.offset), (h = t.length));
            (h > c && (h = c), (c -= h), (t.length -= h));
            do r[a++] = g[p++];
            while (--h);
            t.length === 0 && (t.mode = mr);
            break;
          case zc:
            if (c === 0) break e;
            ((r[a++] = t.length), c--, (t.mode = mr));
            break;
          case na:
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
                    t.flags ? Ct(t.check, r, u, a - u) : oa(t.check, r, u, a - u)),
                (u = c),
                t.wrap & 4 && (t.flags ? l : Vc(l)) !== t.check)
              ) {
                ((e.msg = 'incorrect data check'), (t.mode = Me));
                break;
              }
              ((l = 0), (f = 0));
            }
            t.mode = jc;
          case jc:
            if (t.wrap && t.flags) {
              for (; f < 32;) {
                if (s === 0) break e;
                (s--, (l += i[o++] << f), (f += 8));
              }
              if (t.wrap & 4 && l !== (t.total & 4294967295)) {
                ((e.msg = 'incorrect length check'), (t.mode = Me));
                break;
              }
              ((l = 0), (f = 0));
            }
            t.mode = Nc;
          case Nc:
            I = Jg;
            break e;
          case Me:
            I = Xc;
            break e;
          case sa:
            return aa;
          case Zc:
          default:
            return ot;
        }
      return (
        (e.next_out = a),
        (e.avail_out = c),
        (e.next_in = o),
        (e.avail_in = s),
        (t.hold = l),
        (t.bits = f),
        (t.wsize || (u !== e.avail_out && t.mode < Me && (t.mode < na || n !== vc))) &&
        Jc(e, e.output, e.next_out, u - e.avail_out)
          ? ((t.mode = sa), aa)
          : ((d -= e.avail_in),
            (u -= e.avail_out),
            (e.total_in += d),
            (e.total_out += u),
            (t.total += u),
            t.wrap & 4 &&
              u &&
              (e.adler = t.check =
                t.flags ? Ct(t.check, r, u, e.next_out - u) : oa(t.check, r, u, e.next_out - u)),
            (e.data_type =
              t.bits +
              (t.last ? 64 : 0) +
              (t.mode === Ht ? 128 : 0) +
              (t.mode === gr || t.mode === ta ? 256 : 0)),
            ((d === 0 && u === 0) || n === vc) && I === xn && (I = em),
            I)
      );
    },
    cm = e => {
      if (kn(e)) return ot;
      let n = e.state;
      return (n.window && (n.window = null), (e.state = null), xn);
    },
    fm = (e, n) => {
      if (kn(e)) return ot;
      let t = e.state;
      return (t.wrap & 2) === 0 ? ot : ((t.head = n), (n.done = !1), xn);
    },
    um = (e, n) => {
      let t = n.length,
        i,
        r,
        o;
      return kn(e) || ((i = e.state), i.wrap !== 0 && i.mode !== yr)
        ? ot
        : i.mode === yr && ((r = 1), (r = oa(r, n, t, 0)), r !== i.check)
          ? Xc
          : ((o = Jc(e, n, t, t)), o ? ((i.mode = sa), aa) : ((i.havedict = 1), xn));
    };
  ht.exports.inflateReset = Kc;
  ht.exports.inflateReset2 = qc;
  ht.exports.inflateResetKeep = Wc;
  ht.exports.inflateInit = am;
  ht.exports.inflateInit2 = Yc;
  ht.exports.inflate = lm;
  ht.exports.inflateEnd = cm;
  ht.exports.inflateGetHeader = fm;
  ht.exports.inflateSetDictionary = um;
  ht.exports.inflateInfo = 'pako inflate (from Nodeca project)';
});
var tf = ge((p2, ef) => {
  'use strict';
  function dm() {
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
  ef.exports = dm;
});
var af = ge((g2, $n) => {
  'use strict';
  var Xt = Qc(),
    rf = Ko(),
    fa = qo(),
    ua = cr(),
    hm = Yo(),
    pm = tf(),
    of = Object.prototype.toString,
    {
      Z_NO_FLUSH: gm,
      Z_FINISH: mm,
      Z_OK: Ti,
      Z_STREAM_END: la,
      Z_NEED_DICT: ca,
      Z_STREAM_ERROR: ym,
      Z_DATA_ERROR: nf,
      Z_MEM_ERROR: bm,
    } = an();
  function Ri(e) {
    this.options = rf.assign({ chunkSize: 1024 * 64, windowBits: 15, to: '' }, e || {});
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
      (this.strm = new hm()),
      (this.strm.avail_out = 0));
    let t = Xt.inflateInit2(this.strm, n.windowBits);
    if (t !== Ti) throw new Error(ua[t]);
    if (
      ((this.header = new pm()),
      Xt.inflateGetHeader(this.strm, this.header),
      n.dictionary &&
        (typeof n.dictionary == 'string'
          ? (n.dictionary = fa.string2buf(n.dictionary))
          : of.call(n.dictionary) === '[object ArrayBuffer]' &&
            (n.dictionary = new Uint8Array(n.dictionary)),
        n.raw && ((t = Xt.inflateSetDictionary(this.strm, n.dictionary)), t !== Ti)))
    )
      throw new Error(ua[t]);
  }
  Ri.prototype.push = function (e, n) {
    let t = this.strm,
      i = this.options.chunkSize,
      r = this.options.dictionary,
      o,
      a,
      s;
    if (this.ended) return !1;
    for (
      n === ~~n ? (a = n) : (a = n === !0 ? mm : gm),
        of.call(e) === '[object ArrayBuffer]' ? (t.input = new Uint8Array(e)) : (t.input = e),
        t.next_in = 0,
        t.avail_in = t.input.length;
      ;
    ) {
      for (
        t.avail_out === 0 && ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
          o = Xt.inflate(t, a),
          o === ca &&
            r &&
            ((o = Xt.inflateSetDictionary(t, r)),
            o === Ti ? (o = Xt.inflate(t, a)) : o === nf && (o = ca));
        t.avail_in > 0 && o === la && t.state.wrap > 0 && e[t.next_in] !== 0;
      )
        (Xt.inflateReset(t), (o = Xt.inflate(t, a)));
      switch (o) {
        case ym:
        case nf:
        case ca:
        case bm:
          return (this.onEnd(o), (this.ended = !0), !1);
      }
      if (((s = t.avail_out), t.next_out && (t.avail_out === 0 || o === la)))
        if (this.options.to === 'string') {
          let c = fa.utf8border(t.output, t.next_out),
            l = t.next_out - c,
            f = fa.buf2string(t.output, c);
          ((t.next_out = l),
            (t.avail_out = i - l),
            l && t.output.set(t.output.subarray(c, c + l), 0),
            this.onData(f));
        } else
          this.onData(t.output.length === t.next_out ? t.output : t.output.subarray(0, t.next_out));
      if (!(o === Ti && s === 0)) {
        if (o === la) return ((o = Xt.inflateEnd(this.strm)), this.onEnd(o), (this.ended = !0), !0);
        if (t.avail_in === 0) break;
      }
    }
    return !0;
  };
  Ri.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  Ri.prototype.onEnd = function (e) {
    (e === Ti &&
      (this.options.to === 'string'
        ? (this.result = this.chunks.join(''))
        : (this.result = rf.flattenChunks(this.chunks))),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function da(e, n) {
    let t = new Ri(n);
    if ((t.push(e), t.err)) throw t.msg || ua[t.err];
    return t.result;
  }
  function vm(e, n) {
    return ((n = n || {}), (n.raw = !0), da(e, n));
  }
  $n.exports.Inflate = Ri;
  $n.exports.inflate = da;
  $n.exports.inflateRaw = vm;
  $n.exports.ungzip = da;
  $n.exports.constants = an();
});
var vr = ge((m2, Ot) => {
  'use strict';
  var { Deflate: wm, deflate: _m, deflateRaw: Sm, gzip: xm } = pc(),
    { Inflate: km, inflate: Im, inflateRaw: Mm, ungzip: Cm } = af(),
    Om = an();
  Ot.exports.Deflate = wm;
  Ot.exports.deflate = _m;
  Ot.exports.deflateRaw = Sm;
  Ot.exports.gzip = xm;
  Ot.exports.Inflate = km;
  Ot.exports.inflate = Im;
  Ot.exports.inflateRaw = Mm;
  Ot.exports.ungzip = Cm;
  Ot.exports.constants = Om;
});
var sf = ge(ma => {
  'use strict';
  Object.defineProperty(ma, '__esModule', { value: !0 });
  ma.decodeJpeg = Um;
  var Bi = new Int32Array([
      0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27,
      20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58,
      59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
    ]),
    wr = 4017,
    _r = 799,
    Sr = 3406,
    xr = 2276,
    kr = 1567,
    Ir = 3784,
    Hn = 5793,
    Mr = 2896,
    Am = 100,
    ha = 64 * 1024 * 1024,
    pa = 0,
    ga = ha;
  function Xn(e) {
    if (!isFinite(e) || e < 0) throw new Error(`Invalid memory allocation size (${e})`);
    let n = pa + e;
    if (n > ga) {
      let t = Math.ceil((n - ga) / 1024 / 1024);
      throw new Error(`Max memory limit exceeded by at least ${t}MB`);
    }
    pa = n;
  }
  function Dm(e, n) {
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
  function Fm(e, n, t, i, r, o, a, s, c) {
    let l = t.mcusPerLine,
      f = t.progressive,
      d = n,
      u = 0,
      h = 0;
    function p() {
      if (h > 0) return (h--, (u >> h) & 1);
      if (((u = e[n++]), u == 255)) {
        let U = e[n++];
        if (U) throw new Error(`unexpected marker: ${((u << 8) | U).toString(16)}`);
      }
      return ((h = 7), u >>> 7);
    }
    function g(U) {
      if (!U) throw new Error('Missing Huffman table');
      let T = U;
      for (;;) {
        if (((T = T[p()]), typeof T == 'number')) return T;
        if (T === void 0) throw new Error('invalid huffman sequence');
      }
    }
    function b(U) {
      let T = 0;
      for (; U > 0;) ((T = (T << 1) | p()), U--);
      return T;
    }
    function m(U) {
      let T = b(U);
      return T >= 1 << (U - 1) ? T : T + (-1 << U) + 1;
    }
    function _(U, T) {
      let Z = g(U.huffmanTableDC),
        N = Z === 0 ? 0 : m(Z);
      T[0] = U.pred += N;
      let K = 1;
      for (; K < 64;) {
        let ee = g(U.huffmanTableAC),
          q = ee & 15,
          re = ee >> 4;
        if (q === 0) {
          if (re < 15) break;
          K += 16;
          continue;
        }
        K += re;
        let fe = Bi[K];
        ((T[fe] = m(q)), K++);
      }
    }
    function v(U, T) {
      let Z = g(U.huffmanTableDC),
        N = Z === 0 ? 0 : m(Z) << c;
      T[0] = U.pred += N;
    }
    function y(U, T) {
      T[0] |= p() << c;
    }
    let M = 0;
    function O(U, T) {
      if (M > 0) {
        M--;
        return;
      }
      let Z = o,
        N = a;
      for (; Z <= N;) {
        let K = g(U.huffmanTableAC),
          ee = K & 15,
          q = K >> 4;
        if (ee === 0) {
          if (q < 15) {
            M = b(q) + (1 << q) - 1;
            break;
          }
          Z += 16;
          continue;
        }
        Z += q;
        let re = Bi[Z];
        ((T[re] = m(ee) * (1 << c)), Z++);
      }
    }
    let S = 0,
      I = 0;
    function C(U, T) {
      let Z = o,
        N = a,
        K = 0;
      for (; Z <= N;) {
        let ee = Bi[Z],
          q = T[ee] < 0 ? -1 : 1;
        switch (S) {
          case 0:
            let re = g(U.huffmanTableAC),
              fe = re & 15;
            if (((K = re >> 4), fe === 0))
              K < 15 ? ((M = b(K) + (1 << K)), (S = 4)) : ((K = 16), (S = 1));
            else {
              if (fe !== 1) throw new Error('invalid ACn encoding');
              ((I = m(fe)), (S = K ? 2 : 3));
            }
            continue;
          case 1:
          case 2:
            T[ee] ? (T[ee] += (p() << c) * q) : (K--, K === 0 && (S = S == 2 ? 3 : 0));
            break;
          case 3:
            T[ee] ? (T[ee] += (p() << c) * q) : ((T[ee] = I << c), (S = 0));
            break;
          case 4:
            T[ee] && (T[ee] += (p() << c) * q);
            break;
        }
        Z++;
      }
      S === 4 && (M--, M === 0 && (S = 0));
    }
    function F(U, T, Z, N, K) {
      let ee = (Z / l) | 0,
        q = Z % l,
        re = ee * U.v + N,
        fe = q * U.h + K;
      U.blocks[re] !== void 0 && T(U, U.blocks[re][fe]);
    }
    function L(U, T, Z) {
      let N = (Z / U.blocksPerLine) | 0,
        K = Z % U.blocksPerLine;
      U.blocks[N] !== void 0 && T(U, U.blocks[N][K]);
    }
    let R = i.length,
      z,
      V;
    f ? (o === 0 ? (V = s === 0 ? v : y) : (V = s === 0 ? O : C)) : (V = _);
    let G = 0,
      J;
    if (
      (R == 1 ? (J = i[0].blocksPerLine * i[0].blocksPerColumn) : (J = l * t.mcusPerColumn),
      !isFinite(J) || J < 0)
    )
      throw new Error('Invalid number of MCUs');
    r || (r = J);
    let Q, ce, B;
    for (; G < J;) {
      for (let U = 0; U < R; U++) i[U].pred = 0;
      if (((M = 0), R == 1)) {
        z = i[0];
        for (let U = 0; U < r && (L(z, V, G), G++, G !== J); U++);
      } else
        for (let U = 0; U < r; U++) {
          for (let T = 0; T < R; T++) {
            ((z = i[T]), (Q = z.h), (ce = z.v));
            for (let Z = 0; Z < ce; Z++) for (let N = 0; N < Q; N++) F(z, V, G, Z, N);
          }
          if ((G++, G === J)) break;
        }
      if (G === J)
        do {
          if (e[n] === 255 && e[n + 1] !== 0) break;
          n += 1;
        } while (n < e.length - 2);
      if (((h = 0), (B = (e[n] << 8) | e[n + 1]), B < 65280))
        throw new Error('marker was not found');
      if (B >= 65488 && B <= 65495) n += 2;
      else break;
    }
    return n - d;
  }
  function Em(e) {
    let n = [],
      t = e.blocksPerLine,
      i = e.blocksPerColumn,
      r = t << 3,
      o = new Int32Array(64),
      a = new Uint8Array(64);
    function s(c, l, f) {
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
          let I = (Hn * u[0 + p] + 512) >> 10;
          ((u[0 + p] = I),
            (u[1 + p] = I),
            (u[2 + p] = I),
            (u[3 + p] = I),
            (u[4 + p] = I),
            (u[5 + p] = I),
            (u[6 + p] = I),
            (u[7 + p] = I));
          continue;
        }
        let g = (Hn * u[0 + p] + 128) >> 8,
          b = (Hn * u[4 + p] + 128) >> 8,
          m = u[2 + p],
          _ = u[6 + p],
          v = (Mr * (u[1 + p] - u[7 + p]) + 128) >> 8,
          y = (Mr * (u[1 + p] + u[7 + p]) + 128) >> 8,
          M = u[3 + p] << 4,
          O = u[5 + p] << 4,
          S = (g - b + 1) >> 1;
        ((g = (g + b + 1) >> 1),
          (b = S),
          (S = (m * Ir + _ * kr + 128) >> 8),
          (m = (m * kr - _ * Ir + 128) >> 8),
          (_ = S),
          (S = (v - O + 1) >> 1),
          (v = (v + O + 1) >> 1),
          (O = S),
          (S = (y + M + 1) >> 1),
          (M = (y - M + 1) >> 1),
          (y = S),
          (S = (g - _ + 1) >> 1),
          (g = (g + _ + 1) >> 1),
          (_ = S),
          (S = (b - m + 1) >> 1),
          (b = (b + m + 1) >> 1),
          (m = S),
          (S = (v * xr + y * Sr + 2048) >> 12),
          (v = (v * Sr - y * xr + 2048) >> 12),
          (y = S),
          (S = (M * _r + O * wr + 2048) >> 12),
          (M = (M * wr - O * _r + 2048) >> 12),
          (O = S),
          (u[0 + p] = g + y),
          (u[7 + p] = g - y),
          (u[1 + p] = b + O),
          (u[6 + p] = b - O),
          (u[2 + p] = m + M),
          (u[5 + p] = m - M),
          (u[3 + p] = _ + v),
          (u[4 + p] = _ - v));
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
          let I = (Hn * f[h + 0] + 8192) >> 14;
          ((u[0 + p] = I),
            (u[8 + p] = I),
            (u[16 + p] = I),
            (u[24 + p] = I),
            (u[32 + p] = I),
            (u[40 + p] = I),
            (u[48 + p] = I),
            (u[56 + p] = I));
          continue;
        }
        let g = (Hn * u[0 + p] + 2048) >> 12,
          b = (Hn * u[32 + p] + 2048) >> 12,
          m = u[16 + p],
          _ = u[48 + p],
          v = (Mr * (u[8 + p] - u[56 + p]) + 2048) >> 12,
          y = (Mr * (u[8 + p] + u[56 + p]) + 2048) >> 12,
          M = u[24 + p],
          O = u[40 + p],
          S = (g - b + 1) >> 1;
        ((g = (g + b + 1) >> 1),
          (b = S),
          (S = (m * Ir + _ * kr + 2048) >> 12),
          (m = (m * kr - _ * Ir + 2048) >> 12),
          (_ = S),
          (S = (v - O + 1) >> 1),
          (v = (v + O + 1) >> 1),
          (O = S),
          (S = (y + M + 1) >> 1),
          (M = (y - M + 1) >> 1),
          (y = S),
          (S = (g - _ + 1) >> 1),
          (g = (g + _ + 1) >> 1),
          (_ = S),
          (S = (b - m + 1) >> 1),
          (b = (b + m + 1) >> 1),
          (m = S),
          (S = (v * xr + y * Sr + 2048) >> 12),
          (v = (v * Sr - y * xr + 2048) >> 12),
          (y = S),
          (S = (M * _r + O * wr + 2048) >> 12),
          (M = (M * wr - O * _r + 2048) >> 12),
          (O = S),
          (u[0 + p] = g + y),
          (u[56 + p] = g - y),
          (u[8 + p] = b + O),
          (u[48 + p] = b - O),
          (u[16 + p] = m + M),
          (u[40 + p] = m - M),
          (u[24 + p] = _ + v),
          (u[32 + p] = _ - v));
      }
      for (let h = 0; h < 64; ++h) {
        let p = 128 + ((u[h] + 8) >> 4);
        l[h] = p < 0 ? 0 : p > 255 ? 255 : p;
      }
    }
    Xn(r * i * 8);
    for (let c = 0; c < i; c++) {
      let l = c << 3;
      for (let f = 0; f < 8; f++) n.push(new Uint8Array(r));
      for (let f = 0; f < t; f++) {
        s(e.blocks[c][f], a, o);
        let d = 0,
          u = f << 3;
        for (let h = 0; h < 8; h++) {
          let p = n[l + h];
          for (let g = 0; g < 8; g++) p[u + g] = a[d++];
        }
      }
    }
    return n;
  }
  function Zt(e) {
    return e < 0 ? 0 : e > 255 ? 255 : e;
  }
  function Lm(e) {
    let n = {
        width: 0,
        height: 0,
        adobe: void 0,
        components: [],
        exifBuffer: void 0,
        jfif: void 0,
      },
      t = Am * 1e3 * 1e3,
      i = 0;
    function r() {
      let m = (e[i] << 8) | e[i + 1];
      return ((i += 2), m);
    }
    function o() {
      let m = r(),
        _ = e.subarray(i, i + m - 2);
      return ((i += _.length), _);
    }
    function a(m) {
      let _ = 0,
        v = 0;
      for (let O in m.components)
        if (m.components.hasOwnProperty(O)) {
          let S = m.components[O];
          (_ < S.h && (_ = S.h), v < S.v && (v = S.v));
        }
      let y = Math.ceil(m.samplesPerLine / 8 / _),
        M = Math.ceil(m.scanLines / 8 / v);
      for (let O in m.components)
        if (m.components.hasOwnProperty(O)) {
          let S = m.components[O],
            I = Math.ceil((Math.ceil(m.samplesPerLine / 8) * S.h) / _),
            C = Math.ceil((Math.ceil(m.scanLines / 8) * S.v) / v),
            F = y * S.h,
            L = M * S.v,
            R = L * F,
            z = [];
          Xn(R * 256);
          for (let V = 0; V < L; V++) {
            let G = [];
            for (let J = 0; J < F; J++) G.push(new Int32Array(64));
            z.push(G);
          }
          ((S.blocksPerLine = I), (S.blocksPerColumn = C), (S.blocks = z));
        }
      ((m.maxH = _), (m.maxV = v), (m.mcusPerLine = y), (m.mcusPerColumn = M));
    }
    let s = null,
      c = null,
      l,
      f = 0,
      d = [],
      u = [],
      h = [],
      p = [],
      g = r(),
      b = -1;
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
          let m = o();
          (g === 65504 &&
            m[0] === 74 &&
            m[1] === 70 &&
            m[2] === 73 &&
            m[3] === 70 &&
            m[4] === 0 &&
            (s = {
              version: { major: m[5], minor: m[6] },
              densityUnits: m[7],
              xDensity: (m[8] << 8) | m[9],
              yDensity: (m[10] << 8) | m[11],
              thumbWidth: m[12],
              thumbHeight: m[13],
              thumbData: m.subarray(14, 14 + 3 * m[12] * m[13]),
            }),
            g === 65505 &&
              m[0] === 69 &&
              m[1] === 120 &&
              m[2] === 105 &&
              m[3] === 102 &&
              m[4] === 0 &&
              (n.exifBuffer = m.subarray(5, m.length)),
            g === 65518 &&
              m[0] === 65 &&
              m[1] === 100 &&
              m[2] === 111 &&
              m[3] === 98 &&
              m[4] === 101 &&
              m[5] === 0 &&
              (c = {
                version: m[6],
                flags0: (m[7] << 8) | m[8],
                flags1: (m[9] << 8) | m[10],
                transformCode: m[11],
              }));
          break;
        }
        case 65499: {
          let _ = r() + i - 2;
          for (; i < _;) {
            let v = e[i++];
            Xn(256);
            let y = new Int32Array(64);
            if (v >> 4 === 0)
              for (let M = 0; M < 64; M++) {
                let O = Bi[M];
                y[O] = e[i++];
              }
            else if (v >> 4 === 1)
              for (let M = 0; M < 64; M++) {
                let O = Bi[M];
                y[O] = r();
              }
            else throw new Error('DQT: invalid table spec');
            d[v & 15] = y;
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
          let m = l.scanLines * l.samplesPerLine;
          if (m > t) {
            let v = Math.ceil((m - t) / 1e6);
            throw new Error(`maxResolutionInMP limit exceeded by ${v}MP`);
          }
          let _ = e[i++];
          if (!_) throw new Error('SOF: no components in frame');
          for (let v = 0; v < _; v++) {
            let y = e[i],
              M = e[i + 1] >> 4,
              O = e[i + 1] & 15;
            if (M < 1 || M > 4 || O < 1 || O > 4)
              throw new Error(`SOF: invalid sampling factors (${M}x${O})`);
            let S = e[i + 2];
            (l.componentsOrder.push(y),
              (l.components[y] = {
                h: M,
                v: O,
                quantizationIdx: S,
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
          let m = r();
          for (let _ = 2; _ < m;) {
            let v = e[i++],
              y = new Uint8Array(16),
              M = 0;
            for (let C = 0; C < 16; C++, i++) M += y[C] = e[i];
            Xn(16 + M);
            let O = new Uint8Array(M);
            for (let C = 0; C < M; C++, i++) O[C] = e[i];
            _ += 17 + M;
            let S = v & 15,
              I = v >> 4 === 0 ? p : h;
            I[S] = Dm(y, O);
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
          let m = e[i++],
            _ = [];
          for (let S = 0; S < m; S++) {
            let I = e[i++],
              C = l.components[I];
            if (!C) throw new Error(`SOS: component ${I} not found in frame`);
            let F = e[i++];
            ((C.huffmanTableDC = p[F >> 4]), (C.huffmanTableAC = h[F & 15]), _.push(C));
          }
          let v = e[i++],
            y = e[i++],
            M = e[i++],
            O = Fm(e, i, l, _, f, v, y, M >> 4, M & 15);
          i += O;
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
            if (b !== -1)
              throw new Error(
                `first unknown JPEG marker at offset ${b.toString(16)}, second unknown JPEG marker ${g.toString(16)} at offset ${(i - 1).toString(16)}`
              );
            b = i - 1;
            let m = r();
            if (e[i + m - 2] === 255) {
              i += m - 2;
              break;
            }
          }
          throw new Error('unknown JPEG marker ' + g.toString(16));
        }
      }
      g = r();
    }
    if (u.length != 1) throw new Error('only single frame JPEGs supported');
    for (let m = 0; m < u.length; m++) {
      let _ = u[m].components;
      for (let v of Object.keys(_)) {
        let y = _[+v],
          M = d[y.quantizationIdx];
        if (!M) throw new Error(`Missing quantization table ${y.quantizationIdx}`);
        y.quantizationTable = M;
      }
    }
    ((n.width = l.samplesPerLine),
      (n.height = l.scanLines),
      (n.jfif = s),
      (n.adobe = c),
      (n.components = []));
    for (let m = 0; m < l.componentsOrder.length; m++) {
      let _ = l.components[l.componentsOrder[m]];
      n.components.push({ lines: Em(_), scaleX: _.h / l.maxH, scaleY: _.v / l.maxV });
    }
    return n;
  }
  function Pm(e) {
    let n = 0,
      t = !1,
      i = e.width,
      r = e.height,
      o = i * r * e.components.length;
    Xn(o);
    let a = new Uint8Array(o);
    switch (e.components.length) {
      case 1: {
        let s = e.components[0];
        for (let c = 0; c < r; c++) {
          let l = s.lines[0 | (c * s.scaleY)];
          for (let f = 0; f < i; f++) {
            let d = l[0 | (f * s.scaleX)];
            a[n++] = d;
          }
        }
        break;
      }
      case 2: {
        let s = e.components[0],
          c = e.components[1];
        for (let l = 0; l < r; l++) {
          let f = s.lines[0 | (l * s.scaleY)],
            d = c.lines[0 | (l * c.scaleY)];
          for (let u = 0; u < i; u++) {
            let h = f[0 | (u * s.scaleX)];
            a[n++] = h;
            let p = d[0 | (u * c.scaleX)];
            a[n++] = p;
          }
        }
        break;
      }
      case 3: {
        t = e.jfif ? !0 : e.adobe ? !!e.adobe.transformCode : !0;
        let s = e.components[0],
          c = e.components[1],
          l = e.components[2];
        for (let f = 0; f < r; f++) {
          let d = s.lines[0 | (f * s.scaleY)],
            u = c.lines[0 | (f * c.scaleY)],
            h = l.lines[0 | (f * l.scaleY)];
          for (let p = 0; p < i; p++) {
            let g, b, m, _, v, y;
            (t
              ? ((g = d[0 | (p * s.scaleX)]),
                (b = u[0 | (p * c.scaleX)]),
                (m = h[0 | (p * l.scaleX)]),
                (_ = Zt(g + 1.402 * (m - 128))),
                (v = Zt(g - 0.3441363 * (b - 128) - 0.71413636 * (m - 128))),
                (y = Zt(g + 1.772 * (b - 128))))
              : ((_ = d[0 | (p * s.scaleX)]),
                (v = u[0 | (p * c.scaleX)]),
                (y = h[0 | (p * l.scaleX)])),
              (a[n++] = _),
              (a[n++] = v),
              (a[n++] = y));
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
        for (let d = 0; d < r; d++) {
          let u = s.lines[0 | (d * s.scaleY)],
            h = c.lines[0 | (d * c.scaleY)],
            p = l.lines[0 | (d * l.scaleY)],
            g = f.lines[0 | (d * f.scaleY)];
          for (let b = 0; b < i; b++) {
            let m, _, v, y, M, O, S;
            (t
              ? ((m = u[0 | (b * s.scaleX)]),
                (_ = h[0 | (b * c.scaleX)]),
                (v = p[0 | (b * l.scaleX)]),
                (y = g[0 | (b * f.scaleX)]),
                (M = 255 - Zt(m + 1.402 * (v - 128))),
                (O = 255 - Zt(m - 0.3441363 * (_ - 128) - 0.71413636 * (v - 128))),
                (S = 255 - Zt(m + 1.772 * (_ - 128))))
              : ((M = u[0 | (b * s.scaleX)]),
                (O = h[0 | (b * c.scaleX)]),
                (S = p[0 | (b * l.scaleX)]),
                (y = g[0 | (b * f.scaleX)])),
              (a[n++] = 255 - M),
              (a[n++] = 255 - O),
              (a[n++] = 255 - S),
              (a[n++] = 255 - y));
          }
        }
        break;
      }
      default:
        throw new Error('Unsupported color mode');
    }
    return a;
  }
  function Um(e, n, t) {
    if (((pa = 0), (ga = t === void 0 ? ha : Math.min(ha, Math.max(0, t))), e.length === 0))
      throw new Error('Empty jpeg buffer');
    let i = Lm(e);
    Xn(i.width * i.height * 4);
    let r = Pm(i),
      o = n(i.width, i.height),
      a = o.width,
      s = o.height,
      c = o.data,
      l = 0,
      f = 0;
    switch (i.components.length) {
      case 1:
        for (let d = 0; d < s; d++)
          for (let u = 0; u < a; u++) {
            let h = r[l++];
            ((c[f++] = h), (c[f++] = h), (c[f++] = h), (c[f++] = 255));
          }
        break;
      case 2:
        for (let d = 0; d < s; d++)
          for (let u = 0; u < a; u++) {
            let h = r[l++],
              p = r[l++];
            ((c[f++] = h), (c[f++] = h), (c[f++] = h), (c[f++] = p));
          }
        break;
      case 3:
        for (let d = 0; d < s; d++)
          for (let u = 0; u < a; u++) {
            let h = r[l++],
              p = r[l++],
              g = r[l++];
            ((c[f++] = h), (c[f++] = p), (c[f++] = g), (c[f++] = 255));
          }
        break;
      case 4:
        for (let d = 0; d < s; d++)
          for (let u = 0; u < a; u++) {
            let h = r[l++],
              p = r[l++],
              g = r[l++],
              b = r[l++],
              m = 255 - Zt(h * (1 - b / 255) + b),
              _ = 255 - Zt(p * (1 - b / 255) + b),
              v = 255 - Zt(g * (1 - b / 255) + b);
            ((c[f++] = m), (c[f++] = _), (c[f++] = v), (c[f++] = 255));
          }
        break;
      default:
        throw new Error('Unsupported color mode');
    }
    return o;
  }
});
var At = ge(te => {
  'use strict';
  Object.defineProperty(te, '__esModule', { value: !0 });
  te.createImageData =
    te.createCanvas =
    te.MaskParams =
    te.LayerMaskFlags =
    te.ColorSpace =
    te.largeAdditionalInfoKeys =
    te.largeAdditionalInfoKeysObserved =
    te.layerColors =
    te.toBlendMode =
    te.fromBlendMode =
    te.MOCK_HANDLERS =
      void 0;
  te.createEnum = Rm;
  te.offsetForChannel = Bm;
  te.normalizeLabAB = zm;
  te.denormalizeLabAB = jm;
  te.clamp = Nm;
  te.arrayItem = Vm;
  te.ownValue = Gm;
  te.hasAlpha = $m;
  te.cmykToRgbValues = Cr;
  te.rgbToCmykValues = Wm;
  te.resetImageData = Km;
  te.imageDataToCanvas = qm;
  te.decodeBitmap = Ym;
  te.writeDataRaw = Jm;
  te.writeDataRLE = Qm;
  te.planarToBytes = df;
  te.writeDataRLEBytes = e1;
  te.writeDataZipWithPrediction = t1;
  te.writeDataZipWithoutPrediction = n1;
  te.createCanvasFromData = i1;
  te.initializeCanvas = a1;
  var uf = vr(),
    Tm = sf();
  te.MOCK_HANDLERS = !1;
  te.fromBlendMode = {};
  te.toBlendMode = {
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
  Object.keys(te.toBlendMode).forEach(e => (te.fromBlendMode[te.toBlendMode[e]] = e));
  te.layerColors = [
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
  te.largeAdditionalInfoKeysObserved = ['lnk3', 'lnkE', 'pths', 'extd', 'extn', 'FELS', 'artd'];
  te.largeAdditionalInfoKeys = [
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
    ...te.largeAdditionalInfoKeysObserved,
  ];
  function Rm(e, n, t) {
    let i = new Map();
    for (let a of Object.keys(t)) i.set(t[a], a);
    return {
      decode: a => {
        let s = a.split('.')[1],
          c = s ? i.get(s) : void 0;
        if (s && !c) {
          if (Object.prototype.hasOwnProperty.call(t, s)) return s;
          let l = s.replace(/([A-Z])/g, ' $1').toLowerCase();
          if (Object.prototype.hasOwnProperty.call(t, l)) return l;
          throw new Error(`Unrecognized value for enum: '${a}'`);
        }
        return c || n;
      },
      encode: a => {
        if (a && !t[a]) throw new Error(`Invalid value for enum: '${a}'`);
        return `${e}.${a ? t[a] : t[n]}`;
      },
    };
  }
  var lf;
  (function (e) {
    ((e[(e.RGB = 0)] = 'RGB'),
      (e[(e.HSB = 1)] = 'HSB'),
      (e[(e.CMYK = 2)] = 'CMYK'),
      (e[(e.Lab = 7)] = 'Lab'),
      (e[(e.Grayscale = 8)] = 'Grayscale'));
  })(lf || (te.ColorSpace = lf = {}));
  var cf;
  (function (e) {
    ((e[(e.PositionRelativeToLayer = 1)] = 'PositionRelativeToLayer'),
      (e[(e.LayerMaskDisabled = 2)] = 'LayerMaskDisabled'),
      (e[(e.InvertLayerMaskWhenBlending = 4)] = 'InvertLayerMaskWhenBlending'),
      (e[(e.LayerMaskFromRenderingOtherData = 8)] = 'LayerMaskFromRenderingOtherData'),
      (e[(e.MaskHasParametersAppliedToIt = 16)] = 'MaskHasParametersAppliedToIt'));
  })(cf || (te.LayerMaskFlags = cf = {}));
  var ff;
  (function (e) {
    ((e[(e.UserMaskDensity = 1)] = 'UserMaskDensity'),
      (e[(e.UserMaskFeather = 2)] = 'UserMaskFeather'),
      (e[(e.VectorMaskDensity = 4)] = 'VectorMaskDensity'),
      (e[(e.VectorMaskFeather = 8)] = 'VectorMaskFeather'));
  })(ff || (te.MaskParams = ff = {}));
  function Bm(e, n) {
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
  function zm(e, n = 1) {
    return e < 0 ? e / (128 * n) : e / (127 * n);
  }
  function jm(e, n = 1) {
    return e < 0 ? e * (128 * n) : e * (127 * n);
  }
  function Nm(e, n, t) {
    return e < n ? n : e > t ? t : e;
  }
  function Vm(e, n) {
    return typeof n == 'number' && Number.isInteger(n) && n >= 0 && n < e.length ? e[n] : void 0;
  }
  function Gm(e, n) {
    return Object.prototype.hasOwnProperty.call(e, n) ? e[n] : void 0;
  }
  function $m(e) {
    let n = e.width * e.height * 4,
      t = e.data instanceof Float32Array ? 1 : e.data instanceof Uint16Array ? 65535 : 255;
    for (let i = 3; i < n; i += 4) if (e.data[i] !== t) return !0;
    return !1;
  }
  function Cr(e, n, t, i, r) {
    ((r[0] =
      255 +
      e *
        (-4.387332384609988 * e +
          54.48615194189176 * n +
          18.82290502165302 * t +
          212.25662451639585 * i -
          285.2331026137004) +
      n *
        (1.7149763477362134 * n -
          5.6096736904047315 * t -
          17.873870861415444 * i -
          5.497006427196366) +
      t * (-2.5217340131683033 * t - 21.248923337353073 * i + 17.5119270841813) +
      i * (-21.86122147463605 * i - 189.48180835922747)),
      (r[1] =
        255 +
        e *
          (8.841041422036149 * e +
            60.118027045597366 * n +
            6.871425592049007 * t +
            31.159100130055922 * i -
            79.2970844816548) +
        n *
          (-15.310361306967817 * n +
            17.575251261109482 * t +
            131.35250912493976 * i -
            190.9453302588951) +
        t * (4.444339102852739 * t + 9.8632861493405 * i - 24.86741582555878) +
        i * (-20.737325471181034 * i - 187.80453709719578)),
      (r[2] =
        255 +
        e *
          (0.8842522430003296 * e +
            8.078677503112928 * n +
            30.89978309703729 * t -
            0.23883238689178934 * i -
            14.183576799673286) +
        n *
          (10.49593273432072 * n +
            63.02378494754052 * t +
            50.606957656360734 * i -
            112.23884253719248) +
        t * (0.03296041114873217 * t + 115.60384449646641 * i - 193.58209356861505) +
        i * (-22.33816807309886 * i - 180.12613974708367)));
  }
  var Wt = e => (e < 0 ? 0 : e > 1 ? 1 : e);
  function Hm(e, n, t, i, r) {
    let o = [0, 0, 0],
      a = [0, 0, 0],
      s = [0, 0, 0],
      c = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      l = 1e-4;
    for (
      let f = 0;
      f < 20 &&
      (Cr(r[0], r[1], r[2], i, o),
      (s[0] = o[0] - e),
      (s[1] = o[1] - n),
      (s[2] = o[2] - t),
      !(s[0] * s[0] + s[1] * s[1] + s[2] * s[2] < 1e-6));
      f++
    ) {
      for (let S = 0; S < 3; S++) {
        let I = r[S];
        ((r[S] = I + l), Cr(r[0], r[1], r[2], i, a), (r[S] = I));
        for (let C = 0; C < 3; C++) c[C][S] = (a[C] - o[C]) / l;
      }
      let [[d, u, h], [p, g, b], [m, _, v]] = c,
        y = d * (g * v - b * _) - u * (p * v - b * m) + h * (p * _ - g * m);
      if (Math.abs(y) < 1e-12) break;
      let M = [
          [g * v - b * _, h * _ - u * v, u * b - h * g],
          [b * m - p * v, d * v - h * m, h * p - d * b],
          [p * _ - g * m, u * m - d * _, d * g - u * p],
        ],
        O = 0;
      for (let S = 0; S < 3; S++) {
        let I = -(M[S][0] * s[0] + M[S][1] * s[1] + M[S][2] * s[2]) / y,
          C = Wt(r[S] + I);
        ((O += Math.abs(C - r[S])), (r[S] = C));
      }
      if (O < 1e-9) break;
    }
    return (
      Cr(r[0], r[1], r[2], i, o),
      (o[0] - e) * (o[0] - e) + (o[1] - n) * (o[1] - n) + (o[2] - t) * (o[2] - t)
    );
  }
  function Xm(e, n, t, i) {
    let r = Math.max(e, n, t) / 255,
      o = Math.pow(Wt((1 - r - 0.2) / 0.8), 1.3),
      a = [0, 0, 0],
      s = 1 / 0,
      c = 1 / 0,
      l = f => {
        ((a[0] = Wt(1 - e / 255 - f)), (a[1] = Wt(1 - n / 255 - f)), (a[2] = Wt(1 - t / 255 - f)));
        let d = Hm(e, n, t, f, a),
          u = Math.max(d, 0.1) + Math.abs(f - o) * 0.01;
        u < s && ((s = u), (c = d), (i[0] = a[0]), (i[1] = a[1]), (i[2] = a[2]), (i[3] = f));
      };
    if ((l(o), c > 0.1)) for (let f = 0; f <= 10; f++) l(f / 10);
    if (c > 0.1) {
      let f = i[3];
      for (let d = -5; d <= 5; d++) l(Wt(f + d / 100));
    }
  }
  var Or = 33,
    ya;
  function Zm() {
    if (!ya) {
      let e = Or,
        n = new Float32Array(e * e * e * 4),
        t = [0, 0, 0, 0];
      for (let i = 0, r = 0; i < e; i++)
        for (let o = 0; o < e; o++)
          for (let a = 0; a < e; a++, r += 4)
            (Xm((i * 255) / (e - 1), (o * 255) / (e - 1), (a * 255) / (e - 1), t),
              (n[r] = t[0]),
              (n[r + 1] = t[1]),
              (n[r + 2] = t[2]),
              (n[r + 3] = t[3]));
      ya = n;
    }
    return ya;
  }
  function Wm(e, n, t, i) {
    let r = Zm(),
      o = Or - 1,
      a = Wt(e) * o,
      s = Wt(n) * o,
      c = Wt(t) * o,
      l = Math.min(o - 1, Math.floor(a)),
      f = Math.min(o - 1, Math.floor(s)),
      d = Math.min(o - 1, Math.floor(c)),
      u = a - l,
      h = s - f,
      p = c - d;
    i[0] = i[1] = i[2] = i[3] = 0;
    for (let g = 0; g < 8; g++) {
      let b = g >> 2,
        m = (g >> 1) & 1,
        _ = g & 1,
        v = (b ? u : 1 - u) * (m ? h : 1 - h) * (_ ? p : 1 - p),
        y = (((l + b) * Or + f + m) * Or + d + _) * 4;
      ((i[0] += v * r[y]), (i[1] += v * r[y + 1]), (i[2] += v * r[y + 2]), (i[3] += v * r[y + 3]));
    }
  }
  function Km({ data: e }) {
    let n = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255;
    for (let t = 0, i = e.length | 0; t < i; t = (t + 4) | 0)
      ((e[t + 0] = 0), (e[t + 1] = 0), (e[t + 2] = 0), (e[t + 3] = n));
  }
  function qm(e) {
    let n = (0, te.createCanvas)(e.width, e.height),
      t;
    if (e.data instanceof Uint8ClampedArray) t = e;
    else {
      t = (0, te.createImageData)(e.width, e.height);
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
  function Ym(e, n, t, i) {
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
  function Jm(e, n, t, i) {
    if (!t || !i) return;
    let r = new Uint8Array(t * i);
    for (let o = 0; o < r.length; o++) r[o] = e.data[o * 4 + n];
    return r;
  }
  function Qm(e, { data: n, width: t, height: i }, r, o) {
    if (!t || !i) return e.subarray(0, 0);
    let a = (4 * t) | 0,
      s = 0,
      c = (r.length * (o ? 4 : 2) * i) | 0;
    for (let l of r)
      for (let f = 0, d = l | 0; f < i; f++) {
        let u = (f * a) | 0,
          h = (u + a) | 0,
          p = (h + l - 4) | 0,
          g = (p - 4) | 0,
          b = c;
        for (d = (u + l) | 0; d < h; d = (d + 4) | 0)
          if (d < g) {
            let _ = n[d];
            d = (d + 4) | 0;
            let v = n[d];
            d = (d + 4) | 0;
            let y = n[d];
            if (_ === v && _ === y) {
              let M = 3;
              for (; M < 128 && d < p && n[(d + 4) | 0] === _;)
                ((M = (M + 1) | 0), (d = (d + 4) | 0));
              ((e[c++] = 1 - M), (e[c++] = _));
            } else {
              let M = c,
                O = !0,
                S = 1;
              for (e[c++] = 0, e[c++] = _; d < p && S < 128;)
                if (((d = (d + 4) | 0), (_ = v), (v = y), (y = n[d]), _ === v && _ === y)) {
                  ((d = (d - 12) | 0), (O = !1));
                  break;
                } else (S++, (e[c++] = _));
              (O &&
                (S < 127
                  ? ((e[c++] = v), (e[c++] = y), (S += 2))
                  : S < 128
                    ? ((e[c++] = v), S++, (d = (d - 4) | 0))
                    : (d = (d - 8) | 0)),
                (e[M] = S - 1));
            }
          } else
            d === p
              ? ((e[c++] = 0), (e[c++] = n[d]))
              : ((e[c++] = 1), (e[c++] = n[d]), (d = (d + 4) | 0), (e[c++] = n[d]));
        if (c > e.length) throw new Error(`RLE buffer too small (${e.length})`);
        let m = c - b;
        (o && ((e[s++] = (m >> 24) & 255), (e[s++] = (m >> 16) & 255)),
          (e[s++] = (m >> 8) & 255),
          (e[s++] = m & 255));
      }
    return e.subarray(0, c);
  }
  function df(e) {
    if (e instanceof Uint8Array) return e;
    let n = new Uint8Array(e.byteLength),
      t = new DataView(n.buffer);
    if (e instanceof Uint16Array) for (let i = 0; i < e.length; i++) t.setUint16(i * 2, e[i], !1);
    else for (let i = 0; i < e.length; i++) t.setFloat32(i * 4, e[i], !1);
    return n;
  }
  function e1(e, n, t, i) {
    let r = i ? 4 : 2,
      o = new Uint8Array(t * (r + n + Math.ceil(n / 128))),
      a = r * t;
    for (let s = 0; s < t; s++) {
      let c = a,
        l = s * n,
        f = l + n,
        d = l;
      for (; d < f;) {
        let h = 1;
        for (; d + h < f && h < 128 && e[d + h] === e[d];) h++;
        if (h > 1) ((o[a++] = 257 - h), (o[a++] = e[d]), (d += h));
        else {
          let p = a++,
            g = 0;
          for (; d < f && g < 128 && !(d + 2 < f && e[d] === e[d + 1] && e[d] === e[d + 2]);)
            ((o[a++] = e[d++]), g++);
          o[p] = g - 1;
        }
      }
      let u = a - c;
      for (let h = 0; h < r; h++) o[s * r + h] = (u >>> ((r - h - 1) * 8)) & 255;
    }
    return o.subarray(0, a);
  }
  function t1(e, n, t) {
    let i;
    if (e instanceof Uint8Array) {
      i = new Uint8Array(n * t);
      for (let r = 0, o = 0; r < t; r++)
        for (let a = 0, s = 0; a < n; a++, o++) ((i[o] = e[o] - s), (s = e[o]));
    } else if (e instanceof Uint16Array) {
      i = new Uint8Array(n * t * 2);
      for (let r = 0, o = 0; r < t; r++)
        for (let a = 0, s = 0; a < n; a++, o++) {
          let c = (e[o] - s) & 65535;
          ((i[o * 2] = c >> 8), (i[o * 2 + 1] = c & 255), (s = e[o]));
        }
    } else {
      let r = n * 4,
        o = df(e);
      i = new Uint8Array(r * t);
      for (let a = 0; a < t; a++) {
        let s = a * r;
        for (let c = 0; c < n; c++) for (let l = 0; l < 4; l++) i[s + l * n + c] = o[s + c * 4 + l];
        for (let c = r - 1; c > 0; c--) i[s + c] -= i[s + c - 1];
      }
    }
    return (0, uf.deflate)(i);
  }
  function n1({ data: e, width: n, height: t }, i) {
    let r = n * t,
      o = new Uint8Array(r),
      a = [],
      s = 0;
    for (let c of i) {
      for (let f = 0, d = c; f < r; f++, d += 4) o[f] = e[d];
      let l = (0, uf.deflate)(o);
      (a.push(l), (s += l.byteLength));
    }
    if (a.length > 0) {
      let c = new Uint8Array(s),
        l = 0;
      for (let f of a) (c.set(f, l), (l += f.byteLength));
      return c;
    } else return a[0];
  }
  function i1(e, n) {
    let t = (0, te.createCanvas)(100, 100);
    try {
      let i = t.getContext('2d'),
        r = (0, Tm.decodeJpeg)(e, (o, a) => i.createImageData(o, a), n.totalMemoryLimit);
      ((t.width = r.width),
        (t.height = r.height),
        i.putImageData(r, 0, 0),
        n.totalMemoryLimit !== void 0 && (n.totalMemoryLimit -= r.width * r.height * 4));
    } catch (i) {
      n.log('JPEG decompression error', i.message);
    }
    return t;
  }
  var r1 = () => {
    throw new Error(
      'Canvas not initialized, use initializeCanvas method to set up createCanvas method'
    );
  };
  te.createCanvas = r1;
  var ba,
    o1 = (e, n) => (
      ba || (ba = (0, te.createCanvas)(1, 1)),
      ba.getContext('2d').createImageData(e, n)
    );
  te.createImageData = o1;
  typeof document < 'u' &&
    (te.createCanvas = (e, n) => {
      let t = document.createElement('canvas');
      return ((t.width = e), (t.height = n), t);
    });
  function a1(e, n) {
    ((te.createCanvas = e), (te.createImageData = n || te.createImageData));
  }
});
var Dr = ge(Ar => {
  'use strict';
  Ar.byteLength = l1;
  Ar.toByteArray = f1;
  Ar.fromByteArray = h1;
  var Dt = [],
    at = [],
    s1 = typeof Uint8Array < 'u' ? Uint8Array : Array,
    va = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (In = 0, hf = va.length; In < hf; ++In) ((Dt[In] = va[In]), (at[va.charCodeAt(In)] = In));
  var In, hf;
  at[45] = 62;
  at[95] = 63;
  function pf(e) {
    var n = e.length;
    if (n % 4 > 0) throw new Error('Invalid string. Length must be a multiple of 4');
    var t = e.indexOf('=');
    t === -1 && (t = n);
    var i = t === n ? 0 : 4 - (t % 4);
    return [t, i];
  }
  function l1(e) {
    var n = pf(e),
      t = n[0],
      i = n[1];
    return ((t + i) * 3) / 4 - i;
  }
  function c1(e, n, t) {
    return ((n + t) * 3) / 4 - t;
  }
  function f1(e) {
    var n,
      t = pf(e),
      i = t[0],
      r = t[1],
      o = new s1(c1(e, i, r)),
      a = 0,
      s = r > 0 ? i - 4 : i,
      c;
    for (c = 0; c < s; c += 4)
      ((n =
        (at[e.charCodeAt(c)] << 18) |
        (at[e.charCodeAt(c + 1)] << 12) |
        (at[e.charCodeAt(c + 2)] << 6) |
        at[e.charCodeAt(c + 3)]),
        (o[a++] = (n >> 16) & 255),
        (o[a++] = (n >> 8) & 255),
        (o[a++] = n & 255));
    return (
      r === 2 &&
        ((n = (at[e.charCodeAt(c)] << 2) | (at[e.charCodeAt(c + 1)] >> 4)), (o[a++] = n & 255)),
      r === 1 &&
        ((n =
          (at[e.charCodeAt(c)] << 10) |
          (at[e.charCodeAt(c + 1)] << 4) |
          (at[e.charCodeAt(c + 2)] >> 2)),
        (o[a++] = (n >> 8) & 255),
        (o[a++] = n & 255)),
      o
    );
  }
  function u1(e) {
    return Dt[(e >> 18) & 63] + Dt[(e >> 12) & 63] + Dt[(e >> 6) & 63] + Dt[e & 63];
  }
  function d1(e, n, t) {
    for (var i, r = [], o = n; o < t; o += 3)
      ((i = ((e[o] << 16) & 16711680) + ((e[o + 1] << 8) & 65280) + (e[o + 2] & 255)),
        r.push(u1(i)));
    return r.join('');
  }
  function h1(e) {
    for (var n, t = e.length, i = t % 3, r = [], o = 16383, a = 0, s = t - i; a < s; a += o)
      r.push(d1(e, a, a + o > s ? s : a + o));
    return (
      i === 1
        ? ((n = e[t - 1]), r.push(Dt[n >> 2] + Dt[(n << 4) & 63] + '=='))
        : i === 2 &&
          ((n = (e[t - 2] << 8) + e[t - 1]),
          r.push(Dt[n >> 10] + Dt[(n >> 4) & 63] + Dt[(n << 2) & 63] + '=')),
      r.join('')
    );
  }
});
var wa = ge(Zn => {
  'use strict';
  Object.defineProperty(Zn, '__esModule', { value: !0 });
  Zn.stringLengthInBytes = mf;
  Zn.encodeStringTo = yf;
  Zn.encodeString = m1;
  Zn.decodeString = y1;
  function p1(e) {
    return (e & 4294967168) === 0 ? 1 : (e & 4294965248) === 0 ? 2 : (e & 4294901760) === 0 ? 3 : 4;
  }
  function gf(e, n) {
    let t = e.charCodeAt(n);
    if (t < 55296 || t > 57343) return t;
    if (t <= 56319 && n + 1 < e.length) {
      let i = e.charCodeAt(n + 1);
      if (i >= 56320 && i <= 57343) return ((t & 1023) << 10) + (i & 1023) + 65536;
    }
    return 65533;
  }
  function mf(e) {
    let n = 0;
    for (let t = 0; t < e.length; t++) {
      let i = e.charCodeAt(t);
      i < 128 ? (n += 1) : i < 2048 ? (n += 2) : gf(e, t) > 65535 ? ((n += 4), t++) : (n += 3);
    }
    return n;
  }
  function g1(e, n, t) {
    let i = p1(t);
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
  function yf(e, n, t) {
    for (let i = 0; i < t.length; i++) {
      let r = t.charCodeAt(i);
      if (r < 128) e[n++] = r;
      else {
        let o = gf(t, i);
        (o > 65535 && i++, (n += g1(e, n, o)));
      }
    }
    return n;
  }
  function m1(e) {
    if (e.length > 1e3 && typeof TextEncoder < 'u') return new TextEncoder().encode(e);
    let n = new Uint8Array(mf(e));
    return (yf(n, 0, e), n);
  }
  function y1(e) {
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
var Fr = ge(zi => {
  'use strict';
  Object.defineProperty(zi, '__esModule', { value: !0 });
  zi.setProperty = wf;
  zi.parseEngineData = b1;
  zi.serializeEngineData = _1;
  var Wn = pt();
  function bf(e) {
    return e === 32 || e === 10 || e === 13 || e === 9;
  }
  function vf(e) {
    return (e >= 48 && e <= 57) || e === 46 || e === 45;
  }
  function wf(e, n, t) {
    n === '__proto__'
      ? Object.defineProperty(e, n, { value: t, enumerable: !0, configurable: !0, writable: !0 })
      : (e[n] = t);
  }
  function b1(e, n) {
    let t = 0;
    function i() {
      for (; t < e.length && bf(e[t]);) t++;
    }
    function r() {
      let g = e[t];
      return (t++, g === 92 && ((g = e[t]), t++), g);
    }
    function o() {
      let g = '';
      if (e[t] === 41) return (t++, g);
      if (e[t] !== 254 || e[t + 1] !== 255) {
        for (; t < e.length && e[t] !== 41;) g += String.fromCharCode(r());
        return ((0, Wn.consumeMemory)(n, g.length * 2), t++, g);
      }
      for (t += 2; t < e.length && e[t] !== 41;) {
        let b = r(),
          m = r(),
          _ = (b << 8) | m;
        g += String.fromCharCode(_);
      }
      return ((0, Wn.consumeMemory)(n, g.length * 2), t++, g);
    }
    let a = null,
      s = [];
    function c(g) {
      s.length ? (l(g), s.push(g)) : (s.push(g), (a = g));
    }
    function l(g) {
      if (!s.length) throw new Error('Invalid data');
      (0, Wn.consumeMemory)(n, Wn.NODE_COST);
      let b = s[s.length - 1];
      if (typeof b == 'string') {
        let m = s[s.length - 2];
        (wf(m, b, g), d());
      } else if (Array.isArray(b)) b.push(g);
      else throw new Error('Invalid data');
    }
    function f(g) {
      s.length || c({});
      let b = s[s.length - 1];
      if (typeof b == 'string' || Array.isArray(b)) l(g === 'nil' ? null : `/${g}`);
      else if (b && typeof b == 'object')
        ((0, Wn.consumeMemory)(n, Wn.NODE_COST + g.length * 2), s.push(g));
      else throw new Error('Invalid data');
    }
    function d() {
      if (!s.length) throw new Error('Invalid data');
      s.pop();
    }
    i();
    let u = e.length,
      h = 0,
      p = '';
    for (; u > 0 && e[u - 1] === 0;) u--;
    for (; t < u;) {
      let g = t,
        b = e[g];
      if (b === 60 && e[g + 1] === 60) ((t += 2), c({}));
      else if (b === 62 && e[g + 1] === 62) ((t += 2), d());
      else if (b === 47) {
        t += 1;
        let m = t;
        for (; t < e.length && !bf(e[t]);) t++;
        let _ = '';
        for (let v = m; v < t; v++) _ += String.fromCharCode(e[v]);
        f(_);
      } else if (b === 40) ((t += 1), l(o()));
      else if (b === 91) ((t += 1), c([]));
      else if (b === 93) ((t += 1), d());
      else if (b === 110 && e[g + 1] === 117 && e[g + 2] === 108 && e[g + 3] === 108)
        ((t += 4), l(null));
      else if (b === 116 && e[g + 1] === 114 && e[g + 2] === 117 && e[g + 3] === 101)
        ((t += 4), l(!0));
      else if (
        b === 102 &&
        e[g + 1] === 97 &&
        e[g + 2] === 108 &&
        e[g + 3] === 115 &&
        e[g + 4] === 101
      )
        ((t += 5), l(!1));
      else if (vf(b)) {
        let m = '';
        for (; t < e.length && vf(e[t]);) ((m += String.fromCharCode(e[t])), t++);
        l(parseFloat(m));
      } else ((t += 1), h || (p = `'${String.fromCharCode(b)}' (${b}) at ${t}`), h++);
      i();
    }
    return (h && n.log(`Invalid tokens in engine data (${h} in total, first: ${p})`), a);
  }
  var v1 = [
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
    w1 = ['RunLengthArray'];
  function _1(e, n = !1) {
    let t = new Uint8Array(1024),
      i = 0,
      r = 0;
    function o(b) {
      if (i >= t.length) {
        let m = new Uint8Array(t.length * 2);
        (m.set(t), (t = m));
      }
      ((t[i] = b), i++);
    }
    function a(b) {
      for (let m = 0; m < b.length; m++) o(b.charCodeAt(m));
    }
    function s() {
      if (n) a(' ');
      else for (let b = 0; b < r; b++) a('	');
    }
    function c(b, m) {
      (s(),
        a(`/${b}`),
        g(m, b, !0),
        n ||
          a(`
`));
    }
    function l(b) {
      return Number.isFinite(b) ? b : 0;
    }
    function f(b) {
      return l(b).toString();
    }
    function d(b) {
      return l(b)
        .toFixed(5)
        .replace(/(\d)0+$/g, '$1')
        .replace(/^0+\.([1-9])/g, '.$1')
        .replace(/^-0+\.0(\d)/g, '-.0$1');
    }
    function u(b, m) {
      return ((b = l(b)), (m && v1.indexOf(m) !== -1) || (b | 0) !== b ? d(b) : f(b));
    }
    function h(b) {
      let m = Object.keys(b);
      return (
        m.indexOf('98') !== -1 && m.unshift(...m.splice(m.indexOf('98'), 1)),
        m.indexOf('99') !== -1 && m.unshift(...m.splice(m.indexOf('99'), 1)),
        m
      );
    }
    function p(b) {
      ((b === 40 || b === 41 || b === 92) && o(92), o(b));
    }
    function g(b, m, _ = !1) {
      function v() {
        _ ? a(' ') : s();
      }
      if (b == null) (v(), a(n ? '/nil' : 'null'));
      else if (typeof b == 'number') (v(), a(u(b, m)));
      else if (typeof b == 'boolean') (v(), a(b ? 'true' : 'false'));
      else if (typeof b == 'string')
        if ((v(), (m === '99' || m === '98') && b.charAt(0) === '/')) a(b);
        else {
          (a('('), o(254), o(255));
          for (let y = 0; y < b.length; y++) {
            let M = b.charCodeAt(y);
            (p((M >> 8) & 255), p(M & 255));
          }
          a(')');
        }
      else if (Array.isArray(b))
        if ((v(), b.every(y => typeof y == 'number'))) {
          a('[');
          let y = w1.indexOf(m) !== -1;
          for (let M of b) (a(' '), a(y ? u(M) : d(M)));
          a(' ]');
        } else {
          (a('['),
            n ||
              a(`
`));
          for (let y of b)
            (g(y, m),
              n ||
                a(`
`));
          (s(), a(']'));
        }
      else if (typeof b == 'object') {
        (_ &&
          !n &&
          a(`
`),
          s(),
          a('<<'),
          n ||
            a(`
`),
          r++);
        for (let y of h(b)) b[y] !== void 0 && c(y, b[y]);
        (r--, s(), a('>>'));
      }
    }
    if (n) {
      if (typeof e == 'object') for (let b of h(e)) e[b] !== void 0 && c(b, e[b]);
    } else
      (a(`

`),
        g(e));
    return t.slice(0, i);
  }
});
var Ur = ge(D => {
  'use strict';
  var S1 =
    (D && D.__rest) ||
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
  D.readAsciiStringOrClassId = Ft;
  D.writeAsciiStringOrClassId = st;
  D.readDescriptorStructure = Ia;
  D.writeDescriptorStructure = Ma;
  D.pathSelectionStateToReference = E1;
  D.writeClassStructure = Kn;
  D.readVersionAndDescriptor = P1;
  D.writeVersionAndDescriptor = U1;
  D.horzVrtcToXY = Er;
  D.xyToHorzVrtc = Lr;
  D.descBoundsToBounds = T1;
  D.boundsToDescBounds = R1;
  D.serializeEffects = Pf;
  D.parseEffects = Uf;
  D.parseTrackList = B1;
  D.serializeTrackList = z1;
  D.parseVectorContent = j1;
  D.serializeVectorContent = N1;
  D.parseColor = Cn;
  D.serializeColor = On;
  D.parseAngle = qn;
  D.parsePercent = Le;
  D.parsePercentOrAngle = $f;
  D.parseUnits = Et;
  D.parseUnitsOrNumber = Hf;
  D.parseUnitsToNumber = H1;
  D.unitsAngle = An;
  D.unitsPercent = mt;
  D.unitsPercentF = Pt;
  D.unitsValue = Lt;
  D.frac = X1;
  var $ = At(),
    x1 = Fr(),
    ne = pt(),
    se = Yn(),
    Sa = new Map([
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
    xa = new Map();
  Sa.forEach((e, n) => xa.set(e, n));
  function P(e, n) {
    return { name: e, classID: n };
  }
  var oe = P('', 'null'),
    _a = !1,
    Cf = {
      strokeStyleContent: P('', 'solidColorLayer'),
      printProofSetup: P(_a ? '\u6821\u6837\u8BBE\u7F6E' : 'Proof Setup', 'proofSetup'),
      Grad: P(_a ? '\u6E10\u53D8' : 'Gradient', 'Grdn'),
      Trnf: P(_a ? '\u53D8\u6362' : 'Transform', 'Trnf'),
      patternFill: P('', 'patternFill'),
      ebbl: P('', 'ebbl'),
      SoFi: P('', 'SoFi'),
      GrFl: P('', 'GrFl'),
      sdwC: P('', 'RGBC'),
      hglC: P('', 'RGBC'),
      'Clr ': P('', 'RGBC'),
      tintColor: P('', 'RGBC'),
      Ofst: P('', 'Pnt '),
      ChFX: P('', 'ChFX'),
      MpgS: P('', 'ShpC'),
      DrSh: P('', 'DrSh'),
      IrSh: P('', 'IrSh'),
      OrGl: P('', 'OrGl'),
      IrGl: P('', 'IrGl'),
      TrnS: P('', 'ShpC'),
      Ptrn: P('', 'Ptrn'),
      FrFX: P('', 'FrFX'),
      phase: P('', 'Pnt '),
      frameStep: oe,
      duration: oe,
      workInTime: oe,
      workOutTime: oe,
      audioClipGroupList: oe,
      bounds: P('', 'Rctn'),
      customEnvelopeWarp: P('', 'customEnvelopeWarp'),
      warp: P('', 'warp'),
      'Sz  ': P('', 'Pnt '),
      origin: P('', 'Pnt '),
      autoExpandOffset: P('', 'Pnt '),
      keyOriginShapeBBox: P('', 'unitRect'),
      Vrsn: oe,
      psVersion: oe,
      docDefaultNewArtboardBackgroundColor: P('', 'RGBC'),
      artboardRect: P('', 'classFloatRect'),
      framedGroupRect: P('', 'classFloatRect'),
      keyOriginRRectRadii: P('', 'radii'),
      keyOriginBoxCorners: oe,
      rectangleCornerA: P('', 'Pnt '),
      rectangleCornerB: P('', 'Pnt '),
      rectangleCornerC: P('', 'Pnt '),
      rectangleCornerD: P('', 'Pnt '),
      keyOriginPolyPreviousTightBoxCorners: oe,
      keyOriginPolyTrueRectCorners: oe,
      keyOriginLineStart: P('', 'Pnt '),
      keyOriginLineEnd: P('', 'Pnt '),
      compInfo: oe,
      quiltWarp: P('', 'quiltWarp'),
      generatorSettings: oe,
      crema: oe,
      FrIn: oe,
      blendOptions: oe,
      FXRf: oe,
      Lefx: oe,
      time: oe,
      animKey: oe,
      timeScope: oe,
      inTime: oe,
      outTime: oe,
      sheetStyle: oe,
      translation: oe,
      Skew: oe,
      boundingBox: P('', 'boundingBox'),
      'Lnk ': P('', 'ExternalFileLink'),
      frameReader: P('', 'FrameReader'),
      effectParams: P('', 'motionTrackEffectParams'),
      Impr: P('None', 'none'),
      Anch: P('', 'Pnt '),
      'Fwd ': P('', 'Pnt '),
      'Bwd ': P('', 'Pnt '),
      FlrC: P('', 'Pnt '),
      meshBoundaryPath: P('', 'pathClass'),
      filterFX: P('', 'filterFXStyle'),
      Fltr: P('', 'rigidTransform'),
      FrgC: P('', 'RGBC'),
      BckC: P('', 'RGBC'),
      sdwM: P('Parameters', 'adaptCorrectTones'),
      hglM: P('Parameters', 'adaptCorrectTones'),
      customShape: P('', 'customShape'),
      origFXRefPoint: oe,
      FXRefPoint: oe,
      vectorMask: oe,
      layerSpecific: oe,
      LSpc: oe,
      textLayerSettings: P('', 'warp'),
      placedLayerSettings: oe,
      IMsk: oe,
      VMsk: oe,
      TxtC: oe,
      ClMg: P('', 'ClMg'),
      interpretation: P('', 'footageInterpretation'),
      bgColor: P('', 'NativeQuad'),
    },
    Of = {
      'Crv ': P('', 'CrPt'),
      Clrs: P('', 'Clrt'),
      Trns: P('', 'TrnS'),
      keyDescriptorList: oe,
      keyRootDescriptorList: oe,
      solidFillMulti: P('', 'SoFi'),
      gradientFillMulti: P('', 'GrFl'),
      dropShadowMulti: P('', 'DrSh'),
      innerShadowMulti: P('', 'IrSh'),
      frameFXMulti: P('', 'FrFX'),
      FrIn: oe,
      FSts: oe,
      LaSt: oe,
      sheetTimelineOptions: oe,
      trackList: P('', 'animationTrack'),
      globalTrackList: P('', 'animationTrack'),
      keyList: oe,
      audioClipGroupList: oe,
      audioClipList: oe,
      countObjectList: P('', 'countObject'),
      countGroupList: P('', 'countGroup'),
      slices: P('', 'slice'),
      'Pts ': P('', 'Pthp'),
      SbpL: P('', 'SbpL'),
      pathComponents: P('', 'PaCm'),
      filterFXList: P('', 'filterFX'),
      puppetShapeList: P('', 'puppetShape'),
      channelDenoise: P('', 'channelDenoiseParams'),
      ShrP: P('', 'Pnt '),
      layerSettings: oe,
      list: oe,
      Adjs: P('', 'CrvA'),
      vertices: P('', 'Pnt '),
      warpedVertices: P('', 'Pnt '),
      quads: P('', 'quadIndices'),
    },
    _f = {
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
    k1 = [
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
    I1 = ['Grsc', 'LbCl', 'GRYC', 'LABC'];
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
  function Af(e) {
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
  var Df = {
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
    Pr = {};
  for (let e of Object.keys(_f)) for (let n of _f[e]) Pr[n] = e;
  for (let e of Object.keys(Cf)) Pr[e] || (Pr[e] = 'Objc');
  for (let e of Object.keys(Of)) Df[e] = 'Objc';
  var ka = 'PixelSource.origin';
  D.layerStateRoot = 'layerState';
  function M1(e, n, t, i) {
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
                    (i.Type === 'keyType.Pstn' || i._classID === 'Ofst' || t === ka)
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
                          : e === 'alpha' && t === 'slices'
                            ? 'long'
                            : (e === 'Inpt' || e === 'Otpt') && i._classID === 'HsbP'
                              ? 'enum'
                              : (e === 'Inpt' || e === 'Otpt') && i._classID === 'LvlA'
                                ? 'VlLs'
                                : e === 'Intr' && typeof n == 'boolean'
                                  ? 'bool'
                                  : e === 'PgPs'
                                    ? 'enum'
                                    : e === 'LghD' && i._classID === 'oilPaint'
                                      ? 'long'
                                      : (0, $.ownValue)(Pr, e);
  }
  function Ft(e) {
    let n = (0, ne.readInt32)(e);
    return (0, ne.readAsciiString)(e, n || 4);
  }
  function st(e, n) {
    if (
      n.length === 4 &&
      n !== 'warp' &&
      n !== 'time' &&
      n !== 'hold' &&
      n !== 'list' &&
      n !== 'json'
    )
      ((0, se.writeInt32)(e, 0), (0, se.writeSignature)(e, n));
    else {
      (0, se.writeInt32)(e, n.length);
      for (let t = 0; t < n.length; t++) (0, se.writeUint8)(e, n.charCodeAt(t));
    }
  }
  function Ia(e, n, t = 0) {
    let i = Mn(e);
    (0, ne.consumeMemory)(e, ne.NODE_COST);
    let r = n ? { _name: i.name, _classID: i.classID } : {},
      o = (0, ne.readUint32)(e);
    for (let a = 0; a < o; a++) {
      let s = Ft(e);
      (0, ne.consumeMemory)(e, s.length);
      let c = (0, ne.readSignature)(e),
        l = Ff(e, c, n, t + 1);
      (0, x1.setProperty)(r, s, l);
    }
    return r;
  }
  D.outputSettingsRoot = 'outputSettings';
  function Ma(e, n, t, i, r) {
    var o;
    (e.logMissingFeatures && !t && e.log('Missing classId for: ', n, t, i),
      (0, se.writeUnicodeStringWithPadding)(e, n),
      r === D.outputSettingsRoot && t === 'null'
        ? ((0, se.writeInt32)(e, 4), (0, se.writeSignature)(e, t))
        : st(e, t));
    let s = Object.keys(i).filter(c => c !== '_name' && c !== '_classID' && i[c] !== void 0);
    (0, se.writeUint32)(e, s.length);
    for (let c of s) {
      let l = M1(c, i[c], r, i),
        f = r,
        d = (0, $.ownValue)(Cf, c);
      (t === D.cameraRawFilterClassID &&
        ((l =
          (o = (0, $.ownValue)(D.cameraRawFilterKeyTypes, c)) !== null && o !== void 0
            ? o
            : 'long'),
        (f = D.cameraRawFilterClassID)),
        c === 'bounds' && r === 'text'
          ? (d = P('', 'bounds'))
          : c === 'origin'
            ? ((l = r === 'slices' ? 'enum' : 'Objc'), t === 'PixelSource' && ((d = oe), (f = ka)))
            : c === 'Ofst' && r === D.layerStateRoot && typeof i[c].Hrzn == 'number'
              ? ((d = oe), (f = ka))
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
                                ? ((l = 'Objc'), (d = P('', 'Rct1')))
                                : c === 'Scl '
                                  ? typeof i[c] == 'object' && 'Hrzn' in i[c]
                                    ? ((l = 'Objc'), (d = oe))
                                    : typeof i[c] == 'number'
                                      ? (l = 'long')
                                      : (l = 'UntF')
                                  : c === 'audioClipGroupList' && s.length === 1
                                    ? (l = 'VlLs')
                                    : (c === 'Strt' || c === 'Brgh') && 'H   ' in i
                                      ? (l = 'doub')
                                      : c === 'Wdth' && typeof i[c] == 'object'
                                        ? (l = 'UntF')
                                        : c === 'Ofst' && typeof i[c] == 'number'
                                          ? (l = 'long')
                                          : c === 'Strt' && typeof i[c] == 'object'
                                            ? ((l = 'Objc'), (d = oe))
                                            : k1.indexOf(c) !== -1
                                              ? (l =
                                                  (t === 'RGBC' && r !== 'artd') ||
                                                  I1.indexOf(t) !== -1
                                                    ? 'doub'
                                                    : 'long')
                                              : c === 'profile'
                                                ? (l =
                                                    t === 'printOutput' || t === 'proofSetup'
                                                      ? 'TEXT'
                                                      : 'tdta')
                                                : c === 'alis' && typeof i[c] == 'string'
                                                  ? (l = /[^\x00-\xff]/.test(i[c])
                                                      ? 'TEXT'
                                                      : 'alis')
                                                  : c === 'strokeStyleContent'
                                                    ? i[c]['Clr ']
                                                      ? (d = P('', 'solidColorLayer'))
                                                      : i[c].Grad
                                                        ? (d = P('', 'gradientLayer'))
                                                        : i[c].Ptrn
                                                          ? (d = P('', 'patternLayer'))
                                                          : e.logMissingFeatures &&
                                                            e.log(
                                                              'Invalid strokeStyleContent value',
                                                              i[c]
                                                            )
                                                    : c === 'bounds' &&
                                                      r === 'quiltWarp' &&
                                                      (d = P('', 'classFloatRect')),
        d &&
          d.classID === 'RGBC' &&
          ('H   ' in i[c]
            ? (d = { classID: 'HSBC', name: '' })
            : 'Cyn ' in i[c]
              ? (d = { classID: 'CMYC', name: '' })
              : 'Lmnc' in i[c]
                ? (d = { classID: 'LbCl', name: '' })
                : 'Gry ' in i[c] && (d = { classID: 'Grsc', name: '' })),
        l || (l = Af(i[c])),
        st(e, c),
        (0, se.writeSignature)(e, l || 'long'),
        Ef(e, l || 'long', i[c], c, d, f),
        e.logMissingFeatures && !l && e.log(`Missing descriptor field type for: '${c}' in`, i));
    }
  }
  var C1 = 1e3;
  function Ff(e, n, t, i) {
    if (i > C1) throw new Error('Descriptor is nested too deeply');
    switch (((0, ne.consumeMemory)(e, ne.NODE_COST), n)) {
      case 'obj ':
        return F1(e);
      case 'Objc':
      case 'GlbO':
        return Ia(e, t, i + 1);
      case 'VlLs': {
        let r = (0, ne.readInt32)(e),
          o = [];
        for (let a = 0; a < r; a++) {
          let s = (0, ne.readSignature)(e);
          o.push(Ff(e, s, t, i + 1));
        }
        return o;
      }
      case 'doub':
        return (0, ne.readFloat64)(e);
      case 'UntF': {
        let r = (0, ne.readSignature)(e),
          o = (0, ne.readFloat64)(e),
          a = Sa.get(r);
        if (!a) throw new Error(`Invalid units: ${r}`);
        return { units: a, value: o };
      }
      case 'UnFl': {
        let r = (0, ne.readSignature)(e),
          o = (0, ne.readFloat32)(e),
          a = Sa.get(r);
        if (!a) throw new Error(`Invalid units: ${r}`);
        return { units: a, value: o };
      }
      case 'TEXT': {
        let r = (0, ne.readUnicodeString)(e);
        return ((0, ne.consumeMemory)(e, r.length * 2), r);
      }
      case 'enum': {
        let r = Ft(e),
          o = Ft(e);
        return ((0, ne.consumeMemory)(e, r.length + o.length), `${r}.${o}`);
      }
      case 'long':
        return (0, ne.readInt32)(e);
      case 'comp': {
        let r = (0, ne.readUint32)(e);
        return { low: (0, ne.readUint32)(e), high: r };
      }
      case 'bool':
        return !!(0, ne.readUint8)(e);
      case 'type':
      case 'GlbC':
        return Mn(e);
      case 'alis': {
        let r = (0, ne.readInt32)(e),
          o = (0, ne.readAsciiString)(e, r);
        return ((0, ne.consumeMemory)(e, o.length), o);
      }
      case 'tdta': {
        let r = (0, ne.readInt32)(e);
        if (r > e.view.byteLength - e.offset) throw new Error(`Invalid tdta length: ${r}`);
        return (0, ne.readBytes)(e, r);
      }
      case 'ObAr': {
        ((0, ne.readInt32)(e), (0, ne.readUnicodeString)(e), Ft(e));
        let r = (0, ne.readInt32)(e),
          o = [];
        for (let a = 0; a < r; a++) {
          let s = Ft(e);
          ((0, ne.readSignature)(e), (0, ne.readSignature)(e));
          let c = (0, ne.readInt32)(e);
          (0, ne.consumeMemory)(e, ne.NODE_COST + s.length + Math.max(0, c) * 8);
          let l = [];
          for (let f = 0; f < c; f++) l.push((0, ne.readFloat64)(e));
          o.push({ type: s, values: l });
        }
        return o;
      }
      case 'Pth ': {
        (0, ne.readInt32)(e);
        let r = (0, ne.readSignature)(e);
        (0, ne.readInt32LE)(e);
        let o = (0, ne.readInt32LE)(e),
          a = (0, ne.readUnicodeStringWithLengthLE)(e, o);
        return ((0, ne.consumeMemory)(e, a.length * 2), { sig: r, path: a });
      }
      default:
        throw new Error(`Invalid TySh descriptor OSType: ${n} at ${e.offset.toString(16)}`);
    }
  }
  var O1 = { meshPoints: 'rationalPoint', quiltSliceX: 'UntF', quiltSliceY: 'UntF' };
  function Ef(e, n, t, i, r, o) {
    var a;
    switch (n) {
      case 'obj ':
        L1(e, i, t);
        break;
      case 'Objc':
      case 'GlbO': {
        if (typeof t != 'object')
          throw new Error(`Invalid struct value: ${JSON.stringify(t)}, key: ${i}`);
        if (!r && !t._classID)
          throw new Error(`Missing ext type for: '${i}' (${JSON.stringify(t)})`);
        let s = t._name || r?.name || '',
          c = t._classID || r.classID;
        Ma(e, s, c, t, o);
        break;
      }
      case 'VlLs':
        if (!Array.isArray(t))
          throw new Error(`Invalid list value: ${JSON.stringify(t)}, key: ${i}`);
        (0, se.writeInt32)(e, t.length);
        for (let s = 0; s < t.length; s++) {
          let c =
            o === D.cameraRawFilterClassID
              ? 'long'
              : (a = (0, $.ownValue)(Df, i)) !== null && a !== void 0
                ? a
                : Af(t[s]);
          ((0, se.writeSignature)(e, c || 'long'),
            Ef(e, c || 'long', t[s], `${i}[]`, (0, $.ownValue)(Of, i), o),
            e.logMissingFeatures && !c && e.log(`Missing descriptor array type for: '${i}' in`, t));
        }
        break;
      case 'doub':
        if (typeof t != 'number')
          throw new Error(`Invalid number value: ${JSON.stringify(t)}, key: ${i}`);
        (0, se.writeFloat64)(e, t);
        break;
      case 'UntF': {
        let s = xa.get(t.units);
        if (!s) throw new Error(`Invalid units: ${t.units} in ${i}`);
        ((0, se.writeSignature)(e, s), (0, se.writeFloat64)(e, t.value));
        break;
      }
      case 'UnFl': {
        let s = xa.get(t.units);
        if (!s) throw new Error(`Invalid units: ${t.units} in ${i}`);
        ((0, se.writeSignature)(e, s), (0, se.writeFloat32)(e, t.value));
        break;
      }
      case 'TEXT':
        (0, se.writeUnicodeStringWithPadding)(e, t);
        break;
      case 'enum': {
        if (typeof t != 'string')
          throw new Error(`Invalid enum value: ${JSON.stringify(t)}, key: ${i}`);
        let [s, c] = t.split('.');
        (st(e, s), st(e, c));
        break;
      }
      case 'long':
        if (typeof t != 'number')
          throw new Error(`Invalid integer value: ${JSON.stringify(t)}, key: ${i}`);
        (0, se.writeInt32)(e, Math.round(t));
        break;
      case 'comp':
        if (!t || typeof t != 'object')
          throw new Error(`Invalid large integer value: ${JSON.stringify(t)}, key: ${i}`);
        ((0, se.writeUint32)(e, t.high >>> 0), (0, se.writeUint32)(e, t.low >>> 0));
        break;
      case 'bool':
        if (typeof t != 'boolean')
          throw new Error(`Invalid boolean value: ${JSON.stringify(t)}, key: ${i}`);
        (0, se.writeUint8)(e, t ? 1 : 0);
        break;
      case 'type':
      case 'GlbC':
        if (!t || typeof t != 'object')
          throw new Error(`Invalid class value: ${JSON.stringify(t)}, key: ${i}`);
        ((0, se.writeUnicodeStringWithPadding)(e, t.name || ''), st(e, t.classID));
        break;
      case 'alis': {
        if (typeof t != 'string')
          throw new Error(`Invalid alias value: ${JSON.stringify(t)}, key: ${i}`);
        (0, se.writeInt32)(e, t.length);
        for (let s = 0; s < t.length; s++) (0, se.writeUint8)(e, t.charCodeAt(s) & 255);
        break;
      }
      case 'tdta':
        ((0, se.writeInt32)(e, t.byteLength), (0, se.writeBytes)(e, t));
        break;
      case 'ObAr': {
        ((0, se.writeInt32)(e, 16), (0, se.writeUnicodeStringWithPadding)(e, ''));
        let s = (0, $.ownValue)(O1, i);
        if (!s) throw new Error(`Not implemented ObArType for: ${i}`);
        (st(e, s), (0, se.writeInt32)(e, t.length));
        for (let c = 0; c < t.length; c++) {
          (st(e, t[c].type),
            (0, se.writeSignature)(e, 'UnFl'),
            (0, se.writeSignature)(e, '#Pxl'),
            (0, se.writeInt32)(e, t[c].values.length));
          for (let l = 0; l < t[c].values.length; l++) (0, se.writeFloat64)(e, t[c].values[l]);
        }
        break;
      }
      case 'Pth ': {
        let s = t.path + '\0',
          c = 12 + s.length * 2;
        ((0, se.writeInt32)(e, c),
          (0, se.writeSignature)(e, t.sig),
          (0, se.writeInt32LE)(e, c),
          (0, se.writeInt32LE)(e, s.length),
          (0, se.writeUnicodeStringWithoutLengthLE)(e, s));
        break;
      }
      default:
        throw new Error(`Not implemented descriptor OSType: ${n}`);
    }
  }
  var A1 = ['prop', 'Clss', 'Enmr', 'rele', 'Idnt', 'indx', 'name'];
  function D1(e) {
    return !!e && typeof e == 'object' && A1.indexOf(e.type) !== -1;
  }
  function F1(e) {
    let n = (0, ne.readInt32)(e),
      t = [];
    for (let i = 0; i < n; i++) {
      let r = (0, ne.readSignature)(e);
      switch (((0, ne.consumeMemory)(e, ne.NODE_COST), r)) {
        case 'prop': {
          Mn(e);
          let o = Ft(e);
          ((0, ne.consumeMemory)(e, o.length), t.push(o));
          break;
        }
        case 'Clss':
          t.push(Mn(e));
          break;
        case 'Enmr': {
          Mn(e);
          let o = Ft(e),
            a = Ft(e);
          ((0, ne.consumeMemory)(e, o.length + a.length), t.push(`${o}.${a}`));
          break;
        }
        case 'rele':
          (Mn(e), t.push((0, ne.readUint32)(e)));
          break;
        case 'Idnt':
        case 'indx':
          t.push((0, ne.readInt32)(e));
          break;
        case 'name': {
          Mn(e);
          let o = (0, ne.readUnicodeString)(e);
          ((0, ne.consumeMemory)(e, o.length * 2), t.push(o));
          break;
        }
        default:
          throw new Error(`Invalid descriptor reference type: ${r}`);
      }
    }
    return t;
  }
  function Lf(e) {
    if (typeof e == 'string') {
      let n = /^([a-z ]{4}|[a-z]{5,})\.([a-z ]+)$/i.exec(e);
      return n
        ? { type: 'Enmr', _name: '', _classID: n[1], typeID: n[1], enumValue: n[2] }
        : { type: 'name', _name: '', _classID: 'Lyr ', value: e };
    } else {
      if (typeof e == 'number') return { type: 'Idnt', value: e };
      if (e && typeof e == 'object' && typeof e.classID == 'string')
        return { type: 'Clss', _name: e.name || '', _classID: e.classID };
      throw new Error(`Invalid descriptor reference value: ${JSON.stringify(e)}`);
    }
  }
  function E1(e) {
    return e.map(n => {
      let t = Lf(n);
      return (t.type === 'Enmr' && (t._classID = 'Path'), t);
    });
  }
  function L1(e, n, t) {
    if (!Array.isArray(t))
      throw new Error(`Invalid reference value: ${JSON.stringify(t)}, key: ${n}`);
    (0, se.writeInt32)(e, t.length);
    for (let i of t) {
      let r = D1(i) ? i : Lf(i);
      switch (((0, se.writeSignature)(e, r.type), r.type)) {
        case 'prop':
          (Kn(e, r._name || '', r._classID), st(e, r.keyID));
          break;
        case 'Clss':
          Kn(e, r._name || '', r._classID);
          break;
        case 'Enmr':
          (Kn(e, r._name || '', r._classID), st(e, r.typeID), st(e, r.enumValue));
          break;
        case 'rele':
          (Kn(e, r._name || '', r._classID), (0, se.writeUint32)(e, r.value));
          break;
        case 'Idnt':
        case 'indx':
          (0, se.writeInt32)(e, r.value);
          break;
        case 'name':
          (Kn(e, r._name || '', r._classID),
            (0, se.writeUnicodeStringWithPadding)(e, `${r.value}`));
          break;
        default:
          throw new Error(`Invalid descriptor reference type: ${r.type}`);
      }
    }
    return t;
  }
  function Mn(e) {
    let n = (0, ne.readUnicodeString)(e),
      t = Ft(e);
    return ((0, ne.consumeMemory)(e, n.length * 2 + t.length), { name: n, classID: t });
  }
  function Kn(e, n, t) {
    ((0, se.writeUnicodeStringWithPadding)(e, n), st(e, t));
  }
  function P1(e, n = !1) {
    let t = (0, ne.readUint32)(e);
    if (t !== 16) throw new Error(`Invalid descriptor version: ${t}`);
    return (0, ne.readWithinSection)(e, () => Ia(e, n));
  }
  function U1(e, n, t, i, r = '') {
    ((0, se.writeUint32)(e, 16), Ma(e, n, t, i, r));
  }
  function Er(e) {
    return { x: e.Hrzn, y: e.Vrtc };
  }
  function Lr(e) {
    return { Hrzn: e.x, Vrtc: e.y };
  }
  function T1(e) {
    return { top: Et(e['Top ']), left: Et(e.Left), right: Et(e.Rght), bottom: Et(e.Btom) };
  }
  function R1(e) {
    return {
      Left: Lt(e.left, 'bounds.left'),
      'Top ': Lt(e.top, 'bounds.top'),
      Rght: Lt(e.right, 'bounds.right'),
      Btom: Lt(e.bottom, 'bounds.bottom'),
    };
  }
  function Sf(e) {
    let n = {
      enabled: !!e.enab,
      position: D.FStl.decode(e.Styl),
      fillType: D.FrFl.decode(e.PntT),
      blendMode: D.BlnM.decode(e['Md  ']),
      opacity: Le(e.Opct),
      size: Hf(e['Sz  ']),
    };
    return (
      e.present !== void 0 && (n.present = e.present),
      e.showInDialog !== void 0 && (n.showInDialog = e.showInDialog),
      e.overprint !== void 0 && (n.overprint = e.overprint),
      e['Clr '] && (n.color = Cn(e['Clr '])),
      e.Grad && (n.gradient = Bf(e)),
      e.Ptrn && (n.pattern = jf(e)),
      n
    );
  }
  function xf(e) {
    let n = {};
    return (
      (n.enab = !!e.enabled),
      e.present !== void 0 && (n.present = !!e.present),
      e.showInDialog !== void 0 && (n.showInDialog = !!e.showInDialog),
      (n.Styl = D.FStl.encode(e.position)),
      (n.PntT = D.FrFl.encode(e.fillType)),
      (n['Md  '] = D.BlnM.encode(e.blendMode)),
      (n.Opct = mt(e.opacity)),
      (n['Sz  '] = Lt(e.size, 'size')),
      e.color && (n['Clr '] = On(e.color)),
      e.gradient && (n = Object.assign(Object.assign({}, n), Nf(e.gradient))),
      e.pattern && (n = Object.assign(Object.assign({}, n), Vf(e.pattern))),
      e.overprint !== void 0 && (n.overprint = !!e.overprint),
      n
    );
  }
  function Pf(e, n, t) {
    var i, r, o;
    let a = t
        ? {
            'Scl ': Pt((i = e.scale) !== null && i !== void 0 ? i : 1),
            masterFXSwitch: !e.disabled,
          }
        : {
            masterFXSwitch: !e.disabled,
            'Scl ': Pt((r = e.scale) !== null && r !== void 0 ? r : 1),
          },
      s = ['dropShadow', 'innerShadow', 'solidFill', 'gradientOverlay', 'stroke'];
    for (let f of s) if (e[f] && !Array.isArray(e[f])) throw new Error(`${f} should be an array`);
    let c = f => !!f && f.length > 1 && t,
      l = f => !!f && f.length >= 1 && (!t || f.length === 1);
    if (
      (l(e.dropShadow) && (a.DrSh = Ye(e.dropShadow[0], 'dropShadow', n)),
      c(e.dropShadow) && (a.dropShadowMulti = e.dropShadow.map(f => Ye(f, 'dropShadow', n))),
      l(e.innerShadow) && (a.IrSh = Ye(e.innerShadow[0], 'innerShadow', n)),
      c(e.innerShadow) && (a.innerShadowMulti = e.innerShadow.map(f => Ye(f, 'innerShadow', n))),
      e.outerGlow && (a.OrGl = Ye(e.outerGlow, 'outerGlow', n)),
      c(e.solidFill) && (a.solidFillMulti = e.solidFill.map(f => Ye(f, 'solidFill', n))),
      c(e.gradientOverlay) &&
        (a.gradientFillMulti = e.gradientOverlay.map(f => Ye(f, 'gradientOverlay', n))),
      c(e.stroke) && (a.frameFXMulti = e.stroke.map(f => xf(f))),
      e.innerGlow && (a.IrGl = Ye(e.innerGlow, 'innerGlow', n)),
      e.bevel && (a.ebbl = Ye(e.bevel, 'bevel', n)),
      l(e.solidFill) && (a.SoFi = Ye(e.solidFill[0], 'solidFill', n)),
      e.patternOverlay && (a.patternFill = Ye(e.patternOverlay, 'patternOverlay', n)),
      l(e.gradientOverlay) && (a.GrFl = Ye(e.gradientOverlay[0], 'gradientOverlay', n)),
      e.satin && (a.ChFX = Ye(e.satin, 'satin', n)),
      l(e.stroke) && (a.FrFX = xf((o = e.stroke) === null || o === void 0 ? void 0 : o[0])),
      t)
    ) {
      a.numModifyingFX = 0;
      for (let f of Object.keys(e)) {
        let d = e[f];
        if (!(d == null || typeof d != 'object'))
          if (Array.isArray(d)) for (let u of d) u?.enabled && a.numModifyingFX++;
          else d.enabled && a.numModifyingFX++;
      }
    }
    return a;
  }
  function Uf(e, n) {
    let t = {},
      i = e,
      {
        _name: r,
        _classID: o,
        'Scl ': a,
        masterFXSwitch: s,
        DrSh: c,
        dropShadowMulti: l,
        IrSh: f,
        innerShadowMulti: d,
        OrGl: u,
        IrGl: h,
        ebbl: p,
        SoFi: g,
        solidFillMulti: b,
        patternFill: m,
        GrFl: _,
        gradientFillMulti: v,
        ChFX: y,
        FrFX: M,
        frameFXMulti: O,
        numModifyingFX: S,
      } = i,
      I = S1(i, [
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
      s || (t.disabled = !0),
      a && (t.scale = Le(a)),
      c && (t.dropShadow = [qe(c, n)]),
      l && (t.dropShadow = l.map(C => qe(C, n))),
      f && (t.innerShadow = [qe(f, n)]),
      d && (t.innerShadow = d.map(C => qe(C, n))),
      u && (t.outerGlow = qe(u, n)),
      h && (t.innerGlow = qe(h, n)),
      p && (t.bevel = qe(p, n, 'bevel')),
      g && (t.solidFill = [qe(g, n)]),
      b && (t.solidFill = b.map(C => qe(C, n))),
      m && (t.patternOverlay = qe(m, n)),
      _ && (t.gradientOverlay = [qe(_, n)]),
      v && (t.gradientOverlay = v.map(C => qe(C, n))),
      y && (t.satin = qe(y, n)),
      M && (t.stroke = [Sf(M)]),
      O && (t.stroke = O.map(C => Sf(C))),
      n.logMissingFeatures && Object.keys(I).length && n.log('Unhandled effect keys:', I),
      t
    );
  }
  function kf(e, n) {
    let t = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        {
          time: { denominator: o, numerator: a },
          selected: s,
          animKey: c,
        } = r,
        l = { numerator: a, denominator: o },
        f = D.animInterpStyleEnum.decode(r.animInterpStyle);
      switch (c.Type) {
        case 'keyType.Opct':
          t.push({ interpolation: f, time: l, selected: s, type: 'opacity', value: Le(c.Opct) });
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
            scale: Er(c['Scl ']),
            skew: Er(c.Skew),
            rotation: c.rotation,
            translation: Er(c.translation),
          });
          break;
        case 'keyType.sheetStyle': {
          let d = { interpolation: f, time: l, selected: s, type: 'style' };
          (c.sheetStyle.Lefx && (d.style = Uf(c.sheetStyle.Lefx, n)), t.push(d));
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
  function If(e, n) {
    let t = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        { time: o, selected: a = !1, interpolation: s } = r,
        c = D.animInterpStyleEnum.encode(s),
        l;
      switch (r.type) {
        case 'opacity':
          l = { Type: 'keyType.Opct', Opct: mt(r.value) };
          break;
        case 'position':
          l = { Type: 'keyType.Pstn', Hrzn: r.x, Vrtc: r.y };
          break;
        case 'transform':
          l = {
            Type: 'keyType.Trnf',
            'Scl ': Lr(r.scale),
            Skew: Lr(r.skew),
            rotation: r.rotation,
            translation: Lr(r.translation),
          };
          break;
        case 'style':
          ((l = { Type: 'keyType.sheetStyle', sheetStyle: { Vrsn: 1, blendOptions: {} } }),
            r.style && (l.sheetStyle = { Vrsn: 1, Lefx: Pf(r.style, n, !1), blendOptions: {} }));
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
      t.push({ Vrsn: 1, animInterpStyle: c, time: o, animKey: l, selected: a });
    }
    return t;
  }
  function B1(e, n) {
    let t = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        o = { type: D.stdTrackID.decode(r.trackID), enabled: r.enab, keys: kf(r.keyList, n) };
      (r.effectParams &&
        (o.effectParams = {
          fillCanvas: r.effectParams.fillCanvas,
          zoomOrigin: r.effectParams.zoomOrigin,
          keys: kf(r.effectParams.keyList, n),
        }),
        t.push(o));
    }
    return t;
  }
  function z1(e, n) {
    let t = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i];
      t.push(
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
                    keyList: If(r.effectParams.keys, n),
                    fillCanvas: r.effectParams.fillCanvas,
                    zoomOrigin: r.effectParams.zoomOrigin,
                  },
                }
              : {}
          ),
          { keyList: If(r.keys, n) }
        )
      );
    }
    return t;
  }
  function qe(e, n, t) {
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
          i.color = Cn(o);
          break;
        case 'hglC':
          i.highlightColor = Cn(o);
          break;
        case 'sdwC':
          i.shadowColor = Cn(o);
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
          i.opacity = Le(o);
          break;
        case 'hglO':
          i.highlightOpacity = Le(o);
          break;
        case 'sdwO':
          i.shadowOpacity = Le(o);
          break;
        case 'lagl':
          i.angle = qn(o);
          break;
        case 'Angl':
          i.angle = qn(o);
          break;
        case 'Lald':
          i.altitude = qn(o);
          break;
        case 'Sftn':
          i.soften = Et(o);
          break;
        case 'srgR':
          i.strength = Le(o);
          break;
        case 'blur':
          i.size = Et(o);
          break;
        case 'Nose':
          i.noise = Le(o);
          break;
        case 'Inpr':
          i.range = Le(o);
          break;
        case 'Ckmt':
          i.choke = Et(o);
          break;
        case 'ShdN':
          i.jitter = Le(o);
          break;
        case 'Dstn':
          i.distance = Et(o);
          break;
        case 'Scl ':
          i.scale = Le(o);
          break;
        case 'Ptrn':
          i.pattern = { name: o['Nm  '], id: o.Idnt };
          break;
        case 'phase':
          i.phase = zf(o);
          break;
        case 'Ofst':
          i.offset = { x: Le(o.Hrzn), y: Le(o.Vrtc) };
          break;
        case 'MpgS':
        case 'TrnS': {
          let a = {
            name: o['Nm  '],
            curve: o['Crv '].map(s =>
              s.Cnty !== void 0
                ? { x: s.Hrzn, y: s.Vrtc, curved: s.Cnty }
                : { x: s.Hrzn, y: s.Vrtc }
            ),
          };
          t === 'bevel' && r === 'MpgS' ? (i.shapeContour = a) : (i.contour = a);
          break;
        }
        case 'Grad':
          i.gradient = Tf(o);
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
          n.logMissingFeatures && n.log(`Invalid effect key: '${r}', value:`, o);
      }
    }
    return i;
  }
  function Ye(e, n, t) {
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
          i['Clr '] = On(a);
          break;
        case 'highlightColor':
          i.hglC = On(a);
          break;
        case 'shadowColor':
          i.sdwC = On(a);
          break;
        case 'position':
          i.Styl = D.FStl.encode(a);
          break;
        case 'blendMode':
          i['Md  '] = D.BlnM.encode(a);
          break;
        case 'highlightBlendMode':
          i.hglM = D.BlnM.encode(a);
          break;
        case 'shadowBlendMode':
          i.sdwM = D.BlnM.encode(a);
          break;
        case 'style':
          i.bvlS = D.BESl.encode(a);
          break;
        case 'direction':
          i.bvlD = D.BESs.encode(a);
          break;
        case 'technique':
          n === 'bevel' ? (i.bvlT = D.bvlT.encode(a)) : (i.GlwT = D.BETE.encode(a));
          break;
        case 'source':
          i.glwS = D.IGSr.encode(a);
          break;
        case 'type':
          i.Type = D.GrdT.encode(a);
          break;
        case 'interpolationMethod':
          i[n === 'outerGlow' || n === 'innerGlow' ? 'gradientsInterpolationMethod' : 'gs99'] =
            D.gradientInterpolationMethodType.encode(a);
          break;
        case 'opacity':
          i.Opct = mt(a);
          break;
        case 'highlightOpacity':
          i.hglO = mt(a);
          break;
        case 'shadowOpacity':
          i.sdwO = mt(a);
          break;
        case 'angle':
          n === 'gradientOverlay' || n === 'patternOverlay' ? (i.Angl = An(a)) : (i.lagl = An(a));
          break;
        case 'altitude':
          i.Lald = An(a);
          break;
        case 'soften':
          i.Sftn = Lt(a, o);
          break;
        case 'strength':
          i.srgR = mt(a);
          break;
        case 'size':
          i.blur = Lt(a, o);
          break;
        case 'noise':
          i.Nose = mt(a);
          break;
        case 'range':
          i.Inpr = mt(a);
          break;
        case 'choke':
          i.Ckmt = Lt(a, o);
          break;
        case 'jitter':
          i.ShdN = mt(a);
          break;
        case 'distance':
          i.Dstn = Lt(a, o);
          break;
        case 'scale':
          i['Scl '] = mt(a);
          break;
        case 'pattern':
          i.Ptrn = { 'Nm  ': a.name, Idnt: a.id };
          break;
        case 'phase':
          i.phase = { Hrzn: a.x, Vrtc: a.y };
          break;
        case 'offset':
          i.Ofst = { Hrzn: Pt(a.x), Vrtc: Pt(a.y) };
          break;
        case 'contour':
          i[n === 'satin' ? 'MpgS' : 'TrnS'] = Mf(a);
          break;
        case 'shapeContour':
          i.MpgS = Mf(a);
          break;
        case 'gradient':
          i.Grad = Rf(a);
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
          t.logMissingFeatures && t.log(`Invalid effect key: '${o}', value:`, a);
      }
    }
    return i;
  }
  function Mf(e) {
    return {
      'Nm  ': e.name,
      'Crv ': e.curve.map(n =>
        n.curved !== void 0 ? { Hrzn: n.x, Vrtc: n.y, Cnty: !!n.curved } : { Hrzn: n.x, Vrtc: n.y }
      ),
    };
  }
  function Tf(e) {
    return e.GrdF === 'GrdF.CstS'
      ? {
          type: 'solid',
          name: e['Nm  '],
          smoothness: e.Intr / 4096,
          colorStops: e.Clrs.map(t => {
            let i = {
              color: t['Clr '] ? Cn(t['Clr ']) : { r: 0, g: 0, b: 0 },
              location: t.Lctn / 4096,
              midpoint: t.Mdpn / 100,
            };
            if (t.Type)
              try {
                let r = D.Clry.decode(t.Type);
                r !== 'user' && (i.type = r);
              } catch {}
            return i;
          }),
          opacityStops: e.Trns.map(t => ({
            opacity: Le(t.Opct),
            location: t.Lctn / 4096,
            midpoint: t.Mdpn / 100,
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
          min: e['Mnm '].map(n => n / 100),
          max: e['Mxm '].map(n => n / 100),
        };
  }
  function Rf(e) {
    var n, t;
    return e.type === 'solid'
      ? {
          'Nm  ': e.name || '',
          GrdF: 'GrdF.CstS',
          Intr: Math.round(((n = e.smoothness) !== null && n !== void 0 ? n : 1) * 4096),
          Clrs: e.colorStops.map(r => {
            var o, a;
            return {
              'Clr ': On(r.color),
              Type: D.Clry.encode((o = r.type) !== null && o !== void 0 ? o : 'user'),
              Lctn: Math.round(r.location * 4096),
              Mdpn: Math.round(((a = r.midpoint) !== null && a !== void 0 ? a : 0.5) * 100),
            };
          }),
          Trns: e.opacityStops.map(r => {
            var o;
            return {
              Opct: Pt(r.opacity),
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
          Smth: Math.round(((t = e.roughness) !== null && t !== void 0 ? t : 1) * 4096),
          'Mnm ': (e.min || [0, 0, 0, 0]).map(i => Math.round(i * 100)),
          'Mxm ': (e.max || [1, 1, 1, 1]).map(i => Math.round(i * 100)),
        };
  }
  function Bf(e) {
    let n = Tf(e.Grad);
    return (
      (n.style = D.GrdT.decode(e.Type)),
      e.Dthr !== void 0 && (n.dither = e.Dthr),
      e.gradientsInterpolationMethod !== void 0 &&
        (n.interpolationMethod = D.gradientInterpolationMethodType.decode(
          e.gradientsInterpolationMethod
        )),
      e.Rvrs !== void 0 && (n.reverse = e.Rvrs),
      e.Angl !== void 0 && (n.angle = qn(e.Angl)),
      e['Scl '] !== void 0 && (n.scale = Le(e['Scl '])),
      e.Algn !== void 0 && (n.align = e.Algn),
      e.Ofst !== void 0 && (n.offset = { x: Le(e.Ofst.Hrzn), y: Le(e.Ofst.Vrtc) }),
      e.gradientAspectRatio !== void 0 && (n.aspectRatio = e.gradientAspectRatio),
      e.noisePreSeed !== void 0 && (n.noisePreSeed = e.noisePreSeed),
      n
    );
  }
  function zf({ Hrzn: e, Vrtc: n }) {
    return { x: typeof e == 'number' ? e : e.value, y: typeof n == 'number' ? n : n.value };
  }
  function jf(e) {
    let n = { name: e.Ptrn['Nm  '], id: e.Ptrn.Idnt };
    return (
      e.Algn !== void 0 && (n.align = e.Algn),
      e.Lnkd !== void 0 && (n.linked = e.Lnkd),
      e.phase !== void 0 && (n.phase = zf(e.phase)),
      e['Scl '] !== void 0 && (n.scale = Le(e['Scl '])),
      e.Angl !== void 0 && (n.angle = qn(e.Angl)),
      n
    );
  }
  function j1(e) {
    if ('Grad' in e) return Bf(e);
    if ('Ptrn' in e) return Object.assign({ type: 'pattern' }, jf(e));
    if ('Clr ' in e) return { type: 'color', color: Cn(e['Clr ']) };
    throw new Error('Invalid vector content');
  }
  function Nf(e) {
    let n = {};
    return (
      e.dither !== void 0 && (n.Dthr = e.dither),
      e.interpolationMethod !== void 0 &&
        (n.gradientsInterpolationMethod = D.gradientInterpolationMethodType.encode(
          e.interpolationMethod
        )),
      e.reverse !== void 0 && (n.Rvrs = e.reverse),
      e.aspectRatio !== void 0 && (n.gradientAspectRatio = e.aspectRatio),
      e.angle !== void 0 && (n.Angl = An(e.angle)),
      (n.Type = D.GrdT.encode(e.style)),
      e.align !== void 0 && (n.Algn = e.align),
      e.scale !== void 0 && (n['Scl '] = Pt(e.scale)),
      e.offset && (n.Ofst = { Hrzn: Pt(e.offset.x), Vrtc: Pt(e.offset.y) }),
      e.noisePreSeed !== void 0 && (n.noisePreSeed = e.noisePreSeed),
      (n.Grad = Rf(e)),
      n
    );
  }
  function Vf(e) {
    let n = { Ptrn: { 'Nm  ': e.name || '', Idnt: e.id || '' } };
    return (
      e.align !== void 0 && (n.Algn = !!e.align),
      e.linked !== void 0 && (n.Lnkd = !!e.linked),
      e.phase !== void 0 && (n.phase = { Hrzn: e.phase.x, Vrtc: e.phase.y }),
      e.scale !== void 0 && (n['Scl '] = Pt(e.scale)),
      e.angle !== void 0 && (n.Angl = An(e.angle)),
      n
    );
  }
  function N1(e) {
    return e.type === 'color'
      ? { key: 'SoCo', descriptor: { 'Clr ': On(e.color) } }
      : e.type === 'pattern'
        ? { key: 'PtFl', descriptor: Vf(e) }
        : { key: 'GdFl', descriptor: Nf(e) };
  }
  var V1 = {
    'H   ': [e => e / 360, e => e * 360],
    Strt: [e => e / 100, e => e * 100],
    Brgh: [e => e / 100, e => e * 100],
    'Cyn ': [e => (e * 255) / 100, e => (e * 100) / 255],
    Mgnt: [e => (e * 255) / 100, e => (e * 100) / 255],
    'Ylw ': [e => (e * 255) / 100, e => (e * 100) / 255],
    Blck: [e => (e * 255) / 100, e => (e * 100) / 255],
    'Gry ': [e => (e * 255) / 100, e => (e * 100) / 255],
    Lmnc: [e => e / 100, e => e * 100],
    'A   ': [$.normalizeLabAB, $.denormalizeLabAB],
    'B   ': [$.normalizeLabAB, $.denormalizeLabAB],
  };
  function gt(e, n) {
    let t = V1[e];
    if (!t) return n;
    let [i, r] = t,
      o = r(n);
    if (!isFinite(o)) return o;
    for (let a = 1; a < 17; a++) {
      let s = +o.toPrecision(a);
      if (i(s) === n) return s;
    }
    return o;
  }
  function Gf(e) {
    return e._classID === 'BkCl' || 'Bk  ' in e || 'bookID' in e;
  }
  function Cn(e) {
    var n, t, i;
    let r = G1(e);
    if (Gf(e)) {
      let o = e,
        a = o.bookKey;
      r.book = {
        book: (n = o['Bk  ']) !== null && n !== void 0 ? n : '',
        name: (t = o['Nm  ']) !== null && t !== void 0 ? t : '',
        bookID: (i = o.bookID) !== null && i !== void 0 ? i : 0,
        bookKey: typeof a == 'string' ? a : a ? String.fromCharCode(...Array.from(a)) : '',
      };
    }
    return r;
  }
  function G1(e) {
    if ('H   ' in e) return { h: $f(e['H   ']), s: e.Strt / 100, b: e.Brgh / 100 };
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
        a: (0, $.normalizeLabAB)(e['A   ']),
        b: (0, $.normalizeLabAB)(e['B   ']),
      };
    if ('redFloat' in e) return { fr: e.redFloat, fg: e.greenFloat, fb: e.blueFloat };
    if (Gf(e)) return { r: 0, g: 0, b: 0 };
    throw new Error('Unsupported color descriptor');
  }
  function On(e) {
    let n = $1(e);
    if (e?.book) {
      let { book: t, name: i, bookID: r, bookKey: o } = e.book,
        a = new Uint8Array(o.length);
      for (let s = 0; s < a.length; s++) a[s] = o.charCodeAt(s) & 255;
      Object.assign(n, { 'Bk  ': t, 'Nm  ': i, bookID: r, bookKey: a });
    }
    return n;
  }
  function $1(e) {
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
          'H   ': An(gt('H   ', e.h || 0)),
          Strt: gt('Strt', e.s || 0),
          Brgh: gt('Brgh', e.b || 0),
        };
      if ('c' in e)
        return {
          _name: '',
          _classID: 'CMYC',
          'Cyn ': gt('Cyn ', e.c || 0),
          Mgnt: gt('Mgnt', e.m || 0),
          'Ylw ': gt('Ylw ', e.y || 0),
          Blck: gt('Blck', e.k || 0),
        };
      if ('l' in e)
        return {
          _name: '',
          _classID: 'LbCl',
          Lmnc: gt('Lmnc', e.l || 0),
          'A   ': gt('A   ', e.a || 0),
          'B   ': gt('B   ', e.b || 0),
        };
      if ('k' in e) return { _name: '', _classID: 'Grsc', 'Gry ': gt('Gry ', e.k || 0) };
      throw new Error('Invalid color value');
    } else return { _name: '', _classID: 'RGBC', 'Rd  ': 0, 'Grn ': 0, 'Bl  ': 0 };
  }
  function qn(e) {
    if (e === void 0) return 0;
    if (e.units !== 'Angle') throw new Error(`Invalid units: ${e.units}`);
    return e.value;
  }
  function Le(e) {
    if (e === void 0) return 1;
    if (e.units !== 'Percent') throw new Error(`Invalid units: ${e.units}`);
    return e.value / 100;
  }
  function $f(e) {
    if (e === void 0) return 1;
    if (e.units === 'Percent') return e.value / 100;
    if (e.units === 'Angle') return e.value / 360;
    throw new Error(`Invalid units: ${e.units}`);
  }
  function Et({ units: e, value: n }) {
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
      throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: n })}`);
    return { value: n, units: e };
  }
  function Hf(e, n = 'Pixels') {
    return typeof e == 'number' ? { value: e, units: n } : Et(e);
  }
  function H1({ units: e, value: n }, t) {
    if (e !== t) throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: n })}`);
    return n;
  }
  function An(e) {
    return { units: 'Angle', value: e || 0 };
  }
  function mt(e) {
    return { units: 'Percent', value: Math.round((e || 0) * 100) };
  }
  function Pt(e) {
    return { units: 'Percent', value: (e || 0) * 100 };
  }
  function Lt(e, n) {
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
      t !== 'Density' &&
      t !== 'Distance'
    )
      throw new Error(`Invalid units in ${JSON.stringify(e)} (key: ${n})`);
    return { units: t, value: i };
  }
  function X1({ numerator: e, denominator: n }) {
    return { numerator: e, denominator: n };
  }
  D.textGridding = (0, $.createEnum)('textGridding', 'none', { none: 'None', round: 'Rnd ' });
  D.Ornt = (0, $.createEnum)('Ornt', 'horizontal', { horizontal: 'Hrzn', vertical: 'Vrtc' });
  D.Annt = (0, $.createEnum)('Annt', 'sharp', {
    none: 'Anno',
    sharp: 'antiAliasSharp',
    crisp: 'AnCr',
    strong: 'AnSt',
    smooth: 'AnSm',
    platform: 'antiAliasPlatformGray',
    platformLCD: 'antiAliasPlatformLCD',
  });
  D.warpStyle = (0, $.createEnum)('warpStyle', 'none', {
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
  D.BlnM = (0, $.createEnum)('BlnM', 'normal', {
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
  D.BESl = (0, $.createEnum)('BESl', 'inner bevel', {
    'inner bevel': 'InrB',
    'outer bevel': 'OtrB',
    emboss: 'Embs',
    'pillow emboss': 'PlEb',
    'stroke emboss': 'strokeEmboss',
  });
  D.bvlT = (0, $.createEnum)('bvlT', 'smooth', {
    smooth: 'SfBL',
    'chisel hard': 'PrBL',
    'chisel soft': 'Slmt',
  });
  D.BESs = (0, $.createEnum)('BESs', 'up', { up: 'In  ', down: 'Out ' });
  D.BETE = (0, $.createEnum)('BETE', 'softer', { softer: 'SfBL', precise: 'PrBL' });
  D.IGSr = (0, $.createEnum)('IGSr', 'edge', { edge: 'SrcE', center: 'SrcC' });
  D.GrdT = (0, $.createEnum)('GrdT', 'linear', {
    linear: 'Lnr ',
    radial: 'Rdl ',
    angle: 'Angl',
    reflected: 'Rflc',
    diamond: 'Dmnd',
  });
  D.animInterpStyleEnum = (0, $.createEnum)('animInterpStyle', 'linear', {
    linear: 'Lnr ',
    hold: 'hold',
  });
  D.stdTrackID = (0, $.createEnum)('stdTrackID', 'opacity', {
    opacity: 'opacityTrack',
    style: 'styleTrack',
    sheetTransform: 'sheetTransformTrack',
    sheetPosition: 'sheetPositionTrack',
    globalLighting: 'globalLightingTrack',
  });
  D.gradientInterpolationMethodType = (0, $.createEnum)(
    'gradientInterpolationMethodType',
    'perceptual',
    { perceptual: 'Perc', linear: 'Lnr ', classic: 'Gcls', smooth: 'Smoo' }
  );
  D.Clry = (0, $.createEnum)('Clry', 'user', {
    user: 'UsrS',
    foreground: 'FrgC',
    background: 'BckC',
  });
  D.ClrS = (0, $.createEnum)('ClrS', 'rgb', { rgb: 'RGBC', hsb: 'HSBl', lab: 'LbCl', hsl: 'HSLC' });
  D.FStl = (0, $.createEnum)('FStl', 'outside', {
    outside: 'OutF',
    center: 'CtrF',
    inside: 'InsF',
  });
  D.FrFl = (0, $.createEnum)('FrFl', 'color', { color: 'SClr', gradient: 'GrFl', pattern: 'Ptrn' });
  D.ESliceType = (0, $.createEnum)('ESliceType', 'image', { image: 'Img ', noImage: 'noImage' });
  D.ESliceHorzAlign = (0, $.createEnum)('ESliceHorzAlign', 'default', { default: 'default' });
  D.ESliceVertAlign = (0, $.createEnum)('ESliceVertAlign', 'default', { default: 'default' });
  D.ESliceOrigin = (0, $.createEnum)('ESliceOrigin', 'userGenerated', {
    userGenerated: 'userGenerated',
    autoGenerated: 'autoGenerated',
    layer: 'layer',
  });
  D.ESliceBGColorType = (0, $.createEnum)('ESliceBGColorType', 'none', {
    none: 'None',
    matte: 'matte',
    color: 'Clr ',
  });
  D.strokeStyleLineCapType = (0, $.createEnum)('strokeStyleLineCapType', 'butt', {
    butt: 'strokeStyleButtCap',
    round: 'strokeStyleRoundCap',
    square: 'strokeStyleSquareCap',
  });
  D.strokeStyleLineJoinType = (0, $.createEnum)('strokeStyleLineJoinType', 'miter', {
    miter: 'strokeStyleMiterJoin',
    round: 'strokeStyleRoundJoin',
    bevel: 'strokeStyleBevelJoin',
  });
  D.strokeStyleLineAlignment = (0, $.createEnum)('strokeStyleLineAlignment', 'inside', {
    inside: 'strokeStyleAlignInside',
    center: 'strokeStyleAlignCenter',
    outside: 'strokeStyleAlignOutside',
  });
  D.BlrM = (0, $.createEnum)('BlrM', 'spin', { spin: 'Spn ', zoom: 'Zm  ' });
  D.BlrQ = (0, $.createEnum)('BlrQ', 'good', { draft: 'Drft', good: 'Gd  ', best: 'Bst ' });
  D.SmBM = (0, $.createEnum)('SmBM', 'normal', {
    normal: 'SBMN',
    'edge only': 'SBME',
    'overlay edge': 'SBMO',
  });
  D.SmBQ = (0, $.createEnum)('SmBQ', 'medium', { low: 'SBQL', medium: 'SBQM', high: 'SBQH' });
  D.DspM = (0, $.createEnum)('DspM', 'stretch to fit', { 'stretch to fit': 'StrF', tile: 'Tile' });
  D.UndA = (0, $.createEnum)('UndA', 'repeat edge pixels', {
    'wrap around': 'WrpA',
    'repeat edge pixels': 'RptE',
  });
  D.Cnvr = (0, $.createEnum)('Cnvr', 'rectangular to polar', {
    'rectangular to polar': 'RctP',
    'polar to rectangular': 'PlrR',
  });
  D.RplS = (0, $.createEnum)('RplS', 'medium', { small: 'Sml ', medium: 'Mdm ', large: 'Lrg ' });
  D.SphM = (0, $.createEnum)('SphM', 'normal', {
    normal: 'Nrml',
    'horizontal only': 'HrzO',
    'vertical only': 'VrtO',
  });
  D.Wvtp = (0, $.createEnum)('Wvtp', 'sine', { sine: 'WvSn', triangle: 'WvTr', square: 'WvSq' });
  D.ZZTy = (0, $.createEnum)('ZZTy', 'pond ripples', {
    'around center': 'ArnC',
    'out from center': 'OtFr',
    'pond ripples': 'PndR',
  });
  D.Dstr = (0, $.createEnum)('Dstr', 'uniform', { uniform: 'Unfr', gaussian: 'Gsn ' });
  D.Chnl = (0, $.createEnum)('Chnl', 'composite', {
    red: 'Rd  ',
    green: 'Grn ',
    blue: 'Bl  ',
    composite: 'Cmps',
  });
  D.MztT = (0, $.createEnum)('MztT', 'fine dots', {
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
  D.Lns = (0, $.createEnum)('Lns ', '50-300mm zoom', {
    '50-300mm zoom': 'Zm  ',
    '32mm prime': 'Nkn ',
    '105mm prime': 'Nkn1',
    'movie prime': 'PnVs',
  });
  D.blurType = (0, $.createEnum)('blurType', 'gaussian blur', {
    'gaussian blur': 'GsnB',
    'lens blur': 'lensBlur',
    'motion blur': 'MtnB',
  });
  D.DfsM = (0, $.createEnum)('DfsM', 'normal', {
    normal: 'Nrml',
    'darken only': 'DrkO',
    'lighten only': 'LghO',
    anisotropic: 'anisotropic',
  });
  D.ExtT = (0, $.createEnum)('ExtT', 'blocks', { blocks: 'Blks', pyramids: 'Pyrm' });
  D.ExtR = (0, $.createEnum)('ExtR', 'random', { random: 'Rndm', 'level-based': 'LvlB' });
  D.FlCl = (0, $.createEnum)('FlCl', 'background color', {
    'background color': 'FlBc',
    'foreground color': 'FlFr',
    'inverse image': 'FlIn',
    'unaltered image': 'FlSm',
  });
  D.CntE = (0, $.createEnum)('CntE', 'upper', { lower: 'Lwr ', upper: 'Upr ' });
  D.WndM = (0, $.createEnum)('WndM', 'wind', { wind: 'Wnd ', blast: 'Blst', stagger: 'Stgr' });
  D.Drct = (0, $.createEnum)('Drct', 'right', { left: 'Left', right: 'Rght' });
  D.IntE = (0, $.createEnum)('IntE', 'odd lines', { 'odd lines': 'ElmO', 'even lines': 'ElmE' });
  D.IntC = (0, $.createEnum)('IntC', 'interpolation', {
    duplication: 'CrtD',
    interpolation: 'CrtI',
  });
  D.FlMd = (0, $.createEnum)('FlMd', 'wrap around', {
    'set to transparent': 'Bckg',
    'repeat edge pixels': 'Rpt ',
    'wrap around': 'Wrp ',
  });
  D.prjM = (0, $.createEnum)('prjM', 'fisheye', {
    fisheye: 'fisP',
    perspective: 'perP',
    auto: 'auto',
    'full spherical': 'fusP',
  });
  D.presetKindType = (0, $.createEnum)('presetKindType', 'custom', {
    custom: 'presetKindCustom',
    default: 'presetKindDefault',
  });
  D.patternColorHandling = (0, $.createEnum)('', 'convert', {
    convert: 'conv',
    'avoid conversion': 'avod',
    'luminance only': 'lumi',
  });
});
var Pa = ge(Kt => {
  'use strict';
  Object.defineProperty(Kt, '__esModule', { value: !0 });
  Kt.resourceHandlersMap = Kt.resourceHandlers = void 0;
  Kt.shouldReadResource = q1;
  var Z1 = Dr(),
    Jn = ji(),
    A = pt(),
    E = Yn(),
    hn = At(),
    iu = wa(),
    Y = Ur();
  Kt.resourceHandlers = [];
  Kt.resourceHandlersMap = {};
  function W1(e) {
    let n = [],
      t = new Proxy(
        {},
        {
          get(i, r) {
            typeof r == 'string' && !n.includes(r) && n.push(r);
          },
        }
      );
    try {
      e(t);
    } catch {}
    return n;
  }
  var K1 = new Set([
    'layersGroup',
    'layerGroupsEnabledId',
    'alphaChannelNames',
    'transparencyIndex',
  ]);
  function X(e, n, t, i, r = {}) {
    var o, a;
    let s = (o = r.fields) !== null && o !== void 0 ? o : W1(n),
      c = s.some(f => K1.has(f)),
      l = {
        key: e,
        keyCount: (a = r.keyCount) !== null && a !== void 0 ? a : 1,
        has: n,
        read: t,
        write: i,
        name: r.name,
        fields: s,
        required: c,
      };
    Kt.resourceHandlers.push(l);
    for (let f = 0; f < l.keyCount; f++) Kt.resourceHandlersMap[l.key + f] = l;
  }
  function q1(e, n) {
    return !n || e.required || (n.size > 0 && e.fields.some(t => n.has(t)));
  }
  var Y1 = !1,
    Tr = [void 0, 'PPI', 'PPCM'],
    Rr = [void 0, 'Inches', 'Centimeters', 'Points', 'Picas', 'Columns'],
    Xf = '0123456789abcdef';
  function Zf(e) {
    return e <= 57 ? e - 48 : e >= 97 ? e - 87 : e - 55;
  }
  function J1(e, n) {
    return (Zf(e.charCodeAt(n)) << 4) | Zf(e.charCodeAt(n + 1));
  }
  function Oa(e, n) {
    let t = (0, A.readBytes)(e, n);
    return (0, A.decodeUtf8)(e, t);
  }
  function Aa(e, n) {
    let t = (0, iu.encodeString)(n);
    (0, E.writeBytes)(e, t);
  }
  function ru(e) {
    let n = (0, A.readUint8)(e),
      t = (0, A.readBytes)(e, n);
    return ou(e, t);
  }
  function ou(e, n) {
    let t = !1;
    for (let i = 0; i < n.byteLength; i++)
      if (n[i] & 128) {
        t = !0;
        break;
      }
    if (t) {
      for (let i of [(0, A.getGbkStrictDecoder)(e), (0, A.getUtf8StrictDecoder)(e)])
        if (i)
          try {
            return i.decode(n);
          } catch {}
    }
    return (0, A.decodeUtf8)(e, n);
  }
  function au(e) {
    let n = '';
    for (let t = 0; t < e.length;) {
      let i = e.codePointAt(t);
      ((n += i > 127 ? '?' : String.fromCharCode(i)), (t += i > 65535 ? 2 : 1));
    }
    return n.length > 255 ? n.substring(0, 255) : n;
  }
  function su(e, n) {
    let t = (0, iu.encodeString)(au(n));
    ((0, E.writeUint8)(e, t.byteLength), (0, E.writeBytes)(e, t));
  }
  X(
    1028,
    e => e.iptcData !== void 0,
    (e, n, t) => {
      n.iptcData = (0, A.readBytes)(e, t());
    },
    (e, n) => {
      (0, E.writeBytes)(e, n.iptcData);
    }
  );
  X(
    1061,
    e => e.captionDigest !== void 0,
    (e, n) => {
      let t = '';
      for (let i = 0; i < 16; i++) {
        let r = (0, A.readUint8)(e);
        ((t += Xf[r >> 4]), (t += Xf[r & 15]));
      }
      n.captionDigest = t;
    },
    (e, n) => {
      for (let t = 0; t < 16; t++) (0, E.writeUint8)(e, J1(n.captionDigest, t * 2));
    }
  );
  X(
    1060,
    e => e.xmpMetadata !== void 0,
    (e, n, t) => {
      n.xmpMetadata = Oa(e, t());
    },
    (e, n) => {
      Aa(e, n.xmpMetadata);
    }
  );
  var Br = (0, hn.createEnum)('Inte', 'perceptual', {
    perceptual: 'Img ',
    saturation: 'Grp ',
    'relative colorimetric': 'Clrm',
    'absolute colorimetric': 'AClr',
  });
  X(
    1085,
    e => e.windowsDevMode !== void 0,
    (e, n, t) => {
      n.windowsDevMode = (0, A.readBytes)(e, t());
    },
    (e, n) => {
      (0, E.writeBytes)(e, n.windowsDevMode);
    }
  );
  X(
    1082,
    e => e.printInformation !== void 0,
    (e, n) => {
      var t, i;
      let r = (0, Y.readVersionAndDescriptor)(e);
      n.printInformation = {
        printerName: r.printerName || '',
        renderingIntent: Br.decode((t = r.Inte) !== null && t !== void 0 ? t : 'Inte.Img '),
      };
      let o = n.printInformation;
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
                renderingIntent: Br.decode(
                  (i = r.printProofSetup.Inte) !== null && i !== void 0 ? i : 'Inte.Img '
                ),
                blackPointCompensation: !!r.printProofSetup.MpBl,
                paperWhite: !!r.printProofSetup.paperWhite,
              })));
    },
    (e, n) => {
      let t = n.printInformation,
        i = {};
      (t.printerManagesColors
        ? (i.PstS = !0)
        : (t.hardProof !== void 0 && (i.hardProof = !!t.hardProof),
          (i.ClrS = t.printerProfileColorSpace === 'grayscale' ? 'ClrS.Grys' : 'ClrS.RGBC'),
          t.printerProfile !== void 0 && (i['Nm  '] = t.printerProfile)),
        (i.Inte = Br.encode(t.renderingIntent)),
        !t.printerManagesColors &&
          t.blackPointCompensation !== void 0 &&
          (i.MpBl = !!t.blackPointCompensation),
        (i.printSixteenBit = !!t.printSixteenBit),
        (i.printerName = t.printerName || ''),
        t.proofSetup && 'profile' in t.proofSetup
          ? (i.printProofSetup = {
              profile: t.proofSetup.profile || '',
              Inte: Br.encode(t.proofSetup.renderingIntent),
              MpBl: !!t.proofSetup.blackPointCompensation,
              paperWhite: !!t.proofSetup.paperWhite,
            })
          : t.proofSetup &&
            (i.printProofSetup = { Bltn: `builtinProof.${t.proofSetup.builtin || 'proofCMYK'}` }),
        (0, Y.writeVersionAndDescriptor)(e, '', 'printOutput', i));
    }
  );
  X(
    1083,
    e => e.printStyle !== void 0,
    (e, n) => {
      let t = (0, Y.readVersionAndDescriptor)(e);
      ((n.printStyle = {
        caption: t.Cptn,
        calibrationBars: t.Clbr,
        registrationMarks: t.RgsM,
        cornerCropMarks: t.CrnC,
        centerCropMarks: t.CntC,
        labels: t.Lbls,
        negative: t.Ngtv,
        emulsionDown: t.EmlD,
        interpolate: t.Intr,
        backgroundColor: (0, Y.parseColor)(t.Bckg),
        border: (0, Y.parseUnits)(t.BrdT),
        bleed: (0, Y.parseUnits)(t['Bld ']),
        resolution: (0, Y.parseUnits)(t.Rslt),
        vectorData: t.vectorData,
        pagePosition: t.PgPs === 'PgPs.PgPC' ? 'centered' : t.PgPs,
        left: (0, Y.parseUnits)(t.Left),
        top: (0, Y.parseUnits)(t['Top ']),
        scale: (0, Y.parsePercent)(t['Scl ']),
      }),
        t.cropWhenPrinting !== void 0 &&
          ((n.printStyle.cropWhenPrinting = t.cropWhenPrinting),
          (n.printStyle.cropRect = {
            top: t.cropRectTop || 0,
            left: t.cropRectLeft || 0,
            bottom: t.cropRectBottom || 0,
            right: t.cropRectRight || 0,
          })));
    },
    (e, n) => {
      var t, i, r, o, a, s, c, l, f, d;
      let u = n.printStyle,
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
          Bckg: (0, Y.serializeColor)(u.backgroundColor || { r: 255, g: 255, b: 255 }),
          BrdT: (0, Y.unitsValue)(u.border || { units: 'Distance', value: 0 }, 'border'),
          'Bld ': (0, Y.unitsValue)(u.bleed || { units: 'Distance', value: 0 }, 'bleed'),
          Rslt: (0, Y.unitsValue)(u.resolution || { units: 'Pixels', value: 72 }, 'resolution'),
          vectorData: (t = u.vectorData) !== null && t !== void 0 ? t : !0,
          PgPs: !u.pagePosition || u.pagePosition === 'centered' ? 'PgPs.PgPC' : u.pagePosition,
          Left: (0, Y.unitsValue)(u.left || { units: 'Distance', value: 0 }, 'left'),
          'Top ': (0, Y.unitsValue)(u.top || { units: 'Distance', value: 0 }, 'top'),
          'Scl ': (0, Y.unitsPercentF)((i = u.scale) !== null && i !== void 0 ? i : 1),
        };
      ((u.cropWhenPrinting !== void 0 || u.cropRect) &&
        ((h.cropWhenPrinting = !!u.cropWhenPrinting),
        (h.cropRectBottom =
          (o = (r = u.cropRect) === null || r === void 0 ? void 0 : r.bottom) !== null &&
          o !== void 0
            ? o
            : 0),
        (h.cropRectLeft =
          (s = (a = u.cropRect) === null || a === void 0 ? void 0 : a.left) !== null && s !== void 0
            ? s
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
        (0, Y.writeVersionAndDescriptor)(e, '', 'printOutputOptions', h));
    }
  );
  X(
    1005,
    e => e.resolutionInfo !== void 0,
    (e, n) => {
      let t = (0, A.readFixedPoint32)(e),
        i = (0, A.readUint16)(e),
        r = (0, A.readUint16)(e),
        o = (0, A.readFixedPoint32)(e),
        a = (0, A.readUint16)(e),
        s = (0, A.readUint16)(e);
      n.resolutionInfo = {
        horizontalResolution: t,
        horizontalResolutionUnit: Tr[i] || 'PPI',
        widthUnit: Rr[r] || 'Inches',
        verticalResolution: o,
        verticalResolutionUnit: Tr[a] || 'PPI',
        heightUnit: Rr[s] || 'Inches',
      };
    },
    (e, n) => {
      let t = n.resolutionInfo;
      ((0, E.writeFixedPoint32)(e, t.horizontalResolution || 0),
        (0, E.writeUint16)(e, Math.max(1, Tr.indexOf(t.horizontalResolutionUnit))),
        (0, E.writeUint16)(e, Math.max(1, Rr.indexOf(t.widthUnit))),
        (0, E.writeFixedPoint32)(e, t.verticalResolution || 0),
        (0, E.writeUint16)(e, Math.max(1, Tr.indexOf(t.verticalResolutionUnit))),
        (0, E.writeUint16)(e, Math.max(1, Rr.indexOf(t.heightUnit))));
    }
  );
  var Wf = ['centered', 'size to fit', 'user defined'];
  X(
    1062,
    e => e.printScale !== void 0,
    (e, n) => {
      n.printScale = {
        style: Wf[(0, A.readInt16)(e)],
        x: (0, A.readFloat32)(e),
        y: (0, A.readFloat32)(e),
        scale: (0, A.readFloat32)(e),
      };
    },
    (e, n) => {
      let { style: t, x: i, y: r, scale: o } = n.printScale;
      ((0, E.writeInt16)(e, Math.max(0, Wf.indexOf(t))),
        (0, E.writeFloat32)(e, i || 0),
        (0, E.writeFloat32)(e, r || 0),
        (0, E.writeFloat32)(e, o || 0));
    }
  );
  X(
    1006,
    e => e.alphaChannelNames !== void 0,
    (e, n, t) => {
      if (n.alphaChannelNames) (0, A.skipBytes)(e, t());
      else
        for (n.alphaChannelNames = []; t() > 0;) {
          let i = ru(e);
          ((0, A.consumeMemory)(e, A.NODE_COST), n.alphaChannelNames.push(i));
        }
    },
    (e, n) => {
      for (let t of n.alphaChannelNames) su(e, t);
    }
  );
  X(
    1045,
    e => e.alphaChannelNames !== void 0,
    (e, n, t) => {
      for (n.alphaChannelNames = []; t() > 0;)
        ((0, A.consumeMemory)(e, A.NODE_COST),
          n.alphaChannelNames.push((0, A.readUnicodeString)(e)));
    },
    (e, n) => {
      for (let t of n.alphaChannelNames) (0, E.writeUnicodeStringWithPadding)(e, t);
    }
  );
  var lu = ['selected', 'protected', 'spot'],
    Q1 = [0, 1, 2, 7, 8];
  function cu(e) {
    let n = { opacity: 0, kind: 'selected' },
      t = e.view.getUint16(e.offset);
    (Q1.indexOf(t) !== -1
      ? (n.color = (0, A.readColor)(e))
      : ((0, A.skipBytes)(e, 2),
        (n.rawColor = {
          colorSpace: t,
          values: [
            (0, A.readUint16)(e),
            (0, A.readUint16)(e),
            (0, A.readUint16)(e),
            (0, A.readUint16)(e),
          ],
        })),
      (n.opacity = (0, A.readUint16)(e) / 100));
    let i = lu[(0, A.readUint8)(e)];
    if (!i) throw new Error('Invalid display info kind');
    return ((n.kind = i), n);
  }
  X(
    1007,
    () => !1,
    (e, n, t) => {
      let i = [];
      for (; t() >= 14;)
        ((0, A.consumeMemory)(e, 2 * A.NODE_COST), i.push(cu(e)), (0, A.skipBytes)(e, 1));
      n.alphaChannelDisplayInfo || (n.alphaChannelDisplayInfo = i);
    },
    () => {},
    { fields: ['alphaChannelDisplayInfo'] }
  );
  X(
    1077,
    e => e.alphaChannelDisplayInfo !== void 0,
    (e, n, t) => {
      let i = (0, A.readUint32)(e);
      if (i !== 1) throw new Error(`Invalid display info version: ${i}`);
      for (n.alphaChannelDisplayInfo = []; t() >= 13;)
        ((0, A.consumeMemory)(e, 2 * A.NODE_COST), n.alphaChannelDisplayInfo.push(cu(e)));
    },
    (e, n) => {
      (0, E.writeUint32)(e, 1);
      for (let t of n.alphaChannelDisplayInfo) {
        if (!t.color && t.rawColor) {
          (0, E.writeUint16)(e, t.rawColor.colorSpace);
          for (let i = 0; i < 4; i++) (0, E.writeUint16)(e, t.rawColor.values[i] | 0);
        } else (0, E.writeColor)(e, t.color || { r: 255, g: 0, b: 0 });
        ((0, E.writeUint16)(e, Math.round((0, hn.clamp)(t.opacity, 0, 1) * 100)),
          (0, E.writeUint8)(e, Math.max(0, lu.indexOf(t.kind))));
      }
    }
  );
  X(
    1053,
    e => e.alphaIdentifiers !== void 0,
    (e, n, t) => {
      for (n.alphaIdentifiers = []; t() >= 4;)
        ((0, A.consumeMemory)(e, 8), n.alphaIdentifiers.push((0, A.readUint32)(e)));
    },
    (e, n) => {
      for (let t of n.alphaIdentifiers) (0, E.writeUint32)(e, t);
    }
  );
  X(
    1010,
    e => e.backgroundColor !== void 0,
    (e, n) => (n.backgroundColor = (0, A.readColor)(e)),
    (e, n) => (0, E.writeColor)(e, n.backgroundColor)
  );
  X(
    1037,
    e => e.globalAngle !== void 0,
    (e, n) => (n.globalAngle = (0, A.readInt32)(e)),
    (e, n) => (0, E.writeInt32)(e, n.globalAngle)
  );
  X(
    1049,
    e => e.globalAltitude !== void 0,
    (e, n) => (n.globalAltitude = (0, A.readUint32)(e)),
    (e, n) => (0, E.writeUint32)(e, n.globalAltitude)
  );
  X(
    1011,
    e => e.printFlags !== void 0,
    (e, n, t) => {
      let i = () => (t() > 0 ? !!(0, A.readUint8)(e) : !1);
      n.printFlags = {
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
    (e, n) => {
      let t = n.printFlags;
      ((0, E.writeUint8)(e, t.labels ? 1 : 0),
        (0, E.writeUint8)(e, t.cropMarks ? 1 : 0),
        (0, E.writeUint8)(e, t.colorBars ? 1 : 0),
        (0, E.writeUint8)(e, t.registrationMarks ? 1 : 0),
        (0, E.writeUint8)(e, t.negative ? 1 : 0),
        (0, E.writeUint8)(e, t.flip ? 1 : 0),
        (0, E.writeUint8)(e, t.interpolate ? 1 : 0),
        (0, E.writeUint8)(e, t.caption ? 1 : 0),
        (0, E.writeUint8)(e, t.printFlags ? 1 : 0));
    }
  );
  X(
    1034,
    e => e.copyrighted !== void 0,
    (e, n) => {
      n.copyrighted = !!(0, A.readUint8)(e);
    },
    (e, n) => {
      (0, E.writeUint8)(e, n.copyrighted ? 1 : 0);
    }
  );
  X(
    1035,
    e => e.url !== void 0,
    (e, n, t) => {
      n.url = (0, A.readAsciiString)(e, t());
    },
    (e, n) => {
      (0, E.writeAsciiString)(e, n.url);
    }
  );
  X(
    1e4,
    e => e.printFlagsInfo !== void 0,
    (e, n) => {
      let t = (0, A.readUint16)(e);
      if (t !== 1) throw new Error(`Invalid print flags information version: ${t}`);
      let i = !!(0, A.readUint8)(e);
      (0, A.skipBytes)(e, 1);
      let r = (0, A.readUint32)(e),
        o = (0, A.readUint16)(e);
      n.printFlagsInfo = { centerCropMarks: i, bleedWidth: r, bleedWidthScale: o };
    },
    (e, n) => {
      let t = n.printFlagsInfo;
      ((0, E.writeUint16)(e, 1),
        (0, E.writeUint8)(e, t.centerCropMarks ? 1 : 0),
        (0, E.writeUint8)(e, 0),
        (0, E.writeUint32)(e, t.bleedWidth | 0),
        (0, E.writeUint16)(e, t.bleedWidthScale | 0));
    }
  );
  X(
    1046,
    e => e.indexedColorCount !== void 0,
    (e, n) => {
      n.indexedColorCount = (0, A.readUint16)(e);
    },
    (e, n) => {
      (0, E.writeUint16)(e, n.indexedColorCount);
    }
  );
  X(
    1047,
    e => e.transparencyIndex !== void 0,
    (e, n) => {
      n.transparencyIndex = (0, A.readUint16)(e);
    },
    (e, n) => {
      (0, E.writeUint16)(e, n.transparencyIndex);
    }
  );
  var fu = ['lines/inch', 'lines/cm'],
    uu = ['round', 'ellipse', 'line', 'square', 'cross', void 0, 'diamond'];
  function Da(e, n) {
    let t = [];
    for (; n() >= 18;) {
      (0, A.consumeMemory)(e, A.NODE_COST);
      let i = (0, A.readFixedPoint32)(e),
        r = fu[(0, A.readUint16)(e) - 1];
      if (!r) throw new Error('Invalid halftone screen frequency units');
      let o = (0, A.readFixedPoint32)(e),
        a = uu[(0, A.readInt16)(e)];
      if (!a) throw new Error('Invalid halftone screen shape');
      (0, A.skipBytes)(e, 4);
      let s = !!(0, A.readUint8)(e),
        c = !!(0, A.readUint8)(e);
      t.push({
        frequency: i,
        frequencyUnits: r,
        angle: o,
        shape: a,
        accurateScreens: s,
        printerDefaultScreens: c,
      });
    }
    return t;
  }
  function Fa(e, n) {
    for (let t of n)
      ((0, E.writeFixedPoint32)(e, t.frequency),
        (0, E.writeUint16)(e, Math.max(0, fu.indexOf(t.frequencyUnits)) + 1),
        (0, E.writeFixedPoint32)(e, t.angle),
        (0, E.writeInt16)(e, Math.max(0, uu.indexOf(t.shape))),
        (0, E.writeZeros)(e, 4),
        (0, E.writeUint8)(e, t.accurateScreens ? 1 : 0),
        (0, E.writeUint8)(e, t.printerDefaultScreens ? 1 : 0));
  }
  X(
    1012,
    e => e.grayscaleHalftoneScreens !== void 0,
    (e, n, t) => (n.grayscaleHalftoneScreens = Da(e, t)),
    (e, n) => Fa(e, n.grayscaleHalftoneScreens)
  );
  X(
    1013,
    e => e.colorHalftoneScreens !== void 0,
    (e, n, t) => (n.colorHalftoneScreens = Da(e, t)),
    (e, n) => Fa(e, n.colorHalftoneScreens)
  );
  function Ea(e, n) {
    let t = [];
    for (; n() >= 28;) {
      (0, A.consumeMemory)(e, 2 * A.NODE_COST);
      let i = [];
      for (let o = 0; o < 13; o++) i.push((0, A.readInt16)(e));
      let r = !!(0, A.readUint16)(e);
      t.push({ curve: i, override: r });
    }
    return t;
  }
  function La(e, n) {
    var t;
    for (let i of n) {
      for (let r = 0; r < 13; r++)
        (0, E.writeInt16)(e, (t = i.curve[r]) !== null && t !== void 0 ? t : -1);
      (0, E.writeUint16)(e, i.override ? 1 : 0);
    }
  }
  X(
    1014,
    e => e.duotoneHalftoneScreens !== void 0,
    (e, n, t) => (n.duotoneHalftoneScreens = Da(e, t)),
    (e, n) => Fa(e, n.duotoneHalftoneScreens)
  );
  X(
    1017,
    e => e.duotoneTransferFunctions !== void 0,
    (e, n, t) => (n.duotoneTransferFunctions = Ea(e, t)),
    (e, n) => La(e, n.duotoneTransferFunctions)
  );
  X(
    1018,
    e => e.duotoneImageInformation !== void 0,
    (e, n, t) => (n.duotoneImageInformation = (0, A.readBytes)(e, t())),
    (e, n) => (0, E.writeBytes)(e, n.duotoneImageInformation)
  );
  X(
    1066,
    e => e.alternateDuotoneColors !== void 0,
    (e, n, t) => {
      if ((0, A.readUint16)(e) !== 1) throw new Error('Invalid alternate duotone colors version');
      let i = [],
        r = (0, A.readUint16)(e);
      for (let s = 0; s < r && t() >= 10; s++)
        ((0, A.consumeMemory)(e, A.NODE_COST), i.push((0, A.readColor)(e)));
      let o = (0, A.readUint16)(e);
      if (o * 3 > t()) throw new Error('Invalid alternate duotone colors Lab table size');
      let a = (0, A.readBytes)(e, o * 3);
      n.alternateDuotoneColors = { colors: i, labColors: a };
    },
    (e, n) => {
      let { colors: t, labColors: i } = n.alternateDuotoneColors;
      ((0, E.writeUint16)(e, 1), (0, E.writeUint16)(e, t.length));
      for (let r of t) (0, E.writeColor)(e, r);
      ((0, E.writeUint16)(e, Math.floor(i.byteLength / 3)),
        (0, E.writeBytes)(e, i.subarray(0, Math.floor(i.byteLength / 3) * 3)));
    }
  );
  X(
    1015,
    e => e.grayscaleTransferFunctions !== void 0,
    (e, n, t) => (n.grayscaleTransferFunctions = Ea(e, t)),
    (e, n) => La(e, n.grayscaleTransferFunctions)
  );
  X(
    1016,
    e => e.colorTransferFunctions !== void 0,
    (e, n, t) => (n.colorTransferFunctions = Ea(e, t)),
    (e, n) => La(e, n.colorTransferFunctions)
  );
  X(
    1080,
    e => e.countInformation !== void 0,
    (e, n) => {
      let t = (0, Y.readVersionAndDescriptor)(e);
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
      (0, Y.writeVersionAndDescriptor)(e, '', 'Cnt ', t);
    }
  );
  X(
    1024,
    e => e.layerState !== void 0,
    (e, n) => (n.layerState = (0, A.readUint16)(e)),
    (e, n) => (0, E.writeUint16)(e, n.layerState)
  );
  X(
    1026,
    e => e.layersGroup !== void 0,
    (e, n, t) => {
      for (n.layersGroup = []; t() > 0;)
        ((0, A.consumeMemory)(e, 8), n.layersGroup.push((0, A.readUint16)(e)));
    },
    (e, n) => {
      for (let t of n.layersGroup) (0, E.writeUint16)(e, t);
    }
  );
  X(
    1072,
    e => e.layerGroupsEnabledId !== void 0,
    (e, n, t) => {
      for (n.layerGroupsEnabledId = []; t() > 0;)
        ((0, A.consumeMemory)(e, 8), n.layerGroupsEnabledId.push((0, A.readUint8)(e)));
    },
    (e, n) => {
      for (let t of n.layerGroupsEnabledId) (0, E.writeUint8)(e, t);
    }
  );
  X(
    1069,
    e => e.layerSelectionIds !== void 0,
    (e, n, t) => {
      let i = (0, A.readUint16)(e);
      for (n.layerSelectionIds = []; i-- && t() >= 4;)
        ((0, A.consumeMemory)(e, 8), n.layerSelectionIds.push((0, A.readUint32)(e)));
    },
    (e, n) => {
      (0, E.writeUint16)(e, n.layerSelectionIds.length);
      for (let t of n.layerSelectionIds) (0, E.writeUint32)(e, t);
    }
  );
  X(
    1032,
    e => e.gridAndGuidesInformation !== void 0,
    (e, n, t) => {
      var i;
      let r = (0, A.readUint32)(e),
        o = (0, A.readUint32)(e),
        a = (0, A.readUint32)(e),
        s = (0, A.readUint32)(e);
      if (r !== 1) throw new Error(`Invalid 1032 resource version: ${r}`);
      let c = (i = n.gridAndGuidesInformation) === null || i === void 0 ? void 0 : i.guides,
        l = [];
      for (let f = 0; f < s && t() >= 5; f++) {
        (0, A.consumeMemory)(e, A.NODE_COST);
        let d = {
          location: (0, A.readInt32)(e) / 32,
          direction: (0, A.readUint8)(e) ? 'horizontal' : 'vertical',
        };
        (c?.length === s && c[f].color && (d.color = c[f].color),
          c?.length === s && c[f].id && (d.id = c[f].id),
          l.push(d));
      }
      n.gridAndGuidesInformation = { grid: { horizontal: o, vertical: a }, guides: l };
    },
    (e, n) => {
      let t = n.gridAndGuidesInformation,
        i = t.grid || { horizontal: 576, vertical: 576 },
        r = t.guides || [];
      ((0, E.writeUint32)(e, 1),
        (0, E.writeUint32)(e, Math.round(i.horizontal)),
        (0, E.writeUint32)(e, Math.round(i.vertical)),
        (0, E.writeUint32)(e, r.length));
      for (let o of r)
        ((0, E.writeInt32)(e, Math.round(o.location * 32)),
          (0, E.writeUint8)(e, o.direction === 'horizontal' ? 1 : 0));
    }
  );
  var ey = { r: 74, g: 255, b: 255 };
  X(
    1092,
    e => e.gridAndGuidesInformation !== void 0,
    (e, n, t) => {
      var i;
      let r = (0, A.readUint32)(e);
      if (r !== 2) throw new Error(`Invalid 1092 resource version: ${r}`);
      let o = (0, A.readUint32)(e),
        a = (0, A.readUint32)(e),
        s = (0, A.readUint32)(e),
        c = [];
      for (let f = 0; f < s && t() >= 9; f++) {
        (0, A.consumeMemory)(e, 2 * A.NODE_COST);
        let d = (0, A.readInt32)(e) / 32,
          u = (0, A.readUint8)(e) ? 'horizontal' : 'vertical';
        (0, A.skipBytes)(e, 1);
        let h = { r: (0, A.readUint8)(e), g: (0, A.readUint8)(e), b: (0, A.readUint8)(e) };
        c.push({ location: d, direction: u, color: h });
      }
      let l = (i = n.gridAndGuidesInformation) === null || i === void 0 ? void 0 : i.guides;
      l && l.length === c.length
        ? l.forEach((f, d) => (f.color = c[d].color))
        : (n.gridAndGuidesInformation = { grid: { horizontal: o, vertical: a }, guides: c });
    },
    (e, n) => {
      let t = n.gridAndGuidesInformation,
        i = t.grid || { horizontal: 576, vertical: 576 },
        r = t.guides || [];
      ((0, E.writeUint32)(e, 2),
        (0, E.writeUint32)(e, Math.round(i.horizontal)),
        (0, E.writeUint32)(e, Math.round(i.vertical)),
        (0, E.writeUint32)(e, r.length));
      for (let o of r) {
        let a = o.color || ey;
        ((0, E.writeInt32)(e, Math.round(o.location * 32)),
          (0, E.writeUint8)(e, o.direction === 'horizontal' ? 1 : 0),
          (0, E.writeUint8)(e, 0),
          (0, E.writeUint8)(e, Math.round(a.r)),
          (0, E.writeUint8)(e, Math.round(a.g)),
          (0, E.writeUint8)(e, Math.round(a.b)));
      }
    }
  );
  var Kf = '00000000-0000-0000-0000-000000000000';
  X(
    1097,
    e => !!e.gridAndGuidesInformation && (e.gridAndGuidesInformation.guides || []).every(n => n.id),
    (e, n, t) => {
      var i;
      let r = (0, A.readUint32)(e),
        o = [];
      for (let s = 0; s < r && t() >= 12; s++)
        ((0, A.consumeMemory)(e, A.NODE_COST),
          o.push((0, A.readAsciiString)(e, (0, A.readUint32)(e))),
          (0, A.readUint32)(e),
          (0, A.readAsciiString)(e, (0, A.readUint32)(e)));
      let a = (i = n.gridAndGuidesInformation) === null || i === void 0 ? void 0 : i.guides;
      a && a.length === o.length && a.forEach((s, c) => (s.id = o[c]));
    },
    (e, n) => {
      let t = n.gridAndGuidesInformation.guides || [];
      (0, E.writeUint32)(e, t.length);
      for (let i of t)
        ((0, E.writeUint32)(e, i.id.length),
          (0, E.writeAsciiString)(e, i.id),
          (0, E.writeUint32)(e, 0),
          (0, E.writeUint32)(e, Kf.length),
          (0, E.writeAsciiString)(e, Kf));
    }
  );
  X(
    1065,
    e => e.layerComps !== void 0,
    (e, n) => {
      let t = (0, Y.readVersionAndDescriptor)(e, !0);
      n.layerComps = { list: [] };
      for (let i of t.list)
        (n.layerComps.list.push({ id: i.compID, name: i['Nm  '], capturedInfo: i.capturedInfo }),
          i.comment !== void 0 &&
            (n.layerComps.list[n.layerComps.list.length - 1].comment = i.comment),
          i.Expn !== void 0 && (n.layerComps.list[n.layerComps.list.length - 1].expanded = i.Expn));
      t.lastAppliedComp !== void 0 && (n.layerComps.lastApplied = t.lastAppliedComp);
    },
    (e, n) => {
      let t = n.layerComps,
        i = { list: [] };
      for (let r of t.list) {
        let o = {};
        ((o._classID = 'Comp'),
          (o['Nm  '] = r.name),
          r.comment !== void 0 && (o.comment = r.comment),
          (o.compID = r.id),
          (o.capturedInfo = r.capturedInfo),
          r.expanded !== void 0 && (o.Expn = !!r.expanded),
          i.list.push(o));
      }
      (t.lastApplied !== void 0 && (i.lastAppliedComp = t.lastApplied),
        (0, Y.writeVersionAndDescriptor)(e, '', 'CompList', i));
    }
  );
  hn.MOCK_HANDLERS &&
    X(
      1092,
      e => e._ir1092 !== void 0,
      (e, n, t) => {
        (Y1 && console.log('image resource 1092', t()), (n._ir1092 = (0, A.readBytes)(e, t())));
      },
      (e, n) => {
        (0, E.writeBytes)(e, n._ir1092);
      }
    );
  var qf = [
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
  X(
    1078,
    e => e.onionSkins !== void 0,
    (e, n) => {
      let t = (0, Y.readVersionAndDescriptor)(e);
      n.onionSkins = {
        enabled: t.enab,
        framesBefore: t.numBefore,
        framesAfter: t.numAfter,
        frameSpacing: t.Spcn,
        minOpacity: t.minOpacity / 100,
        maxOpacity: t.maxOpacity / 100,
        blendMode: (0, hn.arrayItem)(qf, t.BlnM) || 'normal',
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
          minOpacity: Math.round(t.minOpacity * 100),
          maxOpacity: Math.round(t.maxOpacity * 100),
          BlnM: Math.max(0, qf.indexOf(t.blendMode)),
        };
      (0, Y.writeVersionAndDescriptor)(e, '', 'null', i);
    }
  );
  X(
    1075,
    e => e.timelineInformation !== void 0,
    (e, n) => {
      var t, i;
      let r = (0, Y.readVersionAndDescriptor)(e);
      ((n.timelineInformation = {
        enabled: r.enab,
        frameStep: (0, Y.frac)(r.frameStep),
        frameRate: r.frameRate,
        time: (0, Y.frac)(r.time),
        duration: (0, Y.frac)(r.duration),
        workInTime: (0, Y.frac)(r.workInTime),
        workOutTime: (0, Y.frac)(r.workOutTime),
        repeats: r.LCnt,
        hasMotion: r.hasMotion,
        globalTracks: (0, Y.parseTrackList)(r.globalTrackList, e),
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
                  start: (0, Y.frac)(s.Strt),
                  duration: (0, Y.frac)(s.duration),
                  inTime: (0, Y.frac)(s.inTime),
                  outTime: (0, Y.frac)(s.outTime),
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
          globalTrackList: (0, Y.serializeTrackList)(i.globalTracks, e),
          audioClipGroupList: {
            audioClipGroupList: ((t = i.audioClipGroups) !== null && t !== void 0 ? t : []).map(
              o => ({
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
              })
            ),
          },
          hasMotion: i.hasMotion,
        };
      (0, Y.writeVersionAndDescriptor)(e, '', 'null', r, 'anim');
    }
  );
  X(
    1076,
    e => e.sheetDisclosure !== void 0,
    (e, n) => {
      let t = (0, Y.readVersionAndDescriptor)(e);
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
        (0, Y.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  X(
    1054,
    e => e.urlsList !== void 0,
    (e, n, t) => {
      let i = (0, A.readUint32)(e);
      n.urlsList = [];
      for (let r = 0; r < i && t() >= 12; r++) {
        if (
          ((0, A.consumeMemory)(e, A.NODE_COST),
          (0, A.readSignature)(e) !== 'slic' && e.throwForMissingFeatures)
        )
          throw new Error('Unknown long');
        let a = (0, A.readUint32)(e),
          s = (0, A.readUnicodeString)(e);
        n.urlsList.push({ id: a, url: s, ref: 'slice' });
      }
    },
    (e, n) => {
      let t = n.urlsList;
      (0, E.writeUint32)(e, t.length);
      for (let i = 0; i < t.length; i++)
        ((0, E.writeSignature)(e, 'slic'),
          (0, E.writeUint32)(e, t[i].id),
          (0, E.writeUnicodeString)(e, t[i].url));
    }
  );
  function Yf(e) {
    return { 'Top ': e.top, Left: e.left, Btom: e.bottom, Rght: e.right };
  }
  function Jf(e) {
    return { top: e['Top '], left: e.Left, bottom: e.Btom, right: e.Rght };
  }
  function zr(e, n) {
    return e[Math.max(0, Math.min(e.length - 1, n))];
  }
  var Qf = ['autoGenerated', 'layer', 'userGenerated'],
    eu = ['noImage', 'image'],
    jr = ['default'];
  X(
    1050,
    e => (e.slices ? e.slices.length : 0),
    (e, n, t) => {
      var i;
      let r = (0, A.readUint32)(e);
      if (r === 6) {
        n.slices || (n.slices = []);
        let o = (0, A.readInt32)(e),
          a = (0, A.readInt32)(e),
          s = (0, A.readInt32)(e),
          c = (0, A.readInt32)(e),
          l = (0, A.readUnicodeString)(e),
          f = (0, A.readUint32)(e);
        n.slices.push({
          bounds: { top: o, left: a, bottom: s, right: c },
          groupName: l,
          slices: [],
        });
        let d = n.slices[n.slices.length - 1].slices;
        for (let u = 0; u < f && t() >= 69; u++) {
          (0, A.consumeMemory)(e, 3 * A.NODE_COST);
          let h = (0, A.readUint32)(e),
            p = (0, A.readUint32)(e),
            g = zr(Qf, (0, A.readUint32)(e)),
            b = g == 'layer' ? (0, A.readUint32)(e) : 0,
            m = (0, A.readUnicodeString)(e),
            _ = zr(eu, (0, A.readUint32)(e)),
            v = (0, A.readInt32)(e),
            y = (0, A.readInt32)(e),
            M = (0, A.readInt32)(e),
            O = (0, A.readInt32)(e),
            S = (0, A.readUnicodeString)(e),
            I = (0, A.readUnicodeString)(e),
            C = (0, A.readUnicodeString)(e),
            F = (0, A.readUnicodeString)(e),
            L = !!(0, A.readUint8)(e),
            R = (0, A.readUnicodeString)(e),
            z = zr(jr, (0, A.readUint32)(e)),
            V = zr(jr, (0, A.readUint32)(e)),
            G = (0, A.readUint8)(e),
            J = (0, A.readUint8)(e),
            Q = (0, A.readUint8)(e),
            ce = (0, A.readUint8)(e),
            B = G + J + Q + ce === 0 ? 'none' : G === 0 ? 'matte' : 'color';
          d.push({
            id: h,
            groupId: p,
            origin: g,
            associatedLayerId: b,
            name: m,
            target: I,
            message: C,
            altTag: F,
            cellTextIsHTML: L,
            cellText: R,
            horizontalAlignment: z,
            verticalAlignment: V,
            type: _,
            url: S,
            bounds: { top: y, left: v, bottom: O, right: M },
            backgroundColorType: B,
            backgroundColor: { r: J, g: Q, b: ce, a: G },
          });
        }
        if (t()) {
          let u = (0, Y.readVersionAndDescriptor)(e),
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
        let o = (0, Y.readVersionAndDescriptor)(e);
        (n.slices || (n.slices = []),
          n.slices.push({
            groupName: (i = o.baseName) !== null && i !== void 0 ? i : '',
            bounds: Jf(o.bounds),
            slices: o.slices.map(a => {
              var s;
              return Object.assign(Object.assign({}, a['Nm  '] ? { name: a['Nm  '] } : {}), {
                id: a.sliceID,
                groupId: a.groupID,
                associatedLayerId: (s = a.associatedLayer) !== null && s !== void 0 ? s : 0,
                origin: Y.ESliceOrigin.decode(a.origin),
                type: Y.ESliceType.decode(a.Type),
                bounds: Jf(a.bounds),
                url: a.url,
                target: a.null,
                message: a.Msge,
                altTag: a.altTag,
                cellTextIsHTML: a.cellTextIsHTML,
                cellText: a.cellText,
                horizontalAlignment: Y.ESliceHorzAlign.decode(a.horzAlign),
                verticalAlignment: Y.ESliceVertAlign.decode(a.vertAlign),
                backgroundColorType: Y.ESliceBGColorType.decode(a.bgColorType),
                backgroundColor: a.bgColor
                  ? {
                      r: a.bgColor['Rd  '],
                      g: a.bgColor['Grn '],
                      b: a.bgColor['Bl  '],
                      a: a.bgColor.alpha,
                    }
                  : { r: 0, g: 0, b: 0, a: 0 },
                topOutset: a.topOutset || 0,
                leftOutset: a.leftOutset || 0,
                bottomOutset: a.bottomOutset || 0,
                rightOutset: a.rightOutset || 0,
              });
            }),
          }));
      } else throw new Error(`Invalid slices version (${r})`);
    },
    (e, n, t) => {
      let { bounds: i, groupName: r, slices: o } = n.slices[t];
      ((0, E.writeUint32)(e, 6),
        (0, E.writeInt32)(e, i.top),
        (0, E.writeInt32)(e, i.left),
        (0, E.writeInt32)(e, i.bottom),
        (0, E.writeInt32)(e, i.right),
        (0, E.writeUnicodeString)(e, r),
        (0, E.writeUint32)(e, o.length));
      for (let s = 0; s < o.length; s++) {
        let c = o[s],
          { a: l, r: f, g: d, b: u } = c.backgroundColor;
        (c.backgroundColorType === 'none'
          ? (l = f = d = u = 0)
          : c.backgroundColorType === 'matte' && ((l = 0), (f = d = u = 255)),
          (0, E.writeUint32)(e, c.id),
          (0, E.writeUint32)(e, c.groupId),
          (0, E.writeUint32)(e, Qf.indexOf(c.origin)),
          c.origin === 'layer' && (0, E.writeUint32)(e, c.associatedLayerId),
          (0, E.writeUnicodeString)(e, c.name || ''),
          (0, E.writeUint32)(e, eu.indexOf(c.type)),
          (0, E.writeInt32)(e, c.bounds.left),
          (0, E.writeInt32)(e, c.bounds.top),
          (0, E.writeInt32)(e, c.bounds.right),
          (0, E.writeInt32)(e, c.bounds.bottom),
          (0, E.writeUnicodeString)(e, c.url),
          (0, E.writeUnicodeString)(e, c.target),
          (0, E.writeUnicodeString)(e, c.message),
          (0, E.writeUnicodeString)(e, c.altTag),
          (0, E.writeUint8)(e, c.cellTextIsHTML ? 1 : 0),
          (0, E.writeUnicodeString)(e, c.cellText),
          (0, E.writeUint32)(e, jr.indexOf(c.horizontalAlignment)),
          (0, E.writeUint32)(e, jr.indexOf(c.verticalAlignment)),
          (0, E.writeUint8)(e, l),
          (0, E.writeUint8)(e, f),
          (0, E.writeUint8)(e, d),
          (0, E.writeUint8)(e, u));
      }
      let a = { bounds: Yf(i), slices: [] };
      (o.forEach(s => {
        let c = Object.assign(
          Object.assign(
            {
              sliceID: s.id,
              groupID: s.groupId,
              origin: Y.ESliceOrigin.encode(s.origin),
              Type: Y.ESliceType.encode(s.type),
              bounds: Yf(s.bounds),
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
            horzAlign: Y.ESliceHorzAlign.encode(s.horizontalAlignment),
            vertAlign: Y.ESliceVertAlign.encode(s.verticalAlignment),
            bgColorType: Y.ESliceBGColorType.encode(s.backgroundColorType),
          }
        );
        if (s.backgroundColorType === 'color') {
          let { r: l, g: f, b: d, a: u } = s.backgroundColor;
          c.bgColor = { 'Rd  ': l, 'Grn ': f, 'Bl  ': d, alpha: u };
        }
        ((c.topOutset = s.topOutset || 0),
          (c.leftOutset = s.leftOutset || 0),
          (c.bottomOutset = s.bottomOutset || 0),
          (c.rightOutset = s.rightOutset || 0),
          a.slices.push(c));
      }),
        (0, Y.writeVersionAndDescriptor)(e, '', 'null', a, 'slices'));
    }
  );
  X(
    1064,
    e => e.pixelAspectRatio !== void 0,
    (e, n) => {
      if ((0, A.readUint32)(e) > 2) throw new Error('Invalid pixelAspectRatio version');
      n.pixelAspectRatio = { aspect: (0, A.readFloat64)(e) };
    },
    (e, n) => {
      ((0, E.writeUint32)(e, 2), (0, E.writeFloat64)(e, n.pixelAspectRatio.aspect));
    }
  );
  X(
    1041,
    e => e.iccUntaggedProfile !== void 0,
    (e, n) => {
      n.iccUntaggedProfile = !!(0, A.readUint8)(e);
    },
    (e, n) => {
      (0, E.writeUint8)(e, n.iccUntaggedProfile ? 1 : 0);
    }
  );
  X(
    1039,
    e => e.iccProfile !== void 0,
    (e, n, t) => {
      n.iccProfile = (0, A.readBytes)(e, t());
    },
    (e, n) => {
      (0, E.writeBytes)(e, n.iccProfile);
    }
  );
  X(
    1044,
    e => e.idsSeedNumber !== void 0,
    (e, n) => (n.idsSeedNumber = (0, A.readUint32)(e)),
    (e, n) => (0, E.writeUint32)(e, n.idsSeedNumber)
  );
  X(
    1038,
    e => e.colorSamplers !== void 0 && !e.colorSamplers.some(n => n.depth !== void 0),
    (e, n, t) => {
      var i;
      let r = (0, A.readUint32)(e);
      if (r !== 1) throw new Error(`Invalid color samplers version: ${r}`);
      if (!((i = n.colorSamplers) === null || i === void 0) && i.some(a => a.depth !== void 0))
        return (0, A.skipBytes)(e, t());
      let o = (0, A.readUint32)(e);
      n.colorSamplers = [];
      for (let a = 0; a < o && t() >= 10; a++) {
        (0, A.consumeMemory)(e, A.NODE_COST);
        let s = (0, A.readInt32)(e) / 16,
          c = (0, A.readInt32)(e) / 16,
          l = (0, A.readInt16)(e);
        n.colorSamplers.push({ x: c, y: s, colorSpace: l });
      }
    },
    (e, n) => {
      ((0, E.writeUint32)(e, 1), (0, E.writeUint32)(e, n.colorSamplers.length));
      for (let t of n.colorSamplers)
        ((0, E.writeInt32)(e, Math.round(t.y * 16)),
          (0, E.writeInt32)(e, Math.round(t.x * 16)),
          (0, E.writeInt16)(e, t.colorSpace));
    }
  );
  X(
    1073,
    e => e.colorSamplers !== void 0 && e.colorSamplers.some(n => n.depth !== void 0),
    (e, n, t) => {
      let i = (0, A.readUint32)(e);
      if (i < 1 || i > 3) throw new Error(`Invalid color samplers version: ${i}`);
      let r = (0, A.readUint32)(e);
      n.colorSamplers = [];
      for (let o = 0; o < r && t() >= 10; o++) {
        (0, A.consumeMemory)(e, A.NODE_COST);
        let a = i === 3 ? (0, A.readUint32)(e) : i,
          s = a === 1 ? (0, A.readInt32)(e) / 16 : (0, A.readFloat32)(e),
          c = a === 1 ? (0, A.readInt32)(e) / 16 : (0, A.readFloat32)(e),
          l = (0, A.readInt16)(e),
          f = i >= 2 ? (0, A.readInt16)(e) : 1;
        n.colorSamplers.push({ x: c, y: s, colorSpace: l, depth: f });
      }
    },
    (e, n) => {
      var t;
      ((0, E.writeUint32)(e, 3), (0, E.writeUint32)(e, n.colorSamplers.length));
      for (let i of n.colorSamplers)
        ((0, E.writeUint32)(e, 1),
          (0, E.writeInt32)(e, Math.round(i.y * 16)),
          (0, E.writeInt32)(e, Math.round(i.x * 16)),
          (0, E.writeInt16)(e, i.colorSpace),
          (0, E.writeInt16)(e, (t = i.depth) !== null && t !== void 0 ? t : 1));
    }
  );
  X(
    1022,
    e => e.quickMaskInfo !== void 0,
    (e, n) => {
      let t = (0, A.readUint16)(e),
        i = !!(0, A.readUint8)(e);
      n.quickMaskInfo = { channelId: t, initiallyEmpty: i };
    },
    (e, n) => {
      ((0, E.writeUint16)(e, n.quickMaskInfo.channelId),
        (0, E.writeUint8)(e, n.quickMaskInfo.initiallyEmpty ? 1 : 0));
    }
  );
  X(
    1074,
    e => e.measurementScale !== void 0,
    (e, n, t) => {
      n.measurementScale = (0, A.readBytes)(e, t());
    },
    (e, n) => {
      (0, E.writeBytes)(e, n.measurementScale);
    }
  );
  X(
    1042,
    e => e.effectsVisible !== void 0,
    (e, n) => {
      n.effectsVisible = !!(0, A.readUint8)(e);
    },
    (e, n) => {
      (0, E.writeUint8)(e, n.effectsVisible ? 1 : 0);
    }
  );
  X(
    1036,
    e => e.thumbnail !== void 0 || e.thumbnailRaw !== void 0,
    (e, n, t) => {
      let i = (0, A.readUint32)(e),
        r = (0, A.readUint32)(e),
        o = (0, A.readUint32)(e),
        a = (0, A.readUint32)(e);
      ((0, A.readUint32)(e), (0, A.readUint32)(e));
      let s = (0, A.readUint16)(e);
      if (((0, A.readUint16)(e), i === 0 && s === 24 && a >= r * 3 && a * o <= t())) {
        if (e.useRawThumbnail) {
          (e.logMissingFeatures &&
            e.log('Raw thumbnail data is not supported with useRawThumbnail option'),
            (0, A.skipBytes)(e, t()));
          return;
        }
        let f = (0, A.readBytes)(e, a * o),
          d = (0, hn.createImageData)(r, o);
        for (let u = 0, h = 0; u < o; u++)
          for (let p = 0, g = u * a; p < r; p++, g += 3, h += 4)
            ((d.data[h + 0] = f[g + 0]),
              (d.data[h + 1] = f[g + 1]),
              (d.data[h + 2] = f[g + 2]),
              (d.data[h + 3] = 255));
        ((n.thumbnail = (0, hn.imageDataToCanvas)(d)), (0, A.skipBytes)(e, t()));
        return;
      }
      if (i !== 1 || s !== 24) {
        (e.logMissingFeatures && e.log(`Invalid thumbnail data (format: ${i}, bitsPerPixel: ${s})`),
          (0, A.skipBytes)(e, t()));
        return;
      }
      let c = t(),
        l = (0, A.readBytes)(e, c);
      e.useRawThumbnail
        ? (n.thumbnailRaw = { width: r, height: o, data: l })
        : l.byteLength && (n.thumbnail = (0, hn.createCanvasFromData)(l, e));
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
          let d =
            (t = n.thumbnail.toDataURL('image/jpeg', 1)) === null || t === void 0
              ? void 0
              : t.substring(23);
          d && ((o = (0, Z1.toByteArray)(d)), (i = n.thumbnail.width), (r = n.thumbnail.height));
        } catch {}
      let a = 24,
        s = Math.floor((i * a + 31) / 32) * 4,
        c = 1,
        l = s * r * c,
        f = o.length;
      ((0, E.writeUint32)(e, 1),
        (0, E.writeUint32)(e, i),
        (0, E.writeUint32)(e, r),
        (0, E.writeUint32)(e, s),
        (0, E.writeUint32)(e, l),
        (0, E.writeUint32)(e, f),
        (0, E.writeUint16)(e, a),
        (0, E.writeUint16)(e, c),
        (0, E.writeBytes)(e, o));
    }
  );
  X(
    1057,
    e => e.versionInfo !== void 0,
    (e, n, t) => {
      if ((0, A.readUint32)(e) !== 1) throw new Error('Invalid versionInfo version');
      ((n.versionInfo = {
        hasRealMergedData: !!(0, A.readUint8)(e),
        writerName: (0, A.readUnicodeString)(e),
        readerName: (0, A.readUnicodeString)(e),
        fileVersion: (0, A.readUint32)(e),
      }),
        (0, A.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.versionInfo;
      ((0, E.writeUint32)(e, 1),
        (0, E.writeUint8)(e, t.hasRealMergedData ? 1 : 0),
        (0, E.writeUnicodeString)(e, t.writerName),
        (0, E.writeUnicodeString)(e, t.readerName),
        (0, E.writeUint32)(e, t.fileVersion));
    }
  );
  X(
    1058,
    e => e.exifData !== void 0,
    (e, n, t) => {
      n.exifData = (0, A.readBytes)(e, t());
    },
    (e, n) => {
      (0, E.writeBytes)(e, n.exifData);
    }
  );
  X(
    7e3,
    e => e.imageReadyVariables !== void 0,
    (e, n, t) => {
      n.imageReadyVariables = Oa(e, t());
    },
    (e, n) => {
      Aa(e, n.imageReadyVariables);
    }
  );
  X(
    7001,
    e => e.imageReadyDataSets !== void 0,
    (e, n, t) => {
      n.imageReadyDataSets = Oa(e, t());
    },
    (e, n) => {
      Aa(e, n.imageReadyDataSets);
    }
  );
  X(
    1088,
    e => e.pathSelectionState !== void 0,
    (e, n, t) => {
      let i = (0, Y.readVersionAndDescriptor)(e);
      n.pathSelectionState = i.null;
    },
    (e, n) => {
      let t = { null: (0, Y.pathSelectionStateToReference)(n.pathSelectionState) };
      (0, Y.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  X(
    1025,
    e => e.workPath !== void 0,
    (e, n, t, { width: i, height: r }) => {
      ((n.workPath = { paths: [] }),
        (0, Jn.readVectorMask)(e, n.workPath, i, r, t()),
        (0, A.skipBytes)(e, t()));
    },
    (e, n, t, { width: i, height: r }) => {
      (0, Jn.writeVectorMask)(e, n.workPath, i, r);
    }
  );
  var Ca = 999;
  X(
    2e3,
    e => (e.savedPaths ? Math.min(e.savedPaths.length, Ca) : 0),
    (e, n, t, { signature: i, id: r, name: o, width: a, height: s }) => {
      var c, l;
      if (i !== '8BIM') {
        (e.logMissingFeatures && e.log(`Unhandled image resource: ${i} ${r}`),
          (0, A.skipBytes)(e, t()));
        return;
      }
      let f = (c = n.savedPaths) !== null && c !== void 0 ? c : (n.savedPaths = []),
        d = { name: ou(e, o), paths: [] };
      ((0, Jn.readVectorMask)(e, d, a, s, t()), (0, A.skipBytes)(e, t()));
      let u = (l = n.savedPathsOrigination) === null || l === void 0 ? void 0 : l[f.length];
      (u && (d.vectorOrigination = { keyDescriptorList: u }), f.push(d));
    },
    (e, n, t, { width: i, height: r }) => {
      (0, Jn.writeVectorMask)(e, n.savedPaths[t], i, r);
    },
    { keyCount: Ca, name: (e, n) => au(e.savedPaths[n].name) }
  );
  X(
    3e3,
    e => {
      var n;
      return !!(!((n = e.savedPaths) === null || n === void 0) && n.some(t => t.vectorOrigination));
    },
    (e, n, t) => {
      ((0, Y.readVersionAndDescriptor)(e).keyRootDescriptorList.forEach((r, o) => {
        var a, s;
        let c = (0, Jn.parseKeyDescriptorList)(r);
        if (!c.length) return;
        let l = (a = n.savedPaths) === null || a === void 0 ? void 0 : a[o];
        l
          ? (l.vectorOrigination = { keyDescriptorList: c })
          : (((s = n.savedPathsOrigination) !== null && s !== void 0
              ? s
              : (n.savedPathsOrigination = []))[o] = c);
      }),
        (0, A.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = {
        keyRootDescriptorList: n.savedPaths.slice(0, Ca).map(i => {
          var r, o;
          return (0, Jn.serializeKeyDescriptorList)(
            (o =
              (r = i.vectorOrigination) === null || r === void 0 ? void 0 : r.keyDescriptorList) !==
              null && o !== void 0
              ? o
              : []
          );
        }),
      };
      (0, Y.writeVersionAndDescriptor)(e, '', 'null', t);
    },
    { name: () => 'OriginDataIRB' }
  );
  X(
    2999,
    e => e.clippingPath !== void 0,
    (e, n, t) => {
      let i = ru(e),
        r = (0, A.readFixedPoint32)(e);
      ((0, A.skipBytes)(e, t()), (n.clippingPath = { name: i, flatness: r }));
    },
    (e, n) => {
      (su(e, n.clippingPath.name),
        (0, E.writeFixedPoint32)(e, n.clippingPath.flatness),
        (0, E.writeUint16)(e, 1));
    }
  );
  var tu = (0, hn.createEnum)('FrmD', 'auto', { auto: 'Auto', none: 'None', dispose: 'Disp' });
  function nu(e) {
    let n = [];
    return (
      e.outputSettings !== void 0 && n.push('mset'),
      e.animations !== void 0 && n.push('mani', 'mfri'),
      n
    );
  }
  X(
    4e3,
    e => nu(e).length,
    (e, n, t) => {
      let i = (0, A.readSignature)(e);
      if (i === 'mset')
        ((n.outputSettings = (0, Y.readVersionAndDescriptor)(e, !0)), (0, A.skipBytes)(e, t()));
      else if (i === 'mfri') (0, A.skipBytes)(e, t());
      else if (i === 'mani')
        ((0, A.checkSignature)(e, 'IRFR'),
          (0, A.readSection)(e, 1, r => {
            for (; r() > 0;) {
              (0, A.checkSignature)(e, '8BIM');
              let o = (0, A.readSignature)(e);
              (0, A.readSection)(e, 1, a => {
                if (o === 'AnDs') {
                  let s = (0, Y.readVersionAndDescriptor)(e);
                  ((n.animations = {
                    frames: s.FrIn.map(c => {
                      let l = {
                        id: c.FrID,
                        delay: (c.FrDl || 0) / 100,
                        dispose: c.FrDs ? tu.decode(c.FrDs) : 'auto',
                      };
                      return (
                        c.FrGA !== void 0 && (l.globalAngle = c.FrGA),
                        c.FrGL !== void 0 && (l.globalAltitude = c.FrGL),
                        l
                      );
                    }),
                    animations: s.FSts.map(c => ({
                      id: c.FsID,
                      frames: c.FsFr,
                      repeats: c.LCnt,
                      activeFrame: c.AFrm || 0,
                    })),
                  }),
                    s.AFSt !== void 0 && (n.animations.activeAnimation = s.AFSt),
                    (0, A.skipBytes)(e, a()));
                } else if (o === 'Roll') {
                  let s = (0, A.readBytes)(e, a());
                  e.logDevFeatures && e.log('#4000 Roll', s);
                } else
                  (e.logMissingFeatures && e.log('Unhandled subsection in #4000', o),
                    (0, A.skipBytes)(e, a()));
              });
            }
          }),
          (0, A.skipBytes)(e, t()));
      else if (i === 'mopt') {
        let r = (0, A.readBytes)(e, t());
        e.logDevFeatures && e.log('#4000 mopt', r);
      } else
        (e.logMissingFeatures && e.log(`Unhandled plug-in resource key: ${i}`),
          (0, A.skipBytes)(e, t()));
    },
    (e, n, t) => {
      var i, r;
      let o = nu(n)[t];
      if (o === 'mset')
        ((0, E.writeSignature)(e, 'mset'),
          (0, Y.writeVersionAndDescriptor)(e, '', 'null', n.outputSettings, Y.outputSettingsRoot));
      else if (o === 'mfri') {
        let a = n.animations;
        ((0, E.writeSignature)(e, 'mfri'),
          (0, E.writeUint32)(e, 2),
          (0, E.writeUint32)(e, 16),
          (0, E.writeUint32)(e, a.frames.length),
          (0, E.writeUint32)(
            e,
            (r = (i = a.animations[0]) === null || i === void 0 ? void 0 : i.activeFrame) !==
              null && r !== void 0
              ? r
              : 0
          ),
          (0, E.writeUint32)(e, a.animations.length),
          (0, E.writeUint32)(e, 0));
      } else
        o === 'mani' &&
          ((0, E.writeSignature)(e, 'mani'),
          (0, E.writeSignature)(e, 'IRFR'),
          (0, E.writeSection)(e, 1, () => {
            ((0, E.writeSignature)(e, '8BIM'),
              (0, E.writeSignature)(e, 'AnDs'),
              (0, E.writeSection)(e, 1, () => {
                let a = Object.assign(
                  Object.assign(
                    {},
                    n.animations.activeAnimation !== void 0
                      ? { AFSt: n.animations.activeAnimation }
                      : {}
                  ),
                  { FrIn: [], FSts: [] }
                );
                for (let s = 0; s < n.animations.frames.length; s++) {
                  let c = n.animations.frames[s],
                    l = { FrID: c.id };
                  (c.delay && (l.FrDl = Math.round(c.delay * 100)),
                    (l.FrDs = tu.encode(c.dispose)),
                    c.globalAngle !== void 0 && (l.FrGA = c.globalAngle),
                    c.globalAltitude !== void 0 && (l.FrGL = c.globalAltitude),
                    a.FrIn.push(l));
                }
                for (let s = 0; s < n.animations.animations.length; s++) {
                  let c = n.animations.animations[s],
                    l = {
                      FsID: c.id,
                      AFrm: c.activeFrame | 0,
                      FsFr: c.frames,
                      LCnt: c.repeats | 0,
                    };
                  a.FSts.push(l);
                }
                (0, Y.writeVersionAndDescriptor)(e, '', 'null', a);
              }),
              (0, E.writeSignature)(e, '8BIM'),
              (0, E.writeSignature)(e, 'Roll'),
              (0, E.writeSection)(e, 1, () => {
                (0, E.writeZeros)(e, 8);
              }));
          }));
    },
    { keyCount: 1e3 }
  );
});
var pt = ge(W => {
  'use strict';
  var ty =
    (W && W.__rest) ||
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
  Object.defineProperty(W, '__esModule', { value: !0 });
  W.NODE_COST = W.supportedColorModes = void 0;
  W.getUtf8Decoder = bu;
  W.getUtf8StrictDecoder = oy;
  W.getGbkStrictDecoder = ay;
  W.decodeUtf8 = sy;
  W.createReader = $i;
  W.warnOrThrow = lt;
  W.readUint8 = Ie;
  W.peekUint8 = vu;
  W.readInt16 = pn;
  W.readUint16 = ve;
  W.readUint16LE = ly;
  W.readInt32 = ze;
  W.readInt32LE = cy;
  W.readUint32 = ke;
  W.readFloat32 = fy;
  W.readFloat64 = Ba;
  W.readFixedPoint32 = uy;
  W.readFixedPointPath32 = dy;
  W.readBytes = bt;
  W.readSignature = Hi;
  W.validSignatureAt = wu;
  W.readPascalString = $a;
  W.readUnicodeString = _u;
  W.readUnicodeStringWithLength = Iu;
  W.readUnicodeStringWithLengthLE = hy;
  W.readAsciiString = py;
  W.skipBytes = Ce;
  W.checkSignature = Xa;
  W.readPsd = my;
  W.readLayerInfo = Cu;
  W.getCompositeImageData = Au;
  W.getCompositeCanvas = Sy;
  W.getLayerImageData = Du;
  W.getLayerMaskImageData = Fu;
  W.getLayerRealMaskImageData = Eu;
  W.getLayerCanvas = xy;
  W.getLayerMaskCanvas = ky;
  W.getLayerRealMaskCanvas = Iy;
  W.getFilterEffectsMaskImageData = Lu;
  W.getFilterEffectsMaskExtraImageData = Pu;
  W.getFilterEffectsMaskCanvas = My;
  W.getFilterEffectsMaskExtraCanvas = Cy;
  W.decodeLayerPixels = Oy;
  W.readGlobalLayerMaskInfo = Tu;
  W.readAdditionalLayerInfo = Za;
  W.readDataZip = Va;
  W.readDataRLE = Hr;
  W.readSection = yt;
  W.readWithinSection = Ka;
  W.readColor = jy;
  W.readPatternSafe = Ny;
  W.readPattern = Vu;
  W.consumeMemory = gn;
  var yu = vr(),
    je = At(),
    ny = ji(),
    iy = wa(),
    du = Pa();
  W.supportedColorModes = [0, 1, 3, 2, 4];
  var ry = [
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
  function Vi(e) {
    let n = e.width * e.height * 4;
    for (let t = 0; t < n; t += 4) {
      let i = e.data[t];
      ((e.data[t + 1] = i), (e.data[t + 2] = i));
    }
  }
  function Ga(e, n) {
    try {
      return typeof TextDecoder < 'u' ? new TextDecoder(e, n) : null;
    } catch {
      return null;
    }
  }
  function bu(e) {
    return (
      e.utf8Decoder === void 0 && (e.utf8Decoder = Ga('utf-8', { ignoreBOM: !0 })),
      e.utf8Decoder
    );
  }
  function oy(e) {
    return (
      e.utf8StrictDecoder === void 0 &&
        (e.utf8StrictDecoder = Ga('utf-8', { ignoreBOM: !0, fatal: !0 })),
      e.utf8StrictDecoder
    );
  }
  function ay(e) {
    return (e.gbkDecoder === void 0 && (e.gbkDecoder = Ga('gbk', { fatal: !0 })), e.gbkDecoder);
  }
  function sy(e, n) {
    let t = n.byteLength > 1e3 ? bu(e) : null;
    return t ? t.decode(n) : (0, iy.decodeString)(n);
  }
  function $i(e, n, t) {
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
  function lt(e, n) {
    if (e.strict) throw new Error(n);
    e.debug && e.log(n);
  }
  function Ie(e) {
    return ((e.offset += 1), e.view.getUint8(e.offset - 1));
  }
  function vu(e) {
    return e.view.getUint8(e.offset);
  }
  function pn(e) {
    return ((e.offset += 2), e.view.getInt16(e.offset - 2, !1));
  }
  function ve(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !1));
  }
  function ly(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !0));
  }
  function ze(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !1));
  }
  function cy(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !0));
  }
  function ke(e) {
    return ((e.offset += 4), e.view.getUint32(e.offset - 4, !1));
  }
  function fy(e) {
    return ((e.offset += 4), e.view.getFloat32(e.offset - 4, !1));
  }
  function Ba(e) {
    return ((e.offset += 8), e.view.getFloat64(e.offset - 8, !1));
  }
  function uy(e) {
    return ze(e) / 65536;
  }
  function dy(e) {
    return ze(e) / (1 << 24);
  }
  function bt(e, n) {
    if (!(n >= 0)) throw new Error(`Invalid length: ${n}`);
    let t = e.offset,
      i = e.view.byteLength;
    if (((e.offset += n), t + n > i)) {
      if ((lt(e, 'Reading bytes exceeding buffer length'), n > 100 * 1024 * 1024))
        throw new Error('Reading past end of file');
      gn(e, n);
      let r = new Uint8Array(n),
        o = Math.min(n, i - t);
      return (o > 0 && r.set(new Uint8Array(e.view.buffer, e.view.byteOffset + t, o)), r);
    } else return new Uint8Array(e.view.buffer, e.view.byteOffset + t, n);
  }
  function Hi(e) {
    return Mu(e, 4);
  }
  function wu(e, n) {
    let t =
      String.fromCharCode(e.view.getUint8(n)) +
      String.fromCharCode(e.view.getUint8(n + 1)) +
      String.fromCharCode(e.view.getUint8(n + 2)) +
      String.fromCharCode(e.view.getUint8(n + 3));
    return t == '8BIM' || t == '8B64';
  }
  function $a(e, n) {
    let t = Ie(e),
      i = t ? Mu(e, t) : '';
    for (; ++t % n;) e.offset++;
    return i;
  }
  function _u(e) {
    let n = ke(e);
    return Iu(e, n);
  }
  var Ni = 8192,
    Ha = 64;
  function Su(e, n) {
    if (e.offset < 0 || e.offset + n > e.view.byteLength)
      throw new RangeError('Offset is outside the bounds of the DataView');
  }
  function xu(e, n, t) {
    if (!(n > 0)) return '';
    Su(e, n * 2);
    let i = e.view,
      r = e.offset,
      o = '';
    if (n <= Ha) {
      for (let s = 0; s < n; s++, r += 2) o += String.fromCharCode(i.getUint16(r, t));
      return (
        (e.offset = r),
        o.charCodeAt(o.length - 1) === 0 && (o = o.substring(0, o.length - 1)),
        o
      );
    }
    let a = new Uint16Array(Math.min(n, Ni));
    for (let s = 0; s < n; s += Ni) {
      let c = Math.min(Ni, n - s);
      for (let l = 0; l < c; l++, r += 2) a[l] = i.getUint16(r, t);
      o += String.fromCharCode.apply(null, c === a.length ? a : a.subarray(0, c));
    }
    return (
      (e.offset = r),
      o.charCodeAt(o.length - 1) === 0 && (o = o.substring(0, o.length - 1)),
      o
    );
  }
  function ku(e) {
    let n = '';
    for (let t = 0; t < e.length; t += Ni)
      n += String.fromCharCode.apply(null, e.subarray(t, t + Ni));
    return n;
  }
  function Iu(e, n) {
    return xu(e, n, !1);
  }
  function hy(e, n) {
    return xu(e, n, !0);
  }
  function py(e, n) {
    if (!(n > 0)) return '';
    if ((Su(e, n), n <= Ha)) {
      let i = e.view,
        r = '';
      for (let o = 0, a = e.offset; o < n; o++, a++) r += String.fromCharCode(i.getUint8(a));
      return ((e.offset += n), r);
    }
    let t = ku(new Uint8Array(e.view.buffer, e.view.byteOffset + e.offset, n));
    return ((e.offset += n), t);
  }
  function Ce(e, n) {
    e.offset += n;
  }
  function Xa(e, n, t) {
    let i = e.offset,
      r = Hi(e);
    if (r !== n && r !== t) throw new Error(`Invalid signature: '${r}' at 0x${i.toString(16)}`);
  }
  function Mu(e, n) {
    let t = bt(e, n);
    if (n > Ha) return ku(t);
    let i = '';
    for (let r = 0; r < t.length; r++) i += String.fromCharCode(t[r]);
    return i;
  }
  function gy(e) {
    return e === '8BIM' || e === 'MeSa' || e === 'AgHg' || e === 'PHUT' || e === 'DCSR';
  }
  function my(e, n = {}) {
    var t;
    Xa(e, '8BPS');
    let i = ve(e);
    if (i !== 1 && i !== 2) throw new Error(`Invalid PSD file version: ${i}`);
    Ce(e, 6);
    let r = ve(e),
      o = ke(e),
      a = ke(e),
      s = ve(e),
      c = ve(e),
      l = i === 1 ? 3e4 : 3e5;
    if (a > l || o > l) throw new Error(`Invalid size: ${a}x${o}`);
    if (r < 1 || r > 57) throw new Error(`Invalid channel count: ${r}`);
    if (![1, 8, 16, 32].includes(s)) throw new Error(`Invalid bitsPerChannel: ${s}`);
    if (W.supportedColorModes.indexOf(c) === -1)
      throw new Error(`Color mode not supported: ${(t = ry[c]) !== null && t !== void 0 ? t : c}`);
    let f = { width: a, height: o, channels: r, bitsPerChannel: s, colorMode: c };
    (Object.assign(e, n), (e.large = i === 2), (e.globalAlpha = !1), (e.layersInGlobalInfo = !1));
    let d = e.imageResourcesWhitelist;
    ((e.imageResourcesWhitelistSet = d ? (d instanceof Set ? d : new Set(d)) : void 0),
      'totalMemoryLimit' in e || (e.totalMemoryLimit = 2 * 1024 * 1024 * 1024),
      yt(e, 1, y => {
        if (y()) {
          if (c === 2) {
            if (y() != 768) throw new Error('Invalid color palette size');
            f.palette = [];
            for (let M = 0; M < 256; M++) f.palette.push({ r: Ie(e), g: 0, b: 0 });
            for (let M = 0; M < 256; M++) f.palette[M].g = Ie(e);
            for (let M = 0; M < 256; M++) f.palette[M].b = Ie(e);
          }
          Ce(e, y());
        }
      }));
    let u = {},
      h = 0;
    (yt(e, 1, y => {
      for (; y() >= 12;) {
        let M = Ru(e, gy),
          O = ve(e),
          S = Ie(e),
          I = bt(e, S);
        (Ce(e, (S + 1) % 2),
          yt(e, 2, C => {
            let F = du.resourceHandlersMap[O];
            if (F)
              if (
                (O === 1036 && !!e.skipThumbnail) ||
                !(0, du.shouldReadResource)(F, e.imageResourcesWhitelistSet)
              )
                Ce(e, C());
              else
                try {
                  Ka(e, () =>
                    F.read(e, u, C, { signature: M, id: O, name: I, width: a, height: o })
                  );
                } catch (R) {
                  if (e.throwForMissingFeatures) throw R;
                  Ce(e, C());
                }
            else
              (e.logMissingFeatures && e.log(`Unhandled image resource: ${O} (${C()})`),
                Ce(e, C()));
          }));
      }
      ((h = y()), Ce(e, y()));
    }),
      h && !hu(e, e.offset) && hu(e, e.offset - h) && (e.offset -= h));
    let { layersGroup: p, layerGroupsEnabledId: g, savedPathsOrigination: b } = u,
      m = ty(u, ['layersGroup', 'layerGroupsEnabledId', 'savedPathsOrigination']);
    (Object.keys(m).length && (f.imageResources = m),
      yt(
        e,
        1,
        y => {
          if (
            (yt(
              e,
              2,
              M => {
                (Cu(e, f, u), Ce(e, M()));
              },
              void 0,
              e.large
            ),
            y() > 0)
          ) {
            let M = Tu(e);
            M && (f.globalLayerMaskInfo = M);
          } else Ce(e, y());
          for (; y() > 0;) {
            for (; y() && vu(e) === 0;) Ce(e, 1);
            y() >= 12 ? Za(e, f, f, u) : Ce(e, y());
          }
        },
        void 0,
        e.large
      ));
    let _ = f.children && f.children.length;
    if (!(e.skipCompositeImageData && (e.skipLayerImageData || _)))
      if (e.useRawData) {
        let y = Math.min(e.offset, e.view.byteLength),
          M = new Uint8Array(e.view.buffer, e.view.byteOffset + y, e.view.byteLength - y);
        ((f.rawCompositeData = M),
          (f.rawCompositeDataInfo = { large: e.large, globalAlpha: e.globalAlpha }),
          e.layersInGlobalInfo && (f.rawCompositeDataInfo.layersInGlobalInfo = !0));
      } else {
        let y = Bu(e, f);
        e.useImageData ? (f.imageData = y) : (f.canvas = (0, je.imageDataToCanvas)(y));
      }
    return f;
  }
  function Cu(e, n, t) {
    var i, r;
    let { layersGroup: o = [], layerGroupsEnabledId: a = [] } = t,
      s = pn(e);
    s < 0 && ((e.globalAlpha = !0), (s = -s));
    let c = [],
      l = [];
    for (let d = 0; d < s; d++) {
      let { layer: u, channels: h } = yy(e, n, t);
      (o[d] !== void 0 && (u.linkGroup = o[d]),
        a[d] !== void 0 && (u.linkGroupEnabled = !!a[d]),
        c.push(u),
        l.push(h));
    }
    for (let d = 0; d < s; d++) _y(e, n, c[d], l[d]);
    n.children || (n.children = []);
    let f = [n];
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
              (r = je.toBlendMode[u.sectionDivider.key]) !== null && r !== void 0
                ? r
                : u.blendMode),
          f[f.length - 1].children.unshift(u),
          f.push(u))
        : h === 3
          ? f.length > 1 && f.pop()
          : f[f.length - 1].children.unshift(u);
    }
  }
  function yy(e, n, t) {
    let i = {};
    if (((i.top = ze(e)), (i.left = ze(e)), (i.bottom = ze(e)), (i.right = ze(e)), !za(i, e)))
      throw new Error('Invalid layer size');
    let r = ve(e),
      o = [];
    for (let c = 0; c < r; c++) {
      let l = pn(e),
        f = ke(e);
      if (e.large) {
        if (f !== 0) throw new Error('Sizes larger than 4GB are not supported');
        f = ke(e);
      }
      o.push({ id: l, length: f });
    }
    Xa(e, '8BIM');
    let a = Hi(e);
    if (!je.toBlendMode[a]) {
      if (e.throwForMissingFeatures) throw new Error(`Invalid blend mode: '${a}'`);
      e.logMissingFeatures && e.log(`Unknown blend mode: '${a}', using normal blend mode`);
    }
    ((i.blendMode = je.toBlendMode[a] || 'normal'),
      (i.opacity = Ie(e) / 255),
      (i.clipping = Ie(e) === 1));
    let s = Ie(e);
    return (
      (i.transparencyProtected = (s & 1) !== 0),
      (i.hidden = (s & 2) !== 0),
      s & 32 && (i.effectsOpen = !0),
      Ce(e, 1),
      yt(e, 1, c => {
        by(e, i);
        let l = wy(e);
        for (l && (i.blendingRanges = l), i.name = $a(e, 1); c() > 4 && !wu(e, e.offset);)
          e.offset++;
        for (; c() >= 12;) Za(e, i, n, t);
        Ce(e, c());
      }),
      { layer: i, channels: o }
    );
  }
  function hu(e, n) {
    let t = e.large ? 8 : 4;
    if (n < 0 || n + t > e.view.byteLength) return !1;
    let i = e.large
      ? e.view.getUint32(n) * 4294967296 + e.view.getUint32(n + 4)
      : e.view.getUint32(n);
    return n + t + i <= e.view.byteLength;
  }
  function za(e, n) {
    let t = (e.right || 0) - (e.left || 0),
      i = (e.bottom || 0) - (e.top || 0),
      r = n.large ? 3e5 : 3e4;
    return t <= r && i <= r;
  }
  function by(e, n) {
    return yt(e, 1, t => {
      if (!t()) return;
      let i = {};
      if (
        ((n.mask = i),
        (i.top = ze(e)),
        (i.left = ze(e)),
        (i.bottom = ze(e)),
        (i.right = ze(e)),
        !za(i, e))
      )
        throw new Error('Invalid mask size');
      i.defaultColor = Ie(e);
      let r = Ie(e);
      if (
        ((i.positionRelativeToLayer = (r & 1) !== 0),
        (i.disabled = (r & 2) !== 0),
        (i.fromVectorData = (r & 8) !== 0),
        vy(e, r, t()))
      ) {
        let o = {};
        n.realMask = o;
        let a = Ie(e);
        if (
          ((o.positionRelativeToLayer = (a & 1) !== 0),
          (o.disabled = (a & 2) !== 0),
          (o.fromVectorData = (a & 8) !== 0),
          (o.defaultColor = Ie(e)),
          (o.top = ze(e)),
          (o.left = ze(e)),
          (o.bottom = ze(e)),
          (o.right = ze(e)),
          !za(o, e))
        )
          throw new Error('Invalid realMask size');
      }
      if (r & 16) {
        let o = Ie(e);
        (o & 1 && (i.userMaskDensity = Ie(e) / 255),
          o & 2 && (i.userMaskFeather = Ba(e)),
          o & 4 && (i.vectorMaskDensity = Ie(e) / 255),
          o & 8 && (i.vectorMaskFeather = Ba(e)));
      }
      Ce(e, t());
    });
  }
  function Ou(e) {
    return 1 + (e & 1 ? 1 : 0) + (e & 2 ? 8 : 0) + (e & 4 ? 1 : 0) + (e & 8 ? 8 : 0);
  }
  function pu(e, n, t) {
    if (t < 1) return !1;
    let i = e.getUint8(n);
    if (i === 0 || i & -16) return !1;
    let r = Ou(i);
    if (t < r || t - r > 3) return !1;
    for (let o = r; o < t; o++) if (e.getUint8(n + o) !== 0) return !1;
    return !0;
  }
  function vy(e, n, t) {
    if (t < 18) return !1;
    if (!(n & 16)) return !0;
    let { view: i, offset: r } = e;
    return pu(i, r, t)
      ? !1
      : pu(i, r + 18, t - 18)
        ? !0
        : t === 18 || t - 18 >= Ou(i.getUint8(r + 18));
  }
  function Nr(e) {
    return [Ie(e), Ie(e), Ie(e), Ie(e)];
  }
  function wy(e) {
    return yt(e, 1, n => {
      let t = Nr(e),
        i = Nr(e),
        r = [];
      for (; n() > 0;) {
        let o = Nr(e),
          a = Nr(e);
        r.push({ sourceRange: o, destRange: a });
      }
      return { compositeGrayBlendSource: t, compositeGraphBlendDestinationRange: i, ranges: r };
    });
  }
  function _y(e, n, t, i) {
    if (e.skipLayerImageData) return;
    let { colorMode: r = 3, bitsPerChannel: o = 8 } = n;
    t.rawData = { colorMode: r, bitsPerChannel: o, channels: [], large: e.large };
    for (let a of i) {
      let s = e.offset,
        c = 0,
        l;
      if (a.length >= 2) {
        if (
          ((c = ve(e)),
          c > 3 && ((e.offset -= 1), (c = ve(e))),
          c > 3 && ((e.offset -= 4), (c = ve(e))),
          c > 3)
        )
          throw new Error(`Invalid compression: ${c}`);
        a.length > 2 && (l = bt(e, a.length - 2));
      }
      ((e.offset = s + a.length), t.rawData.channels.push({ id: a.id, compression: c, data: l }));
    }
    if (!e.useRawData)
      try {
        Uu(t, e);
      } catch (a) {
        if (e.throwForMissingFeatures || a.message === 'Exceeded memory limit') throw a;
        (e.logMissingFeatures && e.log(`Failed to decode layer image data: ${a.message}`),
          delete t.rawData);
      }
  }
  function Gi({ data: e }, n) {
    let t = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255,
      i = (n ? 4 : 3) | 0,
      r = e.length | 0,
      o = (n ? 5 : 4) | 0;
    for (let a = i; a < r; a = (a + o) | 0) e[a] = t;
  }
  function Au(e) {
    let n = e.rawCompositeData;
    if (!n) return;
    let t = $i(n.buffer, n.byteOffset, n.byteLength),
      i = e.rawCompositeDataInfo;
    return (
      i &&
        ((t.large = i.large),
        (t.globalAlpha = i.globalAlpha),
        (t.layersInGlobalInfo = !!i.layersInGlobalInfo)),
      Bu(t, e)
    );
  }
  function Sy(e) {
    return ti(Au(e));
  }
  function Du(e) {
    return Qn(e, Je.Layer, !1, void 0);
  }
  function Fu(e) {
    return Qn(e, Je.Mask, !1, void 0);
  }
  function Eu(e) {
    return Qn(e, Je.RealMask, !1, void 0);
  }
  function xy(e) {
    return ti(Du(e));
  }
  function ky(e) {
    return ti(Fu(e));
  }
  function Iy(e) {
    return ti(Eu(e));
  }
  function Lu(e) {
    let { depth: n, channels: t, colorMode: i = 3 } = e,
      r = Math.max(0, e.right - e.left),
      o = Math.max(0, e.bottom - e.top);
    if (!r || !o) return;
    let a = i === 4;
    if (a && n !== 8 && n !== 16) throw new Error('bitsPerChannel not supported');
    let s = a ? 5 : 4,
      c = t.length - 1,
      l = Math.min(a ? 4 : i === 1 ? 1 : 3, t.length - 2),
      f = qt(r, o, n, s, void 0);
    for (let d = 0; d < t.length; d++) {
      let u = t[d];
      u && (d < l ? ja(u, f, r, o, n, d, s) : d === c && ja(u, f, r, o, n, s - 1, s));
    }
    if ((i === 1 && Vi(f), t[c] || Gi(f, a), a)) {
      let d = f;
      ((f = qt(d.width, d.height, n, 4, void 0)), Gr(d, f, !1));
    }
    return f;
  }
  function Pu(e) {
    let { extra: n, depth: t } = e;
    if (!n) return;
    let i = Math.max(0, n.right - n.left),
      r = Math.max(0, n.bottom - n.top);
    if (!i || !r) return;
    let o = qt(i, r, t, 4, void 0);
    return (ja(n, o, i, r, t, 0, 4), Vi(o), Gi(o, !1), o);
  }
  function My(e) {
    return ti(Lu(e));
  }
  function Cy(e) {
    return ti(Pu(e));
  }
  function ja({ compressionMode: e, data: n }, t, i, r, o, a, s) {
    let c = $i(n.buffer, n.byteOffset, n.byteLength);
    Na(c, n.byteLength, t, e, i, r, o, a, !0, s);
  }
  function ti(e) {
    return e && (0, je.imageDataToCanvas)(e);
  }
  function Ua(e, n, t) {
    n && (t ? (e.imageData = n) : (e.canvas = (0, je.imageDataToCanvas)(n)));
  }
  function Oy(e, n) {
    Uu(e, { useImageData: n });
  }
  function Uu(e, n) {
    var t, i, r;
    let { throwForMissingFeatures: o, useImageData: a } = n,
      s = Qn(e, Je.Layer, o, n.totalMemoryLimit, n);
    if (
      (Ua(e, s, a),
      n.totalMemoryLimit !== void 0 &&
        (n.totalMemoryLimit -= (t = s?.data.byteLength) !== null && t !== void 0 ? t : 0),
      e.mask)
    ) {
      let c = Qn(e, Je.Mask, o, n.totalMemoryLimit, n);
      (Ua(e.mask, c, a),
        n.totalMemoryLimit !== void 0 &&
          (n.totalMemoryLimit -= (i = c?.data.byteLength) !== null && i !== void 0 ? i : 0));
    }
    if (e.realMask) {
      let c = Qn(e, Je.RealMask, o, n.totalMemoryLimit, n);
      (Ua(e.realMask, c, a),
        n.totalMemoryLimit !== void 0 &&
          (n.totalMemoryLimit -= (r = c?.data.byteLength) !== null && r !== void 0 ? r : 0));
    }
    delete e.rawData;
  }
  var Je;
  (function (e) {
    ((e[(e.Layer = 0)] = 'Layer'), (e[(e.Mask = 1)] = 'Mask'), (e[(e.RealMask = 2)] = 'RealMask'));
  })(Je || (Je = {}));
  function Qn(e, n, t, i, r) {
    var o;
    if (!e.rawData) return;
    let { colorMode: a, bitsPerChannel: s, channels: c, large: l } = e.rawData,
      f = Math.max(0, (e.right || 0) - (e.left || 0)),
      d = Math.max(0, (e.bottom || 0) - (e.top || 0)),
      u = a === 4,
      h,
      p,
      g = !1;
    if (f && d && n === Je.Layer)
      if (u) {
        if (s !== 8 && s !== 16) throw new Error('bitsPerChannel not supported');
        h = qt(f, d, s, 5, i);
      } else h = qt(f, d, s, 4, i);
    for (let { id: b, compression: m, data: _ } of c) {
      if (!_) continue;
      let v = $i(_.buffer, _.byteOffset, _.byteLength);
      if (
        ((v.debug = !!r?.debug),
        r?.log && (v.log = r.log),
        i !== void 0 &&
          (v.totalMemoryLimit = Math.max(
            0,
            i - ((o = h?.data.byteLength) !== null && o !== void 0 ? o : 0)
          )),
        b === -2 || b === -3)
      ) {
        if ((b === -2 && n !== Je.Mask) || (b === -3 && n !== Je.RealMask)) continue;
        let y = b === -2 ? e.mask : e.realMask;
        if (!y) throw new Error(`Missing layer ${b === -2 ? 'mask' : 'real mask'} data`);
        let M = Math.max(0, (y.right || 0) - (y.left || 0)),
          O = Math.max(0, (y.bottom || 0) - (y.top || 0));
        M &&
          O &&
          ((p = qt(M, O, s, 4, i)),
          i !== void 0 &&
            (v.totalMemoryLimit = Math.max(0, v.totalMemoryLimit - p.data.byteLength)),
          Na(v, _.byteLength, p, m, M, O, s, 0, l, 4),
          Vi(p),
          Gi(p, !1));
      } else {
        if (n !== Je.Layer) continue;
        let y = (0, je.offsetForChannel)(b, u),
          M = h;
        if (y < 0 && ((M = void 0), t)) throw new Error(`Channel not supported: ${b}`);
        Na(v, _.byteLength, M, m, f, d, s, y, l, u ? 5 : 4);
      }
      b === -1 && (g = !0);
    }
    if (h && (a === 1 && Vi(h), g || Gi(h, u), u)) {
      let b = h,
        m = i === void 0 ? void 0 : Math.max(0, i - b.data.byteLength);
      ((h = qt(b.width, b.height, s, 4, m)), Gr(b, h, !1));
    }
    return n === Je.Layer ? h : p;
  }
  function Na(e, n, t, i, r, o, a, s, c, l) {
    if (n)
      if (i === 0) {
        n !== r * o * Math.floor(a / 8) &&
          lt(e, `Invalid length (${n}, ${r * o * Math.floor(a / 8)})`);
        let f = bt(e, n);
        zu(f, t, a, l, s);
      } else if (i === 1) Hr(e, t, r, o, a, l, [s], c);
      else if (i === 2) {
        let f = bt(e, n);
        Va(f, t, r, o, a, l, s, !1, e);
      } else if (i === 3) {
        let f = bt(e, n);
        Va(f, t, r, o, a, l, s, !0, e);
      } else throw new Error(`Invalid Compression type: ${i}`);
  }
  function Tu(e) {
    return yt(e, 1, n => {
      if (!n()) return;
      let t = ve(e),
        i = ve(e),
        r = ve(e),
        o = ve(e),
        a = ve(e),
        s = Math.min(ve(e), 100) / 100,
        c = Ie(e);
      return (
        Ce(e, n()),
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
  var Ay = [0, 1, -1, 2, -2, 3, -3, 4, -4];
  function Ru(e, n) {
    let t = e.offset,
      i = '';
    for (let r of Ay) {
      try {
        ((e.offset = t + r), (i = Hi(e)));
      } catch {}
      if (n(i)) break;
    }
    if (!n(i)) throw new Error(`Invalid signature: '${i}' at 0x${t.toString(16)}`);
    return i;
  }
  function Dy(e) {
    return e === '8BIM' || e === '8B64';
  }
  function Za(e, n, t, i) {
    let r = Ru(e, Dy),
      o = Hi(e),
      a = r === '8B64' || (e.large && je.largeAdditionalInfoKeys.indexOf(o) !== -1);
    if (e.large && r === '8BIM' && je.largeAdditionalInfoKeysObserved.indexOf(o) !== -1) {
      let s = e.offset + 8 <= e.view.byteLength ? e.view.getUint32(e.offset + 4) : 0,
        c = s === 943868237 || s === 943863348;
      a = e.view.getUint32(e.offset) === 0 && !c;
    }
    yt(
      e,
      2,
      s => {
        let c = ny.infoHandlersMap[o];
        (c
          ? Ka(e, () => c.read(e, n, s, t, i))
          : (e.logMissingFeatures &&
              o !== 'GenI' &&
              o !== 'OCIO' &&
              o !== 'CAI ' &&
              e.log(`Unhandled additional info: ${o}`),
            Ce(e, s())),
          s() &&
            (e.logMissingFeatures && e.log(`Unread ${s()} bytes left for additional info: ${o}`),
            Ce(e, s())));
      },
      !1,
      a
    );
  }
  function qt(e, n, t, i, r) {
    let o = e * n * i * Math.max(1, t / 8);
    if (r !== void 0 && o > r) throw new Error('Exceeded memory limit');
    if (t === 1 || t === 8)
      return i === 4
        ? (0, je.createImageData)(e, n)
        : { width: e, height: n, data: new Uint8ClampedArray(e * n * i) };
    if (t === 16) return { width: e, height: n, data: new Uint16Array(e * n * i) };
    if (t === 32) return { width: e, height: n, data: new Float32Array(e * n * i) };
    throw new Error(`Invalid bitDepth (${t})`);
  }
  function Bu(e, n) {
    var t, i, r;
    let o = ve(e),
      a = (t = n.bitsPerChannel) !== null && t !== void 0 ? t : 8,
      { width: s, height: c } = n;
    if (W.supportedColorModes.indexOf(n.colorMode) === -1)
      throw new Error(`Color mode not supported: ${n.colorMode}`);
    if (o !== 0 && o !== 1 && o !== 2 && o !== 3)
      throw new Error(`Compression type not supported: ${o}`);
    let l = qt(s, c, a, 4, e.totalMemoryLimit);
    switch (
      (e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit -= l.data.byteLength),
      (0, je.resetImageData)(l),
      n.colorMode)
    ) {
      case 0: {
        if (a !== 1) throw new Error('Invalid bitsPerChannel for bitmap color mode');
        let f = Math.ceil(s / 8),
          d;
        (o === 0
          ? (d = bt(e, f * c))
          : ((d = new Uint8Array(f * c)), Vr(e, o, { data: d, width: f, height: c }, 8, 1, [0])),
          (0, je.decodeBitmap)(d, l.data, s, c));
        break;
      }
      case 3:
      case 1: {
        let f = n.colorMode === 1 ? 1 : 3,
          d = Ta(e, n, f, 3);
        (Vr(e, o, l, a, 4, d), n.colorMode === 1 && Vi(l));
        break;
      }
      case 2: {
        if (a !== 8) throw new Error('bitsPerChannel not supported');
        if (!n.palette) throw new Error('Missing color palette');
        let f = Ta(e, n, 1, -1),
          d = { width: s, height: c, data: new Uint8Array(s * c) };
        (Vr(e, o, d, 8, 1, f),
          Py(
            d,
            l,
            n.palette,
            (r = (i = n.imageResources) === null || i === void 0 ? void 0 : i.transparencyIndex) !==
              null && r !== void 0
              ? r
              : -1
          ));
        break;
      }
      case 4: {
        if (a !== 8 && a !== 16) throw new Error('bitsPerChannel not supported');
        let f = Ta(e, n, 4, 4),
          d = qt(s, c, a, 5, e.totalMemoryLimit);
        (Gi(d, !0), Vr(e, o, d, a, 5, f), Gr(d, l, !!e.globalAlpha));
        break;
      }
      default:
        throw new Error(`Color mode not supported: ${n.colorMode}`);
    }
    return (e.globalAlpha && n.colorMode !== 4 && Ly(l), l);
  }
  function Ta(e, n, t, i) {
    var r, o, a;
    let s = (r = n.channels) !== null && r !== void 0 ? r : t + (e.globalAlpha ? 1 : 0);
    if (s < t) throw new Error(`Invalid channel count: ${s}`);
    let c =
        (a = (o = n.imageResources) === null || o === void 0 ? void 0 : o.alphaChannelNames) !==
          null && a !== void 0
          ? a
          : [],
      l = c.length,
      f = !!e.layersInGlobalInfo && c[0] === 'Transparency' && l === s - t,
      d = e.globalAlpha || f || s - t > l,
      u = [];
    for (let h = 0; h < s; h++) h < t ? u.push(h) : h === t && d && i >= 0 ? u.push(i) : u.push(-1);
    return u;
  }
  function Vr(e, n, t, i, r, o) {
    if (n === 0) {
      let a = t.width * t.height * Xi(i);
      for (let s of o) s < 0 ? Ce(e, a) : zu(bt(e, a), t, i, r, s);
    } else if (n === 1) Hr(e, t, t.width, t.height, i, r, o, e.large);
    else if (n === 2 || n === 3) Fy(e, t, i, r, o, n === 3);
    else throw new Error(`Compression not supported: ${n}`);
  }
  function Fy(e, n, t, i, r, o) {
    let { width: a, height: s } = n,
      c = Xi(t),
      l = a * s * c;
    $r(n.data, c);
    let f = bt(e, Math.max(0, e.view.byteLength - e.offset));
    gn(e, l);
    try {
      let d = new Uint8Array(l);
      for (let u = 0, h = 0; u < r.length && h < f.length; u++) {
        u && d.fill(0);
        let p = Nu(f.subarray(h), d);
        if (u === 0 && p.overflow) {
          Ey(e, f, n, c, i, r, o);
          return;
        }
        (p.overflow
          ? lt(e, Dn.message)
          : p.complete || lt(e, 'Invalid zip data: unexpected end of data'),
          r[u] >= 0 && Wa(d, n, a, s, c, i, r[u], o),
          (h += p.length));
      }
    } finally {
      ei(e, l);
    }
  }
  function Ey(e, n, t, i, r, o, a) {
    let { width: s, height: c } = t,
      l = s * c * i,
      f = l * o.length;
    gn(e, f);
    try {
      let d = new Uint8Array(f),
        u = Nu(n, d);
      u.overflow
        ? lt(e, Dn.message)
        : u.complete || lt(e, 'Invalid zip data: unexpected end of data');
      for (let h = 0; h < o.length; h++) {
        if (o[h] < 0) continue;
        let p = d.subarray(h * l, (h + 1) * l);
        Wa(p, t, s, c, i, r, o[h], a);
      }
    } finally {
      ei(e, f);
    }
  }
  function Ly({ data: e, width: n, height: t }) {
    let i = n * t * 4;
    if (e instanceof Float32Array)
      for (let r = 0; r < i; r += 4) {
        let o = e[r + 3];
        if (o > 0 && o < 1) {
          let a = 1 / o,
            s = 1 - a;
          for (let c = 0; c < 3; c++) {
            let l = e[r + c] * a + s;
            e[r + c] = l < 0 ? 0 : l;
          }
        }
      }
    else if (e instanceof Uint16Array)
      for (let r = 0; r < i; r += 4) {
        let o = e[r + 3];
        if (o !== 0 && o !== 65535) {
          let a = 65535 / o,
            s = 65535 * (1 - a);
          for (let c = 0; c < 3; c++) {
            let l = Math.round(e[r + c] * a + s);
            e[r + c] = l < 0 ? 0 : l > 65535 ? 65535 : l;
          }
        }
      }
    else
      for (let r = 0; r < i; r += 4) {
        let o = e[r + 3];
        if (o != 0 && o != 255) {
          let s = 1 / (o / 255),
            c = 255 * (1 - s);
          ((e[r + 0] = e[r + 0] * s + c),
            (e[r + 1] = e[r + 1] * s + c),
            (e[r + 2] = e[r + 2] * s + c));
        }
      }
  }
  function Ra(e, n) {
    return ((e = Math.round(e * (n / 255))), e <= 0 ? 0 : e >= n ? n : e);
  }
  function Gr(e, n, t) {
    let i = n.width * n.height * 4,
      r = e.data,
      o = n.data,
      a = r instanceof Uint16Array ? 65535 : 255,
      s = o instanceof Uint16Array ? 65535 : 255,
      c = [0, 0, 0];
    for (let l = 0, f = 0; f < i; l += 5, f += 4) {
      let d = r[l + 4],
        u = 1 - r[l] / a,
        h = 1 - r[l + 1] / a,
        p = 1 - r[l + 2] / a,
        g = 1 - r[l + 3] / a;
      if (t && d > 0 && d < a) {
        let b = a / d;
        ((u = Math.min(1, u * b)),
          (h = Math.min(1, h * b)),
          (p = Math.min(1, p * b)),
          (g = Math.min(1, g * b)));
      }
      ((0, je.cmykToRgbValues)(u, h, p, g, c),
        (o[f] = Ra(c[0], s)),
        (o[f + 1] = Ra(c[1], s)),
        (o[f + 2] = Ra(c[2], s)),
        (o[f + 3] = a === s ? d : Math.round((d * s) / a)));
    }
  }
  function Py(e, n, t, i) {
    let r = e.width * e.height,
      o = e.data,
      a = n.data;
    for (let s = 0, c = 0; s < r; s++, c += 4) {
      let l = o[s],
        f = t[l];
      ((a[c + 0] = f.r), (a[c + 1] = f.g), (a[c + 2] = f.b), (a[c + 3] = l === i ? 0 : 255));
    }
  }
  function Xi(e) {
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
  function $r(e, n) {
    if (e.BYTES_PER_ELEMENT !== n) throw new Error('Invalid array types');
  }
  function zu(e, n, t, i, r) {
    let o = Xi(t);
    if (!n || r < 0 || r >= i) return;
    let a = n.data;
    $r(a, o);
    let s = Math.min(n.width * n.height, Math.floor(e.byteLength / o)) | 0;
    if (o === 1) for (let c = 0, l = r | 0; c < s; c++, l = (l + i) | 0) a[l] = e[c];
    else if (o === 2)
      for (let c = 0, l = 0, f = r | 0; c < s; c++, l += 2, f = (f + i) | 0)
        a[f] = (e[l] << 8) | e[l + 1];
    else {
      let c = new DataView(e.buffer, e.byteOffset, e.byteLength);
      for (let l = 0, f = 0, d = r | 0; l < s; l++, f += 4, d = (d + i) | 0)
        a[d] = c.getFloat32(f, !1);
    }
  }
  function Uy(e, n, t) {
    for (let i = 0; i < t; i++) {
      let r = i * n;
      for (let o = 1, a = r + 1; o < n; o++, a++) e[a] = e[a - 1] + e[a];
    }
  }
  var Dn = new Error('Decompressed data exceeds expected size');
  function ju(e, n, t, i = !1) {
    let r = new Uint8Array(n),
      o = 0,
      a = !1,
      s = new yu.Inflate({ chunkSize: Math.max(1024, Math.min(n, 65536)), raw: i });
    ((s.onData = c => {
      let l = c,
        f = Math.min(l.length, n - o);
      if ((f > 0 && r.set(f === l.length ? l : l.subarray(0, f), o), (o += f), f < l.length))
        throw ((a = !0), Dn);
    }),
      (s.onEnd = c => {
        var l;
        ((s.err = c), (s.msg = ((l = s.strm) === null || l === void 0 ? void 0 : l.msg) || ''));
      }));
    try {
      s.push(e, !0);
    } catch (c) {
      if (c !== Dn) throw c;
    }
    if (a) t && lt(t, Dn.message);
    else {
      if (s.err && s.msg === 'incorrect data check' && !i)
        return (t && lt(t, `Invalid zip data: ${s.msg}`), ju(e.subarray(2), n, t, !0));
      if (s.err) throw new Error(`Invalid zip data: ${s.msg}`);
    }
    return r;
  }
  function Nu(e, n) {
    let t = e[0],
      i = e[1];
    if (e.length < 2 || (t & 15) !== 8 || ((t << 8) | i) % 31 !== 0 || (i & 32) !== 0)
      throw new Error('Invalid zip data: incorrect header check');
    let r = 0,
      o = !1,
      a = !1,
      s = 0,
      c = new yu.Inflate({ chunkSize: Math.max(1024, Math.min(n.length, 65536)), raw: !0 });
    ((c.onData = l => {
      let f = l,
        d = Math.min(f.length, n.length - r);
      if ((d > 0 && n.set(d === f.length ? f : f.subarray(0, d), r), (r += d), d < f.length))
        throw ((o = !0), Dn);
    }),
      (c.onEnd = l => {
        var f, d, u;
        ((c.err = l),
          (c.msg = ((f = c.strm) === null || f === void 0 ? void 0 : f.msg) || ''),
          (a = !0),
          (s =
            (u = (d = c.strm) === null || d === void 0 ? void 0 : d.next_in) !== null &&
            u !== void 0
              ? u
              : 0));
      }));
    try {
      c.push(e.subarray(2), !0);
    } catch (l) {
      if (l !== Dn) throw l;
    }
    if (o) return { length: e.length, complete: !1, overflow: o };
    if (c.err) throw new Error(`Invalid zip data: ${c.msg}`);
    return a
      ? { length: Math.min(e.length, 2 + s + 4), complete: !0, overflow: o }
      : { length: e.length, complete: !1, overflow: o };
  }
  function Va(e, n, t, i, r, o, a, s, c) {
    let l = Xi(r);
    if (!n || a < 0 || a >= o) return;
    $r(n.data, l);
    let f = t * i * l;
    c && gn(c, f);
    try {
      Wa(ju(e, f, c), n, t, i, l, o, a, s);
    } finally {
      c && ei(c, f);
    }
  }
  function Wa(e, n, t, i, r, o, a, s) {
    let c = n.data;
    if (r === 1)
      for (let l = 0, f = 0; l < i; l++) {
        let d = 0;
        for (let u = 0, h = a + l * t * o; u < t; u++, f++, h += o) {
          let p = e[f];
          (s && (p = d = (d + p) & 255), (c[h] = p));
        }
      }
    else if (r === 2)
      for (let l = 0, f = 0; l < i; l++) {
        let d = 0;
        for (let u = 0, h = a + l * t * o; u < t; u++, f += 2, h += o) {
          let p = (e[f] << 8) | e[f + 1];
          (s && (p = d = (d + p) & 65535), (c[h] = p));
        }
      }
    else {
      let l = new Uint32Array(c.buffer, c.byteOffset, c.length);
      if (s) {
        Uy(e, t * 4, i);
        for (let f = 0, d = a; f < i; f++) {
          let u = t * 4 * f;
          for (let h = 0; h < t; h++, u++, d += o) {
            let p = u + t,
              g = p + t,
              b = g + t;
            l[d] = ((e[u] << 24) | (e[p] << 16) | (e[g] << 8) | e[b]) >>> 0;
          }
        }
      } else {
        let f = new DataView(e.buffer, e.byteOffset, e.byteLength);
        for (let d = 0, u = 0, h = a, p = t * i; d < p; d++, u += 4, h += o)
          l[h] = f.getUint32(u, !1);
      }
    }
  }
  function Ty(e, n, t, i, r) {
    let o = 0;
    for (; n < t && o < r;) {
      let a = e[n++];
      if (a > 128) {
        if (n >= t) break;
        let s = e[n++],
          c = 257 - a;
        (c > r - o && (c = r - o), i.fill(s, o, o + c), (o += c));
      } else if (a < 128) {
        let s = a + 1;
        for (s > r - o && (s = r - o), s > t - n && (s = t - n); s > 0; s--) i[o++] = e[n++];
      }
    }
    return o;
  }
  function Ry(e, n, t, i, r, o, a, s, c) {
    let l = e.length | 0;
    for (let f = 0; f < o; f++, t++) {
      let d = (i < l ? i : l) | 0;
      i += n[t];
      let u = (i < l ? i : l) | 0,
        h = (s + f * r * c) | 0,
        p = 0;
      for (; d < u && p < r;) {
        let g = e[d++] | 0;
        if (g > 128) {
          if (d >= u) break;
          let b = e[d++] | 0,
            m = (257 - g) | 0;
          (m > r - p && (m = (r - p) | 0), (p = (p + m) | 0));
          for (let _ = (h + m * c) | 0; h < _; h = (h + c) | 0) a[h] = b;
        } else if (g < 128) {
          let b = (g + 1) | 0;
          (b > r - p && (b = (r - p) | 0), b > u - d && (b = (u - d) | 0), (p = (p + b) | 0));
          for (let m = (d + b) | 0; d < m; d = (d + 1) | 0, h = (h + c) | 0) a[h] = e[d];
        }
      }
    }
  }
  function By(e, n, t, i, r, o) {
    if (t === 2) for (let a = 0, s = 0; a < n; a++, s += 2, r += o) i[r] = (e[s] << 8) | e[s + 1];
    else {
      let a = new DataView(e.buffer, e.byteOffset, e.byteLength);
      for (let s = 0, c = 0; s < n; s++, c += 4, r += o) i[r] = a.getFloat32(c, !1);
    }
  }
  function zy(e, n, t, i, r, o, a, s, c, l, f) {
    let d = e.length,
      u = r * l;
    for (let h = 0; h < o; h++, t++) {
      let p = i < d ? i : d;
      i += n[t];
      let g = i < d ? i : d;
      if (p >= g) continue;
      let b = Ty(e, p, g, f, u);
      By(f, Math.floor(b / l), l, a, s + h * r * c, c);
    }
  }
  function Hr(e, n, t, i, r, o, a, s) {
    let c = n && n.data,
      l = a.length * i,
      d = l * (s ? 4 : 2),
      u = e.view.byteLength,
      h = Xi(r),
      p;
    gn(e, d);
    try {
      if (e.offset + d > u) throw new Error('RLE row lengths exceed buffer length');
      p = s ? new Uint32Array(l) : new Uint16Array(l);
      let _ = 0;
      if (s) for (let v = 0; v < l; v++) _ += p[v] = ke(e);
      else for (let v = 0; v < l; v++) _ += p[v] = ve(e);
      (_ > u - e.offset && lt(e, 'RLE data exceeds buffer length'), c && $r(c, h));
    } catch (_) {
      throw (ei(e, d), _);
    }
    let g = new Uint8Array(e.view.buffer, e.view.byteOffset, u),
      b = c && h > 1 ? new Uint8Array(t * h) : void 0,
      m = e.offset;
    for (let _ = 0, v = 0; _ < a.length; _++, v += i) {
      let y = a[_] | 0,
        M = m;
      for (let O = 0; O < i; O++) m += p[v + O];
      c &&
        y >= 0 &&
        y < o &&
        (h === 1 ? Ry(g, p, v, M, t, i, c, y, o) : zy(g, p, v, M, t, i, c, y, o, h, b));
    }
    ((e.offset = m), ei(e, d));
  }
  function yt(e, n, t, i = !0, r = !1) {
    let o = ke(e);
    if (r) {
      if (o !== 0) throw new Error('Sizes larger than 4GB are not supported');
      o = ke(e);
    }
    if (o <= 0 && i) return;
    let a = e.offset + o;
    if (a > e.view.byteLength) throw new Error('Section exceeds file size');
    let s = e.sectionEnd;
    e.sectionEnd = a;
    let c;
    try {
      c = t(() => a - e.offset);
    } finally {
      e.sectionEnd = s;
    }
    for (
      e.offset !== a &&
      (e.offset > a ? lt(e, 'Exceeded section limits') : lt(e, 'Unread section data'));
      o % n;
    )
      (o++, a++);
    return ((e.offset = a), c);
  }
  function Ka(e, n) {
    let t = e.view,
      i = e.sectionEnd;
    if (i === void 0 || i >= t.byteLength) return n();
    e.view = new DataView(t.buffer, t.byteOffset, i);
    try {
      return n();
    } finally {
      e.view = t;
    }
  }
  function jy(e) {
    switch (ve(e)) {
      case 0: {
        let t = ve(e) / 257,
          i = ve(e) / 257,
          r = ve(e) / 257;
        return (Ce(e, 2), { r: t, g: i, b: r });
      }
      case 1: {
        let t = ve(e) / 65535,
          i = ve(e) / 65535,
          r = ve(e) / 65535;
        return (Ce(e, 2), { h: t, s: i, b: r });
      }
      case 2: {
        let t = (65535 - ve(e)) / 257,
          i = (65535 - ve(e)) / 257,
          r = (65535 - ve(e)) / 257,
          o = (65535 - ve(e)) / 257;
        return { c: t, m: i, y: r, k: o };
      }
      case 7: {
        let t = pn(e) / 1e4,
          i = pn(e),
          r = pn(e),
          o = (0, je.normalizeLabAB)(i, 100),
          a = (0, je.normalizeLabAB)(r, 100);
        return (Ce(e, 2), { l: t, a: o, b: a });
      }
      case 8: {
        let t = (ve(e) * 255) / 1e4;
        return (Ce(e, 6), { k: t });
      }
      default:
        throw new Error('Invalid color space');
    }
  }
  var gu = 3e4;
  function Ny(e) {
    let n = e.view.getUint32(e.offset);
    for (; n % 4;) n++;
    let t = e.offset + 4 + n;
    try {
      return Vu(e);
    } catch (i) {
      if (e.throwForMissingFeatures) throw i;
      (e.logMissingFeatures && e.log(`Skipped pattern: ${i.message}`), (e.offset = t));
      return;
    }
  }
  function Vu(e) {
    let n = ke(e);
    for (; n % 4;) n++;
    let t = e.offset + n,
      i = ke(e);
    if (i !== 1) throw new Error(`Invalid pattern version: ${i}`);
    let r = ke(e),
      o = pn(e),
      a = pn(e);
    if (r !== 3 && r !== 1 && r !== 2 && r !== 4)
      throw new Error(`Unsupported pattern color mode: ${r}`);
    let s = _u(e),
      c = $a(e, 1),
      l = [];
    if (r === 2) {
      for (let L = 0; L < 256; L++) l.push({ r: Ie(e), g: Ie(e), b: Ie(e) });
      e.view.getUint32(e.offset) !== 3 && Ce(e, 4);
    }
    let f = ke(e);
    if (f !== 3) throw new Error(`Invalid pattern VMAL version: ${f}`);
    ke(e);
    let d = ke(e),
      u = ke(e),
      h = ke(e),
      p = ke(e),
      g = ke(e),
      b = p - u,
      m = h - d;
    if (b < 0 || m < 0) throw new Error('Invalid pattern bounds');
    if (b > gu || m > gu) throw new Error(`Pattern too large (${b}x${m})`);
    if (g > 64) throw new Error(`Invalid pattern channel count: ${g}`);
    if (b * m > (Math.min(t, e.view.byteLength) - e.offset) * 64)
      throw new Error('Pattern data out of bounds');
    let _ = r === 3 ? 3 : r === 4 ? 4 : 1,
      v = r === 4,
      y = v ? 4 : 3,
      M = [],
      O = 0;
    for (let L = 0, R = 0; L < g + 2 && e.offset + 4 <= t; L++) {
      if (!ke(e)) continue;
      let V = ke(e);
      if (!V) continue;
      if (V < 23) throw new Error('Invalid pattern channel length');
      let G = ke(e),
        J = ke(e),
        Q = ke(e),
        ce = ke(e),
        B = ke(e),
        U = ve(e),
        T = Ie(e),
        Z = bt(e, V - 23),
        N = U === 8 || U === 16 || U === 32 ? U : G;
      if (N !== 8 && N !== 16 && N !== 32) throw new Error(`Unsupported pattern pixel depth: ${N}`);
      if (J < d || Q < u || ce > h || B > p || ce < J || B < Q)
        throw new Error('Pattern channel bounds outside of pattern bounds');
      let K = R < _ ? R : R === _ ? y : -1;
      if ((R++, K === -1)) continue;
      let ee = B - Q,
        q = ce - J,
        re = ee * (N / 8),
        fe = re * q;
      if (T === 0) {
        if (Z.byteLength < fe) throw new Error('Pattern channel data out of bounds');
      } else if (T === 1) {
        if (fe > Z.byteLength * 64) throw new Error('Pattern channel data out of bounds');
        O = Math.max(O, fe);
      } else throw new Error('Invalid pattern compression mode');
      M.push({
        target: K,
        depth: N,
        compressionMode: T,
        cdata: Z,
        ctop: J,
        cleft: Q,
        w: ee,
        h: q,
        rowBytes: re,
        channelSize: fe,
      });
    }
    let S = b * m * 4,
      I = v ? b * m * 5 : 0;
    (gn(e, S + I + O), ei(e, S + I + O));
    let C = new Uint8Array(S);
    for (let L = 3; L < C.byteLength; L += 4) C[L] = 255;
    let F = v ? new Uint8Array(I).fill(255) : void 0;
    for (let {
      target: L,
      depth: R,
      compressionMode: z,
      cdata: V,
      ctop: G,
      cleft: J,
      w: Q,
      h: ce,
      rowBytes: B,
      channelSize: U,
    } of M) {
      let T = V;
      if (z === 1) {
        T = new Uint8Array(U);
        let K = $i(V.buffer, V.byteOffset, V.byteLength);
        Hr(K, { data: T, width: B, height: ce }, B, ce, 8, 1, [0], !1);
      }
      R !== 8 && (T = Vy(T, Q * ce, R));
      let Z = J - u,
        N = G - d;
      if (F) mu(T, F, Q, ce, (Z + N * b) * 5 + L, b * 5, 5);
      else if (L === 3 || r === 3) mu(T, C, Q, ce, (Z + N * b) * 4 + L, b * 4, 4);
      else if (r === 2) {
        let K = new Uint8Array(768);
        for (let ee = 0; ee < 256; ee++)
          ((K[ee * 3 + 0] = l[ee].r), (K[ee * 3 + 1] = l[ee].g), (K[ee * 3 + 2] = l[ee].b));
        for (let ee = 0; ee < ce; ee++)
          for (let q = 0, re = ee * Q, fe = (Z + (ee + N) * b) * 4; q < Q; q++, re++, fe += 4) {
            let xe = T[re] * 3;
            ((C[fe + 0] = K[xe + 0]), (C[fe + 1] = K[xe + 1]), (C[fe + 2] = K[xe + 2]));
          }
      } else
        for (let K = 0; K < ce; K++)
          for (let ee = 0, q = K * Q, re = (Z + (K + N) * b) * 4; ee < Q; ee++, q++, re += 4) {
            let fe = T[q];
            ((C[re + 0] = fe), (C[re + 1] = fe), (C[re + 2] = fe));
          }
    }
    return (
      F && Gr({ width: b, height: m, data: F }, { width: b, height: m, data: C }, !1),
      gn(e, S),
      (e.offset = t),
      { id: c, name: s, x: o, y: a, bounds: { x: u, y: d, w: b, h: m }, data: C }
    );
  }
  function Vy(e, n, t) {
    let i = new Uint8Array(n);
    if (t === 16)
      for (let r = 0; r < n; r++) i[r] = Math.round(((e[r * 2] << 8) | e[r * 2 + 1]) / 257);
    else {
      let r = new DataView(e.buffer, e.byteOffset, e.byteLength);
      for (let o = 0; o < n; o++) {
        let a = r.getFloat32(o * 4, !1);
        i[o] = a > 0 ? (a < 1 ? Math.round(a * 255) : 255) : 0;
      }
    }
    return i;
  }
  function mu(e, n, t, i, r, o, a) {
    for (let s = 0, c = 0; s < i; s++)
      for (let l = 0, f = r + s * o; l < t; l++, c++, f += a) n[f] = e[c];
  }
  W.NODE_COST = 64;
  function gn(e, n) {
    if (!(n >= 0)) throw new Error('Invalid size');
    if (e.totalMemoryLimit !== void 0) {
      if (e.totalMemoryLimit < n) throw new Error('Exceeded memory limit');
      e.totalMemoryLimit -= n;
    }
  }
  function ei(e, n) {
    e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit += n);
  }
});
var Hu = ge(Xr => {
  'use strict';
  Object.defineProperty(Xr, '__esModule', { value: !0 });
  Xr.readEffects = Gy;
  Xr.writeEffects = $y;
  var $u = At(),
    ie = pt(),
    H = Yn(),
    qa = [void 0, 'outer bevel', 'inner bevel', 'emboss', 'pillow emboss', 'stroke emboss'];
  function ni(e) {
    return (
      (0, ie.checkSignature)(e, '8BIM'),
      $u.toBlendMode[(0, ie.readSignature)(e)] || 'normal'
    );
  }
  function ri(e, n) {
    ((0, H.writeSignature)(e, '8BIM'), (0, H.writeSignature)(e, $u.fromBlendMode[n] || 'norm'));
  }
  function ii(e) {
    return (0, ie.readUint8)(e) / 255;
  }
  function oi(e, n) {
    (0, H.writeUint8)(e, Math.round(n * 255) | 0);
  }
  function Gy(e) {
    let n = (0, ie.readUint16)(e);
    if (n !== 0) throw new Error(`Invalid effects layer version: ${n}`);
    let t = (0, ie.readUint16)(e),
      i = {};
    for (let r = 0; r < t; r++) {
      (0, ie.checkSignature)(e, '8BIM');
      let o = (0, ie.readSignature)(e);
      switch (o) {
        case 'cmnS': {
          let a = (0, ie.readUint32)(e),
            s = (0, ie.readUint32)(e);
          if (((0, ie.readUint8)(e), (0, ie.skipBytes)(e, 2), a !== 7 || s !== 0))
            throw new Error('Invalid effects common state');
          break;
        }
        case 'dsdw':
        case 'isdw': {
          let a = (0, ie.readUint32)(e),
            s = (0, ie.readUint32)(e);
          if (a !== 41 && a !== 51) throw new Error(`Invalid shadow size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid shadow version: ${s}`);
          let c = (0, ie.readFixedPoint32)(e);
          (0, ie.readFixedPoint32)(e);
          let l = (0, ie.readFixedPoint32)(e),
            f = (0, ie.readFixedPoint32)(e),
            d = (0, ie.readColor)(e),
            u = ni(e),
            h = !!(0, ie.readUint8)(e),
            p = !!(0, ie.readUint8)(e),
            g = ii(e);
          a >= 51 && (0, ie.readColor)(e);
          let b = {
            size: { units: 'Pixels', value: c },
            distance: { units: 'Pixels', value: f },
            angle: l,
            color: d,
            blendMode: u,
            enabled: h,
            useGlobalLight: p,
            opacity: g,
          };
          o === 'dsdw' ? (i.dropShadow = [b]) : (i.innerShadow = [b]);
          break;
        }
        case 'oglw': {
          let a = (0, ie.readUint32)(e),
            s = (0, ie.readUint32)(e);
          if (a !== 32 && a !== 42) throw new Error(`Invalid outer glow size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid outer glow version: ${s}`);
          let c = (0, ie.readFixedPoint32)(e);
          (0, ie.readFixedPoint32)(e);
          let l = (0, ie.readColor)(e),
            f = ni(e),
            d = !!(0, ie.readUint8)(e),
            u = ii(e);
          (a >= 42 && (0, ie.readColor)(e),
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
          let a = (0, ie.readUint32)(e),
            s = (0, ie.readUint32)(e);
          if (a !== 32 && a !== 43) throw new Error(`Invalid inner glow size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid inner glow version: ${s}`);
          let c = (0, ie.readFixedPoint32)(e);
          (0, ie.readFixedPoint32)(e);
          let l = (0, ie.readColor)(e),
            f = ni(e),
            d = !!(0, ie.readUint8)(e),
            u = ii(e);
          (a >= 43 && ((0, ie.readUint8)(e), (0, ie.readColor)(e)),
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
          let a = (0, ie.readUint32)(e),
            s = (0, ie.readUint32)(e);
          if (a !== 58 && a !== 78) throw new Error(`Invalid bevel size: ${a}`);
          if (s !== 0 && s !== 2) throw new Error(`Invalid bevel version: ${s}`);
          let c = (0, ie.readFixedPoint32)(e),
            l = (0, ie.readFixedPoint32)(e),
            f = (0, ie.readFixedPoint32)(e),
            d = ni(e),
            u = ni(e),
            h = (0, ie.readColor)(e),
            p = (0, ie.readColor)(e),
            g = qa[(0, ie.readUint8)(e)] || 'inner bevel',
            b = ii(e),
            m = ii(e),
            _ = !!(0, ie.readUint8)(e),
            v = !!(0, ie.readUint8)(e),
            y = (0, ie.readUint8)(e) ? 'down' : 'up';
          (a >= 78 && ((0, ie.readColor)(e), (0, ie.readColor)(e)),
            (i.bevel = {
              size: { units: 'Pixels', value: f },
              angle: c,
              strength: l,
              highlightBlendMode: d,
              shadowBlendMode: u,
              highlightColor: h,
              shadowColor: p,
              style: g,
              highlightOpacity: b,
              shadowOpacity: m,
              enabled: _,
              useGlobalLight: v,
              direction: y,
            }));
          break;
        }
        case 'sofi': {
          let a = (0, ie.readUint32)(e),
            s = (0, ie.readUint32)(e);
          if (a !== 34) throw new Error(`Invalid effects solid fill info size: ${a}`);
          if (s !== 2) throw new Error(`Invalid effects solid fill info version: ${s}`);
          let c = ni(e),
            l = (0, ie.readColor)(e),
            f = ii(e),
            d = !!(0, ie.readUint8)(e);
          ((0, ie.readColor)(e),
            (i.solidFill = [{ blendMode: c, color: l, opacity: f, enabled: d }]));
          break;
        }
        default:
          throw new Error(`Invalid effect type: '${o}'`);
      }
    }
    return i;
  }
  function Gu(e, n) {
    var t;
    ((0, H.writeUint32)(e, 51),
      (0, H.writeUint32)(e, 2),
      (0, H.writeFixedPoint32)(e, (n.size && n.size.value) || 0),
      (0, H.writeFixedPoint32)(e, 0),
      (0, H.writeFixedPoint32)(e, n.angle || 0),
      (0, H.writeFixedPoint32)(e, (n.distance && n.distance.value) || 0),
      (0, H.writeColor)(e, n.color),
      ri(e, n.blendMode),
      (0, H.writeUint8)(e, n.enabled ? 1 : 0),
      (0, H.writeUint8)(e, n.useGlobalLight ? 1 : 0),
      oi(e, (t = n.opacity) !== null && t !== void 0 ? t : 1),
      (0, H.writeColor)(e, n.color));
  }
  function $y(e, n) {
    var t, i, r, o, a, s, c, l, f, d, u;
    let h = (t = n.dropShadow) === null || t === void 0 ? void 0 : t[0],
      p = (i = n.innerShadow) === null || i === void 0 ? void 0 : i[0],
      g = n.outerGlow,
      b = n.innerGlow,
      m = n.bevel,
      _ = (r = n.solidFill) === null || r === void 0 ? void 0 : r[0],
      v = 1;
    if (
      (h && v++,
      p && v++,
      g && v++,
      b && v++,
      m && v++,
      _ && v++,
      (0, H.writeUint16)(e, 0),
      (0, H.writeUint16)(e, v),
      (0, H.writeSignature)(e, '8BIM'),
      (0, H.writeSignature)(e, 'cmnS'),
      (0, H.writeUint32)(e, 7),
      (0, H.writeUint32)(e, 0),
      (0, H.writeUint8)(e, 1),
      (0, H.writeZeros)(e, 2),
      h && ((0, H.writeSignature)(e, '8BIM'), (0, H.writeSignature)(e, 'dsdw'), Gu(e, h)),
      p && ((0, H.writeSignature)(e, '8BIM'), (0, H.writeSignature)(e, 'isdw'), Gu(e, p)),
      g &&
        ((0, H.writeSignature)(e, '8BIM'),
        (0, H.writeSignature)(e, 'oglw'),
        (0, H.writeUint32)(e, 42),
        (0, H.writeUint32)(e, 2),
        (0, H.writeFixedPoint32)(
          e,
          ((o = g.size) === null || o === void 0 ? void 0 : o.value) || 0
        ),
        (0, H.writeFixedPoint32)(e, 0),
        (0, H.writeColor)(e, g.color),
        ri(e, g.blendMode),
        (0, H.writeUint8)(e, g.enabled ? 1 : 0),
        oi(e, (a = g.opacity) !== null && a !== void 0 ? a : 1),
        (0, H.writeColor)(e, g.color)),
      b &&
        ((0, H.writeSignature)(e, '8BIM'),
        (0, H.writeSignature)(e, 'iglw'),
        (0, H.writeUint32)(e, 43),
        (0, H.writeUint32)(e, 2),
        (0, H.writeFixedPoint32)(
          e,
          ((s = b.size) === null || s === void 0 ? void 0 : s.value) || 0
        ),
        (0, H.writeFixedPoint32)(e, 0),
        (0, H.writeColor)(e, b.color),
        ri(e, b.blendMode),
        (0, H.writeUint8)(e, b.enabled ? 1 : 0),
        oi(e, (c = b.opacity) !== null && c !== void 0 ? c : 1),
        (0, H.writeUint8)(e, 0),
        (0, H.writeColor)(e, b.color)),
      m)
    ) {
      ((0, H.writeSignature)(e, '8BIM'),
        (0, H.writeSignature)(e, 'bevl'),
        (0, H.writeUint32)(e, 78),
        (0, H.writeUint32)(e, 2),
        (0, H.writeFixedPoint32)(e, m.angle || 0),
        (0, H.writeFixedPoint32)(e, m.strength || 0),
        (0, H.writeFixedPoint32)(
          e,
          ((l = m.size) === null || l === void 0 ? void 0 : l.value) || 0
        ),
        ri(e, m.highlightBlendMode),
        ri(e, m.shadowBlendMode),
        (0, H.writeColor)(e, m.highlightColor),
        (0, H.writeColor)(e, m.shadowColor));
      let y = qa.indexOf(m.style);
      ((0, H.writeUint8)(e, y <= 0 ? qa.indexOf('inner bevel') : y),
        oi(e, (f = m.highlightOpacity) !== null && f !== void 0 ? f : 1),
        oi(e, (d = m.shadowOpacity) !== null && d !== void 0 ? d : 1),
        (0, H.writeUint8)(e, m.enabled ? 1 : 0),
        (0, H.writeUint8)(e, m.useGlobalLight ? 1 : 0),
        (0, H.writeUint8)(e, m.direction === 'down' ? 1 : 0),
        (0, H.writeColor)(e, m.highlightColor),
        (0, H.writeColor)(e, m.shadowColor));
    }
    _ &&
      ((0, H.writeSignature)(e, '8BIM'),
      (0, H.writeSignature)(e, 'sofi'),
      (0, H.writeUint32)(e, 34),
      (0, H.writeUint32)(e, 2),
      ri(e, _.blendMode),
      (0, H.writeColor)(e, _.color),
      oi(e, (u = _.opacity) !== null && u !== void 0 ? u : 1),
      (0, H.writeUint8)(e, _.enabled ? 1 : 0),
      (0, H.writeColor)(e, _.color));
  }
});
var nd = ge(Wi => {
  'use strict';
  Object.defineProperty(Wi, '__esModule', { value: !0 });
  Wi.decodeEngineData = Yy;
  Wi.decodeLegacyTextData = Jy;
  Wi.encodeEngineData = Qy;
  var Yt = At(),
    Yu = { name: 'MyriadPro-Regular', script: 0, type: 0, synthetic: 0 },
    Zr = {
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
    Hy = {
      font: Yu,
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
    Fn = {
      isOn: !1,
      show: !1,
      size: 18,
      leading: 22,
      color: { r: 0, g: 0, b: 255 },
      leadingFillColor: { r: 0, g: 0, b: 255 },
      alignLineHeightToGridFlags: !1,
    },
    ts = [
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
    Kr = [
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
    ns = [
      'left',
      'right',
      'center',
      'justify-left',
      'justify-right',
      'justify-center',
      'justify-all',
    ];
  function Ju(e) {
    return e.substring(0, 1).toUpperCase() + e.substring(1);
  }
  function Qu(e) {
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
  function Xy(e, n, t) {
    ((e = (0, Yt.clamp)(e || 0, 0, 1)),
      (n = (0, Yt.clamp)(n || 0, 0, 1)),
      (t = (0, Yt.clamp)(t || 0, 0, 1)));
    let i = (e * 6) % 6,
      r = Math.floor(i),
      o = i - r,
      a = t * (1 - n),
      s = t * (1 - n * o),
      c = t * (1 - n * (1 - o));
    switch (r) {
      case 0:
        return [t, c, a];
      case 1:
        return [s, t, a];
      case 2:
        return [a, t, c];
      case 3:
        return [a, s, t];
      case 4:
        return [c, a, t];
      default:
        return [t, a, s];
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
            (0, Yt.clamp)(e.fr || 0, 0, 1),
            (0, Yt.clamp)(e.fg || 0, 0, 1),
            (0, Yt.clamp)(e.fb || 0, 0, 1),
          ],
        };
      if ('h' in e) {
        let [n, t, i] = Xy(e.h, e.s, e.b);
        return { Type: 1, Values: [1, n, t, i] };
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
  function Xu(e, n) {
    if (!e || !n || e.length !== n.length) return !1;
    for (let t = 0; t < e.length; t++) if (e[t] !== n[t]) return !1;
    return !0;
  }
  function Zu(e, n) {
    if (!e || !n) return !1;
    for (let t of Object.keys(e)) if (e[t] !== n[t]) return !1;
    for (let t of Object.keys(n)) if (e[t] !== n[t]) return !1;
    return !0;
  }
  function Zy(e, n) {
    for (let t = 0; t < e.length; t++)
      if (e[t].name === n.name && (e[t].synthetic || 0) === (n.synthetic || 0)) return t;
    return (e.push(n), e.length - 1);
  }
  function ed(e, n, t) {
    var i;
    let r = {};
    for (let o of n) {
      let a = Ju(o);
      if (e[a] !== void 0)
        if (o === 'justification') r[o] = (i = ns[e[a] | 0]) !== null && i !== void 0 ? i : 'left';
        else if (o === 'font') {
          let s = t[e[a] | 0];
          s && (r[o] = s);
        } else o === 'fillColor' || o === 'strokeColor' ? (r[o] = Qu(e[a])) : (r[o] = e[a]);
    }
    return r;
  }
  function td(e, n, t) {
    var i;
    let r = {};
    for (let o of n) {
      let a = Ju(o);
      e[o] !== void 0 &&
        (o === 'justification'
          ? (r[a] = Math.max(0, ns.indexOf((i = e[o]) !== null && i !== void 0 ? i : 'left')))
          : o === 'font'
            ? (r[a] = Zy(t, e[o]))
            : o === 'fillColor' || o === 'strokeColor'
              ? (r[a] = Qa(e[o]))
              : (r[a] = e[o]));
    }
    return r;
  }
  function Wy(e, n) {
    return ed(e, ts, n);
  }
  function Ky(e, n) {
    return ed(e, Kr, n);
  }
  function Wr(e, n) {
    return td(e, ts, n);
  }
  function Ya(e, n) {
    return td(e, Kr, n);
  }
  function es(e, n, t) {
    if (n.length) {
      for (let i of t) {
        let r = n[0].style[i];
        if (r !== void 0) {
          let a = !1;
          (Array.isArray(r)
            ? (a = n.every(s => Xu(s.style[i], r)))
            : typeof r == 'object'
              ? (a = n.every(s => Zu(s.style[i], r)))
              : (a = n.every(s => s.style[i] === r)),
            a && (e[i] = r));
        }
        if (e[i] !== void 0)
          for (let a of n) {
            let s = !1;
            (Array.isArray(r)
              ? (s = Xu(a.style[i], r))
              : typeof r == 'object'
                ? (s = Zu(a.style[i], r))
                : (s = a.style[i] === r),
              s && delete a.style[i]);
          }
      }
      n.every(i => Object.keys(i.style).length === 0) && (n.length = 0);
    }
  }
  function Wu(e) {
    return !!e && 'r' in e && e.r === 0 && e.g === 0 && e.b === 255;
  }
  function Ku(e, n) {
    try {
      return e ? Qu(e) : n;
    } catch {
      return n;
    }
  }
  function qy(e) {
    var n, t;
    if (!e || typeof e != 'object') return;
    let i = {
      isOn: !!e.GridIsOn,
      show: !!e.ShowGrid,
      size: (n = e.GridSize) !== null && n !== void 0 ? n : Fn.size,
      leading: (t = e.GridLeading) !== null && t !== void 0 ? t : Fn.leading,
      color: Ku(e.GridColor, Fn.color),
      leadingFillColor: Ku(e.GridLeadingFillColor, Fn.leadingFillColor),
      alignLineHeightToGridFlags: !!e.AlignLineHeightToGridFlags,
    };
    return !i.isOn &&
      !i.show &&
      i.size === Fn.size &&
      i.leading === Fn.leading &&
      !i.alignLineHeightToGridFlags &&
      Wu(i.color) &&
      Wu(i.leadingFillColor)
      ? void 0
      : i;
  }
  function Yy(e) {
    var n, t, i, r, o, a, s, c, l;
    let f = e.EngineDict,
      d = e.ResourceDict,
      u = d.FontSet.map(S => ({
        name: S.Name,
        script: S.Script,
        type: S.FontType,
        synthetic: S.Synthetic,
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
        antiAlias: (n = (0, Yt.arrayItem)(Ja, f.AntiAlias)) !== null && n !== void 0 ? n : 'smooth',
        useFractionalGlyphWidths: !!f.UseFractionalGlyphWidths,
        superscriptSize: d.SuperscriptSize,
        superscriptPosition: d.SuperscriptPosition,
        subscriptSize: d.SubscriptSize,
        subscriptPosition: d.SubscriptPosition,
        smallCapSize: d.SmallCapSize,
      },
      b =
        (a =
          (o =
            (r =
              (i = (t = f.Rendered) === null || t === void 0 ? void 0 : t.Shapes) === null ||
              i === void 0
                ? void 0
                : i.Children) === null || r === void 0
              ? void 0
              : r[0]) === null || o === void 0
            ? void 0
            : o.Cookie) === null || a === void 0
          ? void 0
          : a.Photoshop;
    b &&
      ((g.shapeType = b.ShapeType === 1 ? 'box' : 'point'),
      b.PointBase && (g.pointBase = b.PointBase),
      b.BoxBounds && (g.boxBounds = b.BoxBounds));
    let m = qy(f.GridInfo);
    m && (g.gridInfo = m);
    let _ = f.ParagraphRun;
    ((g.paragraphStyle = {}), (g.paragraphStyleRuns = []));
    for (let S = 0; S < _.RunArray.length; S++) {
      let I = _.RunArray[S],
        C = _.RunLengthArray[S],
        F = Wy(I.ParagraphSheet.Properties, u);
      g.paragraphStyleRuns.push({ length: C, style: F });
    }
    for (let S = p; g.paragraphStyleRuns.length && S > 0; S--)
      --g.paragraphStyleRuns[g.paragraphStyleRuns.length - 1].length === 0 &&
        g.paragraphStyleRuns.length === 1 &&
        g.paragraphStyleRuns.pop();
    (es(g.paragraphStyle, g.paragraphStyleRuns, ts),
      g.paragraphStyleRuns.length || delete g.paragraphStyleRuns);
    let v = f.StyleRun,
      y = Array.isArray(d.StyleSheetSet) ? d.StyleSheetSet : [],
      M =
        (c = (0, Yt.arrayItem)(y, (s = d.TheNormalStyleSheet) !== null && s !== void 0 ? s : 0)) ===
          null || c === void 0
          ? void 0
          : c.StyleSheetData,
      O = (l = (0, Yt.arrayItem)(u, M?.Font)) !== null && l !== void 0 ? l : u[0];
    ((g.style = {}), (g.styleRuns = []));
    for (let S = 0; S < v.RunArray.length; S++) {
      let I = v.RunLengthArray[S],
        C = Ky(v.RunArray[S].StyleSheet.StyleSheetData, u);
      (!C.font && O && (C.font = O), g.styleRuns.push({ length: I, style: C }));
    }
    for (let S = p; g.styleRuns.length && S > 0; S--)
      --g.styleRuns[g.styleRuns.length - 1].length === 0 && g.styleRuns.pop();
    return (es(g.style, g.styleRuns, Kr), g.styleRuns.length || delete g.styleRuns, g);
  }
  var Zi = e => e / 65536;
  function Jy(e) {
    var n, t, i, r;
    let o = [],
      a = '';
    for (let l of e.lines)
      for (let { code: f, style: d } of l.chars) {
        a += String.fromCharCode(f);
        let u = o[o.length - 1];
        u && u.mark === d ? u.length++ : o.push({ length: 1, mark: d });
      }
    a.endsWith('\r') && ((a = a.slice(0, -1)), --o[o.length - 1].length === 0 && o.pop());
    let s = o.map(({ length: l, mark: f }) => {
        var d, u;
        let h = (d = e.styles.find(b => b.mark === f)) !== null && d !== void 0 ? d : e.styles[0],
          p =
            h &&
            ((u = e.faces.find(b => b.mark === h.faceMark)) !== null && u !== void 0
              ? u
              : e.faces[0]),
          g = {};
        return (
          p && (g.font = { name: p.name, script: p.script }),
          h &&
            ((g.fontSize = Zi(h.size)),
            (g.autoLeading = h.leading === 0),
            h.leading && (g.leading = Zi(h.leading)),
            (g.tracking = Math.round(Zi(h.tracking) * 1e3)),
            (g.autoKerning = h.autoKerning),
            (g.kerning = Math.round(Zi(h.kerning) * 1e3)),
            (g.baselineShift = Zi(h.baselineShift))),
          (g.fillColor = e.color),
          { length: l, style: g }
        );
      }),
      c = {
        text: a.replace(
          /\r/g,
          `
`
        ),
        transform: e.transform,
        antiAlias: e.antiAlias ? 'smooth' : 'none',
        orientation:
          ((n = e.lines[0]) === null || n === void 0 ? void 0 : n.orientation) === 1
            ? 'vertical'
            : 'horizontal',
        paragraphStyle: {
          justification:
            (r =
              ns[
                ((i = (t = e.lines[0]) === null || t === void 0 ? void 0 : t.alignment) !== null &&
                i !== void 0
                  ? i
                  : 0) | 0
              ]) !== null && r !== void 0
              ? r
              : 'left',
        },
        style: {},
        styleRuns: s,
      };
    return (es(c.style, c.styleRuns, Kr), c.styleRuns.length || delete c.styleRuns, c);
  }
  function qu(e, n) {
    if (!e || !n.length) return e;
    let t = 0,
      i = 0;
    return e.map(r => {
      let o = Math.max(0, r.length || 0),
        a = t + o,
        s = 0;
      for (; i < n.length && n[i] < a;) (n[i] >= t && s++, i++);
      return ((t = a), Object.assign(Object.assign({}, r), { length: o - s }));
    });
  }
  function Qy(e) {
    var n, t, i, r, o, a, s, c, l, f, d, u, h;
    let p = e.text || '',
      g = [];
    for (let B = 0; B < p.length - 1; B++)
      p.charCodeAt(B) === 13 && p.charCodeAt(B + 1) === 10 && g.push(B);
    let b = `${p.replace(/\r?\n/g, '\r')}\r`,
      m = [{ name: 'AdobeInvisFont', script: 0, type: 0, synthetic: 0 }],
      _ =
        ((n = e.style) === null || n === void 0 ? void 0 : n.font) ||
        ((i = (t = e.styleRuns) === null || t === void 0 ? void 0 : t.find(B => B.style.font)) ===
          null || i === void 0
          ? void 0
          : i.style.font) ||
        Yu,
      v = [],
      y = [],
      M = qu(e.paragraphStyleRuns, g);
    if (M && M.length) {
      let B = b.length;
      for (let U of M) {
        let T = Math.min(U.length, B);
        ((B -= T),
          B === 1 && U === M[M.length - 1] && (T++, B--),
          T &&
            (y.push(T),
            v.push({
              ParagraphSheet: {
                DefaultStyleSheet: 0,
                Properties: Wr(
                  Object.assign(Object.assign(Object.assign({}, Zr), e.paragraphStyle), U.style),
                  m
                ),
              },
              Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
            })));
      }
      B &&
        (y.push(B),
        v.push({
          ParagraphSheet: {
            DefaultStyleSheet: 0,
            Properties: Wr(Object.assign(Object.assign({}, Zr), e.paragraphStyle), m),
          },
          Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
        }));
    } else
      for (let B = 0, U = 0; B < b.length; B++)
        b.charCodeAt(B) === 13 &&
          (y.push(B - U + 1),
          v.push({
            ParagraphSheet: {
              DefaultStyleSheet: 0,
              Properties: Wr(Object.assign(Object.assign({}, Zr), e.paragraphStyle), m),
            },
            Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
          }),
          (U = B + 1));
    let O = Ya(Object.assign(Object.assign({}, Hy), { font: _ }), m),
      S =
        !((r = e.styleRuns) === null || r === void 0) && r.length
          ? qu(e.styleRuns, g)
          : [{ length: b.length, style: e.style || {} }],
      I = [],
      C = [],
      F = b.length;
    for (let B of S) {
      let U = Math.min(B.length, F);
      ((F -= U),
        U &&
          (F === 1 && B === S[S.length - 1] && (U++, F--),
          C.push(U),
          I.push({
            StyleSheet: {
              StyleSheetData: Ya(
                Object.assign(
                  Object.assign(
                    { kerning: 0, autoKerning: !0, fillColor: { r: 0, g: 0, b: 0 } },
                    e.style
                  ),
                  B.style
                ),
                m
              ),
            },
          })));
    }
    F &&
      (C.push(F),
      I.push({
        StyleSheet: {
          StyleSheetData: Ya(
            Object.assign(
              { kerning: 0, autoKerning: !0, fillColor: { r: 0, g: 0, b: 0 } },
              e.style
            ),
            m
          ),
        },
      }));
    let L = Object.assign(Object.assign({}, Fn), e.gridInfo),
      R = Ja.indexOf((o = e.antiAlias) !== null && o !== void 0 ? o : 'sharp'),
      z = e.orientation === 'vertical' ? 2 : 0,
      V = e.orientation === 'vertical' ? 1 : 0,
      G = e.shapeType === 'box' ? 1 : 0,
      J = { ShapeType: G };
    (G === 0 ? (J.PointBase = e.pointBase || [0, 0]) : (J.BoxBounds = e.boxBounds || [0, 0, 0, 0]),
      (J.Base = {
        ShapeType: G,
        TransformPoint0: [1, 0],
        TransformPoint1: [0, 1],
        TransformPoint2: [0, 0],
      }));
    let Q = {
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
          Properties: Wr(Object.assign(Object.assign({}, Zr), e.paragraphStyle), m),
        },
      ],
      StyleSheetSet: [{ Name: 'Normal RGB', StyleSheetData: O }],
      FontSet: m.map(B => ({
        Name: B.name,
        Script: B.script || 0,
        FontType: B.type || 0,
        Synthetic: B.synthetic || 0,
      })),
      SuperscriptSize: (a = e.superscriptSize) !== null && a !== void 0 ? a : 0.583,
      SuperscriptPosition: (s = e.superscriptPosition) !== null && s !== void 0 ? s : 0.333,
      SubscriptSize: (c = e.subscriptSize) !== null && c !== void 0 ? c : 0.583,
      SubscriptPosition: (l = e.subscriptPosition) !== null && l !== void 0 ? l : 0.333,
      SmallCapSize: (f = e.smallCapSize) !== null && f !== void 0 ? f : 0.7,
    };
    return {
      EngineDict: {
        Editor: { Text: b },
        ParagraphRun: {
          DefaultRunData: {
            ParagraphSheet: { DefaultStyleSheet: 0, Properties: {} },
            Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
          },
          RunArray: v,
          RunLengthArray: y,
          IsJoinable: 1,
        },
        StyleRun: {
          DefaultRunData: { StyleSheet: { StyleSheetData: {} } },
          RunArray: I,
          RunLengthArray: C,
          IsJoinable: 2,
        },
        GridInfo: {
          GridIsOn: !!L.isOn,
          ShowGrid: !!L.show,
          GridSize: (d = L.size) !== null && d !== void 0 ? d : 18,
          GridLeading: (u = L.leading) !== null && u !== void 0 ? u : 22,
          GridColor: Qa(L.color),
          GridLeadingFillColor: Qa(L.leadingFillColor),
          AlignLineHeightToGridFlags: !!L.alignLineHeightToGridFlags,
        },
        AntiAlias: R === -1 ? Ja.indexOf('sharp') : R,
        UseFractionalGlyphWidths:
          (h = e.useFractionalGlyphWidths) !== null && h !== void 0 ? h : !0,
        Rendered: {
          Version: 1,
          Shapes: {
            WritingDirection: z,
            Children: [
              {
                ShapeType: G,
                Procession: V,
                Lines: { WritingDirection: z, Children: [] },
                Cookie: { Photoshop: J },
              },
            ],
          },
        },
      },
      ResourceDict: Object.assign({}, Q),
      DocumentResources: Object.assign({}, Q),
    };
  }
});
var ad = ge(ss => {
  'use strict';
  Object.defineProperty(ss, '__esModule', { value: !0 });
  ss.decodeEngineData2 = nb;
  var eb = Fr(),
    is = { 0: { uproot: !0, children: { 0: { name: 'Type' }, 1: { name: 'Values' } } } },
    as = {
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
      53: { name: 'FillColor', children: is },
      54: { name: 'StrokeColor', children: is },
      55: { children: { 99: { uproot: !0 } } },
      79: { children: is },
    },
    rs = {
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
      32: { name: 'StyleSheet', children: as },
    },
    id = { name: 'StyleSheetData', children: as },
    tb = {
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
                children: { 0: { uproot: !0, children: { 0: { name: 'Name' }, 6: id } } },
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
                      5: { name: 'Properties', children: rs },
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
                                  5: { name: '5', children: rs },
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
                            children: { 0: { uproot: !0, children: { 6: id } } },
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
          2: { name: 'StyleSheet', children: as },
          3: { name: 'ParagraphSheet', children: rs },
        },
      },
    },
    rd = 256;
  function os(e, n) {
    return Object.prototype.hasOwnProperty.call(e, n) ? e[n] : void 0;
  }
  function qr(e, n, t) {
    var i, r;
    if (t > rd) throw new Error(`Engine data is nested too deeply (more than ${rd} levels)`);
    if (e == null) return e;
    if (Array.isArray(e)) return e.map(c => qr(c, n, t + 1));
    if (typeof e != 'object') return e;
    let o = Object.keys(e),
      a = o.find(c => {
        var l;
        return c !== '99' && ((l = os(n, c)) === null || l === void 0 ? void 0 : l.uproot);
      }),
      s;
    if (a !== void 0) {
      if (
        ((s = qr(e[a], (i = os(n, a).children) !== null && i !== void 0 ? i : {}, t + 1)),
        s === null || typeof s != 'object' || (e[99] && (s._type = e[99]), Array.isArray(s)))
      )
        return s;
    } else s = {};
    for (let c of o) {
      if (c === a) continue;
      let l = os(n, c);
      if (c === '99') a === void 0 && (s._type = e[c]);
      else {
        let f = l?.name || c;
        (a === void 0 || !(f in s)) &&
          (0, eb.setProperty)(
            s,
            f,
            qr(e[c], (r = l?.children) !== null && r !== void 0 ? r : {}, t + 1)
          );
      }
    }
    return s;
  }
  function od() {
    return { FontSet: [], StyleSheetSet: [], ParagraphSheetSet: [] };
  }
  function nb(e) {
    let n = qr(e, tb, 0);
    return !n || typeof n != 'object' || Array.isArray(n)
      ? { ResourceDict: od(), EngineDict: {} }
      : ((!n.ResourceDict || typeof n.ResourceDict != 'object') && (n.ResourceDict = od()), n);
  }
});
var ji = ge(De => {
  'use strict';
  var ib =
    (De && De.__rest) ||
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
  Object.defineProperty(De, '__esModule', { value: !0 });
  De.booleanOperations = De.infoHandlersMap = De.infoHandlers = void 0;
  De.readBezierKnot = Id;
  De.readVectorMask = Md;
  De.writeVectorMask = Cd;
  De.parseKeyDescriptorList = Od;
  De.serializeKeyDescriptorList = Ad;
  De.hasMultiEffects = no;
  var sd = Dr(),
    ld = Hu(),
    Ee = At(),
    w = pt(),
    x = Yn(),
    k = Ur(),
    gs = Fr(),
    ms = nd(),
    rb = ad(),
    Qe = 'abcdefghijklmnopqrstuvwxyz';
  De.infoHandlers = [];
  De.infoHandlersMap = {};
  function j(e, n, t, i) {
    let r = { key: e, has: n, read: t, write: i };
    (De.infoHandlers.push(r), (De.infoHandlersMap[r.key] = r));
  }
  function vt(e, n) {
    De.infoHandlersMap[e] = De.infoHandlersMap[n];
  }
  function me(e) {
    return n => n[e] !== void 0;
  }
  function Qr(e) {
    if ((0, w.readUint32)(e))
      throw new Error(`Resource size above 4 GB limit at ${e.offset.toString(16)}`);
    return (0, w.readUint32)(e);
  }
  j(
    'TySh',
    me('text'),
    (e, n, t) => {
      var i;
      if ((0, w.readInt16)(e) !== 1) throw new Error('Invalid TySh version');
      let r = [];
      for (let s = 0; s < 6; s++) r.push((0, w.readFloat64)(e));
      if ((0, w.readInt16)(e) !== 50) throw new Error('Invalid TySh text version');
      let o = (0, k.readVersionAndDescriptor)(e);
      if ((0, w.readInt16)(e) !== 1) throw new Error('Invalid TySh warp version');
      let a = (0, k.readVersionAndDescriptor)(e);
      if (
        ((n.text = {
          transform: r,
          left: (0, w.readFloat32)(e),
          top: (0, w.readFloat32)(e),
          right: (0, w.readFloat32)(e),
          bottom: (0, w.readFloat32)(e),
          text: o['Txt '].replace(
            /\r/g,
            `
`
          ),
          index: o.TextIndex || 0,
          gridding: k.textGridding.decode(o.textGridding),
          antiAlias: k.Annt.decode(o.AntA),
          orientation: k.Ornt.decode(o.Ornt),
          warp: {
            style: k.warpStyle.decode(a.warpStyle),
            value: a.warpValue || 0,
            perspective: a.warpPerspective || 0,
            perspectiveOther: a.warpPerspectiveOther || 0,
            rotate: k.Ornt.decode(a.warpRotate),
          },
        }),
        o.bounds && (n.text.bounds = (0, k.descBoundsToBounds)(o.bounds)),
        o.boundingBox && (n.text.boundingBox = (0, k.descBoundsToBounds)(o.boundingBox)),
        o.substitutesUsed !== void 0 && (n.text.substitutesUsed = o.substitutesUsed),
        o.TxtC && (n.text.clickPoint = (0, k.horzVrtcToXY)(o.TxtC)),
        (o.TxPT !== void 0 || o.TxPR !== void 0 || o.TxMP !== void 0) &&
          ((n.text.textOnPath = {}),
          o.TxPT !== void 0 && (n.text.textOnPath.type = o.TxPT.split('.')[1]),
          o.TxPR !== void 0 && (n.text.textOnPath.direction = o.TxPR.split('.')[1]),
          o.TxMP !== void 0 && (n.text.textOnPath.mirror = o.TxMP)),
        o.VAlign !== void 0 && (n.text.verticalAlignment = o.VAlign),
        o.EngineData)
      ) {
        let s = (0, gs.parseEngineData)(o.EngineData, e),
          c = (0, ms.decodeEngineData)(s);
        n.text = Object.assign(Object.assign(Object.assign({}, n.text), c), {
          antiAlias: (i = n.text.antiAlias) !== null && i !== void 0 ? i : c.antiAlias,
        });
      }
      (0, w.skipBytes)(e, t());
    },
    (e, n) => {
      var t, i, r, o, a, s, c;
      let l = n.text,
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
                              l.clickPoint ? { TxtC: (0, k.xyToHorzVrtc)(l.clickPoint) } : {}
                            ),
                            l.substitutesUsed !== void 0
                              ? { substitutesUsed: !!l.substitutesUsed }
                              : {}
                          ),
                          {
                            textGridding: k.textGridding.encode(l.gridding),
                            Ornt: k.Ornt.encode(l.orientation),
                            AntA: k.Annt.encode(l.antiAlias),
                          }
                        ),
                        ((t = l.textOnPath) === null || t === void 0 ? void 0 : t.type) !== void 0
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
                  l.bounds ? { bounds: (0, k.boundsToDescBounds)(l.bounds) } : {}
                ),
                l.boundingBox ? { boundingBox: (0, k.boundsToDescBounds)(l.boundingBox) } : {}
              ),
              { TextIndex: l.index || 0 }
            ),
            l.verticalAlignment !== void 0 ? { VAlign: l.verticalAlignment } : {}
          ),
          { EngineData: (0, gs.serializeEngineData)((0, ms.encodeEngineData)(l)) }
        );
      (0, x.writeInt16)(e, 1);
      for (let h = 0; h < 6; h++) (0, x.writeFloat64)(e, d[h]);
      ((0, x.writeInt16)(e, 50),
        (0, k.writeVersionAndDescriptor)(e, '', 'TxLr', u, 'text'),
        (0, x.writeInt16)(e, 1),
        (0, k.writeVersionAndDescriptor)(e, '', 'warp', to(f)),
        (0, x.writeFloat32)(e, (o = l.left) !== null && o !== void 0 ? o : 0),
        (0, x.writeFloat32)(e, (a = l.top) !== null && a !== void 0 ? a : 0),
        (0, x.writeFloat32)(e, (s = l.right) !== null && s !== void 0 ? s : 0),
        (0, x.writeFloat32)(e, (c = l.bottom) !== null && c !== void 0 ? c : 0));
    }
  );
  j(
    'tySh',
    () => !1,
    (e, n, t) => {
      if ((0, w.readInt16)(e) !== 1) throw new Error('Invalid tySh version');
      let i = [];
      for (let c = 0; c < 6; c++) i.push((0, w.readFloat64)(e));
      if ((0, w.readInt16)(e) !== 6) throw new Error('Invalid tySh font version');
      let r = {
          transform: i,
          faces: [],
          styles: [],
          lines: [],
          color: { r: 0, g: 0, b: 0 },
          antiAlias: !1,
        },
        o = (0, w.readInt16)(e);
      for (let c = 0; c < o && t() >= 15; c++) {
        (0, w.consumeMemory)(e, w.NODE_COST);
        let l = (0, w.readInt16)(e);
        (0, w.readInt32)(e);
        let f = (0, w.readPascalString)(e, 1),
          d = (0, w.readPascalString)(e, 1),
          u = (0, w.readPascalString)(e, 1),
          h = (0, w.readInt16)(e),
          p = (0, w.readInt32)(e);
        if (p < 0 || p * 4 > t()) throw new Error('Invalid tySh design axes count');
        ((0, w.skipBytes)(e, p * 4),
          r.faces.push({ mark: l, name: f, familyName: d, styleName: u, script: h }));
      }
      let a = (0, w.readInt16)(e);
      for (let c = 0; c < a && t() >= 26; c++) {
        (0, w.consumeMemory)(e, w.NODE_COST);
        let l = (0, w.readInt16)(e),
          f = (0, w.readInt16)(e),
          d = (0, w.readInt32)(e),
          u = (0, w.readInt32)(e),
          h = (0, w.readInt32)(e),
          p = (0, w.readInt32)(e),
          g = (0, w.readInt32)(e),
          b = !!(0, w.readUint8)(e);
        ((0, w.readUint8)(e),
          r.styles.push({
            mark: l,
            faceMark: f,
            size: d,
            tracking: u,
            kerning: h,
            leading: p,
            baselineShift: g,
            autoKerning: b,
          }));
      }
      ((0, w.readInt16)(e),
        (0, w.readInt32)(e),
        (0, w.readInt32)(e),
        (0, w.readInt32)(e),
        (0, w.readInt32)(e),
        (0, w.readInt32)(e),
        (0, w.readInt32)(e));
      let s = (0, w.readInt16)(e);
      for (let c = 0; c < s && t() >= 8; c++) {
        let l = (0, w.readInt32)(e),
          f = (0, w.readInt16)(e),
          d = (0, w.readInt16)(e);
        if (l < 0 || l * 4 > t()) throw new Error('Invalid tySh character count');
        (0, w.consumeMemory)(e, (2 + l) * w.NODE_COST);
        let u = [];
        for (let h = 0; h < l; h++) {
          let p = (0, w.readUint16)(e),
            g = (0, w.readInt16)(e);
          u.push({ code: p, style: g });
        }
        r.lines.push({ orientation: f, alignment: d, chars: u });
      }
      ((r.color = (0, w.readColor)(e)),
        (r.antiAlias = !!(0, w.readUint8)(e)),
        n.text || (n.text = (0, ms.decodeLegacyTextData)(r)),
        (0, w.skipBytes)(e, t()));
    },
    () => {}
  );
  j(
    'SoCo',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'color',
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorFill = (0, k.parseVectorContent)(i)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let { descriptor: t } = (0, k.serializeVectorContent)(n.vectorFill);
      (0, k.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  j(
    'GdFl',
    e =>
      e.vectorFill !== void 0 &&
      e.vectorStroke === void 0 &&
      (e.vectorFill.type === 'solid' || e.vectorFill.type === 'noise'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorFill = (0, k.parseVectorContent)(i)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let { descriptor: t } = (0, k.serializeVectorContent)(n.vectorFill);
      (0, k.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  j(
    'PtFl',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'pattern',
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorFill = (0, k.parseVectorContent)(i)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let { descriptor: t } = (0, k.serializeVectorContent)(n.vectorFill);
      (0, k.writeVersionAndDescriptor)(e, '', 'null', t);
    }
  );
  j(
    'vscg',
    e => e.vectorFill !== void 0 && e.vectorStroke !== void 0,
    (e, n, t) => {
      (0, w.readSignature)(e);
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorFill = (0, k.parseVectorContent)(i)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let { descriptor: t, key: i } = (0, k.serializeVectorContent)(n.vectorFill);
      ((0, x.writeSignature)(e, i), (0, k.writeVersionAndDescriptor)(e, '', 'null', t));
    }
  );
  function Id(e, n, t) {
    let i = (0, w.readFixedPointPath32)(e) * t,
      r = (0, w.readFixedPointPath32)(e) * n,
      o = (0, w.readFixedPointPath32)(e) * t,
      a = (0, w.readFixedPointPath32)(e) * n,
      s = (0, w.readFixedPointPath32)(e) * t,
      c = (0, w.readFixedPointPath32)(e) * n;
    return [r, i, a, o, c, s];
  }
  function ob(e, n, t, i) {
    ((0, x.writeFixedPointPath32)(e, n[1] / i),
      (0, x.writeFixedPointPath32)(e, n[0] / t),
      (0, x.writeFixedPointPath32)(e, n[3] / i),
      (0, x.writeFixedPointPath32)(e, n[2] / t),
      (0, x.writeFixedPointPath32)(e, n[5] / i),
      (0, x.writeFixedPointPath32)(e, n[4] / t));
  }
  De.booleanOperations = ['exclude', 'combine', 'subtract', 'intersect'];
  function Md(e, n, t, i, r) {
    let o = e.offset + r,
      a = n.paths,
      s;
    for (; o - e.offset >= 26;) {
      (0, w.consumeMemory)(e, w.NODE_COST);
      let c = (0, w.readUint16)(e);
      switch (c) {
        case 0:
        case 3: {
          (0, w.readUint16)(e);
          let l = (0, w.readInt16)(e),
            f = (0, w.readUint16)(e);
          ((0, w.skipBytes)(e, 18),
            (s = { open: c === 3, knots: [], fillRule: f === 2 ? 'non-zero' : 'even-odd' }),
            l !== -1 && (s.operation = De.booleanOperations[l]),
            a.push(s));
          break;
        }
        case 1:
        case 2:
        case 4:
        case 5:
          if (!s) throw new Error('Bezier knot record without subpath length record');
          s.knots.push({ linked: c === 1 || c === 4, points: Id(e, t, i) });
          break;
        case 6:
          (0, w.skipBytes)(e, 24);
          break;
        case 7: {
          let l = (0, w.readFixedPointPath32)(e),
            f = (0, w.readFixedPointPath32)(e),
            d = (0, w.readFixedPointPath32)(e),
            u = (0, w.readFixedPointPath32)(e),
            h = (0, w.readFixedPointPath32)(e);
          ((0, w.skipBytes)(e, 4),
            (n.clipboard = { top: l, left: f, bottom: d, right: u, resolution: h }));
          break;
        }
        case 8:
          ((n.fillStartsWithAllPixels = !!(0, w.readUint16)(e)), (0, w.skipBytes)(e, 22));
          break;
        default:
          throw new Error('Invalid vmsk section');
      }
    }
    return a;
  }
  function Cd(e, n, t, i, r = !1) {
    ((0, x.writeUint16)(e, 6), (0, x.writeZeros)(e, 24));
    let o = n.clipboard;
    (o &&
      ((0, x.writeUint16)(e, 7),
      (0, x.writeFixedPointPath32)(e, o.top),
      (0, x.writeFixedPointPath32)(e, o.left),
      (0, x.writeFixedPointPath32)(e, o.bottom),
      (0, x.writeFixedPointPath32)(e, o.right),
      (0, x.writeFixedPointPath32)(e, o.resolution),
      (0, x.writeZeros)(e, 4)),
      (0, x.writeUint16)(e, 8),
      (0, x.writeUint16)(e, n.fillStartsWithAllPixels ? 1 : 0),
      (0, x.writeZeros)(e, 22));
    let a = -1;
    for (let s of n.paths) {
      ((s.operation || a < 0) && a++,
        (0, x.writeUint16)(e, s.open ? 3 : 0),
        (0, x.writeUint16)(e, s.knots.length),
        (0, x.writeUint16)(e, s.operation ? De.booleanOperations.indexOf(s.operation) : -1),
        (0, x.writeUint16)(e, s.fillRule === 'non-zero' ? 2 : 1),
        (0, x.writeZeros)(e, 4),
        (0, x.writeUint32)(e, r ? a : 0),
        (0, x.writeZeros)(e, 10));
      let c = s.open ? 4 : 1,
        l = s.open ? 5 : 2;
      for (let { linked: f, points: d } of s.knots)
        ((0, x.writeUint16)(e, f ? c : l), ob(e, d, t, i));
    }
  }
  j(
    'vmsk',
    me('vectorMask'),
    (e, n, t, { width: i, height: r }) => {
      if ((0, w.readUint32)(e) !== 3) throw new Error('Invalid vmsk version');
      n.vectorMask = { paths: [] };
      let o = n.vectorMask,
        a = (0, w.readUint32)(e);
      ((o.invert = (a & 1) !== 0),
        (o.notLink = (a & 2) !== 0),
        (o.disable = (a & 4) !== 0),
        Md(e, o, i, r, t()),
        (0, w.skipBytes)(e, t()));
    },
    (e, n, { width: t, height: i }) => {
      let r = n.vectorMask,
        o = (r.invert ? 1 : 0) | (r.notLink ? 2 : 0) | (r.disable ? 4 : 0);
      ((0, x.writeUint32)(e, 3), (0, x.writeUint32)(e, o), Cd(e, r, t, i, !0));
    }
  );
  vt('vsms', 'vmsk');
  j(
    'vowv',
    me('vowv'),
    (e, n) => {
      n.vowv = (0, w.readUint32)(e);
    },
    (e, n) => {
      (0, x.writeUint32)(e, n.vowv);
    }
  );
  function ls(e) {
    return [
      (0, k.horzVrtcToXY)(e.rectangleCornerA),
      (0, k.horzVrtcToXY)(e.rectangleCornerB),
      (0, k.horzVrtcToXY)(e.rectangleCornerC),
      (0, k.horzVrtcToXY)(e.rectangleCornerD),
    ];
  }
  function cs(e) {
    return {
      rectangleCornerA: (0, k.xyToHorzVrtc)(e[0]),
      rectangleCornerB: (0, k.xyToHorzVrtc)(e[1]),
      rectangleCornerC: (0, k.xyToHorzVrtc)(e[2]),
      rectangleCornerD: (0, k.xyToHorzVrtc)(e[3]),
    };
  }
  function Od(e) {
    let n = [];
    for (let t of e.keyDescriptorList) {
      let i = {};
      (t.keyShapeInvalidated != null && (i.keyShapeInvalidated = t.keyShapeInvalidated),
        t.keyOriginType != null && (i.keyOriginType = t.keyOriginType),
        t.keyOriginResolution != null && (i.keyOriginResolution = t.keyOriginResolution),
        t.keyOriginShapeBBox &&
          (i.keyOriginShapeBoundingBox = {
            top: (0, k.parseUnitsOrNumber)(t.keyOriginShapeBBox['Top ']),
            left: (0, k.parseUnitsOrNumber)(t.keyOriginShapeBBox.Left),
            bottom: (0, k.parseUnitsOrNumber)(t.keyOriginShapeBBox.Btom),
            right: (0, k.parseUnitsOrNumber)(t.keyOriginShapeBBox.Rght),
          }));
      let r = t.keyOriginRRectRadii;
      (r &&
        (i.keyOriginRRectRadii = {
          topRight: (0, k.parseUnits)(r.topRight),
          topLeft: (0, k.parseUnits)(r.topLeft),
          bottomLeft: (0, k.parseUnits)(r.bottomLeft),
          bottomRight: (0, k.parseUnits)(r.bottomRight),
        }),
        t.keyOriginBoxCorners && (i.keyOriginBoxCorners = ls(t.keyOriginBoxCorners)),
        t.keyOriginPolySides != null && (i.keyOriginPolySides = t.keyOriginPolySides),
        t.keyOriginPolyCornerRadius != null &&
          (i.keyOriginPolyCornerRadius = t.keyOriginPolyCornerRadius),
        t.keyOriginPolyStarRatio &&
          (i.keyOriginPolyStarRatio = (0, k.parsePercent)(t.keyOriginPolyStarRatio)),
        t.keyOriginPolyPreviousTightBoxCorners &&
          (i.keyOriginPolyPreviousTightBoxCorners = ls(t.keyOriginPolyPreviousTightBoxCorners)),
        t.keyOriginPolyTrueRectCorners &&
          (i.keyOriginPolyTrueRectCorners = ls(t.keyOriginPolyTrueRectCorners)),
        t.keyOriginPolyPixelHSF != null && (i.keyOriginPolyPixelHSF = t.keyOriginPolyPixelHSF),
        t.keyOriginLineStart && (i.keyOriginLineStart = (0, k.horzVrtcToXY)(t.keyOriginLineStart)),
        t.keyOriginLineEnd && (i.keyOriginLineEnd = (0, k.horzVrtcToXY)(t.keyOriginLineEnd)),
        t.keyOriginLineWeight != null && (i.keyOriginLineWeight = t.keyOriginLineWeight),
        t.keyOriginLineArrowSt != null && (i.keyOriginLineArrowStart = t.keyOriginLineArrowSt),
        t.keyOriginLineArrowEnd != null && (i.keyOriginLineArrowEnd = t.keyOriginLineArrowEnd),
        t.keyOriginLineArrWdth != null && (i.keyOriginLineArrowWidth = t.keyOriginLineArrWdth),
        t.keyOriginLineArrLngth != null && (i.keyOriginLineArrowLength = t.keyOriginLineArrLngth),
        t.keyOriginLineArrConc != null && (i.keyOriginLineArrowConcavity = t.keyOriginLineArrConc));
      let o = t.Trnf;
      (o && (i.transform = [o.xx, o.xy, o.yx, o.yy, o.tx, o.ty]), n.push(i));
    }
    return n;
  }
  function Ad(e) {
    let n = { keyDescriptorList: [] };
    for (let t = 0; t < e.length; t++) {
      let i = e[t];
      n.keyDescriptorList.push({});
      let r = n.keyDescriptorList[n.keyDescriptorList.length - 1];
      (i.keyOriginType != null && (r.keyOriginType = i.keyOriginType),
        i.keyOriginResolution != null && (r.keyOriginResolution = i.keyOriginResolution));
      let o = i.keyOriginRRectRadii;
      o &&
        (r.keyOriginRRectRadii = {
          unitValueQuadVersion: 1,
          topRight: (0, k.unitsValue)(o.topRight, 'topRight'),
          topLeft: (0, k.unitsValue)(o.topLeft, 'topLeft'),
          bottomLeft: (0, k.unitsValue)(o.bottomLeft, 'bottomLeft'),
          bottomRight: (0, k.unitsValue)(o.bottomRight, 'bottomRight'),
        });
      let a = i.keyOriginShapeBoundingBox;
      a &&
        (r.keyOriginShapeBBox = {
          unitValueQuadVersion: 1,
          'Top ': (0, k.unitsValue)(a.top, 'top'),
          Left: (0, k.unitsValue)(a.left, 'left'),
          Btom: (0, k.unitsValue)(a.bottom, 'bottom'),
          Rght: (0, k.unitsValue)(a.right, 'right'),
        });
      let s = i.keyOriginBoxCorners;
      (s && s.length === 4 && (r.keyOriginBoxCorners = cs(s)),
        i.keyOriginPolySides != null && (r.keyOriginPolySides = i.keyOriginPolySides),
        i.keyOriginPolyCornerRadius != null &&
          (r.keyOriginPolyCornerRadius = i.keyOriginPolyCornerRadius),
        i.keyOriginPolyStarRatio != null &&
          (r.keyOriginPolyStarRatio = (0, k.unitsPercentF)(i.keyOriginPolyStarRatio)));
      let c = i.keyOriginPolyPreviousTightBoxCorners;
      c && c.length === 4 && (r.keyOriginPolyPreviousTightBoxCorners = cs(c));
      let l = i.keyOriginPolyTrueRectCorners;
      (l && l.length === 4 && (r.keyOriginPolyTrueRectCorners = cs(l)),
        i.keyOriginPolyPixelHSF != null && (r.keyOriginPolyPixelHSF = i.keyOriginPolyPixelHSF),
        i.keyOriginLineEnd && (r.keyOriginLineEnd = (0, k.xyToHorzVrtc)(i.keyOriginLineEnd)),
        i.keyOriginLineStart && (r.keyOriginLineStart = (0, k.xyToHorzVrtc)(i.keyOriginLineStart)),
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
        (r.keyOriginIndex = t));
    }
    return n;
  }
  j(
    'vogk',
    me('vectorOrigination'),
    (e, n, t) => {
      if ((0, w.readInt32)(e) !== 1) throw new Error('Invalid vogk version');
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.vectorOrigination = { keyDescriptorList: Od(i) }), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = Ad(n.vectorOrigination.keyDescriptorList);
      ((0, x.writeInt32)(e, 1), (0, k.writeVersionAndDescriptor)(e, '', 'null', t));
    }
  );
  j(
    'lmfx',
    e => e.effects !== void 0 && !Ss(e) && no(e.effects),
    (e, n, t) => {
      if ((0, w.readUint32)(e) !== 0) throw new Error('Invalid lmfx version');
      let r = (0, k.readVersionAndDescriptor)(e);
      ((n.effects = (0, k.parseEffects)(r, e)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = (0, k.serializeEffects)(n.effects, e, !0);
      ((0, x.writeUint32)(e, 0), (0, k.writeVersionAndDescriptor)(e, '', 'null', t));
    }
  );
  j(
    'lrFX',
    me('effects'),
    (e, n, t) => {
      (n.effects || (n.effects = (0, ld.readEffects)(e)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      (0, ld.writeEffects)(e, n.effects);
    }
  );
  j(
    'luni',
    me('name'),
    (e, n, t) => {
      if (t() > 4) {
        let i = (0, w.readUint32)(e);
        t() >= i * 2
          ? (n.name = (0, w.readUnicodeStringWithLength)(e, i))
          : e.logDevFeatures && e.log('name in luni section is too long');
      } else e.logDevFeatures && e.log('empty luni section');
      (0, w.skipBytes)(e, t());
    },
    (e, n) => {
      (0, x.writeUnicodeString)(e, n.name);
    }
  );
  j(
    'lnsr',
    me('nameSource'),
    (e, n) => (n.nameSource = (0, w.readSignature)(e)),
    (e, n) => (0, x.writeSignature)(e, n.nameSource)
  );
  function ab(e) {
    return !!(e.animationFrames || e.timeline || e.comps);
  }
  function cd(e, n) {
    if (!n.explicitLayerIds) {
      let t = new Set(),
        i = r => {
          for (let o of r ?? []) (o.id !== void 0 && t.add(o.id), i(o.children));
        };
      (i(e.children), (n.explicitLayerIds = t));
    }
    return n.explicitLayerIds;
  }
  function fs(e, n) {
    var t;
    let i = (t = n.layerToId.get(e)) !== null && t !== void 0 ? t : e.id;
    if (i === void 0) throw new Error('Missing layer id');
    return i;
  }
  j(
    'lyid',
    e => e.id !== void 0 || ab(e),
    (e, n) => {
      n.id = (0, w.readUint32)(e);
    },
    (e, n, t, i) => {
      var r;
      let o;
      if (n.id !== void 0) {
        if (((o = n.id), i.layerIds.has(o))) {
          let a = cd(t, i);
          for (; i.layerIds.has(o) || a.has(o);) o += 100;
        }
      } else {
        let a = cd(t, i);
        for (
          o = (r = i.nextGeneratedLayerId) !== null && r !== void 0 ? r : 1;
          i.layerIds.has(o) || a.has(o);
        )
          o++;
        i.nextGeneratedLayerId = o + 1;
      }
      ((0, x.writeUint32)(e, o), i.layerIds.add(o), i.layerToId.set(n, o));
    }
  );
  j(
    'lsct',
    me('sectionDivider'),
    (e, n, t) => {
      ((n.sectionDivider = { type: (0, w.readUint32)(e) }),
        t() && ((0, w.checkSignature)(e, '8BIM'), (n.sectionDivider.key = (0, w.readSignature)(e))),
        t() && (n.sectionDivider.subType = (0, w.readUint32)(e)));
    },
    (e, n) => {
      ((0, x.writeUint32)(e, n.sectionDivider.type),
        n.sectionDivider.key &&
          ((0, x.writeSignature)(e, '8BIM'),
          (0, x.writeSignature)(e, n.sectionDivider.key),
          n.sectionDivider.subType !== void 0 && (0, x.writeUint32)(e, n.sectionDivider.subType)));
    }
  );
  vt('lsdk', 'lsct');
  j(
    'clbl',
    me('blendClippendElements'),
    (e, n) => {
      ((n.blendClippendElements = !!(0, w.readUint8)(e)), (0, w.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, x.writeUint8)(e, n.blendClippendElements ? 1 : 0), (0, x.writeZeros)(e, 3));
    }
  );
  j(
    'infx',
    me('blendInteriorElements'),
    (e, n) => {
      ((n.blendInteriorElements = !!(0, w.readUint8)(e)), (0, w.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, x.writeUint8)(e, n.blendInteriorElements ? 1 : 0), (0, x.writeZeros)(e, 3));
    }
  );
  j(
    'knko',
    me('knockout'),
    (e, n) => {
      ((n.knockout = !!(0, w.readUint8)(e)), (0, w.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, x.writeUint8)(e, n.knockout ? 1 : 0), (0, x.writeZeros)(e, 3));
    }
  );
  j(
    'lmgm',
    me('layerMaskAsGlobalMask'),
    (e, n) => {
      ((n.layerMaskAsGlobalMask = !!(0, w.readUint8)(e)), (0, w.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, x.writeUint8)(e, n.layerMaskAsGlobalMask ? 1 : 0), (0, x.writeZeros)(e, 3));
    }
  );
  j(
    'vmgm',
    me('vectorMaskAsGlobalMask'),
    (e, n) => {
      ((n.vectorMaskAsGlobalMask = !!(0, w.readUint8)(e)), (0, w.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, x.writeUint8)(e, n.vectorMaskAsGlobalMask ? 1 : 0), (0, x.writeZeros)(e, 3));
    }
  );
  j(
    'ffxi',
    me('foreignEffectId'),
    (e, n) => {
      n.foreignEffectId = (0, w.readInt32)(e);
    },
    (e, n) => {
      (0, x.writeInt32)(e, n.foreignEffectId);
    }
  );
  j(
    'shpa',
    me('patternData'),
    (e, n, t) => {
      if ((0, w.readInt32)(e) !== 0) throw new Error('Invalid shpa version');
      let i = (0, w.readInt32)(e);
      n.patternData = [];
      for (let r = 0; r < i && t() > 0; r++) {
        (0, w.consumeMemory)(e, 2 * w.NODE_COST);
        let o = (0, w.readSignature)(e),
          a = (0, w.readSignature)(e),
          s = (0, w.readInt32)(e),
          c = !!(0, w.readUint8)(e);
        (0, w.skipBytes)(e, 3);
        let l = [];
        for (let f = 0; f < s && t() > 0; f++) {
          (0, w.consumeMemory)(e, w.NODE_COST);
          let d = k.patternColorHandling.decode('.' + (0, w.readSignature)(e));
          (0, w.readPascalString)(e, 1);
          let u = (0, w.readUnicodeString)(e),
            h = (0, w.readPascalString)(e, 1);
          l.push({ colorHandling: d, name: u, id: h });
        }
        n.patternData.push({ signature: o, key: a, copyOnSheetDuplication: c, patterns: l });
      }
      (0, w.skipBytes)(e, t());
    },
    (e, n) => {
      let t = n.patternData;
      ((0, x.writeInt32)(e, 0), (0, x.writeInt32)(e, t.length));
      for (let i of t) {
        ((0, x.writeSignature)(e, i.signature),
          (0, x.writeSignature)(e, i.key),
          (0, x.writeInt32)(e, i.patterns.length),
          (0, x.writeUint8)(e, i.copyOnSheetDuplication ? 1 : 0),
          (0, x.writeZeros)(e, 3));
        for (let r of i.patterns)
          ((0, x.writeSignature)(e, k.patternColorHandling.encode(r.colorHandling).split('.')[1]),
            (0, x.writePascalString)(e, r.name.replace(/[^\x20-\x7e]/g, '?'), 1),
            (0, x.writeUnicodeString)(e, r.name),
            (0, x.writePascalString)(e, r.id, 1));
      }
    }
  );
  j(
    'lspf',
    me('protected'),
    (e, n) => {
      let t = (0, w.readUint32)(e);
      ((n.protected = {
        transparency: (t & 1) !== 0,
        composite: (t & 2) !== 0,
        position: (t & 4) !== 0,
      }),
        t & 8 && (n.protected.artboards = !0),
        t & 2147483648 && (n.protected.all = !0));
    },
    (e, n) => {
      let t =
        (n.protected.transparency ? 1 : 0) |
        (n.protected.composite ? 2 : 0) |
        (n.protected.position ? 4 : 0) |
        (n.protected.artboards ? 8 : 0) |
        (n.protected.all ? 2147483648 : 0);
      (0, x.writeUint32)(e, t >>> 0);
    }
  );
  j(
    'lclr',
    me('layerColor'),
    (e, n) => {
      let t = (0, w.readUint16)(e);
      ((0, w.skipBytes)(e, 6), (n.layerColor = Ee.layerColors[t]));
    },
    (e, n) => {
      let t = Ee.layerColors.indexOf(n.layerColor);
      ((0, x.writeUint16)(e, t === -1 ? 0 : t), (0, x.writeZeros)(e, 6));
    }
  );
  function vs(e) {
    let n = {};
    return (
      e.exportAs &&
        ((n.exportAs = {}),
        e.exportAs.exportOption !== void 0 && (n.exportAs.exportOption = e.exportAs.exportOption),
        e.exportAs.scaleSettings !== void 0 &&
          (n.exportAs.scaleSettings = e.exportAs.scaleSettings)),
      e.generator_45_assets && (n.assets = e.generator_45_assets.json),
      e.layerTime !== void 0 && (n.layerTime = e.layerTime),
      e.crema && (n.crema = e.crema.json),
      n
    );
  }
  function Dd(e) {
    let n = { _name: '', _classID: e.assets !== void 0 ? 'generatorSettings' : 'null' };
    return (
      e.exportAs &&
        ((n.exportAs = { _name: '', _classID: 'null' }),
        e.exportAs.exportOption !== void 0 && (n.exportAs.exportOption = e.exportAs.exportOption),
        e.exportAs.scaleSettings !== void 0 &&
          (n.exportAs.scaleSettings = e.exportAs.scaleSettings)),
      e.assets !== void 0 &&
        (n.generator_45_assets = { _name: '', _classID: 'generatorSettings', json: e.assets }),
      e.layerTime !== void 0 && (n.layerTime = e.layerTime),
      e.crema !== void 0 && (n.crema = { _name: '', _classID: 'null', json: e.crema }),
      { generatorSettings: n }
    );
  }
  function ys(e) {
    return e.width !== void 0;
  }
  var Fd = (0, Ee.createEnum)('knockout', 'none', {
    none: 'none',
    shallow: 'shallow',
    deep: 'deep',
  });
  function fd(e, n) {
    (e['Md  '] !== void 0 && (n.blendMode = k.BlnM.decode(e['Md  '])),
      e.Opct !== void 0 && (n.opacity = (0, k.parsePercent)(e.Opct)),
      e.fillOpacity !== void 0 && (n.fillOpacity = (0, k.parsePercent)(e.fillOpacity)),
      e.blendInterior !== void 0 && (n.blendInteriorElements = e.blendInterior),
      e.blendClipped !== void 0 && (n.blendClippedElements = e.blendClipped),
      e.knockout !== void 0 && (n.knockout = Fd.decode(e.knockout)));
  }
  function ud(e) {
    let n = {};
    return (
      e.blendMode !== void 0 && (n['Md  '] = k.BlnM.encode(e.blendMode)),
      e.opacity !== void 0 && (n.Opct = (0, k.unitsPercentF)(e.opacity)),
      e.fillOpacity !== void 0 && (n.fillOpacity = (0, k.unitsPercentF)(e.fillOpacity)),
      e.blendInteriorElements !== void 0 && (n.blendInterior = !!e.blendInteriorElements),
      e.blendClippedElements !== void 0 && (n.blendClipped = !!e.blendClippedElements),
      e.knockout !== void 0 && (n.knockout = Fd.encode(e.knockout)),
      Object.keys(n).length ? n : void 0
    );
  }
  function dd(e, n) {
    let t = e.textLayerSettings;
    (t &&
      (n.text = {
        warp: {
          style: k.warpStyle.decode(t.warpStyle),
          value: t.warpValue || 0,
          perspective: t.warpPerspective || 0,
          perspectiveOther: t.warpPerspectiveOther || 0,
          rotate: k.Ornt.decode(t.warpRotate),
        },
        warpRect: t.textLayerSettingsWarpRect || [0, 0, 0, 0],
      }),
      e.placedLayerSettings && (n.placedLayerCompId = e.placedLayerSettings.placedLayerCompID));
  }
  function hd(e) {
    let n = {},
      t = e.text;
    return (
      t &&
        (n.textLayerSettings = {
          warpStyle: k.warpStyle.encode(t.warp.style),
          warpValue: t.warp.value || 0,
          warpPerspective: t.warp.perspective || 0,
          warpPerspectiveOther: t.warp.perspectiveOther || 0,
          warpRotate: k.Ornt.encode(t.warp.rotate),
          textLayerSettingsWarpRect: t.warpRect || [0, 0, 0, 0],
        }),
      e.placedLayerCompId !== void 0 &&
        (n.placedLayerSettings = { placedLayerCompID: e.placedLayerCompId }),
      Object.keys(n).length ? n : void 0
    );
  }
  j(
    'shmd',
    e =>
      e.timestamp !== void 0 ||
      e.animationFrames !== void 0 ||
      e.animationFrameFlags !== void 0 ||
      e.timeline !== void 0 ||
      e.comps !== void 0 ||
      (e.generatorSettings !== void 0 && !ys(e)),
    (e, n, t) => {
      let i = (0, w.readUint32)(e);
      for (let r = 0; r < i && t() >= 16; r++) {
        let o = (0, w.readSignature)(e);
        if (o !== '8BIM' && o !== '8ELE') throw new Error(`Invalid shmd signature: '${o}'`);
        let a = (0, w.readSignature)(e);
        ((0, w.readUint8)(e), (0, w.skipBytes)(e, 3));
        let s = e.offset + 4 + e.view.getUint32(e.offset);
        try {
          (0, w.readSection)(e, 1, c => {
            var l, f, d;
            if (a === 'cust') {
              let u = (0, k.readVersionAndDescriptor)(e);
              u.layerTime !== void 0 && (n.timestamp = u.layerTime);
            } else if (a === 'mlst') {
              let u = (0, k.readVersionAndDescriptor)(e);
              n.animationFrames = [];
              for (let h = 0; h < u.LaSt.length; h++) {
                let p = u.LaSt[h],
                  g = { frames: p.FrLs };
                (p.enab !== void 0 && (g.enable = p.enab),
                  p.Ofst && (g.offset = (0, k.horzVrtcToXY)(p.Ofst)),
                  !((l = p.IMsk) === null || l === void 0) &&
                    l.Ofst &&
                    (g.maskOffset = (0, k.horzVrtcToXY)(p.IMsk.Ofst)),
                  !((f = p.VMsk) === null || f === void 0) &&
                    f.Ofst &&
                    (g.vectorMaskOffset = (0, k.horzVrtcToXY)(p.VMsk.Ofst)),
                  p.FXRf && (g.referencePoint = (0, k.horzVrtcToXY)(p.FXRf)),
                  p.Lefx && (g.effects = (0, k.parseEffects)(p.Lefx, e)),
                  p.blendOptions && fd(p.blendOptions, g),
                  p.LSpc && dd(p.LSpc, g),
                  n.animationFrames.push(g));
              }
            } else if (a === 'mdyn') {
              (0, w.readUint16)(e);
              let u = (0, w.readUint8)(e),
                h = (0, w.readUint8)(e);
              n.animationFrameFlags = {
                propagateFrameOne: !u,
                unifyLayerPosition: (h & 1) !== 0,
                unifyLayerStyle: (h & 2) !== 0,
                unifyLayerVisibility: (h & 4) !== 0,
              };
            } else if (a === 'tmln') {
              let u = (0, k.readVersionAndDescriptor)(e),
                h = u.timeScope,
                p = {
                  start: (0, k.frac)(h.Strt),
                  duration: (0, k.frac)(h.duration),
                  inTime: (0, k.frac)(h.inTime),
                  outTime: (0, k.frac)(h.outTime),
                  autoScope: u.autoScope,
                  audioLevel: u.audioLevel,
                };
              (u.trackList && (p.tracks = (0, k.parseTrackList)(u.trackList, e)), (n.timeline = p));
            } else if (a === 'cmls') {
              let u = (0, k.readVersionAndDescriptor)(e);
              ((n.comps = { settings: [] }),
                u.origFXRefPoint &&
                  (n.comps.originalEffectsReferencePoint = {
                    x: u.origFXRefPoint.Hrzn,
                    y: u.origFXRefPoint.Vrtc,
                  }));
              for (let h of u.layerSettings) {
                n.comps.settings.push({ compList: h.compList });
                let p = n.comps.settings[n.comps.settings.length - 1];
                ('enab' in h && (p.enabled = h.enab),
                  h.Ofst && (p.offset = { x: h.Ofst.Hrzn, y: h.Ofst.Vrtc }),
                  !((d = h.vectorMask) === null || d === void 0) &&
                    d.Ofst &&
                    (p.vectorMaskOffset = (0, k.horzVrtcToXY)(h.vectorMask.Ofst)),
                  h.Lefx && (p.effects = (0, k.parseEffects)(h.Lefx, e)),
                  h.blendOptions && fd(h.blendOptions, p),
                  h.FXRefPoint &&
                    (p.effectsReferencePoint = { x: h.FXRefPoint.Hrzn, y: h.FXRefPoint.Vrtc }),
                  h.layerSpecific && dd(h.layerSpecific, p));
              }
            } else if (a === 'extn') {
              let u = (0, k.readVersionAndDescriptor)(e);
              u.generatorSettings && (n.generatorSettings = vs(u.generatorSettings));
            } else e.logMissingFeatures && e.log('Unhandled "shmd" section key', a);
            (0, w.skipBytes)(e, c());
          });
        } catch (c) {
          if (e.throwForMissingFeatures) throw c;
          (e.logMissingFeatures && e.log(`Failed to read "shmd" section key ${a}: ${c.message}`),
            (e.offset = s));
        }
      }
      (0, w.skipBytes)(e, t());
    },
    (e, n, t, i) => {
      let { animationFrames: r, animationFrameFlags: o, timestamp: a, timeline: s, comps: c } = n,
        l = ys(n) ? void 0 : n.generatorSettings,
        f = 0;
      (r && f++,
        o && f++,
        s && f++,
        a !== void 0 && f++,
        c && f++,
        l && f++,
        (0, x.writeUint32)(e, f),
        r &&
          ((0, x.writeSignature)(e, '8BIM'),
          (0, x.writeSignature)(e, 'mlst'),
          (0, x.writeUint8)(e, 0),
          (0, x.writeZeros)(e, 3),
          (0, x.writeSection)(
            e,
            2,
            () => {
              let d = { LaID: fs(n, i), LaSt: [] };
              for (let u = 0; u < r.length; u++) {
                let h = r[u],
                  p = {};
                (h.enable !== void 0 && (p.enab = h.enable),
                  (p.FrLs = h.frames),
                  h.offset && (p.Ofst = (0, k.xyToHorzVrtc)(h.offset)),
                  h.maskOffset && (p.IMsk = { Ofst: (0, k.xyToHorzVrtc)(h.maskOffset) }),
                  h.vectorMaskOffset &&
                    (p.VMsk = { Ofst: (0, k.xyToHorzVrtc)(h.vectorMaskOffset) }),
                  h.referencePoint && (p.FXRf = (0, k.xyToHorzVrtc)(h.referencePoint)));
                let g = hd(h);
                (g && (p.LSpc = g),
                  h.effects && (p.Lefx = (0, k.serializeEffects)(h.effects, e, no(h.effects))));
                let b = ud(h);
                (b && (p.blendOptions = b), d.LaSt.push(p));
              }
              (0, k.writeVersionAndDescriptor)(e, '', 'null', d, k.layerStateRoot);
            },
            !0
          )),
        o &&
          ((0, x.writeSignature)(e, '8BIM'),
          (0, x.writeSignature)(e, 'mdyn'),
          (0, x.writeUint8)(e, 0),
          (0, x.writeZeros)(e, 3),
          (0, x.writeSection)(e, 2, () => {
            ((0, x.writeUint16)(e, 0),
              (0, x.writeUint8)(e, o.propagateFrameOne ? 0 : 15),
              (0, x.writeUint8)(
                e,
                (o.unifyLayerPosition ? 1 : 0) |
                  (o.unifyLayerStyle ? 2 : 0) |
                  (o.unifyLayerVisibility ? 4 : 0)
              ));
          })),
        s &&
          ((0, x.writeSignature)(e, '8BIM'),
          (0, x.writeSignature)(e, 'tmln'),
          (0, x.writeUint8)(e, 0),
          (0, x.writeZeros)(e, 3),
          (0, x.writeSection)(
            e,
            2,
            () => {
              let d = {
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
              (s.tracks && (d.trackList = (0, k.serializeTrackList)(s.tracks, e)),
                (d.LyrI = fs(n, i)),
                (0, k.writeVersionAndDescriptor)(e, '', 'null', d, 'anim'));
            },
            !0
          )),
        a !== void 0 &&
          ((0, x.writeSignature)(e, '8BIM'),
          (0, x.writeSignature)(e, 'cust'),
          (0, x.writeUint8)(e, 0),
          (0, x.writeZeros)(e, 3),
          (0, x.writeSection)(
            e,
            2,
            () => {
              let d = { layerTime: a };
              (0, k.writeVersionAndDescriptor)(e, '', 'metadata', d);
            },
            !0
          )),
        c &&
          ((0, x.writeSignature)(e, '8BIM'),
          (0, x.writeSignature)(e, 'cmls'),
          (0, x.writeUint8)(e, 0),
          (0, x.writeZeros)(e, 3),
          (0, x.writeSection)(
            e,
            2,
            () => {
              let d = {};
              (c.originalEffectsReferencePoint &&
                (d.origFXRefPoint = {
                  Hrzn: c.originalEffectsReferencePoint.x,
                  Vrtc: c.originalEffectsReferencePoint.y,
                }),
                (d.LyrI = fs(n, i)),
                (d.layerSettings = []));
              for (let u of c.settings) {
                let h = {};
                if (
                  (u.enabled !== void 0 && (h.enab = u.enabled),
                  u.offset && (h.Ofst = (0, k.xyToHorzVrtc)(u.offset)),
                  u.vectorMaskOffset &&
                    (h.vectorMask = { Ofst: (0, k.xyToHorzVrtc)(u.vectorMaskOffset) }),
                  u.effects)
                ) {
                  let b = (0, k.serializeEffects)(u.effects, e, !0),
                    { numModifyingFX: m } = b,
                    _ = ib(b, ['numModifyingFX']);
                  h.Lefx = _;
                }
                let p = ud(u);
                (p && (h.blendOptions = p),
                  u.effectsReferencePoint &&
                    (h.FXRefPoint = {
                      Hrzn: u.effectsReferencePoint.x,
                      Vrtc: u.effectsReferencePoint.y,
                    }));
                let g = hd(u);
                (g && (h.layerSpecific = g), (h.compList = u.compList), d.layerSettings.push(h));
              }
              (0, k.writeVersionAndDescriptor)(e, '', 'null', d, k.layerStateRoot);
            },
            !0
          )),
        l &&
          ((0, x.writeSignature)(e, '8BIM'),
          (0, x.writeSignature)(e, 'extn'),
          (0, x.writeUint8)(e, 0),
          (0, x.writeZeros)(e, 3),
          (0, x.writeSection)(
            e,
            2,
            () => {
              (0, k.writeVersionAndDescriptor)(e, '', 'null', Dd(l));
            },
            !0
          )));
    }
  );
  j(
    'PxSc',
    me('pixelSource'),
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
  j(
    'vstk',
    me('vectorStroke'),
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
        lineDashSet: (i.strokeStyleLineDashSet || []).map(k.parseUnits),
        blendMode: k.BlnM.decode(i.strokeStyleBlendMode),
        opacity: (0, k.parsePercent)(i.strokeStyleOpacity),
        content: (0, k.parseVectorContent)(i.strokeStyleContent),
        resolution: i.strokeStyleResolution,
      }),
        (0, w.skipBytes)(e, t()));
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
  j(
    'artb',
    me('artboard'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e),
        r = i.artboardRect;
      ((n.artboard = {
        rect: { top: r['Top '], left: r.Left, bottom: r.Btom, right: r.Rght },
        guideIndices: i.guideIndeces,
        presetName: i.artboardPresetName,
      }),
        i['Clr '] && (n.artboard.color = (0, k.parseColor)(i['Clr '])),
        i.artboardBackgroundType !== void 0 &&
          (n.artboard.backgroundType = i.artboardBackgroundType),
        (0, w.skipBytes)(e, t()));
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
  j(
    'sn2P',
    me('usingAlignedRendering'),
    (e, n) => (n.usingAlignedRendering = !!(0, w.readUint32)(e)),
    (e, n) => (0, x.writeUint32)(e, n.usingAlignedRendering ? 1 : 0)
  );
  var li = ['unknown', 'vector', 'raster', 'image stack'];
  function Ed(e) {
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
          ((n = c.meshPoints.find(d => d.type === 'Hrzn')) === null || n === void 0
            ? void 0
            : n.values) || [],
        f =
          ((t = c.meshPoints.find(d => d.type === 'Vrtc')) === null || t === void 0
            ? void 0
            : t.values) || [];
      for (let d = 0; d < l.length; d++) s.customEnvelopeWarp.meshPoints.push({ x: l[d], y: f[d] });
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
  function ws(e) {
    var n, t;
    return (
      e.deformNumCols != null ||
      e.deformNumRows != null ||
      ((n = e.customEnvelopeWarp) === null || n === void 0 ? void 0 : n.quiltSliceX) ||
      ((t = e.customEnvelopeWarp) === null || t === void 0 ? void 0 : t.quiltSliceY)
    );
  }
  function to(e) {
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
      i = ws(e);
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
  j(
    'PlLd',
    e => !!e.placedLayer && !e.placedLayer.external,
    (e, n, t) => {
      if ((0, w.readSignature)(e) !== 'plcL') throw new Error('Invalid PlLd signature');
      if ((0, w.readInt32)(e) !== 3) throw new Error('Invalid PlLd version');
      let i = (0, w.readPascalString)(e, 1),
        r = (0, w.readInt32)(e),
        o = (0, w.readInt32)(e);
      (0, w.readInt32)(e);
      let a = (0, w.readInt32)(e);
      if (!li[a]) throw new Error('Invalid PlLd type');
      let s = [];
      for (let f = 0; f < 8; f++) s.push((0, w.readFloat64)(e));
      let c = (0, w.readInt32)(e);
      if (c !== 0) throw new Error(`Invalid Warp version ${c}`);
      let l = (0, k.readVersionAndDescriptor)(e);
      ((n.placedLayer = n.placedLayer || {
        id: i,
        type: li[a],
        pageNumber: r,
        totalPages: o,
        transform: s,
        warp: Ed(l),
      }),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.placedLayer;
      if (
        ((0, x.writeSignature)(e, 'plcL'),
        (0, x.writeInt32)(e, 3),
        !t.id ||
          typeof t.id != 'string' ||
          !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(t.id))
      )
        throw new Error(
          'Placed layer ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
        );
      if (
        ((0, x.writePascalString)(e, t.id, 1),
        (0, x.writeInt32)(e, t.pageNumber || 1),
        (0, x.writeInt32)(e, t.totalPages || 1),
        (0, x.writeInt32)(e, 16),
        li.indexOf(t.type) === -1)
      )
        throw new Error('Invalid placedLayer type');
      (0, x.writeInt32)(e, li.indexOf(t.type));
      for (let a = 0; a < 8; a++) (0, x.writeFloat64)(e, t.transform[a]);
      (0, x.writeInt32)(e, 0);
      let i = Pd(t),
        o = ws(i) ? 'quiltWarp' : 'warp';
      (0, k.writeVersionAndDescriptor)(e, '', o, to(i), o);
    }
  );
  var sb = ['_name', '_classID', 'presetKind', 'Adjs'],
    lb = ['_name', '_classID', 'Chnl', 'Inpt', 'Otpt', 'Gmm '];
  function cb(e) {
    let n = Math.floor(e.byteLength / 4);
    return new Float32Array(e.buffer.slice(e.byteOffset, e.byteOffset + n * 4), 0, n);
  }
  function fb(e) {
    let n = Math.floor(e.byteLength / 4);
    return new Uint32Array(e.buffer.slice(e.byteOffset, e.byteOffset + n * 4), 0, n);
  }
  function us(e) {
    return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
  }
  function eo(e) {
    let n = [];
    for (let t = 0; t < e.length; t += 2) n.push({ x: e[t], y: e[t + 1] });
    return n;
  }
  function Ki(e) {
    let n = [];
    for (let t = 0; t < e.length; t++) n.push(e[t].x, e[t].y);
    return n;
  }
  function pd(e) {
    return eo(cb(e));
  }
  function qi(e) {
    return { x: (0, k.parseUnits)(e.Hrzn), y: (0, k.parseUnits)(e.Vrtc) };
  }
  function Yi(e) {
    return {
      _name: '',
      _classID: 'Pnt ',
      Hrzn: (0, k.unitsValue)(e.x, 'x'),
      Vrtc: (0, k.unitsValue)(e.y, 'y'),
    };
  }
  var ds = [
      ['red', 'R'],
      ['orange', 'O'],
      ['yellow', 'Y'],
      ['green', 'G'],
      ['aqua', 'A'],
      ['blue', 'B'],
      ['purple', 'P'],
      ['magenta', 'M'],
    ],
    bs = [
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
      ...ds.map(([e, n]) => [`hsl.hue.${e}`, `HA_${n}`]),
      ...ds.map(([e, n]) => [`hsl.saturation.${e}`, `SA_${n}`]),
      ...ds.map(([e, n]) => [`hsl.luminance.${e}`, `LA_${n}`]),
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
    Ld = ['Crv ', 'CrvR', 'CrvG', 'CrvB'],
    ub = 2783;
  function db(e, n) {
    var t;
    let i = {};
    for (let [r, o] of bs) {
      let a = e[o];
      if (a === void 0) continue;
      if (o === 'WBal') a = a.split('.')[1];
      else if (Ld.includes(o)) {
        let l = a;
        a = [];
        for (let f = 0; f + 1 < l.length; f += 2) a.push({ input: l[f], output: l[f + 1] });
      }
      let s = r.split('.'),
        c = i;
      for (let l = 0; l < s.length - 1; l++)
        c = c[s[l]] = (t = c[s[l]]) !== null && t !== void 0 ? t : {};
      c[s[s.length - 1]] = a;
    }
    for (let r of Object.keys(e))
      r !== '_name' &&
        r !== '_classID' &&
        !bs.some(o => o[1] === r) &&
        n.logMissingFeatures &&
        n.log(`Unhandled Camera Raw Filter setting: ${r}`);
    return i;
  }
  function hb(e) {
    let n = { _name: '', _classID: k.cameraRawFilterClassID };
    for (let [t, i] of bs) {
      let r = e;
      for (let o of t.split('.')) r = r?.[o];
      r !== void 0 &&
        (i === 'WBal'
          ? (r = `WBal.${r}`)
          : Ld.includes(i)
            ? (r = r.flatMap(o => [Math.round(o.input), Math.round(o.output)]))
            : typeof r == 'number' && i !== 'Ex12' && i !== 'ShpR' && (r = Math.round(r)),
        (n[i] = r));
    }
    return n;
  }
  function pb(e, n) {
    let t = {
      name: e['Nm  '],
      opacity: (0, k.parsePercent)(e.blendOptions.Opct),
      blendMode: k.BlnM.decode(e.blendOptions['Md  ']),
      enabled: e.enab,
      hasOptions: e.hasoptions,
      foregroundColor: (0, k.parseColor)(e.FrgC),
      backgroundColor: (0, k.parseColor)(e.BckC),
    };
    if ('Fltr' in e && e.Fltr._classID === k.cameraRawFilterClassID)
      return Object.assign(Object.assign({}, t), { type: 'camera raw', filter: db(e.Fltr, n) });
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
              puppetShapeList: (e.Fltr.puppetShapeList || []).map(i => ({
                rigidType: i.rigidType,
                originalVertexArray: pd(i.originalVertexArray),
                deformedVertexArray: pd(i.deformedVertexArray),
                indexArray: Array.from(fb(i.indexArray)),
                pinOffsets: eo(i.pinOffsets),
                posFinalPins: eo(i.posFinalPins),
                pinVertexIndices: i.pinVertexIndices,
                selectedPin: i.selectedPin,
                pinPosition: eo(i.PinP),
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
                        anchor: qi(a.Anch),
                        forward: qi(a['Fwd ']),
                        backward: qi(a['Bwd ']),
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
          for (let o = 0; o < Qe.length && r[`PN${Qe[o]}a`]; o++)
            for (let a = 0; a < Qe.length && r[`PN${Qe[o]}${Qe[a]}`]; a++)
              i.push({ name: r[`PN${Qe[o]}${Qe[a]}`], value: r[`PF${Qe[o]}${Qe[a]}`] });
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
              vertices: e.Fltr.vertices.map(qi),
              warpedVertices: e.Fltr.warpedVertices.map(qi),
              quads: e.Fltr.quads.map(i => i.indices),
            },
          });
        case 'Crvs':
          return Object.assign(Object.assign({}, t), {
            type: 'curves',
            filter: Object.assign(
              Object.assign(
                {},
                e.Fltr.presetKind !== void 0
                  ? { presetKind: k.presetKindType.decode(e.Fltr.presetKind) }
                  : {}
              ),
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
        case 'Lvls': {
          let i = e.Fltr.Adjs,
            r = (o, a) => Object.keys(o).every(s => a.indexOf(s) !== -1);
          if (!r(e.Fltr, sb) || (i && !i.every(o => r(o, lb)))) {
            if (n.throwForMissingFeatures) throw new Error('Unknown levels filter settings');
            n.logMissingFeatures && n.log('Skipped levels smart filter with unknown settings');
            return;
          }
          return Object.assign(Object.assign({}, t), {
            type: 'levels',
            filter: Object.assign(
              Object.assign(
                {},
                e.Fltr.presetKind !== void 0
                  ? { presetKind: k.presetKindType.decode(e.Fltr.presetKind) }
                  : {}
              ),
              i
                ? {
                    adjustments: i.map(o => {
                      let a = { channels: o.Chnl.map(k.Chnl.decode) };
                      return (
                        o.Inpt && ((a.shadowInput = o.Inpt[0]), (a.highlightInput = o.Inpt[1])),
                        o.Otpt && ((a.shadowOutput = o.Otpt[0]), (a.highlightOutput = o.Otpt[1])),
                        o['Gmm '] !== void 0 && (a.midtoneInput = o['Gmm ']),
                        a
                      );
                    }),
                  }
                : {}
            ),
          });
        }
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
          n.logMissingFeatures &&
            n.log(`Unhandled smart filter: ${e.Fltr._classID} (${e['Nm  ']})`);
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
          n.logMissingFeatures && n.log(`Unhandled smart filter: ${e.filterID} (${e['Nm  ']})`);
          return;
      }
  }
  function gb(e, n) {
    return {
      enabled: e.enab,
      validAtPosition: e.validAtPosition,
      maskEnabled: e.filterMaskEnable,
      maskLinked: e.filterMaskLinked,
      maskExtendWithWhite: e.filterMaskExtendWithWhite,
      list: e.filterFXList.map(t => pb(t, n)).filter(t => !!t),
    };
  }
  function Ut(e) {
    return (0, k.unitsValue)(e.radius, 'radius');
  }
  function mb(e) {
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
          Fltr: { _name: 'Box Blur', _classID: 'boxblur', 'Rds ': Ut(e.filter) },
          filterID: 697,
        });
      case 'gaussian blur':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Gaussian Blur', _classID: 'GsnB', 'Rds ': Ut(e.filter) },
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
            'Rds ': Ut(e.filter),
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
            'Rds ': Ut(e.filter),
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
          Fltr: { _name: 'Median', _classID: 'Mdn ', 'Rds ': Ut(e.filter) },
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
            'Rds ': Ut(e.filter),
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
            'Rds ': Ut(e.filter),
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
          Fltr: { _name: 'High Pass', _classID: 'HghP', 'Rds ': Ut(e.filter) },
          filterID: 1214736464,
        });
      case 'maximum':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Maximum', _classID: 'Mxm ', 'Rds ': Ut(e.filter) },
          filterID: 1299737888,
        });
      case 'minimum':
        return Object.assign(Object.assign({}, n), {
          Fltr: { _name: 'Minimum', _classID: 'Mnm ', 'Rds ': Ut(e.filter) },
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
            puppetShapeList: (e.filter.puppetShapeList || []).map(t => ({
              _name: '',
              _classID: 'puppetShape',
              rigidType: t.rigidType,
              VrsM: 1,
              VrsN: 0,
              originalVertexArray: us(new Float32Array(Ki(t.originalVertexArray))),
              deformedVertexArray: us(new Float32Array(Ki(t.deformedVertexArray))),
              indexArray: us(new Uint32Array(t.indexArray)),
              pinOffsets: Ki(t.pinOffsets),
              posFinalPins: Ki(t.posFinalPins),
              pinVertexIndices: t.pinVertexIndices,
              PinP: Ki(t.pinPosition),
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
                      Anch: Yi(o.anchor),
                      'Fwd ': Yi(o.forward),
                      'Bwd ': Yi(o.backward),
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
            a = `${Qe[Math.floor(i / Qe.length)]}${Qe[i % Qe.length]}`;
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
            vertices: e.filter.vertices.map(Yi),
            warpedVertices: e.filter.warpedVertices.map(Yi),
            quads: e.filter.quads.map(t => ({ _name: '', _classID: 'quadIndices', indices: t })),
          },
          filterID: 442,
        });
      case 'curves':
        return Object.assign(Object.assign({}, n), {
          Fltr: Object.assign(
            Object.assign(
              { _name: 'Curves', _classID: 'Crvs' },
              e.filter.presetKind !== void 0
                ? { presetKind: k.presetKindType.encode(e.filter.presetKind) }
                : {}
            ),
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
      case 'levels':
        return Object.assign(Object.assign({}, n), {
          Fltr: Object.assign(
            Object.assign(
              { _name: 'Levels', _classID: 'Lvls' },
              e.filter.presetKind !== void 0
                ? { presetKind: k.presetKindType.encode(e.filter.presetKind) }
                : {}
            ),
            e.filter.adjustments
              ? {
                  Adjs: e.filter.adjustments.map(t => {
                    var i, r, o, a;
                    let s = { _name: '', _classID: 'LvlA', Chnl: t.channels.map(k.Chnl.encode) };
                    return (
                      (t.shadowInput !== void 0 || t.highlightInput !== void 0) &&
                        (s.Inpt = [
                          Math.round((i = t.shadowInput) !== null && i !== void 0 ? i : 0),
                          Math.round((r = t.highlightInput) !== null && r !== void 0 ? r : 255),
                        ]),
                      (t.shadowOutput !== void 0 || t.highlightOutput !== void 0) &&
                        (s.Otpt = [
                          Math.round((o = t.shadowOutput) !== null && o !== void 0 ? o : 0),
                          Math.round((a = t.highlightOutput) !== null && a !== void 0 ? a : 255),
                        ]),
                      t.midtoneInput !== void 0 && (s['Gmm '] = t.midtoneInput),
                      s
                    );
                  }),
                }
              : {}
          ),
          filterID: 1282829427,
        });
      case 'camera raw':
        return Object.assign(Object.assign({}, n), { Fltr: hb(e.filter), filterID: ub });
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
      case 'hsb/hsl':
        return Object.assign(Object.assign({}, n), {
          Fltr: {
            _name: 'HSB/HSL',
            _classID: 'HsbP',
            Inpt: k.ClrS.encode(e.filter.inputMode),
            Otpt: k.ClrS.encode(e.filter.rowOrder),
          },
          filterID: 1215521360,
        });
      default:
        throw new Error(`Unknown filter type: ${e.type}`);
    }
  }
  function Pd(e) {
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
  j(
    'SoLd',
    e => !!e.placedLayer && !e.placedLayer.external,
    (e, n, t) => {
      if ((0, w.readSignature)(e) !== 'soLD') throw new Error('Invalid SoLd type');
      let i = (0, w.readInt32)(e);
      if (i !== 4 && i !== 5) throw new Error('Invalid SoLd version');
      let r = (0, k.readVersionAndDescriptor)(e, !0);
      ((n.placedLayer = {
        id: r.Idnt,
        placed: r.placed,
        type: (0, Ee.arrayItem)(li, r.Type),
        pageNumber: r.PgNm,
        totalPages: r.totalPages,
        frameStep: (0, k.frac)(r.frameStep),
        duration: (0, k.frac)(r.duration),
        frameCount: r.frameCount,
        transform: r.Trnf,
        width: r['Sz  '].Wdth,
        height: r['Sz  '].Hght,
        resolution: (0, k.parseUnits)(r.Rslt),
        warp: Ed(r.quiltWarp || r.warp),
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
        r.filterFX && (n.placedLayer.filter = gb(r.filterFX, e)),
        r.Impr && (n.placedLayer.imported = !0),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      var t, i;
      ((0, x.writeSignature)(e, 'soLD'), (0, x.writeInt32)(e, 4));
      let r = n.placedLayer;
      if (
        !r.id ||
        typeof r.id != 'string' ||
        !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(r.id)
      )
        throw new Error(
          'Placed layer ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
        );
      let o = li.indexOf(r.type);
      if (o === -1) throw new Error('Invalid placedLayer type');
      let a = Pd(r),
        s = a.bounds,
        c = r.width || (s ? s.right.value - s.left.value : 0),
        l = r.height || (s ? s.bottom.value - s.top.value : 0),
        f = Object.assign(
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
            Type: o,
            Trnf: r.transform,
            nonAffineTransform:
              (i = r.nonAffineTransform) !== null && i !== void 0 ? i : r.transform,
            warp: to(a),
            'Sz  ': { _name: '', _classID: 'Pnt ', Wdth: c, Hght: l },
            Rslt: r.resolution
              ? (0, k.unitsValue)(r.resolution, 'resolution')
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
            filterFXList: r.filter.list.map(d => mb(d)),
          }),
        r.warp && ws(r.warp))
      ) {
        let d = to(r.warp);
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
        (0, k.writeVersionAndDescriptor)(e, '', 'null', f, f.quiltWarp ? 'quiltWarp' : 'warp'));
    }
  );
  var gd = De.infoHandlersMap.SoLd;
  j(
    'SoLE',
    e => {
      var n;
      return !!(!((n = e.placedLayer) === null || n === void 0) && n.external);
    },
    (e, n, t, i, r) => {
      (gd.read(e, n, t, i, r), (n.placedLayer.external = !0));
    },
    gd.write
  );
  j(
    'fxrp',
    me('referencePoint'),
    (e, n) => {
      n.referencePoint = { x: (0, w.readFloat64)(e), y: (0, w.readFloat64)(e) };
    },
    (e, n) => {
      ((0, x.writeFloat64)(e, n.referencePoint.x), (0, x.writeFloat64)(e, n.referencePoint.y));
    }
  );
  function _s(e, n) {
    j(
      e,
      () => !1,
      (t, i, r, o, a) => {
        var s;
        if (
          !t.layersInGlobalInfo &&
          (o.bitsPerChannel === n || !(!((s = o.children) === null || s === void 0) && s.length))
        ) {
          let c = o.children;
          o.children = [];
          try {
            (0, w.readLayerInfo)(t, o, a);
          } catch (l) {
            throw ((o.children = c), l);
          }
          t.layersInGlobalInfo = !0;
        }
        (0, w.skipBytes)(t, r());
      },
      () => {}
    );
  }
  _s('Lr16', 16);
  _s('Lr32', 32);
  _s('Layr', void 0);
  for (let e of ['Mtrn', 'Mt16', 'Mt32'])
    j(
      e,
      () => !1,
      (n, t, i) => {
        ((n.globalAlpha = !0), (0, w.skipBytes)(n, i()));
      },
      () => {}
    );
  j(
    'LMsk',
    me('userMask'),
    (e, n) => {
      if (
        ((n.userMask = { colorSpace: (0, w.readColor)(e), opacity: (0, w.readUint16)(e) / 100 }),
        (0, w.readUint8)(e) !== 128)
      )
        throw new Error('Invalid flag value');
      (0, w.skipBytes)(e, 1);
    },
    (e, n) => {
      let t = n.userMask;
      ((0, x.writeColor)(e, t.colorSpace),
        (0, x.writeUint16)(e, Math.round((0, Ee.clamp)(t.opacity, 0, 1) * 100)),
        (0, x.writeUint8)(e, 128),
        (0, x.writeZeros)(e, 1));
    }
  );
  j(
    'Patt',
    e => !!(e.patterns && e.patterns.length > 0),
    (e, n, t) => {
      for (; t() > 0;) {
        let i = (0, w.readPatternSafe)(e);
        i && (n.patterns === void 0 && (n.patterns = []), n.patterns.push(i));
      }
    },
    (e, n, t, i) => {
      let r = n.patterns || [];
      for (let o of r) (0, x.writePattern)(e, o);
    }
  );
  vt('Pat2', 'Patt');
  vt('Pat3', 'Patt');
  Ee.MOCK_HANDLERS &&
    j(
      'CAI ',
      e => e._CAI_ !== void 0,
      (e, n, t) => {
        n._CAI_ = (0, w.readBytes)(e, t());
      },
      (e, n) => {
        (0, x.writeBytes)(e, n._CAI_);
      }
    );
  Ee.MOCK_HANDLERS &&
    j(
      'OCIO',
      e => e._OCIO !== void 0,
      (e, n, t) => {
        n._OCIO = (0, w.readBytes)(e, t());
      },
      (e, n) => {
        (0, x.writeBytes)(e, n._OCIO);
      }
    );
  Ee.MOCK_HANDLERS &&
    j(
      'GenI',
      e => e._GenI !== void 0,
      (e, n, t) => {
        n._GenI = (0, w.readBytes)(e, t());
      },
      (e, n) => {
        (0, x.writeBytes)(e, n._GenI);
      }
    );
  function md(e) {
    let n = (0, w.readInt32)(e),
      t = (0, w.readInt32)(e),
      i = (0, w.readInt32)(e),
      r = (0, w.readInt32)(e);
    return { top: n, left: t, bottom: i, right: r };
  }
  function yd(e, n) {
    ((0, x.writeInt32)(e, n.top),
      (0, x.writeInt32)(e, n.left),
      (0, x.writeInt32)(e, n.bottom),
      (0, x.writeInt32)(e, n.right));
  }
  j(
    'Anno',
    e => e.annotations !== void 0,
    (e, n, t) => {
      let i = (0, w.readUint16)(e),
        r = (0, w.readUint16)(e);
      if (i !== 2 || r !== 1) throw new Error('Invalid Anno version');
      let o = (0, w.readUint32)(e),
        a = [];
      for (let s = 0; s < o && t() > 0; s++) {
        (0, w.consumeMemory)(e, 4 * w.NODE_COST);
        let c = e.offset,
          l = (0, w.readUint32)(e),
          f = (0, w.readSignature)(e),
          d = !!(0, w.readUint8)(e);
        ((0, w.readUint8)(e), (0, w.readUint16)(e));
        let u = md(e),
          h = md(e),
          p = (0, w.readColor)(e),
          g = (0, w.readPascalString)(e, 2),
          b = (0, w.readPascalString)(e, 2),
          m = (0, w.readPascalString)(e, 2);
        ((0, w.readUint32)(e), (0, w.readSignature)(e));
        let _ = (0, w.readUint32)(e),
          v;
        if (f === 'txtA') {
          let y = e.offset;
          (_ >= 2 && (0, w.readUint16)(e) === 65279
            ? (v = (0, w.readUnicodeStringWithLength)(e, Math.floor((_ - 2) / 2)))
            : ((e.offset = y), (v = (0, w.readAsciiString)(e, _))),
            (v = v.replace(
              /\r/g,
              `
`
            )));
        } else if (f === 'sndA') v = (0, w.readBytes)(e, _);
        else throw new Error('Unknown annotation type');
        (a.push({
          type: f === 'txtA' ? 'text' : 'sound',
          open: d,
          iconLocation: u,
          popupLocation: h,
          color: p,
          author: g,
          name: b,
          date: m,
          data: v,
        }),
          l >= e.offset - c && (e.offset = c + l));
      }
      ((n.annotations = a), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.annotations;
      ((0, x.writeUint16)(e, 2), (0, x.writeUint16)(e, 1), (0, x.writeUint32)(e, t.length));
      for (let i of t) {
        let r = i.type === 'sound';
        if (r && !(i.data instanceof Uint8Array))
          throw new Error('Sound annotation data should be Uint8Array');
        if (!r && typeof i.data != 'string')
          throw new Error('Text annotation data should be string');
        let o = e.offset;
        ((0, x.writeUint32)(e, 0),
          (0, x.writeSignature)(e, r ? 'sndA' : 'txtA'),
          (0, x.writeUint8)(e, i.open ? 1 : 0),
          (0, x.writeUint8)(e, 28),
          (0, x.writeUint16)(e, 1),
          yd(e, i.iconLocation),
          yd(e, i.popupLocation),
          (0, x.writeColor)(e, i.color),
          (0, x.writePascalString)(e, i.author || '', 2),
          (0, x.writePascalString)(e, i.name || '', 2),
          (0, x.writePascalString)(e, i.date || '', 2));
        let a = e.offset;
        ((0, x.writeUint32)(e, 0),
          (0, x.writeSignature)(e, r ? 'sndM' : 'txtC'),
          (0, x.writeUint32)(e, 0));
        let s = e.offset;
        if (r) (0, x.writeBytes)(e, i.data);
        else {
          (0, x.writeUint16)(e, 65279);
          let c = i.data.replace(/\n/g, '\r');
          for (let l = 0; l < c.length; l++) (0, x.writeUint16)(e, c.charCodeAt(l));
        }
        (e.view.setUint32(o, e.offset - o, !1),
          e.view.setUint32(a, e.offset - a, !1),
          e.view.setUint32(s - 4, e.offset - s, !1));
      }
    }
  );
  function bd(e) {
    let n = (0, w.readSignature)(e);
    return /^[\0 ]*$/.test(n) ? '' : n.trim();
  }
  function Ud(e) {
    j(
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
          let a = Qr(n),
            s = n.offset,
            c = (0, w.readSignature)(n),
            l = (0, w.readInt32)(n),
            f = (0, w.readPascalString)(n, 1),
            d = (0, w.readUnicodeString)(n),
            u = bd(n),
            h = bd(n),
            p = Qr(n),
            b = (0, w.readUint8)(n) ? (0, k.readVersionAndDescriptor)(n) : void 0,
            m = c === 'liFE' ? (0, k.readVersionAndDescriptor)(n) : void 0,
            _ = { id: f, name: d };
          if (
            (u && (_.type = u),
            h && (_.creator = h),
            b &&
              (_.descriptor = {
                compInfo: { compID: b.compInfo.compID, originalCompID: b.compInfo.originalCompID },
              }),
            c === 'liFE' && l > 3)
          ) {
            let y = (0, w.readInt32)(n),
              M = (0, w.readUint8)(n),
              O = (0, w.readUint8)(n),
              S = (0, w.readUint8)(n),
              I = (0, w.readUint8)(n),
              C = (0, w.readFloat64)(n),
              F = Math.floor(C),
              L = (C - F) * 1e3;
            try {
              _.time = new Date(Date.UTC(y, M, O, S, I, F, L)).toISOString();
            } catch {
              _.time = new Date(0).toISOString();
            }
          }
          let v = c === 'liFE' ? Qr(n) : 0;
          if (c === 'liFD' && p > i()) throw new Error('Invalid linked file data size');
          if (
            (c === 'liFA' && (0, w.skipBytes)(n, 8),
            c === 'liFD' && (_.data = (0, w.readBytes)(n, p)),
            l >= 5 && (_.childDocumentID = (0, w.readUnicodeString)(n)),
            l >= 6 && (_.assetModTime = (0, w.readFloat64)(n)),
            l >= 7 && (_.assetLockedState = (0, w.readUint8)(n)),
            c === 'liFE' && l === 2)
          ) {
            if (v > i()) throw new Error('Invalid linked file size');
            _.data = (0, w.readBytes)(n, v);
          }
          for (
            n.skipLinkedFilesData && (_.data = void 0),
              e === 'lnkE' &&
                ((_.linkedFile = {
                  fileSize: v,
                  name: m?.['Nm  '] || '',
                  fullPath: m?.fullPath || '',
                  originalPath: m?.originalPath || '',
                  relativePath: m?.relPath || '',
                }),
                m?.alis !== void 0 && (_.linkedFile.alias = m.alis)),
              o.linkedFiles.push(_);
            a % 4;
          )
            a++;
          n.offset = s + a;
        }
        (0, w.skipBytes)(n, i());
      },
      (n, t) => {
        var i, r, o, a, s, c, l, f, d, u, h;
        let p = t;
        for (let g of p.linkedFiles) {
          if ((e === 'lnkE') != !!g.linkedFile) continue;
          let b = e === 'lnkE',
            m = 2;
          (g.assetLockedState != null
            ? (m = 7)
            : g.assetModTime != null
              ? (m = 6)
              : g.childDocumentID != null
                ? (m = 5)
                : b && !g.data && (m = 4),
            (0, x.writeUint64)(n, 0));
          let _ = n.offset;
          if (
            ((0, x.writeSignature)(n, b ? 'liFE' : g.data ? 'liFD' : 'liFA'),
            (0, x.writeInt32)(n, m),
            !g.id ||
              typeof g.id != 'string' ||
              !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(g.id))
          )
            throw new Error(
              'Linked file ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
            );
          if (
            ((0, x.writePascalString)(n, g.id, 1),
            (0, x.writeUnicodeStringWithPadding)(n, g.name || ''),
            (0, x.writeSignature)(n, g.type ? `${g.type}    `.substring(0, 4) : '    '),
            (0, x.writeSignature)(n, g.creator ? `${g.creator}    `.substring(0, 4) : '\0\0\0\0'),
            (0, x.writeUint64)(n, !b && g.data ? g.data.byteLength : 0),
            g.descriptor && g.descriptor.compInfo)
          ) {
            let y = {
              compInfo: {
                compID: g.descriptor.compInfo.compID,
                originalCompID: g.descriptor.compInfo.originalCompID,
              },
            };
            ((0, x.writeUint8)(n, 1), (0, k.writeVersionAndDescriptor)(n, '', 'null', y));
          } else (0, x.writeUint8)(n, 0);
          if (b) {
            let y = Object.assign(
              Object.assign(
                {
                  descVersion: 2,
                  'Nm  ':
                    (r = (i = g.linkedFile) === null || i === void 0 ? void 0 : i.name) !== null &&
                    r !== void 0
                      ? r
                      : '',
                  fullPath:
                    (a = (o = g.linkedFile) === null || o === void 0 ? void 0 : o.fullPath) !==
                      null && a !== void 0
                      ? a
                      : '',
                },
                ((s = g.linkedFile) === null || s === void 0 ? void 0 : s.alias) !== void 0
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
            (0, k.writeVersionAndDescriptor)(n, '', 'ExternalFileLink', y);
          }
          if (b && m > 3) {
            let y = g.time ? new Date(g.time) : new Date();
            ((0, x.writeInt32)(n, y.getUTCFullYear()),
              (0, x.writeUint8)(n, y.getUTCMonth()),
              (0, x.writeUint8)(n, y.getUTCDate()),
              (0, x.writeUint8)(n, y.getUTCHours()),
              (0, x.writeUint8)(n, y.getUTCMinutes()),
              (0, x.writeFloat64)(n, y.getUTCSeconds() + y.getUTCMilliseconds() / 1e3));
          }
          (b
            ? (0, x.writeUint64)(
                n,
                (m === 2
                  ? (u = g.data) === null || u === void 0
                    ? void 0
                    : u.byteLength
                  : (h = g.linkedFile) === null || h === void 0
                    ? void 0
                    : h.fileSize) || 0
              )
            : g.data
              ? (0, x.writeBytes)(n, g.data)
              : (0, x.writeZeros)(n, 8),
            m >= 5 && (0, x.writeUnicodeStringWithPadding)(n, g.childDocumentID || ''),
            m >= 6 && (0, x.writeFloat64)(n, g.assetModTime || 0),
            m >= 7 && (0, x.writeUint8)(n, g.assetLockedState || 0),
            b && m === 2 && g.data && (0, x.writeBytes)(n, g.data));
          let v = n.offset - _;
          for (n.view.setUint32(_ - 4, v, !1); v % 4;) (v++, (0, x.writeUint8)(n, 0));
        }
      }
    );
  }
  Ud('lnk2');
  Ud('lnkE');
  vt('lnkD', 'lnk2');
  vt('lnk3', 'lnk2');
  j(
    'pths',
    e => {
      var n;
      return ((n = e.imageResources) === null || n === void 0 ? void 0 : n.savedPaths) !== void 0;
    },
    (e, n, t, i) => {
      var r, o;
      if (!t()) return;
      if (e.imageResourcesWhitelistSet && !e.imageResourcesWhitelistSet.has('savedPaths')) {
        (0, w.skipBytes)(e, t());
        return;
      }
      let a = (0, k.readVersionAndDescriptor)(e, !0),
        s = (r = i.imageResources) !== null && r !== void 0 ? r : (i.imageResources = {}),
        c = (o = s.savedPaths) !== null && o !== void 0 ? o : (s.savedPaths = []);
      for (let l = 0; l < a.pathList.length && l < c.length; l++) {
        let { pathUnicodeName: f, pathSymmetryClass: d } = a.pathList[l],
          u = c[l];
        (s.clippingPath && s.clippingPath.name === u.name && (s.clippingPath.name = f),
          (u.name = f),
          d && (u.symmetryMode = d.pathSymmetryMode.split('.')[1]));
      }
      (0, w.skipBytes)(e, t());
    },
    (e, n, t) => {
      let i = {
        pathList: t.imageResources.savedPaths.map(r =>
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
      (0, k.writeVersionAndDescriptor)(e, '', 'pathsDataClass', i);
    }
  );
  j(
    'lyvr',
    me('version'),
    (e, n) => (n.version = (0, w.readUint32)(e)),
    (e, n) => (0, x.writeUint32)(e, n.version)
  );
  j(
    'lfxs',
    e => e.effects !== void 0 && Ss(e),
    (e, n, t) => {
      if ((0, w.readUint32)(e) !== 0) throw new Error('Invalid lfxs version');
      let r = (0, k.readVersionAndDescriptor)(e);
      ((n.effects = (0, k.parseEffects)(r, e)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = (0, k.serializeEffects)(n.effects, e, !0);
      ((0, x.writeUint32)(e, 0), (0, k.writeVersionAndDescriptor)(e, '', 'null', t));
    }
  );
  function Ue(e) {
    return n => !!n.adjustment && n.adjustment.type === e;
  }
  j(
    'brit',
    Ue('brightness/contrast'),
    (e, n, t) => {
      (n.adjustment ||
        (n.adjustment = {
          type: 'brightness/contrast',
          brightness: (0, w.readInt16)(e),
          contrast: (0, w.readInt16)(e),
          meanValue: (0, w.readInt16)(e),
          labColorOnly: !!(0, w.readUint8)(e),
          useLegacy: !0,
        }),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.adjustment;
      ((0, x.writeInt16)(e, i.brightness || 0),
        (0, x.writeInt16)(e, i.contrast || 0),
        (0, x.writeInt16)(e, (t = i.meanValue) !== null && t !== void 0 ? t : 127),
        (0, x.writeUint8)(e, i.labColorOnly ? 1 : 0),
        (0, x.writeZeros)(e, 1));
    }
  );
  function vd(e) {
    let n = (0, w.readInt16)(e),
      t = (0, w.readInt16)(e),
      i = (0, w.readInt16)(e),
      r = (0, w.readInt16)(e),
      o = (0, w.readInt16)(e) / 100;
    return {
      shadowInput: n,
      highlightInput: t,
      shadowOutput: i,
      highlightOutput: r,
      midtoneInput: o,
    };
  }
  var wd = {
    shadowInput: 0,
    highlightInput: 255,
    shadowOutput: 0,
    highlightOutput: 255,
    midtoneInput: 1,
  };
  function yb(e) {
    return (
      e.shadowInput === 0 &&
      e.highlightInput === 255 &&
      e.shadowOutput === 0 &&
      e.highlightOutput === 255 &&
      e.midtoneInput === 1
    );
  }
  function _d(e, n) {
    ((0, x.writeInt16)(e, n.shadowInput),
      (0, x.writeInt16)(e, n.highlightInput),
      (0, x.writeInt16)(e, n.shadowOutput),
      (0, x.writeInt16)(e, n.highlightOutput),
      (0, x.writeInt16)(e, Math.round(n.midtoneInput * 100)));
  }
  j(
    'levl',
    Ue('levels'),
    (e, n, t) => {
      if ((0, w.readUint16)(e) !== 2) throw new Error('Invalid levl version');
      let i = [];
      for (let r = 0; r < 29 && t() >= 10; r++) i.push(vd(e));
      if (t() >= 8) {
        let r = (0, w.readSignature)(e),
          o;
        if (r === 'ls\0') o = (0, w.readUint16)(e);
        else {
          if (r !== 'Lvls') throw new Error('Invalid levl signature');
          if ((0, w.readUint16)(e) !== 3) throw new Error('Invalid levl version');
          o = (0, w.readUint16)(e);
        }
        for (; i.length < o && t() >= 10;) ((0, w.consumeMemory)(e, w.NODE_COST), i.push(vd(e)));
      }
      for (; i.length && yb(i[i.length - 1]);) i.pop();
      ((n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'levels',
        channels: i,
      })),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment.channels || [];
      (0, x.writeUint16)(e, 2);
      for (let i = 0; i < 29; i++) _d(e, t[i] || wd);
      ((0, x.writeSignature)(e, 'Lvls'), (0, x.writeUint16)(e, 3), (0, x.writeUint16)(e, 62));
      for (let i = 29; i < 62; i++) _d(e, t[i] || wd);
    }
  );
  function bb(e) {
    let n = (0, w.readUint16)(e);
    (0, w.consumeMemory)(e, (1 + n) * w.NODE_COST);
    let t = [];
    for (let i = 0; i < n; i++) {
      let r = (0, w.readInt16)(e),
        o = (0, w.readInt16)(e);
      t.push({ input: o, output: r });
    }
    return t;
  }
  function vb(e, n) {
    (0, x.writeUint16)(e, n.length);
    for (let t of n) ((0, x.writeUint16)(e, t.output), (0, x.writeUint16)(e, t.input));
  }
  j(
    'curv',
    Ue('curves'),
    (e, n, t) => {
      let i = !!(0, w.readUint8)(e),
        r = (0, w.readUint16)(e);
      if (r !== 1 && r !== 4) throw new Error('Invalid curv version');
      let o = (0, w.readUint32)(e),
        a = [],
        s = () => (i ? Array.from((0, w.readBytes)(e, 256)) : bb(e));
      if (r === 1) {
        for (let c = 0; c < 32; c++)
          if (o & (1 << c)) {
            for (; a.length < c;) a.push([]);
            a.push(s());
          }
      } else {
        if (o > 64) throw new Error('Invalid curv channel count');
        for (let c = 0; c < o; c++) a.push(s());
      }
      if (r === 1 && t() >= 10 && (0, w.readSignature)(e) === 'Crv ') {
        (0, w.readUint16)(e);
        let c = (0, w.readUint32)(e);
        for (let l = 0; l < c && t() >= 2; l++) {
          let f = (0, w.readUint16)(e),
            d = s();
          for (; a.length < f;) a.push([]);
          a[f] = d;
        }
      }
      ((n.adjustment = Object.assign(
        Object.assign(Object.assign({}, n.adjustment), { type: 'curves' }),
        i ? { values: a } : { channels: a }
      )),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.adjustment,
        r = !!i.values,
        o = (r ? i.values : i.channels) || [],
        a = [],
        s = 0;
      for (let l = 0; l < o.length; l++)
        !((t = o[l]) === null || t === void 0) && t.length && (l < 32 && (s |= 1 << l), a.push(l));
      let c = l => {
        var f;
        if (r)
          for (let d = 0; d < 256; d++)
            (0, x.writeUint8)(
              e,
              (0, Ee.clamp)(Math.round((f = l[d]) !== null && f !== void 0 ? f : d), 0, 255)
            );
        else vb(e, l);
      };
      ((0, x.writeUint8)(e, r ? 1 : 0), (0, x.writeUint16)(e, 1), (0, x.writeUint32)(e, s >>> 0));
      for (let l of a) l < 32 && c(o[l]);
      ((0, x.writeSignature)(e, 'Crv '), (0, x.writeUint16)(e, 4), (0, x.writeUint32)(e, a.length));
      for (let l of a) ((0, x.writeUint16)(e, l), c(o[l]));
    }
  );
  j(
    'expA',
    Ue('exposure'),
    (e, n, t) => {
      if ((0, w.readUint16)(e) !== 1) throw new Error('Invalid expA version');
      ((n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'exposure',
        exposure: (0, w.readFloat32)(e),
        offset: (0, w.readFloat32)(e),
        gamma: (0, w.readFloat32)(e),
      })),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, x.writeUint16)(e, 1),
        (0, x.writeFloat32)(e, t.exposure),
        (0, x.writeFloat32)(e, t.offset),
        (0, x.writeFloat32)(e, t.gamma),
        (0, x.writeZeros)(e, 2));
    }
  );
  j(
    'vibA',
    Ue('vibrance'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      ((n.adjustment = { type: 'vibrance' }),
        i.vibrance !== void 0 && (n.adjustment.vibrance = i.vibrance),
        i.Strt !== void 0 && (n.adjustment.saturation = i.Strt),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment,
        i = {};
      (t.vibrance !== void 0 && (i.vibrance = t.vibrance),
        t.saturation !== void 0 && (i.Strt = t.saturation),
        (0, k.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  function ai(e) {
    return {
      a: (0, w.readInt16)(e),
      b: (0, w.readInt16)(e),
      c: (0, w.readInt16)(e),
      d: (0, w.readInt16)(e),
      hue: (0, w.readInt16)(e),
      saturation: (0, w.readInt16)(e),
      lightness: (0, w.readInt16)(e),
    };
  }
  function si(e, n) {
    let t = n || {};
    ((0, x.writeInt16)(e, t.a || 0),
      (0, x.writeInt16)(e, t.b || 0),
      (0, x.writeInt16)(e, t.c || 0),
      (0, x.writeInt16)(e, t.d || 0),
      (0, x.writeInt16)(e, t.hue || 0),
      (0, x.writeInt16)(e, t.saturation || 0),
      (0, x.writeInt16)(e, t.lightness || 0));
  }
  j(
    'hue2',
    Ue('hue/saturation'),
    (e, n, t) => {
      if ((0, w.readUint16)(e) !== 2) throw new Error('Invalid hue2 version');
      let i = !!(0, w.readUint8)(e);
      (0, w.skipBytes)(e, 1);
      let r = (0, w.readInt16)(e),
        o = (0, w.readInt16)(e),
        a = (0, w.readInt16)(e);
      ((n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'hue/saturation',
        colorize: i,
        colorization: { hue: r < 0 ? r + 360 : r, saturation: o, lightness: a },
        master: {
          hue: (0, w.readInt16)(e),
          saturation: (0, w.readInt16)(e),
          lightness: (0, w.readInt16)(e),
        },
        reds: ai(e),
        yellows: ai(e),
        greens: ai(e),
        cyans: ai(e),
        blues: ai(e),
        magentas: ai(e),
      })),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      var t, i, r, o, a, s, c, l, f, d, u, h;
      let p = n.adjustment;
      ((0, x.writeUint16)(e, 2), (0, x.writeUint8)(e, p.colorize ? 1 : 0), (0, x.writeUint8)(e, 0));
      let g = Math.round(
        (i = (t = p.colorization) === null || t === void 0 ? void 0 : t.hue) !== null &&
          i !== void 0
          ? i
          : 0
      );
      ((0, x.writeInt16)(e, g > 180 ? g - 360 : g),
        (0, x.writeInt16)(
          e,
          Math.round(
            (o = (r = p.colorization) === null || r === void 0 ? void 0 : r.saturation) !== null &&
              o !== void 0
              ? o
              : 0
          )
        ),
        (0, x.writeInt16)(
          e,
          Math.round(
            (s = (a = p.colorization) === null || a === void 0 ? void 0 : a.lightness) !== null &&
              s !== void 0
              ? s
              : 0
          )
        ),
        (0, x.writeInt16)(
          e,
          Math.round(
            (l = (c = p.master) === null || c === void 0 ? void 0 : c.hue) !== null && l !== void 0
              ? l
              : 0
          )
        ),
        (0, x.writeInt16)(
          e,
          Math.round(
            (d = (f = p.master) === null || f === void 0 ? void 0 : f.saturation) !== null &&
              d !== void 0
              ? d
              : 0
          )
        ),
        (0, x.writeInt16)(
          e,
          Math.round(
            (h = (u = p.master) === null || u === void 0 ? void 0 : u.lightness) !== null &&
              h !== void 0
              ? h
              : 0
          )
        ),
        si(e, p.reds),
        si(e, p.yellows),
        si(e, p.greens),
        si(e, p.cyans),
        si(e, p.blues),
        si(e, p.magentas));
    }
  );
  function hs(e) {
    return {
      cyanRed: (0, w.readInt16)(e),
      magentaGreen: (0, w.readInt16)(e),
      yellowBlue: (0, w.readInt16)(e),
    };
  }
  function ps(e, n) {
    ((0, x.writeInt16)(e, n.cyanRed || 0),
      (0, x.writeInt16)(e, n.magentaGreen || 0),
      (0, x.writeInt16)(e, n.yellowBlue || 0));
  }
  j(
    'blnc',
    Ue('color balance'),
    (e, n, t) => {
      ((n.adjustment = {
        type: 'color balance',
        shadows: hs(e),
        midtones: hs(e),
        highlights: hs(e),
        preserveLuminosity: !!(0, w.readUint8)(e),
      }),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      (ps(e, t.shadows || {}),
        ps(e, t.midtones || {}),
        ps(e, t.highlights || {}),
        (0, x.writeUint8)(e, t.preserveLuminosity ? 1 : 0),
        (0, x.writeZeros)(e, 1));
    }
  );
  j(
    'blwh',
    Ue('black & white'),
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
        (0, w.skipBytes)(e, t()));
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
  j(
    'phfl',
    Ue('photo filter'),
    (e, n, t) => {
      let i = (0, w.readUint16)(e);
      if (i !== 2 && i !== 3) throw new Error('Invalid phfl version');
      let r;
      if (i === 2) r = (0, w.readColor)(e);
      else {
        let o = (0, w.readInt32)(e) / 32768,
          a = (0, w.readInt32)(e) / 32768,
          s = (0, w.readInt32)(e) / 32768;
        if (!(o >= 0 && a >= 0 && s >= 0 && o <= 2 && a <= 2 && s <= 2))
          throw new Error('Invalid phfl XYZ color');
        let c = l => (l > 216 / 24389 ? Math.cbrt(l) : ((24389 / 27) * l + 16) / 116);
        r = {
          l: Math.max(0, 116 * c(a) - 16) / 100,
          a: (0, Ee.normalizeLabAB)(500 * (c(o) - c(a))),
          b: (0, Ee.normalizeLabAB)(200 * (c(a) - c(s))),
        };
      }
      ((n.adjustment = {
        type: 'photo filter',
        color: r,
        density: (0, w.readUint32)(e) / 100,
        preserveLuminosity: !!(0, w.readUint8)(e),
      }),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, x.writeUint16)(e, 2),
        (0, x.writeColor)(e, t.color || { l: 0, a: 0, b: 0 }),
        (0, x.writeUint32)(e, Math.round(Math.max(0, t.density || 0) * 100)),
        (0, x.writeUint8)(e, t.preserveLuminosity ? 1 : 0),
        (0, x.writeZeros)(e, 3));
    }
  );
  function Yr(e) {
    let n = (0, w.readInt16)(e),
      t = (0, w.readInt16)(e),
      i = (0, w.readInt16)(e);
    (0, w.skipBytes)(e, 2);
    let r = (0, w.readInt16)(e);
    return { red: n, green: t, blue: i, constant: r };
  }
  function Ji(e, n) {
    let t = n || {};
    ((0, x.writeInt16)(e, t.red),
      (0, x.writeInt16)(e, t.green),
      (0, x.writeInt16)(e, t.blue),
      (0, x.writeZeros)(e, 2),
      (0, x.writeInt16)(e, t.constant));
  }
  j(
    'mixr',
    Ue('channel mixer'),
    (e, n, t) => {
      if ((0, w.readUint16)(e) !== 1) throw new Error('Invalid mixr version');
      let i = (n.adjustment = Object.assign(Object.assign({}, n.adjustment), {
        type: 'channel mixer',
        monochrome: !!(0, w.readUint16)(e),
      }));
      (i.monochrome || ((i.red = Yr(e)), (i.green = Yr(e)), (i.blue = Yr(e))),
        (i.gray = Yr(e)),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, x.writeUint16)(e, 1),
        (0, x.writeUint16)(e, t.monochrome ? 1 : 0),
        t.monochrome
          ? (Ji(e, t.gray), (0, x.writeZeros)(e, 30))
          : (Ji(e, t.red), Ji(e, t.green), Ji(e, t.blue), Ji(e, t.gray)));
    }
  );
  var Sd = (0, Ee.createEnum)('colorLookupType', '3dlut', {
      '3dlut': '3DLUT',
      abstractProfile: 'abstractProfile',
      deviceLinkProfile: 'deviceLinkProfile',
    }),
    xd = (0, Ee.createEnum)('LUTFormatType', 'look', {
      look: 'LUTFormatLOOK',
      cube: 'LUTFormatCUBE',
      '3dl': 'LUTFormat3DL',
    }),
    Jr = (0, Ee.createEnum)('colorLookupOrder', 'rgb', { rgb: 'rgbOrder', bgr: 'bgrOrder' });
  j(
    'clrL',
    Ue('color lookup'),
    (e, n, t) => {
      if ((0, w.readUint16)(e) !== 1) throw new Error('Invalid clrL version');
      let i = (0, k.readVersionAndDescriptor)(e);
      n.adjustment = { type: 'color lookup' };
      let r = n.adjustment;
      (i.lookupType !== void 0 && (r.lookupType = Sd.decode(i.lookupType)),
        i['Nm  '] !== void 0 && (r.name = i['Nm  ']),
        i.Dthr !== void 0 && (r.dither = i.Dthr),
        i.profile !== void 0 && (r.profile = i.profile),
        i.LUTFormat !== void 0 && (r.lutFormat = xd.decode(i.LUTFormat)),
        i.dataOrder !== void 0 && (r.dataOrder = Jr.decode(i.dataOrder)),
        i.tableOrder !== void 0 && (r.tableOrder = Jr.decode(i.tableOrder)),
        i.LUT3DFileData !== void 0 && (r.lut3DFileData = i.LUT3DFileData),
        i.LUT3DFileName !== void 0 && (r.lut3DFileName = i.LUT3DFileName),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.adjustment,
        i = {};
      (t.lookupType !== void 0 && (i.lookupType = Sd.encode(t.lookupType)),
        t.name !== void 0 && (i['Nm  '] = t.name),
        t.dither !== void 0 && (i.Dthr = t.dither),
        t.profile !== void 0 && (i.profile = t.profile),
        t.lutFormat !== void 0 && (i.LUTFormat = xd.encode(t.lutFormat)),
        t.dataOrder !== void 0 && (i.dataOrder = Jr.encode(t.dataOrder)),
        t.tableOrder !== void 0 && (i.tableOrder = Jr.encode(t.tableOrder)),
        t.lut3DFileData !== void 0 && (i.LUT3DFileData = t.lut3DFileData),
        t.lut3DFileName !== void 0 && (i.LUT3DFileName = t.lut3DFileName),
        (0, x.writeUint16)(e, 1),
        (0, k.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  j(
    'nvrt',
    Ue('invert'),
    (e, n, t) => {
      ((n.adjustment = { type: 'invert' }), (0, w.skipBytes)(e, t()));
    },
    () => {}
  );
  j(
    'post',
    Ue('posterize'),
    (e, n, t) => {
      ((n.adjustment = { type: 'posterize', levels: (0, w.readUint16)(e) }),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.adjustment;
      ((0, x.writeUint16)(e, (t = i.levels) !== null && t !== void 0 ? t : 4),
        (0, x.writeZeros)(e, 2));
    }
  );
  j(
    'thrs',
    Ue('threshold'),
    (e, n, t) => {
      ((n.adjustment = { type: 'threshold', level: (0, w.readUint16)(e) }),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      var t;
      let i = n.adjustment;
      ((0, x.writeUint16)(e, (t = i.level) !== null && t !== void 0 ? t : 128),
        (0, x.writeZeros)(e, 2));
    }
  );
  var kd = ['', '', '', 'rgb', 'hsb', '', 'lab'];
  j(
    'grdm',
    Ue('gradient map'),
    (e, n, t) => {
      let i = (0, w.readUint16)(e);
      if (i !== 1 && i !== 3) throw new Error('Invalid grdm version');
      let r = { type: 'gradient map', gradientType: 'solid' };
      ((r.reverse = !!(0, w.readUint8)(e)), (r.dither = !!(0, w.readUint8)(e)));
      let o = !!(0, w.readUint8)(e);
      if ((e.offset--, o)) {
        let d = (0, w.readSignature)(e);
        r.method = k.gradientInterpolationMethodType.decode(`gradientInterpolationMethodType.${d}`);
      }
      ((r.name = (0, w.readUnicodeString)(e)), (r.colorStops = []), (r.opacityStops = []));
      let a = (0, w.readUint16)(e);
      for (let d = 0; d < a && t() >= 20; d++)
        ((0, w.consumeMemory)(e, 2 * w.NODE_COST),
          r.colorStops.push({
            location: (0, w.readUint32)(e),
            midpoint: (0, w.readUint32)(e) / 100,
            color: (0, w.readColor)(e),
          }),
          (0, w.skipBytes)(e, 2));
      let s = (0, w.readUint16)(e);
      for (let d = 0; d < s && t() >= 10; d++)
        ((0, w.consumeMemory)(e, w.NODE_COST),
          r.opacityStops.push({
            location: (0, w.readUint32)(e),
            midpoint: (0, w.readUint32)(e) / 100,
            opacity: (0, w.readUint16)(e) / 255,
          }));
      if ((0, w.readUint16)(e) !== 2) throw new Error('Invalid grdm expansion count');
      let l = (0, w.readUint16)(e);
      if (((r.smoothness = l / 4096), (0, w.readUint16)(e) !== 32))
        throw new Error('Invalid grdm length');
      ((r.gradientType = (0, w.readUint16)(e) ? 'noise' : 'solid'),
        (r.randomSeed = (0, w.readUint32)(e)),
        (r.addTransparency = !!(0, w.readUint16)(e)),
        (r.restrictColors = !!(0, w.readUint16)(e)),
        (r.roughness = (0, w.readUint32)(e) / 4096),
        (r.colorModel = kd[(0, w.readUint16)(e)] || 'rgb'),
        (r.min = [
          (0, w.readUint16)(e) / 32768,
          (0, w.readUint16)(e) / 32768,
          (0, w.readUint16)(e) / 32768,
          (0, w.readUint16)(e) / 32768,
        ]),
        (r.max = [
          (0, w.readUint16)(e) / 32768,
          (0, w.readUint16)(e) / 32768,
          (0, w.readUint16)(e) / 32768,
          (0, w.readUint16)(e) / 32768,
        ]),
        (0, w.skipBytes)(e, t()));
      for (let d of r.colorStops) d.location /= 4096;
      for (let d of r.opacityStops) d.location /= 4096;
      n.adjustment = r;
    },
    (e, n) => {
      var t, i, r;
      let o = n.adjustment;
      ((0, x.writeUint16)(e, o.method !== void 0 ? 3 : 1),
        (0, x.writeUint8)(e, o.reverse ? 1 : 0),
        (0, x.writeUint8)(e, o.dither ? 1 : 0),
        o.method !== void 0 &&
          (0, x.writeSignature)(
            e,
            k.gradientInterpolationMethodType.encode(o.method).split('.')[1]
          ),
        (0, x.writeUnicodeStringWithPadding)(e, o.name || ''),
        (0, x.writeUint16)(e, (o.colorStops && o.colorStops.length) || 0));
      let a = Math.round(
        (0, Ee.clamp)((t = o.smoothness) !== null && t !== void 0 ? t : 1, 0, 1) * 4096
      );
      for (let c of o.colorStops || [])
        ((0, x.writeUint32)(e, Math.round((0, Ee.clamp)(c.location, 0, 1) * 4096)),
          (0, x.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, x.writeColor)(e, c.color),
          (0, x.writeZeros)(e, 2));
      (0, x.writeUint16)(e, (o.opacityStops && o.opacityStops.length) || 0);
      for (let c of o.opacityStops || [])
        ((0, x.writeUint32)(e, Math.round((0, Ee.clamp)(c.location, 0, 1) * 4096)),
          (0, x.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, x.writeUint16)(e, Math.round((0, Ee.clamp)(c.opacity, 0, 1) * 255)));
      ((0, x.writeUint16)(e, 2),
        (0, x.writeUint16)(e, a),
        (0, x.writeUint16)(e, 32),
        (0, x.writeUint16)(e, o.gradientType === 'noise' ? 1 : 0),
        (0, x.writeUint32)(e, o.randomSeed || 0),
        (0, x.writeUint16)(e, o.addTransparency ? 1 : 0),
        (0, x.writeUint16)(e, o.restrictColors ? 1 : 0),
        (0, x.writeUint32)(
          e,
          Math.round(((i = o.roughness) !== null && i !== void 0 ? i : 1) * 4096)
        ));
      let s = kd.indexOf((r = o.colorModel) !== null && r !== void 0 ? r : 'rgb');
      (0, x.writeUint16)(e, s === -1 ? 3 : s);
      for (let c = 0; c < 4; c++)
        (0, x.writeUint16)(e, Math.round(((o.min && o.min[c]) || 0) * 32768));
      for (let c = 0; c < 4; c++)
        (0, x.writeUint16)(e, Math.round(((o.max && o.max[c]) || 0) * 32768));
      (0, x.writeZeros)(e, 4);
    }
  );
  function Jt(e) {
    return {
      c: (0, w.readInt16)(e),
      m: (0, w.readInt16)(e),
      y: (0, w.readInt16)(e),
      k: (0, w.readInt16)(e),
    };
  }
  function Qt(e, n) {
    let t = n || {};
    ((0, x.writeInt16)(e, t.c),
      (0, x.writeInt16)(e, t.m),
      (0, x.writeInt16)(e, t.y),
      (0, x.writeInt16)(e, t.k));
  }
  j(
    'selc',
    Ue('selective color'),
    (e, n) => {
      if ((0, w.readUint16)(e) !== 1) throw new Error('Invalid selc version');
      let t = (0, w.readUint16)(e) ? 'absolute' : 'relative';
      ((0, w.skipBytes)(e, 8),
        (n.adjustment = {
          type: 'selective color',
          mode: t,
          reds: Jt(e),
          yellows: Jt(e),
          greens: Jt(e),
          cyans: Jt(e),
          blues: Jt(e),
          magentas: Jt(e),
          whites: Jt(e),
          neutrals: Jt(e),
          blacks: Jt(e),
        }));
    },
    (e, n) => {
      let t = n.adjustment;
      ((0, x.writeUint16)(e, 1),
        (0, x.writeUint16)(e, t.mode === 'absolute' ? 1 : 0),
        (0, x.writeZeros)(e, 8),
        Qt(e, t.reds),
        Qt(e, t.yellows),
        Qt(e, t.greens),
        Qt(e, t.cyans),
        Qt(e, t.blues),
        Qt(e, t.magentas),
        Qt(e, t.whites),
        Qt(e, t.neutrals),
        Qt(e, t.blacks));
    }
  );
  j(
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
        (0, w.skipBytes)(e, t()));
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
  function wb(e) {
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
  j(
    'Txt2',
    me('engineData'),
    (e, n, t, i) => {
      let r = (0, w.readBytes)(e, t());
      n.engineData = (0, sd.fromByteArray)(r);
      let o = wb(i),
        a = (0, gs.parseEngineData)(r, e),
        c = (0, rb.decodeEngineData2)(a).ResourceDict.TextFrameSet;
      if (c)
        for (let l = 0; l < c.length; l++) {
          let f = o[l];
          c[l].path && f?.text && (f.text.textPath = c[l].path);
        }
    },
    (e, n) => {
      let t = (0, sd.toByteArray)(n.engineData);
      (0, x.writeBytes)(e, t);
    }
  );
  j(
    'FEid',
    me('filterEffectsMasks'),
    (e, n, t, i) => {
      let r = (0, w.readInt32)(e);
      if (r < 1 || r > 3) throw new Error(`Invalid filterEffects version ${r}`);
      for (n.filterEffectsMasks = []; t() > 8;) {
        if ((0, w.readUint32)(e)) throw new Error('filterEffects: 64 bit length is not supported');
        let o = (0, w.readUint32)(e),
          a = e.offset + o,
          s = (0, w.readPascalString)(e, 1),
          c = (0, w.readInt32)(e);
        if (c !== 1) throw new Error(`Invalid filterEffect version ${c}`);
        if ((0, w.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
        (0, w.readUint32)(e);
        let l = (0, w.readInt32)(e),
          f = (0, w.readInt32)(e),
          d = (0, w.readInt32)(e),
          u = (0, w.readInt32)(e),
          h = (0, w.readInt32)(e),
          p = (0, w.readInt32)(e),
          g = [];
        for (let m = 0; m < p + 2; m++)
          if ((0, w.readInt32)(e)) {
            if ((0, w.readUint32)(e))
              throw new Error('filterEffect: 64 bit length is not supported');
            let v = (0, w.readUint32)(e);
            if (!v) throw new Error('filterEffect: Empty channel');
            let y = (0, w.readUint16)(e);
            if (v - 2 > t()) throw new Error('filterEffect: Invalid channel length');
            let M = (0, w.readBytes)(e, v - 2);
            g.push({ compressionMode: y, data: M });
          } else g.push(void 0);
        if (
          (n.filterEffectsMasks.push({
            id: s,
            top: l,
            left: f,
            bottom: d,
            right: u,
            depth: h,
            colorMode: i.colorMode,
            channels: g,
          }),
          e.offset < a && (0, w.readUint8)(e))
        ) {
          let m = (0, w.readInt32)(e),
            _ = (0, w.readInt32)(e),
            v = (0, w.readInt32)(e),
            y = (0, w.readInt32)(e);
          if ((0, w.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
          let M = (0, w.readUint32)(e),
            O = (0, w.readUint16)(e);
          if (M - 2 > t()) throw new Error('filterEffect: Invalid extra channel length');
          let S = (0, w.readBytes)(e, M - 2);
          n.filterEffectsMasks[n.filterEffectsMasks.length - 1].extra = {
            top: m,
            left: _,
            bottom: v,
            right: y,
            compressionMode: O,
            data: S,
          };
        }
        e.offset = a;
        let b = o;
        for (; b % 4;) (e.offset++, b++);
      }
    },
    (e, n) => {
      (0, x.writeInt32)(e, 3);
      for (let t of n.filterEffectsMasks) {
        ((0, x.writeUint32)(e, 0), (0, x.writeUint32)(e, 0));
        let i = e.offset;
        ((0, x.writePascalString)(e, t.id, 1),
          (0, x.writeInt32)(e, 1),
          (0, x.writeUint32)(e, 0),
          (0, x.writeUint32)(e, 0));
        let r = e.offset;
        ((0, x.writeInt32)(e, t.top),
          (0, x.writeInt32)(e, t.left),
          (0, x.writeInt32)(e, t.bottom),
          (0, x.writeInt32)(e, t.right),
          (0, x.writeInt32)(e, t.depth));
        let o = Math.max(0, t.channels.length - 2);
        (0, x.writeInt32)(e, o);
        for (let c = 0; c < o + 2; c++) {
          let l = t.channels[c];
          ((0, x.writeInt32)(e, l ? 1 : 0),
            l &&
              ((0, x.writeUint32)(e, 0),
              (0, x.writeUint32)(e, l.data.length + 2),
              (0, x.writeUint16)(e, l.compressionMode),
              (0, x.writeBytes)(e, l.data)));
        }
        e.view.setUint32(r - 4, e.offset - r, !1);
        let a = t.extra;
        a &&
          ((0, x.writeUint8)(e, 1),
          (0, x.writeInt32)(e, a.top),
          (0, x.writeInt32)(e, a.left),
          (0, x.writeInt32)(e, a.bottom),
          (0, x.writeInt32)(e, a.right),
          (0, x.writeUint32)(e, 0),
          (0, x.writeUint32)(e, a.data.byteLength + 2),
          (0, x.writeUint16)(e, a.compressionMode),
          (0, x.writeBytes)(e, a.data));
        let s = e.offset - i;
        for (e.view.setUint32(i - 4, s, !1); s % 4;) ((0, x.writeZeros)(e, 1), s++);
      }
    }
  );
  vt('FXid', 'FEid');
  vt('FELS', 'FEid');
  vt('hue ', 'hue2');
  vt('plLd', 'PlLd');
  vt('abdd', 'artb');
  j(
    'FMsk',
    me('filterMask'),
    (e, n) => {
      n.filterMask = { colorSpace: (0, w.readColor)(e), opacity: (0, w.readUint16)(e) / 100 };
    },
    (e, n) => {
      var t;
      ((0, x.writeColor)(e, n.filterMask.colorSpace),
        (0, x.writeUint16)(
          e,
          Math.round(
            (0, Ee.clamp)((t = n.filterMask.opacity) !== null && t !== void 0 ? t : 1, 0, 1) * 100
          )
        ));
    }
  );
  j(
    'artd',
    e => e.artboards !== void 0,
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e),
        r = (n.artboards = { count: i['Cnt '] });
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
          (r.docDefaultNewArtboardBackgroundColor = (0, k.parseColor)(
            i.docDefaultNewArtboardBackgroundColor
          )),
        i.docDefaultNewArtboardBackgroundType !== void 0 &&
          (r.docDefaultNewArtboardBackgroundType = i.docDefaultNewArtboardBackgroundType),
        (0, w.skipBytes)(e, t()));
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
  function Ss(e) {
    return !!e.children;
  }
  function no(e) {
    return Object.keys(e)
      .map(n => e[n])
      .some(n => Array.isArray(n) && n.length > 1);
  }
  j(
    'lfx2',
    e => e.effects !== void 0 && !Ss(e) && !no(e.effects),
    (e, n, t) => {
      if ((0, w.readUint32)(e) !== 0) throw new Error('Invalid lfx2 version');
      let r = (0, k.readVersionAndDescriptor)(e);
      ((n.effects = (0, k.parseEffects)(r, e)), (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = (0, k.serializeEffects)(n.effects, e, !0);
      ((0, x.writeUint32)(e, 0), (0, k.writeVersionAndDescriptor)(e, '', 'null', t));
    }
  );
  j(
    'cinf',
    me('compositorUsed'),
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
        (0, w.skipBytes)(e, t()));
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
  j(
    'extn',
    e => e.generatorSettings !== void 0 && ys(e),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      (i.generatorSettings && (n.generatorSettings = vs(i.generatorSettings)),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      (0, k.writeVersionAndDescriptor)(e, '', 'null', Dd(n.generatorSettings));
    }
  );
  j(
    'extd',
    () => !1,
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e);
      (i.generatorSettings &&
        n.generatorSettings === void 0 &&
        (n.generatorSettings = vs(i.generatorSettings)),
        (0, w.skipBytes)(e, t()));
    },
    () => {}
  );
  j(
    'frgb',
    me('framedGroup'),
    (e, n, t) => {
      let i = (0, k.readVersionAndDescriptor)(e),
        r = i.framedGroupRect;
      ((n.framedGroup = {
        rect: { top: r['Top '], left: r.Left, bottom: r.Btom, right: r.Rght },
        type: i.framedGroupType,
      }),
        i.LockPPI !== void 0 && (n.framedGroup.lockPPI = i.LockPPI),
        i.PreferredResolution !== void 0 &&
          (n.framedGroup.preferredResolution = i.PreferredResolution),
        i.SavedIteratedName !== void 0 && (n.framedGroup.savedIteratedName = i.SavedIteratedName),
        (0, w.skipBytes)(e, t()));
    },
    (e, n) => {
      let t = n.framedGroup,
        i = t.rect,
        r = {
          framedGroupRect: {
            _name: '',
            _classID: 'classFloatRect',
            'Top ': i.top,
            Left: i.left,
            Btom: i.bottom,
            Rght: i.right,
          },
          framedGroupType: t.type,
        };
      (t.lockPPI !== void 0 && (r.LockPPI = t.lockPPI),
        t.preferredResolution !== void 0 && (r.PreferredResolution = t.preferredResolution),
        t.savedIteratedName !== void 0 && (r.SavedIteratedName = t.savedIteratedName),
        (0, k.writeVersionAndDescriptor)(e, '', 'framedGroup', r));
    }
  );
  j(
    'anFX',
    me('animationEffects'),
    (e, n, t) => {
      n.animationEffects = (0, w.readBytes)(e, t());
    },
    (e, n) => {
      (0, x.writeBytes)(e, n.animationEffects);
    }
  );
  j(
    'PxSD',
    me('pixelSourceData'),
    (e, n, t) => {
      for (n.pixelSourceData = []; t() >= 8;) {
        let i = Qr(e);
        if (i > t()) throw new Error('Invalid PxSD data length');
        ((0, w.consumeMemory)(e, w.NODE_COST), n.pixelSourceData.push((0, w.readBytes)(e, i)));
      }
      (0, w.skipBytes)(e, t());
    },
    (e, n) => {
      for (let t of n.pixelSourceData)
        ((0, x.writeUint32)(e, 0), (0, x.writeUint32)(e, t.byteLength), (0, x.writeBytes)(e, t));
    }
  );
  j(
    'iOpa',
    me('fillOpacity'),
    (e, n) => {
      ((n.fillOpacity = (0, w.readUint8)(e) / 255), (0, w.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, x.writeUint8)(e, Math.round((0, Ee.clamp)(n.fillOpacity, 0, 1) * 255)),
        (0, x.writeZeros)(e, 3));
    }
  );
  j(
    'brst',
    me('channelBlendingRestrictions'),
    (e, n, t) => {
      for (n.channelBlendingRestrictions = []; t() >= 4;)
        ((0, w.consumeMemory)(e, 8), n.channelBlendingRestrictions.push((0, w.readInt32)(e)));
    },
    (e, n) => {
      for (let t of n.channelBlendingRestrictions) (0, x.writeInt32)(e, t);
    }
  );
  j(
    'tsly',
    me('transparencyShapesLayer'),
    (e, n) => {
      ((n.transparencyShapesLayer = !!(0, w.readUint8)(e)), (0, w.skipBytes)(e, 3));
    },
    (e, n) => {
      ((0, x.writeUint8)(e, n.transparencyShapesLayer ? 1 : 0), (0, x.writeZeros)(e, 3));
    }
  );
});
var Yn = ge(we => {
  'use strict';
  Object.defineProperty(we, '__esModule', { value: !0 });
  we.createWriter = xb;
  we.getWriterBuffer = kb;
  we.getWriterBufferNoCopy = Ib;
  we.writeUint8 = Se;
  we.writeInt16 = mn;
  we.writeUint16 = ae;
  we.writeUint16LE = Nd;
  we.writeInt32 = Ne;
  we.writeInt32LE = Mb;
  we.writeUint32 = _e;
  we.writeFloat32 = Cb;
  we.writeFloat64 = Ms;
  we.writeFixedPoint32 = Ob;
  we.writeFixedPointPath32 = Ab;
  we.writeBytes = Qi;
  we.writeZeros = ci;
  we.writeSignature = en;
  we.writeAsciiString = Db;
  we.writePascalString = oo;
  we.writeUnicodeStringWithoutLength = Vd;
  we.writeUnicodeStringWithoutLengthLE = Fb;
  we.writeUnicodeString = Gd;
  we.writeUnicodeStringWithPadding = Eb;
  we.getRLEChannelBound = ao;
  we.writeUint64 = $d;
  we.writeSection = et;
  we.writePsd = Ub;
  we.writeColor = qb;
  we.writePattern = Yb;
  var de = At(),
    _b = vr(),
    Td = ji(),
    Sb = Pa(),
    ro = pt();
  function xb(e = 4096) {
    let n = new ArrayBuffer(e),
      t = new DataView(n);
    return { buffer: n, view: t, offset: 0, tempBuffer: void 0, log: console.log };
  }
  function kb(e) {
    return e.buffer.slice(0, e.offset);
  }
  function Ib(e) {
    return new Uint8Array(e.buffer, 0, e.offset);
  }
  function Se(e, n) {
    let t = tn(e, 1);
    e.view.setUint8(t, n);
  }
  function mn(e, n) {
    let t = tn(e, 2);
    e.view.setInt16(t, n, !1);
  }
  function ae(e, n) {
    let t = tn(e, 2);
    e.view.setUint16(t, n, !1);
  }
  function Nd(e, n) {
    let t = tn(e, 2);
    e.view.setUint16(t, n, !0);
  }
  function Ne(e, n) {
    let t = tn(e, 4);
    e.view.setInt32(t, n, !1);
  }
  function Mb(e, n) {
    let t = tn(e, 4);
    e.view.setInt32(t, n, !0);
  }
  function _e(e, n) {
    let t = tn(e, 4);
    e.view.setUint32(t, n, !1);
  }
  function Cb(e, n) {
    let t = tn(e, 4);
    e.view.setFloat32(t, n, !1);
  }
  function Ms(e, n) {
    let t = tn(e, 8);
    e.view.setFloat64(t, n, !1);
  }
  function Ob(e, n) {
    Ne(e, n * 65536);
  }
  function Ab(e, n) {
    Ne(e, n * (1 << 24));
  }
  function Qi(e, n) {
    n &&
      (Ds(e, e.offset + n.length),
      new Uint8Array(e.buffer).set(n, e.offset),
      (e.offset += n.length));
  }
  function ci(e, n) {
    for (let t = 0; t < n; t++) Se(e, 0);
  }
  function en(e, n) {
    if (n.length !== 4) throw new Error(`Invalid signature: '${n}'`);
    for (let t = 0; t < 4; t++) Se(e, n.charCodeAt(t));
  }
  function Db(e, n) {
    for (let t = 0; t < n.length; t++) Se(e, n.charCodeAt(t));
  }
  function oo(e, n, t) {
    let i = n.length;
    if (i > 255) throw new Error('String too long');
    Se(e, i);
    for (let r = 0; r < i; r++) {
      let o = n.charCodeAt(r);
      Se(e, o < 128 ? o : 63);
    }
    for (; ++i % t;) Se(e, 0);
  }
  function Vd(e, n) {
    for (let t = 0; t < n.length; t++) ae(e, n.charCodeAt(t));
  }
  function Fb(e, n) {
    for (let t = 0; t < n.length; t++) Nd(e, n.charCodeAt(t));
  }
  function Gd(e, n) {
    (_e(e, n.length), Vd(e, n));
  }
  function Eb(e, n) {
    _e(e, n.length + 1);
    for (let t = 0; t < n.length; t++) ae(e, n.charCodeAt(t));
    ae(e, 0);
  }
  function ao(e, n, t) {
    return n * ((t ? 4 : 2) + e + Math.ceil(e / 128));
  }
  function Os(e = [], n) {
    let t = 0;
    for (let i of e) {
      for (let r of [i, i.mask, i.realMask])
        if (r) {
          let { width: o, height: a } = Fs(r);
          t = Math.max(t, ao(o, a, n));
        }
      i.children && (t = Math.max(t, Os(i.children, n)));
    }
    return t;
  }
  function $d(e, n) {
    (_e(e, Math.floor(n / 4294967296)), _e(e, n >>> 0));
  }
  function et(e, n, t, i = !1, r = !1) {
    let o = e.offset;
    (r && _e(e, 0), _e(e, 0));
    let a = e.offset;
    t();
    let s = e.offset - a,
      c = s;
    for (; c % n;) (Se(e, 0), c++);
    if ((i && (s = c), r))
      (e.view.setUint32(o, Math.floor(s / 4294967296), !1), e.view.setUint32(o + 4, s >>> 0, !1));
    else {
      if (s > 4294967295) throw new Error('Section too large, use PSB format instead');
      e.view.setUint32(o, s, !1);
    }
  }
  function xs(e, n) {
    let t = e && e.data.BYTES_PER_ELEMENT;
    if (t !== void 0 && t !== 1 && t !== 2 && !(e.data instanceof Float32Array))
      throw new Error(
        `${n} has incorrect bitDepth (only Uint8Array, Uint8ClampedArray, Uint16Array and Float32Array data is supported for writing)`
      );
  }
  var Lb = { 0: [1], 1: [8, 16, 32], 2: [8], 3: [8, 16, 32], 4: [8, 16] },
    ks = {
      0: 'Bitmap',
      1: 'Grayscale',
      2: 'Indexed',
      3: 'RGB',
      4: 'CMYK',
      7: 'Multichannel',
      8: 'Duotone',
      9: 'Lab',
    };
  function Hd(e) {
    return e === 3 ? 3 : e === 4 ? 4 : 1;
  }
  var Pb = [
    104, 100, 114, 116, 0, 0, 0, 3, 62, 107, 133, 31, 0, 0, 0, 2, 0, 0, 0, 7, 0, 76, 0, 105, 0, 110,
    0, 101, 0, 97, 0, 114, 0, 0, 0, 2, 0, 2, 0, 0, 0, 0, 0, 255, 0, 255, 1, 1, 0, 0, 0, 0, 0, 0, 0,
    0, 65, 128, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 63, 128, 0, 0, 104, 100, 114, 97, 0, 0, 0, 6, 0, 0, 0,
    0, 65, 160, 0, 0, 65, 240, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 63, 128, 0, 0, 0, 0, 0, 0, 0, 0,
  ];
  function Xd(e) {
    var n, t, i;
    ((n = e.children) === null || n === void 0 || n.forEach(Xd),
      xs(e.imageData, 'imageData'),
      'mask' in e &&
        xs((t = e.mask) === null || t === void 0 ? void 0 : t.imageData, 'mask imageData'),
      'realMask' in e &&
        xs((i = e.realMask) === null || i === void 0 ? void 0 : i.imageData, 'realMask imageData'));
  }
  function Ub(e, n, t = {}) {
    var i, r, o, a;
    if (!(+n.width > 0 && +n.height > 0)) throw new Error('Invalid document size');
    if ((n.width > 3e4 || n.height > 3e4) && !t.psb)
      throw new Error('Document size is too large (max is 30000x30000, use PSB format instead)');
    let s = (i = n.colorMode) !== null && i !== void 0 ? i : 3,
      c = (r = n.bitsPerChannel) !== null && r !== void 0 ? r : s === 0 ? 1 : 8,
      l = Lb[s];
    if (!l)
      throw new Error(
        `${(o = ks[s]) !== null && o !== void 0 ? o : s} color mode is not supported for writing`
      );
    if (l.indexOf(c) === -1)
      throw new Error(`bitsPerChannel ${c} is not supported for writing in ${ks[s]} color mode`);
    let f = s !== 0 && s !== 2;
    if (!f && !((a = n.children) === null || a === void 0) && a.length)
      throw new Error(`Layers are not supported in ${ks[s]} color mode`);
    if (s === 2 && !n.palette) throw new Error('Missing color palette for Indexed color mode');
    (t.log && (e.log = t.log), t.logMissingFeatures && (e.logMissingFeatures = !0));
    let d = [];
    (qd(d, n.children), !d.length && f && d.push({}), Xd(n));
    let u = Object.assign({}, n.imageResources),
      h = Object.assign(Object.assign({}, t), {
        layerIds: new Set(),
        layerToId: new Map(),
        colorMode: s,
        bitsPerChannel: c,
      }),
      p = c === 16 || c === 32;
    h.generateThumbnail && (u.thumbnail = Hb(n));
    let g = n.imageData;
    if (
      (!g &&
        n.canvas &&
        (g = n.canvas.getContext('2d').getImageData(0, 0, n.canvas.width, n.canvas.height)),
      !g && n.rawCompositeData && (g = (0, ro.getCompositeImageData)(n)),
      g && (n.width !== g.width || n.height !== g.height))
    )
      throw new Error('Document canvas must have the same size as document');
    let b = !!g && f && (0, de.hasAlpha)(g);
    if (
      ((e.tempBuffer = new Uint8Array(Os(n.children, !!t.psb))),
      en(e, '8BPS'),
      ae(e, t.psb ? 2 : 1),
      ci(e, 6),
      ae(e, Hd(s) + (b ? 1 : 0)),
      _e(e, n.height),
      _e(e, n.width),
      ae(e, c),
      ae(e, s),
      et(e, 1, () => {
        var m, _, v, y, M, O;
        if (s === 2) {
          let S = n.palette;
          for (let I = 0; I < 256; I++)
            Se(
              e,
              (_ = (m = S[I]) === null || m === void 0 ? void 0 : m.r) !== null && _ !== void 0
                ? _
                : 0
            );
          for (let I = 0; I < 256; I++)
            Se(
              e,
              (y = (v = S[I]) === null || v === void 0 ? void 0 : v.g) !== null && y !== void 0
                ? y
                : 0
            );
          for (let I = 0; I < 256; I++)
            Se(
              e,
              (O = (M = S[I]) === null || M === void 0 ? void 0 : M.b) !== null && O !== void 0
                ? O
                : 0
            );
        } else c === 32 && Qi(e, new Uint8Array(Pb));
      }),
      (u.layersGroup = d.map(m => m.linkGroup || 0)),
      (u.layerGroupsEnabledId = d.map(m => (m.linkGroupEnabled == !1 ? 0 : 1))),
      et(e, 1, () => {
        for (let m of Sb.resourceHandlers) {
          let _ = m.has(u),
            v = _ === !1 ? 0 : _ === !0 ? 1 : _;
          for (let y = 0; y < v; y++) {
            let M = m.keyCount > 1 ? m.key + y : m.key,
              O = m.name ? m.name(u, y) : '';
            (en(e, '8BIM'), ae(e, M), oo(e, O, 2), et(e, 2, () => m.write(e, u, y, n)));
          }
        }
      }),
      et(
        e,
        2,
        () => {
          (p || !f ? et(e, 4, () => {}, !0, h.psb) : jb(e, d, n, b, h),
            Gb(e, n.globalLayerMaskInfo),
            p &&
              (b && Rd(e, c === 16 ? 'Mt16' : 'Mt32', !!h.psb, () => {}),
              Rd(e, c === 16 ? 'Lr16' : 'Lr32', !!h.psb, () => {
                Wd(e, d, n, b, h);
              })),
            Kd(e, n, n, h));
        },
        void 0,
        !!h.psb
      ),
      (e.tempBuffer = void 0),
      s === 3 && c === 8 && (!g || so(g)))
    ) {
      ae(e, 1);
      let m = b ? [0, 1, 2, 3] : [0, 1, 2],
        _ = zb(g, n.width, n.height, b),
        v = m.length * ao(_.width, _.height, !!t.psb);
      Ds(e, e.offset + v);
      let y = new Uint8Array(e.buffer, e.offset, v);
      e.offset += (0, de.writeDataRLE)(y, _, m, !!t.psb).length;
    } else Tb(e, n, g, s, c, b, !!t.psb);
  }
  function Rd(e, n, t, i) {
    (en(e, t ? '8B64' : '8BIM'), en(e, n), et(e, 4, i, !1, t));
  }
  function so(e) {
    return e.data.BYTES_PER_ELEMENT === 1;
  }
  function As(e, n, t, i) {
    let { data: r, width: o, height: a } = e,
      s = o * a,
      c = r instanceof Float32Array,
      l = c ? 1 : r instanceof Uint16Array ? 65535 : 255,
      f = t === 32,
      d = f ? 1 : t === 16 ? 65535 : 255,
      u = Hd(n),
      h = () => (f ? new Float32Array(s) : t === 16 ? new Uint16Array(s) : new Uint8Array(s)),
      p = [];
    for (let O = 0; O < u; O++) p.push(h());
    let g = h(),
      b = O => (c ? Math.pow((0, de.clamp)(O, 0, 1), 1 / 2.2) : O / l),
      m = O => (f ? Math.pow(O, 2.2) : Math.round((0, de.clamp)(O, 0, 1) * d)),
      _ = c === f && l === d,
      v = O => (_ ? (f ? O : Math.round(O)) : m(b(O))),
      y = O => (_ ? O : f ? O / l : Math.round((0, de.clamp)(O / l, 0, 1) * d)),
      M = [0, 0, 0, 0];
    for (let O = 0, S = 0; O < s; O++, S += 4) {
      let I = r[S + 3],
        C = y(I);
      g[O] = C;
      let F = i && I !== l && I > 0 ? (0, de.clamp)(I / l, 0, 1) : 1;
      if (n === 4) {
        (0, de.rgbToCmykValues)(b(r[S]), b(r[S + 1]), b(r[S + 2]), M);
        for (let L = 0; L < 4; L++) p[L][O] = Math.round((1 - (0, de.clamp)(M[L] * F, 0, 1)) * d);
      } else
        for (let L = 0; L < u; L++) {
          let R;
          if (n === 3) R = v(r[S + L]);
          else {
            let z = r[S],
              V = r[S + 1],
              G = r[S + 2];
            R = v(z === V && V === G ? z : 0.299 * z + 0.587 * V + 0.114 * G);
          }
          (F !== 1 && (R = f ? R * F + 1 - F : Math.round(R * F + d * (1 - F))), (p[L][O] = R));
        }
    }
    return { colors: p, alpha: g };
  }
  function Zd(e, n, t, i) {
    return e instanceof Uint8Array
      ? i.compress
        ? { data: (0, _b.deflate)(e), compression: 2 }
        : { data: (0, de.writeDataRLEBytes)(e, n, t, !!i.psb), compression: 1 }
      : { data: (0, de.writeDataZipWithPrediction)(e, n, t), compression: 3 };
  }
  function Tb(e, n, t, i, r, o, a) {
    var s;
    let { width: c, height: l } = n,
      f = t ?? { data: new Uint8Array(c * l * 4), width: c, height: l },
      d = [];
    if (i === 0 || i === 2) {
      let u =
          i === 0
            ? Rb(f)
            : Bb(
                f,
                n.palette,
                (s = n.imageResources) === null || s === void 0 ? void 0 : s.transparencyIndex
              ),
        h = i === 0 ? Math.ceil(c / 8) : c;
      i === 0 ? (ae(e, 0), d.push(u)) : (ae(e, 1), d.push((0, de.writeDataRLEBytes)(u, h, l, a)));
    } else {
      let { colors: u, alpha: h } = As(f, i, r, o),
        p = o ? [...u, h] : u;
      if (r === 8) {
        let g = p.map(m => (0, de.writeDataRLEBytes)(m, c, l, a)),
          b = l * (a ? 4 : 2);
        ae(e, 1);
        for (let m of g) d.push(m.subarray(0, b));
        for (let m of g) d.push(m.subarray(b));
      } else {
        ae(e, 0);
        for (let g of p) d.push((0, de.planarToBytes)(g));
      }
    }
    for (let u of d) Qi(e, u);
  }
  function Rb({ data: e, width: n, height: t }) {
    let i = Math.ceil(n / 8),
      r = new Uint8Array(i * t),
      o = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255;
    for (let a = 0, s = 0; a < t; a++)
      for (let c = 0; c < n; c++, s += 4) {
        let l = e[s + 3] / o;
        ((0.299 * e[s] + 0.587 * e[s + 1] + 0.114 * e[s + 2]) / o) * l + (1 - l) < 0.5 &&
          (r[a * i + (c >> 3)] |= 128 >> (c & 7));
      }
    return r;
  }
  function Bb({ data: e, width: n, height: t }, i, r) {
    let o = n * t,
      a = new Uint8Array(o),
      s = e instanceof Uint16Array ? 8 : 0,
      c = new Map();
    for (let l = 0; l < i.length && l < 256; l++) {
      let f = (i[l].r << 16) | (i[l].g << 8) | i[l].b;
      l !== r && !c.has(f) && c.set(f, l);
    }
    for (let l = 0, f = 0; l < o; l++, f += 4) {
      let d = _ =>
          e instanceof Float32Array
            ? Math.round(Math.pow((0, de.clamp)(_, 0, 1), 0.45454545454545453) * 255)
            : _ >>> s,
        u = e instanceof Float32Array ? e[f + 3] * 255 : e[f + 3] >>> s;
      if (r !== void 0 && r >= 0 && u < 128) {
        a[l] = r;
        continue;
      }
      let h = d(e[f]),
        p = d(e[f + 1]),
        g = d(e[f + 2]),
        b = (h << 16) | (p << 8) | g,
        m = c.get(b);
      if (m === void 0) {
        let _ = 1 / 0;
        m = 0;
        for (let v = 0; v < i.length && v < 256; v++) {
          if (v === r) continue;
          let y = i[v].r - h,
            M = i[v].g - p,
            O = i[v].b - g,
            S = y * y + M * M + O * O;
          S < _ && ((_ = S), (m = v));
        }
        c.set(b, m);
      }
      a[l] = m;
    }
    return a;
  }
  function zb(e, n, t, i) {
    if (!e) return { data: new Uint8Array(n * t * 4), width: n, height: t };
    let r = n * t * 4,
      o = e.data,
      a;
    if (i)
      for (let s = 0; s < r; s += 4) {
        let c = o[s + 3];
        if (c != 0 && c != 255) {
          a || (a = new Uint8Array(o.buffer, o.byteOffset, r).slice());
          let l = c / 255,
            f = 255 * (1 - l);
          ((a[s + 0] = o[s + 0] * l + f),
            (a[s + 1] = o[s + 1] * l + f),
            (a[s + 2] = o[s + 2] * l + f));
        }
      }
    return a ? { data: a, width: n, height: t } : e;
  }
  function jb(e, n, t, i, r) {
    et(e, 4, () => Wd(e, n, t, i, r), !0, r.psb);
  }
  function Wd(e, n, t, i, r) {
    var o;
    mn(e, i ? -n.length : n.length);
    let a = n.map((s, c) => Xb(e, s, c === 0, r));
    for (let s of a) {
      let { layer: c, top: l, left: f, bottom: d, right: u, channels: h } = s;
      (Ne(e, l), Ne(e, f), Ne(e, d), Ne(e, u), ae(e, h.length));
      for (let g of h) (mn(e, g.id), r.psb ? $d(e, g.length) : _e(e, g.length));
      (en(e, '8BIM'),
        en(e, de.fromBlendMode[c.blendMode] || 'norm'),
        Se(
          e,
          Math.round((0, de.clamp)((o = c.opacity) !== null && o !== void 0 ? o : 1, 0, 1) * 255)
        ),
        Se(e, c.clipping ? 1 : 0));
      let p = 8;
      (c.transparencyProtected && (p |= 1),
        c.hidden && (p |= 2),
        (c.vectorMask || (c.sectionDivider && c.sectionDivider.type !== 0) || c.adjustment) &&
          (p |= 16),
        c.effectsOpen && (p |= 32),
        Se(e, p),
        Se(e, 0),
        et(e, 1, () => {
          (Nb(e, c, s), Vb(e, c), oo(e, (c.name || '').substring(0, 255), 4), Kd(e, c, t, r));
        }));
    }
    for (let s of a) for (let c of s.channels) (ae(e, c.compression), c.data && Qi(e, c.data));
  }
  function Cs(e) {
    return e.mask ? { mask: e.mask, realMask: e.realMask } : { mask: e.realMask, realMask: void 0 };
  }
  function Nb(e, n, t) {
    let { mask: i, realMask: r } = Cs(n);
    et(
      e,
      4,
      () => {
        if (!i && !r) return;
        let o = 0,
          a = 0,
          s = 0;
        i &&
          (i.userMaskDensity !== void 0 && (o |= 1),
          i.userMaskFeather !== void 0 && (o |= 2),
          i.vectorMaskDensity !== void 0 && (o |= 4),
          i.vectorMaskFeather !== void 0 && (o |= 8),
          i.disabled && (a |= 2),
          i.positionRelativeToLayer && (a |= 1),
          i.fromVectorData && (a |= 8),
          o && (a |= 16));
        let c = t.mask || {};
        if (
          (Ne(e, c.top || 0),
          Ne(e, c.left || 0),
          Ne(e, c.bottom || 0),
          Ne(e, c.right || 0),
          Se(e, (i && i.defaultColor) || 0),
          Se(e, a),
          r)
        ) {
          (r.disabled && (s |= 2),
            r.positionRelativeToLayer && (s |= 1),
            r.fromVectorData && (s |= 8));
          let l = t.realMask || {};
          (Se(e, s),
            Se(e, r.defaultColor || 0),
            Ne(e, l.top || 0),
            Ne(e, l.left || 0),
            Ne(e, l.bottom || 0),
            Ne(e, l.right || 0));
        }
        o &&
          i &&
          (Se(e, o),
          i.userMaskDensity !== void 0 && Se(e, Math.round(i.userMaskDensity * 255)),
          i.userMaskFeather !== void 0 && Ms(e, i.userMaskFeather),
          i.vectorMaskDensity !== void 0 && Se(e, Math.round(i.vectorMaskDensity * 255)),
          i.vectorMaskFeather !== void 0 && Ms(e, i.vectorMaskFeather));
      },
      !0
    );
  }
  function io(e, n) {
    (Se(e, n[0]), Se(e, n[1]), Se(e, n[2]), Se(e, n[3]));
  }
  function Vb(e, n) {
    et(e, 1, () => {
      let t = n.blendingRanges;
      if (t) {
        (io(e, t.compositeGrayBlendSource), io(e, t.compositeGraphBlendDestinationRange));
        for (let i of t.ranges) (io(e, i.sourceRange), io(e, i.destRange));
      }
    });
  }
  function Gb(e, n) {
    et(e, 1, () => {
      n &&
        (ae(e, n.overlayColorSpace),
        ae(e, n.colorSpace1),
        ae(e, n.colorSpace2),
        ae(e, n.colorSpace3),
        ae(e, n.colorSpace4),
        ae(e, Math.round((0, de.clamp)(n.opacity, 0, 1) * 100)),
        Se(e, n.kind),
        ci(e, 3));
    });
  }
  function Kd(e, n, t, i) {
    for (let r of Td.infoHandlers) {
      let o = r.key;
      if (
        !(o === 'Txt2' && i.invalidateTextLayers) &&
        (o === 'vmsk' && Td.infoHandlersMap.vscg.has(n) && (o = 'vsms'), r.has(n))
      ) {
        let a = i.psb && de.largeAdditionalInfoKeys.indexOf(o) !== -1,
          s = o !== 'Txt2' && o !== 'cinf' && o !== 'extn' && o !== 'CAI ' && o !== 'OCIO',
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
        (en(e, a ? '8B64' : '8BIM'),
          en(e, o),
          et(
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
  function qd(e, n) {
    if (n)
      for (let t of n) {
        if (t.children && t.canvas)
          throw new Error("Invalid layer, cannot have both 'canvas' and 'children' properties");
        if (t.children && t.imageData)
          throw new Error("Invalid layer, cannot have both 'imageData' and 'children' properties");
        t.children
          ? (e.push({ name: '</Layer group>', sectionDivider: { type: 3 } }),
            qd(e, t.children),
            e.push(
              Object.assign(Object.assign({}, t), {
                blendMode: t.blendMode === 'pass through' ? 'normal' : t.blendMode,
                sectionDivider: {
                  type: t.opened === !1 ? 2 : 1,
                  key: de.fromBlendMode[t.blendMode] || 'pass',
                  subType: 0,
                },
              })
            ))
          : e.push(Object.assign({}, t));
      }
  }
  function $b(e, n) {
    let t = Math.max(e.buffer.byteLength * 2, n),
      i = new ArrayBuffer(t),
      r = new Uint8Array(i),
      o = new Uint8Array(e.buffer);
    (r.set(o), (e.buffer = i), (e.view = new DataView(e.buffer)));
  }
  function Ds(e, n) {
    n > e.buffer.byteLength && $b(e, n);
  }
  function tn(e, n) {
    let t = e.offset;
    return (Ds(e, (e.offset += n)), t);
  }
  function Hb(e) {
    let n = (0, de.createCanvas)(10, 10),
      t = 1;
    e.width > e.height
      ? ((n.width = 160),
        (n.height = Math.max(1, Math.floor(e.height * (n.width / e.width)))),
        (t = n.width / e.width))
      : ((n.height = 160),
        (n.width = Math.max(1, Math.floor(e.width * (n.height / e.height)))),
        (t = n.height / e.height));
    let i = n.getContext('2d');
    return (
      i.scale(t, t),
      e.imageData
        ? i.drawImage((0, de.imageDataToCanvas)(e.imageData), 0, 0)
        : e.canvas && i.drawImage(e.canvas, 0, 0),
      n
    );
  }
  function Bd(e, n, t, i, r) {
    var o;
    let a = t.top | 0,
      s = t.left | 0,
      c = t.right | 0,
      l = t.bottom | 0,
      { width: f, height: d } = Fs(t),
      u = t.imageData;
    if (
      (!u && t.canvas && f && d && (u = t.canvas.getContext('2d').getImageData(0, 0, f, d)),
      u && (u.width !== f || u.height !== d))
    )
      throw new Error('Invalid imageData dimentions');
    ((c = s + f), (l = a + d));
    let h,
      p,
      g = (o = i.bitsPerChannel) !== null && o !== void 0 ? o : 8;
    if (!u) ((h = new Uint8Array(0)), (p = 1));
    else if (g !== 8 || !so(u)) {
      let { colors: b } = As(u, 3, g, !1);
      ({ data: h, compression: p } = Zd(b[0], f, d, i));
    } else
      i.compress
        ? ((h = (0, de.writeDataZipWithoutPrediction)(u, [0])), (p = 2))
        : ((h = (0, de.writeDataRLE)(e, u, [0], !!i.psb).slice()), (p = 1));
    (n.channels.push({ id: r ? -3 : -2, compression: p, data: h, length: 2 + h.length }),
      (n[r ? 'realMask' : 'mask'] = { top: a, left: s, right: c, bottom: l }));
  }
  function Is(e) {
    return e
      ? { top: e.top || 0, left: e.left || 0, right: e.right || 0, bottom: e.bottom || 0 }
      : void 0;
  }
  function Xb(e, n, t, i) {
    var r, o;
    let a = n;
    if (n.rawData) {
      let { colorMode: d, bitsPerChannel: u, large: h } = n.rawData,
        p = i;
      if (
        h === !!i.psb &&
        d === ((r = p.colorMode) !== null && r !== void 0 ? r : 3) &&
        u === ((o = p.bitsPerChannel) !== null && o !== void 0 ? o : 8)
      ) {
        let { mask: b, realMask: m } = Cs(n);
        return Object.assign(
          Object.assign(
            {
              layer: n,
              channels: n.rawData.channels.map(_ => {
                var v, y;
                return Object.assign(Object.assign({}, _), {
                  length:
                    2 +
                    ((y = (v = _.data) === null || v === void 0 ? void 0 : v.byteLength) !== null &&
                    y !== void 0
                      ? y
                      : 0),
                });
              }),
            },
            Is(n)
          ),
          { mask: Is(b), realMask: Is(m) }
        );
      }
      a = Object.assign(Object.assign({}, n), {
        rawData: void 0,
        canvas: void 0,
        imageData: (0, ro.getLayerImageData)(n),
        mask:
          n.mask &&
          Object.assign(Object.assign({}, n.mask), {
            canvas: void 0,
            imageData: (0, ro.getLayerMaskImageData)(n),
          }),
        realMask:
          n.realMask &&
          Object.assign(Object.assign({}, n.realMask), {
            canvas: void 0,
            imageData: (0, ro.getLayerRealMaskImageData)(n),
          }),
      });
      let g = Os([Object.assign(Object.assign({}, a), { children: void 0 })], !!i.psb);
      e.tempBuffer.byteLength < g && (e.tempBuffer = new Uint8Array(g));
    }
    let s = e.tempBuffer,
      { mask: c, realMask: l } = Cs(a),
      f = Wb(s, a, t, i);
    return (c && Bd(s, f, c, i, !1), l && Bd(s, f, l, i, !0), (f.layer = n), f);
  }
  function Fs({ canvas: e, imageData: n }) {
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
  function Zb(e, n, t, i, r) {
    let o = so(e)
        ? (0, de.createImageData)(i, r)
        : { width: i, height: r, data: new e.data.constructor(i * r * 4) },
      a = e.data,
      s = o.data;
    for (let c = 0; c < r; c++)
      for (let l = 0; l < i; l++) {
        let f = (l + n + (c + t) * e.width) * 4,
          d = (l + c * i) * 4;
        ((s[d] = a[f]), (s[d + 1] = a[f + 1]), (s[d + 2] = a[f + 2]), (s[d + 3] = a[f + 3]));
      }
    return o;
  }
  function Wb(e, n, t, i) {
    var r, o;
    let a = n.top | 0,
      s = n.left | 0,
      c = n.right | 0,
      l = n.bottom | 0,
      f = [
        { id: -1, compression: 0, data: void 0, length: 2 },
        { id: 0, compression: 0, data: void 0, length: 2 },
        { id: 1, compression: 0, data: void 0, length: 2 },
        { id: 2, compression: 0, data: void 0, length: 2 },
      ],
      { width: d, height: u } = Fs(n);
    if (!(n.canvas || n.imageData) || !d || !u)
      return (
        (n.right === void 0 || c > s) && (c = s),
        (n.bottom === void 0 || l > a) && (l = a),
        { layer: n, top: a, left: s, right: c, bottom: l, channels: f }
      );
    ((c = s + d), (l = a + u));
    let h = n.imageData || n.canvas.getContext('2d').getImageData(0, 0, d, u);
    if (i.trimImageData) {
      let m = Kb(h);
      if (m.left !== 0 || m.top !== 0 || m.right !== h.width || m.bottom !== h.height) {
        if (
          ((s += m.left),
          (a += m.top),
          (c -= h.width - m.right),
          (l -= h.height - m.bottom),
          (d = c - s),
          (u = l - a),
          !d || !u)
        )
          return { layer: n, top: a, left: s, right: c, bottom: l, channels: f };
        h = Zb(h, m.left, m.top, d, u);
      }
    }
    let p = [0, 1, 2];
    (!t || i.noBackground || n.mask || (0, de.hasAlpha)(h)) && p.unshift(-1);
    let g = (r = i.colorMode) !== null && r !== void 0 ? r : 3,
      b = (o = i.bitsPerChannel) !== null && o !== void 0 ? o : 8;
    if (g !== 3 || b !== 8 || !so(h)) {
      let { colors: m, alpha: _ } = As(h, g, b, !1),
        v = p[0] === -1 ? [-1] : [];
      for (let y = 0; y < m.length; y++) v.push(y);
      return (
        (f = v.map(y => {
          let { data: M, compression: O } = Zd(y === -1 ? _ : m[y], d, u, i);
          return { id: y, compression: O, data: M, length: 2 + M.length };
        })),
        { layer: n, top: a, left: s, right: c, bottom: l, channels: f }
      );
    }
    return (
      (f = p.map(m => {
        let _ = (0, de.offsetForChannel)(m, !1),
          v,
          y;
        return (
          i.compress
            ? ((v = (0, de.writeDataZipWithoutPrediction)(h, [_])), (y = 2))
            : ((v = (0, de.writeDataRLE)(e, h, [_], !!i.psb).slice()), (y = 1)),
          { id: m, compression: y, data: v, length: 2 + v.length }
        );
      })),
      { layer: n, top: a, left: s, right: c, bottom: l, channels: f }
    );
  }
  function zd({ data: e, width: n }, t, i, r) {
    let o = ((t * n + i) * 4 + 3) | 0,
      a = (o + (r - i) * 4) | 0;
    for (let s = o; s < a; s = (s + 4) | 0) if (e[s] !== 0) return !1;
    return !0;
  }
  function jd({ data: e, width: n }, t, i, r) {
    let o = (n * 4) | 0,
      a = (i * o + t * 4 + 3) | 0;
    for (let s = i, c = a; s < r; s++, c = (c + o) | 0) if (e[c] !== 0) return !1;
    return !0;
  }
  function Kb(e) {
    let n = 0,
      t = 0,
      i = e.width,
      r = e.height;
    for (; n < r && zd(e, n, t, i);) n++;
    for (; r > n && zd(e, r - 1, t, i);) r--;
    for (; t < i && jd(e, t, n, r);) t++;
    for (; i > t && jd(e, i - 1, n, r);) i--;
    return { top: n, left: t, right: i, bottom: r };
  }
  function qb(e, n) {
    n
      ? 'r' in n
        ? (ae(e, 0),
          ae(e, Math.round(n.r * 257)),
          ae(e, Math.round(n.g * 257)),
          ae(e, Math.round(n.b * 257)),
          ae(e, 0))
        : 'fr' in n
          ? (ae(e, 0),
            ae(e, Math.round(n.fr * 255 * 257)),
            ae(e, Math.round(n.fg * 255 * 257)),
            ae(e, Math.round(n.fb * 255 * 257)),
            ae(e, 0))
          : 'l' in n
            ? (ae(e, 7),
              mn(e, Math.round(n.l * 1e4)),
              mn(e, Math.round((0, de.denormalizeLabAB)(n.a, 100))),
              mn(e, Math.round((0, de.denormalizeLabAB)(n.b, 100))),
              ae(e, 0))
            : 'h' in n
              ? (ae(e, 1),
                ae(e, Math.round(n.h * 65535)),
                ae(e, Math.round(n.s * 65535)),
                ae(e, Math.round(n.b * 65535)),
                ae(e, 0))
              : 'c' in n
                ? (ae(e, 2),
                  ae(e, 65535 - Math.round((0, de.clamp)(n.c, 0, 255) * 257)),
                  ae(e, 65535 - Math.round((0, de.clamp)(n.m, 0, 255) * 257)),
                  ae(e, 65535 - Math.round((0, de.clamp)(n.y, 0, 255) * 257)),
                  ae(e, 65535 - Math.round((0, de.clamp)(n.k, 0, 255) * 257)))
                : (ae(e, 8), ae(e, Math.round((n.k * 1e4) / 255)), ci(e, 6))
      : (ae(e, 0), ci(e, 8));
  }
  function Yb(e, n) {
    let t = n.bounds.w,
      i = n.bounds.h,
      r = { width: t, height: i, data: n.data };
    _e(e, 0);
    let o = e.offset;
    (_e(e, 1),
      _e(e, 3),
      mn(e, n.x),
      mn(e, n.y),
      Gd(e, n.name + '\0'),
      oo(e, n.id, 1),
      _e(e, 3),
      _e(e, 0));
    let a = e.offset,
      s = n.bounds.y,
      c = n.bounds.x,
      l = s + i,
      f = c + t;
    (_e(e, s), _e(e, c), _e(e, l), _e(e, f), _e(e, 24));
    let d = new Uint8Array(ao(t, i, !1));
    for (let p = 0; p < 26; p++) {
      let g = p < 3 ? p : p === 25 ? 3 : -1;
      if (g < 0) {
        _e(e, 0);
        continue;
      }
      let b = (0, de.writeDataRLE)(d, r, [g], !1);
      (_e(e, 1),
        _e(e, b.length + 4 + 16 + 2 + 1),
        _e(e, 8),
        _e(e, s),
        _e(e, c),
        _e(e, l),
        _e(e, f),
        ae(e, 8),
        Se(e, 1),
        Qi(e, b));
    }
    let u = e.offset - a,
      h = e.offset - o;
    for (; h % 4;) (ci(e, 1), h++);
    (e.view.setUint32(a - 4, u, !1), e.view.setUint32(o - 4, h, !1));
  }
});
var i0 = ge(Es => {
  'use strict';
  Object.defineProperty(Es, '__esModule', { value: !0 });
  Es.readAbr = nv;
  var he = Ur(),
    lo = At(),
    pe = pt(),
    Jb = [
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
    Yd = [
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
    Qb = [
      'erodible point',
      'erodible flat',
      'erodible round',
      'erodible square',
      'erodible triangle',
      'custom',
    ],
    Jd = 1e4,
    ev = new Map([
      ['_', 'brush'],
      ['MixB', 'mixer brush'],
      ['SmTl', 'smudge brush'],
    ]);
  function Tt(e, n) {
    return e === void 0 ? n : (0, he.parsePercent)(e);
  }
  function Te(e) {
    var n, t;
    return {
      control: (n = (0, lo.arrayItem)(Jb, e?.bVTy)) !== null && n !== void 0 ? n : 'off',
      steps: (t = e?.fStp) !== null && t !== void 0 ? t : 25,
      jitter: Tt(e?.jitter, 0),
      minimum: Tt(e?.['Mnm '], 0),
    };
  }
  function Qd(e) {
    var n;
    switch (e._classID) {
      case 'computedBrush':
        return {
          type: 'computed',
          size: (0, he.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, he.parseAngle)(e.Angl),
          roundness: (0, he.parsePercent)(e.Rndn),
          spacingOn: e.Intr,
          spacing: (0, he.parsePercent)(e.Spcn),
          flipX: e.flipX,
          flipY: e.flipY,
          hardness: (0, he.parsePercent)(e.Hrdn),
        };
      case 'sampledBrush':
        return {
          type: 'sampled',
          size: (0, he.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, he.parseAngle)(e.Angl),
          roundness: (0, he.parsePercent)(e.Rndn),
          spacingOn: !!e.Intr,
          spacing: (0, he.parsePercent)(e.Spcn),
          flipX: !!e.flipX,
          flipY: !!e.flipY,
          name: (n = e['Nm  ']) !== null && n !== void 0 ? n : '',
          sampledData: e.sampledData,
        };
      case 'dBrush':
        return {
          type: 'dynamic',
          shape: (0, lo.arrayItem)(Yd, e['Shp ']),
          angle: (0, he.parseAngle)(e.Angl),
          size: (0, he.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          density: (0, he.parsePercent)(e.Dnst),
          length: (0, he.parsePercent)(e.Lngt),
          clumping: (0, he.parsePercent)(e.clumping),
          thickness: (0, he.parsePercent)(e.thickness),
          stiffness: (0, he.parsePercent)(e.stiffness),
          physics: e.physics,
          spacing: (0, he.parsePercent)(e.Spcn),
          spacingOn: e.Intr,
          flipX: e.flipX,
          flipY: e.flipY,
        };
      case 'dTips':
        return Object.assign(
          Object.assign(
            {
              type: 'tips',
              angle: (0, he.parseAngle)(e.Angl),
              size: (0, he.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
              shape: (0, lo.arrayItem)(Yd, e['Shp ']),
              physics: e.physics,
              spacing: (0, he.parsePercent)(e.Spcn),
              spacingOn: e.Intr,
              flipX: e.flipX,
              flipY: e.flipY,
              tipsType: (0, lo.arrayItem)(Qb, e.dtipsType),
              tipsLengthRatio: (0, he.parsePercent)(e.dtipsLengthRatio),
              tipsHardness: (0, he.parsePercent)(e.dtipsHardness),
            },
            e.dtipsGridSize && e.dtipsErodibleTipHeightMap
              ? {
                  tipsGridSize: e.dtipsGridSize,
                  tipsErodibleTipHeightMap: tv(e.dtipsErodibleTipHeightMap),
                }
              : {}
          ),
          {
            tipsAirbrushCutoffAngle: e.dtipsAirbrushCutoffAngle,
            tipsAirbrushGranularity: (0, he.parsePercent)(e.dtipsAirbrushGranularity),
            tipsAirbrushStreakiness: (0, he.parsePercent)(e.dtipsAirbrushStreakiness),
            tipsAirbrushSplatSize: (0, he.parsePercent)(e.dtipsAirbrushSplatSize),
            tipsAirbrushSplatCount: e.dtipsAirbrushSplatCount,
          }
        );
      default:
        throw new Error(`Unknown brush classId: ${e._classID}`);
    }
  }
  function tv(e) {
    let n = [];
    for (let t = 0; t < e.byteLength; t++) n.push(e[t]);
    return n;
  }
  function e0(e, n) {
    let t = (0, pe.createReader)(e.view.buffer, e.view.byteOffset + e.offset, n - e.offset);
    t.totalMemoryLimit = e.totalMemoryLimit;
    try {
      return (0, he.readVersionAndDescriptor)(t, !0);
    } finally {
      e.totalMemoryLimit = t.totalMemoryLimit;
    }
  }
  function nv(e, n = {}) {
    let t = (0, pe.createReader)(e.buffer, e.byteOffset, e.byteLength);
    ((t.logMissingFeatures = n.logMissingFeatures),
      (t.throwForMissingFeatures = n.throwForMissingFeatures),
      (t.totalMemoryLimit = 'totalMemoryLimit' in n ? n.totalMemoryLimit : 2 * 1024 * 1024 * 1024));
    let i = (f, d) => {
      if (n.throwForMissingFeatures) throw f;
      n.logMissingFeatures && t.log(`Skipped ${d}: ${f.message}`);
    };
    if (t.view.byteLength < 4) throw new Error('Invalid ABR file');
    let r = (0, pe.readInt16)(t),
      o = [],
      a = [],
      s = [],
      c = [],
      l;
    if (r === 1 || r === 2) rv(t, r, o, a, i);
    else if (r === 6 || r === 7 || r === 9 || r === 10) {
      let f = (0, pe.readInt16)(t);
      if (f !== 1 && f !== 2) throw new Error('Unsupported ABR minor version');
      for (; t.offset + 12 <= t.view.byteLength;) {
        (0, pe.checkSignature)(t, '8BIM');
        let d = (0, pe.readSignature)(t),
          u = (0, pe.readUint32)(t),
          h = Math.min(t.offset + u, t.view.byteLength);
        try {
          switch (d) {
            case 'samp': {
              for (; t.offset + 4 <= h;) {
                let p = (0, pe.readUint32)(t);
                for (; p & 3;) p++;
                let g = Math.min(t.offset + p, h);
                try {
                  let b = iv(t, g, f);
                  o.push(b);
                } catch (b) {
                  i(b, 'brush sample');
                }
                t.offset = g;
              }
              break;
            }
            case 'desc': {
              let p = e0(t, h);
              for (let [g, b] of (p.Brsh || []).entries())
                try {
                  let m = ov(b);
                  (a.push(m), (c[g] = m));
                } catch (m) {
                  i(m, `brush "${b['Nm  ']}"`);
                }
              break;
            }
            case 'patt': {
              for (; t.offset + 4 <= h;) {
                let p = (0, pe.readPatternSafe)(t);
                p && s.push(p);
              }
              break;
            }
            case 'phry': {
              l = e0(t, h).hierarchy;
              break;
            }
            default:
              n.logMissingFeatures && t.log(`Unhandled brush section: ${d}`);
              break;
          }
        } catch (p) {
          i(p, `brush section ${d}`);
        }
        for (t.offset = h; t.offset % 4;) t.offset++;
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
    return { samples: o, patterns: s, brushes: a };
  }
  function iv(e, n, t) {
    let i = (0, pe.readPascalString)(e, 1);
    return ((0, pe.skipBytes)(e, t === 1 ? 10 : 264), n0(e, n, i));
  }
  function n0(e, n, t) {
    let i = (0, pe.readInt32)(e),
      r = (0, pe.readInt32)(e),
      o = (0, pe.readInt32)(e) - i,
      a = (0, pe.readInt32)(e) - r;
    if (a <= 0 || o <= 0) throw new Error('Invalid bounds');
    if (a > Jd || o > Jd) throw new Error(`Brush sample too large (${a}x${o})`);
    let s = (0, pe.readInt16)(e),
      c = (0, pe.readUint8)(e);
    if (s !== 8 && s !== 16) throw new Error('Invalid depth');
    if (c !== 0 && c !== 1) throw new Error('Invalid compression');
    let l = a * (s === 16 ? 2 : 1);
    if ((c === 0 ? o * l : o * (2 + Math.ceil(l / 128) * 2)) > n - e.offset)
      throw new Error('Brush sample data out of bounds');
    (0, pe.consumeMemory)(e, a * o * (s === 16 ? 3 : 1));
    let d = new Uint8Array(a * o);
    if (s === 8)
      if (c === 0) d.set((0, pe.readBytes)(e, d.byteLength));
      else if (c === 1)
        (0, pe.readDataRLE)(e, { width: a, height: o, data: d }, a, o, s, 1, [0], !1);
      else throw new Error('Invalid compression');
    else if (s === 16) {
      let u = new Uint16Array(a * o);
      if (c === 0) for (let g = 0; g < u.length; g++) u[g] = (0, pe.readUint16)(e);
      else if (c === 1)
        (0, pe.readDataRLE)(e, { width: a, height: o, data: u }, a, o, s, 1, [0], !1);
      else throw new Error('Invalid compression');
      let h = 0;
      for (let g = 0; g < u.length; g++) h = Math.max(h, u[g]);
      let p = h > 32768 ? 255 / 65535 : 255 / 32768;
      for (let g = 0; g < d.byteLength; g++) d[g] = Math.round(u[g] * p);
    } else throw new Error('Invalid depth');
    return { id: t, bounds: { x: r, y: i, w: a, h: o }, alpha: d };
  }
  function rv(e, n, t, i, r) {
    let o = (0, pe.readUint16)(e);
    for (let a = 0; a < o; a++) {
      let s = (0, pe.readUint16)(e),
        c = (0, pe.readUint32)(e),
        l = e.offset + c;
      if (l > e.view.byteLength) {
        r(new Error('Brush data out of bounds'), `brush ${a + 1}`);
        break;
      }
      try {
        if (s === 1) {
          (0, pe.skipBytes)(e, 4);
          let f = (0, pe.readUint16)(e),
            d = (0, pe.readUint16)(e),
            u = (0, pe.readUint16)(e),
            h = (0, pe.readInt16)(e),
            p = (0, pe.readUint16)(e);
          if (e.offset > l) throw new Error('Brush data out of bounds');
          i.push(
            t0('', {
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
        } else if (s === 2) {
          (0, pe.skipBytes)(e, 4);
          let f = (0, pe.readUint16)(e),
            d = n === 2 ? (0, pe.readUnicodeString)(e) : '';
          (0, pe.skipBytes)(e, 9);
          let u = n0(e, l, `brush-${a + 1}`);
          (t.push(u),
            i.push(
              t0(d, {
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
        } else throw new Error(`Unknown brush type: ${s}`);
      } catch (f) {
        r(f, `brush ${a + 1}`);
      }
      e.offset = l;
    }
  }
  function t0(e, n) {
    return {
      name: e,
      shape: n,
      spacing: 1,
      wetEdges: !1,
      noise: !1,
      buildUp: !1,
      useBrushSize: !0,
    };
  }
  function ov(e) {
    var n, t, i, r, o, a, s, c, l, f, d, u;
    let h = {
      name: (n = e['Nm  ']) !== null && n !== void 0 ? n : '',
      shape: Qd(e.Brsh),
      spacing: (0, he.parsePercent)(e.Spcn),
      wetEdges: !!e.Wtdg,
      noise: !!e.Nose,
      buildUp: !!e['Rpt '],
      useBrushSize: (t = e.useBrushSize) !== null && t !== void 0 ? t : !0,
    };
    (e.interpretation != null && (h.interpretation = e.interpretation),
      e.protectTexture != null && (h.protectTexture = e.protectTexture),
      e.useTipDynamics &&
        (h.shapeDynamics = {
          tiltScale: Tt(e.tiltScale, 2),
          sizeDynamics: Te(e.szVr),
          angleDynamics: Te(e.angleDynamics),
          roundnessDynamics: Te(e.roundnessDynamics),
          flipX: !!e.flipX,
          flipY: !!e.flipY,
          brushProjection: !!e.brushProjection,
          minimumDiameter: Tt(e.minimumDiameter, 0),
          minimumRoundness: Tt(e.minimumRoundness, 0.25),
        }),
      e.useScatter &&
        (h.scatter = {
          count: (i = e['Cnt ']) !== null && i !== void 0 ? i : 1,
          bothAxes: !!e.bothAxes,
          countDynamics: Te(e.countDynamics),
          scatterDynamics: Te(e.scatterDynamics),
        }),
      e.useTexture &&
        e.Txtr &&
        (h.texture = {
          id: e.Txtr.Idnt,
          name: e.Txtr['Nm  '],
          blendMode: he.BlnM.decode(e.textureBlendMode || 'BlnM.Nrml'),
          depth: (0, he.parsePercent)(e.textureDepth),
          depthMinimum: Tt(e.minimumDepth, 0),
          depthDynamics: Te(e.textureDepthDynamics),
          scale: (0, he.parsePercent)(e.textureScale),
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
        shape: Qd(p.Brsh),
        blendMode: he.BlnM.decode(p.BlnM || 'BlnM.Nrml'),
        useScatter: !!p.useScatter,
        spacing: (0, he.parsePercent)(p.Spcn),
        count: (a = p['Cnt ']) !== null && a !== void 0 ? a : 1,
        bothAxes: !!p.bothAxes,
        countDynamics: Te(p.countDynamics),
        scatterDynamics: Te(p.scatterDynamics),
      }),
      e.useColorDynamics &&
        (h.colorDynamics = {
          foregroundBackground: Te(e.clVr),
          hue: Tt(e['H   '], 0),
          saturation: Tt(e.Strt, 0),
          brightness: Tt(e.Brgh, 0),
          purity: Tt(e.purity, 0),
          perTip: !!e.colorDynamicsPerTip,
        }),
      e.usePaintDynamics &&
        ((h.transfer = { flowDynamics: Te(e.prVr), opacityDynamics: Te(e.opVr) }),
        e.wtVr && (h.transfer.wetnessDynamics = Te(e.wtVr)),
        e.mxVr && (h.transfer.mixDynamics = Te(e.mxVr))),
      e.useBrushPose &&
        (h.brushPose = {
          overrideAngle: !!e.overridePoseAngle,
          overrideTiltX: !!e.overridePoseTiltX,
          overrideTiltY: !!e.overridePoseTiltY,
          overridePressure: !!e.overridePosePressure,
          pressure: (0, he.parsePercent)(e.brushPosePressure),
          tiltX: (s = e.brushPoseTiltX) !== null && s !== void 0 ? s : 0,
          tiltY: (c = e.brushPoseTiltY) !== null && c !== void 0 ? c : 0,
          angle: (l = e.brushPoseAngle) !== null && l !== void 0 ? l : 0,
        }));
    let g = e.toolOptions;
    return (
      g &&
        ((h.toolOptions = {
          type: ev.get(g._classID) || 'brush',
          brushPreset: !!g.brushPreset,
          flow: (f = g.flow) !== null && f !== void 0 ? f : 100,
          smooth: (d = g.Smoo) !== null && d !== void 0 ? d : 0,
          mode: he.BlnM.decode(g['Md  '] || 'BlnM.Nrml'),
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
        g.prVr && (h.toolOptions.flowDynamics = Te(g.prVr)),
        g.opVr && (h.toolOptions.opacityDynamics = Te(g.opVr)),
        g.szVr && (h.toolOptions.sizeDynamics = Te(g.szVr)),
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
var r0 = ge(Ls => {
  'use strict';
  Object.defineProperty(Ls, '__esModule', { value: !0 });
  Ls.readCsh = sv;
  var av = ji(),
    ct = pt();
  function sv(e, n = {}) {
    let t = (0, ct.createReader)(e.buffer, e.byteOffset, e.byteLength);
    t.totalMemoryLimit = 'totalMemoryLimit' in n ? n.totalMemoryLimit : 2 * 1024 * 1024 * 1024;
    let i = { shapes: [] };
    if (((0, ct.checkSignature)(t, 'cush'), (0, ct.readUint32)(t) !== 2))
      throw new Error('Invalid version');
    let r = (0, ct.readUint32)(t);
    for (let o = 0; o < r; o++) {
      let a = (0, ct.readUnicodeString)(t);
      for (; t.offset % 4;) t.offset++;
      if ((0, ct.readUint32)(t) !== 1) throw new Error('Invalid shape version');
      let s = (0, ct.readUint32)(t),
        c = t.offset + s,
        l = (0, ct.readPascalString)(t, 1),
        f = (0, ct.readUint32)(t),
        d = (0, ct.readUint32)(t),
        u = (0, ct.readUint32)(t),
        p = (0, ct.readUint32)(t) - d,
        g = u - f,
        b = { paths: [] };
      ((0, av.readVectorMask)(t, b, p, g, c - t.offset),
        i.shapes.push(Object.assign({ name: a, id: l, width: p, height: g }, b)),
        (t.offset = c));
    }
    return i;
  }
});
var o0 = ge(Ps => {
  'use strict';
  Object.defineProperty(Ps, '__esModule', { value: !0 });
  Ps.readAse = lv;
  var Ve = pt();
  function lv(e, n = {}) {
    let t = (0, Ve.createReader)(e.buffer, e.byteOffset, e.byteLength);
    if (
      ((t.totalMemoryLimit = 'totalMemoryLimit' in n ? n.totalMemoryLimit : 2 * 1024 * 1024 * 1024),
      (0, Ve.readSignature)(t) !== 'ASEF')
    )
      throw new Error('Invalid signature');
    let r = (0, Ve.readUint16)(t);
    if (((0, Ve.readUint16)(t), r !== 1)) throw new Error('Invalid version');
    let o = (0, Ve.readUint32)(t),
      a = { colors: [] },
      s = a;
    for (let c = 0; c < o && t.offset + 6 <= t.view.byteLength; c++) {
      let l = (0, Ve.readUint16)(t),
        f = (0, Ve.readUint32)(t),
        d = Math.min(t.offset + f, t.view.byteLength),
        u = (0, Ve.createReader)(t.view.buffer, t.view.byteOffset + t.offset, d - t.offset);
      u.totalMemoryLimit = t.totalMemoryLimit;
      try {
        switch (l) {
          case 1: {
            let h = cv(u);
            if (h) s.colors.push(h);
            else {
              if (n.throwForMissingFeatures) throw new Error('Unsupported color mode');
              n.logMissingFeatures && t.log('Skipped color with unsupported color mode');
            }
            break;
          }
          case 49153: {
            let h = (0, Ve.readUint16)(u),
              p = (0, Ve.readUnicodeStringWithLength)(u, h);
            a.colors.push((s = { name: p, colors: [] }));
            break;
          }
          case 49154:
            s = a;
            break;
          default:
            if (n.throwForMissingFeatures) throw new Error(`Invalid block type: ${l}`);
            n.logMissingFeatures && t.log(`Skipped unknown block type: ${l}`);
        }
      } catch (h) {
        if (n.throwForMissingFeatures) throw h;
        n.logMissingFeatures && t.log(`Skipped invalid block: ${h.message}`);
      }
      ((t.totalMemoryLimit = u.totalMemoryLimit), (t.offset = d));
    }
    return a;
  }
  function cv(e) {
    let n = (0, Ve.readUint16)(e),
      t = (0, Ve.readUnicodeStringWithLength)(e, n),
      i = (0, Ve.readSignature)(e),
      r = () => {
        let a = (0, Ve.readFloat32)(e);
        return isFinite(a) ? a : 0;
      },
      o = () => {
        let a = e.offset + 2 <= e.view.byteLength ? (0, Ve.readUint16)(e) : 2;
        return fv[a] || 'normal';
      };
    switch (i) {
      case 'RGB ':
        return { name: t, color: { r: r(), g: r(), b: r(), type: o() } };
      case 'CMYK':
        return { name: t, color: { c: r(), m: r(), y: r(), k: r(), type: o() } };
      case 'Gray':
        return { name: t, color: { k: r(), type: o() } };
      case 'LAB ':
        return { name: t, color: { l: r(), a: r(), b: r(), type: o() } };
      default:
        return;
    }
  }
  var fv = ['global', 'spot', 'normal'];
});
var u0 = ge(ft => {
  'use strict';
  Object.defineProperty(ft, '__esModule', { value: !0 });
  ft.Compression =
    ft.ChannelID =
    ft.LayerCompCapturedInfo =
    ft.SectionDividerType =
    ft.ColorMode =
      void 0;
  var a0;
  (function (e) {
    ((e[(e.Bitmap = 0)] = 'Bitmap'),
      (e[(e.Grayscale = 1)] = 'Grayscale'),
      (e[(e.Indexed = 2)] = 'Indexed'),
      (e[(e.RGB = 3)] = 'RGB'),
      (e[(e.CMYK = 4)] = 'CMYK'),
      (e[(e.Multichannel = 7)] = 'Multichannel'),
      (e[(e.Duotone = 8)] = 'Duotone'),
      (e[(e.Lab = 9)] = 'Lab'));
  })(a0 || (ft.ColorMode = a0 = {}));
  var s0;
  (function (e) {
    ((e[(e.Other = 0)] = 'Other'),
      (e[(e.OpenFolder = 1)] = 'OpenFolder'),
      (e[(e.ClosedFolder = 2)] = 'ClosedFolder'),
      (e[(e.BoundingSectionDivider = 3)] = 'BoundingSectionDivider'));
  })(s0 || (ft.SectionDividerType = s0 = {}));
  var l0;
  (function (e) {
    ((e[(e.None = 0)] = 'None'),
      (e[(e.Visibility = 1)] = 'Visibility'),
      (e[(e.Position = 2)] = 'Position'),
      (e[(e.Appearance = 4)] = 'Appearance'));
  })(l0 || (ft.LayerCompCapturedInfo = l0 = {}));
  var c0;
  (function (e) {
    ((e[(e.Color0 = 0)] = 'Color0'),
      (e[(e.Color1 = 1)] = 'Color1'),
      (e[(e.Color2 = 2)] = 'Color2'),
      (e[(e.Color3 = 3)] = 'Color3'),
      (e[(e.Transparency = -1)] = 'Transparency'),
      (e[(e.UserMask = -2)] = 'UserMask'),
      (e[(e.RealUserMask = -3)] = 'RealUserMask'));
  })(c0 || (ft.ChannelID = c0 = {}));
  var f0;
  (function (e) {
    ((e[(e.RawData = 0)] = 'RawData'),
      (e[(e.RleCompressed = 1)] = 'RleCompressed'),
      (e[(e.ZipWithoutPrediction = 2)] = 'ZipWithoutPrediction'),
      (e[(e.ZipWithPrediction = 3)] = 'ZipWithPrediction'));
  })(f0 || (ft.Compression = f0 = {}));
});
var h0 = ge(le => {
  'use strict';
  var uv =
      (le && le.__createBinding) ||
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
    co =
      (le && le.__exportStar) ||
      function (e, n) {
        for (var t in e)
          t !== 'default' && !Object.prototype.hasOwnProperty.call(n, t) && uv(n, e, t);
      };
  Object.defineProperty(le, '__esModule', { value: !0 });
  le.getFilterEffectsMaskExtraCanvas =
    le.getFilterEffectsMaskCanvas =
    le.getFilterEffectsMaskExtraImageData =
    le.getFilterEffectsMaskImageData =
    le.getCompositeCanvas =
    le.getCompositeImageData =
    le.getLayerRealMaskCanvas =
    le.getLayerMaskCanvas =
    le.getLayerCanvas =
    le.getLayerRealMaskImageData =
    le.getLayerMaskImageData =
    le.getLayerImageData =
    le.decodeLayerPixels =
    le.byteArrayToBase64 =
    le.initializeCanvas =
      void 0;
  le.readPsd = pv;
  le.writePsd = gv;
  le.writePsdUint8Array = d0;
  le.writePsdBuffer = mv;
  var fi = Yn(),
    Re = pt();
  Object.defineProperty(le, 'decodeLayerPixels', {
    enumerable: !0,
    get: function () {
      return Re.decodeLayerPixels;
    },
  });
  Object.defineProperty(le, 'getLayerImageData', {
    enumerable: !0,
    get: function () {
      return Re.getLayerImageData;
    },
  });
  Object.defineProperty(le, 'getLayerMaskImageData', {
    enumerable: !0,
    get: function () {
      return Re.getLayerMaskImageData;
    },
  });
  Object.defineProperty(le, 'getLayerRealMaskImageData', {
    enumerable: !0,
    get: function () {
      return Re.getLayerRealMaskImageData;
    },
  });
  Object.defineProperty(le, 'getLayerCanvas', {
    enumerable: !0,
    get: function () {
      return Re.getLayerCanvas;
    },
  });
  Object.defineProperty(le, 'getLayerMaskCanvas', {
    enumerable: !0,
    get: function () {
      return Re.getLayerMaskCanvas;
    },
  });
  Object.defineProperty(le, 'getLayerRealMaskCanvas', {
    enumerable: !0,
    get: function () {
      return Re.getLayerRealMaskCanvas;
    },
  });
  Object.defineProperty(le, 'getCompositeImageData', {
    enumerable: !0,
    get: function () {
      return Re.getCompositeImageData;
    },
  });
  Object.defineProperty(le, 'getCompositeCanvas', {
    enumerable: !0,
    get: function () {
      return Re.getCompositeCanvas;
    },
  });
  Object.defineProperty(le, 'getFilterEffectsMaskImageData', {
    enumerable: !0,
    get: function () {
      return Re.getFilterEffectsMaskImageData;
    },
  });
  Object.defineProperty(le, 'getFilterEffectsMaskExtraImageData', {
    enumerable: !0,
    get: function () {
      return Re.getFilterEffectsMaskExtraImageData;
    },
  });
  Object.defineProperty(le, 'getFilterEffectsMaskCanvas', {
    enumerable: !0,
    get: function () {
      return Re.getFilterEffectsMaskCanvas;
    },
  });
  Object.defineProperty(le, 'getFilterEffectsMaskExtraCanvas', {
    enumerable: !0,
    get: function () {
      return Re.getFilterEffectsMaskExtraCanvas;
    },
  });
  var dv = Dr();
  co(i0(), le);
  co(r0(), le);
  co(o0(), le);
  var hv = At();
  Object.defineProperty(le, 'initializeCanvas', {
    enumerable: !0,
    get: function () {
      return hv.initializeCanvas;
    },
  });
  co(u0(), le);
  le.byteArrayToBase64 = dv.fromByteArray;
  function pv(e, n) {
    let t =
      'buffer' in e
        ? (0, Re.createReader)(e.buffer, e.byteOffset, e.byteLength)
        : (0, Re.createReader)(e);
    return (0, Re.readPsd)(t, n);
  }
  function gv(e, n) {
    let t = (0, fi.createWriter)();
    return ((0, fi.writePsd)(t, e, n), (0, fi.getWriterBuffer)(t));
  }
  function d0(e, n) {
    let t = (0, fi.createWriter)();
    return ((0, fi.writePsd)(t, e, n), (0, fi.getWriterBufferNoCopy)(t));
  }
  function mv(e, n) {
    if (typeof Buffer > 'u') throw new Error('Buffer not supported on this platform');
    return Buffer.from(d0(e, n));
  }
});
var Ze = Uint8Array,
  Pn = Uint16Array,
  fp = Int32Array,
  wl = new Ze([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0,
  ]),
  _l = new Ze([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13, 0, 0,
  ]),
  up = new Ze([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  Sl = function (e, n) {
    for (var t = new Pn(31), i = 0; i < 31; ++i) t[i] = n += 1 << e[i - 1];
    for (var r = new fp(t[30]), i = 1; i < 30; ++i)
      for (var o = t[i]; o < t[i + 1]; ++o) r[o] = ((o - t[i]) << 5) | i;
    return { b: t, r };
  },
  xl = Sl(wl, 2),
  kl = xl.b,
  dp = xl.r;
((kl[28] = 258), (dp[258] = 28));
var Il = Sl(_l, 0),
  hp = Il.b,
  Qw = Il.r,
  xo = new Pn(32768);
for (ye = 0; ye < 32768; ++ye)
  ((Gt = ((ye & 43690) >> 1) | ((ye & 21845) << 1)),
    (Gt = ((Gt & 52428) >> 2) | ((Gt & 13107) << 2)),
    (Gt = ((Gt & 61680) >> 4) | ((Gt & 3855) << 4)),
    (xo[ye] = (((Gt & 65280) >> 8) | ((Gt & 255) << 8)) >> 1));
var Gt,
  ye,
  vi = function (e, n, t) {
    for (var i = e.length, r = 0, o = new Pn(n); r < i; ++r) e[r] && ++o[e[r] - 1];
    var a = new Pn(n);
    for (r = 1; r < n; ++r) a[r] = (a[r - 1] + o[r - 1]) << 1;
    var s;
    if (t) {
      s = new Pn(1 << n);
      var c = 15 - n;
      for (r = 0; r < i; ++r)
        if (e[r])
          for (
            var l = (r << 4) | e[r], f = n - e[r], d = a[e[r] - 1]++ << f, u = d | ((1 << f) - 1);
            d <= u;
            ++d
          )
            s[xo[d] >> c] = l;
    } else for (s = new Pn(i), r = 0; r < i; ++r) e[r] && (s[r] = xo[a[e[r] - 1]++] >> (15 - e[r]));
    return s;
  },
  _i = new Ze(288);
for (ye = 0; ye < 144; ++ye) _i[ye] = 8;
var ye;
for (ye = 144; ye < 256; ++ye) _i[ye] = 9;
var ye;
for (ye = 256; ye < 280; ++ye) _i[ye] = 7;
var ye;
for (ye = 280; ye < 288; ++ye) _i[ye] = 8;
var ye,
  Ml = new Ze(32);
for (ye = 0; ye < 32; ++ye) Ml[ye] = 5;
var ye;
var pp = vi(_i, 9, 1);
var gp = vi(Ml, 5, 1),
  _o = function (e) {
    for (var n = e[0], t = 1; t < e.length; ++t) e[t] > n && (n = e[t]);
    return n;
  },
  dt = function (e, n, t) {
    var i = (n / 8) | 0;
    return ((e[i] | (e[i + 1] << 8)) >> (n & 7)) & t;
  },
  So = function (e, n) {
    var t = (n / 8) | 0;
    return (e[t] | (e[t + 1] << 8) | (e[t + 2] << 16)) >> (n & 7);
  },
  mp = function (e) {
    return ((e + 7) / 8) | 0;
  },
  Io = function (e, n, t) {
    return (
      (n == null || n < 0) && (n = 0),
      (t == null || t > e.length) && (t = e.length),
      new Ze(e.subarray(n, t))
    );
  };
var yp = [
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
  Xe = function (e, n, t) {
    var i = new Error(n || yp[e]);
    if (((i.code = e), Error.captureStackTrace && Error.captureStackTrace(i, Xe), !t)) throw i;
    return i;
  },
  bp = function (e, n, t, i) {
    var r = e.length,
      o = i ? i.length : 0,
      a = r * 8,
      s = !t,
      c = n.i,
      l = s || c != 2,
      f = n.f || 0,
      d = n.p || 0,
      u = n.b || 0,
      h = n.l,
      p = n.d,
      g = n.m,
      b = n.n;
    if (!r || (f && !h)) return s ? new Ze(0) : t.subarray(0, n.b || 0);
    s && (t = new Ze(r * 3));
    var m = function ($e) {
      var nt = t.length;
      if ($e > nt) {
        var on = new Ze(Math.max(nt * 2, $e));
        (on.set(t), (t = on));
      }
    };
    do {
      if (!h) {
        f = dt(e, d, 1);
        var _ = dt(e, d + 1, 3);
        if (((d += 3), _))
          if (_ == 1) ((h = pp), (p = gp), (g = 9), (b = 5));
          else if (_ == 2) {
            var O = dt(e, d, 31) + 257,
              S = dt(e, d + 10, 15) + 4,
              I = O + dt(e, d + 5, 31) + 1;
            d += 14;
            for (var C = new Ze(I), F = new Ze(19), L = 0; L < S; ++L)
              F[up[L]] = dt(e, d + L * 3, 7);
            d += S * 3;
            for (var R = _o(F), z = (1 << R) - 1, V = vi(F, R, 1), L = 0; L < I;) {
              var G = V[dt(e, d, z)];
              d += G & 15;
              var v = G >> 4;
              if (v < 16) C[L++] = v;
              else {
                var J = 0,
                  Q = 0;
                for (
                  v == 16
                    ? ((Q = 3 + dt(e, d, 3)), (d += 2), (J = C[L - 1]))
                    : v == 17
                      ? ((Q = 3 + dt(e, d, 7)), (d += 3))
                      : v == 18 && ((Q = 11 + dt(e, d, 127)), (d += 7));
                  Q--;
                )
                  C[L++] = J;
              }
            }
            var ce = C.subarray(0, O),
              B = C.subarray(O);
            ((g = _o(ce)), (b = _o(B)), (h = vi(ce, g, 1)), (p = vi(B, b, 1)));
          } else Xe(1);
        else {
          var v = mp(d) + 4,
            y = e[v - 4] | (e[v - 3] << 8),
            M = v + y;
          if (M > r) {
            c && Xe(0);
            break;
          }
          (l && m(u + y),
            t.set(e.subarray(v, Math.min(M, v + t.length - u)), u),
            (n.b = u += y),
            (n.p = d = M * 8),
            (n.f = f));
          continue;
        }
        if (d > a) {
          c && Xe(0);
          break;
        }
      }
      l && m(u + 131072);
      for (var U = (1 << g) - 1, T = (1 << b) - 1, Z = d; ; Z = d) {
        var J = h[So(e, d) & U],
          N = J >> 4;
        if (((d += J & 15), d > a)) {
          c && Xe(0);
          break;
        }
        if ((J || Xe(2), N < 256)) t[u++] = N;
        else if (N == 256) {
          ((Z = d), (h = null));
          break;
        } else {
          var K = N - 254;
          if (N > 264) {
            var L = N - 257,
              ee = wl[L];
            ((K = dt(e, d, (1 << ee) - 1) + kl[L]), (d += ee));
          }
          var q = p[So(e, d) & T],
            re = q >> 4;
          (q || Xe(3), (d += q & 15));
          var B = hp[re];
          if (re > 3) {
            var ee = _l[re];
            ((B += So(e, d) & ((1 << ee) - 1)), (d += ee));
          }
          if (d > a) {
            c && Xe(0);
            break;
          }
          l && m(u + 131072);
          var fe = u + K;
          if (u < B) {
            var xe = o - B,
              Ae = Math.min(B, fe);
            for (xe + u < 0 && Xe(3); u < Ae; ++u) t[u] = i[xe + u];
          }
          for (; u < fe; ++u) t[u] = t[u - B];
        }
      }
      ((n.l = h), (n.p = Z), (n.b = u), (n.f = f), h && ((f = 1), (n.m = g), (n.d = p), (n.n = b)));
    } while (!f && (l || u < t.length));
    return u != t.length && s ? Io(t, 0, u) : t.subarray(0, u);
  };
var vp = new Ze(0);
var _t = function (e, n) {
    return e[n] | (e[n + 1] << 8);
  },
  it = function (e, n) {
    return (e[n] | (e[n + 1] << 8) | (e[n + 2] << 16) | (e[n + 3] << 24)) >>> 0;
  },
  wi = function (e, n) {
    return it(e, n) + it(e, n + 4) * 4294967296;
  };
function wp(e, n) {
  return bp(e, { i: 2 }, n && n.out, n && n.dictionary);
}
var ko = typeof TextDecoder < 'u' && new TextDecoder(),
  _p = 0;
try {
  (ko.decode(vp, { stream: !0 }), (_p = 1));
} catch {}
var Sp = function (e) {
  for (var n = '', t = 0; ;) {
    var i = e[t++],
      r = (i > 127) + (i > 223) + (i > 239);
    if (t + r > e.length) return { s: n, r: Io(e, t - 1) };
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
function vl(e, n) {
  if (n) {
    for (var t = '', i = 0; i < e.length; i += 16384)
      t += String.fromCharCode.apply(null, e.subarray(i, i + 16384));
    return t;
  } else {
    if (ko) return ko.decode(e);
    var r = Sp(e),
      o = r.s,
      t = r.r;
    return (t.length && Xe(8), o);
  }
}
var xp = function (e, n) {
    return n + 30 + _t(e, n + 26) + _t(e, n + 28);
  },
  kp = function (e, n, t) {
    return n ? vl(e) : t ? t(e) : vl(e, !0);
  },
  Ip = function (e) {
    return new Date(
      (e >> 25) + 1980,
      ((e >> 21) & 15) - 1,
      (e >> 16) & 31,
      (e >> 11) & 31,
      (e >> 5) & 63,
      (e & 31) << 1
    );
  },
  Mp = function (e, n, t) {
    var i = _t(e, n + 28),
      r = _t(e, n + 30),
      o = kp(e.subarray(n + 46, n + 46 + i), _t(e, n + 8) & 2048, t),
      a = n + 46 + i,
      s = Cp(e, a, r, it(e, n + 20), it(e, n + 24), it(e, n + 42)),
      c = s[0],
      l = s[1],
      f = s[2];
    return [_t(e, n + 10), Ip(it(e, n + 12)), c, l, o, a + r + _t(e, n + 32), it(e, n + 38), f];
  },
  Cp = function (e, n, t, i, r, o) {
    var a = i == 4294967295,
      s = r == 4294967295,
      c = o == 4294967295,
      l = n + t,
      f = a + s + c;
    if (f) {
      for (; n + 4 < l; n += 4 + _t(e, n + 2))
        if (_t(e, n) == 1)
          return [
            a ? wi(e, n + 4 + 8 * s) : i,
            s ? wi(e, n + 4) : r,
            c ? wi(e, n + 4 + 8 * (s + a)) : o,
            1,
          ];
    }
    return [i, r, o, 0];
  };
function Cl(e, n) {
  for (var t = Object.create(null), i = e.length, r = i - 22; it(e, r) != 101010256; --r)
    (r < 0 || i - r > 65558) && Xe(13);
  var o = _t(e, r + 8),
    a = it(e, r + 16);
  if (it(e, r - 20) == 117853008) {
    var s = wi(e, r - 12);
    it(e, s) == 101075792 && ((o = it(e, s + 32)), (a = wi(e, s + 48)));
  }
  if (!o) return t;
  for (var c = n && n.filter, l = n && n.filenameDecoder, f = 0; f < o; ++f) {
    var d = Mp(e, a, l),
      u = d[0],
      h = d[1],
      p = d[2],
      g = d[3],
      b = d[4],
      m = d[5],
      _ = d[6],
      v = d[7],
      y = xp(e, v);
    ((a = m),
      (a > i || y + p > i || (u == 8 && g > p * 1032)) && Xe(13),
      (!c || c({ name: b, compression: u, mtime: h, attrs: _, size: p, originalSize: g })) &&
        (u
          ? u == 8
            ? (t[b] = wp(e.subarray(y, y + p), { out: new Ze(g) }))
            : Xe(14, 'unknown compression type ' + u)
          : (t[b] = Io(e, y, y + p))));
  }
  return t;
}
var or = cp(h0());
var p0 = 4,
  g0 = 0,
  m0 = 1,
  yv = 2;
function hi(e) {
  let n = e.length;
  for (; --n >= 0;) e[n] = 0;
}
var bv = 0,
  vv = 1,
  wv = 2,
  _v = 29,
  Qs = 256,
  Sv = 286,
  el = 30,
  Y0 = 19,
  J0 = 573,
  Q0 = 15,
  Us = 16;
var eh = 256,
  th = 16,
  nh = 17,
  ih = 18,
  xv = new Uint8Array([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ]),
  kv = new Uint8Array([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
  ]),
  U2 = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
  rh = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  Iv = 512,
  oh = new Array(288 * 2);
hi(oh);
var ah = new Array(el * 2);
hi(ah);
var Zs = new Array(Iv);
hi(Zs);
var tl = new Array(256);
hi(tl);
var sh = new Array(_v);
hi(sh);
var lh = new Array(el);
hi(lh);
var ch = e => (e < 256 ? Zs[e] : Zs[256 + (e >>> 7)]),
  go = (e, n) => {
    ((e.pending_buf[e.pending++] = n & 255), (e.pending_buf[e.pending++] = (n >>> 8) & 255));
  },
  tt = (e, n, t) => {
    e.bi_valid > Us - t
      ? ((e.bi_buf |= (n << e.bi_valid) & 65535),
        go(e, e.bi_buf),
        (e.bi_buf = n >> (Us - e.bi_valid)),
        (e.bi_valid += t - Us))
      : ((e.bi_buf |= (n << e.bi_valid) & 65535), (e.bi_valid += t));
  },
  rn = (e, n, t) => {
    tt(e, t[n * 2], t[n * 2 + 1]);
  },
  Mv = (e, n) => {
    let t = 0;
    do ((t |= e & 1), (e >>>= 1), (t <<= 1));
    while (--n > 0);
    return t >>> 1;
  };
var Cv = (e, n) => {
    let t = n.dyn_tree,
      i = n.max_code,
      r = n.stat_desc.static_tree,
      o = n.stat_desc.has_stree,
      a = n.stat_desc.extra_bits,
      s = n.stat_desc.extra_base,
      c = n.stat_desc.max_length,
      l,
      f,
      d,
      u,
      h,
      p,
      g = 0;
    for (u = 0; u <= Q0; u++) e.bl_count[u] = 0;
    for (t[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < J0; l++)
      ((f = e.heap[l]),
        (u = t[t[f * 2 + 1] * 2 + 1] + 1),
        u > c && ((u = c), g++),
        (t[f * 2 + 1] = u),
        !(f > i) &&
          (e.bl_count[u]++,
          (h = 0),
          f >= s && (h = a[f - s]),
          (p = t[f * 2]),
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
              (t[d * 2 + 1] !== u &&
                ((e.opt_len += (u - t[d * 2 + 1]) * t[d * 2]), (t[d * 2 + 1] = u)),
              f--));
    }
  },
  Ov = (e, n, t) => {
    let i = new Array(16),
      r = 0,
      o,
      a;
    for (o = 1; o <= Q0; o++) ((r = (r + t[o - 1]) << 1), (i[o] = r));
    for (a = 0; a <= n; a++) {
      let s = e[a * 2 + 1];
      s !== 0 && (e[a * 2] = Mv(i[s]++, s));
    }
  };
var Av = e => {
    let n;
    for (n = 0; n < Sv; n++) e.dyn_ltree[n * 2] = 0;
    for (n = 0; n < el; n++) e.dyn_dtree[n * 2] = 0;
    for (n = 0; n < Y0; n++) e.bl_tree[n * 2] = 0;
    ((e.dyn_ltree[eh * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
  },
  fh = e => {
    (e.bi_valid > 8 ? go(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
      (e.bi_buf = 0),
      (e.bi_valid = 0));
  },
  y0 = (e, n, t, i) => {
    let r = n * 2,
      o = t * 2;
    return e[r] < e[o] || (e[r] === e[o] && i[n] <= i[t]);
  },
  Ts = (e, n, t) => {
    let i = e.heap[t],
      r = t << 1;
    for (
      ;
      r <= e.heap_len &&
      (r < e.heap_len && y0(n, e.heap[r + 1], e.heap[r], e.depth) && r++,
      !y0(n, i, e.heap[r], e.depth));
    )
      ((e.heap[t] = e.heap[r]), (t = r), (r <<= 1));
    e.heap[t] = i;
  },
  b0 = (e, n, t) => {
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
            ? rn(e, r, n)
            : ((a = tl[r]),
              rn(e, a + Qs + 1, n),
              (s = xv[a]),
              s !== 0 && ((r -= sh[a]), tt(e, r, s)),
              i--,
              (a = ch(i)),
              rn(e, a, t),
              (s = kv[a]),
              s !== 0 && ((i -= lh[a]), tt(e, i, s))));
      while (o < e.sym_next);
    rn(e, eh, n);
  },
  Ws = (e, n) => {
    let t = n.dyn_tree,
      i = n.stat_desc.static_tree,
      r = n.stat_desc.has_stree,
      o = n.stat_desc.elems,
      a,
      s,
      c = -1,
      l;
    for (e.heap_len = 0, e.heap_max = J0, a = 0; a < o; a++)
      t[a * 2] !== 0 ? ((e.heap[++e.heap_len] = c = a), (e.depth[a] = 0)) : (t[a * 2 + 1] = 0);
    for (; e.heap_len < 2;)
      ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
        (t[l * 2] = 1),
        (e.depth[l] = 0),
        e.opt_len--,
        r && (e.static_len -= i[l * 2 + 1]));
    for (n.max_code = c, a = e.heap_len >> 1; a >= 1; a--) Ts(e, t, a);
    l = o;
    do
      ((a = e.heap[1]),
        (e.heap[1] = e.heap[e.heap_len--]),
        Ts(e, t, 1),
        (s = e.heap[1]),
        (e.heap[--e.heap_max] = a),
        (e.heap[--e.heap_max] = s),
        (t[l * 2] = t[a * 2] + t[s * 2]),
        (e.depth[l] = (e.depth[a] >= e.depth[s] ? e.depth[a] : e.depth[s]) + 1),
        (t[a * 2 + 1] = t[s * 2 + 1] = l),
        (e.heap[1] = l++),
        Ts(e, t, 1));
    while (e.heap_len >= 2);
    ((e.heap[--e.heap_max] = e.heap[1]), Cv(e, n), Ov(t, c, e.bl_count));
  },
  v0 = (e, n, t) => {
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
              ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[th * 2]++)
              : s <= 10
                ? e.bl_tree[nh * 2]++
                : e.bl_tree[ih * 2]++,
          (s = 0),
          (r = o),
          a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
  },
  w0 = (e, n, t) => {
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
          do rn(e, o, e.bl_tree);
          while (--s !== 0);
        else
          o !== 0
            ? (o !== r && (rn(e, o, e.bl_tree), s--), rn(e, th, e.bl_tree), tt(e, s - 3, 2))
            : s <= 10
              ? (rn(e, nh, e.bl_tree), tt(e, s - 3, 3))
              : (rn(e, ih, e.bl_tree), tt(e, s - 11, 7));
        ((s = 0),
          (r = o),
          a === 0 ? ((c = 138), (l = 3)) : o === a ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
      }
  },
  Dv = e => {
    let n;
    for (
      v0(e, e.dyn_ltree, e.l_desc.max_code),
        v0(e, e.dyn_dtree, e.d_desc.max_code),
        Ws(e, e.bl_desc),
        n = Y0 - 1;
      n >= 3 && e.bl_tree[rh[n] * 2 + 1] === 0;
      n--
    );
    return ((e.opt_len += 3 * (n + 1) + 5 + 5 + 4), n);
  },
  Fv = (e, n, t, i) => {
    let r;
    for (tt(e, n - 257, 5), tt(e, t - 1, 5), tt(e, i - 4, 4), r = 0; r < i; r++)
      tt(e, e.bl_tree[rh[r] * 2 + 1], 3);
    (w0(e, e.dyn_ltree, n - 1), w0(e, e.dyn_dtree, t - 1));
  },
  Ev = e => {
    let n = 4093624447,
      t;
    for (t = 0; t <= 31; t++, n >>>= 1) if (n & 1 && e.dyn_ltree[t * 2] !== 0) return g0;
    if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return m0;
    for (t = 32; t < Qs; t++) if (e.dyn_ltree[t * 2] !== 0) return m0;
    return g0;
  };
var Ks = (e, n, t, i) => {
  (tt(e, (bv << 1) + (i ? 1 : 0), 3),
    fh(e),
    go(e, t),
    go(e, ~t),
    t && e.pending_buf.set(e.window.subarray(n, n + t), e.pending),
    (e.pending += t));
};
var Lv = (e, n, t, i) => {
    let r,
      o,
      a = 0;
    (e.level > 0
      ? (e.strm.data_type === yv && (e.strm.data_type = Ev(e)),
        Ws(e, e.l_desc),
        Ws(e, e.d_desc),
        (a = Dv(e)),
        (r = (e.opt_len + 3 + 7) >>> 3),
        (o = (e.static_len + 3 + 7) >>> 3),
        (o <= r || e.strategy === p0) && (r = o))
      : (r = o = t + 5),
      t + 4 <= r && n !== -1
        ? Ks(e, n, t, i)
        : e.strategy === p0 || o === r
          ? (tt(e, (vv << 1) + (i ? 1 : 0), 3), b0(e, oh, ah))
          : (tt(e, (wv << 1) + (i ? 1 : 0), 3),
            Fv(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, a + 1),
            b0(e, e.dyn_ltree, e.dyn_dtree)),
      Av(e),
      i && fh(e));
  },
  er = (e, n, t) => (
    (e.pending_buf[e.sym_buf + e.sym_next++] = n),
    (e.pending_buf[e.sym_buf + e.sym_next++] = n >> 8),
    (e.pending_buf[e.sym_buf + e.sym_next++] = t),
    n === 0
      ? e.dyn_ltree[t * 2]++
      : (e.matches++, n--, e.dyn_ltree[(tl[t] + Qs + 1) * 2]++, e.dyn_dtree[ch(n) * 2]++),
    e.sym_next === e.sym_end
  ),
  mo = (e, n, t, i) => {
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
  Pv = () => {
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
  Uv = Pv(),
  wt = (e, n, t, i) => {
    let r = Uv,
      o = i + t,
      a = i;
    e ^= -1;
    for (let s = o - 7; a < s; a += 8)
      ((e ^= n[a] | (n[a + 1] << 8) | (n[a + 2] << 16) | (n[a + 3] << 24)),
        (e =
          r[1792 + (e & 255)] ^
          r[1536 + ((e >>> 8) & 255)] ^
          r[1280 + ((e >>> 16) & 255)] ^
          r[1024 + (e >>> 24)] ^
          r[768 + n[a + 4]] ^
          r[512 + n[a + 5]] ^
          r[256 + n[a + 6]] ^
          r[n[a + 7]]));
    for (; a < o; a++) e = (e >>> 8) ^ r[(e ^ n[a]) & 255];
    return e ^ -1;
  },
  Rs = {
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
var Fe = 3,
  Bs = 258,
  Bt = 262;
var yn = 1,
  nl = 2,
  il = 3,
  rl = 4;
var Tv = e => {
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
  ol = (e, n, t) => ((n << e.hash_shift) ^ t) & e.hash_mask,
  di = (e, n) => {
    let t;
    if (e.legacy_hash) t = e.ins_h = ol(e, e.ins_h, e.window[n + Fe - 1]);
    else {
      let r = e.window,
        o = r[n] | (r[n + 1] << 8) | (r[n + 2] << 16) | (r[n + 3] << 24);
      t = e.ins_h = ((Math.imul(o, 66521) + 66521) >>> 16) & e.hash_mask;
    }
    let i = (e.prev[n & e.w_mask] = e.head[t]);
    return ((e.head[t] = n), i);
  },
  qs = e => {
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
  En = (e, n) => {
    (Lv(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, n),
      (e.block_start = e.strstart),
      qs(e.strm));
  };
var Ys = (e, n, t, i) => {
    let r = e.avail_in;
    return (
      r > i && (r = i),
      r === 0
        ? 0
        : ((e.avail_in -= r),
          n.set(e.input.subarray(e.next_in, e.next_in + r), t),
          e.state.wrap === 1
            ? (e.adler = mo(e.adler, n, r, t))
            : e.state.wrap === 2 && (e.adler = wt(e.adler, n, r, t)),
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
      c = e.strstart > e.w_size - Bt ? e.strstart - (e.w_size - Bt) : 0,
      l = e.window,
      f = e.w_mask,
      d = e.prev,
      u = e.strstart + Bs,
      h = l[i + a - 1],
      p = l[i + a];
    (e.prev_length >= e.good_match && (t >>= 2), s > e.lookahead && (s = e.lookahead));
    do
      if (
        ((r = n), !(l[r + a] !== p || l[r + a - 1] !== h || l[r] !== l[i] || l[++r] !== l[i + 1]))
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
        if (((o = Bs - (u - i)), (i = u - Bs), o > a)) {
          if (((e.match_start = n), (a = o), o >= s)) break;
          ((h = l[i + a - 1]), (p = l[i + a]));
        }
      }
    while ((n = d[n & f]) > c && --t !== 0);
    return a <= e.lookahead ? a : e.lookahead;
  },
  dh = e => {
    let n = e.w_size,
      t,
      i,
      r;
    do {
      if (
        ((i = e.window_size - e.lookahead - e.strstart),
        e.strstart >= n + (n - Bt) &&
          (e.window.set(e.window.subarray(n, n + n - i), 0),
          (e.match_start -= n),
          (e.strstart -= n),
          (e.block_start -= n),
          e.insert > e.strstart && (e.insert = e.strstart),
          Tv(e),
          (i += n)),
        e.strm.avail_in === 0)
      )
        break;
      if (
        ((t = Ys(e.strm, e.window, e.strstart + e.lookahead, i)), (e.lookahead += t), e.legacy_hash)
      ) {
        if (e.lookahead + e.insert >= Fe)
          for (
            r = e.strstart - e.insert,
              e.ins_h = e.window[r],
              e.ins_h = ol(e, e.ins_h, e.window[r + 1]);
            e.insert && (di(e, r), r++, e.insert--, !(e.lookahead + e.insert < Fe));
          );
      } else if (e.lookahead + e.insert > Fe)
        for (
          r = e.strstart - e.insert;
          e.insert && (di(e, r), r++, e.insert--, !(e.lookahead + e.insert <= Fe));
        );
    } while (e.lookahead < Bt && e.strm.avail_in !== 0);
  },
  Rv = (e, n) => {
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
          i < t && ((i === 0 && n !== 4) || n === 0 || i !== r + e.strm.avail_in)))
      )
        break;
      ((a = n === 4 && i === r + e.strm.avail_in ? 1 : 0),
        Ks(e, 0, 0, a),
        (e.pending_buf[e.pending - 4] = i),
        (e.pending_buf[e.pending - 3] = i >> 8),
        (e.pending_buf[e.pending - 2] = ~i),
        (e.pending_buf[e.pending - 1] = ~i >> 8),
        qs(e.strm),
        r &&
          (r > i && (r = i),
          e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
          (e.strm.next_out += r),
          (e.strm.avail_out -= r),
          (e.strm.total_out += r),
          (e.block_start += r),
          (i -= r)),
        i &&
          (Ys(e.strm, e.strm.output, e.strm.next_out, i),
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
        ? rl
        : n !== 0 && n !== 4 && e.strm.avail_in === 0 && e.strstart === e.block_start
          ? nl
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
              (Ys(e.strm, e.window, e.strstart, o),
              (e.strstart += o),
              (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
            e.high_water < e.strstart && (e.high_water = e.strstart),
            (o = (e.bi_valid + 42) >> 3),
            (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
            (t = o > e.w_size ? e.w_size : o),
            (r = e.strstart - e.block_start),
            (r >= t || ((r || n === 4) && n !== 0 && e.strm.avail_in === 0 && r <= o)) &&
              ((i = r > o ? o : r),
              (a = n === 4 && e.strm.avail_in === 0 && i === r ? 1 : 0),
              Ks(e, e.block_start, i, a),
              (e.block_start += i),
              qs(e.strm)),
            a ? il : yn)
    );
  },
  zs = (e, n) => {
    let t, i;
    for (;;) {
      if (e.lookahead < Bt) {
        if ((dh(e), e.lookahead < Bt && n === 0)) return yn;
        if (e.lookahead === 0) break;
      }
      if (
        ((t = 0),
        e.lookahead >= Fe && (t = di(e, e.strstart)),
        t !== 0 && e.strstart - t <= e.w_size - Bt && (e.match_length = uh(e, t)),
        e.match_length >= Fe)
      )
        if (
          ((i = er(e, e.strstart - e.match_start, e.match_length - Fe)),
          (e.lookahead -= e.match_length),
          e.match_length <= e.max_lazy_match && e.lookahead >= Fe)
        ) {
          e.match_length--;
          do (e.strstart++, (t = di(e, e.strstart)));
          while (--e.match_length !== 0);
          e.strstart++;
        } else
          ((e.strstart += e.match_length),
            (e.match_length = 0),
            e.legacy_hash &&
              ((e.ins_h = e.window[e.strstart]),
              (e.ins_h = ol(e, e.ins_h, e.window[e.strstart + 1]))));
      else ((i = er(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
      if (i && (En(e, !1), e.strm.avail_out === 0)) return yn;
    }
    return (
      (e.insert = e.strstart < Fe - 1 ? e.strstart : Fe - 1),
      n === 4
        ? (En(e, !0), e.strm.avail_out === 0 ? il : rl)
        : e.sym_next && (En(e, !1), e.strm.avail_out === 0)
          ? yn
          : nl
    );
  },
  ui = (e, n) => {
    let t, i, r;
    for (;;) {
      if (e.lookahead < Bt) {
        if ((dh(e), e.lookahead < Bt && n === 0)) return yn;
        if (e.lookahead === 0) break;
      }
      if (
        ((t = 0),
        e.lookahead >= Fe && (t = di(e, e.strstart)),
        (e.prev_length = e.match_length),
        (e.prev_match = e.match_start),
        (e.match_length = Fe - 1),
        t !== 0 &&
          e.prev_length < e.max_lazy_match &&
          e.strstart - t <= e.w_size - Bt &&
          ((e.match_length = uh(e, t)),
          e.match_length <= 5 &&
            (e.strategy === 1 || (e.match_length === Fe && e.strstart - e.match_start > 4096)) &&
            (e.match_length = Fe - 1)),
        e.prev_length >= Fe && e.match_length <= e.prev_length)
      ) {
        ((r = e.strstart + e.lookahead - Fe),
          (i = er(e, e.strstart - 1 - e.prev_match, e.prev_length - Fe)),
          (e.lookahead -= e.prev_length - 1),
          (e.prev_length -= 2));
        do ++e.strstart <= r && (t = di(e, e.strstart));
        while (--e.prev_length !== 0);
        if (
          ((e.match_available = 0),
          (e.match_length = Fe - 1),
          e.strstart++,
          i && (En(e, !1), e.strm.avail_out === 0))
        )
          return yn;
      } else if (e.match_available) {
        if (
          ((i = er(e, 0, e.window[e.strstart - 1])),
          i && En(e, !1),
          e.strstart++,
          e.lookahead--,
          e.strm.avail_out === 0)
        )
          return yn;
      } else ((e.match_available = 1), e.strstart++, e.lookahead--);
    }
    return (
      e.match_available && ((i = er(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
      (e.insert = e.strstart < Fe - 1 ? e.strstart : Fe - 1),
      n === 4
        ? (En(e, !0), e.strm.avail_out === 0 ? il : rl)
        : e.sym_next && (En(e, !1), e.strm.avail_out === 0)
          ? yn
          : nl
    );
  };
var Rt = class {
    constructor(e, n, t, i, r) {
      ((this.good_length = e),
        (this.max_lazy = n),
        (this.nice_length = t),
        (this.max_chain = i),
        (this.func = r));
    }
  },
  T2 = [
    new Rt(0, 0, 0, 0, Rv),
    new Rt(4, 4, 8, 4, zs),
    new Rt(4, 5, 16, 8, zs),
    new Rt(4, 6, 32, 32, zs),
    new Rt(4, 4, 16, 16, ui),
    new Rt(8, 16, 32, 32, ui),
    new Rt(8, 16, 128, 128, ui),
    new Rt(8, 32, 128, 256, ui),
    new Rt(32, 128, 258, 1024, ui),
    new Rt(32, 258, 258, 4096, ui),
  ];
var fo = 16209,
  Bv = 16191;
function zv(e, n) {
  let t,
    i,
    r,
    o,
    a,
    s,
    c,
    l,
    f,
    d,
    u,
    h,
    p,
    g,
    b,
    m,
    _,
    v,
    y,
    M,
    O,
    S,
    I,
    C,
    F = e.state;
  ((t = e.next_in),
    (I = e.input),
    (i = t + (e.avail_in - 5)),
    (r = e.next_out),
    (C = e.output),
    (o = r - (n - e.avail_out)),
    (a = r + (e.avail_out - 257)),
    (s = F.dmax),
    (c = F.wsize),
    (l = F.whave),
    (f = F.wnext),
    (d = F.window),
    (u = F.hold),
    (h = F.bits),
    (p = F.lencode),
    (g = F.distcode),
    (b = (1 << F.lenbits) - 1),
    (m = (1 << F.distbits) - 1));
  e: do {
    (h < 15 && ((u += I[t++] << h), (h += 8), (u += I[t++] << h), (h += 8)), (_ = p[u & b]));
    t: for (;;) {
      if (((v = _ >>> 24), (u >>>= v), (h -= v), (v = (_ >>> 16) & 255), v === 0))
        C[r++] = _ & 65535;
      else if (v & 16) {
        ((y = _ & 65535),
          (v &= 15),
          v &&
            (h < v && ((u += I[t++] << h), (h += 8)),
            (y += u & ((1 << v) - 1)),
            (u >>>= v),
            (h -= v)),
          h < 15 && ((u += I[t++] << h), (h += 8), (u += I[t++] << h), (h += 8)),
          (_ = g[u & m]));
        n: for (;;) {
          if (((v = _ >>> 24), (u >>>= v), (h -= v), (v = (_ >>> 16) & 255), v & 16)) {
            if (
              ((M = _ & 65535),
              (v &= 15),
              h < v && ((u += I[t++] << h), (h += 8), h < v && ((u += I[t++] << h), (h += 8))),
              (M += u & ((1 << v) - 1)),
              M > s)
            ) {
              ((e.msg = 'invalid distance too far back'), (F.mode = fo));
              break e;
            }
            if (((u >>>= v), (h -= v), (v = r - o), M > v)) {
              if (((v = M - v), v > l && F.sane)) {
                ((e.msg = 'invalid distance too far back'), (F.mode = fo));
                break e;
              }
              if (((O = 0), (S = d), f === 0)) {
                if (((O += c - v), v < y)) {
                  y -= v;
                  do C[r++] = d[O++];
                  while (--v);
                  ((O = r - M), (S = C));
                }
              } else if (f < v) {
                if (((O += c + f - v), (v -= f), v < y)) {
                  y -= v;
                  do C[r++] = d[O++];
                  while (--v);
                  if (((O = 0), f < y)) {
                    ((v = f), (y -= v));
                    do C[r++] = d[O++];
                    while (--v);
                    ((O = r - M), (S = C));
                  }
                }
              } else if (((O += f - v), v < y)) {
                y -= v;
                do C[r++] = d[O++];
                while (--v);
                ((O = r - M), (S = C));
              }
              for (; y > 2;) ((C[r++] = S[O++]), (C[r++] = S[O++]), (C[r++] = S[O++]), (y -= 3));
              y && ((C[r++] = S[O++]), y > 1 && (C[r++] = S[O++]));
            } else {
              O = r - M;
              do ((C[r++] = C[O++]), (C[r++] = C[O++]), (C[r++] = C[O++]), (y -= 3));
              while (y > 2);
              y && ((C[r++] = C[O++]), y > 1 && (C[r++] = C[O++]));
            }
          } else if ((v & 64) === 0) {
            _ = g[(_ & 65535) + (u & ((1 << v) - 1))];
            continue n;
          } else {
            ((e.msg = 'invalid distance code'), (F.mode = fo));
            break e;
          }
          break;
        }
      } else if ((v & 64) === 0) {
        _ = p[(_ & 65535) + (u & ((1 << v) - 1))];
        continue t;
      } else if (v & 32) {
        F.mode = Bv;
        break e;
      } else {
        ((e.msg = 'invalid literal/length code'), (F.mode = fo));
        break e;
      }
      break;
    }
  } while (t < i && r < a);
  ((y = h >> 3),
    (t -= y),
    (h -= y << 3),
    (u &= (1 << h) - 1),
    (e.next_in = t),
    (e.next_out = r),
    (e.avail_in = t < i ? 5 + (i - t) : 5 - (t - i)),
    (e.avail_out = r < a ? 257 + (a - r) : 257 - (r - a)),
    (F.hold = u),
    (F.bits = h));
}
var uo = 15,
  _0 = 852,
  S0 = 592,
  x0 = 0,
  js = 1,
  k0 = 2,
  jv = new Uint16Array([
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
    163, 195, 227, 258, 0, 0,
  ]),
  Nv = new Uint8Array([
    16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20, 20,
    21, 21, 21, 21, 16, 199, 75,
  ]),
  Vv = new Uint16Array([
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
    3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
  ]),
  Gv = new Uint8Array([
    16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 26,
    27, 27, 28, 28, 29, 29, 64, 64,
  ]),
  tr = (e, n, t, i, r, o, a, s) => {
    let c = s.bits,
      l = 0,
      f = 0,
      d = 0,
      u = 0,
      h = 0,
      p = 0,
      g = 0,
      b = 0,
      m = 0,
      _ = 0,
      v,
      y,
      M,
      O,
      S,
      I = null,
      C,
      F = new Uint16Array(16),
      L = new Uint16Array(16),
      R = null,
      z,
      V,
      G;
    for (l = 0; l <= uo; l++) F[l] = 0;
    for (f = 0; f < i; f++) F[n[t + f]]++;
    for (h = c, u = uo; u >= 1 && F[u] === 0; u--);
    if ((h > u && (h = u), u === 0))
      return ((r[o++] = 20971520), (r[o++] = 20971520), (s.bits = 1), 0);
    for (d = 1; d < u && F[d] === 0; d++);
    for (h < d && (h = d), b = 1, l = 1; l <= uo; l++)
      if (((b <<= 1), (b -= F[l]), b < 0)) return -1;
    if (b > 0 && (e === x0 || u !== 1)) return -1;
    for (L[1] = 0, l = 1; l < uo; l++) L[l + 1] = L[l] + F[l];
    for (f = 0; f < i; f++) n[t + f] !== 0 && (a[L[n[t + f]]++] = f);
    if (
      (e === x0
        ? ((I = R = a), (C = 20))
        : e === js
          ? ((I = jv), (R = Nv), (C = 257))
          : ((I = Vv), (R = Gv), (C = 0)),
      (_ = 0),
      (f = 0),
      (l = d),
      (S = o),
      (p = h),
      (g = 0),
      (M = -1),
      (m = 1 << h),
      (O = m - 1),
      (e === js && m > _0) || (e === k0 && m > S0))
    )
      return 1;
    for (;;) {
      ((z = l - g),
        a[f] + 1 < C
          ? ((V = 0), (G = a[f]))
          : a[f] >= C
            ? ((V = R[a[f] - C]), (G = I[a[f] - C]))
            : ((V = 96), (G = 0)),
        (v = 1 << (l - g)),
        (y = 1 << p),
        (d = y));
      do ((y -= v), (r[S + (_ >> g) + y] = (z << 24) | (V << 16) | G | 0));
      while (y !== 0);
      for (v = 1 << (l - 1); _ & v;) v >>= 1;
      if ((v !== 0 ? ((_ &= v - 1), (_ += v)) : (_ = 0), f++, --F[l] === 0)) {
        if (l === u) break;
        l = n[t + a[f]];
      }
      if (l > h && (_ & O) !== M) {
        for (
          g === 0 && (g = h), S += d, p = l - g, b = 1 << p;
          p + g < u && ((b -= F[p + g]), !(b <= 0));
        )
          (p++, (b <<= 1));
        if (((m += 1 << p), (e === js && m > _0) || (e === k0 && m > S0))) return 1;
        ((M = _ & O), (r[M] = (h << 24) | (p << 16) | (S - o) | 0));
      }
    }
    return (_ !== 0 && (r[S + _] = ((l - g) << 24) | 4194304), (s.bits = h), 0);
  },
  $v = 0,
  hh = 1,
  ph = 2,
  bo = 16180,
  I0 = 16181,
  M0 = 16182,
  C0 = 16183,
  O0 = 16184,
  A0 = 16185,
  D0 = 16186,
  F0 = 16187,
  E0 = 16188,
  L0 = 16189,
  yo = 16190,
  nn = 16191,
  Ns = 16192,
  P0 = 16193,
  Vs = 16194,
  U0 = 16195,
  T0 = 16196,
  R0 = 16197,
  B0 = 16198,
  ho = 16199,
  po = 16200,
  z0 = 16201,
  j0 = 16202,
  N0 = 16203,
  V0 = 16204,
  G0 = 16205,
  Gs = 16206,
  $0 = 16207,
  H0 = 16208,
  Oe = 16209,
  Js = 16210,
  gh = 16211,
  Hv = 852,
  Xv = 592;
var X0 = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24),
  Zv = class {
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
  pi = e => {
    if (!e) return 1;
    let n = e.state;
    return !n || n.strm !== e || n.mode < bo || n.mode > gh ? 1 : 0;
  },
  Wv = e => {
    if (pi(e)) return -2;
    let n = e.state;
    return (
      (e.total_in = e.total_out = n.total = 0),
      (e.msg = ''),
      n.wrap && (e.adler = n.wrap & 1),
      (n.mode = bo),
      (n.last = 0),
      (n.havedict = 0),
      (n.flags = -1),
      (n.dmax = 32768),
      (n.head = null),
      (n.hold = 0),
      (n.bits = 0),
      (n.lencode = n.lendyn = new Int32Array(Hv)),
      (n.distcode = n.distdyn = new Int32Array(Xv)),
      (n.sane = 1),
      (n.back = -1),
      0
    );
  },
  mh = e => {
    if (pi(e)) return -2;
    let n = e.state;
    return ((n.wsize = 0), (n.whave = 0), (n.wnext = 0), Wv(e));
  },
  Kv = (e, n) => {
    let t;
    if (pi(e)) return -2;
    let i = e.state;
    return (
      n < 0 ? ((t = 0), (n = -n)) : ((t = (n >> 4) + 5), n < 48 && (n &= 15)),
      n && (n < 8 || n > 15)
        ? -2
        : (i.window !== null && i.wbits !== n && (i.window = null),
          (i.wrap = t),
          (i.wbits = n),
          mh(e))
    );
  },
  qv = (e, n) => {
    if (!e) return -2;
    let t = new Zv();
    ((e.state = t), (t.strm = e), (t.window = null), (t.mode = bo));
    let i = Kv(e, n);
    return (i !== 0 && (e.state = null), i);
  };
var Z0 = !0,
  $s,
  Hs,
  Yv = e => {
    if (Z0) {
      (($s = new Int32Array(512)), (Hs = new Int32Array(32)));
      let n = 0;
      for (; n < 144;) e.lens[n++] = 8;
      for (; n < 256;) e.lens[n++] = 9;
      for (; n < 280;) e.lens[n++] = 7;
      for (; n < 288;) e.lens[n++] = 8;
      for (tr(hh, e.lens, 0, 288, $s, 0, e.work, { bits: 9 }), n = 0; n < 32;) e.lens[n++] = 5;
      (tr(ph, e.lens, 0, 32, Hs, 0, e.work, { bits: 5 }), (Z0 = !1));
    }
    ((e.lencode = $s), (e.lenbits = 9), (e.distcode = Hs), (e.distbits = 5));
  },
  yh = (e, n, t, i) => {
    let r,
      o = e.state;
    return (
      o.window === null && (o.window = new Uint8Array(1 << o.wbits)),
      o.wsize === 0 && ((o.wsize = 1 << o.wbits), (o.wnext = 0), (o.whave = 0)),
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
  Xs = (e, n) => {
    let t,
      i,
      r,
      o,
      a,
      s,
      c,
      l,
      f,
      d,
      u,
      h,
      p,
      g,
      b = 0,
      m,
      _,
      v,
      y,
      M,
      O,
      S,
      I,
      C = new Uint8Array(4),
      F,
      L,
      R = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
    if (pi(e) || !e.output || (!e.input && e.avail_in !== 0)) return -2;
    ((t = e.state),
      t.mode === nn && (t.mode = Ns),
      (a = e.next_out),
      (r = e.output),
      (c = e.avail_out),
      (o = e.next_in),
      (i = e.input),
      (s = e.avail_in),
      (l = t.hold),
      (f = t.bits),
      (d = s),
      (u = c),
      (I = 0));
    e: for (;;)
      switch (t.mode) {
        case bo:
          if (t.wrap === 0) {
            t.mode = Ns;
            break;
          }
          for (; f < 16;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if (t.wrap & 2 && l === 35615) {
            (t.wbits === 0 && (t.wbits = 15),
              (t.check = 0),
              (C[0] = l & 255),
              (C[1] = (l >>> 8) & 255),
              (t.check = wt(t.check, C, 2, 0)),
              (l = 0),
              (f = 0),
              (t.mode = I0));
            break;
          }
          if ((t.head && (t.head.done = !1), !(t.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)) {
            ((e.msg = 'incorrect header check'), (t.mode = Oe));
            break;
          }
          if ((l & 15) !== 8) {
            ((e.msg = 'unknown compression method'), (t.mode = Oe));
            break;
          }
          if (
            ((l >>>= 4),
            (f -= 4),
            (S = (l & 15) + 8),
            t.wbits === 0 && (t.wbits = S),
            S > 15 || S > t.wbits)
          ) {
            ((e.msg = 'invalid window size'), (t.mode = Oe));
            break;
          }
          ((t.dmax = 1 << t.wbits),
            (t.flags = 0),
            (e.adler = t.check = 1),
            (t.mode = l & 512 ? L0 : nn),
            (l = 0),
            (f = 0));
          break;
        case I0:
          for (; f < 16;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if (((t.flags = l), (t.flags & 255) !== 8)) {
            ((e.msg = 'unknown compression method'), (t.mode = Oe));
            break;
          }
          if (t.flags & 57344) {
            ((e.msg = 'unknown header flags set'), (t.mode = Oe));
            break;
          }
          (t.head && (t.head.text = (l >> 8) & 1),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (t.check = wt(t.check, C, 2, 0))),
            (l = 0),
            (f = 0),
            (t.mode = M0));
        case M0:
          for (; f < 32;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          (t.head && (t.head.time = l >>> 0),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((C[0] = l & 255),
              (C[1] = (l >>> 8) & 255),
              (C[2] = (l >>> 16) & 255),
              (C[3] = (l >>> 24) & 255),
              (t.check = wt(t.check, C, 4, 0))),
            (l = 0),
            (f = 0),
            (t.mode = C0));
        case C0:
          for (; f < 16;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          (t.head && ((t.head.xflags = l & 255), (t.head.os = l >> 8)),
            t.flags & 512 &&
              t.wrap & 4 &&
              ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (t.check = wt(t.check, C, 2, 0))),
            (l = 0),
            (f = 0),
            (t.mode = O0));
        case O0:
          if (t.flags & 1024) {
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.length = l),
              t.head && (t.head.extra_len = l),
              t.flags & 512 &&
                t.wrap & 4 &&
                ((C[0] = l & 255), (C[1] = (l >>> 8) & 255), (t.check = wt(t.check, C, 2, 0))),
              (l = 0),
              (f = 0));
          } else t.head && (t.head.extra = null);
          t.mode = A0;
        case A0:
          if (
            t.flags & 1024 &&
            ((h = t.length),
            h > s && (h = s),
            h &&
              (t.head &&
                ((S = t.head.extra_len - t.length),
                t.head.extra || (t.head.extra = new Uint8Array(t.head.extra_len)),
                t.head.extra.set(i.subarray(o, o + h), S)),
              t.flags & 512 && t.wrap & 4 && (t.check = wt(t.check, i, h, o)),
              (s -= h),
              (o += h),
              (t.length -= h)),
            t.length)
          )
            break e;
          ((t.length = 0), (t.mode = D0));
        case D0:
          if (t.flags & 2048) {
            if (s === 0) break e;
            h = 0;
            do
              ((S = i[o + h++]),
                t.head &&
                  S &&
                  t.length < 65536 &&
                  ((t.head.name += String.fromCharCode(S)), t.length++));
            while (S && h < s);
            if (
              (t.flags & 512 && t.wrap & 4 && (t.check = wt(t.check, i, h, o)),
              (s -= h),
              (o += h),
              S)
            )
              break e;
          } else t.head && (t.head.name = null);
          ((t.length = 0), (t.mode = F0));
        case F0:
          if (t.flags & 4096) {
            if (s === 0) break e;
            h = 0;
            do
              ((S = i[o + h++]),
                t.head &&
                  S &&
                  t.length < 65536 &&
                  ((t.head.comment += String.fromCharCode(S)), t.length++));
            while (S && h < s);
            if (
              (t.flags & 512 && t.wrap & 4 && (t.check = wt(t.check, i, h, o)),
              (s -= h),
              (o += h),
              S)
            )
              break e;
          } else t.head && (t.head.comment = null);
          t.mode = E0;
        case E0:
          if (t.flags & 512) {
            for (; f < 16;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (t.wrap & 4 && l !== (t.check & 65535)) {
              ((e.msg = 'header crc mismatch'), (t.mode = Oe));
              break;
            }
            ((l = 0), (f = 0));
          }
          (t.head && ((t.head.hcrc = (t.flags >> 9) & 1), (t.head.done = !0)),
            (e.adler = t.check = 0),
            (t.mode = nn));
          break;
        case L0:
          for (; f < 32;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          ((e.adler = t.check = X0(l)), (l = 0), (f = 0), (t.mode = yo));
        case yo:
          if (t.havedict === 0)
            return (
              (e.next_out = a),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = s),
              (t.hold = l),
              (t.bits = f),
              2
            );
          ((e.adler = t.check = 1), (t.mode = nn));
        case nn:
          if (n === 5 || n === 6) break e;
        case Ns:
          if (t.last) {
            ((l >>>= f & 7), (f -= f & 7), (t.mode = Gs));
            break;
          }
          for (; f < 3;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          switch (((t.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
            case 0:
              t.mode = P0;
              break;
            case 1:
              if ((Yv(t), (t.mode = ho), n === 6)) {
                ((l >>>= 2), (f -= 2));
                break e;
              }
              break;
            case 2:
              t.mode = T0;
              break;
            case 3:
              ((e.msg = 'invalid block type'), (t.mode = Oe));
          }
          ((l >>>= 2), (f -= 2));
          break;
        case P0:
          for (l >>>= f & 7, f -= f & 7; f < 32;) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
            ((e.msg = 'invalid stored block lengths'), (t.mode = Oe));
            break;
          }
          if (((t.length = l & 65535), (l = 0), (f = 0), (t.mode = Vs), n === 6)) break e;
        case Vs:
          t.mode = U0;
        case U0:
          if (((h = t.length), h)) {
            if ((h > s && (h = s), h > c && (h = c), h === 0)) break e;
            (r.set(i.subarray(o, o + h), a),
              (s -= h),
              (o += h),
              (c -= h),
              (a += h),
              (t.length -= h));
            break;
          }
          t.mode = nn;
          break;
        case T0:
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
            ((e.msg = 'too many length or distance symbols'), (t.mode = Oe));
            break;
          }
          ((t.have = 0), (t.mode = R0));
        case R0:
          for (; t.have < t.ncode;) {
            for (; f < 3;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.lens[R[t.have++]] = l & 7), (l >>>= 3), (f -= 3));
          }
          for (; t.have < 19;) t.lens[R[t.have++]] = 0;
          if (
            ((t.lencode = t.lendyn),
            (t.lenbits = 7),
            (F = { bits: t.lenbits }),
            (I = tr($v, t.lens, 0, 19, t.lencode, 0, t.work, F)),
            (t.lenbits = F.bits),
            I)
          ) {
            ((e.msg = 'invalid code lengths set'), (t.mode = Oe));
            break;
          }
          ((t.have = 0), (t.mode = B0));
        case B0:
          for (; t.have < t.nlen + t.ndist;) {
            for (
              ;
              (b = t.lencode[l & ((1 << t.lenbits) - 1)]),
                (m = b >>> 24),
                (_ = (b >>> 16) & 255),
                (v = b & 65535),
                !(m <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (v < 16) ((l >>>= m), (f -= m), (t.lens[t.have++] = v));
            else {
              if (v === 16) {
                for (L = m + 2; f < L;) {
                  if (s === 0) break e;
                  (s--, (l += i[o++] << f), (f += 8));
                }
                if (((l >>>= m), (f -= m), t.have === 0)) {
                  ((e.msg = 'invalid bit length repeat'), (t.mode = Oe));
                  break;
                }
                ((S = t.lens[t.have - 1]), (h = 3 + (l & 3)), (l >>>= 2), (f -= 2));
              } else if (v === 17) {
                for (L = m + 3; f < L;) {
                  if (s === 0) break e;
                  (s--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= m), (f -= m), (S = 0), (h = 3 + (l & 7)), (l >>>= 3), (f -= 3));
              } else {
                for (L = m + 7; f < L;) {
                  if (s === 0) break e;
                  (s--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= m), (f -= m), (S = 0), (h = 11 + (l & 127)), (l >>>= 7), (f -= 7));
              }
              if (t.have + h > t.nlen + t.ndist) {
                ((e.msg = 'invalid bit length repeat'), (t.mode = Oe));
                break;
              }
              for (; h--;) t.lens[t.have++] = S;
            }
          }
          if (t.mode === Oe) break;
          if (t.lens[256] === 0) {
            ((e.msg = 'invalid code -- missing end-of-block'), (t.mode = Oe));
            break;
          }
          if (
            ((t.lenbits = 9),
            (F = { bits: t.lenbits }),
            (I = tr(hh, t.lens, 0, t.nlen, t.lencode, 0, t.work, F)),
            (t.lenbits = F.bits),
            I)
          ) {
            ((e.msg = 'invalid literal/lengths set'), (t.mode = Oe));
            break;
          }
          if (
            ((t.distbits = 6),
            (t.distcode = t.distdyn),
            (F = { bits: t.distbits }),
            (I = tr(ph, t.lens, t.nlen, t.ndist, t.distcode, 0, t.work, F)),
            (t.distbits = F.bits),
            I)
          ) {
            ((e.msg = 'invalid distances set'), (t.mode = Oe));
            break;
          }
          if (((t.mode = ho), n === 6)) break e;
        case ho:
          t.mode = po;
        case po:
          if (s >= 6 && c >= 258) {
            ((e.next_out = a),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = s),
              (t.hold = l),
              (t.bits = f),
              zv(e, u),
              (a = e.next_out),
              (r = e.output),
              (c = e.avail_out),
              (o = e.next_in),
              (i = e.input),
              (s = e.avail_in),
              (l = t.hold),
              (f = t.bits),
              t.mode === nn && (t.back = -1));
            break;
          }
          for (
            t.back = 0;
            (b = t.lencode[l & ((1 << t.lenbits) - 1)]),
              (m = b >>> 24),
              (_ = (b >>> 16) & 255),
              (v = b & 65535),
              !(m <= f);
          ) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if (_ && (_ & 240) === 0) {
            for (
              y = m, M = _, O = v;
              (b = t.lencode[O + ((l & ((1 << (y + M)) - 1)) >> y)]),
                (m = b >>> 24),
                (_ = (b >>> 16) & 255),
                (v = b & 65535),
                !(y + m <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= y), (f -= y), (t.back += y));
          }
          if (((l >>>= m), (f -= m), (t.back += m), (t.length = v), _ === 0)) {
            t.mode = G0;
            break;
          }
          if (_ & 32) {
            ((t.back = -1), (t.mode = nn));
            break;
          }
          if (_ & 64) {
            ((e.msg = 'invalid literal/length code'), (t.mode = Oe));
            break;
          }
          ((t.extra = _ & 15), (t.mode = z0));
        case z0:
          if (t.extra) {
            for (L = t.extra; f < L;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.length += l & ((1 << t.extra) - 1)),
              (l >>>= t.extra),
              (f -= t.extra),
              (t.back += t.extra));
          }
          ((t.was = t.length), (t.mode = j0));
        case j0:
          for (
            ;
            (b = t.distcode[l & ((1 << t.distbits) - 1)]),
              (m = b >>> 24),
              (_ = (b >>> 16) & 255),
              (v = b & 65535),
              !(m <= f);
          ) {
            if (s === 0) break e;
            (s--, (l += i[o++] << f), (f += 8));
          }
          if ((_ & 240) === 0) {
            for (
              y = m, M = _, O = v;
              (b = t.distcode[O + ((l & ((1 << (y + M)) - 1)) >> y)]),
                (m = b >>> 24),
                (_ = (b >>> 16) & 255),
                (v = b & 65535),
                !(y + m <= f);
            ) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= y), (f -= y), (t.back += y));
          }
          if (((l >>>= m), (f -= m), (t.back += m), _ & 64)) {
            ((e.msg = 'invalid distance code'), (t.mode = Oe));
            break;
          }
          ((t.offset = v), (t.extra = _ & 15), (t.mode = N0));
        case N0:
          if (t.extra) {
            for (L = t.extra; f < L;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            ((t.offset += l & ((1 << t.extra) - 1)),
              (l >>>= t.extra),
              (f -= t.extra),
              (t.back += t.extra));
          }
          if (t.offset > t.dmax) {
            ((e.msg = 'invalid distance too far back'), (t.mode = Oe));
            break;
          }
          t.mode = V0;
        case V0:
          if (c === 0) break e;
          if (((h = u - c), t.offset > h)) {
            if (((h = t.offset - h), h > t.whave && t.sane)) {
              ((e.msg = 'invalid distance too far back'), (t.mode = Oe));
              break;
            }
            (h > t.wnext ? ((h -= t.wnext), (p = t.wsize - h)) : (p = t.wnext - h),
              h > t.length && (h = t.length),
              (g = t.window));
          } else ((g = r), (p = a - t.offset), (h = t.length));
          (h > c && (h = c), (c -= h), (t.length -= h));
          do r[a++] = g[p++];
          while (--h);
          t.length === 0 && (t.mode = po);
          break;
        case G0:
          if (c === 0) break e;
          ((r[a++] = t.length), c--, (t.mode = po));
          break;
        case Gs:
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
                (e.adler = t.check = t.flags ? wt(t.check, r, u, a - u) : mo(t.check, r, u, a - u)),
              (u = c),
              t.wrap & 4 && (t.flags ? l : X0(l)) !== t.check)
            ) {
              ((e.msg = 'incorrect data check'), (t.mode = Oe));
              break;
            }
            ((l = 0), (f = 0));
          }
          t.mode = $0;
        case $0:
          if (t.wrap && t.flags) {
            for (; f < 32;) {
              if (s === 0) break e;
              (s--, (l += i[o++] << f), (f += 8));
            }
            if (t.wrap & 4 && l !== (t.total & 4294967295)) {
              ((e.msg = 'incorrect length check'), (t.mode = Oe));
              break;
            }
            ((l = 0), (f = 0));
          }
          t.mode = H0;
        case H0:
          I = 1;
          break e;
        case Oe:
          I = -3;
          break e;
        case Js:
          return -4;
        case gh:
        default:
          return -2;
      }
    return (
      (e.next_out = a),
      (e.avail_out = c),
      (e.next_in = o),
      (e.avail_in = s),
      (t.hold = l),
      (t.bits = f),
      (t.wsize || (u !== e.avail_out && t.mode < Oe && (t.mode < Gs || n !== 4))) &&
      yh(e, e.output, e.next_out, u - e.avail_out)
        ? ((t.mode = Js), -4)
        : ((d -= e.avail_in),
          (u -= e.avail_out),
          (e.total_in += d),
          (e.total_out += u),
          (t.total += u),
          t.wrap & 4 &&
            u &&
            (e.adler = t.check =
              t.flags ? wt(t.check, r, u, e.next_out - u) : mo(t.check, r, u, e.next_out - u)),
          (e.data_type =
            t.bits +
            (t.last ? 64 : 0) +
            (t.mode === nn ? 128 : 0) +
            (t.mode === ho || t.mode === Vs ? 256 : 0)),
          ((d === 0 && u === 0) || n === 4) && I === 0 && (I = -5),
          I)
    );
  },
  W0 = e => {
    if (pi(e)) return -2;
    let n = e.state;
    return (n.window && (n.window = null), (e.state = null), 0);
  };
var K0 = (e, n) => {
    let t = n.length,
      i,
      r,
      o;
    return pi(e) || ((i = e.state), i.wrap !== 0 && i.mode !== yo)
      ? -2
      : i.mode === yo && ((r = 1), (r = mo(r, n, t, 0)), r !== i.check)
        ? -3
        : ((o = yh(e, n, t, t)), o ? ((i.mode = Js), -4) : ((i.havedict = 1), 0));
  },
  Jv = class {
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
var Qv = e => {
  let n = new Uint8Array(e.reduce((i, r) => i + r.length, 0)),
    t = 0;
  for (let i of e) (n.set(i, t), (t += i.length));
  return n;
};
var q0 = Object.prototype.toString,
  ew = { chunkSize: 1024 * 64, windowBits: 15, raw: !1, dictionary: new Uint8Array(0) },
  tw = class {
    constructor(e = {}) {
      Vt(this, 'options');
      Vt(this, 'err');
      Vt(this, 'msg');
      Vt(this, 'ended');
      Vt(this, 'started');
      Vt(this, 'chunks');
      Vt(this, 'strm');
      Vt(this, 'result');
      this.options = Object.assign({}, ew, e);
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
        (this.strm = new Jv()),
        (this.strm.avail_out = 0));
      let t = qv(this.strm, n.windowBits);
      if (t !== 0) throw new Error(Rs[t]);
      q0.call(n.dictionary) === '[object ArrayBuffer]' &&
        (n.dictionary = new Uint8Array(n.dictionary));
      let i = n.dictionary;
      if (n.raw && i.length && ((t = K0(this.strm, i)), t !== 0)) throw new Error(Rs[t]);
    }
    push(e, n = !1) {
      let t = this.strm,
        i = this.options.chunkSize,
        r,
        o,
        a;
      if (this.ended) return this.err === 0;
      for (
        typeof n == 'number' ? (o = n) : (o = n === !0 ? 4 : 0),
          q0.call(e) === '[object ArrayBuffer]' ? (t.input = new Uint8Array(e)) : (t.input = e),
          t.next_in = 0,
          t.avail_in = t.input.length,
          this.started || ((this.started = !0), this.onStart(t));
        ;
      ) {
        if (
          (t.avail_out === 0 &&
            ((t.output = new Uint8Array(i)), (t.next_out = 0), (t.avail_out = i)),
          (r = Xs(t, o)),
          r === 2)
        ) {
          let s = this.options.dictionary;
          s.length && ((r = K0(t, s)), r === 0 ? (r = Xs(t, o)) : r === -3 && (r = 2));
        }
        for (
          ;
          t.avail_in > 0 &&
          r === 1 &&
          t.state.wrap & 2 &&
          t.state.flags !== 0 &&
          t.input[t.next_in] !== 0;
        )
          (mh(t), (r = Xs(t, o)));
        if (r === -2 || r === -3 || r === 2 || r === -4) break;
        if (
          ((a = t.avail_out),
          t.next_out &&
            (t.avail_out === 0 || r === 1 || o > 0) &&
            (this.onData(
              t.output.length === t.next_out ? t.output : t.output.subarray(0, t.next_out)
            ),
            (t.avail_out = 0),
            (t.next_out = 0)),
          !((r === 0 || r === -5) && a === 0))
        ) {
          if (r === 1) {
            r = W0(this.strm);
            break;
          }
          if (t.avail_in === 0) {
            if (o === 4) {
              ((r = W0(this.strm)), r === 0 && (r = -5));
              break;
            }
            return !0;
          }
        }
      }
      return (
        (this.err = r),
        (this.msg = t.msg || Rs[r]),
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
      (e === 0 && (this.result = Qv(this.chunks)), (this.chunks = []));
    }
  };
function bh(e, n = {}) {
  let t = new tw(n);
  if ((t.push(e, !0), t.err)) throw new Error(t.msg);
  let i = t.result;
  return n.toText ? new TextDecoder().decode(i) : i;
}
async function vh(e) {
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
async function wh(e, n) {
  let t = [];
  for (let i of e) t.push(await n(i));
  return t;
}
var Mh = [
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
  nw = new Set(Mh.map(e => e.id)),
  sl = new Set(Mh.filter(e => e.arithmetic).map(e => e.id)),
  iw = new Set([
    'normal',
    'multiply',
    'screen',
    'overlay',
    'darken',
    'lighten',
    'difference',
    'exclusion',
  ]);
function rw(e, n) {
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
function ow(e, n, t) {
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
    default:
      return n;
  }
}
function aw(e, n, t, i = 1) {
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
    default:
      return n;
  }
}
function zt(e, n, t) {
  return t <= 0 ? e : t >= 1 ? n : Number.isFinite(e) && Number.isFinite(n) ? e + (n - e) * t : NaN;
}
function Ln(e, n, t, i, r) {
  return i <= 0 || t >= 1
    ? n
    : !Number.isFinite(e) || !Number.isFinite(n)
      ? NaN
      : (n * t + e * i * (1 - t)) / r;
}
function Ch(e, n, t, i, r, o, a) {
  if (r <= 0) return n;
  if (t === 'normal') return Ln(e, n, i, r, o);
  if (!Number.isFinite(e) || !Number.isFinite(n)) return NaN;
  let s = aw(e, n, t, a);
  return ((1 - i) * r * e + (1 - r) * i * n + r * i * s) / o;
}
function nr(e, n, t, i, r) {
  let o = n[t] > 0,
    a = r === 4 ? 3 : r;
  for (let s = 0; s < a; s++) e[i + s] = NaN;
  return ((n[t] = 1), r === 4 && (e[i + 3] = 1), o ? 0 : 1);
}
function sw(e) {
  return e.some(n => sl.has(n.blendMode ?? 'normal'))
    ? e.some(n => n.channels >= 3)
      ? 3
      : 1
    : e.some(n => n.channels === 2 || n.channels === 4)
      ? 4
      : e.some(n => n.channels >= 3)
        ? 3
        : 1;
}
function lw(e, n, t, i, r, o = 1) {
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
function cw(e, n, t, i, r, o, a, s, c, l, f, d, u, h) {
  let p = e.data,
    g = e.channels,
    b = d >= 1,
    m = h / (e.typeMax || h);
  if (i === 4 && g <= 2) {
    for (let _ = a; _ < c; _++) {
      let v = _ * r + o,
        y = v * 4,
        M = ((_ - f) * e.width + (o - l)) * g;
      for (let O = o; O < s; O++, v++, y += 4, M += g) {
        let S = g === 2 ? Number(p[M + 1]) / (e.typeMax || h) : 1;
        if (!Number.isFinite(S)) {
          u += nr(n, t, v, y, 4);
          continue;
        }
        let I = Math.max(0, Math.min(1, S * d));
        if (I <= 0) continue;
        let C = Number(p[M]) * m,
          F = t[v],
          L = I + F * (1 - I);
        (F <= 0
          ? ((n[y] = n[y + 1] = n[y + 2] = C), u++)
          : ((n[y] = Ln(n[y], C, I, F, L)),
            (n[y + 1] = Ln(n[y + 1], C, I, F, L)),
            (n[y + 2] = Ln(n[y + 2], C, I, F, L))),
          (t[v] = L),
          (n[y + 3] = L));
      }
    }
    return u;
  }
  if (i === 4 && g >= 3) {
    for (let _ = a; _ < c; _++) {
      let v = _ * r + o,
        y = v * 4,
        M = ((_ - f) * e.width + (o - l)) * g;
      for (let O = o; O < s; O++, v++, y += 4, M += g) {
        let S = g === 4 ? Number(p[M + 3]) / (e.typeMax || 255) : 1;
        if (!Number.isFinite(S)) {
          u += nr(n, t, v, y, 4);
          continue;
        }
        let I = Math.max(0, Math.min(1, S * d));
        if (I <= 0) continue;
        let C = t[v],
          F = I + C * (1 - I),
          L = p[M] * m,
          R = p[M + 1] * m,
          z = p[M + 2] * m;
        (C <= 0
          ? ((n[y] = L), (n[y + 1] = R), (n[y + 2] = z), u++)
          : ((n[y] = Ln(n[y], L, I, C, F)),
            (n[y + 1] = Ln(n[y + 1], R, I, C, F)),
            (n[y + 2] = Ln(n[y + 2], z, I, C, F))),
          (t[v] = F),
          (n[y + 3] = F));
      }
    }
    return u;
  }
  if (i === 1 && g === 1) {
    for (let _ = a; _ < c; _++) {
      let v = _ * r + o,
        y = (_ - f) * e.width + (o - l);
      for (let M = o; M < s; M++, v++, y++) {
        let O = p[y] * m;
        t[v] ? (n[v] = zt(n[v], O, d)) : ((n[v] = O), (t[v] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && g === 1) {
    for (let _ = a; _ < c; _++) {
      let v = _ * r + o,
        y = v * 3,
        M = (_ - f) * e.width + (o - l);
      for (let O = o; O < s; O++, v++, y += 3, M++) {
        let S = p[M] * m;
        t[v]
          ? b
            ? ((n[y] = S), (n[y + 1] = S), (n[y + 2] = S))
            : ((n[y] = zt(n[y], S, d)),
              (n[y + 1] = zt(n[y + 1], S, d)),
              (n[y + 2] = zt(n[y + 2], S, d)))
          : ((n[y] = S), (n[y + 1] = S), (n[y + 2] = S), (t[v] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && g === 4) {
    for (let _ = a; _ < c; _++) {
      let v = _ * r + o,
        y = v * 3,
        M = ((_ - f) * e.width + (o - l)) * 4;
      for (let O = o; O < s; O++, v++, y += 3, M += 4) {
        let S = Number(p[M + 3]) / (e.typeMax || 255);
        if (!Number.isFinite(S)) {
          u += nr(n, t, v, y, 3);
          continue;
        }
        let I = Math.max(0, Math.min(1, S * d));
        if (I <= 0) continue;
        let C = p[M] * m,
          F = p[M + 1] * m,
          L = p[M + 2] * m;
        t[v]
          ? ((n[y] = zt(n[y], C, I)),
            (n[y + 1] = zt(n[y + 1], F, I)),
            (n[y + 2] = zt(n[y + 2], L, I)))
          : ((n[y] = C), (n[y + 1] = F), (n[y + 2] = L), (t[v] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && g >= 3)
    for (let _ = a; _ < c; _++) {
      let v = _ * r + o,
        y = v * 3,
        M = ((_ - f) * e.width + (o - l)) * g;
      for (let O = o; O < s; O++, v++, y += 3, M += g) {
        let S = p[M] * m,
          I = p[M + 1] * m,
          C = p[M + 2] * m;
        t[v]
          ? b
            ? ((n[y] = S), (n[y + 1] = I), (n[y + 2] = C))
            : ((n[y] = zt(n[y], S, d)),
              (n[y + 1] = zt(n[y + 1], I, d)),
              (n[y + 2] = zt(n[y + 2], C, d)))
          : ((n[y] = S), (n[y + 1] = I), (n[y + 2] = C), (t[v] = 1), u++);
      }
    }
  return u;
}
function fw(e, n, t, i, r, o, a) {
  let s = e.data,
    c = e.typeMax || a,
    l = a / c;
  for (let f = 0, d = 0; f < t.length; f++, d += 4) {
    let u = Math.max(0, Math.min(1, (Number(s[d + 3]) / c) * r));
    if (!Number.isFinite(u)) {
      o += nr(n, t, f, d, 4);
      continue;
    }
    if (u <= 0) continue;
    let h = t[f],
      p = u + h * (1 - u);
    if (h <= 0) ((n[d] = s[d] * l), (n[d + 1] = s[d + 1] * l), (n[d + 2] = s[d + 2] * l), o++);
    else
      for (let g = 0; g < 3; g++) {
        let b = Number(s[d + g]) * l,
          m = n[d + g];
        n[d + g] = Ch(m, b, i, u, h, p, a);
      }
    ((t[f] = p), (n[d + 3] = p));
  }
  return o;
}
function ll(e, n, t) {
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
function Oh(e, n, t) {
  let i = n - Math.round(e.offsetX ?? 0),
    r = t - Math.round(e.offsetY ?? 0);
  if (i < 0 || r < 0 || i >= e.width || r >= e.height || !e.data) return 0;
  let o = (r * e.width + i) * e.channels,
    a = ll(e, n, t) * Math.max(0, Math.min(1, e.opacity ?? 1));
  if (a <= 0) return 0;
  let s =
    e.channels === 2 || e.channels === 4
      ? Number(e.data[o + e.channels - 1]) / (e.typeMax || 255)
      : 1;
  return Number.isFinite(s) ? Math.max(0, Math.min(1, s * a)) : NaN;
}
function uw(e, n, t) {
  let i = new Float32Array(n * t),
    r = Math.max(0, Math.round(e.offsetX ?? 0)),
    o = Math.max(0, Math.round(e.offsetY ?? 0)),
    a = Math.min(n, Math.round(e.offsetX ?? 0) + e.width),
    s = Math.min(t, Math.round(e.offsetY ?? 0) + e.height);
  for (let c = o; c < s; c++) for (let l = r; l < a; l++) i[c * n + l] = Oh(e, l, c);
  return i;
}
var _h = new WeakMap(),
  vo = { groupHits: 0, groupMisses: 0, clippingHits: 0, clippingMisses: 0 };
function Ah(e, n, t, i, r = new Set()) {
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
    let f = Ah(e, n, t, c, l),
      d = f.map(p => Fh(p)),
      u = _h.get(s),
      h;
    (u && u.width === n && u.height === t && Eh(u.snapshots, d)
      ? (vo.groupHits++, (h = u.surface))
      : (vo.groupMisses++,
        (h = Lh(f, n, t)),
        _h.set(s, { snapshots: d, width: n, height: t, surface: h })),
      a.push({
        ...s,
        kind: 'raster',
        parentId: void 0,
        data: h.data,
        width: n,
        height: t,
        channels: h.channels,
        isFloat: h.isFloat,
        typeMax: h.typeMax,
        offsetX: s.offsetX ?? 0,
        offsetY: s.offsetY ?? 0,
      }));
  }
  return a;
}
function dw(e, n) {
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
        l = (m, _) => (_.output - m.output) / Math.max(1e-6, _.input - m.input),
        f = l(r, o),
        d = i === 1 ? f : (l(s, r) + f) / 2,
        u = i === t.length - 1 ? f : (f + l(o, c)) / 2;
      ((!f || d * f < 0) && (d = 0), (!f || u * f < 0) && (u = 0));
      let h = (n - r.input) / a,
        p = h * h,
        g = p * h,
        b =
          (2 * g - 3 * p + 1) * r.output +
          (g - 2 * p + h) * a * d +
          (-2 * g + 3 * p) * o.output +
          (g - p) * a * u;
      return Math.max(Math.min(r.output, o.output), Math.min(Math.max(r.output, o.output), b));
    }
  return t[t.length - 1].output;
}
function Sh(e, n, t) {
  if (!n) return e;
  if (Array.isArray(n)) return (dw(n, (e * 255) / t) * t) / 255;
  let i = (e * 255) / t,
    r = n.shadowInput ?? 0,
    o = n.highlightInput ?? 255,
    a = Math.max(0.01, n.midtoneInput ?? 1),
    s = Math.max(0, Math.min(1, (i - r) / Math.max(1e-6, o - r))),
    c = n.shadowOutput ?? 0,
    l = n.highlightOutput ?? 255;
  return ((c + Math.pow(s, 1 / a) * (l - c)) * t) / 255;
}
function al(e, n, t) {
  let i = Math.max(e, n, t),
    r = Math.min(e, n, t),
    o = i - r,
    a = 0,
    s = (i + r) / 2;
  o && (a = 60 * (i === e ? ((n - t) / o) % 6 : i === n ? (t - e) / o + 2 : (e - n) / o + 4));
  let c = o ? o / (1 - Math.abs(2 * s - 1)) : 0;
  return [(a + 360) % 360, c, s];
}
function hw(e, n, t) {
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
function Dh(e, n) {
  let t = Math.abs(((e - n + 540) % 360) - 180);
  return t <= 30 ? 1 : t >= 60 ? 0 : (60 - t) / 30;
}
var xh = new WeakMap();
function pw(e, n) {
  if (e.type === 'hue/saturation') return gw(e);
  let t = xh.get(e);
  t || ((t = new Map()), xh.set(e, t));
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
              c[l] = Sh(Sh(f, e.rgb, n), e[s], n);
            }
            return c;
          }),
        })
      : (r = { kind: 'direct', value: e }),
    t.set(n, r),
    r
  );
}
function kh(e, n) {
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
function gw(e) {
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
    let a = kh(e[r], o);
    a && i.push(a);
  }
  return { kind: 'hue', colorize: n, master: kh(e.master, 0), bands: i };
}
function mw(e, n) {
  if (!n.configured) return Dh(e, n.center);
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
function yw(e, n, t) {
  let i = Math.max(0, Math.min(255, (n * 255) / t)),
    r = Math.floor(i),
    o = Math.min(255, r + 1),
    a = i - r;
  return e[r] + (e[o] - e[r]) * a;
}
function jt(e) {
  return Math.max(0, Math.min(1, e));
}
function bw(e, n, t = !1) {
  let i = [
      { position: 0, color: { r: 0, g: 0, b: 0 } },
      { position: 1, color: { r: 255, g: 255, b: 255 } },
    ],
    r = (e?.length ? e : i)
      .map(s => ({ ...s, position: jt(s.position) }))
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
      ].map(d => d / 255);
    }
  let a = r[r.length - 1].color;
  return [a.r / 255, a.g / 255, a.b / 255];
}
function vw(e, n, t, i) {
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
      let d = l || f;
      return (
        (r * (d.red ?? 0)) / 100 +
        (o * (d.green ?? 0)) / 100 +
        (a * (d.blue ?? 0)) / 100 +
        (d.constant ?? 0) / 100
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
    let c = al(r, o, a)[2],
      l = s(),
      f = [
        { value: e.shadows, weight: jt((0.5 - l) * 2) },
        { value: e.midtones, weight: 1 - Math.abs(l - 0.5) * 2 },
        { value: e.highlights, weight: jt((l - 0.5) * 2) },
      ];
    for (let { value: d, weight: u } of f)
      d &&
        u > 0 &&
        ((r += ((d.cyanRed || 0) / 100) * u),
        (o += ((d.magentaGreen || 0) / 100) * u),
        (a += ((d.yellowBlue || 0) / 100) * u));
    if (e.preserveLuminosity) {
      let [d, u] = al(jt(r), jt(o), jt(a));
      [r, o, a] = hw(d, u, c);
    }
  } else if (e.type === 'black & white') {
    let [c, l] = al(r, o, a),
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
      let b = Dh(c, f[g]);
      ((u += d[g] * b), (h += b));
    }
    r = o = a = s() + (((h ? u / h : 50) - 50) / 100) * l * 0.5;
  } else if (e.type === 'threshold') r = o = a = s() * 255 >= (e.level ?? 128) ? 1 : 0;
  else if (e.type === 'posterize') {
    let c = Math.max(2, Math.min(255, Math.round(e.levels ?? 4))),
      l = f => Math.round(f * (c - 1)) / (c - 1);
    ((r = l(r)), (o = l(o)), (a = l(a)));
  } else e.type === 'gradient map' && ([r, o, a] = bw(e.stops, jt(s()), e.reverse));
  return [jt(r), jt(o), jt(a)];
}
function ww(e, n, t, i, r, o) {
  let a = t === 4 ? 3 : t;
  if (i.kind === 'lut') {
    for (let s = 0; s < a; s++) {
      let c = e[n + s],
        l = yw(i.tables[Math.min(s, 2)], c, r);
      e[n + s] = c + (l - c) * o;
    }
    return;
  }
  if (i.kind === 'direct') {
    if (a >= 3) {
      let s = e[n],
        c = e[n + 1],
        l = e[n + 2],
        f = vw(i.value, s / r, c / r, l / r);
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
      d = c / r,
      u = l / r,
      h = Math.max(f, d, u),
      p = Math.min(f, d, u),
      g = h - p,
      b = 0,
      m = (h + p) / 2;
    g && (b = 60 * (h === f ? ((d - u) / g) % 6 : h === d ? (u - f) / g + 2 : (f - d) / g + 4));
    let _ = g ? g / (1 - Math.abs(2 * m - 1)) : 0;
    if (((b = (b + 360) % 360), i.colorize)) {
      ((b = i.colorize.hue), (_ = i.colorize.saturation));
      let R = i.colorize.delta;
      m = R < 0 ? m * (1 + R) : m + (1 - m) * R;
    } else {
      let R = b,
        z = i.master;
      z &&
        ((b = (b + z.hue * 1 + 360) % 360),
        (_ = Math.max(0, Math.min(1, _ + z.saturationStep * 1))),
        (m = Math.max(0, Math.min(1, m + z.lightnessStep * 1))));
      let V = i.bands;
      for (let G = 0; G < V.length; G++) {
        let J = V[G],
          Q = mw(R, J);
        Q <= 0 ||
          ((b = (b + J.hue * Q + 360) % 360),
          (_ = Math.max(0, Math.min(1, _ + J.saturationStep * Q))),
          (m = Math.max(0, Math.min(1, m + J.lightnessStep * Q))));
      }
    }
    let v = (1 - Math.abs(2 * m - 1)) * _,
      y = v * (1 - Math.abs(((b / 60) % 2) - 1)),
      M = m - v / 2,
      O,
      S,
      I;
    b < 60
      ? ((O = v), (S = y), (I = 0))
      : b < 120
        ? ((O = y), (S = v), (I = 0))
        : b < 180
          ? ((O = 0), (S = v), (I = y))
          : b < 240
            ? ((O = 0), (S = y), (I = v))
            : b < 300
              ? ((O = y), (S = 0), (I = v))
              : ((O = v), (S = 0), (I = y));
    let C = (O + M) * r,
      F = (S + M) * r,
      L = (I + M) * r;
    ((e[n] = s + (C - s) * o), (e[n + 1] = c + (F - c) * o), (e[n + 2] = l + (L - l) * o));
  }
}
var Ih = new WeakMap();
function Fh(e, n = !1) {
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
function Eh(e, n) {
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
function _w(e, n, t) {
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
      c = s.map((d, u) => Fh(d, u === 0)),
      l = Ih.get(o),
      f;
    if (l && l.width === n && l.height === t && Eh(l.snapshots, c))
      (vo.clippingHits++, (f = l.surface));
    else {
      vo.clippingMisses++;
      let d = { ...o, visible: !0, opacity: 1, blendMode: 'normal', clipped: !1 };
      ((f = Ph([d, ...s.slice(1)], n, t)),
        Ih.set(o, { snapshots: c, width: n, height: t, surface: f }));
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
function Lh(e, n, t) {
  return Ph(_w(e, n, t), n, t);
}
function Ph(e, n, t) {
  let i = e.filter(
      m =>
        m &&
        m.visible !== !1 &&
        (m.opacity ?? 1) > 0 &&
        (m.data || (m.kind === 'adjustment' && m.adjustment))
    ),
    r = i.length ? sw(i) : 1,
    o = i.find(m => m.data)?.typeMax ?? 1,
    a = n * t,
    s = new Float32Array(a * r);
  r !== 4 && s.fill(NaN);
  let c = new Float32Array(a),
    l = new Float32Array(r),
    f = 0,
    d = null;
  for (let m = 0; m < i.length; m++) {
    let _ = i[m],
      v = Math.round(_.offsetX ?? 0),
      y = Math.round(_.offsetY ?? 0),
      M = Math.max(0, Math.min(1, _.opacity ?? 1)),
      O = nw.has(_.blendMode ?? 'normal') ? (_.blendMode ?? 'normal') : 'normal',
      S = sl.has(O),
      I = iw.has(O),
      C = O === 'mask',
      F = Math.max(0, v),
      L = Math.max(0, y),
      R = Math.min(n, v + _.width),
      z = Math.min(t, y + _.height),
      V = _.clipped ? d : null;
    if (!(_.clipped && !V)) {
      if (_.kind === 'adjustment' && _.adjustment) {
        let G = o,
          J = pw(_.adjustment, G);
        for (let Q = 0; Q < t; Q++)
          for (let ce = 0; ce < n; ce++) {
            let B = Q * n + ce;
            if (!c[B]) continue;
            let U = V ? (V[B] > 0 ? 1 : 0) : 1,
              T = M * ll(_, ce, Q) * U;
            T > 0 && ww(s, B * r, r, J, G, T);
          }
        continue;
      }
      if (O === 'normal' && !_.rasterMask && !_.clipped)
        f = cw(_, s, c, r, n, F, L, R, z, v, y, M, f, o);
      else if (
        I &&
        r === 4 &&
        _.channels === 4 &&
        !_.rasterMask &&
        !_.clipped &&
        v === 0 &&
        y === 0 &&
        _.width === n &&
        _.height === t
      )
        f = fw(_, s, c, O, M, f, o);
      else
        for (let G = L; G < z; G++) {
          let J = G - y;
          for (let Q = F; Q < R; Q++) {
            let ce = Q - v,
              B = G * n + Q,
              U = B * r,
              T = !S && !C ? o / (_.typeMax || o) : 1;
            if ((lw(_, ce, J, r, l, T), C)) {
              let xe = _.channels >= 3 ? 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] : l[0];
              if (c[B] && !rw(xe, _.maskCondition)) {
                for (let Ae = 0; Ae < r; Ae++) s[U + Ae] = r === 4 ? 0 : NaN;
                ((c[B] = 0), f--);
              }
              continue;
            }
            let Z = ll(_, Q, G),
              N = V ? V[B] : 1;
            if (S) {
              let xe = M * Z * N;
              if (xe <= 0) continue;
              if (!c[B]) {
                for (let Ae = 0; Ae < r; Ae++) s[U + Ae] = l[Ae];
                ((c[B] = 1), f++);
                continue;
              }
              for (let Ae = 0; Ae < r; Ae++) {
                let $e = s[U + Ae],
                  nt = ow($e, l[Ae], O);
                s[U + Ae] =
                  xe >= 1
                    ? nt
                    : Number.isFinite(nt) && Number.isFinite($e)
                      ? $e + (nt - $e) * xe
                      : NaN;
              }
              continue;
            }
            if (!I) continue;
            let K = Oh(_, Q, G);
            if (K <= 0 || N <= 0) continue;
            if (!Number.isFinite(K) || !Number.isFinite(N)) {
              f += nr(s, c, B, U, r);
              continue;
            }
            let ee = K * N;
            if (ee <= 0) continue;
            let q = c[B],
              re = ee + q * (1 - ee),
              fe = r === 4 ? 3 : r;
            for (let xe = 0; xe < fe; xe++) {
              let Ae = l[xe],
                $e = s[U + xe];
              s[U + xe] = Ch($e, Ae, O, ee, q, re, o);
            }
            (q || f++, (c[B] = re), r === 4 && (s[U + 3] = re));
          }
        }
      _.clipped || (d = i[m + 1]?.clipped ? uw(_, n, t) : null);
    }
  }
  let u = i.some(m => m.isFloat) || i.some(m => sl.has(m.blendMode ?? 'normal')),
    h = o;
  if (r === 4) for (let m = 0; m < a; m++) s[m * 4 + 3] *= h;
  let p = 1 / 0,
    g = -1 / 0,
    b = r === 4 ? 3 : r;
  for (let m = 0; m < a; m++)
    if (c[m])
      for (let _ = 0; _ < b; _++) {
        let v = s[m * r + _];
        Number.isFinite(v) && ((p = Math.min(p, v)), (g = Math.max(g, v)));
      }
  return (
    p === 1 / 0 && ((p = 0), (g = 0)),
    {
      data: s,
      width: n,
      height: t,
      channels: r,
      isFloat: u,
      typeMax: h,
      stats: { min: p, max: g },
      coveredCount: f,
    }
  );
}
function Uh(e, n, t) {
  return Lh(Ah(e, n, t), n, t);
}
var Sw = 15e7,
  Hh = 600 * 1024 * 1024,
  Th = 512 * 1024 * 1024,
  Rh = 768 * 1024 * 1024,
  cl = [137, 80, 78, 71, 13, 10, 26, 10],
  Bh = !1;
function xw() {
  Bh ||
    ((0, or.initializeCanvas)(
      (e, n) => ({ width: e, height: n }),
      (e, n) => ({ width: e, height: n, data: new Uint8ClampedArray(e * n * 4) })
    ),
    (Bh = !0));
}
function ar(e, n, t = 4) {
  if (!Number.isSafeInteger(e) || !Number.isSafeInteger(n) || e <= 0 || n <= 0)
    throw new Error(`Invalid preview dimensions: ${e}x${n}`);
  let i = e * n;
  if (!Number.isSafeInteger(i) || i > Sw || i * t > Hh)
    throw new Error(`Preview dimensions exceed the safety limit: ${e}x${n}`);
}
var ul = vh;
function bn(e, n) {
  let t = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return e.match(new RegExp(`\\b${t}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
}
function mi(e) {
  return e ? new TextDecoder('utf-8', { fatal: !1 }).decode(e) : '';
}
function kw(e, n) {
  let t = 0;
  for (; n.exec(e);) t++;
  return t;
}
function Xh(e) {
  return e.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, n => {
    let t = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
    if (t[n]) return t[n];
    let i = /^&#x([0-9a-f]+);$/i.exec(n),
      r = /^&#(\d+);$/.exec(n),
      o = i ? parseInt(i[1], 16) : r ? parseInt(r[1], 10) : NaN;
    return Number.isFinite(o) && o >= 0 && o <= 1114111 ? String.fromCodePoint(o) : n;
  });
}
function dl(e) {
  let n = {},
    t = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    i;
  for (; (i = t.exec(e));) n[i[1]] = Xh(i[2] ?? i[3] ?? '');
  return n;
}
function Iw(e) {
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
    let c = { tag: s, attrs: dl(r[3]), children: [] };
    if (++o > 1e5) throw new Error('OpenRaster layer tree exceeds the node safety limit');
    let l = t[t.length - 1];
    if (((l ? l.children : n).push(c), s === 'stack' && r[4] !== '/')) {
      if (t.length >= 4096) throw new Error('OpenRaster group nesting exceeds the safety limit');
      t.push(c);
    }
  }
  return n.length === 1 && n[0].tag === 'stack' && !n[0].attrs.name ? n[0].children : n;
}
function yi(e, n) {
  let t = Number(e);
  return Number.isFinite(t) ? t : n;
}
function Mw(e) {
  return e !== 'hidden';
}
function Zh(e) {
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
function Wh(e) {
  return Zh(e);
}
function Cw(e, n, t) {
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
var Ow = new Set(['multiply', 'screen', 'overlay', 'darken', 'lighten', 'difference', 'exclusion']);
function Aw(e, n, t, i = 'normal') {
  let r = Math.min(e.length, n.length) / 4,
    o = !Ow.has(i);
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
    for (let d = 0; d < 3; d++) {
      let u = n[s + d],
        h = e[s + d],
        p = o ? u : Cw(h, u, i);
      e[s + d] = f > 0 ? Math.round(((1 - c) * l * h + (1 - l) * c * u + l * c * p) / f) : 0;
    }
    e[s + 3] = Math.round(f * 255);
  }
}
function Dw(e, n, t, i) {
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
function Fw(e, n) {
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
function Kh(e, n, t) {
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
          d;
        (a.storage === 'uint8'
          ? (d = new Uint8Array(f))
          : a.storage === 'uint16'
            ? (d = new Uint16Array(f))
            : a.storage === 'float64'
              ? (d = new Float64Array(f))
              : (d = new Float32Array(f)),
          d.length === l &&
            (Object.assign(s, {
              data: d,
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
async function Ew(e, n, t, i, r, o, a = !1) {
  let s = Iw(i),
    c = new Set(),
    l = I =>
      I.forEach(C => {
        (C.tag === 'layer' &&
          C.attrs.src &&
          c.add(C.attrs.src.replace(/\\/g, '/').replace(/^\.\//, '')),
          l(C.children));
      });
  l(s);
  let f = hl(e, I => c.has(I) || I.startsWith('tiff-visualizer/')),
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
    g = async (I, C = [], F = [], L = void 0, R = 0, z = 0) =>
      wh(I, async V => {
        let G = `ora-node-${h++}`,
          J = V.attrs.name || (V.tag === 'stack' ? 'Group' : `Layer ${h}`),
          Q = R + Math.trunc(yi(V.attrs.x, 0)),
          ce = z + Math.trunc(yi(V.attrs.y, 0)),
          B = Math.max(0, Math.min(1, yi(V.attrs.opacity, 1))),
          U = Mw(V.attrs.visibility),
          T = Zh(V.attrs['composite-op']),
          Z = p.has(T) ? 'native' : 'approximate';
        p.has(T) ||
          u.push(`\u201C${J}\u201D uses ${T}; reconstruction currently approximates it as normal`);
        let N = {
          id: G,
          name: J,
          kind: V.tag === 'stack' ? 'group' : 'raster',
          support: Z,
          visible: U,
          opacity: B,
          blendMode: T,
          left: Q,
          top: ce,
        };
        if (V.tag === 'stack')
          return (
            d.push({
              nodeId: G,
              name: J,
              sourcePath: '',
              kind: 'group',
              parentId: L,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: B,
              visible: U,
              blendMode: T,
              groupPath: C,
              groupIds: F,
              support: Z,
            }),
            (N.children = await g(V.children, [...C, J], [...F, G], G, Q, ce)),
            N
          );
        let K = (V.attrs.src || '').replace(/\\/g, '/').replace(/^\.\//, ''),
          ee = f[K];
        if (!ee)
          return (
            (N.support = 'unsupported'),
            (N.warnings = [`Missing layer entry: ${K || '(none)'}`]),
            u.push(`Layer \u201C${J}\u201D has no decodable source entry`),
            N
          );
        try {
          let q = await ul(ee);
          ((N.width = q.width),
            (N.height = q.height),
            d.push({
              nodeId: G,
              name: J,
              sourcePath: K,
              kind: 'raster',
              parentId: L,
              data: q.data,
              width: q.width,
              height: q.height,
              x: Q,
              y: ce,
              opacity: B,
              visible: U,
              blendMode: T,
              groupPath: C,
              groupIds: F,
              support: Z,
            }));
        } catch (q) {
          ((N.support = 'unsupported'),
            (N.warnings = [q instanceof Error ? q.message : String(q)]),
            u.push(`Layer \u201C${J}\u201D could not be decoded`));
        }
        return N;
      }),
    b = await g(s);
  Kh(f, d, u);
  let m = new Map(d.map(I => [I.nodeId, I])),
    _ = I => {
      let C = new Uint8Array(r * o * 4);
      for (let F of [...I].reverse()) {
        if (!F.visible || F.opacity <= 0) continue;
        let L =
          F.kind === 'group'
            ? _(F.children || [])
            : (() => {
                let R = m.get(F.id);
                return R ? Dw(C, r, o, R) : new Uint8Array(C.length);
              })();
        Aw(C, L, F.opacity, p.has(F.blendMode || 'normal') ? F.blendMode : 'normal');
      }
      return C;
    },
    v = _(b),
    y = !a && t.width === r && t.height === o,
    O =
      d.filter(I => I.kind !== 'group' && I.data).length === 0
        ? { available: !1 }
        : y
          ? Fw(t.data, v)
          : { available: !0 };
  y &&
    (O.differentPixelRatio || 0) > 0.01 &&
    u.push(
      `Reconstruction differs from the integrated preview in ${((O.differentPixelRatio || 0) * 100).toFixed(2)}% of pixels`
    );
  let S = {
    format: 'ora',
    width: r,
    height: o,
    bitDepth: 8,
    colorMode: 'RGBA',
    previewKind: 'merged',
    previewIsAuthoritative: n === 'mergedimage.png' && (a || (t.width === r && t.height === o)),
    previewWidth: t.width,
    previewHeight: t.height,
    layerCount: d.length,
    root: b,
    warnings: u,
    reconstruction: O,
  };
  return {
    ...t,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    ...(a ? {} : { integratedData: t.data }),
    ...(d.length ? { reconstructedData: v } : {}),
    layerAssets: d,
    formatLabel: 'OpenRaster integrated preview',
    formatType: 'ora',
    document: S,
    metadata: {
      container: 'ZIP',
      previewEntry: n,
      previewAuthoritative: S.previewIsAuthoritative,
      layerCount: d.length,
      documentWidth: r,
      documentHeight: o,
      reconstructionMeanError: O.meanAbsoluteError ?? 0,
      reconstructionDifferentPixels: O.differentPixelRatio ?? 0,
      layersOnly: a,
    },
  };
}
function Lw(e) {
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
    let c = dl(r[3]);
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
function ut(e, n, t, i = '') {
  let r = t.replace(/\\/g, '/').replace(/^\/+/, '') + i;
  return (
    [`${n}/layers/${r}`, `layers/${r}`].find(a => !!e[a]) ||
    Object.keys(e).find(a => a.endsWith(`/layers/${r}`))
  );
}
function Pw(e) {
  let n = {},
    t = /<(?:param|property)\b([^>]*)>([\s\S]*?)<\/(?:param|property)\s*>/gi,
    i,
    r = 0;
  for (; (i = t.exec(e));) {
    if (++r > 1e4) throw new Error('Filter configuration exceeds the parameter safety limit');
    let o = dl(i[1]).name;
    o && (n[o] = Xh(i[2].replace(/<[^>]*>/g, '').trim()));
  }
  return n;
}
function Ge(e, n, t) {
  for (let i of n) {
    let r = Number(e[i]);
    if (Number.isFinite(r)) return r;
  }
  return t;
}
function zh(e, n, t = !1) {
  for (let i of n) if (i in e) return /^(?:1|true|yes|on)$/i.test(e[i]);
  return t;
}
function jh(e, n) {
  let t = (e || bn(n, 'name') || '').toLowerCase().replace(/[^a-z0-9]+/g, ''),
    i = Pw(n);
  if (t === 'levels') {
    let r = (i.lightness || '').split(';').map(Number),
      o =
        r.length >= 5 && r.every(Number.isFinite)
          ? r
          : [
              Ge(i, ['blackvalue'], 0) / 255,
              Ge(i, ['whitevalue'], 255) / 255,
              Ge(i, ['gammavalue'], 1),
              Ge(i, ['outblackvalue'], 0) / 255,
              Ge(i, ['outwhitevalue'], 255) / 255,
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
    let r = zh(i, ['colorize']),
      o = {
        hue: Ge(i, ['h', 'hue'], 0),
        saturation: Ge(i, ['s', 'saturation'], r ? 100 : 0),
        lightness: Ge(i, ['v', 'l', 'lightness', 'value'], 0),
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
    return { type: 'threshold', level: Ge(i, ['threshold', 'level', 'value'], 128) };
  if (t === 'posterize')
    return { type: 'posterize', levels: Ge(i, ['steps', 'levels', 'value'], 4) };
  if (['brightnesscontrast', 'brightnessandcontrast'].includes(t))
    return {
      type: 'brightness/contrast',
      brightness: Ge(i, ['brightness'], 0),
      contrast: Ge(i, ['contrast'], 0),
    };
  if (t === 'colorbalance') {
    let r = o => ({
      cyanRed: Ge(i, [`${o}_cyan_red`, `${o}CyanRed`, `cyan_red_${o}`], 0),
      magentaGreen: Ge(i, [`${o}_magenta_green`, `${o}MagentaGreen`, `magenta_green_${o}`], 0),
      yellowBlue: Ge(i, [`${o}_yellow_blue`, `${o}YellowBlue`, `yellow_blue_${o}`], 0),
    });
    return {
      type: 'color balance',
      shadows: r('shadows'),
      midtones: r('midtones'),
      highlights: r('highlights'),
      preserveLuminosity: zh(i, ['preserve_luminosity', 'preserveLuminosity'], !0),
    };
  }
}
function Uw(e, n) {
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
var Tw = new TextDecoder('ascii');
function gi(e, n) {
  let t = n.offset;
  for (; n.offset < e.length && e[n.offset] !== 10;) n.offset++;
  let i = Tw.decode(e.subarray(t, n.offset)).replace(/\r$/, '');
  return (n.offset < e.length && n.offset++, i);
}
function ir(e, n, t, i, r) {
  let o = { offset: 0 },
    a = gi(e, o);
  if (a !== 'VERSION 2')
    throw new Error(`Unsupported Krita tile stream: ${a || 'missing version'}`);
  let s = Number(gi(e, o).split(/\s+/)[1]),
    c = Number(gi(e, o).split(/\s+/)[1]),
    l = Number(gi(e, o).split(/\s+/)[1]),
    f = Number(gi(e, o).split(/\s+/)[1]);
  if (s !== 64 || c !== 64 || l !== i || !Number.isSafeInteger(f) || f < 0 || f > 1e6)
    throw new Error(`Unsupported Krita tile geometry or pixel size (${s}x${c}, ${l} B)`);
  let d = i === 4 ? 4 : 1,
    u = new Uint8Array(n * t * d);
  if (r?.length) {
    let p = i === 4 ? [r[2] || 0, r[1] || 0, r[0] || 0, r[3] || 0] : [r[0] || 0];
    if (u.length && p.some(g => g)) {
      u.set(p, 0);
      for (let g = p.length; g < u.length; g *= 2) u.copyWithin(g, 0, Math.min(g, u.length - g));
    }
  }
  let h = s * c * l;
  for (let p = 0; p < f; p++) {
    let g = gi(e, o).split(',');
    if (g.length !== 4 || g[2] !== 'LZF') throw new Error('Invalid Krita tile header');
    let b = Number(g[0]),
      m = Number(g[1]),
      _ = Number(g[3]);
    if (
      !Number.isSafeInteger(b) ||
      !Number.isSafeInteger(m) ||
      !Number.isSafeInteger(_) ||
      _ < 1 ||
      o.offset + _ > e.length
    )
      throw new Error('Invalid Krita tile payload size');
    let v = e.subarray(o.offset, o.offset + _);
    o.offset += _;
    let y;
    if (v[0] === 0) {
      if (v.length !== h + 1) throw new Error('Invalid raw Krita tile size');
      y = v.subarray(1);
    } else if (v[0] === 1) y = Uw(v.subarray(1), h);
    else throw new Error(`Unsupported Krita tile compression flag: ${v[0]}`);
    let M = s * c,
      O = Math.max(0, -b),
      S = Math.min(s, n - b);
    for (let I = 0; I < c; I++) {
      let C = m + I;
      if (!(C < 0 || C >= t))
        for (let F = O; F < S; F++) {
          let L = I * s + F,
            R = (C * n + b + F) * d;
          l === 4
            ? ((u[R] = y[2 * M + L]),
              (u[R + 1] = y[M + L]),
              (u[R + 2] = y[L]),
              (u[R + 3] = y[3 * M + L]))
            : (u[R] = y[L]);
        }
    }
  }
  return u;
}
function Rw(e, n, t, i, r, o, a = !1) {
  let s = Lw(i),
    c = bn(i, 'name') || '',
    l = new Set(),
    f = v =>
      v.forEach(y => {
        y.attrs.filename && l.add(y.attrs.filename);
        for (let M of y.masks) M.filename && l.add(M.filename);
        f(y.children);
      });
  f(s);
  let d = hl(
      e,
      v =>
        v.startsWith('tiff-visualizer/') ||
        [...l].some(
          y =>
            v.endsWith(`/layers/${y}`) ||
            v === `layers/${y}` ||
            v.endsWith(`/layers/${y}.defaultpixel`) ||
            v === `layers/${y}.defaultpixel` ||
            v.endsWith(`/layers/${y}.filterconfig`) ||
            v === `layers/${y}.filterconfig` ||
            v.endsWith(`/layers/${y}.pixelselection`) ||
            v === `layers/${y}.pixelselection` ||
            v.endsWith(`/layers/${y}.pixelselection.defaultpixel`) ||
            v === `layers/${y}.pixelselection.defaultpixel`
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
    b = (v, y, M = [], O = []) =>
      v.map(S => {
        let I = S.attrs,
          C = I.uuid || `kra-node-${p++}`,
          F = I.name || `Layer ${p}`,
          L = Math.trunc(yi(I.x, 0)),
          R = Math.trunc(yi(I.y, 0)),
          z = (I.nodetype || '').toLowerCase(),
          V =
            z === 'grouplayer'
              ? 'group'
              : z === 'paintlayer'
                ? 'raster'
                : z.includes('vector')
                  ? 'vector'
                  : z === 'adjustmentlayer'
                    ? 'adjustment'
                    : 'unknown',
          G = Math.max(0, Math.min(1, yi(I.opacity, 255) / 255)),
          J = I.visible !== '0',
          Q = Wh(I.compositeop),
          ce =
            V === 'group' || V === 'raster' ? (g.has(Q) ? 'native' : 'approximate') : 'unsupported',
          B = {
            id: C,
            name: F,
            kind: V,
            support: ce,
            visible: J,
            opacity: G,
            blendMode: Q,
            left: L,
            top: R,
          };
        if (V === 'group') {
          I.passthrough === '1' &&
            ((ce = 'approximate'),
            (B.support = ce),
            h.push(
              `Pass-through group \u201C${F}\u201D is currently reconstructed as an isolated group`
            ));
          let T = {
              nodeId: C,
              name: F,
              sourcePath: '',
              kind: 'group',
              parentId: y,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: G,
              visible: J,
              blendMode: Q,
              groupPath: M,
              groupIds: O,
              support: ce,
            },
            Z = S.masks.find(
              N =>
                (N.nodetype || '').toLowerCase() === 'transparencymask' &&
                N.visible !== '0' &&
                N.filename
            );
          if (Z?.filename)
            try {
              let N = ut(d, c, Z.filename, '.pixelselection');
              if (!N) throw new Error('missing pixel data');
              let K = ut(d, c, Z.filename, '.pixelselection.defaultpixel');
              T.rasterMask = {
                data: ir(d[N], r, o, 1, K ? d[K] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            } catch (N) {
              h.push(
                `Transparency mask for group \u201C${F}\u201D could not be decoded: ${N instanceof Error ? N.message : String(N)}`
              );
            }
          return (u.push(T), (B.children = b(S.children, C, [...M, F], [...O, C])), B);
        }
        if (V === 'adjustment' && I.filename) {
          let T = ut(d, c, I.filename, '.filterconfig'),
            Z = T ? jh(I.filtername, mi(d[T])) : void 0;
          if (Z) {
            B.support = 'approximate';
            let N = {
                nodeId: C,
                name: F,
                sourcePath: T || '',
                kind: 'adjustment',
                adjustment: Z,
                parentId: y,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: G,
                visible: J,
                blendMode: Q,
                groupPath: M,
                groupIds: O,
                support: 'approximate',
              },
              K = ut(d, c, I.filename, '.pixelselection');
            if (K) {
              let ee = ut(d, c, I.filename, '.pixelselection.defaultpixel');
              N.rasterMask = {
                data: ir(d[K], r, o, 1, ee ? d[ee] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            }
            u.push(N);
          } else
            ((B.support = 'unsupported'),
              h.push(
                `Krita adjustment layer \u201C${F}\u201D uses unsupported filter \u201C${I.filtername || 'unknown'}\u201D`
              ));
          return B;
        }
        if (V !== 'raster' || !I.filename)
          return (
            h.push(`Krita ${z || 'unknown'} node \u201C${F}\u201D is not an ordinary paint layer`),
            B
          );
        let U = ut(d, c, I.filename);
        try {
          if (!U) throw new Error(`Missing paint data for ${I.filename}`);
          let T = ut(d, c, I.filename, '.defaultpixel'),
            Z = ir(d[U], r, o, 4, T ? d[T] : void 0),
            N = {
              nodeId: C,
              name: F,
              sourcePath: U,
              kind: 'raster',
              parentId: y,
              data: Z,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: G,
              visible: J,
              blendMode: Q,
              groupPath: M,
              groupIds: O,
              support: ce,
              clipped: I.alphainheritance === '1' || I.inheritalpha === '1' || I.clipping === '1',
            },
            K = S.masks.find(
              q =>
                (q.nodetype || '').toLowerCase() === 'transparencymask' &&
                q.visible !== '0' &&
                q.filename
            );
          if (K?.filename) {
            let q = ut(d, c, K.filename, '.pixelselection');
            if (q) {
              let re = ut(d, c, K.filename, '.pixelselection.defaultpixel');
              N.rasterMask = {
                data: ir(d[q], r, o, 1, re ? d[re] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            } else h.push(`Transparency mask for \u201C${F}\u201D has no pixel data`);
          }
          let ee = [];
          for (let q = 0; q < S.masks.length; q++) {
            let re = S.masks[q];
            if (
              (re.nodetype || '').toLowerCase() !== 'filtermask' ||
              re.visible === '0' ||
              !re.filename
            )
              continue;
            let fe = ut(d, c, re.filename, '.filterconfig'),
              xe = fe ? jh(re.filtername, mi(d[fe])) : void 0;
            if (!xe) {
              h.push(
                `Krita filter mask \u201C${re.name || re.filename}\u201D uses unsupported filter \u201C${re.filtername || 'unknown'}\u201D`
              );
              continue;
            }
            let Ae = {
                nodeId: re.uuid || `${C}-filter-${q}`,
                name: re.name || re.filtername || `Filter ${q + 1}`,
                sourcePath: fe || '',
                kind: 'adjustment',
                adjustment: xe,
                parentId: y,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: 1,
                visible: !0,
                blendMode: 'normal',
                groupPath: M,
                groupIds: O,
                support: 'approximate',
                clipped: !0,
              },
              $e = ut(d, c, re.filename, '.pixelselection');
            if ($e) {
              let nt = ut(d, c, re.filename, '.pixelselection.defaultpixel');
              Ae.rasterMask = {
                data: ir(d[$e], r, o, 1, nt ? d[nt] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            }
            ee.push(Ae);
          }
          u.push(...ee, N);
        } catch (T) {
          ((ce = 'unsupported'),
            (B.support = ce),
            (B.warnings = [T instanceof Error ? T.message : String(T)]),
            h.push(`Krita paint layer \u201C${F}\u201D could not be decoded: ${B.warnings[0]}`));
        }
        return B;
      }),
    m = b(s);
  Kh(d, u, h);
  let _ = {
    format: 'kra',
    width: r,
    height: o,
    bitDepth: 8,
    colorMode: bn(i, 'colorspacename') || 'RGBA',
    previewKind: 'merged',
    previewIsAuthoritative: n === 'mergedimage.png' && t.width === r && t.height === o,
    previewWidth: t.width,
    previewHeight: t.height,
    layerCount: pl(m),
    root: m,
    warnings: h,
  };
  return {
    ...t,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    layerAssets: u,
    formatLabel: 'Krita integrated preview',
    formatType: 'kra',
    document: _,
    metadata: {
      container: 'ZIP',
      previewEntry: n,
      previewAuthoritative: _.previewIsAuthoritative,
      layerCount: _.layerCount,
      editableNodeCount: u.length,
      documentWidth: r,
      documentHeight: o,
      layersOnly: a,
    },
  };
}
function hl(e, n) {
  let t = 0;
  return Cl(new Uint8Array(e), {
    filter(i) {
      let r = i.name.replace(/\\/g, '/');
      if (r.startsWith('/') || r.split('/').includes('..'))
        throw new Error(`Unsafe ZIP entry path: ${i.name}`);
      if (!n(r)) return !1;
      if (i.originalSize > Th) throw new Error(`ZIP entry is too large: ${i.name}`);
      if (((t += i.originalSize), t > Th))
        throw new Error('Selected ZIP preview entries exceed the memory limit');
      return !0;
    },
  });
}
async function Nh(e, n, t = {}) {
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
    a = hl(n, v => o.has(v)),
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
  let f = mi(a[e === 'ora' ? 'stack.xml' : 'maindoc.xml']),
    d = kw(f, /<layer\b/gi),
    u = c && !r ? await ul(c) : void 0,
    h = Number(bn(f, 'w') || bn(f, 'width') || u?.width),
    p = Number(bn(f, 'h') || bn(f, 'height') || u?.height);
  ar(h, p, 4);
  let g = u || { width: h, height: p, data: new Uint8Array() },
    b = g.width === h && g.height === p;
  if (i) {
    let v = [];
    if (
      (f.trim() ||
        v.push(
          `${e === 'ora' ? 'OpenRaster stack.xml' : 'Krita maindoc.xml'} is missing; only the integrated preview is available`
        ),
      e === 'ora')
    ) {
      let M = mi(a.mimetype).trim();
      M !== 'image/openraster' &&
        v.push(M ? `Unexpected OpenRaster MIME marker: ${M}` : 'OpenRaster MIME marker is missing');
    }
    let y = {
      format: e,
      width: h,
      height: p,
      bitDepth: 8,
      colorMode: (e === 'kra' && bn(f, 'colorspacename')) || 'RGBA',
      previewKind: 'merged',
      previewIsAuthoritative: s === 'mergedimage.png' && b,
      previewWidth: g.width,
      previewHeight: g.height,
      layerCount: d,
      root: [],
      warnings: v,
    };
    return {
      ...g,
      channels: 4,
      bitDepth: 8,
      sampleFormat: 1,
      layerAssets: [],
      formatLabel: e === 'ora' ? 'OpenRaster integrated preview' : 'Krita integrated preview',
      formatType: e,
      document: y,
      metadata: {
        container: 'ZIP',
        previewEntry: s,
        previewAuthoritative: y.previewIsAuthoritative,
        layerCount: d,
        documentWidth: h,
        documentHeight: p,
        previewOnly: i,
      },
    };
  }
  if (e === 'ora' && b) {
    let v = await Ew(n, s, g, f, h, p, r),
      y = mi(a.mimetype).trim();
    return (
      y !== 'image/openraster' &&
        v.document.warnings.unshift(
          y ? `Unexpected OpenRaster MIME marker: ${y}` : 'OpenRaster MIME marker is missing'
        ),
      v
    );
  }
  if (e === 'kra') return Rw(n, s, g, f, h, p, r);
  let m = [];
  if (
    (e === 'ora' &&
      !f.trim() &&
      m.push('OpenRaster stack.xml is missing; only the integrated preview is available'),
    e === 'ora')
  ) {
    let v = mi(a.mimetype).trim();
    v !== 'image/openraster' &&
      m.push(v ? `Unexpected OpenRaster MIME marker: ${v}` : 'OpenRaster MIME marker is missing');
  }
  b || m.push(`Embedded preview is ${g.width}x${g.height}; document canvas is ${h}x${p}`);
  let _ = {
    format: e,
    width: h,
    height: p,
    bitDepth: 8,
    colorMode: 'RGBA preview',
    previewKind: 'merged',
    previewIsAuthoritative: s === 'mergedimage.png' && b,
    previewWidth: g.width,
    previewHeight: g.height,
    layerCount: d,
    root: [],
    warnings: m,
  };
  return {
    ...g,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    formatLabel: e === 'ora' ? 'OpenRaster integrated preview' : 'Krita integrated preview',
    formatType: e,
    document: _,
    metadata: {
      container: 'ZIP',
      previewEntry: s,
      previewAuthoritative: _.previewIsAuthoritative,
      layerCount: d,
      documentWidth: h,
      documentHeight: p,
    },
  };
}
function qh(e) {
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
function Yh(e, n = 'layer') {
  return Array.isArray(e)
    ? e.map((t, i) => {
        let r = qh(t),
          o = !!Jh(t.adjustment),
          a = Yh(t.children, `${n}-${i}`),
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
function Vh(e, n, t, i) {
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
var Bw = ['rgb', 'red', 'green', 'blue'],
  zw = {
    shadowInput: 0,
    highlightInput: 255,
    shadowOutput: 0,
    highlightOutput: 255,
    midtoneInput: 1,
  };
function jw(e) {
  if (!Array.isArray(e.channels)) return e;
  let { channels: n, ...t } = e;
  return (
    Bw.forEach((i, r) => {
      let o = n[r];
      e.type === 'levels'
        ? (t[i] = o ? { ...o } : { ...zw })
        : Array.isArray(o) && o.length && (t[i] = o);
    }),
    t
  );
}
function Jh(e) {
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
      ((e.type === 'levels' || e.type === 'curves') && (e = jw(e)), e.type === 'hue/saturation')
    ) {
      let { colorize: n, colorization: t, ...i } = e;
      return {
        ...i,
        colorizeEnabled: n === !0,
        colorize: {
          hue: Number(t?.hue || 0),
          saturation: Number(t?.saturation ?? 100),
          lightness: Number(t?.lightness || 0),
        },
      };
    }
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
function Qh(e, n, t, i, r = [], o = [], a = 'psd') {
  if (!Array.isArray(e)) return [];
  let s = [];
  for (let c = 0; c < e.length; c++) {
    let l = e[c],
      f = Number.isFinite(l.id) ? `psd-${l.id}` : `${a}-${c}`,
      d = String(l.name || `Layer ${c + 1}`),
      u = qh(l),
      h = Number.isFinite(l.opacity) ? Math.max(0, Math.min(1, Number(l.opacity))) : 1,
      p = !l.hidden,
      g = Wh(l.blendMode);
    if (u === 'group') {
      (s.push({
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
        s.push(...Qh(l.children, n, t, f, [...r, d], [...o, f], f)));
      continue;
    }
    let b = Math.trunc(Number(l.left || 0)),
      m = Math.trunc(Number(l.top || 0)),
      _ = l.effects ? Object.keys(l.effects).filter(O => O !== 'scale') : [];
    _.length &&
      n.push(
        `PSD layer effects on \u201C${d}\u201D (${_.join(', ')}) are not reconstructed; cached pixels or the integrated preview may include them`
      );
    let v = l.realMask || l.mask;
    ((v?.userMaskFeather || v?.vectorMaskFeather) &&
      n.push(`PSD mask feathering on \u201C${d}\u201D is not reconstructed`),
      v?.userMaskDensity !== void 0 &&
        v.userMaskDensity !== 100 &&
        n.push(`PSD mask density on \u201C${d}\u201D is approximated`));
    let y = Jh(l.adjustment);
    if (l.adjustment) {
      let O = !!y;
      (O ||
        n.push(
          `PSD adjustment \u201C${d}\u201D (${l.adjustment.type || 'unknown'}) is inspect-only`
        ),
        s.push({
          nodeId: f,
          name: d,
          sourcePath: '',
          kind: 'adjustment',
          adjustment: y,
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
          support: O ? 'approximate' : 'unsupported',
          clipped: !!l.clipping,
          rasterMask: Vh(l.realMask || l.mask, b, m, t),
        }));
      continue;
    }
    if (!l.imageData?.data) {
      n.push(`PSD ${u} layer \u201C${d}\u201D has no cached raster pixels`);
      continue;
    }
    let M = l.imageData.data;
    s.push({
      nodeId: f,
      name: d,
      sourcePath: '',
      kind: 'raster',
      parentId: i,
      data: M,
      width: l.imageData.width,
      height: l.imageData.height,
      channels: 4,
      isFloat: t === 32,
      typeMax: t === 32 ? 1 : t === 16 ? 65535 : 255,
      sourceNumericType: t === 32 ? 'float32' : t === 16 ? 'uint16' : 'uint8',
      x: b,
      y: m,
      opacity: h,
      visible: p,
      blendMode: g,
      groupPath: r,
      groupIds: o,
      support: u === 'raster' ? 'native' : 'cached-raster',
      clipped: !!l.clipping,
      rasterMask: Vh(l.realMask || l.mask, b, m, t),
    });
  }
  return s;
}
function pl(e) {
  let n = 0;
  for (let t of e) n += 1 + pl(t.children || []);
  return n;
}
function Gh(e, n, t = {}) {
  xw();
  let i = '',
    r,
    o = t.previewOnly === !0,
    a = t.layersOnly === !0,
    s = a || (o && t.skipComposite === !0);
  try {
    r = (0, or.readPsd)(e, {
      useImageData: !0,
      skipLayerImageData: o,
      skipCompositeImageData: s,
      skipThumbnail: !0,
      skipLinkedFilesData: !0,
      logMissingFeatures: !1,
      totalMemoryLimit: Rh,
    });
  } catch (m) {
    if (o || a) throw m;
    ((i = `PSD editable layers were unavailable: ${m instanceof Error ? m.message : String(m)}`),
      (r = (0, or.readPsd)(e, {
        useImageData: !0,
        skipLayerImageData: !0,
        skipThumbnail: !0,
        skipLinkedFilesData: !0,
        logMissingFeatures: !1,
        totalMemoryLimit: Rh,
      })));
  }
  if (!s && !r.imageData?.data) throw new Error('PSD contains no decodable composite image');
  let c = Number(r.bitsPerChannel || 8);
  ar(r.width, r.height, c === 32 ? 16 : c === 16 ? 8 : 4);
  let l = s ? new Uint8Array() : r.imageData.data,
    f = Yh(r.children),
    d = pl(f),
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
  let g = o ? [] : Qh(r.children, p, c),
    b = {
      format: n ? 'psb' : 'psd',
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
    formatLabel: `${n ? 'Photoshop PSB' : 'Photoshop PSD'} composite`,
    formatType: n ? 'psb' : 'psd',
    document: b,
    metadata: {
      colorMode: h,
      bitDepth: c,
      layerCount: d,
      editableNodeCount: g.length,
      previewAuthoritative: !0,
      decoder: 'ag-psd',
      previewOnly: o,
      layersOnly: a,
    },
  };
}
function Nw(e, n) {
  let t = n + 8;
  for (; t + 12 <= e.length;) {
    let i = new DataView(e.buffer, e.byteOffset + t, 4).getUint32(0, !1);
    if (i > Hh || t + 12 + i > e.length) return null;
    let r = e[t + 4],
      o = e[t + 5],
      a = e[t + 6],
      s = e[t + 7];
    if (((t += 12 + i), r === 73 && o === 69 && a === 78 && s === 68)) return t;
  }
  return null;
}
async function Vw(e) {
  let n = new Uint8Array(e);
  if (n.length < 4 || n[0] !== 0 || n[1] !== 255 || n[2] !== 75 || n[3] !== 65)
    throw new Error('Invalid Affinity document signature');
  let t = null;
  for (let a = 4; a <= n.length - cl.length; a++) {
    let s = !0;
    for (let u = 0; u < cl.length; u++)
      if (n[a + u] !== cl[u]) {
        s = !1;
        break;
      }
    if (!s || a + 24 > n.length) continue;
    let c = new DataView(n.buffer, n.byteOffset + a + 16, 8),
      l = c.getUint32(0, !1),
      f = c.getUint32(4, !1);
    try {
      ar(l, f, 4);
    } catch {
      continue;
    }
    let d = Nw(n, a);
    d &&
      ((!t || l * f > t.width * t.height) && (t = { bytes: n.slice(a, d), width: l, height: f }),
      (a = d - 1));
  }
  if (!t) throw new Error('Affinity document contains no supported embedded PNG preview');
  let i = await ul(t.bytes),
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
var fl = class {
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
function $h(e, n) {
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
function Gw(e, n) {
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
function $w(e, n) {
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
      d = e.u32(t + 4);
    if (((t += 8), f === 0)) break;
    e.check(t, d);
    let u = t + d;
    if (f === 8 && d >= 4) a = e.u32(t) !== 0;
    else if (f === 33 && d >= 4) s = Math.max(0, Math.min(1, e.f32(t)));
    else if (f === 45 && d >= 8) {
      let h = e.string(t),
        p = h.next,
        g = e.u32(p);
      if (((p += 4), [1, 5].includes(g) && p + 4 <= u)) c[h.value] = e.i32(p);
      else if ([2, 7].includes(g) && p + 4 <= u) c[h.value] = g === 2 ? e.u32(p) !== 0 : e.u32(p);
      else if (g === 3 && p + 4 <= u) c[h.value] = e.f32(p);
      else if ([4, 6].includes(g) && p + 4 <= u) {
        let b = e.string(p);
        b.next <= u && (c[h.value] = b.value);
      }
    }
    t = u;
  }
  return {
    name: i.value || o.value,
    operation: o.value,
    visible: a,
    opacity: s,
    adjustment: Gw(o.value, c),
  };
}
function Hw(e, n, t, i) {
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
      let d = o[c++];
      if (d <= 126) {
        if (c >= a) throw s();
        let u = d + 1,
          h = o[c++];
        if (f + u > t) throw new Error('Invalid XCF RLE run');
        for (let p = 0; p < u; p++) r[f++ * i + l] = h;
      } else if (d === 127) {
        if (c + 2 >= a) throw s();
        let u = o[c] * 256 + o[c + 1];
        c += 2;
        let h = o[c++];
        if (u <= 0 || f + u > t) throw new Error('Invalid XCF long RLE run');
        for (let p = 0; p < u; p++) r[f++ * i + l] = h;
      } else {
        let u = 256 - d;
        if (d === 128) {
          if (c + 1 >= a) throw s();
          ((u = o[c] * 256 + o[c + 1]), (c += 2));
        }
        if (u <= 0 || f + u > t) throw new Error('Invalid XCF RLE literal');
        e.check(c, u);
        for (let h = 0; h < u; h++) r[f++ * i + l] = o[c++];
      }
    }
  }
  return r;
}
function Xw(e, n, t, i, r, o) {
  let a = t * i;
  if (r === 0) return (e.check(n, a), e.bytes.slice(n, n + a));
  if (r === 1) return Hw(e, n, t, i);
  if (r === 2) {
    let s = o && o > n ? o : e.view.byteLength;
    e.check(n, s - n);
    let c = bh(e.bytes.subarray(n, s));
    if (c.length !== a) throw new Error('XCF zlib tile decoded to an unexpected size');
    return c;
  }
  throw new Error(`Unsupported XCF compression: ${r}`);
}
function Zw(e, n, t, i, r, o, a, s, c, l) {
  let f = c === 1 || c === 3 || c === 5;
  for (let d = 0; d < o; d++) {
    let u = d * r * s,
      h = ((i + d) * a + t) * 4;
    for (let p = 0; p < r; p++, u += s, h += 4)
      if (c === 0 || c === 1)
        ((e[h] = n[u]),
          (e[h + 1] = n[u + 1]),
          (e[h + 2] = n[u + 2]),
          (e[h + 3] = f ? n[u + 3] : 255));
      else if (c === 2 || c === 3) {
        let g = n[u];
        ((e[h] = g), (e[h + 1] = g), (e[h + 2] = g), (e[h + 3] = f ? n[u + 1] : 255));
      } else {
        let g = n[u] * 3;
        ((e[h] = l?.[g] || 0),
          (e[h + 1] = l?.[g + 1] || 0),
          (e[h + 2] = l?.[g + 2] || 0),
          (e[h + 3] = f ? n[u + 1] : 255));
      }
  }
}
function rr(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(255, Math.round(e))) : 0;
}
function Ww(e) {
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
function Kw(e) {
  let n = qw(e);
  return n.finish(Uh(n.stack, n.width, n.height));
}
function qw(e) {
  let n = new TextDecoder('ascii').decode(new Uint8Array(e, 0, Math.min(14, e.byteLength)));
  if (!n.startsWith('gimp xcf ')) throw new Error('Invalid XCF signature');
  let t = n.slice(9, 13),
    i = t === 'file' ? 0 : Number(t.slice(1));
  if (!Number.isInteger(i) || i < 0 || i > 25) throw new Error(`Unsupported XCF version tag: ${t}`);
  let r = new fl(e, i),
    o = 14,
    a = r.u32(o),
    s = r.u32(o + 4),
    c = r.u32(o + 8);
  o += 12;
  let l = i >= 4 ? r.u32(o) : 150;
  if ((i >= 4 && (o += 4), ar(a, s, 4), l !== 150 && !(i === 4 && l === 0)))
    throw new Error(
      `XCF preview currently supports 8-bit gamma integer data; file precision is ${l}`
    );
  let f = $h(r, o);
  o = f.next;
  let d = f.compression ?? 1,
    u = [];
  for (let S = 0; S < 1e5; S++, o += r.pointerBytes) {
    let I = r.pointer(o);
    if (!I) {
      o += r.pointerBytes;
      break;
    }
    u.push(I);
  }
  let h = [],
    p = [],
    g = new Map();
  for (let S = 0; S < u.length; S++) {
    let I = u[S],
      C = r.u32(I),
      F = r.u32(I + 4),
      L = r.u32(I + 8);
    ((I += 12), ar(C, F, 4));
    let R = r.string(I);
    I = R.next;
    let z = $h(r, I);
    I = z.next;
    let V = r.pointer(I);
    I += r.pointerBytes;
    let G = r.pointer(I);
    I += r.pointerBytes;
    let J = [];
    if (i >= 20)
      for (let q = 0; q < 1e4; q++, I += r.pointerBytes) {
        let re = r.pointer(I);
        if (!re) break;
        try {
          J.push($w(r, re));
        } catch (fe) {
          p.push(
            `An effect on layer \u201C${R.value || `Layer ${S + 1}`}\u201D could not be decoded: ${fe instanceof Error ? fe.message : String(fe)}`
          );
        }
      }
    let Q = z.mode ?? 0,
      ce = z.itemPath || [S],
      B = ce.slice(0, -1).join('/'),
      U = g.get(B),
      T = Ww(Q),
      Z = {
        id: `xcf-layer-${S}`,
        name: R.value || `Layer ${S + 1}`,
        kind: z.group ? 'group' : 'raster',
        support: z.group || T !== `gimp-${Q}` ? 'native' : 'approximate',
        visible: z.visible !== !1,
        opacity: z.opacity ?? 1,
        blendMode: T,
        left: z.offsetX || 0,
        top: z.offsetY || 0,
        width: C,
        height: F,
      },
      N;
    if (!z.group && V) {
      let q = r.u32(V),
        re = r.u32(V + 4),
        fe = r.u32(V + 8);
      if (q !== C || re !== F || fe < 1 || fe > 4)
        throw new Error('Unsupported XCF layer hierarchy');
      let xe = r.pointer(V + 12);
      if (!xe) throw new Error('XCF layer has no pixel level');
      let Ae = r.u32(xe),
        $e = r.u32(xe + 4);
      if (Ae !== C || $e !== F) throw new Error('Unsupported XCF level dimensions');
      let nt = xe + 8,
        on = [];
      for (let Nt = 0; Nt < 1e6; Nt++, nt += r.pointerBytes) {
        let bi = r.pointer(nt);
        if (!bi) break;
        on.push(bi);
      }
      let ep = Math.ceil(C / 64) * Math.ceil(F / 64);
      if (on.length !== ep) throw new Error('XCF tile count does not match layer dimensions');
      N = new Uint8Array(C * F * 4);
      let gl = Math.ceil(C / 64);
      for (let Nt = 0; Nt < on.length; Nt++) {
        let bi = (Nt % gl) * 64,
          ml = Math.floor(Nt / gl) * 64,
          yl = Math.min(64, C - bi),
          bl = Math.min(64, F - ml),
          tp = Xw(r, on[Nt], yl * bl, fe, d, on[Nt + 1]);
        Zw(N, tp, bi, ml, yl, bl, C, fe, L, f.colormap);
      }
    }
    (T.startsWith('gimp-') && !z.group
      ? p.push(`Layer \u201C${Z.name}\u201D blend mode ${Q} is approximated as normal`)
      : Q !== 0 &&
        !z.group &&
        p.push(
          `Layer \u201C${Z.name}\u201D uses ${T}; the quick preview is flattened normally, while Layers View preserves the blend mode`
        ),
      z.group &&
        p.push(
          `Group \u201C${Z.name}\u201D is composited as an isolated editable surface after opening Layers View`
        ),
      G &&
        p.push(
          `Layer mask on \u201C${Z.name}\u201D is present but is not yet decoded by the XCF importer`
        ));
    for (let q of J)
      q.adjustment ||
        p.push(
          `Layer effect \u201C${q.name}\u201D (${q.operation}) on \u201C${Z.name}\u201D is not supported by the compositor`
        );
    !z.group && !N && p.push(`Layer \u201C${Z.name}\u201D has no decodable raster payload`);
    let K = U?.names || [],
      ee = U?.ids || [];
    (h.push({
      node: Z,
      pixels: N,
      effects: J,
      type: L,
      opacity: z.opacity ?? 1,
      x: z.offsetX || 0,
      y: z.offsetY || 0,
      width: C,
      height: F,
      mode: Q,
      parentId: U?.id,
      groupPath: K,
      groupIds: ee,
    }),
      z.group && g.set(ce.join('/'), { id: Z.id, names: [...K, Z.name], ids: [...ee, Z.id] }));
  }
  let b = c === 0 ? 'RGB' : c === 1 ? 'Grayscale' : 'Indexed',
    m = new Map();
  for (let S of h) {
    let I = m.get(S.parentId) || [];
    (I.push(S.node), m.set(S.parentId, I));
  }
  for (let S of h) S.node.kind === 'group' && (S.node.children = m.get(S.node.id) || []);
  let _ = m.get(void 0) || h.map(S => S.node),
    v = [];
  for (let S = h.length - 1; S >= 0; S--) {
    let I = h[S];
    I.node.kind === 'group'
      ? v.push({
          nodeId: I.node.id,
          name: I.node.name,
          sourcePath: '',
          kind: 'group',
          parentId: I.parentId,
          width: a,
          height: s,
          x: 0,
          y: 0,
          opacity: I.opacity,
          visible: I.node.visible,
          blendMode: I.node.blendMode || 'normal',
          groupPath: I.groupPath,
          groupIds: I.groupIds,
          support: I.node.support,
        })
      : I.pixels &&
        v.push({
          nodeId: I.node.id,
          name: I.node.name,
          sourcePath: `xcf-layer-${S}`,
          kind: 'raster',
          parentId: I.parentId,
          data: I.pixels,
          width: I.width,
          height: I.height,
          x: I.x,
          y: I.y,
          opacity: I.opacity,
          visible: I.node.visible,
          blendMode: I.node.blendMode || 'normal',
          groupPath: I.groupPath,
          groupIds: I.groupIds,
          support: I.node.support,
        });
    for (let C = 0; C < I.effects.length; C++) {
      let F = I.effects[C];
      F.adjustment &&
        v.push({
          nodeId: `${I.node.id}-effect-${C}`,
          name: F.name,
          sourcePath: `xcf-effect-${S}-${C}`,
          kind: 'adjustment',
          adjustment: F.adjustment,
          parentId: I.parentId,
          width: a,
          height: s,
          x: 0,
          y: 0,
          opacity: F.opacity,
          visible: F.visible,
          blendMode: 'normal',
          groupPath: I.groupPath,
          groupIds: I.groupIds,
          support: 'approximate',
          clipped: !0,
        });
    }
  }
  let y = {
    format: 'xcf',
    width: a,
    height: s,
    bitDepth: 8,
    colorMode: b,
    previewKind: 'reconstructed',
    previewIsAuthoritative: p.length === 0,
    previewWidth: a,
    previewHeight: s,
    layerCount: h.length,
    root: _,
    warnings: p,
  };
  return {
    stack: v.map(S => ({
      id: S.nodeId,
      data: S.data,
      width: S.width,
      height: S.height,
      channels: 4,
      isFloat: !1,
      typeMax: 255,
      offsetX: S.x,
      offsetY: S.y,
      opacity: S.opacity,
      visible: S.visible,
      blendMode: S.blendMode,
      kind: S.kind,
      adjustment: S.adjustment,
      parentId: S.parentId,
      clipped: S.clipped,
    })),
    width: a,
    height: s,
    finish: S => {
      let I = new Uint8Array(a * s * 4),
        C = S.channels,
        F = S.data;
      for (let L = 0; L < a * s; L++) {
        let R = L * C,
          z = L * 4;
        C === 1
          ? ((I[z] = I[z + 1] = I[z + 2] = rr(F[R])), (I[z + 3] = Number.isFinite(F[R]) ? 255 : 0))
          : ((I[z] = rr(F[R])),
            (I[z + 1] = rr(F[R + Math.min(1, C - 1)])),
            (I[z + 2] = rr(F[R + Math.min(2, C - 1)])),
            (I[z + 3] = C >= 4 ? rr(F[R + 3]) : 255));
      }
      return {
        width: a,
        height: s,
        channels: 4,
        bitDepth: 8,
        sampleFormat: 1,
        data: I,
        formatLabel: 'GIMP XCF reconstructed preview',
        formatType: 'xcf',
        document: y,
        layerAssets: v,
        layerOrder: 'bottom-to-top',
        metadata: {
          xcfVersion: i,
          colorMode: b,
          precision: l,
          compression: d,
          layerCount: h.length,
          previewAuthoritative: y.previewIsAuthoritative,
        },
      };
    },
  };
}
async function Yw(e, n, t = {}) {
  let i = performance.now(),
    r;
  switch (e) {
    case 'ora':
      r = await Nh('ora', n, t);
      break;
    case 'kra':
      r = await Nh('kra', n, t);
      break;
    case 'psd':
      r = Gh(n, !1, t);
      break;
    case 'psb':
      r = Gh(n, !0, t);
      break;
    case 'xcf':
      r = Kw(n);
      break;
    case 'affinity':
      r = await Vw(n);
      break;
    default:
      throw new Error(`Unknown layered document format: ${e}`);
  }
  return (
    (r.decodeTimings = [{ name: `decode-${e}-preview`, durationMs: performance.now() - i }]),
    r
  );
}
export { Yw as decodeLayeredPreview };
