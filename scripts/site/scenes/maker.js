/**
 * Play with one: a sample character on a little stage. The form beside it says what they are made of, what color, what they
 * have on, what they are like and what they are called, and here they are, with the visitor's own logo on if they added one.
 * The three pictures under it (a website, an email, a film) are taken of whoever is standing here, so they always match.
 */
import { CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, InstancedMesh, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { COLORS, KINDS, Pal } from './cast.js';
import { FONT, paint, type } from './kit.js';
import { clamp, dice } from './mark.js';

const FOV = 19;
const PODIUM = 0.62;

export default async function maker({ el, canvas, phone, env, wake, breath }) {
  const next = dice(11);
  const form = el.querySelector('[data-try]');
  const box = el.querySelector('.ch-try__stage');
  const pick = (name) => form.elements[name].value;
  const scene = new Scene();
  scene.environment = env; scene.environmentIntensity = 0.62;
  const camera = new PerspectiveCamera(FOV, 1, 1, 60);
  await type();

  const pal = new Pal(next, phone);
  const stand = new Group(); stand.position.y = PODIUM; stand.add(pal.root); scene.add(stand);
  for (const k of KINDS) { await breath(); pal.make(k); }

  /* The little stage, with the name across the front */
  const R = 2.35;
  const podium = new Group();
  const dyed = new MeshPhysicalMaterial({ color: '#fff', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const top = new Mesh(new CylinderGeometry(R - 0.06, R, 0.12, 72), new MeshStandardMaterial({ color: '#fffaf0', roughness: 0.7 })); top.position.y = PODIUM - 0.06; top.receiveShadow = true;
  const drum = new Mesh(new CylinderGeometry(R, R, PODIUM - 0.12, 96), dyed); drum.position.y = (PODIUM - 0.12) / 2; drum.castShadow = true;
  const sign = paint(1024, 176, () => {});
  const arc = 1.34;
  const words = new Mesh(new CylinderGeometry(R + 0.006, R + 0.006, PODIUM - 0.14, 48, 1, true, -arc / 2, arc), new MeshStandardMaterial({ map: sign, transparent: true, roughness: 0.5 })); words.position.y = (PODIUM - 0.12) / 2;
  podium.add(top, drum, words); scene.add(podium);
  const ground = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.2 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  /* The sign they hold up says their name until there is a logo for it */
  const board = paint(512, 320, () => {});
  let name = '';
  const letter = (text) => {
    if (text === name) return; name = text;
    const c = /** @type {HTMLCanvasElement} */ (sign.image); const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 176);
    let size = 138; g.font = `800 ${size}px ${FONT}`; const w = g.measureText(text).width; if (w > 960) size *= 960 / w;
    g.font = `800 ${size}px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('letterSpacing' in g) g.letterSpacing = '-4px'; g.fillText(text, 512, 94);
    sign.needsUpdate = true;
    const b = /** @type {HTMLCanvasElement} */ (board.image).getContext('2d'); b.clearRect(0, 0, 512, 320); size = 190; b.font = `800 ${size}px ${FONT}`; const wide = b.measureText(text).width; if (wide > 470) size *= 470 / wide;
    b.font = `800 ${size}px ${FONT}`; b.fillStyle = '#1b1815'; b.textAlign = 'center'; b.textBaseline = 'middle'; if ('letterSpacing' in b) b.letterSpacing = '-5px'; b.fillText(text, 253, 172); board.needsUpdate = true;
  };
  sign.colorSpace = SRGBColorSpace;

  const key = new DirectionalLight('#fff4e2', 3.0); key.position.set(-6, 11, 10); key.castShadow = true;
  key.shadow.mapSize.set(phone ? 896 : 1536, phone ? 896 : 1536); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.022; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -4.4, right: 4.4, top: 5.6, bottom: -3, near: 4, far: 28 });
  const rim = new DirectionalLight('#ffe0b0', 1.5); rim.position.set(7, 5, -6);
  const cool = new DirectionalLight('#eaf0ff', 1.1); cool.position.set(-8, 5, -4);
  scene.add(key, rim, cool, new HemisphereLight('#ffffff', '#d8c7a5', 0.95));

  /* A puff of paper when they change */
  const N = phone ? 24 : 44;
  const bits = new InstancedMesh(new RoundedBoxGeometry(0.24, 0.24, 0.05, 1, 0.02), new MeshStandardMaterial({ color: '#fff', roughness: 0.6 }), N);
  bits.frustumCulled = false; bits.visible = false; bits.castShadow = false; scene.add(bits);
  const fly = Array.from({ length: N }, () => ({ p: [0, 0, 0], v: [0, 0, 0], r: next() * 6, w: 4 + next() * 9, s: 0.5 + next() * 0.8 }));
  const o = new Object3D();
  let burst = 9;
  const goal = dyed.color.clone();
  const white = new Color('#fffaf0'); const gold = new Color('#ffb200');
  const puff = () => { burst = 0; bits.visible = true; for (let i = 0; i < N; i += 1) bits.setColorAt(i, i % 3 === 0 ? goal : i % 3 === 1 ? white : gold); bits.instanceColor.needsUpdate = true; fly.forEach((b) => { const a = next() * 6.283; const u = 2 + next() * 3.4; b.p = [Math.cos(a) * 0.7, PODIUM + 0.6 + next() * 1.8, Math.sin(a) * 0.7]; b.v = [Math.cos(a) * u, 3 + next() * 4.6, Math.sin(a) * u * 0.7]; }); };

  const tint = (now) => { const hex = COLORS[pick('color')]; pal.tint(hex, now); goal.set(hex); if (now) dyed.color.copy(goal); };
  /** What they have on, and the color of it */
  const SLOTS = ['hat', 'eyes', 'outfit', 'hand'];
  const outfit = () => { pal.wash(pick('trim')); pal.dress(Object.fromEntries(SLOTS.map((k) => [k, pick(k)]))); };
  let own = null;
  const stick = () => { const kept = /** @type {any} */ (form).cfLogo; own?.dispose(); own = null; if (kept) { own = new CanvasTexture(kept.canvas); own.colorSpace = SRGBColorSpace; own.anisotropy = 8; } pal.logo(own, kept ? kept.aspect : 1); };
  pal.wear(pick('kind')); pal.feel(pick('mood')); tint(true); letter(form.elements.name.value.trim() || 'Your name'); pal.named(board, 1.6); outfit(); stick();
  await breath();

  box.prepend(canvas);
  let poof = 9; // time since the last change of kind
  let want = pal.kind;
  /* The three pictures */
  const shots = [...el.querySelectorAll('.ch-shot')].map((at, i) => { const c = document.createElement('canvas'); c.width = 480; c.height = 570; c.setAttribute('aria-hidden', 'true'); at.prepend(c); return { at, g: c.getContext('2d'), move: ['present', 'shy', 'cheer'][i], turn: [-0.3, 0.1, 0][i] }; });
  let todo = [];
  let rest = 0.1; // how long since the last change, before the pictures are taken again
  const lens = new PerspectiveCamera(FOV, 480 / 570, 1, 60); lens.position.set(0, 3.2, 18.6); lens.lookAt(0, 2.32, 0); lens.updateMatrixWorld();
  const changed = (e) => {
    const n = e && e.target ? e.target.name : '';
    if (n === 'kind' && pick('kind') !== want) { want = pick('kind'); poof = 0; }
    if (n === 'color') { tint(); pal.hop(0.7); }
    if (SLOTS.includes(n)) { outfit(); pal.hop(0.6); pal.act({ hat: 'present', eyes: 'hips', outfit: 'present', hand: 'cheer' }[n], 1.4); }
    if (n === 'trim') { outfit(); pal.act('present', 1.2); }
    if (n === 'mood') { pal.feel(pick('mood')); pal.act({ cheerful: 'cheer', bold: 'hips', chill: 'chill' }[pick('mood')], 1.8); }
    if (n === 'name' && n) pal.act('wave', 1.4); else rest = 0.75;
    letter(form.elements.name.value.trim() || 'Your name');
    wake();
  };
  form.addEventListener('input', changed);
  /** They put a logo on, or took it off */
  const marked = () => { stick(); if (own) { pal.hop(0.9); pal.act('cheer', 1.7); burst = 9; puff(); } rest = 0.75; wake(); };
  form.addEventListener('maker:logo', marked);

  /* Drag to spin, tap to say hi */
  let down = null; let last = 0; let swipe = 0;
  const eye = [0, 0, 0];
  const start = (e) => { down = [e.clientX, e.clientY]; last = e.clientX; swipe = 0; pal.held = true; pal.turnV = 0; try { canvas.setPointerCapture(e.pointerId); } catch { /* let go already */ } };
  const drag = (e) => {
    const r = canvas.getBoundingClientRect(); eye[0] = clamp((e.clientX - r.left - r.width / 2) / 380, -1, 1); eye[1] = clamp(-(e.clientY - r.top - r.height * 0.42) / 380, -1, 1); eye[2] = performance.now();
    if (!down) return; const d = e.clientX - last; last = e.clientX; pal.turn += d * 0.011; swipe = swipe * 0.6 + d * 0.4;
  };
  const drop = (e) => { if (!down) return; const still = Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7; down = null; pal.held = false; pal.turnV = still ? 0 : clamp(swipe * 0.5, -14, 14); if (still && e.type === 'pointerup') { pal.hop(1); pal.act(['wave', 'cheer', 'dance'][Math.floor(next() * 3)], 1.8); } };
  canvas.addEventListener('pointerdown', start); el.addEventListener('pointermove', drag, { passive: true });
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

  /* Down at the three pictures nobody can see the stage, so it only runs there while the pictures are being taken */
  let here = true; const eyes = new IntersectionObserver((rows) => { here = rows[rows.length - 1].isIntersecting; }); eyes.observe(box);

  return {
    scene, camera, cap: phone ? 1.75 : 1.7, exposure: 1.0, watch: el, textures: [sign, board],
    size(w, h) {
      const t = Math.tan((FOV * Math.PI) / 360); const d = Math.max(((phone ? 6.95 : 6.5) / 2 / t) * (h / box.clientHeight), (5.6 / 2 / t / (w / h)) * (w / box.clientWidth));
      camera.aspect = w / h; camera.position.set(0, 3.1 + d * 0.07, d); camera.lookAt(0, 2.72, 0); camera.updateProjectionMatrix();
    },
    /** One of the three pictures, drawn on the same canvas just before the real thing is drawn over it. */
    before(renderer) {
      if (!todo.length || burst < 0.5 || poof < 0.6) return;
      const s = todo.shift(); const c = renderer.domElement; const w = Math.min(480, c.width); const h = Math.min(570, c.height); if (w < 200) return;
      const keep = { now: { ...pal.now }, vel: { ...pal.vel }, move: pal.move, t: pal.t, hold: pal.hold, wait: pal.wait, hopT: pal.hopT, turn: pal.turn, turnV: pal.turnV, blink: pal.blink, nextBlink: pal.nextBlink, gaze: pal.gaze.slice() };
      Object.assign(pal, { hopT: 9, turn: 0, turnV: 0, blink: 0, nextBlink: 9 }); pal.act(s.move, 99);
      for (let i = 0; i < 30; i += 1) pal.step(1 / 30, i / 30, [0, 0]);
      pal.root.rotation.y = s.turn; pal.root.scale.setScalar(1); podium.visible = false; bits.visible = false; stand.position.y = 0;
      lens.aspect = w / h; lens.updateProjectionMatrix();
      renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); renderer.toneMappingExposure = 1; renderer.shadowMap.autoUpdate = true;
      renderer.render(scene, lens);
      s.g.clearRect(0, 0, 480, 570); s.g.drawImage(c, 0, c.height - h, w, h, 0, 0, 480, 570); s.at.classList.add('is-on');
      Object.assign(pal, { move: keep.move, t: keep.t, hold: keep.hold, wait: keep.wait, hopT: keep.hopT, turn: keep.turn, turnV: keep.turnV, blink: keep.blink, nextBlink: keep.nextBlink, gaze: keep.gaze }); Object.assign(pal.now, keep.now); Object.assign(pal.vel, keep.vel);
      podium.visible = true; stand.position.y = PODIUM; bits.visible = burst < 2.2; pal.step(0, 0, eye);
    },
    tick(dt, now) {
      if (!here && rest <= 0 && !todo.length) return false;
      if (rest > 0) { rest -= dt; if (rest <= 0) todo = shots.slice(); }
      poof += dt;
      if (poof < 0.13) pal.root.scale.set(1 + poof * 2, 1 - poof * 6.4, 1 + poof * 2);
      else { if (pal.kind !== want) { pal.wear(want); puff(); pal.act('cheer', 1.6); pal.hop(0.8); } const t = poof - 0.13; const k = t > 1.2 ? 1 : 1 - Math.exp(-t * 7) * Math.cos(t * 17); pal.root.scale.set(2 - Math.max(0.6, k), k, 2 - Math.max(0.6, k)); }
      dyed.color.lerp(goal, 1 - Math.exp(-dt * 9));
      pal.step(dt, now, performance.now() - eye[2] < 3500 ? eye : [Math.sin(now * 0.4) * 0.3, 0.05]);
      if (burst < 2.2) {
        burst += dt; if (burst >= 2.2) bits.visible = false;
        fly.forEach((b, i) => { b.v[1] -= 13 * dt; for (let a = 0; a < 3; a += 1) { b.v[a] *= 1 - dt * 1.4; b.p[a] += b.v[a] * dt; } o.position.set(b.p[0], b.p[1], b.p[2]); o.rotation.set(b.r + burst * b.w, b.r * 2 + burst * b.w * 0.7, 0); o.scale.setScalar(b.s * clamp(1.5 - Math.max(0, burst - 1.2) * 1.6, 0, 1)); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }); bits.instanceMatrix.needsUpdate = true;
      }
      return true;
    },
    off() { eyes.disconnect(); form.removeEventListener('input', changed); form.removeEventListener('maker:logo', marked); own?.dispose(); el.removeEventListener('pointermove', drag); shots.forEach(({ at, g }) => { at.classList.remove('is-on'); g.canvas.remove(); }); },
    pal, dye: () => { burst = 9; bits.visible = false; },
  };
}
