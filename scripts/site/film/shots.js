/**
 * The branding film, shot by shot. 120 beats a minute, so half a second is one beat and everything lands on one.
 * Each shot is a function that builds it and gives back at(t, dt): what it looks like t seconds in.
 */
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Group, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SpotLight, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import '../cue/index.js';
import { LOGO_H, LOGO_PATH, LOGO_W } from '../cue/logo.js';
import { perform } from '../companions/index.ts';
import { COLORS, KINDS, Pal } from '../scenes/cast.js';
import { Cloth } from '../scenes/cloth.js';
import { brushed, fuse, grit, paint } from '../scenes/kit.js';
import { dice, smooth } from '../scenes/mark.js';
import wired from '../scenes/wired.js';
import { BEAN, DEEP, DULLS, FOAM, GOLD, INK, LOCK, MUG, PEACH, TEAL, badge, card, lockup, markSvg, sticker } from './art.js';
import { H, Line, W, both, clamp, either, el, gl, ground, inn, mix, move, out, reflections, seg, set, show, spring, tall, wipe } from './stage.js';

const TAU = Math.PI * 2;
const TINT = { coffee: 'teal', gym: 'red', garden: 'pink', paint: 'blue', bakery: 'purple', home: 'orange' };
const px = (n) => `${Math.round(n)}px`;
const std = (color, roughness = 0.7, more = {}) => new MeshStandardMaterial({ color, roughness, ...more });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const o = new Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const slab = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 4, r);
/** Something happens once, when its time comes. */
const cues = (list) => { let n = 0; return (t) => { while (n < list.length && t >= list[n][0] - 0.0005) { list[n][1](); n += 1; } }; };

/** Flare himself, on his own canvas, told what to do. */
async function flare(css, { cue = 'stand', turn = 0, jacket = 'cream', frame = 'full', shades = false } = {}) {
  const q = /** @type {any} */ (window).CFCue; const box = /** @type {any} */ (el('div', `.cx-cue.abs|${css}`));
  Object.assign(box.dataset, { cue, cueJacket: jacket, cueFrame: frame, cueTurn: String(turn), cueTouch: 'off' });
  await q.ready(); q.wear({ shades }); const s = q.mount(box); q.only({});
  s.entered = true; s.nextBlink = 1.1; s.at = [0, 0]; s.glance = 99;
  return { box, s, look: (x, y) => { s.at = [x, y]; s.glance = 99; }, go: (dt, seen = true) => { const p = s.step(dt); if (seen) s.draw(p); } };
}
/** Perk, or one of the others, dressed and lit. */
function pal(kind = 'coffee', on = {}, { mood = 'cheerful', logo = null, seed = 5, trim = BEAN } = {}) {
  const p = new Pal(dice(seed)); p.wear(kind); p.tint(COLORS[TINT[kind]], true); p.feel(mood); p.wash(trim); p.dress({ hat: 'none', eyes: 'none', outfit: 'none', hand: 'none', ...on });
  if (logo) { if (kind === 'coffee') p.b.logo = [0.58, 0.5, 0.5, 0.1]; p.logo(logo, 1); } p.wait = 99; return p;
}

/* ——— The dark room with the plain logos on the wall. It opens the film, and comes back once near the end. ——— */
function gallery(many) {
  const scene = new Scene(); scene.background = new Color('#050403'); scene.environment = reflections(); scene.environmentIntensity = 0.05;
  const camera = new PerspectiveCamera(24, W / H, 1, 160);
  const next = dice(11);
  const wall = new Mesh(new PlaneGeometry(130, 90), std('#4a4238', 0.92, { bumpMap: grit(next, 0.35, [60, 44]), bumpScale: 0.5 })); wall.receiveShadow = true; scene.add(wall);
  const lamp = new SpotLight('#fff0d6', 0, 0, 0.2, 0.75, 1.2); lamp.position.set(-1.6, 9.5, 12.5); lamp.target.position.set(0, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0006; lamp.shadow.radius = 5; lamp.shadow.camera.near = 4; lamp.shadow.camera.far = 40;
  const all = new DirectionalLight('#dfe6f2', 0); all.position.set(-12, 22, 24); all.castShadow = true; all.shadow.mapSize.set(3072, 3072); Object.assign(all.shadow.camera, { left: -30, right: 30, top: 22, bottom: -22, near: 1, far: 80 }); all.shadow.radius = 3; all.shadow.bias = -0.0008;
  scene.add(lamp, lamp.target, all);
  const board = std('#ece9e2', 0.75); const CW = 3.4; const CH = 2.334;
  const face = (name) => { const t = card(name); t.anisotropy = 16; return new MeshStandardMaterial({ map: t, roughness: 0.7 }); };
  const one = new Group(); const swing = new Group(); one.add(swing); one.position.set(0, CH / 2, 0.14); swing.position.y = -CH / 2;
  swing.add(mesh(slab(CW, CH, 0.08, 0.03), board)); { const f = new Mesh(new PlaneGeometry(CW - 0.05, CH - 0.05), face('Coffee Shop')); f.position.z = 0.0415; f.receiveShadow = true; swing.add(f); }
  scene.add(one);
  if (many) {
    const cols = 17; const rows = 13; const at = DULLS.map(() => []); let n = 3;
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) { const x = (i - (cols - 1) / 2) * 4.15 ; const y = (j - (rows - 1) / 2) * 3.0; if (i === (cols - 1) / 2 && j === (rows - 1) / 2) continue; n = (n + 1 + Math.floor(next() * 4)) % DULLS.length; if (n === 0) n = 1 + Math.floor(next() * (DULLS.length - 1)); at[n].push([x, y]); }
    const o = new Group(); const total = at.flat(); const backs = new InstancedMesh(slab(CW, CH, 0.08, 0.03), board, total.length); backs.castShadow = backs.receiveShadow = true;
    total.forEach(([x, y], i) => { o.position.set(x, y, 0.14); o.updateMatrix(); backs.setMatrixAt(i, o.matrix); }); scene.add(backs);
    at.forEach((list, k) => { if (!list.length) return; const f = new InstancedMesh(new PlaneGeometry(CW - 0.05, CH - 0.05), face(DULLS[k]), list.length); f.receiveShadow = true; list.forEach(([x, y], i) => { o.position.set(x, y, 0.1815); o.updateMatrix(); f.setMatrixAt(i, o.matrix); }); scene.add(f); });
  }
  return { scene, camera, lamp, all, one, wall };
}

/* 0 to 8. It is fine. That is the problem. */
async function logo() {
  const g = gallery(true); ground('#050403');
  const f = await flare(either(`left:1120px;top:250px;width:840px;height:840px`, `left:240px;top:500px;width:840px;height:840px`), { cue: 'wave', turn: -0.75 });
  const veil = el('div', `.abs|inset:auto 0 0;height:${either(420, 520)}px;background:linear-gradient(transparent, rgba(5,4,3,.9) 62%)`); document.body.insertBefore(veil, f.box);
  // On a phone the last words sit up top, right over the lit cards
  const hood = tall ? el('div', '.abs|inset:0 0 auto;height:640px;background:linear-gradient(rgba(5,4,3,.94) 48%, transparent)') : null; if (hood) document.body.insertBefore(hood, f.box);
  const low = either('top:820px', 'top:950px');
  const a = new Line('This is a logo.', low); const b = new Line('It’s fine.', low); const c = new Line(either('It looks like everybody else’s.', 'It looks like / everybody else’s.'), either(low, 'top:930px'));
  const d = new Line(either('A logo can’t|wave back.', 'A logo can’t / wave back.'), either('top:690px;right:800px', 'top:110px'));
  const flash = el('div', '.abs|inset:0;background:#fff');
  f.look(-0.9, 0.35);
  const go = cues([[5.5, () => { f.s.pose('wave'); f.s.poseT = 0; }], [6.62, () => { f.s.turn = -0.1; f.look(0.05, 0); f.s.pose('shrug'); }], [7.28, () => { f.s.pose('stand'); f.look(0, 0.05); f.s.snap(); }]]);
  let tilt = 0; let tv = 0;
  return {
    at(t, dt, seen) {
      go(t);
      // The lamp clicks on, with one little stumble
      const on = t < 0.5 ? 0 : t < 0.56 ? 0.8 : t < 0.62 ? 0.25 : 1; const wide = both(seg(t, 3.95, 5.0));
      g.lamp.intensity = on * mix(175, 190, wide); g.lamp.angle = mix(0.2, 0.34, wide); g.all.intensity = wide * 1.9 * (1 - 0.84 * seg(t, 5.35, 5.95)); g.scene.environmentIntensity = 0.04 + wide * 0.12;
      // One of its nails gives up on "fine"
      if (t > 2.5) { tv += ((-0.105 - tilt) * 210 - tv * 3.6) * dt; tilt += tv * dt; } g.one.rotation.z = tilt;
      const d0 = either(12.6, 15.2) - t * 0.24; const dist = mix(d0, either(43, 47), wide) - Math.max(0, t - 5) * 0.5; const y = mix(either(-0.62, -0.4), either(-1.5, -1), wide);
      g.camera.position.set(mix(Math.sin(t * 0.4) * 0.12, 0, wide), y + mix(0.2, 0, wide), dist); g.camera.lookAt(0, y, 0);
      a.at(t, 0.62, 1.9); b.at(t, 2.0, 3.8); c.at(t, 4.05, 5.35); d.at(t, 5.95, 7.55, 0.07);
      veil.style.opacity = String(1 - seg(t, 5.3, 5.8) * either(0.4, 0.9));
      if (hood) hood.style.opacity = String(seg(t, 5.45, 5.95));
      const up = spring(t - 5.42, 1.7, 0.62); move(f.box, { y: (1 - up) * 900 }); f.go(dt, seen && t > 5.35);
      flash.style.opacity = String(t < 7.93 ? 0 : seg(t, 7.93, 7.99));
      if (seen) { wipe(); show(g, 1.05); }
    },
  };
}

