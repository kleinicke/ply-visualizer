import { a as $t } from './chunk-7YTLNMHE.js';
var Nt = new Map();
function Pr() {
  return window.__tiffVisualizerVendorAssets || {};
}
function xt(n) {
  let t = Nt.get(n);
  if (t) return t;
  let e = Pr(),
    _ = e[n];
  if (!_) return Promise.reject(new Error(`No ${n} fallback asset was configured`));
  let s = new Promise((o, a) => {
    let i = document.createElement('script');
    ((i.src = _),
      (i.async = !0),
      e.nonce && (i.nonce = e.nonce),
      i.addEventListener('load', () => o(), { once: !0 }),
      i.addEventListener('error', () => a(new Error(`Failed to load ${n} fallback`)), { once: !0 }),
      document.head.append(i));
  }).catch(o => {
    throw (Nt.delete(n), o);
  });
  return (Nt.set(n, s), s);
}
async function Xr() {
  return (window.GeoTIFF || (await jt(), await xt('geotiff')), window.GeoTIFF);
}
async function jt() {
  return (window.pako || (await xt('pako')), window.pako);
}
async function Kr() {
  return (window.UPNG || (await jt(), await xt('upng')), window.UPNG);
}
async function qr() {
  return (window.parseExr || (await xt('parseExr')), window.parseExr);
}
async function Gt(n) {
  let t = globalThis.DecompressionStream;
  if (typeof t == 'function')
    try {
      let _ = new Blob([n]).stream().pipeThrough(new t('deflate'));
      return new Uint8Array(await new Response(_).arrayBuffer());
    } catch {}
  return (await jt()).inflate(n);
}
function Kt(n) {
  if (!n) return [];
  try {
    let t = JSON.parse(n);
    return Array.isArray(t) ? t : [];
  } catch {
    return [];
  }
}
function Zr(n) {
  let t = n?.find(e => e?.tag === 258 || e?.name === 'BitsPerSample');
  return Number(/\d+/.exec(String(t?.value ?? ''))?.[0] ?? 0);
}
function Qr(n) {
  if (Array.isArray(n))
    for (let t of n) {
      let e = String(t?.name || ''),
        _ = /unknown\((\d+)\)/i.exec(e),
        s = t?.tag === 42113 || (!!_ && Number(_[1]) === 42113);
      if (!/nodata/i.test(e) && !s) continue;
      let o = parseFloat(String(t.value));
      if (Number.isFinite(o)) return o;
    }
}
function tn(n) {
  if (Array.isArray(n))
    for (let t of n) {
      let e = String(t?.name || ''),
        _ = /unknown\((\d+)\)/i.exec(e),
        s = t?.tag === 338 || (!!_ && Number(_[1]) === 338);
      if (!/^extrasamples$/i.test(e) && !s) continue;
      let o = String(t.value)
        .split(/[,\s]+/)
        .map(a => Number(a))
        .filter(a => Number.isFinite(a));
      return o.length === 0
        ? void 0
        : o.some(a => a === 1 || a === 2)
          ? !0
          : o.every(a => a === 0)
            ? !1
            : void 0;
    }
}
function Xt(n) {
  if (n == null) return '';
  if (Array.isArray(n) || ArrayBuffer.isView(n)) return Array.from(n).join(', ');
  if (typeof n == 'object')
    try {
      return JSON.stringify(n);
    } catch {
      return String(n);
    }
  return String(n);
}
function en(n) {
  let t = [],
    e = n?.fileDirectory || {};
  for (let [s, o] of Object.entries(e)) t.push({ tag: null, name: s, group: 'TIFF', value: Xt(o) });
  let _ = null;
  try {
    _ = typeof n?.getGeoKeys == 'function' ? n.getGeoKeys() : n?.geoKeys;
  } catch {}
  if (_ && typeof _ == 'object')
    for (let [s, o] of Object.entries(_))
      t.push({ tag: null, name: s, group: 'GeoKeys', value: Xt(o) });
  return t;
}
function rn(n) {
  if (!(n instanceof Uint8Array) || n.length < 4 || n[0] !== 255 || n[1] !== 216) return null;
  let t = 2;
  for (; t + 4 <= n.length && n[t] === 255;) {
    let e = n[t + 1];
    if (((t += 2), e === 1 || (e >= 208 && e <= 215))) continue;
    if (e === 217 || e === 218 || t + 2 > n.length) break;
    let _ = (n[t] << 8) | n[t + 1],
      s = t + 2,
      o = t + _;
    if (_ < 2 || o > n.length) break;
    if (e === 225 && o - s >= 6) {
      let a = [69, 120, 105, 102, 0, 0],
        i = !0;
      for (let c = 0; c < 6; c++)
        if (n[s + c] !== a[c]) {
          i = !1;
          break;
        }
      if (i) return n.subarray(s + 6, o);
    }
    t = o;
  }
  return null;
}
function kt(n) {
  let t = '';
  for (let e = 0; e < n.length; e++) t += String.fromCharCode(n[e]);
  return t;
}
async function nn(n) {
  let t = { exifBlob: null, textEntries: [] },
    e = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!(n instanceof Uint8Array) || n.length < 8) return t;
  for (let o = 0; o < 8; o++) if (n[o] !== e[o]) return t;
  let _ = new DataView(n.buffer, n.byteOffset, n.byteLength),
    s = 8;
  for (; s + 12 <= n.length;) {
    let o = _.getUint32(s, !1),
      a = String.fromCharCode(n[s + 4], n[s + 5], n[s + 6], n[s + 7]),
      i = s + 8,
      c = i + o;
    if (c + 4 > n.length) break;
    let p = n.subarray(i, c);
    try {
      if (a === 'tRNS') t.hasTransparency = !0;
      else if (a === 'acTL') t.animated = !0;
      else if (a === 'gAMA' || a === 'cHRM' || a === 'iCCP') t.colorManaged = !0;
      else if (a === 'eXIf') t.exifBlob = p;
      else if (a === 'tEXt') {
        let f = p.indexOf(0);
        f >= 0 && t.textEntries.push({ name: kt(p.subarray(0, f)), value: kt(p.subarray(f + 1)) });
      } else if (a === 'zTXt') {
        let f = p.indexOf(0);
        if (f >= 0) {
          let d = kt(p.subarray(0, f)),
            w = p.subarray(f + 2),
            u = new TextDecoder('utf-8').decode(await Gt(w));
          t.textEntries.push({ name: d, value: u });
        }
      } else if (a === 'iTXt') {
        let f = p.indexOf(0),
          d = kt(p.subarray(0, f)),
          w = p[f + 1];
        ((f += 3), (f = p.indexOf(0, f) + 1), (f = p.indexOf(0, f) + 1));
        let v = p.subarray(f),
          b =
            w === 1
              ? new TextDecoder('utf-8').decode(await Gt(v))
              : new TextDecoder('utf-8').decode(v);
        t.textEntries.push({ name: d, value: b });
      } else if (a === 'IEND') break;
    } catch {}
    s = c + 4;
  }
  return t;
}
var R = class n {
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
    if (e[1]) throw g(e[0]);
  }
  copy_data_as_u16_into(t) {
    let e = r.decodedarray_copy_data_as_u16_into(this.__wbg_ptr, t);
    if (e[1]) throw g(e[0]);
  }
  copy_data_as_u8_into(t) {
    let e = r.decodedarray_copy_data_as_u8_into(this.__wbg_ptr, t);
    if (e[1]) throw g(e[0]);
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
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  take_data_as_f32() {
    let t = r.decodedarray_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw g(t[2]);
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_u16() {
    let t = r.decodedarray_take_data_as_u16(this.__wbg_ptr);
    if (t[3]) throw g(t[2]);
    var e = Lt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 2, 2), e);
  }
  take_data_as_u8() {
    let t = r.decodedarray_take_data_as_u8(this.__wbg_ptr);
    if (t[3]) throw g(t[2]);
    var e = A(t[0], t[1]).slice();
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
Symbol.dispose && (R.prototype[Symbol.dispose] = R.prototype.free);
var _t = class n {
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
Symbol.dispose && (_t.prototype[Symbol.dispose] = _t.prototype.free);
var zt = class n {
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
    r.__wbg_exrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.exrresult_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names_csv() {
    let t, e;
    try {
      let _ = r.exrresult_channel_names_csv(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    if (_[2]) throw g(_[1]);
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
Symbol.dispose && (zt.prototype[Symbol.dispose] = zt.prototype.free);
var st = class n {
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
    r.__wbg_exrzipplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.exrzipplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_kinds() {
    let t = r.exrzipplanjs_channel_kinds(this.__wbg_ptr);
    var e = rt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get channel_name() {
    let t, e;
    try {
      let _ = r.exrzipplanjs_channel_name(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get channel_names() {
    let t = r.exrzipplanjs_channel_names(this.__wbg_ptr);
    var e = je(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get counts() {
    let t = r.exrzipplanjs_counts(this.__wbg_ptr);
    var e = rt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get data_y() {
    return r.exrzipplanjs_data_y(this.__wbg_ptr);
  }
  get displayed_names() {
    let t = r.exrzipplanjs_displayed_names(this.__wbg_ptr);
    var e = je(t[0], t[1]);
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get height() {
    return r.exrzipplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get offsets() {
    let t = r.exrzipplanjs_offsets(this.__wbg_ptr);
    var e = rt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get selection() {
    let t = r.exrzipplanjs_selection(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_compressed() {
    let t = r.exrzipplanjs_take_compressed(this.__wbg_ptr);
    var e = A(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.exrzipplanjs_width(this.__wbg_ptr) >>> 0;
  }
  get y_coordinates() {
    let t = r.exrzipplanjs_y_coordinates(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (st.prototype[Symbol.dispose] = st.prototype.free);
var At = class n {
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
    r.__wbg_f32rangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.f32rangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw g(e[1]);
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
Symbol.dispose && (At.prototype[Symbol.dispose] = At.prototype.free);
var ot = class n {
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
    r.__wbg_hdrresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.hdrresult_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (ot.prototype[Symbol.dispose] = ot.prototype.free);
var it = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ee.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ee.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_hdrscanlineplanjs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.hdrscanlineplanjs_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get width() {
    return r.hdrscanlineplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (it.prototype[Symbol.dispose] = it.prototype.free);
var at = class n {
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
    r.__wbg_histogramresult_free(t, 0);
  }
  get counts() {
    let t = r.histogramresult_counts(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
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
Symbol.dispose && (at.prototype[Symbol.dispose] = at.prototype.free);
var W = class n {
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
Symbol.dispose && (W.prototype[Symbol.dispose] = W.prototype.free);
var St = class n {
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
    var e = A(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.jpegresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (St.prototype[Symbol.dispose] = St.prototype.free);
var ct = class n {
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
    if (t[3]) throw g(t[2]);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get width() {
    return r.labelresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (ct.prototype[Symbol.dispose] = ct.prototype.free);
var lt = class n {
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
    var e = A(t[0], t[1]).slice();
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
Symbol.dispose && (lt.prototype[Symbol.dispose] = lt.prototype.free);
var N = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ie.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_niftidataset_free(t, 0);
  }
  decode(t) {
    let e = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      _ = l,
      s = r.niftidataset_decode(this.__wbg_ptr, e, _);
    if (s[2]) throw g(s[1]);
    return R.__wrap(s[0]);
  }
  constructor(t) {
    let e = y(t, r.__wbindgen_malloc),
      _ = l,
      s = r.niftidataset_new(e, _);
    if (s[2]) throw g(s[1]);
    return ((this.__wbg_ptr = s[0]), ie.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (N.prototype[Symbol.dispose] = N.prototype.free);
var Rt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ae.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_numpydataset_free(t, 0);
  }
  decode(t) {
    let e = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc),
      _ = l,
      s = r.numpydataset_decode(this.__wbg_ptr, e, _);
    if (s[2]) throw g(s[1]);
    return R.__wrap(s[0]);
  }
  constructor(t) {
    let e = y(t, r.__wbindgen_malloc),
      _ = l,
      s = r.numpydataset_new(e, _);
    if (s[2]) throw g(s[1]);
    return ((this.__wbg_ptr = s[0]), ae.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Rt.prototype[Symbol.dispose] = Rt.prototype.free);
var Tt = class n {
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
    var e = Lt(t[0], t[1]).slice();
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
Symbol.dispose && (Tt.prototype[Symbol.dispose] = Tt.prototype.free);
var Et = class n {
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
    r.__wbg_pngrgba8js_free(t, 0);
  }
  get height() {
    return r.pngrgba8js_height(this.__wbg_ptr) >>> 0;
  }
  take_data() {
    let t = r.pngrgba8js_take_data(this.__wbg_ptr);
    var e = A(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.pngrgba8js_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (Et.prototype[Symbol.dispose] = Et.prototype.free);
var pt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), pe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), pe.unregister(this), t);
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
    var e = rt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get row_offsets() {
    let t = r.psdcompositeplanjs_row_offsets(this.__wbg_ptr);
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get targets() {
    let t = r.psdcompositeplanjs_targets(this.__wbg_ptr);
    var e = A(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.psdcompositeplanjs_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (pt.prototype[Symbol.dispose] = pt.prototype.free);
var Ot = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), fe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), fe.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rawrangeresult_free(t, 0);
  }
  copy_data_into(t) {
    let e = r.rawrangeresult_copy_data_into(this.__wbg_ptr, t);
    if (e[2]) throw g(e[1]);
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
    var e = A(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  take_planes() {
    let t = r.rawrangeresult_take_planes(this.__wbg_ptr);
    var e = A(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
};
Symbol.dispose && (Ot.prototype[Symbol.dispose] = Ot.prototype.free);
var Mt = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ge.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_rgbalayercompositor_free(t, 0);
  }
  add_arithmetic_f32_surface(t, e, _, s) {
    let o = +e,
      a = +_,
      i = +s,
      c = z(t, r.__wbindgen_malloc),
      p = l,
      f = r.rgbalayercompositor_add_arithmetic_f32_surface(this.__wbg_ptr, c, p, o, a, i);
    if (f[1]) throw g(f[0]);
  }
  add_channels_f32(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = z(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_f32(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_channels_f64(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = Cr(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_f64(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_channels_i16(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = U(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_i16(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_channels_i32(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = ht(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_i32(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_channels_i8(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = y(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_i8(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_channels_u16(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = U(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_u16(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_channels_u32(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = ht(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_u32(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_channels_u8(t, e, _, s, o, a, i, c, p) {
    let f = +e,
      d = +_,
      w = +s,
      u = +o,
      h = +a,
      v = +i,
      b = +c,
      x = +p,
      m = y(t, r.__wbindgen_malloc),
      F = l,
      j = r.rgbalayercompositor_add_channels_u8(this.__wbg_ptr, m, F, f, d, w, u, h, v, b, x);
    if (j[1]) throw g(j[0]);
  }
  add_f32(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = z(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_add_f32(this.__wbg_ptr, b, x, p, f, d, w, u, h, v);
    if (m[1]) throw g(m[0]);
  }
  add_u16(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = U(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_add_u16(this.__wbg_ptr, b, x, p, f, d, w, u, h, v);
    if (m[1]) throw g(m[0]);
  }
  add_u8(t, e, _, s, o, a, i) {
    let c = +e,
      p = +_,
      f = +s,
      d = +o,
      w = +a,
      u = +i,
      h = y(t, r.__wbindgen_malloc),
      v = l,
      b = r.rgbalayercompositor_add_u8(this.__wbg_ptr, h, v, c, p, f, d, w, u);
    if (b[1]) throw g(b[0]);
  }
  apply_brightness_mask_f32_surface(t, e, _, s) {
    let o = +e,
      a = +_,
      i = +s,
      c = z(t, r.__wbindgen_malloc),
      p = l,
      f = r.rgbalayercompositor_apply_brightness_mask_f32_surface(this.__wbg_ptr, c, p, o, a, i);
    if (f[1]) throw g(f[0]);
  }
  begin_isolated_f32(t, e, _, s, o, a) {
    let i = +e,
      c = +_,
      p = +s,
      f = +o,
      d = +a,
      w = z(t, r.__wbindgen_malloc),
      u = l,
      h = r.rgbalayercompositor_begin_isolated_f32(this.__wbg_ptr, w, u, i, c, p, f, d);
    if (h[1]) throw g(h[0]);
  }
  begin_isolated_u16(t, e, _, s, o, a) {
    let i = +e,
      c = +_,
      p = +s,
      f = +o,
      d = +a,
      w = U(t, r.__wbindgen_malloc),
      u = l,
      h = r.rgbalayercompositor_begin_isolated_u16(this.__wbg_ptr, w, u, i, c, p, f, d);
    if (h[1]) throw g(h[0]);
  }
  begin_isolated_u8(t, e, _, s, o) {
    let a = +e,
      i = +_,
      c = +s,
      p = +o,
      f = y(t, r.__wbindgen_malloc),
      d = l,
      w = r.rgbalayercompositor_begin_isolated_u8(this.__wbg_ptr, f, d, a, i, c, p);
    if (w[1]) throw g(w[0]);
  }
  get covered_count() {
    return r.rgbalayercompositor_covered_count(this.__wbg_ptr) >>> 0;
  }
  finish_isolated(t, e) {
    let _ = r.rgbalayercompositor_finish_isolated(this.__wbg_ptr, t, e);
    if (_[1]) throw g(_[0]);
  }
  isolated_add_arithmetic_f32_surface(t, e, _, s) {
    let o = +e,
      a = +_,
      i = +s,
      c = z(t, r.__wbindgen_malloc),
      p = l,
      f = r.rgbalayercompositor_isolated_add_arithmetic_f32_surface(this.__wbg_ptr, c, p, o, a, i);
    if (f[1]) throw g(f[0]);
  }
  isolated_add_f32_surface(t, e, _, s) {
    let o = +e,
      a = +_,
      i = +s,
      c = z(t, r.__wbindgen_malloc),
      p = l,
      f = r.rgbalayercompositor_isolated_add_f32_surface(this.__wbg_ptr, c, p, o, a, i);
    if (f[1]) throw g(f[0]);
  }
  isolated_apply_alpha_mask_f32(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = z(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_isolated_apply_alpha_mask_f32(
        this.__wbg_ptr,
        b,
        x,
        p,
        f,
        d,
        w,
        u,
        h,
        v
      );
    if (m[1]) throw g(m[0]);
  }
  isolated_apply_alpha_mask_u16(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = U(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_isolated_apply_alpha_mask_u16(
        this.__wbg_ptr,
        b,
        x,
        p,
        f,
        d,
        w,
        u,
        h,
        v
      );
    if (m[1]) throw g(m[0]);
  }
  isolated_apply_alpha_mask_u8(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = y(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_isolated_apply_alpha_mask_u8(
        this.__wbg_ptr,
        b,
        x,
        p,
        f,
        d,
        w,
        u,
        h,
        v
      );
    if (m[1]) throw g(m[0]);
  }
  isolated_apply_direct(t, e, _) {
    let s = +t,
      o = +_,
      a = z(e, r.__wbindgen_malloc),
      i = l,
      c = r.rgbalayercompositor_isolated_apply_direct(this.__wbg_ptr, s, a, i, o);
    if (c[1]) throw g(c[0]);
  }
  isolated_apply_hue(t, e, _, s, o) {
    let a = r.rgbalayercompositor_isolated_apply_hue(this.__wbg_ptr, t, e, _, s, o);
    if (a[1]) throw g(a[0]);
  }
  isolated_apply_lut(t, e) {
    let _ = +e,
      s = z(t, r.__wbindgen_malloc),
      o = l,
      a = r.rgbalayercompositor_isolated_apply_lut(this.__wbg_ptr, s, o, _);
    if (a[1]) throw g(a[0]);
  }
  isolated_apply_selective_hue(t, e) {
    let _ = +e,
      s = z(t, r.__wbindgen_malloc),
      o = l,
      a = r.rgbalayercompositor_isolated_apply_selective_hue(this.__wbg_ptr, s, o, _);
    if (a[1]) throw g(a[0]);
  }
  isolated_begin_masked_adjustment() {
    let t = r.rgbalayercompositor_isolated_begin_masked_adjustment(this.__wbg_ptr);
    if (t[1]) throw g(t[0]);
  }
  isolated_finish_masked_adjustment_f32(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = z(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_isolated_finish_masked_adjustment_f32(
        this.__wbg_ptr,
        b,
        x,
        p,
        f,
        d,
        w,
        u,
        h,
        v
      );
    if (m[1]) throw g(m[0]);
  }
  isolated_finish_masked_adjustment_u16(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = U(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_isolated_finish_masked_adjustment_u16(
        this.__wbg_ptr,
        b,
        x,
        p,
        f,
        d,
        w,
        u,
        h,
        v
      );
    if (m[1]) throw g(m[0]);
  }
  isolated_finish_masked_adjustment_u8(t, e, _, s, o, a, i, c) {
    let p = +e,
      f = +_,
      d = +s,
      w = +o,
      u = +a,
      h = +i,
      v = +c,
      b = y(t, r.__wbindgen_malloc),
      x = l,
      m = r.rgbalayercompositor_isolated_finish_masked_adjustment_u8(
        this.__wbg_ptr,
        b,
        x,
        p,
        f,
        d,
        w,
        u,
        h,
        v
      );
    if (m[1]) throw g(m[0]);
  }
  get max_value() {
    return r.rgbalayercompositor_max_value(this.__wbg_ptr);
  }
  get min_value() {
    return r.rgbalayercompositor_min_value(this.__wbg_ptr);
  }
  constructor(t, e, _) {
    let s = r.rgbalayercompositor_new(t, e, _);
    if (s[2]) throw g(s[1]);
    return ((this.__wbg_ptr = s[0]), ge.register(this, this.__wbg_ptr, this), this);
  }
  take_data() {
    let t = r.rgbalayercompositor_take_data(this.__wbg_ptr);
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  take_data_as_channels(t) {
    let e = r.rgbalayercompositor_take_data_as_channels(this.__wbg_ptr, t);
    if (e[3]) throw g(e[2]);
    var _ = S(e[0], e[1]).slice();
    return (r.__wbindgen_free(e[0], e[1] * 4, 4), _);
  }
  take_isolated_surface() {
    let t = r.rgbalayercompositor_take_isolated_surface(this.__wbg_ptr);
    if (t[3]) throw g(t[2]);
    var e = S(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
};
Symbol.dispose && (Mt.prototype[Symbol.dispose] = Mt.prototype.free);
var ft = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), de.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), de.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_stabilitycurveresult_free(t, 0);
  }
  get area_fractions() {
    let t = r.stabilitycurveresult_area_fractions(this.__wbg_ptr);
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get bins() {
    let t = r.stabilitycurveresult_bins(this.__wbg_ptr);
    var e = bt(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), e);
  }
  get object_counts() {
    let t = r.stabilitycurveresult_object_counts(this.__wbg_ptr);
    var e = rt(t[0], t[1]).slice();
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
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
};
Symbol.dispose && (ft.prototype[Symbol.dispose] = ft.prototype.free);
var gt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), we.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), we.unregister(this), t);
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
    var e = A(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), e);
  }
  get width() {
    return r.tgaresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (gt.prototype[Symbol.dispose] = gt.prototype.free);
var dt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ue.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ue.unregister(this), t);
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
    var e = E(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 8, 8), e);
  }
  get height() {
    return r.tifffloatstripplanjs_height(this.__wbg_ptr) >>> 0;
  }
  get jpeg_tables() {
    let t = r.tifffloatstripplanjs_jpeg_tables(this.__wbg_ptr);
    var e = A(t[0], t[1]).slice();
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
    var e = E(t[0], t[1]).slice();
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
    return wt.__wrap(t);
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
Symbol.dispose && (dt.prototype[Symbol.dispose] = dt.prototype.free);
var wt = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), be.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), be.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffpreviewinput_free(t, 0);
  }
  input_ptr(t) {
    let e = r.tiffpreviewinput_input_ptr(this.__wbg_ptr, t);
    if (e[2]) throw g(e[1]);
    return e[0] >>> 0;
  }
  get memory() {
    return r.tiffpreviewinput_memory(this.__wbg_ptr);
  }
  sample(t, e, _, s) {
    let o = +e,
      a = +_,
      i = +s,
      c = ht(t, r.__wbindgen_malloc),
      p = l,
      f = r.tiffpreviewinput_sample(this.__wbg_ptr, c, p, o, a, i);
    if (f[2]) throw g(f[1]);
    return V.__wrap(f[0]);
  }
};
Symbol.dispose && (wt.prototype[Symbol.dispose] = wt.prototype.free);
var V = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), he.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), he.unregister(this), t);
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
Symbol.dispose && (V.prototype[Symbol.dispose] = V.prototype.free);
var Ut = class {
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), me.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffregiondecoder_free(t, 0);
  }
  decode(t, e, _, s, o) {
    let a = r.tiffregiondecoder_decode(this.__wbg_ptr, t, e, _, s, o);
    if (a[2]) throw g(a[1]);
    return I.__wrap(a[0]);
  }
  constructor(t) {
    let e = y(t, r.__wbindgen_malloc),
      _ = l,
      s = r.tiffregiondecoder_new(e, _);
    return ((this.__wbg_ptr = s), me.register(this, this.__wbg_ptr, this), this);
  }
};
Symbol.dispose && (Ut.prototype[Symbol.dispose] = Ut.prototype.free);
var I = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ye.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ye.unregister(this), t);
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
Symbol.dispose && (I.prototype[Symbol.dispose] = I.prototype.free);
var O = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), ve.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), ve.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = A(t[0], t[1]).slice();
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
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get page_directory_json() {
    let t, e;
    try {
      let _ = r.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
    var e = A(t[0], t[1]).slice();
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
    var e = A(t[0], t[1]).slice();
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
Symbol.dispose && (O.prototype[Symbol.dispose] = O.prototype.free);
var ut = class n {
  static __wrap(t) {
    let e = Object.create(n.prototype);
    return ((e.__wbg_ptr = t), xe.register(e, e.__wbg_ptr, e), e);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), xe.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffstripmetadatajs_free(t, 0);
  }
  get all_tags_json() {
    let t, e;
    try {
      let _ = r.tiffstripmetadatajs_all_tags_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get geo_json() {
    let t, e;
    try {
      let _ = r.tiffstripmetadatajs_geo_json(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
    } finally {
      r.__wbindgen_free(t, e, 1);
    }
  }
  get ome_xml() {
    let t, e;
    try {
      let _ = r.tiffstripmetadatajs_ome_xml(this.__wbg_ptr);
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
      return ((t = _[0]), (e = _[1]), k(_[0], _[1]));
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
Symbol.dispose && (ut.prototype[Symbol.dispose] = ut.prototype.free);
function ke(n, t) {
  let e, _, s, o;
  try {
    ((e = ht(n, r.__wbindgen_malloc)),
      (_ = l),
      (s = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (o = l));
  } catch (i) {
    throw (s && r.__wbindgen_free(s, o * 1, 1), e && r.__wbindgen_free(e, _ * 4, 4), i);
  }
  let a = r.auto_threshold_bin_fast(e, _, s, o);
  if (a[2]) throw g(a[1]);
  return a[0];
}
function Fe(n, t) {
  let e = +t,
    _ = z(n, r.__wbindgen_malloc),
    s = l,
    o = r.build_histogram_fast(_, s, e);
  return at.__wrap(o);
}
function ze(n, t, e, _, s) {
  let o = +t,
    a = +e,
    i = +_,
    c = +s,
    p = z(n, r.__wbindgen_malloc),
    f = l,
    d = r.compute_image_stats_f32(p, f, o, a, i, c);
  return W.__wrap(d);
}
function Ae(n, t, e, _, s) {
  let o = +t,
    a = +e,
    i = +_,
    c = +s,
    p = U(n, r.__wbindgen_malloc),
    f = l,
    d = r.compute_image_stats_u16(p, f, o, a, i, c);
  return W.__wrap(d);
}
function Se(n, t, e, _, s) {
  let o = +t,
    a = +e,
    i = +_,
    c = +s,
    p = y(n, r.__wbindgen_malloc),
    f = l,
    d = r.compute_image_stats_u8(p, f, o, a, i, c);
  return W.__wrap(d);
}
function Re(n, t, e, _, s, o, a, i) {
  let c = +t,
    p = +e,
    f = +_,
    d = +s,
    w = +o,
    u = +a,
    h = +i,
    v = z(n, r.__wbindgen_malloc),
    b = l,
    x = r.compute_stability_curve_fast(v, b, c, p, f, d, w, u, h);
  if (x[2]) throw g(x[1]);
  return ft.__wrap(x[0]);
}
function Te(n, t) {
  let e, _, s, o;
  try {
    ((e = y(n, r.__wbindgen_malloc)),
      (_ = l),
      (s = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (o = l));
  } catch (i) {
    throw (s && r.__wbindgen_free(s, o * 1, 1), e && r.__wbindgen_free(e, _ * 1, 1), i);
  }
  let a = r.decode_czi_fast(e, _, s, o);
  if (a[2]) throw g(a[1]);
  return R.__wrap(a[0]);
}
function Ee(n, t) {
  let e = +t,
    _ = y(n, r.__wbindgen_malloc),
    s = l,
    o = r.decode_dicom_fast(_, s, e);
  if (o[2]) throw g(o[1]);
  return R.__wrap(o[0]);
}
function Oe(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_fits_fast(t, e);
  if (_[2]) throw g(_[1]);
  return R.__wrap(_[0]);
}
function Me(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_hdr_fast(t, e);
  if (_[2]) throw g(_[1]);
  return ot.__wrap(_[0]);
}
function Ue(n, t) {
  let e, _, s, o;
  try {
    ((e = y(n, r.__wbindgen_malloc)),
      (_ = l),
      (s = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (o = l));
  } catch (i) {
    throw (s && r.__wbindgen_free(s, o * 1, 1), e && r.__wbindgen_free(e, _ * 1, 1), i);
  }
  let a = r.decode_lif_fast(e, _, s, o);
  if (a[2]) throw g(a[1]);
  return R.__wrap(a[0]);
}
function We(n, t) {
  let e, _, s, o;
  try {
    ((e = y(n, r.__wbindgen_malloc)),
      (_ = l),
      (s = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (o = l));
  } catch (i) {
    throw (s && r.__wbindgen_free(s, o * 1, 1), e && r.__wbindgen_free(e, _ * 1, 1), i);
  }
  let a = r.decode_nd2_fast(e, _, s, o);
  if (a[2]) throw g(a[1]);
  return R.__wrap(a[0]);
}
function Pe(n, t) {
  let e, _, s, o;
  try {
    ((e = y(n, r.__wbindgen_malloc)),
      (_ = l),
      (s = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (o = l));
  } catch (i) {
    throw (s && r.__wbindgen_free(s, o * 1, 1), e && r.__wbindgen_free(e, _ * 1, 1), i);
  }
  let a = r.decode_netcdf_fast(e, _, s, o);
  if (a[2]) throw g(a[1]);
  return R.__wrap(a[0]);
}
function De(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_npy_display_fast(t, e);
  if (_[2]) throw g(_[1]);
  return R.__wrap(_[0]);
}
function Be(n, t) {
  let e, _, s, o;
  try {
    ((e = y(n, r.__wbindgen_malloc)),
      (_ = l),
      (s = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (o = l));
  } catch (i) {
    throw (s && r.__wbindgen_free(s, o * 1, 1), e && r.__wbindgen_free(e, _ * 1, 1), i);
  }
  let a = r.decode_numpy_selected(e, _, s, o);
  if (a[2]) throw g(a[1]);
  return R.__wrap(a[0]);
}
function Ce(n, t) {
  let e = +t,
    _ = y(n, r.__wbindgen_malloc),
    s = l,
    o = r.decode_pfm_display_fast(_, s, e);
  if (o[2]) throw g(o[1]);
  return R.__wrap(o[0]);
}
function Ne(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_png_low(t, e);
  if (_[2]) throw g(_[1]);
  return lt.__wrap(_[0]);
}
function Ve(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_ppm_display_fast(t, e);
  if (_[2]) throw g(_[1]);
  return R.__wrap(_[0]);
}
function Ie(n, t) {
  let e, _, s, o;
  try {
    ((e = y(n, r.__wbindgen_malloc)),
      (_ = l),
      (s = T(t, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (o = l));
  } catch (i) {
    throw (s && r.__wbindgen_free(s, o * 1, 1), e && r.__wbindgen_free(e, _ * 1, 1), i);
  }
  let a = r.decode_sdt_fast(e, _, s, o);
  if (a[2]) throw g(a[1]);
  return R.__wrap(a[0]);
}
function Le(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_sgi_fast(t, e);
  if (_[2]) throw g(_[1]);
  return R.__wrap(_[0]);
}
function Je(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_tga_rgba(t, e);
  if (_[2]) throw g(_[1]);
  return gt.__wrap(_[0]);
}
function $e(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_tiff(t, e);
  if (_[2]) throw g(_[1]);
  return O.__wrap(_[0]);
}
function Ge(n, t) {
  let e = +t,
    _ = y(n, r.__wbindgen_malloc),
    s = l,
    o = r.decode_tiff_page(_, s, e);
  if (o[2]) throw g(o[1]);
  return O.__wrap(o[0]);
}
function Xe(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.decode_tiff_preview(t, e);
  if (_[2]) throw g(_[1]);
  return O.__wrap(_[0]);
}
function Ke(n, t, e, _, s, o, a, i, c, p, f, d, w, u, h, v, b, x, m, F) {
  let j = +e,
    L = +_,
    J = +s,
    P = +o,
    $ = +a,
    D = +i,
    G = +c,
    B = +p,
    X = +f,
    K = +d,
    Pt = +w,
    Sr = +u,
    Rr = +h,
    Tr = +v,
    Er = +b,
    Or = +x,
    Mr = +m,
    Ur = +F,
    yt,
    Dt,
    vt,
    Bt;
  try {
    ((yt = y(n, r.__wbindgen_malloc)), (Dt = l), (vt = ht(t, r.__wbindgen_malloc)), (Bt = l));
  } catch (Wr) {
    throw (vt && r.__wbindgen_free(vt, Bt * 4, 4), yt && r.__wbindgen_free(yt, Dt * 1, 1), Wr);
  }
  let Ct = r.decode_tiff_preview_range(
    yt,
    Dt,
    vt,
    Bt,
    j,
    L,
    J,
    P,
    $,
    D,
    G,
    B,
    X,
    K,
    Pt,
    Sr,
    Rr,
    Tr,
    Er,
    Or,
    Mr,
    Ur
  );
  if (Ct[2]) throw g(Ct[1]);
  return V.__wrap(Ct[0]);
}
function qe(n, t, e, _, s, o) {
  let a = +t,
    i = +e,
    c = +_,
    p = +s,
    f = +o,
    d = y(n, r.__wbindgen_malloc),
    w = l,
    u = r.decode_tiff_region(d, w, a, i, c, p, f);
  if (u[2]) throw g(u[1]);
  return I.__wrap(u[0]);
}
function He(n, t, e, _, s, o, a, i, c, p, f, d, w) {
  let u = +t,
    h = +e,
    v = +o,
    b = +a,
    x = +i,
    m = +c,
    F = +p,
    j = +f,
    L = +d,
    J = +w,
    P,
    $,
    D,
    G,
    B,
    X;
  try {
    ((P = z(n, r.__wbindgen_malloc)),
      ($ = l),
      (D = T(_, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (G = l),
      (B = T(s, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (X = l));
  } catch (Pt) {
    throw (
      B && r.__wbindgen_free(B, X * 1, 1),
      D && r.__wbindgen_free(D, G * 1, 1),
      P && r.__wbindgen_free(P, $ * 4, 4),
      Pt
    );
  }
  let K = r.demosaic(P, $, u, h, D, G, B, X, v, b, x, m, F, j, L, J);
  if (K[2]) throw g(K[1]);
  return _t.__wrap(K[0]);
}
function Ye(n, t, e) {
  let _ = +t,
    s = +e,
    o = y(n, r.__wbindgen_malloc),
    a = l,
    i = r.distance_transform_fast(o, a, _, s);
  if (i[3]) throw g(i[2]);
  var c = E(i[0], i[1]).slice();
  return (r.__wbindgen_free(i[0], i[1] * 8, 8), c);
}
function Ze(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.expand_hdr_rgbe(t, e);
  if (_[3]) throw g(_[2]);
  var s = S(_[0], _[1]).slice();
  return (r.__wbindgen_free(_[0], _[1] * 4, 4), s);
}
function Qe(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.exr_zip_f32_plan(t, e);
  if (_[2]) throw g(_[1]);
  return _[0] === 0 ? void 0 : st.__wrap(_[0]);
}
function tr(n) {
  let t, e;
  try {
    let _ = y(n, r.__wbindgen_malloc),
      s = l,
      o = r.extract_exif_tags(_, s);
    return ((t = o[0]), (e = o[1]), k(o[0], o[1]));
  } finally {
    r.__wbindgen_free(t, e, 1);
  }
}
function er(n, t, e) {
  let _ = +t,
    s = +e,
    o = y(n, r.__wbindgen_malloc),
    a = l,
    i = r.fill_mask_holes_fast(o, a, _, s);
  if (i[3]) throw g(i[2]);
  var c = A(i[0], i[1]).slice();
  return (r.__wbindgen_free(i[0], i[1] * 1, 1), c);
}
function rr(n, t, e, _) {
  let s = +t,
    o = +e,
    a = +_,
    i = z(n, r.__wbindgen_malloc),
    c = l,
    p = r.gaussian_blur_fast(i, c, s, o, a);
  if (p[3]) throw g(p[2]);
  var f = S(p[0], p[1]).slice();
  return (r.__wbindgen_free(p[0], p[1] * 4, 4), f);
}
function nr(n, t, e) {
  let _ = +t,
    s = +e,
    o = z(n, r.__wbindgen_malloc),
    a = l,
    i = r.global_threshold_mask_fast(o, a, _, s);
  var c = A(i[0], i[1]).slice();
  return (r.__wbindgen_free(i[0], i[1] * 1, 1), c);
}
function _r() {
  let n = r.hdr_exponent_scales();
  var t = S(n[0], n[1]).slice();
  return (r.__wbindgen_free(n[0], n[1] * 4, 4), t);
}
function sr(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.hdr_scanline_plan(t, e);
  if (_[2]) throw g(_[1]);
  return it.__wrap(_[0]);
}
function or(n, t, e, _) {
  let s = +t,
    o = +e,
    a = +_,
    i = y(n, r.__wbindgen_malloc),
    c = l,
    p = r.label_components_fast(i, c, s, o, a);
  if (p[2]) throw g(p[1]);
  return ct.__wrap(p[0]);
}
function ir(n, t, e, _, s, o, a) {
  let i = +t,
    c = +e,
    p = +s,
    f = +o,
    d = +a,
    w,
    u,
    h,
    v;
  try {
    ((w = z(n, r.__wbindgen_malloc)),
      (u = l),
      (h = T(_, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (v = l));
  } catch (m) {
    throw (h && r.__wbindgen_free(h, v * 1, 1), w && r.__wbindgen_free(w, u * 4, 4), m);
  }
  let b = r.local_auto_threshold_mask_fast(w, u, i, c, h, v, p, f, d);
  if (b[3]) throw g(b[2]);
  var x = A(b[0], b[1]).slice();
  return (r.__wbindgen_free(b[0], b[1] * 1, 1), x);
}
function ar(n, t, e, _, s, o, a, i, c) {
  let p = +t,
    f = +e,
    d = +s,
    w = +o,
    u = +a,
    h = +i,
    v = +c,
    b,
    x,
    m,
    F;
  try {
    ((b = z(n, r.__wbindgen_malloc)),
      (x = l),
      (m = T(_, r.__wbindgen_malloc, r.__wbindgen_realloc)),
      (F = l));
  } catch (J) {
    throw (m && r.__wbindgen_free(m, F * 1, 1), b && r.__wbindgen_free(b, x * 4, 4), J);
  }
  let j = r.local_threshold_mask_fast(b, x, p, f, m, F, d, w, u, h, v);
  if (j[3]) throw g(j[2]);
  var L = A(j[0], j[1]).slice();
  return (r.__wbindgen_free(j[0], j[1] * 1, 1), L);
}
function cr(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.psd_composite_plan(t, e);
  if (_[2]) throw g(_[1]);
  return pt.__wrap(_[0]);
}
function lr(n) {
  let t, e;
  try {
    let o = y(n, r.__wbindgen_malloc),
      a = l,
      i = r.remote_tiff_header(o, a);
    var _ = i[0],
      s = i[1];
    if (i[3]) throw ((_ = 0), (s = 0), g(i[2]));
    return ((t = _), (e = s), k(_, s));
  } finally {
    r.__wbindgen_free(t, e, 1);
  }
}
function pr(n, t, e) {
  let _, s;
  try {
    let i = +e,
      c,
      p,
      f,
      d;
    try {
      ((c = y(n, r.__wbindgen_malloc)), (p = l), (f = y(t, r.__wbindgen_malloc)), (d = l));
    } catch (u) {
      throw (f && r.__wbindgen_free(f, d * 1, 1), c && r.__wbindgen_free(c, p * 1, 1), u);
    }
    let w = r.remote_tiff_ifd(c, p, f, d, i);
    var o = w[0],
      a = w[1];
    if (w[3]) throw ((o = 0), (a = 0), g(w[2]));
    return ((_ = o), (s = a), k(o, a));
  } finally {
    r.__wbindgen_free(_, s, 1);
  }
}
function fr(n, t, e) {
  let _ = +t,
    s = +e,
    o = y(n, r.__wbindgen_malloc),
    a = l,
    i = r.remote_tiff_index_values(o, a, _, s);
  if (i[3]) throw g(i[2]);
  var c = E(i[0], i[1]).slice();
  return (r.__wbindgen_free(i[0], i[1] * 8, 8), c);
}
function gr(n, t, e, _, s) {
  let o = +t,
    a = +e,
    i = +_,
    c = +s,
    p = z(n, r.__wbindgen_malloc),
    f = l,
    d = r.subtract_background_fast(p, f, o, a, i, c);
  if (d[3]) throw g(d[2]);
  var w = S(d[0], d[1]).slice();
  return (r.__wbindgen_free(d[0], d[1] * 4, 4), w);
}
function dr(n, t) {
  let e = +t;
  var _ = y(n, r.__wbindgen_malloc),
    s = l;
  r.swap_sample_bytes(_, s, n, e);
}
function wr(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.tiff_float_strip_plan(t, e);
  return _ === 0 ? void 0 : dt.__wrap(_);
}
function ur(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.tiff_page_count(t, e);
  if (_[2]) throw g(_[1]);
  return _[0] >>> 0;
}
function br(n) {
  let t, e;
  try {
    let _ = y(n, r.__wbindgen_malloc),
      s = l,
      o = r.tiff_page_directory(_, s);
    return ((t = o[0]), (e = o[1]), k(o[0], o[1]));
  } finally {
    r.__wbindgen_free(t, e, 1);
  }
}
function hr(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.tiff_preview_header(t, e);
  if (_[2]) throw g(_[1]);
  return O.__wrap(_[0]);
}
function mr(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l;
  return r.tiff_preview_reduction(t, e) >>> 0;
}
function yr(n, t) {
  let e = +t,
    _ = y(n, r.__wbindgen_malloc),
    s = l;
  return r.tiff_region_decode_available(_, s, e) !== 0;
}
function vr(n) {
  let t = y(n, r.__wbindgen_malloc),
    e = l,
    _ = r.tiff_strip_metadata(t, e);
  if (_[2]) throw g(_[1]);
  return ut.__wrap(_[0]);
}
function Dr() {
  return {
    __proto__: null,
    './tiff_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function (t, e, _) {
        new Uint8Array(_.buffer, _.byteOffset, _.byteLength).set(A(t, e));
      },
      __wbg___wbindgen_memory_17a1178bc3328ea3: function () {
        return r.memory;
      },
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, e) {
        throw new Error(k(t, e));
      },
      __wbg_error_757e9472f8410341: function (t, e) {
        let _, s;
        try {
          ((_ = t), (s = e), console.error(k(t, e)));
        } finally {
          r.__wbindgen_free(_, s, 1);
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
        t.set(Lt(e, _));
      },
      __wbg_set_d0e2abd6ed08e04c: function (t, e, _) {
        t.set(S(e, _));
      },
      __wbg_set_feb3714f475485ba: function (t, e, _) {
        t.set(A(e, _));
      },
      __wbg_stack_575c4e0918581b9c: function (t, e) {
        let _ = e.stack,
          s = T(_, r.__wbindgen_malloc, r.__wbindgen_realloc),
          o = l;
        (It().setInt32((t >>> 0) + 4, o, !0), It().setInt32((t >>> 0) + 0, s, !0));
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
        return k(t, e);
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
var qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_decodedarray_free(n, 1)),
  Ht =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_demosaicresult_free(n, 1)),
  Yt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_exrresult_free(n, 1)),
  Zt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_exrzipplanjs_free(n, 1)),
  Qt =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_f32rangeresult_free(n, 1)),
  te =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_hdrresult_free(n, 1)),
  ee =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_hdrscanlineplanjs_free(n, 1)),
  re =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_histogramresult_free(n, 1)),
  ne =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_imagestats_free(n, 1)),
  _e =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_jpegresult_free(n, 1)),
  se =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_labelresult_free(n, 1)),
  oe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_lowbitpngjs_free(n, 1)),
  ie =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_niftidataset_free(n, 1)),
  ae =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_numpydataset_free(n, 1)),
  ce =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_pngresult_free(n, 1)),
  le =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_pngrgba8js_free(n, 1)),
  pe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_psdcompositeplanjs_free(n, 1)),
  fe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_rawrangeresult_free(n, 1)),
  ge =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_rgbalayercompositor_free(n, 1)),
  de =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_stabilitycurveresult_free(n, 1)),
  we =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tgaresult_free(n, 1)),
  ue =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tifffloatstripplanjs_free(n, 1)),
  be =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffpreviewinput_free(n, 1)),
  he =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffpreviewrangeresult_free(n, 1)),
  me =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffregiondecoder_free(n, 1)),
  ye =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffregionjs_free(n, 1)),
  ve =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffresult_free(n, 1)),
  xe =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(n => r.__wbg_tiffstripmetadatajs_free(n, 1));
function S(n, t) {
  return ((n = n >>> 0), xr().subarray(n / 4, n / 4 + t));
}
function E(n, t) {
  return ((n = n >>> 0), jr().subarray(n / 8, n / 8 + t));
}
function bt(n, t) {
  return ((n = n >>> 0), Br().subarray(n / 4, n / 4 + t));
}
function je(n, t) {
  n = n >>> 0;
  let e = It(),
    _ = [];
  for (let s = n; s < n + 4 * t; s += 4) _.push(r.__wbindgen_externrefs.get(e.getUint32(s, !0)));
  return (r.__externref_drop_slice(n, t), _);
}
function Lt(n, t) {
  return ((n = n >>> 0), kr().subarray(n / 2, n / 2 + t));
}
function rt(n, t) {
  return ((n = n >>> 0), Fr().subarray(n / 4, n / 4 + t));
}
function A(n, t) {
  return ((n = n >>> 0), C().subarray(n / 1, n / 1 + t));
}
var M = null;
function It() {
  return (
    (M === null ||
      M.buffer.detached === !0 ||
      (M.buffer.detached === void 0 && M.buffer !== r.memory.buffer)) &&
      (M = new DataView(r.memory.buffer)),
    M
  );
}
var H = null;
function xr() {
  return ((H === null || H.byteLength === 0) && (H = new Float32Array(r.memory.buffer)), H);
}
var Y = null;
function jr() {
  return ((Y === null || Y.byteLength === 0) && (Y = new Float64Array(r.memory.buffer)), Y);
}
var Z = null;
function Br() {
  return ((Z === null || Z.byteLength === 0) && (Z = new Int32Array(r.memory.buffer)), Z);
}
function k(n, t) {
  return ((n = n >>> 0), Vr(C().subarray(n, n + t)));
}
var Q = null;
function kr() {
  return ((Q === null || Q.byteLength === 0) && (Q = new Uint16Array(r.memory.buffer)), Q);
}
var tt = null;
function Fr() {
  return ((tt === null || tt.byteLength === 0) && (tt = new Uint32Array(r.memory.buffer)), tt);
}
var et = null;
function C() {
  return ((et === null || et.byteLength === 0) && (et = new Uint8Array(r.memory.buffer)), et);
}
function U(n, t) {
  let e = t(n.length * 2, 2) >>> 0;
  return (kr().set(n, e / 2), (l = n.length), e);
}
function ht(n, t) {
  let e = t(n.length * 4, 4) >>> 0;
  return (Fr().set(n, e / 4), (l = n.length), e);
}
function y(n, t) {
  let e = t(n.length * 1, 1) >>> 0;
  return (C().set(n, e / 1), (l = n.length), e);
}
function z(n, t) {
  let e = t(n.length * 4, 4) >>> 0;
  return (xr().set(n, e / 4), (l = n.length), e);
}
function Cr(n, t) {
  let e = t(n.length * 8, 8) >>> 0;
  return (jr().set(n, e / 8), (l = n.length), e);
}
function T(n, t, e) {
  if (e === void 0) {
    let i = nt.encode(n),
      c = t(i.length, 1) >>> 0;
    return (
      C()
        .subarray(c, c + i.length)
        .set(i),
      (l = i.length),
      c
    );
  }
  let _ = n.length,
    s = t(_, 1) >>> 0,
    o = C(),
    a = 0;
  for (; a < _; a++) {
    let i = n.charCodeAt(a);
    if (i > 127) break;
    o[s + a] = i;
  }
  if (a !== _) {
    (a !== 0 && (n = n.slice(a)), (s = e(s, _, (_ = a + n.length * 3), 1) >>> 0));
    let i = C().subarray(s + a, s + _),
      c = nt.encodeInto(n, i);
    ((a += c.written), (s = e(s, _, a, 1) >>> 0));
  }
  return ((l = a), s);
}
function g(n) {
  let t = r.__wbindgen_externrefs.get(n);
  return (r.__externref_table_dealloc(n), t);
}
var Ft = new TextDecoder('utf-8', { ignoreBOM: !0 });
Ft.decode();
var Nr = 2146435072,
  Vt = 0;
function Vr(n) {
  return (
    (Vt += n.length),
    Vt >= Nr && ((Ft = new TextDecoder('utf-8', { ignoreBOM: !0 })), Ft.decode(), (Vt = n.length)),
    Ft.decode(n)
  );
}
var nt = new TextEncoder();
'encodeInto' in nt ||
  (nt.encodeInto = function (n, t) {
    let e = nt.encode(n);
    return (t.set(e), { read: n.length, written: e.length });
  });
var l = 0,
  Ir,
  Lr,
  r;
function Jr(n, t) {
  return (
    (Lr = n),
    (r = n.exports),
    (Ir = t),
    (M = null),
    (H = null),
    (Y = null),
    (Z = null),
    (Q = null),
    (tt = null),
    (et = null),
    r.__wbindgen_start(),
    r
  );
}
async function $r(n, t) {
  if (typeof Response == 'function' && n instanceof Response) {
    if (!n.ok)
      throw new Error(`failed to fetch Wasm: ${n.status} ${n.statusText} fetching '${n.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(n, t);
      } catch (s) {
        if (e(n.type) && n.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            s
          );
        else throw s;
      }
    let _ = await n.arrayBuffer();
    return await WebAssembly.instantiate(_, t);
  } else {
    let _ = await WebAssembly.instantiate(n, t);
    return _ instanceof WebAssembly.Instance ? { instance: _, module: n } : _;
  }
  function e(_) {
    switch (_) {
      case 'basic':
      case 'cors':
      case 'default':
        return !0;
    }
    return !1;
  }
}
var q;
async function zr(n) {
  return r !== void 0
    ? r
    : (q === void 0 &&
        ((q = Gr(n)),
        q.catch(() => {
          q = void 0;
        })),
      q);
}
async function Gr(n) {
  (n !== void 0 &&
    (Object.getPrototypeOf(n) === Object.prototype
      ? ({ module_or_path: n } = n)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    n === void 0 && (n = new URL('wasm/tiff-wasm.wasm', import.meta.url)));
  let t = Dr();
  (typeof n == 'string' ||
    (typeof Request == 'function' && n instanceof Request) ||
    (typeof URL == 'function' && n instanceof URL)) &&
    (n = fetch(n));
  let { instance: e, module: _ } = await $r(await n, t);
  return Jr(e, _);
}
var mt = null,
  Wt = null;
async function Jt() {
  return (
    mt ||
    Wt ||
    ((Wt = (async () => {
      try {
        let n = (await $t()) ?? void 0;
        if (!n) {
          let t = globalThis.__tiffVisualizerVendorAssets?.wasm;
          if (t) {
            let e = await fetch(t);
            if (!e.ok) throw new Error(`TIFF WASM fetch failed (${e.status})`);
            n = await e.arrayBuffer();
          }
        }
        return (
          await zr(n ? { module_or_path: n } : void 0),
          (mt = {
            decode_tiff: $e,
            decode_tiff_page: Ge,
            tiff_page_count: ur,
            tiff_page_directory: br,
            extract_exif_tags: tr,
            demosaic: He,
            decode_png_low: Ne,
            decode_tiff_region: qe,
            tiff_region_decode_available: yr,
            decode_tiff_preview: Xe,
            tiff_preview_reduction: mr,
            remote_tiff_header: lr,
            remote_tiff_ifd: pr,
            remote_tiff_index_values: fr,
            decode_sgi_fast: Le,
            decode_pfm_display_fast: Ce,
            decode_ppm_display_fast: Ve,
            decode_npy_display_fast: De,
            decode_numpy_selected: Be,
            NiftiDataset: N,
            decode_fits_fast: Oe,
            decode_netcdf_fast: Pe,
            decode_dicom_fast: Ee,
            decode_czi_fast: Te,
            decode_nd2_fast: We,
            decode_lif_fast: Ue,
            decode_sdt_fast: Ie,
            compute_image_stats_f32: ze,
            compute_image_stats_u8: Se,
            compute_image_stats_u16: Ae,
            label_components_fast: or,
            fill_mask_holes_fast: er,
            distance_transform_fast: Ye,
            gaussian_blur_fast: rr,
            subtract_background_fast: gr,
            build_histogram_fast: Fe,
            auto_threshold_bin_fast: ke,
            global_threshold_mask_fast: nr,
            local_threshold_mask_fast: ar,
            local_auto_threshold_mask_fast: ir,
            compute_stability_curve_fast: Re,
            tiff_float_strip_plan: wr,
            tiff_strip_metadata: vr,
            swap_sample_bytes: dr,
            exr_zip_f32_plan: Qe,
            decode_hdr_fast: Me,
            decode_tga_rgba: Je,
            hdr_scanline_plan: sr,
            expand_hdr_rgbe: Ze,
            hdr_exponent_scales: _r,
            psd_composite_plan: cr,
            tiff_preview_header: hr,
            decode_tiff_preview_range: Ke,
          }),
          mt
        );
      } catch (n) {
        let e = !!globalThis.process?.versions?.node;
        return (
          console.warn(
            e
              ? `[tiff-wasm-wrapper] WASM self-initialization is unavailable under Node (expected); pass explicit bytes to init(). ${n}`
              : `Failed to load WASM module, will use geotiff.js fallback: ${n}`
          ),
          null
        );
      }
    })()),
    Wt)
  );
}
async function pn() {
  return Jt();
}
function fn() {
  return mt;
}
var Ar = class {
  constructor() {
    this.wasm = null;
  }
  async init() {
    return ((this.wasm = await Jt()), this.wasm !== null);
  }
  isAvailable() {
    return this.wasm !== null;
  }
  async decode(t, e = 0) {
    if (!this.wasm) throw new Error('WASM not initialized. Call init() first.');
    try {
      return this._decodeWith(this.wasm, t, e);
    } catch (_) {
      let { externalCodecName: s, initCodecDecoder: o } =
          await import('./codec-wasm-wrapper-7K72M2NK.js'),
        a = s(_);
      if (!a) throw _;
      if (a === 'JPEG XL') {
        let { initJxlDecoder: i } = await import('./jxl-wasm-wrapper-GNIMAIRQ.js');
        return this._decodeWith(await i(), t, e);
      }
      return this._decodeWith(await o(), t, e);
    }
  }
  _decodeWith(t, e, _) {
    let s = new Uint8Array(e),
      o = (_ === 0 || _ === 1) && t.tiff_preview_reduction?.(s) > 0,
      a = o ? 2 : typeof t.tiff_page_count == 'function' ? t.tiff_page_count(s) : 1;
    if (_ < 0 || _ >= a) throw new Error(`TIFF page index ${_} is out of range (page count: ${a})`);
    o && (_ = 1);
    let i = o
        ? t.decode_tiff_preview(s)
        : _ > 0 && typeof t.decode_tiff_page == 'function'
          ? t.decode_tiff_page(s, _)
          : t.decode_tiff(s),
      c = Number(i.sample_kind ?? 0),
      p;
    if ((c === 1 || c === 3) && typeof i.take_data_as_u8 == 'function') {
      let d = i.take_data_as_u8();
      p = c === 3 ? new Uint16Array(d.buffer, d.byteOffset, d.byteLength / 2) : d;
    } else
      p =
        typeof i.take_data_as_f32 == 'function'
          ? i.take_data_as_f32()
          : new Float32Array(i.get_data_as_f32());
    return {
      pageIndex: _,
      pageCount: a,
      width: i.width,
      height: i.height,
      channels: i.channels,
      bitsPerSample: i.bits_per_sample,
      sampleFormat: i.sample_format,
      sampleKind: c,
      compression: i.compression,
      predictor: i.predictor,
      photometricInterpretation: i.photometric_interpretation,
      planarConfiguration: i.planar_configuration,
      rowsPerStrip: i.rows_per_strip,
      stripCount: i.strip_count,
      stripByteCountTotal: Number(i.strip_byte_count_total || 0),
      stripByteCountMax: Number(i.strip_byte_count_max || 0),
      tileWidth: i.tile_width,
      tileLength: i.tile_length,
      tileCount: i.tile_count,
      directDecode: i.direct_decode,
      data: p,
      min: i.min_value,
      max: i.max_value,
      allTagsJson: i.all_tags_json,
      omeXml: i.ome_xml || void 0,
      geoJson: i.geo_json || void 0,
      pageDirectoryJson: i.page_directory_json || void 0,
    };
  }
};
async function gn(n) {
  let t = await Jt();
  if (!t || typeof t.extract_exif_tags != 'function') return [];
  try {
    return Kt(t.extract_exif_tags(n));
  } catch (e) {
    return (console.warn('[extractExifTagsFromBlob] Failed to parse embedded Exif blob:', e), []);
  }
}
export {
  Xr as a,
  Kr as b,
  qr as c,
  Kt as d,
  Zr as e,
  Qr as f,
  tn as g,
  en as h,
  rn as i,
  nn as j,
  Jt as k,
  pn as l,
  fn as m,
  Ar as n,
  gn as o,
};
