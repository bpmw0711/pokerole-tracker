// 圖片角色卡的 PNG 資料區塊：把角色資料寫進 PNG 的 iTXt 區塊、再讀回來。
// 區塊：pkr-card＝角色卡 JSON（pkr-card/1）；pkr-art＝玩家上傳的原圖（data: 網址，供重新裁切）。
// 圖片本身照常顯示；Discord 以附件傳送時區塊會保留（重新壓縮圖片的平台會弄掉）。
(function (root) {
  'use strict';
  const N = {};
  const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const latin = (s) => Uint8Array.from(s, (ch) => ch.charCodeAt(0));

  N.isPng = (u8) => SIG.every((b, i) => u8[i] === b);

  // 列出所有區塊 [{type, data, start, end}]
  N.chunks = (u8) => {
    if (!N.isPng(u8)) throw new Error('不是 PNG 圖片');
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = [];
    let p = 8;
    while (p + 12 <= u8.length) {
      const len = dv.getUint32(p), type = String.fromCharCode(...u8.subarray(p + 4, p + 8));
      out.push({ type, data: u8.subarray(p + 8, p + 8 + len), start: p, end: p + 12 + len });
      p += 12 + len;
      if (type === 'IEND') break;
    }
    return out;
  };

  function chunk(type, data) {
    const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    out.set(latin(type), 4); out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  }
  // iTXt：關鍵字 \0 壓縮旗標(0) 壓縮方式(0) 語言標籤 \0 翻譯關鍵字 \0 文字(UTF-8)
  const itxt = (key, text) => { const k = latin(key), t = enc.encode(text), d = new Uint8Array(k.length + 5 + t.length); d.set(k, 0); d.set(t, k.length + 5); return chunk('iTXt', d); };

  // 讀 iTXt／tEXt 的文字區塊 → {關鍵字: 文字}
  N.readText = (u8) => {
    const out = {};
    for (const c of N.chunks(u8)) {
      if (c.type !== 'iTXt' && c.type !== 'tEXt') continue;
      const z = c.data.indexOf(0); if (z < 0) continue;
      const key = String.fromCharCode(...c.data.subarray(0, z));
      if (c.type === 'tEXt') { out[key] = dec.decode(c.data.subarray(z + 1)); continue; }
      if (c.data[z + 1] !== 0) continue; // 壓縮過的 iTXt：我們不會寫，略過
      let p = z + 3; p = c.data.indexOf(0, p) + 1; p = c.data.indexOf(0, p) + 1;
      out[key] = dec.decode(c.data.subarray(p));
    }
    return out;
  };

  // 把文字區塊寫進 PNG（同名的舊區塊會先拿掉），放在 IEND 前面
  N.writeText = (u8, entries) => {
    const keys = new Set(Object.keys(entries));
    const parts = [u8.subarray(0, 8)];
    for (const c of N.chunks(u8)) {
      if (c.type === 'IEND') { for (const [k, v] of Object.entries(entries)) if (v != null) parts.push(itxt(k, v)); }
      else if (c.type === 'iTXt' || c.type === 'tEXt') {
        const z = c.data.indexOf(0), key = z > 0 ? String.fromCharCode(...c.data.subarray(0, z)) : '';
        if (keys.has(key)) continue;
      }
      parts.push(u8.subarray(c.start, c.end));
    }
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };

  // 角色卡專用
  N.KEY = 'pkr-card'; N.ART = 'pkr-art';
  N.embed = (u8, card, art) => N.writeText(u8, { [N.KEY]: JSON.stringify(card), [N.ART]: art || null });
  N.extract = (u8) => {
    const t = N.readText(u8);
    if (!t[N.KEY]) return null;
    return { card: JSON.parse(t[N.KEY]), art: t[N.ART] || '' };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = N;
  root.PKPNG = N;
})(typeof window !== 'undefined' ? window : globalThis);
