/* B-Board 단독 실행판 — .bboard(zip) 읽기 · 쓰기 (외부 라이브러리 없음)
   쓰기: 모두 STORED(압축 안 함 — 이미지 · 영상은 이미 압축됨). 읽기: STORED · DEFLATE(DecompressionStream). */
(function () {
  'use strict';
  var T = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  var enc = new TextEncoder(), dec = new TextDecoder();

  function toU8(d) {
    if (d instanceof Uint8Array) return Promise.resolve(d);
    if (typeof d === 'string') return Promise.resolve(enc.encode(d));
    if (d instanceof ArrayBuffer) return Promise.resolve(new Uint8Array(d));
    return d.arrayBuffer().then(function (b) { return new Uint8Array(b); });   // Blob · File
  }
  function dosTime(dt) {
    return { t: (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1),
             d: ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate() };
  }

  /* entries: [{name, data: string|Uint8Array|Blob}] → Promise<Blob> */
  function write(entries) {
    var parts = [], cdir = [], off = 0, now = dosTime(new Date());
    return entries.reduce(function (p, e) {
      return p.then(function () { return toU8(e.data); }).then(function (u8) {
        if (u8.length >= 0xFFFFFFFF || off >= 0xFFFFFFFF) throw new Error('4GB 를 넘는 보드는 파일로 저장할 수 없습니다.');
        var nm = enc.encode(e.name), crc = crc32(u8), h = new DataView(new ArrayBuffer(30));
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
        h.setUint16(10, now.t, true); h.setUint16(12, now.d, true); h.setUint32(14, crc, true);
        h.setUint32(18, u8.length, true); h.setUint32(22, u8.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
        parts.push(h.buffer, nm, u8);
        var c = new DataView(new ArrayBuffer(46));
        c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
        c.setUint16(12, now.t, true); c.setUint16(14, now.d, true); c.setUint32(16, crc, true); c.setUint32(20, u8.length, true); c.setUint32(24, u8.length, true);
        c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
        cdir.push(c.buffer, nm);
        off += 30 + nm.length + u8.length;
      });
    }, Promise.resolve()).then(function () {
      var cs = cdir.reduce(function (s, x) { return s + (x.byteLength || x.length); }, 0), z = new DataView(new ArrayBuffer(22));
      z.setUint32(0, 0x06054b50, true); z.setUint16(8, entries.length, true); z.setUint16(10, entries.length, true);
      z.setUint32(12, cs, true); z.setUint32(16, off, true);
      return new Blob(parts.concat(cdir, [z.buffer]), { type: 'application/zip' });
    });
  }

  function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('이 브라우저는 압축된 파일을 풀 수 없습니다 (iPadOS 16.4 이상 필요).'));
    var ds = new DecompressionStream('deflate-raw');
    var out = new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer();
    return out.then(function (b) { return new Uint8Array(b); });
  }

  /* buf: ArrayBuffer|Blob → Promise<{name: Uint8Array}> */
  function read(buf) {
    return (buf instanceof ArrayBuffer ? Promise.resolve(buf) : buf.arrayBuffer()).then(function (ab) {
      var u8 = new Uint8Array(ab), dv = new DataView(ab), e = -1;
      for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
      if (e < 0) throw new Error('zip 파일이 아닙니다.');
      var n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true), out = {}, jobs = [];
      if (p === 0xFFFFFFFF) throw new Error('4GB 를 넘는 파일은 열 수 없습니다.');
      for (var k = 0; k < n; k++) {
        if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip 목록이 깨졌습니다.');
        var meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true),
            xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
        var name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
        p += 46 + nl + xl + cl;
        if (/\/$/.test(name)) continue;
        var ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.subarray(ds, ds + csz);
        if (meth === 0) out[name] = data;
        else if (meth === 8) jobs.push(inflateRaw(data).then((function (nm) { return function (d) { out[nm] = d; }; })(name)));
      }
      return Promise.all(jobs).then(function () { return out; });
    });
  }

  window.BBZip = { read: read, write: write, crc32: crc32 };
})();
