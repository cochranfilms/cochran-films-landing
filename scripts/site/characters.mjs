/**
 * Makes every picture on /characters that is not live: the samples and the covered figure for people who don't get 3D, the
 * drawing and the clay of Flare, and the pages of his rule book. All of it comes from the same scenes and the same Flare.
 *   node characters.mjs                 everything
 *   node characters.mjs samples made    only those parts (samples, made, book)
 *   node characters.mjs book mail film  only those pages of the book
 */
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const root = new URL('../../public/', import.meta.url);
const out = new URL('assets/characters/', root).pathname;
mkdirSync(out, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/x.js')('playwright');
const want = process.argv.slice(2);
const PAGES = ['look', 'moves', 'rules', 'site', 'mail', 'film'];
const only = PAGES.filter((p) => want.includes(p));
const does = (part) => !want.length || want.includes(part);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', json: 'application/json', woff2: 'font/woff2', mp4: 'video/mp4' };

const code = (await build({
  stdin: {
    resolveDir: new URL('.', import.meta.url).pathname,
    contents: `import { ACESFilmicToneMapping, BoxGeometry, Color, DirectionalLight, DoubleSide, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, WebGLRenderer } from 'three';
      import { Pal, COLORS } from './scenes/cast.js'; import { Cloth } from './scenes/cloth.js'; import { dice } from './scenes/mark.js'; import { grit } from './scenes/kit.js';
      const rooms = (renderer) => { const room = new Scene(); room.background = new Color(.012, .011, .01); const box = new BoxGeometry(1, 1, 1); const light = (p, t, x, y, z, w, h, d) => { const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(t).multiplyScalar(p), toneMapped: false })); m.position.set(x, y, z); m.scale.set(w, h, d); room.add(m); };
        light(9, '#fff3df', 0, 6, 0, 7, .2, 3.4); light(7, '#ffe2b0', -6, 2.4, 2, .2, 5, 2.2); light(5, '#fff8ef', 6, 1.6, -1, .2, 4, 3); light(2.4, '#ffb545', 0, -1.5, -7, 9, 1.1, .2); light(3, '#ffffff', 1.5, 2.5, 7, 4, 1.4, .2); return new PMREMGenerator(renderer).fromScene(room, .025).texture; };
      const r = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.setPixelRatio(1);
      const s = new Scene(); s.environment = rooms(r); s.environmentIntensity = .6;
      const key = new DirectionalLight('#fff4e2', 3); key.position.set(-6, 11, 10); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -3 });
      const rim = new DirectionalLight('#ffe0b0', 1.5); rim.position.set(7, 5, -6); const cool = new DirectionalLight('#eaf0ff', 1.1); cool.position.set(-8, 5, -4); s.add(key, rim, cool, new HemisphereLight('#fff', '#d8c7a5', .95));
      const f = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: .22 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; s.add(f);
      const cam = new PerspectiveCamera(19, 1, 1, 60); const pal = new Pal(dice(5)); s.add(pal.root); let sheet;
      const go = (w, h, y, d) => { r.setSize(w, h); cam.aspect = w / h; cam.position.set(0, y + d * .05, d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix(); r.render(s, cam); return r.domElement.toDataURL('image/png'); };
      window.sample = (kind, color, mood, move) => { pal.wear(kind); pal.tint(COLORS[color], true); pal.feel(mood); pal.act(move, 99); pal.nextBlink = 99; for (let i = 0; i < 71; i += 1) pal.step(1 / 60, i / 60, [0, 0]); return go(960, 1140, 2.14, 17.2); };
      window.cover = () => { pal.root.visible = false; const c = new Cloth(64, 7.7, 12); c.lay(4.2, .62); for (let i = 0; i < 150; i += 1) c.step(1 / 60); c.show(); sheet = new Mesh(c.geo, new MeshPhysicalMaterial({ color: '#f79c00', roughness: .42, side: DoubleSide, sheen: .5, sheenColor: new Color('#ffc65c'), sheenRoughness: .3, bumpMap: grit(dice(3), .5, [40, 40]), bumpScale: .25 })); sheet.castShadow = sheet.receiveShadow = true; s.add(sheet); return go(960, 960, 2.45, 19.2); };`,
  },
  bundle: true, write: false, format: 'iife', minify: true,
})).outputFiles[0].text;

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/__samples') { res.setHeader('content-type', 'text/html'); res.end('<body></body>'); return; }
  const at = path.startsWith('/__poses/') ? new URL(`cinema/poses/${path.slice(9)}`, import.meta.url).pathname : path.startsWith('/__tmp/') ? join(tmpdir(), 'cf-characters', path.slice(7)) : new URL(`.${path}`, root).pathname;
  const file = [at, `${at}.html`, join(at, 'index.html')].find((p) => existsSync(p) && statSync(p).isFile());
  if (!file) { res.statusCode = 404; res.end(); return; }
  res.setHeader('content-type', TYPES[file.split('.').pop()] || 'application/octet-stream'); res.end(readFileSync(file));
}).listen(0);
const base = `http://localhost:${/** @type {any} */ (server.address()).port}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const tmp = join(tmpdir(), 'cf-characters'); mkdirSync(tmp, { recursive: true });
/** To webp with the browser's own encoder, at the size asked for. */
const save = async (page, src, name, w, h, q = 0.86, soft = false) => {
  const data = await page.evaluate(async ([u, a, b, k, soft]) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = a; c.height = b; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, a, b); if (soft) { g.globalCompositeOperation = 'destination-out'; const v = g.createLinearGradient(a * 0.72, 0, a * 0.98, 0); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, '#000'); g.fillStyle = v; g.fillRect(a * 0.72, b * 0.72, a, b); } return c.toDataURL('image/webp', k); }, [src, w, h, q, soft]);
  const { writeFileSync } = await import('node:fs'); const b = Buffer.from(data.split(',')[1], 'base64'); writeFileSync(join(out, `${name}.webp`), b); console.log(`${name}.webp  ${Math.round(b.length / 1024)} KB`);
};
const png = (b) => `data:image/png;base64,${b.toString('base64')}`;

/** How the cloth at the top of the page lies once it has settled: every thread, as whole numbers, 4096 to a unit. */
async function cloth() {
  const { writeFileSync } = await import('node:fs');
  const js = (await build({ stdin: { resolveDir: new URL('.', import.meta.url).pathname, contents: "export { Cloth } from './scenes/cloth.js';" }, bundle: true, write: false, format: 'esm', minify: true })).outputFiles[0].text;
  const { Cloth } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  for (const [n, passes] of [[30, 6], [42, 9]]) { const c = new Cloth(n, 7.7, passes); c.lay(4.2, 0.62); for (let i = 0; i < 110; i += 1) c.step(1 / 60); writeFileSync(join(out, `cloth-${n}.bin`), Buffer.from(Int16Array.from(c.p, (v) => Math.round(v * 4096)).buffer)); console.log(`cloth-${n}.bin`); }
}
/* ——— The samples, and what stands under the cloth ——— */
async function samples() {
  const p = await browser.newPage(); await p.goto(`${base}/__samples`); await p.addScriptTag({ content: code });
  for (const [k, c, mood] of [['coffee', 'teal', 'cheerful'], ['gym', 'red', 'bold'], ['garden', 'pink', 'cheerful'], ['paint', 'blue', 'cheerful'], ['bakery', 'purple', 'cheerful'], ['home', 'orange', 'cheerful']]) await save(p, await p.evaluate(([a, b, d]) => /** @type {any} */ (window).sample(a, b, d, 'wave'), [k, c, mood]), k, 640, 760, 0.86, true); // the shadow fades out before the edge
  await save(p, await p.evaluate(() => /** @type {any} */ (window).cover()), 'cover', 640, 640);
  await p.close();
}

/** The real page, with its scenes running, on a machine with no graphics chip. */
async function live(path, w, h) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await c.addInitScript(() => { Object.assign(window, { cxSoft: true, cxStill: true }); setInterval(() => { const q = /** @type {any} */ (window).CFCue; if (q) q.level.n = 0; }, 100); });
  const p = await c.newPage(); await p.goto(base + path, { referer: `${base}/`, waitUntil: 'load' }); return p;
}

/* ——— Flare on paper and in clay ——— */
async function made() {
  const p = await live('/characters', 1500, 1000);
  await p.addStyleTag({ content: '.cx-guide, .cx-head { display: none !important; } .ch-made__in { visibility: hidden; }' });
  for (const [name, f] of [['flare-drawing', 0.16], ['flare-clay', 0.595]]) {
    await p.evaluate((k) => { const r = document.querySelector('.ch-made').getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * k, behavior: 'instant' }); }, f);
    await p.waitForFunction(() => document.querySelector('.ch-made').classList.contains('is-live'), null, { timeout: 60000 });
    await p.waitForTimeout(1500); await p.evaluate(() => { const a = /** @type {any} */ (document.querySelector('.ch-made')).cxScene.act; for (let i = 0; i < 50; i += 1) a.tick(1 / 30, i / 30); }); await p.waitForTimeout(2500);
    const box = await p.evaluate(() => { const r = document.querySelector('.ch-made .cx-cue').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await save(p, png(await p.screenshot({ clip: box })), name, 640, 640);
  }
  await p.close();
}

/* ——— The book ——— */
const css = `@font-face{font-family:P;font-weight:700 900;src:url(${base}/assets/fonts/poppins-800.woff2)}@font-face{font-family:I;font-weight:100 900;src:url(${base}/assets/fonts/inter.woff2)}
*{box-sizing:border-box;margin:0;padding:0}body{width:1800px;height:1200px;overflow:hidden;background:#fbf6ea;color:#12100b;font:500 28px/1.4 I}h1{font:800 104px/.95 P;letter-spacing:-.06em}h2{font:800 46px/1.05 P;letter-spacing:-.05em}img{display:block}
.half{position:absolute;top:0;width:900px;height:1200px;overflow:hidden}.l{left:0}.r{left:900px}.gold{background:#ffb200}.ink{background:#1d1a1c;color:#fff}`;
const flare = (pose) => `<img src="${base}/__poses/${pose}.webp">`;
async function sheet(name, html, more = '') {
  const p = await browser.newPage({ viewport: { width: 1800, height: 1200 } });
  await p.goto(`${base}/__samples`); await p.setContent(`<style>${css}${more}</style>${html}`, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await save(p, png(await p.screenshot()), `book-${name}`, 1600, 1066, 0.84); await p.close();
}
const BOOK = {
  async look() {
    const p = await live('/404', 1100, 900); await p.waitForFunction(() => !!(/** @type {any} */ (window).CFCue), null, { timeout: 30000 });
    const shots = await p.evaluate(async () => {
      const q = /** @type {any} */ (window).CFCue; const all = {}; await q.ready();
      for (const [name, jacket, shades, pose] of /** @type {[string, string, boolean, string][]} */ ([['cream', 'cream', false, 'stand'], ['black', 'black', false, 'proud'], ['gold', 'gold', false, 'thumbs'], ['carpet', 'carpet', false, 'present'], ['shades', 'black', true, 'wave']])) {
        const d = document.createElement('div'); d.className = 'cx-cue'; d.dataset.cue = pose; d.dataset.cueJacket = jacket; d.dataset.cueLook = 'off'; d.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:800px;z-index:9999'; document.body.append(d);
        q.wear({ shades }); const s = q.mount(d); s.nextBlink = 99; await new Promise((go) => { setTimeout(go, 1800); }); for (let i = 0; i < 80; i += 1) s.step(1 / 30); s.nextBlink = 99; s.blink = 0; s.draw(s.step(0)); all[name] = s.canvas.toDataURL('image/png'); q.unmount(d); d.remove();
      }
      return all;
    });
    await p.close();
    await sheet('look', `<div class="half l gold"><h1 style="position:absolute;left:64px;top:64px">Who<br>he is.</h1><img src="${shots.cream}" style="position:absolute;left:-10px;top:270px;width:930px"></div>
      <div class="half r"><div class="four">${[['black', 'Black'], ['gold', 'Gold'], ['carpet', 'Red carpet'], ['shades', 'With shades']].map(([k, t]) => `<figure><img src="${shots[k]}"><figcaption>${t}</figcaption></figure>`).join('')}</div></div>`,
    '.four{display:grid;grid-template-columns:1fr 1fr;height:100%}.four figure{position:relative;height:600px;text-align:center}.four img{width:470px;margin:34px 0 0 -10px}.four figcaption{position:absolute;left:0;right:0;bottom:34px;font:800 42px P;letter-spacing:-.045em}');
  },
  async moves() {
    const at = [['wave', 'Hello!'], ['point-right', 'This way.'], ['listen', 'I’m listening.'], ['think', 'Hmm.'], ['thumbs', 'Got it.'], ['work', 'On it.'], ['cheer', 'You’re in!'], ['call', 'Call us.'], ['shrug', 'No idea.'], ['oops', 'My fault.'], ['sit', 'Take a seat.'], ['sleep', 'Good night.']];
    const cell = ([p, t], i) => `<figure class="c${(i + (i > 5 ? 1 : 0) + Math.floor(i / 2)) % 2}">${flare(p)}<figcaption>${t}</figcaption></figure>`;
    await sheet('moves', `<div class="half l">${`<div class="six">${at.slice(0, 6).map(cell).join('')}</div>`}</div><div class="half r"><div class="six">${at.slice(6).map(cell).join('')}</div></div>`,
      '.six{display:grid;grid-template-columns:1fr 1fr;height:100%}.six figure{position:relative;height:400px;text-align:center}.six img{height:336px;margin:12px auto 0}.six figcaption{position:absolute;left:0;right:0;bottom:16px;font:800 36px/1 P;letter-spacing:-.045em}.c1{background:#ffb200}');
  },
  async rules() {
    const c = [['Brand gold', '#ffb200', '#12100b'], ['Deep gold', '#dc7600', '#12100b'], ['Set black', '#1d1a1c', '#fff'], ['Cream', '#f3ebdd', '#12100b']];
    await sheet('rules', `<div class="half l">${c.map(([n, h, t]) => `<div class="chip" style="background:${h};color:${t}"><b>${n}</b><span>${h}</span></div>`).join('')}</div>
      <div class="half r"><div style="padding:60px 60px 0"><h1>The rules.</h1><h2 class="yes">Always</h2><p>Leave room around him.</p><p>Keep him matte. Only glass, brass and steel shine.</p><p>Check him at phone size.</p><h2 class="no">Never</h2><p>Make him glossy or flat.</p><p>Draw an outline around him.</p><p>Put a box behind the mark on his chest.</p></div><div class="ruler">${flare('stand')}</div></div>`,
    '.chip{display:flex;justify-content:space-between;align-items:flex-end;height:300px;padding:0 90px 34px 56px}.chip b{font:800 58px/1 P;letter-spacing:-.055em}.chip span{font:650 34px/1 I}h1{font-size:92px!important}h2{margin:44px 0 12px;font-size:42px}.yes{color:#1c6b3a}.no{color:#b3261e}.r p{max-width:470px;margin-top:10px;font-size:30px;font-weight:550;line-height:1.3}.ruler{position:absolute;right:-6px;bottom:20px;width:420px}.ruler img{width:100%}');
  },
  async site() {
    const p = await live('/', 1500, 940); await p.waitForFunction(() => document.querySelector('.cx-cue.is-live'), null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(3500); const a = png(await p.screenshot()); await p.close();
    const c = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }); const m = await c.newPage(); await m.goto(`${base}/pricing`, { referer: `${base}/`, waitUntil: 'load' }); await m.waitForTimeout(2500); const b = png(await m.screenshot()); await c.close();
    await sheet('site', `<div class="half l gold"></div><div class="half r gold"></div><h1 style="position:absolute;left:70px;top:58px">He works here.</h1><div class="win"><i></i><i></i><i></i><img src="${a}"></div><div class="ph"><img src="${b}"></div>`,
      '.win{position:absolute;left:70px;top:210px;width:1390px;padding-top:44px;border-radius:26px;overflow:hidden;background:#1d1a1c;box-shadow:0 40px 80px -30px rgba(70,40,0,.7)}.win img{width:100%}.win i{position:absolute;top:15px;left:22px;width:15px;height:15px;border-radius:9px;background:#5a534a}.win i:nth-child(2){left:46px}.win i:nth-child(3){left:70px}.ph{position:absolute;right:64px;bottom:44px;width:400px;padding:14px;border-radius:56px;background:#12100b;box-shadow:0 40px 80px -24px rgba(70,40,0,.8)}.ph img{width:100%;border-radius:42px}');
  },
  async mail() {
    const m = (n) => `${base}/assets/email/flare-${n}.jpg`;
    await sheet('mail', `<div class="half l ink"><img class="one" src="${base}/assets/story/invoice.webp"></div><div class="half r ink"><h1 style="position:absolute;left:66px;top:62px;font-size:92px">You’ve got<br><em>Flare.</em></h1><div class="two">${['payment-receipt', 'contact-confirmation', 'journal-new-subscriber', 'invoice-overdue', 'roster-confirmation', 'journal-issue', 'subscription-invoice', 'payment-failed', 'journal-unsubscribed', 'package-studio'].map((n) => `<img src="${m(n)}">`).join('')}</div></div>`,
      'em{color:#ffb200;font-style:normal}.one{position:absolute;left:120px;top:44px;height:1112px;border-radius:20px}.two{position:absolute;left:66px;right:56px;top:296px;display:grid;grid-template-columns:1fr 1fr;gap:20px}.two img{width:100%;border-radius:16px}');
  },
  async film() {
    const at = [['cream', 0.7], ['carpet', 1.6], ['black-shades', 2.3], ['gold', 2.7], ['cream', 3.3]];
    at.forEach(([f, t], i) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', join(root.pathname, `assets/open/${f}.mp4`), '-frames:v', '1', join(tmp, `film${i}.png`)]));
    await sheet('film', `<div class="half l ink"></div><div class="half r ink"></div><h1 style="position:absolute;left:70px;top:64px;color:#fff">Now showing: <em>him.</em></h1><div class="strip">${at.map((_, i) => `<img src="${base}/__tmp/film${i}.png">`).join('')}</div>`,
      'em{color:#ffb200;font-style:normal}.strip{position:absolute;left:-20px;top:222px;display:flex;gap:16px;padding:52px 14px;background:#000}.strip::before,.strip::after{content:"";position:absolute;left:0;right:0;height:24px;top:14px;background:repeating-linear-gradient(90deg,#fbf6ea 0 26px,transparent 26px 56px)}.strip::after{top:auto;bottom:14px}.strip img{width:352px;height:762px;object-fit:cover;border-radius:10px}');
  },
};

const jobs = [];
if (does('cloth')) await cloth();
if (does('samples')) jobs.push(samples());
if (does('made')) jobs.push(made());
if (does('book') || only.length) jobs.push(...(only.length ? only : PAGES).map((n) => BOOK[n]()));
await Promise.all(jobs);
await browser.close(); server.close();
