/**
 * Puts the branding film together: the shots from render.mjs, in order, with the music from score.py, into public/assets/video.
 *   node film/finish.mjs                 everything: branding-wide and branding-tall, three files each, and their covers
 *   node film/finish.mjs wide h264       only that one (h264, hevc, av1 or covers)
 * h264 plays anywhere. hevc and av1 are smaller and sharper, for devices with a chip that plays them. branding.js picks.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const work = process.env.FILM_WORK || '/tmp/cf-film';
const out = new URL('../../../public/assets/video/', import.meta.url).pathname; mkdirSync(out, { recursive: true });
const ORDER = ['logo', 'face', 'brand', 'world', 'made', 'dress', 'cast', 'job', 'crew', 'from', 'to', 'run', 'end'];
const ff = (...a) => new Promise((go, no) => { spawn('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: ['ignore', 'inherit', 'ignore'] }).on('close', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : go(0))); });
const COLOR = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const [onlySize, onlyKind] = process.argv.slice(2);
for (const size of ['wide', 'tall'].filter((s) => !onlySize || s === onlySize)) {
  const missing = ORDER.filter((n) => !existsSync(join(work, `${size}-${n}.mkv`))); if (missing.length) { console.log(size, 'still needs', missing.join(' ')); continue; }
  const list = join(work, `${size}.txt`); writeFileSync(list, ORDER.map((n) => `file '${size}-${n}.mkv'`).join('\n'));
  const raw = ['-f', 'concat', '-safe', '0', '-i', list, '-i', join(work, 'score.wav'), '-map', '0:v', '-map', '1:a', '-t', '56'];
  const end = [...COLOR, '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart'];
  const make = {
    h264: ['.mp4', '-vf', `scale=${size === 'wide' ? '1600:900' : '864:1080'}:flags=lanczos`, '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-profile:v', 'high', '-crf', '26', '-maxrate', '4M', '-bufsize', '6M', '-g', '120'],
    hevc: ['.hevc.mp4', '-c:v', 'libx265', '-preset', 'medium', '-crf', '30', '-maxrate', '3500k', '-bufsize', '5M', '-g', '120', '-tag:v', 'hvc1', '-x265-params', 'log-level=error'],
    av1: ['.av1.mp4', '-c:v', 'libsvtav1', '-preset', '6', '-crf', '47', '-g', '120', '-svtav1-params', 'tune=0'],
  };
  for (const [kind, [ext, ...how]] of Object.entries(make)) {
    if (onlyKind && onlyKind !== kind) continue;
    const file = join(out, `branding-${size}${ext}`); await ff(...raw, ...how, ...end, file);
    console.log(size, kind, `${(statSync(file).size / 1e6).toFixed(1)} MB`, execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim(), 's');
  }
  // The first thing it shows, for the moment before it starts, and the picture people see when it can't play or gets shared
  if (!onlyKind || onlyKind === 'covers') for (const [name, shot, at] of [['start', 'logo', '1.2'], ['cover', 'to', '1.6']]) {
    const png = join(work, `${size}-${name}.png`); await ff('-ss', at, '-i', join(work, `${size}-${shot}.mkv`), '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:out_range=pc,format=rgb24', '-update', '1', png);
    await ff('-i', png, '-c:v', 'libwebp', '-quality', '86', join(out, `branding-${size}-${name}.webp`));
  }
}
