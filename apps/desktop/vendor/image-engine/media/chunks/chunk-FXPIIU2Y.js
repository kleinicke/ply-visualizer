var D = class {
  constructor(e) {
    this.limit = e;
    this.active = 0;
    this.queue = [];
  }
  run(e, t, r = 0) {
    return new Promise((i, s) => {
      let o = () => {
          let u = this.queue.indexOf(a);
          (u >= 0 && this.queue.splice(u, 1),
            t?.removeEventListener('abort', o),
            s(new DOMException('Request cancelled', 'AbortError')));
        },
        a = {
          priority: r,
          cancel: o,
          run: () => {
            (t?.removeEventListener('abort', o),
              this.active++,
              Promise.resolve()
                .then(e)
                .then(i, s)
                .finally(() => {
                  (this.active--, this.drain());
                }));
          },
        };
      if (t?.aborted) {
        o();
        return;
      }
      (t?.addEventListener('abort', o, { once: !0 }),
        this.queue.push(a),
        this.queue.sort((u, c) => c.priority - u.priority),
        this.drain());
    });
  }
  drain() {
    for (; this.active < this.limit && this.queue.length;) this.queue.shift().run();
  }
};
var j = { 273: 'StripOffsets', 279: 'StripByteCounts', 324: 'TileOffsets', 325: 'TileByteCounts' },
  A = 16 * 1024,
  X = 16 * 1024 * 1024;