/* 8 to 10. The plain cup opens its eyes. */
async function face() {
  gl.domElement.style.display = 'none'; ground('#fbf6ea');
  const S = either(560, 620); const cy = either(610, 760);
  const disc = el('div', `.abs|left:${px(W / 2)};top:${px(cy)};width:200px;height:200px;margin:-100px;border-radius:50%;background:${TEAL}`);
  const rays = Array.from({ length: 14 }, (_, i) => el('div', `.abs|left:${px(W / 2 - 8)};top:${px(cy)};width:16px;height:120px;border-radius:8px;background:${i % 2 ? GOLD : FOAM};transform-origin:50% 0`));
  const wrap = el('div', `.abs|left:${px(W / 2 - S / 2)};top:${px(cy - S / 2)};width:${S}px;height:${S}px;transform-origin:50% 88%`);
  const old = el('div', '.abs|inset:0', `<svg viewBox="0 0 100 100" width="100%" height="100%" style="overflow:visible"><path d="${MUG}" fill="none" stroke="#77736c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>${[39, 54].map((x) => `<g class="e" style="transform-origin:${x}px 56px"><ellipse cx="${x}" cy="56" rx="5.8" ry="7.4" fill="#fff" stroke="#5a5751" stroke-width="1.8"/><ellipse class="p" cx="${x}" cy="56" rx="2.9" ry="3.9" fill="#14110c"/></g>`).join('')}</svg>`, wrap);
  const now = el('div', '.abs|inset:0', markSvg({ cup: FOAM, lid: BEAN, eye: '#fff', line: BEAN, curl: '#fff' }), wrap); now.querySelector('.smile').setAttribute('stroke', BEAN); now.querySelectorAll('.eye > ellipse').forEach((e) => { e.setAttribute('stroke', BEAN); e.setAttribute('stroke-width', '1.6'); });
  const say = new Line('Let’s give it / a face.', `top:${either(90, 130)}px;color:${INK}`);
  const say2 = new Line('Let’s give it / a face.', `top:${either(90, 130)}px`);
  const flash = el('div', '.abs|inset:0;background:#fff');
  const oe = [...old.querySelectorAll('.e')]; const op = [...old.querySelectorAll('.p')]; const eyes = [...now.querySelectorAll('.eye')]; const pupils = [...now.querySelectorAll('.pupil')]; const smile = /** @type {SVGPathElement} */ (now.querySelector('.smile'));
  return {
    at(t) {
      flash.style.opacity = String(1 - seg(t, 0.02, 0.24));
      const flood = out(seg(t, 1.0, 1.45), 3); move(disc, { s: flood * either(12, 11) });
      say.box.style.opacity = t < 1.06 ? '1' : '0'; say.at(t, 0.02, 9, 0.05); say2.at(t, -9); say2.box.style.opacity = t < 1.06 ? '0' : '1';
      // Two eyes pop open, one after the other, and look about
      oe.forEach((e, i) => { const k = spring(t - 0.5 - i * 0.14, 3.4, 0.42); /** @type {any} */ (e).style.transform = `scale(${k})`; }); op.forEach((p) => { /** @type {any} */ (p).style.transform = `translate(${(-2.2 * spring(t - 0.68, 4, 0.7) + 2.2 * spring(t - 0.86, 4, 0.7)).toFixed(2)}px, 0)`; });
      const became = t >= 1.0; old.style.visibility = became ? 'hidden' : 'visible'; now.style.visibility = became ? 'visible' : 'hidden';
      const crouch = seg(t, 0.86, 1.0); const k = spring(t - 1.0, 2.6, 0.36); const hop = t > 1.0 ? Math.max(0, Math.sin(Math.min(1, (t - 1) / 0.42) * Math.PI)) : 0;
      move(wrap, { sx: became ? 2 - mix(0.72, 1, k) : 1 + crouch * 0.14, sy: became ? mix(0.72, 1, k) : 1 - crouch * 0.2, y: -hop * 90, r: became ? Math.sin((t - 1) * 9) * 3.5 * Math.exp(-(t - 1) * 1.6) : 0 });
      const blink = 1 - Math.max(0, 1 - Math.abs(t - 1.55) / 0.07); eyes.forEach((e) => { /** @type {any} */ (e).style.transform = `scale(1, ${Math.max(0.08, blink)})`; }); pupils.forEach((p) => { /** @type {any} */ (p).style.transform = `translate(${(Math.sin(seg(t, 1.62, 1.95) * TAU) * 2).toFixed(2)}px, 0)`; });
      smile.style.strokeDashoffset = String(1 - out(seg(t, 1.08, 1.4)));
      rays.forEach((r, i) => { const a = out(seg(t, 1.0, 1.55), 3); const R = mix(S * 0.42, either(600, 640), a); r.style.transform = `rotate(${(i / rays.length) * 360 + 12}deg) translateY(${R}px) scaleY(${Math.max(0, Math.sin(a * Math.PI)) * 1.3})`; r.style.visibility = t > 1.0 && a < 1 ? 'visible' : 'hidden'; });
    },
  };
}

/* 10 to 16. New logo. New colors. New words. The first word stays where it is, and the second one changes. */
async function brand() {
  gl.domElement.style.display = 'none'; ground('#fbf6ea');
  const base = either('left:110px;right:auto;text-align:left;top:830px;font-size:150px', 'left:70px;right:auto;text-align:left;top:900px;font-size:140px');
  const A = el('div', '.abs|inset:0;background:#fbf6ea;overflow:hidden'); const B = el('div', '.abs|inset:0;overflow:hidden'); const C = el('div', `.abs|inset:0;overflow:hidden;background:${TEAL}`);
  /* The logo goes together */
  const k = either(1, 0.63); const ox = either(270, 96); const oy = either(190, 330); const M = 470 * k;
  const plan = el('div', '.abs|inset:0', `<svg width="${W}" height="${H}" fill="none" stroke="#d9cdb4" stroke-width="2.5">${[0.18, 0.37, 0.63, 0.91].map((y) => `<path class="l" pathLength="1" d="M0 ${oy + M * y} H${W}"/>`).join('')}${[0.18, 0.5, 0.82].map((x) => `<path class="l" pathLength="1" d="M${ox + M * x} 0 V${H}"/>`).join('')}<circle class="l" pathLength="1" cx="${ox + M / 2}" cy="${oy + M * 0.55}" r="${M * 0.5}"/><circle class="l" pathLength="1" cx="${ox + M / 2}" cy="${oy + M * 0.55}" r="${M * 0.33}"/></svg>`, A);
  const lines = [...plan.querySelectorAll('.l')];
  const cup = el('div', `.abs|left:${px(ox)};top:${px(oy)};width:${px(M)};height:${px(M)};transform-origin:50% 90%`, markSvg(), A);
  const letters = [...'perk'].map((c, i) => el('div', `.abs|left:${px(ox + (500 + [0, 250, 487, 648][i]) * k)};top:${px(oy - 26 * k)};font:800 ${px(400 * k)}/${px(520 * k)} Poppins;color:${BEAN};transform-origin:50% 80%`, c, A));
  /* The colors come in from both sides, each with the logo on it */
  const hues = [[TEAL, { cup: FOAM, lid: BEAN, eye: '#fff', line: BEAN }], [FOAM, {}], [PEACH, { cup: BEAN, lid: BEAN, eye: FOAM, line: BEAN, curl: BEAN }], [BEAN, { cup: TEAL, lid: FOAM, eye: FOAM, line: BEAN }]];
  const tops = either([0, 252, 504, 756], [0, 300, 600, 900]); const highs = either([252, 252, 252, 324], [300, 300, 300, 450]);
  const rows = hues.map(([hex, look], i) => { const r = el('div', `.abs|left:0;right:0;top:${tops[i]}px;height:${highs[i] + 1}px;background:${hex};overflow:hidden`, '', B); const s = either(196, 224); const strip = el('div', `.abs|top:${px((highs[i] - s) / 2)};left:0;white-space:nowrap`, '', r); if (i < 3) for (let j = 0; j < either(12, 9); j += 1) el('div', `display:inline-block;width:${s}px;height:${s}px;margin-right:${either(74, 60)}px`, markSvg(look), strip); return { r, strip, s }; });
  /* What it says */
  const big = either(390, 222); const w1 = el('div', `.abs|left:0;right:0;top:${px(either(180, 380))};text-align:center;font:800 ${big}px/1 Poppins;letter-spacing:-.055em;color:${FOAM};transform-origin:50% 60%;white-space:nowrap`, 'Wake up.', C); const w2 = el('div', `.abs|left:0;right:0;top:${px(either(180, 380))};text-align:center;font:800 ${big * 1.06}px/1 Poppins;letter-spacing:-.05em;color:#fff;transform-origin:50% 60%;white-space:nowrap`, 'Perk up.', C);
  const hot = el('div', `.abs|inset:0;background:${PEACH}`, '', C); C.insertBefore(hot, w1);
  const news = new Line('New', base); const second = ['logo.', 'colors.', 'words.'].map((w) => new Line(w, `${base};${either('margin-left:362px', 'margin-top:134px;clip-path:inset(10px -20px -60px -20px)')}`));
  return {
    at(t) {
      A.style.visibility = t < 2.4 ? 'visible' : 'hidden'; B.style.visibility = t >= 2 && t < 4.3 ? 'visible' : 'hidden';
      lines.forEach((l, i) => { const v = out(seg(t, 0.02 + i * 0.03, 0.6 + i * 0.03), 3); /** @type {any} */ (l).style.strokeDasharray = '1'; /** @type {any} */ (l).style.strokeDashoffset = String(1 - v); /** @type {any} */ (l).style.opacity = String(1 - seg(t, 1.25, 1.6) * 0.55); });
      // From the middle, where the last shot left it, into its place
      const go = spring(t, 1.9, 0.68); const x0 = W / 2 - (ox + M / 2); const y0 = either(610, 760) - (oy + M * 0.5); move(cup, { x: x0 * (1 - go), y: y0 * (1 - go), s: mix(either(1.19, 2), 1, go), r: (1 - go) * -8 });
      letters.forEach((l, i) => { const s = spring(t - 0.5 - i * 0.125, 2.7, 0.44); move(l, { y: (1 - s) * -360 * k, s: 1, sy: t > 0.5 + i * 0.125 ? 1 : 0, sx: t > 0.5 + i * 0.125 ? 1 : 0, r: (1 - s) * (i % 2 ? 14 : -14) }); });
      const nod = spring(t - 1.25, 3, 0.3); if (t > 1.25) cup.style.transform += ` rotate(${(Math.sin((t - 1.25) * 22) * 7 * Math.exp(-(t - 1.25) * 6) * nod).toFixed(2)}deg)`;
      rows.forEach((r, i) => { const s = out(seg(t, 2 + i * 0.125, 2.26 + i * 0.125), 5); r.r.style.transform = `translate3d(${((1 - s) * (i % 2 ? 101 : -101)).toFixed(2)}%, 0, 0)`; r.strip.style.transform = `translate3d(${((i % 2 ? -1 : 1) * (t - 2) * either(130, 100) - either(260, 230)).toFixed(1)}px, 0, 0)`; });
      const cIn = out(seg(t, 4, 4.22), 5); C.style.visibility = t >= 4 ? 'visible' : 'hidden'; C.style.clipPath = `inset(${((1 - cIn) * 100).toFixed(2)}% 0 0 0)`;
      const s1 = spring(t - 4.04, 2.5, 0.5); move(w1, { s: mix(1.7, 1, s1) + (t - 4) * 0.03, o: t < 4.98 ? seg(t, 4.02, 4.08) : 0, r: (1 - s1) * -5 });
      hot.style.clipPath = `circle(${(out(seg(t, 4.98, 5.3), 3) * 125).toFixed(2)}% at 50% 44%)`;
      const s2 = spring(t - 5.0, 2.7, 0.4); move(w2, { sx: 2 - mix(0.6, 1, s2) + (t - 5) * 0.03, sy: mix(0.6, 1, s2) + (t - 5) * 0.03, y: (1 - s2) * 120, o: t >= 4.99 ? 1 : 0 });
      news.at(t, 0.12); second[0].at(t, 0.2, 1.86); second[1].at(t, 2.4, 3.86); second[2].at(t, 4.12, 5.86);
      news.box.style.color = t < 2.42 ? INK : '#fff'; second[0].box.style.color = INK;
    },
  };
}

