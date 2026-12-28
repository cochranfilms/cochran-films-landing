/**
 * Hands Flare to the film renderer. Opens his real model (cue/rig.js) in a browser, puts him in a pose, and writes every
 * piece he is made of, exactly where it is, with the name of what it is made of. render.py lights it and takes the picture.
 *
 *   node scripts/site/cinema/export.mjs out-folder stand wave slate:"Lights.\nCamera.|1|1"
 *
 * After a + come small changes for that one picture, by the names poses.js uses. On a real box his hand has to lie on top of it:
 *   'sit+{"R":{"p":[1.14,0.3,0.1],"f":[0.3,0.04,0.95],"q":[0,-1,0]}}'
 * "touch" puts a hand on a real spot in the room instead, and works out the arm by itself (touch.js).
 * "when" picks the moment of a move, in seconds: 'walk+{"when":[0.45,1]}'
 *
 * Nothing is modelled twice: change him in cue/ and the next picture has the change.
 */
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
const { chromium } = createRequire(import.meta.url)('playwright');

const [out = '.', ...asked] = process.argv.slice(2);
const poses = asked.length ? asked : ['stand'];
const here = new URL('.', import.meta.url).pathname;

// The site joins his pieces together for speed. Here they are wanted apart, so that one step is left out.
const whole = { name: 'whole', setup(b) { b.onResolve({ filter: /weld\.js$/ }, () => ({ path: 'whole', namespace: 'whole' })); b.onLoad({ filter: /.*/, namespace: 'whole' }, () => ({ contents: 'export const weld = () => {};' })); } };
const { outputFiles } = await build({ entryPoints: [`${here}take.js`], bundle: true, format: 'iife', write: false, plugins: [whole], logLevel: 'error' });
const js = outputFiles[0].text;
const server = createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><body></body>'); }).listen(0);
await new Promise((go) => server.once('listening', go));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(String(e)); process.exitCode = 1; });
await page.addInitScript(() => { /** @type {any} */ (window).cxSoft = true; });
await page.goto(`http://localhost:${/** @type {any} */ (server.address()).port}/`);
await page.addScriptTag({ content: js });
await mkdir(out, { recursive: true });
for (const ask of poses) {
  const [way, more] = ask.split('+');
  const [name, ...rest] = way.split(':');
  const got = await page.evaluate(([n, b, m]) => /** @type {any} */ (window).takeOut(n, b, m && JSON.parse(m)), [name, rest.join(':').replace(/\\n/g, '\n'), more]);
  await writeFile(`${out}/${name}.json`, JSON.stringify(got));
  console.log(name, `${got.parts.length} pieces`, `${Math.round(got.parts.reduce((n, p) => n + p.idx.length / 3, 0) / 1000)}k faces`);
}
await browser.close();
server.close();
