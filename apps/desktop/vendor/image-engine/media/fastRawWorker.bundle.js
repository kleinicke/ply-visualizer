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
        .map(l => l.trim())
        .filter(Boolean)
        .map(l => (/^\d+$/.test(l) ? Number(l) : NaN));
    if (!s || !a || !a.every(l => Number.isSafeInteger(l) && l >= 0))
      throw new Error('Invalid NPY header');
    return /'fortran_order':\s*False\b/.test(i) ? { dtype: s, shape: a, dataOffset: _ + o } : null;
  }
  var We = 8 * 1024 * 1024;
  function Ut(n, t, e) {
    for (let o = 0; o < n.length; o += 524288) e(n.subarray(o, o + 524288), t);
  }
  var It = () => ({ min: 1 / 0, max: -1 / 0 });
  function je(n, t) {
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
    return e > _ ? It() : { min: e, max: _ };
  }
  function Fe(n, t) {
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
    return e > _ ? It() : { min: e, max: _ };
  }
  function ke(n, t) {
    let e = 1 / 0,
      _ = -1 / 0,
      o = t === void 0 ? NaN : t;
    for (let i = 0; i < n.length; i++) {
      let s = n[i];
      s - s === 0 && s !== o && (s < e && (e = s), s > _ && (_ = s));
    }
    return { min: e, max: _ };
  }
  function ze(n, t) {
    let e = 1 / 0,
      _ = -1 / 0;
    for (let o = 0; o < n.length; o++) {
      let i = n[o];
      i === i && i !== 1 / 0 && i !== -1 / 0 && i !== t && (i < e && (e = i), i > _ && (_ = i));
    }
    return { min: e, max: _ };
  }
  function Mt(n, t) {
    return n instanceof Uint16Array
      ? Fe(n, t)
      : n instanceof Uint8Array || n instanceof Uint8ClampedArray
        ? je(n, t)
        : n instanceof Float32Array
          ? ke(n, t)
          : ze(n, t);
  }
  var vt = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  function xt(n) {
    return n === 9 || n === 10 || n === 13 || n === 32;
  }
  function Ae(n) {
    let t = [],
      e = 0;
    for (; t.length < 4;) {
      for (; e < n.length;)
        if (n[e] === 35) for (; e < n.length && n[e] !== 10 && n[e] !== 13;) e++;
        else if (xt(n[e])) e++;
        else break;
      let _ = e;
      for (; e < n.length && !xt(n[e]) && n[e] !== 35;) e++;
      if (_ === e) throw new Error('Invalid NetPBM header');
      t.push(String.fromCharCode(...n.subarray(_, e)));
    }
    if (n[e] === 13 && n[e + 1] === 10) e += 2;
    else if (xt(n[e])) e++;
    else return null;
    return { tokens: t, rasterOffset: e };
  }
  function Dt(n, t) {
    if (!vt) return null;
    let e = performance.now(),
      _ = new Uint8Array(n);
    if (_.length < 2 || _[0] !== 80 || (_[1] !== 53 && _[1] !== 54)) return null;
    let o = Ae(_);
    if (!o) return null;
    let { tokens: i, rasterOffset: s } = o,
      [a, l, g, d] = i;
    if (a !== 'P5' && a !== 'P6') return null;
    let c = Number(l),
      p = Number(g),
      u = Number(d),
      j = a === 'P6' ? 3 : 1;
    if (
      !Number.isSafeInteger(c) ||
      c <= 0 ||
      !Number.isSafeInteger(p) ||
      p <= 0 ||
      !Number.isInteger(u) ||
      u < 1 ||
      u > 65535
    )
      throw new Error('Invalid NetPBM dimensions or maxval');
    let m = c * p * j,
      A = u > 255 ? 2 : 1,
      h = m * A;
    if (!Number.isSafeInteger(h) || s + h > n.byteLength)
      throw new Error('Insufficient data for binary PPM/PGM');
    let b;
    if (A === 1) b = _.subarray(s, s + h);
    else if (t) {
      let y = s % 2 === 0 ? s : 0;
      (y === 0 && _.copyWithin(0, s, s + h),
        Ut(_.subarray(y, y + h), 2, t),
        (b = new Uint16Array(n, y, m)));
    } else {
      let y = s % 4 === 0 ? s : 0;
      y === 0 && _.copyWithin(0, s, s + h);
      let F = new Uint32Array(n, y, Math.floor(h / 4));
      for (let v = 0; v < F.length; v++) {
        let U = F[v];
        F[v] = ((U & 16711935) << 8) | ((U & 4278255360) >>> 8);
      }
      if (((b = new Uint16Array(n, y, m)), (m & 1) !== 0)) {
        let v = m - 1,
          U = b[v];
        b[v] = ((U & 255) << 8) | (U >>> 8);
      }
    }
    return {
      width: c,
      height: p,
      channels: j,
      data: b,
      numericDomain: {
        bitsPerSample: u > 255 ? 16 : 8,
        sampleFormat: 1,
        typeMin: 0,
        typeMax: u,
        sourceNumericType: u > 255 ? 'uint16' : 'uint8',
      },
      stats: void 0,
      formatLabel: a === 'P6' ? 'PPM (Binary)' : 'PGM (Binary)',
      decodedWith: 'javascript-zero-copy (worker)',
      decodeTimings: [
        {
          name: t && A === 2 ? 'decode-ppm-wasm-swap' : 'decode-ppm-js-zero-copy',
          durationMs: performance.now() - e,
        },
      ],
    };
  }
  function Se(n, t, e) {
    let _ = 1 / 0,
      o = -1 / 0,
      i = 0,
      s = t === e,
      a = s ? n.length : Math.floor(n.length / t) * t;
    if (s)
      for (let g = 0; g < a; g++) {
        let d = n[g];
        if (!Number.isFinite(d)) {
          i++;
          continue;
        }
        (d < _ && (_ = d), d > o && (o = d));
      }
    else
      for (let g = 0; g < a; g += t)
        for (let d = 0; d < e; d++) {
          let c = n[g + d];
          if (!Number.isFinite(c)) {
            i++;
            continue;
          }
          (c < _ && (_ = c), c > o && (o = c));
        }
    let l = s ? a : (a / t) * e;
    return { min: _, max: o, validCount: l - i, nonFiniteCount: i };
  }
  function Tt(n, t = !0, e = !1, _) {
    if (!vt) return null;
    let o = performance.now();
    if (n.byteLength < 6 || new Uint8Array(n, 0, 6)[0] !== 147) return null;
    let i = Rt(n);
    if (!i || (i.shape.length !== 2 && i.shape.length !== 3)) return null;
    let { shape: s, dtype: a, dataOffset: l } = i;
    if (e && (s.length !== 2 || s.some(v => v === 0))) return null;
    let [g, d, c = 1] = s;
    if (c !== 1 && c !== 3 && c !== 4) return null;
    let p =
      a === '<f4' || a === '=f4'
        ? Float32Array
        : e && ['|u1', '<u1', '=u1'].includes(a)
          ? Uint8Array
          : e && (a === '<u2' || a === '=u2')
            ? Uint16Array
            : null;
    if (!p) return null;
    let u = d * g * c,
      j = p.BYTES_PER_ELEMENT;
    if (!Number.isSafeInteger(u) || l % j || l + u * j > n.byteLength) return null;
    let m = new p(n, l, u),
      A = typeof t == 'boolean' ? t : m instanceof Float32Array ? t.float : t.uint,
      h,
      b,
      y,
      F = A && c === 1 ? _ : void 0;
    if (A) {
      let v = F
        ? F(m)
        : m instanceof Float32Array
          ? Se(m, c, c >= 3 ? 3 : 1)
          : { ...Mt(m), validCount: u, nonFiniteCount: 0 };
      ((h = { min: v.min, max: v.max }), (b = v.validCount), (y = v.nonFiniteCount));
    }
    return {
      width: d,
      height: g,
      channels: c,
      data: m,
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
        bitsPerSample: j * 8,
        sampleFormat: j === 4 ? 3 : 1,
        typeMin: 0,
        typeMax: j === 4 ? 1 : j === 2 ? 65535 : 255,
        sourceNumericType: j === 4 ? 'float32' : j === 2 ? 'uint16' : 'uint8',
      },
      stats: h,
      validCount: b,
      nonFiniteCount: y,
      decodedWith: 'javascript-zero-copy (worker)',
      decodeTimings: [
        {
          name: F ? 'decode-npy-wasm-range' : 'decode-npy-js-zero-copy',
          durationMs: performance.now() - o,
        },
      ],
    };
  }
  function T(n, t) {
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
  function Et(n) {
    if (!vt) return null;
    let t = performance.now(),
      e = new Uint8Array(n),
      _ = { offset: 0 },
      o = T(e, _);
    for (; !o && _.offset < e.length;) o = T(e, _);
    if (o !== 'PF' && o !== 'Pf') return null;
    let i = T(e, _);
    for (; (!i || i.startsWith('#')) && _.offset < e.length;) i = T(e, _);
    let s = /^(\d+)\s+(\d+)$/.exec(i);
    if (!s) return null;
    let a = Number(s[1]),
      l = Number(s[2]),
      g = T(e, _);
    for (; (!g || g.startsWith('#')) && _.offset < e.length;) g = T(e, _);
    let d = Number(g);
    if (!Number.isFinite(d) || d >= 0) return null;
    let c = o === 'PF' ? 3 : 1,
      p = a * l * c,
      u = p * 4;
    if (!Number.isSafeInteger(p) || a < 1 || l < 1 || _.offset + u > e.length) return null;
    let j = _.offset % 4 === 0 ? _.offset : 0;
    j || e.copyWithin(0, _.offset, _.offset + u);
    let m = new Uint32Array(n, j, p),
      A = a * c;
    for (let h = 0, b = p - A; h < b; h += A, b -= A)
      for (let y = 0; y < A; y++) {
        let F = m[h + y];
        ((m[h + y] = m[b + y]), (m[b + y] = F));
      }
    return {
      width: a,
      height: l,
      channels: c,
      data: new Float32Array(n, j, p),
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
  var $ = class {
    _checkHeader() {
      let n = this.header;
      if (n.imageType === 0) throw Error('No data');
      if (n.hasColorMap) {
        if (n.colorMapLength > 256 || n.colorMapDepth !== 24 || n.colorMapType !== 1)
          throw Error('Invalid colormap for indexed type');
      } else if (n.colorMapType) throw Error('Why does the image contain a palette ?');
      if (!n.width || !n.height) throw Error('Invalid image size');
      if (n.pixelDepth !== 8 && n.pixelDepth !== 16 && n.pixelDepth !== 24 && n.pixelDepth !== 32)
        throw Error('Invalid pixel size "' + n.pixelDepth + '"');
    }
    _decodeRLE(n, t, e, _) {
      let o = new Uint8Array(_),
        i = new Uint8Array(e),
        s = 0;
      for (; s < _;) {
        let a = n[t++],
          l = 1 + (127 & a);
        if (128 & a) {
          for (let g = 0; g < e; ++g) i[g] = n[t + g];
          t += e;
          for (let g = 0; g < l; ++g) (o.set(i, s), (s += e));
        } else {
          l *= e;
          for (let g = 0; g < l; ++g) o[s + g] = n[t + g];
          ((s += l), (t += l));
        }
      }
      return o;
    }
    _getImageData8bits(n, t, e, _, o, i, s, a, l, g) {
      for (let d = 0, c = o; c !== s; c += i)
        for (let p = a; p !== g; p += l, d++) {
          let u = t[d];
          ((n[4 * (p + _ * c) + 3] = 255),
            (n[4 * (p + _ * c) + 2] = e[3 * u + 0]),
            (n[4 * (p + _ * c) + 1] = e[3 * u + 1]),
            (n[4 * (p + _ * c) + 0] = e[3 * u + 2]));
        }
      return n;
    }
    _getImageData16bits(n, t, e, _, o, i, s, a, l, g) {
      for (let d = 0, c = o; c !== s; c += i)
        for (let p = a; p !== g; p += l, d += 2) {
          let u = t[d + 0] | (t[d + 1] << 8);
          ((n[4 * (p + _ * c) + 0] = (31744 & u) >> 7),
            (n[4 * (p + _ * c) + 1] = (992 & u) >> 2),
            (n[4 * (p + _ * c) + 2] = (31 & u) >> 3),
            (n[4 * (p + _ * c) + 3] = 32768 & u ? 0 : 255));
        }
      return n;
    }
    _getImageData24bits(n, t, e, _, o, i, s, a, l, g) {
      for (let d = 0, c = o; c !== s; c += i)
        for (let p = a; p !== g; p += l, d += 3)
          ((n[4 * (p + _ * c) + 3] = 255),
            (n[4 * (p + _ * c) + 2] = t[d + 0]),
            (n[4 * (p + _ * c) + 1] = t[d + 1]),
            (n[4 * (p + _ * c) + 0] = t[d + 2]));
      return n;
    }
    _getImageData32bits(n, t, e, _, o, i, s, a, l, g) {
      for (let d = 0, c = o; c !== s; c += i)
        for (let p = a; p !== g; p += l, d += 4)
          ((n[4 * (p + _ * c) + 2] = t[d + 0]),
            (n[4 * (p + _ * c) + 1] = t[d + 1]),
            (n[4 * (p + _ * c) + 0] = t[d + 2]),
            (n[4 * (p + _ * c) + 3] = t[d + 3]));
      return n;
    }
    _getImageDataGrey8bits(n, t, e, _, o, i, s, a, l, g) {
      for (let d = 0, c = o; c !== s; c += i)
        for (let p = a; p !== g; p += l, d++) {
          let u = t[d];
          ((n[4 * (p + _ * c) + 0] = u),
            (n[4 * (p + _ * c) + 1] = u),
            (n[4 * (p + _ * c) + 2] = u),
            (n[4 * (p + _ * c) + 3] = 255));
        }
      return n;
    }
    _getImageDataGrey16bits(n, t, e, _, o, i, s, a, l, g) {
      for (let d = 0, c = o; c !== s; c += i)
        for (let p = a; p !== g; p += l, d += 2)
          ((n[4 * (p + _ * c) + 0] = t[d + 0]),
            (n[4 * (p + _ * c) + 1] = t[d + 0]),
            (n[4 * (p + _ * c) + 2] = t[d + 0]),
            (n[4 * (p + _ * c) + 3] = t[d + 1]));
      return n;
    }
    open(n, t) {
      let e = new XMLHttpRequest();
      ((e.responseType = 'arraybuffer'),
        e.open('GET', n, !0),
        (e.onload = () => {
          e.status === 200 && (this.load(new Uint8Array(e.response)), t && t());
        }),
        e.send(null));
    }
    load(n) {
      let t = 0;
      if (n.length < 18) throw Error('Not enough data to contain header');
      let e = {
        idLength: n[t++],
        colorMapType: n[t++],
        imageType: n[t++],
        colorMapIndex: n[t++] | (n[t++] << 8),
        colorMapLength: n[t++] | (n[t++] << 8),
        colorMapDepth: n[t++],
        offsetX: n[t++] | (n[t++] << 8),
        offsetY: n[t++] | (n[t++] << 8),
        width: n[t++] | (n[t++] << 8),
        height: n[t++] | (n[t++] << 8),
        pixelDepth: n[t++],
        flags: n[t++],
      };
      if (
        ((e.hasEncoding = e.imageType === 9 || e.imageType === 10 || e.imageType === 11),
        (e.hasColorMap = e.imageType === 9 || e.imageType === 1),
        (e.isGreyColor = e.imageType === 11 || e.imageType === 3),
        (this.header = e),
        this._checkHeader(),
        (t += e.idLength) >= n.length)
      )
        throw Error('No data');
      if (e.hasColorMap) {
        let s = e.colorMapLength * (e.colorMapDepth >> 3);
        ((this.palette = n.subarray(t, t + s)), (t += s));
      }
      let _ = e.pixelDepth >> 3,
        o = e.width * e.height,
        i = o * _;
      e.hasEncoding
        ? (this.imageData = this._decodeRLE(n, t, _, i))
        : (this.imageData = n.subarray(t, t + (e.hasColorMap ? o : i)));
    }
    getImageData(n) {
      let { width: t, height: e, flags: _, pixelDepth: o, isGreyColor: i } = this.header,
        s = (_ & 48) >> 4,
        a,
        l,
        g,
        d,
        c,
        p,
        u;
      switch (
        (n ||
          (n = document
            ? document.createElement('canvas').getContext('2d').createImageData(t, e)
            : { width: t, height: e, data: new Uint8ClampedArray(t * e * 4) }),
        s === 2 || s === 3 ? ((d = 0), (c = 1), (p = e)) : ((d = e - 1), (c = -1), (p = -1)),
        s === 2 || s === 0 ? ((a = 0), (l = 1), (g = t)) : ((a = t - 1), (l = -1), (g = -1)),
        o)
      ) {
        case 8:
          u = i ? this._getImageDataGrey8bits : this._getImageData8bits;
          break;
        case 16:
          u = i ? this._getImageDataGrey16bits : this._getImageData16bits;
          break;
        case 24:
          u = this._getImageData24bits;
          break;
        case 32:
          u = this._getImageData32bits;
      }
      return (u.call(this, n.data, this.imageData, this.palette, t, d, c, p, a, l, g), n);
    }
    getCanvas() {
      let { width: n, height: t } = this.header,
        e = document.createElement('canvas'),
        _ = e.getContext('2d'),
        o = _.createImageData(n, t);
      return ((e.width = n), (e.height = t), _.putImageData(this.getImageData(o), 0, 0), e);
    }
    getDataURL(n) {
      return this.getCanvas().toDataURL(n || 'image/png');
    }
  };
  var Re = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  function Ue(n, t, e) {
    let { width: _, height: o, pixelDepth: i, isGreyColor: s, hasColorMap: a } = n,
      l = (n.flags & 48) >> 4;
    if (!Re || a || l === 1 || l === 3) return !1;
    let g = i >> 3;
    if (!(s ? i === 8 : i === 24 || i === 32) || e.length !== _ * o * 4 || e.byteOffset % 4 !== 0)
      return !1;
    let c = _ * g;
    if (t.length < c * o) return !1;
    let p = new Uint32Array(e.buffer, e.byteOffset, _ * o),
      u = new DataView(t.buffer, t.byteOffset, t.byteLength),
      j = l === 2;
    for (let m = 0; m < o; m++) {
      let A = j ? m : o - 1 - m,
        h = m * c,
        b = A * _,
        y = b + _;
      if (i === 24) {
        let F = b + (_ & -4);
        for (; b < F; b += 4, h += 12) {
          let v = u.getUint32(h, !0),
            U = u.getUint32(h + 4, !0),
            q = u.getUint32(h + 8, !0);
          ((p[b] = 4278190080 | ((v & 255) << 16) | (v & 65280) | ((v >>> 16) & 255)),
            (p[b + 1] = 4278190080 | ((v >>> 24) << 16) | ((U & 255) << 8) | ((U >>> 8) & 255)),
            (p[b + 2] = 4278190080 | (((U >>> 16) & 255) << 16) | ((U >>> 24) << 8) | (q & 255)),
            (p[b + 3] = 4278190080 | ((q & 65280) << 8) | ((q >>> 8) & 65280) | (q >>> 24)));
        }
        for (; b < y; b++, h += 3) p[b] = 4278190080 | (t[h] << 16) | (t[h + 1] << 8) | t[h + 2];
      } else if (i === 32)
        for (; b < y; b++, h += 4) {
          let F = u.getUint32(h, !0);
          p[b] = (F & 4278255360) | ((F & 255) << 16) | ((F >>> 16) & 255);
        }
      else for (; b < y; b++, h++) p[b] = 4278190080 | (t[h] * 65793);
    }
    return !0;
  }
  function Nt(n) {
    let t = new $();
    t.load(new Uint8Array(n));
    let { width: e, height: _, pixelDepth: o, isGreyColor: i, hasEncoding: s } = t.header,
      a = new Uint8ClampedArray(e * _ * 4);
    return (
      Ue(t.header, t.imageData, a) || t.getImageData({ width: e, height: _, data: a }),
      { width: e, height: _, data: a, originalBitDepth: o, originalIsGrey: i, hasEncoding: s }
    );
  }
  var Oe = {},
    r,
    L = null;
  function E() {
    return ((L === null || L.byteLength === 0) && (L = new Uint8Array(r.memory.buffer)), L);
  }
  function k(n, t) {
    return ((n = n >>> 0), E().subarray(n / 1, n / 1 + t));
  }
  var J = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 });
  J.decode();
  var Ie = 2146435072,
    jt = 0;
  function Me(n, t) {
    return (
      (jt += t),
      jt >= Ie &&
        ((J = new TextDecoder('utf-8', { ignoreBOM: !0, fatal: !0 })), J.decode(), (jt = t)),
      J.decode(E().subarray(n, n + t))
    );
  }
  function x(n, t) {
    return ((n = n >>> 0), Me(n, t));
  }
  var O = null;
  function pe() {
    return ((O === null || O.byteLength === 0) && (O = new Uint16Array(r.memory.buffer)), O);
  }
  function zt(n, t) {
    return ((n = n >>> 0), pe().subarray(n / 2, n / 2 + t));
  }
  var W = null;
  function ge() {
    return ((W === null || W.byteLength === 0) && (W = new Float32Array(r.memory.buffer)), W);
  }
  function z(n, t) {
    return ((n = n >>> 0), ge().subarray(n / 4, n / 4 + t));
  }
  var w = 0,
    G = new TextEncoder();
  'encodeInto' in G ||
    (G.encodeInto = function (n, t) {
      let e = G.encode(n);
      return (t.set(e), { read: n.length, written: e.length });
    });
  function At(n, t, e) {
    if (e === void 0) {
      let a = G.encode(n),
        l = t(a.length, 1) >>> 0;
      return (
        E()
          .subarray(l, l + a.length)
          .set(a),
        (w = a.length),
        l
      );
    }
    let _ = n.length,
      o = t(_, 1) >>> 0,
      i = E(),
      s = 0;
    for (; s < _; s++) {
      let a = n.charCodeAt(s);
      if (a > 127) break;
      i[o + s] = a;
    }
    if (s !== _) {
      (s !== 0 && (n = n.slice(s)), (o = e(o, _, (_ = s + n.length * 3), 1) >>> 0));
      let a = E().subarray(o + s, o + _),
        l = G.encodeInto(n, a);
      ((s += l.written), (o = e(o, _, s, 1) >>> 0));
    }
    return ((w = s), o);
  }
  var M = null;
  function Ft() {
    return (
      (M === null ||
        M.buffer.detached === !0 ||
        (M.buffer.detached === void 0 && M.buffer !== r.memory.buffer)) &&
        (M = new DataView(r.memory.buffer)),
      M
    );
  }
  function S(n, t) {
    let e = t(n.length * 4, 4) >>> 0;
    return (ge().set(n, e / 4), (w = n.length), e);
  }
  var C = null;
  function de() {
    return ((C === null || C.byteLength === 0) && (C = new Float64Array(r.memory.buffer)), C);
  }
  function I(n, t) {
    return ((n = n >>> 0), de().subarray(n / 8, n / 8 + t));
  }
  function fe(n) {
    let t = S(n, r.__wbindgen_malloc),
      e = w,
      _ = r.scalar_range_f32(t, e);
    var o = I(_[0], _[1]).slice();
    return (r.__wbindgen_free(_[0], _[1] * 8, 8), o);
  }
  function D(n, t) {
    let e = t(n.length * 2, 2) >>> 0;
    return (pe().set(n, e / 2), (w = n.length), e);
  }
  function we(n) {
    let t = D(n, r.__wbindgen_malloc),
      e = w,
      _ = r.scalar_range_u16(t, e);
    var o = I(_[0], _[1]).slice();
    return (r.__wbindgen_free(_[0], _[1] * 8, 8), o);
  }
  function f(n) {
    let t = r.__wbindgen_externrefs.get(n);
    return (r.__externref_table_dealloc(n), t);
  }
  function R(n, t) {
    let e = t(n.length * 1, 1) >>> 0;
    return (E().set(n, e / 1), (w = n.length), e);
  }
  function ue(n) {
    let t = R(n, r.__wbindgen_malloc),
      e = w,
      _ = r.scalar_range_u8(t, e);
    var o = I(_[0], _[1]).slice();
    return (r.__wbindgen_free(_[0], _[1] * 8, 8), o);
  }
  var P = null;
  function be() {
    return ((P === null || P.byteLength === 0) && (P = new Uint32Array(r.memory.buffer)), P);
  }
  function kt(n, t) {
    let e = t(n.length * 4, 4) >>> 0;
    return (be().set(n, e / 4), (w = n.length), e);
  }
  function De(n, t) {
    let e = t(n.length * 8, 8) >>> 0;
    return (de().set(n, e / 8), (w = n.length), e);
  }
  function he(n, t) {
    var e = R(n, r.__wbindgen_malloc),
      _ = w;
    r.swap_sample_bytes(e, _, n, t);
  }
  function K(n, t) {
    return ((n = n >>> 0), be().subarray(n / 4, n / 4 + t));
  }
  var B = null;
  function Te() {
    return ((B === null || B.byteLength === 0) && (B = new Int32Array(r.memory.buffer)), B);
  }
  function Y(n, t) {
    return ((n = n >>> 0), Te().subarray(n / 4, n / 4 + t));
  }
  function Lt(n, t) {
    n = n >>> 0;
    let e = Ft(),
      _ = [];
    for (let o = n; o < n + 4 * t; o += 4) _.push(r.__wbindgen_externrefs.get(e.getUint32(o, !0)));
    return (r.__externref_drop_slice(n, t), _);
  }
  var Ot =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_decodedarray_free(n >>> 0, 1)),
    N = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Ot.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ot.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_decodedarray_free(t, 0);
      }
      get sample_kind() {
        return r.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
      }
      get valid_count() {
        return r.decodedarray_valid_count(this.__wbg_ptr);
      }
      discard_data() {
        r.decodedarray_discard_data(this.__wbg_ptr);
      }
      get format_label() {
        let t, e;
        try {
          let _ = r.decodedarray_format_label(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get metadata_json() {
        let t, e;
        try {
          let _ = r.decodedarray_metadata_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get sample_format() {
        return r.decodedarray_sample_format(this.__wbg_ptr) >>> 0;
      }
      get bits_per_sample() {
        return r.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
      }
      take_data_as_u8() {
        let t = r.decodedarray_take_data_as_u8(this.__wbg_ptr);
        if (t[3]) throw f(t[2]);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get can_reuse_source() {
        return r.decodedarray_can_reuse_source(this.__wbg_ptr) !== 0;
      }
      get non_finite_count() {
        return r.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      take_data_as_f32() {
        let t = r.decodedarray_take_data_as_f32(this.__wbg_ptr);
        if (t[3]) throw f(t[2]);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_data_as_u16() {
        let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
        if (t[3]) throw f(t[2]);
        var e = zt(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
      }
      get source_data_offset() {
        return r.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
      }
      get source_numeric_type() {
        let t, e;
        try {
          let _ = r.decodedarray_source_numeric_type(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      copy_data_as_u8_into(t) {
        let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
        if (e[1]) throw f(e[0]);
      }
      copy_data_as_f32_into(t) {
        let e = r.decodedarray_copy_data_as_f32_into(this.__wbg_ptr, t);
        if (e[1]) throw f(e[0]);
      }
      copy_data_as_u16_into(t) {
        let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
        if (e[1]) throw f(e[0]);
      }
      get width() {
        return r.decodedarray_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return r.decodedarray_channels(this.__wbg_ptr) >>> 0;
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
      get type_max() {
        return r.decodedarray_type_max(this.__wbg_ptr);
      }
      get type_min() {
        return r.decodedarray_type_min(this.__wbg_ptr);
      }
    };
  Symbol.dispose && (N.prototype[Symbol.dispose] = N.prototype.free);
  var Wt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_demosaicresult_free(n >>> 0, 1)),
    Q = class n {
      static __wrap(t) {
        t = t >>> 0;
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
      get width() {
        return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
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
      get channels() {
        return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
      take_data() {
        let t = r.demosaicresult_take_data(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (Q.prototype[Symbol.dispose] = Q.prototype.free);
  var Ct =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_exrresult_free(n >>> 0, 1)),
    Z = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Ct.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ct.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_exrresult_free(t, 0);
      }
      get all_tags_json() {
        let t, e;
        try {
          let _ = r.exrresult_all_tags_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get timing_pack_ms() {
        return r.decodedarray_type_max(this.__wbg_ptr);
      }
      get timing_read_ms() {
        return r.decodedarray_type_min(this.__wbg_ptr);
      }
      get timing_total_ms() {
        return r.decodedarray_data_min(this.__wbg_ptr);
      }
      take_data_as_f32() {
        let t = r.exrresult_take_data_as_f32(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get channel_names_csv() {
        let t, e;
        try {
          let _ = r.exrresult_channel_names_csv(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get displayed_channels_csv() {
        let t, e;
        try {
          let _ = r.exrresult_displayed_channels_csv(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get width() {
        return r.exrresult_width(this.__wbg_ptr) >>> 0;
      }
      get format() {
        return r.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.exrresult_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return r.decodedarray_width(this.__wbg_ptr) >>> 0;
      }
      get data_max() {
        return r.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      get data_min() {
        return r.decodedarray_data_max(this.__wbg_ptr);
      }
      get data_type() {
        return r.decodedarray_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (Z.prototype[Symbol.dispose] = Z.prototype.free);
  var Pt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_exrzipplanjs_free(n >>> 0, 1)),
    tt = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Pt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Pt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_exrzipplanjs_free(t, 0);
      }
      get channel_name() {
        let t, e;
        try {
          let _ = r.exrzipplanjs_channel_name(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get all_tags_json() {
        let t, e;
        try {
          let _ = r.exrzipplanjs_all_tags_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get channel_kinds() {
        let t = r.exrzipplanjs_channel_kinds(this.__wbg_ptr);
        var e = K(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get channel_names() {
        let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
        var e = Lt(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get y_coordinates() {
        let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
        var e = Y(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get displayed_names() {
        let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
        var e = Lt(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_compressed() {
        let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get width() {
        return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get counts() {
        let t = r.exrzipplanjs_counts(this.__wbg_ptr);
        var e = K(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get data_y() {
        return r.exrzipplanjs_data_y(this.__wbg_ptr);
      }
      get height() {
        return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
      }
      get selection() {
        let t = r.exrzipplanjs_selection(this.__wbg_ptr);
        var e = Y(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (tt.prototype[Symbol.dispose] = tt.prototype.free);
  var Bt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_f32rangeresult_free(n >>> 0, 1)),
    et = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Bt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Bt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_f32rangeresult_free(t, 0);
      }
      get max() {
        return r.decodedarray_type_max(this.__wbg_ptr);
      }
      get min() {
        return r.decodedarray_type_min(this.__wbg_ptr);
      }
      take_data() {
        let t = r.f32rangeresult_take_data(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (et.prototype[Symbol.dispose] = et.prototype.free);
  var Gt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_hdrresult_free(n >>> 0, 1)),
    rt = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Gt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Gt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_hdrresult_free(t, 0);
      }
      get all_tags_json() {
        let t, e;
        try {
          let _ = r.hdrresult_all_tags_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      take_data_as_f32() {
        let t = r.hdrresult_take_data_as_f32(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_metadata_as_f64() {
        let t = r.hdrresult_take_metadata_as_f64(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get channels() {
        return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (rt.prototype[Symbol.dispose] = rt.prototype.free);
  var Yt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_hdrscanlineplanjs_free(n >>> 0, 1)),
    nt = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Yt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Yt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_hdrscanlineplanjs_free(t, 0);
      }
      get all_tags_json() {
        let t, e;
        try {
          let _ = r.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get gamma() {
        return r.hdrscanlineplanjs_gamma(this.__wbg_ptr);
      }
      get width() {
        return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
      }
      get offsets() {
        let t = r.hdrscanlineplanjs_offsets(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get exposure() {
        return r.demosaicresult_gain_b(this.__wbg_ptr);
      }
    };
  Symbol.dispose && (nt.prototype[Symbol.dispose] = nt.prototype.free);
  var Vt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_histogramresult_free(n >>> 0, 1)),
    _t = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Vt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Vt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_histogramresult_free(t, 0);
      }
      get non_finite_count() {
        return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get max() {
        return r.decodedarray_type_max(this.__wbg_ptr);
      }
      get min() {
        return r.decodedarray_type_min(this.__wbg_ptr);
      }
      get total() {
        return r.histogramresult_total(this.__wbg_ptr) >>> 0;
      }
      get counts() {
        let t = r.histogramresult_counts(this.__wbg_ptr);
        var e = Y(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (_t.prototype[Symbol.dispose] = _t.prototype.free);
  var Ht =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_imagestats_free(n >>> 0, 1)),
    ot = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Ht.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Ht.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_imagestats_free(t, 0);
      }
      get total_count() {
        return r.imagestats_total_count(this.__wbg_ptr);
      }
      get valid_count() {
        return r.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      get non_finite_count() {
        return r.decodedarray_valid_count(this.__wbg_ptr);
      }
      get max() {
        return r.decodedarray_type_max(this.__wbg_ptr);
      }
      get min() {
        return r.decodedarray_type_min(this.__wbg_ptr);
      }
      get std() {
        return r.decodedarray_data_max(this.__wbg_ptr);
      }
      get mean() {
        return r.decodedarray_data_min(this.__wbg_ptr);
      }
    };
  Symbol.dispose && (ot.prototype[Symbol.dispose] = ot.prototype.free);
  var Xt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_jpegresult_free(n >>> 0, 1)),
    st = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Xt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Xt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_jpegresult_free(t, 0);
      }
      take_data_as_u8() {
        let t = r.jpegresult_take_data_as_u8(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get width() {
        return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (st.prototype[Symbol.dispose] = st.prototype.free);
  var qt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_labelresult_free(n >>> 0, 1)),
    it = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), qt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), qt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_labelresult_free(t, 0);
      }
      take_labels_as_i32() {
        let t = r.labelresult_take_labels_as_i32(this.__wbg_ptr);
        if (t[3]) throw f(t[2]);
        var e = Y(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get count() {
        return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (it.prototype[Symbol.dispose] = it.prototype.free);
  var $t =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_lowbitpngjs_free(n >>> 0, 1)),
    at = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), $t.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), $t.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_lowbitpngjs_free(t, 0);
      }
      get width() {
        return r.__wbg_get_lowbitpngjs_width(this.__wbg_ptr) >>> 0;
      }
      set width(t) {
        r.__wbg_set_lowbitpngjs_width(this.__wbg_ptr, t);
      }
      get height() {
        return r.__wbg_get_lowbitpngjs_height(this.__wbg_ptr) >>> 0;
      }
      set height(t) {
        r.__wbg_set_lowbitpngjs_height(this.__wbg_ptr, t);
      }
      get bit_depth() {
        return r.__wbg_get_lowbitpngjs_bit_depth(this.__wbg_ptr) >>> 0;
      }
      set bit_depth(t) {
        r.__wbg_set_lowbitpngjs_bit_depth(this.__wbg_ptr, t);
      }
      get color_type() {
        return r.__wbg_get_lowbitpngjs_color_type(this.__wbg_ptr) >>> 0;
      }
      set color_type(t) {
        r.__wbg_set_lowbitpngjs_color_type(this.__wbg_ptr, t);
      }
      take_data() {
        let t = r.lowbitpngjs_take_data(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
    };
  Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
  var Jt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_niftidataset_free(n >>> 0, 1)),
    ct = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Jt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_niftidataset_free(t, 0);
      }
      constructor(t) {
        let e = R(t, r.__wbindgen_malloc),
          _ = w,
          o = r.niftidataset_new(e, _);
        if (o[2]) throw f(o[1]);
        return ((this.__wbg_ptr = o[0] >>> 0), Jt.register(this, this.__wbg_ptr, this), this);
      }
      decode(t) {
        let e = At(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
          _ = w,
          o = r.niftidataset_decode(this.__wbg_ptr, e, _);
        if (o[2]) throw f(o[1]);
        return N.__wrap(o[0]);
      }
    };
  Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
  var Kt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_numpydataset_free(n >>> 0, 1)),
    lt = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Kt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_numpydataset_free(t, 0);
      }
      constructor(t) {
        let e = R(t, r.__wbindgen_malloc),
          _ = w,
          o = r.numpydataset_new(e, _);
        if (o[2]) throw f(o[1]);
        return ((this.__wbg_ptr = o[0] >>> 0), Kt.register(this, this.__wbg_ptr, this), this);
      }
      decode(t) {
        let e = At(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
          _ = w,
          o = r.numpydataset_decode(this.__wbg_ptr, e, _);
        if (o[2]) throw f(o[1]);
        return N.__wrap(o[0]);
      }
    };
  Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
  var Qt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_pngresult_free(n >>> 0, 1)),
    pt = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Qt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Qt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_pngresult_free(t, 0);
      }
      get color_type() {
        return r.decodedarray_width(this.__wbg_ptr) >>> 0;
      }
      get timing_total_ms() {
        return r.decodedarray_data_max(this.__wbg_ptr);
      }
      take_data_as_u16() {
        let t = r.pngresult_take_data_as_u16(this.__wbg_ptr);
        var e = zt(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
      }
      get timing_decode_ms() {
        return r.decodedarray_type_max(this.__wbg_ptr);
      }
      get timing_convert_ms() {
        return r.decodedarray_data_min(this.__wbg_ptr);
      }
      get timing_read_info_ms() {
        return r.decodedarray_type_min(this.__wbg_ptr);
      }
      get width() {
        return r.pngresult_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return r.exrresult_width(this.__wbg_ptr) >>> 0;
      }
      get bit_depth() {
        return r.exrresult_height(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
  var Zt =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_pngrgba8js_free(n >>> 0, 1)),
    gt = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), Zt.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), Zt.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_pngrgba8js_free(t, 0);
      }
      get width() {
        return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      take_data() {
        let t = r.pngrgba8js_take_data(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
    };
  Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
  var te =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_psdcompositeplanjs_free(n >>> 0, 1)),
    dt = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), te.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), te.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_psdcompositeplanjs_free(t, 0);
      }
      get row_counts() {
        let t = r.psdcompositeplanjs_row_counts(this.__wbg_ptr);
        var e = K(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get compression() {
        return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
      }
      get row_offsets() {
        let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get global_alpha() {
        return r.psdcompositeplanjs_global_alpha(this.__wbg_ptr) !== 0;
      }
      get width() {
        return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get targets() {
        let t = r.psdcompositeplanjs_targets(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get grayscale() {
        return r.psdcompositeplanjs_grayscale(this.__wbg_ptr) !== 0;
      }
    };
  Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
  var ee =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_rawrangeresult_free(n >>> 0, 1)),
    ft = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), ee.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), ee.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_rawrangeresult_free(t, 0);
      }
      take_planes() {
        let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get max() {
        return r.rawrangeresult_max(this.__wbg_ptr);
      }
      get min() {
        return r.rawrangeresult_min(this.__wbg_ptr);
      }
      get has_range() {
        return r.rawrangeresult_has_range(this.__wbg_ptr) !== 0;
      }
      take_data() {
        let t = r.rawrangeresult_take_data(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
    };
  Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
  var re =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_rgbalayercompositor_free(n >>> 0, 1)),
    wt = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), re.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_rgbalayercompositor_free(t, 0);
      }
      get covered_count() {
        return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
      }
      add_channels_i8(t, e, _, o, i, s, a, l, g) {
        let d = R(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      add_channels_u8(t, e, _, o, i, s, a, l, g) {
        let d = R(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      finish_isolated(t, e) {
        let _ = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
        if (_[1]) throw f(_[0]);
      }
      add_channels_f32(t, e, _, o, i, s, a, l, g) {
        let d = S(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      add_channels_f64(t, e, _, o, i, s, a, l, g) {
        let d = De(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      add_channels_i16(t, e, _, o, i, s, a, l, g) {
        let d = D(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      add_channels_i32(t, e, _, o, i, s, a, l, g) {
        let d = kt(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      add_channels_u16(t, e, _, o, i, s, a, l, g) {
        let d = D(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      add_channels_u32(t, e, _, o, i, s, a, l, g) {
        let d = kt(t, r.__wbindgen_malloc),
          c = w,
          p = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, d, c, e, _, o, i, s, a, l, g);
        if (p[1]) throw f(p[0]);
      }
      begin_isolated_u8(t, e, _, o, i) {
        let s = R(t, r.__wbindgen_malloc),
          a = w,
          l = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, s, a, e, _, o, i);
        if (l[1]) throw f(l[0]);
      }
      begin_isolated_f32(t, e, _, o, i, s) {
        let a = S(t, r.__wbindgen_malloc),
          l = w,
          g = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, a, l, e, _, o, i, s);
        if (g[1]) throw f(g[0]);
      }
      begin_isolated_u16(t, e, _, o, i, s) {
        let a = D(t, r.__wbindgen_malloc),
          l = w,
          g = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, a, l, e, _, o, i, s);
        if (g[1]) throw f(g[0]);
      }
      isolated_apply_hue(t, e, _, o, i) {
        let s = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, _, o, i);
        if (s[1]) throw f(s[0]);
      }
      isolated_apply_lut(t, e) {
        let _ = S(t, r.__wbindgen_malloc),
          o = w,
          i = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, _, o, e);
        if (i[1]) throw f(i[0]);
      }
      isolated_apply_direct(t, e, _) {
        let o = S(e, r.__wbindgen_malloc),
          i = w,
          s = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, t, o, i, _);
        if (s[1]) throw f(s[0]);
      }
      take_data_as_channels(t) {
        let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
        if (e[3]) throw f(e[2]);
        var _ = z(e[0], e[1]).slice();
        return (r.__wbindgen_free(e[0], e[1] * 4, 4), _);
      }
      take_isolated_surface() {
        let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
        if (t[3]) throw f(t[2]);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      isolated_add_f32_surface(t, e, _, o) {
        let i = S(t, r.__wbindgen_malloc),
          s = w,
          a = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, i, s, e, _, o);
        if (a[1]) throw f(a[0]);
      }
      add_arithmetic_f32_surface(t, e, _, o) {
        let i = S(t, r.__wbindgen_malloc),
          s = w,
          a = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, i, s, e, _, o);
        if (a[1]) throw f(a[0]);
      }
      isolated_apply_alpha_mask_u8(t, e, _, o, i, s, a, l) {
        let g = R(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
            this.__wbg_ptr,
            g,
            d,
            e,
            _,
            o,
            i,
            s,
            a,
            l
          );
        if (c[1]) throw f(c[0]);
      }
      isolated_apply_selective_hue(t, e) {
        let _ = S(t, r.__wbindgen_malloc),
          o = w,
          i = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, _, o, e);
        if (i[1]) throw f(i[0]);
      }
      isolated_apply_alpha_mask_f32(t, e, _, o, i, s, a, l) {
        let g = S(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
            this.__wbg_ptr,
            g,
            d,
            e,
            _,
            o,
            i,
            s,
            a,
            l
          );
        if (c[1]) throw f(c[0]);
      }
      isolated_apply_alpha_mask_u16(t, e, _, o, i, s, a, l) {
        let g = D(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
            this.__wbg_ptr,
            g,
            d,
            e,
            _,
            o,
            i,
            s,
            a,
            l
          );
        if (c[1]) throw f(c[0]);
      }
      isolated_begin_masked_adjustment() {
        let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
        if (t[1]) throw f(t[0]);
      }
      apply_brightness_mask_f32_surface(t, e, _, o) {
        let i = S(t, r.__wbindgen_malloc),
          s = w,
          a = r.rgbalayercompositor_apply_brightness_mask_f32_surface(
            this.__wbg_ptr,
            i,
            s,
            e,
            _,
            o
          );
        if (a[1]) throw f(a[0]);
      }
      isolated_add_arithmetic_f32_surface(t, e, _, o) {
        let i = S(t, r.__wbindgen_malloc),
          s = w,
          a = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(
            this.__wbg_ptr,
            i,
            s,
            e,
            _,
            o
          );
        if (a[1]) throw f(a[0]);
      }
      isolated_finish_masked_adjustment_u8(t, e, _, o, i, s, a, l) {
        let g = R(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
            this.__wbg_ptr,
            g,
            d,
            e,
            _,
            o,
            i,
            s,
            a,
            l
          );
        if (c[1]) throw f(c[0]);
      }
      isolated_finish_masked_adjustment_f32(t, e, _, o, i, s, a, l) {
        let g = S(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
            this.__wbg_ptr,
            g,
            d,
            e,
            _,
            o,
            i,
            s,
            a,
            l
          );
        if (c[1]) throw f(c[0]);
      }
      isolated_finish_masked_adjustment_u16(t, e, _, o, i, s, a, l) {
        let g = D(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
            this.__wbg_ptr,
            g,
            d,
            e,
            _,
            o,
            i,
            s,
            a,
            l
          );
        if (c[1]) throw f(c[0]);
      }
      constructor(t, e, _) {
        let o = r.rgbalayercompositor_new(t, e, _);
        if (o[2]) throw f(o[1]);
        return ((this.__wbg_ptr = o[0] >>> 0), re.register(this, this.__wbg_ptr, this), this);
      }
      add_u8(t, e, _, o, i, s, a) {
        let l = R(t, r.__wbindgen_malloc),
          g = w,
          d = r.rgbalayercompositor_add_u8(this.__wbg_ptr, l, g, e, _, o, i, s, a);
        if (d[1]) throw f(d[0]);
      }
      add_f32(t, e, _, o, i, s, a, l) {
        let g = S(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_add_f32(this.__wbg_ptr, g, d, e, _, o, i, s, a, l);
        if (c[1]) throw f(c[0]);
      }
      add_u16(t, e, _, o, i, s, a, l) {
        let g = D(t, r.__wbindgen_malloc),
          d = w,
          c = r.rgbalayercompositor_add_u16(this.__wbg_ptr, g, d, e, _, o, i, s, a, l);
        if (c[1]) throw f(c[0]);
      }
      get max_value() {
        return r.rgbalayercompositor_max_value(this.__wbg_ptr);
      }
      get min_value() {
        return r.rgbalayercompositor_min_value(this.__wbg_ptr);
      }
      take_data() {
        let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
  var ne =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_stabilitycurveresult_free(n >>> 0, 1)),
    ut = class n {
      static __wrap(t) {
        t = t >>> 0;
        let e = Object.create(n.prototype);
        return ((e.__wbg_ptr = t), ne.register(e, e.__wbg_ptr, e), e);
      }
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), ne.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_stabilitycurveresult_free(t, 0);
      }
      get object_counts() {
        let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
        var e = K(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get plateau_width() {
        return r.stabilitycurveresult_plateau_width(this.__wbg_ptr);
      }
      get suggested_bin() {
        return r.exrresult_height(this.__wbg_ptr);
      }
      get area_fractions() {
        let t = r.stabilitycurveresult_area_fractions(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get bins() {
        let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
        var e = Y(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get values() {
        let t = r.stabilitycurveresult_values(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
    };
  Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
  var _e =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tifffloatstripplanjs_free(n >>> 0, 1)),
    bt = class n {
      static __wrap(t) {
        t = t >>> 0;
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
      get tile_width() {
        return r.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
      }
      get block_count() {
        return r.tifffloatstripplanjs_block_count(this.__wbg_ptr) >>> 0;
      }
      get compression() {
        return r.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
      }
      get jpeg_tables() {
        let t = r.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get orientation() {
        return r.tifffloatstripplanjs_orientation(this.__wbg_ptr) >>> 0;
      }
      get strip_count() {
        return r.tifffloatstripplanjs_strip_count(this.__wbg_ptr) >>> 0;
      }
      get tile_length() {
        return r.tifffloatstripplanjs_tile_length(this.__wbg_ptr) >>> 0;
      }
      get blocks_across() {
        return r.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
      }
      get little_endian() {
        return r.tifffloatstripplanjs_little_endian(this.__wbg_ptr) !== 0;
      }
      preview_input() {
        let t = r.tifffloatstripplanjs_preview_input(this.__wbg_ptr);
        return V.__wrap(t);
      }
      get sample_format() {
        return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
      }
      get rows_per_strip() {
        return r.tifffloatstripplanjs_rows_per_strip(this.__wbg_ptr) >>> 0;
      }
      get bits_per_sample() {
        return r.exrresult_height(this.__wbg_ptr) >>> 0;
      }
      get blocks_per_unit() {
        return r.tifffloatstripplanjs_blocks_per_unit(this.__wbg_ptr) >>> 0;
      }
      get planar_configuration() {
        return r.decodedarray_bits_per_sample(this.__wbg_ptr) >>> 0;
      }
      get photometric_interpretation() {
        return r.decodedarray_sample_kind(this.__wbg_ptr) >>> 0;
      }
      get lerc_additional_compression() {
        return r.tifffloatstripplanjs_lerc_additional_compression(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
      get counts() {
        let t = r.tifffloatstripplanjs_counts(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get height() {
        return r.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get offsets() {
        let t = r.tifffloatstripplanjs_offsets(this.__wbg_ptr);
        var e = I(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
      }
      get channels() {
        return r.psdcompositeplanjs_compression(this.__wbg_ptr) >>> 0;
      }
      get predictor() {
        return r.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (bt.prototype[Symbol.dispose] = bt.prototype.free);
  var oe =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffpreviewinput_free(n >>> 0, 1)),
    V = class n {
      static __wrap(t) {
        t = t >>> 0;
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
      get memory() {
        return r.tiffpreviewinput_memory(this.__wbg_ptr);
      }
      sample(t, e, _, o) {
        let i = kt(t, r.__wbindgen_malloc),
          s = w,
          a = r.tiffpreviewinput_sample(this.__wbg_ptr, i, s, e, _, o);
        if (a[2]) throw f(a[1]);
        return H.__wrap(a[0]);
      }
      input_ptr(t) {
        let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
        if (e[2]) throw f(e[1]);
        return e[0] >>> 0;
      }
    };
  Symbol.dispose && (V.prototype[Symbol.dispose] = V.prototype.free);
  var se =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffpreviewrangeresult_free(n >>> 0, 1)),
    H = class n {
      static __wrap(t) {
        t = t >>> 0;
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
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
    };
  Symbol.dispose && (H.prototype[Symbol.dispose] = H.prototype.free);
  var ie =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffregiondecoder_free(n >>> 0, 1)),
    ht = class {
      __destroy_into_raw() {
        let t = this.__wbg_ptr;
        return ((this.__wbg_ptr = 0), ie.unregister(this), t);
      }
      free() {
        let t = this.__destroy_into_raw();
        r.__wbg_tiffregiondecoder_free(t, 0);
      }
      constructor(t) {
        let e = R(t, r.__wbindgen_malloc),
          _ = w,
          o = r.tiffregiondecoder_new(e, _);
        return ((this.__wbg_ptr = o >>> 0), ie.register(this, this.__wbg_ptr, this), this);
      }
      decode(t, e, _, o, i) {
        let s = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, _, o, i);
        if (s[2]) throw f(s[1]);
        return X.__wrap(s[0]);
      }
    };
  Symbol.dispose && (ht.prototype[Symbol.dispose] = ht.prototype.free);
  var ae =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffregionjs_free(n >>> 0, 1)),
    X = class n {
      static __wrap(t) {
        t = t >>> 0;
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
      get sample_format() {
        return r.hdrresult_channels(this.__wbg_ptr) >>> 0;
      }
      get blocks_decoded() {
        return r.pngresult_height(this.__wbg_ptr) >>> 0;
      }
      get bits_per_sample() {
        return r.tiffregionjs_bits_per_sample(this.__wbg_ptr) >>> 0;
      }
      take_data_as_f32() {
        let t = r.tiffregionjs_take_data_as_f32(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get x() {
        return r.demosaicresult_width(this.__wbg_ptr) >>> 0;
      }
      get y() {
        return r.demosaicresult_height(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return r.demosaicresult_channels(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
      }
      get channels() {
        return r.hdrscanlineplanjs_height(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (X.prototype[Symbol.dispose] = X.prototype.free);
  var ce =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffresult_free(n >>> 0, 1)),
    mt = class n {
      static __wrap(t) {
        t = t >>> 0;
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
      planes_f32() {
        let t = r.tiffresult_planes_f32(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get tile_count() {
        return r.tiffresult_tile_count(this.__wbg_ptr) >>> 0;
      }
      get tile_width() {
        return r.tiffresult_tile_width(this.__wbg_ptr) >>> 0;
      }
      get compression() {
        return r.tiffresult_compression(this.__wbg_ptr) >>> 0;
      }
      get sample_kind() {
        return r.tiffresult_sample_kind(this.__wbg_ptr) >>> 0;
      }
      get strip_count() {
        return r.tiffresult_strip_count(this.__wbg_ptr) >>> 0;
      }
      get tile_length() {
        return r.tiffresult_tile_length(this.__wbg_ptr) >>> 0;
      }
      get all_tags_json() {
        let t, e;
        try {
          let _ = r.tiffresult_all_tags_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get direct_decode() {
        return r.tiffresult_direct_decode(this.__wbg_ptr) !== 0;
      }
      get sample_format() {
        return r.tiffresult_sample_format(this.__wbg_ptr) >>> 0;
      }
      get_data_bytes() {
        let t = r.tiffresult_get_data_bytes(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get rows_per_strip() {
        return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
      }
      get timing_pack_ms() {
        return r.tiffresult_timing_pack_ms(this.__wbg_ptr);
      }
      get bits_per_sample() {
        return r.tifffloatstripplanjs_blocks_across(this.__wbg_ptr) >>> 0;
      }
      get_data_as_f32() {
        let t = r.tiffresult_get_data_as_f32(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      take_data_as_u8() {
        let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get timing_stats_ms() {
        return r.tiffresult_timing_stats_ms(this.__wbg_ptr);
      }
      take_data_as_f32() {
        let t = r.tiffresult_take_data_as_f32(this.__wbg_ptr);
        var e = z(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
      }
      get timing_decode_ms() {
        return r.decodedarray_valid_count(this.__wbg_ptr);
      }
      get timing_convert_ms() {
        return r.imagestats_total_count(this.__wbg_ptr);
      }
      get timing_metadata_ms() {
        return r.decodedarray_non_finite_count(this.__wbg_ptr);
      }
      get page_directory_json() {
        let t, e;
        try {
          let _ = r.tiffresult_page_directory_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get planar_configuration() {
        return r.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
      }
      get strip_byte_count_max() {
        return r.tiffresult_strip_byte_count_max(this.__wbg_ptr);
      }
      get strip_byte_count_total() {
        return r.tiffresult_strip_byte_count_total(this.__wbg_ptr);
      }
      get photometric_interpretation() {
        return r.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
      }
      get width() {
        return r.decodedarray_source_data_offset(this.__wbg_ptr) >>> 0;
      }
      get height() {
        return r.tifffloatstripplanjs_tile_width(this.__wbg_ptr) >>> 0;
      }
      get ome_xml() {
        let t, e;
        try {
          let _ = r.tiffresult_ome_xml(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get channels() {
        return r.tiffresult_channels(this.__wbg_ptr) >>> 0;
      }
      get data_len() {
        return r.tiffresult_data_len(this.__wbg_ptr) >>> 0;
      }
      get geo_json() {
        let t, e;
        try {
          let _ = r.tiffresult_geo_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get max_value() {
        return r.decodedarray_data_max(this.__wbg_ptr);
      }
      get min_value() {
        return r.decodedarray_data_min(this.__wbg_ptr);
      }
      planes_u8() {
        let t = r.tiffresult_planes_u8(this.__wbg_ptr);
        var e = k(t[0], t[1]).slice();
        return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
      }
      get predictor() {
        return r.tiffresult_predictor(this.__wbg_ptr) >>> 0;
      }
    };
  Symbol.dispose && (mt.prototype[Symbol.dispose] = mt.prototype.free);
  var le =
      typeof FinalizationRegistry > 'u'
        ? { register: () => {}, unregister: () => {} }
        : new FinalizationRegistry(n => r.__wbg_tiffstripmetadatajs_free(n >>> 0, 1)),
    yt = class n {
      static __wrap(t) {
        t = t >>> 0;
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
      get page_count() {
        return r.stabilitycurveresult_plateau_width(this.__wbg_ptr) >>> 0;
      }
      get all_tags_json() {
        let t, e;
        try {
          let _ = r.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get rows_per_strip() {
        return r.exrresult_height(this.__wbg_ptr) >>> 0;
      }
      get page_directory_json() {
        let t, e;
        try {
          let _ = r.tiffstripmetadatajs_page_directory_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get photometric_interpretation() {
        return r.decodedarray_height(this.__wbg_ptr) >>> 0;
      }
      get ome_xml() {
        let t, e;
        try {
          let _ = r.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
      get geo_json() {
        let t, e;
        try {
          let _ = r.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
          return ((t = _[0]), (e = _[1]), x(_[0], _[1]));
        } finally {
          r.__wbindgen_free(t, e, 1);
        }
      }
    };
  Symbol.dispose && (yt.prototype[Symbol.dispose] = yt.prototype.free);
  var Ee = new Set(['basic', 'cors', 'default']);
  async function Ne(n, t) {
    if (typeof Response == 'function' && n instanceof Response) {
      if (typeof WebAssembly.instantiateStreaming == 'function')
        try {
          return await WebAssembly.instantiateStreaming(n, t);
        } catch (_) {
          if (n.ok && Ee.has(n.type) && n.headers.get('Content-Type') !== 'application/wasm')
            console.warn(
              '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
              _
            );
          else throw _;
        }
      let e = await n.arrayBuffer();
      return await WebAssembly.instantiate(e, t);
    } else {
      let e = await WebAssembly.instantiate(n, t);
      return e instanceof WebAssembly.Instance ? { instance: e, module: n } : e;
    }
  }
  function me() {
    let n = {};
    return (
      (n.wbg = {}),
      (n.wbg.__wbg___wbindgen_copy_to_typed_array_33fbd71146904370 = function (t, e, _) {
        new Uint8Array(_.buffer, _.byteOffset, _.byteLength).set(k(t, e));
      }),
      (n.wbg.__wbg___wbindgen_memory_27faa6e0e73716bd = function () {
        return r.memory;
      }),
      (n.wbg.__wbg___wbindgen_throw_b855445ff6a94295 = function (t, e) {
        throw new Error(x(t, e));
      }),
      (n.wbg.__wbg_error_7534b8e9a36f1ab4 = function (t, e) {
        let _, o;
        try {
          ((_ = t), (o = e), console.error(x(t, e)));
        } finally {
          r.__wbindgen_free(_, o, 1);
        }
      }),
      (n.wbg.__wbg_length_4126f257d88ef51e = function (t) {
        return t.length;
      }),
      (n.wbg.__wbg_length_58bec3c3f0487eb5 = function (t) {
        return t.length;
      }),
      (n.wbg.__wbg_length_69bca3cb64fc8748 = function (t) {
        return t.length;
      }),
      (n.wbg.__wbg_new_8a6f238a6ece86ea = function () {
        return new Error();
      }),
      (n.wbg.__wbg_now_793306c526e2e3b6 = function () {
        return Date.now();
      }),
      (n.wbg.__wbg_set_7a75d83ea249c6e0 = function (t, e, _) {
        t.set(zt(e, _));
      }),
      (n.wbg.__wbg_set_9e6516df7b7d0f19 = function (t, e, _) {
        t.set(k(e, _));
      }),
      (n.wbg.__wbg_set_eaa55bcb7597ecca = function (t, e, _) {
        t.set(z(e, _));
      }),
      (n.wbg.__wbg_stack_0ed75d68575b0f3c = function (t, e) {
        let _ = e.stack,
          o = At(_, r.__wbindgen_malloc, r.__wbindgen_realloc),
          i = w;
        (Ft().setInt32(t + 4, i, !0), Ft().setInt32(t + 0, o, !0));
      }),
      (n.wbg.__wbg_subarray_480600f3d6a9f26c = function (t, e, _) {
        return t.subarray(e >>> 0, _ >>> 0);
      }),
      (n.wbg.__wbg_subarray_b24c6237257bcd4d = function (t, e, _) {
        return t.subarray(e >>> 0, _ >>> 0);
      }),
      (n.wbg.__wbg_subarray_e9ae4d887d066081 = function (t, e, _) {
        return t.subarray(e >>> 0, _ >>> 0);
      }),
      (n.wbg.__wbindgen_cast_2241b6af4c4b2941 = function (t, e) {
        return x(t, e);
      }),
      (n.wbg.__wbindgen_init_externref_table = function () {
        let t = r.__wbindgen_externrefs,
          e = t.grow(4);
        (t.set(0, void 0),
          t.set(e + 0, void 0),
          t.set(e + 1, null),
          t.set(e + 2, !0),
          t.set(e + 3, !1));
      }),
      n
    );
  }
  function ye(n, t) {
    return (
      (r = n.exports),
      (Le.__wbindgen_wasm_module = t),
      (M = null),
      (W = null),
      (C = null),
      (B = null),
      (O = null),
      (P = null),
      (L = null),
      r.__wbindgen_start(),
      r
    );
  }
  function xe(n) {
    if (r !== void 0) return r;
    typeof n < 'u' &&
      (Object.getPrototypeOf(n) === Object.prototype
        ? ({ module: n } = n)
        : console.warn(
            'using deprecated parameters for `initSync()`; pass a single object instead'
          ));
    let t = me();
    n instanceof WebAssembly.Module || (n = new WebAssembly.Module(n));
    let e = new WebAssembly.Instance(n, t);
    return ye(e, n);
  }
  async function Le(n) {
    if (r !== void 0) return r;
    (typeof n < 'u' &&
      (Object.getPrototypeOf(n) === Object.prototype
        ? ({ module_or_path: n } = n)
        : console.warn(
            'using deprecated parameters for the initialization function; pass a single object instead'
          )),
      typeof n > 'u' && (n = new URL('wasm/tiff-wasm.wasm', Oe.url)));
    let t = me();
    (typeof n == 'string' ||
      (typeof Request == 'function' && n instanceof Request) ||
      (typeof URL == 'function' && n instanceof URL)) &&
      (n = fetch(n));
    let { instance: e, module: _ } = await Ne(await n, t);
    return ye(e, _);
  }
  function ve(n) {
    let t = 524288 / n.BYTES_PER_ELEMENT,
      e = n instanceof Float32Array ? 1 / 0 : n instanceof Uint16Array ? 65535 : 255,
      _ = 1 / 0,
      o = -1 / 0,
      i = 0;
    for (let s = 0; s < n.length; s += t) {
      let a = n.subarray(s, s + t),
        [l, g, d] = a instanceof Float32Array ? fe(a) : a instanceof Uint16Array ? we(a) : ue(a);
      if ((l < _ && (_ = l), g > o && (o = g), (i += d), _ === 0 && o === e)) break;
    }
    return { min: _, max: o, validCount: n.length - i, nonFiniteCount: i };
  }
  var St = !1;
  self.onmessage = n => {
    let t = n.data;
    if (t.type === 'init') {
      if (t.tiffWasmModule || t.tiffWasmBuffer)
        try {
          (xe({ module: t.tiffWasmModule || t.tiffWasmBuffer }), (St = !0));
        } catch {}
      self.postMessage({ type: 'ready' });
      return;
    }
    let { id: e, format: _, buffer: o, options: i } = t;
    try {
      if (_ === 'tga') {
        let a = Nt(o);
        self.postMessage({ id: e, ok: !0, result: a }, [a.data.buffer]);
        return;
      }
      let s =
        _ === 'ppm'
          ? Dt(o, St ? he : void 0)
          : _ === 'npy'
            ? Tt(o, i?.computeStats ?? !0, i?.numpyDataset === !0, St ? ve : void 0)
            : _ === 'pfm'
              ? Et(o)
              : null;
      if (!s) {
        self.postMessage({ id: e, ok: !1, error: 'fast path unsupported', buffer: o }, [o]);
        return;
      }
      self.postMessage({ id: e, ok: !0, result: s }, [o]);
    } catch (s) {
      self.postMessage(
        { id: e, ok: !1, error: s instanceof Error ? s.message : String(s), buffer: o },
        [o]
      );
    }
  };
})();
/*! Bundled license information:

tga-js/dist/esm/tga.js:
  (**
   * @license tga-js 1.1.1
   * Copyright (c) 2013-2020 Vincent Thibault, Inc.
   * License: MIT
   *)
*/