/* ——— What Perk's name goes on ——— */
function goods() {
  const white = std('#fffaf1', 0.5); const teal = std(TEAL, 0.5); const dark = std(BEAN, 0.55); const foam = std(FOAM, 0.6); const kraft = std('#c9955a', 0.85, { bumpMap: grit(dice(4), 0.5, [9, 9]), bumpScale: 0.4 });
  const pic = (map, w, h, x, y, z) => { map.anisotropy = 16; const o = new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map, roughness: 0.55, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(x, y, z); o.receiveShadow = true; return o; };
  const cup = () => { const p = pal('coffee', {}, {}); p.b.logo = [1.72, 1.5, 1.24]; if (p.b.mark) p.b.mark.visible = false; p.logo(badge(), 1); p.eyes.forEach((e) => { e.g.visible = e.brow.visible = false; }); p.mouth.visible = false; p.arms.forEach((a) => { a.mesh.visible = false; }); p.hands.forEach((h) => { h.visible = false; }); p.legs.forEach((l) => { l.mesh.visible = false; }); p.feet.forEach((f) => { f.visible = false; }); if (p.b.bare) p.b.bare.visible = false; p.body.position.y = 0; const g = new Group(); g.add(p.root); p.body.position.set(0, 0, 0); return g; };
  const bag = () => { const g = new Group(); const s = slab(2.1, 2.5, 1.0, 0.04); const p = s.attributes.position; for (let i = 0; i < p.count; i += 1) { const t = clamp(p.getY(i) / 2.5 + 0.5); p.setZ(i, p.getZ(i) * mix(1, 0.72, t)); } s.computeVertexNormals(); g.add(mesh(s, kraft, 0, 1.25, 0)); g.add(pic(badge(), 1.36, 1.36, 0, 1.28, 0.475)); g.children[1].rotation.x = -0.055; for (const z of [-0.2, 0.2]) { const h = mesh(new CylinderGeometry(0.035, 0.035, 1, 8), dark); h.geometry.dispose(); h.geometry = handle(); h.position.set(0, 2.45, z); g.add(h); } return g; };
  const phone = () => { const g = new Group(); g.add(mesh(slab(1.62, 3.2, 0.17, 0.08), std('#191613', 0.35, { metalness: 0.3 }), 0, 1.6, 0)); g.add(pic(screen(), 1.48, 3.06, 0, 1.6, 0.09)); return g; };
  const cards = () => { const g = new Group(); [[0, 0.05, 0, 0.1], [0.1, 0.13, 0.05, -0.16], [-0.04, 0.21, -0.02, 0.22]].forEach(([x, y, z, r], i) => { const c = new Group(); c.add(mesh(slab(1.9, 0.07, 1.14, 0.02), i === 1 ? teal : white)); if (i === 2) { const p = pic(lockup(), 1.42, 1.42 / LOCK, 0, 0.037, 0); p.rotation.x = -Math.PI / 2; c.add(p); } c.position.set(x, y, z); c.rotation.y = r; g.add(c); }); return g; };
  const sign = () => { const g = new Group(); g.add(mesh(slab(4.9, 1.9, 0.2, 0.18), white, 0, 0, 0), pic(lockup(), 4.1, 4.1 / LOCK, 0.08, 0.02, 0.105)); const rim = mesh(slab(5.12, 2.12, 0.16, 0.2), teal, 0, 0, -0.05); g.add(rim); return g; };
  return { cup, bag, phone, cards, sign, mats: { white, teal, dark, foam, kraft } };
}
function handle() { const g = new BoxGeometry(0.07, 0.9, 0.05, 1, 24, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = (p.getY(i) / 0.9 + 0.5) * Math.PI; const r = 0.42 + p.getX(i); p.setXY(i, -Math.cos(a) * r, Math.sin(a) * r * 1.35); } g.computeVertexNormals(); return g; }
/** Perk's own app on a phone. */
const screen = () => paint(740, 1530, (g) => {
  g.fillStyle = TEAL; g.beginPath(); g.roundRect(0, 0, 740, 1530, 64); g.fill(); g.save(); g.clip();
  g.drawImage(/** @type {any} */ (lockup('#fff', { cup: FOAM, lid: BEAN, eye: '#fff', line: BEAN, curl: '#fff' }).image), 60, 90, 330, 117);
  g.fillStyle = '#fff'; g.font = '800 124px Poppins'; g.letterSpacing = '-7px'; g.fillText('Wake up.', 58, 400); g.fillText('Perk up.', 58, 526);
  g.fillStyle = BEAN; g.beginPath(); g.roundRect(60, 590, 330, 108, 54); g.fill(); g.fillStyle = '#fff'; g.font = '700 42px Inter'; g.letterSpacing = '-1px'; g.fillText('Order now', 118, 659);
  g.fillStyle = FOAM; g.beginPath(); g.roundRect(0, 800, 740, 800, 56); g.fill();
  [['Latte', '$5'], ['Cold brew', '$4'], ['Muffin', '$3']].forEach(([a, b], i) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(40, 860 + i * 208, 660, 180, 34); g.fill(); g.drawImage(/** @type {any} */ (badge(i === 1 ? { cup: PEACH } : {}).image), 66, 884 + i * 208, 132, 132); g.fillStyle = BEAN; g.font = '700 48px Inter'; g.fillText(a, 234, 968 + i * 208); g.font = '800 48px Poppins'; g.fillText(b, 590, 968 + i * 208); });
  g.restore();
});

