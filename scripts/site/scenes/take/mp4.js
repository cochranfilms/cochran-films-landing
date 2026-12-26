/**
 * Puts encoded frames in an MP4 file, with everything a player needs to know at the front so it starts right away. One video
 * track, no sound, an even number of frames a second.
 */
const text = new TextEncoder();
const u32 = (...v) => { const b = new Uint8Array(v.length * 4); const d = new DataView(b.buffer); v.forEach((n, i) => d.setUint32(i * 4, n >>> 0)); return b; };
const u16 = (...v) => { const b = new Uint8Array(v.length * 2); const d = new DataView(b.buffer); v.forEach((n, i) => d.setUint16(i * 2, n & 0xffff)); return b; };
const u8 = (...v) => new Uint8Array(v);
const join = (parts) => { const b = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; parts.forEach((p) => { b.set(p, at); at += p.length; }); return b; };
const box = (name, ...parts) => { const body = join(parts); return join([u32(body.length + 8), text.encode(name), body]); };
const full = (name, version, flags, ...parts) => box(name, u32((version << 24) | flags), ...parts);
const SQUARE = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

/**
 * @param {{ w: number, h: number, fps: number, codec: string, description?: Uint8Array | null, frames: { data: Uint8Array, key: boolean, time: number }[] }} o
 * codec: what the encoder was asked for, avc1… or vp09…. time: when a frame is shown, counted in frames.
 */
export function mp4({ w, h, fps, codec, description, frames }) {
  const tick = 512; const scale = fps * tick; const n = frames.length; const long = n * tick; const avc = codec.startsWith('avc');
  const color = box('colr', text.encode('nclx'), u16(1, 1, 1), u8(0)); // BT.709, which is what the browser turned the picture into
  let how;
  if (avc) how = box('avcC', description || new Uint8Array());
  else { const [, p, l, d] = codec.split('.').map(Number); how = full('vpcC', 1, 0, u8(p || 0, l || 31, ((d || 8) << 4) | (1 << 1), 1, 1, 1), u16(0)); }
  const entry = box(avc ? 'avc1' : 'vp09', u32(0), u16(0, 1), u16(0, 0), u32(0, 0, 0), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(0x18, 0xffff), how, color, box('pasp', u32(1, 1)));
  const late = frames.map((f, i) => (f.time - i) * tick); const keys = frames.flatMap((f, i) => (f.key ? [i + 1] : []));
  const head = (at) => {
    const table = box('stbl', full('stsd', 0, 0, u32(1), entry), full('stts', 0, 0, u32(1, n, tick)), full('stss', 0, 0, u32(keys.length, ...keys)), ...(late.some(Boolean) ? [full('ctts', 1, 0, u32(n, ...late.flatMap((d) => [1, d])))] : []), full('stsc', 0, 0, u32(1, 1, n, 1)), full('stsz', 0, 0, u32(0, n, ...frames.map((f) => f.data.length))), full('stco', 0, 0, u32(1, at)));
    const media = box('mdia', full('mdhd', 0, 0, u32(0, 0, scale, long), u16(0x55c4, 0)), full('hdlr', 0, 0, u32(0), text.encode('vide'), u32(0, 0, 0), text.encode('Video\0')), box('minf', full('vmhd', 0, 1, u16(0, 0, 0, 0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), table));
    return box('moov', full('mvhd', 0, 0, u32(0, 0, scale, long, 0x10000), u16(0x100, 0), u32(0, 0), SQUARE, u32(0, 0, 0, 0, 0, 0, 2)), box('trak', full('tkhd', 0, 3, u32(0, 0, 1, 0, long, 0, 0), u16(0, 0, 0, 0), SQUARE, u32(w << 16, h << 16)), media));
  };
  const first = box('ftyp', text.encode('isom'), u32(0x200), text.encode(avc ? 'isomiso2avc1mp41' : 'isomiso2vp09mp41')); const size = head(0).length;
  const body = frames.reduce((s, f) => s + f.data.length, 0);
  return new Blob([first, head(first.length + size + 8), u32(body + 8), text.encode('mdat'), ...frames.map((f) => f.data)], { type: 'video/mp4' });
}
