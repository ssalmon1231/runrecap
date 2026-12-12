// Minimal random-access zip reader. Only the central directory and the entries we ask for are
// read from the File, so multi-gigabyte exports full of photos never load whole into memory.
import { inflateSync } from "./vendor/fflate.js";

const slice = async (blob, a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());

export async function openZip(blob) {
  const tailLen = Math.min(blob.size, 22 + 65535 + 20);
  const tail = await slice(blob, blob.size - tailLen, blob.size);
  const tv = new DataView(tail.buffer);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (tv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("NOT_ZIP");

  let count = tv.getUint16(eocd + 10, true), cdSize = tv.getUint32(eocd + 12, true), cdOff = tv.getUint32(eocd + 16, true);
  if (cdOff === 0xffffffff || cdSize === 0xffffffff || count === 0xffff) {
    // ZIP64: the locator sits right before the classic end record
    const loc = eocd - 20;
    if (loc < 0 || tv.getUint32(loc, true) !== 0x07064b50) throw new Error("NOT_ZIP");
    const recOff = Number(tv.getBigUint64(loc + 8, true));
    const rv = new DataView((await slice(blob, recOff, recOff + 56)).buffer);
    cdSize = Number(rv.getBigUint64(40, true));
    cdOff = Number(rv.getBigUint64(48, true));
  }

  const cd = await slice(blob, cdOff, cdOff + cdSize);
  const v = new DataView(cd.buffer);
  const utf8 = new TextDecoder("utf-8");
  const entries = new Map();
  let p = 0;
  while (p + 46 <= cd.length && v.getUint32(p, true) === 0x02014b50) {
    const method = v.getUint16(p + 10, true);
    let csize = v.getUint32(p + 20, true), usize = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    let off = v.getUint32(p + 42, true);
    const name = utf8.decode(cd.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, "/");
    let x = p + 46 + nameLen;
    const extraEnd = x + extraLen;
    while (x + 4 <= extraEnd) {
      const id = v.getUint16(x, true), size = v.getUint16(x + 2, true);
      if (id === 0x0001) {
        let q = x + 4;
        if (usize === 0xffffffff) { usize = Number(v.getBigUint64(q, true)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(v.getBigUint64(q, true)); q += 8; }
        if (off === 0xffffffff) off = Number(v.getBigUint64(q, true));
      }
      x += 4 + size;
    }
    if (!name.endsWith("/")) entries.set(name, { method, csize, usize, off });
    p += 46 + nameLen + extraLen + commentLen;
  }

  return {
    names: [...entries.keys()],
    has: name => entries.has(name),
    async read(name) {
      const e = entries.get(name);
      if (!e) return null;
      const h = new DataView((await slice(blob, e.off, e.off + 30)).buffer);
      const start = e.off + 30 + h.getUint16(26, true) + h.getUint16(28, true);
      const data = await slice(blob, start, start + e.csize);
      if (e.method === 0) return data;
      if (e.method === 8) return inflateSync(data, e.usize ? { out: new Uint8Array(e.usize) } : undefined);
      throw new Error("UNSUPPORTED_COMPRESSION");
    },
  };
}
