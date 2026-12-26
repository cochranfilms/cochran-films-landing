/**
 * Shoots the opening film phones play (public/assets/open/), once for each outfit, from the live opening itself. Time is
 * held still between frames, so every one of the 200 is drawn in full however slow this computer is.
 *   cd scripts/site && node openings.mjs                      all 8 outfits, about a minute each
 *   node openings.mjs cream carpet-shades                     only the ones named
 * Needs ffmpeg. Run npm run build after, so phones ask for the new ones.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../../public/', import.meta.url);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2', jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4' };
const FPS = 60;
/** The film starts just after the page does, and ends as the lens flies off. The page draws that part itself. */
const FROM = 0.08;
const TO = 3.42;

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]);
  try {
    const body = await readFile(new URL(`.${path === '/' ? '/index.html' : path}`, root));
    res.writeHead(200, { 'content-type': TYPES[path === '/' ? 'html' : path.split('.').pop()] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
await new Promise((go) => { server.once('listening', () => go()); });
const home = `http://localhost:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}/`;

/** The opening, told to hold on the last pose instead of leaving. Stops if open.js no longer has a line this changes. */
async function held() {
  let s = await readFile(new URL('js/open.js', root), 'utf8');
  for (const [from, to] of [
    ['const FLIES = 3.3;', 'const FLIES = 99;'], ['const ENDS = 4.05;', 'const ENDS = 100;'], ['const last = began + 4850;', 'const last = 1e9;'],
    ["if (actor && !skipped) actor.pose('thumbs');", "if (actor && !skipped) { actor.setSlate('Lights.\\\\nCamera.|1|1'); actor.pose('slate'); }"],
    ['dpr = Math.min(devicePixelRatio || 1, 1.5);', 'dpr = devicePixelRatio;'],
  ]) {
    if (!s.includes(from)) throw new Error(`open.js changed. Missing: ${from}`);
    s = s.replace(from, to);
  }
  return s;
}

/** Runs in the page before anything else: a clock that only moves when it is told to. */
function clock() {
  const w = /** @type {any} */ (window);
  let now = 0; let id = 0; let frames = []; let timers = [];
  const real = window.setTimeout.bind(window);
  performance.now = () => now;
  Date.now = () => 1e12 + now;
  w.cxSoft = true;
  w.requestAnimationFrame = (f) => { id += 1; frames.push([id, f]); return id; };
  w.cancelAnimationFrame = (i) => { frames = frames.filter((x) => x[0] !== i); };
  w.setTimeout = (f, ms = 0, ...rest) => { id += 1; timers.push([id, now + ms, f, rest]); return id; };
  w.clearTimeout = (i) => { timers = timers.filter((x) => x[0] !== i); };
  w.filmStep = async (ms) => {
    now += ms;
    const due = timers.filter((x) => x[1] <= now);
    timers = timers.filter((x) => x[1] > now);
    due.forEach((x) => x[2](...x[3]));
    const run = frames;
    frames = [];
    run.forEach((x) => x[1](now));
    if (w.CFCue) w.CFCue.level.n = 0;
    await new Promise((go) => { real(go, 0); });
  };
  w.filmTo = async (ms) => { while (now < ms - 0.01) await w.filmStep(Math.min(1000 / 60, ms - now)); };
  w.filmRest = (ms) => new Promise((go) => { real(go, ms); });
  w.filmNow = () => now;
}

const all = ['cream', 'black', 'gold', 'carpet'].flatMap((j) => [j, `${j}-shades`]);
const names = process.argv.slice(2).length ? process.argv.slice(2) : all;
if (names.some((n) => !all.includes(n))) throw new Error(`Outfits: ${all.join(', ')}`);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const script = await held();
for (const name of names) {
  const dir = await mkdtemp(join(tmpdir(), 'flare-open-'));
  const context = await browser.newContext({ viewport: { width: 390, height: 936 }, deviceScaleFactor: 720 / 390 });
  await context.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
  await context.route(/\/js\/open\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: script }));
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('page:', e.message));
  await page.addInitScript((o) => localStorage.setItem('cf-flare-v1', JSON.stringify(o)), { jacket: name.split('-')[0], shades: name.endsWith('-shades'), rest: false });
  await page.addInitScript(clock);
  await page.goto(home, { waitUntil: 'load' });
  // Only the picture. The page puts the words, the flash and the Skip button on top of the film.
  await page.addStyleTag({ content: '.cx-open__words,.cx-open__flash,.cx-open__skip{display:none!important}body>*:not(.cx-open){visibility:hidden!important}' });
  let on = false;
  for (let i = 0; i < 400 && !on; i += 1) on = await page.evaluate(async () => { const w = /** @type {any} */ (window); await w.filmRest(25); await w.filmStep(1); return !!document.querySelector('.cx-open.is-on'); });
  if (!await page.evaluate(() => { const cue = /** @type {any} */ (window).CFCue; return !!cue && [...cue.stages].some((s) => s.el.closest('.cx-open')); })) throw new Error('Flare was not ready');
  const start = await page.evaluate(() => /** @type {any} */ (window).filmNow());
  const count = Math.round((TO - FROM) * FPS);
  for (let i = 0; i < count; i += 1) {
    await page.evaluate((to) => /** @type {any} */ (window).filmTo(to), start + (FROM + i / FPS) * 1000);
    await writeFile(join(dir, `${String(i).padStart(4, '0')}.jpg`), await page.screenshot({ type: 'jpeg', quality: 96 }));
  }
  await context.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'),
    '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-profile:v', 'high', '-level', '4.2', '-crf', '32', '-bf', '2', '-x264-params', 'aq-mode=3:aq-strength=1.1:ref=4',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-an', '-movflags', '+faststart', fileURLToPath(new URL(`assets/open/${name}.mp4`, root))]);
  await rm(dir, { recursive: true, force: true });
  console.log(name, count, 'frames');
}
await browser.close();
server.close();
