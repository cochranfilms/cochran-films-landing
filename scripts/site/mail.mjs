/**
 * Draws the picture at the top of every email: Flare standing in an open aperture, one pose for each template, into
 * public/assets/email/. Same Flare as the share pictures (cinema/poses/, from the film renderer).
 *   cd scripts/site && node mail.mjs             all 18
 *   node mail.mjs payment-receipt                 only the ones named
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright');

const out = new URL('../../public/assets/email/', import.meta.url);
/** Template: his pose. The words that describe each one to people who can't see it are in public/api/_lib/email/layout.js. */
const ART = {
  'contact-studio': 'call', 'contact-confirmation': 'listen', 'journal-new-subscriber': 'wave', 'roster-studio': 'present',
  'roster-confirmation': 'cheer', 'package-invoice': 'invoice', 'subscription-invoice': 'point-down', 'payment-receipt': 'thumbs',
  'payment-failed': 'oops', 'invoice-overdue': 'think', 'package-studio': 'work', 'payment-studio': 'proud',
  'brand-invoice': 'point-right', 'brand-started': 'slate', 'brand-second-half': 'wave', 'brand-yours': 'cheer',
  'journal-issue': 'sit', 'journal-unsubscribed': 'walk',
};
const N = 9;
const TAU = Math.PI * 2;
const W = 1200;
const H = 440;
const CY = 214;
const OPEN = 208;

/** The nine blades, as the shutter on the site draws them. */
function blades(turn) {
  const far = 1500;
  const p = Array.from({ length: N + 1 }, (_, i) => { const a = turn + (i / N) * TAU; return [W / 2 + Math.cos(a) * OPEN, CY + Math.sin(a) * OPEN, a]; });
  const sweep = TAU / N / 2 + Math.PI / 2;
  const end = (i) => { const a = p[i][2] - TAU / N + sweep; return [p[i][0] + Math.cos(a) * far, p[i][1] + Math.sin(a) * far]; };
  let shapes = '';
  let lines = '';
  for (let i = 0; i < N; i += 1) {
    const a = end(i);
    const b = end(i + 1);
    const k = 0.5 + 0.5 * Math.cos(p[i][2] + 2.4);
    shapes += `<path d="M${p[i][0]} ${p[i][1]}L${p[i + 1][0]} ${p[i + 1][1]}L${b[0]} ${b[1]}L${a[0]} ${a[1]}Z" fill="rgb(${Math.floor(13 + 22 * k)},${Math.floor(12 + 18 * k)},${Math.floor(11 + 12 * k)})"/>`;
    lines += `M${p[i][0]} ${p[i][1]}L${p[i + 1][0]} ${p[i + 1][1]}L${b[0]} ${b[1]}`;
  }
  return `${shapes}<path d="${lines}" fill="none" stroke="#ffb200" stroke-opacity=".62" stroke-width="2.4" stroke-linejoin="round"/>`;
}

const names = process.argv.slice(2);
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
for (const [i, [key, pose]] of Object.entries(ART).entries()) {
  if (names.length && !names.includes(key)) continue;
  const turn = 0.2 + i * 0.16;
  const hole = Array.from({ length: N }, (_, j) => { const a = turn + (j / N) * TAU; return `${300 + Math.cos(a) * (OPEN - 1)}px ${300 + Math.sin(a) * (OPEN - 1)}px`; }).join(',');
  await page.setContent(`<body style="margin:0;background:#0b0b0c"><div style="position:relative;width:${W}px;height:${H}px;overflow:hidden">
    <svg width="${W}" height="${H}" style="position:absolute;inset:0">${blades(turn)}</svg>
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse 640px 420px at 600px ${CY}px,rgba(11,11,12,0) 34%,rgba(11,11,12,.55) 68%,#0b0b0c 100%)"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(#0b0b0c 1%,rgba(11,11,12,0) 34%)"></div>
    <div style="position:absolute;left:0;right:0;bottom:0;height:70px;background:linear-gradient(rgba(11,11,12,0),rgba(11,11,12,.85))"></div>
    <div style="position:absolute;left:300px;top:${CY - 300}px;width:600px;height:600px;clip-path:polygon(${hole});background:linear-gradient(rgba(60,30,0,0) 66%,rgba(60,30,0,.5) 84%),radial-gradient(circle at 50% 46%,#ffe39a 0,#ffc022 34%,#ef9400 62%,#b45a00 100%)"></div>
    <canvas style="position:absolute"></canvas></div></body>`);
  await page.evaluate(async (src) => {
    // Trim the empty edges, so in every pose he is the same height and stands on the same floor
    const im = new Image();
    im.src = src;
    await im.decode();
    const t = new OffscreenCanvas(im.width, im.height);
    const g = t.getContext('2d');
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, t.width, t.height).data;
    let x0 = 1e9; let x1 = 0; let y0 = 1e9; let y1 = 0;
    for (let y = 0; y < t.height; y += 1) for (let x = 0; x < t.width; x += 1) if (d[(y * t.width + x) * 4 + 3] > 200) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const s = 400 / (y1 - y0);
    const k = document.querySelector('canvas');
    k.width = Math.ceil(im.width * s);
    k.height = Math.ceil(im.height * s);
    const q = k.getContext('2d');
    q.imageSmoothingQuality = 'high';
    q.drawImage(im, 0, 0, k.width, k.height);
    k.style.left = `${600 - ((x0 + x1) / 2) * s}px`;
    k.style.top = `${440 - 12 - y1 * s}px`;
  }, `data:image/webp;base64,${(await readFile(new URL(`cinema/poses/${pose}.webp`, import.meta.url))).toString('base64')}`);
  const data = await page.screenshot({ type: 'jpeg', quality: 86 });
  await writeFile(new URL(`flare-${key}.jpg`, out), data);
  console.log(key, `${Math.round(data.length / 1024)} KB`);
}
await browser.close();
