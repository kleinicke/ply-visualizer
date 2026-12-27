'use strict';
(() => {
  function Rt(n) {
    let t = new DataView(n);
    if (n.byteLength < 10 || t.getUint32(0, !1) !== 2471384397 || t.getUint16(4, !1) !== 20569)
      throw new Error('Invalid NPY file');
    let e = t.getUint8(6);
    if (e !== 1 && e !== 2) return null;
    let _ = e === 1 ? 10 : 12;
    if (n.byteLength < _) return null;
    let o = e === 1 ? t.getUint16(8, !0) : t.getUint32(8, !0);
    if (_ + o > n.byteLength) throw new Error('Invalid NPY file');
    let i = new TextDecoder('latin1').decode(new Uint8Array(n, _, o)),
      s = /'descr':\s*'([^']+)'/.exec(i)?.[1],
      a = /'shape':\s*\(([^)]+)\)/
        .exec(i)?.[1]
        .split(',')
        .map(c => c.trim())
        .filter(Boolean)
        .map(c => (/^\d+$/.test(c) ? Number(c) : NaN));
    if (!s || !a || !a.every(c => Number.isSafeInteger(c) && c >= 0))
      throw new Error('Invalid NPY header');
    return /'fortran_order':\s*False\b/.test(i) ? { dtype: s, shape: a, dataOffset: _ + o } : null;
  }
  var Ce = 8 * 1024 * 1024;
  function Ut(n, t, e) {
    for (let o = 0; o < n.length; o += 524288) e(n.subarray(o, o + 524288), t);
  }
  var Mt = () => ({ min: 1 / 0, max: -1 / 0 });
  function xe(n, t) {
    let e = 255,
      _ = 0;
    if (t === void 0)
      for (let o = 0; o < n.length; o += 32768) {
        let i = Math.min(n.length, o + 32768);
        for (let s = o; s < i; s++) {
          let a = n[s];
          ((e = Math.min(e, a)), (_ = Math.max(_, a)));
        }
        if (e === 0 && _ === 255) break;
      }
    else
      for (let o = 0; o < n.length; o++) {
        let i = n[o];
        i !== t && (i < e && (e = i), i > _ && (_ = i));
      }
    return e > _ ? Mt() : { min: e, max: _ };
  }
  function je(n, t) {
    let e = 65535,
      _ = 0;
    if (t === void 0)
      for (let o = 0; o < n.length; o += 32768) {
        let i = Math.min(n.length, o + 32768);
        for (let s = o; s < i; s++) {
          let a = n[s];
          ((e = Math.min(e, a)), (_ = Math.max(_, a)));
        }
        if (e === 0 && _ === 65535) break;
      }
    else
      for (let o = 0; o < n.length; o++) {
        let i = n[o];
        i !== t && (i < e && (e = i), i > _ && (_ = i));
      }
    return e > _ ? Mt() : { min: e, max: _ };
  }
  function Fe(n, t) {
    let e = 1 / 0,
      _ = -1 / 0,
      o = t === void 0 ? NaN : t;
    for (let i = 0; i < n.length; i++) {
      let s = n[i];
      s - s === 0 && s !== o && (s < e && (e = s), s > _ && (_ = s));
    }
    return { min: e, max: _ };
  }
  function ke(n, t) {
    let e = 1 / 0,
      _ = -1 / 0;
    for (let o = 0; o < n.length; o++) {
      let i = n[o];
      i === i && i !== 1 / 0 && i !== -1 / 0 && i !== t && (i < e && (e = i), i > _ && (_ = i));
    }
    return { min: e, max: _ };
  }
  function It(n, t) {
    return n instanceof Uint16Array
      ? je(n, t)
      : n instanceof Uint8Array || n instanceof Uint8ClampedArray
        ? xe(n, t)
        : n instanceof Float32Array
          ? Fe(n, t)
          : ke(n, t);
  }
  var xt = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  function vt(n) {
    return n === 9 || n === 10 || n === 13 || n === 32;
  }
  function ze(n) {
    let t = [],
      e = 0;
    for (; t.length < 4;) {
      for (; e < n.length;)
        if (n[e] === 35) for (; e < n.length && n[e] !== 10 && n[e] !== 13;) e++;
        else if (vt(n[e])) e++;
        else break;
      let _ = e;
      for (; e < n.length && !vt(n[e]) && n[e] !== 35;) e++;
      if (_ === e) throw new Error('Invalid NetPBM header');
      t.push(String.fromCharCode(...n.subarray(_, e)));
    }
    if (n[e] === 13 && n[e + 1] === 10) e += 2;
    else if (vt(n[e])) e++;
    else return null;
    return { tokens: t, rasterOffset: e };
  }
  function Nt(n, t) {
    if (!xt) return null;
    let e = performance.now(),
      _ = new Uint8Array(n);
    if (_.length < 2 || _[0] !== 80 || (_[1] !== 53 && _[1] !== 54)) return null;
    let o = ze(_);
    if (!o) return null;
    let { tokens: i, rasterOffset: s } = o,
      [a, c, f, l] = i;
    if (a !== 'P5' && a !== 'P6') return null;
    let d = Number(c),
      w = Number(f),
      b = Number(l),
      h = a === 'P6' ? 3 : 1;
    if (
      !Number.isSafeInteger(d) ||
      d <= 0 ||
      !Number.isSafeInteger(w) ||
      w <= 0 ||
      !Number.isInteger(b) ||
      b < 1 ||
      b > 65535
    )
      throw new Error('Invalid NetPBM dimensions or maxval');
    let u = d * w * h,
      y = b > 255 ? 2 : 1,
      g = u * y;
    if (!Number.isSafeInteger(g) || s + g > n.byteLength)
      throw new Error('Insufficient data for binary PPM/PGM');
    let p;
    if (y === 1) p = _.subarray(s, s + g);
    else if (t) {
      let x = s % 2 === 0 ? s : 0;
      (x === 0 && _.copyWithin(0, s, s + g),
        Ut(_.subarray(x, x + g), 2, t),
        (p = new Uint16Array(n, x, u)));
    } else {
      let x = s % 4 === 0 ? s : 0;
      x === 0 && _.copyWithin(0, s, s + g);
      let j = new Uint32Array(n, x, Math.floor(g / 4));
      for (let k = 0; k < j.length; k++) {
        let A = j[k];
        j[k] = ((A & 16711935) << 8) | ((A & 4278255360) >>> 8);
      }
      if (((p = new Uint16Array(n, x, u)), (u & 1) !== 0)) {
        let k = u - 1,
          A = p[k];
        p[k] = ((A & 255) << 8) | (A >>> 8);
      }
    }
    return {
      width: d,
      height: w,
      channels: h,
      data: p,
      numericDomain: {
        bitsPerSample: b > 255 ? 16 : 8,
        sampleFormat: 1,
        typeMin: 0,
        typeMax: b,
        sourceNumericType: b > 255 ? 'uint16' : 'uint8',
      },
      stats: void 0,
      formatLabel: a === 'P6' ? 'PPM (Binary)' : 'PGM (Binary)',
      decodedWith: 'javascript-zero-copy (worker)',
      decodeTimings: [
        {
          name: t && y === 2 ? 'decode-ppm-wasm-swap' : 'decode-ppm-js-zero-copy',
          durationMs: performance.now() - e,
        },
      ],
    };
  }
  function Ae(n, t, e) {
    let _ = 1 / 0,
      o = -1 / 0,
      i = 0,
      s = t === e,
      a = s ? n.length : Math.floor(n.length / t) * t;
    if (s)
      for (let f = 0; f < a; f++) {
        let l = n[f];
        if (!Number.isFinite(l)) {
          i++;
          continue;
        }
        (l < _ && (_ = l), l > o && (o = l));
      }
    else
      for (let f = 0; f < a; f += t)
        for (let l = 0; l < e; l++) {
          let d = n[f + l];
          if (!Number.isFinite(d)) {
            i++;
            continue;
          }
          (d < _ && (_ = d), d > o && (o = d));
        }
    let c = s ? a : (a / t) * e;
    return { min: _, max: o, validCount: c - i, nonFiniteCount: i };
  }
  function Tt(n, t = !0, e = !1, _) {
    if (!xt) return null;
    let o = performance.now();
    if (n.byteLength < 6 || new Uint8Array(n, 0, 6)[0] !== 147) return null;
    let i = Rt(n);
    if (!i || (i.shape.length !== 2 && i.shape.length !== 3)) return null;
    let { shape: s, dtype: a, dataOffset: c } = i;
    if (e && (s.length !== 2 || s.some(g => g === 0))) return null;
    let [f, l, d = 1] = s;
    if (d !== 1 && d !== 3 && d !== 4) return null;
    let w = a === '<f8' || a === '=f8',
      b = w
        ? Float64Array
        : a === '<f4' || a === '=f4'
          ? Float32Array
          : e && ['|u1', '<u1', '=u1'].includes(a)
            ? Uint8Array
            : e && (a === '<u2' || a === '=u2')
              ? Uint16Array
              : null;
    if (!b) return null;
    let h = l * f * d,
      u = b.BYTES_PER_ELEMENT;
    if (!Number.isSafeInteger(h) || c % u || c + h * u > n.byteLength) return null;
    if (w)
      try {
        return y(Se(n, c, h));
      } catch (g) {
        throw Object.assign(g instanceof Error ? g : new Error(String(g)), { sourceConsumed: !0 });
      }
    return y(new b(n, c, h));
    function y(g) {
      let p = typeof t == 'boolean' ? t : g instanceof Float32Array ? t.float : t.uint,
        x,
        j,
        k,
        A = p && d === 1 ? _ : void 0;
      if (p) {
        let I = A
          ? A(g)
          : g instanceof Float32Array
            ? Ae(g, d, d >= 3 ? 3 : 1)
            : { ...It(g), validCount: h, nonFiniteCount: 0 };
        ((x = { min: I.min, max: I.max }), (j = I.validCount), (k = I.nonFiniteCount));
      }
      return {
        width: l,
        height: f,
        channels: d,
        data: g,
        metadata: e
          ? {
              dtype: a,
              shape: s,
              array: 'array',
              fortranOrder: !1,
              arrays: [{ name: 'array', shape: s, dtype: a }],
              selectors: [],
              selectorResets: { Array: ['Layout'] },
              selectedIndices: { Array: 0, Layout: 0 },
            }
          : { dtype: a },
        sourceRetained: !1,
        formatLabel: 'NumPy',
        numericDomain: {
          bitsPerSample: u * 8,
          sampleFormat: u >= 4 ? 3 : 1,
          typeMin: 0,
          typeMax: u >= 4 ? 1 : u === 2 ? 65535 : 255,
          sourceNumericType: w ? 'float64' : u === 4 ? 'float32' : u === 2 ? 'uint16' : 'uint8',
        },
        stats: x,
        validCount: j,
        nonFiniteCount: k,
        decodedWith: w ? 'javascript-in-place (worker)' : 'javascript-zero-copy (worker)',
        decodeTimings: [
          {
            name: A
              ? 'decode-npy-wasm-range'
              : w
                ? 'decode-npy-js-in-place'
                : 'decode-npy-js-zero-copy',
            durationMs: performance.now() - o,
          },
        ],
      };
    }
  }
  function Se(n, t, e) {
    let _ = new Float64Array(n, t, e),
      o = new Float32Array(n, t, e);
    for (let a = 0; a < e; a++) o[a] = _[a];
    let i = t + e * 4,
      s = n.transfer;
    return typeof s == 'function' ? new Float32Array(s.call(n, i), t, e) : o.slice();
  }
  function O(n, t) {
    for (; t.offset < n.length && (n[t.offset] === 10 || n[t.offset] === 13);) t.offset++;
    let e = t.offset;
    for (; t.offset < n.length && n[t.offset] !== 10 && n[t.offset] !== 13;) t.offset++;
    let _ = t.offset;
    for (; _ > e && (n[_ - 1] === 9 || n[_ - 1] === 32);) _--;
    let o = new TextDecoder('latin1').decode(n.subarray(e, _)).trim();
    return (
      n[t.offset] === 13 && n[t.offset + 1] === 10
        ? (t.offset += 2)
        : t.offset < n.length && t.offset++,
      o
    );
  }
  function Ot(n) {
    if (!xt) return null;
    let t = performance.now(),
      e = new Uint8Array(n),
      _ = { offset: 0 },
      o = O(e, _);
    for (; !o && _.offset < e.length;) o = O(e, _);
    if (o !== 'PF' && o !== 'Pf') return null;
    let i = O(e, _);
    for (; (!i || i.startsWith('#')) && _.offset < e.length;) i = O(e, _);
    let s = /^(\d+)\s+(\d+)$/.exec(i);
    if (!s) return null;
    let a = Number(s[1]),
      c = Number(s[2]),
      f = O(e, _);
    for (; (!f || f.startsWith('#')) && _.offset < e.length;) f = O(e, _);
    let l = Number(f);
    if (!Number.isFinite(l) || l >= 0) return null;
    let d = o === 'PF' ? 3 : 1,
      w = a * c * d,
      b = w * 4;
    if (!Number.isSafeInteger(w) || a < 1 || c < 1 || _.offset + b > e.length) return null;
    let h = _.offset % 4 === 0 ? _.offset : 0;
    h || e.copyWithin(0, _.offset, _.offset + b);
    let u = new Uint32Array(n, h, w),
      y = a * d;
    for (let g = 0, p = w - y; g < p; g += y, p -= y)
      for (let x = 0; x < y; x++) {
        let j = u[g + x];
        ((u[g + x] = u[p + x]), (u[p + x] = j));
      }
    return {
      width: a,
      height: c,
      channels: d,
      data: new Float32Array(n, h, w),
      numericDomain: {
        bitsPerSample: 32,
        sampleFormat: 3,
        typeMin: 0,
        typeMax: 1,
        sourceNumericType: 'float32',
      },
      stats: void 0,
      formatLabel: '',
      decodedWith: 'javascript-zero-copy (worker)',
      decodeTimings: [{ name: 'decode-pfm-js-zero-copy', durationMs: performance.now() - t }],
    };
  }
  var Re = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  function Ue(n, t, e) {
    let { width: _, height: o, pixelDepth: i, isGreyColor: s, hasColorMap: a } = n,
      c = (n.flags & 48) >> 4;
    if (!Re || a || c === 1 || c === 3) return !1;
    let f = i >> 3;
    if (!(s ? i === 8 : i === 24 || i === 32) || e.length !== _ * o * 4 || e.byteOffset % 4 !== 0)
      return !1;
    let d = _ * f;
    if (t.length < d * o) return !1;
    let w = new Uint32Array(e.buffer, e.byteOffset, _ * o),
      b = new DataView(t.buffer, t.byteOffset, t.byteLength),
      h = c === 2;
    for (let u = 0; u < o; u++) {
      let y = h ? u : o - 1 - u,
        g = u * d,
        p = y * _,
        x = p + _;
      if (i === 24) {
        let j = p + (_ & -4);
        for (; p < j; p += 4, g += 12) {
          let k = b.getUint32(g, !0),
            A = b.getUint32(g + 4, !0),
            I = b.getUint32(g + 8, !0);
          ((w[p] = 4278190080 | ((k & 255) << 16) | (k & 65280) | ((k >>> 16) & 255)),
            (w[p + 1] = 4278190080 | ((k >>> 24) << 16) | ((A & 255) << 8) | ((A >>> 8) & 255)),
            (w[p + 2] = 4278190080 | (((A >>> 16) & 255) << 16) | ((A >>> 24) << 8) | (I & 255)),
            (w[p + 3] = 4278190080 | ((I & 65280) << 8) | ((I >>> 8) & 65280) | (I >>> 24)));
        }
        for (; p < x; p++, g += 3) w[p] = 4278190080 | (t[g] << 16) | (t[g + 1] << 8) | t[g + 2];
      } else if (i === 32)
        for (; p < x; p++, g += 4) {
          let j = b.getUint32(g, !0);
          w[p] = (j & 4278255360) | ((j & 255) << 16) | ((j >>> 16) & 255);
        }
      else for (; p < x; p++, g++) w[p] = 4278190080 | (t[g] * 65793);
    }
    return !0;
  }
  function Me(n) {
    if (n.length < 18) return null;
    let t = s => n[s] | (n[s + 1] << 8),
      e = n[2],
      _ = n[1],
      o = t(5),
      i = n[7];
    return {
      idLength: n[0],
      colorMapType: _,
      imageType: e,
      colorMapBytes: _ === 1 ? o * Math.ceil(i / 8) : 0,
      width: t(12),
      height: t(14),
      pixelDepth: n[16],
      flags: n[17],
      isGreyColor: e === 3,
      hasColorMap: e === 1 || e === 9,
    };
  }
  function Lt(n) {
    let t = new Uint8Array(n),
      e = Me(t);
    if (!e || (e.imageType !== 2 && e.imageType !== 3) || !e.width || !e.height) return null;
    let _ = 18 + e.idLength + e.colorMapBytes,
      { width: o, height: i, pixelDepth: s } = e,
      a = new Uint8ClampedArray(o * i * 4);
    return Ue(e, t.subarray(_), a)
      ? {
          width: o,
          height: i,
          data: a,
          originalBitDepth: s,
          originalIsGrey: e.isGreyColor,
          hasEncoding: !1,
          hasAlpha: s === 32,
        }
      : null;
  }
  var E = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Et.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Et.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_decodedarray_free(t, 0);
    }
    get bits_per_sample() {
      return r.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get can_reuse_source() {
      return r.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
    }
    get channels() {
      return r.decodedarray_channels(this.__wbg_ptr) >>> 0;
    }
    copy_data_as_f32_into(t) {
      let e = r.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
      if (e[1]) throw m(e[0]);
    }
    copy_data_as_u16_into(t) {
      let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
      if (e[1]) throw m(e[0]);
    }
    copy_data_as_u8_into(t) {
      let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
      if (e[1]) throw m(e[0]);
    }
    get data_len() {
      return r.decodedarray_data_len(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return r.decodedarray_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return r.decodedarray_data_min(this.__wbg_ptr);
    }
    discard_data() {
      r.decodedarray_discard_data(this.__wbg_ptr);
    }
    get format_label() {
      let t, e;
      try {
        let _ = r.decodedarray_format_label(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get height() {
      return r.decodedarray_height(this.__wbg_ptr) >>> 0;
    }
    get metadata_json() {
      let t, e;
      try {
        let _ = r.decodedarray_metadata_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get non_finite_count() {
      return r.decodedarray_non_finite_count(this.__wbg_ptr);
    }
    get sample_format() {
      return r.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return r.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get source_data_offset() {
      return r.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
    }
    get source_numeric_type() {
      let t, e;
      try {
        let _ = r.decodedarray_source_numeric_type(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    take_data_as_f32() {
      let t = r.decodedarray_take_data_as_f32(this.__wbg_ptr);
      if (t[3]) throw m(t[2]);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u16() {
      let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
      if (t[3]) throw m(t[2]);
      var e = zt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    take_data_as_u8() {
      let t = r.decodedarray_take_data_as_u8(this.__wbg_ptr);
      if (t[3]) throw m(t[2]);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get type_max() {
      return r.decodedarray_type_max(this.__wbg_ptr);
    }
    get type_min() {
      return r.decodedarray_type_min(this.__wbg_ptr);
    }
    get valid_count() {
      return r.decodedarray_valid_count(this.__wbg_ptr);
    }
    get width() {
      return r.decodedarray_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (E.prototype[Symbol.dispose] = E.prototype.free);
  var K = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Wt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Wt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_demosaicresult_free(t, 0);
    }
    get channels() {
      return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
    }
    get gain_b() {
      return r.demosaicresult_gain_b(this.__wbg_ptr);
    }
    get gain_g() {
      return r.demosaicresult_gain_g(this.__wbg_ptr);
    }
    get gain_r() {
      return r.demosaicresult_gain_r(this.__wbg_ptr);
    }
    get height() {
      return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = r.demosaicresult_take_data(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get width() {
      return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (K.prototype[Symbol.dispose] = K.prototype.free);
  var Q = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Bt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Bt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_exrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.exrresult_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channel_names_csv() {
      let t, e;
      try {
        let _ = r.exrresult_channel_names_csv(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channels() {
      return r.exrresult_channels(this.__wbg_ptr) >>> 0;
    }
    get data_max() {
      return r.exrresult_data_max(this.__wbg_ptr);
    }
    get data_min() {
      return r.exrresult_data_min(this.__wbg_ptr);
    }
    get data_type() {
      return r.exrresult_data_type(this.__wbg_ptr) >>> 0;
    }
    get displayed_channels_csv() {
      let t, e;
      try {
        let _ = r.exrresult_displayed_channels_csv(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get format() {
      return r.exrresult_format(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.exrresult_height(this.__wbg_ptr) >>> 0;
    }
    get memory() {
      return r.exrresult_memory(this.__wbg_ptr);
    }
    pack_pixels(t, e) {
      let _ = r.exrresult_pack_pixels(this.__wbg_ptr, t, e);
      if (_[2]) throw m(_[1]);
      return _[0] >>> 0;
    }
    get planar() {
      return r.exrresult_planar(this.__wbg_ptr) !== 0;
    }
    take_data_as_f32() {
      let t = r.exrresult_take_data_as_f32(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get timing_pack_ms() {
      return r.exrresult_timing_pack_ms(this.__wbg_ptr);
    }
    get timing_read_ms() {
      return r.exrresult_timing_read_ms(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return r.exrresult_timing_total_ms(this.__wbg_ptr);
    }
    get width() {
      return r.exrresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (Q.prototype[Symbol.dispose] = Q.prototype.free);
  var Z = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Ct.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ct.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_exrzipplanjs_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.exrzipplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channel_kinds() {
      let t = r.exrzipplanjs_channel_kinds(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get channel_name() {
      let t, e;
      try {
        let _ = r.exrzipplanjs_channel_name(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channel_names() {
      let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
      var e = fe(t[0], t[1]);
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get counts() {
      let t = r.exrzipplanjs_counts(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get data_y() {
      return r.exrzipplanjs_data_y(this.__wbg_ptr);
    }
    get displayed_names() {
      let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
      var e = fe(t[0], t[1]);
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get height() {
      return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = r.exrzipplanjs_offsets(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get selection() {
      let t = r.exrzipplanjs_selection(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_compressed() {
      let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
    }
    get y_coordinates() {
      let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
  Symbol.dispose && (Z.prototype[Symbol.dispose] = Z.prototype.free);
  var tt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Pt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Pt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_f32rangeresult_free(t, 0);
    }
    copy_data_into(t) {
      let e = r.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
      if (e[2]) throw m(e[1]);
      return e[0] >>> 0;
    }
    get max() {
      return r.f32rangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return r.f32rangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = r.f32rangeresult_take_data(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
  Symbol.dispose && (tt.prototype[Symbol.dispose] = tt.prototype.free);
  var et = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Dt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Dt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_hdrresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.hdrresult_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get channels() {
      return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = r.hdrresult_take_data_as_f32(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_metadata_as_f64() {
      let t = r.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
      var e = M(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
  Symbol.dispose && (et.prototype[Symbol.dispose] = et.prototype.free);
  var rt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Gt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_hdrscanlineplanjs_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get exposure() {
      return r.hdrscanlineplanjs_exposure(this.__wbg_ptr);
    }
    get gamma() {
      return r.hdrscanlineplanjs_gamma(this.__wbg_ptr);
    }
    get height() {
      return r.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get offsets() {
      let t = r.hdrscanlineplanjs_offsets(this.__wbg_ptr);
      var e = M(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get width() {
      return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
  var nt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Yt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Yt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_histogramresult_free(t, 0);
    }
    get counts() {
      let t = r.histogramresult_counts(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get max() {
      return r.histogramresult_max(this.__wbg_ptr);
    }
    get min() {
      return r.histogramresult_min(this.__wbg_ptr);
    }
    get non_finite_count() {
      return r.histogramresult_non_finite_count(this.__wbg_ptr) >>> 0;
    }
    get total() {
      return r.histogramresult_total(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
  var _t = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Vt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Vt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_imagestats_free(t, 0);
    }
    get max() {
      return r.imagestats_max(this.__wbg_ptr);
    }
    get mean() {
      return r.imagestats_mean(this.__wbg_ptr);
    }
    get min() {
      return r.imagestats_min(this.__wbg_ptr);
    }
    get non_finite_count() {
      return r.imagestats_non_finite_count(this.__wbg_ptr);
    }
    get std() {
      return r.imagestats_std(this.__wbg_ptr);
    }
    get total_count() {
      return r.imagestats_total_count(this.__wbg_ptr);
    }
    get valid_count() {
      return r.imagestats_valid_count(this.__wbg_ptr);
    }
  };
  Symbol.dispose && (_t.prototype[Symbol.dispose] = _t.prototype.free);
  var ot = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), $t.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), $t.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_jpegresult_free(t, 0);
    }
    get channels() {
      return r.jpegresult_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.jpegresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u8() {
      let t = r.jpegresult_take_data_as_u8(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.jpegresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (ot.prototype[Symbol.dispose] = ot.prototype.free);
  var st = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Ht.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Ht.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_labelresult_free(t, 0);
    }
    get count() {
      return r.labelresult_count(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.labelresult_height(this.__wbg_ptr) >>> 0;
    }
    take_labels_as_i32() {
      let t = r.labelresult_take_labels_as_i32(this.__wbg_ptr);
      if (t[3]) throw m(t[2]);
      var e = J(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get width() {
      return r.labelresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (st.prototype[Symbol.dispose] = st.prototype.free);
  var it = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), qt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), qt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_lowbitpngjs_free(t, 0);
    }
    get bit_depth() {
      return r.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
    }
    get color_type() {
      return r.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return r.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = r.lowbitpngjs_take_data(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    set bit_depth(t) {
      r.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
    }
    set color_type(t) {
      r.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
    }
    set height(t) {
      r.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
    }
    set width(t) {
      r.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
    }
  };
  Symbol.dispose && (it.prototype[Symbol.dispose] = it.prototype.free);
  var at = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Jt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_niftidataset_free(t, 0);
    }
    decode(t) {
      let e = At(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        _ = v,
        o = r.niftidataset_decode(this.__wbg_ptr, e, _);
      if (o[2]) throw m(o[1]);
      return E.__wrap(o[0]);
    }
    constructor(t) {
      let e = U(t, r.__wbindgen_malloc),
        _ = v,
        o = r.niftidataset_new(e, _);
      if (o[2]) throw m(o[1]);
      return ((this.__wbg_ptr = o[0]), Jt.register(this, this.__wbg_ptr, this), this);
    }
  };
  Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
  var ct = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Xt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_numpydataset_free(t, 0);
    }
    decode(t) {
      let e = At(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
        _ = v,
        o = r.numpydataset_decode(this.__wbg_ptr, e, _);
      if (o[2]) throw m(o[1]);
      return E.__wrap(o[0]);
    }
    constructor(t) {
      let e = U(t, r.__wbindgen_malloc),
        _ = v,
        o = r.numpydataset_new(e, _);
      if (o[2]) throw m(o[1]);
      return ((this.__wbg_ptr = o[0]), Xt.register(this, this.__wbg_ptr, this), this);
    }
  };
  Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
  var lt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Kt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Kt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_pngresult_free(t, 0);
    }
    get bit_depth() {
      return r.pngresult_bit_depth(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.pngresult_channels(this.__wbg_ptr) >>> 0;
    }
    get color_type() {
      return r.pngresult_color_type(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.pngresult_height(this.__wbg_ptr) >>> 0;
    }
    take_data_as_u16() {
      let t = r.pngresult_take_data_as_u16(this.__wbg_ptr);
      var e = zt(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
    }
    get timing_convert_ms() {
      return r.pngresult_timing_convert_ms(this.__wbg_ptr);
    }
    get timing_decode_ms() {
      return r.pngresult_timing_decode_ms(this.__wbg_ptr);
    }
    get timing_read_info_ms() {
      return r.pngresult_timing_read_info_ms(this.__wbg_ptr);
    }
    get timing_total_ms() {
      return r.pngresult_timing_total_ms(this.__wbg_ptr);
    }
    get width() {
      return r.pngresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
  var ft = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Qt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Qt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_pngrgba8js_free(t, 0);
    }
    get height() {
      return r.pngrgba8js_height(this.__wbg_ptr) >>> 0;
    }
    take_data() {
      let t = r.pngrgba8js_take_data(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.pngrgba8js_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
  var pt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), Zt.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), Zt.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_psdcompositeplanjs_free(t, 0);
    }
    get compression() {
      return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get global_alpha() {
      return r.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
    }
    get grayscale() {
      return r.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
    }
    get height() {
      return r.psdcompositeplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get row_counts() {
      let t = r.psdcompositeplanjs_row_counts(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get row_offsets() {
      let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
      var e = M(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get targets() {
      let t = r.psdcompositeplanjs_targets(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
  var gt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), te.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), te.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_rawrangeresult_free(t, 0);
    }
    copy_data_into(t) {
      let e = r.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
      if (e[2]) throw m(e[1]);
      return e[0] >>> 0;
    }
    get has_range() {
      return r.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
    }
    get max() {
      return r.rawrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return r.rawrangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = r.rawrangeresult_take_data(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    take_planes() {
      let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
  };
  Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
  var dt = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ee.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_rgbalayercompositor_free(t, 0);
    }
    add_arithmetic_f32_surface(t, e, _, o) {
      let i = +e,
        s = +_,
        a = +o,
        c = R(t, r.__wbindgen_malloc),
        f = v,
        l = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, c, f, i, s, a);
      if (l[1]) throw m(l[0]);
    }
    add_channels_f32(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = R(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_channels_f64(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = Te(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_channels_i16(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = T(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_channels_i32(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = kt(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_channels_i8(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = U(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_channels_u16(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = T(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_channels_u32(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = kt(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_channels_u8(t, e, _, o, i, s, a, c, f) {
      let l = +e,
        d = +_,
        w = +o,
        b = +i,
        h = +s,
        u = +a,
        y = +c,
        g = +f,
        p = U(t, r.__wbindgen_malloc),
        x = v,
        j = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, p, x, l, d, w, b, h, u, y, g);
      if (j[1]) throw m(j[0]);
    }
    add_f32(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = R(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_add_f32(this.__wbg_ptr, y, g, f, l, d, w, b, h, u);
      if (p[1]) throw m(p[0]);
    }
    add_u16(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = T(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_add_u16(this.__wbg_ptr, y, g, f, l, d, w, b, h, u);
      if (p[1]) throw m(p[0]);
    }
    add_u8(t, e, _, o, i, s, a) {
      let c = +e,
        f = +_,
        l = +o,
        d = +i,
        w = +s,
        b = +a,
        h = U(t, r.__wbindgen_malloc),
        u = v,
        y = r.rgbalayercompositor_add_u8(this.__wbg_ptr, h, u, c, f, l, d, w, b);
      if (y[1]) throw m(y[0]);
    }
    apply_brightness_mask_f32_surface(t, e, _, o) {
      let i = +e,
        s = +_,
        a = +o,
        c = R(t, r.__wbindgen_malloc),
        f = v,
        l = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, c, f, i, s, a);
      if (l[1]) throw m(l[0]);
    }
    begin_isolated_f32(t, e, _, o, i, s) {
      let a = +e,
        c = +_,
        f = +o,
        l = +i,
        d = +s,
        w = R(t, r.__wbindgen_malloc),
        b = v,
        h = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, w, b, a, c, f, l, d);
      if (h[1]) throw m(h[0]);
    }
    begin_isolated_u16(t, e, _, o, i, s) {
      let a = +e,
        c = +_,
        f = +o,
        l = +i,
        d = +s,
        w = T(t, r.__wbindgen_malloc),
        b = v,
        h = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, w, b, a, c, f, l, d);
      if (h[1]) throw m(h[0]);
    }
    begin_isolated_u8(t, e, _, o, i) {
      let s = +e,
        a = +_,
        c = +o,
        f = +i,
        l = U(t, r.__wbindgen_malloc),
        d = v,
        w = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, l, d, s, a, c, f);
      if (w[1]) throw m(w[0]);
    }
    get covered_count() {
      return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
    }
    finish_isolated(t, e) {
      let _ = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
      if (_[1]) throw m(_[0]);
    }
    isolated_add_arithmetic_f32_surface(t, e, _, o) {
      let i = +e,
        s = +_,
        a = +o,
        c = R(t, r.__wbindgen_malloc),
        f = v,
        l = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
          this.__wbg_ptr,
          c,
          f,
          i,
          s,
          a
        );
      if (l[1]) throw m(l[0]);
    }
    isolated_add_f32_surface(t, e, _, o) {
      let i = +e,
        s = +_,
        a = +o,
        c = R(t, r.__wbindgen_malloc),
        f = v,
        l = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, c, f, i, s, a);
      if (l[1]) throw m(l[0]);
    }
    isolated_apply_alpha_mask_f32(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = R(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
          this.__wbg_ptr,
          y,
          g,
          f,
          l,
          d,
          w,
          b,
          h,
          u
        );
      if (p[1]) throw m(p[0]);
    }
    isolated_apply_alpha_mask_u16(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = T(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
          this.__wbg_ptr,
          y,
          g,
          f,
          l,
          d,
          w,
          b,
          h,
          u
        );
      if (p[1]) throw m(p[0]);
    }
    isolated_apply_alpha_mask_u8(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = U(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
          this.__wbg_ptr,
          y,
          g,
          f,
          l,
          d,
          w,
          b,
          h,
          u
        );
      if (p[1]) throw m(p[0]);
    }
    isolated_apply_direct(t, e, _) {
      let o = +t,
        i = +_,
        s = R(e, r.__wbindgen_malloc),
        a = v,
        c = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, o, s, a, i);
      if (c[1]) throw m(c[0]);
    }
    isolated_apply_hue(t, e, _, o, i) {
      let s = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, _, o, i);
      if (s[1]) throw m(s[0]);
    }
    isolated_apply_lut(t, e) {
      let _ = +e,
        o = R(t, r.__wbindgen_malloc),
        i = v,
        s = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, o, i, _);
      if (s[1]) throw m(s[0]);
    }
    isolated_apply_selective_hue(t, e) {
      let _ = +e,
        o = R(t, r.__wbindgen_malloc),
        i = v,
        s = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, o, i, _);
      if (s[1]) throw m(s[0]);
    }
    isolated_begin_masked_adjustment() {
      let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
      if (t[1]) throw m(t[0]);
    }
    isolated_finish_masked_adjustment_f32(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = R(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
          this.__wbg_ptr,
          y,
          g,
          f,
          l,
          d,
          w,
          b,
          h,
          u
        );
      if (p[1]) throw m(p[0]);
    }
    isolated_finish_masked_adjustment_u16(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = T(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
          this.__wbg_ptr,
          y,
          g,
          f,
          l,
          d,
          w,
          b,
          h,
          u
        );
      if (p[1]) throw m(p[0]);
    }
    isolated_finish_masked_adjustment_u8(t, e, _, o, i, s, a, c) {
      let f = +e,
        l = +_,
        d = +o,
        w = +i,
        b = +s,
        h = +a,
        u = +c,
        y = U(t, r.__wbindgen_malloc),
        g = v,
        p = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
          this.__wbg_ptr,
          y,
          g,
          f,
          l,
          d,
          w,
          b,
          h,
          u
        );
      if (p[1]) throw m(p[0]);
    }
    get max_value() {
      return r.rgbalayercompositor_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return r.rgbalayercompositor_min_value(this.__wbg_ptr);
    }
    constructor(t, e, _) {
      let o = r.rgbalayercompositor_new(t, e, _);
      if (o[2]) throw m(o[1]);
      return ((this.__wbg_ptr = o[0]), ee.register(this, this.__wbg_ptr, this), this);
    }
    take_data() {
      let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_channels(t) {
      let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
      if (e[3]) throw m(e[2]);
      var _ = S(e[0], e[1]).slice();
      return (r.__wbindgen_free(e[0], e[1] * 4, 4), _);
    }
    take_isolated_surface() {
      let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
      if (t[3]) throw m(t[2]);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
  Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
  var wt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), re.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), re.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_stabilitycurveresult_free(t, 0);
    }
    get area_fractions() {
      let t = r.stabilitycurveresult_area_fractions(this.__wbg_ptr);
      var e = M(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get bins() {
      let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
      var e = J(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get object_counts() {
      let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
      var e = Y(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get plateau_width() {
      return r.stabilitycurveresult_plateau_width(this.__wbg_ptr);
    }
    get suggested_bin() {
      return r.stabilitycurveresult_suggested_bin(this.__wbg_ptr);
    }
    get values() {
      let t = r.stabilitycurveresult_values(this.__wbg_ptr);
      var e = M(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
  };
  Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
  var ut = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), ne.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ne.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tgaresult_free(t, 0);
    }
    get has_alpha() {
      return r.tgaresult_has_alpha(this.__wbg_ptr) !== 0;
    }
    get height() {
      return r.tgaresult_height(this.__wbg_ptr) >>> 0;
    }
    get is_grey() {
      return r.tgaresult_is_grey(this.__wbg_ptr) !== 0;
    }
    get pixel_depth() {
      return r.tgaresult_pixel_depth(this.__wbg_ptr) >>> 0;
    }
    get run_length() {
      return r.tgaresult_run_length(this.__wbg_ptr) !== 0;
    }
    take_rgba() {
      let t = r.tgaresult_take_rgba(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get width() {
      return r.tgaresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
  var bt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), _e.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), _e.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tifffloatstripplanjs_free(t, 0);
    }
    get bits_per_sample() {
      return r.tifffloatstripplanjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get block_count() {
      return r.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
    }
    get blocks_across() {
      return r.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
    }
    get blocks_per_unit() {
      return r.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.tifffloatstripplanjs_channels(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return r.tifffloatstripplanjs_compression(this.__wbg_ptr) >>> 0;
    }
    get counts() {
      let t = r.tifffloatstripplanjs_counts(this.__wbg_ptr);
      var e = M(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get height() {
      return r.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
    }
    get jpeg_tables() {
      let t = r.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get lerc_additional_compression() {
      return r.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
    }
    get little_endian() {
      return r.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
    }
    get offsets() {
      let t = r.tifffloatstripplanjs_offsets(this.__wbg_ptr);
      var e = M(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
    }
    get orientation() {
      return r.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
    }
    get photometric_interpretation() {
      return r.tifffloatstripplanjs_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return r.tifffloatstripplanjs_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    get predictor() {
      return r.tifffloatstripplanjs_predictor(this.__wbg_ptr) >>> 0;
    }
    preview_input() {
      let t = r.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
      return $.__wrap(t);
    }
    get rows_per_strip() {
      return r.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get sample_format() {
      return r.tifffloatstripplanjs_sample_format(this.__wbg_ptr) >>> 0;
    }
    get strip_count() {
      return r.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return r.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return r.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
    }
    get width() {
      return r.tifffloatstripplanjs_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
  var $ = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), oe.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), oe.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffpreviewinput_free(t, 0);
    }
    input_ptr(t) {
      let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
      if (e[2]) throw m(e[1]);
      return e[0] >>> 0;
    }
    get memory() {
      return r.tiffpreviewinput_memory(this.__wbg_ptr);
    }
    sample(t, e, _, o) {
      let i = +e,
        s = +_,
        a = +o,
        c = kt(t, r.__wbindgen_malloc),
        f = v,
        l = r.tiffpreviewinput_sample(this.__wbg_ptr, c, f, i, s, a);
      if (l[2]) throw m(l[1]);
      return H.__wrap(l[0]);
    }
  };
  Symbol.dispose && ($.prototype[Symbol.dispose] = $.prototype.free);
  var H = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), se.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), se.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffpreviewrangeresult_free(t, 0);
    }
    get max() {
      return r.tiffpreviewrangeresult_max(this.__wbg_ptr);
    }
    get min() {
      return r.tiffpreviewrangeresult_min(this.__wbg_ptr);
    }
    take_data() {
      let t = r.tiffpreviewrangeresult_take_data(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
  };
  Symbol.dispose && (H.prototype[Symbol.dispose] = H.prototype.free);
  var ht = class {
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ie.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffregiondecoder_free(t, 0);
    }
    decode(t, e, _, o, i) {
      let s = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, _, o, i);
      if (s[2]) throw m(s[1]);
      return q.__wrap(s[0]);
    }
    constructor(t) {
      let e = U(t, r.__wbindgen_malloc),
        _ = v,
        o = r.tiffregiondecoder_new(e, _);
      return ((this.__wbg_ptr = o), ie.register(this, this.__wbg_ptr, this), this);
    }
  };
  Symbol.dispose && (ht.prototype[Symbol.dispose] = ht.prototype.free);
  var q = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), ae.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ae.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffregionjs_free(t, 0);
    }
    get bits_per_sample() {
      return r.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get blocks_decoded() {
      return r.tiffregionjs_blocks_decoded(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.tiffregionjs_channels(this.__wbg_ptr) >>> 0;
    }
    get height() {
      return r.tiffregionjs_height(this.__wbg_ptr) >>> 0;
    }
    get sample_format() {
      return r.tiffregionjs_sample_format(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = r.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get width() {
      return r.tiffregionjs_width(this.__wbg_ptr) >>> 0;
    }
    get x() {
      return r.tiffregionjs_x(this.__wbg_ptr) >>> 0;
    }
    get y() {
      return r.tiffregionjs_y(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (q.prototype[Symbol.dispose] = q.prototype.free);
  var mt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), ce.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), ce.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffresult_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.tiffresult_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get bits_per_sample() {
      return r.tiffresult_bits_per_sample(this.__wbg_ptr) >>> 0;
    }
    get channels() {
      return r.tiffresult_channels(this.__wbg_ptr) >>> 0;
    }
    get compression() {
      return r.tiffresult_compression(this.__wbg_ptr) >>> 0;
    }
    get data_len() {
      return r.tiffresult_data_len(this.__wbg_ptr) >>> 0;
    }
    get direct_decode() {
      return r.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
    }
    get geo_json() {
      let t, e;
      try {
        let _ = r.tiffresult_geo_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get_data_as_f32() {
      let t = r.tiffresult_get_data_as_f32(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    get_data_bytes() {
      let t = r.tiffresult_get_data_bytes(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get height() {
      return r.tiffresult_height(this.__wbg_ptr) >>> 0;
    }
    get max_value() {
      return r.tiffresult_max_value(this.__wbg_ptr);
    }
    get min_value() {
      return r.tiffresult_min_value(this.__wbg_ptr);
    }
    get ome_xml() {
      let t, e;
      try {
        let _ = r.tiffresult_ome_xml(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get page_directory_json() {
      let t, e;
      try {
        let _ = r.tiffresult_page_directory_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get photometric_interpretation() {
      return r.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get planar_configuration() {
      return r.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
    }
    planes_f32() {
      let t = r.tiffresult_planes_f32(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    planes_u8() {
      let t = r.tiffresult_planes_u8(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get predictor() {
      return r.tiffresult_predictor(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return r.tiffresult_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
    get sample_format() {
      return r.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
    }
    get sample_kind() {
      return r.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
    }
    get strip_byte_count_max() {
      return r.tiffresult_strip_byte_count_max(this.__wbg_ptr);
    }
    get strip_byte_count_total() {
      return r.tiffresult_strip_byte_count_total(this.__wbg_ptr);
    }
    get strip_count() {
      return r.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
    }
    take_data_as_f32() {
      let t = r.tiffresult_take_data_as_f32(this.__wbg_ptr);
      var e = S(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
    }
    take_data_as_u8() {
      let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
      var e = z(t[0], t[1]).slice();
      return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
    }
    get tile_count() {
      return r.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
    }
    get tile_length() {
      return r.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
    }
    get tile_width() {
      return r.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
    }
    get timing_convert_ms() {
      return r.tiffresult_timing_convert_ms(this.__wbg_ptr);
    }
    get timing_decode_ms() {
      return r.tiffresult_timing_decode_ms(this.__wbg_ptr);
    }
    get timing_metadata_ms() {
      return r.tiffresult_timing_metadata_ms(this.__wbg_ptr);
    }
    get timing_pack_ms() {
      return r.tiffresult_timing_pack_ms(this.__wbg_ptr);
    }
    get timing_stats_ms() {
      return r.tiffresult_timing_stats_ms(this.__wbg_ptr);
    }
    get width() {
      return r.tiffresult_width(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (mt.prototype[Symbol.dispose] = mt.prototype.free);
  var yt = class n {
    static __wrap(t) {
      let e = Object.create(n.prototype);
      return ((e.__wbg_ptr = t), le.register(e, e.__wbg_ptr, e), e);
    }
    __destroy_into_raw() {
      let t = this.__wbg_ptr;
      return ((this.__wbg_ptr = 0), le.unregister(this), t);
    }
    free() {
      let t = this.__destroy_into_raw();
      r.__wbg_tiffstripmetadatajs_free(t, 0);
    }
    get all_tags_json() {
      let t, e;
      try {
        let _ = r.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get geo_json() {
      let t, e;
      try {
        let _ = r.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get ome_xml() {
      let t, e;
      try {
        let _ = r.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get page_count() {
      return r.tiffstripmetadatajs_page_count(this.__wbg_ptr) >>> 0;
    }
    get page_directory_json() {
      let t, e;
      try {
        let _ = r.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
        return ((t = _[0]), (e = _[1]), F(_[0], _[1]));
      } finally {
        r.__wbindgen_free(t, e, 1);
      }
    }
    get photometric_interpretation() {
      return r.tiffstripmetadatajs_photometric_interpretation(this.__wbg_ptr) >>> 0;
    }
    get rows_per_strip() {
      return r.tiffstripmetadatajs_rows_per_strip(this.__wbg_ptr) >>> 0;
    }
  };
  Symbol.dispose && (yt.prototype[Symbol.dispose] = yt.prototype.free);
  function pe(n) {
    let t = R(n, r.__wbindgen_malloc),
      e = v,
      _ = r.scalar_range_f32(t, e);
    var o = M(_[0], _[1]).slice();
    return (r.__wbindgen_free(_[0], _[1] * 8, 8), o);
  }
  function ge(n) {
    let t = T(n, r.__wbindgen_malloc),
      e = v,
      _ = r.scalar_range_u16(t, e);
    var o = M(_[0], _[1]).slice();
    return (r.__wbindgen_free(_[0], _[1] * 8, 8), o);
  }
  function de(n) {
    let t = U(n, r.__wbindgen_malloc),
      e = v,
      _ = r.scalar_range_u8(t, e);
    var o = M(_[0], _[1]).slice();
    return (r.__wbindgen_free(_[0], _[1] * 8, 8), o);
  }
  function we(n, t) {
    let e = +t;
    var _ = U(n, r.__wbindgen_malloc),
      o = v;
    r.swap_sample_bytes(_, o, n, e);
  }
  function Ie() {
    return {
      __proto__: null,
      './tiff_wasm_bg.js': {
        __proto__: null,
        __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, _) {
          new Uint8Array(_.buffer, _.byteOffset, _.byteLength).set(z(t, e));
        },
        __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
          return r.memory;
        },
        __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
          throw new Error(F(t, e));
        },
        __wbg_error_757e9472f8410341: function (t, e) {
          let _, o;
          try {
            ((_ = t), (o = e), console.error(F(t, e)));
          } finally {
            r.__wbindgen_free(_, o, 1);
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
        __wbg_set_669b50d3c3710b6b: function (t, e, _) {
          t.set(zt(e, _));
        },
        __wbg_set_d0e2abd6ed08e04c: function (t, e, _) {
          t.set(S(e, _));
        },
        __wbg_set_feb3714f475485ba: function (t, e, _) {
          t.set(z(e, _));
        },
        __wbg_stack_575c4e0918581b9c: function (t, e) {
          let _ = e.stack,
            o = At(_, r.__wbindgen_malloc, r.__wbindgen_realloc),
            i = v;
          (Ft().setInt32((t >>> 0) + 4, i, !0), Ft().setInt32((t >>> 0) + 0, o, !0));
        },
        __wbg_subarray_58f388a9247ac0bb: function (t, e, _) {
          return t.subarray(e >>> 0, _ >>> 0);
        },
        __wbg_subarray_5f379e2a5196a620: function (t, e, _) {
          return t.subarray(e >>> 0, _ >>> 0);
        },
        __wbg_subarray_7343a34544ab34ea: function (t, e, _) {
          return t.subarray(e >>> 0, _ >>> 0);
        },
        __wbindgen_generic_0000000000000001: function (t, e) {
          return F(t, e);
        },
        __wbindgen_init_externref_table: function () {
          let t = r.__wbindgen_externrefs;
          (t.set(0, void 0),
            t.set(1024, void 0),
            t.set(1025, null),
            t.set(1026, !0),
            t.set(1027, !1));
        },
      },
    };
  }
  var Et =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_decodedarray_free(n, 1)),
    Wt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_demosaicresult_free(n, 1)),
    Bt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_exrresult_free(n, 1)),
    Ct =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_exrzipplanjs_free(n, 1)),
    Pt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_f32rangeresult_free(n, 1)),
    Dt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_hdrresult_free(n, 1)),
    Gt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_hdrscanlineplanjs_free(n, 1)),
    Yt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_histogramresult_free(n, 1)),
    Vt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_imagestats_free(n, 1)),
    $t =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_jpegresult_free(n, 1)),
    Ht =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_labelresult_free(n, 1)),
    qt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_lowbitpngjs_free(n, 1)),
    Jt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_niftidataset_free(n, 1)),
    Xt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_numpydataset_free(n, 1)),
    Kt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_pngresult_free(n, 1)),
    Qt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_pngrgba8js_free(n, 1)),
    Zt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_psdcompositeplanjs_free(n, 1)),
    te =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_rawrangeresult_free(n, 1)),
    ee =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_rgbalayercompositor_free(n, 1)),
    re =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_stabilitycurveresult_free(n, 1)),
    ne =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tgaresult_free(n, 1)),
    _e =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tifffloatstripplanjs_free(n, 1)),
    oe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffpreviewinput_free(n, 1)),
    se =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffpreviewrangeresult_free(n, 1)),
    ie =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffregiondecoder_free(n, 1)),
    ae =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffregionjs_free(n, 1)),
    ce =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffresult_free(n, 1)),
    le =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffstripmetadatajs_free(n, 1));
  function S(n, t) {
    return ((n = n >>> 0), ue().subarray(n / 4, n / 4 + t));
  }
  function M(n, t) {
    return ((n = n >>> 0), be().subarray(n / 8, n / 8 + t));
  }
  function J(n, t) {
    return ((n = n >>> 0), Ne().subarray(n / 4, n / 4 + t));
  }
  function fe(n, t) {
    n = n >>> 0;
    let e = Ft(),
      _ = [];
    for (let o = n; o < n + 4 * t; o += 4) _.push(r.__wbindgen_externrefs.get(e.getUint32(o, !0)));
    return (r.__externref_drop_slice(n, t), _);
  }
  function zt(n, t) {
    return ((n = n >>> 0), he().subarray(n / 2, n / 2 + t));
  }
  function Y(n, t) {
    return ((n = n >>> 0), me().subarray(n / 4, n / 4 + t));
  }
  function z(n, t) {
    return ((n = n >>> 0), L().subarray(n / 1, n / 1 + t));
  }
  var N = null;
  function Ft() {
    return (
      (N === null ||
        N.buffer.detached === !0 ||
        (N.buffer.detached === void 0 && N.buffer !== r.memory.buffer)) &&
        (N = new DataView(r.memory.buffer)),
      N
    );
  }
  var W = null;
  function ue() {
    return ((W === null || W.byteLength === 0) && (W = new Float32Array(r.memory.buffer)), W);
  }
  var B = null;
  function be() {
    return ((B === null || B.byteLength === 0) && (B = new Float64Array(r.memory.buffer)), B);
  }
  var C = null;
  function Ne() {
    return ((C === null || C.byteLength === 0) && (C = new Int32Array(r.memory.buffer)), C);
  }
  function F(n, t) {
    return ((n = n >>> 0), Le(L().subarray(n, n + t)));
  }
  var P = null;
  function he() {
    return ((P === null || P.byteLength === 0) && (P = new Uint16Array(r.memory.buffer)), P);
  }
  var D = null;
  function me() {
    return ((D === null || D.byteLength === 0) && (D = new Uint32Array(r.memory.buffer)), D);
  }
  var G = null;
  function L() {
    return ((G === null || G.byteLength === 0) && (G = new Uint8Array(r.memory.buffer)), G);
  }
  function T(n, t) {
    let e = t(n.length * 2, 2) >>> 0;
    return (he().set(n, e / 2), (v = n.length), e);
  }
  function kt(n, t) {
    let e = t(n.length * 4, 4) >>> 0;
    return (me().set(n, e / 4), (v = n.length), e);
  }
  function U(n, t) {
    let e = t(n.length * 1, 1) >>> 0;
    return (L().set(n, e / 1), (v = n.length), e);
  }
  function R(n, t) {
    let e = t(n.length * 4, 4) >>> 0;
    return (ue().set(n, e / 4), (v = n.length), e);
  }
  function Te(n, t) {
    let e = t(n.length * 8, 8) >>> 0;
    return (be().set(n, e / 8), (v = n.length), e);
  }
  function At(n, t, e) {
    if (e === void 0) {
      let a = V.encode(n),
        c = t(a.length, 1) >>> 0;
      return (
        L()
          .subarray(c, c + a.length)
          .set(a),
        (v = a.length),
        c
      );
    }
    let _ = n.length,
      o = t(_, 1) >>> 0,
      i = L(),
      s = 0;
    for (; s < _; s++) {
      let a = n.charCodeAt(s);
      if (a > 127) break;
      i[o + s] = a;
    }
    if (s !== _) {
      (s !== 0 && (n = n.slice(s)), (o = e(o, _, (_ = s + n.length * 3), 1) >>> 0));
      let a = L().subarray(o + s, o + _),
        c = V.encodeInto(n, a);
      ((s += c.written), (o = e(o, _, s, 1) >>> 0));
    }
    return ((v = s), o);
  }
  function m(n) {
    let t = r.__wbindgen_externrefs.get(n);
    return (r.__externref_table_dealloc(n), t);
  }
  var X = new TextDecoder('utf-8', { ignoreBOM: !0 });
  X.decode();
  var Oe = 2146435072,
    jt = 0;
  function Le(n) {
    return (
      (jt += n.length),
      jt >= Oe && ((X = new TextDecoder('utf-8', { ignoreBOM: !0 })), X.decode(), (jt = n.length)),
      X.decode(n)
    );
  }
  var V = new TextEncoder();
  'encodeInto' in V ||
    (V.encodeInto = function (n, t) {
      let e = V.encode(n);
      return (t.set(e), { read: n.length, written: e.length });
    });
  var v = 0,
    Ee,
    We,
    r;
  function Be(n, t) {
    return (
      (We = n),
      (r = n.exports),
      (Ee = t),
      (N = null),
      (W = null),
      (B = null),
      (C = null),
      (P = null),
      (D = null),
      (G = null),
      r.__wbindgen_start(),
      r
    );
  }
  function ye(n) {
    if (r !== void 0) return r;
    n !== void 0 &&
      (Object.getPrototypeOf(n) === Object.prototype
        ? ({ module: n } = n)
        : console.warn(
            'using deprecated parameters for `initSync()`; pass a single object instead'
          ));
    let t = Ie();
    n instanceof WebAssembly.Module || (n = new WebAssembly.Module(n));
    let e = new WebAssembly.Instance(n, t);
    return Be(e, n);
  }
  function ve(n) {
    let t = 524288 / n.BYTES_PER_ELEMENT,
      e = n instanceof Float32Array ? 1 / 0 : n instanceof Uint16Array ? 65535 : 255,
      _ = 1 / 0,
      o = -1 / 0,
      i = 0;
    for (let s = 0; s < n.length; s += t) {
      let a = n.subarray(s, s + t),
        [c, f, l] = a instanceof Float32Array ? pe(a) : a instanceof Uint16Array ? ge(a) : de(a);
      if ((c < _ && (_ = c), f > o && (o = f), (i += l), _ === 0 && o === e)) break;
    }
    return { min: _, max: o, validCount: n.length - i, nonFiniteCount: i };
  }
  var St = !1;
  self.onmessage = n => {
    let t = n.data;
    if (t.type === 'init') {
      if (t.tiffWasmModule || t.tiffWasmBuffer)
        try {
          (ye({ module: t.tiffWasmModule || t.tiffWasmBuffer }), (St = !0));
        } catch {}
      self.postMessage({ type: 'ready' });
      return;
    }
    let { id: e, format: _, buffer: o, options: i } = t;
    try {
      let s =
        _ === 'tga'
          ? Lt(o)
          : _ === 'ppm'
            ? Nt(o, St ? we : void 0)
            : _ === 'npy'
              ? Tt(o, i?.computeStats ?? !0, i?.numpyDataset === !0, St ? ve : void 0)
              : _ === 'pfm'
                ? Ot(o)
                : null;
      if (!s) {
        self.postMessage({ id: e, ok: !1, error: 'fast path unsupported', buffer: o }, [o]);
        return;
      }
      let a = [s.data.buffer];
      (!o.detached && o !== s.data.buffer && a.push(o),
        self.postMessage({ id: e, ok: !0, result: s }, a));
    } catch (s) {
      let a = s?.sourceConsumed || o.detached,
        c = s instanceof Error ? s.message : String(s);
      a
        ? self.postMessage({ id: e, ok: !1, error: c })
        : self.postMessage({ id: e, ok: !1, error: c, buffer: o }, [o]);
    }
  };
})();