/* 16 to 18. New everything. */
async function world() {
  ground(`radial-gradient(80% 80% at 50% 40%, #ff9d73, ${PEACH} 70%)`);
  const s = set({ shade: 0.24, reach: 7, fov: 22 }); const g = goods();
  const cup = g.cup(); const things = [[cup, either([-2.55, 0, 0.5], [-1.5, 0, 1.0]), 0.3, 1.0], [g.phone(), either([0.2, 0, 0.1], [1.25, 0, 0.4]), -0.2, 1.02], [g.bag(), either([2.85, 0, -0.35], [-0.05, 0, -1.5]), -0.35, 1.12], [g.cards(), either([4.25, 0, 1.95], [-0.4, 0, 3.1]), -0.3, 0.86], [g.sign(), either([0, 4.75, -1.9], [0, 5.2, -2.1]), 0, either(0.84, 0.84)]];
  const when = [0.0, 0.25, 0.5, 0.75, 1.0]; things.forEach(([o]) => s.scene.add(/** @type {any} */ (o)));
  const base = either('left:110px;right:auto;text-align:left;top:830px;font-size:150px', 'left:70px;right:auto;text-align:left;top:900px;font-size:140px');
  const a = new Line('New', base); const b = new Line('everything.', `${base};${either('margin-left:362px', 'margin-top:134px;clip-path:inset(10px -20px -60px -20px)')}`);
  return {
    at(t, dt, seen) {
      things.forEach(([o, p, ry, k], i) => { const q = t - when[i] + 0.16; const f = clamp(q / 0.16); const land = q - 0.16; const sq = land > 0 ? Math.exp(-land * 9) * Math.cos(land * 26) * 0.16 : 0; const O = /** @type {any} */ (o); O.visible = q > 0; const up = i === 4; O.position.set(p[0], p[1] + (up ? (1 - spring(q, 2.2, 0.5)) * 5 : (1 - f * f) * 6), p[2]); O.rotation.y = /** @type {number} */ (ry) + (1 - out(seg(q, 0, 0.7))) * 1.3 + Math.sin(t * 1.2 + i) * 0.04; O.scale.set(/** @type {number} */ (k) * (1 + sq * 0.6), /** @type {number} */ (k) * (1 - sq), /** @type {number} */ (k) * (1 + sq * 0.6)); });
      s.look(either(1.62, 1.2), either(23.6, 29) - out(seg(t, 0, 2), 2) * 1.7, { side: mix(-0.16, 0.12, both(seg(t, -0.3, 2.3))), rise: 0.16 });
      a.at(t, -1); b.at(t, 0.1, 1.86);
      if (seen) { wipe(); show(s, 1.02); }
    },
  };
}

/* ——— A pencil. It looks at a picture and draws only the edges and the shade. ——— */
const PENCIL = `precision highp float; varying vec2 vUv; uniform sampler2D pic; uniform vec2 px, mid2; uniform float draw, boil;
  float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
  vec4 him(vec2 q){ return texture2D(pic, q / px); } float tone(vec2 q){ vec4 c = him(q); return mix(1., pow(dot(c.rgb, vec3(.3, .59, .11)), .4545), c.a); }
  void main(){ vec2 q = vUv * px; float s = px.y / 1080.; float grain = n(q / s * 1.1) * .55 + n(q / s * .47) * .45; float fibre = n(q / s * .06) * .5 + n(q / s * .013) * .5; vec3 c = vec3(.952, .921, .866) * (.965 + .05 * fibre + .025 * grain);
    vec2 jog = (vec2(n(q * .035 / s + boil * 7.), n(q * .035 / s + 40. + boil * 9.)) - .5) * 3.2 * s; vec2 p = q + jog; float mid = tone(p); float r = 1.5 * s; float a = 0., b = 0.;
    for (int i = 0; i < 10; i++) { float t = float(i) * .62832; vec2 d = vec2(cos(t), sin(t)); a += tone(p + d * r); b += tone(p + d * r * 2.4); } a /= 10.; b /= 10.;
    float line = smoothstep(.012, .075, b - (a * .6 + mid * .4)) + smoothstep(.05, .2, abs(b - a)) * .55; float al = him(p).a; float round = 0.; for (int i = 0; i < 8; i++) { float t = float(i) * .7854; round += him(p + vec2(cos(t), sin(t)) * 2.3 * s).a; } round /= 8.; line = max(line, smoothstep(.06, .5, round * (1. - al) * 2.4 + abs(round - al)));
    float shade = 1. - b; float t1 = q.x * .72 + q.y * .69 + n(q * .03 / s) * 9. * s; float t2 = q.x * .62 - q.y * .78 + n(q * .028 / s) * 8. * s;
    float hatch = smoothstep(.30, .60, shade) * smoothstep(.35, .75, sin(t1 * .82 / s) * .5 + .5) * .62 + smoothstep(.62, .87, shade) * smoothstep(.3, .75, sin(t2 * .86 / s) * .5 + .5) * .6;
    float ink = clamp(line, 0., 1.) * (.62 + .5 * grain) + hatch * al * (.35 + .8 * grain) * .8;
    // It is drawn from the middle outwards, in a sweep
    float reach = length((vUv - mid2) * vec2(px.x / px.y, 1.)) * 1.25 + (n(q / s * .02) - .5) * .22; ink *= smoothstep(draw + .03, draw - .05, reach);
    c = mix(c, vec3(.16, .14, .13), clamp(ink, 0., 1.)); c *= 1. - al * .04 * step(reach, draw); gl_FragColor = vec4(c, 1.); }`;
/** The real pencil that does the drawing. */
function pencil() {
  const g = new Group(); const add = (geo, mat, y, up = false) => { const o = mesh(geo, mat, 0, y, 0); if (up) o.rotation.x = Math.PI; g.add(o); };
  add(new CylinderGeometry(0.13, 0.13, 3.2, 6), std(GOLD, 0.35, { flatShading: true }), 2.1); add(new CylinderGeometry(0.13, 0.028, 0.42, 20), std('#e8c79a', 0.8), 0.29); add(new CylinderGeometry(0.034, 0.002, 0.13, 12), std('#2a2624', 0.5), 0.065); add(new CylinderGeometry(0.137, 0.137, 0.26, 20), std('#d9d4ca', 0.3, { metalness: 0.9 }), 3.8); add(new CylinderGeometry(0.13, 0.12, 0.26, 20), std('#f08a7a', 0.9), 4.05);
  return g;
}

/* 18 to 24. A drawing, then a sculpture, then somebody. */
async function made() {
  ground('#f3ebdd');
  const D = either(16.2, 19.5); const Y = either(2.2, 2.15);
  const flat = set({ env: 0.7, floor: false, key: 2.6 }); const him = pal('coffee'); flat.scene.add(him.root); him.act('wave', 99);
  const target = new WebGLRenderTarget(W, H, { samples: 4 }); target.texture.colorSpace = SRGBColorSpace;
  const U = { pic: { value: target.texture }, px: { value: new Vector2(W, H) }, draw: { value: 0 }, boil: { value: 0 }, mid2: { value: new Vector2(either(0.66, 0.5), either(0.52, 0.44)) } };
  const paper = { scene: new Scene(), camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1) }; const sheet = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: U, depthTest: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: PENCIL })); sheet.frustumCulled = false; paper.scene.add(sheet);
  const desk = set({ env: 0.6, floor: false }); const tool = pencil(); desk.scene.add(tool);
  /* The sculpture */
  const studio = set({ env: 0.34, key: 3.4, floor: false, fov: 20 }); studio.sky.intensity = 0.7; studio.scene.background = new Color('#b9a084'); const clay = pal('coffee', {}, { seed: 8 }); clay.act('hips', 99); clay.nextBlink = 99;
  const mud = std('#c79f7a', 0.84, { bumpMap: grit(dice(6), 0.6, [7, 7], 256), bumpScale: 1.1 }); const dress = () => clay.root.traverse((/** @type {any} */ o) => { if (o.isMesh && o !== clay.mouth) o.material = mud; }); dress(); clay.mouth.visible = false;
  const wheel = new Group(); const plate = mesh(new CylinderGeometry(2.3, 2.36, 0.26, 96), std('#4a3c30', 0.5, { metalness: 0.2 }), 0, -0.14, 0); wheel.add(plate); for (let i = 0; i < 36; i += 1) { const a = (i / 36) * TAU; const m = mesh(new BoxGeometry(0.035, 0.01, i % 3 ? 0.16 : 0.26), std(GOLD, 0.6), Math.sin(a) * 2.1, -0.007, Math.cos(a) * 2.1); m.rotation.y = a; wheel.add(m); } wheel.add(clay.root); studio.scene.add(wheel);
  /* And here he is */
  const live = set({ shade: 0.2 }); live.scene.background = null; const perk = pal('coffee', {}, { seed: 3 }); live.scene.add(perk.root); perk.act('chill', 9); perk.nextBlink = 99;
  const gold = el('div', `.abs|inset:0;background:radial-gradient(70% 70% at 50% 46%, #ffd257, ${GOLD} 72%)`); gl.domElement.before(gold);
  const beam = el('div', '.abs|left:0;right:0;height:240px;margin-top:-120px;background:linear-gradient(transparent, rgba(255,246,220,.55) 40%, #fffdf4 50%, rgba(255,246,220,.55) 60%, transparent)');
  const top = either('left:110px;right:auto;text-align:left;top:390px;font-size:140px', 'top:90px');
  const a = new Line('First,|a drawing.', `${top};color:${INK}`); const b = new Line('Then,|a sculpture.', `${top};color:${INK}`); const talk = el('div', `.abs|${either('left:250px;top:330px', 'left:120px;top:130px')};padding:38px 60px 44px;border-radius:64px 64px 14px 64px;background:#fff;color:${INK};font:800 ${either(112, 104)}px/1 Poppins;letter-spacing:-.05em;transform-origin:100% 100%;box-shadow:0 30px 60px -24px rgba(120,70,0,.5)`, 'Hi, I’m Perk.');
  if (!tall) [flat, desk, studio, live].forEach((s) => s.aside(310));
  const go = cues([[4.55, () => { perk.act('wave', 9); perk.hop(1); }]]); let stepTo = 0;
  return {
    at(t, dt, seen) {
      go(t); const one = both(seg(t, 1.78, 2.14)); const two = both(seg(t, 3.78, 4.14));
      a.at(t, 0.05, 1.8); b.at(t, 2.12, 3.8);
      him.step(dt, t, [0.2, 0.1]); clay.step(dt, t, [0, 0]); wheel.rotation.y = -0.5 + both(seg(t, 1.9, 4.05)) * TAU * 0.92 + 0.5 * seg(t, 1.9, 4.05);
      clay.eyes.forEach((e) => { e.lid.rotation.x = -1.02; });
      // His eyes are closed when the light gets to him
      const open = seg(t, 4.3, 4.42); perk.step(dt, t, [0, 0.05]); perk.eyes.forEach((e) => { if (open < 1) { e.lid.rotation.x = mix(Math.PI / 2 + 0.12, e.lid.rotation.x, open); } });
      const near = (s, d0, y = Y) => s.look(y + either(0.02, 0.75), d0, { rise: 0.05 });
      near(flat, D * 1.02 - t * 0.12); near(studio, D * 1.02 - (t - 2) * 0.2); near(live, D * 1.0 - out(seg(t, 4, 6), 2) * 0.9);
      near(desk, D);
      U.draw.value = seg(t, 0.02, 1.35) * 1.05; if (t >= stepTo) { stepTo = t + 1 / 12; U.boil.value = (Math.round(t * 12) % 7) * 0.31; }
      const w = t * 10.5; const R = 0.25 + seg(t, 0.02, 1.35) * 2.0; tool.position.set(Math.sin(w) * R * 0.95, 2.3 + Math.cos(w * 0.77) * R, 0.4); tool.rotation.set(0.62, 0, -0.62 + Math.sin(w) * 0.09); const leave = inn(seg(t, 1.25, 1.62), 2); tool.position.x += leave * 9; tool.position.y += leave * 4;
      const line = one < 1 ? one : two; beam.style.top = px(line * H); beam.style.opacity = String(line > 0.001 && line < 0.999 ? 1 : 0);
      gold.style.clipPath = `inset(0 0 ${((1 - two) * 100).toFixed(2)}% 0)`;
      const k = spring(t - 4.78, 2.6, 0.46); move(talk, { s: k, r: (1 - k) * 12 });
      if (!seen) return;
      wipe();
      if (one < 1) { gl.setRenderTarget(target); gl.setScissorTest(false); gl.clear(); gl.toneMappingExposure = 1.1; gl.render(flat.scene, flat.camera); gl.setRenderTarget(null); show(paper, 1, one, 1); if (t < 1.7) { gl.autoClear = false; gl.setScissorTest(false); gl.clearDepth(); gl.render(desk.scene, desk.camera); gl.autoClear = true; } }
      if (one > 0 && two < 1) show(studio, 1.0, two, one);
      if (two > 0) show(live, 1, 0, two);
    },
  };
}

