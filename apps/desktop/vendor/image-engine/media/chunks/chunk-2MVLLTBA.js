import { a as A } from './chunk-LPBIDKCP.js';
import { f as _ } from './chunk-KINXML5M.js';
var l = class extends Error {};
async function p(h, t, r, n) {
  let e = await fetch(h, { headers: { Range: `bytes=${t}-${t + r - 1}` }, signal: n });
  if (e.status !== 206)
    throw (e.body?.cancel().catch(() => {}), new l(`Range request answered ${e.status}`));
  let o = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(e.headers.get('content-range') || ''),
    a = Number(o?.[3]),
    s = Math.min(r, a - t);
  if (!Number.isSafeInteger(a) || s <= 0 || Number(o?.[1]) !== t || Number(o?.[2]) !== t + s - 1)
    throw (e.body?.cancel().catch(() => {}), new l('Invalid Content-Range'));
  let i = new Uint8Array(await e.arrayBuffer());
  if (i.length !== s) throw new l('Incomplete range');
  return { bytes: i, total: a };
}
var x = /\[need-range:(\d+):(\d+)\]/,
  z = 4 * 1024 * 1024,
  T = 64 * 1024 * 1024,
  N = 256,
  S = class h {
    constructor(t, r, n) {
      this.source = n;
      this._retained = [];
      this.bytesRead = 0;
      this.lastRoundTrips = 0;
      this.lastWorkerMs = 0;
      ((this.src = t), (this.size = r));
    }
    static async open(t, r) {
      try {
        let { bytes: n, total: e } = await p(t, 0, 1, r);
        return !(e > 0) || n.length !== 1 ? null : new h(t, e);
      } catch (n) {
        if (r?.aborted) throw n;
        return null;
      }
    }
    static async openArray(t, r, n) {
      let { source: e, header: o } = _(t) || {},
        a = r === 'npy' ? A : 8 * 1024 * 1024,
        s = r === 'npy' ? 4096 : 544;
      if (e && e.size < a) return null;
      let { bytes: i, total: f } = e
        ? { bytes: o && o.length >= s ? o.subarray(0, s) : await e.read(0, s, n), total: e.size }
        : await p(t, 0, s, n);
      if (f < a || (i[0] === 31 && i[1] === 139)) return null;
      let d = new h(t, f, e);
      return (d._retain({ offset: 0, bytes: i }), (d.bytesRead = i.length), d);
    }
    _retain(t) {
      if (t.bytes.length > z) return;
      this._retained.push(t);
      let r = this._retained.reduce((n, e) => n + e.bytes.length, 0);
      for (; r > T && this._retained.length > 1;) r -= this._retained.shift().bytes.length;
    }
    async decode(t, r, n, e) {
      let o = [],
        a = 0;
      for (let s = 0; s <= N; s++) {
        let i = [...this._retained, ...o],
          f = i.reduce((c, v) => c + v.bytes.length, 0),
          d = new Uint8Array(f),
          m = [],
          E = [],
          R = 0;
        for (let c of i)
          (d.set(c.bytes, R), m.push(c.offset), E.push(c.bytes.length), (R += c.bytes.length));
        let P = performance.now(),
          u = await t.decode(`${r}-ranged`, d.buffer, {
            ...n,
            rangedOffsets: m,
            rangedLengths: E,
            fileSize: this.size,
          });
        if (((a += performance.now() - P), e?.aborted))
          throw new DOMException('Load superseded', 'AbortError');
        if (!u) throw new Error('Decode worker unavailable');
        if (u.ok) {
          if (((this.lastRoundTrips = s), (this.lastWorkerMs = a), r !== 'nifti' && r !== 'npy'))
            for (let c of o) this._retain(c);
          return u.result;
        }
        let b = x.exec(String(u.error || ''));
        if (!b) throw new Error(String(u.error || `${r} decode failed`));
        let y = Number(b[1]),
          g = Number(b[2]),
          { bytes: w, total: k } = this.source
            ? { bytes: await this.source.read(y, g, e), total: this.source.size }
            : await p(this.src, y, g, e);
        if (k !== this.size || w.length !== g) throw new l('File size changed');
        ((this.bytesRead += w.length), o.push({ offset: y, bytes: w }));
      }
      throw new Error(`${r} needed more than ${N} reads`);
    }
  };
export { l as a, p as b, S as c };
