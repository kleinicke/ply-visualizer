var p = class e {
  static __wrap(t) {
    let _ = Object.create(e.prototype);
    return ((_.__wbg_ptr = t), k.register(_, _.__wbg_ptr, _), _);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), k.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_jxldecoded_free(t, 0);
  }
  get bits_per_sample() {
    return r.jxldecoded_bits_per_sample(this.__wbg_ptr) >>> 0;
  }
  get channels() {
    return r.jxldecoded_channels(this.__wbg_ptr) >>> 0;
  }
  get data_len() {
    return r.jxldecoded_data_len(this.__wbg_ptr) >>> 0;
  }
  get data_max() {
    return r.jxldecoded_data_max(this.__wbg_ptr);
  }
  get data_min() {
    return r.jxldecoded_data_min(this.__wbg_ptr);
  }
  get format_label() {
    let t, _;
    try {
      let n = r.jxldecoded_format_label(this.__wbg_ptr);
      return ((t = n[0]), (_ = n[1]), c(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, _, 1);
    }
  }
  get height() {
    return r.jxldecoded_height(this.__wbg_ptr) >>> 0;
  }
  get metadata_json() {
    let t, _;
    try {
      let n = r.jxldecoded_metadata_json(this.__wbg_ptr);
      return ((t = n[0]), (_ = n[1]), c(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, _, 1);
    }
  }
  get non_finite_count() {
    return r.jxldecoded_non_finite_count(this.__wbg_ptr);
  }
  get sample_format() {
    return r.jxldecoded_sample_format(this.__wbg_ptr) >>> 0;
  }
  get sample_kind() {
    return r.jxldecoded_sample_kind(this.__wbg_ptr) >>> 0;
  }
  get source_numeric_type() {
    let t, _;
    try {
      let n = r.jxldecoded_source_numeric_type(this.__wbg_ptr);
      return ((t = n[0]), (_ = n[1]), c(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, _, 1);
    }
  }
  take_data_as_f32() {
    let t = r.jxldecoded_take_data_as_f32(this.__wbg_ptr);
    if (t[3]) throw d(t[2]);
    var _ = M(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), _);
  }
  get type_max() {
    return r.jxldecoded_type_max(this.__wbg_ptr);
  }
  get type_min() {
    return r.jxldecoded_type_min(this.__wbg_ptr);
  }
  get valid_count() {
    return r.jxldecoded_valid_count(this.__wbg_ptr);
  }
  get width() {
    return r.jxldecoded_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (p.prototype[Symbol.dispose] = p.prototype.free);
var l = class e {
  static __wrap(t) {
    let _ = Object.create(e.prototype);
    return ((_.__wbg_ptr = t), R.register(_, _.__wbg_ptr, _), _);
  }
  __destroy_into_raw() {
    let t = this.__wbg_ptr;
    return ((this.__wbg_ptr = 0), R.unregister(this), t);
  }
  free() {
    let t = this.__destroy_into_raw();
    r.__wbg_tiffresult_free(t, 0);
  }
  get all_tags_json() {
    let t, _;
    try {
      let n = r.tiffresult_all_tags_json(this.__wbg_ptr);
      return ((t = n[0]), (_ = n[1]), c(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, _, 1);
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
    let t, _;
    try {
      let n = r.tiffresult_geo_json(this.__wbg_ptr);
      return ((t = n[0]), (_ = n[1]), c(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, _, 1);
    }
  }
  get_data_as_f32() {
    let t = r.tiffresult_get_data_as_f32(this.__wbg_ptr);
    var _ = M(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), _);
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
    let t, _;
    try {
      let n = r.tiffresult_ome_xml(this.__wbg_ptr);
      return ((t = n[0]), (_ = n[1]), c(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, _, 1);
    }
  }
  get page_directory_json() {
    let t, _;
    try {
      let n = r.tiffresult_page_directory_json(this.__wbg_ptr);
      return ((t = n[0]), (_ = n[1]), c(n[0], n[1]));
    } finally {
      r.__wbindgen_free(t, _, 1);
    }
  }
  get photometric_interpretation() {
    return r.tiffresult_photometric_interpretation(this.__wbg_ptr) >>> 0;
  }
  get planar_configuration() {
    return r.tiffresult_planar_configuration(this.__wbg_ptr) >>> 0;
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
    var _ = M(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 4, 4), _);
  }
  take_data_as_u8() {
    let t = r.tiffresult_take_data_as_u8(this.__wbg_ptr);
    var _ = B(t[0], t[1]).slice();
    return (r.__wbindgen_free(t[0], t[1] * 1, 1), _);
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
  get width() {
    return r.tiffresult_width(this.__wbg_ptr) >>> 0;
  }
};
Symbol.dispose && (l.prototype[Symbol.dispose] = l.prototype.free);
function F(e, t) {
  let _ = +t,
    n = g(e, r.__wbindgen_malloc),
    s = a,
    i = r.decode_dicom_fast(n, s, _);
  if (i[2]) throw d(i[1]);
  return p.__wrap(i[0]);
}
function T(e) {
  let t = g(e, r.__wbindgen_malloc),
    _ = a,
    n = r.decode_jxl_fast(t, _);
  if (n[2]) throw d(n[1]);
  return p.__wrap(n[0]);
}
function S(e) {
  let t = g(e, r.__wbindgen_malloc),
    _ = a,
    n = r.decode_tiff(t, _);
  if (n[2]) throw d(n[1]);
  return l.__wrap(n[0]);
}
function O(e) {
  let t = g(e, r.__wbindgen_malloc),
    _ = a,
    n = r.decode_tiff_fast(t, _);
  if (n[2]) throw d(n[1]);
  return l.__wrap(n[0]);
}
function D(e, t) {
  let _ = +t,
    n = g(e, r.__wbindgen_malloc),
    s = a,
    i = r.decode_tiff_page(n, s, _);
  if (i[2]) throw d(i[1]);
  return l.__wrap(i[0]);
}
function I(e, t) {
  let _ = +t,
    n = g(e, r.__wbindgen_malloc),
    s = a,
    i = r.decode_tiff_page_fast(n, s, _);
  if (i[2]) throw d(i[1]);
  return l.__wrap(i[0]);
}
function U(e) {
  let t = g(e, r.__wbindgen_malloc),
    _ = a,
    n = r.tiff_page_count(t, _);
  if (n[2]) throw d(n[1]);
  return n[0] >>> 0;
}
function L() {
  return {
    __proto__: null,
    './jxl_wasm_bg.js': {
      __proto__: null,
      __wbg___wbindgen_throw_4c88d8bf264fd984: function (t, _) {
        throw new Error(c(t, _));
      },
      __wbg_error_757e9472f8410341: function (t, _) {
        let n, s;
        try {
          ((n = t), (s = _), console.error(c(t, _)));
        } finally {
          r.__wbindgen_free(n, s, 1);
        }
      },
      __wbg_new_bb74001155cb8ca8: function () {
        return new Error();
      },
      __wbg_now_463ac581d2fc7ea3: function () {
        return Date.now();
      },
      __wbg_stack_575c4e0918581b9c: function (t, _) {
        let n = _.stack,
          s = P(n, r.__wbindgen_malloc, r.__wbindgen_realloc),
          i = a;
        (E().setInt32((t >>> 0) + 4, i, !0), E().setInt32((t >>> 0) + 0, s, !0));
      },
      __wbindgen_generic_0000000000000001: function (t, _) {
        return c(t, _);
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
var k =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => r.__wbg_jxldecoded_free(e, 1)),
  R =
    typeof FinalizationRegistry > 'u'
      ? { register: () => {}, unregister: () => {} }
      : new FinalizationRegistry(e => r.__wbg_tiffresult_free(e, 1));
function M(e, t) {
  return ((e = e >>> 0), J().subarray(e / 4, e / 4 + t));
}
function B(e, t) {
  return ((e = e >>> 0), w().subarray(e / 1, e / 1 + t));
}
var u = null;
function E() {
  return (
    (u === null ||
      u.buffer.detached === !0 ||
      (u.buffer.detached === void 0 && u.buffer !== r.memory.buffer)) &&
      (u = new DataView(r.memory.buffer)),
    u
  );
}
var y = null;
function J() {
  return ((y === null || y.byteLength === 0) && (y = new Float32Array(r.memory.buffer)), y);
}
function c(e, t) {
  return ((e = e >>> 0), $(w().subarray(e, e + t)));
}
var m = null;
function w() {
  return ((m === null || m.byteLength === 0) && (m = new Uint8Array(r.memory.buffer)), m);
}
function g(e, t) {
  let _ = t(e.length * 1, 1) >>> 0;
  return (w().set(e, _ / 1), (a = e.length), _);
}
function P(e, t, _) {
  if (_ === void 0) {
    let f = x.encode(e),
      b = t(f.length, 1) >>> 0;
    return (
      w()
        .subarray(b, b + f.length)
        .set(f),
      (a = f.length),
      b
    );
  }
  let n = e.length,
    s = t(n, 1) >>> 0,
    i = w(),
    o = 0;
  for (; o < n; o++) {
    let f = e.charCodeAt(o);
    if (f > 127) break;
    i[s + o] = f;
  }
  if (o !== n) {
    (o !== 0 && (e = e.slice(o)), (s = _(s, n, (n = o + e.length * 3), 1) >>> 0));
    let f = w().subarray(s + o, s + n),
      b = x.encodeInto(e, f);
    ((o += b.written), (s = _(s, n, o, 1) >>> 0));
  }
  return ((a = o), s);
}
function d(e) {
  let t = r.__wbindgen_externrefs.get(e);
  return (r.__externref_table_dealloc(e), t);
}
var A = new TextDecoder('utf-8', { ignoreBOM: !0 });
A.decode();
var V = 2146435072,
  W = 0;
function $(e) {
  return (
    (W += e.length),
    W >= V && ((A = new TextDecoder('utf-8', { ignoreBOM: !0 })), A.decode(), (W = e.length)),
    A.decode(e)
  );
}
var x = new TextEncoder();
'encodeInto' in x ||
  (x.encodeInto = function (e, t) {
    let _ = x.encode(e);
    return (t.set(_), { read: e.length, written: _.length });
  });
var a = 0,
  C,
  q,
  r;
function X(e, t) {
  return (
    (q = e),
    (r = e.exports),
    (C = t),
    (u = null),
    (y = null),
    (m = null),
    r.__wbindgen_start(),
    r
  );
}
async function G(e, t) {
  if (typeof Response == 'function' && e instanceof Response) {
    if (!e.ok)
      throw new Error(`failed to fetch Wasm: ${e.status} ${e.statusText} fetching '${e.url}'`);
    if (typeof WebAssembly.instantiateStreaming == 'function')
      try {
        return await WebAssembly.instantiateStreaming(e, t);
      } catch (s) {
        if (_(e.type) && e.headers.get('Content-Type') !== 'application/wasm')
          console.warn(
            '`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n',
            s
          );
        else throw s;
      }
    let n = await e.arrayBuffer();
    return await WebAssembly.instantiate(n, t);
  } else {
    let n = await WebAssembly.instantiate(e, t);
    return n instanceof WebAssembly.Instance ? { instance: n, module: e } : n;
  }
  function _(n) {
    switch (n) {
      case 'basic':
      case 'cors':
      case 'default':
        return !0;
    }
    return !1;
  }
}
var h;
async function z(e) {
  return r !== void 0
    ? r
    : (h === void 0 &&
        ((h = H(e)),
        h.catch(() => {
          h = void 0;
        })),
      h);
}
async function H(e) {
  (e !== void 0 &&
    (Object.getPrototypeOf(e) === Object.prototype
      ? ({ module_or_path: e } = e)
      : console.warn(
          'using deprecated parameters for the initialization function; pass a single object instead'
        )),
    e === void 0 && (e = new URL('wasm/jxl-wasm.wasm', import.meta.url)));
  let t = L();
  (typeof e == 'string' ||
    (typeof Request == 'function' && e instanceof Request) ||
    (typeof URL == 'function' && e instanceof URL)) &&
    (e = fetch(e));
  let { instance: _, module: n } = await G(await e, t);
  return X(_, n);
}
var v = null,
  j = null;
function N() {
  return [
    globalThis.__tiffVisualizerVendorAssets?.jxlWasm,
    new URL('./wasm/jxl-wasm.wasm', import.meta.url).href,
    new URL('../wasm/jxl-wasm.wasm', import.meta.url).href,
  ].filter(Boolean);
}
async function Q() {
  if (v) return v;
  if (j) return j;
  j = (async () => {
    let e = null;
    for (let _ of N())
      try {
        let n = await fetch(_);
        if (!n.ok) throw new Error(`HTTP ${n.status}`);
        return (
          await z({ module_or_path: await n.arrayBuffer() }),
          (v = {
            decode_jxl_fast: T,
            decode_dicom_fast: F,
            decode_tiff: S,
            decode_tiff_fast: O,
            decode_tiff_page: D,
            decode_tiff_page_fast: I,
            tiff_page_count: U,
          }),
          v
        );
      } catch (n) {
        e = n;
      }
    let t = e instanceof Error ? e.message : String(e);
    throw new Error(`Unable to initialize the JPEG XL decoder WASM (${t})`);
  })();
  try {
    return await j;
  } catch (e) {
    throw ((j = null), e);
  }
}
export { N as a, Q as b };