/* 24 to 26. The whole wardrobe, one thing on every beat. */
async function dress() {
  const s = set({ shade: 0.2 }); const p = pal('coffee', {}, { seed: 3, logo: sticker() }); if (!tall) s.aside(310); s.scene.add(p.root); p.act('dance', 99); p.nextBlink = 99;
  const looks = [[GOLD, { hat: 'cap' }, BEAN], [PEACH, { hat: 'cap', eyes: 'shades' }, BEAN], ['#8fd0f0', { hat: 'chef', eyes: 'none', outfit: 'apron' }, '#fffaf1'], [TEAL, { hat: 'beanie', outfit: 'jacket', eyes: 'glasses' }, '#e5402f'], ['#f7c6d8', { hat: 'crown', outfit: 'cape', eyes: 'none' }, '#8650d8'], ['#c9e6a4', { hat: 'hard', outfit: 'belt', hand: 'wrench' }, '#ffb200'], ['#ffd257', { hat: 'none', outfit: 'bow', eyes: 'shades', hand: 'none' }, '#e5402f'], [GOLD, { hat: 'cap', eyes: 'none', outfit: 'apron', hand: 'bag' }, BEAN]];
  const say = new Line('Dress|them up.', `${either('left:110px;right:auto;text-align:left;top:390px;font-size:140px', 'top:90px')};color:${INK}`);
  const go = cues(looks.map(([, on, trim], i) => [i * 0.25, () => { p.wash(trim); p.dress(/** @type {any} */ ({ eyes: 'none', outfit: 'none', hand: 'none', ...on })); pop = 0; }])); let pop = 9;
  // Everything he puts on is made ahead of time, and he is already dancing when the lights come up
  looks.forEach(([, on]) => p.dress(/** @type {any} */ (on))); for (let i = 60; i > 0; i -= 1) p.step(1 / 60, -i / 60, [0, 0]);
  return {
    at(t, dt, seen) {
      go(t); pop += dt; const i = Math.min(looks.length - 1, Math.floor(t / 0.25 + 0.001)); ground(/** @type {string} */ (looks[i][0]));
      p.step(dt, t, [0, 0.05]); const k = Math.exp(-pop * 11) * Math.cos(pop * 22) * 0.12; p.root.scale.set(1 + k, 1 - k, 1 + k); p.root.rotation.y = Math.sin(t * Math.PI) * 0.22;
      s.look(either(2.62, 3.05), either(17.6, 20) - k * 5, { rise: 0.05 }); say.at(t, 0.0, 1.86);
      if (seen) { wipe(); show(s, 1); }
    },
  };
}

/* 26 to 28. Six of them, one dance. */
async function cast() {
  ground(`radial-gradient(80% 80% at 50% 46%, #fffaf0, ${FOAM} 74%)`);
  const s = set({ shade: 0.17, reach: 11 }); const at = either([[-7.1, 0.4], [-4.3, -0.7], [-1.45, 0.4], [1.45, 0.4], [4.3, -0.7], [7.1, 0.4]], [[-3.0, 1.2], [0, 1.8], [3.0, 1.2], [-3.0, -2.6], [0, -2.9], [3.0, -2.6]]);
  const order = ['paint', 'gym', 'coffee', 'garden', 'home', 'bakery']; const all = order.map((k, i) => { const p = pal(k, {}, { seed: 20 + i, mood: 'cheerful' }); p.root.position.set(at[i][0], 0, at[i][1]); if (tall && i > 2) p.root.position.y = 3.7; s.scene.add(p.root); p.act('dance', 99); return p; });
  if (tall) s.scene.add(mesh(slab(10.4, 3.7, 3.4, 0.25), std('#ffe2a6', 0.8), 0, 1.85, -2.7)); // the back row stands on a step
  const say = new Line('Yours could be / anything.', `top:${either(80, 100)}px;color:${INK}`);
  const go = cues([[1.5, () => all.forEach((p, i) => { p.act('cheer', 9); p.t = 0; if (i % 2) p.hop(0.6); })]]);
  return {
    at(t, dt, seen) {
      go(t); all.forEach((p, i) => { const k = spring(t - i * 0.07, 2.4, 0.46); p.step(dt, t, [clamp(-at[i][0] / 14), 0.05]); p.root.scale.set(k, k, k); p.root.visible = k > 0.01; });
      s.look(either(3.1, 5.6), either(31.5, 38) - out(seg(t, 0, 2), 2) * 1.2, { rise: either(0.06, 0.08) }); say.at(t, 0.02, 1.9);
      if (seen) { wipe(); show(s, 1); }
    },
  };
}

