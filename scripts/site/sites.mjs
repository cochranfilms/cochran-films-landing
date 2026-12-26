/**
 * Takes a fresh picture of the front page of every website in the portfolio, into public/assets/sites/. Run it after one of
 * them gets a new look, then run take/lights.py so the drive in glows in the new colors.
 *   node sites.mjs                 all seven
 *   node sites.mjs bizzi-cloud     only the ones named
 * <name>.webp is 1440 wide, <name>-2160.webp is for sharp and large screens. Cookie bars are turned down and pop ups are
 * closed with their own buttons. Nothing on a site is changed, filled in or sent. Needs Playwright with Chromium, and ffmpeg.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = fileURLToPath(new URL('../../public/assets/sites/', import.meta.url));
const TMP = mkdtempSync(join(tmpdir(), 'sites-'));

/* name: address, how wide a window, the button that clears the way, and for a video this browser can't play, a frame of it from its own host */
/** @type {Record<string, { url: string, wide?: number, close?: string, still?: (id: string) => string }>} */
const SITES = {
  'creator-collective': { url: 'https://www.creatorcollective.media/', close: 'Reject marketing' },
  'course-creator-academy': { url: 'https://coursecreatoracademy.org/' },
  'bizzi-cloud': { url: 'https://www.bizzicloud.io/', close: 'Reject All', still: (id) => `https://image.mux.com/${id}/thumbnail.jpg?time=18&width=1920` },
  'djs-need-luv': { url: 'https://djsneedluv2.com/' },
  'shawnta-hooks': { url: 'https://www.shawntahooks.com/', wide: 1180 },
  'bin-blast': { url: 'https://www.binblastco.com/', close: 'Skip for now' },
  'kuts-by-lee': { url: 'https://kutsbylee.com/' },
};
const GEORGIA = process.env.GEORGIA; // on a computer without Georgia: a folder with the Gelasio font, which is drawn to the same widths

async function shoot(browser, name) {
  const { url, close, still, wide = 1440 } = SITES[name]; const high = Math.round((wide * 820) / 1440);
  const page = await (await browser.newContext({ viewport: { width: wide, height: high }, deviceScaleFactor: 2880 / wide })).newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); await page.waitForLoadState('load', { timeout: 20000 }).catch(() => {});
  if (GEORGIA) await page.addStyleTag({ content: [400, 700].map((w) => `@font-face{font-family:Georgia;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(join(GEORGIA, `gelasio-latin-${w}-normal.woff2`)).toString('base64')})}`).join('') });
  if (close) { const b = page.getByRole('button', { name: close, exact: true }).first(); await b.click({ timeout: 15000 }).catch(() => console.log(`${name}: no "${close}" button this time`)); }
  if (still) {
    const id = await page.evaluate(() => (document.querySelector('video')?.src || '').split('/').pop()); const r = await page.request.get(still(id)); if (!r.ok()) throw new Error(`no still for ${name}`);
    await page.evaluate(async (src) => { const v = /** @type {HTMLVideoElement} */ (document.querySelector('video')); v.pause(); v.removeAttribute('src'); v.load(); v.poster = src; await new Promise((go) => { const i = new Image(); i.onload = go; i.src = src; }); }, `data:image/jpeg;base64,${(await r.body()).toString('base64')}`);
  }
  await page.mouse.move(wide / 2, high - 4); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(6000);
  const png = join(TMP, `${name}.png`); await page.screenshot({ path: png }); const made = [];
  for (const { w, end, q } of [{ w: 1440, end: '', q: 84 }, { w: 2160, end: '-2160', q: 82 }]) { const file = `${OUT}${name}${end}.webp`; execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', `scale=${w}:${Math.round((w * 820) / 1440)}:flags=lanczos`, '-c:v', 'libwebp', '-quality', String(q), '-compression_level', '6', file]); made.push(`${w} wide ${Math.round(statSync(file).size / 1024)} KB`); }
  console.log(`${name}: ${made.join(', ')}`); await page.context().close();
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SITES);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
for (let i = 0; i < names.length; i += 3) await Promise.all(names.slice(i, i + 3).map((n) => shoot(browser, n).catch((e) => { console.log(`${n} FAILED ${e.message.slice(0, 200)}`); process.exitCode = 1; })));
await browser.close();
