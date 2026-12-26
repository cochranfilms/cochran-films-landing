/**
 * Draws one still picture of Flare for every pose the site uses, into public/assets/flare/, and one in every outfit for
 * premiere night, into public/assets/premiere/. They show before the 3D loads, when motion is turned off, and on any device
 * that can't draw 3D. They come from the live 3D itself, so nothing jumps when it takes over.
 *   node stills.mjs            (needs Playwright with Chromium)
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('../../public/', import.meta.url);
const SLATE = 'Lights.\\nCamera.|1|1';
/* name: [pose, frame, width, height, board] */
export const STILLS = {
  thumbs: ['thumbs', 'full', 760, 820], stand: ['stand', 'full', 760, 820], wave: ['wave', 'full', 760, 820], slate: ['slate', 'full', 820, 820, SLATE],
  'point-left': ['pointL', 'full', 820, 820], 'point-right': ['pointR', 'full', 820, 820], 'point-down': ['pointD', 'full', 760, 820], 'point-up': ['pointU', 'full', 760, 820],
  think: ['think', 'full', 760, 820], cheer: ['cheer', 'full', 820, 820], proud: ['proud', 'full', 760, 820], peek: ['peek', 'full', 760, 820], sit: ['sit', 'full', 760, 820],
  walk: ['walk', 'full', 760, 820], present: ['present', 'full', 820, 820], call: ['call', 'full', 760, 820], sleep: ['sleep', 'full', 760, 820], listen: ['listen', 'full', 760, 820], work: ['work', 'full', 760, 820], shrug: ['shrug', 'full', 760, 820], oops: ['oops', 'full', 760, 820], face: ['stand', 'face', 480, 480], guide: ['wave', 'guide', 330, 357], 'guide-point': ['pointD', 'full', 368, 372],
};
const server = createServer(async (req, res) => {
  try {
    const path = req.url === '/' ? null : new URL(`.${req.url}`, root);
    res.setHeader('content-type', !path ? 'text/html' : req.url.endsWith('.js') ? 'text/javascript' : req.url.endsWith('.css') ? 'text/css' : 'application/octet-stream');
    res.end(path ? await readFile(path) : '<!doctype html><link rel="stylesheet" href="/css/cf-chrome.css"><body style="background:none;font-family:Poppins">');
  } catch { res.statusCode = 404; res.end(); }
}).listen(0);
const base = `http://localhost:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 1000 }, reducedMotion: 'reduce' });
await page.addInitScript(() => { window.cxSoft = true; });
await page.goto(base);
await page.evaluate(() => Promise.all([document.fonts.load('800 40px Poppins'), document.fonts.load('700 40px Inter')]));
await page.addScriptTag({ url: '/js/cue.js', type: 'module' });
await page.waitForFunction('window.CFCue');
// His velvet, knit and fur are painted first. A picture taken before that would be bare.
await page.evaluate(() => window.CFCue.ready());
/** @type {Record<string, any[]>} */
const jobs = Object.fromEntries(Object.entries(STILLS).map(([name, [pose, frame, w, h, board]]) => [`flare/${name}`, [pose, frame, w, h, board, 'cream', false, 0.9]]));
for (const jacket of ['cream', 'black', 'gold', 'carpet']) for (const shades of [false, true]) jobs[`premiere/${jacket}${shades ? '-shades' : ''}`] = ['proud', 'full', 880, 880, '', jacket, shades, 0.84];
for (const dir of ['flare/', 'premiere/']) await mkdir(new URL(`assets/${dir}`, root), { recursive: true });
for (const [name, job] of Object.entries(jobs)) {
  // Half a second in, once the pose has settled and the eyes have found you.
  const data = await page.evaluate(([p, f, W, H, b, jacket, shades, quality]) => {
    document.body.replaceChildren();
    const d = document.createElement('div');
    d.style.cssText = `position:relative;width:${W}px;height:${H}px`;
    Object.assign(d.dataset, { cue: p, cueFrame: f, cueSlate: b || '' });
    document.body.append(d);
    window.CFCue.wear({ jacket, shades });
    const s = window.CFCue.mount(d);
    const url = s.canvas.toDataURL('image/webp', quality);
    window.CFCue.unmount(d);
    return url;
  }, job);
  const buf = Buffer.from(data.split(',')[1], 'base64');
  await writeFile(new URL(`assets/${name}.webp`, root), buf);
  console.log(name, `${Math.round(buf.length / 1024)} KB`);
}
await browser.close();
server.close();