/* ——— Little paper cards that come out of the tools ——— */
const note = (css, html) => el('div', `.note|${css}`, html);
/* 28 to 36. Perk gets a job. */
async function job() {
  ground('radial-gradient(64% 60% at 50% 52%, #3a2911, #17110a 62%, #0b0805)');
  const host = el('div', '.abs|inset:0'); const box = el('div', '.br-job__stage', '', host); /** @type {any} */ (host).cfLook = { kind: 'coffee', color: 'teal', trim: BEAN, on: { hat: 'cap', outfit: 'apron' }, mood: 'cheerful', name: 'Perk', logo: null };
  const canvas = document.createElement('canvas'); const act = await wired({ el: host, canvas, phone: false, env: reflections(), breath: async () => {}, wake() {} }); act.size(W, H); act.pal.logo(sticker(), 1); act.pal.wait = 99; box.style.display = 'none'; act.d *= either(1.06, 1.06);
  const by = Object.fromEntries(act.apps.map((a) => [a.name, a])); const names = act.apps.map((a) => a.name);
  const plugs = { site: 0.75, reviews: 0.75, calendar: 1.0, stock: 1.0, mail: 1.25, pay: 1.25 };
  const low = either('top:905px;font-size:104px', 'top:1120px;font-size:98px;padding:0 60px');
  const veil = el('div', `.abs|inset:auto 0 0;height:${either(330, 400)}px;background:linear-gradient(transparent, rgba(11,8,5,.86) 60%)`);
  const says = [['Now give / them a job.', 0.05, 1.86], ['Somebody / writes to you.', 2.05, 3.4], ['Perk reads it.', 3.5, 4.4], ['Books the day. / Writes the bill.', 4.5, 5.9, [0, 0.05, 0.1, 0.5, 0.55, 0.6]], ['You say yes.', 6.05, 7.86]].map(([s, a, b, g = 0.045]) => [new Line(/** @type {string} */ (s), low), a, b, g]);
  const letter = note(either('left:60px;top:40px', 'left:40px;top:40px'), '<b>New message</b><p class="m">“Coffee for 40<br>this Friday?”</p>');
  const day = note(either('left:236px;top:330px;width:430px', 'left:24px;top:700px;width:330px'), '<b>Friday</b><p class="n">8:00 AM</p><u>Booked</u>');
  const bill = note(either('left:1270px;top:300px;width:430px', 'left:706px;top:700px;width:330px'), '<b>Bill</b><p class="n">$180.00</p><u class="wait">Waiting for you</u>');
  const ask = el('div', `.abs|${either('left:1270px;top:600px;width:430px', 'left:290px;top:930px;width:500px')};height:124px;border-radius:62px;background:${GOLD};color:${INK};font:800 50px/124px Poppins;letter-spacing:-.045em;text-align:center`, 'Yes, send it');
  const hand = el('div', `.abs|${either('left:1500px;top:680px', 'left:560px;top:1010px')};width:110px;height:110px`, `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M9 11.5V4.8a1.6 1.6 0 0 1 3.2 0v5.4l.5-.1a1.5 1.5 0 0 1 2.4.7 1.5 1.5 0 0 1 2.3.7 1.5 1.5 0 0 1 2.4 1.2c.2 1.9.1 3.8-.5 5.6-.6 1.9-2.200 3.200-4.200 3.200h-2.300c-1.500 0-2.800-.6-3.700-1.800L5 15.400c-.6-.8-.4-1.700.3-2.100.6-.4 1.400-.300 1.900.200Z" fill="#fff" stroke="#14110c" stroke-width="1.300" stroke-linejoin="round"/></svg>`);
  const ring = el('div', `.abs|${either('left:1485px;top:662px', 'left:540px;top:992px')};width:10px;height:10px;margin:-5px;border-radius:50%;border:2px solid #fff`);
  const paid = /** @type {any} */ (bill.querySelector('u'));
  const confetti = paperRain(act.scene, 130, 77);
  const beamTo = (name, t, from, back) => { const o = by[name]; const V = o.line.material.uniforms; const k = seg(t, from, from + 0.42); if (k > 0 && k < 1) { V.on.value = 1; V.at.value = back ? 1.05 - k * 1.05 : k * 1.05; } else if (t >= from + 0.42) V.on.value = 0; };
  const go = cues([
    [0, () => { act.pal.act('cheer', 1.2); }], [2.0, () => { by.mail.pop = 0; }], [3.0, () => { act.pal.act('cheer', 1.0); act.pal.hop(0.8); }], [3.9, () => { act.pal.act('present', 2); }],
    [4.5, () => { by.calendar.pop = 0; by.calendar.doneGoal = 1; }], [5.0, () => { by.pay.pop = 0; }], [6.5, () => { by.pay.pop = 0; by.pay.doneGoal = 1; act.pal.act('dance', 9); act.pal.hop(1.2); paid.textContent = 'Paid'; paid.className = ''; confetti.fire(6.5); }], [7.0, () => { by.reviews.pop = 0; by.reviews.doneGoal = 1; }], [7.25, () => { by.site.pop = 0; by.site.doneGoal = 1; }], [7.5, () => { by.stock.pop = 0; by.stock.doneGoal = 1; }],
  ]);
  const tone = new Color(COLORS.teal).multiplyScalar(1.6); const DIM = new Color('#3a3026');
  return {
    at(t, dt, seen) {
      go(t); act.tick(dt, t + 3); act.pal.wait = 99;
      // Perk drops in, and the tools fly in and plug themselves in
      const fall = seg(t, 0, 0.24); act.pal.root.position.y = 0.34 + (1 - fall * fall) * 8; const land = t - 0.24; const sq = land > 0 ? Math.exp(-land * 8) * Math.cos(land * 24) * 0.2 : 0; act.pal.root.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
      for (const n of names) { const o = by[n]; const k = spring(t - plugs[n] + 0.24, 1.9, 0.62); const side = Math.sign(o.base.x); o.g.position.x += side * (1 - k) * 9; o.g.position.y += (1 - k) * 3; o.g.rotation.z = side * (1 - k) * -0.8; o.line.visible = t > plugs[n]; const V = o.line.material.uniforms; const s = seg(t, plugs[n], plugs[n] + 0.45); if (s > 0 && s < 1) { V.on.value = 1; V.at.value = s * 1.05; } else if (t < 2) V.on.value = 0; const lit = Math.max(o.done, seg(t, plugs[n], plugs[n] + 0.2) * (1 - seg(t, plugs[n] + 0.4, plugs[n] + 0.9)), n === 'mail' ? seg(t, 2, 2.1) * (1 - seg(t, 3.2, 3.6)) : 0, n === 'pay' ? seg(t, 5, 5.1) : 0); o.rim.material.color.copy(DIM).lerp(tone, lit); }
      beamTo('mail', t, 2.55, false); beamTo('calendar', t, 4.06, true); beamTo('pay', t, 4.56, true); for (const [n, a] of [['reviews', 6.56], ['site', 6.8], ['stock', 7.05]]) beamTo(/** @type {string} */ (n), t, /** @type {number} */ (a), true);
      const D = act.d; act.camera.position.set(Math.sin((t - 4) * 0.16) * 1.5, act.camera.position.y + 0.1, mix(D * 1.12, D * 0.97, out(seg(t, 0, 8), 2))); act.camera.lookAt(0, either(1.95, 2.35), -0.4);
      says.forEach(([l, a, b, g]) => /** @type {any} */ (l).at(t, a, b, g));
      const pop = (e, a, b, r = 0) => { const k = spring(t - a, 2.5, 0.5); const g = inn(seg(t, b, b + 0.18), 2); move(e, { s: k * (1 - g), y: (1 - k) * 60 + Math.sin(t * 1.7 + a) * 5, r: r * k }); };
      pop(letter, 2.12, 4.35, -2.5); pop(day, 4.55, 7.8, -3); pop(bill, 5.05, 7.8, 3); { const k = spring(t - 5.6, 2.5, 0.5); const press = Math.max(0, 1 - Math.abs(t - 6.46) / 0.1) * 0.1; const g = inn(seg(t, 6.85, 7.05), 2); move(ask, { s: k * (1 - g) * (1 - press) }); }
      const h = out(seg(t, 5.75, 6.4), 3); const tap = Math.max(0, 1 - Math.abs(t - 6.46) / 0.1); move(hand, { x: (1 - h) * 260, y: (1 - h) * 330, s: 1 - tap * 0.16, r: -8, o: seg(t, 5.75, 5.85) * (1 - seg(t, 6.75, 6.95)) });
      const w = out(seg(t, 6.48, 7.0), 3); move(ring, { s: w * 38, o: t > 6.48 ? 1 - w : 0 });
      confetti.at(t); if (seen) { wipe(); show(act, 1.05); }
    },
  };
}
/** Bits of paper that go up and come down slowly. */
function paperRain(scene, n, seed, { colors = [GOLD, TEAL, '#fff', PEACH, '#ef5f97'], from = [0, 2.6, 0], wide = 6, power = 1 } = {}) {
  const next = dice(seed); const bits = new InstancedMesh(new PlaneGeometry(0.17, 0.26), new MeshStandardMaterial({ side: DoubleSide, roughness: 0.6 }), n); bits.instanceMatrix.setUsage(DynamicDrawUsage); bits.frustumCulled = false; bits.castShadow = true;
  const all = Array.from({ length: n }, (_, i) => { bits.setColorAt(i, new Color(colors[i % colors.length])); const a = next() * TAU; const r = Math.sqrt(next()) * wide; return { x: Math.cos(a) * r, z: Math.sin(a) * r * 0.6, up: (9 + next() * 8) * power, s: 3 + next() * 7, p: next() * 9, r: next() * 6, wait: next() * 0.08 }; }); scene.add(bits); const o = new Group(); let began = 1e9;
  return { fire(t) { began = t; }, at(t) { bits.visible = t >= began; if (!bits.visible) return; all.forEach((b, i) => { const q = Math.max(0, t - began - b.wait); const k = 1 - Math.exp(-q * 2.6); const y = from[1] + (b.up / 2.6) * k * 1.05 - 1.5 * q - 0.25 * q * q; o.position.set(from[0] + b.x * k * 1.5 + Math.sin(q * 3 + b.p) * 0.22, Math.max(0.03, y), from[2] + b.z * k * 1.4 + 1); o.rotation.set(q * b.s + b.p, q * b.r, q * 2); o.scale.setScalar(q > 0 ? 1 : 0.0001); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }); bits.instanceMatrix.needsUpdate = true; } };
}

