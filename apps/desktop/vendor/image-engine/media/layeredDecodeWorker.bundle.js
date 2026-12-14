var u_ = Object.create;
var bc = Object.defineProperty;
var d_ = Object.getOwnPropertyDescriptor;
var h_ = Object.getOwnPropertyNames;
var p_ = Object.getPrototypeOf,
  __ = Object.prototype.hasOwnProperty;
var ge = (e, t) => () => (t || e((t = { exports: {} }).exports, t), t.exports);
var g_ = (e, t, n, i) => {
  if ((t && typeof t == 'object') || typeof t == 'function')
    for (let r of h_(t))
      !__.call(e, r) &&
        r !== n &&
        bc(e, r, { get: () => t[r], enumerable: !(i = d_(t, r)) || i.enumerable });
  return e;
};
var m_ = (e, t, n) => (
  (n = e != null ? u_(p_(e)) : {}),
  g_(t || !e || !e.__esModule ? bc(n, 'default', { value: e, enumerable: !0 }) : n, e)
);
var Xc = ge((Fx, ai) => {
  'use strict';
  function si(e) {
    let t = e.length;
    for (; --t >= 0;) e[t] = 0;
  }
  var U_ = 0,
    Cc = 1,
    R_ = 2,
    T_ = 3,
    z_ = 258,
    Js = 29,
    Ki = 256,
    Hi = Ki + 1 + Js,
    oi = 30,
    Qs = 19,
    Lc = 2 * Hi + 1,
    Ln = 15,
    Zs = 16,
    B_ = 7,
    ea = 256,
    Pc = 16,
    Uc = 17,
    Rc = 18,
    Ys = new Uint8Array([
      0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
    ]),
    no = new Uint8Array([
      0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
      13,
    ]),
    j_ = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
    Tc = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
    N_ = 512,
    Qt = new Array((Hi + 2) * 2);
  si(Qt);
  var $i = new Array(oi * 2);
  si($i);
  var Zi = new Array(N_);
  si(Zi);
  var Xi = new Array(z_ - T_ + 1);
  si(Xi);
  var ta = new Array(Js);
  si(ta);
  var io = new Array(oi);
  si(io);
  function Xs(e, t, n, i, r) {
    ((this.static_tree = e),
      (this.extra_bits = t),
      (this.extra_base = n),
      (this.elems = i),
      (this.max_length = r),
      (this.has_stree = e && e.length));
  }
  var zc, Bc, jc;
  function Ws(e, t) {
    ((this.dyn_tree = e), (this.max_code = 0), (this.stat_desc = t));
  }
  var Nc = e => (e < 256 ? Zi[e] : Zi[256 + (e >>> 7)]),
    Wi = (e, t) => {
      ((e.pending_buf[e.pending++] = t & 255), (e.pending_buf[e.pending++] = (t >>> 8) & 255));
    },
    Je = (e, t, n) => {
      e.bi_valid > Zs - n
        ? ((e.bi_buf |= (t << e.bi_valid) & 65535),
          Wi(e, e.bi_buf),
          (e.bi_buf = t >> (Zs - e.bi_valid)),
          (e.bi_valid += n - Zs))
        : ((e.bi_buf |= (t << e.bi_valid) & 65535), (e.bi_valid += n));
    },
    Ct = (e, t, n) => {
      Je(e, n[t * 2], n[t * 2 + 1]);
    },
    Vc = (e, t) => {
      let n = 0;
      do ((n |= e & 1), (e >>>= 1), (n <<= 1));
      while (--t > 0);
      return n >>> 1;
    },
    V_ = e => {
      e.bi_valid === 16
        ? (Wi(e, e.bi_buf), (e.bi_buf = 0), (e.bi_valid = 0))
        : e.bi_valid >= 8 &&
          ((e.pending_buf[e.pending++] = e.bi_buf & 255), (e.bi_buf >>= 8), (e.bi_valid -= 8));
    },
    G_ = (e, t) => {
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
        v = 0;
      for (u = 0; u <= Ln; u++) e.bl_count[u] = 0;
      for (n[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < Lc; l++)
        ((f = e.heap[l]),
          (u = n[n[f * 2 + 1] * 2 + 1] + 1),
          u > c && ((u = c), v++),
          (n[f * 2 + 1] = u),
          !(f > i) &&
            (e.bl_count[u]++,
            (h = 0),
            f >= a && (h = s[f - a]),
            (p = n[f * 2]),
            (e.opt_len += p * (u + h)),
            o && (e.static_len += p * (r[f * 2 + 1] + h))));
      if (v !== 0) {
        do {
          for (u = c - 1; e.bl_count[u] === 0;) u--;
          (e.bl_count[u]--, (e.bl_count[u + 1] += 2), e.bl_count[c]--, (v -= 2));
        } while (v > 0);
        for (u = c; u !== 0; u--)
          for (f = e.bl_count[u]; f !== 0;)
            ((d = e.heap[--l]),
              !(d > i) &&
                (n[d * 2 + 1] !== u &&
                  ((e.opt_len += (u - n[d * 2 + 1]) * n[d * 2]), (n[d * 2 + 1] = u)),
                f--));
      }
    },
    Gc = (e, t, n) => {
      let i = new Array(Ln + 1),
        r = 0,
        o,
        s;
      for (o = 1; o <= Ln; o++) ((r = (r + n[o - 1]) << 1), (i[o] = r));
      for (s = 0; s <= t; s++) {
        let a = e[s * 2 + 1];
        a !== 0 && (e[s * 2] = Vc(i[a]++, a));
      }
    },
    $_ = () => {
      let e,
        t,
        n,
        i,
        r,
        o = new Array(Ln + 1);
      for (n = 0, i = 0; i < Js - 1; i++) for (ta[i] = n, e = 0; e < 1 << Ys[i]; e++) Xi[n++] = i;
      for (Xi[n - 1] = i, r = 0, i = 0; i < 16; i++)
        for (io[i] = r, e = 0; e < 1 << no[i]; e++) Zi[r++] = i;
      for (r >>= 7; i < oi; i++)
        for (io[i] = r << 7, e = 0; e < 1 << (no[i] - 7); e++) Zi[256 + r++] = i;
      for (t = 0; t <= Ln; t++) o[t] = 0;
      for (e = 0; e <= 143;) ((Qt[e * 2 + 1] = 8), e++, o[8]++);
      for (; e <= 255;) ((Qt[e * 2 + 1] = 9), e++, o[9]++);
      for (; e <= 279;) ((Qt[e * 2 + 1] = 7), e++, o[7]++);
      for (; e <= 287;) ((Qt[e * 2 + 1] = 8), e++, o[8]++);
      for (Gc(Qt, Hi + 1, o), e = 0; e < oi; e++) (($i[e * 2 + 1] = 5), ($i[e * 2] = Vc(e, 5)));
      ((zc = new Xs(Qt, Ys, Ki + 1, Hi, Ln)),
        (Bc = new Xs($i, no, 0, oi, Ln)),
        (jc = new Xs(new Array(0), j_, 0, Qs, B_)));
    },
    $c = e => {
      let t;
      for (t = 0; t < Hi; t++) e.dyn_ltree[t * 2] = 0;
      for (t = 0; t < oi; t++) e.dyn_dtree[t * 2] = 0;
      for (t = 0; t < Qs; t++) e.bl_tree[t * 2] = 0;
      ((e.dyn_ltree[ea * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
    },
    Hc = e => {
      (e.bi_valid > 8 ? Wi(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
        (e.bi_buf = 0),
        (e.bi_valid = 0));
    },
    Ic = (e, t, n, i) => {
      let r = t * 2,
        o = n * 2;
      return e[r] < e[o] || (e[r] === e[o] && i[t] <= i[n]);
    },
    Ks = (e, t, n) => {
      let i = e.heap[n],
        r = n << 1;
      for (
        ;
        r <= e.heap_len &&
        (r < e.heap_len && Ic(t, e.heap[r + 1], e.heap[r], e.depth) && r++,
        !Ic(t, i, e.heap[r], e.depth));
      )
        ((e.heap[n] = e.heap[r]), (n = r), (r <<= 1));
      e.heap[n] = i;
    },
    Ec = (e, t, n) => {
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
              ? Ct(e, r, t)
              : ((s = Xi[r]),
                Ct(e, s + Ki + 1, t),
                (a = Ys[s]),
                a !== 0 && ((r -= ta[s]), Je(e, r, a)),
                i--,
                (s = Nc(i)),
                Ct(e, s, n),
                (a = no[s]),
                a !== 0 && ((i -= io[s]), Je(e, i, a))));
        while (o < e.sym_next);
      Ct(e, ea, t);
    },
    qs = (e, t) => {
      let n = t.dyn_tree,
        i = t.stat_desc.static_tree,
        r = t.stat_desc.has_stree,
        o = t.stat_desc.elems,
        s,
        a,
        c = -1,
        l;
      for (e.heap_len = 0, e.heap_max = Lc, s = 0; s < o; s++)
        n[s * 2] !== 0 ? ((e.heap[++e.heap_len] = c = s), (e.depth[s] = 0)) : (n[s * 2 + 1] = 0);
      for (; e.heap_len < 2;)
        ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
          (n[l * 2] = 1),
          (e.depth[l] = 0),
          e.opt_len--,
          r && (e.static_len -= i[l * 2 + 1]));
      for (t.max_code = c, s = e.heap_len >> 1; s >= 1; s--) Ks(e, n, s);
      l = o;
      do
        ((s = e.heap[1]),
          (e.heap[1] = e.heap[e.heap_len--]),
          Ks(e, n, 1),
          (a = e.heap[1]),
          (e.heap[--e.heap_max] = s),
          (e.heap[--e.heap_max] = a),
          (n[l * 2] = n[s * 2] + n[a * 2]),
          (e.depth[l] = (e.depth[s] >= e.depth[a] ? e.depth[s] : e.depth[a]) + 1),
          (n[s * 2 + 1] = n[a * 2 + 1] = l),
          (e.heap[1] = l++),
          Ks(e, n, 1));
      while (e.heap_len >= 2);
      ((e.heap[--e.heap_max] = e.heap[1]), G_(e, t), Gc(n, c, e.bl_count));
    },
    Mc = (e, t, n) => {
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
                ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[Pc * 2]++)
                : a <= 10
                  ? e.bl_tree[Uc * 2]++
                  : e.bl_tree[Rc * 2]++,
            (a = 0),
            (r = o),
            s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
    },
    Dc = (e, t, n) => {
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
            do Ct(e, o, e.bl_tree);
            while (--a !== 0);
          else
            o !== 0
              ? (o !== r && (Ct(e, o, e.bl_tree), a--), Ct(e, Pc, e.bl_tree), Je(e, a - 3, 2))
              : a <= 10
                ? (Ct(e, Uc, e.bl_tree), Je(e, a - 3, 3))
                : (Ct(e, Rc, e.bl_tree), Je(e, a - 11, 7));
          ((a = 0),
            (r = o),
            s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
        }
    },
    H_ = e => {
      let t;
      for (
        Mc(e, e.dyn_ltree, e.l_desc.max_code),
          Mc(e, e.dyn_dtree, e.d_desc.max_code),
          qs(e, e.bl_desc),
          t = Qs - 1;
        t >= 3 && e.bl_tree[Tc[t] * 2 + 1] === 0;
        t--
      );
      return ((e.opt_len += 3 * (t + 1) + 5 + 5 + 4), t);
    },
    Z_ = (e, t, n, i) => {
      let r;
      for (Je(e, t - 257, 5), Je(e, n - 1, 5), Je(e, i - 4, 4), r = 0; r < i; r++)
        Je(e, e.bl_tree[Tc[r] * 2 + 1], 3);
      (Dc(e, e.dyn_ltree, t - 1), Dc(e, e.dyn_dtree, n - 1));
    },
    X_ = e => {
      let t = 4093624447,
        n;
      for (n = 0; n <= 31; n++, t >>>= 1) if (t & 1 && e.dyn_ltree[n * 2] !== 0) return 0;
      if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return 1;
      for (n = 32; n < Ki; n++) if (e.dyn_ltree[n * 2] !== 0) return 1;
      return 0;
    },
    Oc = !1,
    W_ = e => {
      (Oc || ($_(), (Oc = !0)),
        (e.l_desc = new Ws(e.dyn_ltree, zc)),
        (e.d_desc = new Ws(e.dyn_dtree, Bc)),
        (e.bl_desc = new Ws(e.bl_tree, jc)),
        (e.bi_buf = 0),
        (e.bi_valid = 0),
        $c(e));
    },
    Zc = (e, t, n, i) => {
      (Je(e, (U_ << 1) + (i ? 1 : 0), 3),
        Hc(e),
        Wi(e, n),
        Wi(e, ~n),
        n && e.pending_buf.set(e.window.subarray(t, t + n), e.pending),
        (e.pending += n));
    },
    K_ = e => {
      (Je(e, Cc << 1, 3), Ct(e, ea, Qt), V_(e));
    },
    Y_ = (e, t, n, i) => {
      let r,
        o,
        s = 0;
      (e.level > 0
        ? (e.strm.data_type === 2 && (e.strm.data_type = X_(e)),
          qs(e, e.l_desc),
          qs(e, e.d_desc),
          (s = H_(e)),
          (r = (e.opt_len + 3 + 7) >>> 3),
          (o = (e.static_len + 3 + 7) >>> 3),
          o <= r && (r = o))
        : (r = o = n + 5),
        n + 4 <= r && t !== -1
          ? Zc(e, t, n, i)
          : e.strategy === 4 || o === r
            ? (Je(e, (Cc << 1) + (i ? 1 : 0), 3), Ec(e, Qt, $i))
            : (Je(e, (R_ << 1) + (i ? 1 : 0), 3),
              Z_(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, s + 1),
              Ec(e, e.dyn_ltree, e.dyn_dtree)),
        $c(e),
        i && Hc(e));
    },
    q_ = (e, t, n) => (
      (e.pending_buf[e.sym_buf + e.sym_next++] = t),
      (e.pending_buf[e.sym_buf + e.sym_next++] = t >> 8),
      (e.pending_buf[e.sym_buf + e.sym_next++] = n),
      t === 0
        ? e.dyn_ltree[n * 2]++
        : (e.matches++, t--, e.dyn_ltree[(Xi[n] + Ki + 1) * 2]++, e.dyn_dtree[Nc(t) * 2]++),
      e.sym_next === e.sym_end
    );
  ai.exports._tr_init = W_;
  ai.exports._tr_stored_block = Zc;
  ai.exports._tr_flush_block = Y_;
  ai.exports._tr_tally = q_;
  ai.exports._tr_align = K_;
});
var na = ge((Ix, Wc) => {
  'use strict';
  var J_ = (e, t, n, i) => {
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
  Wc.exports = J_;
});
var ia = ge((Ex, Kc) => {
  'use strict';
  var Q_ = () => {
      let e,
        t = [];
      for (var n = 0; n < 256; n++) {
        e = n;
        for (var i = 0; i < 8; i++) e = e & 1 ? 3988292384 ^ (e >>> 1) : e >>> 1;
        t[n] = e;
      }
      return t;
    },
    eg = new Uint32Array(Q_()),
    tg = (e, t, n, i) => {
      let r = eg,
        o = i + n;
      e ^= -1;
      for (let s = i; s < o; s++) e = (e >>> 8) ^ r[(e ^ t[s]) & 255];
      return e ^ -1;
    };
  Kc.exports = tg;
});
var ro = ge((Mx, Yc) => {
  'use strict';
  Yc.exports = {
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
var dn = ge((Dx, qc) => {
  'use strict';
  qc.exports = {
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
var lf = ge((Ox, Rt) => {
  'use strict';
  var {
      _tr_init: ng,
      _tr_stored_block: sa,
      _tr_flush_block: ig,
      _tr_tally: gn,
      _tr_align: rg,
    } = Xc(),
    tf = na(),
    hn = ia(),
    og = ro(),
    {
      Z_NO_FLUSH: mn,
      Z_PARTIAL_FLUSH: sg,
      Z_FULL_FLUSH: ag,
      Z_FINISH: _t,
      Z_BLOCK: Jc,
      Z_OK: ze,
      Z_STREAM_END: Qc,
      Z_STREAM_ERROR: Pt,
      Z_DATA_ERROR: lg,
      Z_BUF_ERROR: ra,
      Z_DEFAULT_COMPRESSION: cg,
      Z_FILTERED: fg,
      Z_HUFFMAN_ONLY: oo,
      Z_RLE: ug,
      Z_FIXED: dg,
      Z_DEFAULT_STRATEGY: hg,
      Z_UNKNOWN: pg,
      Z_DEFLATED: so,
    } = dn(),
    _g = 9,
    gg = 15,
    mg = 8,
    bg = 29,
    yg = 256,
    aa = yg + 1 + bg,
    wg = 30,
    vg = 19,
    xg = 2 * aa + 1,
    Sg = 15,
    he = 3,
    _n = 258,
    Ut = _n + he + 1,
    kg = 32,
    ci = 42,
    ha = 57,
    la = 69,
    ca = 73,
    fa = 91,
    ua = 103,
    Pn = 113,
    qi = 666,
    Ze = 1,
    ui = 2,
    Rn = 3,
    di = 4,
    Ag = 3,
    Un = (e, t) => ((e.msg = og[t]), t),
    ef = e => e * 2 - (e > 4 ? 9 : 0),
    pn = e => {
      let t = e.length;
      for (; --t >= 0;) e[t] = 0;
    },
    Fg = e => {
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
    Ig = (e, t, n) => ((t << e.hash_shift) ^ n) & e.hash_mask,
    bn = Ig,
    rt = e => {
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
    ot = (e, t) => {
      (ig(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, t),
        (e.block_start = e.strstart),
        rt(e.strm));
    },
    ye = (e, t) => {
      e.pending_buf[e.pending++] = t;
    },
    Yi = (e, t) => {
      ((e.pending_buf[e.pending++] = (t >>> 8) & 255), (e.pending_buf[e.pending++] = t & 255));
    },
    da = (e, t, n, i) => {
      let r = e.avail_in;
      return (
        r > i && (r = i),
        r === 0
          ? 0
          : ((e.avail_in -= r),
            t.set(e.input.subarray(e.next_in, e.next_in + r), n),
            e.state.wrap === 1
              ? (e.adler = tf(e.adler, t, r, n))
              : e.state.wrap === 2 && (e.adler = hn(e.adler, t, r, n)),
            (e.next_in += r),
            (e.total_in += r),
            r)
      );
    },
    nf = (e, t) => {
      let n = e.max_chain_length,
        i = e.strstart,
        r,
        o,
        s = e.prev_length,
        a = e.nice_match,
        c = e.strstart > e.w_size - Ut ? e.strstart - (e.w_size - Ut) : 0,
        l = e.window,
        f = e.w_mask,
        d = e.prev,
        u = e.strstart + _n,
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
          if (((o = _n - (u - i)), (i = u - _n), o > s)) {
            if (((e.match_start = t), (s = o), o >= a)) break;
            ((h = l[i + s - 1]), (p = l[i + s]));
          }
        }
      while ((t = d[t & f]) > c && --n !== 0);
      return s <= e.lookahead ? s : e.lookahead;
    },
    fi = e => {
      let t = e.w_size,
        n,
        i,
        r;
      do {
        if (
          ((i = e.window_size - e.lookahead - e.strstart),
          e.strstart >= t + (t - Ut) &&
            (e.window.set(e.window.subarray(t, t + t - i), 0),
            (e.match_start -= t),
            (e.strstart -= t),
            (e.block_start -= t),
            e.insert > e.strstart && (e.insert = e.strstart),
            Fg(e),
            (i += t)),
          e.strm.avail_in === 0)
        )
          break;
        if (
          ((n = da(e.strm, e.window, e.strstart + e.lookahead, i)),
          (e.lookahead += n),
          e.lookahead + e.insert >= he)
        )
          for (
            r = e.strstart - e.insert,
              e.ins_h = e.window[r],
              e.ins_h = bn(e, e.ins_h, e.window[r + 1]);
            e.insert &&
            ((e.ins_h = bn(e, e.ins_h, e.window[r + he - 1])),
            (e.prev[r & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = r),
            r++,
            e.insert--,
            !(e.lookahead + e.insert < he));
          );
      } while (e.lookahead < Ut && e.strm.avail_in !== 0);
    },
    rf = (e, t) => {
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
            i < n && ((i === 0 && t !== _t) || t === mn || i !== r + e.strm.avail_in)))
        )
          break;
        ((s = t === _t && i === r + e.strm.avail_in ? 1 : 0),
          sa(e, 0, 0, s),
          (e.pending_buf[e.pending - 4] = i),
          (e.pending_buf[e.pending - 3] = i >> 8),
          (e.pending_buf[e.pending - 2] = ~i),
          (e.pending_buf[e.pending - 1] = ~i >> 8),
          rt(e.strm),
          r &&
            (r > i && (r = i),
            e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
            (e.strm.next_out += r),
            (e.strm.avail_out -= r),
            (e.strm.total_out += r),
            (e.block_start += r),
            (i -= r)),
          i &&
            (da(e.strm, e.strm.output, e.strm.next_out, i),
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
          ? di
          : t !== mn && t !== _t && e.strm.avail_in === 0 && e.strstart === e.block_start
            ? ui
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
                (da(e.strm, e.window, e.strstart, o),
                (e.strstart += o),
                (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
              e.high_water < e.strstart && (e.high_water = e.strstart),
              (o = (e.bi_valid + 42) >> 3),
              (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
              (n = o > e.w_size ? e.w_size : o),
              (r = e.strstart - e.block_start),
              (r >= n || ((r || t === _t) && t !== mn && e.strm.avail_in === 0 && r <= o)) &&
                ((i = r > o ? o : r),
                (s = t === _t && e.strm.avail_in === 0 && i === r ? 1 : 0),
                sa(e, e.block_start, i, s),
                (e.block_start += i),
                rt(e.strm)),
              s ? Rn : Ze)
      );
    },
    oa = (e, t) => {
      let n, i;
      for (;;) {
        if (e.lookahead < Ut) {
          if ((fi(e), e.lookahead < Ut && t === mn)) return Ze;
          if (e.lookahead === 0) break;
        }
        if (
          ((n = 0),
          e.lookahead >= he &&
            ((e.ins_h = bn(e, e.ins_h, e.window[e.strstart + he - 1])),
            (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          n !== 0 && e.strstart - n <= e.w_size - Ut && (e.match_length = nf(e, n)),
          e.match_length >= he)
        )
          if (
            ((i = gn(e, e.strstart - e.match_start, e.match_length - he)),
            (e.lookahead -= e.match_length),
            e.match_length <= e.max_lazy_match && e.lookahead >= he)
          ) {
            e.match_length--;
            do
              (e.strstart++,
                (e.ins_h = bn(e, e.ins_h, e.window[e.strstart + he - 1])),
                (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
                (e.head[e.ins_h] = e.strstart));
            while (--e.match_length !== 0);
            e.strstart++;
          } else
            ((e.strstart += e.match_length),
              (e.match_length = 0),
              (e.ins_h = e.window[e.strstart]),
              (e.ins_h = bn(e, e.ins_h, e.window[e.strstart + 1])));
        else ((i = gn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
        if (i && (ot(e, !1), e.strm.avail_out === 0)) return Ze;
      }
      return (
        (e.insert = e.strstart < he - 1 ? e.strstart : he - 1),
        t === _t
          ? (ot(e, !0), e.strm.avail_out === 0 ? Rn : di)
          : e.sym_next && (ot(e, !1), e.strm.avail_out === 0)
            ? Ze
            : ui
      );
    },
    li = (e, t) => {
      let n, i, r;
      for (;;) {
        if (e.lookahead < Ut) {
          if ((fi(e), e.lookahead < Ut && t === mn)) return Ze;
          if (e.lookahead === 0) break;
        }
        if (
          ((n = 0),
          e.lookahead >= he &&
            ((e.ins_h = bn(e, e.ins_h, e.window[e.strstart + he - 1])),
            (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart)),
          (e.prev_length = e.match_length),
          (e.prev_match = e.match_start),
          (e.match_length = he - 1),
          n !== 0 &&
            e.prev_length < e.max_lazy_match &&
            e.strstart - n <= e.w_size - Ut &&
            ((e.match_length = nf(e, n)),
            e.match_length <= 5 &&
              (e.strategy === fg || (e.match_length === he && e.strstart - e.match_start > 4096)) &&
              (e.match_length = he - 1)),
          e.prev_length >= he && e.match_length <= e.prev_length)
        ) {
          ((r = e.strstart + e.lookahead - he),
            (i = gn(e, e.strstart - 1 - e.prev_match, e.prev_length - he)),
            (e.lookahead -= e.prev_length - 1),
            (e.prev_length -= 2));
          do
            ++e.strstart <= r &&
              ((e.ins_h = bn(e, e.ins_h, e.window[e.strstart + he - 1])),
              (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
              (e.head[e.ins_h] = e.strstart));
          while (--e.prev_length !== 0);
          if (
            ((e.match_available = 0),
            (e.match_length = he - 1),
            e.strstart++,
            i && (ot(e, !1), e.strm.avail_out === 0))
          )
            return Ze;
        } else if (e.match_available) {
          if (
            ((i = gn(e, 0, e.window[e.strstart - 1])),
            i && ot(e, !1),
            e.strstart++,
            e.lookahead--,
            e.strm.avail_out === 0)
          )
            return Ze;
        } else ((e.match_available = 1), e.strstart++, e.lookahead--);
      }
      return (
        e.match_available && ((i = gn(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
        (e.insert = e.strstart < he - 1 ? e.strstart : he - 1),
        t === _t
          ? (ot(e, !0), e.strm.avail_out === 0 ? Rn : di)
          : e.sym_next && (ot(e, !1), e.strm.avail_out === 0)
            ? Ze
            : ui
      );
    },
    Eg = (e, t) => {
      let n,
        i,
        r,
        o,
        s = e.window;
      for (;;) {
        if (e.lookahead <= _n) {
          if ((fi(e), e.lookahead <= _n && t === mn)) return Ze;
          if (e.lookahead === 0) break;
        }
        if (
          ((e.match_length = 0),
          e.lookahead >= he &&
            e.strstart > 0 &&
            ((r = e.strstart - 1), (i = s[r]), i === s[++r] && i === s[++r] && i === s[++r]))
        ) {
          o = e.strstart + _n;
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
          ((e.match_length = _n - (o - r)),
            e.match_length > e.lookahead && (e.match_length = e.lookahead));
        }
        if (
          (e.match_length >= he
            ? ((n = gn(e, 1, e.match_length - he)),
              (e.lookahead -= e.match_length),
              (e.strstart += e.match_length),
              (e.match_length = 0))
            : ((n = gn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++),
          n && (ot(e, !1), e.strm.avail_out === 0))
        )
          return Ze;
      }
      return (
        (e.insert = 0),
        t === _t
          ? (ot(e, !0), e.strm.avail_out === 0 ? Rn : di)
          : e.sym_next && (ot(e, !1), e.strm.avail_out === 0)
            ? Ze
            : ui
      );
    },
    Mg = (e, t) => {
      let n;
      for (;;) {
        if (e.lookahead === 0 && (fi(e), e.lookahead === 0)) {
          if (t === mn) return Ze;
          break;
        }
        if (
          ((e.match_length = 0),
          (n = gn(e, 0, e.window[e.strstart])),
          e.lookahead--,
          e.strstart++,
          n && (ot(e, !1), e.strm.avail_out === 0))
        )
          return Ze;
      }
      return (
        (e.insert = 0),
        t === _t
          ? (ot(e, !0), e.strm.avail_out === 0 ? Rn : di)
          : e.sym_next && (ot(e, !1), e.strm.avail_out === 0)
            ? Ze
            : ui
      );
    };
  function Lt(e, t, n, i, r) {
    ((this.good_length = e),
      (this.max_lazy = t),
      (this.nice_length = n),
      (this.max_chain = i),
      (this.func = r));
  }
  var Ji = [
      new Lt(0, 0, 0, 0, rf),
      new Lt(4, 4, 8, 4, oa),
      new Lt(4, 5, 16, 8, oa),
      new Lt(4, 6, 32, 32, oa),
      new Lt(4, 4, 16, 16, li),
      new Lt(8, 16, 32, 32, li),
      new Lt(8, 16, 128, 128, li),
      new Lt(8, 32, 128, 256, li),
      new Lt(32, 128, 258, 1024, li),
      new Lt(32, 258, 258, 4096, li),
    ],
    Dg = e => {
      ((e.window_size = 2 * e.w_size),
        pn(e.head),
        (e.max_lazy_match = Ji[e.level].max_lazy),
        (e.good_match = Ji[e.level].good_length),
        (e.nice_match = Ji[e.level].nice_length),
        (e.max_chain_length = Ji[e.level].max_chain),
        (e.strstart = 0),
        (e.block_start = 0),
        (e.lookahead = 0),
        (e.insert = 0),
        (e.match_length = e.prev_length = he - 1),
        (e.match_available = 0),
        (e.ins_h = 0));
    };
  function Og() {
    ((this.strm = null),
      (this.status = 0),
      (this.pending_buf = null),
      (this.pending_buf_size = 0),
      (this.pending_out = 0),
      (this.pending = 0),
      (this.wrap = 0),
      (this.gzhead = null),
      (this.gzindex = 0),
      (this.method = so),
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
      (this.dyn_ltree = new Uint16Array(xg * 2)),
      (this.dyn_dtree = new Uint16Array((2 * wg + 1) * 2)),
      (this.bl_tree = new Uint16Array((2 * vg + 1) * 2)),
      pn(this.dyn_ltree),
      pn(this.dyn_dtree),
      pn(this.bl_tree),
      (this.l_desc = null),
      (this.d_desc = null),
      (this.bl_desc = null),
      (this.bl_count = new Uint16Array(Sg + 1)),
      (this.heap = new Uint16Array(2 * aa + 1)),
      pn(this.heap),
      (this.heap_len = 0),
      (this.heap_max = 0),
      (this.depth = new Uint16Array(2 * aa + 1)),
      pn(this.depth),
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
  var Qi = e => {
      if (!e) return 1;
      let t = e.state;
      return !t ||
        t.strm !== e ||
        (t.status !== ci &&
          t.status !== ha &&
          t.status !== la &&
          t.status !== ca &&
          t.status !== fa &&
          t.status !== ua &&
          t.status !== Pn &&
          t.status !== qi)
        ? 1
        : 0;
    },
    of = e => {
      if (Qi(e)) return Un(e, Pt);
      ((e.total_in = e.total_out = 0), (e.data_type = pg));
      let t = e.state;
      return (
        (t.pending = 0),
        (t.pending_out = 0),
        t.wrap < 0 && (t.wrap = -t.wrap),
        (t.status = t.wrap === 2 ? ha : t.wrap ? ci : Pn),
        (e.adler = t.wrap === 2 ? 0 : 1),
        (t.last_flush = -2),
        ng(t),
        ze
      );
    },
    sf = e => {
      let t = of(e);
      return (t === ze && Dg(e.state), t);
    },
    Cg = (e, t) => (Qi(e) || e.state.wrap !== 2 ? Pt : ((e.state.gzhead = t), ze)),
    af = (e, t, n, i, r, o) => {
      if (!e) return Pt;
      let s = 1;
      if (
        (t === cg && (t = 6),
        i < 0 ? ((s = 0), (i = -i)) : i > 15 && ((s = 2), (i -= 16)),
        r < 1 ||
          r > _g ||
          n !== so ||
          i < 8 ||
          i > 15 ||
          t < 0 ||
          t > 9 ||
          o < 0 ||
          o > dg ||
          (i === 8 && s !== 1))
      )
        return Un(e, Pt);
      i === 8 && (i = 9);
      let a = new Og();
      return (
        (e.state = a),
        (a.strm = e),
        (a.status = ci),
        (a.wrap = s),
        (a.gzhead = null),
        (a.w_bits = i),
        (a.w_size = 1 << a.w_bits),
        (a.w_mask = a.w_size - 1),
        (a.hash_bits = r + 7),
        (a.hash_size = 1 << a.hash_bits),
        (a.hash_mask = a.hash_size - 1),
        (a.hash_shift = ~~((a.hash_bits + he - 1) / he)),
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
        sf(e)
      );
    },
    Lg = (e, t) => af(e, t, so, gg, mg, hg),
    Pg = (e, t) => {
      if (Qi(e) || t > Jc || t < 0) return e ? Un(e, Pt) : Pt;
      let n = e.state;
      if (!e.output || (e.avail_in !== 0 && !e.input) || (n.status === qi && t !== _t))
        return Un(e, e.avail_out === 0 ? ra : Pt);
      let i = n.last_flush;
      if (((n.last_flush = t), n.pending !== 0)) {
        if ((rt(e), e.avail_out === 0)) return ((n.last_flush = -1), ze);
      } else if (e.avail_in === 0 && ef(t) <= ef(i) && t !== _t) return Un(e, ra);
      if (n.status === qi && e.avail_in !== 0) return Un(e, ra);
      if ((n.status === ci && n.wrap === 0 && (n.status = Pn), n.status === ci)) {
        let r = (so + ((n.w_bits - 8) << 4)) << 8,
          o = -1;
        if (
          (n.strategy >= oo || n.level < 2
            ? (o = 0)
            : n.level < 6
              ? (o = 1)
              : n.level === 6
                ? (o = 2)
                : (o = 3),
          (r |= o << 6),
          n.strstart !== 0 && (r |= kg),
          (r += 31 - (r % 31)),
          Yi(n, r),
          n.strstart !== 0 && (Yi(n, e.adler >>> 16), Yi(n, e.adler & 65535)),
          (e.adler = 1),
          (n.status = Pn),
          rt(e),
          n.pending !== 0)
        )
          return ((n.last_flush = -1), ze);
      }
      if (n.status === ha) {
        if (((e.adler = 0), ye(n, 31), ye(n, 139), ye(n, 8), n.gzhead))
          (ye(
            n,
            (n.gzhead.text ? 1 : 0) +
              (n.gzhead.hcrc ? 2 : 0) +
              (n.gzhead.extra ? 4 : 0) +
              (n.gzhead.name ? 8 : 0) +
              (n.gzhead.comment ? 16 : 0)
          ),
            ye(n, n.gzhead.time & 255),
            ye(n, (n.gzhead.time >> 8) & 255),
            ye(n, (n.gzhead.time >> 16) & 255),
            ye(n, (n.gzhead.time >> 24) & 255),
            ye(n, n.level === 9 ? 2 : n.strategy >= oo || n.level < 2 ? 4 : 0),
            ye(n, n.gzhead.os & 255),
            n.gzhead.extra &&
              n.gzhead.extra.length &&
              (ye(n, n.gzhead.extra.length & 255), ye(n, (n.gzhead.extra.length >> 8) & 255)),
            n.gzhead.hcrc && (e.adler = hn(e.adler, n.pending_buf, n.pending, 0)),
            (n.gzindex = 0),
            (n.status = la));
        else if (
          (ye(n, 0),
          ye(n, 0),
          ye(n, 0),
          ye(n, 0),
          ye(n, 0),
          ye(n, n.level === 9 ? 2 : n.strategy >= oo || n.level < 2 ? 4 : 0),
          ye(n, Ag),
          (n.status = Pn),
          rt(e),
          n.pending !== 0)
        )
          return ((n.last_flush = -1), ze);
      }
      if (n.status === la) {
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
                (e.adler = hn(e.adler, n.pending_buf, n.pending - r, r)),
              (n.gzindex += a),
              rt(e),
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
              (e.adler = hn(e.adler, n.pending_buf, n.pending - r, r)),
            (n.gzindex = 0));
        }
        n.status = ca;
      }
      if (n.status === ca) {
        if (n.gzhead.name) {
          let r = n.pending,
            o;
          do {
            if (n.pending === n.pending_buf_size) {
              if (
                (n.gzhead.hcrc &&
                  n.pending > r &&
                  (e.adler = hn(e.adler, n.pending_buf, n.pending - r, r)),
                rt(e),
                n.pending !== 0)
              )
                return ((n.last_flush = -1), ze);
              r = 0;
            }
            (n.gzindex < n.gzhead.name.length
              ? (o = n.gzhead.name.charCodeAt(n.gzindex++) & 255)
              : (o = 0),
              ye(n, o));
          } while (o !== 0);
          (n.gzhead.hcrc &&
            n.pending > r &&
            (e.adler = hn(e.adler, n.pending_buf, n.pending - r, r)),
            (n.gzindex = 0));
        }
        n.status = fa;
      }
      if (n.status === fa) {
        if (n.gzhead.comment) {
          let r = n.pending,
            o;
          do {
            if (n.pending === n.pending_buf_size) {
              if (
                (n.gzhead.hcrc &&
                  n.pending > r &&
                  (e.adler = hn(e.adler, n.pending_buf, n.pending - r, r)),
                rt(e),
                n.pending !== 0)
              )
                return ((n.last_flush = -1), ze);
              r = 0;
            }
            (n.gzindex < n.gzhead.comment.length
              ? (o = n.gzhead.comment.charCodeAt(n.gzindex++) & 255)
              : (o = 0),
              ye(n, o));
          } while (o !== 0);
          n.gzhead.hcrc &&
            n.pending > r &&
            (e.adler = hn(e.adler, n.pending_buf, n.pending - r, r));
        }
        n.status = ua;
      }
      if (n.status === ua) {
        if (n.gzhead.hcrc) {
          if (n.pending + 2 > n.pending_buf_size && (rt(e), n.pending !== 0))
            return ((n.last_flush = -1), ze);
          (ye(n, e.adler & 255), ye(n, (e.adler >> 8) & 255), (e.adler = 0));
        }
        if (((n.status = Pn), rt(e), n.pending !== 0)) return ((n.last_flush = -1), ze);
      }
      if (e.avail_in !== 0 || n.lookahead !== 0 || (t !== mn && n.status !== qi)) {
        let r =
          n.level === 0
            ? rf(n, t)
            : n.strategy === oo
              ? Mg(n, t)
              : n.strategy === ug
                ? Eg(n, t)
                : Ji[n.level].func(n, t);
        if (((r === Rn || r === di) && (n.status = qi), r === Ze || r === Rn))
          return (e.avail_out === 0 && (n.last_flush = -1), ze);
        if (
          r === ui &&
          (t === sg
            ? rg(n)
            : t !== Jc &&
              (sa(n, 0, 0, !1),
              t === ag &&
                (pn(n.head),
                n.lookahead === 0 && ((n.strstart = 0), (n.block_start = 0), (n.insert = 0)))),
          rt(e),
          e.avail_out === 0)
        )
          return ((n.last_flush = -1), ze);
      }
      return t !== _t
        ? ze
        : n.wrap <= 0
          ? Qc
          : (n.wrap === 2
              ? (ye(n, e.adler & 255),
                ye(n, (e.adler >> 8) & 255),
                ye(n, (e.adler >> 16) & 255),
                ye(n, (e.adler >> 24) & 255),
                ye(n, e.total_in & 255),
                ye(n, (e.total_in >> 8) & 255),
                ye(n, (e.total_in >> 16) & 255),
                ye(n, (e.total_in >> 24) & 255))
              : (Yi(n, e.adler >>> 16), Yi(n, e.adler & 65535)),
            rt(e),
            n.wrap > 0 && (n.wrap = -n.wrap),
            n.pending !== 0 ? ze : Qc);
    },
    Ug = e => {
      if (Qi(e)) return Pt;
      let t = e.state.status;
      return ((e.state = null), t === Pn ? Un(e, lg) : ze);
    },
    Rg = (e, t) => {
      let n = t.length;
      if (Qi(e)) return Pt;
      let i = e.state,
        r = i.wrap;
      if (r === 2 || (r === 1 && i.status !== ci) || i.lookahead) return Pt;
      if ((r === 1 && (e.adler = tf(e.adler, t, n, 0)), (i.wrap = 0), n >= i.w_size)) {
        r === 0 && (pn(i.head), (i.strstart = 0), (i.block_start = 0), (i.insert = 0));
        let c = new Uint8Array(i.w_size);
        (c.set(t.subarray(n - i.w_size, n), 0), (t = c), (n = i.w_size));
      }
      let o = e.avail_in,
        s = e.next_in,
        a = e.input;
      for (e.avail_in = n, e.next_in = 0, e.input = t, fi(i); i.lookahead >= he;) {
        let c = i.strstart,
          l = i.lookahead - (he - 1);
        do
          ((i.ins_h = bn(i, i.ins_h, i.window[c + he - 1])),
            (i.prev[c & i.w_mask] = i.head[i.ins_h]),
            (i.head[i.ins_h] = c),
            c++);
        while (--l);
        ((i.strstart = c), (i.lookahead = he - 1), fi(i));
      }
      return (
        (i.strstart += i.lookahead),
        (i.block_start = i.strstart),
        (i.insert = i.lookahead),
        (i.lookahead = 0),
        (i.match_length = i.prev_length = he - 1),
        (i.match_available = 0),
        (e.next_in = s),
        (e.input = a),
        (e.avail_in = o),
        (i.wrap = r),
        ze
      );
    };
  Rt.exports.deflateInit = Lg;
  Rt.exports.deflateInit2 = af;
  Rt.exports.deflateReset = sf;
  Rt.exports.deflateResetKeep = of;
  Rt.exports.deflateSetHeader = Cg;
  Rt.exports.deflate = Pg;
  Rt.exports.deflateEnd = Ug;
  Rt.exports.deflateSetDictionary = Rg;
  Rt.exports.deflateInfo = 'pako deflate (from Nodeca project)';
});
var _a = ge((Cx, pa) => {
  'use strict';
  var Tg = (e, t) => Object.prototype.hasOwnProperty.call(e, t);
  pa.exports.assign = function (e) {
    let t = Array.prototype.slice.call(arguments, 1);
    for (; t.length;) {
      let n = t.shift();
      if (n) {
        if (typeof n != 'object') throw new TypeError(n + 'must be non-object');
        for (let i in n) Tg(n, i) && (e[i] = n[i]);
      }
    }
    return e;
  };
  pa.exports.flattenChunks = e => {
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
var ga = ge((Lx, ao) => {
  'use strict';
  var cf = !0;
  try {
    String.fromCharCode.apply(null, new Uint8Array(1));
  } catch {
    cf = !1;
  }
  var er = new Uint8Array(256);
  for (let e = 0; e < 256; e++)
    er[e] = e >= 252 ? 6 : e >= 248 ? 5 : e >= 240 ? 4 : e >= 224 ? 3 : e >= 192 ? 2 : 1;
  er[254] = er[254] = 1;
  ao.exports.string2buf = e => {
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
  var zg = (e, t) => {
    if (t < 65534 && e.subarray && cf)
      return String.fromCharCode.apply(null, e.length === t ? e : e.subarray(0, t));
    let n = '';
    for (let i = 0; i < t; i++) n += String.fromCharCode(e[i]);
    return n;
  };
  ao.exports.buf2string = (e, t) => {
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
      let a = er[s];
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
    return zg(o, r);
  };
  ao.exports.utf8border = (e, t) => {
    ((t = t || e.length), t > e.length && (t = e.length));
    let n = t - 1;
    for (; n >= 0 && (e[n] & 192) === 128;) n--;
    return n < 0 || n === 0 ? t : n + er[e[n]] > t ? n : t;
  };
});
var ma = ge((Px, ff) => {
  'use strict';
  function Bg() {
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
  ff.exports = Bg;
});
var pf = ge((Ux, hi) => {
  'use strict';
  var tr = lf(),
    uf = _a(),
    df = ga(),
    ba = ro(),
    jg = ma(),
    hf = Object.prototype.toString,
    {
      Z_NO_FLUSH: Ng,
      Z_SYNC_FLUSH: Vg,
      Z_FULL_FLUSH: Gg,
      Z_FINISH: $g,
      Z_OK: lo,
      Z_STREAM_END: Hg,
      Z_DEFAULT_COMPRESSION: Zg,
      Z_DEFAULT_STRATEGY: Xg,
      Z_DEFLATED: Wg,
    } = dn();
  function nr(e) {
    this.options = uf.assign(
      { level: Zg, method: Wg, chunkSize: 16384, windowBits: 15, memLevel: 8, strategy: Xg },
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
      (this.strm = new jg()),
      (this.strm.avail_out = 0));
    let n = tr.deflateInit2(this.strm, t.level, t.method, t.windowBits, t.memLevel, t.strategy);
    if (n !== lo) throw new Error(ba[n]);
    if ((t.header && tr.deflateSetHeader(this.strm, t.header), t.dictionary)) {
      let i;
      if (
        (typeof t.dictionary == 'string'
          ? (i = df.string2buf(t.dictionary))
          : hf.call(t.dictionary) === '[object ArrayBuffer]'
            ? (i = new Uint8Array(t.dictionary))
            : (i = t.dictionary),
        (n = tr.deflateSetDictionary(this.strm, i)),
        n !== lo)
      )
        throw new Error(ba[n]);
      this._dict_set = !0;
    }
  }
  nr.prototype.push = function (e, t) {
    let n = this.strm,
      i = this.options.chunkSize,
      r,
      o;
    if (this.ended) return !1;
    for (
      t === ~~t ? (o = t) : (o = t === !0 ? $g : Ng),
        typeof e == 'string'
          ? (n.input = df.string2buf(e))
          : hf.call(e) === '[object ArrayBuffer]'
            ? (n.input = new Uint8Array(e))
            : (n.input = e),
        n.next_in = 0,
        n.avail_in = n.input.length;
      ;
    ) {
      if (
        (n.avail_out === 0 && ((n.output = new Uint8Array(i)), (n.next_out = 0), (n.avail_out = i)),
        (o === Vg || o === Gg) && n.avail_out <= 6)
      ) {
        (this.onData(n.output.subarray(0, n.next_out)), (n.avail_out = 0));
        continue;
      }
      if (((r = tr.deflate(n, o)), r === Hg))
        return (
          n.next_out > 0 && this.onData(n.output.subarray(0, n.next_out)),
          (r = tr.deflateEnd(this.strm)),
          this.onEnd(r),
          (this.ended = !0),
          r === lo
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
  nr.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  nr.prototype.onEnd = function (e) {
    (e === lo && (this.result = uf.flattenChunks(this.chunks)),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function ya(e, t) {
    let n = new nr(t);
    if ((n.push(e, !0), n.err)) throw n.msg || ba[n.err];
    return n.result;
  }
  function Kg(e, t) {
    return ((t = t || {}), (t.raw = !0), ya(e, t));
  }
  function Yg(e, t) {
    return ((t = t || {}), (t.gzip = !0), ya(e, t));
  }
  hi.exports.Deflate = nr;
  hi.exports.deflate = ya;
  hi.exports.deflateRaw = Kg;
  hi.exports.gzip = Yg;
  hi.exports.constants = dn();
});
var gf = ge((Rx, _f) => {
  'use strict';
  _f.exports = function (t, n) {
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
      v,
      m,
      g,
      w,
      y,
      b,
      I,
      O,
      S,
      F,
      M,
      E,
      C = t.state;
    ((i = t.next_in),
      (M = t.input),
      (r = i + (t.avail_in - 5)),
      (o = t.next_out),
      (E = t.output),
      (s = o - (n - t.avail_out)),
      (a = o + (t.avail_out - 257)),
      (c = C.dmax),
      (l = C.wsize),
      (f = C.whave),
      (d = C.wnext),
      (u = C.window),
      (h = C.hold),
      (p = C.bits),
      (v = C.lencode),
      (m = C.distcode),
      (g = (1 << C.lenbits) - 1),
      (w = (1 << C.distbits) - 1));
    e: do {
      (p < 15 && ((h += M[i++] << p), (p += 8), (h += M[i++] << p), (p += 8)), (y = v[h & g]));
      t: for (;;) {
        if (((b = y >>> 24), (h >>>= b), (p -= b), (b = (y >>> 16) & 255), b === 0))
          E[o++] = y & 65535;
        else if (b & 16) {
          ((I = y & 65535),
            (b &= 15),
            b &&
              (p < b && ((h += M[i++] << p), (p += 8)),
              (I += h & ((1 << b) - 1)),
              (h >>>= b),
              (p -= b)),
            p < 15 && ((h += M[i++] << p), (p += 8), (h += M[i++] << p), (p += 8)),
            (y = m[h & w]));
          n: for (;;) {
            if (((b = y >>> 24), (h >>>= b), (p -= b), (b = (y >>> 16) & 255), b & 16)) {
              if (
                ((O = y & 65535),
                (b &= 15),
                p < b && ((h += M[i++] << p), (p += 8), p < b && ((h += M[i++] << p), (p += 8))),
                (O += h & ((1 << b) - 1)),
                O > c)
              ) {
                ((t.msg = 'invalid distance too far back'), (C.mode = 16209));
                break e;
              }
              if (((h >>>= b), (p -= b), (b = o - s), O > b)) {
                if (((b = O - b), b > f && C.sane)) {
                  ((t.msg = 'invalid distance too far back'), (C.mode = 16209));
                  break e;
                }
                if (((S = 0), (F = u), d === 0)) {
                  if (((S += l - b), b < I)) {
                    I -= b;
                    do E[o++] = u[S++];
                    while (--b);
                    ((S = o - O), (F = E));
                  }
                } else if (d < b) {
                  if (((S += l + d - b), (b -= d), b < I)) {
                    I -= b;
                    do E[o++] = u[S++];
                    while (--b);
                    if (((S = 0), d < I)) {
                      ((b = d), (I -= b));
                      do E[o++] = u[S++];
                      while (--b);
                      ((S = o - O), (F = E));
                    }
                  }
                } else if (((S += d - b), b < I)) {
                  I -= b;
                  do E[o++] = u[S++];
                  while (--b);
                  ((S = o - O), (F = E));
                }
                for (; I > 2;) ((E[o++] = F[S++]), (E[o++] = F[S++]), (E[o++] = F[S++]), (I -= 3));
                I && ((E[o++] = F[S++]), I > 1 && (E[o++] = F[S++]));
              } else {
                S = o - O;
                do ((E[o++] = E[S++]), (E[o++] = E[S++]), (E[o++] = E[S++]), (I -= 3));
                while (I > 2);
                I && ((E[o++] = E[S++]), I > 1 && (E[o++] = E[S++]));
              }
            } else if ((b & 64) === 0) {
              y = m[(y & 65535) + (h & ((1 << b) - 1))];
              continue n;
            } else {
              ((t.msg = 'invalid distance code'), (C.mode = 16209));
              break e;
            }
            break;
          }
        } else if ((b & 64) === 0) {
          y = v[(y & 65535) + (h & ((1 << b) - 1))];
          continue t;
        } else if (b & 32) {
          C.mode = 16191;
          break e;
        } else {
          ((t.msg = 'invalid literal/length code'), (C.mode = 16209));
          break e;
        }
        break;
      }
    } while (i < r && o < a);
    ((I = p >> 3),
      (i -= I),
      (p -= I << 3),
      (h &= (1 << p) - 1),
      (t.next_in = i),
      (t.next_out = o),
      (t.avail_in = i < r ? 5 + (r - i) : 5 - (i - r)),
      (t.avail_out = o < a ? 257 + (a - o) : 257 - (o - a)),
      (C.hold = h),
      (C.bits = p));
  };
});
var bf = ge((Tx, mf) => {
  'use strict';
  var qg = new Uint16Array([
      3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
      163, 195, 227, 258, 0, 0,
    ]),
    Jg = new Uint8Array([
      16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20,
      20, 21, 21, 21, 21, 16, 72, 78,
    ]),
    Qg = new Uint16Array([
      1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
      2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
    ]),
    em = new Uint8Array([
      16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26,
      26, 27, 27, 28, 28, 29, 29, 64, 64,
    ]),
    tm = (e, t, n, i, r, o, s, a) => {
      let c = a.bits,
        l = 0,
        f = 0,
        d = 0,
        u = 0,
        h = 0,
        p = 0,
        v = 0,
        m = 0,
        g = 0,
        w = 0,
        y,
        b,
        I,
        O,
        S,
        F = null,
        M,
        E = new Uint16Array(16),
        C = new Uint16Array(16),
        N = null,
        j,
        Z,
        T;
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
      for (C[1] = 0, l = 1; l < 15; l++) C[l + 1] = C[l] + E[l];
      for (f = 0; f < i; f++) t[n + f] !== 0 && (s[C[t[n + f]]++] = f);
      if (
        (e === 0
          ? ((F = N = s), (M = 20))
          : e === 1
            ? ((F = qg), (N = Jg), (M = 257))
            : ((F = Qg), (N = em), (M = 0)),
        (w = 0),
        (f = 0),
        (l = d),
        (S = o),
        (p = h),
        (v = 0),
        (I = -1),
        (g = 1 << h),
        (O = g - 1),
        (e === 1 && g > 852) || (e === 2 && g > 592))
      )
        return 1;
      for (;;) {
        ((j = l - v),
          s[f] + 1 < M
            ? ((Z = 0), (T = s[f]))
            : s[f] >= M
              ? ((Z = N[s[f] - M]), (T = F[s[f] - M]))
              : ((Z = 96), (T = 0)),
          (y = 1 << (l - v)),
          (b = 1 << p),
          (d = b));
        do ((b -= y), (r[S + (w >> v) + b] = (j << 24) | (Z << 16) | T | 0));
        while (b !== 0);
        for (y = 1 << (l - 1); w & y;) y >>= 1;
        if ((y !== 0 ? ((w &= y - 1), (w += y)) : (w = 0), f++, --E[l] === 0)) {
          if (l === u) break;
          l = t[n + s[f]];
        }
        if (l > h && (w & O) !== I) {
          for (
            v === 0 && (v = h), S += d, p = l - v, m = 1 << p;
            p + v < u && ((m -= E[p + v]), !(m <= 0));
          )
            (p++, (m <<= 1));
          if (((g += 1 << p), (e === 1 && g > 852) || (e === 2 && g > 592))) return 1;
          ((I = w & O), (r[I] = (h << 24) | (p << 16) | (S - o) | 0));
        }
      }
      return (w !== 0 && (r[S + w] = ((l - v) << 24) | (64 << 16) | 0), (a.bits = h), 0);
    };
  mf.exports = tm;
});
var Qf = ge((zx, It) => {
  'use strict';
  var Aa = na(),
    Tt = ia(),
    nm = gf(),
    ir = bf(),
    im = 0,
    $f = 1,
    Hf = 2,
    {
      Z_FINISH: yf,
      Z_BLOCK: rm,
      Z_TREES: co,
      Z_OK: Tn,
      Z_STREAM_END: om,
      Z_NEED_DICT: sm,
      Z_STREAM_ERROR: gt,
      Z_DATA_ERROR: Zf,
      Z_MEM_ERROR: Fa,
      Z_BUF_ERROR: am,
      Z_DEFLATED: wf,
    } = dn(),
    po = 16180,
    vf = 16181,
    xf = 16182,
    Sf = 16183,
    kf = 16184,
    Af = 16185,
    Ff = 16186,
    If = 16187,
    Ef = 16188,
    Mf = 16189,
    ho = 16190,
    en = 16191,
    wa = 16192,
    Df = 16193,
    va = 16194,
    Of = 16195,
    Cf = 16196,
    Lf = 16197,
    Pf = 16198,
    fo = 16199,
    uo = 16200,
    Uf = 16201,
    Rf = 16202,
    Tf = 16203,
    zf = 16204,
    Bf = 16205,
    xa = 16206,
    jf = 16207,
    Nf = 16208,
    Ee = 16209,
    Ia = 16210,
    Xf = 16211,
    lm = 852,
    cm = 592,
    fm = 15,
    um = fm,
    Vf = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24);
  function dm() {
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
  var zn = e => {
      if (!e) return 1;
      let t = e.state;
      return !t || t.strm !== e || t.mode < po || t.mode > Xf ? 1 : 0;
    },
    Wf = e => {
      if (zn(e)) return gt;
      let t = e.state;
      return (
        (e.total_in = e.total_out = t.total = 0),
        (e.msg = ''),
        t.wrap && (e.adler = t.wrap & 1),
        (t.mode = po),
        (t.last = 0),
        (t.havedict = 0),
        (t.flags = -1),
        (t.dmax = 32768),
        (t.head = null),
        (t.hold = 0),
        (t.bits = 0),
        (t.lencode = t.lendyn = new Int32Array(lm)),
        (t.distcode = t.distdyn = new Int32Array(cm)),
        (t.sane = 1),
        (t.back = -1),
        Tn
      );
    },
    Kf = e => {
      if (zn(e)) return gt;
      let t = e.state;
      return ((t.wsize = 0), (t.whave = 0), (t.wnext = 0), Wf(e));
    },
    Yf = (e, t) => {
      let n;
      if (zn(e)) return gt;
      let i = e.state;
      return (
        t < 0 ? ((n = 0), (t = -t)) : ((n = (t >> 4) + 5), t < 48 && (t &= 15)),
        t && (t < 8 || t > 15)
          ? gt
          : (i.window !== null && i.wbits !== t && (i.window = null),
            (i.wrap = n),
            (i.wbits = t),
            Kf(e))
      );
    },
    qf = (e, t) => {
      if (!e) return gt;
      let n = new dm();
      ((e.state = n), (n.strm = e), (n.window = null), (n.mode = po));
      let i = Yf(e, t);
      return (i !== Tn && (e.state = null), i);
    },
    hm = e => qf(e, um),
    Gf = !0,
    Sa,
    ka,
    pm = e => {
      if (Gf) {
        ((Sa = new Int32Array(512)), (ka = new Int32Array(32)));
        let t = 0;
        for (; t < 144;) e.lens[t++] = 8;
        for (; t < 256;) e.lens[t++] = 9;
        for (; t < 280;) e.lens[t++] = 7;
        for (; t < 288;) e.lens[t++] = 8;
        for (ir($f, e.lens, 0, 288, Sa, 0, e.work, { bits: 9 }), t = 0; t < 32;) e.lens[t++] = 5;
        (ir(Hf, e.lens, 0, 32, ka, 0, e.work, { bits: 5 }), (Gf = !1));
      }
      ((e.lencode = Sa), (e.lenbits = 9), (e.distcode = ka), (e.distbits = 5));
    },
    Jf = (e, t, n, i) => {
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
    _m = (e, t) => {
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
        v,
        m = 0,
        g,
        w,
        y,
        b,
        I,
        O,
        S,
        F,
        M = new Uint8Array(4),
        E,
        C,
        N = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
      if (zn(e) || !e.output || (!e.input && e.avail_in !== 0)) return gt;
      ((n = e.state),
        n.mode === en && (n.mode = wa),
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
        (F = Tn));
      e: for (;;)
        switch (n.mode) {
          case po:
            if (n.wrap === 0) {
              n.mode = wa;
              break;
            }
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (n.wrap & 2 && l === 35615) {
              (n.wbits === 0 && (n.wbits = 15),
                (n.check = 0),
                (M[0] = l & 255),
                (M[1] = (l >>> 8) & 255),
                (n.check = Tt(n.check, M, 2, 0)),
                (l = 0),
                (f = 0),
                (n.mode = vf));
              break;
            }
            if (
              (n.head && (n.head.done = !1), !(n.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)
            ) {
              ((e.msg = 'incorrect header check'), (n.mode = Ee));
              break;
            }
            if ((l & 15) !== wf) {
              ((e.msg = 'unknown compression method'), (n.mode = Ee));
              break;
            }
            if (
              ((l >>>= 4),
              (f -= 4),
              (S = (l & 15) + 8),
              n.wbits === 0 && (n.wbits = S),
              S > 15 || S > n.wbits)
            ) {
              ((e.msg = 'invalid window size'), (n.mode = Ee));
              break;
            }
            ((n.dmax = 1 << n.wbits),
              (n.flags = 0),
              (e.adler = n.check = 1),
              (n.mode = l & 512 ? Mf : en),
              (l = 0),
              (f = 0));
            break;
          case vf:
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (((n.flags = l), (n.flags & 255) !== wf)) {
              ((e.msg = 'unknown compression method'), (n.mode = Ee));
              break;
            }
            if (n.flags & 57344) {
              ((e.msg = 'unknown header flags set'), (n.mode = Ee));
              break;
            }
            (n.head && (n.head.text = (l >> 8) & 1),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((M[0] = l & 255), (M[1] = (l >>> 8) & 255), (n.check = Tt(n.check, M, 2, 0))),
              (l = 0),
              (f = 0),
              (n.mode = xf));
          case xf:
            for (; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            (n.head && (n.head.time = l),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((M[0] = l & 255),
                (M[1] = (l >>> 8) & 255),
                (M[2] = (l >>> 16) & 255),
                (M[3] = (l >>> 24) & 255),
                (n.check = Tt(n.check, M, 4, 0))),
              (l = 0),
              (f = 0),
              (n.mode = Sf));
          case Sf:
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            (n.head && ((n.head.xflags = l & 255), (n.head.os = l >> 8)),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((M[0] = l & 255), (M[1] = (l >>> 8) & 255), (n.check = Tt(n.check, M, 2, 0))),
              (l = 0),
              (f = 0),
              (n.mode = kf));
          case kf:
            if (n.flags & 1024) {
              for (; f < 16;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.length = l),
                n.head && (n.head.extra_len = l),
                n.flags & 512 &&
                  n.wrap & 4 &&
                  ((M[0] = l & 255), (M[1] = (l >>> 8) & 255), (n.check = Tt(n.check, M, 2, 0))),
                (l = 0),
                (f = 0));
            } else n.head && (n.head.extra = null);
            n.mode = Af;
          case Af:
            if (
              n.flags & 1024 &&
              ((h = n.length),
              h > a && (h = a),
              h &&
                (n.head &&
                  ((S = n.head.extra_len - n.length),
                  n.head.extra || (n.head.extra = new Uint8Array(n.head.extra_len)),
                  n.head.extra.set(i.subarray(o, o + h), S)),
                n.flags & 512 && n.wrap & 4 && (n.check = Tt(n.check, i, h, o)),
                (a -= h),
                (o += h),
                (n.length -= h)),
              n.length)
            )
              break e;
            ((n.length = 0), (n.mode = Ff));
          case Ff:
            if (n.flags & 2048) {
              if (a === 0) break e;
              h = 0;
              do
                ((S = i[o + h++]),
                  n.head && S && n.length < 65536 && (n.head.name += String.fromCharCode(S)));
              while (S && h < a);
              if (
                (n.flags & 512 && n.wrap & 4 && (n.check = Tt(n.check, i, h, o)),
                (a -= h),
                (o += h),
                S)
              )
                break e;
            } else n.head && (n.head.name = null);
            ((n.length = 0), (n.mode = If));
          case If:
            if (n.flags & 4096) {
              if (a === 0) break e;
              h = 0;
              do
                ((S = i[o + h++]),
                  n.head && S && n.length < 65536 && (n.head.comment += String.fromCharCode(S)));
              while (S && h < a);
              if (
                (n.flags & 512 && n.wrap & 4 && (n.check = Tt(n.check, i, h, o)),
                (a -= h),
                (o += h),
                S)
              )
                break e;
            } else n.head && (n.head.comment = null);
            n.mode = Ef;
          case Ef:
            if (n.flags & 512) {
              for (; f < 16;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              if (n.wrap & 4 && l !== (n.check & 65535)) {
                ((e.msg = 'header crc mismatch'), (n.mode = Ee));
                break;
              }
              ((l = 0), (f = 0));
            }
            (n.head && ((n.head.hcrc = (n.flags >> 9) & 1), (n.head.done = !0)),
              (e.adler = n.check = 0),
              (n.mode = en));
            break;
          case Mf:
            for (; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((e.adler = n.check = Vf(l)), (l = 0), (f = 0), (n.mode = ho));
          case ho:
            if (n.havedict === 0)
              return (
                (e.next_out = s),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = a),
                (n.hold = l),
                (n.bits = f),
                sm
              );
            ((e.adler = n.check = 1), (n.mode = en));
          case en:
            if (t === rm || t === co) break e;
          case wa:
            if (n.last) {
              ((l >>>= f & 7), (f -= f & 7), (n.mode = xa));
              break;
            }
            for (; f < 3;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            switch (((n.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
              case 0:
                n.mode = Df;
                break;
              case 1:
                if ((pm(n), (n.mode = fo), t === co)) {
                  ((l >>>= 2), (f -= 2));
                  break e;
                }
                break;
              case 2:
                n.mode = Cf;
                break;
              case 3:
                ((e.msg = 'invalid block type'), (n.mode = Ee));
            }
            ((l >>>= 2), (f -= 2));
            break;
          case Df:
            for (l >>>= f & 7, f -= f & 7; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
              ((e.msg = 'invalid stored block lengths'), (n.mode = Ee));
              break;
            }
            if (((n.length = l & 65535), (l = 0), (f = 0), (n.mode = va), t === co)) break e;
          case va:
            n.mode = Of;
          case Of:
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
            n.mode = en;
            break;
          case Cf:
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
              ((e.msg = 'too many length or distance symbols'), (n.mode = Ee));
              break;
            }
            ((n.have = 0), (n.mode = Lf));
          case Lf:
            for (; n.have < n.ncode;) {
              for (; f < 3;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.lens[N[n.have++]] = l & 7), (l >>>= 3), (f -= 3));
            }
            for (; n.have < 19;) n.lens[N[n.have++]] = 0;
            if (
              ((n.lencode = n.lendyn),
              (n.lenbits = 7),
              (E = { bits: n.lenbits }),
              (F = ir(im, n.lens, 0, 19, n.lencode, 0, n.work, E)),
              (n.lenbits = E.bits),
              F)
            ) {
              ((e.msg = 'invalid code lengths set'), (n.mode = Ee));
              break;
            }
            ((n.have = 0), (n.mode = Pf));
          case Pf:
            for (; n.have < n.nlen + n.ndist;) {
              for (
                ;
                (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
                  (g = m >>> 24),
                  (w = (m >>> 16) & 255),
                  (y = m & 65535),
                  !(g <= f);
              ) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              if (y < 16) ((l >>>= g), (f -= g), (n.lens[n.have++] = y));
              else {
                if (y === 16) {
                  for (C = g + 2; f < C;) {
                    if (a === 0) break e;
                    (a--, (l += i[o++] << f), (f += 8));
                  }
                  if (((l >>>= g), (f -= g), n.have === 0)) {
                    ((e.msg = 'invalid bit length repeat'), (n.mode = Ee));
                    break;
                  }
                  ((S = n.lens[n.have - 1]), (h = 3 + (l & 3)), (l >>>= 2), (f -= 2));
                } else if (y === 17) {
                  for (C = g + 3; f < C;) {
                    if (a === 0) break e;
                    (a--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= g), (f -= g), (S = 0), (h = 3 + (l & 7)), (l >>>= 3), (f -= 3));
                } else {
                  for (C = g + 7; f < C;) {
                    if (a === 0) break e;
                    (a--, (l += i[o++] << f), (f += 8));
                  }
                  ((l >>>= g), (f -= g), (S = 0), (h = 11 + (l & 127)), (l >>>= 7), (f -= 7));
                }
                if (n.have + h > n.nlen + n.ndist) {
                  ((e.msg = 'invalid bit length repeat'), (n.mode = Ee));
                  break;
                }
                for (; h--;) n.lens[n.have++] = S;
              }
            }
            if (n.mode === Ee) break;
            if (n.lens[256] === 0) {
              ((e.msg = 'invalid code -- missing end-of-block'), (n.mode = Ee));
              break;
            }
            if (
              ((n.lenbits = 9),
              (E = { bits: n.lenbits }),
              (F = ir($f, n.lens, 0, n.nlen, n.lencode, 0, n.work, E)),
              (n.lenbits = E.bits),
              F)
            ) {
              ((e.msg = 'invalid literal/lengths set'), (n.mode = Ee));
              break;
            }
            if (
              ((n.distbits = 6),
              (n.distcode = n.distdyn),
              (E = { bits: n.distbits }),
              (F = ir(Hf, n.lens, n.nlen, n.ndist, n.distcode, 0, n.work, E)),
              (n.distbits = E.bits),
              F)
            ) {
              ((e.msg = 'invalid distances set'), (n.mode = Ee));
              break;
            }
            if (((n.mode = fo), t === co)) break e;
          case fo:
            n.mode = uo;
          case uo:
            if (a >= 6 && c >= 258) {
              ((e.next_out = s),
                (e.avail_out = c),
                (e.next_in = o),
                (e.avail_in = a),
                (n.hold = l),
                (n.bits = f),
                nm(e, u),
                (s = e.next_out),
                (r = e.output),
                (c = e.avail_out),
                (o = e.next_in),
                (i = e.input),
                (a = e.avail_in),
                (l = n.hold),
                (f = n.bits),
                n.mode === en && (n.back = -1));
              break;
            }
            for (
              n.back = 0;
              (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(g <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (w && (w & 240) === 0) {
              for (
                b = g, I = w, O = y;
                (m = n.lencode[O + ((l & ((1 << (b + I)) - 1)) >> b)]),
                  (g = m >>> 24),
                  (w = (m >>> 16) & 255),
                  (y = m & 65535),
                  !(b + g <= f);
              ) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= b), (f -= b), (n.back += b));
            }
            if (((l >>>= g), (f -= g), (n.back += g), (n.length = y), w === 0)) {
              n.mode = Bf;
              break;
            }
            if (w & 32) {
              ((n.back = -1), (n.mode = en));
              break;
            }
            if (w & 64) {
              ((e.msg = 'invalid literal/length code'), (n.mode = Ee));
              break;
            }
            ((n.extra = w & 15), (n.mode = Uf));
          case Uf:
            if (n.extra) {
              for (C = n.extra; f < C;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.length += l & ((1 << n.extra) - 1)),
                (l >>>= n.extra),
                (f -= n.extra),
                (n.back += n.extra));
            }
            ((n.was = n.length), (n.mode = Rf));
          case Rf:
            for (
              ;
              (m = n.distcode[l & ((1 << n.distbits) - 1)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(g <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if ((w & 240) === 0) {
              for (
                b = g, I = w, O = y;
                (m = n.distcode[O + ((l & ((1 << (b + I)) - 1)) >> b)]),
                  (g = m >>> 24),
                  (w = (m >>> 16) & 255),
                  (y = m & 65535),
                  !(b + g <= f);
              ) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((l >>>= b), (f -= b), (n.back += b));
            }
            if (((l >>>= g), (f -= g), (n.back += g), w & 64)) {
              ((e.msg = 'invalid distance code'), (n.mode = Ee));
              break;
            }
            ((n.offset = y), (n.extra = w & 15), (n.mode = Tf));
          case Tf:
            if (n.extra) {
              for (C = n.extra; f < C;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              ((n.offset += l & ((1 << n.extra) - 1)),
                (l >>>= n.extra),
                (f -= n.extra),
                (n.back += n.extra));
            }
            if (n.offset > n.dmax) {
              ((e.msg = 'invalid distance too far back'), (n.mode = Ee));
              break;
            }
            n.mode = zf;
          case zf:
            if (c === 0) break e;
            if (((h = u - c), n.offset > h)) {
              if (((h = n.offset - h), h > n.whave && n.sane)) {
                ((e.msg = 'invalid distance too far back'), (n.mode = Ee));
                break;
              }
              (h > n.wnext ? ((h -= n.wnext), (p = n.wsize - h)) : (p = n.wnext - h),
                h > n.length && (h = n.length),
                (v = n.window));
            } else ((v = r), (p = s - n.offset), (h = n.length));
            (h > c && (h = c), (c -= h), (n.length -= h));
            do r[s++] = v[p++];
            while (--h);
            n.length === 0 && (n.mode = uo);
            break;
          case Bf:
            if (c === 0) break e;
            ((r[s++] = n.length), c--, (n.mode = uo));
            break;
          case xa:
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
                    n.flags ? Tt(n.check, r, u, s - u) : Aa(n.check, r, u, s - u)),
                (u = c),
                n.wrap & 4 && (n.flags ? l : Vf(l)) !== n.check)
              ) {
                ((e.msg = 'incorrect data check'), (n.mode = Ee));
                break;
              }
              ((l = 0), (f = 0));
            }
            n.mode = jf;
          case jf:
            if (n.wrap && n.flags) {
              for (; f < 32;) {
                if (a === 0) break e;
                (a--, (l += i[o++] << f), (f += 8));
              }
              if (n.wrap & 4 && l !== (n.total & 4294967295)) {
                ((e.msg = 'incorrect length check'), (n.mode = Ee));
                break;
              }
              ((l = 0), (f = 0));
            }
            n.mode = Nf;
          case Nf:
            F = om;
            break e;
          case Ee:
            F = Zf;
            break e;
          case Ia:
            return Fa;
          case Xf:
          default:
            return gt;
        }
      return (
        (e.next_out = s),
        (e.avail_out = c),
        (e.next_in = o),
        (e.avail_in = a),
        (n.hold = l),
        (n.bits = f),
        (n.wsize || (u !== e.avail_out && n.mode < Ee && (n.mode < xa || t !== yf))) &&
        Jf(e, e.output, e.next_out, u - e.avail_out)
          ? ((n.mode = Ia), Fa)
          : ((d -= e.avail_in),
            (u -= e.avail_out),
            (e.total_in += d),
            (e.total_out += u),
            (n.total += u),
            n.wrap & 4 &&
              u &&
              (e.adler = n.check =
                n.flags ? Tt(n.check, r, u, e.next_out - u) : Aa(n.check, r, u, e.next_out - u)),
            (e.data_type =
              n.bits +
              (n.last ? 64 : 0) +
              (n.mode === en ? 128 : 0) +
              (n.mode === fo || n.mode === va ? 256 : 0)),
            ((d === 0 && u === 0) || t === yf) && F === Tn && (F = am),
            F)
      );
    },
    gm = e => {
      if (zn(e)) return gt;
      let t = e.state;
      return (t.window && (t.window = null), (e.state = null), Tn);
    },
    mm = (e, t) => {
      if (zn(e)) return gt;
      let n = e.state;
      return (n.wrap & 2) === 0 ? gt : ((n.head = t), (t.done = !1), Tn);
    },
    bm = (e, t) => {
      let n = t.length,
        i,
        r,
        o;
      return zn(e) || ((i = e.state), i.wrap !== 0 && i.mode !== ho)
        ? gt
        : i.mode === ho && ((r = 1), (r = Aa(r, t, n, 0)), r !== i.check)
          ? Zf
          : ((o = Jf(e, t, n, n)), o ? ((i.mode = Ia), Fa) : ((i.havedict = 1), Tn));
    };
  It.exports.inflateReset = Kf;
  It.exports.inflateReset2 = Yf;
  It.exports.inflateResetKeep = Wf;
  It.exports.inflateInit = hm;
  It.exports.inflateInit2 = qf;
  It.exports.inflate = _m;
  It.exports.inflateEnd = gm;
  It.exports.inflateGetHeader = mm;
  It.exports.inflateSetDictionary = bm;
  It.exports.inflateInfo = 'pako inflate (from Nodeca project)';
});
var tu = ge((Bx, eu) => {
  'use strict';
  function ym() {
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
  eu.exports = ym;
});
var ou = ge((jx, pi) => {
  'use strict';
  var tn = Qf(),
    iu = _a(),
    Da = ga(),
    Oa = ro(),
    wm = ma(),
    vm = tu(),
    ru = Object.prototype.toString,
    {
      Z_NO_FLUSH: xm,
      Z_FINISH: Sm,
      Z_OK: rr,
      Z_STREAM_END: Ea,
      Z_NEED_DICT: Ma,
      Z_STREAM_ERROR: km,
      Z_DATA_ERROR: nu,
      Z_MEM_ERROR: Am,
    } = dn();
  function or(e) {
    this.options = iu.assign({ chunkSize: 1024 * 64, windowBits: 15, to: '' }, e || {});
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
      (this.strm = new wm()),
      (this.strm.avail_out = 0));
    let n = tn.inflateInit2(this.strm, t.windowBits);
    if (n !== rr) throw new Error(Oa[n]);
    if (
      ((this.header = new vm()),
      tn.inflateGetHeader(this.strm, this.header),
      t.dictionary &&
        (typeof t.dictionary == 'string'
          ? (t.dictionary = Da.string2buf(t.dictionary))
          : ru.call(t.dictionary) === '[object ArrayBuffer]' &&
            (t.dictionary = new Uint8Array(t.dictionary)),
        t.raw && ((n = tn.inflateSetDictionary(this.strm, t.dictionary)), n !== rr)))
    )
      throw new Error(Oa[n]);
  }
  or.prototype.push = function (e, t) {
    let n = this.strm,
      i = this.options.chunkSize,
      r = this.options.dictionary,
      o,
      s,
      a;
    if (this.ended) return !1;
    for (
      t === ~~t ? (s = t) : (s = t === !0 ? Sm : xm),
        ru.call(e) === '[object ArrayBuffer]' ? (n.input = new Uint8Array(e)) : (n.input = e),
        n.next_in = 0,
        n.avail_in = n.input.length;
      ;
    ) {
      for (
        n.avail_out === 0 && ((n.output = new Uint8Array(i)), (n.next_out = 0), (n.avail_out = i)),
          o = tn.inflate(n, s),
          o === Ma &&
            r &&
            ((o = tn.inflateSetDictionary(n, r)),
            o === rr ? (o = tn.inflate(n, s)) : o === nu && (o = Ma));
        n.avail_in > 0 && o === Ea && n.state.wrap > 0 && e[n.next_in] !== 0;
      )
        (tn.inflateReset(n), (o = tn.inflate(n, s)));
      switch (o) {
        case km:
        case nu:
        case Ma:
        case Am:
          return (this.onEnd(o), (this.ended = !0), !1);
      }
      if (((a = n.avail_out), n.next_out && (n.avail_out === 0 || o === Ea)))
        if (this.options.to === 'string') {
          let c = Da.utf8border(n.output, n.next_out),
            l = n.next_out - c,
            f = Da.buf2string(n.output, c);
          ((n.next_out = l),
            (n.avail_out = i - l),
            l && n.output.set(n.output.subarray(c, c + l), 0),
            this.onData(f));
        } else
          this.onData(n.output.length === n.next_out ? n.output : n.output.subarray(0, n.next_out));
      if (!(o === rr && a === 0)) {
        if (o === Ea) return ((o = tn.inflateEnd(this.strm)), this.onEnd(o), (this.ended = !0), !0);
        if (n.avail_in === 0) break;
      }
    }
    return !0;
  };
  or.prototype.onData = function (e) {
    this.chunks.push(e);
  };
  or.prototype.onEnd = function (e) {
    (e === rr &&
      (this.options.to === 'string'
        ? (this.result = this.chunks.join(''))
        : (this.result = iu.flattenChunks(this.chunks))),
      (this.chunks = []),
      (this.err = e),
      (this.msg = this.strm.msg));
  };
  function Ca(e, t) {
    let n = new or(t);
    if ((n.push(e), n.err)) throw n.msg || Oa[n.err];
    return n.result;
  }
  function Fm(e, t) {
    return ((t = t || {}), (t.raw = !0), Ca(e, t));
  }
  pi.exports.Inflate = or;
  pi.exports.inflate = Ca;
  pi.exports.inflateRaw = Fm;
  pi.exports.ungzip = Ca;
  pi.exports.constants = dn();
});
var La = ge((Nx, zt) => {
  'use strict';
  var { Deflate: Im, deflate: Em, deflateRaw: Mm, gzip: Dm } = pf(),
    { Inflate: Om, inflate: Cm, inflateRaw: Lm, ungzip: Pm } = ou(),
    Um = dn();
  zt.exports.Deflate = Im;
  zt.exports.deflate = Em;
  zt.exports.deflateRaw = Mm;
  zt.exports.gzip = Dm;
  zt.exports.Inflate = Om;
  zt.exports.inflate = Cm;
  zt.exports.inflateRaw = Lm;
  zt.exports.ungzip = Pm;
  zt.exports.constants = Um;
});
var au = ge(Ua => {
  'use strict';
  Object.defineProperty(Ua, '__esModule', { value: !0 });
  Ua.decodeJpeg = Vm;
  var sr = new Int32Array([
      0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27,
      20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58,
      59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
    ]),
    _o = 4017,
    go = 799,
    mo = 3406,
    bo = 2276,
    yo = 1567,
    wo = 3784,
    _i = 5793,
    vo = 2896,
    Rm = 100,
    su = 64 * 1024 * 1024,
    Pa = 0;
  function gi(e) {
    let t = Pa + e;
    if (t > su) {
      let n = Math.ceil((t - su) / 1024 / 1024);
      throw new Error(`Max memory limit exceeded by at least ${n}MB`);
    }
    Pa = t;
  }
  function Tm(e, t) {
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
  function zm(e, t, n, i, r, o, s, a, c) {
    let l = n.mcusPerLine,
      f = n.progressive,
      d = t,
      u = 0,
      h = 0;
    function p() {
      if (h > 0) return (h--, (u >> h) & 1);
      if (((u = e[t++]), u == 255)) {
        let z = e[t++];
        if (z) throw new Error(`unexpected marker: ${((u << 8) | z).toString(16)}`);
      }
      return ((h = 7), u >>> 7);
    }
    function v(z) {
      let U = z;
      for (;;) {
        if (((U = U[p()]), typeof U == 'number')) return U;
        if (U === void 0) throw new Error('invalid huffman sequence');
      }
    }
    function m(z) {
      let U = 0;
      for (; z > 0;) ((U = (U << 1) | p()), z--);
      return U;
    }
    function g(z) {
      let U = m(z);
      return U >= 1 << (z - 1) ? U : U + (-1 << z) + 1;
    }
    function w(z, U) {
      let B = v(z.huffmanTableDC),
        V = B === 0 ? 0 : g(B);
      U[0] = z.pred += V;
      let K = 1;
      for (; K < 64;) {
        let ie = v(z.huffmanTableAC),
          W = ie & 15,
          le = ie >> 4;
        if (W === 0) {
          if (le < 15) break;
          K += 16;
          continue;
        }
        K += le;
        let Fe = sr[K];
        ((U[Fe] = g(W)), K++);
      }
    }
    function y(z, U) {
      let B = v(z.huffmanTableDC),
        V = B === 0 ? 0 : g(B) << c;
      U[0] = z.pred += V;
    }
    function b(z, U) {
      U[0] |= p() << c;
    }
    let I = 0;
    function O(z, U) {
      if (I > 0) {
        I--;
        return;
      }
      let B = o,
        V = s;
      for (; B <= V;) {
        let K = v(z.huffmanTableAC),
          ie = K & 15,
          W = K >> 4;
        if (ie === 0) {
          if (W < 15) {
            I = m(W) + (1 << W) - 1;
            break;
          }
          B += 16;
          continue;
        }
        B += W;
        let le = sr[B];
        ((U[le] = g(ie) * (1 << c)), B++);
      }
    }
    let S = 0,
      F = 0;
    function M(z, U) {
      let B = o,
        V = s,
        K = 0;
      for (; B <= V;) {
        let ie = sr[B],
          W = U[ie] < 0 ? -1 : 1;
        switch (S) {
          case 0:
            let le = v(z.huffmanTableAC),
              Fe = le & 15;
            if (((K = le >> 4), Fe === 0))
              K < 15 ? ((I = m(K) + (1 << K)), (S = 4)) : ((K = 16), (S = 1));
            else {
              if (Fe !== 1) throw new Error('invalid ACn encoding');
              ((F = g(Fe)), (S = K ? 2 : 3));
            }
            continue;
          case 1:
          case 2:
            U[ie] ? (U[ie] += (p() << c) * W) : (K--, K === 0 && (S = S == 2 ? 3 : 0));
            break;
          case 3:
            U[ie] ? (U[ie] += (p() << c) * W) : ((U[ie] = F << c), (S = 0));
            break;
          case 4:
            U[ie] && (U[ie] += (p() << c) * W);
            break;
        }
        B++;
      }
      S === 4 && (I--, I === 0 && (S = 0));
    }
    function E(z, U, B, V, K) {
      let ie = (B / l) | 0,
        W = B % l,
        le = ie * z.v + V,
        Fe = W * z.h + K;
      z.blocks[le] !== void 0 && U(z, z.blocks[le][Fe]);
    }
    function C(z, U, B) {
      let V = (B / z.blocksPerLine) | 0,
        K = B % z.blocksPerLine;
      z.blocks[V] !== void 0 && U(z, z.blocks[V][K]);
    }
    let N = i.length,
      j,
      Z;
    f ? (o === 0 ? (Z = a === 0 ? y : b) : (Z = a === 0 ? O : M)) : (Z = w);
    let T = 0,
      H;
    (N == 1 ? (H = i[0].blocksPerLine * i[0].blocksPerColumn) : (H = l * n.mcusPerColumn),
      r || (r = H));
    let X, fe, J;
    for (; T < H;) {
      for (let z = 0; z < N; z++) i[z].pred = 0;
      if (((I = 0), N == 1)) {
        j = i[0];
        for (let z = 0; z < r; z++) (C(j, Z, T), T++);
      } else
        for (let z = 0; z < r; z++) {
          for (let U = 0; U < N; U++) {
            ((j = i[U]), (X = j.h), (fe = j.v));
            for (let B = 0; B < fe; B++) for (let V = 0; V < X; V++) E(j, Z, T, B, V);
          }
          if ((T++, T === H)) break;
        }
      if (T === H)
        do {
          if (e[t] === 255 && e[t + 1] !== 0) break;
          t += 1;
        } while (t < e.length - 2);
      if (((h = 0), (J = (e[t] << 8) | e[t + 1]), J < 65280))
        throw new Error('marker was not found');
      if (J >= 65488 && J <= 65495) t += 2;
      else break;
    }
    return t - d;
  }
  function Bm(e) {
    let t = [],
      n = e.blocksPerLine,
      i = e.blocksPerColumn,
      r = n << 3,
      o = new Int32Array(64),
      s = new Uint8Array(64);
    function a(c, l, f) {
      let d = e.quantizationTable,
        u = f;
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
          let F = (_i * u[0 + p] + 512) >> 10;
          ((u[0 + p] = F),
            (u[1 + p] = F),
            (u[2 + p] = F),
            (u[3 + p] = F),
            (u[4 + p] = F),
            (u[5 + p] = F),
            (u[6 + p] = F),
            (u[7 + p] = F));
          continue;
        }
        let v = (_i * u[0 + p] + 128) >> 8,
          m = (_i * u[4 + p] + 128) >> 8,
          g = u[2 + p],
          w = u[6 + p],
          y = (vo * (u[1 + p] - u[7 + p]) + 128) >> 8,
          b = (vo * (u[1 + p] + u[7 + p]) + 128) >> 8,
          I = u[3 + p] << 4,
          O = u[5 + p] << 4,
          S = (v - m + 1) >> 1;
        ((v = (v + m + 1) >> 1),
          (m = S),
          (S = (g * wo + w * yo + 128) >> 8),
          (g = (g * yo - w * wo + 128) >> 8),
          (w = S),
          (S = (y - O + 1) >> 1),
          (y = (y + O + 1) >> 1),
          (O = S),
          (S = (b + I + 1) >> 1),
          (I = (b - I + 1) >> 1),
          (b = S),
          (S = (v - w + 1) >> 1),
          (v = (v + w + 1) >> 1),
          (w = S),
          (S = (m - g + 1) >> 1),
          (m = (m + g + 1) >> 1),
          (g = S),
          (S = (y * bo + b * mo + 2048) >> 12),
          (y = (y * mo - b * bo + 2048) >> 12),
          (b = S),
          (S = (I * go + O * _o + 2048) >> 12),
          (I = (I * _o - O * go + 2048) >> 12),
          (O = S),
          (u[0 + p] = v + b),
          (u[7 + p] = v - b),
          (u[1 + p] = m + O),
          (u[6 + p] = m - O),
          (u[2 + p] = g + I),
          (u[5 + p] = g - I),
          (u[3 + p] = w + y),
          (u[4 + p] = w - y));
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
          let F = (_i * f[h + 0] + 8192) >> 14;
          ((u[0 + p] = F),
            (u[8 + p] = F),
            (u[16 + p] = F),
            (u[24 + p] = F),
            (u[32 + p] = F),
            (u[40 + p] = F),
            (u[48 + p] = F),
            (u[56 + p] = F));
          continue;
        }
        let v = (_i * u[0 + p] + 2048) >> 12,
          m = (_i * u[32 + p] + 2048) >> 12,
          g = u[16 + p],
          w = u[48 + p],
          y = (vo * (u[8 + p] - u[56 + p]) + 2048) >> 12,
          b = (vo * (u[8 + p] + u[56 + p]) + 2048) >> 12,
          I = u[24 + p],
          O = u[40 + p],
          S = (v - m + 1) >> 1;
        ((v = (v + m + 1) >> 1),
          (m = S),
          (S = (g * wo + w * yo + 2048) >> 12),
          (g = (g * yo - w * wo + 2048) >> 12),
          (w = S),
          (S = (y - O + 1) >> 1),
          (y = (y + O + 1) >> 1),
          (O = S),
          (S = (b + I + 1) >> 1),
          (I = (b - I + 1) >> 1),
          (b = S),
          (S = (v - w + 1) >> 1),
          (v = (v + w + 1) >> 1),
          (w = S),
          (S = (m - g + 1) >> 1),
          (m = (m + g + 1) >> 1),
          (g = S),
          (S = (y * bo + b * mo + 2048) >> 12),
          (y = (y * mo - b * bo + 2048) >> 12),
          (b = S),
          (S = (I * go + O * _o + 2048) >> 12),
          (I = (I * _o - O * go + 2048) >> 12),
          (O = S),
          (u[0 + p] = v + b),
          (u[56 + p] = v - b),
          (u[8 + p] = m + O),
          (u[48 + p] = m - O),
          (u[16 + p] = g + I),
          (u[40 + p] = g - I),
          (u[24 + p] = w + y),
          (u[32 + p] = w - y));
      }
      for (let h = 0; h < 64; ++h) {
        let p = 128 + ((u[h] + 8) >> 4);
        l[h] = p < 0 ? 0 : p > 255 ? 255 : p;
      }
    }
    gi(r * i * 8);
    for (let c = 0; c < i; c++) {
      let l = c << 3;
      for (let f = 0; f < 8; f++) t.push(new Uint8Array(r));
      for (let f = 0; f < n; f++) {
        a(e.blocks[c][f], s, o);
        let d = 0,
          u = f << 3;
        for (let h = 0; h < 8; h++) {
          let p = t[l + h];
          for (let v = 0; v < 8; v++) p[u + v] = s[d++];
        }
      }
    }
    return t;
  }
  function nn(e) {
    return e < 0 ? 0 : e > 255 ? 255 : e;
  }
  function jm(e) {
    let t = {
        width: 0,
        height: 0,
        adobe: void 0,
        components: [],
        exifBuffer: void 0,
        jfif: void 0,
      },
      n = Rm * 1e3 * 1e3,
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
    function s(g) {
      let w = 0,
        y = 0;
      for (let O in g.components)
        if (g.components.hasOwnProperty(O)) {
          let S = g.components[O];
          (w < S.h && (w = S.h), y < S.v && (y = S.v));
        }
      let b = Math.ceil(g.samplesPerLine / 8 / w),
        I = Math.ceil(g.scanLines / 8 / y);
      for (let O in g.components)
        if (g.components.hasOwnProperty(O)) {
          let S = g.components[O],
            F = Math.ceil((Math.ceil(g.samplesPerLine / 8) * S.h) / w),
            M = Math.ceil((Math.ceil(g.scanLines / 8) * S.v) / y),
            E = b * S.h,
            C = I * S.v,
            N = C * E,
            j = [];
          gi(N * 256);
          for (let Z = 0; Z < C; Z++) {
            let T = [];
            for (let H = 0; H < E; H++) T.push(new Int32Array(64));
            j.push(T);
          }
          ((S.blocksPerLine = F), (S.blocksPerColumn = M), (S.blocks = j));
        }
      ((g.maxH = w), (g.maxV = y), (g.mcusPerLine = b), (g.mcusPerColumn = I));
    }
    let a = null,
      c = null,
      l,
      f = 0,
      d = [],
      u = [],
      h = [],
      p = [],
      v = r(),
      m = -1;
    if (v != 65496) throw new Error('SOI not found');
    for (v = r(); v != 65497;) {
      switch (v) {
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
          (v === 65504 &&
            g[0] === 74 &&
            g[1] === 70 &&
            g[2] === 73 &&
            g[3] === 70 &&
            g[4] === 0 &&
            (a = {
              version: { major: g[5], minor: g[6] },
              densityUnits: g[7],
              xDensity: (g[8] << 8) | g[9],
              yDensity: (g[10] << 8) | g[11],
              thumbWidth: g[12],
              thumbHeight: g[13],
              thumbData: g.subarray(14, 14 + 3 * g[12] * g[13]),
            }),
            v === 65505 &&
              g[0] === 69 &&
              g[1] === 120 &&
              g[2] === 105 &&
              g[3] === 102 &&
              g[4] === 0 &&
              (t.exifBuffer = g.subarray(5, g.length)),
            v === 65518 &&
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
            gi(256);
            let b = new Int32Array(64);
            if (y >> 4 === 0)
              for (let I = 0; I < 64; I++) {
                let O = sr[I];
                b[O] = e[i++];
              }
            else if (y >> 4 === 1)
              for (let I = 0; I < 64; I++) {
                let O = sr[I];
                b[O] = r();
              }
            else throw new Error('DQT: invalid table spec');
            d[y & 15] = b;
          }
          break;
        }
        case 65472:
        case 65473:
        case 65474: {
          (r(),
            (l = {
              extended: v === 65473,
              progressive: v === 65474,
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
          if (g > n) {
            let y = Math.ceil((g - n) / 1e6);
            throw new Error(`maxResolutionInMP limit exceeded by ${y}MP`);
          }
          let w = e[i++];
          for (let y = 0; y < w; y++) {
            let b = e[i],
              I = e[i + 1] >> 4,
              O = e[i + 1] & 15,
              S = e[i + 2];
            (l.componentsOrder.push(b),
              (l.components[b] = {
                h: I,
                v: O,
                quantizationIdx: S,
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
          let g = r();
          for (let w = 2; w < g;) {
            let y = e[i++],
              b = new Uint8Array(16),
              I = 0;
            for (let M = 0; M < 16; M++, i++) I += b[M] = e[i];
            gi(16 + I);
            let O = new Uint8Array(I);
            for (let M = 0; M < I; M++, i++) O[M] = e[i];
            w += 17 + I;
            let S = y & 15,
              F = y >> 4 === 0 ? p : h;
            F[S] = Tm(b, O);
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
          for (let S = 0; S < g; S++) {
            let F = l.components[e[i++]],
              M = e[i++];
            ((F.huffmanTableDC = p[M >> 4]), (F.huffmanTableAC = h[M & 15]), w.push(F));
          }
          let y = e[i++],
            b = e[i++],
            I = e[i++],
            O = zm(e, i, l, w, f, y, b, I >> 4, I & 15);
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
          } else if (v === 224 || v == 225) {
            if (m !== -1)
              throw new Error(
                `first unknown JPEG marker at offset ${m.toString(16)}, second unknown JPEG marker ${v.toString(16)} at offset ${(i - 1).toString(16)}`
              );
            m = i - 1;
            let g = r();
            if (e[i + g - 2] === 255) {
              i += g - 2;
              break;
            }
          }
          throw new Error('unknown JPEG marker ' + v.toString(16));
        }
      }
      v = r();
    }
    if (u.length != 1) throw new Error('only single frame JPEGs supported');
    for (let g = 0; g < u.length; g++) {
      let w = u[g].components;
      for (let y in w)
        ((w[y].quantizationTable = d[w[y].quantizationIdx]), delete w[y].quantizationIdx);
    }
    ((t.width = l.samplesPerLine),
      (t.height = l.scanLines),
      (t.jfif = a),
      (t.adobe = c),
      (t.components = []));
    for (let g = 0; g < l.componentsOrder.length; g++) {
      let w = l.components[l.componentsOrder[g]];
      t.components.push({ lines: Bm(w), scaleX: w.h / l.maxH, scaleY: w.v / l.maxV });
    }
    return t;
  }
  function Nm(e) {
    let t = 0,
      n = !1,
      i = e.width,
      r = e.height,
      o = i * r * e.components.length;
    gi(o);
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
        ((n = !0), e.adobe && e.adobe.transformCode && (n = !0));
        let a = e.components[0],
          c = e.components[1],
          l = e.components[2];
        for (let f = 0; f < r; f++) {
          let d = a.lines[0 | (f * a.scaleY)],
            u = c.lines[0 | (f * c.scaleY)],
            h = l.lines[0 | (f * l.scaleY)];
          for (let p = 0; p < i; p++) {
            let v, m, g, w, y, b;
            (n
              ? ((v = d[0 | (p * a.scaleX)]),
                (m = u[0 | (p * c.scaleX)]),
                (g = h[0 | (p * l.scaleX)]),
                (w = nn(v + 1.402 * (g - 128))),
                (y = nn(v - 0.3441363 * (m - 128) - 0.71413636 * (g - 128))),
                (b = nn(v + 1.772 * (m - 128))))
              : ((w = d[0 | (p * a.scaleX)]),
                (y = u[0 | (p * c.scaleX)]),
                (b = h[0 | (p * l.scaleX)])),
              (s[t++] = w),
              (s[t++] = y),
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
            v = f.lines[0 | (d * f.scaleY)];
          for (let m = 0; m < i; m++) {
            let g, w, y, b, I, O, S;
            (n
              ? ((g = u[0 | (m * a.scaleX)]),
                (w = h[0 | (m * c.scaleX)]),
                (y = p[0 | (m * l.scaleX)]),
                (b = v[0 | (m * f.scaleX)]),
                (I = 255 - nn(g + 1.402 * (y - 128))),
                (O = 255 - nn(g - 0.3441363 * (w - 128) - 0.71413636 * (y - 128))),
                (S = 255 - nn(g + 1.772 * (w - 128))))
              : ((I = u[0 | (m * a.scaleX)]),
                (O = h[0 | (m * c.scaleX)]),
                (S = p[0 | (m * l.scaleX)]),
                (b = v[0 | (m * f.scaleX)])),
              (s[t++] = 255 - I),
              (s[t++] = 255 - O),
              (s[t++] = 255 - S),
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
  function Vm(e, t) {
    if (((Pa = 0), e.length === 0)) throw new Error('Empty jpeg buffer');
    let n = jm(e);
    gi(n.width * n.height * 4);
    let i = Nm(n),
      r = t(n.width, n.height),
      o = r.width,
      s = r.height,
      a = r.data,
      c = 0,
      l = 0;
    switch (n.components.length) {
      case 1:
        for (let f = 0; f < s; f++)
          for (let d = 0; d < o; d++) {
            let u = i[c++];
            ((a[l++] = u), (a[l++] = u), (a[l++] = u), (a[l++] = 255));
          }
        break;
      case 2:
        for (let f = 0; f < s; f++)
          for (let d = 0; d < o; d++) {
            let u = i[c++],
              h = i[c++];
            ((a[l++] = u), (a[l++] = u), (a[l++] = u), (a[l++] = h));
          }
        break;
      case 3:
        for (let f = 0; f < s; f++)
          for (let d = 0; d < o; d++) {
            let u = i[c++],
              h = i[c++],
              p = i[c++];
            ((a[l++] = u), (a[l++] = h), (a[l++] = p), (a[l++] = 255));
          }
        break;
      case 4:
        for (let f = 0; f < s; f++)
          for (let d = 0; d < o; d++) {
            let u = i[c++],
              h = i[c++],
              p = i[c++],
              v = i[c++],
              m = 255 - nn(u * (1 - v / 255) + v),
              g = 255 - nn(h * (1 - v / 255) + v),
              w = 255 - nn(p * (1 - v / 255) + v);
            ((a[l++] = m), (a[l++] = g), (a[l++] = w), (a[l++] = 255));
          }
        break;
      default:
        throw new Error('Unsupported color mode');
    }
    return r;
  }
});
var yn = ge(ee => {
  'use strict';
  Object.defineProperty(ee, '__esModule', { value: !0 });
  ee.createImageData =
    ee.createCanvas =
    ee.MaskParams =
    ee.LayerMaskFlags =
    ee.ColorSpace =
    ee.largeAdditionalInfoKeys =
    ee.layerColors =
    ee.toBlendMode =
    ee.fromBlendMode =
    ee.RAW_IMAGE_DATA =
    ee.MOCK_HANDLERS =
      void 0;
  ee.revMap = uu;
  ee.createEnum = Hm;
  ee.offsetForChannel = Zm;
  ee.clamp = Xm;
  ee.hasAlpha = Wm;
  ee.resetImageData = Km;
  ee.imageDataToCanvas = Ym;
  ee.decodeBitmap = qm;
  ee.writeDataRaw = Jm;
  ee.writeDataRLE = Qm;
  ee.writeDataZipWithoutPrediction = eb;
  ee.createCanvasFromData = tb;
  ee.initializeCanvas = rb;
  var Gm = La(),
    $m = au();
  ee.MOCK_HANDLERS = !1;
  ee.RAW_IMAGE_DATA = !1;
  ee.fromBlendMode = {};
  ee.toBlendMode = {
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
  Object.keys(ee.toBlendMode).forEach(e => (ee.fromBlendMode[ee.toBlendMode[e]] = e));
  ee.layerColors = ['none', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray'];
  ee.largeAdditionalInfoKeys = [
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
  function uu(e) {
    let t = {};
    return (Object.keys(e).forEach(n => (t[e[n]] = n)), t);
  }
  function Hm(e, t, n) {
    let i = uu(n);
    return {
      decode: s => {
        let a = s.split('.')[1];
        if (a && !i[a]) {
          if (Object.prototype.hasOwnProperty.call(n, a)) return a;
          let c = a.replace(/([A-Z])/g, ' $1').toLowerCase();
          if (Object.prototype.hasOwnProperty.call(n, c)) return c;
          throw new Error(`Unrecognized value for enum: '${s}'`);
        }
        return i[a] || t;
      },
      encode: s => {
        if (s && !n[s]) throw new Error(`Invalid value for enum: '${s}'`);
        return `${e}.${s ? n[s] : n[t]}`;
      },
    };
  }
  var lu;
  (function (e) {
    ((e[(e.RGB = 0)] = 'RGB'),
      (e[(e.HSB = 1)] = 'HSB'),
      (e[(e.CMYK = 2)] = 'CMYK'),
      (e[(e.Lab = 7)] = 'Lab'),
      (e[(e.Grayscale = 8)] = 'Grayscale'));
  })(lu || (ee.ColorSpace = lu = {}));
  var cu;
  (function (e) {
    ((e[(e.PositionRelativeToLayer = 1)] = 'PositionRelativeToLayer'),
      (e[(e.LayerMaskDisabled = 2)] = 'LayerMaskDisabled'),
      (e[(e.InvertLayerMaskWhenBlending = 4)] = 'InvertLayerMaskWhenBlending'),
      (e[(e.LayerMaskFromRenderingOtherData = 8)] = 'LayerMaskFromRenderingOtherData'),
      (e[(e.MaskHasParametersAppliedToIt = 16)] = 'MaskHasParametersAppliedToIt'));
  })(cu || (ee.LayerMaskFlags = cu = {}));
  var fu;
  (function (e) {
    ((e[(e.UserMaskDensity = 1)] = 'UserMaskDensity'),
      (e[(e.UserMaskFeather = 2)] = 'UserMaskFeather'),
      (e[(e.VectorMaskDensity = 4)] = 'VectorMaskDensity'),
      (e[(e.VectorMaskFeather = 8)] = 'VectorMaskFeather'));
  })(fu || (ee.MaskParams = fu = {}));
  function Zm(e, t) {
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
  function Xm(e, t, n) {
    return e < t ? t : e > n ? n : e;
  }
  function Wm(e) {
    let t = e.width * e.height * 4;
    for (let n = 3; n < t; n += 4) if (e.data[n] !== 255) return !0;
    return !1;
  }
  function Km({ data: e }) {
    let t = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255;
    for (let n = 0, i = e.length | 0; n < i; n = (n + 4) | 0)
      ((e[n + 0] = 0), (e[n + 1] = 0), (e[n + 2] = 0), (e[n + 3] = t));
  }
  function Ym(e) {
    let t = (0, ee.createCanvas)(e.width, e.height),
      n;
    if (e.data instanceof Uint8ClampedArray) n = e;
    else {
      n = (0, ee.createImageData)(e.width, e.height);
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
  function qm(e, t, n, i) {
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
  function Jm(e, t, n, i) {
    if (!n || !i) return;
    let r = new Uint8Array(n * i);
    for (let o = 0; o < r.length; o++) r[o] = e.data[o * 4 + t];
    return r;
  }
  function Qm(e, { data: t, width: n, height: i }, r, o) {
    if (!n || !i) return;
    let s = (4 * n) | 0,
      a = 0,
      c = (r.length * (o ? 4 : 2) * i) | 0;
    for (let l of r)
      for (let f = 0, d = l | 0; f < i; f++) {
        let u = (f * s) | 0,
          h = (u + s) | 0,
          p = (h + l - 4) | 0,
          v = (p - 4) | 0,
          m = c;
        for (d = (u + l) | 0; d < h; d = (d + 4) | 0)
          if (d < v) {
            let w = t[d];
            d = (d + 4) | 0;
            let y = t[d];
            d = (d + 4) | 0;
            let b = t[d];
            if (w === y && w === b) {
              let I = 3;
              for (; I < 128 && d < p && t[(d + 4) | 0] === w;)
                ((I = (I + 1) | 0), (d = (d + 4) | 0));
              ((e[c++] = 1 - I), (e[c++] = w));
            } else {
              let I = c,
                O = !0,
                S = 1;
              for (e[c++] = 0, e[c++] = w; d < p && S < 128;)
                if (((d = (d + 4) | 0), (w = y), (y = b), (b = t[d]), w === y && w === b)) {
                  ((d = (d - 12) | 0), (O = !1));
                  break;
                } else (S++, (e[c++] = w));
              (O &&
                (S < 127
                  ? ((e[c++] = y), (e[c++] = b), (S += 2))
                  : S < 128
                    ? ((e[c++] = y), S++, (d = (d - 4) | 0))
                    : (d = (d - 8) | 0)),
                (e[I] = S - 1));
            }
          } else
            d === p
              ? ((e[c++] = 0), (e[c++] = t[d]))
              : ((e[c++] = 1), (e[c++] = t[d]), (d = (d + 4) | 0), (e[c++] = t[d]));
        let g = c - m;
        (o && ((e[a++] = (g >> 24) & 255), (e[a++] = (g >> 16) & 255)),
          (e[a++] = (g >> 8) & 255),
          (e[a++] = g & 255));
      }
    return e.slice(0, c);
  }
  function eb({ data: e, width: t, height: n }, i) {
    let r = t * n,
      o = new Uint8Array(r),
      s = [],
      a = 0;
    for (let c of i) {
      for (let f = 0, d = c; f < r; f++, d += 4) o[f] = e[d];
      let l = (0, Gm.deflate)(o);
      (s.push(l), (a += l.byteLength));
    }
    if (s.length > 0) {
      let c = new Uint8Array(a),
        l = 0;
      for (let f of s) (c.set(f, l), (l += f.byteLength));
      return c;
    } else return s[0];
  }
  function tb(e) {
    let t = (0, ee.createCanvas)(100, 100);
    try {
      let n = t.getContext('2d'),
        i = (0, $m.decodeJpeg)(e, (r, o) => n.createImageData(r, o));
      ((t.width = i.width), (t.height = i.height), n.putImageData(i, 0, 0));
    } catch (n) {
      console.error('JPEG decompression error', n.message);
    }
    return t;
  }
  var nb = () => {
    throw new Error(
      'Canvas not initialized, use initializeCanvas method to set up createCanvas method'
    );
  };
  ee.createCanvas = nb;
  var Ra,
    ib = (e, t) => (
      Ra || (Ra = (0, ee.createCanvas)(1, 1)),
      Ra.getContext('2d').createImageData(e, t)
    );
  ee.createImageData = ib;
  typeof document < 'u' &&
    (ee.createCanvas = (e, t) => {
      let n = document.createElement('canvas');
      return ((n.width = e), (n.height = t), n);
    });
  function rb(e, t) {
    ((ee.createCanvas = e), (ee.createImageData = t || ee.createImageData));
  }
});
var So = ge(xo => {
  'use strict';
  xo.byteLength = sb;
  xo.toByteArray = lb;
  xo.fromByteArray = ub;
  var Bt = [],
    mt = [],
    ob = typeof Uint8Array < 'u' ? Uint8Array : Array,
    Ta = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (Bn = 0, du = Ta.length; Bn < du; ++Bn) ((Bt[Bn] = Ta[Bn]), (mt[Ta.charCodeAt(Bn)] = Bn));
  var Bn, du;
  mt[45] = 62;
  mt[95] = 63;
  function hu(e) {
    var t = e.length;
    if (t % 4 > 0) throw new Error('Invalid string. Length must be a multiple of 4');
    var n = e.indexOf('=');
    n === -1 && (n = t);
    var i = n === t ? 0 : 4 - (n % 4);
    return [n, i];
  }
  function sb(e) {
    var t = hu(e),
      n = t[0],
      i = t[1];
    return ((n + i) * 3) / 4 - i;
  }
  function ab(e, t, n) {
    return ((t + n) * 3) / 4 - n;
  }
  function lb(e) {
    var t,
      n = hu(e),
      i = n[0],
      r = n[1],
      o = new ob(ab(e, i, r)),
      s = 0,
      a = r > 0 ? i - 4 : i,
      c;
    for (c = 0; c < a; c += 4)
      ((t =
        (mt[e.charCodeAt(c)] << 18) |
        (mt[e.charCodeAt(c + 1)] << 12) |
        (mt[e.charCodeAt(c + 2)] << 6) |
        mt[e.charCodeAt(c + 3)]),
        (o[s++] = (t >> 16) & 255),
        (o[s++] = (t >> 8) & 255),
        (o[s++] = t & 255));
    return (
      r === 2 &&
        ((t = (mt[e.charCodeAt(c)] << 2) | (mt[e.charCodeAt(c + 1)] >> 4)), (o[s++] = t & 255)),
      r === 1 &&
        ((t =
          (mt[e.charCodeAt(c)] << 10) |
          (mt[e.charCodeAt(c + 1)] << 4) |
          (mt[e.charCodeAt(c + 2)] >> 2)),
        (o[s++] = (t >> 8) & 255),
        (o[s++] = t & 255)),
      o
    );
  }
  function cb(e) {
    return Bt[(e >> 18) & 63] + Bt[(e >> 12) & 63] + Bt[(e >> 6) & 63] + Bt[e & 63];
  }
  function fb(e, t, n) {
    for (var i, r = [], o = t; o < n; o += 3)
      ((i = ((e[o] << 16) & 16711680) + ((e[o + 1] << 8) & 65280) + (e[o + 2] & 255)),
        r.push(cb(i)));
    return r.join('');
  }
  function ub(e) {
    for (var t, n = e.length, i = n % 3, r = [], o = 16383, s = 0, a = n - i; s < a; s += o)
      r.push(fb(e, s, s + o > a ? a : s + o));
    return (
      i === 1
        ? ((t = e[n - 1]), r.push(Bt[t >> 2] + Bt[(t << 4) & 63] + '=='))
        : i === 2 &&
          ((t = (e[n - 2] << 8) + e[n - 1]),
          r.push(Bt[t >> 10] + Bt[(t >> 4) & 63] + Bt[(t << 2) & 63] + '=')),
      r.join('')
    );
  }
});
var bu = ge(mi => {
  'use strict';
  Object.defineProperty(mi, '__esModule', { value: !0 });
  mi.stringLengthInBytes = gu;
  mi.encodeStringTo = mu;
  mi.encodeString = hb;
  mi.decodeString = pb;
  function pu(e) {
    return (e & 4294967168) === 0 ? 1 : (e & 4294965248) === 0 ? 2 : (e & 4294901760) === 0 ? 3 : 4;
  }
  function _u(e, t) {
    let n = e.charCodeAt(t);
    if (n >= 55296 && n <= 56319 && t + 1 < e.length) {
      let i = e.charCodeAt(t + 1);
      if (i >= 56320 && i <= 57343)
        return { code: ((n & 1023) << 10) + (i & 1023) + 65536, size: 2 };
    }
    return n >= 55296 && n <= 57343 ? { code: 65533, size: 1 } : { code: n, size: 1 };
  }
  function gu(e) {
    let t = 0;
    for (let n = 0; n < e.length;) {
      let { code: i, size: r } = _u(e, n);
      ((t += pu(i)), (n += r));
    }
    return t;
  }
  function db(e, t, n) {
    let i = pu(n);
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
  function mu(e, t, n) {
    for (let i = 0; i < n.length;) {
      let { code: r, size: o } = _u(n, i);
      ((t += db(e, t, r)), (i += o));
    }
    return t;
  }
  function hb(e) {
    if (e.length > 1e3 && typeof TextEncoder < 'u') return new TextEncoder().encode(e);
    let t = new Uint8Array(gu(e));
    return (mu(t, 0, e), t);
  }
  function pb(e) {
    if (e.byteLength > 1e3 && typeof TextDecoder < 'u') return new TextDecoder().decode(e);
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
var Eo = ge(D => {
  'use strict';
  var _b =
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
  D.IntC =
    D.IntE =
    D.Drct =
    D.WndM =
    D.CntE =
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
      void 0;
  D.presetKindType = D.prjM = D.FlMd = void 0;
  D.setLogErrors = mb;
  D.readAsciiStringOrClassId = jt;
  D.readDescriptorStructure = ja;
  D.writeDescriptorStructure = Na;
  D.readVersionAndDescriptor = Sb;
  D.writeVersionAndDescriptor = kb;
  D.horzVrtcToXY = Ao;
  D.xyToHorzVrtc = Fo;
  D.descBoundsToBounds = Ab;
  D.boundsToDescBounds = Fb;
  D.serializeEffects = Du;
  D.parseEffects = Ou;
  D.parseTrackList = Ib;
  D.serializeTrackList = Eb;
  D.parseVectorContent = Mb;
  D.serializeVectorContent = Db;
  D.parseColor = Nn;
  D.serializeColor = Vn;
  D.parseAngle = cr;
  D.parsePercent = Re;
  D.parsePercentOrAngle = zu;
  D.parseUnits = Et;
  D.parseUnitsOrNumber = Ob;
  D.parseUnitsToNumber = Cb;
  D.unitsAngle = bi;
  D.unitsPercent = Be;
  D.unitsPercentF = Ba;
  D.unitsValue = Nt;
  D.frac = Lb;
  var q = yn(),
    ce = wn(),
    de = yi();
  function gb(e) {
    let t = {};
    return (Object.keys(e).forEach(n => (t[e[n]] = n)), t);
  }
  var ar = {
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
    ko = gb(ar),
    lr = !1;
  function mb(e) {
    lr = e;
  }
  function R(e, t) {
    return { name: e, classID: t };
  }
  var ue = R('', 'null'),
    za = !1,
    Au = {
      strokeStyleContent: R('', 'solidColorLayer'),
      printProofSetup: R(za ? '\u6821\u6837\u8BBE\u7F6E' : 'Proof Setup', 'proofSetup'),
      Grad: R(za ? '\u6E10\u53D8' : 'Gradient', 'Grdn'),
      Trnf: R(za ? '\u53D8\u6362' : 'Transform', 'Trnf'),
      patternFill: R('', 'patternFill'),
      ebbl: R('', 'ebbl'),
      SoFi: R('', 'SoFi'),
      GrFl: R('', 'GrFl'),
      sdwC: R('', 'RGBC'),
      hglC: R('', 'RGBC'),
      'Clr ': R('', 'RGBC'),
      tintColor: R('', 'RGBC'),
      Ofst: R('', 'Pnt '),
      ChFX: R('', 'ChFX'),
      MpgS: R('', 'ShpC'),
      DrSh: R('', 'DrSh'),
      IrSh: R('', 'IrSh'),
      OrGl: R('', 'OrGl'),
      IrGl: R('', 'IrGl'),
      TrnS: R('', 'ShpC'),
      Ptrn: R('', 'Ptrn'),
      FrFX: R('', 'FrFX'),
      phase: R('', 'Pnt '),
      frameStep: ue,
      duration: ue,
      workInTime: ue,
      workOutTime: ue,
      audioClipGroupList: ue,
      bounds: R('', 'Rctn'),
      customEnvelopeWarp: R('', 'customEnvelopeWarp'),
      warp: R('', 'warp'),
      'Sz  ': R('', 'Pnt '),
      origin: R('', 'Pnt '),
      autoExpandOffset: R('', 'Pnt '),
      keyOriginShapeBBox: R('', 'unitRect'),
      Vrsn: ue,
      psVersion: ue,
      docDefaultNewArtboardBackgroundColor: R('', 'RGBC'),
      artboardRect: R('', 'classFloatRect'),
      keyOriginRRectRadii: R('', 'radii'),
      keyOriginBoxCorners: ue,
      rectangleCornerA: R('', 'Pnt '),
      rectangleCornerB: R('', 'Pnt '),
      rectangleCornerC: R('', 'Pnt '),
      rectangleCornerD: R('', 'Pnt '),
      compInfo: ue,
      quiltWarp: R('', 'quiltWarp'),
      generatorSettings: ue,
      crema: ue,
      FrIn: ue,
      blendOptions: ue,
      FXRf: ue,
      Lefx: ue,
      time: ue,
      animKey: ue,
      timeScope: ue,
      inTime: ue,
      outTime: ue,
      sheetStyle: ue,
      translation: ue,
      Skew: ue,
      boundingBox: R('', 'boundingBox'),
      'Lnk ': R('', 'ExternalFileLink'),
      frameReader: R('', 'FrameReader'),
      effectParams: R('', 'motionTrackEffectParams'),
      Impr: R('None', 'none'),
      Anch: R('', 'Pnt '),
      'Fwd ': R('', 'Pnt '),
      'Bwd ': R('', 'Pnt '),
      FlrC: R('', 'Pnt '),
      meshBoundaryPath: R('', 'pathClass'),
      filterFX: R('', 'filterFXStyle'),
      Fltr: R('', 'rigidTransform'),
      FrgC: R('', 'RGBC'),
      BckC: R('', 'RGBC'),
      sdwM: R('Parameters', 'adaptCorrectTones'),
      hglM: R('Parameters', 'adaptCorrectTones'),
      customShape: R('', 'customShape'),
      origFXRefPoint: ue,
      FXRefPoint: ue,
      ClMg: R('', 'ClMg'),
    },
    Fu = {
      'Crv ': R('', 'CrPt'),
      Clrs: R('', 'Clrt'),
      Trns: R('', 'TrnS'),
      keyDescriptorList: ue,
      solidFillMulti: R('', 'SoFi'),
      gradientFillMulti: R('', 'GrFl'),
      dropShadowMulti: R('', 'DrSh'),
      innerShadowMulti: R('', 'IrSh'),
      frameFXMulti: R('', 'FrFX'),
      FrIn: ue,
      FSts: ue,
      LaSt: ue,
      sheetTimelineOptions: ue,
      trackList: R('', 'animationTrack'),
      globalTrackList: R('', 'animationTrack'),
      keyList: ue,
      audioClipGroupList: ue,
      audioClipList: ue,
      countObjectList: R('', 'countObject'),
      countGroupList: R('', 'countGroup'),
      slices: R('', 'slice'),
      'Pts ': R('', 'Pthp'),
      SbpL: R('', 'SbpL'),
      pathComponents: R('', 'PaCm'),
      filterFXList: R('', 'filterFX'),
      puppetShapeList: R('', 'puppetShape'),
      channelDenoise: R('', 'channelDenoiseParams'),
      ShrP: R('', 'Pnt '),
      layerSettings: ue,
      list: ue,
      Adjs: R('', 'CrvA'),
    },
    yu = {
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
    bb = [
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
    Iu = {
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
    Io = {};
  for (let e of Object.keys(yu)) for (let t of yu[e]) Io[t] = e;
  for (let e of Object.keys(Au)) Io[e] || (Io[e] = 'Objc');
  for (let e of Object.keys(Fu)) Iu[e] = 'Objc';
  function yb(e, t, n, i) {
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
                    (i.Type === 'keyType.Pstn' || i._classID === 'Ofst')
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
                          : Io[e];
  }
  function jt(e) {
    let t = (0, ce.readInt32)(e);
    return (0, ce.readAsciiString)(e, t || 4);
  }
  function rn(e, t) {
    if (t.length === 4 && t !== 'warp' && t !== 'time' && t !== 'hold' && t !== 'list')
      ((0, de.writeInt32)(e, 0), (0, de.writeSignature)(e, t));
    else {
      (0, de.writeInt32)(e, t.length);
      for (let n = 0; n < t.length; n++) (0, de.writeUint8)(e, t.charCodeAt(n));
    }
  }
  function ja(e, t) {
    let n = jn(e),
      i = t ? { _name: n.name, _classID: n.classID } : {},
      r = (0, ce.readUint32)(e);
    for (let o = 0; o < r; o++) {
      let s = jt(e),
        a = (0, ce.readSignature)(e),
        c = Eu(e, a, t);
      i[s] = c;
    }
    return i;
  }
  function Na(e, t, n, i, r) {
    (lr && !n && console.log('Missing classId for: ', t, n, i),
      (0, de.writeUnicodeStringWithPadding)(e, t),
      rn(e, n));
    let o = Object.keys(i),
      s = o.length;
    ('_name' in i && s--, '_classID' in i && s--, (0, de.writeUint32)(e, s));
    for (let a of o) {
      if (a === '_name' || a === '_classID') continue;
      let c = yb(a, i[a], r, i),
        l = Au[a];
      (a === 'bounds' && r === 'text'
        ? (l = R('', 'bounds'))
        : a === 'origin'
          ? (c = r === 'slices' ? 'enum' : 'Objc')
          : (a === 'Cyn ' || a === 'Mgnt' || a === 'Ylw ' || a === 'Blck') && i._classID === 'CMYC'
            ? (c = 'doub')
            : /^PN[a-z][a-z]$/.test(a)
              ? (c = 'TEXT')
              : /^PT[a-z][a-z]$/.test(a)
                ? (c = 'long')
                : /^PF[a-z][a-z]$/.test(a) ||
                    ((a === 'Rds ' || a === 'Thsh') &&
                      typeof i[a] == 'number' &&
                      i._classID === 'SmrB')
                  ? (c = 'doub')
                  : a === 'ClSz' || a === 'Rds ' || a === 'Amnt'
                    ? (c = typeof i[a] == 'number' ? 'long' : 'UntF')
                    : ((a === 'sdwM' || a === 'hglM') && typeof i[a] == 'string') ||
                        (a === 'blur' && typeof i[a] == 'string')
                      ? (c = 'enum')
                      : (a === 'Hght' && typeof i[a] == 'number' && i._classID === 'Embs') ||
                          (a === 'Angl' &&
                            typeof i[a] == 'number' &&
                            (i._classID === 'Embs' ||
                              i._classID === 'smartSharpen' ||
                              i._classID === 'Twrl' ||
                              i._classID === 'MtnB'))
                        ? (c = 'long')
                        : a === 'Angl' && typeof i[a] == 'number'
                          ? (c = 'doub')
                          : a === 'bounds' && r === 'slices'
                            ? ((c = 'Objc'), (l = R('', 'Rct1')))
                            : a === 'Scl '
                              ? typeof i[a] == 'object' && 'Hrzn' in i[a]
                                ? ((c = 'Objc'), (l = ue))
                                : typeof i[a] == 'number'
                                  ? (c = 'long')
                                  : (c = 'UntF')
                              : a === 'audioClipGroupList' && o.length === 1
                                ? (c = 'VlLs')
                                : (a === 'Strt' || a === 'Brgh') && 'H   ' in i
                                  ? (c = 'doub')
                                  : a === 'Wdth' && typeof i[a] == 'object'
                                    ? (c = 'UntF')
                                    : a === 'Ofst' && typeof i[a] == 'number'
                                      ? (c = 'long')
                                      : a === 'Strt' && typeof i[a] == 'object'
                                        ? ((c = 'Objc'), (l = ue))
                                        : bb.indexOf(a) !== -1
                                          ? (c = n === 'RGBC' && r !== 'artd' ? 'doub' : 'long')
                                          : a === 'profile'
                                            ? (c = n === 'printOutput' ? 'TEXT' : 'tdta')
                                            : a === 'strokeStyleContent'
                                              ? i[a]['Clr ']
                                                ? (l = R('', 'solidColorLayer'))
                                                : i[a].Grad
                                                  ? (l = R('', 'gradientLayer'))
                                                  : i[a].Ptrn
                                                    ? (l = R('', 'patternLayer'))
                                                    : lr &&
                                                      console.log(
                                                        'Invalid strokeStyleContent value',
                                                        i[a]
                                                      )
                                              : a === 'bounds' &&
                                                r === 'quiltWarp' &&
                                                (l = R('', 'classFloatRect')),
        l && l.classID === 'RGBC' && 'H   ' in i[a] && (l = { classID: 'HSBC', name: '' }),
        rn(e, a),
        (0, de.writeSignature)(e, c || 'long'),
        Mu(e, c || 'long', i[a], a, l, r),
        lr && !c && console.log(`Missing descriptor field type for: '${a}' in`, i));
    }
  }
  function Eu(e, t, n) {
    switch (t) {
      case 'obj ':
        return vb(e);
      case 'Objc':
      case 'GlbO':
        return ja(e, n);
      case 'VlLs': {
        let i = (0, ce.readInt32)(e),
          r = [];
        for (let o = 0; o < i; o++) {
          let s = (0, ce.readSignature)(e);
          r.push(Eu(e, s, n));
        }
        return r;
      }
      case 'doub':
        return (0, ce.readFloat64)(e);
      case 'UntF': {
        let i = (0, ce.readSignature)(e),
          r = (0, ce.readFloat64)(e);
        if (!ar[i]) throw new Error(`Invalid units: ${i}`);
        return { units: ar[i], value: r };
      }
      case 'UnFl': {
        let i = (0, ce.readSignature)(e),
          r = (0, ce.readFloat32)(e);
        if (!ar[i]) throw new Error(`Invalid units: ${i}`);
        return { units: ar[i], value: r };
      }
      case 'TEXT':
        return (0, ce.readUnicodeString)(e);
      case 'enum': {
        let i = jt(e),
          r = jt(e);
        return `${i}.${r}`;
      }
      case 'long':
        return (0, ce.readInt32)(e);
      case 'comp': {
        let i = (0, ce.readUint32)(e),
          r = (0, ce.readUint32)(e);
        return { low: i, high: r };
      }
      case 'bool':
        return !!(0, ce.readUint8)(e);
      case 'type':
      case 'GlbC':
        return jn(e);
      case 'alis': {
        let i = (0, ce.readInt32)(e);
        return (0, ce.readAsciiString)(e, i);
      }
      case 'tdta': {
        let i = (0, ce.readInt32)(e);
        return (0, ce.readBytes)(e, i);
      }
      case 'ObAr': {
        ((0, ce.readInt32)(e), (0, ce.readUnicodeString)(e), jt(e));
        let i = (0, ce.readInt32)(e),
          r = [];
        for (let o = 0; o < i; o++) {
          let s = jt(e);
          ((0, ce.readSignature)(e), (0, ce.readSignature)(e));
          let a = (0, ce.readInt32)(e),
            c = [];
          for (let l = 0; l < a; l++) c.push((0, ce.readFloat64)(e));
          r.push({ type: s, values: c });
        }
        return r;
      }
      case 'Pth ': {
        (0, ce.readInt32)(e);
        let i = (0, ce.readSignature)(e);
        (0, ce.readInt32LE)(e);
        let r = (0, ce.readInt32LE)(e),
          o = (0, ce.readUnicodeStringWithLengthLE)(e, r);
        return { sig: i, path: o };
      }
      default:
        throw new Error(`Invalid TySh descriptor OSType: ${t} at ${e.offset.toString(16)}`);
    }
  }
  var wb = { meshPoints: 'rationalPoint', quiltSliceX: 'UntF', quiltSliceY: 'UntF' };
  function Mu(e, t, n, i, r, o) {
    switch (t) {
      case 'obj ':
        xb(e, i, n);
        break;
      case 'Objc':
      case 'GlbO': {
        if (typeof n != 'object')
          throw new Error(`Invalid struct value: ${JSON.stringify(n)}, key: ${i}`);
        if (!r) throw new Error(`Missing ext type for: '${i}' (${JSON.stringify(n)})`);
        let s = n._name || r.name,
          a = n._classID || r.classID;
        Na(e, s, a, n, o);
        break;
      }
      case 'VlLs':
        if (!Array.isArray(n))
          throw new Error(`Invalid list value: ${JSON.stringify(n)}, key: ${i}`);
        (0, de.writeInt32)(e, n.length);
        for (let s = 0; s < n.length; s++) {
          let a = Iu[i];
          ((0, de.writeSignature)(e, a || 'long'),
            Mu(e, a || 'long', n[s], `${i}[]`, Fu[i], o),
            lr && !a && console.log(`Missing descriptor array type for: '${i}' in`, n));
        }
        break;
      case 'doub':
        if (typeof n != 'number')
          throw new Error(`Invalid number value: ${JSON.stringify(n)}, key: ${i}`);
        (0, de.writeFloat64)(e, n);
        break;
      case 'UntF':
        if (!ko[n.units]) throw new Error(`Invalid units: ${n.units} in ${i}`);
        ((0, de.writeSignature)(e, ko[n.units]), (0, de.writeFloat64)(e, n.value));
        break;
      case 'UnFl':
        if (!ko[n.units]) throw new Error(`Invalid units: ${n.units} in ${i}`);
        ((0, de.writeSignature)(e, ko[n.units]), (0, de.writeFloat32)(e, n.value));
        break;
      case 'TEXT':
        (0, de.writeUnicodeStringWithPadding)(e, n);
        break;
      case 'enum': {
        if (typeof n != 'string')
          throw new Error(`Invalid enum value: ${JSON.stringify(n)}, key: ${i}`);
        let [s, a] = n.split('.');
        (rn(e, s), rn(e, a));
        break;
      }
      case 'long':
        if (typeof n != 'number')
          throw new Error(`Invalid integer value: ${JSON.stringify(n)}, key: ${i}`);
        (0, de.writeInt32)(e, n);
        break;
      case 'bool':
        if (typeof n != 'boolean')
          throw new Error(`Invalid boolean value: ${JSON.stringify(n)}, key: ${i}`);
        (0, de.writeUint8)(e, n ? 1 : 0);
        break;
      case 'tdta':
        ((0, de.writeInt32)(e, n.byteLength), (0, de.writeBytes)(e, n));
        break;
      case 'ObAr': {
        ((0, de.writeInt32)(e, 16), (0, de.writeUnicodeStringWithPadding)(e, ''));
        let s = wb[i];
        if (!s) throw new Error(`Not implemented ObArType for: ${i}`);
        (rn(e, s), (0, de.writeInt32)(e, n.length));
        for (let a = 0; a < n.length; a++) {
          (rn(e, n[a].type),
            (0, de.writeSignature)(e, 'UnFl'),
            (0, de.writeSignature)(e, '#Pxl'),
            (0, de.writeInt32)(e, n[a].values.length));
          for (let c = 0; c < n[a].values.length; c++) (0, de.writeFloat64)(e, n[a].values[c]);
        }
        break;
      }
      case 'Pth ': {
        let s = 12 + n.path.length * 2;
        ((0, de.writeInt32)(e, s),
          (0, de.writeSignature)(e, n.sig),
          (0, de.writeInt32LE)(e, s),
          (0, de.writeInt32LE)(e, n.path.length),
          (0, de.writeUnicodeStringWithoutLengthLE)(e, n.path));
        break;
      }
      default:
        throw new Error(`Not implemented descriptor OSType: ${t}`);
    }
  }
  function vb(e) {
    let t = (0, ce.readInt32)(e),
      n = [];
    for (let i = 0; i < t; i++) {
      let r = (0, ce.readSignature)(e);
      switch (r) {
        case 'prop': {
          jn(e);
          let o = jt(e);
          n.push(o);
          break;
        }
        case 'Clss':
          n.push(jn(e));
          break;
        case 'Enmr': {
          jn(e);
          let o = jt(e),
            s = jt(e);
          n.push(`${o}.${s}`);
          break;
        }
        case 'rele': {
          (jn(e), n.push((0, ce.readUint32)(e)));
          break;
        }
        case 'Idnt':
          n.push((0, ce.readInt32)(e));
          break;
        case 'indx':
          n.push((0, ce.readInt32)(e));
          break;
        case 'name': {
          (jn(e), n.push((0, ce.readUnicodeString)(e)));
          break;
        }
        default:
          throw new Error(`Invalid descriptor reference type: ${r}`);
      }
    }
    return n;
  }
  function xb(e, t, n) {
    (0, de.writeInt32)(e, n.length);
    for (let i = 0; i < n.length; i++) {
      let r = n[i],
        o = 'unknown';
      switch (
        (typeof r == 'string' && (/^[a-z ]+\.[a-z ]+$/i.test(r) ? (o = 'Enmr') : (o = 'name')),
        (0, de.writeSignature)(e, o),
        o)
      ) {
        case 'Enmr': {
          let [s, a] = r.split('.');
          (wu(e, '\0', s), rn(e, s), rn(e, a));
          break;
        }
        case 'name': {
          (wu(e, '\0', 'Lyr '), (0, de.writeUnicodeString)(e, r + '\0'));
          break;
        }
        default:
          throw new Error(`Invalid descriptor reference type: ${o}`);
      }
    }
    return n;
  }
  function jn(e) {
    let t = (0, ce.readUnicodeString)(e),
      n = jt(e);
    return { name: t, classID: n };
  }
  function wu(e, t, n) {
    ((0, de.writeUnicodeString)(e, t), rn(e, n));
  }
  function Sb(e, t = !1) {
    let n = (0, ce.readUint32)(e);
    if (n !== 16) throw new Error(`Invalid descriptor version: ${n}`);
    return ja(e, t);
  }
  function kb(e, t, n, i, r = '') {
    ((0, de.writeUint32)(e, 16), Na(e, t, n, i, r));
  }
  function Ao(e) {
    return { x: e.Hrzn, y: e.Vrtc };
  }
  function Fo(e) {
    return { Hrzn: e.x, Vrtc: e.y };
  }
  function Ab(e) {
    return { top: Et(e['Top ']), left: Et(e.Left), right: Et(e.Rght), bottom: Et(e.Btom) };
  }
  function Fb(e) {
    return {
      Left: Nt(e.left, 'bounds.left'),
      'Top ': Nt(e.top, 'bounds.top'),
      Rght: Nt(e.right, 'bounds.right'),
      Btom: Nt(e.bottom, 'bounds.bottom'),
    };
  }
  function vu(e) {
    let t = {
      enabled: !!e.enab,
      position: D.FStl.decode(e.Styl),
      fillType: D.FrFl.decode(e.PntT),
      blendMode: D.BlnM.decode(e['Md  ']),
      opacity: Re(e.Opct),
      size: Et(e['Sz  ']),
    };
    return (
      e.present !== void 0 && (t.present = e.present),
      e.showInDialog !== void 0 && (t.showInDialog = e.showInDialog),
      e.overprint !== void 0 && (t.overprint = e.overprint),
      e['Clr '] && (t.color = Nn(e['Clr '])),
      e.Grad && (t.gradient = Pu(e)),
      e.Ptrn && (t.pattern = Uu(e)),
      t
    );
  }
  function xu(e) {
    let t = {};
    return (
      (t.enab = !!e.enabled),
      e.present !== void 0 && (t.present = !!e.present),
      e.showInDialog !== void 0 && (t.showInDialog = !!e.showInDialog),
      (t.Styl = D.FStl.encode(e.position)),
      (t.PntT = D.FrFl.encode(e.fillType)),
      (t['Md  '] = D.BlnM.encode(e.blendMode)),
      (t.Opct = Be(e.opacity)),
      (t['Sz  '] = Nt(e.size, 'size')),
      e.color && (t['Clr '] = Vn(e.color)),
      e.gradient && (t = Object.assign(Object.assign({}, t), Ru(e.gradient))),
      e.pattern && (t = Object.assign(Object.assign({}, t), Tu(e.pattern))),
      e.overprint !== void 0 && (t.overprint = !!e.overprint),
      t
    );
  }
  function Du(e, t, n) {
    var i, r, o;
    let s = n
        ? {
            'Scl ': Ba((i = e.scale) !== null && i !== void 0 ? i : 1),
            masterFXSwitch: !e.disabled,
          }
        : {
            masterFXSwitch: !e.disabled,
            'Scl ': Ba((r = e.scale) !== null && r !== void 0 ? r : 1),
          },
      a = ['dropShadow', 'innerShadow', 'solidFill', 'gradientOverlay', 'stroke'];
    for (let f of a) if (e[f] && !Array.isArray(e[f])) throw new Error(`${f} should be an array`);
    let c = f => !!f && f.length > 1 && n,
      l = f => !!f && f.length >= 1 && (!n || f.length === 1);
    if (
      (l(e.dropShadow) && (s.DrSh = at(e.dropShadow[0], 'dropShadow', t)),
      c(e.dropShadow) && (s.dropShadowMulti = e.dropShadow.map(f => at(f, 'dropShadow', t))),
      l(e.innerShadow) && (s.IrSh = at(e.innerShadow[0], 'innerShadow', t)),
      c(e.innerShadow) && (s.innerShadowMulti = e.innerShadow.map(f => at(f, 'innerShadow', t))),
      e.outerGlow && (s.OrGl = at(e.outerGlow, 'outerGlow', t)),
      c(e.solidFill) && (s.solidFillMulti = e.solidFill.map(f => at(f, 'solidFill', t))),
      c(e.gradientOverlay) &&
        (s.gradientFillMulti = e.gradientOverlay.map(f => at(f, 'gradientOverlay', t))),
      c(e.stroke) && (s.frameFXMulti = e.stroke.map(f => xu(f))),
      e.innerGlow && (s.IrGl = at(e.innerGlow, 'innerGlow', t)),
      e.bevel && (s.ebbl = at(e.bevel, 'bevel', t)),
      l(e.solidFill) && (s.SoFi = at(e.solidFill[0], 'solidFill', t)),
      e.patternOverlay && (s.patternFill = at(e.patternOverlay, 'patternOverlay', t)),
      l(e.gradientOverlay) && (s.GrFl = at(e.gradientOverlay[0], 'gradientOverlay', t)),
      e.satin && (s.ChFX = at(e.satin, 'satin', t)),
      l(e.stroke) && (s.FrFX = xu((o = e.stroke) === null || o === void 0 ? void 0 : o[0])),
      n)
    ) {
      s.numModifyingFX = 0;
      for (let f of Object.keys(e)) {
        let d = e[f];
        if (Array.isArray(d)) for (let u of d) u.enabled && s.numModifyingFX++;
        else d.enabled && s.numModifyingFX++;
      }
    }
    return s;
  }
  function Ou(e, t) {
    let n = {},
      {
        masterFXSwitch: i,
        DrSh: r,
        dropShadowMulti: o,
        IrSh: s,
        innerShadowMulti: a,
        OrGl: c,
        IrGl: l,
        ebbl: f,
        SoFi: d,
        solidFillMulti: u,
        patternFill: h,
        GrFl: p,
        gradientFillMulti: v,
        ChFX: m,
        FrFX: g,
        frameFXMulti: w,
        numModifyingFX: y,
      } = e,
      b = _b(e, [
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
      i || (n.disabled = !0),
      e['Scl '] && (n.scale = Re(e['Scl '])),
      r && (n.dropShadow = [st(r, t)]),
      o && (n.dropShadow = o.map(I => st(I, t))),
      s && (n.innerShadow = [st(s, t)]),
      a && (n.innerShadow = a.map(I => st(I, t))),
      c && (n.outerGlow = st(c, t)),
      l && (n.innerGlow = st(l, t)),
      f && (n.bevel = st(f, t)),
      d && (n.solidFill = [st(d, t)]),
      u && (n.solidFill = u.map(I => st(I, t))),
      h && (n.patternOverlay = st(h, t)),
      p && (n.gradientOverlay = [st(p, t)]),
      v && (n.gradientOverlay = v.map(I => st(I, t))),
      m && (n.satin = st(m, t)),
      g && (n.stroke = [vu(g)]),
      w && (n.stroke = w.map(I => vu(I))),
      t && Object.keys(b).length > 1 && console.log('Unhandled effect keys:', b),
      n
    );
  }
  function Su(e, t) {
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
            scale: Ao(c['Scl ']),
            skew: Ao(c.Skew),
            rotation: c.rotation,
            translation: Ao(c.translation),
          });
          break;
        case 'keyType.sheetStyle': {
          let d = { interpolation: f, time: l, selected: a, type: 'style' };
          (c.sheetStyle.Lefx && (d.style = Ou(c.sheetStyle.Lefx, t)), n.push(d));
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
  function ku(e) {
    let t = [];
    for (let n = 0; n < e.length; n++) {
      let i = e[n],
        { time: r, selected: o = !1, interpolation: s } = i,
        a = D.animInterpStyleEnum.encode(s),
        c;
      switch (i.type) {
        case 'opacity':
          c = { Type: 'keyType.Opct', Opct: Be(i.value) };
          break;
        case 'position':
          c = { Type: 'keyType.Pstn', Hrzn: i.x, Vrtc: i.y };
          break;
        case 'transform':
          c = {
            Type: 'keyType.Trnf',
            'Scl ': Fo(i.scale),
            Skew: Fo(i.skew),
            rotation: i.rotation,
            translation: Fo(i.translation),
          };
          break;
        case 'style':
          ((c = { Type: 'keyType.sheetStyle', sheetStyle: { Vrsn: 1, blendOptions: {} } }),
            i.style && (c.sheetStyle = { Vrsn: 1, Lefx: Du(i.style, !1, !1), blendOptions: {} }));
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
      t.push({ Vrsn: 1, animInterpStyle: a, time: r, animKey: c, selected: o });
    }
    return t;
  }
  function Ib(e, t) {
    let n = [];
    for (let i = 0; i < e.length; i++) {
      let r = e[i],
        o = { type: D.stdTrackID.decode(r.trackID), enabled: r.enab, keys: Su(r.keyList, t) };
      (r.effectParams &&
        (o.effectParams = {
          fillCanvas: r.effectParams.fillCanvas,
          zoomOrigin: r.effectParams.zoomOrigin,
          keys: Su(r.effectParams.keyList, t),
        }),
        n.push(o));
    }
    return n;
  }
  function Eb(e) {
    let t = [];
    for (let n = 0; n < e.length; n++) {
      let i = e[n];
      t.push(
        Object.assign(
          Object.assign(
            {
              trackID: D.stdTrackID.encode(i.type),
              Vrsn: 1,
              enab: !!i.enabled,
              Effc: !!i.effectParams,
            },
            i.effectParams
              ? {
                  effectParams: {
                    keyList: ku(i.keys),
                    fillCanvas: i.effectParams.fillCanvas,
                    zoomOrigin: i.effectParams.zoomOrigin,
                  },
                }
              : {}
          ),
          { keyList: ku(i.keys) }
        )
      );
    }
    return t;
  }
  function st(e, t) {
    let n = {};
    for (let i of Object.keys(e)) {
      let r = e[i];
      switch (i) {
        case 'enab':
          n.enabled = !!r;
          break;
        case 'uglg':
          n.useGlobalLight = !!r;
          break;
        case 'AntA':
          n.antialiased = !!r;
          break;
        case 'Algn':
          n.align = !!r;
          break;
        case 'Dthr':
          n.dither = !!r;
          break;
        case 'Invr':
          n.invert = !!r;
          break;
        case 'Rvrs':
          n.reverse = !!r;
          break;
        case 'Clr ':
          n.color = Nn(r);
          break;
        case 'hglC':
          n.highlightColor = Nn(r);
          break;
        case 'sdwC':
          n.shadowColor = Nn(r);
          break;
        case 'Styl':
          n.position = D.FStl.decode(r);
          break;
        case 'Md  ':
          n.blendMode = D.BlnM.decode(r);
          break;
        case 'hglM':
          n.highlightBlendMode = D.BlnM.decode(r);
          break;
        case 'sdwM':
          n.shadowBlendMode = D.BlnM.decode(r);
          break;
        case 'bvlS':
          n.style = D.BESl.decode(r);
          break;
        case 'bvlD':
          n.direction = D.BESs.decode(r);
          break;
        case 'bvlT':
          n.technique = D.bvlT.decode(r);
          break;
        case 'GlwT':
          n.technique = D.BETE.decode(r);
          break;
        case 'glwS':
          n.source = D.IGSr.decode(r);
          break;
        case 'Type':
          n.type = D.GrdT.decode(r);
          break;
        case 'gs99':
          n.interpolationMethod = D.gradientInterpolationMethodType.decode(r);
          break;
        case 'Opct':
          n.opacity = Re(r);
          break;
        case 'hglO':
          n.highlightOpacity = Re(r);
          break;
        case 'sdwO':
          n.shadowOpacity = Re(r);
          break;
        case 'lagl':
          n.angle = cr(r);
          break;
        case 'Angl':
          n.angle = cr(r);
          break;
        case 'Lald':
          n.altitude = cr(r);
          break;
        case 'Sftn':
          n.soften = Et(r);
          break;
        case 'srgR':
          n.strength = Re(r);
          break;
        case 'blur':
          n.size = Et(r);
          break;
        case 'Nose':
          n.noise = Re(r);
          break;
        case 'Inpr':
          n.range = Re(r);
          break;
        case 'Ckmt':
          n.choke = Et(r);
          break;
        case 'ShdN':
          n.jitter = Re(r);
          break;
        case 'Dstn':
          n.distance = Et(r);
          break;
        case 'Scl ':
          n.scale = Re(r);
          break;
        case 'Ptrn':
          n.pattern = { name: r['Nm  '], id: r.Idnt };
          break;
        case 'phase':
          n.phase = { x: r.Hrzn, y: r.Vrtc };
          break;
        case 'Ofst':
          n.offset = { x: Re(r.Hrzn), y: Re(r.Vrtc) };
          break;
        case 'MpgS':
        case 'TrnS':
          n.contour = { name: r['Nm  '], curve: r['Crv '].map(o => ({ x: o.Hrzn, y: o.Vrtc })) };
          break;
        case 'Grad':
          n.gradient = Cu(r);
          break;
        case 'useTexture':
        case 'useShape':
        case 'layerConceals':
        case 'present':
        case 'showInDialog':
        case 'antialiasGloss':
          n[i] = r;
          break;
        case '_name':
        case '_classID':
          break;
        default:
          t && console.log(`Invalid effect key: '${i}', value:`, r);
      }
    }
    return n;
  }
  function at(e, t, n) {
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
          i['Clr '] = Vn(s);
          break;
        case 'highlightColor':
          i.hglC = Vn(s);
          break;
        case 'shadowColor':
          i.sdwC = Vn(s);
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
          i.gs99 = D.gradientInterpolationMethodType.encode(s);
          break;
        case 'opacity':
          i.Opct = Be(s);
          break;
        case 'highlightOpacity':
          i.hglO = Be(s);
          break;
        case 'shadowOpacity':
          i.sdwO = Be(s);
          break;
        case 'angle':
          t === 'gradientOverlay' || t === 'patternFill' ? (i.Angl = bi(s)) : (i.lagl = bi(s));
          break;
        case 'altitude':
          i.Lald = bi(s);
          break;
        case 'soften':
          i.Sftn = Nt(s, o);
          break;
        case 'strength':
          i.srgR = Be(s);
          break;
        case 'size':
          i.blur = Nt(s, o);
          break;
        case 'noise':
          i.Nose = Be(s);
          break;
        case 'range':
          i.Inpr = Be(s);
          break;
        case 'choke':
          i.Ckmt = Nt(s, o);
          break;
        case 'jitter':
          i.ShdN = Be(s);
          break;
        case 'distance':
          i.Dstn = Nt(s, o);
          break;
        case 'scale':
          i['Scl '] = Be(s);
          break;
        case 'pattern':
          i.Ptrn = { 'Nm  ': s.name, Idnt: s.id };
          break;
        case 'phase':
          i.phase = { Hrzn: s.x, Vrtc: s.y };
          break;
        case 'offset':
          i.Ofst = { Hrzn: Be(s.x), Vrtc: Be(s.y) };
          break;
        case 'contour': {
          i[t === 'satin' ? 'MpgS' : 'TrnS'] = {
            'Nm  ': s.name,
            'Crv ': s.curve.map(a => ({ Hrzn: a.x, Vrtc: a.y })),
          };
          break;
        }
        case 'gradient':
          i.Grad = Lu(s);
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
          n && console.log(`Invalid effect key: '${o}', value:`, s);
      }
    }
    return i;
  }
  function Cu(e) {
    if (e.GrdF === 'GrdF.CstS') {
      let t = e.Intr || 4096;
      return {
        type: 'solid',
        name: e['Nm  '],
        smoothness: e.Intr / 4096,
        colorStops: e.Clrs.map(n => ({
          color: Nn(n['Clr ']),
          location: n.Lctn / t,
          midpoint: n.Mdpn / 100,
        })),
        opacityStops: e.Trns.map(n => ({
          opacity: Re(n.Opct),
          location: n.Lctn / t,
          midpoint: n.Mdpn / 100,
        })),
      };
    } else
      return {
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
  function Lu(e) {
    var t, n;
    if (e.type === 'solid') {
      let i = Math.round(((t = e.smoothness) !== null && t !== void 0 ? t : 1) * 4096);
      return {
        'Nm  ': e.name || '',
        GrdF: 'GrdF.CstS',
        Intr: i,
        Clrs: e.colorStops.map(r => {
          var o;
          return {
            'Clr ': Vn(r.color),
            Type: 'Clry.UsrS',
            Lctn: Math.round(r.location * i),
            Mdpn: Math.round(((o = r.midpoint) !== null && o !== void 0 ? o : 0.5) * 100),
          };
        }),
        Trns: e.opacityStops.map(r => {
          var o;
          return {
            Opct: Be(r.opacity),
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
        ClrS: D.ClrS.encode(e.colorModel),
        RndS: e.randomSeed || 0,
        Smth: Math.round(((n = e.roughness) !== null && n !== void 0 ? n : 1) * 4096),
        'Mnm ': (e.min || [0, 0, 0, 0]).map(i => i * 100),
        'Mxm ': (e.max || [1, 1, 1, 1]).map(i => i * 100),
      };
  }
  function Pu(e) {
    let t = Cu(e.Grad);
    return (
      (t.style = D.GrdT.decode(e.Type)),
      e.Dthr !== void 0 && (t.dither = e.Dthr),
      e.gradientsInterpolationMethod !== void 0 &&
        (t.interpolationMethod = D.gradientInterpolationMethodType.decode(
          e.gradientsInterpolationMethod
        )),
      e.Rvrs !== void 0 && (t.reverse = e.Rvrs),
      e.Angl !== void 0 && (t.angle = cr(e.Angl)),
      e['Scl '] !== void 0 && (t.scale = Re(e['Scl '])),
      e.Algn !== void 0 && (t.align = e.Algn),
      e.Ofst !== void 0 && (t.offset = { x: Re(e.Ofst.Hrzn), y: Re(e.Ofst.Vrtc) }),
      t
    );
  }
  function Uu(e) {
    let t = { name: e.Ptrn['Nm  '], id: e.Ptrn.Idnt };
    return (
      e.Lnkd !== void 0 && (t.linked = e.Lnkd),
      e.phase !== void 0 && (t.phase = { x: e.phase.Hrzn, y: e.phase.Vrtc }),
      t
    );
  }
  function Mb(e) {
    if ('Grad' in e) return Pu(e);
    if ('Ptrn' in e) return Object.assign({ type: 'pattern' }, Uu(e));
    if ('Clr ' in e) return { type: 'color', color: Nn(e['Clr ']) };
    throw new Error('Invalid vector content');
  }
  function Ru(e) {
    let t = {};
    return (
      e.dither !== void 0 && (t.Dthr = e.dither),
      e.interpolationMethod !== void 0 &&
        (t.gradientsInterpolationMethod = D.gradientInterpolationMethodType.encode(
          e.interpolationMethod
        )),
      e.reverse !== void 0 && (t.Rvrs = e.reverse),
      e.angle !== void 0 && (t.Angl = bi(e.angle)),
      (t.Type = D.GrdT.encode(e.style)),
      e.align !== void 0 && (t.Algn = e.align),
      e.scale !== void 0 && (t['Scl '] = Be(e.scale)),
      e.offset && (t.Ofst = { Hrzn: Be(e.offset.x), Vrtc: Be(e.offset.y) }),
      (t.Grad = Lu(e)),
      t
    );
  }
  function Tu(e) {
    let t = { Ptrn: { 'Nm  ': e.name || '', Idnt: e.id || '' } };
    return (
      e.linked !== void 0 && (t.Lnkd = !!e.linked),
      e.phase !== void 0 && (t.phase = { Hrzn: e.phase.x, Vrtc: e.phase.y }),
      t
    );
  }
  function Db(e) {
    return e.type === 'color'
      ? { key: 'SoCo', descriptor: { 'Clr ': Vn(e.color) } }
      : e.type === 'pattern'
        ? { key: 'PtFl', descriptor: Tu(e) }
        : { key: 'GdFl', descriptor: Ru(e) };
  }
  function Nn(e) {
    if ('H   ' in e) return { h: zu(e['H   ']), s: e.Strt, b: e.Brgh };
    if ('Rd  ' in e) return { r: e['Rd  '], g: e['Grn '], b: e['Bl  '] };
    if ('Cyn ' in e) return { c: e['Cyn '], m: e.Mgnt, y: e['Ylw '], k: e.Blck };
    if ('Gry ' in e) return { k: e['Gry '] };
    if ('Lmnc' in e) return { l: e.Lmnc, a: e['A   '], b: e['B   '] };
    if ('redFloat' in e) return { fr: e.redFloat, fg: e.greenFloat, fb: e.blueFloat };
    throw new Error('Unsupported color descriptor');
  }
  function Vn(e) {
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
          'H   ': bi(e.h * 360),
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
  function cr(e) {
    if (e === void 0) return 0;
    if (e.units !== 'Angle') throw new Error(`Invalid units: ${e.units}`);
    return e.value;
  }
  function Re(e) {
    if (e === void 0) return 1;
    if (e.units !== 'Percent') throw new Error(`Invalid units: ${e.units}`);
    return e.value / 100;
  }
  function zu(e) {
    if (e === void 0) return 1;
    if (e.units === 'Percent') return e.value / 100;
    if (e.units === 'Angle') return e.value / 360;
    throw new Error(`Invalid units: ${e.units}`);
  }
  function Et({ units: e, value: t }) {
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
      throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: t })}`);
    return { value: t, units: e };
  }
  function Ob(e, t = 'Pixels') {
    return typeof e == 'number' ? { value: e, units: t } : Et(e);
  }
  function Cb({ units: e, value: t }, n) {
    if (e !== n) throw new Error(`Invalid units: ${JSON.stringify({ units: e, value: t })}`);
    return t;
  }
  function bi(e) {
    return { units: 'Angle', value: e || 0 };
  }
  function Be(e) {
    return { units: 'Percent', value: Math.round((e || 0) * 100) };
  }
  function Ba(e) {
    return { units: 'Percent', value: (e || 0) * 100 };
  }
  function Nt(e, t) {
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
      n !== 'Density'
    )
      throw new Error(`Invalid units in ${JSON.stringify(e)} (key: ${t})`);
    return { units: n, value: i };
  }
  function Lb({ numerator: e, denominator: t }) {
    return { numerator: e, denominator: t };
  }
  D.textGridding = (0, q.createEnum)('textGridding', 'none', { none: 'None', round: 'Rnd ' });
  D.Ornt = (0, q.createEnum)('Ornt', 'horizontal', { horizontal: 'Hrzn', vertical: 'Vrtc' });
  D.Annt = (0, q.createEnum)('Annt', 'sharp', {
    none: 'Anno',
    sharp: 'antiAliasSharp',
    crisp: 'AnCr',
    strong: 'AnSt',
    smooth: 'AnSm',
    platform: 'antiAliasPlatformGray',
    platformLCD: 'antiAliasPlatformLCD',
  });
  D.warpStyle = (0, q.createEnum)('warpStyle', 'none', {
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
  D.BlnM = (0, q.createEnum)('BlnM', 'normal', {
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
  D.BESl = (0, q.createEnum)('BESl', 'inner bevel', {
    'inner bevel': 'InrB',
    'outer bevel': 'OtrB',
    emboss: 'Embs',
    'pillow emboss': 'PlEb',
    'stroke emboss': 'strokeEmboss',
  });
  D.bvlT = (0, q.createEnum)('bvlT', 'smooth', {
    smooth: 'SfBL',
    'chisel hard': 'PrBL',
    'chisel soft': 'Slmt',
  });
  D.BESs = (0, q.createEnum)('BESs', 'up', { up: 'In  ', down: 'Out ' });
  D.BETE = (0, q.createEnum)('BETE', 'softer', { softer: 'SfBL', precise: 'PrBL' });
  D.IGSr = (0, q.createEnum)('IGSr', 'edge', { edge: 'SrcE', center: 'SrcC' });
  D.GrdT = (0, q.createEnum)('GrdT', 'linear', {
    linear: 'Lnr ',
    radial: 'Rdl ',
    angle: 'Angl',
    reflected: 'Rflc',
    diamond: 'Dmnd',
  });
  D.animInterpStyleEnum = (0, q.createEnum)('animInterpStyle', 'linear', {
    linear: 'Lnr ',
    hold: 'hold',
  });
  D.stdTrackID = (0, q.createEnum)('stdTrackID', 'opacity', {
    opacity: 'opacityTrack',
    style: 'styleTrack',
    sheetTransform: 'sheetTransformTrack',
    sheetPosition: 'sheetPositionTrack',
    globalLighting: 'globalLightingTrack',
  });
  D.gradientInterpolationMethodType = (0, q.createEnum)(
    'gradientInterpolationMethodType',
    'perceptual',
    { perceptual: 'Perc', linear: 'Lnr ', classic: 'Gcls', smooth: 'Smoo' }
  );
  D.ClrS = (0, q.createEnum)('ClrS', 'rgb', { rgb: 'RGBC', hsb: 'HSBl', lab: 'LbCl', hsl: 'HSLC' });
  D.FStl = (0, q.createEnum)('FStl', 'outside', {
    outside: 'OutF',
    center: 'CtrF',
    inside: 'InsF',
  });
  D.FrFl = (0, q.createEnum)('FrFl', 'color', { color: 'SClr', gradient: 'GrFl', pattern: 'Ptrn' });
  D.ESliceType = (0, q.createEnum)('ESliceType', 'image', { image: 'Img ', noImage: 'noImage' });
  D.ESliceHorzAlign = (0, q.createEnum)('ESliceHorzAlign', 'default', { default: 'default' });
  D.ESliceVertAlign = (0, q.createEnum)('ESliceVertAlign', 'default', { default: 'default' });
  D.ESliceOrigin = (0, q.createEnum)('ESliceOrigin', 'userGenerated', {
    userGenerated: 'userGenerated',
    autoGenerated: 'autoGenerated',
    layer: 'layer',
  });
  D.ESliceBGColorType = (0, q.createEnum)('ESliceBGColorType', 'none', {
    none: 'None',
    matte: 'matte',
    color: 'Clr ',
  });
  D.strokeStyleLineCapType = (0, q.createEnum)('strokeStyleLineCapType', 'butt', {
    butt: 'strokeStyleButtCap',
    round: 'strokeStyleRoundCap',
    square: 'strokeStyleSquareCap',
  });
  D.strokeStyleLineJoinType = (0, q.createEnum)('strokeStyleLineJoinType', 'miter', {
    miter: 'strokeStyleMiterJoin',
    round: 'strokeStyleRoundJoin',
    bevel: 'strokeStyleBevelJoin',
  });
  D.strokeStyleLineAlignment = (0, q.createEnum)('strokeStyleLineAlignment', 'inside', {
    inside: 'strokeStyleAlignInside',
    center: 'strokeStyleAlignCenter',
    outside: 'strokeStyleAlignOutside',
  });
  D.BlrM = (0, q.createEnum)('BlrM', 'spin', { spin: 'Spn ', zoom: 'Zm  ' });
  D.BlrQ = (0, q.createEnum)('BlrQ', 'good', { draft: 'Drft', good: 'Gd  ', best: 'Bst ' });
  D.SmBM = (0, q.createEnum)('SmBM', 'normal', {
    normal: 'SBMN',
    'edge only': 'SBME',
    'overlay edge': 'SBMO',
  });
  D.SmBQ = (0, q.createEnum)('SmBQ', 'medium', { low: 'SBQL', medium: 'SBQM', high: 'SBQH' });
  D.DspM = (0, q.createEnum)('DspM', 'stretch to fit', { 'stretch to fit': 'StrF', tile: 'Tile' });
  D.UndA = (0, q.createEnum)('UndA', 'repeat edge pixels', {
    'wrap around': 'WrpA',
    'repeat edge pixels': 'RptE',
  });
  D.Cnvr = (0, q.createEnum)('Cnvr', 'rectangular to polar', {
    'rectangular to polar': 'RctP',
    'polar to rectangular': 'PlrR',
  });
  D.RplS = (0, q.createEnum)('RplS', 'medium', { small: 'Sml ', medium: 'Mdm ', large: 'Lrg ' });
  D.SphM = (0, q.createEnum)('SphM', 'normal', {
    normal: 'Nrml',
    'horizontal only': 'HrzO',
    'vertical only': 'VrtO',
  });
  D.Wvtp = (0, q.createEnum)('Wvtp', 'sine', { sine: 'WvSn', triangle: 'WvTr', square: 'WvSq' });
  D.ZZTy = (0, q.createEnum)('ZZTy', 'pond ripples', {
    'around center': 'ArnC',
    'out from center': 'OtFr',
    'pond ripples': 'PndR',
  });
  D.Dstr = (0, q.createEnum)('Dstr', 'uniform', { uniform: 'Unfr', gaussian: 'Gsn ' });
  D.Chnl = (0, q.createEnum)('Chnl', 'composite', {
    red: 'Rd  ',
    green: 'Grn ',
    blue: 'Bl  ',
    composite: 'Cmps',
  });
  D.MztT = (0, q.createEnum)('MztT', 'fine dots', {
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
  D.Lns = (0, q.createEnum)('Lns ', '50-300mm zoom', {
    '50-300mm zoom': 'Zm  ',
    '32mm prime': 'Nkn ',
    '105mm prime': 'Nkn1',
    'movie prime': 'PnVs',
  });
  D.blurType = (0, q.createEnum)('blurType', 'gaussian blur', {
    'gaussian blur': 'GsnB',
    'lens blur': 'lensBlur',
    'motion blur': 'MtnB',
  });
  D.DfsM = (0, q.createEnum)('DfsM', 'normal', {
    normal: 'Nrml',
    'darken only': 'DrkO',
    'lighten only': 'LghO',
    anisotropic: 'anisotropic',
  });
  D.ExtT = (0, q.createEnum)('ExtT', 'blocks', { blocks: 'Blks', pyramids: 'Pyrm' });
  D.ExtR = (0, q.createEnum)('ExtR', 'random', { random: 'Rndm', 'level-based': 'LvlB' });
  D.FlCl = (0, q.createEnum)('FlCl', 'background color', {
    'background color': 'FlBc',
    'foreground color': 'FlFr',
    'inverse image': 'FlIn',
    'unaltered image': 'FlSm',
  });
  D.CntE = (0, q.createEnum)('CntE', 'upper', { lower: 'Lwr ', upper: 'Upr ' });
  D.WndM = (0, q.createEnum)('WndM', 'wind', { wind: 'Wnd ', blast: 'Blst', stagger: 'Stgr' });
  D.Drct = (0, q.createEnum)('Drct', 'right', { left: 'Left', right: 'Rght' });
  D.IntE = (0, q.createEnum)('IntE', 'odd lines', { 'odd lines': 'ElmO', 'even lines': 'ElmE' });
  D.IntC = (0, q.createEnum)('IntC', 'interpolation', {
    duplication: 'CrtD',
    interpolation: 'CrtI',
  });
  D.FlMd = (0, q.createEnum)('FlMd', 'wrap around', {
    'set to transparent': 'Bckg',
    'repeat edge pixels': 'Rpt ',
    'wrap around': 'Wrp ',
  });
  D.prjM = (0, q.createEnum)('prjM', 'fisheye', {
    fisheye: 'fisP',
    perspective: 'perP',
    auto: 'auto',
    'full spherical': 'fusP',
  });
  D.presetKindType = (0, q.createEnum)('presetKindType', 'custom', {
    custom: 'presetKindCustom',
    default: 'presetKindDefault',
  });
});
var $a = ge(vn => {
  'use strict';
  Object.defineProperty(vn, '__esModule', { value: !0 });
  vn.resourceHandlersMap = vn.resourceHandlers = void 0;
  var Pb = So(),
    L = wn(),
    P = yi(),
    je = yn(),
    Po = bu(),
    ae = Eo();
  vn.resourceHandlers = [];
  vn.resourceHandlersMap = {};
  function te(e, t, n, i) {
    let r = { key: e, has: t, read: n, write: i };
    (vn.resourceHandlers.push(r), (vn.resourceHandlersMap[r.key] = r));
  }
  var bt = !1,
    Mo = [void 0, 'PPI', 'PPCM'],
    Do = [void 0, 'Inches', 'Centimeters', 'Points', 'Picas', 'Columns'],
    Bu = '0123456789abcdef';
  function ju(e) {
    return e <= 57 ? e - 48 : e >= 97 ? e - 87 : e - 55;
  }
  function Ub(e, t) {
    return (ju(e.charCodeAt(t)) << 4) | ju(e.charCodeAt(t + 1));
  }
  function Va(e, t) {
    let n = (0, L.readBytes)(e, t);
    return (0, Po.decodeString)(n);
  }
  function Ga(e, t) {
    let n = (0, Po.encodeString)(t);
    (0, P.writeBytes)(e, n);
  }
  function Rb(e) {
    let t = (0, L.readUint8)(e),
      n = (0, L.readBytes)(e, t),
      i = !1;
    for (let r = 0; r < n.byteLength; r++)
      if (n[r] & 128) {
        i = !0;
        break;
      }
    if (i)
      try {
        return new TextDecoder('gbk').decode(n);
      } catch {}
    return (0, Po.decodeString)(n);
  }
  function Tb(e, t) {
    let n = '';
    for (let r = 0, o = t.codePointAt(r++); o !== void 0; o = t.codePointAt(r++))
      n += o > 127 ? '?' : String.fromCodePoint(o);
    let i = (0, Po.encodeString)(n);
    ((0, P.writeUint8)(e, i.byteLength), (0, P.writeBytes)(e, i));
  }
  je.MOCK_HANDLERS &&
    te(
      1028,
      e => e._ir1028 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1028', n()), (t._ir1028 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1028);
      }
    );
  te(
    1061,
    e => e.captionDigest !== void 0,
    (e, t) => {
      let n = '';
      for (let i = 0; i < 16; i++) {
        let r = (0, L.readUint8)(e);
        ((n += Bu[r >> 4]), (n += Bu[r & 15]));
      }
      t.captionDigest = n;
    },
    (e, t) => {
      for (let n = 0; n < 16; n++) (0, P.writeUint8)(e, Ub(t.captionDigest, n * 2));
    }
  );
  te(
    1060,
    e => e.xmpMetadata !== void 0,
    (e, t, n) => {
      t.xmpMetadata = Va(e, n());
    },
    (e, t) => {
      Ga(e, t.xmpMetadata);
    }
  );
  var Oo = (0, je.createEnum)('Inte', 'perceptual', {
    perceptual: 'Img ',
    saturation: 'Grp ',
    'relative colorimetric': 'Clrm',
    'absolute colorimetric': 'AClr',
  });
  je.MOCK_HANDLERS &&
    te(
      1085,
      e => e._ir1085 !== void 0,
      (e, t, n) => {
        t._ir1085 = (0, L.readBytes)(e, n());
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1085);
      }
    );
  te(
    1082,
    e => e.printInformation !== void 0,
    (e, t) => {
      var n, i;
      let r = (0, ae.readVersionAndDescriptor)(e);
      t.printInformation = {
        printerName: r.printerName || '',
        renderingIntent: Oo.decode((n = r.Inte) !== null && n !== void 0 ? n : 'Inte.Img '),
      };
      let o = t.printInformation;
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
                renderingIntent: Oo.decode(
                  (i = r.printProofSetup.Inte) !== null && i !== void 0 ? i : 'Inte.Img '
                ),
                blackPointCompensation: !!r.printProofSetup.MpBl,
                paperWhite: !!r.printProofSetup.paperWhite,
              })));
    },
    (e, t) => {
      var n, i;
      let r = t.printInformation,
        o = {};
      (r.printerManagesColors
        ? (o.PstS = !0)
        : (r.hardProof !== void 0 && (o.hardProof = !!r.hardProof),
          (o.ClrS = 'ClrS.RGBC'),
          (o['Nm  '] = (n = r.printerProfile) !== null && n !== void 0 ? n : 'CIE RGB')),
        (o.Inte = Oo.encode(r.renderingIntent)),
        r.printerManagesColors || (o.MpBl = !!r.blackPointCompensation),
        (o.printSixteenBit = !!r.printSixteenBit),
        (o.printerName = r.printerName || ''),
        r.proofSetup && 'profile' in r.proofSetup
          ? (o.printProofSetup = {
              profile: r.proofSetup.profile || '',
              Inte: Oo.encode(r.proofSetup.renderingIntent),
              MpBl: !!r.proofSetup.blackPointCompensation,
              paperWhite: !!r.proofSetup.paperWhite,
            })
          : (o.printProofSetup = {
              Bltn:
                !((i = r.proofSetup) === null || i === void 0) && i.builtin
                  ? `builtinProof.${r.proofSetup.builtin}`
                  : 'builtinProof.proofCMYK',
            }),
        (0, ae.writeVersionAndDescriptor)(e, '', 'printOutput', o));
    }
  );
  je.MOCK_HANDLERS &&
    te(
      1083,
      e => e._ir1083 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1083', n()), (t._ir1083 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1083);
      }
    );
  te(
    1005,
    e => e.resolutionInfo !== void 0,
    (e, t) => {
      let n = (0, L.readFixedPoint32)(e),
        i = (0, L.readUint16)(e),
        r = (0, L.readUint16)(e),
        o = (0, L.readFixedPoint32)(e),
        s = (0, L.readUint16)(e),
        a = (0, L.readUint16)(e);
      t.resolutionInfo = {
        horizontalResolution: n,
        horizontalResolutionUnit: Mo[i] || 'PPI',
        widthUnit: Do[r] || 'Inches',
        verticalResolution: o,
        verticalResolutionUnit: Mo[s] || 'PPI',
        heightUnit: Do[a] || 'Inches',
      };
    },
    (e, t) => {
      let n = t.resolutionInfo;
      ((0, P.writeFixedPoint32)(e, n.horizontalResolution || 0),
        (0, P.writeUint16)(e, Math.max(1, Mo.indexOf(n.horizontalResolutionUnit))),
        (0, P.writeUint16)(e, Math.max(1, Do.indexOf(n.widthUnit))),
        (0, P.writeFixedPoint32)(e, n.verticalResolution || 0),
        (0, P.writeUint16)(e, Math.max(1, Mo.indexOf(n.verticalResolutionUnit))),
        (0, P.writeUint16)(e, Math.max(1, Do.indexOf(n.heightUnit))));
    }
  );
  var Nu = ['centered', 'size to fit', 'user defined'];
  te(
    1062,
    e => e.printScale !== void 0,
    (e, t) => {
      t.printScale = {
        style: Nu[(0, L.readInt16)(e)],
        x: (0, L.readFloat32)(e),
        y: (0, L.readFloat32)(e),
        scale: (0, L.readFloat32)(e),
      };
    },
    (e, t) => {
      let { style: n, x: i, y: r, scale: o } = t.printScale;
      ((0, P.writeInt16)(e, Math.max(0, Nu.indexOf(n))),
        (0, P.writeFloat32)(e, i || 0),
        (0, P.writeFloat32)(e, r || 0),
        (0, P.writeFloat32)(e, o || 0));
    }
  );
  te(
    1006,
    e => e.alphaChannelNames !== void 0,
    (e, t, n) => {
      if (t.alphaChannelNames) (0, L.skipBytes)(e, n());
      else
        for (t.alphaChannelNames = []; n() > 0;) {
          let i = Rb(e);
          t.alphaChannelNames.push(i);
        }
    },
    (e, t) => {
      for (let n of t.alphaChannelNames) Tb(e, n);
    }
  );
  te(
    1045,
    e => e.alphaChannelNames !== void 0,
    (e, t, n) => {
      for (t.alphaChannelNames = []; n() > 0;)
        t.alphaChannelNames.push((0, L.readUnicodeString)(e));
    },
    (e, t) => {
      for (let n of t.alphaChannelNames) (0, P.writeUnicodeStringWithPadding)(e, n);
    }
  );
  je.MOCK_HANDLERS &&
    te(
      1077,
      e => e._ir1077 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1077', n()), (t._ir1077 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1077);
      }
    );
  te(
    1053,
    e => e.alphaIdentifiers !== void 0,
    (e, t, n) => {
      for (t.alphaIdentifiers = []; n() >= 4;) t.alphaIdentifiers.push((0, L.readUint32)(e));
    },
    (e, t) => {
      for (let n of t.alphaIdentifiers) (0, P.writeUint32)(e, n);
    }
  );
  te(
    1010,
    e => e.backgroundColor !== void 0,
    (e, t) => (t.backgroundColor = (0, L.readColor)(e)),
    (e, t) => (0, P.writeColor)(e, t.backgroundColor)
  );
  te(
    1037,
    e => e.globalAngle !== void 0,
    (e, t) => (t.globalAngle = (0, L.readInt32)(e)),
    (e, t) => (0, P.writeInt32)(e, t.globalAngle)
  );
  te(
    1049,
    e => e.globalAltitude !== void 0,
    (e, t) => (t.globalAltitude = (0, L.readUint32)(e)),
    (e, t) => (0, P.writeUint32)(e, t.globalAltitude)
  );
  te(
    1011,
    e => e.printFlags !== void 0,
    (e, t) => {
      t.printFlags = {
        labels: !!(0, L.readUint8)(e),
        cropMarks: !!(0, L.readUint8)(e),
        colorBars: !!(0, L.readUint8)(e),
        registrationMarks: !!(0, L.readUint8)(e),
        negative: !!(0, L.readUint8)(e),
        flip: !!(0, L.readUint8)(e),
        interpolate: !!(0, L.readUint8)(e),
        caption: !!(0, L.readUint8)(e),
        printFlags: !!(0, L.readUint8)(e),
      };
    },
    (e, t) => {
      let n = t.printFlags;
      ((0, P.writeUint8)(e, n.labels ? 1 : 0),
        (0, P.writeUint8)(e, n.cropMarks ? 1 : 0),
        (0, P.writeUint8)(e, n.colorBars ? 1 : 0),
        (0, P.writeUint8)(e, n.registrationMarks ? 1 : 0),
        (0, P.writeUint8)(e, n.negative ? 1 : 0),
        (0, P.writeUint8)(e, n.flip ? 1 : 0),
        (0, P.writeUint8)(e, n.interpolate ? 1 : 0),
        (0, P.writeUint8)(e, n.caption ? 1 : 0),
        (0, P.writeUint8)(e, n.printFlags ? 1 : 0));
    }
  );
  te(
    1034,
    e => e.copyrighted !== void 0,
    (e, t) => {
      t.copyrighted = !!(0, L.readUint8)(e);
    },
    (e, t) => {
      (0, P.writeUint8)(e, t.copyrighted ? 1 : 0);
    }
  );
  te(
    1035,
    e => e.url !== void 0,
    (e, t, n) => {
      t.url = (0, L.readAsciiString)(e, n());
    },
    (e, t) => {
      (0, P.writeAsciiString)(e, t.url);
    }
  );
  je.MOCK_HANDLERS &&
    te(
      1e4,
      e => e._ir10000 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 10000', n()), (t._ir10000 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir10000);
      }
    );
  je.MOCK_HANDLERS &&
    te(
      1013,
      e => e._ir1013 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1013', n()), (t._ir1013 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1013);
      }
    );
  je.MOCK_HANDLERS &&
    te(
      1016,
      e => e._ir1016 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1016', n()), (t._ir1016 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1016);
      }
    );
  te(
    1080,
    e => e.countInformation !== void 0,
    (e, t) => {
      let n = (0, ae.readVersionAndDescriptor)(e);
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
      (0, ae.writeVersionAndDescriptor)(e, '', 'Cnt ', n);
    }
  );
  te(
    1024,
    e => e.layerState !== void 0,
    (e, t) => (t.layerState = (0, L.readUint16)(e)),
    (e, t) => (0, P.writeUint16)(e, t.layerState)
  );
  te(
    1026,
    e => e.layersGroup !== void 0,
    (e, t, n) => {
      for (t.layersGroup = []; n() > 0;) t.layersGroup.push((0, L.readUint16)(e));
    },
    (e, t) => {
      for (let n of t.layersGroup) (0, P.writeUint16)(e, n);
    }
  );
  te(
    1072,
    e => e.layerGroupsEnabledId !== void 0,
    (e, t, n) => {
      for (t.layerGroupsEnabledId = []; n() > 0;) t.layerGroupsEnabledId.push((0, L.readUint8)(e));
    },
    (e, t) => {
      for (let n of t.layerGroupsEnabledId) (0, P.writeUint8)(e, n);
    }
  );
  te(
    1069,
    e => e.layerSelectionIds !== void 0,
    (e, t) => {
      let n = (0, L.readUint16)(e);
      for (t.layerSelectionIds = []; n--;) t.layerSelectionIds.push((0, L.readUint32)(e));
    },
    (e, t) => {
      (0, P.writeUint16)(e, t.layerSelectionIds.length);
      for (let n of t.layerSelectionIds) (0, P.writeUint32)(e, n);
    }
  );
  te(
    1032,
    e => e.gridAndGuidesInformation !== void 0,
    (e, t) => {
      let n = (0, L.readUint32)(e),
        i = (0, L.readUint32)(e),
        r = (0, L.readUint32)(e),
        o = (0, L.readUint32)(e);
      if (n !== 1) throw new Error(`Invalid 1032 resource version: ${n}`);
      t.gridAndGuidesInformation = { grid: { horizontal: i, vertical: r }, guides: [] };
      for (let s = 0; s < o; s++)
        t.gridAndGuidesInformation.guides.push({
          location: (0, L.readUint32)(e) / 32,
          direction: (0, L.readUint8)(e) ? 'horizontal' : 'vertical',
        });
    },
    (e, t) => {
      let n = t.gridAndGuidesInformation,
        i = n.grid || { horizontal: 576, vertical: 576 },
        r = n.guides || [];
      ((0, P.writeUint32)(e, 1),
        (0, P.writeUint32)(e, i.horizontal),
        (0, P.writeUint32)(e, i.vertical),
        (0, P.writeUint32)(e, r.length));
      for (let o of r)
        ((0, P.writeUint32)(e, o.location * 32),
          (0, P.writeUint8)(e, o.direction === 'horizontal' ? 1 : 0));
    }
  );
  te(
    1065,
    e => e.layerComps !== void 0,
    (e, t) => {
      let n = (0, ae.readVersionAndDescriptor)(e, !0);
      t.layerComps = { list: [] };
      for (let i of n.list)
        (t.layerComps.list.push({ id: i.compID, name: i['Nm  '], capturedInfo: i.capturedInfo }),
          'comment' in i && (t.layerComps.list[t.layerComps.list.length - 1].comment = i.comment));
      'lastAppliedComp' in n && (t.layerComps.lastApplied = n.lastAppliedComp);
    },
    (e, t) => {
      let n = t.layerComps,
        i = { list: [] };
      for (let r of n.list) {
        let o = {};
        ((o._classID = 'Comp'),
          (o['Nm  '] = r.name),
          'comment' in r && (o.comment = r.comment),
          (o.compID = r.id),
          (o.capturedInfo = r.capturedInfo),
          i.list.push(o));
      }
      ('lastApplied' in n && (i.lastAppliedComp = n.lastApplied),
        (0, ae.writeVersionAndDescriptor)(e, '', 'CompList', i));
    }
  );
  je.MOCK_HANDLERS &&
    te(
      1092,
      e => e._ir1092 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1092', n()), (t._ir1092 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1092);
      }
    );
  var Vu = [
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
  te(
    1078,
    e => e.onionSkins !== void 0,
    (e, t) => {
      let n = (0, ae.readVersionAndDescriptor)(e);
      t.onionSkins = {
        enabled: n.enab,
        framesBefore: n.numBefore,
        framesAfter: n.numAfter,
        frameSpacing: n.Spcn,
        minOpacity: n.minOpacity / 100,
        maxOpacity: n.maxOpacity / 100,
        blendMode: Vu[n.BlnM] || 'normal',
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
          minOpacity: (n.minOpacity * 100) | 0,
          maxOpacity: (n.maxOpacity * 100) | 0,
          BlnM: Math.max(0, Vu.indexOf(n.blendMode)),
        };
      (0, ae.writeVersionAndDescriptor)(e, '', 'null', i);
    }
  );
  te(
    1075,
    e => e.timelineInformation !== void 0,
    (e, t) => {
      var n, i;
      let r = (0, ae.readVersionAndDescriptor)(e);
      ((t.timelineInformation = {
        enabled: r.enab,
        frameStep: (0, ae.frac)(r.frameStep),
        frameRate: r.frameRate,
        time: (0, ae.frac)(r.time),
        duration: (0, ae.frac)(r.duration),
        workInTime: (0, ae.frac)(r.workInTime),
        workOutTime: (0, ae.frac)(r.workOutTime),
        repeats: r.LCnt,
        hasMotion: r.hasMotion,
        globalTracks: (0, ae.parseTrackList)(r.globalTrackList, !!e.logMissingFeatures),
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
                  start: (0, ae.frac)(a.Strt),
                  duration: (0, ae.frac)(a.duration),
                  inTime: (0, ae.frac)(a.inTime),
                  outTime: (0, ae.frac)(a.outTime),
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
          globalTrackList: (0, ae.serializeTrackList)(i.globalTracks),
          audioClipGroupList: {
            audioClipGroupList:
              (n = i.audioClipGroups) === null || n === void 0
                ? void 0
                : n.map(o => ({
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
                  })),
          },
          hasMotion: i.hasMotion,
        };
      (0, ae.writeVersionAndDescriptor)(e, '', 'null', r, 'anim');
    }
  );
  te(
    1076,
    e => e.sheetDisclosure !== void 0,
    (e, t) => {
      let n = (0, ae.readVersionAndDescriptor)(e);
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
        (0, ae.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  te(
    1054,
    e => e.urlsList !== void 0,
    (e, t) => {
      let n = (0, L.readUint32)(e);
      t.urlsList = [];
      for (let i = 0; i < n; i++) {
        if ((0, L.readSignature)(e) !== 'slic' && e.throwForMissingFeatures)
          throw new Error('Unknown long');
        let o = (0, L.readUint32)(e),
          s = (0, L.readUnicodeString)(e);
        t.urlsList.push({ id: o, url: s, ref: 'slice' });
      }
    },
    (e, t) => {
      let n = t.urlsList;
      (0, P.writeUint32)(e, n.length);
      for (let i = 0; i < n.length; i++)
        ((0, P.writeSignature)(e, 'slic'),
          (0, P.writeUint32)(e, n[i].id),
          (0, P.writeUnicodeString)(e, n[i].url));
    }
  );
  function Gu(e) {
    return { 'Top ': e.top, Left: e.left, Btom: e.bottom, Rght: e.right };
  }
  function $u(e) {
    return { top: e['Top '], left: e.Left, bottom: e.Btom, right: e.Rght };
  }
  function Co(e, t) {
    return e[Math.max(0, Math.min(e.length - 1, t))];
  }
  var Hu = ['autoGenerated', 'layer', 'userGenerated'],
    Zu = ['noImage', 'image'],
    Lo = ['default'];
  te(
    1050,
    e => (e.slices ? e.slices.length : 0),
    (e, t) => {
      let n = (0, L.readUint32)(e);
      if (n === 6) {
        t.slices || (t.slices = []);
        let i = (0, L.readInt32)(e),
          r = (0, L.readInt32)(e),
          o = (0, L.readInt32)(e),
          s = (0, L.readInt32)(e),
          a = (0, L.readUnicodeString)(e),
          c = (0, L.readUint32)(e);
        t.slices.push({
          bounds: { top: i, left: r, bottom: o, right: s },
          groupName: a,
          slices: [],
        });
        let l = t.slices[t.slices.length - 1].slices;
        for (let d = 0; d < c; d++) {
          let u = (0, L.readUint32)(e),
            h = (0, L.readUint32)(e),
            p = Co(Hu, (0, L.readUint32)(e)),
            v = p == 'layer' ? (0, L.readUint32)(e) : 0,
            m = (0, L.readUnicodeString)(e),
            g = Co(Zu, (0, L.readUint32)(e)),
            w = (0, L.readInt32)(e),
            y = (0, L.readInt32)(e),
            b = (0, L.readInt32)(e),
            I = (0, L.readInt32)(e),
            O = (0, L.readUnicodeString)(e),
            S = (0, L.readUnicodeString)(e),
            F = (0, L.readUnicodeString)(e),
            M = (0, L.readUnicodeString)(e),
            E = !!(0, L.readUint8)(e),
            C = (0, L.readUnicodeString)(e),
            N = Co(Lo, (0, L.readUint32)(e)),
            j = Co(Lo, (0, L.readUint32)(e)),
            Z = (0, L.readUint8)(e),
            T = (0, L.readUint8)(e),
            H = (0, L.readUint8)(e),
            X = (0, L.readUint8)(e),
            fe = Z + T + H + X === 0 ? 'none' : Z === 0 ? 'matte' : 'color';
          l.push({
            id: u,
            groupId: h,
            origin: p,
            associatedLayerId: v,
            name: m,
            target: S,
            message: F,
            altTag: M,
            cellTextIsHTML: E,
            cellText: C,
            horizontalAlignment: N,
            verticalAlignment: j,
            type: g,
            url: O,
            bounds: { top: y, left: w, bottom: I, right: b },
            backgroundColorType: fe,
            backgroundColor: { r: T, g: H, b: X, a: Z },
          });
        }
        (0, ae.readVersionAndDescriptor)(e).slices.forEach(d => {
          let u = l.find(h => d.sliceID == h.id);
          u &&
            ((u.topOutset = d.topOutset),
            (u.leftOutset = d.leftOutset),
            (u.bottomOutset = d.bottomOutset),
            (u.rightOutset = d.rightOutset));
        });
      } else if (n === 7 || n === 8) {
        let i = (0, ae.readVersionAndDescriptor)(e);
        (t.slices || (t.slices = []),
          t.slices.push({
            groupName: i.baseName,
            bounds: $u(i.bounds),
            slices: i.slices.map(r =>
              Object.assign(Object.assign({}, r['Nm  '] ? { name: r['Nm  '] } : {}), {
                id: r.sliceID,
                groupId: r.groupID,
                associatedLayerId: 0,
                origin: ae.ESliceOrigin.decode(r.origin),
                type: ae.ESliceType.decode(r.Type),
                bounds: $u(r.bounds),
                url: r.url,
                target: r.null,
                message: r.Msge,
                altTag: r.altTag,
                cellTextIsHTML: r.cellTextIsHTML,
                cellText: r.cellText,
                horizontalAlignment: ae.ESliceHorzAlign.decode(r.horzAlign),
                verticalAlignment: ae.ESliceVertAlign.decode(r.vertAlign),
                backgroundColorType: ae.ESliceBGColorType.decode(r.bgColorType),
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
      } else throw new Error(`Invalid slices version (${n})`);
    },
    (e, t, n) => {
      let { bounds: i, groupName: r, slices: o } = t.slices[n];
      ((0, P.writeUint32)(e, 6),
        (0, P.writeInt32)(e, i.top),
        (0, P.writeInt32)(e, i.left),
        (0, P.writeInt32)(e, i.bottom),
        (0, P.writeInt32)(e, i.right),
        (0, P.writeUnicodeString)(e, r),
        (0, P.writeUint32)(e, o.length));
      for (let a = 0; a < o.length; a++) {
        let c = o[a],
          { a: l, r: f, g: d, b: u } = c.backgroundColor;
        (c.backgroundColorType === 'none'
          ? (l = f = d = u = 0)
          : c.backgroundColorType === 'matte' && ((l = 0), (f = d = u = 255)),
          (0, P.writeUint32)(e, c.id),
          (0, P.writeUint32)(e, c.groupId),
          (0, P.writeUint32)(e, Hu.indexOf(c.origin)),
          c.origin === 'layer' && (0, P.writeUint32)(e, c.associatedLayerId),
          (0, P.writeUnicodeString)(e, c.name || ''),
          (0, P.writeUint32)(e, Zu.indexOf(c.type)),
          (0, P.writeInt32)(e, c.bounds.left),
          (0, P.writeInt32)(e, c.bounds.top),
          (0, P.writeInt32)(e, c.bounds.right),
          (0, P.writeInt32)(e, c.bounds.bottom),
          (0, P.writeUnicodeString)(e, c.url),
          (0, P.writeUnicodeString)(e, c.target),
          (0, P.writeUnicodeString)(e, c.message),
          (0, P.writeUnicodeString)(e, c.altTag),
          (0, P.writeUint8)(e, c.cellTextIsHTML ? 1 : 0),
          (0, P.writeUnicodeString)(e, c.cellText),
          (0, P.writeUint32)(e, Lo.indexOf(c.horizontalAlignment)),
          (0, P.writeUint32)(e, Lo.indexOf(c.verticalAlignment)),
          (0, P.writeUint8)(e, l),
          (0, P.writeUint8)(e, f),
          (0, P.writeUint8)(e, d),
          (0, P.writeUint8)(e, u));
      }
      let s = { bounds: Gu(i), slices: [] };
      (o.forEach(a => {
        let c = Object.assign(
          Object.assign(
            {
              sliceID: a.id,
              groupID: a.groupId,
              origin: ae.ESliceOrigin.encode(a.origin),
              Type: ae.ESliceType.encode(a.type),
              bounds: Gu(a.bounds),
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
            horzAlign: ae.ESliceHorzAlign.encode(a.horizontalAlignment),
            vertAlign: ae.ESliceVertAlign.encode(a.verticalAlignment),
            bgColorType: ae.ESliceBGColorType.encode(a.backgroundColorType),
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
        (0, ae.writeVersionAndDescriptor)(e, '', 'null', s, 'slices'));
    }
  );
  te(
    1064,
    e => e.pixelAspectRatio !== void 0,
    (e, t) => {
      if ((0, L.readUint32)(e) > 2) throw new Error('Invalid pixelAspectRatio version');
      t.pixelAspectRatio = { aspect: (0, L.readFloat64)(e) };
    },
    (e, t) => {
      ((0, P.writeUint32)(e, 2), (0, P.writeFloat64)(e, t.pixelAspectRatio.aspect));
    }
  );
  te(
    1041,
    e => e.iccUntaggedProfile !== void 0,
    (e, t) => {
      t.iccUntaggedProfile = !!(0, L.readUint8)(e);
    },
    (e, t) => {
      (0, P.writeUint8)(e, t.iccUntaggedProfile ? 1 : 0);
    }
  );
  je.MOCK_HANDLERS &&
    te(
      1039,
      e => e._ir1039 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1039', n()), (t._ir1039 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1039);
      }
    );
  te(
    1044,
    e => e.idsSeedNumber !== void 0,
    (e, t) => (t.idsSeedNumber = (0, L.readUint32)(e)),
    (e, t) => (0, P.writeUint32)(e, t.idsSeedNumber)
  );
  te(
    1036,
    e => e.thumbnail !== void 0 || e.thumbnailRaw !== void 0,
    (e, t, n) => {
      let i = (0, L.readUint32)(e),
        r = (0, L.readUint32)(e),
        o = (0, L.readUint32)(e);
      ((0, L.readUint32)(e), (0, L.readUint32)(e), (0, L.readUint32)(e));
      let s = (0, L.readUint16)(e),
        a = (0, L.readUint16)(e);
      if (i !== 1 || s !== 24 || a !== 1) {
        (e.logMissingFeatures &&
          e.log(`Invalid thumbnail data (format: ${i}, bitsPerPixel: ${s}, planes: ${a})`),
          (0, L.skipBytes)(e, n()));
        return;
      }
      let c = n(),
        l = (0, L.readBytes)(e, c);
      e.useRawThumbnail
        ? (t.thumbnailRaw = { width: r, height: o, data: l })
        : l.byteLength && (t.thumbnail = (0, je.createCanvasFromData)(l));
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
          d && ((o = (0, Pb.toByteArray)(d)), (i = t.thumbnail.width), (r = t.thumbnail.height));
        } catch {}
      let s = 24,
        a = Math.floor((i * s + 31) / 32) * 4,
        c = 1,
        l = a * r * c,
        f = o.length;
      ((0, P.writeUint32)(e, 1),
        (0, P.writeUint32)(e, i),
        (0, P.writeUint32)(e, r),
        (0, P.writeUint32)(e, a),
        (0, P.writeUint32)(e, l),
        (0, P.writeUint32)(e, f),
        (0, P.writeUint16)(e, s),
        (0, P.writeUint16)(e, c),
        (0, P.writeBytes)(e, o));
    }
  );
  te(
    1057,
    e => e.versionInfo !== void 0,
    (e, t, n) => {
      if ((0, L.readUint32)(e) !== 1) throw new Error('Invalid versionInfo version');
      ((t.versionInfo = {
        hasRealMergedData: !!(0, L.readUint8)(e),
        writerName: (0, L.readUnicodeString)(e),
        readerName: (0, L.readUnicodeString)(e),
        fileVersion: (0, L.readUint32)(e),
      }),
        (0, L.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.versionInfo;
      ((0, P.writeUint32)(e, 1),
        (0, P.writeUint8)(e, n.hasRealMergedData ? 1 : 0),
        (0, P.writeUnicodeString)(e, n.writerName),
        (0, P.writeUnicodeString)(e, n.readerName),
        (0, P.writeUint32)(e, n.fileVersion));
    }
  );
  je.MOCK_HANDLERS &&
    te(
      1058,
      e => e._ir1058 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1058', n()), (t._ir1058 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1058);
      }
    );
  te(
    7e3,
    e => e.imageReadyVariables !== void 0,
    (e, t, n) => {
      t.imageReadyVariables = Va(e, n());
    },
    (e, t) => {
      Ga(e, t.imageReadyVariables);
    }
  );
  te(
    7001,
    e => e.imageReadyDataSets !== void 0,
    (e, t, n) => {
      t.imageReadyDataSets = Va(e, n());
    },
    (e, t) => {
      Ga(e, t.imageReadyDataSets);
    }
  );
  te(
    1088,
    e => e.pathSelectionState !== void 0,
    (e, t, n) => {
      let i = (0, ae.readVersionAndDescriptor)(e);
      t.pathSelectionState = i.null;
    },
    (e, t) => {
      let n = { null: t.pathSelectionState };
      (0, ae.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  je.MOCK_HANDLERS &&
    te(
      1025,
      e => e._ir1025 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 1025', n()), (t._ir1025 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir1025);
      }
    );
  var Xu = (0, je.createEnum)('FrmD', 'auto', { auto: 'Auto', none: 'None', dispose: 'Disp' });
  te(
    4e3,
    e => e.animations !== void 0,
    (e, t, n) => {
      let i = (0, L.readSignature)(e);
      if (i === 'mani')
        ((0, L.checkSignature)(e, 'IRFR'),
          (0, L.readSection)(e, 1, r => {
            for (; r() > 0;) {
              (0, L.checkSignature)(e, '8BIM');
              let o = (0, L.readSignature)(e);
              (0, L.readSection)(e, 1, s => {
                if (o === 'AnDs') {
                  let a = (0, ae.readVersionAndDescriptor)(e);
                  t.animations = {
                    frames: a.FrIn.map(c => ({
                      id: c.FrID,
                      delay: (c.FrDl || 0) / 100,
                      dispose: c.FrDs ? Xu.decode(c.FrDs) : 'auto',
                    })),
                    animations: a.FSts.map(c => ({
                      id: c.FsID,
                      frames: c.FsFr,
                      repeats: c.LCnt,
                      activeFrame: c.AFrm || 0,
                    })),
                  };
                } else if (o === 'Roll') {
                  let a = (0, L.readBytes)(e, s());
                  e.logDevFeatures && e.log('#4000 Roll', a);
                } else e.logMissingFeatures && e.log('Unhandled subsection in #4000', o);
              });
            }
          }));
      else if (i === 'mopt') {
        let r = (0, L.readBytes)(e, n());
        e.logDevFeatures && e.log('#4000 mopt', r);
      } else e.logMissingFeatures && e.log('Unhandled key in #4000:', i);
    },
    (e, t) => {
      t.animations &&
        ((0, P.writeSignature)(e, 'mani'),
        (0, P.writeSignature)(e, 'IRFR'),
        (0, P.writeSection)(e, 1, () => {
          ((0, P.writeSignature)(e, '8BIM'),
            (0, P.writeSignature)(e, 'AnDs'),
            (0, P.writeSection)(e, 1, () => {
              let n = { FrIn: [], FSts: [] };
              for (let i = 0; i < t.animations.frames.length; i++) {
                let r = t.animations.frames[i],
                  o = { FrID: r.id };
                (r.delay && (o.FrDl = (r.delay * 100) | 0),
                  (o.FrDs = Xu.encode(r.dispose)),
                  n.FrIn.push(o));
              }
              for (let i = 0; i < t.animations.animations.length; i++) {
                let r = t.animations.animations[i],
                  o = { FsID: r.id, AFrm: r.activeFrame | 0, FsFr: r.frames, LCnt: r.repeats | 0 };
                n.FSts.push(o);
              }
              (0, ae.writeVersionAndDescriptor)(e, '', 'null', n);
            }));
        }));
    }
  );
  je.MOCK_HANDLERS &&
    te(
      4001,
      e => e._ir4001 !== void 0,
      (e, t, n) => {
        if (je.MOCK_HANDLERS) {
          (bt && console.log('image resource 4001', n()), (t._ir4001 = (0, L.readBytes)(e, n())));
          return;
        }
        let i = (0, L.readSignature)(e);
        if (i === 'mfri') {
          if ((0, L.readUint32)(e) !== 2) throw new Error('Invalid mfri version');
          let o = (0, L.readUint32)(e),
            s = (0, L.readBytes)(e, o);
          e.logDevFeatures && e.log('mfri', s);
        } else if (i === 'mset') {
          let r = (0, ae.readVersionAndDescriptor)(e);
          e.logDevFeatures && e.log('mset', r);
        } else e.logMissingFeatures && e.log('Unhandled key in #4001', i);
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir4001);
      }
    );
  je.MOCK_HANDLERS &&
    te(
      4002,
      e => e._ir4002 !== void 0,
      (e, t, n) => {
        (bt && console.log('image resource 4002', n()), (t._ir4002 = (0, L.readBytes)(e, n())));
      },
      (e, t) => {
        (0, P.writeBytes)(e, t._ir4002);
      }
    );
});
var wn = ge(Q => {
  'use strict';
  var zb =
    (Q && Q.__rest) ||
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
  Object.defineProperty(Q, '__esModule', { value: !0 });
  Q.supportedColorModes = void 0;
  Q.createReader = Bo;
  Q.warnOrThrow = To;
  Q.readUint8 = Ie;
  Q.peekUint8 = qu;
  Q.readInt16 = Sn;
  Q.readUint16 = me;
  Q.readUint16LE = Ju;
  Q.readInt32 = Xe;
  Q.readInt32LE = Gb;
  Q.readUint32 = Ae;
  Q.readFloat32 = $b;
  Q.readFloat64 = Xa;
  Q.readFixedPoint32 = Hb;
  Q.readFixedPointPath32 = Zb;
  Q.readBytes = Vt;
  Q.readSignature = fr;
  Q.validSignatureAt = Qu;
  Q.readPascalString = jo;
  Q.readUnicodeString = ed;
  Q.readUnicodeStringWithLength = td;
  Q.readUnicodeStringWithLengthLE = Xb;
  Q.readAsciiString = Wb;
  Q.skipBytes = Ce;
  Q.checkSignature = Ja;
  Q.readPsd = Yb;
  Q.readLayerInfo = id;
  Q.getCompositeImageData = rd;
  Q.getCompositeCanvas = t1;
  Q.getLayerImageData = od;
  Q.getLayerMaskImageData = sd;
  Q.getLayerRealMaskImageData = ad;
  Q.getLayerCanvas = n1;
  Q.getLayerMaskCanvas = i1;
  Q.getLayerRealMaskCanvas = r1;
  Q.decodeLayerPixels = o1;
  Q.readGlobalLayerMaskInfo = cd;
  Q.readAdditionalLayerInfo = Qa;
  Q.readDataZip = qa;
  Q.readDataRLE = xn;
  Q.readSection = Mt;
  Q.readColor = f1;
  Q.readPattern = u1;
  var Bb = La(),
    Ne = yn(),
    jb = Vo(),
    Nb = $a();
  Q.supportedColorModes = [0, 1, 3, 2];
  var Vb = [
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
  function Ro(e) {
    let t = e.width * e.height * 4;
    for (let n = 0; n < t; n += 4) {
      let i = e.data[n];
      ((e.data[n + 1] = i), (e.data[n + 2] = i));
    }
  }
  function Bo(e, t, n) {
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
  function To(e, t) {
    if (e.strict) throw new Error(t);
    e.debug && e.log(t);
  }
  function Ie(e) {
    return ((e.offset += 1), e.view.getUint8(e.offset - 1));
  }
  function qu(e) {
    return e.view.getUint8(e.offset);
  }
  function Sn(e) {
    return ((e.offset += 2), e.view.getInt16(e.offset - 2, !1));
  }
  function me(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !1));
  }
  function Ju(e) {
    return ((e.offset += 2), e.view.getUint16(e.offset - 2, !0));
  }
  function Xe(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !1));
  }
  function Gb(e) {
    return ((e.offset += 4), e.view.getInt32(e.offset - 4, !0));
  }
  function Ae(e) {
    return ((e.offset += 4), e.view.getUint32(e.offset - 4, !1));
  }
  function $b(e) {
    return ((e.offset += 4), e.view.getFloat32(e.offset - 4, !1));
  }
  function Xa(e) {
    return ((e.offset += 8), e.view.getFloat64(e.offset - 8, !1));
  }
  function Hb(e) {
    return Xe(e) / 65536;
  }
  function Zb(e) {
    return Xe(e) / (1 << 24);
  }
  function Vt(e, t) {
    let n = e.view.byteOffset + e.offset;
    if (((e.offset += t), n + t > e.view.buffer.byteLength)) {
      if ((To(e, 'Reading bytes exceeding buffer length'), t > 100 * 1024 * 1024))
        throw new Error('Reading past end of file');
      let i = new Uint8Array(t),
        r = Math.min(t, e.view.byteLength - n);
      return (r > 0 && i.set(new Uint8Array(e.view.buffer, n, r)), i);
    } else return new Uint8Array(e.view.buffer, n, t);
  }
  function fr(e) {
    return nd(e, 4);
  }
  function Qu(e, t) {
    let n =
      String.fromCharCode(e.view.getUint8(t)) +
      String.fromCharCode(e.view.getUint8(t + 1)) +
      String.fromCharCode(e.view.getUint8(t + 2)) +
      String.fromCharCode(e.view.getUint8(t + 3));
    return n == '8BIM' || n == '8B64';
  }
  function jo(e, t) {
    let n = Ie(e),
      i = n ? nd(e, n) : '';
    for (; ++n % t;) e.offset++;
    return i;
  }
  function ed(e) {
    let t = Ae(e);
    return td(e, t);
  }
  function td(e, t) {
    let n = '';
    for (; t--;) {
      let i = me(e);
      (i || t > 0) && (n += String.fromCharCode(i));
    }
    return n;
  }
  function Xb(e, t) {
    let n = '';
    for (; t--;) {
      let i = Ju(e);
      (i || t > 0) && (n += String.fromCharCode(i));
    }
    return n;
  }
  function Wb(e, t) {
    let n = '';
    for (; t--;) n += String.fromCharCode(Ie(e));
    return n;
  }
  function Ce(e, t) {
    e.offset += t;
  }
  function Ja(e, t, n) {
    let i = e.offset,
      r = fr(e);
    if (r !== t && r !== n) throw new Error(`Invalid signature: '${r}' at 0x${i.toString(16)}`);
  }
  function nd(e, t) {
    let n = Vt(e, t),
      i = '';
    for (let r = 0; r < n.length; r++) i += String.fromCharCode(n[r]);
    return i;
  }
  function Kb(e) {
    return e === '8BIM' || e === 'MeSa' || e === 'AgHg' || e === 'PHUT' || e === 'DCSR';
  }
  function Yb(e, t = {}) {
    var n;
    Ja(e, '8BPS');
    let i = me(e);
    if (i !== 1 && i !== 2) throw new Error(`Invalid PSD file version: ${i}`);
    Ce(e, 6);
    let r = me(e),
      o = Ae(e),
      s = Ae(e),
      a = me(e),
      c = me(e),
      l = i === 1 ? 3e4 : 3e5;
    if (s > l || o > l) throw new Error(`Invalid size: ${s}x${o}`);
    if (r > 16) throw new Error(`Invalid channel count: ${r}`);
    if (![1, 8, 16, 32].includes(a)) throw new Error(`Invalid bitsPerChannel: ${a}`);
    if (Q.supportedColorModes.indexOf(c) === -1)
      throw new Error(`Color mode not supported: ${(n = Vb[c]) !== null && n !== void 0 ? n : c}`);
    let f = { width: s, height: o, channels: r, bitsPerChannel: a, colorMode: c };
    (Object.assign(e, t),
      (e.large = i === 2),
      (e.globalAlpha = !1),
      'totalMemoryLimit' in e || (e.totalMemoryLimit = 2 * 1024 * 1024 * 1024),
      Mt(e, 1, g => {
        if (g()) {
          if (c === 2) {
            if (g() != 768) throw new Error('Invalid color palette size');
            f.palette = [];
            for (let w = 0; w < 256; w++) f.palette.push({ r: Ie(e), g: 0, b: 0 });
            for (let w = 0; w < 256; w++) f.palette[w].g = Ie(e);
            for (let w = 0; w < 256; w++) f.palette[w].b = Ie(e);
          }
          Ce(e, g());
        }
      }));
    let d = {};
    Mt(e, 1, g => {
      for (; g() > 0;) {
        fd(e, Kb);
        let w = me(e);
        (jo(e, 2),
          Mt(e, 2, y => {
            let b = Nb.resourceHandlersMap[w],
              I = w === 1036 && !!e.skipThumbnail;
            if (b && !I)
              try {
                b.read(e, d, y);
              } catch (O) {
                if (e.throwForMissingFeatures) throw O;
                Ce(e, y());
              }
            else Ce(e, y());
          }));
      }
    });
    let { layersGroup: u, layerGroupsEnabledId: h } = d,
      p = zb(d, ['layersGroup', 'layerGroupsEnabledId']);
    (Object.keys(p).length && (f.imageResources = p),
      Mt(
        e,
        1,
        g => {
          if (
            (Mt(
              e,
              2,
              w => {
                (id(e, f, d), Ce(e, w()));
              },
              void 0,
              e.large
            ),
            g() > 0)
          ) {
            let w = cd(e);
            w && (f.globalLayerMaskInfo = w);
          } else Ce(e, g());
          for (; g() > 0;) {
            for (; g() && qu(e) === 0;) Ce(e, 1);
            g() >= 12 ? Qa(e, f, f, d) : Ce(e, g());
          }
        },
        void 0,
        e.large
      ));
    let v = f.children && f.children.length;
    if (!(e.skipCompositeImageData && (e.skipLayerImageData || v)))
      if (e.useRawData)
        f.rawCompositeData = new Uint8Array(e.view.buffer, e.view.byteOffset + e.offset);
      else {
        let g = ud(e, f);
        e.useImageData ? (f.imageData = g) : (f.canvas = (0, Ne.imageDataToCanvas)(g));
      }
    return f;
  }
  function id(e, t, n) {
    var i, r;
    let { layersGroup: o = [], layerGroupsEnabledId: s = [] } = n,
      a = Sn(e);
    a < 0 && ((e.globalAlpha = !0), (a = -a));
    let c = [],
      l = [];
    for (let d = 0; d < a; d++) {
      let { layer: u, channels: h } = qb(e, t, n);
      (o[d] !== void 0 && (u.linkGroup = o[d]),
        s[d] !== void 0 && (u.linkGroupEnabled = !!s[d]),
        c.push(u),
        l.push(h));
    }
    for (let d = 0; d < a; d++) e1(e, t, c[d], l[d]);
    t.children || (t.children = []);
    let f = [t];
    for (let d = c.length - 1; d >= 0; d--) {
      let u = c[d],
        h = u.sectionDivider ? u.sectionDivider.type : 0;
      h === 1 || h === 2
        ? ((u.opened = h === 1),
          (u.children = []),
          !((i = u.sectionDivider) === null || i === void 0) &&
            i.key &&
            (u.blendMode =
              (r = Ne.toBlendMode[u.sectionDivider.key]) !== null && r !== void 0
                ? r
                : u.blendMode),
          f[f.length - 1].children.unshift(u),
          f.push(u))
        : h === 3
          ? f.pop()
          : f[f.length - 1].children.unshift(u);
    }
  }
  function qb(e, t, n) {
    let i = {};
    if (((i.top = Xe(e)), (i.left = Xe(e)), (i.bottom = Xe(e)), (i.right = Xe(e)), !Wa(i, e)))
      throw new Error('Invalid layer size');
    let r = me(e),
      o = [];
    for (let c = 0; c < r; c++) {
      let l = Sn(e),
        f = Ae(e);
      if (e.large) {
        if (f !== 0) throw new Error('Sizes larger than 4GB are not supported');
        f = Ae(e);
      }
      o.push({ id: l, length: f });
    }
    Ja(e, '8BIM');
    let s = fr(e);
    if (!Ne.toBlendMode[s]) throw new Error(`Invalid blend mode: '${s}'`);
    ((i.blendMode = Ne.toBlendMode[s]), (i.opacity = Ie(e) / 255), (i.clipping = Ie(e) === 1));
    let a = Ie(e);
    return (
      (i.transparencyProtected = (a & 1) !== 0),
      (i.hidden = (a & 2) !== 0),
      a & 32 && (i.effectsOpen = !0),
      Ce(e, 1),
      Mt(e, 1, c => {
        Jb(e, i);
        let l = Qb(e);
        for (l && (i.blendingRanges = l), i.name = jo(e, 1); c() > 4 && !Qu(e, e.offset);)
          e.offset++;
        for (; c() >= 12;) Qa(e, i, t, n);
        Ce(e, c());
      }),
      { layer: i, channels: o }
    );
  }
  function Wa(e, t) {
    let n = (e.right || 0) - (e.left || 0),
      i = (e.bottom || 0) - (e.top || 0),
      r = t.large ? 3e5 : 3e4;
    return n >= 0 && i >= 0 && n <= r && i <= r;
  }
  function Jb(e, t) {
    return Mt(e, 1, n => {
      if (!n()) return;
      let i = {};
      if (
        ((t.mask = i),
        (i.top = Xe(e)),
        (i.left = Xe(e)),
        (i.bottom = Xe(e)),
        (i.right = Xe(e)),
        !Wa(i, e))
      )
        throw new Error('Invalid mask size');
      i.defaultColor = Ie(e);
      let r = Ie(e);
      if (
        ((i.positionRelativeToLayer = (r & 1) !== 0),
        (i.disabled = (r & 2) !== 0),
        (i.fromVectorData = (r & 8) !== 0),
        n() >= 18)
      ) {
        let o = {};
        t.realMask = o;
        let s = Ie(e);
        if (
          ((o.positionRelativeToLayer = (s & 1) !== 0),
          (o.disabled = (s & 2) !== 0),
          (o.fromVectorData = (s & 8) !== 0),
          (o.defaultColor = Ie(e)),
          (o.top = Xe(e)),
          (o.left = Xe(e)),
          (o.bottom = Xe(e)),
          (o.right = Xe(e)),
          !Wa(o, e))
        )
          throw new Error('Invalid realMask size');
      }
      if (r & 16) {
        let o = Ie(e);
        (o & 1 && (i.userMaskDensity = Ie(e) / 255),
          o & 2 && (i.userMaskFeather = Xa(e)),
          o & 4 && (i.vectorMaskDensity = Ie(e) / 255),
          o & 8 && (i.vectorMaskFeather = Xa(e)));
      }
      Ce(e, n());
    });
  }
  function Uo(e) {
    return [Ie(e), Ie(e), Ie(e), Ie(e)];
  }
  function Qb(e) {
    return Mt(e, 1, t => {
      let n = Uo(e),
        i = Uo(e),
        r = [];
      for (; t() > 0;) {
        let o = Uo(e),
          s = Uo(e);
        r.push({ sourceRange: o, destRange: s });
      }
      return { compositeGrayBlendSource: n, compositeGraphBlendDestinationRange: i, ranges: r };
    });
  }
  function e1(e, t, n, i) {
    if (e.skipLayerImageData) return;
    let { colorMode: r = 3, bitsPerChannel: o = 8 } = t;
    n.rawData = { colorMode: r, bitsPerChannel: o, channels: [], large: e.large };
    for (let s of i) {
      let a = e.offset,
        c = 0,
        l;
      if (s.length === 1) throw new Error('Invalid channel length');
      if (s.length) {
        if (
          ((c = me(e)),
          c > 3 && ((e.offset -= 1), (c = me(e))),
          c > 3 && ((e.offset -= 3), (c = me(e))),
          c > 3)
        )
          throw new Error(`Invalid compression: ${c}`);
        s.length > 2 && (l = Vt(e, s.length - 2));
      }
      ((e.offset = a + s.length), n.rawData.channels.push({ id: s.id, compression: c, data: l }));
    }
    e.useRawData || ld(n, e);
  }
  function Wu({ data: e }, t) {
    let n = e instanceof Float32Array ? 1 : e instanceof Uint16Array ? 65535 : 255,
      i = (t ? 4 : 3) | 0,
      r = e.length | 0,
      o = (t ? 5 : 4) | 0;
    for (let s = i; s < r; s = (s + o) | 0) e[s] = n;
  }
  function rd(e) {
    let t = e.rawCompositeData;
    if (!t) return;
    let n = Bo(t.buffer, t.byteOffset, t.byteLength);
    return ud(n, e);
  }
  function t1(e) {
    return No(rd(e));
  }
  function od(e) {
    return wi(e, lt.Layer, !1, void 0);
  }
  function sd(e) {
    return wi(e, lt.Mask, !1, void 0);
  }
  function ad(e) {
    return wi(e, lt.RealMask, !1, void 0);
  }
  function n1(e) {
    return No(od(e));
  }
  function i1(e) {
    return No(sd(e));
  }
  function r1(e) {
    return No(ad(e));
  }
  function No(e) {
    return e && (0, Ne.imageDataToCanvas)(e);
  }
  function Ha(e, t, n) {
    t && (n ? (e.imageData = t) : (e.canvas = (0, Ne.imageDataToCanvas)(t)));
  }
  function o1(e, t) {
    ld(e, { useImageData: t });
  }
  function ld(e, t) {
    var n, i, r;
    let { throwForMissingFeatures: o, useImageData: s } = t,
      a = wi(e, lt.Layer, o, t.totalMemoryLimit);
    if (
      (Ha(e, a, s),
      t.totalMemoryLimit !== void 0 &&
        (t.totalMemoryLimit -= (n = a?.data.byteLength) !== null && n !== void 0 ? n : 0),
      e.mask)
    ) {
      let c = wi(e, lt.Mask, o, t.totalMemoryLimit);
      (Ha(e.mask, c, s),
        t.totalMemoryLimit !== void 0 &&
          (t.totalMemoryLimit -= (i = c?.data.byteLength) !== null && i !== void 0 ? i : 0));
    }
    if (e.realMask) {
      let c = wi(e, lt.RealMask, o, t.totalMemoryLimit);
      (Ha(e.realMask, c, s),
        t.totalMemoryLimit !== void 0 &&
          (t.totalMemoryLimit -= (r = c?.data.byteLength) !== null && r !== void 0 ? r : 0));
    }
    delete e.rawData;
  }
  var lt;
  (function (e) {
    ((e[(e.Layer = 0)] = 'Layer'), (e[(e.Mask = 1)] = 'Mask'), (e[(e.RealMask = 2)] = 'RealMask'));
  })(lt || (lt = {}));
  function wi(e, t, n, i) {
    if (!e.rawData) return;
    let { colorMode: r, bitsPerChannel: o, channels: s, large: a } = e.rawData,
      c = Math.max(0, (e.right || 0) - (e.left || 0)),
      l = Math.max(0, (e.bottom || 0) - (e.top || 0)),
      f = r === 4,
      d,
      u,
      h = !1;
    if (c && l && t === lt.Layer)
      if (f) {
        if (o !== 8) throw new Error('bitsPerChannel Not supproted');
        d = { width: c, height: l, data: new Uint8ClampedArray(c * l * 5) };
      } else d = Ka(c, l, o, 4, i);
    Ne.RAW_IMAGE_DATA && ((e.imageDataRaw = []), (e.imageDataRawCompression = []));
    for (let { id: p, compression: v, data: m } of s) {
      if (!m) continue;
      let g = Bo(m.buffer, m.byteOffset, m.byteLength);
      if (p === -2 || p === -3) {
        if ((p === -2 && t !== lt.Mask) || (p === -3 && t !== lt.RealMask)) continue;
        let w = p === -2 ? e.mask : e.realMask;
        if (!w) throw new Error(`Missing layer ${p === -2 ? 'mask' : 'real mask'} data`);
        let y = Math.max(0, (w.right || 0) - (w.left || 0)),
          b = Math.max(0, (w.bottom || 0) - (w.top || 0));
        y &&
          b &&
          ((u = Ka(y, b, o, 4, i)),
          Ku(g, m.byteLength, u, v, y, b, o, 0, a, 4),
          Ne.RAW_IMAGE_DATA &&
            (p === -2
              ? ((e.maskDataRawCompression = v), (e.maskDataRaw = m))
              : ((e.realMaskDataRawCompression = v), (e.realMaskDataRaw = m))),
          Ro(u),
          Wu(u, !1));
      } else {
        if (t !== lt.Layer) continue;
        let w = (0, Ne.offsetForChannel)(p, f),
          y = d;
        if (w < 0 && ((y = void 0), n)) throw new Error(`Channel not supported: ${p}`);
        (Ku(g, m.byteLength, y, v, c, l, o, w, a, f ? 5 : 4),
          Ne.RAW_IMAGE_DATA && ((e.imageDataRawCompression[p] = v), (e.imageDataRaw[p] = m)),
          y && r === 1 && Ro(y));
      }
      p === -1 && (h = !0);
    }
    if (d && (h || Wu(d, f), f)) {
      let p = d;
      ((d = (0, Ne.createImageData)(p.width, p.height)), dd(p, d, !1));
    }
    return t === lt.Layer ? d : u;
  }
  function Ku(e, t, n, i, r, o, s, a, c, l) {
    if (t)
      if (i === 0) {
        t !== r * o * Math.floor(s / 8) &&
          e.log(`Invalid length (${t}, ${r * o * Math.floor(s / 8)})`);
        let f = Vt(e, t);
        pd(f, n, s, l, a);
      } else if (i === 1) xn(e, n, r, o, s, l, [a], c);
      else if (i === 2) {
        let f = Vt(e, t);
        qa(f, n, r, o, s, l, a, !1);
      } else if (i === 3) {
        let f = Vt(e, t);
        qa(f, n, r, o, s, l, a, !0);
      } else throw new Error(`Invalid Compression type: ${i}`);
  }
  function cd(e) {
    return Mt(e, 1, t => {
      if (!t()) return;
      let n = me(e),
        i = me(e),
        r = me(e),
        o = me(e),
        s = me(e),
        a = me(e) / 255,
        c = Ie(e);
      return (
        Ce(e, t()),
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
  var s1 = [0, 1, -1, 2, -2, 3, -3, 4, -4];
  function fd(e, t) {
    let n = e.offset,
      i = '';
    for (let r of s1) {
      try {
        ((e.offset = n + r), (i = fr(e)));
      } catch {}
      if (t(i)) break;
    }
    if (!t(i)) throw new Error(`Invalid signature: '${i}' at 0x${n.toString(16)}`);
    return i;
  }
  function a1(e) {
    return e === '8BIM' || e === '8B64';
  }
  function Qa(e, t, n, i) {
    let r = fd(e, a1),
      o = fr(e),
      s = r === '8B64' || (e.large && Ne.largeAdditionalInfoKeys.indexOf(o) !== -1);
    Mt(
      e,
      2,
      a => {
        let c = jb.infoHandlersMap[o];
        if (c)
          try {
            c.read(e, t, a, n, i);
          } catch (l) {
            if (e.throwForMissingFeatures) throw l;
          }
        else (e.logMissingFeatures && e.log(`Unhandled additional info: ${o}`), Ce(e, a()));
        a() &&
          (e.logMissingFeatures && e.log(`Unread ${a()} bytes left for additional info: ${o}`),
          Ce(e, a()));
      },
      !1,
      s
    );
  }
  function Ka(e, t, n, i, r) {
    let o = e * t * i * Math.max(1, n / 8);
    if (r !== void 0 && o > r) throw new Error('Exceeded memory limit');
    if (n === 1 || n === 8)
      return i === 4
        ? (0, Ne.createImageData)(e, t)
        : { width: e, height: t, data: new Uint8ClampedArray(e * t * i) };
    if (n === 16) return { width: e, height: t, data: new Uint16Array(e * t * i) };
    if (n === 32) return { width: e, height: t, data: new Float32Array(e * t * i) };
    throw new Error(`Invalid bitDepth (${n})`);
  }
  function ud(e, t) {
    var n;
    let i = me(e),
      r = (n = t.bitsPerChannel) !== null && n !== void 0 ? n : 8;
    if (Q.supportedColorModes.indexOf(t.colorMode) === -1)
      throw new Error(`Color mode not supported: ${t.colorMode}`);
    if (i !== 0 && i !== 1) throw new Error(`Compression type not supported: ${i}`);
    let o = Ka(t.width, t.height, r, 4, e.totalMemoryLimit);
    switch (
      (e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit -= o.data.byteLength),
      (0, Ne.resetImageData)(o),
      t.colorMode)
    ) {
      case 0: {
        if (r !== 1) throw new Error('Invalid bitsPerChannel for bitmap color mode');
        let s;
        if (i === 0) s = Vt(e, Math.ceil(t.width / 8) * t.height);
        else if (i === 1)
          ((s = new Uint8Array(t.width * t.height)),
            xn(
              e,
              { data: s, width: t.width, height: t.height },
              t.width,
              t.height,
              8,
              1,
              [0],
              e.large
            ));
        else throw new Error(`Compression not supported: ${i}`);
        (0, Ne.decodeBitmap)(s, o.data, t.width, t.height);
        break;
      }
      case 3:
      case 1: {
        let s = t.colorMode === 1 ? [0] : [0, 1, 2];
        if (t.channels && t.channels > 3) for (let a = 3; a < t.channels; a++) s.push(a);
        else e.globalAlpha && s.push(3);
        if (i === 0)
          for (let a = 0; a < s.length; a++) {
            let c = Vt(e, t.width * t.height * Math.floor(r / 8));
            pd(c, o, r, 4, s[a]);
          }
        else if (i === 1) {
          let a = e.offset;
          (xn(e, o, t.width, t.height, r, 4, s, e.large),
            Ne.RAW_IMAGE_DATA &&
              (t.imageDataRaw = new Uint8Array(
                e.view.buffer,
                e.view.byteOffset + a,
                e.offset - a
              )));
        } else throw new Error(`Compression not supported: ${i}`);
        t.colorMode === 1 && Ro(o);
        break;
      }
      case 2: {
        if (r !== 8) throw new Error('bitsPerChannel Not supproted');
        if (t.channels !== 1) throw new Error('Invalid channel count');
        if (!t.palette) throw new Error('Missing color palette');
        if (i === 0) throw new Error(`Compression not supported: ${i}`);
        if (i === 1) {
          let s = { width: o.width, height: o.height, data: new Uint8Array(o.width * o.height) };
          (xn(e, s, t.width, t.height, r, 1, [0], e.large), l1(s, o, t.palette));
        } else throw new Error(`Compression not supported: ${i}`);
        break;
      }
      case 4: {
        if (r !== 8) throw new Error('bitsPerChannel Not supproted');
        if (t.channels !== 4) throw new Error('Invalid channel count');
        let s = [0, 1, 2, 3];
        if ((e.globalAlpha && s.push(4), i === 0))
          throw new Error(`Compression not supported: ${i}`);
        if (i === 1) {
          let a = {
              width: o.width,
              height: o.height,
              data: new Uint8Array(o.width * o.height * 5),
            },
            c = e.offset;
          (xn(e, a, t.width, t.height, r, 5, s, e.large),
            dd(a, o, !0),
            Ne.RAW_IMAGE_DATA &&
              (t.imageDataRaw = new Uint8Array(
                e.view.buffer,
                e.view.byteOffset + c,
                e.offset - c
              )));
        } else throw new Error(`Compression not supported: ${i}`);
        break;
      }
      default:
        throw new Error(`Color mode not supported: ${t.colorMode}`);
    }
    if (e.globalAlpha) {
      if (t.bitsPerChannel !== 8) throw new Error('bitsPerChannel Not supproted');
      let s = o.data,
        a = o.width * o.height * 4;
      for (let c = 0; c < a; c += 4) {
        let l = s[c + 3];
        if (l != 0 && l != 255) {
          let d = 1 / (l / 255),
            u = 255 * (1 - d);
          ((s[c + 0] = s[c + 0] * d + u),
            (s[c + 1] = s[c + 1] * d + u),
            (s[c + 2] = s[c + 2] * d + u));
        }
      }
    }
    return o;
  }
  function dd(e, t, n) {
    let i = t.width * t.height * 4,
      r = e.data,
      o = t.data;
    for (let s = 0, a = 0; a < i; s += 5, a += 4) {
      let c = r[s],
        l = r[s + 1],
        f = r[s + 2],
        d = r[s + 3];
      ((o[a] = (((c * d) | 0) / 255) | 0),
        (o[a + 1] = (((l * d) | 0) / 255) | 0),
        (o[a + 2] = (((f * d) | 0) / 255) | 0),
        (o[a + 3] = n ? 255 - r[s + 4] : r[s + 4]));
    }
  }
  function l1(e, t, n) {
    let i = e.width * e.height,
      r = e.data,
      o = t.data;
    for (let s = 0, a = 0; s < i; s++, a += 4) {
      let c = n[r[s]];
      ((o[a + 0] = c.r), (o[a + 1] = c.g), (o[a + 2] = c.b), (o[a + 3] = 255));
    }
  }
  function c1(e, t) {
    if (e.byteLength / e.length !== t.byteLength / t.length) throw new Error('Invalid array types');
  }
  function hd(e, t) {
    if (t === 8) return e;
    if (t === 16) {
      for (let n = 0; n < e.byteLength; n += 2) {
        let i = e[n];
        ((e[n] = e[n + 1]), (e[n + 1] = i));
      }
      if (e.byteOffset % 2) {
        let n = new Uint16Array(e.byteLength / 2);
        return (new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(e), n);
      } else return new Uint16Array(e.buffer, e.byteOffset, e.byteLength / 2);
    } else if (t === 32)
      if (e.byteOffset % 4) {
        let n = new Float32Array(e.byteLength / 4);
        return (new Uint8Array(n.buffer, n.byteOffset, n.byteLength).set(e), n);
      } else return new Float32Array(e.buffer, e.byteOffset, e.byteLength / 4);
    else throw new Error(`Invalid bitDepth (${t})`);
  }
  function Ya(e, t, n, i) {
    c1(e.data, t);
    let r = e.width * e.height,
      o = e.data;
    for (let s = 0, a = n | 0; s < r; s++, a = (a + i) | 0) o[a] = t[s];
  }
  function pd(e, t, n, i, r) {
    if (n == 32)
      for (let s = 0; s < e.byteLength; s += 4) {
        let a = e[s + 0],
          c = e[s + 1],
          l = e[s + 2],
          f = e[s + 3];
        ((e[s + 0] = f), (e[s + 1] = l), (e[s + 2] = c), (e[s + 3] = a));
      }
    let o = hd(e, n);
    t && r < i && Ya(t, o, r, i);
  }
  function Za(e, t, n, i) {
    for (let r = 0; r < n; r++) {
      let o = r * t;
      for (let s = 1, a = o + 1; s < t; s++, a++) e[a] = (e[a - 1] + e[a]) % i;
    }
  }
  function qa(e, t, n, i, r, o, s, a) {
    let c = (0, Bb.inflate)(e);
    if (t && s < o) {
      let l = hd(c, r);
      if (r === 8) (a && Za(c, n, i, 256), Ya(t, c, s, o));
      else if (r === 16) (a && Za(l, n, i, 65536), Ya(t, l, s, o));
      else if (r === 32) {
        a && Za(c, n * 4, i, 256);
        let f = s,
          d = new Uint32Array(t.data.buffer, t.data.byteOffset, t.data.length);
        for (let u = 0; u < i; u++) {
          let h = n * 4 * u;
          for (let p = 0; p < n; p++, h++, f += o) {
            let v = h + n,
              m = v + n,
              g = m + n;
            d[f] = ((c[h] << 24) | (c[v] << 16) | (c[m] << 8) | c[g]) >>> 0;
          }
        }
      } else throw new Error('Invalid bitDepth');
    }
  }
  function xn(e, t, n, i, r, o, s, a) {
    let c = t && t.data,
      l;
    if (a) {
      (zo(e, s.length * i * 4), (l = new Uint32Array(s.length * i)));
      for (let d = 0, u = 0; d < s.length; d++) for (let h = 0; h < i; h++, u++) l[u] = Ae(e);
    } else {
      (zo(e, s.length * i * 2), (l = new Uint16Array(s.length * i)));
      for (let d = 0, u = 0; d < s.length; d++) for (let h = 0; h < i; h++, u++) l[u] = me(e);
    }
    let f = (o - 1) | 0;
    for (let d = 0, u = 0; d < s.length; d++) {
      let h = s[d] | 0,
        p = d > f || h > f;
      if (!c || p) for (let v = 0; v < i; v++, u++) Ce(e, l[u]);
      else
        for (let v = 0, m = h | 0; v < i; v++, u++) {
          let g = l[u],
            w = Vt(e, g);
          for (let y = 0, b = 0; y < g; y++) {
            let I = w[y];
            if (I > 128) {
              let O = w[++y];
              I = (256 - I) | 0;
              for (let S = 0; S <= I && b < n; S = (S + 1) | 0, b = (b + 1) | 0)
                ((c[m] = O), (m = (m + o) | 0));
            } else if (I < 128)
              for (let O = 0; O <= I && b < n; O = (O + 1) | 0, b = (b + 1) | 0)
                ((c[m] = w[++y]), (m = (m + o) | 0));
          }
        }
    }
    _d(e, l.byteLength);
  }
  function Mt(e, t, n, i = !0, r = !1) {
    let o = Ae(e);
    if (r) {
      if (o !== 0) throw new Error('Sizes larger than 4GB are not supported');
      o = Ae(e);
    }
    if (o <= 0 && i) return;
    let s = e.offset + o;
    if (s > e.view.byteLength) throw new Error('Section exceeds file size');
    let a = n(() => s - e.offset);
    for (
      e.offset !== s &&
      (e.offset > s ? To(e, 'Exceeded section limits') : To(e, 'Unread section data'));
      o % t;
    )
      (o++, s++);
    return ((e.offset = s), a);
  }
  function f1(e) {
    switch (me(e)) {
      case 0: {
        let n = me(e) / 257,
          i = me(e) / 257,
          r = me(e) / 257;
        return (Ce(e, 2), { r: n, g: i, b: r });
      }
      case 1: {
        let n = me(e) / 65535,
          i = me(e) / 65535,
          r = me(e) / 65535;
        return (Ce(e, 2), { h: n, s: i, b: r });
      }
      case 2: {
        let n = me(e) / 257,
          i = me(e) / 257,
          r = me(e) / 257,
          o = me(e) / 257;
        return { c: n, m: i, y: r, k: o };
      }
      case 7: {
        let n = Sn(e) / 1e4,
          i = Sn(e),
          r = Sn(e),
          o = i < 0 ? i / 12800 : i / 12700,
          s = r < 0 ? r / 12800 : r / 12700;
        return (Ce(e, 2), { l: n, a: o, b: s });
      }
      case 8: {
        let n = (me(e) * 255) / 1e4;
        return (Ce(e, 6), { k: n });
      }
      default:
        throw new Error('Invalid color space');
    }
  }
  function u1(e) {
    let t = Ae(e);
    for (; t % 4;) t++;
    let n = e.offset + t,
      i = Ae(e);
    if (i !== 1) throw new Error(`Invalid pattern version: ${i}`);
    let r = Ae(e),
      o = Sn(e),
      s = Sn(e);
    if (r !== 3 && r !== 1 && r !== 2) throw new Error(`Unsupported pattern color mode: ${r}`);
    let a = ed(e),
      c = jo(e, 1),
      l = [];
    if (r === 2) {
      for (let b = 0; b < 256; b++) l.push({ r: Ie(e), g: Ie(e), b: Ie(e) });
      Ce(e, 4);
    }
    let f = Ae(e);
    if (f !== 3) throw new Error(`Invalid pattern VMAL version: ${f}`);
    Ae(e);
    let d = Ae(e),
      u = Ae(e),
      h = Ae(e),
      p = Ae(e),
      v = Ae(e),
      m = p - u,
      g = h - d,
      w = m * g * 4;
    zo(e, w);
    let y = new Uint8Array(w);
    for (let b = 3; b < y.byteLength; b += 4) y[b] = 255;
    for (let b = 0, I = 0; b < v + 2; b++) {
      if (!Ae(e)) continue;
      let S = Ae(e),
        F = Ae(e),
        M = Ae(e),
        E = Ae(e),
        C = Ae(e),
        N = Ae(e),
        j = me(e),
        Z = Ie(e),
        T = S - 23,
        H = Vt(e, T);
      if (F !== 8 || j !== 8) throw new Error('16bit pixel depth not supported for patterns');
      let X = N - E,
        fe = C - M,
        J = E - u,
        z = M - d;
      if (Z === 0) {
        if (r === 3 && I < 3)
          for (let U = 0; U < fe; U++)
            for (let B = 0; B < X; B++) {
              let V = B + U * X,
                K = (J + B + (U + z) * m) * 4;
              y[K + I] = H[V];
            }
        else if (r === 1 && I < 1)
          for (let U = 0; U < fe; U++)
            for (let B = 0; B < X; B++) {
              let V = B + U * X,
                K = (J + B + (U + z) * m) * 4,
                ie = H[V];
              ((y[K + 0] = ie), (y[K + 1] = ie), (y[K + 2] = ie));
            }
        else if (r === 2)
          for (let U = 0; U < fe; U++)
            for (let B = 0; B < X; B++) {
              let V = B + U * X,
                K = (J + B + (U + z) * m) * 4,
                ie = H[V],
                W = l[ie];
              ((y[K + 0] = W.r), (y[K + 1] = W.g), (y[K + 2] = W.b));
            }
        else if (e.throwForMissingFeatures) throw new Error('Invalid color pattern');
      } else if (Z === 1) {
        zo(e, X * fe);
        let U = { data: y, width: m, height: g },
          B = { data: new Uint8Array(X * fe), width: X, height: fe },
          V = Bo(H.buffer, H.byteOffset, H.byteLength);
        if (
          (r === 3 && I < 3 && (xn(V, B, X, fe, 8, 1, [0], !1), Yu(B, U, J, z, I)),
          r === 1 && I < 1 && (xn(V, B, X, fe, 8, 1, [0], !1), Yu(B, U, J, z, 0), Ro(U)),
          r === 2)
        )
          throw new Error('Indexed pattern color mode not implemented');
        _d(e, X * fe);
      } else throw new Error('Invalid pattern compression mode');
      I++;
    }
    return (
      (e.offset = n),
      { id: c, name: a, x: o, y: s, bounds: { x: u, y: d, w: m, h: g }, data: y }
    );
  }
  function Yu(e, t, n, i, r) {
    let o = e.width,
      s = e.height,
      a = t.width;
    for (let c = 0; c < s; c++)
      for (let l = 0; l < o; l++) {
        let f = l + c * o,
          d = (n + l + (c + i) * a) * 4,
          u = e.data[f];
        t.data[d + r] = u;
      }
  }
  function zo(e, t) {
    if (e.totalMemoryLimit !== void 0) {
      if (e.totalMemoryLimit < t) throw new Error('Exceeded memory limit');
      e.totalMemoryLimit -= t;
    }
  }
  function _d(e, t) {
    e.totalMemoryLimit !== void 0 && (e.totalMemoryLimit += t);
  }
});
var yd = ge(Go => {
  'use strict';
  Object.defineProperty(Go, '__esModule', { value: !0 });
  Go.readEffects = d1;
  Go.writeEffects = h1;
  var md = yn(),
    Y = wn(),
    $ = yi(),
    bd = [void 0, 'outer bevel', 'inner bevel', 'emboss', 'pillow emboss', 'stroke emboss'];
  function vi(e) {
    return ((0, Y.checkSignature)(e, '8BIM'), md.toBlendMode[(0, Y.readSignature)(e)] || 'normal');
  }
  function Si(e, t) {
    ((0, $.writeSignature)(e, '8BIM'), (0, $.writeSignature)(e, md.fromBlendMode[t] || 'norm'));
  }
  function xi(e) {
    return (0, Y.readUint8)(e) / 255;
  }
  function ki(e, t) {
    (0, $.writeUint8)(e, Math.round(t * 255) | 0);
  }
  function d1(e) {
    let t = (0, Y.readUint16)(e);
    if (t !== 0) throw new Error(`Invalid effects layer version: ${t}`);
    let n = (0, Y.readUint16)(e),
      i = {};
    for (let r = 0; r < n; r++) {
      (0, Y.checkSignature)(e, '8BIM');
      let o = (0, Y.readSignature)(e);
      switch (o) {
        case 'cmnS': {
          let s = (0, Y.readUint32)(e),
            a = (0, Y.readUint32)(e),
            c = !!(0, Y.readUint8)(e);
          if (((0, Y.skipBytes)(e, 2), s !== 7 || a !== 0 || !c))
            throw new Error('Invalid effects common state');
          break;
        }
        case 'dsdw':
        case 'isdw': {
          let s = (0, Y.readUint32)(e),
            a = (0, Y.readUint32)(e);
          if (s !== 41 && s !== 51) throw new Error(`Invalid shadow size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid shadow version: ${a}`);
          let c = (0, Y.readFixedPoint32)(e);
          (0, Y.readFixedPoint32)(e);
          let l = (0, Y.readFixedPoint32)(e),
            f = (0, Y.readFixedPoint32)(e),
            d = (0, Y.readColor)(e),
            u = vi(e),
            h = !!(0, Y.readUint8)(e),
            p = !!(0, Y.readUint8)(e),
            v = xi(e);
          s >= 51 && (0, Y.readColor)(e);
          let m = {
            size: { units: 'Pixels', value: c },
            distance: { units: 'Pixels', value: f },
            angle: l,
            color: d,
            blendMode: u,
            enabled: h,
            useGlobalLight: p,
            opacity: v,
          };
          o === 'dsdw' ? (i.dropShadow = [m]) : (i.innerShadow = [m]);
          break;
        }
        case 'oglw': {
          let s = (0, Y.readUint32)(e),
            a = (0, Y.readUint32)(e);
          if (s !== 32 && s !== 42) throw new Error(`Invalid outer glow size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid outer glow version: ${a}`);
          let c = (0, Y.readFixedPoint32)(e);
          (0, Y.readFixedPoint32)(e);
          let l = (0, Y.readColor)(e),
            f = vi(e),
            d = !!(0, Y.readUint8)(e),
            u = xi(e);
          (s >= 42 && (0, Y.readColor)(e),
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
          let s = (0, Y.readUint32)(e),
            a = (0, Y.readUint32)(e);
          if (s !== 32 && s !== 43) throw new Error(`Invalid inner glow size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid inner glow version: ${a}`);
          let c = (0, Y.readFixedPoint32)(e);
          (0, Y.readFixedPoint32)(e);
          let l = (0, Y.readColor)(e),
            f = vi(e),
            d = !!(0, Y.readUint8)(e),
            u = xi(e);
          (s >= 43 && ((0, Y.readUint8)(e), (0, Y.readColor)(e)),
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
          let s = (0, Y.readUint32)(e),
            a = (0, Y.readUint32)(e);
          if (s !== 58 && s !== 78) throw new Error(`Invalid bevel size: ${s}`);
          if (a !== 0 && a !== 2) throw new Error(`Invalid bevel version: ${a}`);
          let c = (0, Y.readFixedPoint32)(e),
            l = (0, Y.readFixedPoint32)(e),
            f = (0, Y.readFixedPoint32)(e),
            d = vi(e),
            u = vi(e),
            h = (0, Y.readColor)(e),
            p = (0, Y.readColor)(e),
            v = bd[(0, Y.readUint8)(e)] || 'inner bevel',
            m = xi(e),
            g = xi(e),
            w = !!(0, Y.readUint8)(e),
            y = !!(0, Y.readUint8)(e),
            b = (0, Y.readUint8)(e) ? 'down' : 'up';
          (s >= 78 && ((0, Y.readColor)(e), (0, Y.readColor)(e)),
            (i.bevel = {
              size: { units: 'Pixels', value: f },
              angle: c,
              strength: l,
              highlightBlendMode: d,
              shadowBlendMode: u,
              highlightColor: h,
              shadowColor: p,
              style: v,
              highlightOpacity: m,
              shadowOpacity: g,
              enabled: w,
              useGlobalLight: y,
              direction: b,
            }));
          break;
        }
        case 'sofi': {
          let s = (0, Y.readUint32)(e),
            a = (0, Y.readUint32)(e);
          if (s !== 34) throw new Error(`Invalid effects solid fill info size: ${s}`);
          if (a !== 2) throw new Error(`Invalid effects solid fill info version: ${a}`);
          let c = vi(e),
            l = (0, Y.readColor)(e),
            f = xi(e),
            d = !!(0, Y.readUint8)(e);
          ((0, Y.readColor)(e),
            (i.solidFill = [{ blendMode: c, color: l, opacity: f, enabled: d }]));
          break;
        }
        default:
          throw new Error(`Invalid effect type: '${o}'`);
      }
    }
    return i;
  }
  function gd(e, t) {
    var n;
    ((0, $.writeUint32)(e, 51),
      (0, $.writeUint32)(e, 2),
      (0, $.writeFixedPoint32)(e, (t.size && t.size.value) || 0),
      (0, $.writeFixedPoint32)(e, 0),
      (0, $.writeFixedPoint32)(e, t.angle || 0),
      (0, $.writeFixedPoint32)(e, (t.distance && t.distance.value) || 0),
      (0, $.writeColor)(e, t.color),
      Si(e, t.blendMode),
      (0, $.writeUint8)(e, t.enabled ? 1 : 0),
      (0, $.writeUint8)(e, t.useGlobalLight ? 1 : 0),
      ki(e, (n = t.opacity) !== null && n !== void 0 ? n : 1),
      (0, $.writeColor)(e, t.color));
  }
  function h1(e, t) {
    var n, i, r, o, s, a;
    let c = (n = t.dropShadow) === null || n === void 0 ? void 0 : n[0],
      l = (i = t.innerShadow) === null || i === void 0 ? void 0 : i[0],
      f = t.outerGlow,
      d = t.innerGlow,
      u = t.bevel,
      h = (r = t.solidFill) === null || r === void 0 ? void 0 : r[0],
      p = 1;
    if (
      (c && p++,
      l && p++,
      f && p++,
      d && p++,
      u && p++,
      h && p++,
      (0, $.writeUint16)(e, 0),
      (0, $.writeUint16)(e, p),
      (0, $.writeSignature)(e, '8BIM'),
      (0, $.writeSignature)(e, 'cmnS'),
      (0, $.writeUint32)(e, 7),
      (0, $.writeUint32)(e, 0),
      (0, $.writeUint8)(e, 1),
      (0, $.writeZeros)(e, 2),
      c && ((0, $.writeSignature)(e, '8BIM'), (0, $.writeSignature)(e, 'dsdw'), gd(e, c)),
      l && ((0, $.writeSignature)(e, '8BIM'), (0, $.writeSignature)(e, 'isdw'), gd(e, l)),
      f &&
        ((0, $.writeSignature)(e, '8BIM'),
        (0, $.writeSignature)(e, 'oglw'),
        (0, $.writeUint32)(e, 42),
        (0, $.writeUint32)(e, 2),
        (0, $.writeFixedPoint32)(
          e,
          ((o = f.size) === null || o === void 0 ? void 0 : o.value) || 0
        ),
        (0, $.writeFixedPoint32)(e, 0),
        (0, $.writeColor)(e, f.color),
        Si(e, f.blendMode),
        (0, $.writeUint8)(e, f.enabled ? 1 : 0),
        ki(e, f.opacity || 0),
        (0, $.writeColor)(e, f.color)),
      d &&
        ((0, $.writeSignature)(e, '8BIM'),
        (0, $.writeSignature)(e, 'iglw'),
        (0, $.writeUint32)(e, 43),
        (0, $.writeUint32)(e, 2),
        (0, $.writeFixedPoint32)(
          e,
          ((s = d.size) === null || s === void 0 ? void 0 : s.value) || 0
        ),
        (0, $.writeFixedPoint32)(e, 0),
        (0, $.writeColor)(e, d.color),
        Si(e, d.blendMode),
        (0, $.writeUint8)(e, d.enabled ? 1 : 0),
        ki(e, d.opacity || 0),
        (0, $.writeUint8)(e, 0),
        (0, $.writeColor)(e, d.color)),
      u)
    ) {
      ((0, $.writeSignature)(e, '8BIM'),
        (0, $.writeSignature)(e, 'bevl'),
        (0, $.writeUint32)(e, 78),
        (0, $.writeUint32)(e, 2),
        (0, $.writeFixedPoint32)(e, u.angle || 0),
        (0, $.writeFixedPoint32)(e, u.strength || 0),
        (0, $.writeFixedPoint32)(
          e,
          ((a = u.size) === null || a === void 0 ? void 0 : a.value) || 0
        ),
        Si(e, u.highlightBlendMode),
        Si(e, u.shadowBlendMode),
        (0, $.writeColor)(e, u.highlightColor),
        (0, $.writeColor)(e, u.shadowColor));
      let v = bd.indexOf(u.style);
      ((0, $.writeUint8)(e, v <= 0 ? 1 : v),
        ki(e, u.highlightOpacity || 0),
        ki(e, u.shadowOpacity || 0),
        (0, $.writeUint8)(e, u.enabled ? 1 : 0),
        (0, $.writeUint8)(e, u.useGlobalLight ? 1 : 0),
        (0, $.writeUint8)(e, u.direction === 'down' ? 1 : 0),
        (0, $.writeColor)(e, u.highlightColor),
        (0, $.writeColor)(e, u.shadowColor));
    }
    h &&
      ((0, $.writeSignature)(e, '8BIM'),
      (0, $.writeSignature)(e, 'sofi'),
      (0, $.writeUint32)(e, 34),
      (0, $.writeUint32)(e, 2),
      Si(e, h.blendMode),
      (0, $.writeColor)(e, h.color),
      ki(e, h.opacity || 0),
      (0, $.writeUint8)(e, h.enabled ? 1 : 0),
      (0, $.writeColor)(e, h.color));
  }
});
var xd = ge($o => {
  'use strict';
  Object.defineProperty($o, '__esModule', { value: !0 });
  $o.parseEngineData = p1;
  $o.serializeEngineData = m1;
  function wd(e) {
    return e === 32 || e === 10 || e === 13 || e === 9;
  }
  function vd(e) {
    return (e >= 48 && e <= 57) || e === 46 || e === 45;
  }
  function p1(e) {
    let t = 0;
    function n() {
      for (; t < e.length && wd(e[t]);) t++;
    }
    function i() {
      let u = e[t];
      return (t++, u === 92 && ((u = e[t]), t++), u);
    }
    function r() {
      let u = '';
      if (e[t] === 41) return (t++, u);
      if (e[t] !== 254 || e[t + 1] !== 255) throw new Error('Invalid utf-16 BOM');
      for (t += 2; t < e.length && e[t] !== 41;) {
        let h = i(),
          p = i(),
          v = (h << 8) | p;
        u += String.fromCharCode(v);
      }
      return (t++, u);
    }
    let o = null,
      s = [];
    function a(u) {
      s.length ? (c(u), s.push(u)) : (s.push(u), (o = u));
    }
    function c(u) {
      if (!s.length) throw new Error('Invalid data');
      let h = s[s.length - 1];
      if (typeof h == 'string') ((s[s.length - 2][h] = u), f());
      else if (Array.isArray(h)) h.push(u);
      else throw new Error('Invalid data');
    }
    function l(u) {
      s.length || a({});
      let h = s[s.length - 1];
      if (h && typeof h == 'string') c(u === 'nil' ? null : `/${u}`);
      else if (h && typeof h == 'object') s.push(u);
      else throw new Error('Invalid data');
    }
    function f() {
      if (!s.length) throw new Error('Invalid data');
      s.pop();
    }
    n();
    let d = e.length;
    for (; d > 0 && e[d - 1] === 0;) d--;
    for (; t < d;) {
      let u = t,
        h = e[u];
      if (h === 60 && e[u + 1] === 60) ((t += 2), a({}));
      else if (h === 62 && e[u + 1] === 62) ((t += 2), f());
      else if (h === 47) {
        t += 1;
        let p = t;
        for (; t < e.length && !wd(e[t]);) t++;
        let v = '';
        for (let m = p; m < t; m++) v += String.fromCharCode(e[m]);
        l(v);
      } else if (h === 40) ((t += 1), c(r()));
      else if (h === 91) ((t += 1), a([]));
      else if (h === 93) ((t += 1), f());
      else if (h === 110 && e[u + 1] === 117 && e[u + 2] === 108 && e[u + 3] === 108)
        ((t += 4), c(null));
      else if (h === 116 && e[u + 1] === 114 && e[u + 2] === 117 && e[u + 3] === 101)
        ((t += 4), c(!0));
      else if (
        h === 102 &&
        e[u + 1] === 97 &&
        e[u + 2] === 108 &&
        e[u + 3] === 115 &&
        e[u + 4] === 101
      )
        ((t += 5), c(!1));
      else if (vd(h)) {
        let p = '';
        for (; t < e.length && vd(e[t]);) ((p += String.fromCharCode(e[t])), t++);
        c(parseFloat(p));
      } else ((t += 1), console.log(`Invalid token '${String.fromCharCode(h)}' (${h}) at ${t}`));
      n();
    }
    return o;
  }
  var _1 = [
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
    g1 = ['RunLengthArray'];
  function m1(e, t = !1) {
    let n = new Uint8Array(1024),
      i = 0,
      r = 0;
    function o(v) {
      if (i >= n.length) {
        let m = new Uint8Array(n.length * 2);
        (m.set(n), (n = m));
      }
      ((n[i] = v), i++);
    }
    function s(v) {
      for (let m = 0; m < v.length; m++) o(v.charCodeAt(m));
    }
    function a() {
      if (t) s(' ');
      else for (let v = 0; v < r; v++) s('	');
    }
    function c(v, m) {
      (a(),
        s(`/${v}`),
        p(m, v, !0),
        t ||
          s(`
`));
    }
    function l(v) {
      return v.toString();
    }
    function f(v) {
      return v
        .toFixed(5)
        .replace(/(\d)0+$/g, '$1')
        .replace(/^0+\.([1-9])/g, '.$1')
        .replace(/^-0+\.0(\d)/g, '-.0$1');
    }
    function d(v, m) {
      return (m && _1.indexOf(m) !== -1) || (v | 0) !== v ? f(v) : l(v);
    }
    function u(v) {
      let m = Object.keys(v);
      return (
        m.indexOf('98') !== -1 && m.unshift(...m.splice(m.indexOf('98'), 1)),
        m.indexOf('99') !== -1 && m.unshift(...m.splice(m.indexOf('99'), 1)),
        m
      );
    }
    function h(v) {
      ((v === 40 || v === 41 || v === 92) && o(92), o(v));
    }
    function p(v, m, g = !1) {
      function w() {
        g ? s(' ') : a();
      }
      if (v === null) (w(), s(t ? '/nil' : 'null'));
      else if (typeof v == 'number') (w(), s(d(v, m)));
      else if (typeof v == 'boolean') (w(), s(v ? 'true' : 'false'));
      else if (typeof v == 'string')
        if ((w(), (m === '99' || m === '98') && v.charAt(0) === '/')) s(v);
        else {
          (s('('), o(254), o(255));
          for (let y = 0; y < v.length; y++) {
            let b = v.charCodeAt(y);
            (h((b >> 8) & 255), h(b & 255));
          }
          s(')');
        }
      else if (Array.isArray(v))
        if ((w(), v.every(y => typeof y == 'number'))) {
          s('[');
          let y = g1.indexOf(m) !== -1;
          for (let b of v) (s(' '), s(y ? d(b) : f(b)));
          s(' ]');
        } else {
          (s('['),
            t ||
              s(`
`));
          for (let y of v)
            (p(y, m),
              t ||
                s(`
`));
          (a(), s(']'));
        }
      else if (typeof v == 'object') {
        (g &&
          !t &&
          s(`
`),
          a(),
          s('<<'),
          t ||
            s(`
`),
          r++);
        for (let y of u(v)) c(y, v[y]);
        (r--, a(), s('>>'));
      }
    }
    if (t) {
      if (typeof e == 'object') for (let v of u(e)) c(v, e[v]);
    } else
      (s(`

`),
        p(e));
    return n.slice(0, i);
  }
});
var Cd = ge(Xo => {
  'use strict';
  Object.defineProperty(Xo, '__esModule', { value: !0 });
  Xo.decodeEngineData = k1;
  Xo.encodeEngineData = A1;
  var Fd = { name: 'MyriadPro-Regular', script: 0, type: 0, synthetic: 0 },
    Ho = {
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
    b1 = {
      font: Fd,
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
    y1 = {
      isOn: !1,
      show: !1,
      size: 18,
      leading: 22,
      color: { r: 0, g: 0, b: 255 },
      leadingFillColor: { r: 0, g: 0, b: 255 },
      alignLineHeightToGridFlags: !1,
    },
    nl = [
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
    il = [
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
    Id = ['none', 'crisp', 'strong', 'smooth', 'sharp'],
    Ed = [
      'left',
      'right',
      'center',
      'justify-left',
      'justify-right',
      'justify-center',
      'justify-all',
    ];
  function Md(e) {
    return e.substring(0, 1).toUpperCase() + e.substring(1);
  }
  function w1(e) {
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
  function tl(e) {
    if (e) {
      if ('r' in e)
        return { Type: 1, Values: ['a' in e ? e.a / 255 : 1, e.r / 255, e.g / 255, e.b / 255] };
      if ('c' in e) return { Type: 2, Values: [1, e.c / 255, e.m / 255, e.y / 255, e.k / 255] };
      if ('k' in e) return { Type: 0, Values: [1, e.k / 255] };
      throw new Error('Invalid color type in text layer');
    } else return { Type: 1, Values: [0, 0, 0, 0] };
  }
  function Sd(e, t) {
    if (!e || !t || e.length !== t.length) return !1;
    for (let n = 0; n < e.length; n++) if (e[n] !== t[n]) return !1;
    return !0;
  }
  function kd(e, t) {
    if (!e || !t) return !1;
    for (let n of Object.keys(e)) if (e[n] !== t[n]) return !1;
    for (let n of Object.keys(t)) if (e[n] !== t[n]) return !1;
    return !0;
  }
  function v1(e, t) {
    for (let n = 0; n < e.length; n++) if (e[n].name === t.name) return n;
    return (e.push(t), e.length - 1);
  }
  function Dd(e, t, n) {
    let i = {};
    for (let r of t) {
      let o = Md(r);
      e[o] !== void 0 &&
        (r === 'justification'
          ? (i[r] = Ed[e[o]])
          : r === 'font'
            ? (i[r] = n[e[o]])
            : r === 'fillColor' || r === 'strokeColor'
              ? (i[r] = w1(e[o]))
              : (i[r] = e[o]));
    }
    return i;
  }
  function Od(e, t, n) {
    var i;
    let r = {};
    for (let o of t) {
      let s = Md(o);
      e[o] !== void 0 &&
        (o === 'justification'
          ? (r[s] = Ed.indexOf((i = e[o]) !== null && i !== void 0 ? i : 'left'))
          : o === 'font'
            ? (r[s] = v1(n, e[o]))
            : o === 'fillColor' || o === 'strokeColor'
              ? (r[s] = tl(e[o]))
              : (r[s] = e[o]));
    }
    return r;
  }
  function x1(e, t) {
    return Dd(e, nl, t);
  }
  function S1(e, t) {
    return Dd(e, il, t);
  }
  function Zo(e, t) {
    return Od(e, nl, t);
  }
  function el(e, t) {
    return Od(e, il, t);
  }
  function Ad(e, t, n) {
    if (t.length) {
      for (let i of n) {
        let r = t[0].style[i];
        if (r !== void 0) {
          let s = !1;
          (Array.isArray(r)
            ? (s = t.every(a => Sd(a.style[i], r)))
            : typeof r == 'object'
              ? (s = t.every(a => kd(a.style[i], r)))
              : (s = t.every(a => a.style[i] === r)),
            s && (e[i] = r));
        }
        if (e[i] !== void 0)
          for (let s of t) {
            let a = !1;
            (Array.isArray(r)
              ? (a = Sd(s.style[i], r))
              : typeof r == 'object'
                ? (a = kd(s.style[i], r))
                : (a = s.style[i] === r),
              a && delete s.style[i]);
          }
      }
      t.every(i => Object.keys(i.style).length === 0) && (t.length = 0);
    }
  }
  function k1(e) {
    var t, n, i, r, o, s;
    let a = e.EngineDict,
      c = e.ResourceDict,
      l = c.FontSet.map(m => ({
        name: m.Name,
        script: m.Script,
        type: m.FontType,
        synthetic: m.Synthetic,
      })),
      f = a.Editor.Text.replace(
        /\r/g,
        `
`
      ),
      d = 0;
    for (; /\n$/.test(f);) ((f = f.substring(0, f.length - 1)), d++);
    let u = {
        text: f,
        antiAlias: (t = Id[a.AntiAlias]) !== null && t !== void 0 ? t : 'smooth',
        useFractionalGlyphWidths: !!a.UseFractionalGlyphWidths,
        superscriptSize: c.SuperscriptSize,
        superscriptPosition: c.SuperscriptPosition,
        subscriptSize: c.SubscriptSize,
        subscriptPosition: c.SubscriptPosition,
        smallCapSize: c.SmallCapSize,
      },
      h =
        (s =
          (o =
            (r =
              (i = (n = a.Rendered) === null || n === void 0 ? void 0 : n.Shapes) === null ||
              i === void 0
                ? void 0
                : i.Children) === null || r === void 0
              ? void 0
              : r[0]) === null || o === void 0
            ? void 0
            : o.Cookie) === null || s === void 0
          ? void 0
          : s.Photoshop;
    h &&
      ((u.shapeType = h.ShapeType === 1 ? 'box' : 'point'),
      h.PointBase && (u.pointBase = h.PointBase),
      h.BoxBounds && (u.boxBounds = h.BoxBounds));
    let p = a.ParagraphRun;
    ((u.paragraphStyle = {}), (u.paragraphStyleRuns = []));
    for (let m = 0; m < p.RunArray.length; m++) {
      let g = p.RunArray[m],
        w = p.RunLengthArray[m],
        y = x1(g.ParagraphSheet.Properties, l);
      u.paragraphStyleRuns.push({ length: w, style: y });
    }
    for (let m = d; u.paragraphStyleRuns.length && m > 0; m--)
      --u.paragraphStyleRuns[u.paragraphStyleRuns.length - 1].length === 0 &&
        u.paragraphStyleRuns.pop();
    (Ad(u.paragraphStyle, u.paragraphStyleRuns, nl),
      u.paragraphStyleRuns.length || delete u.paragraphStyleRuns);
    let v = a.StyleRun;
    ((u.style = {}), (u.styleRuns = []));
    for (let m = 0; m < v.RunArray.length; m++) {
      let g = v.RunLengthArray[m],
        w = S1(v.RunArray[m].StyleSheet.StyleSheetData, l);
      (w.font || (w.font = l[0]), u.styleRuns.push({ length: g, style: w }));
    }
    for (let m = d; u.styleRuns.length && m > 0; m--)
      --u.styleRuns[u.styleRuns.length - 1].length === 0 && u.styleRuns.pop();
    return (Ad(u.style, u.styleRuns, il), u.styleRuns.length || delete u.styleRuns, u);
  }
  function A1(e) {
    var t, n, i, r, o, s, a, c, l, f, d, u;
    let h = `${(e.text || '').replace(/\r?\n/g, '\r')}\r`,
      p = [{ name: 'AdobeInvisFont', script: 0, type: 0, synthetic: 0 }],
      v =
        ((t = e.style) === null || t === void 0 ? void 0 : t.font) ||
        ((i = (n = e.styleRuns) === null || n === void 0 ? void 0 : n.find(T => T.style.font)) ===
          null || i === void 0
          ? void 0
          : i.style.font) ||
        Fd,
      m = [],
      g = [],
      w = e.paragraphStyleRuns;
    if (w && w.length) {
      let T = h.length;
      for (let H of w) {
        let X = Math.min(H.length, T);
        ((T -= X),
          X &&
            (T === 1 && H === w[w.length - 1] && (X++, T--),
            g.push(X),
            m.push({
              ParagraphSheet: {
                DefaultStyleSheet: 0,
                Properties: Zo(
                  Object.assign(Object.assign(Object.assign({}, Ho), e.paragraphStyle), H.style),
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
            Properties: Zo(Object.assign(Object.assign({}, Ho), e.paragraphStyle), p),
          },
          Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
        }));
    } else
      for (let T = 0, H = 0; T < h.length; T++)
        h.charCodeAt(T) === 13 &&
          (g.push(T - H + 1),
          m.push({
            ParagraphSheet: {
              DefaultStyleSheet: 0,
              Properties: Zo(Object.assign(Object.assign({}, Ho), e.paragraphStyle), p),
            },
            Adjustments: { Axis: [1, 0, 1], XY: [0, 0] },
          }),
          (H = T + 1));
    let y = el(Object.assign(Object.assign({}, b1), { font: v }), p),
      b = e.styleRuns || [{ length: h.length, style: e.style || {} }],
      I = [],
      O = [],
      S = h.length;
    for (let T of b) {
      let H = Math.min(T.length, S);
      ((S -= H),
        H &&
          (S === 1 && T === b[b.length - 1] && (H++, S--),
          O.push(H),
          I.push({
            StyleSheet: {
              StyleSheetData: el(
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
    S &&
      b.length &&
      (O.push(S),
      I.push({
        StyleSheet: {
          StyleSheetData: el(
            Object.assign(
              { kerning: 0, autoKerning: !0, fillColor: { r: 0, g: 0, b: 0 } },
              e.style
            ),
            p
          ),
        },
      }));
    let F = Object.assign(Object.assign({}, y1), e.gridInfo),
      M = e.orientation === 'vertical' ? 2 : 0,
      E = e.orientation === 'vertical' ? 1 : 0,
      C = e.shapeType === 'box' ? 1 : 0,
      N = { ShapeType: C };
    (C === 0 ? (N.PointBase = e.pointBase || [0, 0]) : (N.BoxBounds = e.boxBounds || [0, 0, 0, 0]),
      (N.Base = {
        ShapeType: C,
        TransformPoint0: [1, 0],
        TransformPoint1: [0, 1],
        TransformPoint2: [0, 0],
      }));
    let j = {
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
          Properties: Zo(Object.assign(Object.assign({}, Ho), e.paragraphStyle), p),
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
      SubscriptSize: (s = e.subscriptSize) !== null && s !== void 0 ? s : 0.583,
      SubscriptPosition: (a = e.subscriptPosition) !== null && a !== void 0 ? a : 0.333,
      SmallCapSize: (c = e.smallCapSize) !== null && c !== void 0 ? c : 0.7,
    };
    return {
      EngineDict: {
        Editor: { Text: h },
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
          RunLengthArray: O,
          IsJoinable: 2,
        },
        GridInfo: {
          GridIsOn: !!F.isOn,
          ShowGrid: !!F.show,
          GridSize: (l = F.size) !== null && l !== void 0 ? l : 18,
          GridLeading: (f = F.leading) !== null && f !== void 0 ? f : 22,
          GridColor: tl(F.color),
          GridLeadingFillColor: tl(F.color),
          AlignLineHeightToGridFlags: !!F.alignLineHeightToGridFlags,
        },
        AntiAlias: Id.indexOf((d = e.antiAlias) !== null && d !== void 0 ? d : 'sharp'),
        UseFractionalGlyphWidths:
          (u = e.useFractionalGlyphWidths) !== null && u !== void 0 ? u : !0,
        Rendered: {
          Version: 1,
          Shapes: {
            WritingDirection: M,
            Children: [
              {
                ShapeType: C,
                Procession: E,
                Lines: { WritingDirection: M, Children: [] },
                Cookie: { Photoshop: N },
              },
            ],
          },
        },
      },
      ResourceDict: Object.assign({}, j),
      DocumentResources: Object.assign({}, j),
    };
  }
});
var Pd = ge(al => {
  'use strict';
  Object.defineProperty(al, '__esModule', { value: !0 });
  al.decodeEngineData2 = I1;
  var rl = { 0: { uproot: !0, children: { 0: { name: 'Type' }, 1: { name: 'Values' } } } },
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
      53: { name: 'FillColor', children: rl },
      54: { name: 'StrokeColor', children: rl },
      55: { children: { 99: { uproot: !0 } } },
      79: { children: rl },
    },
    ol = {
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
    Ld = { name: 'StyleSheetData', children: sl },
    F1 = {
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
                children: { 0: { uproot: !0, children: { 0: { name: 'Name' }, 6: Ld } } },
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
                      5: { name: 'Properties', children: ol },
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
                                  5: { name: '5', children: ol },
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
                            children: { 0: { uproot: !0, children: { 6: Ld } } },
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
          3: { name: 'ParagraphSheet', children: ol },
        },
      },
    };
  function ur(e, t) {
    var n, i;
    if (e === null) return e;
    if (Array.isArray(e)) return e.map(o => ur(o, t));
    if (typeof e != 'object') return e;
    let r = {};
    for (let o of Object.keys(e))
      if (t[o])
        if (t[o].uproot) {
          (o !== '99' && (r = ur(e[o], (n = t[o].children) !== null && n !== void 0 ? n : {})),
            e[99] && (r._type = e[99]));
          break;
        } else r[t[o].name || o] = ur(e[o], (i = t[o].children) !== null && i !== void 0 ? i : {});
      else o === '99' ? (r._type = e[o]) : (r[o] = ur(e[o], {}));
    return r;
  }
  function I1(e) {
    return ur(e, F1);
  }
});
var Vo = ge(Ve => {
  'use strict';
  Object.defineProperty(Ve, '__esModule', { value: !0 });
  Ve.booleanOperations = Ve.infoHandlersMap = Ve.infoHandlers = void 0;
  Ve.readBezierKnot = $d;
  Ve.readVectorMask = Hd;
  Ve.hasMultiEffects = _l;
  var Ud = So(),
    Rd = yd(),
    ft = yn(),
    x = wn(),
    k = yi(),
    A = Eo(),
    hl = xd(),
    Td = Cd(),
    E1 = Pd(),
    ct = 'abcdefghijklmnopqrstuvwxyz';
  Ve.infoHandlers = [];
  Ve.infoHandlersMap = {};
  function G(e, t, n, i) {
    let r = { key: e, has: t, read: n, write: i };
    (Ve.infoHandlers.push(r), (Ve.infoHandlersMap[r.key] = r));
  }
  function An(e, t) {
    Ve.infoHandlersMap[e] = Ve.infoHandlersMap[t];
  }
  function we(e) {
    return t => t[e] !== void 0;
  }
  function ll(e) {
    if ((0, x.readUint32)(e))
      throw new Error(`Resource size above 4 GB limit at ${e.offset.toString(16)}`);
    return (0, x.readUint32)(e);
  }
  function cl(e, t) {
    ((0, k.writeUint32)(e, 0), (0, k.writeUint32)(e, t));
  }
  G(
    'TySh',
    we('text'),
    (e, t, n) => {
      if ((0, x.readInt16)(e) !== 1) throw new Error('Invalid TySh version');
      let i = [];
      for (let s = 0; s < 6; s++) i.push((0, x.readFloat64)(e));
      if ((0, x.readInt16)(e) !== 50) throw new Error('Invalid TySh text version');
      let r = (0, A.readVersionAndDescriptor)(e);
      if ((0, x.readInt16)(e) !== 1) throw new Error('Invalid TySh warp version');
      let o = (0, A.readVersionAndDescriptor)(e);
      if (
        ((t.text = {
          transform: i,
          left: (0, x.readFloat32)(e),
          top: (0, x.readFloat32)(e),
          right: (0, x.readFloat32)(e),
          bottom: (0, x.readFloat32)(e),
          text: r['Txt '].replace(
            /\r/g,
            `
`
          ),
          index: r.TextIndex || 0,
          gridding: A.textGridding.decode(r.textGridding),
          antiAlias: A.Annt.decode(r.AntA),
          orientation: A.Ornt.decode(r.Ornt),
          warp: {
            style: A.warpStyle.decode(o.warpStyle),
            value: o.warpValue || 0,
            perspective: o.warpPerspective || 0,
            perspectiveOther: o.warpPerspectiveOther || 0,
            rotate: A.Ornt.decode(o.warpRotate),
          },
        }),
        r.bounds && (t.text.bounds = (0, A.descBoundsToBounds)(r.bounds)),
        r.boundingBox && (t.text.boundingBox = (0, A.descBoundsToBounds)(r.boundingBox)),
        r.EngineData)
      ) {
        let s = (0, hl.parseEngineData)(r.EngineData),
          a = (0, Td.decodeEngineData)(s);
        t.text = Object.assign(Object.assign({}, t.text), a);
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t) => {
      let n = t.text,
        i = n.warp || {},
        r = n.transform || [1, 0, 0, 1, 0, 0],
        o = Object.assign(
          Object.assign(
            Object.assign(
              {
                'Txt ': (n.text || '').replace(/\r?\n/g, '\r'),
                textGridding: A.textGridding.encode(n.gridding),
                Ornt: A.Ornt.encode(n.orientation),
                AntA: A.Annt.encode(n.antiAlias),
              },
              n.bounds ? { bounds: (0, A.boundsToDescBounds)(n.bounds) } : {}
            ),
            n.boundingBox ? { boundingBox: (0, A.boundsToDescBounds)(n.boundingBox) } : {}
          ),
          {
            TextIndex: n.index || 0,
            EngineData: (0, hl.serializeEngineData)((0, Td.encodeEngineData)(n)),
          }
        );
      (0, k.writeInt16)(e, 1);
      for (let s = 0; s < 6; s++) (0, k.writeFloat64)(e, r[s]);
      ((0, k.writeInt16)(e, 50),
        (0, A.writeVersionAndDescriptor)(e, '', 'TxLr', o, 'text'),
        (0, k.writeInt16)(e, 1),
        (0, A.writeVersionAndDescriptor)(e, '', 'warp', Qo(i)),
        (0, k.writeFloat32)(e, n.left),
        (0, k.writeFloat32)(e, n.top),
        (0, k.writeFloat32)(e, n.right),
        (0, k.writeFloat32)(e, n.bottom));
    }
  );
  G(
    'SoCo',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'color',
    (e, t) => {
      let n = (0, A.readVersionAndDescriptor)(e);
      t.vectorFill = (0, A.parseVectorContent)(n);
    },
    (e, t) => {
      let { descriptor: n } = (0, A.serializeVectorContent)(t.vectorFill);
      (0, A.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  G(
    'GdFl',
    e =>
      e.vectorFill !== void 0 &&
      e.vectorStroke === void 0 &&
      (e.vectorFill.type === 'solid' || e.vectorFill.type === 'noise'),
    (e, t, n) => {
      let i = (0, A.readVersionAndDescriptor)(e);
      ((t.vectorFill = (0, A.parseVectorContent)(i)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let { descriptor: n } = (0, A.serializeVectorContent)(t.vectorFill);
      (0, A.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  G(
    'PtFl',
    e => e.vectorFill !== void 0 && e.vectorStroke === void 0 && e.vectorFill.type === 'pattern',
    (e, t) => {
      let n = (0, A.readVersionAndDescriptor)(e);
      t.vectorFill = (0, A.parseVectorContent)(n);
    },
    (e, t) => {
      let { descriptor: n } = (0, A.serializeVectorContent)(t.vectorFill);
      (0, A.writeVersionAndDescriptor)(e, '', 'null', n);
    }
  );
  G(
    'vscg',
    e => e.vectorFill !== void 0 && e.vectorStroke !== void 0,
    (e, t, n) => {
      (0, x.readSignature)(e);
      let i = (0, A.readVersionAndDescriptor)(e);
      ((t.vectorFill = (0, A.parseVectorContent)(i)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let { descriptor: n, key: i } = (0, A.serializeVectorContent)(t.vectorFill);
      ((0, k.writeSignature)(e, i), (0, A.writeVersionAndDescriptor)(e, '', 'null', n));
    }
  );
  function $d(e, t, n) {
    let i = (0, x.readFixedPointPath32)(e) * n,
      r = (0, x.readFixedPointPath32)(e) * t,
      o = (0, x.readFixedPointPath32)(e) * n,
      s = (0, x.readFixedPointPath32)(e) * t,
      a = (0, x.readFixedPointPath32)(e) * n,
      c = (0, x.readFixedPointPath32)(e) * t;
    return [r, i, s, o, c, a];
  }
  function M1(e, t, n, i) {
    ((0, k.writeFixedPointPath32)(e, t[1] / i),
      (0, k.writeFixedPointPath32)(e, t[0] / n),
      (0, k.writeFixedPointPath32)(e, t[3] / i),
      (0, k.writeFixedPointPath32)(e, t[2] / n),
      (0, k.writeFixedPointPath32)(e, t[5] / i),
      (0, k.writeFixedPointPath32)(e, t[4] / n));
  }
  Ve.booleanOperations = ['exclude', 'combine', 'subtract', 'intersect'];
  function Hd(e, t, n, i, r) {
    let o = e.offset + r,
      s = t.paths,
      a;
    for (; o - e.offset >= 26;) {
      let c = (0, x.readUint16)(e);
      switch (c) {
        case 0:
        case 3: {
          (0, x.readUint16)(e);
          let l = (0, x.readInt16)(e),
            f = (0, x.readUint16)(e);
          ((0, x.skipBytes)(e, 18),
            (a = { open: c === 3, knots: [], fillRule: f === 2 ? 'non-zero' : 'even-odd' }),
            l !== -1 && (a.operation = Ve.booleanOperations[l]),
            s.push(a));
          break;
        }
        case 1:
        case 2:
        case 4:
        case 5:
          a.knots.push({ linked: c === 1 || c === 4, points: $d(e, n, i) });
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
  G(
    'vmsk',
    we('vectorMask'),
    (e, t, n, { width: i, height: r }) => {
      if ((0, x.readUint32)(e) !== 3) throw new Error('Invalid vmsk version');
      t.vectorMask = { paths: [] };
      let o = t.vectorMask,
        s = (0, x.readUint32)(e);
      ((o.invert = (s & 1) !== 0),
        (o.notLink = (s & 2) !== 0),
        (o.disable = (s & 4) !== 0),
        Hd(e, o, i, r, n()),
        (0, x.skipBytes)(e, n()));
    },
    (e, t, { width: n, height: i }) => {
      let r = t.vectorMask,
        o = (r.invert ? 1 : 0) | (r.notLink ? 2 : 0) | (r.disable ? 4 : 0);
      ((0, k.writeUint32)(e, 3),
        (0, k.writeUint32)(e, o),
        (0, k.writeUint16)(e, 6),
        (0, k.writeZeros)(e, 24));
      let s = r.clipboard;
      (s &&
        ((0, k.writeUint16)(e, 7),
        (0, k.writeFixedPointPath32)(e, s.top),
        (0, k.writeFixedPointPath32)(e, s.left),
        (0, k.writeFixedPointPath32)(e, s.bottom),
        (0, k.writeFixedPointPath32)(e, s.right),
        (0, k.writeFixedPointPath32)(e, s.resolution),
        (0, k.writeZeros)(e, 4)),
        (0, k.writeUint16)(e, 8),
        (0, k.writeUint16)(e, r.fillStartsWithAllPixels ? 1 : 0),
        (0, k.writeZeros)(e, 22));
      for (let a of r.paths) {
        ((0, k.writeUint16)(e, a.open ? 3 : 0),
          (0, k.writeUint16)(e, a.knots.length),
          (0, k.writeUint16)(e, a.operation ? Ve.booleanOperations.indexOf(a.operation) : -1),
          (0, k.writeUint16)(e, a.fillRule === 'non-zero' ? 2 : 1),
          (0, k.writeZeros)(e, 18));
        let c = a.open ? 4 : 1,
          l = a.open ? 5 : 2;
        for (let { linked: f, points: d } of a.knots)
          ((0, k.writeUint16)(e, f ? c : l), M1(e, d, n, i));
      }
    }
  );
  An('vsms', 'vmsk');
  G(
    'vowv',
    we('vowv'),
    (e, t) => {
      t.vowv = (0, x.readUint32)(e);
    },
    (e, t) => {
      (0, k.writeUint32)(e, t.vowv);
    }
  );
  G(
    'vogk',
    we('vectorOrigination'),
    (e, t, n) => {
      if ((0, x.readInt32)(e) !== 1) throw new Error('Invalid vogk version');
      let i = (0, A.readVersionAndDescriptor)(e);
      t.vectorOrigination = { keyDescriptorList: [] };
      for (let r of i.keyDescriptorList) {
        let o = {};
        (r.keyShapeInvalidated != null && (o.keyShapeInvalidated = r.keyShapeInvalidated),
          r.keyOriginType != null && (o.keyOriginType = r.keyOriginType),
          r.keyOriginResolution != null && (o.keyOriginResolution = r.keyOriginResolution),
          r.keyOriginShapeBBox &&
            (o.keyOriginShapeBoundingBox = {
              top: (0, A.parseUnitsOrNumber)(r.keyOriginShapeBBox['Top ']),
              left: (0, A.parseUnitsOrNumber)(r.keyOriginShapeBBox.Left),
              bottom: (0, A.parseUnitsOrNumber)(r.keyOriginShapeBBox.Btom),
              right: (0, A.parseUnitsOrNumber)(r.keyOriginShapeBBox.Rght),
            }));
        let s = r.keyOriginRRectRadii;
        s &&
          (o.keyOriginRRectRadii = {
            topRight: (0, A.parseUnits)(s.topRight),
            topLeft: (0, A.parseUnits)(s.topLeft),
            bottomLeft: (0, A.parseUnits)(s.bottomLeft),
            bottomRight: (0, A.parseUnits)(s.bottomRight),
          });
        let a = r.keyOriginBoxCorners;
        a &&
          (o.keyOriginBoxCorners = [
            { x: a.rectangleCornerA.Hrzn, y: a.rectangleCornerA.Vrtc },
            { x: a.rectangleCornerB.Hrzn, y: a.rectangleCornerB.Vrtc },
            { x: a.rectangleCornerC.Hrzn, y: a.rectangleCornerC.Vrtc },
            { x: a.rectangleCornerD.Hrzn, y: a.rectangleCornerD.Vrtc },
          ]);
        let c = r.Trnf;
        (c && (o.transform = [c.xx, c.xy, c.yx, c.yy, c.tx, c.ty]),
          t.vectorOrigination.keyDescriptorList.push(o));
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t) => {
      let n = t.vectorOrigination,
        i = { keyDescriptorList: [] };
      for (let r = 0; r < n.keyDescriptorList.length; r++) {
        let o = n.keyDescriptorList[r];
        i.keyDescriptorList.push({});
        let s = i.keyDescriptorList[i.keyDescriptorList.length - 1];
        (o.keyOriginType != null && (s.keyOriginType = o.keyOriginType),
          o.keyOriginResolution != null && (s.keyOriginResolution = o.keyOriginResolution));
        let a = o.keyOriginRRectRadii;
        a &&
          (s.keyOriginRRectRadii = {
            unitValueQuadVersion: 1,
            topRight: (0, A.unitsValue)(a.topRight, 'topRight'),
            topLeft: (0, A.unitsValue)(a.topLeft, 'topLeft'),
            bottomLeft: (0, A.unitsValue)(a.bottomLeft, 'bottomLeft'),
            bottomRight: (0, A.unitsValue)(a.bottomRight, 'bottomRight'),
          });
        let c = o.keyOriginShapeBoundingBox;
        c &&
          (s.keyOriginShapeBBox = {
            unitValueQuadVersion: 1,
            'Top ': (0, A.unitsValue)(c.top, 'top'),
            Left: (0, A.unitsValue)(c.left, 'left'),
            Btom: (0, A.unitsValue)(c.bottom, 'bottom'),
            Rght: (0, A.unitsValue)(c.right, 'right'),
          });
        let l = o.keyOriginBoxCorners;
        l &&
          l.length === 4 &&
          (s.keyOriginBoxCorners = {
            rectangleCornerA: { Hrzn: l[0].x, Vrtc: l[0].y },
            rectangleCornerB: { Hrzn: l[1].x, Vrtc: l[1].y },
            rectangleCornerC: { Hrzn: l[2].x, Vrtc: l[2].y },
            rectangleCornerD: { Hrzn: l[3].x, Vrtc: l[3].y },
          });
        let f = o.transform;
        (f &&
          f.length === 6 &&
          (s.Trnf = { xx: f[0], xy: f[1], yx: f[2], yy: f[3], tx: f[4], ty: f[5] }),
          o.keyShapeInvalidated != null && (s.keyShapeInvalidated = o.keyShapeInvalidated),
          (s.keyOriginIndex = r));
      }
      ((0, k.writeInt32)(e, 1), (0, A.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  G(
    'lmfx',
    e => e.effects !== void 0 && _l(e.effects),
    (e, t, n) => {
      if ((0, x.readUint32)(e) !== 0) throw new Error('Invalid lmfx version');
      let r = (0, A.readVersionAndDescriptor)(e);
      ((t.effects = (0, A.parseEffects)(r, !!e.logMissingFeatures)), (0, x.skipBytes)(e, n()));
    },
    (e, t, n, i) => {
      let r = (0, A.serializeEffects)(t.effects, !!i.logMissingFeatures, !0);
      ((0, k.writeUint32)(e, 0), (0, A.writeVersionAndDescriptor)(e, '', 'null', r));
    }
  );
  G(
    'lrFX',
    we('effects'),
    (e, t, n) => {
      (t.effects || (t.effects = (0, Rd.readEffects)(e)), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      (0, Rd.writeEffects)(e, t.effects);
    }
  );
  G(
    'luni',
    we('name'),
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
      (0, k.writeUnicodeString)(e, t.name);
    }
  );
  G(
    'lnsr',
    we('nameSource'),
    (e, t) => (t.nameSource = (0, x.readSignature)(e)),
    (e, t) => (0, k.writeSignature)(e, t.nameSource)
  );
  G(
    'lyid',
    we('id'),
    (e, t) => {
      t.id = (0, x.readUint32)(e);
    },
    (e, t, n, i) => {
      let r = t.id;
      for (; i.layerIds.has(r);) r += 100;
      ((0, k.writeUint32)(e, r), i.layerIds.add(r), i.layerToId.set(t, r));
    }
  );
  G(
    'lsct',
    we('sectionDivider'),
    (e, t, n) => {
      ((t.sectionDivider = { type: (0, x.readUint32)(e) }),
        n() && ((0, x.checkSignature)(e, '8BIM'), (t.sectionDivider.key = (0, x.readSignature)(e))),
        n() && (t.sectionDivider.subType = (0, x.readUint32)(e)));
    },
    (e, t) => {
      ((0, k.writeUint32)(e, t.sectionDivider.type),
        t.sectionDivider.key &&
          ((0, k.writeSignature)(e, '8BIM'),
          (0, k.writeSignature)(e, t.sectionDivider.key),
          t.sectionDivider.subType !== void 0 && (0, k.writeUint32)(e, t.sectionDivider.subType)));
    }
  );
  An('lsdk', 'lsct');
  G(
    'clbl',
    we('blendClippendElements'),
    (e, t) => {
      ((t.blendClippendElements = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, k.writeUint8)(e, t.blendClippendElements ? 1 : 0), (0, k.writeZeros)(e, 3));
    }
  );
  G(
    'infx',
    we('blendInteriorElements'),
    (e, t) => {
      ((t.blendInteriorElements = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, k.writeUint8)(e, t.blendInteriorElements ? 1 : 0), (0, k.writeZeros)(e, 3));
    }
  );
  G(
    'knko',
    we('knockout'),
    (e, t) => {
      ((t.knockout = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, k.writeUint8)(e, t.knockout ? 1 : 0), (0, k.writeZeros)(e, 3));
    }
  );
  G(
    'lmgm',
    we('layerMaskAsGlobalMask'),
    (e, t) => {
      ((t.layerMaskAsGlobalMask = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, k.writeUint8)(e, t.layerMaskAsGlobalMask ? 1 : 0), (0, k.writeZeros)(e, 3));
    }
  );
  G(
    'lspf',
    we('protected'),
    (e, t) => {
      let n = (0, x.readUint32)(e);
      ((t.protected = {
        transparency: (n & 1) !== 0,
        composite: (n & 2) !== 0,
        position: (n & 4) !== 0,
      }),
        n & 8 && (t.protected.artboards = !0));
    },
    (e, t) => {
      let n =
        (t.protected.transparency ? 1 : 0) |
        (t.protected.composite ? 2 : 0) |
        (t.protected.position ? 4 : 0) |
        (t.protected.artboards ? 8 : 0);
      (0, k.writeUint32)(e, n);
    }
  );
  G(
    'lclr',
    we('layerColor'),
    (e, t) => {
      let n = (0, x.readUint16)(e);
      ((0, x.skipBytes)(e, 6), (t.layerColor = ft.layerColors[n]));
    },
    (e, t) => {
      let n = ft.layerColors.indexOf(t.layerColor);
      ((0, k.writeUint16)(e, n === -1 ? 0 : n), (0, k.writeZeros)(e, 6));
    }
  );
  G(
    'shmd',
    e =>
      e.timestamp !== void 0 ||
      e.animationFrames !== void 0 ||
      e.animationFrameFlags !== void 0 ||
      e.timeline !== void 0 ||
      e.comps !== void 0,
    (e, t, n) => {
      let i = (0, x.readUint32)(e);
      for (let r = 0; r < i; r++) {
        (0, x.checkSignature)(e, '8BIM');
        let o = (0, x.readSignature)(e);
        ((0, x.readUint8)(e),
          (0, x.skipBytes)(e, 3),
          (0, x.readSection)(e, 1, s => {
            if (o === 'cust') {
              let a = (0, A.readVersionAndDescriptor)(e);
              a.layerTime !== void 0 && (t.timestamp = a.layerTime);
            } else if (o === 'mlst') {
              let a = (0, A.readVersionAndDescriptor)(e);
              t.animationFrames = [];
              for (let c = 0; c < a.LaSt.length; c++) {
                let l = a.LaSt[c],
                  f = { frames: l.FrLs };
                (l.enab !== void 0 && (f.enable = l.enab),
                  l.Ofst && (f.offset = (0, A.horzVrtcToXY)(l.Ofst)),
                  l.FXRf && (f.referencePoint = (0, A.horzVrtcToXY)(l.FXRf)),
                  l.Lefx && (f.effects = (0, A.parseEffects)(l.Lefx, !!e.logMissingFeatures)),
                  l.blendOptions &&
                    l.blendOptions.Opct &&
                    (f.opacity = (0, A.parsePercent)(l.blendOptions.Opct)),
                  t.animationFrames.push(f));
              }
            } else if (o === 'mdyn') {
              (0, x.readUint16)(e);
              let a = (0, x.readUint8)(e),
                c = (0, x.readUint8)(e);
              t.animationFrameFlags = {
                propagateFrameOne: !a,
                unifyLayerPosition: (c & 1) !== 0,
                unifyLayerStyle: (c & 2) !== 0,
                unifyLayerVisibility: (c & 4) !== 0,
              };
            } else if (o === 'tmln') {
              let a = (0, A.readVersionAndDescriptor)(e),
                c = a.timeScope,
                l = {
                  start: (0, A.frac)(c.Strt),
                  duration: (0, A.frac)(c.duration),
                  inTime: (0, A.frac)(c.inTime),
                  outTime: (0, A.frac)(c.outTime),
                  autoScope: a.autoScope,
                  audioLevel: a.audioLevel,
                };
              (a.trackList &&
                (l.tracks = (0, A.parseTrackList)(a.trackList, !!e.logMissingFeatures)),
                (t.timeline = l));
            } else if (o === 'cmls') {
              let a = (0, A.readVersionAndDescriptor)(e);
              ((t.comps = { settings: [] }),
                a.origFXRefPoint &&
                  (t.comps.originalEffectsReferencePoint = {
                    x: a.origFXRefPoint.Hrzn,
                    y: a.origFXRefPoint.Vrtc,
                  }));
              for (let c of a.layerSettings) {
                t.comps.settings.push({ compList: c.compList });
                let l = t.comps.settings[t.comps.settings.length - 1];
                ('enab' in c && (l.enabled = c.enab),
                  c.Ofst && (l.offset = { x: c.Ofst.Hrzn, y: c.Ofst.Vrtc }),
                  c.FXRefPoint &&
                    (l.effectsReferencePoint = { x: c.FXRefPoint.Hrzn, y: c.FXRefPoint.Vrtc }));
              }
            } else if (o === 'extn') {
              let a = (0, A.readVersionAndDescriptor)(e);
              e.logMissingFeatures && e.log('Unhandled "shmd" section key', o);
            } else e.logMissingFeatures && e.log('Unhandled "shmd" section key', o);
            (0, x.skipBytes)(e, s());
          }));
      }
      (0, x.skipBytes)(e, n());
    },
    (e, t, n, i) => {
      let { animationFrames: r, animationFrameFlags: o, timestamp: s, timeline: a, comps: c } = t,
        l = 0;
      (r && l++,
        o && l++,
        a && l++,
        s !== void 0 && l++,
        c && l++,
        (0, k.writeUint32)(e, l),
        r &&
          ((0, k.writeSignature)(e, '8BIM'),
          (0, k.writeSignature)(e, 'mlst'),
          (0, k.writeUint8)(e, 0),
          (0, k.writeZeros)(e, 3),
          (0, k.writeSection)(
            e,
            2,
            () => {
              var f;
              let d = { LaID: (f = t.id) !== null && f !== void 0 ? f : 0, LaSt: [] };
              for (let u = 0; u < r.length; u++) {
                let h = r[u],
                  p = {};
                (h.enable !== void 0 && (p.enab = h.enable),
                  (p.FrLs = h.frames),
                  h.offset && (p.Ofst = (0, A.xyToHorzVrtc)(h.offset)),
                  h.referencePoint && (p.FXRf = (0, A.xyToHorzVrtc)(h.referencePoint)),
                  h.effects && (p.Lefx = (0, A.serializeEffects)(h.effects, !1, !1)),
                  h.opacity !== void 0 &&
                    (p.blendOptions = { Opct: (0, A.unitsPercent)(h.opacity) }),
                  d.LaSt.push(p));
              }
              (0, A.writeVersionAndDescriptor)(e, '', 'null', d);
            },
            !0
          )),
        o &&
          ((0, k.writeSignature)(e, '8BIM'),
          (0, k.writeSignature)(e, 'mdyn'),
          (0, k.writeUint8)(e, 0),
          (0, k.writeZeros)(e, 3),
          (0, k.writeSection)(e, 2, () => {
            ((0, k.writeUint16)(e, 0),
              (0, k.writeUint8)(e, o.propagateFrameOne ? 0 : 15),
              (0, k.writeUint8)(
                e,
                (o.unifyLayerPosition ? 1 : 0) |
                  (o.unifyLayerStyle ? 2 : 0) |
                  (o.unifyLayerVisibility ? 4 : 0)
              ));
          })),
        a &&
          ((0, k.writeSignature)(e, '8BIM'),
          (0, k.writeSignature)(e, 'tmln'),
          (0, k.writeUint8)(e, 0),
          (0, k.writeZeros)(e, 3),
          (0, k.writeSection)(
            e,
            2,
            () => {
              let f = {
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
              a.tracks && (f.trackList = (0, A.serializeTrackList)(a.tracks));
              let d = i.layerToId.get(t) || t.id;
              if (!d)
                throw new Error(
                  'You need to provide layer.id value whan writing document with animations'
                );
              ((f.LyrI = d), (0, A.writeVersionAndDescriptor)(e, '', 'null', f, 'anim'));
            },
            !0
          )),
        s !== void 0 &&
          ((0, k.writeSignature)(e, '8BIM'),
          (0, k.writeSignature)(e, 'cust'),
          (0, k.writeUint8)(e, 0),
          (0, k.writeZeros)(e, 3),
          (0, k.writeSection)(
            e,
            2,
            () => {
              let f = { layerTime: s };
              (0, A.writeVersionAndDescriptor)(e, '', 'metadata', f);
            },
            !0
          )),
        c &&
          ((0, k.writeSignature)(e, '8BIM'),
          (0, k.writeSignature)(e, 'cmls'),
          (0, k.writeUint8)(e, 0),
          (0, k.writeZeros)(e, 3),
          (0, k.writeSection)(
            e,
            2,
            () => {
              let f = i.layerToId.get(t) || t.id;
              if (!f)
                throw new Error(
                  'You need to provide layer.id value whan writing document with layer comps'
                );
              let d = {};
              (c.originalEffectsReferencePoint &&
                (d.origFXRefPoint = {
                  Hrzn: c.originalEffectsReferencePoint.x,
                  Vrtc: c.originalEffectsReferencePoint.y,
                }),
                (d.LyrI = f),
                (d.layerSettings = []));
              for (let u of c.settings) {
                let h = {};
                (u.enabled !== void 0 && (h.enab = u.enabled),
                  u.offset && (h.Ofst = { Hrzn: u.offset.x, Vrtc: u.offset.y }),
                  u.effectsReferencePoint &&
                    (h.FXRefPoint = {
                      Hrzn: u.effectsReferencePoint.x,
                      Vrtc: u.effectsReferencePoint.y,
                    }),
                  (h.compList = u.compList),
                  d.layerSettings.push(h));
              }
              (0, A.writeVersionAndDescriptor)(e, '', 'null', d);
            },
            !0
          )));
    }
  );
  G(
    'PxSc',
    () => !1,
    (e, t) => {
      let n = (0, A.readVersionAndDescriptor)(e, !0);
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
      (0, A.writeVersionAndDescriptor)(e, '', 'PixelSource', i);
    }
  );
  G(
    'vstk',
    we('vectorStroke'),
    (e, t, n) => {
      let i = (0, A.readVersionAndDescriptor)(e);
      ((t.vectorStroke = {
        strokeEnabled: i.strokeEnabled,
        fillEnabled: i.fillEnabled,
        lineWidth: (0, A.parseUnits)(i.strokeStyleLineWidth),
        lineDashOffset: (0, A.parseUnits)(i.strokeStyleLineDashOffset),
        miterLimit: i.strokeStyleMiterLimit,
        lineCapType: A.strokeStyleLineCapType.decode(i.strokeStyleLineCapType),
        lineJoinType: A.strokeStyleLineJoinType.decode(i.strokeStyleLineJoinType),
        lineAlignment: A.strokeStyleLineAlignment.decode(i.strokeStyleLineAlignment),
        scaleLock: i.strokeStyleScaleLock,
        strokeAdjust: i.strokeStyleStrokeAdjust,
        lineDashSet: i.strokeStyleLineDashSet.map(A.parseUnits),
        blendMode: A.BlnM.decode(i.strokeStyleBlendMode),
        opacity: (0, A.parsePercent)(i.strokeStyleOpacity),
        content: (0, A.parseVectorContent)(i.strokeStyleContent),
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
          strokeStyleLineCapType: A.strokeStyleLineCapType.encode(o.lineCapType),
          strokeStyleLineJoinType: A.strokeStyleLineJoinType.encode(o.lineJoinType),
          strokeStyleLineAlignment: A.strokeStyleLineAlignment.encode(o.lineAlignment),
          strokeStyleScaleLock: !!o.scaleLock,
          strokeStyleStrokeAdjust: !!o.strokeAdjust,
          strokeStyleLineDashSet: o.lineDashSet || [],
          strokeStyleBlendMode: A.BlnM.encode(o.blendMode),
          strokeStyleOpacity: (0, A.unitsPercent)((i = o.opacity) !== null && i !== void 0 ? i : 1),
          strokeStyleContent: (0, A.serializeVectorContent)(
            o.content || { type: 'color', color: { r: 0, g: 0, b: 0 } }
          ).descriptor,
          strokeStyleResolution: (r = o.resolution) !== null && r !== void 0 ? r : 72,
        };
      (0, A.writeVersionAndDescriptor)(e, '', 'strokeStyle', s);
    }
  );
  G(
    'artb',
    we('artboard'),
    (e, t, n) => {
      let i = (0, A.readVersionAndDescriptor)(e),
        r = i.artboardRect;
      ((t.artboard = {
        rect: { top: r['Top '], left: r.Left, bottom: r.Btom, right: r.Rght },
        guideIndices: i.guideIndeces,
        presetName: i.artboardPresetName,
        color: (0, A.parseColor)(i['Clr ']),
        backgroundType: i.artboardBackgroundType,
      }),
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
          'Clr ': (0, A.serializeColor)(i.color),
          artboardBackgroundType: (n = i.backgroundType) !== null && n !== void 0 ? n : 1,
        };
      (0, A.writeVersionAndDescriptor)(e, '', 'artboard', o);
    }
  );
  G(
    'sn2P',
    we('usingAlignedRendering'),
    (e, t) => (t.usingAlignedRendering = !!(0, x.readUint32)(e)),
    (e, t) => (0, k.writeUint32)(e, t.usingAlignedRendering ? 1 : 0)
  );
  var Ai = ['unknown', 'vector', 'raster', 'image stack'];
  function Zd(e) {
    var t, n, i, r, o, s;
    let a = Object.assign(
      Object.assign(
        { style: A.warpStyle.decode(e.warpStyle) },
        e.warpValues ? { values: e.warpValues } : { value: e.warpValue || 0 }
      ),
      {
        perspective: e.warpPerspective || 0,
        perspectiveOther: e.warpPerspectiveOther || 0,
        rotate: A.Ornt.decode(e.warpRotate),
        bounds: e.bounds && {
          top: (0, A.parseUnitsOrNumber)(e.bounds['Top ']),
          left: (0, A.parseUnitsOrNumber)(e.bounds.Left),
          bottom: (0, A.parseUnitsOrNumber)(e.bounds.Btom),
          right: (0, A.parseUnitsOrNumber)(e.bounds.Rght),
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
  function pl(e) {
    var t, n;
    return (
      e.deformNumCols != null ||
      e.deformNumRows != null ||
      ((t = e.customEnvelopeWarp) === null || t === void 0 ? void 0 : t.quiltSliceX) ||
      ((n = e.customEnvelopeWarp) === null || n === void 0 ? void 0 : n.quiltSliceY)
    );
  }
  function Qo(e) {
    let t = e.bounds,
      n = Object.assign(
        Object.assign(
          { warpStyle: A.warpStyle.encode(e.style) },
          e.values ? { warpValues: e.values } : { warpValue: e.value || 0 }
        ),
        {
          warpPerspective: e.perspective || 0,
          warpPerspectiveOther: e.perspectiveOther || 0,
          warpRotate: A.Ornt.encode(e.rotate),
          bounds: {
            'Top ': (0, A.unitsValue)((t && t.top) || { units: 'Pixels', value: 0 }, 'bounds.top'),
            Left: (0, A.unitsValue)((t && t.left) || { units: 'Pixels', value: 0 }, 'bounds.left'),
            Btom: (0, A.unitsValue)(
              (t && t.bottom) || { units: 'Pixels', value: 0 },
              'bounds.bottom'
            ),
            Rght: (0, A.unitsValue)(
              (t && t.right) || { units: 'Pixels', value: 0 },
              'bounds.right'
            ),
          },
          uOrder: e.uOrder || 0,
          vOrder: e.vOrder || 0,
        }
      ),
      i = pl(e);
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
  G(
    'PlLd',
    we('placedLayer'),
    (e, t, n) => {
      if ((0, x.readSignature)(e) !== 'plcL') throw new Error('Invalid PlLd signature');
      if ((0, x.readInt32)(e) !== 3) throw new Error('Invalid PlLd version');
      let i = (0, x.readPascalString)(e, 1),
        r = (0, x.readInt32)(e),
        o = (0, x.readInt32)(e);
      (0, x.readInt32)(e);
      let s = (0, x.readInt32)(e);
      if (!Ai[s]) throw new Error('Invalid PlLd type');
      let a = [];
      for (let f = 0; f < 8; f++) a.push((0, x.readFloat64)(e));
      let c = (0, x.readInt32)(e);
      if (c !== 0) throw new Error(`Invalid Warp version ${c}`);
      let l = (0, A.readVersionAndDescriptor)(e);
      ((t.placedLayer = t.placedLayer || {
        id: i,
        type: Ai[s],
        pageNumber: r,
        totalPages: o,
        transform: a,
        warp: Zd(l),
      }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.placedLayer;
      if (
        ((0, k.writeSignature)(e, 'plcL'),
        (0, k.writeInt32)(e, 3),
        !n.id ||
          typeof n.id != 'string' ||
          !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(n.id))
      )
        throw new Error(
          'Placed layer ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
        );
      if (
        ((0, k.writePascalString)(e, n.id, 1),
        (0, k.writeInt32)(e, n.pageNumber || 1),
        (0, k.writeInt32)(e, n.totalPages || 1),
        (0, k.writeInt32)(e, 16),
        Ai.indexOf(n.type) === -1)
      )
        throw new Error('Invalid placedLayer type');
      (0, k.writeInt32)(e, Ai.indexOf(n.type));
      for (let s = 0; s < 8; s++) (0, k.writeFloat64)(e, n.transform[s]);
      (0, k.writeInt32)(e, 0);
      let i = Xd(n),
        o = pl(i) ? 'quiltWarp' : 'warp';
      (0, A.writeVersionAndDescriptor)(e, '', o, Qo(i), o);
    }
  );
  function D1(e) {
    return new Float32Array(e.buffer.slice(e.byteOffset), 0, e.byteLength / 4);
  }
  function O1(e) {
    return new Uint32Array(e.buffer.slice(e.byteOffset), 0, e.byteLength / 4);
  }
  function fl(e) {
    return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
  }
  function Jo(e) {
    let t = [];
    for (let n = 0; n < e.length; n += 2) t.push({ x: e[n], y: e[n + 1] });
    return t;
  }
  function dr(e) {
    let t = [];
    for (let n = 0; n < e.length; n++) t.push(e[n].x, e[n].y);
    return t;
  }
  function zd(e) {
    return Jo(D1(e));
  }
  function hr(e) {
    return { x: (0, A.parseUnits)(e.Hrzn), y: (0, A.parseUnits)(e.Vrtc) };
  }
  function pr(e) {
    return {
      _name: '',
      _classID: 'Pnt ',
      Hrzn: (0, A.unitsValue)(e.x, 'x'),
      Vrtc: (0, A.unitsValue)(e.y, 'y'),
    };
  }
  function C1(e, t) {
    let n = {
      name: e['Nm  '],
      opacity: (0, A.parsePercent)(e.blendOptions.Opct),
      blendMode: A.BlnM.decode(e.blendOptions['Md  ']),
      enabled: e.enab,
      hasOptions: e.hasoptions,
      foregroundColor: (0, A.parseColor)(e.FrgC),
      backgroundColor: (0, A.parseColor)(e.BckC),
    };
    if ('Fltr' in e)
      switch (e.Fltr._classID) {
        case 'boxblur':
          return Object.assign(Object.assign({}, n), {
            type: 'box blur',
            filter: { radius: (0, A.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'GsnB':
          return Object.assign(Object.assign({}, n), {
            type: 'gaussian blur',
            filter: { radius: (0, A.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'MtnB':
          return Object.assign(Object.assign({}, n), {
            type: 'motion blur',
            filter: { angle: e.Fltr.Angl, distance: (0, A.parseUnits)(e.Fltr.Dstn) },
          });
        case 'RdlB':
          return Object.assign(Object.assign({}, n), {
            type: 'radial blur',
            filter: {
              amount: e.Fltr.Amnt,
              method: A.BlrM.decode(e.Fltr.BlrM),
              quality: A.BlrQ.decode(e.Fltr.BlrQ),
            },
          });
        case 'shapeBlur':
          return Object.assign(Object.assign({}, n), {
            type: 'shape blur',
            filter: {
              radius: (0, A.parseUnits)(e.Fltr['Rds ']),
              customShape: { name: e.Fltr.customShape['Nm  '], id: e.Fltr.customShape.Idnt },
            },
          });
        case 'SmrB':
          return Object.assign(Object.assign({}, n), {
            type: 'smart blur',
            filter: {
              radius: e.Fltr['Rds '],
              threshold: e.Fltr.Thsh,
              quality: A.SmBQ.decode(e.Fltr.SmBQ),
              mode: A.SmBM.decode(e.Fltr.SmBM),
            },
          });
        case 'surfaceBlur':
          return Object.assign(Object.assign({}, n), {
            type: 'surface blur',
            filter: { radius: (0, A.parseUnits)(e.Fltr['Rds ']), threshold: e.Fltr.Thsh },
          });
        case 'Dspl':
          return Object.assign(Object.assign({}, n), {
            type: 'displace',
            filter: {
              horizontalScale: e.Fltr.HrzS,
              verticalScale: e.Fltr.VrtS,
              displacementMap: A.DspM.decode(e.Fltr.DspM),
              undefinedAreas: A.UndA.decode(e.Fltr.UndA),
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
            filter: { conversion: A.Cnvr.decode(e.Fltr.Cnvr) },
          });
        case 'Rple':
          return Object.assign(Object.assign({}, n), {
            type: 'ripple',
            filter: { amount: e.Fltr.Amnt, size: A.RplS.decode(e.Fltr.RplS) },
          });
        case 'Shr ':
          return Object.assign(Object.assign({}, n), {
            type: 'shear',
            filter: {
              shearPoints: e.Fltr.ShrP.map(i => ({ x: i.Hrzn, y: i.Vrtc })),
              shearStart: e.Fltr.ShrS,
              shearEnd: e.Fltr.ShrE,
              undefinedAreas: A.UndA.decode(e.Fltr.UndA),
            },
          });
        case 'Sphr':
          return Object.assign(Object.assign({}, n), {
            type: 'spherize',
            filter: { amount: e.Fltr.Amnt, mode: A.SphM.decode(e.Fltr.SphM) },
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
              type: A.Wvtp.decode(e.Fltr.Wvtp),
              wavelength: { min: e.Fltr.WLMn, max: e.Fltr.WLMx },
              amplitude: { min: e.Fltr.AmMn, max: e.Fltr.AmMx },
              scale: { x: e.Fltr.SclH, y: e.Fltr.SclV },
              randomSeed: e.Fltr.RndS,
              undefinedAreas: A.UndA.decode(e.Fltr.UndA),
            },
          });
        case 'ZgZg':
          return Object.assign(Object.assign({}, n), {
            type: 'zigzag',
            filter: { amount: e.Fltr.Amnt, ridges: e.Fltr.NmbR, style: A.ZZTy.decode(e.Fltr.ZZTy) },
          });
        case 'AdNs':
          return Object.assign(Object.assign({}, n), {
            type: 'add noise',
            filter: {
              amount: (0, A.parsePercent)(e.Fltr.Nose),
              distribution: A.Dstr.decode(e.Fltr.Dstr),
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
            filter: { radius: (0, A.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'denoise':
          return Object.assign(Object.assign({}, n), {
            type: 'reduce noise',
            filter: {
              preset: e.Fltr.preset,
              removeJpegArtifact: e.Fltr.removeJPEGArtifact,
              reduceColorNoise: (0, A.parsePercent)(e.Fltr.ClNs),
              sharpenDetails: (0, A.parsePercent)(e.Fltr.Shrp),
              channelDenoise: e.Fltr.channelDenoise.map(i =>
                Object.assign(
                  { channels: i.Chnl.map(A.Chnl.decode), amount: i.Amnt },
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
            filter: { type: A.MztT.decode(e.Fltr.MztT), randomSeed: e.Fltr.FlRs },
          });
        case 'Msc ':
          return Object.assign(Object.assign({}, n), {
            type: 'mosaic',
            filter: { cellSize: (0, A.parseUnits)(e.Fltr.ClSz) },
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
              lensType: A.Lns.decode(e.Fltr['Lns ']),
            },
          });
        case 'smartSharpen':
          return Object.assign(Object.assign({}, n), {
            type: 'smart sharpen',
            filter: {
              amount: (0, A.parsePercent)(e.Fltr.Amnt),
              radius: (0, A.parseUnits)(e.Fltr['Rds ']),
              threshold: e.Fltr.Thsh,
              angle: e.Fltr.Angl,
              moreAccurate: e.Fltr.moreAccurate,
              blur: A.blurType.decode(e.Fltr.blur),
              preset: e.Fltr.preset,
              shadow: {
                fadeAmount: (0, A.parsePercent)(e.Fltr.sdwM.Amnt),
                tonalWidth: (0, A.parsePercent)(e.Fltr.sdwM.Wdth),
                radius: e.Fltr.sdwM['Rds '],
              },
              highlight: {
                fadeAmount: (0, A.parsePercent)(e.Fltr.hglM.Amnt),
                tonalWidth: (0, A.parsePercent)(e.Fltr.hglM.Wdth),
                radius: e.Fltr.hglM['Rds '],
              },
            },
          });
        case 'UnsM':
          return Object.assign(Object.assign({}, n), {
            type: 'unsharp mask',
            filter: {
              amount: (0, A.parsePercent)(e.Fltr.Amnt),
              radius: (0, A.parseUnits)(e.Fltr['Rds ']),
              threshold: e.Fltr.Thsh,
            },
          });
        case 'Dfs ':
          return Object.assign(Object.assign({}, n), {
            type: 'diffuse',
            filter: { mode: A.DfsM.decode(e.Fltr['Md  ']), randomSeed: e.Fltr.FlRs },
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
              type: A.ExtT.decode(e.Fltr.ExtT),
              size: e.Fltr.ExtS,
              depth: e.Fltr.ExtD,
              depthMode: A.ExtR.decode(e.Fltr.ExtR),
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
              fillEmptyAreaWith: A.FlCl.decode(e.Fltr.FlCl),
              randomSeed: e.Fltr.FlRs,
            },
          });
        case 'TrcC':
          return Object.assign(Object.assign({}, n), {
            type: 'trace contour',
            filter: { level: e.Fltr['Lvl '], edge: A.CntE.decode(e.Fltr['Edg ']) },
          });
        case 'Wnd ':
          return Object.assign(Object.assign({}, n), {
            type: 'wind',
            filter: { method: A.WndM.decode(e.Fltr.WndM), direction: A.Drct.decode(e.Fltr.Drct) },
          });
        case 'Dntr':
          return Object.assign(Object.assign({}, n), {
            type: 'de-interlace',
            filter: {
              eliminate: A.IntE.decode(e.Fltr.IntE),
              newFieldsBy: A.IntC.decode(e.Fltr.IntC),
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
            filter: { radius: (0, A.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Mxm ':
          return Object.assign(Object.assign({}, n), {
            type: 'maximum',
            filter: { radius: (0, A.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Mnm ':
          return Object.assign(Object.assign({}, n), {
            type: 'minimum',
            filter: { radius: (0, A.parseUnits)(e.Fltr['Rds ']) },
          });
        case 'Ofst':
          return Object.assign(Object.assign({}, n), {
            type: 'offset',
            filter: {
              horizontal: e.Fltr.Hrzn,
              vertical: e.Fltr.Vrtc,
              undefinedAreas: A.FlMd.decode(e.Fltr['Fl  ']),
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
              puppetShapeList: e.Fltr.puppetShapeList.map(i => ({
                rigidType: i.rigidType,
                originalVertexArray: zd(i.originalVertexArray),
                deformedVertexArray: zd(i.deformedVertexArray),
                indexArray: Array.from(O1(i.indexArray)),
                pinOffsets: Jo(i.pinOffsets),
                posFinalPins: Jo(i.posFinalPins),
                pinVertexIndices: i.pinVertexIndices,
                selectedPin: i.selectedPin,
                pinPosition: Jo(i.PinP),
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
                        anchor: hr(s.Anch),
                        forward: hr(s['Fwd ']),
                        backward: hr(s['Bwd ']),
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
          for (let o = 0; o < ct.length && r[`PN${ct[o]}a`]; o++)
            for (let s = 0; s < ct.length && r[`PN${ct[o]}${ct[s]}`]; s++)
              i.push({ name: r[`PN${ct[o]}${ct[s]}`], value: r[`PF${ct[o]}${ct[s]}`] });
          return Object.assign(Object.assign({}, n), {
            type: 'oil paint plugin',
            filter: { name: e.Fltr.KnNm, gpu: e.Fltr.GpuY, lighting: e.Fltr.LIWy, parameters: i },
          });
        }
        case 'HsbP':
          return Object.assign(Object.assign({}, n), {
            type: 'hsb/hsl',
            filter: { inputMode: A.ClrS.decode(e.Fltr.Inpt), rowOrder: A.ClrS.decode(e.Fltr.Otpt) },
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
              vertices: e.Fltr.vertices.map(hr),
              warpedVertices: e.Fltr.warpedVertices.map(hr),
              quads: e.Fltr.quads.map(i => i.indices),
            },
          });
        case 'Crvs':
          return Object.assign(Object.assign({}, n), {
            type: 'curves',
            filter: Object.assign(
              { presetKind: A.presetKindType.decode(e.Fltr.presetKind) },
              e.Fltr.Adjs
                ? {
                    adjustments: e.Fltr.Adjs.map(i => {
                      let r = i.Chnl.map(A.Chnl.decode);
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
      }
  }
  function L1(e, t) {
    return {
      enabled: e.enab,
      validAtPosition: e.validAtPosition,
      maskEnabled: e.filterMaskEnable,
      maskLinked: e.filterMaskLinked,
      maskExtendWithWhite: e.filterMaskExtendWithWhite,
      list: e.filterFXList.map(n => C1(n, t)).filter(n => !!n),
    };
  }
  function Gt(e) {
    return (0, A.unitsValue)(e.radius, 'radius');
  }
  function P1(e) {
    let t = {
      _name: '',
      _classID: 'filterFX',
      'Nm  ': e.name,
      blendOptions: {
        _name: '',
        _classID: 'blendOptions',
        Opct: (0, A.unitsPercentF)(e.opacity),
        'Md  ': A.BlnM.encode(e.blendMode),
      },
      enab: e.enabled,
      hasoptions: e.hasOptions,
      FrgC: (0, A.serializeColor)(e.foregroundColor),
      BckC: (0, A.serializeColor)(e.backgroundColor),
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
          Fltr: { _name: 'Box Blur', _classID: 'boxblur', 'Rds ': Gt(e.filter) },
          filterID: 697,
        });
      case 'gaussian blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Gaussian Blur', _classID: 'GsnB', 'Rds ': Gt(e.filter) },
          filterID: 1198747202,
        });
      case 'motion blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Motion Blur',
            _classID: 'MtnB',
            Angl: e.filter.angle,
            Dstn: (0, A.unitsValue)(e.filter.distance, 'distance'),
          },
          filterID: 1299476034,
        });
      case 'radial blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Radial Blur',
            _classID: 'RdlB',
            Amnt: e.filter.amount,
            BlrM: A.BlrM.encode(e.filter.method),
            BlrQ: A.BlrQ.encode(e.filter.quality),
          },
          filterID: 1382313026,
        });
      case 'shape blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Shape Blur',
            _classID: 'shapeBlur',
            'Rds ': Gt(e.filter),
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
            SmBQ: A.SmBQ.encode(e.filter.quality),
            SmBM: A.SmBM.encode(e.filter.mode),
          },
          filterID: 1399681602,
        });
      case 'surface blur':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Surface Blur',
            _classID: 'surfaceBlur',
            'Rds ': Gt(e.filter),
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
            DspM: A.DspM.encode(e.filter.displacementMap),
            UndA: A.UndA.encode(e.filter.undefinedAreas),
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
            Cnvr: A.Cnvr.encode(e.filter.conversion),
          },
          filterID: 1349284384,
        });
      case 'ripple':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Ripple',
            _classID: 'Rple',
            Amnt: e.filter.amount,
            RplS: A.RplS.encode(e.filter.size),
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
            UndA: A.UndA.encode(e.filter.undefinedAreas),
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
            SphM: A.SphM.encode(e.filter.mode),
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
            Wvtp: A.Wvtp.encode(e.filter.type),
            NmbG: e.filter.numberOfGenerators,
            WLMn: e.filter.wavelength.min,
            WLMx: e.filter.wavelength.max,
            AmMn: e.filter.amplitude.min,
            AmMx: e.filter.amplitude.max,
            SclH: e.filter.scale.x,
            SclV: e.filter.scale.y,
            UndA: A.UndA.encode(e.filter.undefinedAreas),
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
            ZZTy: A.ZZTy.encode(e.filter.style),
          },
          filterID: 1516722791,
        });
      case 'add noise':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Add Noise',
            _classID: 'AdNs',
            Dstr: A.Dstr.encode(e.filter.distribution),
            Nose: (0, A.unitsPercentF)(e.filter.amount),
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
          Fltr: { _name: 'Median', _classID: 'Mdn ', 'Rds ': Gt(e.filter) },
          filterID: 1298427424,
        });
      case 'reduce noise':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Reduce Noise',
            _classID: 'denoise',
            ClNs: (0, A.unitsPercentF)(e.filter.reduceColorNoise),
            Shrp: (0, A.unitsPercentF)(e.filter.sharpenDetails),
            removeJPEGArtifact: e.filter.removeJpegArtifact,
            channelDenoise: e.filter.channelDenoise.map(n =>
              Object.assign(
                {
                  _name: '',
                  _classID: 'channelDenoiseParams',
                  Chnl: n.channels.map(i => A.Chnl.encode(i)),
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
            MztT: A.MztT.encode(e.filter.type),
            FlRs: e.filter.randomSeed,
          },
          filterID: 1299870830,
        });
      case 'mosaic':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Mosaic',
            _classID: 'Msc ',
            ClSz: (0, A.unitsValue)(e.filter.cellSize, 'cellSize'),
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
            'Lns ': A.Lns.encode(e.filter.lensType),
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
            Amnt: (0, A.unitsPercentF)(e.filter.amount),
            'Rds ': Gt(e.filter),
            Thsh: e.filter.threshold,
            Angl: e.filter.angle,
            moreAccurate: e.filter.moreAccurate,
            blur: A.blurType.encode(e.filter.blur),
            preset: e.filter.preset,
            sdwM: {
              _name: 'Parameters',
              _classID: 'adaptCorrectTones',
              Amnt: (0, A.unitsPercentF)(e.filter.shadow.fadeAmount),
              Wdth: (0, A.unitsPercentF)(e.filter.shadow.tonalWidth),
              'Rds ': e.filter.shadow.radius,
            },
            hglM: {
              _name: 'Parameters',
              _classID: 'adaptCorrectTones',
              Amnt: (0, A.unitsPercentF)(e.filter.highlight.fadeAmount),
              Wdth: (0, A.unitsPercentF)(e.filter.highlight.tonalWidth),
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
            Amnt: (0, A.unitsPercentF)(e.filter.amount),
            'Rds ': Gt(e.filter),
            Thsh: e.filter.threshold,
          },
          filterID: 1433301837,
        });
      case 'diffuse':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Diffuse',
            _classID: 'Dfs ',
            'Md  ': A.DfsM.encode(e.filter.mode),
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
            ExtT: A.ExtT.encode(e.filter.type),
            ExtR: A.ExtR.encode(e.filter.depthMode),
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
            FlCl: A.FlCl.encode(e.filter.fillEmptyAreaWith),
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
            'Edg ': A.CntE.encode(e.filter.edge),
          },
          filterID: 1416782659,
        });
      case 'wind':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Wind',
            _classID: 'Wnd ',
            WndM: A.WndM.encode(e.filter.method),
            Drct: A.Drct.encode(e.filter.direction),
          },
          filterID: 1466852384,
        });
      case 'de-interlace':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'De-Interlace',
            _classID: 'Dntr',
            IntE: A.IntE.encode(e.filter.eliminate),
            IntC: A.IntC.encode(e.filter.newFieldsBy),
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
          Fltr: { _name: 'High Pass', _classID: 'HghP', 'Rds ': Gt(e.filter) },
          filterID: 1214736464,
        });
      case 'maximum':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Maximum', _classID: 'Mxm ', 'Rds ': Gt(e.filter) },
          filterID: 1299737888,
        });
      case 'minimum':
        return Object.assign(Object.assign({}, t), {
          Fltr: { _name: 'Minimum', _classID: 'Mnm ', 'Rds ': Gt(e.filter) },
          filterID: 1299082528,
        });
      case 'offset':
        return Object.assign(Object.assign({}, t), {
          Fltr: {
            _name: 'Offset',
            _classID: 'Ofst',
            Hrzn: e.filter.horizontal,
            Vrtc: e.filter.vertical,
            'Fl  ': A.FlMd.encode(e.filter.undefinedAreas),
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
            puppetShapeList: e.filter.puppetShapeList.map(n => ({
              _name: '',
              _classID: 'puppetShape',
              rigidType: n.rigidType,
              VrsM: 1,
              VrsN: 0,
              originalVertexArray: fl(new Float32Array(dr(n.originalVertexArray))),
              deformedVertexArray: fl(new Float32Array(dr(n.deformedVertexArray))),
              indexArray: fl(new Uint32Array(n.indexArray)),
              pinOffsets: dr(n.pinOffsets),
              posFinalPins: dr(n.posFinalPins),
              pinVertexIndices: n.pinVertexIndices,
              PinP: dr(n.pinPosition),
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
                      Anch: pr(o.anchor),
                      'Fwd ': pr(o.forward),
                      'Bwd ': pr(o.backward),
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
            s = `${ct[Math.floor(i / ct.length)]}${ct[i % ct.length]}`;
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
            vertices: e.filter.vertices.map(pr),
            warpedVertices: e.filter.warpedVertices.map(pr),
            quads: e.filter.quads.map(n => ({ indices: n })),
          },
          filterID: 442,
        });
      case 'curves':
        return Object.assign(Object.assign({}, t), {
          Fltr: Object.assign(
            {
              _name: 'Curves',
              _classID: 'Crvs',
              presetKind: A.presetKindType.encode(e.filter.presetKind),
            },
            e.filter.adjustments
              ? {
                  Adjs: e.filter.adjustments.map(n =>
                    'curve' in n
                      ? {
                          _name: '',
                          _classID: 'CrvA',
                          Chnl: n.channels.map(A.Chnl.encode),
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
                          Chnl: n.channels.map(A.Chnl.encode),
                          Mpng: n.values,
                        }
                  ),
                }
              : {}
          ),
          filterID: 1131574899,
        });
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
      default:
        throw new Error(`Unknow filter type: ${e.type}`);
    }
  }
  function Xd(e) {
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
  G(
    'SoLd',
    we('placedLayer'),
    (e, t, n) => {
      if ((0, x.readSignature)(e) !== 'soLD') throw new Error('Invalid SoLd type');
      let i = (0, x.readInt32)(e);
      if (i !== 4 && i !== 5) throw new Error('Invalid SoLd version');
      let r = (0, A.readVersionAndDescriptor)(e, !0);
      ((t.placedLayer = {
        id: r.Idnt,
        placed: r.placed,
        type: Ai[r.Type],
        pageNumber: r.PgNm,
        totalPages: r.totalPages,
        frameStep: (0, A.frac)(r.frameStep),
        duration: (0, A.frac)(r.duration),
        frameCount: r.frameCount,
        transform: r.Trnf,
        width: r['Sz  '].Wdth,
        height: r['Sz  '].Hght,
        resolution: (0, A.parseUnits)(r.Rslt),
        warp: Zd(r.quiltWarp || r.warp),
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
        r.filterFX && (t.placedLayer.filter = L1(r.filterFX, e)),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n, i;
      ((0, k.writeSignature)(e, 'soLD'), (0, k.writeInt32)(e, 4));
      let r = t.placedLayer;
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
          Type: Ai.indexOf(r.type),
          Trnf: r.transform,
          nonAffineTransform: (i = r.nonAffineTransform) !== null && i !== void 0 ? i : r.transform,
          warp: Qo(Xd(r)),
          'Sz  ': { _name: '', _classID: 'Pnt ', Wdth: r.width || 0, Hght: r.height || 0 },
          Rslt: r.resolution
            ? (0, A.unitsValue)(r.resolution, 'resolution')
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
            filterFXList: r.filter.list.map(s => P1(s)),
          }),
        r.warp && pl(r.warp))
      ) {
        let s = Qo(r.warp);
        ((o.quiltWarp = s),
          (o.warp = {
            warpStyle: 'warpStyle.warpNone',
            warpValue: s.warpValue,
            warpPerspective: s.warpPerspective,
            warpPerspectiveOther: s.warpPerspectiveOther,
            warpRotate: s.warpRotate,
            bounds: s.bounds,
            uOrder: s.uOrder,
            vOrder: s.vOrder,
          }));
      } else delete o.quiltWarp;
      (r.comp && (o.comp = r.comp),
        r.compInfo && (o.compInfo = r.compInfo),
        (0, A.writeVersionAndDescriptor)(e, '', 'null', o, o.quiltWarp ? 'quiltWarp' : 'warp'));
    }
  );
  An('SoLE', 'SoLd');
  G(
    'fxrp',
    we('referencePoint'),
    (e, t) => {
      t.referencePoint = { x: (0, x.readFloat64)(e), y: (0, x.readFloat64)(e) };
    },
    (e, t) => {
      ((0, k.writeFloat64)(e, t.referencePoint.x), (0, k.writeFloat64)(e, t.referencePoint.y));
    }
  );
  G(
    'Lr16',
    () => !1,
    (e, t, n, i, r) => {
      (0, x.readLayerInfo)(e, i, r);
    },
    (e, t) => {}
  );
  G(
    'Lr32',
    () => !1,
    (e, t, n, i, r) => {
      (0, x.readLayerInfo)(e, i, r);
    },
    (e, t) => {}
  );
  G(
    'LMsk',
    we('userMask'),
    (e, t) => {
      if (
        ((t.userMask = { colorSpace: (0, x.readColor)(e), opacity: (0, x.readUint16)(e) / 255 }),
        (0, x.readUint8)(e) !== 128)
      )
        throw new Error('Invalid flag value');
      (0, x.skipBytes)(e, 1);
    },
    (e, t) => {
      let n = t.userMask;
      ((0, k.writeColor)(e, n.colorSpace),
        (0, k.writeUint16)(e, (0, ft.clamp)(n.opacity, 0, 1) * 255),
        (0, k.writeUint8)(e, 128),
        (0, k.writeZeros)(e, 1));
    }
  );
  ft.MOCK_HANDLERS
    ? G(
        'Patt',
        e => e._Patt !== void 0,
        (e, t, n) => {
          t._Patt = (0, x.readBytes)(e, n());
        },
        (e, t) => !1
      )
    : G(
        'Patt',
        e => !!(e.patterns && e.patterns.length > 0),
        (e, t, n) => {
          for (; n() > 0;) {
            let i = (0, x.readPattern)(e);
            (t.patterns === void 0 && (t.patterns = []), t.patterns.push(i));
          }
        },
        (e, t, n, i) => {
          let r = t.patterns || [];
          for (let o of r) (0, k.writePattern)(e, o);
        }
      );
  An('Pat2', 'Patt');
  An('Pat3', 'Patt');
  ft.MOCK_HANDLERS &&
    G(
      'CAI ',
      e => e._CAI_ !== void 0,
      (e, t, n) => {
        t._CAI_ = (0, x.readBytes)(e, n());
      },
      (e, t) => {
        (0, k.writeBytes)(e, t._CAI_);
      }
    );
  ft.MOCK_HANDLERS &&
    G(
      'OCIO',
      e => e._OCIO !== void 0,
      (e, t, n) => {
        t._OCIO = (0, x.readBytes)(e, n());
      },
      (e, t) => {
        (0, k.writeBytes)(e, t._OCIO);
      }
    );
  ft.MOCK_HANDLERS &&
    G(
      'GenI',
      e => e._GenI !== void 0,
      (e, t, n) => {
        t._GenI = (0, x.readBytes)(e, n());
      },
      (e, t) => {
        (0, k.writeBytes)(e, t._GenI);
      }
    );
  function Bd(e) {
    let t = (0, x.readInt32)(e),
      n = (0, x.readInt32)(e),
      i = (0, x.readInt32)(e),
      r = (0, x.readInt32)(e);
    return { top: t, left: n, bottom: i, right: r };
  }
  function jd(e, t) {
    ((0, k.writeInt32)(e, t.top),
      (0, k.writeInt32)(e, t.left),
      (0, k.writeInt32)(e, t.bottom),
      (0, k.writeInt32)(e, t.right));
  }
  G(
    'Anno',
    e => e.annotations !== void 0,
    (e, t, n) => {
      let i = (0, x.readUint16)(e),
        r = (0, x.readUint16)(e);
      if (i !== 2 || r !== 1) throw new Error('Invalid Anno version');
      let o = (0, x.readUint32)(e),
        s = [];
      for (let a = 0; a < o; a++) {
        (0, x.readUint32)(e);
        let c = (0, x.readSignature)(e),
          l = !!(0, x.readUint8)(e);
        ((0, x.readUint8)(e), (0, x.readUint16)(e));
        let f = Bd(e),
          d = Bd(e),
          u = (0, x.readColor)(e),
          h = (0, x.readPascalString)(e, 2),
          p = (0, x.readPascalString)(e, 2),
          v = (0, x.readPascalString)(e, 2);
        ((0, x.readUint32)(e), (0, x.readSignature)(e));
        let m = (0, x.readUint32)(e),
          g;
        if (c === 'txtA')
          (m >= 2 && (0, x.readUint16)(e) === 65279
            ? (g = (0, x.readUnicodeStringWithLength)(e, (m - 2) / 2))
            : ((e.offset -= 2), (g = (0, x.readAsciiString)(e, m))),
            (g = g.replace(
              /\r/g,
              `
`
            )));
        else if (c === 'sndA') g = (0, x.readBytes)(e, m);
        else throw new Error('Unknown annotation type');
        s.push({
          type: c === 'txtA' ? 'text' : 'sound',
          open: l,
          iconLocation: f,
          popupLocation: d,
          color: u,
          author: h,
          name: p,
          date: v,
          data: g,
        });
      }
      ((t.annotations = s), (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.annotations;
      ((0, k.writeUint16)(e, 2), (0, k.writeUint16)(e, 1), (0, k.writeUint32)(e, n.length));
      for (let i of n) {
        let r = i.type === 'sound';
        if (r && !(i.data instanceof Uint8Array))
          throw new Error('Sound annotation data should be Uint8Array');
        if (!r && typeof i.data != 'string')
          throw new Error('Text annotation data should be string');
        let o = e.offset;
        ((0, k.writeUint32)(e, 0),
          (0, k.writeSignature)(e, r ? 'sndA' : 'txtA'),
          (0, k.writeUint8)(e, i.open ? 1 : 0),
          (0, k.writeUint8)(e, 28),
          (0, k.writeUint16)(e, 1),
          jd(e, i.iconLocation),
          jd(e, i.popupLocation),
          (0, k.writeColor)(e, i.color),
          (0, k.writePascalString)(e, i.author || '', 2),
          (0, k.writePascalString)(e, i.name || '', 2),
          (0, k.writePascalString)(e, i.date || '', 2));
        let s = e.offset;
        ((0, k.writeUint32)(e, 0),
          (0, k.writeSignature)(e, r ? 'sndM' : 'txtC'),
          (0, k.writeUint32)(e, 0));
        let a = e.offset;
        if (r) (0, k.writeBytes)(e, i.data);
        else {
          (0, k.writeUint16)(e, 65279);
          let c = i.data.replace(/\n/g, '\r');
          for (let l = 0; l < c.length; l++) (0, k.writeUint16)(e, c.charCodeAt(l));
        }
        (e.view.setUint32(o, e.offset - o, !1),
          e.view.setUint32(s, e.offset - s, !1),
          e.view.setUint32(a - 4, e.offset - a, !1));
      }
    }
  );
  function Wd(e) {
    G(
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
          let s = ll(t),
            a = t.offset,
            c = (0, x.readSignature)(t),
            l = (0, x.readInt32)(t),
            f = (0, x.readPascalString)(t, 1),
            d = (0, x.readUnicodeString)(t),
            u = (0, x.readSignature)(t).trim(),
            h = (0, x.readSignature)(t).trim(),
            p = ll(t),
            m = (0, x.readUint8)(t) ? (0, A.readVersionAndDescriptor)(t) : void 0,
            g = c === 'liFE' ? (0, A.readVersionAndDescriptor)(t) : void 0,
            w = { id: f, name: d };
          if (
            (u && (w.type = u),
            h && (w.creator = h),
            m &&
              (w.descriptor = {
                compInfo: { compID: m.compInfo.compID, originalCompID: m.compInfo.originalCompID },
              }),
            c === 'liFE' && l > 3)
          ) {
            let b = (0, x.readInt32)(t),
              I = (0, x.readUint8)(t),
              O = (0, x.readUint8)(t),
              S = (0, x.readUint8)(t),
              F = (0, x.readUint8)(t),
              M = (0, x.readFloat64)(t),
              E = Math.floor(M),
              C = (M - E) * 1e3;
            w.time = new Date(Date.UTC(b, I, O, S, F, E, C)).toISOString();
          }
          let y = c === 'liFE' ? ll(t) : 0;
          for (
            c === 'liFA' && (0, x.skipBytes)(t, 8),
              c === 'liFD' && (w.data = (0, x.readBytes)(t, p)),
              l >= 5 && (w.childDocumentID = (0, x.readUnicodeString)(t)),
              l >= 6 && (w.assetModTime = (0, x.readFloat64)(t)),
              l >= 7 && (w.assetLockedState = (0, x.readUint8)(t)),
              c === 'liFE' && l === 2 && (w.data = (0, x.readBytes)(t, y)),
              t.skipLinkedFilesData && (w.data = void 0),
              e === 'lnkE' &&
                (w.linkedFile = {
                  fileSize: y,
                  name: g?.['Nm  '] || '',
                  fullPath: g?.fullPath || '',
                  originalPath: g?.originalPath || '',
                  relativePath: g?.relPath || '',
                }),
              o.linkedFiles.push(w);
            s % 4;
          )
            s++;
          t.offset = a + s;
        }
        (0, x.skipBytes)(t, i());
      },
      (t, n) => {
        var i, r, o, s, a, c, l, f, d;
        let u = n;
        for (let h of u.linkedFiles) {
          if ((e === 'lnkE') != !!h.linkedFile) continue;
          let p = 2;
          (h.assetLockedState != null
            ? (p = 7)
            : h.assetModTime != null
              ? (p = 6)
              : h.childDocumentID != null
                ? (p = 5)
                : e === 'lnkE' && (p = 3),
            cl(t, 0));
          let v = t.offset;
          if (
            ((0, k.writeSignature)(t, e === 'lnkE' ? 'liFE' : h.data ? 'liFD' : 'liFA'),
            (0, k.writeInt32)(t, p),
            !h.id ||
              typeof h.id != 'string' ||
              !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(h.id))
          )
            throw new Error(
              'Linked file ID must be in a GUID format (example: 20953ddb-9391-11ec-b4f1-c15674f50bc4)'
            );
          if (
            ((0, k.writePascalString)(t, h.id, 1),
            (0, k.writeUnicodeStringWithPadding)(t, h.name || ''),
            (0, k.writeSignature)(t, h.type ? `${h.type}    `.substring(0, 4) : '    '),
            (0, k.writeSignature)(t, h.creator ? `${h.creator}    `.substring(0, 4) : '\0\0\0\0'),
            cl(t, h.data ? h.data.byteLength : 0),
            h.descriptor && h.descriptor.compInfo)
          ) {
            let g = {
              compInfo: {
                compID: h.descriptor.compInfo.compID,
                originalCompID: h.descriptor.compInfo.originalCompID,
              },
            };
            ((0, k.writeUint8)(t, 1), (0, A.writeVersionAndDescriptor)(t, '', 'null', g));
          } else (0, k.writeUint8)(t, 0);
          if (e === 'lnkE') {
            let g = {
              descVersion: 2,
              'Nm  ':
                (r = (i = h.linkedFile) === null || i === void 0 ? void 0 : i.name) !== null &&
                r !== void 0
                  ? r
                  : '',
              fullPath:
                (s = (o = h.linkedFile) === null || o === void 0 ? void 0 : o.fullPath) !== null &&
                s !== void 0
                  ? s
                  : '',
              originalPath:
                (c = (a = h.linkedFile) === null || a === void 0 ? void 0 : a.originalPath) !==
                  null && c !== void 0
                  ? c
                  : '',
              relPath:
                (f = (l = h.linkedFile) === null || l === void 0 ? void 0 : l.relativePath) !==
                  null && f !== void 0
                  ? f
                  : '',
            };
            (0, A.writeVersionAndDescriptor)(t, '', 'ExternalFileLink', g);
            let w = h.time ? new Date(h.time) : new Date();
            ((0, k.writeInt32)(t, w.getUTCFullYear()),
              (0, k.writeUint8)(t, w.getUTCMonth()),
              (0, k.writeUint8)(t, w.getUTCDate()),
              (0, k.writeUint8)(t, w.getUTCHours()),
              (0, k.writeUint8)(t, w.getUTCMinutes()),
              (0, k.writeFloat64)(t, w.getUTCSeconds() + w.getUTCMilliseconds() / 1e3));
          }
          (h.data
            ? (0, k.writeBytes)(t, h.data)
            : cl(t, ((d = h.linkedFile) === null || d === void 0 ? void 0 : d.fileSize) || 0),
            p >= 5 && (0, k.writeUnicodeStringWithPadding)(t, h.childDocumentID || ''),
            p >= 6 && (0, k.writeFloat64)(t, h.assetModTime || 0),
            p >= 7 && (0, k.writeUint8)(t, h.assetLockedState || 0));
          let m = t.offset - v;
          for (t.view.setUint32(v - 4, m, !1); m % 4;) (m++, (0, k.writeUint8)(t, 0));
        }
      }
    );
  }
  Wd('lnk2');
  Wd('lnkE');
  An('lnkD', 'lnk2');
  An('lnk3', 'lnk2');
  G(
    'pths',
    we('pathList'),
    (e, t) => {
      let n = (0, A.readVersionAndDescriptor)(e, !0);
      t.pathList = [];
    },
    (e, t) => {
      let n = { pathList: [] };
      (0, A.writeVersionAndDescriptor)(e, '', 'pathsDataClass', n);
    }
  );
  G(
    'lyvr',
    we('version'),
    (e, t) => (t.version = (0, x.readUint32)(e)),
    (e, t) => (0, k.writeUint32)(e, t.version)
  );
  G(
    'lfxs',
    () => !1,
    (e, t, n) => {
      if ((0, x.readUint32)(e) !== 0) throw new Error('Invalid lfxs version');
      let r = (0, A.readVersionAndDescriptor)(e);
      ((t.effects = (0, A.parseEffects)(r, !!e.logMissingFeatures)), (0, x.skipBytes)(e, n()));
    },
    (e, t, n, i) => {
      let r = (0, A.serializeEffects)(t.effects, !!i.logMissingFeatures, !0);
      ((0, k.writeUint32)(e, 0), (0, A.writeVersionAndDescriptor)(e, '', 'null', r));
    }
  );
  function $e(e) {
    return t => !!t.adjustment && t.adjustment.type === e;
  }
  G(
    'brit',
    $e('brightness/contrast'),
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
      ((0, k.writeInt16)(e, i.brightness || 0),
        (0, k.writeInt16)(e, i.contrast || 0),
        (0, k.writeInt16)(e, (n = i.meanValue) !== null && n !== void 0 ? n : 127),
        (0, k.writeUint8)(e, i.labColorOnly ? 1 : 0),
        (0, k.writeZeros)(e, 1));
    }
  );
  function Wo(e) {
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
  function _r(e, t) {
    ((0, k.writeInt16)(e, t.shadowInput),
      (0, k.writeInt16)(e, t.highlightInput),
      (0, k.writeInt16)(e, t.shadowOutput),
      (0, k.writeInt16)(e, t.highlightOutput),
      (0, k.writeInt16)(e, Math.round(t.midtoneInput * 100)));
  }
  G(
    'levl',
    $e('levels'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 2) throw new Error('Invalid levl version');
      ((t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
        type: 'levels',
        rgb: Wo(e),
        red: Wo(e),
        green: Wo(e),
        blue: Wo(e),
      })),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment,
        i = {
          shadowInput: 0,
          highlightInput: 255,
          shadowOutput: 0,
          highlightOutput: 255,
          midtoneInput: 1,
        };
      ((0, k.writeUint16)(e, 2),
        _r(e, n.rgb || i),
        _r(e, n.red || i),
        _r(e, n.green || i),
        _r(e, n.blue || i));
      for (let r = 0; r < 59; r++) _r(e, i);
    }
  );
  function Ko(e) {
    let t = (0, x.readUint16)(e),
      n = [];
    for (let i = 0; i < t; i++) {
      let r = (0, x.readInt16)(e),
        o = (0, x.readInt16)(e);
      n.push({ input: o, output: r });
    }
    return n;
  }
  function kn(e, t) {
    (0, k.writeUint16)(e, t.length);
    for (let n of t) ((0, k.writeUint16)(e, n.output), (0, k.writeUint16)(e, n.input));
  }
  G(
    'curv',
    $e('curves'),
    (e, t, n) => {
      if (((0, x.readUint8)(e), (0, x.readUint16)(e) !== 1))
        throw new Error('Invalid curv version');
      (0, x.readUint16)(e);
      let i = (0, x.readUint16)(e),
        r = { type: 'curves' };
      (i & 1 && (r.rgb = Ko(e)),
        i & 2 && (r.red = Ko(e)),
        i & 4 && (r.green = Ko(e)),
        i & 8 && (r.blue = Ko(e)),
        (t.adjustment = Object.assign(Object.assign({}, t.adjustment), r)),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment,
        { rgb: i, red: r, green: o, blue: s } = n,
        a = 0,
        c = 0;
      (i && i.length && ((a |= 1), c++),
        r && r.length && ((a |= 2), c++),
        o && o.length && ((a |= 4), c++),
        s && s.length && ((a |= 8), c++),
        (0, k.writeUint8)(e, 0),
        (0, k.writeUint16)(e, 1),
        (0, k.writeUint16)(e, 0),
        (0, k.writeUint16)(e, a),
        i && i.length && kn(e, i),
        r && r.length && kn(e, r),
        o && o.length && kn(e, o),
        s && s.length && kn(e, s),
        (0, k.writeSignature)(e, 'Crv '),
        (0, k.writeUint16)(e, 4),
        (0, k.writeUint16)(e, 0),
        (0, k.writeUint16)(e, c),
        i && i.length && ((0, k.writeUint16)(e, 0), kn(e, i)),
        r && r.length && ((0, k.writeUint16)(e, 1), kn(e, r)),
        o && o.length && ((0, k.writeUint16)(e, 2), kn(e, o)),
        s && s.length && ((0, k.writeUint16)(e, 3), kn(e, s)));
    }
  );
  G(
    'expA',
    $e('exposure'),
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
      ((0, k.writeUint16)(e, 1),
        (0, k.writeFloat32)(e, n.exposure),
        (0, k.writeFloat32)(e, n.offset),
        (0, k.writeFloat32)(e, n.gamma),
        (0, k.writeZeros)(e, 2));
    }
  );
  G(
    'vibA',
    $e('vibrance'),
    (e, t, n) => {
      let i = (0, A.readVersionAndDescriptor)(e);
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
        (0, A.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  function Gn(e) {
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
  function $n(e, t) {
    let n = t || {};
    ((0, k.writeInt16)(e, n.a || 0),
      (0, k.writeInt16)(e, n.b || 0),
      (0, k.writeInt16)(e, n.c || 0),
      (0, k.writeInt16)(e, n.d || 0),
      (0, k.writeInt16)(e, n.hue || 0),
      (0, k.writeInt16)(e, n.saturation || 0),
      (0, k.writeInt16)(e, n.lightness || 0));
  }
  G(
    'hue2',
    $e('hue/saturation'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 2) throw new Error('Invalid hue2 version');
      ((t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
        type: 'hue/saturation',
        master: Gn(e),
        reds: Gn(e),
        yellows: Gn(e),
        greens: Gn(e),
        cyans: Gn(e),
        blues: Gn(e),
        magentas: Gn(e),
      })),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, k.writeUint16)(e, 2),
        $n(e, n.master),
        $n(e, n.reds),
        $n(e, n.yellows),
        $n(e, n.greens),
        $n(e, n.cyans),
        $n(e, n.blues),
        $n(e, n.magentas));
    }
  );
  function ul(e) {
    return {
      cyanRed: (0, x.readInt16)(e),
      magentaGreen: (0, x.readInt16)(e),
      yellowBlue: (0, x.readInt16)(e),
    };
  }
  function dl(e, t) {
    ((0, k.writeInt16)(e, t.cyanRed || 0),
      (0, k.writeInt16)(e, t.magentaGreen || 0),
      (0, k.writeInt16)(e, t.yellowBlue || 0));
  }
  G(
    'blnc',
    $e('color balance'),
    (e, t, n) => {
      ((t.adjustment = {
        type: 'color balance',
        shadows: ul(e),
        midtones: ul(e),
        highlights: ul(e),
        preserveLuminosity: !!(0, x.readUint8)(e),
      }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      (dl(e, n.shadows || {}),
        dl(e, n.midtones || {}),
        dl(e, n.highlights || {}),
        (0, k.writeUint8)(e, n.preserveLuminosity ? 1 : 0),
        (0, k.writeZeros)(e, 1));
    }
  );
  G(
    'blwh',
    $e('black & white'),
    (e, t, n) => {
      let i = (0, A.readVersionAndDescriptor)(e);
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
        i.tintColor !== void 0 && (t.adjustment.tintColor = (0, A.parseColor)(i.tintColor)),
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
          tintColor: (0, A.serializeColor)(n.tintColor),
          bwPresetKind: n.presetKind || 0,
          blackAndWhitePresetFileName: n.presetFileName || '',
        };
      (0, A.writeVersionAndDescriptor)(e, '', 'null', i);
    }
  );
  G(
    'phfl',
    $e('photo filter'),
    (e, t, n) => {
      let i = (0, x.readUint16)(e);
      if (i !== 2 && i !== 3) throw new Error('Invalid phfl version');
      let r;
      (i === 2
        ? (r = (0, x.readColor)(e))
        : (r = {
            l: (0, x.readInt32)(e) / 100,
            a: (0, x.readInt32)(e) / 100,
            b: (0, x.readInt32)(e) / 100,
          }),
        (t.adjustment = {
          type: 'photo filter',
          color: r,
          density: (0, x.readUint32)(e) / 100,
          preserveLuminosity: !!(0, x.readUint8)(e),
        }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, k.writeUint16)(e, 2),
        (0, k.writeColor)(e, n.color || { l: 0, a: 0, b: 0 }),
        (0, k.writeUint32)(e, (n.density || 0) * 100),
        (0, k.writeUint8)(e, n.preserveLuminosity ? 1 : 0),
        (0, k.writeZeros)(e, 3));
    }
  );
  function Yo(e) {
    let t = (0, x.readInt16)(e),
      n = (0, x.readInt16)(e),
      i = (0, x.readInt16)(e);
    (0, x.skipBytes)(e, 2);
    let r = (0, x.readInt16)(e);
    return { red: t, green: n, blue: i, constant: r };
  }
  function gr(e, t) {
    let n = t || {};
    ((0, k.writeInt16)(e, n.red),
      (0, k.writeInt16)(e, n.green),
      (0, k.writeInt16)(e, n.blue),
      (0, k.writeZeros)(e, 2),
      (0, k.writeInt16)(e, n.constant));
  }
  G(
    'mixr',
    $e('channel mixer'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 1) throw new Error('Invalid mixr version');
      let i = (t.adjustment = Object.assign(Object.assign({}, t.adjustment), {
        type: 'channel mixer',
        monochrome: !!(0, x.readUint16)(e),
      }));
      (i.monochrome || ((i.red = Yo(e)), (i.green = Yo(e)), (i.blue = Yo(e))),
        (i.gray = Yo(e)),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, k.writeUint16)(e, 1),
        (0, k.writeUint16)(e, n.monochrome ? 1 : 0),
        n.monochrome
          ? (gr(e, n.gray), (0, k.writeZeros)(e, 30))
          : (gr(e, n.red), gr(e, n.green), gr(e, n.blue), gr(e, n.gray)));
    }
  );
  var Nd = (0, ft.createEnum)('colorLookupType', '3dlut', {
      '3dlut': '3DLUT',
      abstractProfile: 'abstractProfile',
      deviceLinkProfile: 'deviceLinkProfile',
    }),
    Vd = (0, ft.createEnum)('LUTFormatType', 'look', {
      look: 'LUTFormatLOOK',
      cube: 'LUTFormatCUBE',
      '3dl': 'LUTFormat3DL',
    }),
    qo = (0, ft.createEnum)('colorLookupOrder', 'rgb', { rgb: 'rgbOrder', bgr: 'bgrOrder' });
  G(
    'clrL',
    $e('color lookup'),
    (e, t, n) => {
      if ((0, x.readUint16)(e) !== 1) throw new Error('Invalid clrL version');
      let i = (0, A.readVersionAndDescriptor)(e);
      t.adjustment = { type: 'color lookup' };
      let r = t.adjustment;
      (i.lookupType !== void 0 && (r.lookupType = Nd.decode(i.lookupType)),
        i['Nm  '] !== void 0 && (r.name = i['Nm  ']),
        i.Dthr !== void 0 && (r.dither = i.Dthr),
        i.profile !== void 0 && (r.profile = i.profile),
        i.LUTFormat !== void 0 && (r.lutFormat = Vd.decode(i.LUTFormat)),
        i.dataOrder !== void 0 && (r.dataOrder = qo.decode(i.dataOrder)),
        i.tableOrder !== void 0 && (r.tableOrder = qo.decode(i.tableOrder)),
        i.LUT3DFileData !== void 0 && (r.lut3DFileData = i.LUT3DFileData),
        i.LUT3DFileName !== void 0 && (r.lut3DFileName = i.LUT3DFileName),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      let n = t.adjustment,
        i = {};
      (n.lookupType !== void 0 && (i.lookupType = Nd.encode(n.lookupType)),
        n.name !== void 0 && (i['Nm  '] = n.name),
        n.dither !== void 0 && (i.Dthr = n.dither),
        n.profile !== void 0 && (i.profile = n.profile),
        n.lutFormat !== void 0 && (i.LUTFormat = Vd.encode(n.lutFormat)),
        n.dataOrder !== void 0 && (i.dataOrder = qo.encode(n.dataOrder)),
        n.tableOrder !== void 0 && (i.tableOrder = qo.encode(n.tableOrder)),
        n.lut3DFileData !== void 0 && (i.LUT3DFileData = n.lut3DFileData),
        n.lut3DFileName !== void 0 && (i.LUT3DFileName = n.lut3DFileName),
        (0, k.writeUint16)(e, 1),
        (0, A.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  G(
    'nvrt',
    $e('invert'),
    (e, t, n) => {
      ((t.adjustment = { type: 'invert' }), (0, x.skipBytes)(e, n()));
    },
    () => {}
  );
  G(
    'post',
    $e('posterize'),
    (e, t, n) => {
      ((t.adjustment = { type: 'posterize', levels: (0, x.readUint16)(e) }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n;
      let i = t.adjustment;
      ((0, k.writeUint16)(e, (n = i.levels) !== null && n !== void 0 ? n : 4),
        (0, k.writeZeros)(e, 2));
    }
  );
  G(
    'thrs',
    $e('threshold'),
    (e, t, n) => {
      ((t.adjustment = { type: 'threshold', level: (0, x.readUint16)(e) }),
        (0, x.skipBytes)(e, n()));
    },
    (e, t) => {
      var n;
      let i = t.adjustment;
      ((0, k.writeUint16)(e, (n = i.level) !== null && n !== void 0 ? n : 128),
        (0, k.writeZeros)(e, 2));
    }
  );
  var Gd = ['', '', '', 'rgb', 'hsb', '', 'lab'];
  G(
    'grdm',
    $e('gradient map'),
    (e, t, n) => {
      let i = (0, x.readUint16)(e);
      if (i !== 1 && i !== 3) throw new Error('Invalid grdm version');
      let r = { type: 'gradient map', gradientType: 'solid' };
      ((r.reverse = !!(0, x.readUint8)(e)), (r.dither = !!(0, x.readUint8)(e)));
      let o = !!(0, x.readUint8)(e);
      if ((e.offset--, o)) {
        let d = (0, x.readSignature)(e);
        r.method = A.gradientInterpolationMethodType.decode(d);
      }
      ((r.name = (0, x.readUnicodeString)(e)), (r.colorStops = []), (r.opacityStops = []));
      let s = (0, x.readUint16)(e);
      for (let d = 0; d < s; d++)
        (r.colorStops.push({
          location: (0, x.readUint32)(e),
          midpoint: (0, x.readUint32)(e) / 100,
          color: (0, x.readColor)(e),
        }),
          (0, x.skipBytes)(e, 2));
      let a = (0, x.readUint16)(e);
      for (let d = 0; d < a; d++)
        r.opacityStops.push({
          location: (0, x.readUint32)(e),
          midpoint: (0, x.readUint32)(e) / 100,
          opacity: (0, x.readUint16)(e) / 255,
        });
      if ((0, x.readUint16)(e) !== 2) throw new Error('Invalid grdm expansion count');
      let l = (0, x.readUint16)(e);
      if (((r.smoothness = l / 4096), (0, x.readUint16)(e) !== 32))
        throw new Error('Invalid grdm length');
      ((r.gradientType = (0, x.readUint16)(e) ? 'noise' : 'solid'),
        (r.randomSeed = (0, x.readUint32)(e)),
        (r.addTransparency = !!(0, x.readUint16)(e)),
        (r.restrictColors = !!(0, x.readUint16)(e)),
        (r.roughness = (0, x.readUint32)(e) / 4096),
        (r.colorModel = Gd[(0, x.readUint16)(e)] || 'rgb'),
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
      for (let d of r.colorStops) d.location /= l;
      for (let d of r.opacityStops) d.location /= l;
      t.adjustment = r;
    },
    (e, t) => {
      var n, i, r;
      let o = t.adjustment;
      ((0, k.writeUint16)(e, o.method !== void 0 ? 3 : 1),
        (0, k.writeUint8)(e, o.reverse ? 1 : 0),
        (0, k.writeUint8)(e, o.dither ? 1 : 0),
        o.method !== void 0 &&
          (0, k.writeSignature)(e, A.gradientInterpolationMethodType.encode(o.method)),
        (0, k.writeUnicodeStringWithPadding)(e, o.name || ''),
        (0, k.writeUint16)(e, (o.colorStops && o.colorStops.length) || 0));
      let s = Math.round(((n = o.smoothness) !== null && n !== void 0 ? n : 1) * 4096);
      for (let c of o.colorStops || [])
        ((0, k.writeUint32)(e, Math.round(c.location * s)),
          (0, k.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, k.writeColor)(e, c.color),
          (0, k.writeZeros)(e, 2));
      (0, k.writeUint16)(e, (o.opacityStops && o.opacityStops.length) || 0);
      for (let c of o.opacityStops || [])
        ((0, k.writeUint32)(e, Math.round(c.location * s)),
          (0, k.writeUint32)(e, Math.round(c.midpoint * 100)),
          (0, k.writeUint16)(e, Math.round(c.opacity * 255)));
      ((0, k.writeUint16)(e, 2),
        (0, k.writeUint16)(e, s),
        (0, k.writeUint16)(e, 32),
        (0, k.writeUint16)(e, o.gradientType === 'noise' ? 1 : 0),
        (0, k.writeUint32)(e, o.randomSeed || 0),
        (0, k.writeUint16)(e, o.addTransparency ? 1 : 0),
        (0, k.writeUint16)(e, o.restrictColors ? 1 : 0),
        (0, k.writeUint32)(
          e,
          Math.round(((i = o.roughness) !== null && i !== void 0 ? i : 1) * 4096)
        ));
      let a = Gd.indexOf((r = o.colorModel) !== null && r !== void 0 ? r : 'rgb');
      (0, k.writeUint16)(e, a === -1 ? 3 : a);
      for (let c = 0; c < 4; c++)
        (0, k.writeUint16)(e, Math.round(((o.min && o.min[c]) || 0) * 32768));
      for (let c = 0; c < 4; c++)
        (0, k.writeUint16)(e, Math.round(((o.max && o.max[c]) || 0) * 32768));
      (0, k.writeZeros)(e, 4);
    }
  );
  function on(e) {
    return {
      c: (0, x.readInt16)(e),
      m: (0, x.readInt16)(e),
      y: (0, x.readInt16)(e),
      k: (0, x.readInt16)(e),
    };
  }
  function sn(e, t) {
    let n = t || {};
    ((0, k.writeInt16)(e, n.c),
      (0, k.writeInt16)(e, n.m),
      (0, k.writeInt16)(e, n.y),
      (0, k.writeInt16)(e, n.k));
  }
  G(
    'selc',
    $e('selective color'),
    (e, t) => {
      if ((0, x.readUint16)(e) !== 1) throw new Error('Invalid selc version');
      let n = (0, x.readUint16)(e) ? 'absolute' : 'relative';
      ((0, x.skipBytes)(e, 8),
        (t.adjustment = {
          type: 'selective color',
          mode: n,
          reds: on(e),
          yellows: on(e),
          greens: on(e),
          cyans: on(e),
          blues: on(e),
          magentas: on(e),
          whites: on(e),
          neutrals: on(e),
          blacks: on(e),
        }));
    },
    (e, t) => {
      let n = t.adjustment;
      ((0, k.writeUint16)(e, 1),
        (0, k.writeUint16)(e, n.mode === 'absolute' ? 1 : 0),
        (0, k.writeZeros)(e, 8),
        sn(e, n.reds),
        sn(e, n.yellows),
        sn(e, n.greens),
        sn(e, n.cyans),
        sn(e, n.blues),
        sn(e, n.magentas),
        sn(e, n.whites),
        sn(e, n.neutrals),
        sn(e, n.blacks));
    }
  );
  G(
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
      let i = (0, A.readVersionAndDescriptor)(e);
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
        (0, A.writeVersionAndDescriptor)(e, '', 'null', a);
      } else if (s.type === 'curves') {
        let a = {
          Vrsn: 1,
          curvesPresetKind: (i = s.presetKind) !== null && i !== void 0 ? i : 1,
          curvesPresetFileName: s.presetFileName || '',
        };
        (0, A.writeVersionAndDescriptor)(e, '', 'null', a);
      } else if (s.type === 'channel mixer') {
        let a = {
          Vrsn: 1,
          mixerPresetKind: (r = s.presetKind) !== null && r !== void 0 ? r : 1,
          mixerPresetFileName: s.presetFileName || '',
        };
        (0, A.writeVersionAndDescriptor)(e, '', 'null', a);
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
        (0, A.writeVersionAndDescriptor)(e, '', 'null', a);
      } else throw new Error('Unhandled CgEd case');
    }
  );
  function U1(e) {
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
  G(
    'Txt2',
    we('engineData'),
    (e, t, n, i) => {
      let r = (0, x.readBytes)(e, n());
      t.engineData = (0, Ud.fromByteArray)(r);
      let o = U1(i),
        s = (0, hl.parseEngineData)(r),
        c = (0, E1.decodeEngineData2)(s).ResourceDict.TextFrameSet;
      if (c)
        for (let l = 0; l < c.length; l++) {
          let f = o[l];
          c[l].path && f?.text && (f.text.textPath = c[l].path);
        }
    },
    (e, t) => {
      let n = (0, Ud.toByteArray)(t.engineData);
      (0, k.writeBytes)(e, n);
    }
  );
  G(
    'FEid',
    we('filterEffectsMasks'),
    (e, t, n) => {
      let i = (0, x.readInt32)(e);
      if (i < 1 || i > 3) throw new Error(`Invalid filterEffects version ${i}`);
      for (t.filterEffectsMasks = []; n() > 8;) {
        if ((0, x.readUint32)(e)) throw new Error('filterEffects: 64 bit length is not supported');
        let r = (0, x.readUint32)(e),
          o = e.offset + r,
          s = (0, x.readPascalString)(e, 1),
          a = (0, x.readInt32)(e);
        if (a !== 1) throw new Error(`Invalid filterEffect version ${a}`);
        if ((0, x.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
        (0, x.readUint32)(e);
        let c = (0, x.readInt32)(e),
          l = (0, x.readInt32)(e),
          f = (0, x.readInt32)(e),
          d = (0, x.readInt32)(e),
          u = (0, x.readInt32)(e),
          h = (0, x.readInt32)(e),
          p = [];
        for (let m = 0; m < h + 2; m++)
          if ((0, x.readInt32)(e)) {
            if ((0, x.readUint32)(e))
              throw new Error('filterEffect: 64 bit length is not supported');
            let w = (0, x.readUint32)(e);
            if (!w) throw new Error('filterEffect: Empty channel');
            let y = (0, x.readUint16)(e),
              b = (0, x.readBytes)(e, w - 2);
            p.push({ compressionMode: y, data: b });
          } else p.push(void 0);
        if (
          (t.filterEffectsMasks.push({
            id: s,
            top: c,
            left: l,
            bottom: f,
            right: d,
            depth: u,
            channels: p,
          }),
          e.offset < o && (0, x.readUint8)(e))
        ) {
          let m = (0, x.readInt32)(e),
            g = (0, x.readInt32)(e),
            w = (0, x.readInt32)(e),
            y = (0, x.readInt32)(e);
          if ((0, x.readUint32)(e)) throw new Error('filterEffect: 64 bit length is not supported');
          let b = (0, x.readUint32)(e),
            I = (0, x.readUint16)(e),
            O = (0, x.readBytes)(e, b - 2);
          t.filterEffectsMasks[t.filterEffectsMasks.length - 1].extra = {
            top: m,
            left: g,
            bottom: w,
            right: y,
            compressionMode: I,
            data: O,
          };
        }
        e.offset = o;
        let v = r;
        for (; v % 4;) (e.offset++, v++);
      }
    },
    (e, t) => {
      var n;
      (0, k.writeInt32)(e, 3);
      for (let i of t.filterEffectsMasks) {
        ((0, k.writeUint32)(e, 0), (0, k.writeUint32)(e, 0));
        let r = e.offset;
        ((0, k.writePascalString)(e, i.id, 1),
          (0, k.writeInt32)(e, 1),
          (0, k.writeUint32)(e, 0),
          (0, k.writeUint32)(e, 0));
        let o = e.offset;
        ((0, k.writeInt32)(e, i.top),
          (0, k.writeInt32)(e, i.left),
          (0, k.writeInt32)(e, i.bottom),
          (0, k.writeInt32)(e, i.right),
          (0, k.writeInt32)(e, i.depth));
        let s = Math.max(0, i.channels.length - 2);
        (0, k.writeInt32)(e, s);
        for (let l = 0; l < s + 2; l++) {
          let f = i.channels[l];
          ((0, k.writeInt32)(e, f ? 1 : 0),
            f &&
              ((0, k.writeUint32)(e, 0),
              (0, k.writeUint32)(e, f.data.length + 2),
              (0, k.writeUint16)(e, f.compressionMode),
              (0, k.writeBytes)(e, f.data)));
        }
        e.view.setUint32(o - 4, e.offset - o, !1);
        let a =
          (n = t.filterEffectsMasks[t.filterEffectsMasks.length - 1]) === null || n === void 0
            ? void 0
            : n.extra;
        a &&
          ((0, k.writeUint8)(e, 1),
          (0, k.writeInt32)(e, a.top),
          (0, k.writeInt32)(e, a.left),
          (0, k.writeInt32)(e, a.bottom),
          (0, k.writeInt32)(e, a.right),
          (0, k.writeUint32)(e, 0),
          (0, k.writeUint32)(e, a.data.byteLength + 2),
          (0, k.writeUint16)(e, a.compressionMode),
          (0, k.writeBytes)(e, a.data));
        let c = e.offset - r;
        for (e.view.setUint32(r - 4, c, !1); c % 4;) ((0, k.writeZeros)(e, 1), c++);
      }
    }
  );
  An('FXid', 'FEid');
  G(
    'FMsk',
    we('filterMask'),
    (e, t) => {
      t.filterMask = { colorSpace: (0, x.readColor)(e), opacity: (0, x.readUint16)(e) / 255 };
    },
    (e, t) => {
      var n;
      ((0, k.writeColor)(e, t.filterMask.colorSpace),
        (0, k.writeUint16)(
          e,
          (0, ft.clamp)((n = t.filterMask.opacity) !== null && n !== void 0 ? n : 1, 0, 1) * 255
        ));
    }
  );
  G(
    'artd',
    e => e.artboards !== void 0,
    (e, t, n) => {
      let i = (0, A.readVersionAndDescriptor)(e);
      ((t.artboards = {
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
        docDefaultNewArtboardBackgroundColor: (0, A.parseColor)(
          i.docDefaultNewArtboardBackgroundColor
        ),
        docDefaultNewArtboardBackgroundType: i.docDefaultNewArtboardBackgroundType,
      }),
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
          docDefaultNewArtboardBackgroundColor: (0, A.serializeColor)(
            a.docDefaultNewArtboardBackgroundColor
          ),
          docDefaultNewArtboardBackgroundType:
            (s = a.docDefaultNewArtboardBackgroundType) !== null && s !== void 0 ? s : 1,
        };
      (0, A.writeVersionAndDescriptor)(e, '', 'null', c, 'artd');
    }
  );
  function _l(e) {
    return Object.keys(e)
      .map(t => e[t])
      .some(t => Array.isArray(t) && t.length > 1);
  }
  G(
    'lfx2',
    e => e.effects !== void 0 && !_l(e.effects),
    (e, t, n) => {
      if ((0, x.readUint32)(e) !== 0) throw new Error('Invalid lfx2 version');
      let r = (0, A.readVersionAndDescriptor)(e);
      ((t.effects = (0, A.parseEffects)(r, !!e.logMissingFeatures)), (0, x.skipBytes)(e, n()));
    },
    (e, t, n, i) => {
      let r = (0, A.serializeEffects)(t.effects, !!i.logMissingFeatures, !0);
      ((0, k.writeUint32)(e, 0), (0, A.writeVersionAndDescriptor)(e, '', 'null', r));
    }
  );
  G(
    'cinf',
    we('compositorUsed'),
    (e, t, n) => {
      let i = (0, A.readVersionAndDescriptor)(e);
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
        (0, A.writeVersionAndDescriptor)(e, '', 'null', i));
    }
  );
  G(
    'extn',
    e => e._extn !== void 0,
    (e, t) => {
      let n = (0, A.readVersionAndDescriptor)(e);
      ft.MOCK_HANDLERS && (t._extn = n);
    },
    (e, t) => {
      ft.MOCK_HANDLERS && (0, A.writeVersionAndDescriptor)(e, '', 'null', t._extn);
    }
  );
  G(
    'iOpa',
    we('fillOpacity'),
    (e, t) => {
      ((t.fillOpacity = (0, x.readUint8)(e) / 255), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, k.writeUint8)(e, t.fillOpacity * 255), (0, k.writeZeros)(e, 3));
    }
  );
  G(
    'brst',
    we('channelBlendingRestrictions'),
    (e, t, n) => {
      for (t.channelBlendingRestrictions = []; n() > 4;)
        t.channelBlendingRestrictions.push((0, x.readInt32)(e));
    },
    (e, t) => {
      for (let n of t.channelBlendingRestrictions) (0, k.writeInt32)(e, n);
    }
  );
  G(
    'tsly',
    we('transparencyShapesLayer'),
    (e, t) => {
      ((t.transparencyShapesLayer = !!(0, x.readUint8)(e)), (0, x.skipBytes)(e, 3));
    },
    (e, t) => {
      ((0, k.writeUint8)(e, t.transparencyShapesLayer ? 1 : 0), (0, k.writeZeros)(e, 3));
    }
  );
});
var yi = ge(xe => {
  'use strict';
  Object.defineProperty(xe, '__esModule', { value: !0 });
  xe.createWriter = z1;
  xe.getWriterBuffer = B1;
  xe.getWriterBufferNoCopy = j1;
  xe.writeUint8 = Se;
  xe.writeInt16 = Fn;
  xe.writeUint16 = oe;
  xe.writeUint16LE = Jd;
  xe.writeInt32 = We;
  xe.writeInt32LE = N1;
  xe.writeUint32 = ke;
  xe.writeFloat32 = V1;
  xe.writeFloat64 = ml;
  xe.writeFixedPoint32 = G1;
  xe.writeFixedPointPath32 = $1;
  xe.writeBytes = br;
  xe.writeZeros = Hn;
  xe.writeSignature = Zn;
  xe.writeAsciiString = H1;
  xe.writePascalString = ts;
  xe.writeUnicodeStringWithoutLength = Qd;
  xe.writeUnicodeStringWithoutLengthLE = Z1;
  xe.writeUnicodeString = eh;
  xe.writeUnicodeStringWithPadding = X1;
  xe.writeSection = Dt;
  xe.writePsd = W1;
  xe.writeColor = oy;
  xe.writePattern = sy;
  var Pe = yn(),
    R1 = Vo(),
    T1 = $a();
  function z1(e = 4096) {
    let t = new ArrayBuffer(e),
      n = new DataView(t);
    return { buffer: t, view: n, offset: 0, tempBuffer: void 0 };
  }
  function B1(e) {
    return e.buffer.slice(0, e.offset);
  }
  function j1(e) {
    return new Uint8Array(e.buffer, 0, e.offset);
  }
  function Se(e, t) {
    let n = an(e, 1);
    e.view.setUint8(n, t);
  }
  function Fn(e, t) {
    let n = an(e, 2);
    e.view.setInt16(n, t, !1);
  }
  function oe(e, t) {
    let n = an(e, 2);
    e.view.setUint16(n, t, !1);
  }
  function Jd(e, t) {
    let n = an(e, 2);
    e.view.setUint16(n, t, !0);
  }
  function We(e, t) {
    let n = an(e, 4);
    e.view.setInt32(n, t, !1);
  }
  function N1(e, t) {
    let n = an(e, 4);
    e.view.setInt32(n, t, !0);
  }
  function ke(e, t) {
    let n = an(e, 4);
    e.view.setUint32(n, t, !1);
  }
  function V1(e, t) {
    let n = an(e, 4);
    e.view.setFloat32(n, t, !1);
  }
  function ml(e, t) {
    let n = an(e, 8);
    e.view.setFloat64(n, t, !1);
  }
  function G1(e, t) {
    We(e, t * 65536);
  }
  function $1(e, t) {
    We(e, t * (1 << 24));
  }
  function br(e, t) {
    t &&
      (oh(e, e.offset + t.length),
      new Uint8Array(e.buffer).set(t, e.offset),
      (e.offset += t.length));
  }
  function Hn(e, t) {
    for (let n = 0; n < t; n++) Se(e, 0);
  }
  function Zn(e, t) {
    if (t.length !== 4) throw new Error(`Invalid signature: '${t}'`);
    for (let n = 0; n < 4; n++) Se(e, t.charCodeAt(n));
  }
  function H1(e, t) {
    for (let n = 0; n < t.length; n++) Se(e, t.charCodeAt(n));
  }
  function ts(e, t, n) {
    let i = t.length;
    if (i > 255) throw new Error('String too long');
    Se(e, i);
    for (let r = 0; r < i; r++) {
      let o = t.charCodeAt(r);
      Se(e, o < 128 ? o : 63);
    }
    for (; ++i % n;) Se(e, 0);
  }
  function Qd(e, t) {
    for (let n = 0; n < t.length; n++) oe(e, t.charCodeAt(n));
  }
  function Z1(e, t) {
    for (let n = 0; n < t.length; n++) Jd(e, t.charCodeAt(n));
  }
  function eh(e, t) {
    (ke(e, t.length), Qd(e, t));
  }
  function X1(e, t) {
    ke(e, t.length + 1);
    for (let n = 0; n < t.length; n++) oe(e, t.charCodeAt(n));
    oe(e, 0);
  }
  function th(e = []) {
    let t = 0;
    for (let n of e) {
      let { width: i, height: r } = mr(n);
      if (((t = Math.max(t, 2 * r + 2 * i * r)), n.mask)) {
        let { width: o, height: s } = mr(n.mask);
        t = Math.max(t, 2 * s + 2 * o * s);
      }
      if (n.realMask) {
        let { width: o, height: s } = mr(n.realMask);
        t = Math.max(t, 2 * s + 2 * o * s);
      }
      n.children && (t = Math.max(t, th(n.children)));
    }
    return t;
  }
  function Dt(e, t, n, i = !1, r = !1) {
    r && ke(e, 0);
    let o = e.offset;
    (ke(e, 0), n());
    let s = e.offset - o - 4,
      a = s;
    for (; a % t;) (Se(e, 0), a++);
    (i && (s = a), e.view.setUint32(o, s, !1));
  }
  function nh(e) {
    var t;
    (t = e.children) === null || t === void 0 || t.forEach(nh);
    let n = e.imageData;
    if (n && (n.data instanceof Uint32Array || n.data instanceof Uint16Array))
      throw new Error('imageData has incorrect bitDepth');
    if ('mask' in e && e.mask) {
      let i = e.mask.imageData;
      if (i && (i.data instanceof Uint32Array || i.data instanceof Uint16Array))
        throw new Error('mask imageData has incorrect bitDepth');
    }
  }
  function W1(e, t, n = {}) {
    var i;
    if (!(+t.width > 0 && +t.height > 0)) throw new Error('Invalid document size');
    if ((t.width > 3e4 || t.height > 3e4) && !n.psb)
      throw new Error('Document size is too large (max is 30000x30000, use PSB format instead)');
    let r = (i = t.bitsPerChannel) !== null && i !== void 0 ? i : 8;
    if (r !== 8) throw new Error('bitsPerChannel other than 8 are not supported for writing');
    nh(t);
    let o = Object.assign({}, t.imageResources),
      s = Object.assign(Object.assign({}, n), { layerIds: new Set(), layerToId: new Map() });
    s.generateThumbnail && (o.thumbnail = ey(t));
    let a = t.imageData;
    if (
      (!a &&
        t.canvas &&
        (a = t.canvas.getContext('2d').getImageData(0, 0, t.canvas.width, t.canvas.height)),
      a && (t.width !== a.width || t.height !== a.height))
    )
      throw new Error('Document canvas must have the same size as document');
    let c = !!a && (0, Pe.hasAlpha)(a),
      l = Math.max(th(t.children), 8 * t.width * t.height + 2 * t.height);
    ((e.tempBuffer = new Uint8Array(l)),
      Zn(e, '8BPS'),
      oe(e, n.psb ? 2 : 1),
      Hn(e, 6),
      oe(e, c ? 4 : 3),
      ke(e, t.height),
      ke(e, t.width),
      oe(e, r),
      oe(e, 3),
      Dt(e, 1, () => {
        var v, m, g;
        if (t.palette) {
          for (let w = 0; w < 256; w++)
            Se(e, ((v = t.palette[w]) === null || v === void 0 ? void 0 : v.r) || 0);
          for (let w = 0; w < 256; w++)
            Se(e, ((m = t.palette[w]) === null || m === void 0 ? void 0 : m.g) || 0);
          for (let w = 0; w < 256; w++)
            Se(e, ((g = t.palette[w]) === null || g === void 0 ? void 0 : g.b) || 0);
        }
      }));
    let f = [];
    (rh(f, t.children),
      f.length || f.push({}),
      (o.layersGroup = f.map(v => v.linkGroup || 0)),
      (o.layerGroupsEnabledId = f.map(v => (v.linkGroupEnabled == !1 ? 0 : 1))),
      Dt(e, 1, () => {
        for (let v of T1.resourceHandlers) {
          let m = v.has(o),
            g = m === !1 ? 0 : m === !0 ? 1 : m;
          for (let w = 0; w < g; w++)
            (Zn(e, '8BIM'), oe(e, v.key), ts(e, '', 2), Dt(e, 2, () => v.write(e, o, w)));
        }
      }),
      Dt(
        e,
        2,
        () => {
          (K1(e, f, t, c, s), J1(e, t.globalLayerMaskInfo), ih(e, t, t, s));
        },
        void 0,
        !!s.psb
      ));
    let d = c ? [0, 1, 2, 3] : [0, 1, 2],
      u = a ? a.width : t.width,
      h = a ? a.height : t.height,
      p = { data: new Uint8Array(u * h * 4), width: u, height: h };
    if ((oe(e, 1), Pe.RAW_IMAGE_DATA && t.imageDataRaw))
      (console.log('writing raw image data'), br(e, t.imageDataRaw));
    else {
      if (
        (a && p.data.set(new Uint8Array(a.data.buffer, a.data.byteOffset, a.data.byteLength)), c)
      ) {
        let v = p.width * p.height * 4,
          m = p.data;
        for (let g = 0; g < v; g += 4) {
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
      br(e, (0, Pe.writeDataRLE)(e.tempBuffer, p, d, !!n.psb));
    }
  }
  function K1(e, t, n, i, r) {
    Dt(
      e,
      4,
      () => {
        var o;
        Fn(e, i ? -t.length : t.length);
        let s = t.map((a, c) => ty(e.tempBuffer, a, c === 0, r));
        for (let a of s) {
          let { layer: c, top: l, left: f, bottom: d, right: u, channels: h } = a;
          (We(e, l), We(e, f), We(e, d), We(e, u), oe(e, h.length));
          for (let v of h) (Fn(e, v.id), r.psb && ke(e, 0), ke(e, v.length));
          (Zn(e, '8BIM'),
            Zn(e, Pe.fromBlendMode[c.blendMode] || 'norm'),
            Se(
              e,
              Math.round(
                (0, Pe.clamp)((o = c.opacity) !== null && o !== void 0 ? o : 1, 0, 1) * 255
              )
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
            Dt(e, 1, () => {
              (Y1(e, c, a), q1(e, c), ts(e, (c.name || '').substring(0, 255), 4), ih(e, c, n, r));
            }));
        }
        for (let a of s) for (let c of a.channels) (oe(e, c.compression), c.data && br(e, c.data));
      },
      !0,
      r.psb
    );
  }
  function Y1(e, { mask: t, realMask: n }, i) {
    Dt(e, 1, () => {
      if (!t && !n) return;
      let r = 0,
        o = 0,
        s = 0;
      t &&
        (t.userMaskDensity !== void 0 && (r |= 1),
        t.userMaskFeather !== void 0 && (r |= 2),
        t.vectorMaskDensity !== void 0 && (r |= 4),
        t.vectorMaskFeather !== void 0 && (r |= 8),
        t.disabled && (o |= 2),
        t.positionRelativeToLayer && (o |= 1),
        t.fromVectorData && (o |= 8),
        r && (o |= 16));
      let a = i.mask || {};
      if (
        (We(e, a.top || 0),
        We(e, a.left || 0),
        We(e, a.bottom || 0),
        We(e, a.right || 0),
        Se(e, (t && t.defaultColor) || 0),
        Se(e, o),
        n)
      ) {
        (n.disabled && (s |= 2),
          n.positionRelativeToLayer && (s |= 1),
          n.fromVectorData && (s |= 8));
        let c = i.realMask || {};
        (Se(e, s),
          Se(e, n.defaultColor || 0),
          We(e, c.top || 0),
          We(e, c.left || 0),
          We(e, c.bottom || 0),
          We(e, c.right || 0));
      }
      (r &&
        t &&
        (Se(e, r),
        t.userMaskDensity !== void 0 && Se(e, Math.round(t.userMaskDensity * 255)),
        t.userMaskFeather !== void 0 && ml(e, t.userMaskFeather),
        t.vectorMaskDensity !== void 0 && Se(e, Math.round(t.vectorMaskDensity * 255)),
        t.vectorMaskFeather !== void 0 && ml(e, t.vectorMaskFeather)),
        Hn(e, 2));
    });
  }
  function es(e, t) {
    (Se(e, t[0]), Se(e, t[1]), Se(e, t[2]), Se(e, t[3]));
  }
  function q1(e, t) {
    Dt(e, 1, () => {
      let n = t.blendingRanges;
      if (n) {
        (es(e, n.compositeGrayBlendSource), es(e, n.compositeGraphBlendDestinationRange));
        for (let i of n.ranges) (es(e, i.sourceRange), es(e, i.destRange));
      }
    });
  }
  function J1(e, t) {
    Dt(e, 1, () => {
      t &&
        (oe(e, t.overlayColorSpace),
        oe(e, t.colorSpace1),
        oe(e, t.colorSpace2),
        oe(e, t.colorSpace3),
        oe(e, t.colorSpace4),
        oe(e, Math.round(t.opacity * 255)),
        Se(e, t.kind),
        Hn(e, 3));
    });
  }
  function ih(e, t, n, i) {
    for (let r of R1.infoHandlers) {
      let o = r.key;
      if (
        !(o === 'Txt2' && i.invalidateTextLayers) &&
        (o === 'vmsk' && i.psb && (o = 'vsms'), r.has(t))
      ) {
        let s = i.psb && Pe.largeAdditionalInfoKeys.indexOf(o) !== -1,
          a = o !== 'Txt2' && o !== 'cinf' && o !== 'extn' && o !== 'CAI ' && o !== 'OCIO',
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
        (Zn(e, s ? '8B64' : '8BIM'),
          Zn(e, o),
          Dt(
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
                  key: Pe.fromBlendMode[n.blendMode] || 'pass',
                  subType: 0,
                },
              })
            ))
          : e.push(Object.assign({}, n));
      }
  }
  function Q1(e, t) {
    let n = e.buffer.byteLength;
    do n *= 2;
    while (t > n);
    let i = new ArrayBuffer(n),
      r = new Uint8Array(i),
      o = new Uint8Array(e.buffer);
    (r.set(o), (e.buffer = i), (e.view = new DataView(e.buffer)));
  }
  function oh(e, t) {
    t > e.buffer.byteLength && Q1(e, t);
  }
  function an(e, t) {
    let n = e.offset;
    return (oh(e, (e.offset += t)), n);
  }
  function ey(e) {
    let t = (0, Pe.createCanvas)(10, 10),
      n = 1;
    e.width > e.height
      ? ((t.width = 160),
        (t.height = Math.floor(e.height * (t.width / e.width))),
        (n = t.width / e.width))
      : ((t.height = 160),
        (t.width = Math.floor(e.width * (t.height / e.height))),
        (n = t.height / e.height));
    let i = t.getContext('2d');
    return (
      i.scale(n, n),
      e.imageData
        ? i.drawImage((0, Pe.imageDataToCanvas)(e.imageData), 0, 0)
        : e.canvas && i.drawImage(e.canvas, 0, 0),
      t
    );
  }
  function Kd(e, t, n, i, r, o) {
    let s = i.top | 0,
      a = i.left | 0,
      c = i.right | 0,
      l = i.bottom | 0,
      { width: f, height: d } = mr(i),
      u = i.imageData;
    if (
      (!u && i.canvas && f && d && (u = i.canvas.getContext('2d').getImageData(0, 0, f, d)),
      u && (u.width !== f || u.height !== d))
    )
      throw new Error('Invalid imageData dimentions');
    ((c = a + f), (l = s + d));
    let h, p;
    (Pe.RAW_IMAGE_DATA && n[o ? 'realMaskDataRaw' : 'maskDataRaw']
      ? ((h = n[o ? 'realMaskDataRaw' : 'maskDataRaw']),
        (p = n[o ? 'realMaskDataRawCompression' : 'maskDataRawCompression']))
      : u
        ? r.compress
          ? ((h = (0, Pe.writeDataZipWithoutPrediction)(u, [0])), (p = 2))
          : ((h = (0, Pe.writeDataRLE)(e, u, [0], !!r.psb)), (p = 1))
        : ((h = new Uint8Array(0)), (p = 1)),
      t.channels.push({ id: o ? -3 : -2, compression: p, data: h, length: 2 + h.length }),
      (t[o ? 'realMask' : 'mask'] = { top: s, left: a, right: c, bottom: l }));
  }
  function gl(e) {
    return e
      ? { top: e.top || 0, left: e.left || 0, right: e.right || 0, bottom: e.bottom || 0 }
      : void 0;
  }
  function ty(e, t, n, i) {
    if (t.rawData)
      return Object.assign(
        Object.assign(
          {
            layer: t,
            channels: t.rawData.channels.map(o => {
              var s, a;
              return Object.assign(Object.assign({}, o), {
                length:
                  2 +
                  ((a = (s = o.data) === null || s === void 0 ? void 0 : s.byteLength) !== null &&
                  a !== void 0
                    ? a
                    : 0),
              });
            }),
          },
          gl(t)
        ),
        { mask: gl(t.mask), realMask: gl(t.realMask) }
      );
    let r = iy(e, t, n, i);
    return (t.mask && Kd(e, r, t, t.mask, i, !1), t.realMask && Kd(e, r, t, t.realMask, i, !0), r);
  }
  function mr({ canvas: e, imageData: t }) {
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
  function ny(e, t, n, i, r) {
    if (e.data instanceof Uint32Array || e.data instanceof Uint16Array)
      throw new Error('imageData has incorrect bit depth');
    let o = (0, Pe.createImageData)(i, r),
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
  function iy(e, t, n, i) {
    var r;
    let o = t.top | 0,
      s = t.left | 0,
      a = t.right | 0,
      c = t.bottom | 0,
      l = [
        { id: -1, compression: 0, data: void 0, length: 2 },
        { id: 0, compression: 0, data: void 0, length: 2 },
        { id: 1, compression: 0, data: void 0, length: 2 },
        { id: 2, compression: 0, data: void 0, length: 2 },
      ],
      { width: f, height: d } = mr(t);
    if (!(t.canvas || t.imageData) || !f || !d)
      return ((a = s), (c = o), { layer: t, top: o, left: s, right: a, bottom: c, channels: l });
    ((a = s + f), (c = o + d));
    let u = t.imageData || t.canvas.getContext('2d').getImageData(0, 0, f, d);
    if (i.trimImageData) {
      let p = ry(u);
      if (p.left !== 0 || p.top !== 0 || p.right !== u.width || p.bottom !== u.height) {
        if (
          ((s += p.left),
          (o += p.top),
          (a -= u.width - p.right),
          (c -= u.height - p.bottom),
          (f = a - s),
          (d = c - o),
          !f || !d)
        )
          return { layer: t, top: o, left: s, right: a, bottom: c, channels: l };
        u = ny(u, p.left, p.top, f, d);
      }
    }
    let h = [0, 1, 2];
    return (
      (!n ||
        i.noBackground ||
        t.mask ||
        (0, Pe.hasAlpha)(u) ||
        (Pe.RAW_IMAGE_DATA && !((r = t.imageDataRaw) === null || r === void 0) && r[-1])) &&
        h.unshift(-1),
      (l = h.map(p => {
        let v = (0, Pe.offsetForChannel)(p, !1),
          m,
          g;
        return (
          Pe.RAW_IMAGE_DATA && t.imageDataRaw
            ? ((m = t.imageDataRaw[p]), (g = t.imageDataRawCompression[p]))
            : i.compress
              ? ((m = (0, Pe.writeDataZipWithoutPrediction)(u, [v])), (g = 2))
              : ((m = (0, Pe.writeDataRLE)(e, u, [v], !!i.psb)), (g = 1)),
          { id: p, compression: g, data: m, length: 2 + m.length }
        );
      })),
      { layer: t, top: o, left: s, right: a, bottom: c, channels: l }
    );
  }
  function Yd({ data: e, width: t }, n, i, r) {
    let o = ((n * t + i) * 4 + 3) | 0,
      s = (o + (r - i) * 4) | 0;
    for (let a = o; a < s; a = (a + 4) | 0) if (e[a] !== 0) return !1;
    return !0;
  }
  function qd({ data: e, width: t }, n, i, r) {
    let o = (t * 4) | 0,
      s = (i * o + n * 4 + 3) | 0;
    for (let a = i, c = s; a < r; a++, c = (c + o) | 0) if (e[c] !== 0) return !1;
    return !0;
  }
  function ry(e) {
    let t = 0,
      n = 0,
      i = e.width,
      r = e.height;
    for (; t < r && Yd(e, t, n, i);) t++;
    for (; r > t && Yd(e, r - 1, n, i);) r--;
    for (; n < i && qd(e, n, t, r);) n++;
    for (; i > n && qd(e, i - 1, t, r);) i--;
    return { top: t, left: n, right: i, bottom: r };
  }
  function oy(e, t) {
    t
      ? 'r' in t
        ? (oe(e, 0),
          oe(e, Math.round(t.r * 257)),
          oe(e, Math.round(t.g * 257)),
          oe(e, Math.round(t.b * 257)),
          oe(e, 0))
        : 'fr' in t
          ? (oe(e, 0),
            oe(e, Math.round(t.fr * 255 * 257)),
            oe(e, Math.round(t.fg * 255 * 257)),
            oe(e, Math.round(t.fb * 255 * 257)),
            oe(e, 0))
          : 'l' in t
            ? (oe(e, 7),
              Fn(e, Math.round(t.l * 1e4)),
              Fn(e, Math.round(t.a < 0 ? t.a * 12800 : t.a * 12700)),
              Fn(e, Math.round(t.b < 0 ? t.b * 12800 : t.b * 12700)),
              oe(e, 0))
            : 'h' in t
              ? (oe(e, 1),
                oe(e, Math.round(t.h * 65535)),
                oe(e, Math.round(t.s * 65535)),
                oe(e, Math.round(t.b * 65535)),
                oe(e, 0))
              : 'c' in t
                ? (oe(e, 2),
                  oe(e, Math.round(t.c * 257)),
                  oe(e, Math.round(t.m * 257)),
                  oe(e, Math.round(t.y * 257)),
                  oe(e, Math.round(t.k * 257)))
                : (oe(e, 8), oe(e, Math.round((t.k * 1e4) / 255)), Hn(e, 6))
      : (oe(e, 0), Hn(e, 8));
  }
  function sy(e, t) {
    let n = t.bounds.w,
      i = t.bounds.h,
      r = { width: n, height: i, data: t.data };
    ke(e, 0);
    let o = e.offset;
    (ke(e, 1),
      ke(e, 3),
      Fn(e, t.x),
      Fn(e, t.y),
      eh(e, t.name + '\0'),
      ts(e, t.id, 1),
      ke(e, 3),
      ke(e, 0));
    let s = e.offset,
      a = t.bounds.y,
      c = t.bounds.x,
      l = a + i,
      f = c + n;
    (ke(e, a), ke(e, c), ke(e, l), ke(e, f), ke(e, 24));
    for (let h = 0; h < 26; h++) {
      let p = h < 3 ? h : h === 25 ? 3 : -1;
      if (p < 0) {
        ke(e, 0);
        continue;
      }
      let v = new Uint8Array(n * i + 2 * i + 2 * n + 16),
        m = (0, Pe.writeDataRLE)(v, r, [p], !1);
      (ke(e, 1),
        ke(e, m.length + 4 + 16 + 2 + 1),
        ke(e, 8),
        ke(e, a),
        ke(e, c),
        ke(e, l),
        ke(e, f),
        oe(e, 8),
        Se(e, 1),
        br(e, m));
    }
    let d = e.offset - s,
      u = e.offset - o;
    for (; u % 4;) (Hn(e, 1), u++);
    (e.view.setUint32(s - 4, d, !1), e.view.setUint32(o - 4, u, !1));
  }
});
var lh = ge(bl => {
  'use strict';
  Object.defineProperty(bl, '__esModule', { value: !0 });
  bl.readAbr = uy;
  var re = Eo(),
    Ue = wn(),
    ay = [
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
    sh = [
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
    ly = [
      'erodible point',
      'erodible flat',
      'erodible round',
      'erodible square',
      'erodible triangle',
      'custom',
    ],
    cy = { _: 'brush', MixB: 'mixer brush', SmTl: 'smudge brush' };
  function He(e) {
    return {
      control: ay[e.bVTy],
      steps: e.fStp,
      jitter: (0, re.parsePercent)(e.jitter),
      minimum: (0, re.parsePercent)(e['Mnm ']),
    };
  }
  function ah(e) {
    switch (e._classID) {
      case 'computedBrush':
        return {
          type: 'computed',
          size: (0, re.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, re.parseAngle)(e.Angl),
          roundness: (0, re.parsePercent)(e.Rndn),
          spacingOn: e.Intr,
          spacing: (0, re.parsePercent)(e.Spcn),
          flipX: e.flipX,
          flipY: e.flipY,
          hardness: (0, re.parsePercent)(e.Hrdn),
        };
      case 'sampledBrush':
        return {
          type: 'sampled',
          size: (0, re.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          angle: (0, re.parseAngle)(e.Angl),
          roundness: (0, re.parsePercent)(e.Rndn),
          spacingOn: e.Intr,
          spacing: (0, re.parsePercent)(e.Spcn),
          flipX: e.flipX,
          flipY: e.flipY,
          name: e['Nm  '],
          sampledData: e.sampledData,
        };
      case 'dBrush':
        return {
          type: 'dynamic',
          shape: sh[e['Shp ']],
          angle: (0, re.parseAngle)(e.Angl),
          size: (0, re.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
          density: (0, re.parsePercent)(e.Dnst),
          length: (0, re.parsePercent)(e.Lngt),
          clumping: (0, re.parsePercent)(e.clumping),
          thickness: (0, re.parsePercent)(e.thickness),
          stiffness: (0, re.parsePercent)(e.stiffness),
          physics: e.physics,
          spacing: (0, re.parsePercent)(e.Spcn),
          spacingOn: e.Intr,
          flipX: e.flipX,
          flipY: e.flipY,
        };
      case 'dTips':
        return Object.assign(
          Object.assign(
            {
              type: 'tips',
              angle: (0, re.parseAngle)(e.Angl),
              size: (0, re.parseUnitsToNumber)(e.Dmtr, 'Pixels'),
              shape: sh[e['Shp ']],
              physics: e.physics,
              spacing: (0, re.parsePercent)(e.Spcn),
              spacingOn: e.Intr,
              flipX: e.flipX,
              flipY: e.flipY,
              tipsType: ly[e.dtipsType],
              tipsLengthRatio: (0, re.parsePercent)(e.dtipsLengthRatio),
              tipsHardness: (0, re.parsePercent)(e.dtipsHardness),
            },
            e.dtipsGridSize && e.dtipsErodibleTipHeightMap
              ? {
                  tipsGridSize: e.dtipsGridSize,
                  tipsErodibleTipHeightMap: fy(e.dtipsErodibleTipHeightMap),
                }
              : {}
          ),
          {
            tipsAirbrushCutoffAngle: e.dtipsAirbrushCutoffAngle,
            tipsAirbrushGranularity: (0, re.parsePercent)(e.dtipsAirbrushGranularity),
            tipsAirbrushStreakiness: (0, re.parsePercent)(e.dtipsAirbrushStreakiness),
            tipsAirbrushSplatSize: (0, re.parsePercent)(e.dtipsAirbrushSplatSize),
            tipsAirbrushSplatCount: e.dtipsAirbrushSplatCount,
          }
        );
      default:
        throw new Error(`Unknown brush classId: ${e._classID}`);
    }
  }
  function fy(e) {
    let t = [];
    for (let n = 0; n < e.byteLength; n++) t.push(e[n]);
    return t;
  }
  function uy(e, t = {}) {
    var n, i, r, o;
    let s = (0, Ue.createReader)(e.buffer, e.byteOffset, e.byteLength),
      a = (0, Ue.readInt16)(s),
      c = [],
      l = [],
      f = [];
    if (a === 1 || a === 2) throw new Error(`Unsupported ABR version (${a})`);
    if (a === 6 || a === 7 || a === 9 || a === 10) {
      let d = (0, Ue.readInt16)(s);
      if (d !== 1 && d !== 2) throw new Error('Unsupported ABR minor version');
      for (; s.offset < s.view.byteLength;) {
        (0, Ue.checkSignature)(s, '8BIM');
        let u = (0, Ue.readSignature)(s),
          h = (0, Ue.readUint32)(s),
          p = s.offset + h;
        switch (u) {
          case 'samp': {
            for (; s.offset < p;) {
              let v = (0, Ue.readUint32)(s);
              for (; v & 3;) v++;
              let m = s.offset + v,
                g = (0, Ue.readPascalString)(s, 1);
              (0, Ue.skipBytes)(s, d === 1 ? 10 : 264);
              let w = (0, Ue.readInt32)(s),
                y = (0, Ue.readInt32)(s),
                b = (0, Ue.readInt32)(s) - w,
                I = (0, Ue.readInt32)(s) - y;
              if (I <= 0 || b <= 0) throw new Error('Invalid bounds');
              let O = (0, Ue.readInt16)(s),
                S = (0, Ue.readUint8)(s),
                F = new Uint8Array(I * b);
              if (O === 8)
                if (S === 0) F.set((0, Ue.readBytes)(s, F.byteLength));
                else if (S === 1)
                  (0, Ue.readDataRLE)(s, { width: I, height: b, data: F }, I, b, O, 1, [0], !1);
                else throw new Error('Invalid compression');
              else if (O === 16)
                if (S === 0)
                  for (let M = 0; M < F.byteLength; M++) F[M] = (0, Ue.readUint16)(s) >> 8;
                else
                  throw S === 1
                    ? new Error('not implemented (16bit RLE)')
                    : new Error('Invalid compression');
              else throw new Error('Invalid depth');
              (c.push({ id: g, bounds: { x: y, y: w, w: I, h: b }, alpha: F }), (s.offset = m));
            }
            break;
          }
          case 'desc': {
            let v = (0, re.readVersionAndDescriptor)(s, !0);
            for (let m of v.Brsh) {
              let g = {
                name: m['Nm  '],
                shape: ah(m.Brsh),
                spacing: (0, re.parsePercent)(m.Spcn),
                wetEdges: m.Wtdg,
                noise: m.Nose,
                useBrushSize: m.useBrushSize,
              };
              (m.interpretation != null && (g.interpretation = m.interpretation),
                m.protectTexture != null && (g.protectTexture = m.protectTexture),
                m.useTipDynamics &&
                  (g.shapeDynamics = {
                    tiltScale: (0, re.parsePercent)(m.tiltScale),
                    sizeDynamics: He(m.szVr),
                    angleDynamics: He(m.angleDynamics),
                    roundnessDynamics: He(m.roundnessDynamics),
                    flipX: m.flipX,
                    flipY: m.flipY,
                    brushProjection: m.brushProjection,
                    minimumDiameter: (0, re.parsePercent)(m.minimumDiameter),
                    minimumRoundness: (0, re.parsePercent)(m.minimumRoundness),
                  }),
                m.useScatter &&
                  (g.scatter = {
                    count: m['Cnt '],
                    bothAxes: m.bothAxes,
                    countDynamics: He(m.countDynamics),
                    scatterDynamics: He(m.scatterDynamics),
                  }),
                m.useTexture &&
                  m.Txtr &&
                  (g.texture = {
                    id: m.Txtr.Idnt,
                    name: m.Txtr['Nm  '],
                    blendMode: re.BlnM.decode(m.textureBlendMode),
                    depth: (0, re.parsePercent)(m.textureDepth),
                    depthMinimum: (0, re.parsePercent)(m.minimumDepth),
                    depthDynamics: He(m.textureDepthDynamics),
                    scale: (0, re.parsePercent)(m.textureScale),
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
                  shape: ah(w.Brsh),
                  blendMode: re.BlnM.decode(w.BlnM),
                  useScatter: w.useScatter,
                  spacing: (0, re.parsePercent)(w.Spcn),
                  count: w['Cnt '],
                  bothAxes: w.bothAxes,
                  countDynamics: He(w.countDynamics),
                  scatterDynamics: He(w.scatterDynamics),
                }),
                m.useColorDynamics &&
                  (g.colorDynamics = {
                    foregroundBackground: He(m.clVr),
                    hue: (0, re.parsePercent)(m['H   ']),
                    saturation: (0, re.parsePercent)(m.Strt),
                    brightness: (0, re.parsePercent)(m.Brgh),
                    purity: (0, re.parsePercent)(m.purity),
                    perTip: m.colorDynamicsPerTip,
                  }),
                m.usePaintDynamics &&
                  (g.transfer = {
                    flowDynamics: He(m.prVr),
                    opacityDynamics: He(m.opVr),
                    wetnessDynamics: He(m.wtVr),
                    mixDynamics: He(m.mxVr),
                  }),
                m.useBrushPose &&
                  (g.brushPose = {
                    overrideAngle: m.overridePoseAngle,
                    overrideTiltX: m.overridePoseTiltX,
                    overrideTiltY: m.overridePoseTiltY,
                    overridePressure: m.overridePosePressure,
                    pressure: (0, re.parsePercent)(m.brushPosePressure),
                    tiltX: m.brushPoseTiltX,
                    tiltY: m.brushPoseTiltY,
                    angle: m.brushPoseAngle,
                  }));
              let y = m.toolOptions;
              (y &&
                ((g.toolOptions = {
                  type: cy[y._classID] || 'brush',
                  brushPreset: y.brushPreset,
                  flow: (n = y.flow) !== null && n !== void 0 ? n : 100,
                  smooth: (i = y.Smoo) !== null && i !== void 0 ? i : 0,
                  mode: re.BlnM.decode(y['Md  '] || 'BlnM.Nrml'),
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
                y.prVr && (g.toolOptions.flowDynamics = He(y.prVr)),
                y.opVr && (g.toolOptions.opacityDynamics = He(y.opVr)),
                y.szVr && (g.toolOptions.sizeDynamics = He(y.szVr)),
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
            for (; s.offset < p;) f.push((0, Ue.readPattern)(s));
            s.offset = p;
            break;
          }
          case 'phry': {
            let v = (0, re.readVersionAndDescriptor)(s);
            t.logMissingFeatures && !((o = v.hierarchy) === null || o === void 0) && o.length;
            break;
          }
          default:
            throw new Error(`Invalid brush type: ${u}`);
        }
        for (; h % 4;) (s.offset++, h++);
      }
    } else throw new Error(`Unsupported ABR version (${a})`);
    return { samples: c, patterns: f, brushes: l };
  }
});
var ch = ge(yl => {
  'use strict';
  Object.defineProperty(yl, '__esModule', { value: !0 });
  yl.readCsh = hy;
  var dy = Vo(),
    yt = wn();
  function hy(e) {
    let t = (0, yt.createReader)(e.buffer, e.byteOffset, e.byteLength),
      n = { shapes: [] };
    if (((0, yt.checkSignature)(t, 'cush'), (0, yt.readUint32)(t) !== 2))
      throw new Error('Invalid version');
    let i = (0, yt.readUint32)(t);
    for (let r = 0; r < i; r++) {
      let o = (0, yt.readUnicodeString)(t);
      for (; t.offset % 4;) t.offset++;
      if ((0, yt.readUint32)(t) !== 1) throw new Error('Invalid shape version');
      let s = (0, yt.readUint32)(t),
        a = t.offset + s,
        c = (0, yt.readPascalString)(t, 1),
        l = (0, yt.readUint32)(t),
        f = (0, yt.readUint32)(t),
        d = (0, yt.readUint32)(t),
        h = (0, yt.readUint32)(t) - f,
        p = d - l,
        v = { paths: [] };
      ((0, dy.readVectorMask)(t, v, h, p, a - t.offset),
        n.shapes.push(Object.assign({ name: o, id: c, width: h, height: p }, v)),
        (t.offset = a));
    }
    return n;
  }
});
var _h = ge(wt => {
  'use strict';
  Object.defineProperty(wt, '__esModule', { value: !0 });
  wt.Compression =
    wt.ChannelID =
    wt.LayerCompCapturedInfo =
    wt.SectionDividerType =
    wt.ColorMode =
      void 0;
  var fh;
  (function (e) {
    ((e[(e.Bitmap = 0)] = 'Bitmap'),
      (e[(e.Grayscale = 1)] = 'Grayscale'),
      (e[(e.Indexed = 2)] = 'Indexed'),
      (e[(e.RGB = 3)] = 'RGB'),
      (e[(e.CMYK = 4)] = 'CMYK'),
      (e[(e.Multichannel = 7)] = 'Multichannel'),
      (e[(e.Duotone = 8)] = 'Duotone'),
      (e[(e.Lab = 9)] = 'Lab'));
  })(fh || (wt.ColorMode = fh = {}));
  var uh;
  (function (e) {
    ((e[(e.Other = 0)] = 'Other'),
      (e[(e.OpenFolder = 1)] = 'OpenFolder'),
      (e[(e.ClosedFolder = 2)] = 'ClosedFolder'),
      (e[(e.BoundingSectionDivider = 3)] = 'BoundingSectionDivider'));
  })(uh || (wt.SectionDividerType = uh = {}));
  var dh;
  (function (e) {
    ((e[(e.None = 0)] = 'None'),
      (e[(e.Visibility = 1)] = 'Visibility'),
      (e[(e.Position = 2)] = 'Position'),
      (e[(e.Appearance = 4)] = 'Appearance'));
  })(dh || (wt.LayerCompCapturedInfo = dh = {}));
  var hh;
  (function (e) {
    ((e[(e.Color0 = 0)] = 'Color0'),
      (e[(e.Color1 = 1)] = 'Color1'),
      (e[(e.Color2 = 2)] = 'Color2'),
      (e[(e.Color3 = 3)] = 'Color3'),
      (e[(e.Transparency = -1)] = 'Transparency'),
      (e[(e.UserMask = -2)] = 'UserMask'),
      (e[(e.RealUserMask = -3)] = 'RealUserMask'));
  })(hh || (wt.ChannelID = hh = {}));
  var ph;
  (function (e) {
    ((e[(e.RawData = 0)] = 'RawData'),
      (e[(e.RleCompressed = 1)] = 'RleCompressed'),
      (e[(e.ZipWithoutPrediction = 2)] = 'ZipWithoutPrediction'),
      (e[(e.ZipWithPrediction = 3)] = 'ZipWithPrediction'));
  })(ph || (wt.Compression = ph = {}));
});
var mh = ge(pe => {
  'use strict';
  var py =
      (pe && pe.__createBinding) ||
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
    wl =
      (pe && pe.__exportStar) ||
      function (e, t) {
        for (var n in e)
          n !== 'default' && !Object.prototype.hasOwnProperty.call(t, n) && py(t, e, n);
      };
  Object.defineProperty(pe, '__esModule', { value: !0 });
  pe.getCompositeCanvas =
    pe.getCompositeImageData =
    pe.getLayerRealMaskCanvas =
    pe.getLayerMaskCanvas =
    pe.getLayerCanvas =
    pe.getLayerRealMaskImageData =
    pe.getLayerMaskImageData =
    pe.getLayerImageData =
    pe.decodeLayerPixels =
    pe.byteArrayToBase64 =
    pe.initializeCanvas =
      void 0;
  pe.readPsd = my;
  pe.writePsd = by;
  pe.writePsdUint8Array = gh;
  pe.writePsdBuffer = yy;
  var Fi = yi(),
    vt = wn();
  Object.defineProperty(pe, 'decodeLayerPixels', {
    enumerable: !0,
    get: function () {
      return vt.decodeLayerPixels;
    },
  });
  Object.defineProperty(pe, 'getLayerImageData', {
    enumerable: !0,
    get: function () {
      return vt.getLayerImageData;
    },
  });
  Object.defineProperty(pe, 'getLayerMaskImageData', {
    enumerable: !0,
    get: function () {
      return vt.getLayerMaskImageData;
    },
  });
  Object.defineProperty(pe, 'getLayerRealMaskImageData', {
    enumerable: !0,
    get: function () {
      return vt.getLayerRealMaskImageData;
    },
  });
  Object.defineProperty(pe, 'getLayerCanvas', {
    enumerable: !0,
    get: function () {
      return vt.getLayerCanvas;
    },
  });
  Object.defineProperty(pe, 'getLayerMaskCanvas', {
    enumerable: !0,
    get: function () {
      return vt.getLayerMaskCanvas;
    },
  });
  Object.defineProperty(pe, 'getLayerRealMaskCanvas', {
    enumerable: !0,
    get: function () {
      return vt.getLayerRealMaskCanvas;
    },
  });
  Object.defineProperty(pe, 'getCompositeImageData', {
    enumerable: !0,
    get: function () {
      return vt.getCompositeImageData;
    },
  });
  Object.defineProperty(pe, 'getCompositeCanvas', {
    enumerable: !0,
    get: function () {
      return vt.getCompositeCanvas;
    },
  });
  var _y = So();
  wl(lh(), pe);
  wl(ch(), pe);
  var gy = yn();
  Object.defineProperty(pe, 'initializeCanvas', {
    enumerable: !0,
    get: function () {
      return gy.initializeCanvas;
    },
  });
  wl(_h(), pe);
  pe.byteArrayToBase64 = _y.fromByteArray;
  function my(e, t) {
    let n =
      'buffer' in e
        ? (0, vt.createReader)(e.buffer, e.byteOffset, e.byteLength)
        : (0, vt.createReader)(e);
    return (0, vt.readPsd)(n, t);
  }
  function by(e, t) {
    let n = (0, Fi.createWriter)();
    return ((0, Fi.writePsd)(n, e, t), (0, Fi.getWriterBuffer)(n));
  }
  function gh(e, t) {
    let n = (0, Fi.createWriter)();
    return ((0, Fi.writePsd)(n, e, t), (0, Fi.getWriterBufferNoCopy)(n));
  }
  function yy(e, t) {
    if (typeof Buffer > 'u') throw new Error('Buffer not supported on this platform');
    return Buffer.from(gh(e, t));
  }
});
var it = Uint8Array,
  ri = Uint16Array,
  b_ = Int32Array,
  yc = new it([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0, 0, 0, 0,
  ]),
  wc = new it([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13, 0, 0,
  ]),
  y_ = new it([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  vc = function (e, t) {
    for (var n = new ri(31), i = 0; i < 31; ++i) n[i] = t += 1 << e[i - 1];
    for (var r = new b_(n[30]), i = 1; i < 30; ++i)
      for (var o = n[i]; o < n[i + 1]; ++o) r[o] = ((o - n[i]) << 5) | i;
    return { b: n, r };
  },
  xc = vc(yc, 2),
  Sc = xc.b,
  w_ = xc.r;
((Sc[28] = 258), (w_[258] = 28));
var kc = vc(wc, 0),
  v_ = kc.b,
  kx = kc.r,
  Gs = new ri(32768);
for (be = 0; be < 32768; ++be)
  ((Jt = ((be & 43690) >> 1) | ((be & 21845) << 1)),
    (Jt = ((Jt & 52428) >> 2) | ((Jt & 13107) << 2)),
    (Jt = ((Jt & 61680) >> 4) | ((Jt & 3855) << 4)),
    (Gs[be] = (((Jt & 65280) >> 8) | ((Jt & 255) << 8)) >> 1));
var Jt,
  be,
  Vi = function (e, t, n) {
    for (var i = e.length, r = 0, o = new ri(t); r < i; ++r) e[r] && ++o[e[r] - 1];
    var s = new ri(t);
    for (r = 1; r < t; ++r) s[r] = (s[r - 1] + o[r - 1]) << 1;
    var a;
    if (n) {
      a = new ri(1 << t);
      var c = 15 - t;
      for (r = 0; r < i; ++r)
        if (e[r])
          for (
            var l = (r << 4) | e[r], f = t - e[r], d = s[e[r] - 1]++ << f, u = d | ((1 << f) - 1);
            d <= u;
            ++d
          )
            a[Gs[d] >> c] = l;
    } else for (a = new ri(i), r = 0; r < i; ++r) e[r] && (a[r] = Gs[s[e[r] - 1]++] >> (15 - e[r]));
    return a;
  },
  Gi = new it(288);
for (be = 0; be < 144; ++be) Gi[be] = 8;
var be;
for (be = 144; be < 256; ++be) Gi[be] = 9;
var be;
for (be = 256; be < 280; ++be) Gi[be] = 7;
var be;
for (be = 280; be < 288; ++be) Gi[be] = 8;
var be,
  Ac = new it(32);
for (be = 0; be < 32; ++be) Ac[be] = 5;
var be;
var x_ = Vi(Gi, 9, 1);
var S_ = Vi(Ac, 5, 1),
  js = function (e) {
    for (var t = e[0], n = 1; n < e.length; ++n) e[n] > t && (t = e[n]);
    return t;
  },
  Ft = function (e, t, n) {
    var i = (t / 8) | 0;
    return ((e[i] | (e[i + 1] << 8)) >> (t & 7)) & n;
  },
  Ns = function (e, t) {
    var n = (t / 8) | 0;
    return (e[n] | (e[n + 1] << 8) | (e[n + 2] << 16)) >> (t & 7);
  },
  k_ = function (e) {
    return ((e + 7) / 8) | 0;
  },
  Hs = function (e, t, n) {
    return (
      (t == null || t < 0) && (t = 0),
      (n == null || n > e.length) && (n = e.length),
      new it(e.subarray(t, n))
    );
  };
var A_ = [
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
  nt = function (e, t, n) {
    var i = new Error(t || A_[e]);
    if (((i.code = e), Error.captureStackTrace && Error.captureStackTrace(i, nt), !n)) throw i;
    return i;
  },
  F_ = function (e, t, n, i) {
    var r = e.length,
      o = i ? i.length : 0;
    if (!r || (t.f && !t.l)) return n || new it(0);
    var s = !n,
      a = s || t.i != 2,
      c = t.i;
    s && (n = new it(r * 3));
    var l = function (qe) {
        var ht = n.length;
        if (qe > ht) {
          var un = new it(Math.max(ht * 2, qe));
          (un.set(n), (n = un));
        }
      },
      f = t.f || 0,
      d = t.p || 0,
      u = t.b || 0,
      h = t.l,
      p = t.d,
      v = t.m,
      m = t.n,
      g = r * 8;
    do {
      if (!h) {
        f = Ft(e, d, 1);
        var w = Ft(e, d + 1, 3);
        if (((d += 3), w))
          if (w == 1) ((h = x_), (p = S_), (v = 9), (m = 5));
          else if (w == 2) {
            var O = Ft(e, d, 31) + 257,
              S = Ft(e, d + 10, 15) + 4,
              F = O + Ft(e, d + 5, 31) + 1;
            d += 14;
            for (var M = new it(F), E = new it(19), C = 0; C < S; ++C)
              E[y_[C]] = Ft(e, d + C * 3, 7);
            d += S * 3;
            for (var N = js(E), j = (1 << N) - 1, Z = Vi(E, N, 1), C = 0; C < F;) {
              var T = Z[Ft(e, d, j)];
              d += T & 15;
              var y = T >> 4;
              if (y < 16) M[C++] = y;
              else {
                var H = 0,
                  X = 0;
                for (
                  y == 16
                    ? ((X = 3 + Ft(e, d, 3)), (d += 2), (H = M[C - 1]))
                    : y == 17
                      ? ((X = 3 + Ft(e, d, 7)), (d += 3))
                      : y == 18 && ((X = 11 + Ft(e, d, 127)), (d += 7));
                  X--;
                )
                  M[C++] = H;
              }
            }
            var fe = M.subarray(0, O),
              J = M.subarray(O);
            ((v = js(fe)), (m = js(J)), (h = Vi(fe, v, 1)), (p = Vi(J, m, 1)));
          } else nt(1);
        else {
          var y = k_(d) + 4,
            b = e[y - 4] | (e[y - 3] << 8),
            I = y + b;
          if (I > r) {
            c && nt(0);
            break;
          }
          (a && l(u + b), n.set(e.subarray(y, I), u), (t.b = u += b), (t.p = d = I * 8), (t.f = f));
          continue;
        }
        if (d > g) {
          c && nt(0);
          break;
        }
      }
      a && l(u + 131072);
      for (var z = (1 << v) - 1, U = (1 << m) - 1, B = d; ; B = d) {
        var H = h[Ns(e, d) & z],
          V = H >> 4;
        if (((d += H & 15), d > g)) {
          c && nt(0);
          break;
        }
        if ((H || nt(2), V < 256)) n[u++] = V;
        else if (V == 256) {
          ((B = d), (h = null));
          break;
        } else {
          var K = V - 254;
          if (V > 264) {
            var C = V - 257,
              ie = yc[C];
            ((K = Ft(e, d, (1 << ie) - 1) + Sc[C]), (d += ie));
          }
          var W = p[Ns(e, d) & U],
            le = W >> 4;
          (W || nt(3), (d += W & 15));
          var J = v_[le];
          if (le > 3) {
            var ie = wc[le];
            ((J += Ns(e, d) & ((1 << ie) - 1)), (d += ie));
          }
          if (d > g) {
            c && nt(0);
            break;
          }
          a && l(u + 131072);
          var Fe = u + K;
          if (u < J) {
            var Oe = o - J,
              De = Math.min(J, Fe);
            for (Oe + u < 0 && nt(3); u < De; ++u) n[u] = i[Oe + u];
          }
          for (; u < Fe; ++u) n[u] = n[u - J];
        }
      }
      ((t.l = h), (t.p = B), (t.b = u), (t.f = f), h && ((f = 1), (t.m = v), (t.d = p), (t.n = m)));
    } while (!f);
    return u != n.length && s ? Hs(n, 0, u) : n.subarray(0, u);
  };
var I_ = new it(0);
var Ot = function (e, t) {
    return e[t] | (e[t + 1] << 8);
  },
  pt = function (e, t) {
    return (e[t] | (e[t + 1] << 8) | (e[t + 2] << 16) | (e[t + 3] << 24)) >>> 0;
  },
  Vs = function (e, t) {
    return pt(e, t) + pt(e, t + 4) * 4294967296;
  };
function E_(e, t) {
  return F_(e, { i: 2 }, t && t.out, t && t.dictionary);
}
var $s = typeof TextDecoder < 'u' && new TextDecoder(),
  M_ = 0;
try {
  ($s.decode(I_, { stream: !0 }), (M_ = 1));
} catch {}
var D_ = function (e) {
  for (var t = '', n = 0; ;) {
    var i = e[n++],
      r = (i > 127) + (i > 223) + (i > 239);
    if (n + r > e.length) return { s: t, r: Hs(e, n - 1) };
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
function O_(e, t) {
  if (t) {
    for (var n = '', i = 0; i < e.length; i += 16384)
      n += String.fromCharCode.apply(null, e.subarray(i, i + 16384));
    return n;
  } else {
    if ($s) return $s.decode(e);
    var r = D_(e),
      o = r.s,
      n = r.r;
    return (n.length && nt(8), o);
  }
}
var C_ = function (e, t) {
    return t + 30 + Ot(e, t + 26) + Ot(e, t + 28);
  },
  L_ = function (e, t, n) {
    var i = Ot(e, t + 28),
      r = Ot(e, t + 30),
      o = O_(e.subarray(t + 46, t + 46 + i), !(Ot(e, t + 8) & 2048)),
      s = t + 46 + i,
      a = P_(e, s, r, n, pt(e, t + 20), pt(e, t + 24), pt(e, t + 42)),
      c = a[0],
      l = a[1],
      f = a[2];
    return [Ot(e, t + 10), c, l, o, s + r + Ot(e, t + 32), f];
  },
  P_ = function (e, t, n, i, r, o, s) {
    var a = r == 4294967295,
      c = o == 4294967295,
      l = s == 4294967295,
      f = t + n,
      d = a + c + l;
    if (i && d) {
      for (; t + 4 < f; t += 4 + Ot(e, t + 2))
        if (Ot(e, t) == 1)
          return [
            a ? Vs(e, t + 4 + 8 * c) : r,
            c ? Vs(e, t + 4) : o,
            l ? Vs(e, t + 4 + 8 * (c + a)) : s,
            1,
          ];
      i < 2 && nt(13);
    }
    return [r, o, s, 0];
  };
function Fc(e, t) {
  for (var n = {}, i = e.length - 22; pt(e, i) != 101010256; --i)
    (!i || e.length - i > 65558) && nt(13);
  var r = Ot(e, i + 8);
  if (!r) return {};
  var o = pt(e, i + 16),
    s = pt(e, i - 20) == 117853008;
  if (s) {
    var a = pt(e, i - 12);
    ((s = pt(e, a) == 101075792), s && ((r = pt(e, a + 32)), (o = pt(e, a + 48))));
  }
  for (var c = t && t.filter, l = 0; l < r; ++l) {
    var f = L_(e, o, s),
      d = f[0],
      u = f[1],
      h = f[2],
      p = f[3],
      v = f[4],
      m = f[5],
      g = C_(e, m);
    ((o = v),
      (!c || c({ name: p, size: u, originalSize: h, compression: d })) &&
        (d
          ? d == 8
            ? (n[p] = E_(e.subarray(g, g + u), { out: new it(h) }))
            : nt(14, 'unknown compression type ' + d)
          : (n[p] = Hs(e, g, g + u))));
  }
  return n;
}
var Nr = m_(mh());
function Ci(e) {
  let t = e.length;
  for (; --t >= 0;) e[t] = 0;
}
var wy = 0,
  n0 = 1,
  vy = 2,
  xy = 3,
  Sy = 258,
  $l = 29,
  Lr = 256,
  Ar = Lr + 1 + $l,
  Mi = 30,
  Hl = 19,
  i0 = 2 * Ar + 1,
  Xn = 15,
  vl = 16,
  ky = 7,
  Zl = 256,
  r0 = 16,
  o0 = 17,
  s0 = 18,
  Ul = new Uint8Array([
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
  ]),
  as = new Uint8Array([
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
  ]),
  Ay = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3, 7]),
  a0 = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]),
  Fy = 512,
  cn = new Array((Ar + 2) * 2);
Ci(cn);
var xr = new Array(Mi * 2);
Ci(xr);
var Fr = new Array(Fy);
Ci(Fr);
var Ir = new Array(Sy - xy + 1);
Ci(Ir);
var Xl = new Array($l);
Ci(Xl);
var ls = new Array(Mi);
Ci(ls);
function xl(e, t, n, i, r) {
  ((this.static_tree = e),
    (this.extra_bits = t),
    (this.extra_base = n),
    (this.elems = i),
    (this.max_length = r),
    (this.has_stree = e && e.length));
}
var l0, c0, f0;
function Sl(e, t) {
  ((this.dyn_tree = e), (this.max_code = 0), (this.stat_desc = t));
}
var u0 = e => (e < 256 ? Fr[e] : Fr[256 + (e >>> 7)]),
  Er = (e, t) => {
    ((e.pending_buf[e.pending++] = t & 255), (e.pending_buf[e.pending++] = (t >>> 8) & 255));
  },
  Qe = (e, t, n) => {
    e.bi_valid > vl - n
      ? ((e.bi_buf |= (t << e.bi_valid) & 65535),
        Er(e, e.bi_buf),
        (e.bi_buf = t >> (vl - e.bi_valid)),
        (e.bi_valid += n - vl))
      : ((e.bi_buf |= (t << e.bi_valid) & 65535), (e.bi_valid += n));
  },
  Ht = (e, t, n) => {
    Qe(e, n[t * 2], n[t * 2 + 1]);
  },
  d0 = (e, t) => {
    let n = 0;
    do ((n |= e & 1), (e >>>= 1), (n <<= 1));
    while (--t > 0);
    return n >>> 1;
  },
  Iy = e => {
    e.bi_valid === 16
      ? (Er(e, e.bi_buf), (e.bi_buf = 0), (e.bi_valid = 0))
      : e.bi_valid >= 8 &&
        ((e.pending_buf[e.pending++] = e.bi_buf & 255), (e.bi_buf >>= 8), (e.bi_valid -= 8));
  },
  Ey = (e, t) => {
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
      v = 0;
    for (u = 0; u <= Xn; u++) e.bl_count[u] = 0;
    for (n[e.heap[e.heap_max] * 2 + 1] = 0, l = e.heap_max + 1; l < i0; l++)
      ((f = e.heap[l]),
        (u = n[n[f * 2 + 1] * 2 + 1] + 1),
        u > c && ((u = c), v++),
        (n[f * 2 + 1] = u),
        !(f > i) &&
          (e.bl_count[u]++,
          (h = 0),
          f >= a && (h = s[f - a]),
          (p = n[f * 2]),
          (e.opt_len += p * (u + h)),
          o && (e.static_len += p * (r[f * 2 + 1] + h))));
    if (v !== 0) {
      do {
        for (u = c - 1; e.bl_count[u] === 0;) u--;
        (e.bl_count[u]--, (e.bl_count[u + 1] += 2), e.bl_count[c]--, (v -= 2));
      } while (v > 0);
      for (u = c; u !== 0; u--)
        for (f = e.bl_count[u]; f !== 0;)
          ((d = e.heap[--l]),
            !(d > i) &&
              (n[d * 2 + 1] !== u &&
                ((e.opt_len += (u - n[d * 2 + 1]) * n[d * 2]), (n[d * 2 + 1] = u)),
              f--));
    }
  },
  h0 = (e, t, n) => {
    let i = new Array(Xn + 1),
      r = 0,
      o,
      s;
    for (o = 1; o <= Xn; o++) ((r = (r + n[o - 1]) << 1), (i[o] = r));
    for (s = 0; s <= t; s++) {
      let a = e[s * 2 + 1];
      a !== 0 && (e[s * 2] = d0(i[a]++, a));
    }
  },
  My = () => {
    let e,
      t,
      n,
      i,
      r,
      o = new Array(Xn + 1);
    for (n = 0, i = 0; i < $l - 1; i++) for (Xl[i] = n, e = 0; e < 1 << Ul[i]; e++) Ir[n++] = i;
    for (Ir[n - 1] = i, r = 0, i = 0; i < 16; i++)
      for (ls[i] = r, e = 0; e < 1 << as[i]; e++) Fr[r++] = i;
    for (r >>= 7; i < Mi; i++)
      for (ls[i] = r << 7, e = 0; e < 1 << (as[i] - 7); e++) Fr[256 + r++] = i;
    for (t = 0; t <= Xn; t++) o[t] = 0;
    for (e = 0; e <= 143;) ((cn[e * 2 + 1] = 8), e++, o[8]++);
    for (; e <= 255;) ((cn[e * 2 + 1] = 9), e++, o[9]++);
    for (; e <= 279;) ((cn[e * 2 + 1] = 7), e++, o[7]++);
    for (; e <= 287;) ((cn[e * 2 + 1] = 8), e++, o[8]++);
    for (h0(cn, Ar + 1, o), e = 0; e < Mi; e++) ((xr[e * 2 + 1] = 5), (xr[e * 2] = d0(e, 5)));
    ((l0 = new xl(cn, Ul, Lr + 1, Ar, Xn)),
      (c0 = new xl(xr, as, 0, Mi, Xn)),
      (f0 = new xl(new Array(0), Ay, 0, Hl, ky)));
  },
  p0 = e => {
    let t;
    for (t = 0; t < Ar; t++) e.dyn_ltree[t * 2] = 0;
    for (t = 0; t < Mi; t++) e.dyn_dtree[t * 2] = 0;
    for (t = 0; t < Hl; t++) e.bl_tree[t * 2] = 0;
    ((e.dyn_ltree[Zl * 2] = 1), (e.opt_len = e.static_len = 0), (e.sym_next = e.matches = 0));
  },
  _0 = e => {
    (e.bi_valid > 8 ? Er(e, e.bi_buf) : e.bi_valid > 0 && (e.pending_buf[e.pending++] = e.bi_buf),
      (e.bi_buf = 0),
      (e.bi_valid = 0));
  },
  bh = (e, t, n, i) => {
    let r = t * 2,
      o = n * 2;
    return e[r] < e[o] || (e[r] === e[o] && i[t] <= i[n]);
  },
  kl = (e, t, n) => {
    let i = e.heap[n],
      r = n << 1;
    for (
      ;
      r <= e.heap_len &&
      (r < e.heap_len && bh(t, e.heap[r + 1], e.heap[r], e.depth) && r++,
      !bh(t, i, e.heap[r], e.depth));
    )
      ((e.heap[n] = e.heap[r]), (n = r), (r <<= 1));
    e.heap[n] = i;
  },
  yh = (e, t, n) => {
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
            ? Ht(e, r, t)
            : ((s = Ir[r]),
              Ht(e, s + Lr + 1, t),
              (a = Ul[s]),
              a !== 0 && ((r -= Xl[s]), Qe(e, r, a)),
              i--,
              (s = u0(i)),
              Ht(e, s, n),
              (a = as[s]),
              a !== 0 && ((i -= ls[s]), Qe(e, i, a))));
      while (o < e.sym_next);
    Ht(e, Zl, t);
  },
  Rl = (e, t) => {
    let n = t.dyn_tree,
      i = t.stat_desc.static_tree,
      r = t.stat_desc.has_stree,
      o = t.stat_desc.elems,
      s,
      a,
      c = -1,
      l;
    for (e.heap_len = 0, e.heap_max = i0, s = 0; s < o; s++)
      n[s * 2] !== 0 ? ((e.heap[++e.heap_len] = c = s), (e.depth[s] = 0)) : (n[s * 2 + 1] = 0);
    for (; e.heap_len < 2;)
      ((l = e.heap[++e.heap_len] = c < 2 ? ++c : 0),
        (n[l * 2] = 1),
        (e.depth[l] = 0),
        e.opt_len--,
        r && (e.static_len -= i[l * 2 + 1]));
    for (t.max_code = c, s = e.heap_len >> 1; s >= 1; s--) kl(e, n, s);
    l = o;
    do
      ((s = e.heap[1]),
        (e.heap[1] = e.heap[e.heap_len--]),
        kl(e, n, 1),
        (a = e.heap[1]),
        (e.heap[--e.heap_max] = s),
        (e.heap[--e.heap_max] = a),
        (n[l * 2] = n[s * 2] + n[a * 2]),
        (e.depth[l] = (e.depth[s] >= e.depth[a] ? e.depth[s] : e.depth[a]) + 1),
        (n[s * 2 + 1] = n[a * 2 + 1] = l),
        (e.heap[1] = l++),
        kl(e, n, 1));
    while (e.heap_len >= 2);
    ((e.heap[--e.heap_max] = e.heap[1]), Ey(e, t), h0(n, c, e.bl_count));
  },
  wh = (e, t, n) => {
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
              ? (o !== r && e.bl_tree[o * 2]++, e.bl_tree[r0 * 2]++)
              : a <= 10
                ? e.bl_tree[o0 * 2]++
                : e.bl_tree[s0 * 2]++,
          (a = 0),
          (r = o),
          s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4))));
  },
  vh = (e, t, n) => {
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
          do Ht(e, o, e.bl_tree);
          while (--a !== 0);
        else
          o !== 0
            ? (o !== r && (Ht(e, o, e.bl_tree), a--), Ht(e, r0, e.bl_tree), Qe(e, a - 3, 2))
            : a <= 10
              ? (Ht(e, o0, e.bl_tree), Qe(e, a - 3, 3))
              : (Ht(e, s0, e.bl_tree), Qe(e, a - 11, 7));
        ((a = 0),
          (r = o),
          s === 0 ? ((c = 138), (l = 3)) : o === s ? ((c = 6), (l = 3)) : ((c = 7), (l = 4)));
      }
  },
  Dy = e => {
    let t;
    for (
      wh(e, e.dyn_ltree, e.l_desc.max_code),
        wh(e, e.dyn_dtree, e.d_desc.max_code),
        Rl(e, e.bl_desc),
        t = Hl - 1;
      t >= 3 && e.bl_tree[a0[t] * 2 + 1] === 0;
      t--
    );
    return ((e.opt_len += 3 * (t + 1) + 5 + 5 + 4), t);
  },
  Oy = (e, t, n, i) => {
    let r;
    for (Qe(e, t - 257, 5), Qe(e, n - 1, 5), Qe(e, i - 4, 4), r = 0; r < i; r++)
      Qe(e, e.bl_tree[a0[r] * 2 + 1], 3);
    (vh(e, e.dyn_ltree, t - 1), vh(e, e.dyn_dtree, n - 1));
  },
  Cy = e => {
    let t = 4093624447,
      n;
    for (n = 0; n <= 31; n++, t >>>= 1) if (t & 1 && e.dyn_ltree[n * 2] !== 0) return 0;
    if (e.dyn_ltree[18] !== 0 || e.dyn_ltree[20] !== 0 || e.dyn_ltree[26] !== 0) return 1;
    for (n = 32; n < Lr; n++) if (e.dyn_ltree[n * 2] !== 0) return 1;
    return 0;
  },
  xh = !1,
  Ly = e => {
    (xh || (My(), (xh = !0)),
      (e.l_desc = new Sl(e.dyn_ltree, l0)),
      (e.d_desc = new Sl(e.dyn_dtree, c0)),
      (e.bl_desc = new Sl(e.bl_tree, f0)),
      (e.bi_buf = 0),
      (e.bi_valid = 0),
      p0(e));
  },
  g0 = (e, t, n, i) => {
    (Qe(e, (wy << 1) + (i ? 1 : 0), 3),
      _0(e),
      Er(e, n),
      Er(e, ~n),
      n && e.pending_buf.set(e.window.subarray(t, t + n), e.pending),
      (e.pending += n));
  },
  Py = e => {
    (Qe(e, n0 << 1, 3), Ht(e, Zl, cn), Iy(e));
  },
  Uy = (e, t, n, i) => {
    let r,
      o,
      s = 0;
    (e.level > 0
      ? (e.strm.data_type === 2 && (e.strm.data_type = Cy(e)),
        Rl(e, e.l_desc),
        Rl(e, e.d_desc),
        (s = Dy(e)),
        (r = (e.opt_len + 3 + 7) >>> 3),
        (o = (e.static_len + 3 + 7) >>> 3),
        o <= r && (r = o))
      : (r = o = n + 5),
      n + 4 <= r && t !== -1
        ? g0(e, t, n, i)
        : e.strategy === 4 || o === r
          ? (Qe(e, (n0 << 1) + (i ? 1 : 0), 3), yh(e, cn, xr))
          : (Qe(e, (vy << 1) + (i ? 1 : 0), 3),
            Oy(e, e.l_desc.max_code + 1, e.d_desc.max_code + 1, s + 1),
            yh(e, e.dyn_ltree, e.dyn_dtree)),
      p0(e),
      i && _0(e));
  },
  Ry = (e, t, n) => (
    (e.pending_buf[e.sym_buf + e.sym_next++] = t),
    (e.pending_buf[e.sym_buf + e.sym_next++] = t >> 8),
    (e.pending_buf[e.sym_buf + e.sym_next++] = n),
    t === 0
      ? e.dyn_ltree[n * 2]++
      : (e.matches++, t--, e.dyn_ltree[(Ir[n] + Lr + 1) * 2]++, e.dyn_dtree[u0(t) * 2]++),
    e.sym_next === e.sym_end
  ),
  Ty = Ly,
  zy = g0,
  By = Uy,
  jy = Ry,
  Ny = Py,
  Vy = { _tr_init: Ty, _tr_stored_block: zy, _tr_flush_block: By, _tr_tally: jy, _tr_align: Ny },
  Gy = (e, t, n, i) => {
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
  Mr = Gy,
  $y = () => {
    let e,
      t = [];
    for (var n = 0; n < 256; n++) {
      e = n;
      for (var i = 0; i < 8; i++) e = e & 1 ? 3988292384 ^ (e >>> 1) : e >>> 1;
      t[n] = e;
    }
    return t;
  },
  Hy = new Uint32Array($y()),
  Zy = (e, t, n, i) => {
    let r = Hy,
      o = i + n;
    e ^= -1;
    for (let s = i; s < o; s++) e = (e >>> 8) ^ r[(e ^ t[s]) & 255];
    return e ^ -1;
  },
  Te = Zy,
  Yn = {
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
  Qn = {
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
  { _tr_init: Xy, _tr_stored_block: Tl, _tr_flush_block: Wy, _tr_tally: Mn, _tr_align: Ky } = Vy,
  {
    Z_NO_FLUSH: Dn,
    Z_PARTIAL_FLUSH: Yy,
    Z_FULL_FLUSH: qy,
    Z_FINISH: xt,
    Z_BLOCK: Sh,
    Z_OK: Ge,
    Z_STREAM_END: kh,
    Z_STREAM_ERROR: Zt,
    Z_DATA_ERROR: Jy,
    Z_BUF_ERROR: Al,
    Z_DEFAULT_COMPRESSION: Qy,
    Z_FILTERED: ew,
    Z_HUFFMAN_ONLY: ns,
    Z_RLE: tw,
    Z_FIXED: nw,
    Z_DEFAULT_STRATEGY: iw,
    Z_UNKNOWN: rw,
    Z_DEFLATED: us,
  } = Qn,
  ow = 9,
  sw = 15,
  aw = 8,
  lw = 29,
  cw = 256,
  zl = cw + 1 + lw,
  fw = 30,
  uw = 19,
  dw = 2 * zl + 1,
  hw = 15,
  _e = 3,
  En = 258,
  Xt = En + _e + 1,
  pw = 32,
  Di = 42,
  Wl = 57,
  Bl = 69,
  jl = 73,
  Nl = 91,
  Vl = 103,
  Wn = 113,
  wr = 666,
  Ke = 1,
  Li = 2,
  qn = 3,
  Pi = 4,
  _w = 3,
  Kn = (e, t) => ((e.msg = Yn[t]), t),
  Ah = e => e * 2 - (e > 4 ? 9 : 0),
  In = e => {
    let t = e.length;
    for (; --t >= 0;) e[t] = 0;
  },
  gw = e => {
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
  mw = (e, t, n) => ((t << e.hash_shift) ^ n) & e.hash_mask,
  On = mw,
  ut = e => {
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
  dt = (e, t) => {
    (Wy(e, e.block_start >= 0 ? e.block_start : -1, e.strstart - e.block_start, t),
      (e.block_start = e.strstart),
      ut(e.strm));
  },
  ve = (e, t) => {
    e.pending_buf[e.pending++] = t;
  },
  yr = (e, t) => {
    ((e.pending_buf[e.pending++] = (t >>> 8) & 255), (e.pending_buf[e.pending++] = t & 255));
  },
  Gl = (e, t, n, i) => {
    let r = e.avail_in;
    return (
      r > i && (r = i),
      r === 0
        ? 0
        : ((e.avail_in -= r),
          t.set(e.input.subarray(e.next_in, e.next_in + r), n),
          e.state.wrap === 1
            ? (e.adler = Mr(e.adler, t, r, n))
            : e.state.wrap === 2 && (e.adler = Te(e.adler, t, r, n)),
          (e.next_in += r),
          (e.total_in += r),
          r)
    );
  },
  m0 = (e, t) => {
    let n = e.max_chain_length,
      i = e.strstart,
      r,
      o,
      s = e.prev_length,
      a = e.nice_match,
      c = e.strstart > e.w_size - Xt ? e.strstart - (e.w_size - Xt) : 0,
      l = e.window,
      f = e.w_mask,
      d = e.prev,
      u = e.strstart + En,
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
        if (((o = En - (u - i)), (i = u - En), o > s)) {
          if (((e.match_start = t), (s = o), o >= a)) break;
          ((h = l[i + s - 1]), (p = l[i + s]));
        }
      }
    while ((t = d[t & f]) > c && --n !== 0);
    return s <= e.lookahead ? s : e.lookahead;
  },
  Oi = e => {
    let t = e.w_size,
      n,
      i,
      r;
    do {
      if (
        ((i = e.window_size - e.lookahead - e.strstart),
        e.strstart >= t + (t - Xt) &&
          (e.window.set(e.window.subarray(t, t + t - i), 0),
          (e.match_start -= t),
          (e.strstart -= t),
          (e.block_start -= t),
          e.insert > e.strstart && (e.insert = e.strstart),
          gw(e),
          (i += t)),
        e.strm.avail_in === 0)
      )
        break;
      if (
        ((n = Gl(e.strm, e.window, e.strstart + e.lookahead, i)),
        (e.lookahead += n),
        e.lookahead + e.insert >= _e)
      )
        for (
          r = e.strstart - e.insert,
            e.ins_h = e.window[r],
            e.ins_h = On(e, e.ins_h, e.window[r + 1]);
          e.insert &&
          ((e.ins_h = On(e, e.ins_h, e.window[r + _e - 1])),
          (e.prev[r & e.w_mask] = e.head[e.ins_h]),
          (e.head[e.ins_h] = r),
          r++,
          e.insert--,
          !(e.lookahead + e.insert < _e));
        );
    } while (e.lookahead < Xt && e.strm.avail_in !== 0);
  },
  b0 = (e, t) => {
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
          i < n && ((i === 0 && t !== xt) || t === Dn || i !== r + e.strm.avail_in)))
      )
        break;
      ((s = t === xt && i === r + e.strm.avail_in ? 1 : 0),
        Tl(e, 0, 0, s),
        (e.pending_buf[e.pending - 4] = i),
        (e.pending_buf[e.pending - 3] = i >> 8),
        (e.pending_buf[e.pending - 2] = ~i),
        (e.pending_buf[e.pending - 1] = ~i >> 8),
        ut(e.strm),
        r &&
          (r > i && (r = i),
          e.strm.output.set(e.window.subarray(e.block_start, e.block_start + r), e.strm.next_out),
          (e.strm.next_out += r),
          (e.strm.avail_out -= r),
          (e.strm.total_out += r),
          (e.block_start += r),
          (i -= r)),
        i &&
          (Gl(e.strm, e.strm.output, e.strm.next_out, i),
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
        ? Pi
        : t !== Dn && t !== xt && e.strm.avail_in === 0 && e.strstart === e.block_start
          ? Li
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
              (Gl(e.strm, e.window, e.strstart, o),
              (e.strstart += o),
              (e.insert += o > e.w_size - e.insert ? e.w_size - e.insert : o)),
            e.high_water < e.strstart && (e.high_water = e.strstart),
            (o = (e.bi_valid + 42) >> 3),
            (o = e.pending_buf_size - o > 65535 ? 65535 : e.pending_buf_size - o),
            (n = o > e.w_size ? e.w_size : o),
            (r = e.strstart - e.block_start),
            (r >= n || ((r || t === xt) && t !== Dn && e.strm.avail_in === 0 && r <= o)) &&
              ((i = r > o ? o : r),
              (s = t === xt && e.strm.avail_in === 0 && i === r ? 1 : 0),
              Tl(e, e.block_start, i, s),
              (e.block_start += i),
              ut(e.strm)),
            s ? qn : Ke)
    );
  },
  Fl = (e, t) => {
    let n, i;
    for (;;) {
      if (e.lookahead < Xt) {
        if ((Oi(e), e.lookahead < Xt && t === Dn)) return Ke;
        if (e.lookahead === 0) break;
      }
      if (
        ((n = 0),
        e.lookahead >= _e &&
          ((e.ins_h = On(e, e.ins_h, e.window[e.strstart + _e - 1])),
          (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
          (e.head[e.ins_h] = e.strstart)),
        n !== 0 && e.strstart - n <= e.w_size - Xt && (e.match_length = m0(e, n)),
        e.match_length >= _e)
      )
        if (
          ((i = Mn(e, e.strstart - e.match_start, e.match_length - _e)),
          (e.lookahead -= e.match_length),
          e.match_length <= e.max_lazy_match && e.lookahead >= _e)
        ) {
          e.match_length--;
          do
            (e.strstart++,
              (e.ins_h = On(e, e.ins_h, e.window[e.strstart + _e - 1])),
              (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
              (e.head[e.ins_h] = e.strstart));
          while (--e.match_length !== 0);
          e.strstart++;
        } else
          ((e.strstart += e.match_length),
            (e.match_length = 0),
            (e.ins_h = e.window[e.strstart]),
            (e.ins_h = On(e, e.ins_h, e.window[e.strstart + 1])));
      else ((i = Mn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++);
      if (i && (dt(e, !1), e.strm.avail_out === 0)) return Ke;
    }
    return (
      (e.insert = e.strstart < _e - 1 ? e.strstart : _e - 1),
      t === xt
        ? (dt(e, !0), e.strm.avail_out === 0 ? qn : Pi)
        : e.sym_next && (dt(e, !1), e.strm.avail_out === 0)
          ? Ke
          : Li
    );
  },
  Ii = (e, t) => {
    let n, i, r;
    for (;;) {
      if (e.lookahead < Xt) {
        if ((Oi(e), e.lookahead < Xt && t === Dn)) return Ke;
        if (e.lookahead === 0) break;
      }
      if (
        ((n = 0),
        e.lookahead >= _e &&
          ((e.ins_h = On(e, e.ins_h, e.window[e.strstart + _e - 1])),
          (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
          (e.head[e.ins_h] = e.strstart)),
        (e.prev_length = e.match_length),
        (e.prev_match = e.match_start),
        (e.match_length = _e - 1),
        n !== 0 &&
          e.prev_length < e.max_lazy_match &&
          e.strstart - n <= e.w_size - Xt &&
          ((e.match_length = m0(e, n)),
          e.match_length <= 5 &&
            (e.strategy === ew || (e.match_length === _e && e.strstart - e.match_start > 4096)) &&
            (e.match_length = _e - 1)),
        e.prev_length >= _e && e.match_length <= e.prev_length)
      ) {
        ((r = e.strstart + e.lookahead - _e),
          (i = Mn(e, e.strstart - 1 - e.prev_match, e.prev_length - _e)),
          (e.lookahead -= e.prev_length - 1),
          (e.prev_length -= 2));
        do
          ++e.strstart <= r &&
            ((e.ins_h = On(e, e.ins_h, e.window[e.strstart + _e - 1])),
            (n = e.prev[e.strstart & e.w_mask] = e.head[e.ins_h]),
            (e.head[e.ins_h] = e.strstart));
        while (--e.prev_length !== 0);
        if (
          ((e.match_available = 0),
          (e.match_length = _e - 1),
          e.strstart++,
          i && (dt(e, !1), e.strm.avail_out === 0))
        )
          return Ke;
      } else if (e.match_available) {
        if (
          ((i = Mn(e, 0, e.window[e.strstart - 1])),
          i && dt(e, !1),
          e.strstart++,
          e.lookahead--,
          e.strm.avail_out === 0)
        )
          return Ke;
      } else ((e.match_available = 1), e.strstart++, e.lookahead--);
    }
    return (
      e.match_available && ((i = Mn(e, 0, e.window[e.strstart - 1])), (e.match_available = 0)),
      (e.insert = e.strstart < _e - 1 ? e.strstart : _e - 1),
      t === xt
        ? (dt(e, !0), e.strm.avail_out === 0 ? qn : Pi)
        : e.sym_next && (dt(e, !1), e.strm.avail_out === 0)
          ? Ke
          : Li
    );
  },
  bw = (e, t) => {
    let n,
      i,
      r,
      o,
      s = e.window;
    for (;;) {
      if (e.lookahead <= En) {
        if ((Oi(e), e.lookahead <= En && t === Dn)) return Ke;
        if (e.lookahead === 0) break;
      }
      if (
        ((e.match_length = 0),
        e.lookahead >= _e &&
          e.strstart > 0 &&
          ((r = e.strstart - 1), (i = s[r]), i === s[++r] && i === s[++r] && i === s[++r]))
      ) {
        o = e.strstart + En;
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
        ((e.match_length = En - (o - r)),
          e.match_length > e.lookahead && (e.match_length = e.lookahead));
      }
      if (
        (e.match_length >= _e
          ? ((n = Mn(e, 1, e.match_length - _e)),
            (e.lookahead -= e.match_length),
            (e.strstart += e.match_length),
            (e.match_length = 0))
          : ((n = Mn(e, 0, e.window[e.strstart])), e.lookahead--, e.strstart++),
        n && (dt(e, !1), e.strm.avail_out === 0))
      )
        return Ke;
    }
    return (
      (e.insert = 0),
      t === xt
        ? (dt(e, !0), e.strm.avail_out === 0 ? qn : Pi)
        : e.sym_next && (dt(e, !1), e.strm.avail_out === 0)
          ? Ke
          : Li
    );
  },
  yw = (e, t) => {
    let n;
    for (;;) {
      if (e.lookahead === 0 && (Oi(e), e.lookahead === 0)) {
        if (t === Dn) return Ke;
        break;
      }
      if (
        ((e.match_length = 0),
        (n = Mn(e, 0, e.window[e.strstart])),
        e.lookahead--,
        e.strstart++,
        n && (dt(e, !1), e.strm.avail_out === 0))
      )
        return Ke;
    }
    return (
      (e.insert = 0),
      t === xt
        ? (dt(e, !0), e.strm.avail_out === 0 ? qn : Pi)
        : e.sym_next && (dt(e, !1), e.strm.avail_out === 0)
          ? Ke
          : Li
    );
  };
function $t(e, t, n, i, r) {
  ((this.good_length = e),
    (this.max_lazy = t),
    (this.nice_length = n),
    (this.max_chain = i),
    (this.func = r));
}
var vr = [
    new $t(0, 0, 0, 0, b0),
    new $t(4, 4, 8, 4, Fl),
    new $t(4, 5, 16, 8, Fl),
    new $t(4, 6, 32, 32, Fl),
    new $t(4, 4, 16, 16, Ii),
    new $t(8, 16, 32, 32, Ii),
    new $t(8, 16, 128, 128, Ii),
    new $t(8, 32, 128, 256, Ii),
    new $t(32, 128, 258, 1024, Ii),
    new $t(32, 258, 258, 4096, Ii),
  ],
  ww = e => {
    ((e.window_size = 2 * e.w_size),
      In(e.head),
      (e.max_lazy_match = vr[e.level].max_lazy),
      (e.good_match = vr[e.level].good_length),
      (e.nice_match = vr[e.level].nice_length),
      (e.max_chain_length = vr[e.level].max_chain),
      (e.strstart = 0),
      (e.block_start = 0),
      (e.lookahead = 0),
      (e.insert = 0),
      (e.match_length = e.prev_length = _e - 1),
      (e.match_available = 0),
      (e.ins_h = 0));
  };
function vw() {
  ((this.strm = null),
    (this.status = 0),
    (this.pending_buf = null),
    (this.pending_buf_size = 0),
    (this.pending_out = 0),
    (this.pending = 0),
    (this.wrap = 0),
    (this.gzhead = null),
    (this.gzindex = 0),
    (this.method = us),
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
    (this.dyn_ltree = new Uint16Array(dw * 2)),
    (this.dyn_dtree = new Uint16Array((2 * fw + 1) * 2)),
    (this.bl_tree = new Uint16Array((2 * uw + 1) * 2)),
    In(this.dyn_ltree),
    In(this.dyn_dtree),
    In(this.bl_tree),
    (this.l_desc = null),
    (this.d_desc = null),
    (this.bl_desc = null),
    (this.bl_count = new Uint16Array(hw + 1)),
    (this.heap = new Uint16Array(2 * zl + 1)),
    In(this.heap),
    (this.heap_len = 0),
    (this.heap_max = 0),
    (this.depth = new Uint16Array(2 * zl + 1)),
    In(this.depth),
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
var Pr = e => {
    if (!e) return 1;
    let t = e.state;
    return !t ||
      t.strm !== e ||
      (t.status !== Di &&
        t.status !== Wl &&
        t.status !== Bl &&
        t.status !== jl &&
        t.status !== Nl &&
        t.status !== Vl &&
        t.status !== Wn &&
        t.status !== wr)
      ? 1
      : 0;
  },
  y0 = e => {
    if (Pr(e)) return Kn(e, Zt);
    ((e.total_in = e.total_out = 0), (e.data_type = rw));
    let t = e.state;
    return (
      (t.pending = 0),
      (t.pending_out = 0),
      t.wrap < 0 && (t.wrap = -t.wrap),
      (t.status = t.wrap === 2 ? Wl : t.wrap ? Di : Wn),
      (e.adler = t.wrap === 2 ? 0 : 1),
      (t.last_flush = -2),
      Xy(t),
      Ge
    );
  },
  w0 = e => {
    let t = y0(e);
    return (t === Ge && ww(e.state), t);
  },
  xw = (e, t) => (Pr(e) || e.state.wrap !== 2 ? Zt : ((e.state.gzhead = t), Ge)),
  v0 = (e, t, n, i, r, o) => {
    if (!e) return Zt;
    let s = 1;
    if (
      (t === Qy && (t = 6),
      i < 0 ? ((s = 0), (i = -i)) : i > 15 && ((s = 2), (i -= 16)),
      r < 1 ||
        r > ow ||
        n !== us ||
        i < 8 ||
        i > 15 ||
        t < 0 ||
        t > 9 ||
        o < 0 ||
        o > nw ||
        (i === 8 && s !== 1))
    )
      return Kn(e, Zt);
    i === 8 && (i = 9);
    let a = new vw();
    return (
      (e.state = a),
      (a.strm = e),
      (a.status = Di),
      (a.wrap = s),
      (a.gzhead = null),
      (a.w_bits = i),
      (a.w_size = 1 << a.w_bits),
      (a.w_mask = a.w_size - 1),
      (a.hash_bits = r + 7),
      (a.hash_size = 1 << a.hash_bits),
      (a.hash_mask = a.hash_size - 1),
      (a.hash_shift = ~~((a.hash_bits + _e - 1) / _e)),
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
      w0(e)
    );
  },
  Sw = (e, t) => v0(e, t, us, sw, aw, iw),
  kw = (e, t) => {
    if (Pr(e) || t > Sh || t < 0) return e ? Kn(e, Zt) : Zt;
    let n = e.state;
    if (!e.output || (e.avail_in !== 0 && !e.input) || (n.status === wr && t !== xt))
      return Kn(e, e.avail_out === 0 ? Al : Zt);
    let i = n.last_flush;
    if (((n.last_flush = t), n.pending !== 0)) {
      if ((ut(e), e.avail_out === 0)) return ((n.last_flush = -1), Ge);
    } else if (e.avail_in === 0 && Ah(t) <= Ah(i) && t !== xt) return Kn(e, Al);
    if (n.status === wr && e.avail_in !== 0) return Kn(e, Al);
    if ((n.status === Di && n.wrap === 0 && (n.status = Wn), n.status === Di)) {
      let r = (us + ((n.w_bits - 8) << 4)) << 8,
        o = -1;
      if (
        (n.strategy >= ns || n.level < 2
          ? (o = 0)
          : n.level < 6
            ? (o = 1)
            : n.level === 6
              ? (o = 2)
              : (o = 3),
        (r |= o << 6),
        n.strstart !== 0 && (r |= pw),
        (r += 31 - (r % 31)),
        yr(n, r),
        n.strstart !== 0 && (yr(n, e.adler >>> 16), yr(n, e.adler & 65535)),
        (e.adler = 1),
        (n.status = Wn),
        ut(e),
        n.pending !== 0)
      )
        return ((n.last_flush = -1), Ge);
    }
    if (n.status === Wl) {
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
          ve(n, n.level === 9 ? 2 : n.strategy >= ns || n.level < 2 ? 4 : 0),
          ve(n, n.gzhead.os & 255),
          n.gzhead.extra &&
            n.gzhead.extra.length &&
            (ve(n, n.gzhead.extra.length & 255), ve(n, (n.gzhead.extra.length >> 8) & 255)),
          n.gzhead.hcrc && (e.adler = Te(e.adler, n.pending_buf, n.pending, 0)),
          (n.gzindex = 0),
          (n.status = Bl));
      else if (
        (ve(n, 0),
        ve(n, 0),
        ve(n, 0),
        ve(n, 0),
        ve(n, 0),
        ve(n, n.level === 9 ? 2 : n.strategy >= ns || n.level < 2 ? 4 : 0),
        ve(n, _w),
        (n.status = Wn),
        ut(e),
        n.pending !== 0)
      )
        return ((n.last_flush = -1), Ge);
    }
    if (n.status === Bl) {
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
              (e.adler = Te(e.adler, n.pending_buf, n.pending - r, r)),
            (n.gzindex += a),
            ut(e),
            n.pending !== 0)
          )
            return ((n.last_flush = -1), Ge);
          ((r = 0), (o -= a));
        }
        let s = new Uint8Array(n.gzhead.extra);
        (n.pending_buf.set(s.subarray(n.gzindex, n.gzindex + o), n.pending),
          (n.pending += o),
          n.gzhead.hcrc &&
            n.pending > r &&
            (e.adler = Te(e.adler, n.pending_buf, n.pending - r, r)),
          (n.gzindex = 0));
      }
      n.status = jl;
    }
    if (n.status === jl) {
      if (n.gzhead.name) {
        let r = n.pending,
          o;
        do {
          if (n.pending === n.pending_buf_size) {
            if (
              (n.gzhead.hcrc &&
                n.pending > r &&
                (e.adler = Te(e.adler, n.pending_buf, n.pending - r, r)),
              ut(e),
              n.pending !== 0)
            )
              return ((n.last_flush = -1), Ge);
            r = 0;
          }
          (n.gzindex < n.gzhead.name.length
            ? (o = n.gzhead.name.charCodeAt(n.gzindex++) & 255)
            : (o = 0),
            ve(n, o));
        } while (o !== 0);
        (n.gzhead.hcrc && n.pending > r && (e.adler = Te(e.adler, n.pending_buf, n.pending - r, r)),
          (n.gzindex = 0));
      }
      n.status = Nl;
    }
    if (n.status === Nl) {
      if (n.gzhead.comment) {
        let r = n.pending,
          o;
        do {
          if (n.pending === n.pending_buf_size) {
            if (
              (n.gzhead.hcrc &&
                n.pending > r &&
                (e.adler = Te(e.adler, n.pending_buf, n.pending - r, r)),
              ut(e),
              n.pending !== 0)
            )
              return ((n.last_flush = -1), Ge);
            r = 0;
          }
          (n.gzindex < n.gzhead.comment.length
            ? (o = n.gzhead.comment.charCodeAt(n.gzindex++) & 255)
            : (o = 0),
            ve(n, o));
        } while (o !== 0);
        n.gzhead.hcrc && n.pending > r && (e.adler = Te(e.adler, n.pending_buf, n.pending - r, r));
      }
      n.status = Vl;
    }
    if (n.status === Vl) {
      if (n.gzhead.hcrc) {
        if (n.pending + 2 > n.pending_buf_size && (ut(e), n.pending !== 0))
          return ((n.last_flush = -1), Ge);
        (ve(n, e.adler & 255), ve(n, (e.adler >> 8) & 255), (e.adler = 0));
      }
      if (((n.status = Wn), ut(e), n.pending !== 0)) return ((n.last_flush = -1), Ge);
    }
    if (e.avail_in !== 0 || n.lookahead !== 0 || (t !== Dn && n.status !== wr)) {
      let r =
        n.level === 0
          ? b0(n, t)
          : n.strategy === ns
            ? yw(n, t)
            : n.strategy === tw
              ? bw(n, t)
              : vr[n.level].func(n, t);
      if (((r === qn || r === Pi) && (n.status = wr), r === Ke || r === qn))
        return (e.avail_out === 0 && (n.last_flush = -1), Ge);
      if (
        r === Li &&
        (t === Yy
          ? Ky(n)
          : t !== Sh &&
            (Tl(n, 0, 0, !1),
            t === qy &&
              (In(n.head),
              n.lookahead === 0 && ((n.strstart = 0), (n.block_start = 0), (n.insert = 0)))),
        ut(e),
        e.avail_out === 0)
      )
        return ((n.last_flush = -1), Ge);
    }
    return t !== xt
      ? Ge
      : n.wrap <= 0
        ? kh
        : (n.wrap === 2
            ? (ve(n, e.adler & 255),
              ve(n, (e.adler >> 8) & 255),
              ve(n, (e.adler >> 16) & 255),
              ve(n, (e.adler >> 24) & 255),
              ve(n, e.total_in & 255),
              ve(n, (e.total_in >> 8) & 255),
              ve(n, (e.total_in >> 16) & 255),
              ve(n, (e.total_in >> 24) & 255))
            : (yr(n, e.adler >>> 16), yr(n, e.adler & 65535)),
          ut(e),
          n.wrap > 0 && (n.wrap = -n.wrap),
          n.pending !== 0 ? Ge : kh);
  },
  Aw = e => {
    if (Pr(e)) return Zt;
    let t = e.state.status;
    return ((e.state = null), t === Wn ? Kn(e, Jy) : Ge);
  },
  Fw = (e, t) => {
    let n = t.length;
    if (Pr(e)) return Zt;
    let i = e.state,
      r = i.wrap;
    if (r === 2 || (r === 1 && i.status !== Di) || i.lookahead) return Zt;
    if ((r === 1 && (e.adler = Mr(e.adler, t, n, 0)), (i.wrap = 0), n >= i.w_size)) {
      r === 0 && (In(i.head), (i.strstart = 0), (i.block_start = 0), (i.insert = 0));
      let c = new Uint8Array(i.w_size);
      (c.set(t.subarray(n - i.w_size, n), 0), (t = c), (n = i.w_size));
    }
    let o = e.avail_in,
      s = e.next_in,
      a = e.input;
    for (e.avail_in = n, e.next_in = 0, e.input = t, Oi(i); i.lookahead >= _e;) {
      let c = i.strstart,
        l = i.lookahead - (_e - 1);
      do
        ((i.ins_h = On(i, i.ins_h, i.window[c + _e - 1])),
          (i.prev[c & i.w_mask] = i.head[i.ins_h]),
          (i.head[i.ins_h] = c),
          c++);
      while (--l);
      ((i.strstart = c), (i.lookahead = _e - 1), Oi(i));
    }
    return (
      (i.strstart += i.lookahead),
      (i.block_start = i.strstart),
      (i.insert = i.lookahead),
      (i.lookahead = 0),
      (i.match_length = i.prev_length = _e - 1),
      (i.match_available = 0),
      (e.next_in = s),
      (e.input = a),
      (e.avail_in = o),
      (i.wrap = r),
      Ge
    );
  },
  Iw = Sw,
  Ew = v0,
  Mw = w0,
  Dw = y0,
  Ow = xw,
  Cw = kw,
  Lw = Aw,
  Pw = Fw,
  Uw = 'pako deflate (from Nodeca project)',
  Sr = {
    deflateInit: Iw,
    deflateInit2: Ew,
    deflateReset: Mw,
    deflateResetKeep: Dw,
    deflateSetHeader: Ow,
    deflate: Cw,
    deflateEnd: Lw,
    deflateSetDictionary: Pw,
    deflateInfo: Uw,
  },
  Rw = (e, t) => Object.prototype.hasOwnProperty.call(e, t),
  Tw = function (e) {
    let t = Array.prototype.slice.call(arguments, 1);
    for (; t.length;) {
      let n = t.shift();
      if (n) {
        if (typeof n != 'object') throw new TypeError(n + 'must be non-object');
        for (let i in n) Rw(n, i) && (e[i] = n[i]);
      }
    }
    return e;
  },
  zw = e => {
    let t = 0;
    for (let i = 0, r = e.length; i < r; i++) t += e[i].length;
    let n = new Uint8Array(t);
    for (let i = 0, r = 0, o = e.length; i < o; i++) {
      let s = e[i];
      (n.set(s, r), (r += s.length));
    }
    return n;
  },
  ds = { assign: Tw, flattenChunks: zw },
  x0 = !0;
try {
  String.fromCharCode.apply(null, new Uint8Array(1));
} catch {
  x0 = !1;
}
var Dr = new Uint8Array(256);
for (let e = 0; e < 256; e++)
  Dr[e] = e >= 252 ? 6 : e >= 248 ? 5 : e >= 240 ? 4 : e >= 224 ? 3 : e >= 192 ? 2 : 1;
Dr[254] = Dr[254] = 1;
var Bw = e => {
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
  },
  jw = (e, t) => {
    if (t < 65534 && e.subarray && x0)
      return String.fromCharCode.apply(null, e.length === t ? e : e.subarray(0, t));
    let n = '';
    for (let i = 0; i < t; i++) n += String.fromCharCode(e[i]);
    return n;
  },
  Nw = (e, t) => {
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
      let a = Dr[s];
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
    return jw(o, r);
  },
  Vw = (e, t) => {
    ((t = t || e.length), t > e.length && (t = e.length));
    let n = t - 1;
    for (; n >= 0 && (e[n] & 192) === 128;) n--;
    return n < 0 || n === 0 ? t : n + Dr[e[n]] > t ? n : t;
  },
  Or = { string2buf: Bw, buf2string: Nw, utf8border: Vw };
function Gw() {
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
var S0 = Gw,
  k0 = Object.prototype.toString,
  {
    Z_NO_FLUSH: $w,
    Z_SYNC_FLUSH: Hw,
    Z_FULL_FLUSH: Zw,
    Z_FINISH: Xw,
    Z_OK: cs,
    Z_STREAM_END: Ww,
    Z_DEFAULT_COMPRESSION: Kw,
    Z_DEFAULT_STRATEGY: Yw,
    Z_DEFLATED: qw,
  } = Qn;
function Ur(e) {
  this.options = ds.assign(
    { level: Kw, method: qw, chunkSize: 16384, windowBits: 15, memLevel: 8, strategy: Yw },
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
    (this.strm = new S0()),
    (this.strm.avail_out = 0));
  let n = Sr.deflateInit2(this.strm, t.level, t.method, t.windowBits, t.memLevel, t.strategy);
  if (n !== cs) throw new Error(Yn[n]);
  if ((t.header && Sr.deflateSetHeader(this.strm, t.header), t.dictionary)) {
    let i;
    if (
      (typeof t.dictionary == 'string'
        ? (i = Or.string2buf(t.dictionary))
        : k0.call(t.dictionary) === '[object ArrayBuffer]'
          ? (i = new Uint8Array(t.dictionary))
          : (i = t.dictionary),
      (n = Sr.deflateSetDictionary(this.strm, i)),
      n !== cs)
    )
      throw new Error(Yn[n]);
    this._dict_set = !0;
  }
}
Ur.prototype.push = function (e, t) {
  let n = this.strm,
    i = this.options.chunkSize,
    r,
    o;
  if (this.ended) return !1;
  for (
    t === ~~t ? (o = t) : (o = t === !0 ? Xw : $w),
      typeof e == 'string'
        ? (n.input = Or.string2buf(e))
        : k0.call(e) === '[object ArrayBuffer]'
          ? (n.input = new Uint8Array(e))
          : (n.input = e),
      n.next_in = 0,
      n.avail_in = n.input.length;
    ;
  ) {
    if (
      (n.avail_out === 0 && ((n.output = new Uint8Array(i)), (n.next_out = 0), (n.avail_out = i)),
      (o === Hw || o === Zw) && n.avail_out <= 6)
    ) {
      (this.onData(n.output.subarray(0, n.next_out)), (n.avail_out = 0));
      continue;
    }
    if (((r = Sr.deflate(n, o)), r === Ww))
      return (
        n.next_out > 0 && this.onData(n.output.subarray(0, n.next_out)),
        (r = Sr.deflateEnd(this.strm)),
        this.onEnd(r),
        (this.ended = !0),
        r === cs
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
Ur.prototype.onData = function (e) {
  this.chunks.push(e);
};
Ur.prototype.onEnd = function (e) {
  (e === cs && (this.result = ds.flattenChunks(this.chunks)),
    (this.chunks = []),
    (this.err = e),
    (this.msg = this.strm.msg));
};
function Kl(e, t) {
  let n = new Ur(t);
  if ((n.push(e, !0), n.err)) throw n.msg || Yn[n.err];
  return n.result;
}
function Jw(e, t) {
  return ((t = t || {}), (t.raw = !0), Kl(e, t));
}
function Qw(e, t) {
  return ((t = t || {}), (t.gzip = !0), Kl(e, t));
}
var e2 = Ur,
  t2 = Kl,
  n2 = Jw,
  i2 = Qw,
  r2 = Qn,
  o2 = { Deflate: e2, deflate: t2, deflateRaw: n2, gzip: i2, constants: r2 },
  is = 16209,
  s2 = 16191,
  a2 = function (t, n) {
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
      v,
      m,
      g,
      w,
      y,
      b,
      I,
      O,
      S,
      F,
      M,
      E,
      C = t.state;
    ((i = t.next_in),
      (M = t.input),
      (r = i + (t.avail_in - 5)),
      (o = t.next_out),
      (E = t.output),
      (s = o - (n - t.avail_out)),
      (a = o + (t.avail_out - 257)),
      (c = C.dmax),
      (l = C.wsize),
      (f = C.whave),
      (d = C.wnext),
      (u = C.window),
      (h = C.hold),
      (p = C.bits),
      (v = C.lencode),
      (m = C.distcode),
      (g = (1 << C.lenbits) - 1),
      (w = (1 << C.distbits) - 1));
    e: do {
      (p < 15 && ((h += M[i++] << p), (p += 8), (h += M[i++] << p), (p += 8)), (y = v[h & g]));
      t: for (;;) {
        if (((b = y >>> 24), (h >>>= b), (p -= b), (b = (y >>> 16) & 255), b === 0))
          E[o++] = y & 65535;
        else if (b & 16) {
          ((I = y & 65535),
            (b &= 15),
            b &&
              (p < b && ((h += M[i++] << p), (p += 8)),
              (I += h & ((1 << b) - 1)),
              (h >>>= b),
              (p -= b)),
            p < 15 && ((h += M[i++] << p), (p += 8), (h += M[i++] << p), (p += 8)),
            (y = m[h & w]));
          n: for (;;) {
            if (((b = y >>> 24), (h >>>= b), (p -= b), (b = (y >>> 16) & 255), b & 16)) {
              if (
                ((O = y & 65535),
                (b &= 15),
                p < b && ((h += M[i++] << p), (p += 8), p < b && ((h += M[i++] << p), (p += 8))),
                (O += h & ((1 << b) - 1)),
                O > c)
              ) {
                ((t.msg = 'invalid distance too far back'), (C.mode = is));
                break e;
              }
              if (((h >>>= b), (p -= b), (b = o - s), O > b)) {
                if (((b = O - b), b > f && C.sane)) {
                  ((t.msg = 'invalid distance too far back'), (C.mode = is));
                  break e;
                }
                if (((S = 0), (F = u), d === 0)) {
                  if (((S += l - b), b < I)) {
                    I -= b;
                    do E[o++] = u[S++];
                    while (--b);
                    ((S = o - O), (F = E));
                  }
                } else if (d < b) {
                  if (((S += l + d - b), (b -= d), b < I)) {
                    I -= b;
                    do E[o++] = u[S++];
                    while (--b);
                    if (((S = 0), d < I)) {
                      ((b = d), (I -= b));
                      do E[o++] = u[S++];
                      while (--b);
                      ((S = o - O), (F = E));
                    }
                  }
                } else if (((S += d - b), b < I)) {
                  I -= b;
                  do E[o++] = u[S++];
                  while (--b);
                  ((S = o - O), (F = E));
                }
                for (; I > 2;) ((E[o++] = F[S++]), (E[o++] = F[S++]), (E[o++] = F[S++]), (I -= 3));
                I && ((E[o++] = F[S++]), I > 1 && (E[o++] = F[S++]));
              } else {
                S = o - O;
                do ((E[o++] = E[S++]), (E[o++] = E[S++]), (E[o++] = E[S++]), (I -= 3));
                while (I > 2);
                I && ((E[o++] = E[S++]), I > 1 && (E[o++] = E[S++]));
              }
            } else if ((b & 64) === 0) {
              y = m[(y & 65535) + (h & ((1 << b) - 1))];
              continue n;
            } else {
              ((t.msg = 'invalid distance code'), (C.mode = is));
              break e;
            }
            break;
          }
        } else if ((b & 64) === 0) {
          y = v[(y & 65535) + (h & ((1 << b) - 1))];
          continue t;
        } else if (b & 32) {
          C.mode = s2;
          break e;
        } else {
          ((t.msg = 'invalid literal/length code'), (C.mode = is));
          break e;
        }
        break;
      }
    } while (i < r && o < a);
    ((I = p >> 3),
      (i -= I),
      (p -= I << 3),
      (h &= (1 << p) - 1),
      (t.next_in = i),
      (t.next_out = o),
      (t.avail_in = i < r ? 5 + (r - i) : 5 - (i - r)),
      (t.avail_out = o < a ? 257 + (a - o) : 257 - (o - a)),
      (C.hold = h),
      (C.bits = p));
  },
  Ei = 15,
  Fh = 852,
  Ih = 592,
  Eh = 0,
  Il = 1,
  Mh = 2,
  l2 = new Uint16Array([
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
    163, 195, 227, 258, 0, 0,
  ]),
  c2 = new Uint8Array([
    16, 16, 16, 16, 16, 16, 16, 16, 17, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20, 20,
    21, 21, 21, 21, 16, 72, 78,
  ]),
  f2 = new Uint16Array([
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049,
    3073, 4097, 6145, 8193, 12289, 16385, 24577, 0, 0,
  ]),
  u2 = new Uint8Array([
    16, 16, 16, 16, 17, 17, 18, 18, 19, 19, 20, 20, 21, 21, 22, 22, 23, 23, 24, 24, 25, 25, 26, 26,
    27, 27, 28, 28, 29, 29, 64, 64,
  ]),
  d2 = (e, t, n, i, r, o, s, a) => {
    let c = a.bits,
      l = 0,
      f = 0,
      d = 0,
      u = 0,
      h = 0,
      p = 0,
      v = 0,
      m = 0,
      g = 0,
      w = 0,
      y,
      b,
      I,
      O,
      S,
      F = null,
      M,
      E = new Uint16Array(Ei + 1),
      C = new Uint16Array(Ei + 1),
      N = null,
      j,
      Z,
      T;
    for (l = 0; l <= Ei; l++) E[l] = 0;
    for (f = 0; f < i; f++) E[t[n + f]]++;
    for (h = c, u = Ei; u >= 1 && E[u] === 0; u--);
    if ((h > u && (h = u), u === 0))
      return (
        (r[o++] = (1 << 24) | (64 << 16) | 0),
        (r[o++] = (1 << 24) | (64 << 16) | 0),
        (a.bits = 1),
        0
      );
    for (d = 1; d < u && E[d] === 0; d++);
    for (h < d && (h = d), m = 1, l = 1; l <= Ei; l++)
      if (((m <<= 1), (m -= E[l]), m < 0)) return -1;
    if (m > 0 && (e === Eh || u !== 1)) return -1;
    for (C[1] = 0, l = 1; l < Ei; l++) C[l + 1] = C[l] + E[l];
    for (f = 0; f < i; f++) t[n + f] !== 0 && (s[C[t[n + f]]++] = f);
    if (
      (e === Eh
        ? ((F = N = s), (M = 20))
        : e === Il
          ? ((F = l2), (N = c2), (M = 257))
          : ((F = f2), (N = u2), (M = 0)),
      (w = 0),
      (f = 0),
      (l = d),
      (S = o),
      (p = h),
      (v = 0),
      (I = -1),
      (g = 1 << h),
      (O = g - 1),
      (e === Il && g > Fh) || (e === Mh && g > Ih))
    )
      return 1;
    for (;;) {
      ((j = l - v),
        s[f] + 1 < M
          ? ((Z = 0), (T = s[f]))
          : s[f] >= M
            ? ((Z = N[s[f] - M]), (T = F[s[f] - M]))
            : ((Z = 96), (T = 0)),
        (y = 1 << (l - v)),
        (b = 1 << p),
        (d = b));
      do ((b -= y), (r[S + (w >> v) + b] = (j << 24) | (Z << 16) | T | 0));
      while (b !== 0);
      for (y = 1 << (l - 1); w & y;) y >>= 1;
      if ((y !== 0 ? ((w &= y - 1), (w += y)) : (w = 0), f++, --E[l] === 0)) {
        if (l === u) break;
        l = t[n + s[f]];
      }
      if (l > h && (w & O) !== I) {
        for (
          v === 0 && (v = h), S += d, p = l - v, m = 1 << p;
          p + v < u && ((m -= E[p + v]), !(m <= 0));
        )
          (p++, (m <<= 1));
        if (((g += 1 << p), (e === Il && g > Fh) || (e === Mh && g > Ih))) return 1;
        ((I = w & O), (r[I] = (h << 24) | (p << 16) | (S - o) | 0));
      }
    }
    return (w !== 0 && (r[S + w] = ((l - v) << 24) | (64 << 16) | 0), (a.bits = h), 0);
  },
  kr = d2,
  h2 = 0,
  A0 = 1,
  F0 = 2,
  {
    Z_FINISH: Dh,
    Z_BLOCK: p2,
    Z_TREES: rs,
    Z_OK: Jn,
    Z_STREAM_END: _2,
    Z_NEED_DICT: g2,
    Z_STREAM_ERROR: St,
    Z_DATA_ERROR: I0,
    Z_MEM_ERROR: E0,
    Z_BUF_ERROR: m2,
    Z_DEFLATED: Oh,
  } = Qn,
  hs = 16180,
  Ch = 16181,
  Lh = 16182,
  Ph = 16183,
  Uh = 16184,
  Rh = 16185,
  Th = 16186,
  zh = 16187,
  Bh = 16188,
  jh = 16189,
  fs = 16190,
  ln = 16191,
  El = 16192,
  Nh = 16193,
  Ml = 16194,
  Vh = 16195,
  Gh = 16196,
  $h = 16197,
  Hh = 16198,
  os = 16199,
  ss = 16200,
  Zh = 16201,
  Xh = 16202,
  Wh = 16203,
  Kh = 16204,
  Yh = 16205,
  Dl = 16206,
  qh = 16207,
  Jh = 16208,
  Me = 16209,
  M0 = 16210,
  D0 = 16211,
  b2 = 852,
  y2 = 592,
  w2 = 15,
  v2 = w2,
  Qh = e => ((e >>> 24) & 255) + ((e >>> 8) & 65280) + ((e & 65280) << 8) + ((e & 255) << 24);
function x2() {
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
var ei = e => {
    if (!e) return 1;
    let t = e.state;
    return !t || t.strm !== e || t.mode < hs || t.mode > D0 ? 1 : 0;
  },
  O0 = e => {
    if (ei(e)) return St;
    let t = e.state;
    return (
      (e.total_in = e.total_out = t.total = 0),
      (e.msg = ''),
      t.wrap && (e.adler = t.wrap & 1),
      (t.mode = hs),
      (t.last = 0),
      (t.havedict = 0),
      (t.flags = -1),
      (t.dmax = 32768),
      (t.head = null),
      (t.hold = 0),
      (t.bits = 0),
      (t.lencode = t.lendyn = new Int32Array(b2)),
      (t.distcode = t.distdyn = new Int32Array(y2)),
      (t.sane = 1),
      (t.back = -1),
      Jn
    );
  },
  C0 = e => {
    if (ei(e)) return St;
    let t = e.state;
    return ((t.wsize = 0), (t.whave = 0), (t.wnext = 0), O0(e));
  },
  L0 = (e, t) => {
    let n;
    if (ei(e)) return St;
    let i = e.state;
    return (
      t < 0 ? ((n = 0), (t = -t)) : ((n = (t >> 4) + 5), t < 48 && (t &= 15)),
      t && (t < 8 || t > 15)
        ? St
        : (i.window !== null && i.wbits !== t && (i.window = null),
          (i.wrap = n),
          (i.wbits = t),
          C0(e))
    );
  },
  P0 = (e, t) => {
    if (!e) return St;
    let n = new x2();
    ((e.state = n), (n.strm = e), (n.window = null), (n.mode = hs));
    let i = L0(e, t);
    return (i !== Jn && (e.state = null), i);
  },
  S2 = e => P0(e, v2),
  e0 = !0,
  Ol,
  Cl,
  k2 = e => {
    if (e0) {
      ((Ol = new Int32Array(512)), (Cl = new Int32Array(32)));
      let t = 0;
      for (; t < 144;) e.lens[t++] = 8;
      for (; t < 256;) e.lens[t++] = 9;
      for (; t < 280;) e.lens[t++] = 7;
      for (; t < 288;) e.lens[t++] = 8;
      for (kr(A0, e.lens, 0, 288, Ol, 0, e.work, { bits: 9 }), t = 0; t < 32;) e.lens[t++] = 5;
      (kr(F0, e.lens, 0, 32, Cl, 0, e.work, { bits: 5 }), (e0 = !1));
    }
    ((e.lencode = Ol), (e.lenbits = 9), (e.distcode = Cl), (e.distbits = 5));
  },
  U0 = (e, t, n, i) => {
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
  A2 = (e, t) => {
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
      v,
      m = 0,
      g,
      w,
      y,
      b,
      I,
      O,
      S,
      F,
      M = new Uint8Array(4),
      E,
      C,
      N = new Uint8Array([16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]);
    if (ei(e) || !e.output || (!e.input && e.avail_in !== 0)) return St;
    ((n = e.state),
      n.mode === ln && (n.mode = El),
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
      (F = Jn));
    e: for (;;)
      switch (n.mode) {
        case hs:
          if (n.wrap === 0) {
            n.mode = El;
            break;
          }
          for (; f < 16;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if (n.wrap & 2 && l === 35615) {
            (n.wbits === 0 && (n.wbits = 15),
              (n.check = 0),
              (M[0] = l & 255),
              (M[1] = (l >>> 8) & 255),
              (n.check = Te(n.check, M, 2, 0)),
              (l = 0),
              (f = 0),
              (n.mode = Ch));
            break;
          }
          if ((n.head && (n.head.done = !1), !(n.wrap & 1) || (((l & 255) << 8) + (l >> 8)) % 31)) {
            ((e.msg = 'incorrect header check'), (n.mode = Me));
            break;
          }
          if ((l & 15) !== Oh) {
            ((e.msg = 'unknown compression method'), (n.mode = Me));
            break;
          }
          if (
            ((l >>>= 4),
            (f -= 4),
            (S = (l & 15) + 8),
            n.wbits === 0 && (n.wbits = S),
            S > 15 || S > n.wbits)
          ) {
            ((e.msg = 'invalid window size'), (n.mode = Me));
            break;
          }
          ((n.dmax = 1 << n.wbits),
            (n.flags = 0),
            (e.adler = n.check = 1),
            (n.mode = l & 512 ? jh : ln),
            (l = 0),
            (f = 0));
          break;
        case Ch:
          for (; f < 16;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if (((n.flags = l), (n.flags & 255) !== Oh)) {
            ((e.msg = 'unknown compression method'), (n.mode = Me));
            break;
          }
          if (n.flags & 57344) {
            ((e.msg = 'unknown header flags set'), (n.mode = Me));
            break;
          }
          (n.head && (n.head.text = (l >> 8) & 1),
            n.flags & 512 &&
              n.wrap & 4 &&
              ((M[0] = l & 255), (M[1] = (l >>> 8) & 255), (n.check = Te(n.check, M, 2, 0))),
            (l = 0),
            (f = 0),
            (n.mode = Lh));
        case Lh:
          for (; f < 32;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          (n.head && (n.head.time = l),
            n.flags & 512 &&
              n.wrap & 4 &&
              ((M[0] = l & 255),
              (M[1] = (l >>> 8) & 255),
              (M[2] = (l >>> 16) & 255),
              (M[3] = (l >>> 24) & 255),
              (n.check = Te(n.check, M, 4, 0))),
            (l = 0),
            (f = 0),
            (n.mode = Ph));
        case Ph:
          for (; f < 16;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          (n.head && ((n.head.xflags = l & 255), (n.head.os = l >> 8)),
            n.flags & 512 &&
              n.wrap & 4 &&
              ((M[0] = l & 255), (M[1] = (l >>> 8) & 255), (n.check = Te(n.check, M, 2, 0))),
            (l = 0),
            (f = 0),
            (n.mode = Uh));
        case Uh:
          if (n.flags & 1024) {
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.length = l),
              n.head && (n.head.extra_len = l),
              n.flags & 512 &&
                n.wrap & 4 &&
                ((M[0] = l & 255), (M[1] = (l >>> 8) & 255), (n.check = Te(n.check, M, 2, 0))),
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
                ((S = n.head.extra_len - n.length),
                n.head.extra || (n.head.extra = new Uint8Array(n.head.extra_len)),
                n.head.extra.set(i.subarray(o, o + h), S)),
              n.flags & 512 && n.wrap & 4 && (n.check = Te(n.check, i, h, o)),
              (a -= h),
              (o += h),
              (n.length -= h)),
            n.length)
          )
            break e;
          ((n.length = 0), (n.mode = Th));
        case Th:
          if (n.flags & 2048) {
            if (a === 0) break e;
            h = 0;
            do
              ((S = i[o + h++]),
                n.head && S && n.length < 65536 && (n.head.name += String.fromCharCode(S)));
            while (S && h < a);
            if (
              (n.flags & 512 && n.wrap & 4 && (n.check = Te(n.check, i, h, o)),
              (a -= h),
              (o += h),
              S)
            )
              break e;
          } else n.head && (n.head.name = null);
          ((n.length = 0), (n.mode = zh));
        case zh:
          if (n.flags & 4096) {
            if (a === 0) break e;
            h = 0;
            do
              ((S = i[o + h++]),
                n.head && S && n.length < 65536 && (n.head.comment += String.fromCharCode(S)));
            while (S && h < a);
            if (
              (n.flags & 512 && n.wrap & 4 && (n.check = Te(n.check, i, h, o)),
              (a -= h),
              (o += h),
              S)
            )
              break e;
          } else n.head && (n.head.comment = null);
          n.mode = Bh;
        case Bh:
          if (n.flags & 512) {
            for (; f < 16;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (n.wrap & 4 && l !== (n.check & 65535)) {
              ((e.msg = 'header crc mismatch'), (n.mode = Me));
              break;
            }
            ((l = 0), (f = 0));
          }
          (n.head && ((n.head.hcrc = (n.flags >> 9) & 1), (n.head.done = !0)),
            (e.adler = n.check = 0),
            (n.mode = ln));
          break;
        case jh:
          for (; f < 32;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          ((e.adler = n.check = Qh(l)), (l = 0), (f = 0), (n.mode = fs));
        case fs:
          if (n.havedict === 0)
            return (
              (e.next_out = s),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = a),
              (n.hold = l),
              (n.bits = f),
              g2
            );
          ((e.adler = n.check = 1), (n.mode = ln));
        case ln:
          if (t === p2 || t === rs) break e;
        case El:
          if (n.last) {
            ((l >>>= f & 7), (f -= f & 7), (n.mode = Dl));
            break;
          }
          for (; f < 3;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          switch (((n.last = l & 1), (l >>>= 1), (f -= 1), l & 3)) {
            case 0:
              n.mode = Nh;
              break;
            case 1:
              if ((k2(n), (n.mode = os), t === rs)) {
                ((l >>>= 2), (f -= 2));
                break e;
              }
              break;
            case 2:
              n.mode = Gh;
              break;
            case 3:
              ((e.msg = 'invalid block type'), (n.mode = Me));
          }
          ((l >>>= 2), (f -= 2));
          break;
        case Nh:
          for (l >>>= f & 7, f -= f & 7; f < 32;) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if ((l & 65535) !== ((l >>> 16) ^ 65535)) {
            ((e.msg = 'invalid stored block lengths'), (n.mode = Me));
            break;
          }
          if (((n.length = l & 65535), (l = 0), (f = 0), (n.mode = Ml), t === rs)) break e;
        case Ml:
          n.mode = Vh;
        case Vh:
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
          n.mode = ln;
          break;
        case Gh:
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
            ((e.msg = 'too many length or distance symbols'), (n.mode = Me));
            break;
          }
          ((n.have = 0), (n.mode = $h));
        case $h:
          for (; n.have < n.ncode;) {
            for (; f < 3;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.lens[N[n.have++]] = l & 7), (l >>>= 3), (f -= 3));
          }
          for (; n.have < 19;) n.lens[N[n.have++]] = 0;
          if (
            ((n.lencode = n.lendyn),
            (n.lenbits = 7),
            (E = { bits: n.lenbits }),
            (F = kr(h2, n.lens, 0, 19, n.lencode, 0, n.work, E)),
            (n.lenbits = E.bits),
            F)
          ) {
            ((e.msg = 'invalid code lengths set'), (n.mode = Me));
            break;
          }
          ((n.have = 0), (n.mode = Hh));
        case Hh:
          for (; n.have < n.nlen + n.ndist;) {
            for (
              ;
              (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(g <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (y < 16) ((l >>>= g), (f -= g), (n.lens[n.have++] = y));
            else {
              if (y === 16) {
                for (C = g + 2; f < C;) {
                  if (a === 0) break e;
                  (a--, (l += i[o++] << f), (f += 8));
                }
                if (((l >>>= g), (f -= g), n.have === 0)) {
                  ((e.msg = 'invalid bit length repeat'), (n.mode = Me));
                  break;
                }
                ((S = n.lens[n.have - 1]), (h = 3 + (l & 3)), (l >>>= 2), (f -= 2));
              } else if (y === 17) {
                for (C = g + 3; f < C;) {
                  if (a === 0) break e;
                  (a--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= g), (f -= g), (S = 0), (h = 3 + (l & 7)), (l >>>= 3), (f -= 3));
              } else {
                for (C = g + 7; f < C;) {
                  if (a === 0) break e;
                  (a--, (l += i[o++] << f), (f += 8));
                }
                ((l >>>= g), (f -= g), (S = 0), (h = 11 + (l & 127)), (l >>>= 7), (f -= 7));
              }
              if (n.have + h > n.nlen + n.ndist) {
                ((e.msg = 'invalid bit length repeat'), (n.mode = Me));
                break;
              }
              for (; h--;) n.lens[n.have++] = S;
            }
          }
          if (n.mode === Me) break;
          if (n.lens[256] === 0) {
            ((e.msg = 'invalid code -- missing end-of-block'), (n.mode = Me));
            break;
          }
          if (
            ((n.lenbits = 9),
            (E = { bits: n.lenbits }),
            (F = kr(A0, n.lens, 0, n.nlen, n.lencode, 0, n.work, E)),
            (n.lenbits = E.bits),
            F)
          ) {
            ((e.msg = 'invalid literal/lengths set'), (n.mode = Me));
            break;
          }
          if (
            ((n.distbits = 6),
            (n.distcode = n.distdyn),
            (E = { bits: n.distbits }),
            (F = kr(F0, n.lens, n.nlen, n.ndist, n.distcode, 0, n.work, E)),
            (n.distbits = E.bits),
            F)
          ) {
            ((e.msg = 'invalid distances set'), (n.mode = Me));
            break;
          }
          if (((n.mode = os), t === rs)) break e;
        case os:
          n.mode = ss;
        case ss:
          if (a >= 6 && c >= 258) {
            ((e.next_out = s),
              (e.avail_out = c),
              (e.next_in = o),
              (e.avail_in = a),
              (n.hold = l),
              (n.bits = f),
              a2(e, u),
              (s = e.next_out),
              (r = e.output),
              (c = e.avail_out),
              (o = e.next_in),
              (i = e.input),
              (a = e.avail_in),
              (l = n.hold),
              (f = n.bits),
              n.mode === ln && (n.back = -1));
            break;
          }
          for (
            n.back = 0;
            (m = n.lencode[l & ((1 << n.lenbits) - 1)]),
              (g = m >>> 24),
              (w = (m >>> 16) & 255),
              (y = m & 65535),
              !(g <= f);
          ) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if (w && (w & 240) === 0) {
            for (
              b = g, I = w, O = y;
              (m = n.lencode[O + ((l & ((1 << (b + I)) - 1)) >> b)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(b + g <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= b), (f -= b), (n.back += b));
          }
          if (((l >>>= g), (f -= g), (n.back += g), (n.length = y), w === 0)) {
            n.mode = Yh;
            break;
          }
          if (w & 32) {
            ((n.back = -1), (n.mode = ln));
            break;
          }
          if (w & 64) {
            ((e.msg = 'invalid literal/length code'), (n.mode = Me));
            break;
          }
          ((n.extra = w & 15), (n.mode = Zh));
        case Zh:
          if (n.extra) {
            for (C = n.extra; f < C;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.length += l & ((1 << n.extra) - 1)),
              (l >>>= n.extra),
              (f -= n.extra),
              (n.back += n.extra));
          }
          ((n.was = n.length), (n.mode = Xh));
        case Xh:
          for (
            ;
            (m = n.distcode[l & ((1 << n.distbits) - 1)]),
              (g = m >>> 24),
              (w = (m >>> 16) & 255),
              (y = m & 65535),
              !(g <= f);
          ) {
            if (a === 0) break e;
            (a--, (l += i[o++] << f), (f += 8));
          }
          if ((w & 240) === 0) {
            for (
              b = g, I = w, O = y;
              (m = n.distcode[O + ((l & ((1 << (b + I)) - 1)) >> b)]),
                (g = m >>> 24),
                (w = (m >>> 16) & 255),
                (y = m & 65535),
                !(b + g <= f);
            ) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((l >>>= b), (f -= b), (n.back += b));
          }
          if (((l >>>= g), (f -= g), (n.back += g), w & 64)) {
            ((e.msg = 'invalid distance code'), (n.mode = Me));
            break;
          }
          ((n.offset = y), (n.extra = w & 15), (n.mode = Wh));
        case Wh:
          if (n.extra) {
            for (C = n.extra; f < C;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            ((n.offset += l & ((1 << n.extra) - 1)),
              (l >>>= n.extra),
              (f -= n.extra),
              (n.back += n.extra));
          }
          if (n.offset > n.dmax) {
            ((e.msg = 'invalid distance too far back'), (n.mode = Me));
            break;
          }
          n.mode = Kh;
        case Kh:
          if (c === 0) break e;
          if (((h = u - c), n.offset > h)) {
            if (((h = n.offset - h), h > n.whave && n.sane)) {
              ((e.msg = 'invalid distance too far back'), (n.mode = Me));
              break;
            }
            (h > n.wnext ? ((h -= n.wnext), (p = n.wsize - h)) : (p = n.wnext - h),
              h > n.length && (h = n.length),
              (v = n.window));
          } else ((v = r), (p = s - n.offset), (h = n.length));
          (h > c && (h = c), (c -= h), (n.length -= h));
          do r[s++] = v[p++];
          while (--h);
          n.length === 0 && (n.mode = ss);
          break;
        case Yh:
          if (c === 0) break e;
          ((r[s++] = n.length), c--, (n.mode = ss));
          break;
        case Dl:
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
                (e.adler = n.check = n.flags ? Te(n.check, r, u, s - u) : Mr(n.check, r, u, s - u)),
              (u = c),
              n.wrap & 4 && (n.flags ? l : Qh(l)) !== n.check)
            ) {
              ((e.msg = 'incorrect data check'), (n.mode = Me));
              break;
            }
            ((l = 0), (f = 0));
          }
          n.mode = qh;
        case qh:
          if (n.wrap && n.flags) {
            for (; f < 32;) {
              if (a === 0) break e;
              (a--, (l += i[o++] << f), (f += 8));
            }
            if (n.wrap & 4 && l !== (n.total & 4294967295)) {
              ((e.msg = 'incorrect length check'), (n.mode = Me));
              break;
            }
            ((l = 0), (f = 0));
          }
          n.mode = Jh;
        case Jh:
          F = _2;
          break e;
        case Me:
          F = I0;
          break e;
        case M0:
          return E0;
        case D0:
        default:
          return St;
      }
    return (
      (e.next_out = s),
      (e.avail_out = c),
      (e.next_in = o),
      (e.avail_in = a),
      (n.hold = l),
      (n.bits = f),
      (n.wsize || (u !== e.avail_out && n.mode < Me && (n.mode < Dl || t !== Dh))) &&
        U0(e, e.output, e.next_out, u - e.avail_out),
      (d -= e.avail_in),
      (u -= e.avail_out),
      (e.total_in += d),
      (e.total_out += u),
      (n.total += u),
      n.wrap & 4 &&
        u &&
        (e.adler = n.check =
          n.flags ? Te(n.check, r, u, e.next_out - u) : Mr(n.check, r, u, e.next_out - u)),
      (e.data_type =
        n.bits +
        (n.last ? 64 : 0) +
        (n.mode === ln ? 128 : 0) +
        (n.mode === os || n.mode === Ml ? 256 : 0)),
      ((d === 0 && u === 0) || t === Dh) && F === Jn && (F = m2),
      F
    );
  },
  F2 = e => {
    if (ei(e)) return St;
    let t = e.state;
    return (t.window && (t.window = null), (e.state = null), Jn);
  },
  I2 = (e, t) => {
    if (ei(e)) return St;
    let n = e.state;
    return (n.wrap & 2) === 0 ? St : ((n.head = t), (t.done = !1), Jn);
  },
  E2 = (e, t) => {
    let n = t.length,
      i,
      r,
      o;
    return ei(e) || ((i = e.state), i.wrap !== 0 && i.mode !== fs)
      ? St
      : i.mode === fs && ((r = 1), (r = Mr(r, t, n, 0)), r !== i.check)
        ? I0
        : ((o = U0(e, t, n, n)), o ? ((i.mode = M0), E0) : ((i.havedict = 1), Jn));
  },
  M2 = C0,
  D2 = L0,
  O2 = O0,
  C2 = S2,
  L2 = P0,
  P2 = A2,
  U2 = F2,
  R2 = I2,
  T2 = E2,
  z2 = 'pako inflate (from Nodeca project)',
  fn = {
    inflateReset: M2,
    inflateReset2: D2,
    inflateResetKeep: O2,
    inflateInit: C2,
    inflateInit2: L2,
    inflate: P2,
    inflateEnd: U2,
    inflateGetHeader: R2,
    inflateSetDictionary: T2,
    inflateInfo: z2,
  };
function B2() {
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
var j2 = B2,
  R0 = Object.prototype.toString,
  {
    Z_NO_FLUSH: N2,
    Z_FINISH: V2,
    Z_OK: Cr,
    Z_STREAM_END: Ll,
    Z_NEED_DICT: Pl,
    Z_STREAM_ERROR: G2,
    Z_DATA_ERROR: t0,
    Z_MEM_ERROR: $2,
  } = Qn;
function Rr(e) {
  this.options = ds.assign({ chunkSize: 1024 * 64, windowBits: 15, to: '' }, e || {});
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
    (this.strm = new S0()),
    (this.strm.avail_out = 0));
  let n = fn.inflateInit2(this.strm, t.windowBits);
  if (n !== Cr) throw new Error(Yn[n]);
  if (
    ((this.header = new j2()),
    fn.inflateGetHeader(this.strm, this.header),
    t.dictionary &&
      (typeof t.dictionary == 'string'
        ? (t.dictionary = Or.string2buf(t.dictionary))
        : R0.call(t.dictionary) === '[object ArrayBuffer]' &&
          (t.dictionary = new Uint8Array(t.dictionary)),
      t.raw && ((n = fn.inflateSetDictionary(this.strm, t.dictionary)), n !== Cr)))
  )
    throw new Error(Yn[n]);
}
Rr.prototype.push = function (e, t) {
  let n = this.strm,
    i = this.options.chunkSize,
    r = this.options.dictionary,
    o,
    s,
    a;
  if (this.ended) return !1;
  for (
    t === ~~t ? (s = t) : (s = t === !0 ? V2 : N2),
      R0.call(e) === '[object ArrayBuffer]' ? (n.input = new Uint8Array(e)) : (n.input = e),
      n.next_in = 0,
      n.avail_in = n.input.length;
    ;
  ) {
    for (
      n.avail_out === 0 && ((n.output = new Uint8Array(i)), (n.next_out = 0), (n.avail_out = i)),
        o = fn.inflate(n, s),
        o === Pl &&
          r &&
          ((o = fn.inflateSetDictionary(n, r)),
          o === Cr ? (o = fn.inflate(n, s)) : o === t0 && (o = Pl));
      n.avail_in > 0 && o === Ll && n.state.wrap > 0 && e[n.next_in] !== 0;
    )
      (fn.inflateReset(n), (o = fn.inflate(n, s)));
    switch (o) {
      case G2:
      case t0:
      case Pl:
      case $2:
        return (this.onEnd(o), (this.ended = !0), !1);
    }
    if (((a = n.avail_out), n.next_out && (n.avail_out === 0 || o === Ll)))
      if (this.options.to === 'string') {
        let c = Or.utf8border(n.output, n.next_out),
          l = n.next_out - c,
          f = Or.buf2string(n.output, c);
        ((n.next_out = l),
          (n.avail_out = i - l),
          l && n.output.set(n.output.subarray(c, c + l), 0),
          this.onData(f));
      } else
        this.onData(n.output.length === n.next_out ? n.output : n.output.subarray(0, n.next_out));
    if (!(o === Cr && a === 0)) {
      if (o === Ll) return ((o = fn.inflateEnd(this.strm)), this.onEnd(o), (this.ended = !0), !0);
      if (n.avail_in === 0) break;
    }
  }
  return !0;
};
Rr.prototype.onData = function (e) {
  this.chunks.push(e);
};
Rr.prototype.onEnd = function (e) {
  (e === Cr &&
    (this.options.to === 'string'
      ? (this.result = this.chunks.join(''))
      : (this.result = ds.flattenChunks(this.chunks))),
    (this.chunks = []),
    (this.err = e),
    (this.msg = this.strm.msg));
};
function Yl(e, t) {
  let n = new Rr(t);
  if ((n.push(e), n.err)) throw n.msg || Yn[n.err];
  return n.result;
}
function H2(e, t) {
  return ((t = t || {}), (t.raw = !0), Yl(e, t));
}
var Z2 = Rr,
  X2 = Yl,
  W2 = H2,
  K2 = Yl,
  Y2 = Qn,
  q2 = { Inflate: Z2, inflate: X2, inflateRaw: W2, ungzip: K2, constants: Y2 },
  { Deflate: J2, deflate: Q2, deflateRaw: ev, gzip: tv } = o2,
  { Inflate: nv, inflate: iv, inflateRaw: rv, ungzip: ov } = q2,
  sv = J2,
  av = Q2,
  lv = ev,
  cv = tv,
  fv = nv,
  uv = iv,
  dv = rv,
  hv = ov,
  pv = Qn,
  T0 = {
    Deflate: sv,
    deflate: av,
    deflateRaw: lv,
    gzip: cv,
    Inflate: fv,
    inflate: uv,
    inflateRaw: dv,
    ungzip: hv,
    constants: pv,
  };
async function z0(e) {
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
async function B0(e, t) {
  let n = [];
  for (let i of e) n.push(await t(i));
  return n;
}
var H0 = [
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
  _v = new Set(H0.map(e => e.id)),
  Jl = new Set(H0.filter(e => e.arithmetic).map(e => e.id)),
  gv = new Set([
    'normal',
    'multiply',
    'screen',
    'overlay',
    'darken',
    'lighten',
    'difference',
    'exclusion',
  ]);
function mv(e, t) {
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
function bv(e, t, n) {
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
    case 'normal':
    default:
      return t;
  }
}
function yv(e, t, n, i = 1) {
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
    case 'normal':
    default:
      return t;
  }
}
function Wt(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : Number.isFinite(e) && Number.isFinite(t) ? e + (t - e) * n : NaN;
}
function ti(e, t, n, i, r) {
  return i <= 0 || n >= 1
    ? t
    : !Number.isFinite(e) || !Number.isFinite(t)
      ? NaN
      : (t * n + e * i * (1 - n)) / r;
}
function Z0(e, t, n, i, r, o, s) {
  if (r <= 0) return t;
  if (n === 'normal') return ti(e, t, i, r, o);
  if (!Number.isFinite(e) || !Number.isFinite(t)) return NaN;
  let a = yv(e, t, n, s);
  return ((1 - i) * r * e + (1 - r) * i * t + r * i * a) / o;
}
function Tr(e, t, n, i, r) {
  let o = t[n] > 0,
    s = r === 4 ? 3 : r;
  for (let a = 0; a < s; a++) e[i + a] = NaN;
  return ((t[n] = 1), r === 4 && (e[i + 3] = 1), o ? 0 : 1);
}
function wv(e) {
  return e.some(t => Jl.has(t.blendMode ?? 'normal'))
    ? e.some(t => t.channels >= 3)
      ? 3
      : 1
    : e.some(t => t.channels === 2 || t.channels === 4)
      ? 4
      : e.some(t => t.channels >= 3)
        ? 3
        : 1;
}
function vv(e, t, n, i, r, o = 1) {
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
function xv(e, t, n, i, r, o, s, a, c, l, f, d, u, h) {
  let p = e.data,
    v = e.channels,
    m = d >= 1,
    g = h / (e.typeMax || h);
  if (i === 4 && v <= 2) {
    for (let w = s; w < c; w++) {
      let y = w * r + o,
        b = y * 4,
        I = ((w - f) * e.width + (o - l)) * v;
      for (let O = o; O < a; O++, y++, b += 4, I += v) {
        let S = v === 2 ? Number(p[I + 1]) / (e.typeMax || h) : 1;
        if (!Number.isFinite(S)) {
          u += Tr(t, n, y, b, 4);
          continue;
        }
        let F = Math.max(0, Math.min(1, S * d));
        if (F <= 0) continue;
        let M = Number(p[I]) * g,
          E = n[y],
          C = F + E * (1 - F);
        (E <= 0
          ? ((t[b] = t[b + 1] = t[b + 2] = M), u++)
          : ((t[b] = ti(t[b], M, F, E, C)),
            (t[b + 1] = ti(t[b + 1], M, F, E, C)),
            (t[b + 2] = ti(t[b + 2], M, F, E, C))),
          (n[y] = C),
          (t[b + 3] = C));
      }
    }
    return u;
  }
  if (i === 4 && v >= 3) {
    for (let w = s; w < c; w++) {
      let y = w * r + o,
        b = y * 4,
        I = ((w - f) * e.width + (o - l)) * v;
      for (let O = o; O < a; O++, y++, b += 4, I += v) {
        let S = v === 4 ? Number(p[I + 3]) / (e.typeMax || 255) : 1;
        if (!Number.isFinite(S)) {
          u += Tr(t, n, y, b, 4);
          continue;
        }
        let F = Math.max(0, Math.min(1, S * d));
        if (F <= 0) continue;
        let M = n[y],
          E = F + M * (1 - F),
          C = p[I] * g,
          N = p[I + 1] * g,
          j = p[I + 2] * g;
        (M <= 0
          ? ((t[b] = C), (t[b + 1] = N), (t[b + 2] = j), u++)
          : ((t[b] = ti(t[b], C, F, M, E)),
            (t[b + 1] = ti(t[b + 1], N, F, M, E)),
            (t[b + 2] = ti(t[b + 2], j, F, M, E))),
          (n[y] = E),
          (t[b + 3] = E));
      }
    }
    return u;
  }
  if (i === 1 && v === 1) {
    for (let w = s; w < c; w++) {
      let y = w * r + o,
        b = (w - f) * e.width + (o - l);
      for (let I = o; I < a; I++, y++, b++) {
        let O = p[b] * g;
        n[y] ? (t[y] = Wt(t[y], O, d)) : ((t[y] = O), (n[y] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && v === 1) {
    for (let w = s; w < c; w++) {
      let y = w * r + o,
        b = y * 3,
        I = (w - f) * e.width + (o - l);
      for (let O = o; O < a; O++, y++, b += 3, I++) {
        let S = p[I] * g;
        n[y]
          ? m
            ? ((t[b] = S), (t[b + 1] = S), (t[b + 2] = S))
            : ((t[b] = Wt(t[b], S, d)),
              (t[b + 1] = Wt(t[b + 1], S, d)),
              (t[b + 2] = Wt(t[b + 2], S, d)))
          : ((t[b] = S), (t[b + 1] = S), (t[b + 2] = S), (n[y] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && v === 4) {
    for (let w = s; w < c; w++) {
      let y = w * r + o,
        b = y * 3,
        I = ((w - f) * e.width + (o - l)) * 4;
      for (let O = o; O < a; O++, y++, b += 3, I += 4) {
        let S = Number(p[I + 3]) / (e.typeMax || 255);
        if (!Number.isFinite(S)) {
          u += Tr(t, n, y, b, 3);
          continue;
        }
        let F = Math.max(0, Math.min(1, S * d));
        if (F <= 0) continue;
        let M = p[I] * g,
          E = p[I + 1] * g,
          C = p[I + 2] * g;
        n[y]
          ? ((t[b] = Wt(t[b], M, F)),
            (t[b + 1] = Wt(t[b + 1], E, F)),
            (t[b + 2] = Wt(t[b + 2], C, F)))
          : ((t[b] = M), (t[b + 1] = E), (t[b + 2] = C), (n[y] = 1), u++);
      }
    }
    return u;
  }
  if (i === 3 && v >= 3)
    for (let w = s; w < c; w++) {
      let y = w * r + o,
        b = y * 3,
        I = ((w - f) * e.width + (o - l)) * v;
      for (let O = o; O < a; O++, y++, b += 3, I += v) {
        let S = p[I] * g,
          F = p[I + 1] * g,
          M = p[I + 2] * g;
        n[y]
          ? m
            ? ((t[b] = S), (t[b + 1] = F), (t[b + 2] = M))
            : ((t[b] = Wt(t[b], S, d)),
              (t[b + 1] = Wt(t[b + 1], F, d)),
              (t[b + 2] = Wt(t[b + 2], M, d)))
          : ((t[b] = S), (t[b + 1] = F), (t[b + 2] = M), (n[y] = 1), u++);
      }
    }
  return u;
}
function Sv(e, t, n, i, r, o, s) {
  let a = e.data,
    c = e.typeMax || s,
    l = s / c;
  for (let f = 0, d = 0; f < n.length; f++, d += 4) {
    let u = Math.max(0, Math.min(1, (Number(a[d + 3]) / c) * r));
    if (!Number.isFinite(u)) {
      o += Tr(t, n, f, d, 4);
      continue;
    }
    if (u <= 0) continue;
    let h = n[f],
      p = u + h * (1 - u);
    if (h <= 0) ((t[d] = a[d] * l), (t[d + 1] = a[d + 1] * l), (t[d + 2] = a[d + 2] * l), o++);
    else
      for (let v = 0; v < 3; v++) {
        let m = Number(a[d + v]) * l,
          g = t[d + v];
        t[d + v] = Z0(g, m, i, u, h, p, s);
      }
    ((n[f] = p), (t[d + 3] = p));
  }
  return o;
}
function Ql(e, t, n) {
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
function X0(e, t, n) {
  let i = t - Math.round(e.offsetX ?? 0),
    r = n - Math.round(e.offsetY ?? 0);
  if (i < 0 || r < 0 || i >= e.width || r >= e.height || !e.data) return 0;
  let o = (r * e.width + i) * e.channels,
    s = Ql(e, t, n) * Math.max(0, Math.min(1, e.opacity ?? 1));
  if (s <= 0) return 0;
  let a =
    e.channels === 2 || e.channels === 4
      ? Number(e.data[o + e.channels - 1]) / (e.typeMax || 255)
      : 1;
  return Number.isFinite(a) ? Math.max(0, Math.min(1, a * s)) : NaN;
}
function kv(e, t, n) {
  let i = new Float32Array(t * n),
    r = Math.max(0, Math.round(e.offsetX ?? 0)),
    o = Math.max(0, Math.round(e.offsetY ?? 0)),
    s = Math.min(t, Math.round(e.offsetX ?? 0) + e.width),
    a = Math.min(n, Math.round(e.offsetY ?? 0) + e.height);
  for (let c = o; c < a; c++) for (let l = r; l < s; l++) i[c * t + l] = X0(e, l, c);
  return i;
}
var j0 = new WeakMap(),
  ps = { groupHits: 0, groupMisses: 0, clippingHits: 0, clippingMisses: 0 };
function W0(e, t, n, i, r = new Set()) {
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
    let f = W0(e, t, n, c, l),
      d = f.map(p => Y0(p)),
      u = j0.get(a),
      h;
    (u && u.width === t && u.height === n && q0(u.snapshots, d)
      ? (ps.groupHits++, (h = u.surface))
      : (ps.groupMisses++,
        (h = J0(f, t, n)),
        j0.set(a, { snapshots: d, width: t, height: n, surface: h })),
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
function Av(e, t) {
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
        l = (g, w) => (w.output - g.output) / Math.max(1e-6, w.input - g.input),
        f = l(r, o),
        d = i === 1 ? f : (l(a, r) + f) / 2,
        u = i === n.length - 1 ? f : (f + l(o, c)) / 2;
      ((!f || d * f < 0) && (d = 0), (!f || u * f < 0) && (u = 0));
      let h = (t - r.input) / s,
        p = h * h,
        v = p * h,
        m =
          (2 * v - 3 * p + 1) * r.output +
          (v - 2 * p + h) * s * d +
          (-2 * v + 3 * p) * o.output +
          (v - p) * s * u;
      return Math.max(Math.min(r.output, o.output), Math.min(Math.max(r.output, o.output), m));
    }
  return n[n.length - 1].output;
}
function N0(e, t, n) {
  if (!t) return e;
  if (Array.isArray(t)) return (Av(t, (e * 255) / n) * n) / 255;
  let i = (e * 255) / n,
    r = t.shadowInput ?? 0,
    o = t.highlightInput ?? 255,
    s = Math.max(0.01, t.midtoneInput ?? 1),
    a = Math.max(0, Math.min(1, (i - r) / Math.max(1e-6, o - r))),
    c = t.shadowOutput ?? 0,
    l = t.highlightOutput ?? 255;
  return ((c + Math.pow(a, 1 / s) * (l - c)) * n) / 255;
}
function ql(e, t, n) {
  let i = Math.max(e, t, n),
    r = Math.min(e, t, n),
    o = i - r,
    s = 0,
    a = (i + r) / 2;
  o && (s = 60 * (i === e ? ((t - n) / o) % 6 : i === t ? (n - e) / o + 2 : (e - t) / o + 4));
  let c = o ? o / (1 - Math.abs(2 * a - 1)) : 0;
  return [(s + 360) % 360, c, a];
}
function Fv(e, t, n) {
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
function K0(e, t) {
  let n = Math.abs(((e - t + 540) % 360) - 180);
  return n <= 30 ? 1 : n >= 60 ? 0 : (60 - n) / 30;
}
var V0 = new WeakMap();
function Iv(e, t) {
  if (e.type === 'hue/saturation') return Ev(e);
  let n = V0.get(e);
  n || ((n = new Map()), V0.set(e, n));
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
              c[l] = N0(N0(f, e.rgb, t), e[a], t);
            }
            return c;
          }),
        })
      : (r = { kind: 'direct', value: e }),
    n.set(t, r),
    r
  );
}
function G0(e, t) {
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
function Ev(e) {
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
    let s = G0(e[r], o);
    s && i.push(s);
  }
  return { kind: 'hue', colorize: t, master: G0(e.master, 0), bands: i };
}
function Mv(e, t) {
  if (!t.configured) return K0(e, t.center);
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
function Dv(e, t, n) {
  let i = Math.max(0, Math.min(255, (t * 255) / n)),
    r = Math.floor(i),
    o = Math.min(255, r + 1),
    s = i - r;
  return e[r] + (e[o] - e[r]) * s;
}
function Kt(e) {
  return Math.max(0, Math.min(1, e));
}
function Ov(e, t, n = !1) {
  let i = [
      { position: 0, color: { r: 0, g: 0, b: 0 } },
      { position: 1, color: { r: 255, g: 255, b: 255 } },
    ],
    r = (e?.length ? e : i)
      .map(a => ({ ...a, position: Kt(a.position) }))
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
function Cv(e, t, n, i) {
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
    let c = ql(r, o, s)[2],
      l = a(),
      f = [
        { value: e.shadows, weight: Kt((0.5 - l) * 2) },
        { value: e.midtones, weight: 1 - Math.abs(l - 0.5) * 2 },
        { value: e.highlights, weight: Kt((l - 0.5) * 2) },
      ];
    for (let { value: d, weight: u } of f)
      d &&
        u > 0 &&
        ((r += ((d.cyanRed || 0) / 100) * u),
        (o += ((d.magentaGreen || 0) / 100) * u),
        (s += ((d.yellowBlue || 0) / 100) * u));
    if (e.preserveLuminosity) {
      let [d, u] = ql(Kt(r), Kt(o), Kt(s));
      [r, o, s] = Fv(d, u, c);
    }
  } else if (e.type === 'black & white') {
    let [c, l] = ql(r, o, s),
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
    for (let v = 0; v < f.length; v++) {
      let m = K0(c, f[v]);
      ((u += d[v] * m), (h += m));
    }
    r = o = s = a() + (((h ? u / h : 50) - 50) / 100) * l * 0.5;
  } else if (e.type === 'threshold') r = o = s = a() * 255 >= (e.level ?? 128) ? 1 : 0;
  else if (e.type === 'posterize') {
    let c = Math.max(2, Math.min(255, Math.round(e.levels ?? 4))),
      l = f => Math.round(f * (c - 1)) / (c - 1);
    ((r = l(r)), (o = l(o)), (s = l(s)));
  } else e.type === 'gradient map' && ([r, o, s] = Ov(e.stops, Kt(a()), e.reverse));
  return [Kt(r), Kt(o), Kt(s)];
}
function Lv(e, t, n, i, r, o) {
  let s = n === 4 ? 3 : n;
  if (i.kind === 'lut') {
    for (let a = 0; a < s; a++) {
      let c = e[t + a],
        l = Dv(i.tables[Math.min(a, 2)], c, r);
      e[t + a] = c + (l - c) * o;
    }
    return;
  }
  if (i.kind === 'direct') {
    if (s >= 3) {
      let a = e[t],
        c = e[t + 1],
        l = e[t + 2],
        f = Cv(i.value, a / r, c / r, l / r);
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
      v = h - p,
      m = 0,
      g = (h + p) / 2;
    v && (m = 60 * (h === f ? ((d - u) / v) % 6 : h === d ? (u - f) / v + 2 : (f - d) / v + 4));
    let w = v ? v / (1 - Math.abs(2 * g - 1)) : 0;
    if (((m = (m + 360) % 360), i.colorize)) {
      ((m = i.colorize.hue), (w = i.colorize.saturation));
      let N = i.colorize.delta;
      g = N < 0 ? g * (1 + N) : g + (1 - g) * N;
    } else {
      let N = m,
        j = i.master;
      j &&
        ((m = (m + j.hue * 1 + 360) % 360),
        (w = Math.max(0, Math.min(1, w + j.saturationStep * 1))),
        (g = Math.max(0, Math.min(1, g + j.lightnessStep * 1))));
      let Z = i.bands;
      for (let T = 0; T < Z.length; T++) {
        let H = Z[T],
          X = Mv(N, H);
        X <= 0 ||
          ((m = (m + H.hue * X + 360) % 360),
          (w = Math.max(0, Math.min(1, w + H.saturationStep * X))),
          (g = Math.max(0, Math.min(1, g + H.lightnessStep * X))));
      }
    }
    let y = (1 - Math.abs(2 * g - 1)) * w,
      b = y * (1 - Math.abs(((m / 60) % 2) - 1)),
      I = g - y / 2,
      O,
      S,
      F;
    m < 60
      ? ((O = y), (S = b), (F = 0))
      : m < 120
        ? ((O = b), (S = y), (F = 0))
        : m < 180
          ? ((O = 0), (S = y), (F = b))
          : m < 240
            ? ((O = 0), (S = b), (F = y))
            : m < 300
              ? ((O = b), (S = 0), (F = y))
              : ((O = y), (S = 0), (F = b));
    let M = (O + I) * r,
      E = (S + I) * r,
      C = (F + I) * r;
    ((e[t] = a + (M - a) * o), (e[t + 1] = c + (E - c) * o), (e[t + 2] = l + (C - l) * o));
  }
}
var $0 = new WeakMap();
function Y0(e, t = !1) {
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
function q0(e, t) {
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
function Pv(e, t, n) {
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
      c = a.map((d, u) => Y0(d, u === 0)),
      l = $0.get(o),
      f;
    if (l && l.width === t && l.height === n && q0(l.snapshots, c))
      (ps.clippingHits++, (f = l.surface));
    else {
      ps.clippingMisses++;
      let d = { ...o, visible: !0, opacity: 1, blendMode: 'normal', clipped: !1 };
      ((f = Q0([d, ...a.slice(1)], t, n)),
        $0.set(o, { snapshots: c, width: t, height: n, surface: f }));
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
function J0(e, t, n) {
  return Q0(Pv(e, t, n), t, n);
}
function Q0(e, t, n) {
  let i = e.filter(
      g =>
        g &&
        g.visible !== !1 &&
        (g.opacity ?? 1) > 0 &&
        (g.data || (g.kind === 'adjustment' && g.adjustment))
    ),
    r = i.length ? wv(i) : 1,
    o = i.find(g => g.data)?.typeMax ?? 1,
    s = t * n,
    a = new Float32Array(s * r);
  r !== 4 && a.fill(NaN);
  let c = new Float32Array(s),
    l = new Float32Array(r),
    f = 0,
    d = null;
  for (let g = 0; g < i.length; g++) {
    let w = i[g],
      y = Math.round(w.offsetX ?? 0),
      b = Math.round(w.offsetY ?? 0),
      I = Math.max(0, Math.min(1, w.opacity ?? 1)),
      O = _v.has(w.blendMode ?? 'normal') ? (w.blendMode ?? 'normal') : 'normal',
      S = Jl.has(O),
      F = gv.has(O),
      M = O === 'mask',
      E = Math.max(0, y),
      C = Math.max(0, b),
      N = Math.min(t, y + w.width),
      j = Math.min(n, b + w.height),
      Z = w.clipped ? d : null;
    if (!(w.clipped && !Z)) {
      if (w.kind === 'adjustment' && w.adjustment) {
        let T = o,
          H = Iv(w.adjustment, T);
        for (let X = 0; X < n; X++)
          for (let fe = 0; fe < t; fe++) {
            let J = X * t + fe;
            if (!c[J]) continue;
            let z = Z ? (Z[J] > 0 ? 1 : 0) : 1,
              U = I * Ql(w, fe, X) * z;
            U > 0 && Lv(a, J * r, r, H, T, U);
          }
        continue;
      }
      if (O === 'normal' && !w.rasterMask && !w.clipped)
        f = xv(w, a, c, r, t, E, C, N, j, y, b, I, f, o);
      else if (
        F &&
        r === 4 &&
        w.channels === 4 &&
        !w.rasterMask &&
        !w.clipped &&
        y === 0 &&
        b === 0 &&
        w.width === t &&
        w.height === n
      )
        f = Sv(w, a, c, O, I, f, o);
      else
        for (let T = C; T < j; T++) {
          let H = T - b;
          for (let X = E; X < N; X++) {
            let fe = X - y,
              J = T * t + X,
              z = J * r,
              U = !S && !M ? o / (w.typeMax || o) : 1;
            if ((vv(w, fe, H, r, l, U), M)) {
              let Oe = w.channels >= 3 ? 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] : l[0];
              if (c[J] && !mv(Oe, w.maskCondition)) {
                for (let De = 0; De < r; De++) a[z + De] = r === 4 ? 0 : NaN;
                ((c[J] = 0), f--);
              }
              continue;
            }
            let B = Ql(w, X, T),
              V = Z ? Z[J] : 1;
            if (S) {
              let Oe = I * B * V;
              if (Oe <= 0) continue;
              if (!c[J]) {
                for (let De = 0; De < r; De++) a[z + De] = l[De];
                ((c[J] = 1), f++);
                continue;
              }
              for (let De = 0; De < r; De++) {
                let qe = a[z + De],
                  ht = bv(qe, l[De], O);
                a[z + De] =
                  Oe >= 1
                    ? ht
                    : Number.isFinite(ht) && Number.isFinite(qe)
                      ? qe + (ht - qe) * Oe
                      : NaN;
              }
              continue;
            }
            if (!F) continue;
            let K = X0(w, X, T);
            if (K <= 0 || V <= 0) continue;
            if (!Number.isFinite(K) || !Number.isFinite(V)) {
              f += Tr(a, c, J, z, r);
              continue;
            }
            let ie = K * V;
            if (ie <= 0) continue;
            let W = c[J],
              le = ie + W * (1 - ie),
              Fe = r === 4 ? 3 : r;
            for (let Oe = 0; Oe < Fe; Oe++) {
              let De = l[Oe],
                qe = a[z + Oe];
              a[z + Oe] = Z0(qe, De, O, ie, W, le, o);
            }
            (W || f++, (c[J] = le), r === 4 && (a[z + 3] = le));
          }
        }
      w.clipped || (d = i[g + 1]?.clipped ? kv(w, t, n) : null);
    }
  }
  let u = i.some(g => g.isFloat) || i.some(g => Jl.has(g.blendMode ?? 'normal')),
    h = o;
  if (r === 4) for (let g = 0; g < s; g++) a[g * 4 + 3] *= h;
  let p = 1 / 0,
    v = -1 / 0,
    m = r === 4 ? 3 : r;
  for (let g = 0; g < s; g++)
    if (c[g])
      for (let w = 0; w < m; w++) {
        let y = a[g * r + w];
        Number.isFinite(y) && ((p = Math.min(p, y)), (v = Math.max(v, y)));
      }
  return (
    p === 1 / 0 && ((p = 0), (v = 0)),
    {
      data: a,
      width: t,
      height: n,
      channels: r,
      isFloat: u,
      typeMax: h,
      stats: { min: p, max: v },
      coveredCount: f,
    }
  );
}
function zr(e, t, n) {
  return J0(W0(e, t, n), t, n);
}
var Uv = 15e7,
  cp = 600 * 1024 * 1024,
  ep = 512 * 1024 * 1024,
  tp = 768 * 1024 * 1024,
  ec = [137, 80, 78, 71, 13, 10, 26, 10],
  np = !1;
function Rv() {
  np ||
    ((0, Nr.initializeCanvas)(
      (e, t) => ({ width: e, height: t }),
      (e, t) => ({ width: e, height: t, data: new Uint8ClampedArray(e * t * 4) })
    ),
    (np = !0));
}
function Vr(e, t, n = 4) {
  if (!Number.isSafeInteger(e) || !Number.isSafeInteger(t) || e <= 0 || t <= 0)
    throw new Error(`Invalid preview dimensions: ${e}x${t}`);
  let i = e * t;
  if (!Number.isSafeInteger(i) || i > Uv || i * n > cp)
    throw new Error(`Preview dimensions exceed the safety limit: ${e}x${t}`);
}
var Tv = null;
function fp(e) {
  Tv = e;
}
var ic = z0;
function Cn(e, t) {
  let n = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return e.match(new RegExp(`\\b${n}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];
}
function Ri(e) {
  return e ? new TextDecoder('utf-8', { fatal: !1 }).decode(e) : '';
}
function zv(e, t) {
  let n = 0;
  for (; t.exec(e);) n++;
  return n;
}
function up(e) {
  return e.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, t => {
    let n = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
    if (n[t]) return n[t];
    let i = /^&#x([0-9a-f]+);$/i.exec(t),
      r = /^&#(\d+);$/.exec(t),
      o = i ? parseInt(i[1], 16) : r ? parseInt(r[1], 10) : NaN;
    return Number.isFinite(o) && o >= 0 && o <= 1114111 ? String.fromCodePoint(o) : t;
  });
}
function rc(e) {
  let t = {},
    n = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    i;
  for (; (i = n.exec(e));) t[i[1]] = up(i[2] ?? i[3] ?? '');
  return t;
}
function Bv(e) {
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
    let c = { tag: a, attrs: rc(r[3]), children: [] };
    if (++o > 1e5) throw new Error('OpenRaster layer tree exceeds the node safety limit');
    let l = n[n.length - 1];
    if (((l ? l.children : t).push(c), a === 'stack' && r[4] !== '/')) {
      if (n.length >= 4096) throw new Error('OpenRaster group nesting exceeds the safety limit');
      n.push(c);
    }
  }
  return t.length === 1 && t[0].tag === 'stack' && !t[0].attrs.name ? t[0].children : t;
}
function Ti(e, t) {
  let n = Number(e);
  return Number.isFinite(n) ? n : t;
}
function jv(e) {
  return e !== 'hidden';
}
function dp(e) {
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
function hp(e) {
  return dp(e);
}
function Nv(e, t, n) {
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
var Vv = new Set(['multiply', 'screen', 'overlay', 'darken', 'lighten', 'difference', 'exclusion']);
function Gv(e, t, n, i = 'normal') {
  let r = Math.min(e.length, t.length) / 4,
    o = !Vv.has(i);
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
        p = o ? u : Nv(h, u, i);
      e[a + d] = f > 0 ? Math.round(((1 - c) * l * h + (1 - l) * c * u + l * c * p) / f) : 0;
    }
    e[a + 3] = Math.round(f * 255);
  }
}
function $v(e, t, n, i) {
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
function Hv(e, t) {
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
function pp(e, t, n) {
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
async function Zv(e, t, n, i, r, o, s = !1) {
  let a = Bv(i),
    c = new Set(),
    l = F =>
      F.forEach(M => {
        (M.tag === 'layer' &&
          M.attrs.src &&
          c.add(M.attrs.src.replace(/\\/g, '/').replace(/^\.\//, '')),
          l(M.children));
      });
  l(a);
  let f = oc(e, F => c.has(F) || F.startsWith('tiff-visualizer/')),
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
    v = async (F, M = [], E = [], C = void 0, N = 0, j = 0) =>
      B0(F, async Z => {
        let T = `ora-node-${h++}`,
          H = Z.attrs.name || (Z.tag === 'stack' ? 'Group' : `Layer ${h}`),
          X = N + Math.trunc(Ti(Z.attrs.x, 0)),
          fe = j + Math.trunc(Ti(Z.attrs.y, 0)),
          J = Math.max(0, Math.min(1, Ti(Z.attrs.opacity, 1))),
          z = jv(Z.attrs.visibility),
          U = dp(Z.attrs['composite-op']),
          B = p.has(U) ? 'native' : 'approximate';
        p.has(U) ||
          u.push(`\u201C${H}\u201D uses ${U}; reconstruction currently approximates it as normal`);
        let V = {
          id: T,
          name: H,
          kind: Z.tag === 'stack' ? 'group' : 'raster',
          support: B,
          visible: z,
          opacity: J,
          blendMode: U,
          left: X,
          top: fe,
        };
        if (Z.tag === 'stack')
          return (
            d.push({
              nodeId: T,
              name: H,
              sourcePath: '',
              kind: 'group',
              parentId: C,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: J,
              visible: z,
              blendMode: U,
              groupPath: M,
              groupIds: E,
              support: B,
            }),
            (V.children = await v(Z.children, [...M, H], [...E, T], T, X, fe)),
            V
          );
        let K = (Z.attrs.src || '').replace(/\\/g, '/').replace(/^\.\//, ''),
          ie = f[K];
        if (!ie)
          return (
            (V.support = 'unsupported'),
            (V.warnings = [`Missing layer entry: ${K || '(none)'}`]),
            u.push(`Layer \u201C${H}\u201D has no decodable source entry`),
            V
          );
        try {
          let W = await ic(ie);
          ((V.width = W.width),
            (V.height = W.height),
            d.push({
              nodeId: T,
              name: H,
              sourcePath: K,
              kind: 'raster',
              parentId: C,
              data: W.data,
              width: W.width,
              height: W.height,
              x: X,
              y: fe,
              opacity: J,
              visible: z,
              blendMode: U,
              groupPath: M,
              groupIds: E,
              support: B,
            }));
        } catch (W) {
          ((V.support = 'unsupported'),
            (V.warnings = [W instanceof Error ? W.message : String(W)]),
            u.push(`Layer \u201C${H}\u201D could not be decoded`));
        }
        return V;
      }),
    m = await v(a);
  pp(f, d, u);
  let g = new Map(d.map(F => [F.nodeId, F])),
    w = F => {
      let M = new Uint8Array(r * o * 4);
      for (let E of [...F].reverse()) {
        if (!E.visible || E.opacity <= 0) continue;
        let C =
          E.kind === 'group'
            ? w(E.children || [])
            : (() => {
                let N = g.get(E.id);
                return N ? $v(M, r, o, N) : new Uint8Array(M.length);
              })();
        Gv(M, C, E.opacity, p.has(E.blendMode || 'normal') ? E.blendMode : 'normal');
      }
      return M;
    },
    y = w(m),
    b = !s && n.width === r && n.height === o,
    O =
      d.filter(F => F.kind !== 'group' && F.data).length === 0
        ? { available: !1 }
        : b
          ? Hv(n.data, y)
          : { available: !0 };
  b &&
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
    previewIsAuthoritative: t === 'mergedimage.png' && (s || (n.width === r && n.height === o)),
    previewWidth: n.width,
    previewHeight: n.height,
    layerCount: d.length,
    root: m,
    warnings: u,
    reconstruction: O,
  };
  return {
    ...n,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    ...(s ? {} : { integratedData: n.data }),
    ...(d.length ? { reconstructedData: y } : {}),
    layerAssets: d,
    formatLabel: 'OpenRaster integrated preview',
    formatType: 'ora',
    document: S,
    metadata: {
      container: 'ZIP',
      previewEntry: t,
      previewAuthoritative: S.previewIsAuthoritative,
      layerCount: d.length,
      documentWidth: r,
      documentHeight: o,
      reconstructionMeanError: O.meanAbsoluteError ?? 0,
      reconstructionDifferentPixels: O.differentPixelRatio ?? 0,
      layersOnly: s,
    },
  };
}
function Xv(e) {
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
    let c = rc(r[3]);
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
function kt(e, t, n, i = '') {
  let r = n.replace(/\\/g, '/').replace(/^\/+/, '') + i;
  return (
    [`${t}/layers/${r}`, `layers/${r}`].find(s => !!e[s]) ||
    Object.keys(e).find(s => s.endsWith(`/layers/${r}`))
  );
}
function Wv(e) {
  let t = {},
    n = /<(?:param|property)\b([^>]*)>([\s\S]*?)<\/(?:param|property)\s*>/gi,
    i,
    r = 0;
  for (; (i = n.exec(e));) {
    if (++r > 1e4) throw new Error('Filter configuration exceeds the parameter safety limit');
    let o = rc(i[1]).name;
    o && (t[o] = up(i[2].replace(/<[^>]*>/g, '').trim()));
  }
  return t;
}
function Ye(e, t, n) {
  for (let i of t) {
    let r = Number(e[i]);
    if (Number.isFinite(r)) return r;
  }
  return n;
}
function ip(e, t, n = !1) {
  for (let i of t) if (i in e) return /^(?:1|true|yes|on)$/i.test(e[i]);
  return n;
}
function rp(e, t) {
  let n = (e || Cn(t, 'name') || '').toLowerCase().replace(/[^a-z0-9]+/g, ''),
    i = Wv(t);
  if (n === 'levels') {
    let r = (i.lightness || '').split(';').map(Number),
      o =
        r.length >= 5 && r.every(Number.isFinite)
          ? r
          : [
              Ye(i, ['blackvalue'], 0) / 255,
              Ye(i, ['whitevalue'], 255) / 255,
              Ye(i, ['gammavalue'], 1),
              Ye(i, ['outblackvalue'], 0) / 255,
              Ye(i, ['outwhitevalue'], 255) / 255,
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
    let r = ip(i, ['colorize']),
      o = {
        hue: Ye(i, ['h', 'hue'], 0),
        saturation: Ye(i, ['s', 'saturation'], r ? 100 : 0),
        lightness: Ye(i, ['v', 'l', 'lightness', 'value'], 0),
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
    return { type: 'threshold', level: Ye(i, ['threshold', 'level', 'value'], 128) };
  if (n === 'posterize')
    return { type: 'posterize', levels: Ye(i, ['steps', 'levels', 'value'], 4) };
  if (['brightnesscontrast', 'brightnessandcontrast'].includes(n))
    return {
      type: 'brightness/contrast',
      brightness: Ye(i, ['brightness'], 0),
      contrast: Ye(i, ['contrast'], 0),
    };
  if (n === 'colorbalance') {
    let r = o => ({
      cyanRed: Ye(i, [`${o}_cyan_red`, `${o}CyanRed`, `cyan_red_${o}`], 0),
      magentaGreen: Ye(i, [`${o}_magenta_green`, `${o}MagentaGreen`, `magenta_green_${o}`], 0),
      yellowBlue: Ye(i, [`${o}_yellow_blue`, `${o}YellowBlue`, `yellow_blue_${o}`], 0),
    });
    return {
      type: 'color balance',
      shadows: r('shadows'),
      midtones: r('midtones'),
      highlights: r('highlights'),
      preserveLuminosity: ip(i, ['preserve_luminosity', 'preserveLuminosity'], !0),
    };
  }
}
function Kv(e, t) {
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
var Yv = new TextDecoder('ascii');
function Ui(e, t) {
  let n = t.offset;
  for (; t.offset < e.length && e[t.offset] !== 10;) t.offset++;
  let i = Yv.decode(e.subarray(n, t.offset)).replace(/\r$/, '');
  return (t.offset < e.length && t.offset++, i);
}
function Br(e, t, n, i, r) {
  let o = { offset: 0 },
    s = Ui(e, o);
  if (s !== 'VERSION 2')
    throw new Error(`Unsupported Krita tile stream: ${s || 'missing version'}`);
  let a = Number(Ui(e, o).split(/\s+/)[1]),
    c = Number(Ui(e, o).split(/\s+/)[1]),
    l = Number(Ui(e, o).split(/\s+/)[1]),
    f = Number(Ui(e, o).split(/\s+/)[1]);
  if (a !== 64 || c !== 64 || l !== i || !Number.isSafeInteger(f) || f < 0 || f > 1e6)
    throw new Error(`Unsupported Krita tile geometry or pixel size (${a}x${c}, ${l} B)`);
  let d = i === 4 ? 4 : 1,
    u = new Uint8Array(t * n * d);
  if (r?.length) {
    let p = i === 4 ? [r[2] || 0, r[1] || 0, r[0] || 0, r[3] || 0] : [r[0] || 0];
    if (u.length && p.some(v => v)) {
      u.set(p, 0);
      for (let v = p.length; v < u.length; v *= 2) u.copyWithin(v, 0, Math.min(v, u.length - v));
    }
  }
  let h = a * c * l;
  for (let p = 0; p < f; p++) {
    let v = Ui(e, o).split(',');
    if (v.length !== 4 || v[2] !== 'LZF') throw new Error('Invalid Krita tile header');
    let m = Number(v[0]),
      g = Number(v[1]),
      w = Number(v[3]);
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
      if (y.length !== h + 1) throw new Error('Invalid raw Krita tile size');
      b = y.subarray(1);
    } else if (y[0] === 1) b = Kv(y.subarray(1), h);
    else throw new Error(`Unsupported Krita tile compression flag: ${y[0]}`);
    let I = a * c,
      O = Math.max(0, -m),
      S = Math.min(a, t - m);
    for (let F = 0; F < c; F++) {
      let M = g + F;
      if (!(M < 0 || M >= n))
        for (let E = O; E < S; E++) {
          let C = F * a + E,
            N = (M * t + m + E) * d;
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
function qv(e, t, n, i, r, o, s = !1) {
  let a = Xv(i),
    c = Cn(i, 'name') || '',
    l = new Set(),
    f = y =>
      y.forEach(b => {
        b.attrs.filename && l.add(b.attrs.filename);
        for (let I of b.masks) I.filename && l.add(I.filename);
        f(b.children);
      });
  f(a);
  let d = oc(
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
    h = [],
    p = 0,
    v = new Set([
      'normal',
      'multiply',
      'screen',
      'overlay',
      'darken',
      'lighten',
      'difference',
      'exclusion',
    ]),
    m = (y, b, I = [], O = []) =>
      y.map(S => {
        let F = S.attrs,
          M = F.uuid || `kra-node-${p++}`,
          E = F.name || `Layer ${p}`,
          C = Math.trunc(Ti(F.x, 0)),
          N = Math.trunc(Ti(F.y, 0)),
          j = (F.nodetype || '').toLowerCase(),
          Z =
            j === 'grouplayer'
              ? 'group'
              : j === 'paintlayer'
                ? 'raster'
                : j.includes('vector')
                  ? 'vector'
                  : j === 'adjustmentlayer'
                    ? 'adjustment'
                    : 'unknown',
          T = Math.max(0, Math.min(1, Ti(F.opacity, 255) / 255)),
          H = F.visible !== '0',
          X = hp(F.compositeop),
          fe =
            Z === 'group' || Z === 'raster' ? (v.has(X) ? 'native' : 'approximate') : 'unsupported',
          J = {
            id: M,
            name: E,
            kind: Z,
            support: fe,
            visible: H,
            opacity: T,
            blendMode: X,
            left: C,
            top: N,
          };
        if (Z === 'group') {
          F.passthrough === '1' &&
            ((fe = 'approximate'),
            (J.support = fe),
            h.push(
              `Pass-through group \u201C${E}\u201D is currently reconstructed as an isolated group`
            ));
          let U = {
              nodeId: M,
              name: E,
              sourcePath: '',
              kind: 'group',
              parentId: b,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: T,
              visible: H,
              blendMode: X,
              groupPath: I,
              groupIds: O,
              support: fe,
            },
            B = S.masks.find(
              V =>
                (V.nodetype || '').toLowerCase() === 'transparencymask' &&
                V.visible !== '0' &&
                V.filename
            );
          if (B?.filename)
            try {
              let V = kt(d, c, B.filename, '.pixelselection');
              if (!V) throw new Error('missing pixel data');
              let K = kt(d, c, B.filename, '.pixelselection.defaultpixel');
              U.rasterMask = {
                data: Br(d[V], r, o, 1, K ? d[K] : void 0),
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
          return (u.push(U), (J.children = m(S.children, M, [...I, E], [...O, M])), J);
        }
        if (Z === 'adjustment' && F.filename) {
          let U = kt(d, c, F.filename, '.filterconfig'),
            B = U ? rp(F.filtername, Ri(d[U])) : void 0;
          if (B) {
            J.support = 'approximate';
            let V = {
                nodeId: M,
                name: E,
                sourcePath: U || '',
                kind: 'adjustment',
                adjustment: B,
                parentId: b,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: T,
                visible: H,
                blendMode: X,
                groupPath: I,
                groupIds: O,
                support: 'approximate',
              },
              K = kt(d, c, F.filename, '.pixelselection');
            if (K) {
              let ie = kt(d, c, F.filename, '.pixelselection.defaultpixel');
              V.rasterMask = {
                data: Br(d[K], r, o, 1, ie ? d[ie] : void 0),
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
            ((J.support = 'unsupported'),
              h.push(
                `Krita adjustment layer \u201C${E}\u201D uses unsupported filter \u201C${F.filtername || 'unknown'}\u201D`
              ));
          return J;
        }
        if (Z !== 'raster' || !F.filename)
          return (
            h.push(`Krita ${j || 'unknown'} node \u201C${E}\u201D is not an ordinary paint layer`),
            J
          );
        let z = kt(d, c, F.filename);
        try {
          if (!z) throw new Error(`Missing paint data for ${F.filename}`);
          let U = kt(d, c, F.filename, '.defaultpixel'),
            B = Br(d[z], r, o, 4, U ? d[U] : void 0),
            V = {
              nodeId: M,
              name: E,
              sourcePath: z,
              kind: 'raster',
              parentId: b,
              data: B,
              width: r,
              height: o,
              x: 0,
              y: 0,
              opacity: T,
              visible: H,
              blendMode: X,
              groupPath: I,
              groupIds: O,
              support: fe,
              clipped: F.alphainheritance === '1' || F.inheritalpha === '1' || F.clipping === '1',
            },
            K = S.masks.find(
              W =>
                (W.nodetype || '').toLowerCase() === 'transparencymask' &&
                W.visible !== '0' &&
                W.filename
            );
          if (K?.filename) {
            let W = kt(d, c, K.filename, '.pixelselection');
            if (W) {
              let le = kt(d, c, K.filename, '.pixelselection.defaultpixel');
              V.rasterMask = {
                data: Br(d[W], r, o, 1, le ? d[le] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            } else h.push(`Transparency mask for \u201C${E}\u201D has no pixel data`);
          }
          let ie = [];
          for (let W = 0; W < S.masks.length; W++) {
            let le = S.masks[W];
            if (
              (le.nodetype || '').toLowerCase() !== 'filtermask' ||
              le.visible === '0' ||
              !le.filename
            )
              continue;
            let Fe = kt(d, c, le.filename, '.filterconfig'),
              Oe = Fe ? rp(le.filtername, Ri(d[Fe])) : void 0;
            if (!Oe) {
              h.push(
                `Krita filter mask \u201C${le.name || le.filename}\u201D uses unsupported filter \u201C${le.filtername || 'unknown'}\u201D`
              );
              continue;
            }
            let De = {
                nodeId: le.uuid || `${M}-filter-${W}`,
                name: le.name || le.filtername || `Filter ${W + 1}`,
                sourcePath: Fe || '',
                kind: 'adjustment',
                adjustment: Oe,
                parentId: b,
                width: r,
                height: o,
                x: 0,
                y: 0,
                opacity: 1,
                visible: !0,
                blendMode: 'normal',
                groupPath: I,
                groupIds: O,
                support: 'approximate',
                clipped: !0,
              },
              qe = kt(d, c, le.filename, '.pixelselection');
            if (qe) {
              let ht = kt(d, c, le.filename, '.pixelselection.defaultpixel');
              De.rasterMask = {
                data: Br(d[qe], r, o, 1, ht ? d[ht] : void 0),
                width: r,
                height: o,
                channels: 1,
                typeMax: 255,
                x: 0,
                y: 0,
              };
            }
            ie.push(De);
          }
          u.push(...ie, V);
        } catch (U) {
          ((fe = 'unsupported'),
            (J.support = fe),
            (J.warnings = [U instanceof Error ? U.message : String(U)]),
            h.push(`Krita paint layer \u201C${E}\u201D could not be decoded: ${J.warnings[0]}`));
        }
        return J;
      }),
    g = m(a);
  pp(d, u, h);
  let w = {
    format: 'kra',
    width: r,
    height: o,
    bitDepth: 8,
    colorMode: Cn(i, 'colorspacename') || 'RGBA',
    previewKind: 'merged',
    previewIsAuthoritative: t === 'mergedimage.png' && n.width === r && n.height === o,
    previewWidth: n.width,
    previewHeight: n.height,
    layerCount: sc(g),
    root: g,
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
    document: w,
    metadata: {
      container: 'ZIP',
      previewEntry: t,
      previewAuthoritative: w.previewIsAuthoritative,
      layerCount: w.layerCount,
      editableNodeCount: u.length,
      documentWidth: r,
      documentHeight: o,
      layersOnly: s,
    },
  };
}
function oc(e, t) {
  let n = 0;
  return Fc(new Uint8Array(e), {
    filter(i) {
      let r = i.name.replace(/\\/g, '/');
      if (r.startsWith('/') || r.split('/').includes('..'))
        throw new Error(`Unsafe ZIP entry path: ${i.name}`);
      if (!t(r)) return !1;
      if (i.originalSize > ep) throw new Error(`ZIP entry is too large: ${i.name}`);
      if (((n += i.originalSize), n > ep))
        throw new Error('Selected ZIP preview entries exceed the memory limit');
      return !0;
    },
  });
}
async function op(e, t, n = {}) {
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
    s = oc(t, y => o.has(y)),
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
  let f = Ri(s[e === 'ora' ? 'stack.xml' : 'maindoc.xml']),
    d = zv(f, /<layer\b/gi),
    u = c && !r ? await ic(c) : void 0,
    h = Number(Cn(f, 'w') || Cn(f, 'width') || u?.width),
    p = Number(Cn(f, 'h') || Cn(f, 'height') || u?.height);
  Vr(h, p, 4);
  let v = u || { width: h, height: p, data: new Uint8Array() },
    m = v.width === h && v.height === p;
  if (i) {
    let y = [];
    if (
      (f.trim() ||
        y.push(
          `${e === 'ora' ? 'OpenRaster stack.xml' : 'Krita maindoc.xml'} is missing; only the integrated preview is available`
        ),
      e === 'ora')
    ) {
      let I = Ri(s.mimetype).trim();
      I !== 'image/openraster' &&
        y.push(I ? `Unexpected OpenRaster MIME marker: ${I}` : 'OpenRaster MIME marker is missing');
    }
    let b = {
      format: e,
      width: h,
      height: p,
      bitDepth: 8,
      colorMode: (e === 'kra' && Cn(f, 'colorspacename')) || 'RGBA',
      previewKind: 'merged',
      previewIsAuthoritative: a === 'mergedimage.png' && m,
      previewWidth: v.width,
      previewHeight: v.height,
      layerCount: d,
      root: [],
      warnings: y,
    };
    return {
      ...v,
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
    let y = await Zv(t, a, v, f, h, p, r),
      b = Ri(s.mimetype).trim();
    return (
      b !== 'image/openraster' &&
        y.document.warnings.unshift(
          b ? `Unexpected OpenRaster MIME marker: ${b}` : 'OpenRaster MIME marker is missing'
        ),
      y
    );
  }
  if (e === 'kra') return qv(t, a, v, f, h, p, r);
  let g = [];
  if (
    (e === 'ora' &&
      !f.trim() &&
      g.push('OpenRaster stack.xml is missing; only the integrated preview is available'),
    e === 'ora')
  ) {
    let y = Ri(s.mimetype).trim();
    y !== 'image/openraster' &&
      g.push(y ? `Unexpected OpenRaster MIME marker: ${y}` : 'OpenRaster MIME marker is missing');
  }
  m || g.push(`Embedded preview is ${v.width}x${v.height}; document canvas is ${h}x${p}`);
  let w = {
    format: e,
    width: h,
    height: p,
    bitDepth: 8,
    colorMode: 'RGBA preview',
    previewKind: 'merged',
    previewIsAuthoritative: a === 'mergedimage.png' && m,
    previewWidth: v.width,
    previewHeight: v.height,
    layerCount: d,
    root: [],
    warnings: g,
  };
  return {
    ...v,
    channels: 4,
    bitDepth: 8,
    sampleFormat: 1,
    formatLabel: e === 'ora' ? 'OpenRaster integrated preview' : 'Krita integrated preview',
    formatType: e,
    document: w,
    metadata: {
      container: 'ZIP',
      previewEntry: a,
      previewAuthoritative: w.previewIsAuthoritative,
      layerCount: d,
      documentWidth: h,
      documentHeight: p,
    },
  };
}
function _p(e) {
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
function gp(e, t = 'layer') {
  return Array.isArray(e)
    ? e.map((n, i) => {
        let r = _p(n),
          o = !!mp(n.adjustment),
          s = gp(n.children, `${t}-${i}`),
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
function sp(e, t, n, i) {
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
function mp(e) {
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
function bp(e, t, n, i, r = [], o = [], s = 'psd') {
  if (!Array.isArray(e)) return [];
  let a = [];
  for (let c = 0; c < e.length; c++) {
    let l = e[c],
      f = Number.isFinite(l.id) ? `psd-${l.id}` : `${s}-${c}`,
      d = String(l.name || `Layer ${c + 1}`),
      u = _p(l),
      h = Number.isFinite(l.opacity) ? Math.max(0, Math.min(1, Number(l.opacity))) : 1,
      p = !l.hidden,
      v = hp(l.blendMode);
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
        blendMode: v,
        groupPath: r,
        groupIds: o,
        support: l.blendMode === 'pass through' ? 'approximate' : 'native',
      }),
        a.push(...bp(l.children, t, n, f, [...r, d], [...o, f], f)));
      continue;
    }
    let m = Math.trunc(Number(l.left || 0)),
      g = Math.trunc(Number(l.top || 0)),
      w = l.effects ? Object.keys(l.effects).filter(O => O !== 'scale') : [];
    w.length &&
      t.push(
        `PSD layer effects on \u201C${d}\u201D (${w.join(', ')}) are not reconstructed; cached pixels or the integrated preview may include them`
      );
    let y = l.realMask || l.mask;
    ((y?.userMaskFeather || y?.vectorMaskFeather) &&
      t.push(`PSD mask feathering on \u201C${d}\u201D is not reconstructed`),
      y?.userMaskDensity !== void 0 &&
        y.userMaskDensity !== 100 &&
        t.push(`PSD mask density on \u201C${d}\u201D is approximated`));
    let b = mp(l.adjustment);
    if (l.adjustment) {
      let O = !!b;
      (O ||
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
          blendMode: v,
          groupPath: r,
          groupIds: o,
          support: O ? 'approximate' : 'unsupported',
          clipped: !!l.clipping,
          rasterMask: sp(l.realMask || l.mask, m, g, n),
        }));
      continue;
    }
    if (!l.imageData?.data) {
      t.push(`PSD ${u} layer \u201C${d}\u201D has no cached raster pixels`);
      continue;
    }
    let I = l.imageData.data;
    a.push({
      nodeId: f,
      name: d,
      sourcePath: '',
      kind: 'raster',
      parentId: i,
      data: I,
      width: l.imageData.width,
      height: l.imageData.height,
      channels: 4,
      isFloat: n === 32,
      typeMax: n === 32 ? 1 : n === 16 ? 65535 : 255,
      sourceNumericType: n === 32 ? 'float32' : n === 16 ? 'uint16' : 'uint8',
      x: m,
      y: g,
      opacity: h,
      visible: p,
      blendMode: v,
      groupPath: r,
      groupIds: o,
      support: u === 'raster' ? 'native' : 'cached-raster',
      clipped: !!l.clipping,
      rasterMask: sp(l.realMask || l.mask, m, g, n),
    });
  }
  return a;
}
function sc(e) {
  let t = 0;
  for (let n of e) t += 1 + sc(n.children || []);
  return t;
}
function ap(e, t, n = {}) {
  Rv();
  let i = '',
    r,
    o = n.previewOnly === !0,
    s = n.layersOnly === !0,
    a = s || (o && n.skipComposite === !0);
  try {
    r = (0, Nr.readPsd)(e, {
      useImageData: !0,
      skipLayerImageData: o,
      skipCompositeImageData: a,
      skipThumbnail: !0,
      skipLinkedFilesData: !0,
      logMissingFeatures: !1,
      totalMemoryLimit: tp,
    });
  } catch (g) {
    if (o || s) throw g;
    ((i = `PSD editable layers were unavailable: ${g instanceof Error ? g.message : String(g)}`),
      (r = (0, Nr.readPsd)(e, {
        useImageData: !0,
        skipLayerImageData: !0,
        skipThumbnail: !0,
        skipLinkedFilesData: !0,
        logMissingFeatures: !1,
        totalMemoryLimit: tp,
      })));
  }
  if (!a && !r.imageData?.data) throw new Error('PSD contains no decodable composite image');
  let c = Number(r.bitsPerChannel || 8);
  Vr(r.width, r.height, c === 32 ? 16 : c === 16 ? 8 : 4);
  let l = a ? new Uint8Array() : r.imageData.data,
    f = gp(r.children),
    d = sc(f),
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
  let v = o ? [] : bp(r.children, p, c),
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
    layerAssets: v,
    layerOrder: 'bottom-to-top',
    formatLabel: `${t ? 'Photoshop PSB' : 'Photoshop PSD'} composite`,
    formatType: t ? 'psb' : 'psd',
    document: m,
    metadata: {
      colorMode: h,
      bitDepth: c,
      layerCount: d,
      editableNodeCount: v.length,
      previewAuthoritative: !0,
      decoder: 'ag-psd',
      previewOnly: o,
      layersOnly: s,
    },
  };
}
function Jv(e, t) {
  let n = t + 8;
  for (; n + 12 <= e.length;) {
    let i = new DataView(e.buffer, e.byteOffset + n, 4).getUint32(0, !1);
    if (i > cp || n + 12 + i > e.length) return null;
    let r = e[n + 4],
      o = e[n + 5],
      s = e[n + 6],
      a = e[n + 7];
    if (((n += 12 + i), r === 73 && o === 69 && s === 78 && a === 68)) return n;
  }
  return null;
}
async function Qv(e) {
  let t = new Uint8Array(e);
  if (t.length < 4 || t[0] !== 0 || t[1] !== 255 || t[2] !== 75 || t[3] !== 65)
    throw new Error('Invalid Affinity document signature');
  let n = null;
  for (let s = 4; s <= t.length - ec.length; s++) {
    let a = !0;
    for (let u = 0; u < ec.length; u++)
      if (t[s + u] !== ec[u]) {
        a = !1;
        break;
      }
    if (!a || s + 24 > t.length) continue;
    let c = new DataView(t.buffer, t.byteOffset + s + 16, 8),
      l = c.getUint32(0, !1),
      f = c.getUint32(4, !1);
    try {
      Vr(l, f, 4);
    } catch {
      continue;
    }
    let d = Jv(t, s);
    d &&
      ((!n || l * f > n.width * n.height) && (n = { bytes: t.slice(s, d), width: l, height: f }),
      (s = d - 1));
  }
  if (!n) throw new Error('Affinity document contains no supported embedded PNG preview');
  let i = await ic(n.bytes),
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
var tc = class {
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
function lp(e, t) {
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
function ex(e, t) {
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
function tx(e, t) {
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
        v = e.u32(p);
      if (((p += 4), [1, 5].includes(v) && p + 4 <= u)) c[h.value] = e.i32(p);
      else if ([2, 7].includes(v) && p + 4 <= u) c[h.value] = v === 2 ? e.u32(p) !== 0 : e.u32(p);
      else if (v === 3 && p + 4 <= u) c[h.value] = e.f32(p);
      else if ([4, 6].includes(v) && p + 4 <= u) {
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
    adjustment: ex(o.value, c),
  };
}
function nx(e, t, n, i) {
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
function ix(e, t, n, i, r, o) {
  let s = n * i;
  if (r === 0) return (e.check(t, s), e.bytes.slice(t, t + s));
  if (r === 1) return nx(e, t, n, i);
  if (r === 2) {
    let a = o && o > t ? o : e.view.byteLength;
    e.check(t, a - t);
    let c = T0.inflate(e.bytes.subarray(t, a));
    if (c.length !== s) throw new Error('XCF zlib tile decoded to an unexpected size');
    return c;
  }
  throw new Error(`Unsupported XCF compression: ${r}`);
}
function rx(e, t, n, i, r, o, s, a, c, l) {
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
        let v = t[u];
        ((e[h] = v), (e[h + 1] = v), (e[h + 2] = v), (e[h + 3] = f ? t[u + 1] : 255));
      } else {
        let v = t[u] * 3;
        ((e[h] = l?.[v] || 0),
          (e[h + 1] = l?.[v + 1] || 0),
          (e[h + 2] = l?.[v + 2] || 0),
          (e[h + 3] = f ? t[u + 1] : 255));
      }
  }
}
function jr(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(255, Math.round(e))) : 0;
}
function ox(e) {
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
function sx(e) {
  let t = yp(e);
  return t.finish(zr(t.stack, t.width, t.height));
}
function yp(e) {
  let t = new TextDecoder('ascii').decode(new Uint8Array(e, 0, Math.min(14, e.byteLength)));
  if (!t.startsWith('gimp xcf ')) throw new Error('Invalid XCF signature');
  let n = t.slice(9, 13),
    i = n === 'file' ? 0 : Number(n.slice(1));
  if (!Number.isInteger(i) || i < 0 || i > 25) throw new Error(`Unsupported XCF version tag: ${n}`);
  let r = new tc(e, i),
    o = 14,
    s = r.u32(o),
    a = r.u32(o + 4),
    c = r.u32(o + 8);
  o += 12;
  let l = i >= 4 ? r.u32(o) : 150;
  if ((i >= 4 && (o += 4), Vr(s, a, 4), l !== 150 && !(i === 4 && l === 0)))
    throw new Error(
      `XCF preview currently supports 8-bit gamma integer data; file precision is ${l}`
    );
  let f = lp(r, o);
  o = f.next;
  let d = f.compression ?? 1,
    u = [];
  for (let S = 0; S < 1e5; S++, o += r.pointerBytes) {
    let F = r.pointer(o);
    if (!F) {
      o += r.pointerBytes;
      break;
    }
    u.push(F);
  }
  let h = [],
    p = [],
    v = new Map();
  for (let S = 0; S < u.length; S++) {
    let F = u[S],
      M = r.u32(F),
      E = r.u32(F + 4),
      C = r.u32(F + 8);
    ((F += 12), Vr(M, E, 4));
    let N = r.string(F);
    F = N.next;
    let j = lp(r, F);
    F = j.next;
    let Z = r.pointer(F);
    F += r.pointerBytes;
    let T = r.pointer(F);
    F += r.pointerBytes;
    let H = [];
    if (i >= 20)
      for (let W = 0; W < 1e4; W++, F += r.pointerBytes) {
        let le = r.pointer(F);
        if (!le) break;
        try {
          H.push(tx(r, le));
        } catch (Fe) {
          p.push(
            `An effect on layer \u201C${N.value || `Layer ${S + 1}`}\u201D could not be decoded: ${Fe instanceof Error ? Fe.message : String(Fe)}`
          );
        }
      }
    let X = j.mode ?? 0,
      fe = j.itemPath || [S],
      J = fe.slice(0, -1).join('/'),
      z = v.get(J),
      U = ox(X),
      B = {
        id: `xcf-layer-${S}`,
        name: N.value || `Layer ${S + 1}`,
        kind: j.group ? 'group' : 'raster',
        support: j.group || U !== `gimp-${X}` ? 'native' : 'approximate',
        visible: j.visible !== !1,
        opacity: j.opacity ?? 1,
        blendMode: U,
        left: j.offsetX || 0,
        top: j.offsetY || 0,
        width: M,
        height: E,
      },
      V;
    if (!j.group && Z) {
      let W = r.u32(Z),
        le = r.u32(Z + 4),
        Fe = r.u32(Z + 8);
      if (W !== M || le !== E || Fe < 1 || Fe > 4)
        throw new Error('Unsupported XCF layer hierarchy');
      let Oe = r.pointer(Z + 12);
      if (!Oe) throw new Error('XCF layer has no pixel level');
      let De = r.u32(Oe),
        qe = r.u32(Oe + 4);
      if (De !== M || qe !== E) throw new Error('Unsupported XCF level dimensions');
      let ht = Oe + 8,
        un = [];
      for (let qt = 0; qt < 1e6; qt++, ht += r.pointerBytes) {
        let Ni = r.pointer(ht);
        if (!Ni) break;
        un.push(Ni);
      }
      let c_ = Math.ceil(M / 64) * Math.ceil(E / 64);
      if (un.length !== c_) throw new Error('XCF tile count does not match layer dimensions');
      V = new Uint8Array(M * E * 4);
      let pc = Math.ceil(M / 64);
      for (let qt = 0; qt < un.length; qt++) {
        let Ni = (qt % pc) * 64,
          _c = Math.floor(qt / pc) * 64,
          gc = Math.min(64, M - Ni),
          mc = Math.min(64, E - _c),
          f_ = ix(r, un[qt], gc * mc, Fe, d, un[qt + 1]);
        rx(V, f_, Ni, _c, gc, mc, M, Fe, C, f.colormap);
      }
    }
    (U.startsWith('gimp-') && !j.group
      ? p.push(`Layer \u201C${B.name}\u201D blend mode ${X} is approximated as normal`)
      : X !== 0 &&
        !j.group &&
        p.push(
          `Layer \u201C${B.name}\u201D uses ${U}; the quick preview is flattened normally, while Layers View preserves the blend mode`
        ),
      j.group &&
        p.push(
          `Group \u201C${B.name}\u201D is composited as an isolated editable surface after opening Layers View`
        ),
      T &&
        p.push(
          `Layer mask on \u201C${B.name}\u201D is present but is not yet decoded by the XCF importer`
        ));
    for (let W of H)
      W.adjustment ||
        p.push(
          `Layer effect \u201C${W.name}\u201D (${W.operation}) on \u201C${B.name}\u201D is not supported by the compositor`
        );
    !j.group && !V && p.push(`Layer \u201C${B.name}\u201D has no decodable raster payload`);
    let K = z?.names || [],
      ie = z?.ids || [];
    (h.push({
      node: B,
      pixels: V,
      effects: H,
      type: C,
      opacity: j.opacity ?? 1,
      x: j.offsetX || 0,
      y: j.offsetY || 0,
      width: M,
      height: E,
      mode: X,
      parentId: z?.id,
      groupPath: K,
      groupIds: ie,
    }),
      j.group && v.set(fe.join('/'), { id: B.id, names: [...K, B.name], ids: [...ie, B.id] }));
  }
  let m = c === 0 ? 'RGB' : c === 1 ? 'Grayscale' : 'Indexed',
    g = new Map();
  for (let S of h) {
    let F = g.get(S.parentId) || [];
    (F.push(S.node), g.set(S.parentId, F));
  }
  for (let S of h) S.node.kind === 'group' && (S.node.children = g.get(S.node.id) || []);
  let w = g.get(void 0) || h.map(S => S.node),
    y = [];
  for (let S = h.length - 1; S >= 0; S--) {
    let F = h[S];
    F.node.kind === 'group'
      ? y.push({
          nodeId: F.node.id,
          name: F.node.name,
          sourcePath: '',
          kind: 'group',
          parentId: F.parentId,
          width: s,
          height: a,
          x: 0,
          y: 0,
          opacity: F.opacity,
          visible: F.node.visible,
          blendMode: F.node.blendMode || 'normal',
          groupPath: F.groupPath,
          groupIds: F.groupIds,
          support: F.node.support,
        })
      : F.pixels &&
        y.push({
          nodeId: F.node.id,
          name: F.node.name,
          sourcePath: `xcf-layer-${S}`,
          kind: 'raster',
          parentId: F.parentId,
          data: F.pixels,
          width: F.width,
          height: F.height,
          x: F.x,
          y: F.y,
          opacity: F.opacity,
          visible: F.node.visible,
          blendMode: F.node.blendMode || 'normal',
          groupPath: F.groupPath,
          groupIds: F.groupIds,
          support: F.node.support,
        });
    for (let M = 0; M < F.effects.length; M++) {
      let E = F.effects[M];
      E.adjustment &&
        y.push({
          nodeId: `${F.node.id}-effect-${M}`,
          name: E.name,
          sourcePath: `xcf-effect-${S}-${M}`,
          kind: 'adjustment',
          adjustment: E.adjustment,
          parentId: F.parentId,
          width: s,
          height: a,
          x: 0,
          y: 0,
          opacity: E.opacity,
          visible: E.visible,
          blendMode: 'normal',
          groupPath: F.groupPath,
          groupIds: F.groupIds,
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
    root: w,
    warnings: p,
  };
  return {
    stack: y.map(S => ({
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
    width: s,
    height: a,
    finish: S => {
      let F = new Uint8Array(s * a * 4),
        M = S.channels,
        E = S.data;
      for (let C = 0; C < s * a; C++) {
        let N = C * M,
          j = C * 4;
        M === 1
          ? ((F[j] = F[j + 1] = F[j + 2] = jr(E[N])), (F[j + 3] = Number.isFinite(E[N]) ? 255 : 0))
          : ((F[j] = jr(E[N])),
            (F[j + 1] = jr(E[N + Math.min(1, M - 1)])),
            (F[j + 2] = jr(E[N + Math.min(2, M - 1)])),
            (F[j + 3] = M >= 4 ? jr(E[N + 3]) : 255));
      }
      return {
        width: s,
        height: a,
        channels: 4,
        bitDepth: 8,
        sampleFormat: 1,
        data: F,
        formatLabel: 'GIMP XCF reconstructed preview',
        formatType: 'xcf',
        document: b,
        layerAssets: y,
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
var nc = null;
function wp(e) {
  nc = e;
}
async function vp(e, t, n = {}) {
  if (e !== 'xcf' || !nc) return ax(e, t, n);
  let i = performance.now(),
    r = yp(t),
    o = performance.now() - i,
    s = (await nc(r.stack, r.width, r.height)) ?? zr(r.stack, r.width, r.height),
    a = r.finish(s);
  return (
    (a.decodeTimings = [
      { name: 'decode-xcf-preview', durationMs: performance.now() - i },
      { name: 'decode-xcf-layers', durationMs: o },
    ]),
    a
  );
}
async function ax(e, t, n = {}) {
  let i = performance.now(),
    r;
  switch (e) {
    case 'ora':
      r = await op('ora', t, n);
      break;
    case 'kra':
      r = await op('kra', t, n);
      break;
    case 'psd':
      r = ap(t, !1, n);
      break;
    case 'psb':
      r = ap(t, !0, n);
      break;
    case 'xcf':
      r = sx(t);
      break;
    case 'affinity':
      r = await Qv(t);
      break;
    default:
      throw new Error(`Unknown layered document format: ${e}`);
  }
  return (
    (r.decodeTimings = [{ name: `decode-${e}-preview`, durationMs: performance.now() - i }]),
    r
  );
}
function xp(e, t, n, i, r) {
  let o = i * t * n,
    s = o + r * t * n,
    a = e;
  return typeof a.slice == 'function' ? a.slice(o, s) : Array.prototype.slice.call(e, o, s);
}
function Sp(e, t, n) {
  let i = Math.round(e),
    r = Math.max(0, -i),
    o = Math.min(t, n - i);
  return o > r
    ? { first: r, rows: o - r, offsetY: i + r }
    : { first: 0, rows: Math.min(1, t), offsetY: -1 };
}
function kp(e) {
  return e.every(t => t.kind !== 'group' || (!t.offsetX && !t.offsetY));
}
function Ap(e, t, n) {
  let i = n - t;
  return e.map(r => {
    let o = lx(r.rasterMask, r, t, i);
    if (r.kind === 'group') return { ...r, data: void 0, rasterMask: o };
    let s = (r.offsetY || 0) - t;
    if (!r.data) return { ...r, offsetY: s, rasterMask: o };
    let a = Sp(s, r.height, i);
    return {
      ...r,
      data: xp(r.data, r.width, r.channels, a.first, a.rows),
      height: a.rows,
      offsetY: a.offsetY,
      rasterMask: o,
    };
  });
}
function lx(e, t, n, i) {
  if (!e) return;
  let r = e.offsetX ?? t.offsetX ?? 0,
    o = (e.offsetY ?? t.offsetY ?? 0) - n,
    s = Sp(o, e.height, i);
  return {
    ...e,
    data: xp(e.data, e.width, e.channels ?? 1, s.first, s.rows),
    height: s.rows,
    offsetX: r,
    offsetY: s.offsetY,
  };
}
function ac(e) {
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
function Fp(e, t, n, i) {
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
  for (let u of i ?? [ac({ data: a, channels: r })])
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
var _,
  Gr = null;
function Bi() {
  return ((Gr === null || Gr.byteLength === 0) && (Gr = new Uint8Array(_.memory.buffer)), Gr);
}
function et(e, t) {
  return ((e = e >>> 0), Bi().subarray(e / 1, e / 1 + t));
}
var _s = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
_s.decode();
var cx = 2146435072,
  lc = 0;
function fx(e, t) {
  return (
    (lc += t),
    lc >= cx &&
      ((_s = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), _s.decode(), (lc = t)),
    _s.decode(Bi().subarray(e, e + t))
  );
}
function Le(e, t) {
  return ((e = e >>> 0), fx(e, t));
}
var $r = null;
function t_() {
  return (($r === null || $r.byteLength === 0) && ($r = new Uint16Array(_.memory.buffer)), $r);
}
function uc(e, t) {
  return ((e = e >>> 0), t_().subarray(e / 2, e / 2 + t));
}
var Hr = null;
function n_() {
  return ((Hr === null || Hr.byteLength === 0) && (Hr = new Float32Array(_.memory.buffer)), Hr);
}
function tt(e, t) {
  return ((e = e >>> 0), n_().subarray(e / 4, e / 4 + t));
}
var se = 0,
  Kr = new TextEncoder();
'encodeInto' in Kr ||
  (Kr.encodeInto = function (e, t) {
    let n = Kr.encode(e);
    return (t.set(n), { read: e.length, written: n.length });
  });
function dc(e, t, n) {
  if (n === void 0) {
    let a = Kr.encode(e),
      c = t(a.length, 1) >>> 0;
    return (
      Bi()
        .subarray(c, c + a.length)
        .set(a),
      (se = a.length),
      c
    );
  }
  let i = e.length,
    r = t(i, 1) >>> 0,
    o = Bi(),
    s = 0;
  for (; s < i; s++) {
    let a = e.charCodeAt(s);
    if (a > 127) break;
    o[r + s] = a;
  }
  if (s !== i) {
    (s !== 0 && (e = e.slice(s)), (r = n(r, i, (i = s + e.length * 3), 1) >>> 0));
    let a = Bi().subarray(r + s, r + i),
      c = Kr.encodeInto(e, a);
    ((s += c.written), (r = n(r, i, s, 1) >>> 0));
  }
  return ((se = s), r);
}
var ni = null;
function cc() {
  return (
    (ni === null ||
      ni.buffer.detached === !0 ||
      (ni.buffer.detached === void 0 && ni.buffer !== _.memory.buffer)) &&
      (ni = new DataView(_.memory.buffer)),
    ni
  );
}
function At(e, t) {
  let n = t(e.length * 4, 4) >>> 0;
  return (n_().set(e, n / 4), (se = e.length), n);
}
var Zr = null;
function i_() {
  return ((Zr === null || Zr.byteLength === 0) && (Zr = new Float64Array(_.memory.buffer)), Zr);
}
function ii(e, t) {
  return ((e = e >>> 0), i_().subarray(e / 8, e / 8 + t));
}
function zi(e, t) {
  let n = t(e.length * 2, 2) >>> 0;
  return (t_().set(e, n / 2), (se = e.length), n);
}
function ne(e) {
  let t = _.__wbindgen_externrefs.get(e);
  return (_.__externref_table_dealloc(e), t);
}
function Yt(e, t) {
  let n = t(e.length * 1, 1) >>> 0;
  return (Bi().set(e, n / 1), (se = e.length), n);
}
var Xr = null;
function r_() {
  return ((Xr === null || Xr.byteLength === 0) && (Xr = new Uint32Array(_.memory.buffer)), Xr);
}
function fc(e, t) {
  let n = t(e.length * 4, 4) >>> 0;
  return (r_().set(e, n / 4), (se = e.length), n);
}
function o_(e) {
  let t = Yt(e, _.__wbindgen_malloc),
    n = se,
    i = _.decode_png_rgba8(t, n);
  if (i[2]) throw ne(i[1]);
  return qr.__wrap(i[0]);
}
function ux(e, t) {
  let n = t(e.length * 8, 8) >>> 0;
  return (i_().set(e, n / 8), (se = e.length), n);
}
function gs(e, t) {
  return ((e = e >>> 0), r_().subarray(e / 4, e / 4 + t));
}
var Wr = null;
function dx() {
  return ((Wr === null || Wr.byteLength === 0) && (Wr = new Int32Array(_.memory.buffer)), Wr);
}
function Yr(e, t) {
  return ((e = e >>> 0), dx().subarray(e / 4, e / 4 + t));
}
function Ip(e, t) {
  e = e >>> 0;
  let n = cc(),
    i = [];
  for (let r = e; r < e + 4 * t; r += 4) i.push(_.__wbindgen_externrefs.get(n.getUint32(r, !0)));
  return (_.__externref_drop_slice(e, t), i);
}
var Ep =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_decodedarray_free(e >>> 0, 1)),
  ji = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Ep.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ep.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_decodedarray_free(t, 0);
    }
    get sample_kind() {
      return _.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get valid_count() {
      return _.decodedarray_valid_count(this.__wbg_ptr);
    }
    discard_data() {
      _.decodedarray_discard_data(this.__wbg_ptr);
    }
    get format_label() {
      let t, n;
      try {
        let i = _.decodedarray_format_label(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get metadata_json() {
      let t, n;
      try {
        let i = _.decodedarray_metadata_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get sample_format() {
      return _.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return _.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u8() {
      let t = _.decodedarray_take_data_as_u8(this.__wbg_ptr);
      if (t[3]) throw ne(t[2]);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get can_reuse_source() {
      return _.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
    }
    get non_finite_count() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = _.decodedarray_take_data_as_f32(this.__wbg_ptr);
      if (t[3]) throw ne(t[2]);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    take_data_as_u16() {
      let t = _.decodedarray_take_data_as_u16(this.__wbg_ptr);
      if (t[3]) throw ne(t[2]);
      var n = uc(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 2, 2), n);
    }
    get source_data_offset() {
      return _.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get source_numeric_type() {
      let t, n;
      try {
        let i = _.decodedarray_source_numeric_type(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    copy_data_as_u8_into(t) {
      let n = _.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
      if (n[1]) throw ne(n[0]);
    }
    copy_data_as_f32_into(t) {
      let n = _.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
      if (n[1]) throw ne(n[0]);
    }
    copy_data_as_u16_into(t) {
      let n = _.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
      if (n[1]) throw ne(n[0]);
    }
    get width() {
      return _.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return _.decodedarray_data_len(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    get type_max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get type_min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (ji.prototype[Symbol.dispose] = ji.prototype.free);
var Mp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_demosaicresult_free(e >>> 0, 1)),
  ms = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Mp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Mp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_demosaicresult_free(t, 0);
    }
    get width() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get gain_b() {
      return _.demosaicresult_gain_b(this.__wbg_ptr);
    }
    get gain_g() {
      return _.demosaicresult_gain_g(this.__wbg_ptr);
    }
    get gain_r() {
      return _.demosaicresult_gain_r(this.__wbg_ptr);
    }
    get height() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = _.demosaicresult_take_data(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
  };
Symbol.dispose && (ms.prototype[Symbol.dispose] = ms.prototype.free);
var Dp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_exrresult_free(e >>> 0, 1)),
  bs = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Dp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Dp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_exrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, n;
      try {
        let i = _.exrresult_all_tags_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get timing_pack_ms() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_read_ms() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = _.exrresult_take_data_as_f32(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get channel_names_csv() {
      let t, n;
      try {
        let i = _.exrresult_channel_names_csv(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get displayed_channels_csv() {
      let t, n;
      try {
        let i = _.exrresult_displayed_channels_csv(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get width() {
      return _.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get format() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get data_min() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_type() {
      return _.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (bs.prototype[Symbol.dispose] = bs.prototype.free);
var Op =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_exrzipplanjs_free(e >>> 0, 1)),
  ys = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Op.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Op.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_exrzipplanjs_free(t, 0);
    }
    get channel_name() {
      let t, n;
      try {
        let i = _.exrzipplanjs_channel_name(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get all_tags_json() {
      let t, n;
      try {
        let i = _.exrzipplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get channel_kinds() {
      let t = _.exrzipplanjs_channel_kinds(this.__wbg_ptr);
      var n = gs(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get channel_names() {
      let t = _.exrzipplanjs_channel_names(this.__wbg_ptr);
      var n = Ip(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get y_coordinates() {
      let t = _.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var n = Yr(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get displayed_names() {
      let t = _.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var n = Ip(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    take_compressed() {
      let t = _.exrzipplanjs_take_compressed(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get width() {
      return _.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = _.exrzipplanjs_counts(this.__wbg_ptr);
      var n = gs(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get data_y() {
      return _.exrzipplanjs_data_y(this.__wbg_ptr);
    }
    get height() {
      return _.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get selection() {
      let t = _.exrzipplanjs_selection(this.__wbg_ptr);
      var n = Yr(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
  };
Symbol.dispose && (ys.prototype[Symbol.dispose] = ys.prototype.free);
var Cp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_f32rangeresult_free(e >>> 0, 1)),
  ws = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Cp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Cp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_f32rangeresult_free(t, 0);
    }
    get max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    take_data() {
      let t = _.f32rangeresult_take_data(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
  };
Symbol.dispose && (ws.prototype[Symbol.dispose] = ws.prototype.free);
var Lp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_hdrresult_free(e >>> 0, 1)),
  vs = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Lp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Lp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_hdrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, n;
      try {
        let i = _.hdrresult_all_tags_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    take_data_as_f32() {
      let t = _.hdrresult_take_data_as_f32(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    take_metadata_as_f64() {
      let t = _.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
      var n = ii(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), n);
    }
    get channels() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (vs.prototype[Symbol.dispose] = vs.prototype.free);
var Pp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_hdrscanlineplanjs_free(e >>> 0, 1)),
  xs = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Pp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Pp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_hdrscanlineplanjs_free(t, 0);
    }
    get all_tags_json() {
      let t, n;
      try {
        let i = _.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get gamma() {
      return _.hdrscanlineplanjs_gamma(this.__wbg_ptr);
    }
    get width() {
      return _.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = _.hdrscanlineplanjs_offsets(this.__wbg_ptr);
      var n = ii(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), n);
    }
    get exposure() {
      return _.demosaicresult_gain_b(this.__wbg_ptr);
    }
  };
Symbol.dispose && (xs.prototype[Symbol.dispose] = xs.prototype.free);
var Up =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_histogramresult_free(e >>> 0, 1)),
  Ss = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Up.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Up.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_histogramresult_free(t, 0);
    }
    get non_finite_count() {
      return _.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get total() {
      return _.histogramresult_total(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = _.histogramresult_counts(this.__wbg_ptr);
      var n = Yr(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
  };
Symbol.dispose && (Ss.prototype[Symbol.dispose] = Ss.prototype.free);
var Rp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_imagestats_free(e >>> 0, 1)),
  ks = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Rp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Rp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_imagestats_free(t, 0);
    }
    get total_count() {
      return _.imagestats_total_count(this.__wbg_ptr);
    }
    get valid_count() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get non_finite_count() {
      return _.decodedarray_valid_count(this.__wbg_ptr);
    }
    get max() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get min() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get std() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get mean() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
  };
Symbol.dispose && (ks.prototype[Symbol.dispose] = ks.prototype.free);
var Tp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_jpegresult_free(e >>> 0, 1)),
  As = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Tp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Tp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_jpegresult_free(t, 0);
    }
    take_data_as_u8() {
      let t = _.jpegresult_take_data_as_u8(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get width() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (As.prototype[Symbol.dispose] = As.prototype.free);
var zp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_labelresult_free(e >>> 0, 1)),
  Fs = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), zp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), zp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_labelresult_free(t, 0);
    }
    take_labels_as_i32() {
      let t = _.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw ne(t[2]);
      var n = Yr(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get count() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Fs.prototype[Symbol.dispose] = Fs.prototype.free);
var Bp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_lowbitpngjs_free(e >>> 0, 1)),
  Is = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Bp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Bp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_lowbitpngjs_free(t, 0);
    }
    get width() {
      return _.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
    }
    set width(t) {
      _.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
    }
    get height() {
      return _.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
    }
    set height(t) {
      _.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
    }
    get bit_depth() {
      return _.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
    }
    set bit_depth(t) {
      _.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
    }
    get color_type() {
      return _.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
    }
    set color_type(t) {
      _.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
    }
    take_data() {
      let t = _.lowbitpngjs_take_data(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
  };
Symbol.dispose && (Is.prototype[Symbol.dispose] = Is.prototype.free);
var jp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_niftidataset_free(e >>> 0, 1)),
  Es = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), jp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_niftidataset_free(t, 0);
    }
    constructor(t) {
      let n = Yt(t, _.__wbindgen_malloc),
        i = se,
        r = _.niftidataset_new(n, i);
      if (r[2]) throw ne(r[1]);
      return ((this.__wbg_ptr = r[0] >>> 0), jp.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let n = dc(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
        i = se,
        r = _.niftidataset_decode(this.__wbg_ptr, n, i);
      if (r[2]) throw ne(r[1]);
      return ji.__wrap(r[0]);
    }
  };
Symbol.dispose && (Es.prototype[Symbol.dispose] = Es.prototype.free);
var Np =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_numpydataset_free(e >>> 0, 1)),
  Ms = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Np.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_numpydataset_free(t, 0);
    }
    constructor(t) {
      let n = Yt(t, _.__wbindgen_malloc),
        i = se,
        r = _.numpydataset_new(n, i);
      if (r[2]) throw ne(r[1]);
      return ((this.__wbg_ptr = r[0] >>> 0), Np.register(this, this.__wbg_ptr, this), this);
    }
    decode(t) {
      let n = dc(t, _.__wbindgen_malloc, _.__wbindgen_realloc),
        i = se,
        r = _.numpydataset_decode(this.__wbg_ptr, n, i);
      if (r[2]) throw ne(r[1]);
      return ji.__wrap(r[0]);
    }
  };
Symbol.dispose && (Ms.prototype[Symbol.dispose] = Ms.prototype.free);
var Vp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_pngresult_free(e >>> 0, 1)),
  Ds = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Vp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Vp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_pngresult_free(t, 0);
    }
    get color_type() {
      return _.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
    get timing_total_ms() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    take_data_as_u16() {
      let t = _.pngresult_take_data_as_u16(this.__wbg_ptr);
      var n = uc(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 2, 2), n);
    }
    get timing_decode_ms() {
      return _.decodedarray_type_max(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    get timing_read_info_ms() {
      return _.decodedarray_type_min(this.__wbg_ptr);
    }
    get width() {
      return _.pngresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.exrresult_width(this.__wbg_ptr) >>> 0;
    }
    get bit_depth() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Ds.prototype[Symbol.dispose] = Ds.prototype.free);
var Gp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_pngrgba8js_free(e >>> 0, 1)),
  qr = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Gp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Gp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_pngrgba8js_free(t, 0);
    }
    get width() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = _.pngrgba8js_take_data(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
  };
Symbol.dispose && (qr.prototype[Symbol.dispose] = qr.prototype.free);
var $p =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_psdcompositeplanjs_free(e >>> 0, 1)),
  Os = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), $p.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $p.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get row_counts() {
      let t = _.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var n = gs(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get compression() {
      return _.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get row_offsets() {
      let t = _.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var n = ii(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), n);
    }
    get global_alpha() {
      return _.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
    }
    get width() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get targets() {
      let t = _.psdcompositeplanjs_targets(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get grayscale() {
      return _.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
  };
Symbol.dispose && (Os.prototype[Symbol.dispose] = Os.prototype.free);
var Hp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_rawrangeresult_free(e >>> 0, 1)),
  Cs = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Hp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Hp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_rawrangeresult_free(t, 0);
    }
    take_planes() {
      let t = _.rawrangeresult_take_planes(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get max() {
      return _.rawrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return _.rawrangeresult_min(this.__wbg_ptr);
    }
    get has_range() {
      return _.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
    }
    take_data() {
      let t = _.rawrangeresult_take_data(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
  };
Symbol.dispose && (Cs.prototype[Symbol.dispose] = Cs.prototype.free);
var Zp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_rgbalayercompositor_free(e >>> 0, 1)),
  Ls = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Zp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_rgbalayercompositor_free(t, 0);
    }
    get covered_count() {
      return _.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    add_channels_i8(t, n, i, r, o, s, a, c, l) {
      let f = Yt(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    add_channels_u8(t, n, i, r, o, s, a, c, l) {
      let f = Yt(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    finish_isolated(t, n) {
      let i = _.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, n);
      if (i[1]) throw ne(i[0]);
    }
    add_channels_f32(t, n, i, r, o, s, a, c, l) {
      let f = At(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    add_channels_f64(t, n, i, r, o, s, a, c, l) {
      let f = ux(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    add_channels_i16(t, n, i, r, o, s, a, c, l) {
      let f = zi(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    add_channels_i32(t, n, i, r, o, s, a, c, l) {
      let f = fc(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    add_channels_u16(t, n, i, r, o, s, a, c, l) {
      let f = zi(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    add_channels_u32(t, n, i, r, o, s, a, c, l) {
      let f = fc(t, _.__wbindgen_malloc),
        d = se,
        u = _.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, f, d, n, i, r, o, s, a, c, l);
      if (u[1]) throw ne(u[0]);
    }
    begin_isolated_u8(t, n, i, r, o) {
      let s = Yt(t, _.__wbindgen_malloc),
        a = se,
        c = _.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, s, a, n, i, r, o);
      if (c[1]) throw ne(c[0]);
    }
    begin_isolated_f32(t, n, i, r, o, s) {
      let a = At(t, _.__wbindgen_malloc),
        c = se,
        l = _.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, a, c, n, i, r, o, s);
      if (l[1]) throw ne(l[0]);
    }
    begin_isolated_u16(t, n, i, r, o, s) {
      let a = zi(t, _.__wbindgen_malloc),
        c = se,
        l = _.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, a, c, n, i, r, o, s);
      if (l[1]) throw ne(l[0]);
    }
    isolated_apply_hue(t, n, i, r, o) {
      let s = _.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, n, i, r, o);
      if (s[1]) throw ne(s[0]);
    }
    isolated_apply_lut(t, n) {
      let i = At(t, _.__wbindgen_malloc),
        r = se,
        o = _.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, i, r, n);
      if (o[1]) throw ne(o[0]);
    }
    isolated_apply_direct(t, n, i) {
      let r = At(n, _.__wbindgen_malloc),
        o = se,
        s = _.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, r, o, i);
      if (s[1]) throw ne(s[0]);
    }
    take_data_as_channels(t) {
      let n = _.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
      if (n[3]) throw ne(n[2]);
      var i = tt(n[0], n[1]).slice();
      return (_.__wbindgen_free(n[0], n[1] * 4, 4), i);
    }
    take_isolated_surface() {
      let t = _.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
      if (t[3]) throw ne(t[2]);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    isolated_add_f32_surface(t, n, i, r) {
      let o = At(t, _.__wbindgen_malloc),
        s = se,
        a = _.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, o, s, n, i, r);
      if (a[1]) throw ne(a[0]);
    }
    add_arithmetic_f32_surface(t, n, i, r) {
      let o = At(t, _.__wbindgen_malloc),
        s = se,
        a = _.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, o, s, n, i, r);
      if (a[1]) throw ne(a[0]);
    }
    isolated_apply_alpha_mask_u8(t, n, i, r, o, s, a, c) {
      let l = Yt(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          l,
          f,
          n,
          i,
          r,
          o,
          s,
          a,
          c
        );
      if (d[1]) throw ne(d[0]);
    }
    isolated_apply_selective_hue(t, n) {
      let i = At(t, _.__wbindgen_malloc),
        r = se,
        o = _.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, i, r, n);
      if (o[1]) throw ne(o[0]);
    }
    isolated_apply_alpha_mask_f32(t, n, i, r, o, s, a, c) {
      let l = At(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          l,
          f,
          n,
          i,
          r,
          o,
          s,
          a,
          c
        );
      if (d[1]) throw ne(d[0]);
    }
    isolated_apply_alpha_mask_u16(t, n, i, r, o, s, a, c) {
      let l = zi(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          l,
          f,
          n,
          i,
          r,
          o,
          s,
          a,
          c
        );
      if (d[1]) throw ne(d[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = _.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw ne(t[0]);
    }
    apply_brightness_mask_f32_surface(t, n, i, r) {
      let o = At(t, _.__wbindgen_malloc),
        s = se,
        a = _.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, o, s, n, i, r);
      if (a[1]) throw ne(a[0]);
    }
    isolated_add_arithmetic_f32_surface(t, n, i, r) {
      let o = At(t, _.__wbindgen_malloc),
        s = se,
        a = _.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          o,
          s,
          n,
          i,
          r
        );
      if (a[1]) throw ne(a[0]);
    }
    isolated_finish_masked_adjustment_u8(t, n, i, r, o, s, a, c) {
      let l = Yt(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          l,
          f,
          n,
          i,
          r,
          o,
          s,
          a,
          c
        );
      if (d[1]) throw ne(d[0]);
    }
    isolated_finish_masked_adjustment_f32(t, n, i, r, o, s, a, c) {
      let l = At(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          l,
          f,
          n,
          i,
          r,
          o,
          s,
          a,
          c
        );
      if (d[1]) throw ne(d[0]);
    }
    isolated_finish_masked_adjustment_u16(t, n, i, r, o, s, a, c) {
      let l = zi(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          l,
          f,
          n,
          i,
          r,
          o,
          s,
          a,
          c
        );
      if (d[1]) throw ne(d[0]);
    }
    constructor(t, n, i) {
      let r = _.rgbalayercompositor_new(t, n, i);
      if (r[2]) throw ne(r[1]);
      return ((this.__wbg_ptr = r[0] >>> 0), Zp.register(this, this.__wbg_ptr, this), this);
    }
    add_u8(t, n, i, r, o, s, a) {
      let c = Yt(t, _.__wbindgen_malloc),
        l = se,
        f = _.rgbalayercompositor_add_u8(this.__wbg_ptr, c, l, n, i, r, o, s, a);
      if (f[1]) throw ne(f[0]);
    }
    add_f32(t, n, i, r, o, s, a, c) {
      let l = At(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_add_f32(this.__wbg_ptr, l, f, n, i, r, o, s, a, c);
      if (d[1]) throw ne(d[0]);
    }
    add_u16(t, n, i, r, o, s, a, c) {
      let l = zi(t, _.__wbindgen_malloc),
        f = se,
        d = _.rgbalayercompositor_add_u16(this.__wbg_ptr, l, f, n, i, r, o, s, a, c);
      if (d[1]) throw ne(d[0]);
    }
    get max_value() {
      return _.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return _.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    take_data() {
      let t = _.rgbalayercompositor_take_data(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
  };
Symbol.dispose && (Ls.prototype[Symbol.dispose] = Ls.prototype.free);
var Xp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_stabilitycurveresult_free(e >>> 0, 1)),
  Ps = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Xp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Xp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_stabilitycurveresult_free(t, 0);
    }
    get object_counts() {
      let t = _.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var n = gs(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get plateau_width() {
      return _.stabilitycurveresult_plateau_width(this.__wbg_ptr);
    }
    get suggested_bin() {
      return _.exrresult_height(this.__wbg_ptr);
    }
    get area_fractions() {
      let t = _.stabilitycurveresult_area_fractions(this.__wbg_ptr);
      var n = ii(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), n);
    }
    get bins() {
      let t = _.stabilitycurveresult_bins(this.__wbg_ptr);
      var n = Yr(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get values() {
      let t = _.stabilitycurveresult_values(this.__wbg_ptr);
      var n = ii(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), n);
    }
  };
Symbol.dispose && (Ps.prototype[Symbol.dispose] = Ps.prototype.free);
var Wp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_tifffloatstripplanjs_free(e >>> 0, 1)),
  Us = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Wp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Wp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tifffloatstripplanjs_free(t, 0);
    }
    get tile_width() {
      return _.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get block_count() {
      return _.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return _.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get jpeg_tables() {
      let t = _.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get orientation() {
      return _.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return _.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return _.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
    }
    get blocks_across() {
      return _.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get little_endian() {
      return _.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
    }
    preview_input() {
      let t = _.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
      return Jr.__wrap(t);
    }
    get sample_format() {
      return _.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return _.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get blocks_per_unit() {
      return _.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return _.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get photometric_interpretation() {
      return _.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get lerc_additional_compression() {
      return _.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = _.tifffloatstripplanjs_counts(this.__wbg_ptr);
      var n = ii(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), n);
    }
    get height() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = _.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var n = ii(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 8, 8), n);
    }
    get channels() {
      return _.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Us.prototype[Symbol.dispose] = Us.prototype.free);
var Kp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_tiffpreviewinput_free(e >>> 0, 1)),
  Jr = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Kp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Kp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffpreviewinput_free(t, 0);
    }
    get memory() {
      return _.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, n, i, r) {
      let o = fc(t, _.__wbindgen_malloc),
        s = se,
        a = _.tiffpreviewinput_sample(this.__wbg_ptr, o, s, n, i, r);
      if (a[2]) throw ne(a[1]);
      return Qr.__wrap(a[0]);
    }
    input_ptr(t) {
      let n = _.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (n[2]) throw ne(n[1]);
      return n[0] >>> 0;
    }
  };
Symbol.dispose && (Jr.prototype[Symbol.dispose] = Jr.prototype.free);
var Yp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_tiffpreviewrangeresult_free(e >>> 0, 1)),
  Qr = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Yp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Yp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffpreviewrangeresult_free(t, 0);
    }
    get max() {
      return _.tiffpreviewrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return _.tiffpreviewrangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = _.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
  };
Symbol.dispose && (Qr.prototype[Symbol.dispose] = Qr.prototype.free);
var qp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_tiffregiondecoder_free(e >>> 0, 1)),
  Rs = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), qp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffregiondecoder_free(t, 0);
    }
    constructor(t) {
      let n = Yt(t, _.__wbindgen_malloc),
        i = se,
        r = _.tiffregiondecoder_new(n, i);
      return ((this.__wbg_ptr = r >>> 0), qp.register(this, this.__wbg_ptr, this), this);
    }
    decode(t, n, i, r, o) {
      let s = _.tiffregiondecoder_decode(this.__wbg_ptr, t, n, i, r, o);
      if (s[2]) throw ne(s[1]);
      return eo.__wrap(s[0]);
    }
  };
Symbol.dispose && (Rs.prototype[Symbol.dispose] = Rs.prototype.free);
var Jp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_tiffregionjs_free(e >>> 0, 1)),
  eo = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Jp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Jp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffregionjs_free(t, 0);
    }
    get sample_format() {
      return _.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get blocks_decoded() {
      return _.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    get bits_per_sample() {
      return _.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = _.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get x() {
      return _.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
    get y() {
      return _.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return _.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (eo.prototype[Symbol.dispose] = eo.prototype.free);
var Qp =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_tiffresult_free(e >>> 0, 1)),
  Ts = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), Qp.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Qp.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffresult_free(t, 0);
    }
    planes_f32() {
      let t = _.tiffresult_planes_f32(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get tile_count() {
      return _.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return _.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return _.tiffresult_compression(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return _.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return _.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return _.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, n;
      try {
        let i = _.tiffresult_all_tags_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get direct_decode() {
      return _.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
    }
    get sample_format() {
      return _.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
    }
    get_data_bytes() {
      let t = _.tiffresult_get_data_bytes(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get rows_per_strip() {
      return _.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get timing_pack_ms() {
      return _.tiffresult_timing_pack_ms(this.__wbg_ptr);
    }
    get bits_per_sample() {
      return _.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get_data_as_f32() {
      let t = _.tiffresult_get_data_as_f32(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    take_data_as_u8() {
      let t = _.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get timing_stats_ms() {
      return _.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    take_data_as_f32() {
      let t = _.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var n = tt(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 4, 4), n);
    }
    get timing_decode_ms() {
      return _.decodedarray_valid_count(this.__wbg_ptr);
    }
    get timing_convert_ms() {
      return _.imagestats_total_count(this.__wbg_ptr);
    }
    get timing_metadata_ms() {
      return _.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get page_directory_json() {
      let t, n;
      try {
        let i = _.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get planar_configuration() {
      return _.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    get strip_byte_count_max() {
      return _.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    }
    get strip_byte_count_total() {
      return _.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    }
    get photometric_interpretation() {
      return _.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return _.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return _.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, n;
      try {
        let i = _.tiffresult_ome_xml(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get channels() {
      return _.tiffresult_channels(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return _.tiffresult_data_len(this.__wbg_ptr) >>> 0;
    }
    get geo_json() {
      let t, n;
      try {
        let i = _.tiffresult_geo_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get max_value() {
      return _.decodedarray_data_max(this.__wbg_ptr);
    }
    get min_value() {
      return _.decodedarray_data_min(this.__wbg_ptr);
    }
    planes_u8() {
      let t = _.tiffresult_planes_u8(this.__wbg_ptr);
      var n = et(t[0], t[1]).slice();
      return (_.__wbindgen_free(t[0], t[1] * 1, 1), n);
    }
    get predictor() {
      return _.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
  };
Symbol.dispose && (Ts.prototype[Symbol.dispose] = Ts.prototype.free);
var e_ =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => _.__wbg_tiffstripmetadatajs_free(e >>> 0, 1)),
  zs = class e {
    static __wrap(t) {
      t = t >>> 0;
      let n = Object.create(e.prototype);
      return ((n.__wbg_ptr = t), e_.register(n, n.__wbg_ptr, n), n);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), e_.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      _.__wbg_tiffstripmetadatajs_free(t, 0);
    }
    get page_count() {
      return _.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
    }
    get all_tags_json() {
      let t, n;
      try {
        let i = _.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get rows_per_strip() {
      return _.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get page_directory_json() {
      let t, n;
      try {
        let i = _.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get photometric_interpretation() {
      return _.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get ome_xml() {
      let t, n;
      try {
        let i = _.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
    get geo_json() {
      let t, n;
      try {
        let i = _.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
        return ((t = i[0]), (n = i[1]), Le(i[0], i[1]));
      } finally {
        _.__wbindgen_free(t, n, 1);
      }
    }
  };
Symbol.dispose && (zs.prototype[Symbol.dispose] = zs.prototype.free);
var hx = new Set(['basic', 'cors', 'default']);
async function px(e, t) {
  if (typeof Response == 'function' && e instanceof Response) {
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(e, t);
      } catch (i) {
        if (e.ok && hx.has(e.type) && e.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            i
          );
        else throw i;
      }
    let n = await e.arrayBuffer();
    return await WebAssembly.instantiate(n, t);
  } else {
    let n = await WebAssembly.instantiate(e, t);
    return n instanceof WebAssembly.Instance ? { instance: n, module: e } : n;
  }
}
function _x() {
  let e = {};
  return (
    (e.wbg = {}),
    (e.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, n, i) {
      new Uint8Array(i.buffer, i.byteOffset, i.byteLength).set(et(t, n));
    }),
    (e.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
      return _.memory;
    }),
    (e.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, n) {
      throw new Error(Le(t, n));
    }),
    (e.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, n) {
      let i, r;
      try {
        ((i = t), (r = n), console.error(Le(t, n)));
      } finally {
        _.__wbindgen_free(i, r, 1);
      }
    }),
    (e.wbg.__wbg_length_4126f257d88ef51e = function (t) {
      return t.length;
    }),
    (e.wbg.__wbg_length_58bec3c3f0487eb5 = function (t) {
      return t.length;
    }),
    (e.wbg.__wbg_length_69bca3cb64fc8748 = function (t) {
      return t.length;
    }),
    (e.wbg.__wbg_new_8a6f238a6ece86ea = function () {
      return new Error();
    }),
    (e.wbg.__wbg_now_793306c526e2e3b6 = function () {
      return Date.now();
    }),
    (e.wbg.__wbg_set_7a75d83ea249c6e0 = function (t, n, i) {
      t.set(uc(n, i));
    }),
    (e.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, n, i) {
      t.set(et(n, i));
    }),
    (e.wbg.__wbg_set_eaa55bcb7597ecca = function (t, n, i) {
      t.set(tt(n, i));
    }),
    (e.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, n) {
      let i = n.stack,
        r = dc(i, _.__wbindgen_malloc, _.__wbindgen_realloc),
        o = se;
      (cc().setInt32(t + 4, o, !0), cc().setInt32(t + 0, r, !0));
    }),
    (e.wbg.__wbg_subarray_480600f3d6a9f26c = function (t, n, i) {
      return t.subarray(n >>> 0, i >>> 0);
    }),
    (e.wbg.__wbg_subarray_b24c6237257bcd4d = function (t, n, i) {
      return t.subarray(n >>> 0, i >>> 0);
    }),
    (e.wbg.__wbg_subarray_e9ae4d887d066081 = function (t, n, i) {
      return t.subarray(n >>> 0, i >>> 0);
    }),
    (e.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, n) {
      return Le(t, n);
    }),
    (e.wbg.__wbindgen_init_externref_table = function () {
      let t = _.__wbindgen_externrefs,
        n = t.grow(4);
      (t.set(0, void 0),
        t.set(n + 0, void 0),
        t.set(n + 1, null),
        t.set(n + 2, !0),
        t.set(n + 3, !1));
    }),
    e
  );
}
function gx(e, t) {
  return (
    (_ = e.exports),
    (s_.__wbindgen_wasm_module = t),
    (ni = null),
    (Hr = null),
    (Zr = null),
    (Wr = null),
    ($r = null),
    (Xr = null),
    (Gr = null),
    _.__wbindgen_start(),
    _
  );
}
async function s_(e) {
  if (_ !== void 0) return _;
  (typeof e < 'u' &&
    (Object.getPrototypeOf(e) === Object.prototype
      ? ({ module_or_path: e } = e)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    typeof e > 'u' && (e = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = _x();
  (typeof e == 'string' ||
    (typeof Request == 'function' && e instanceof Request) ||
    (typeof URL == 'function' && e instanceof URL)) &&
    (e = fetch(e));
  let { instance: n, module: i } = await px(await e, t);
  return gx(n, i);
}
var a_ = s_;
function Bs(e, t = new Set(), n = 0) {
  if (e == null || n > 5) return [...t];
  if (e instanceof ArrayBuffer) t.add(e);
  else if (ArrayBuffer.isView(e) && e.buffer instanceof ArrayBuffer) t.add(e.buffer);
  else if (Array.isArray(e)) for (let i of e) Bs(i, t, n + 1);
  else if (typeof e == 'object' && e.constructor === Object)
    for (let i of Object.values(e)) Bs(i, t, n + 1);
  return [...t];
}
var l_ = Promise.resolve();
function mx(e) {
  return a_({ module_or_path: e }).then(
    () => {
      fp(t => {
        let n;
        try {
          n = o_(t);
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
var bx = 1e6,
  yx = 15e3,
  to = null,
  wx = 1;
function hc() {
  if (!to) {
    let e = Math.max(2, Math.min(8, (self.navigator?.hardwareConcurrency || 4) - 2));
    to = Array.from({ length: e }, () => new Worker(self.location.href, { type: 'module' }));
  }
  return to;
}
function vx(e, t, n, i) {
  let r = wx++;
  return new Promise((o, s) => {
    let a = setTimeout(() => c(new Error('band composite timed out')), yx),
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
      e.postMessage({ type: 'composite-band', bandId: r, layers: t, width: n, rows: i }, Bs(t)));
  });
}
async function xx(e, t, n) {
  if (t * n < bx || !kp(e) || typeof Worker != 'function') return null;
  try {
    let i = hc(),
      r = Math.min(i.length, n),
      o = await Promise.all(
        i.slice(0, r).map((s, a) => {
          let c = Math.round((a * n) / r),
            l = Math.round(((a + 1) * n) / r);
          return vx(s, Ap(e, c, l), t, l - c);
        })
      );
    return Fp(
      o.map(s => s.result),
      t,
      n,
      o.map(s => s.range)
    );
  } catch (i) {
    return (
      console.warn('[LayeredDecodeWorker] Composite bands failed, compositing on one thread:', i),
      to?.forEach(r => r.terminate()),
      (to = null),
      null
    );
  }
}
wp(xx);
self.onmessage = async e => {
  let t = e.data;
  if (t.type === 'composite-band') {
    try {
      let s = zr(t.layers, t.width, t.rows);
      self.postMessage({ bandId: t.bandId, result: s, range: ac(s) }, [s.data.buffer]);
    } catch (s) {
      self.postMessage({ bandId: t.bandId, error: String(s?.message || s) });
    }
    return;
  }
  if (t.type === 'init') {
    if (
      (t.tiffWasmModule instanceof WebAssembly.Module && (l_ = mx(t.tiffWasmModule)),
      t.prewarmBands && typeof Worker == 'function')
    )
      try {
        hc();
      } catch {}
    self.postMessage({ type: 'ready', caps: { layered: !0 } });
    return;
  }
  let { id: n, format: i, buffer: r, options: o } = t;
  if (i === 'xcf' && typeof Worker == 'function')
    try {
      hc();
    } catch {}
  try {
    await l_;
    let s = await vp(i, r, o || {});
    (o?.returnSource && (s.sourceBuffer = r),
      self.postMessage({ id: n, ok: !0, result: s }, Bs(s)));
  } catch (s) {
    self.postMessage({ id: n, ok: !1, error: String(s?.message || s), buffer: r }, [r]);
  }
};
/*! Bundled license information:

pako/dist/pako.esm.mjs:
  (*! pako 2.1.0 https://github.com/nodeca/pako @license (MIT AND Zlib) *)
*/
