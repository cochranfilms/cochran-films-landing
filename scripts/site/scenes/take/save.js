/** Saves the visitor's film as a file, right here on their device: an MP4 if the browser can make one, a recording if not, and a poster if it can do neither. */
import { LONG } from './film.js';
import { mp4 } from './mp4.js';

const W = 720; const H = 1280; const FPS = 30; const RATE = 7e6;
const CODECS = ['avc1.64001f', 'avc1.4d401f', 'avc1.42e01f', 'vp09.00.31.08'];
const TAPES = ['video/mp4;codecs=avc1.64001f', 'video/mp4;codecs=avc1.42e01f', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
/** The frame the poster is made of: the end card, with their name on it. */
const POSTER = 13.8;
const ms = (n) => new Promise((go) => { setTimeout(go, n); });

async function codec() {
  if (!window.VideoEncoder || !window.VideoFrame) return null;
  for (const c of CODECS) {
    const config = { codec: c, width: W, height: H, bitrate: RATE, framerate: FPS, latencyMode: /** @type {const} */ ('quality'), ...(c.startsWith('avc') ? { avc: { format: /** @type {const} */ ('avc') } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* the next one, then */ }
  }
  return null;
}

/** @param {{ film: any, renderer: any, tell: (part: number) => void, breath: () => Promise<any>, stop: () => boolean, only?: string }} o @returns {Promise<{ blob: Blob, kind: string } | null>} */
export async function save({ film, renderer, tell, breath, stop, only = '' }) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const g = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { alpha: false, willReadFrequently: true }));
  const image = g.createImageData(W, H); const bytes = new Uint8Array(image.data.buffer); const n = Math.round(LONG * FPS);
  film.size(W, H);
  const shoot = async (t) => { film.at(t); const more = film.settled(); if (more) { await more; film.at(t); } film.draw(true); await renderer.readRenderTargetPixelsAsync(film.target, 0, 0, W, H, bytes); g.putImageData(image, 0, 0); };
  await film.cut(); if (stop()) return null;

  const config = !only || only === 'mp4' ? await codec() : null;
  if (config) try {
    const frames = []; let description = null; let failed = null;
    const encoder = new VideoEncoder({
      output: (chunk, more) => { const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data); const d = more?.decoderConfig?.description; if (d && !description) description = d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice(); frames.push({ data, key: chunk.type === 'key', time: Math.round((chunk.timestamp * FPS) / 1e6) }); },
      error: (e) => { failed = e; },
    });
    encoder.configure(config);
    for (let i = 0; i < n; i += 1) {
      await shoot(i / FPS); if (stop()) { encoder.close(); return null; } if (failed) throw failed;
      const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 }); frame.close();
      while (encoder.encodeQueueSize > 3) await ms(4);
      tell((i + 1) / n); await breath();
    }
    await encoder.flush(); encoder.close(); if (failed) throw failed;
    if (config.codec.startsWith('avc') && !description) throw new Error('no description');
    return { blob: mp4({ w: W, h: H, fps: FPS, codec: config.codec, description, frames }), kind: 'mp4' };
  } catch (e) { if (window.cxSoft) console.warn(e); await film.cut(); if (stop()) return null; }

  const type = !only || only === 'tape' ? window.MediaRecorder && canvas.captureStream && TAPES.find((t) => MediaRecorder.isTypeSupported(t)) : '';
  if (type) try {
    await shoot(0); const stream = canvas.captureStream(FPS); const tape = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: RATE }); const parts = [];
    tape.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; const done = new Promise((go, no) => { tape.onstop = () => go(null); tape.onerror = no; });
    tape.start(1000); const from = performance.now(); let t = 0;
    // This one is recorded as it plays, so it takes as long as the film does
    while (t < LONG) { await shoot(t); if (stop()) { tape.stop(); return null; } tell(t / LONG); await breath(); t = Math.max(t + 0.001, (performance.now() - from) / 1000); }
    tape.stop(); await done; stream.getTracks().forEach((k) => k.stop());
    const blob = new Blob(parts, { type: type.split(';')[0] }); if (blob.size > 20000) return { blob, kind: type.includes('mp4') ? 'mp4' : 'webm' };
  } catch (e) { if (window.cxSoft) console.warn(e); }

  await film.cut(); if (stop()) return null;
  for (const t of [film.list.flash - 0.05, film.list.flash + 0.01, 12.6, 13.2, POSTER]) await shoot(t); // walks up to it
  tell(1); const blob = await new Promise((go) => { canvas.toBlob(go, 'image/jpeg', 0.93); }); return blob ? { blob, kind: 'jpg' } : null;
}