/* 36 to 42. The ones who already have jobs. */
async function crew() {
  gl.domElement.style.display = 'none'; ground('#0a0c18');
  const box = (css, html = '') => el('div', `.abs|inset:0;overflow:hidden;${css}`, html); const A = box('background:radial-gradient(70% 80% at 66% 50%, #1b3df0, #0420a8 55%, #03104f)'); const B = box('background:radial-gradient(70% 80% at 34% 50%, #3a4270, #171c38 55%, #0a0d1e)'); const C = box(`background:radial-gradient(70% 80% at 64% 46%, #ffd257, ${GOLD} 66%)`);
  const S = either(980, 940);
  const who = async (at, pose, x, y) => { const c = document.createElement('canvas'); c.className = 'abs co'; const wide = S * 1.5; c.style.cssText = `width:${wide}px;height:${wide}px;object-fit:contain;left:${px(x - wide / 2)};top:${px(y - wide / 2)}`; at.append(c); const w = /** @type {any} */ (window); w.__companionsAnyDevice = true; let ok = false; let bad = false; const p = perform(c, { pose, mood: 'act', theme: 'dark' }, () => { ok = true; }, () => { bad = true; }); for (let i = 0; i < 400 && !ok && !bad; i += 1) await w.filmStep(16, 12); if (!ok) throw new Error(`${pose} did not come`); return { c, p }; };
  const byte = await who(A, 'byte-invoice', either(1330, 540), either(530, 900)); const op = await who(B, 'operator-notes', either(590, 540), either(530, 900));
  const f = await flare(either(`left:900px;top:70px;width:1010px;height:1010px`, `left:60px;top:400px;width:960px;height:960px`), { cue: 'stand' }); C.append(f.box);
  const T = either('right:auto;text-align:left;left:110px;', 'top:120px;'); const tag = (at, side, words) => { const e = el('div', `.tag|${side}`, `<span>${words}</span>`, at); return e; };
  const l1 = new Line('Byte|writes|the bills.', either(`${T}top:300px`, T)); const l2 = new Line('The Operator|runs the|calendar.', either('left:1010px;text-align:left;right:0;top:300px', T)); const l3 = new Line('Flare runs|our whole|website.', either(`${T}top:300px;color:${INK}`, `${T}color:${INK}`)); A.append(l1.box); B.append(l2.box); C.append(l3.box);
  const t1 = tag(A, either('left:114px;top:212px', 'left:0;right:0;top:52px;text-align:center'), 'Already on the job'); const t2 = tag(B, either('left:1014px;top:212px', 'left:0;right:0;top:52px;text-align:center'), 'Already on the job'); const t3 = tag(C, `${either('left:114px;top:212px', 'left:0;right:0;top:52px;text-align:center')};color:${INK}`, 'Already on the job');
  const go = cues([[3.95, () => { f.s.pose('present'); }], [5.0, () => { f.s.pose('thumbs'); f.s.hop(0.7); }]]);
  return {
    live: true, // the clock on the page has to run for these two
    at(t, dt, seen) {
      go(t); const b = both(seg(t, 1.86, 2.12)); const c = both(seg(t, 3.86, 4.12)); A.style.visibility = b < 1 ? 'visible' : 'hidden'; B.style.visibility = b > 0 && c < 1 ? 'visible' : 'hidden'; C.style.visibility = c > 0 ? 'visible' : 'hidden';
      B.style.clipPath = `inset(0 0 0 ${((1 - b) * 100).toFixed(2)}%)`; C.style.clipPath = `inset(0 0 0 ${((1 - c) * 100).toFixed(2)}%)`;
      byte.c.style.transform = `translate3d(${((1 - spring(t + 0.06, 1.7, 0.7)) * 500 - b * 260).toFixed(1)}px, 0, 0) scale(${(1 + t * 0.012).toFixed(4)})`; op.c.style.transform = `translate3d(${((1 - b) * 420 - c * 260).toFixed(1)}px, 0, 0) scale(${(1 + (t - 2) * 0.012).toFixed(4)})`; f.box.style.transform = `translate3d(${((1 - c) * 420).toFixed(1)}px, 0, 0)`;
      l1.at(t, 0.05, 1.9, 0.07); l2.at(t, 2.05, 3.9, 0.07); l3.at(t, 4.05, 5.88, 0.07); [[t1, 0], [t2, 2], [t3, 4]].forEach(([e, a]) => move(/** @type {any} */ (e), { o: seg(t, /** @type {number} */ (a) + 0.1, /** @type {number} */ (a) + 0.3) * (1 - seg(t, /** @type {number} */ (a) + 1.86, /** @type {number} */ (a) + 1.96)) }));
      f.go(dt, seen && c > 0);
    },
  };
}

/* 42 to 44. Back in the dark, with the plain one. Then it falls off the wall. */
async function from() {
  const g = gallery(false); ground('#050403'); const say = new Line('From this.', either('top:820px', 'top:950px')); let y = 0; let v = 0; let r = -0.105;
  return {
    at(t, dt, seen) {
      const on = t < 0.05 ? 0 : 1; g.lamp.intensity = on * 175; if (t > 1.42) { v -= 30 * dt; y += v * dt; r -= dt * 1.9; } g.one.position.y = 2.334 / 2 + y; g.one.position.z = 0.14 + Math.max(0, t - 1.42) * 1.6; g.one.rotation.z = r;
      g.camera.position.set(0, either(-0.42, -0.2), either(11.8, 14.4) - t * 0.2); g.camera.lookAt(0, either(-0.62, -0.4), 0); say.at(t, 0.15, 1.36);
      if (seen) { wipe(); show(g, 1.05); }
    },
  };
}

/* 44 to 48. To this. */
async function to() {
  ground(`radial-gradient(75% 85% at 50% 46%, #22c3bc, ${TEAL} 58%, ${DEEP})`);
  const s = set({ shade: 0.26, reach: 9, fov: 22 }); const g = goods(); const mark = sticker();
  const perk = pal('coffee', { hat: 'cap', outfit: 'apron' }, { seed: 3, logo: mark }); s.scene.add(perk.root); perk.act('cheer', 1.0); perk.hop(1.3);
  const stand = new Group(); stand.add(mesh(new CylinderGeometry(2.0, 2.12, 0.36, 72), g.mats.white, 0, 0.18, 0), mesh(new CylinderGeometry(3.1, 3.24, 0.2, 80), std('#0d8783', 0.6), 0, 0.02, 0)); s.scene.add(stand);
  const sign = g.sign(); s.scene.add(sign); const items = [[g.cup(), either([-3.9, 0, 0.6], [-2.35, 0, 2.3]), 0.35, 0.8], [g.bag(), either([-5.9, 0, -0.9], [-3.2, 0, -0.5]), 0.45, 1.0], [g.phone(), either([3.85, 0, 0.5], [2.45, 0, 1.9]), -0.35, 0.92], [g.cards(), either([5.6, 0, 1.6], [0.2, 0, 4.0]), -0.4, 0.95]]; items.forEach(([o]) => s.scene.add(/** @type {any} */ (o)));
  /* The tools it is plugged into, in a ring around it */
  const host = el('div', 'display:none'); el('div', '.br-job__stage', '', host); /** @type {any} */ (host).cfLook = { kind: 'coffee', color: 'teal', trim: BEAN, on: {}, mood: 'cheerful', name: 'Perk', logo: null };
  const kit = await wired({ el: host, canvas: document.createElement('canvas'), phone: false, env: reflections(), breath: async () => {}, wake() {} }); kit.size(W, H); kit.tick(0.016, 0); const tools = kit.apps.map((a) => { const o = new Group(); a.thing.removeFromParent(); o.add(a.thing); const c = a.badge; c.removeFromParent(); c.visible = true; c.scale.setScalar(1.15); c.position.set(0.72, 0.62, 0.36); o.add(c); s.scene.add(o); return o; });
  const rain = paperRain(s.scene, 260, 5, { from: [0, 2.6, 0], wide: 9, power: 1.25 }); rain.fire(0);
  const top = either('top:840px', 'top:90px'); const a = new Line('To this.', either(`${top};top:820px;font-size:170px`, `${top};font-size:170px`)); const b = new Line('A brand / with a face.', top); const c = new Line('And a job.', top);
  const flash = el('div', '.abs|inset:0;background:#fff'); const go = cues([[1.0, () => perk.act('dance', 1.05)], [2.0, () => perk.act('wave', 1.0)], [3.0, () => { perk.act('dance', 9); perk.hop(1); }]]);
  return {
    at(t, dt, seen) {
      go(t); flash.style.opacity = String((1 - seg(t, 0, 0.16)) * 0.9); perk.step(dt, t, [0, 0.05]); perk.root.position.y = 0.36; stand.rotation.y = t * 0.3;
      const sk = spring(t - 0.1, 1.7, 0.5); sign.position.set(0, either(5.95, 6.35) + (1 - sk) * 5, -2.6); sign.scale.setScalar(either(1.0, 0.98)); sign.rotation.z = (1 - sk) * 0.12;
      items.forEach(([o, p, ry, k], i) => { const q = spring(t - 0.12 - i * 0.09, 2.2, 0.5); const O = /** @type {any} */ (o); O.position.set(p[0], p[1], p[2]); O.scale.setScalar(Math.max(0.001, q * /** @type {number} */ (k))); O.rotation.y = /** @type {number} */ (ry) + (1 - q) * 2 + Math.sin(t * 1.6 + i) * 0.05; });
      tools.forEach((o, i) => { const q = spring(t - 3.0 - i * 0.05, 2.2, 0.52); const n = tools.length; const f = (i / (n - 1)) * 2 - 1; const x = either([-7.3, -5.75, -4.0, 4.0, 5.75, 7.3][i], [-3.9, -3.9, -3.9, 3.9, 3.9, 3.9][i]); const y = either([4.15, 5.35, 6.0, 6.0, 5.35, 4.15][i], [3.9, 5.5, 7.1, 7.1, 5.5, 3.9][i]); o.position.set(x, y + Math.sin(t * 2 + i) * 0.1, either(-1.4, -1.2) + Math.abs(f) * 0.8); o.scale.setScalar(Math.max(0.001, q * either(0.92, 0.72))); o.rotation.y = -f * 0.4 + (1 - q) * 3; });
      rain.at(t); a.at(t, 0.02, 1.86); b.at(t, 2.0, 2.86, 0.05); c.at(t, 3.0, 3.88);
      const far = either(27, 33); const d = mix(far * 0.62, far, out(seg(t, 0, 1.0), 3)) - Math.max(0, t - 1) * 0.5; s.look(mix(2.6, either(2.35, 4.35), out(seg(t, 0, 1.0), 3)), d, { side: mix(-0.2, 0.2, both(seg(t, -0.4, 4.4))), rise: 0.09 });
      if (seen) { wipe(); show(s, 1.02); }
    },
  };
}

