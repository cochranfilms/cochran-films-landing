/**
 * Draws the branding film (public/assets/video/branding-*.mp4), one frame at a time, from the same characters and scenes the
 * site uses. Time stands still between frames, so every one is drawn in full however slow this computer is.
 *   cd scripts/site && node film/render.mjs still wide logo 1.2 4.6      a picture of a shot, so many seconds in
 *   node film/render.mjs shots wide logo face                            draws those shots into the work folder (all of them if none is named)
 * Then film/score.py makes the music, and film/finish.mjs puts it all together.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const { chromium } = createRequire('/opt/node22/lib/node_modules/x.js')('playwright');
const root = new URL('../../../public/', import.meta.url);
const work = process.env.FILM_WORK || '/tmp/cf-film'; mkdirSync(work, { recursive: true });
const FPS = Number(process.env.FPS || 60);
const SIZES = { wide: [1920, 1080], tall: [1080, 1350] };
const [what, size, ...rest] = process.argv.slice(2); const [w, h] = SIZES[size];
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', json: 'application/json', woff2: 'font/woff2' };
const code = (await build({ entryPoints: [new URL('index.js', import.meta.url).pathname], bundle: true, write: false, format: 'iife', minify: false, target: 'es2022', logLevel: 'warning' })).outputFiles[0].text;
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (path === '/__film') { res.setHeader('content-type', 'text/html'); res.end('<!doctype html><meta charset="utf-8"><body></body>'); return; }
  const file = new URL(`.${path}`, root).pathname; if (!existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; res.end(); return; } res.setHeader('content-type', TYPES[file.split('.').pop()] || 'application/octet-stream'); res.end(readFileSync(file));
}).listen(0);
const base = `http://localhost:${/** @type {any} */ (server.address()).port}`;

/** Runs in the page before anything else: a clock that only moves when it is told to, and chance that always falls the same way. */
function clock() {
  const w = /** @type {any} */ (window); let now = 1000; let id = 0; let frames = []; let timers = []; const real = window.setTimeout.bind(window); let seed = 9;
  Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  performance.now = () => now; Date.now = () => 1.8e12 + now; w.cxSoft = true;
  w.requestAnimationFrame = (f) => { id += 1; frames.push([id, f]); return id; }; w.cancelAnimationFrame = (i) => { frames = frames.filter((x) => x[0] !== i); };
  w.setTimeout = (f, ms = 0, ...rest) => { if (!w.filmHeld) return real(f, ms, ...rest); id += 1; timers.push([id, now + ms, f, rest]); return id; };
  w.filmTick = (ms) => { now += ms; if (w.CFCue) w.CFCue.level.n = 0; };
  w.filmStep = async (ms, rest = 0) => { now += ms; const due = timers.filter((x) => x[1] <= now); timers = timers.filter((x) => x[1] > now); due.forEach((x) => x[2](...x[3])); const run = frames; frames = []; run.forEach((x) => x[1](now)); if (w.CFCue) w.CFCue.level.n = 0; await new Promise((go) => { real(go, rest); }); };
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
async function open(name) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); page.on('pageerror', (e) => console.error(name, e.message)); page.on('console', (m) => { if (m.type() === 'error') console.error(name, m.text()); });
  await page.addInitScript(clock); await page.goto(`${base}/__film?w=${w}&h=${h}`); await page.addScriptTag({ content: code }); await page.evaluate((n) => /** @type {any} */ (window).film.open(n), name); return page;
}
const frame = (page, n) => page.evaluate(([i, f]) => /** @type {any} */ (window).film.at(i, f), [n, FPS]);
if (what === 'still') {
  const [name, ...at] = rest; const page = await open(name);
  for (const t of at) { const a = Date.now(); await frame(page, Math.round(Number(t) * FPS)); const b = Date.now(); writeFileSync(join(work, `${size}-${name}-${t}.jpg`), await page.screenshot({ type: 'jpeg', quality: 92 })); console.log(name, t, `${b - a} ms to draw, ${Date.now() - b} ms to take`); }
} else {
  const p = await browser.newPage(); await p.addInitScript(clock); await p.goto(`${base}/__film?w=${w}&h=${h}`); await p.addScriptTag({ content: code }); const list = await p.evaluate(() => /** @type {any} */ (window).film.list); await p.close();
  for (const [name, long] of list.filter(([n]) => !rest.length || rest.includes(n))) {
    const page = await open(name); const count = Math.round(long * FPS); const began = Date.now(); const file = join(work, `${size}-${name}.mkv`);
    // Kept nearly perfect here. It is only made small once, at the very end.
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '9', '-g', '30', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `${file}.part.mkv`], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((go) => { ff.on('close', go); });
    for (let i = 0; i < count; i += 1) { await frame(page, i); const jpg = await page.screenshot({ type: 'jpeg', quality: 97 }); if (!ff.stdin.write(jpg)) await new Promise((go) => { ff.stdin.once('drain', () => go()); }); if (i % 60 === 59) console.log(name, `${i + 1}/${count}`, `${Math.round((Date.now() - began) / (i + 1))} ms a frame`); }
    ff.stdin.end(); if (await done) throw new Error(`ffmpeg failed on ${name}`); renameSync(`${file}.part.mkv`, file); await page.close(); console.log(name, 'done');
  }
}
await browser.close(); server.close();