function C(n) {
  if (n?.aborted) throw new DOMException('TIFF request cancelled', 'AbortError');
}
var Z = class {
  constructor(e, t) {
    this.url = e;
    this.loadSignal = t;
    this.cache = new Map();
    this.bytes = 0;
    this.size = null;
    this.scheduler = new D(16);
  }
  get fileSize() {
    return this.size;
  }
  setLoadSignal(e) {
    (this.loadSignal?.aborted && (this.cache.clear(), (this.bytes = 0)), (this.loadSignal = e));
  }
  request(e, t, r, i = 0) {
    return this.scheduler.run(() => this.networkRequest(e, t, r), r, i);
  }
  async networkRequest(e, t, r) {
    if (
      (C(r),
      !Number.isSafeInteger(e) ||
        !Number.isSafeInteger(t) ||
        e < 0 ||
        t < 0 ||
        !Number.isSafeInteger(e + t))
    )
      throw new Error('Invalid TIFF byte range');
    if (!t) return new ArrayBuffer(0);
    let i = await fetch(this.url, {
      headers: { Range: `bytes=${e}-${e + t - 1}` },
      cache: 'no-store',
      signal: r,
    });
    if (i.status !== 206)
      throw (
        await i.body?.cancel(),
        i.ok
          ? new Error(`TIFF server must support byte ranges (HTTP ${i.status})`)
          : new Error(`TIFF request failed: HTTP ${i.status} ${i.statusText}`)
      );
    let s = i.headers.get('content-range'),
      o;
    if (s) {
      let u = /^bytes (\d+)-(\d+)\/(\d+|\*)$/i.exec(s);
      if (!u || Number(u[1]) !== e || Number(u[2]) >= e + t)
        throw (await i.body?.cancel(), new Error('TIFF server returned an unexpected range'));
      let c = Number(u[2]),
        d = u[3] === '*' ? this.size : Number(u[3]);
      if (
        c < e ||
        (d !== null &&
          (!Number.isSafeInteger(d) ||
            c !== Math.min(d, e + t) - 1 ||
            (this.size !== null && d !== this.size)))
      )
        throw (await i.body?.cancel(), new Error('TIFF server returned an inconsistent range'));
      ((o = c - e + 1), (this.size = d));
    }
    let a = await i.arrayBuffer();
    if (o !== void 0 && a.byteLength !== o)
      throw new Error('TIFF range response length differs from Content-Range');
    if (
      (a.byteLength < t && this.size === null && (this.size = e + a.byteLength), a.byteLength > t)
    )
      throw new Error('TIFF range response exceeds requested length');
    return a;
  }
  cached(e, t, r) {
    C(r);
    let i = `${e}:${t}`,
      s = this.cache.get(i);
    if (s) return (this.cache.delete(i), this.cache.set(i, s), s.promise.then(a => (C(r), a)));
    let o = this.request(e, t, this.loadSignal, 1).catch(a => {
      throw (this.cache.get(i)?.promise === o && (this.cache.delete(i), (this.bytes -= t)), a);
    });
    for (
      this.cache.set(i, { promise: o, size: t }), this.bytes += t;
      this.bytes > X && this.cache.size > 1;
    ) {
      let a = this.cache.keys().next().value;
      ((this.bytes -= this.cache.get(a).size), this.cache.delete(a));
    }
    return o.then(a => (C(r), a));
  }
  async header(e, t, r) {
    if (!Number.isSafeInteger(e) || !Number.isSafeInteger(t) || e < 0 || t < 0 || t > X)
      throw new Error('TIFF metadata range is too large or invalid');
    if ((this.size !== null && (t = Math.min(t, Math.max(0, this.size - e))), C(r), !t))
      return new ArrayBuffer(0);
    let i = Math.floor(e / A) * A;
    if (e + t <= i + A) return (await this.cached(i, A, r)).slice(e - i, e - i + t);
    let s = await Promise.all(
        Array.from({ length: Math.ceil((e + t - i) / A) }, (c, d) => this.cached(i + d * A, A, r))
      ),
      o = s.reduce((c, d) => c + d.byteLength, 0) - (e - i),
      a = new Uint8Array(Math.max(0, Math.min(o, t))),
      u = 0;
    for (let [c, d] of s.entries()) {
      let h = c === 0 ? e - i : 0,
        l = Math.min(d.byteLength - h, a.length - u);
      if (l <= 0) break;
      (a.set(new Uint8Array(d, h, l), u), (u += l));
    }
    return a.buffer;
  }
  async fetch(e, t) {
    return Promise.all(e.map(r => this.request(r.offset, r.length, t || this.loadSignal)));
  }
  async close() {
    (this.cache.clear(), (this.bytes = 0));
  }
};
async function q(n, e, t) {
  let r = t,
    i = await e.fromCustomClient(
      {
        request: async ({ headers: s, signal: o }) => {
          let a = await fetch(n, { headers: s, signal: o || r, cache: 'no-store' });
          if (a.status !== 206)
            throw (
              await a.body?.cancel(),
              a.ok
                ? new Error(`TIFF server must support byte ranges (HTTP ${a.status})`)
                : new Error(`TIFF request failed: HTTP ${a.status} ${a.statusText}`)
            );
          return {
            ok: a.ok,
            status: a.status,
            getHeader: u => a.headers.get(u),
            getData: () => a.arrayBuffer(),
          };
        },
      },
      { blockSize: 64 * 1024, cacheSize: 256, allowFullFile: !1 },
      t
    );
  return (
    (i.setLoadSignal = s => {
      r = s;
    }),
    i
  );
}
async function me(n, e, t, r) {
  if (!t?.remote_tiff_ifd || !e.GeoTIFF?.fromSource || !e.GeoTIFFImage?.prototype?.getTileOrStrip)
    return q(n, e, r);
  let i = new Z(n, r),
    s = new Uint8Array(await i.header(0, 16, r)),
    o = JSON.parse(t.remote_tiff_header(s)),
    a = [],
    u = new Set(),
    c = o.firstOffset;
  try {
    for (; c;) {
      if ((C(r), u.has(c) || a.length >= 4096)) throw new Error('Invalid TIFF directory chain');
      u.add(c);
      let g = new Uint8Array(await i.header(c, 8, r)),
        f = JSON.parse(t.remote_tiff_ifd(s, g, c));
      if (
        (g.length < f.length &&
          ((g = new Uint8Array(await i.header(c, f.length, r))),
          (f = JSON.parse(t.remote_tiff_ifd(s, g, c)))),
        !f.tables)
      )
        throw new Error('Truncated TIFF directory');
      (a.push(f), (c = f.nextOffset));
    }
  } catch (g) {
    if ((C(r), await i.close(), !String(g).includes('Unsupported TIFF block index type'))) throw g;
    return (
      console.warn('[RemoteTIFF] Lazy index unsupported; using existing directory reader:', g),
      q(n, e, r)
    );
  }
  let d = a.flatMap(g => g.patches),
    h = {
      get fileSize() {
        return i.fileSize;
      },
      close: () => i.close(),
      fetch: async (g, f) =>
        Promise.all(
          g.map(async S => {
            let y = new Uint8Array(await i.header(S.offset, S.length, f));
            for (let T of d) {
              let p = Math.max(S.offset, T.offset),
                m = Math.min(S.offset + y.length, T.offset + T.bytes.length);
              m > p && y.set(T.bytes.slice(p - T.offset, m - T.offset), p - S.offset);
            }
            return y.buffer;
          })
        ),
    },
    l = await e.GeoTIFF.fromSource(h, { cache: !1 }, r);
  l.setLoadSignal = g => i.setLoadSignal(g);
  let b = l.getImage.bind(l),
    x = new Map();
  return (
    (l.getImage = (g = 0) => (
      x.has(g) ||
        x.set(
          g,
          (async () => {
            let f = await b(g),
              S = a[g]?.tables || [];
            f.source = i;
            for (let p of S) {
              let m = Object.create(null);
              (Object.defineProperties(m, {
                length: { value: p.count },
                lazyTiffIndex: { value: !0 },
              }),
                (f.fileDirectory[j[p.tag]] = m));
            }
            let y = new Map(),
              T = f.getTileOrStrip.bind(f);
            return (
              (f.getTileOrStrip = async (p, m, I, O, M) => {
                let F = Math.ceil(f.getWidth() / f.getTileWidth()),
                  N = Math.ceil(f.getHeight() / f.getTileHeight()),
                  w = m * F + p + (f.planarConfiguration === 2 ? I * F * N : 0);
                return (
                  await Promise.all(
                    S.map(async z => {
                      if (!Number.isSafeInteger(w) || w < 0 || w >= z.count)
                        throw new Error('TIFF block index out of bounds');
                      let E = f.fileDirectory[j[z.tag]];
                      if (E[w] !== void 0) return;
                      let Q = await i.header(z.offset + w * z.itemBytes, z.itemBytes, M),
                        ee = t.remote_tiff_index_values(
                          new Uint8Array(Q),
                          z.itemBytes,
                          o.littleEndian
                        )[0];
                      if (E[w] !== void 0) return;
                      Object.defineProperty(E, w, { value: ee, configurable: !0 });
                      let $ = y.get(z.tag) || [];
                      ($.push(w), $.length > 4096 && delete E[$.shift()], y.set(z.tag, $));
                    })
                  ),
                  C(M),
                  T(p, m, I, O, M)
                );
              }),
              f
            );
          })()
        ),
      x.get(g)
    )),
    console.log(`[RemoteTIFF] Lazy directory: ${a.length} images`),
    l
  );
}
function de(n, e, t) {
  let r = Math.max(1, n * e * Math.max(1, t) * 16);
  return Math.max(1, Math.min(16, Math.floor((64 * 1024 * 1024) / r)));
}
var Y = { bands: [], dataset: {} };
function be(n, e, t) {
  let r = n?.bands.find(i => i.sample === e);
  return r ? t * (r.scale ?? 1) + (r.offset ?? 0) : t;
}
function ge(n) {
  return !!n?.bands.some(
    e => (e.scale !== void 0 && e.scale !== 1) || (e.offset !== void 0 && e.offset !== 0)
  );
}
function pe(n, e) {
  return n?.bands.find(t => t.sample === e)?.description || '';
}
function U(n, e) {
  let t = n.get(e);
  return (t || ((t = { sample: e }), n.set(e, t)), t);
}
function te(n) {
  if (!n || !/<GDALMetadata/i.test(n)) return { bands: [], dataset: {} };
  let e = new Map(),
    t = {},
    r = /<Item\b([^>]*)>([\s\S]*?)<\/Item>/gi,
    i;
  for (; (i = r.exec(n)) !== null;) {
    let s = i[1],
      o = i[2].trim(),
      a = b => {
        let x = new RegExp(`\\b${b}\\s*=\\s*"([^"]*)"`, 'i').exec(s);
        return x ? x[1] : void 0;
      },
      u = (a('name') || '').toUpperCase(),
      c = a('sample');
    if (c === void 0) {
      u && (t[u] = o);
      continue;
    }
    let d = Number(c);
    if (!Number.isFinite(d) || d < 0) continue;
    let h = (a('role') || '').toLowerCase(),
      l = Number(o);
    h === 'scale' || u === 'SCALE'
      ? Number.isFinite(l) && (U(e, d).scale = l)
      : h === 'offset' || u === 'OFFSET'
        ? Number.isFinite(l) && (U(e, d).offset = l)
        : h === 'description' || u === 'DESCRIPTION'
          ? o && (U(e, d).description = o)
          : (h === 'unittype' || u === 'UNITTYPE' || u === 'UNITS') && o && (U(e, d).unit = o);
  }
  return { bands: [...e.values()].sort((s, o) => s.sample - o.sample), dataset: t };
}
function he(n) {
  if (!Array.isArray(n)) return Y;
  for (let e of n) {
    let t = String(e?.name || ''),
      r = /unknown\((\d+)\)/i.exec(t);
    if (!(e?.tag === 42112 || (!!r && Number(r[1]) === 42112)) && !/^gdal_?metadata$/i.test(t))
      continue;
    let s = te(String(e.value));
    if (s.bands.length || Object.keys(s.dataset).length) return s;
  }
  return Y;
}
function xe(n) {
  if (!n) return null;
  try {
    let e = JSON.parse(n);
    return !e || typeof e != 'object' ? null : e;
  } catch {
    return null;
  }
}
function ne(n, e, t) {
  let r = n?.transform;
  if (!r || r.length < 6) return null;
  let i = n.pixelIsPoint ? 0 : 0.5,
    s = e + i,
    o = t + i;
  return { x: r[0] * s + r[1] * o + r[2], y: r[3] * s + r[4] * o + r[5] };
}
function _(n, e, t) {
  let r = n >= 0 ? e : t;
  return `${Math.abs(n).toFixed(6)}\xB0${r}`;
}
function Se(n, e, t) {
  let r = ne(n, e, t);
  if (!r) return '';
  if (n.isGeographic) return `${_(r.y, 'N', 'S')} ${_(r.x, 'E', 'W')}`;
  let i = n.unit === 'metre' ? ' m' : n.unit ? ` ${n.unit}` : '';
  return `E ${r.x.toFixed(2)}${i}, N ${r.y.toFixed(2)}${i}`;
}
function re(n) {
  return n.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (e, t) => {
    let r = t.toLowerCase();
    if (r === 'amp') return '&';
    if (r === 'lt') return '<';
    if (r === 'quot') return '"';
    if (r === 'apos') return "'";
    let i = r.startsWith('#x') ? 16 : 10,
      s = r.slice(i === 16 ? 2 : 1),
      o = parseInt(s, i);
    return Number.isFinite(o) ? String.fromCodePoint(o) : e;
  });
}
function J(n) {
  let e = {},
    t = /([\w:.-]+)\s*=\s*(["'])([\s\S]*?)\2/g,
    r;
  for (; (r = t.exec(n));) {
    let i = r[1],
      s = i.includes(':') ? i.slice(i.lastIndexOf(':') + 1) : i;
    e[s] = re(r[3]);
  }
  return e;
}
function L(n, e) {
  let t = e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    r = new RegExp(`<(?:[\\w.-]+:)?${t}\\b([^>]*)>`, 'gi'),
    i = [],
    s;
  for (; (s = r.exec(n));) i.push(J(s[1]));
  return i;
}
function k(n, e) {
  return L(n, e)[0] || null;
}
function ie(n, e) {
  let t = e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (
    new RegExp(`<(?:[\\w.-]+:)?${t}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${t}\\s*>`, 'i').exec(
      n
    )?.[1] || ''
  );
}
function B(n, e) {
  let t = e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    r = new RegExp(
      `<(?:[\\w.-]+:)?${t}\\b([^>]*?)(?:\\/\\s*>|>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${t}\\s*>)`,
      'gi'
    ),
    i = [],
    s;
  for (; (s = r.exec(n));) i.push({ attributes: J(s[1]), body: s[2] || '' });
  return i;
}
function P(n, e) {
  let t = Number(n);
  return Number.isInteger(t) && t > 0 ? t : e;
}
function R(n, e) {
  let t = Number(n);
  return Number.isInteger(t) && t >= 0 ? t : e;
}
function v(n) {
  if (n === void 0 || n === '') return;
  let e = Number(n);
  return Number.isFinite(e) ? e : void 0;
}
function G(n) {
  return `${n.c},${n.z},${n.t}`;
}
function H(n, e) {
  return e === 'C' ? n.planeSizeC : e === 'Z' ? n.sizeZ : n.sizeT;
}
function W(n) {
  let e = n
    .toUpperCase()
    .replace(/X|Y/g, '')
    .split('')
    .filter(t => t === 'C' || t === 'Z' || t === 'T');
  for (let t of ['Z', 'C', 'T']) e.includes(t) || e.push(t);
  return e;
}
function K(n, e) {
  let t = 0,
    r = 1;
  for (let i of W(n.dimensionOrder)) {
    let s = i === 'C' ? e.c : i === 'Z' ? e.z : e.t;
    ((t += s * r), (r *= H(n, i)));
  }
  return t;
}
function V(n, e) {
  let t = Math.max(0, e),
    r = { c: 0, z: 0, t: 0 };
  for (let i of W(n.dimensionOrder)) {
    let s = Math.max(1, H(n, i)),
      o = t % s;
    ((t = Math.floor(t / s)), i === 'C' ? (r.c = o) : i === 'Z' ? (r.z = o) : (r.t = o));
  }
  return r;
}
function se(n, e, t) {
  let r = 0;
  for (let s = 0; s < n.length; s++) {
    if (e === r || e === s) return s;
    r += Math.max(1, n[s].samplesPerPixel);
  }
  let i = Math.max(n.length, t) - 1;
  return Math.max(0, Math.min(i, e));
}
function ae(n) {
  return Number.isFinite(n) ? `#${(Number(n) >>> 0).toString(16).padStart(8, '0')}` : void 0;
}
function Te(n) {
  for (let e of n || []) {
    if (!(e.tag === 270 || /(^|\b)ImageDescription\b/i.test(String(e.name || '')))) continue;
    let r = String(e.value || '')
      .replace(/^\uFEFF/, '')
      .trim();
    if (/(?:<\?xml[\s\S]*?\?>\s*)?<(?:(?:[\w.-]+):)?OME\b/i.test(r)) return r;
  }
}
function oe(n, e, t, r) {
  let i = ie(r, 'Pixels') || r,
    s = k(r, 'Pixels');
  if (!s) return null;
  let o = /^[XYZCT]{5}$/i.test(s.DimensionOrder || '') ? s.DimensionOrder.toUpperCase() : 'XYZCT',
    a = P(s.SizeC, 1),
    u = P(s.SizeZ, 1),
    c = P(s.SizeT, 1),
    h = L(i, 'Channel').map((m, I) => {
      let O = v(m.Color);
      return {
        id: m.ID,
        name: m.Name || m.Fluor || `Channel ${I + 1}`,
        color: O,
        colorCss: ae(O),
        samplesPerPixel: P(m.SamplesPerPixel, 1),
      };
    }),
    l = h.length || a,
    x = h.reduce((m, I) => m + I.samplesPerPixel, 0) === a ? l : a,
    f = k(r, 'ObjectiveSettings')?.ID,
    S = L(n, 'Objective'),
    y = S.find(m => f && m.ID === f) || S[0],
    T = y
      ? {
          id: y.ID,
          manufacturer: y.Manufacturer,
          model: y.Model,
          serialNumber: y.SerialNumber,
          nominalMagnification: v(y.NominalMagnification),
          lensNA: v(y.LensNA),
          immersion: y.Immersion,
          correction: y.Correction,
        }
      : void 0,
    p = {
      xml: n,
      creator: e.Creator,
      uuid: e.UUID,
      imageId: t.ID,
      imageName: t.Name,
      pixelsId: s.ID,
      dimensionOrder: o,
      sizeX: P(s.SizeX, 1),
      sizeY: P(s.SizeY, 1),
      sizeC: a,
      sizeZ: u,
      sizeT: c,
      planeSizeC: x,
      pixelType: s.Type,
      physicalSizeX: v(s.PhysicalSizeX),
      physicalSizeXUnit: s.PhysicalSizeXUnit,
      physicalSizeY: v(s.PhysicalSizeY),
      physicalSizeYUnit: s.PhysicalSizeYUnit,
      physicalSizeZ: v(s.PhysicalSizeZ),
      physicalSizeZUnit: s.PhysicalSizeZUnit,
      timeIncrement: v(s.TimeIncrement),
      timeIncrementUnit: s.TimeIncrementUnit,
      channels: h,
      objective: T,
      objectiveSettingsId: f,
      tiffData: [],
      expectedPlaneCount: x * u * c,
      coordinateToIfd: {},
      ifdToCoordinate: {},
      coordinateToPlane: {},
    };
  if (
    ((p.tiffData = B(i, 'TiffData').map(m => {
      let I = m.attributes,
        O = B(m.body, 'UUID')[0],
        M = O?.attributes || {};
      return {
        ifd: R(I.IFD, 0),
        firstC: se(h, R(I.FirstC, 0), p.planeSizeC),
        firstZ: R(I.FirstZ, 0),
        firstT: R(I.FirstT, 0),
        planeCount: P(I.PlaneCount, I.IFD === void 0 ? p.expectedPlaneCount : 1),
        fileName: M.FileName,
        uuid: O?.body.trim() || void 0,
      };
    })),
    p.tiffData.length > 0)
  )
    for (let m of p.tiffData) {
      let I = { c: m.firstC, z: m.firstZ, t: m.firstT },
        O = K(p, I),
        M = !m.fileName || (!!p.uuid && m.uuid === p.uuid);
      for (let F = 0; F < m.planeCount; F++) {
        let N = V(p, O + F),
          w = m.ifd + F;
        (M && ((p.coordinateToIfd[G(N)] = w), (p.ifdToCoordinate[String(w)] = N)),
          (p.coordinateToPlane[G(N)] = { ...N, ifd: w, fileName: m.fileName, uuid: m.uuid }));
      }
    }
  return p;
}
function ue(n) {
  let e = String(n || '')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!/<(?:(?:[\w.-]+):)?OME\b/i.test(e)) return [];
  let t = k(e, 'OME') || {};
  return B(e, 'Image')
    .map(r => oe(e, t, r.attributes, r.body))
    .filter(r => !!r);
}
function we(n) {
  let e = ue(n);
  return e.length === 0
    ? null
    : ((e[0].images = e.map(t => {
        let r = { ...t };
        return (delete r.images, r);
      })),
      e[0]);
}
function Oe(n) {
  let e = l => (n || []).find(b => b?.tag === l || b?.name === `Unknown(${l})`),
    t = l => (String(l || '').match(/\d+/g) || []).map(Number),
    r = t(e(50838)?.value),
    i = Uint8Array.from(t(e(50839)?.value));
  if (r.length < 2 || i.length < 4) return [];
  let s = String.fromCharCode(i[0], i[1], i[2], i[3]),
    o = s === 'JIJI';
  if (s !== 'IJIJ' && !o) return [];
  let a = r[0];
  if (a < 12 || (a - 4) % 8 !== 0 || a > i.length) return [];
  let u = new DataView(i.buffer, i.byteOffset, i.byteLength),
    c = [],
    d = 1,
    h = a;
  for (let l = 4; l < a; l += 8) {
    let b = String.fromCharCode(i[l], i[l + 1], i[l + 2], i[l + 3]),
      x = o ? [...b].reverse().join('') : b,
      g = u.getUint32(l + 4, o);
    for (let f = 0; f < g; f++) {
      let S = r[d++];
      if (!Number.isInteger(S) || h + S > i.length) return c;
      if (x === 'labl') {
        let y = '';
        for (let T = h; T + 1 < h + S; T += 2) y += String.fromCharCode(u.getUint16(T, o));
        c.push(y.replace(/\0+$/, '').trim());
      }
      h += S;
    }
  }
  return c;
}
function ze(n, e, t, r, i = []) {
  if (!n.startsWith('ImageJ=')) return null;
  let s = Object.fromEntries(
      n
        .replace(/\0/g, '')
        .split(/\r?\n/)
        .map(b => {
          let x = b.indexOf('=');
          return [b.slice(0, x), b.slice(x + 1)];
        })
    ),
    o = b => (s[b] === void 0 ? 1 : Number(s[b])),
    a = o('channels'),
    u = o('slices'),
    c = o('frames'),
    d = a * u * c;
  if (
    ![a, u, c, e, t].every(b => Number.isSafeInteger(b) && b > 0) ||
    d !== r ||
    Number(s.images) !== d
  )
    return null;
  let l = (i.length === d || i.length === a) && i.slice(0, a).some(b => !!b) ? i.slice(0, a) : [];
  return {
    metadataFormat: 'ImageJ',
    xml: '',
    dimensionOrder: 'XYCZT',
    sizeX: e,
    sizeY: t,
    sizeC: a,
    planeSizeC: a,
    sizeZ: u,
    sizeT: c,
    channels: Array.from({ length: a }, (b, x) => ({ name: l[x] || '', samplesPerPixel: 1 })),
    tiffData: [],
    expectedPlaneCount: d,
    coordinateToIfd: {},
    ifdToCoordinate: {},
    coordinateToPlane: {},
  };
}
function Ce(n) {
  let e = String(n || '')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!/<(?:(?:[\w.-]+):)?OME\b/i.test(e)) return null;
  let t = B(e, 'BinaryOnly')[0]?.attributes;
  return t?.MetadataFile ? { metadataFile: t.MetadataFile, uuid: t.UUID } : null;
}
function Me(n, e) {
  let t = {
    c: Math.max(0, Math.min(n.planeSizeC - 1, Math.trunc(e.c))),
    z: Math.max(0, Math.min(n.sizeZ - 1, Math.trunc(e.z))),
    t: Math.max(0, Math.min(n.sizeT - 1, Math.trunc(e.t))),
  };
  return n.coordinateToIfd[G(t)] ?? K(n, t);
}
function Fe(n, e) {
  return n.ifdToCoordinate[String(e)] || V(n, e);
}
export {
  me as a,
  de as b,
  be as c,
  ge as d,
  pe as e,
  he as f,
  xe as g,
  Se as h,
  Te as i,
  we as j,
  Oe as k,
  ze as l,
  Ce as m,
  Me as n,
  Fe as o,
};