/* 48 to 50. Who does what. */
async function run() {
  gl.domElement.style.display = 'none'; ground(GOLD); const dark = el('div', `.abs|inset:0;background:${INK}`);
  const f = await flare(either('left:1010px;top:130px;width:900px;height:900px', 'left:100px;top:440px;width:880px;height:880px'), { cue: 'stand' });
  const a = new Line('You run|the company.', either('top:330px;left:130px;right:auto;text-align:left;font-size:190px;color:#14110c', 'top:130px;font-size:136px;color:#14110c')); const b = new Line('We’ll run|this.', either('top:330px;left:130px;right:auto;text-align:left;font-size:190px', 'top:130px;font-size:136px'));
  const go = cues([[1.05, () => { f.s.pose('thumbs'); }]]);
  return { at(t, dt, seen) { go(t); a.at(t, 0.0, 0.9, 0.06); b.at(t, 1.0, 9, 0.07); const k = out(seg(t, 0.96, 1.3), 3); dark.style.clipPath = `circle(${(k * 125).toFixed(2)}% at ${either('82% 56%', '50% 74%')})`; const u = spring(t - 0.98, 1.8, 0.6); move(f.box, { y: (1 - u) * 1000 }); f.go(dt, seen && t > 0.9); } };
}

/* 50 to 56. Somebody is under there. */
async function end() {
  ground('#0d0906'); const next = dice(5);
  const scene = new Scene(); scene.environment = reflections(); const camera = new PerspectiveCamera(20, W / H, 1, 90);
  const X = either(4.2, 1.35); const Z = 0;
  const pool = paint(512, 512, (g) => { const c = g.createRadialGradient(256, 256, 0, 256, 256, 256); c.addColorStop(0, '#fff'); c.addColorStop(0.45, 'rgba(255,255,255,.8)'); c.addColorStop(0.8, 'rgba(255,255,255,.22)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 512, 512); });
  const floor = new Mesh(new PlaneGeometry(26, 17), std('#5a3d1f', 0.6, { map: pool, transparent: true, bumpMap: grit(next, 0.4, [26, 20]), bumpScale: 0.4 })); floor.rotation.x = -Math.PI / 2; floor.position.set(X * 0.5, 0, -0.4); floor.receiveShadow = true; scene.add(floor);
  const lamp = new SpotLight('#ffe7bd', 0, 0, 0.3, 0.7, 1.1); lamp.position.set(X - 2, 13, 11); lamp.target.position.set(X, 1.4, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0005; lamp.shadow.radius = 5; const back = new DirectionalLight('#ffb347', 0); back.position.set(8, 6, -7); const sky = new HemisphereLight('#ffe9c8', '#3a2410', 0); scene.add(lamp, lamp.target, back, back.target, sky);
  const glow = el('div', `.abs|inset:0;background:radial-gradient(${either('46% 60% at 78% 54%', '70% 42% at 58% 58%')}, rgba(190,112,24,.62), rgba(90,48,10,.28) 55%, transparent 78%)`); gl.domElement.before(glow);
  const cloth = new Cloth(56, 7.7, 10); cloth.lay(4.2, 0.62); for (let i = 0; i < 130; i += 1) cloth.step(1 / 60); cloth.show();
  const sheet = new Mesh(cloth.geo, new MeshPhysicalMaterial({ color: '#e07a00', roughness: 0.42, side: DoubleSide, sheen: 0.3, sheenColor: new Color('#ffc65c'), sheenRoughness: 0.3, bumpMap: grit(next, 0.5, [40, 40]), bumpScale: 0.25, envMapIntensity: 0.9 })); sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false; const place = new Group(); place.position.set(X, 0, Z); place.add(sheet); scene.add(place);
  const f = await flare(either('left:676px;top:322px;width:668px;height:668px', 'left:-70px;top:610px;width:700px;height:700px'), { cue: 'pointR', jacket: 'cream' });
  const say = new Line(either('Yours is|under here.', 'Yours is / under here.'), either('left:110px;right:auto;text-align:left;top:120px;font-size:124px', 'top:120px'));
  const mark = `<svg viewBox="0 0 ${LOGO_W} ${LOGO_H}" height="${either(150, 170)}" style="display:block"><path d="${LOGO_PATH}" fill="${GOLD}"/></svg>`;
  const card = el('div', `.abs|${either('left:114px;top:120px', 'left:0;right:0;top:96px;display:flex;flex-direction:column;align-items:center')}`); const c1 = el('div', 'margin-bottom:34px;transform-origin:0 50%', mark, card); const c2 = el('div', `font:800 ${either(96, 104)}px/1 Poppins;letter-spacing:-.06em;white-space:nowrap`, 'Cochran Films', card); const c3 = el('div', `margin-top:26px;font:700 ${either(42, 46)}px/1.2 Inter;letter-spacing:-.02em;color:${GOLD};white-space:nowrap`, 'cochranfilms.com/branding', card);
  const black = el('div', '.abs|inset:0;background:#000'); let stir = 0;
  const go = cues([[0.0, () => { f.look(0.9, 0.1); }], [0.5, () => { stir = 1; }], [2.0, () => { stir = 1; }], [2.5, () => { f.s.pose('present'); f.look(0, 0); }], [3.5, () => { stir = 1; }], [4.0, () => { f.s.pose('wave'); f.s.poseT = 0; }], [4.75, () => { stir = 0.8; }]]);
  return {
    at(t, dt, seen) {
      go(t); const on = t < 0.06 ? 0 : 1; const off = t >= 5.5 ? 1 : 0; const L = on * (1 - off); lamp.intensity = 150 * L; back.intensity = 2.4 * L; sky.intensity = 0.7 * L; scene.environmentIntensity = 0.5 * L; glow.style.opacity = String(L); black.style.opacity = String(off ? 1 : 1 - seg(t, 0, 0.08));
      stir = Math.max(0, stir - dt * 0.9); const k = Math.sin(stir * 26) * stir; cloth.over.x = k * 0.24; cloth.over.h = 3.6 + Math.abs(k) * 0.16; cloth.move(dt);
      const d = either(24.5, 27.5) - out(seg(t, 0, 5.5), 2) * 1.4; camera.position.set(either(0, 0), either(2.7, 1.4) + d * 0.07, d); camera.lookAt(either(0, 0), either(2.35, 3.0), 0);
      say.at(t, 0.1, 2.3, 0.08); const a = spring(t - 2.5, 2.2, 0.55); move(c1, { s: a, r: (1 - a) * -40 }); [c2, c3].forEach((e, i) => { const q = out(seg(t, 2.62 + i * 0.16, 3.05 + i * 0.16)); move(e, { y: (1 - q) * 50, o: q }); });
      f.go(dt, seen); if (seen) { wipe(); show({ scene, camera }, 1); }
    },
  };
}

/** Everything in order: its name, how long it is, and how it is made. */
export const FILM = [['logo', 8, logo], ['face', 2, face], ['brand', 6, brand], ['world', 2, world], ['made', 6, made], ['dress', 2, dress], ['cast', 2, cast], ['job', 8, job], ['crew', 6, crew], ['from', 2, from], ['to', 4, to], ['run', 2, run], ['end', 6, end]];
export const EXTRA = `.cx-cue{position:absolute}.cue__canvas{position:absolute;inset:0;width:100%;height:100%}
.note{position:absolute;padding:28px 34px 30px;border-radius:30px;background:#fffaf0;color:${INK};transform-origin:50% 100%;box-shadow:0 34px 70px -20px rgba(0,0,0,.7)}.note b{display:block;margin-bottom:8px;color:#7d6c50;font:700 28px/1.2 Inter;letter-spacing:-.01em}.note p{font:700 42px/1.18 Inter;letter-spacing:-.03em}.note p.m{font-size:50px;white-space:nowrap}.note p.n{font:800 ${either(74, 64)}px/1 Poppins;letter-spacing:-.055em}.note u{display:inline-block;margin-top:18px;padding:9px 20px 10px;border-radius:30px;background:#d8f0dd;color:#14613a;font:700 27px/1.2 Inter;text-decoration:none}.note u.wait{background:#ffe6ae;color:#6b4500}
.tag{position:absolute;color:#fff;font:700 ${either(36, 40)}px/1.2 Inter;letter-spacing:-.02em}`;
