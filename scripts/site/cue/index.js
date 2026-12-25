/**
 * Cue, the Cochran Films camera. Any element with data-cue becomes a stage:
 *
 *   <div class="cue" data-cue="wave" data-cue-frame="full" data-cue-slate="Lights.|Camera.|1|1">
 *     <img class="cue__still" src="/assets/cue/wave.webp" alt="...">
 *   </div>
 *
 * The still shows first and stays if 3D can't run or motion is turned off. One WebGL renderer draws every stage and
 * copies the picture into a plain canvas inside each one, so nothing slides out of place while the page scrolls.
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, WebGLRenderer } from 'three';
import { Rig } from './rig.js';
import { FAST, KEYS, POSES, flat, pose, unflat } from './poses.js';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const FRAMES = {
  full: { y: 2.54, d: 18.7, x: 0.12 },
  roomy: { y: 2.7, d: 21.3, x: 0.1 },
  guide: { y: 2.86, d: 15.6, x: 0.24 },
  bust: { y: 3.16, d: 13.4, x: 0.3 },
  face: { y: 2.88, d: 8.6, x: 0.1 },
};

let world = null;
const stages = new Set();
const pointer = { x: innerWidth / 2, y: innerHeight * 0.4, at: 0 };
let scrollV = 0;
let lastY = scrollY;

function studio(renderer) {
  // Softboxes, only ever seen as reflections
  const s = new Scene();
  s.background = new Color('#17161a');
  const panel = (w, h, x, y, z, color, k) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: 2 }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(7, 5, -5, 6, 6, '#fff6e8', 7);
  panel(3, 8, 8, 2, 2, '#ffffff', 5);
  panel(3, 8, -9, 1, -1, '#dfe6ff', 4);
  panel(10, 3, 0, 8, -5, '#ffd98a', 5);
  panel(14, 14, 0, -7, 0, '#3a3024', 1);
  const g = new PMREMGenerator(renderer);
  const env = g.fromScene(s, 0.035).texture;
  g.dispose();
  return env;
}

function makeWorld() {
  if (world) return world;
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping || ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.78;
  const key = new DirectionalLight('#fff4e2', 2.7);
  key.position.set(-4, 8.5, 8);
  key.target.position.set(0, 2.2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.8, bottom: -3.4, near: 2, far: 22 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  const rimGold = new DirectionalLight('#ffbf3d', 3.4);
  rimGold.position.set(7, 5, -6);
  const rimCool = new DirectionalLight('#e8edff', 2.6);
  rimCool.position.set(-8, 5, -4);
  scene.add(key, key.target, rimGold, rimCool, new HemisphereLight('#ffffff', '#4a4038', 0.8));
  const camera = new PerspectiveCamera(19, 1, 1, 60);
  const rig = new Rig();
  scene.add(rig.scene);
  world = { canvas, renderer, scene, camera, rig, w: 0, h: 0, dpr: Math.min(devicePixelRatio || 1, 2), slow: 0 };
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stages.forEach((s) => s.el.classList.remove('is-live')); running = false; });
  return world;
}

export class Stage {
  constructor(el) {
    this.el = el;
    this.name = el.dataset.cue || 'thumbs';
    this.home = this.name;
    this.frame = FRAMES[el.dataset.cueFrame] || FRAMES.full;
    this.turn = Number(el.dataset.cueTurn || 0);
    this.shadow = Number(el.dataset.cueShadow || 1);
    this.look = el.dataset.cueLook !== 'off';
    this.setSlate(el.dataset.cueSlate);
    this.target = pose(this.name);
    this.goal = flat(this.target, new Float32Array(KEYS.length));
    this.now = this.goal.slice();
    this.vel = new Float32Array(KEYS.length);
    this.state = pose(this.name);
    this.t = Math.random() * 10;
    this.reel = 0;
    this.spin = 0;
    this.spinV = 0;
    this.nextBlink = 1.4 + Math.random() * 2;
    this.blink = 0;
    this.visible = false;
    this.entered = !el.dataset.cueEnter;
    this.enterT = 0;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'cue__canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    el.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.measure();
    if (el.dataset.cueTouch !== 'off') this.touch();
  }

  setSlate(v) {
    const [title, scene, take] = String(v || 'Cochran\\nFilms|1|1').split('|');
    this.slate = { title: title.replace(/\\n/g, '\n'), scene: scene || '1', take: take || '1' };
  }

  measure() {
    const r = this.el.getBoundingClientRect();
    this.w = Math.max(1, Math.round(this.el.clientWidth));
    this.h = Math.max(1, Math.round(this.el.clientHeight));
    this.cx = r.left + r.width / 2;
    this.cy = r.top + r.height * 0.42;
  }

  pose(name, hold) {
    if (!POSES[name] || (name === this.name && !hold)) return;
    this.name = name;
    this.target = pose(name);
    flat(this.target, this.goal);
    this.poseT = 0;
    clearTimeout(this.back);
    if (hold) this.back = setTimeout(() => this.pose(this.home), hold);
    else this.home = name;
    kick();
  }

  clap() {
    if (this.name !== 'slate') this.pose('slate', 2600);
    this.clapT = 0.55;
    kick();
  }

  hop(power = 1) { this.vel[KEYS.findIndex((k) => k[0] === 'y')] += 5.6 * power; this.squash = 0.2; kick(); }

  touch() {
    const { el } = this;
    let down = null;
    const tricks = ['cheer', 'wave', 'thumbs', 'spin', 'clap'];
    let n = 0;
    el.addEventListener('pointerdown', (e) => { if (e.button) return; down = { x: e.clientX, y: e.clientY, s: this.spin, moved: false }; });
    addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!down.moved && Math.abs(dx) < 8) return;
      down.moved = true;
      this.spin = down.s + dx * 0.012;
      this.spinV = 0;
      this.held = true;
      kick();
    }, { passive: true });
    const up = (e) => {
      if (!down) return;
      const was = down;
      down = null;
      this.held = false;
      if (was.moved || e.type === 'pointercancel') { this.spin = ((this.spin + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; kick(); return; }
      if (!el.contains(e.target)) return;
      const trick = tricks[n % tricks.length];
      n += 1;
      if (this.home === 'slate' && trick !== 'spin' && trick !== 'cheer') this.clap();
      else if (trick === 'spin') { this.spin -= Math.PI * 2; this.hop(1); }
      else if (trick === 'clap') this.clap();
      else { this.pose(trick, 2200); this.hop(0.8); }
      el.dispatchEvent(new CustomEvent('cue:tap', { bubbles: true, detail: { trick } }));
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  step(dt) {
    this.t += dt;
    this.poseT = (this.poseT || 0) + dt;
    // Springs
    const { goal, now, vel } = this;
    const sub = dt > 0.02 ? 2 : 1;
    const h = dt / sub;
    for (let n = 0; n < sub; n += 1) {
      for (let i = 0; i < now.length; i += 1) {
        const fast = FAST.has(i);
        const k = fast ? 190 : 92;
        const d = fast ? 24 : 12.2;
        vel[i] += ((goal[i] - now[i]) * k - vel[i] * d) * h;
        now[i] += vel[i] * h;
      }
    }
    const s = unflat(now, this.state);
    const { t } = this;
    // Breathing
    const br = Math.sin(t * 1.9);
    s.sq += br * 0.011;
    s.lz += Math.sin(t * 0.83) * 0.012;
    s.L.p[1] += br * 0.02;
    s.R.p[1] += Math.sin(t * 1.9 + 0.7) * 0.02;
    const { anim } = POSES[this.name];
    if (anim) {
      const mix = Math.min(1, this.poseT * 2.4);
      const before = flat(s, new Float32Array(KEYS.length));
      anim(s, t);
      if (mix < 1) { const after = flat(s, new Float32Array(KEYS.length)); for (let i = 0; i < after.length; i += 1) after[i] = before[i] + (after[i] - before[i]) * mix; unflat(after, s); }
    }
    // Looks at you
    if (this.look) {
      const idle = performance.now() - pointer.at > 3200;
      const gx = idle ? Math.sin(t * 0.7) * 0.55 : Math.max(-1, Math.min(1, (pointer.x - this.cx) / (innerWidth * 0.42)));
      const gy = idle ? Math.sin(t * 0.43 + 1) * 0.35 : Math.max(-1, Math.min(1, (this.cy - pointer.y) / (innerHeight * 0.5)));
      this.ex = (this.ex || 0) + (gx - (this.ex || 0)) * Math.min(1, dt * 7);
      this.ey = (this.ey || 0) + (gy - (this.ey || 0)) * Math.min(1, dt * 7);
      const own = 1 - Math.min(1, Math.abs(this.target.gx) + Math.abs(this.target.gy)) * 0.75;
      s.gx = Math.max(-1, Math.min(1, s.gx + this.ex * own));
      s.gy = Math.max(-1, Math.min(1, s.gy + this.ey * own));
      s.by += this.ex * 0.16 * own;
      s.lx -= this.ey * 0.05 * own;
    }
    // Blinks
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.blink = 0.17; this.nextBlink = Math.random() < 0.18 ? 0.26 : 2 + Math.random() * 3.4; }
    if (this.blink > 0) {
      this.blink -= dt;
      const k = Math.sin(Math.max(0, Math.min(1, 1 - this.blink / 0.17)) * Math.PI);
      s.lid = Math.max(s.lid, s.lid + (1 - s.lid) * k);
      s.pupil *= 1 - k * 0.4;
    }
    // The board claps
    if (this.clapT > 0) {
      this.clapT -= dt;
      const k = this.clapT;
      s.so = k > 0.36 ? 1 : k > 0.3 ? (k - 0.3) / 0.06 : 0;
      if (k <= 0.3 && !this.clapped) { this.clapped = true; this.squash = 0.1; this.blink = 0.15; this.el.dispatchEvent(new CustomEvent('cue:clap', { bubbles: true })); }
    } else this.clapped = false;
    if (this.squash > 0) { this.squash -= dt; s.sq -= Math.max(0, this.squash) * 0.5; }
    // Way in
    if (!this.entered && this.visible) {
      // Real seconds, not drawn ones, so a slow phone lands on time instead of leaving an empty stage.
      this.enterT += this.wall || dt;
      const how = this.el.dataset.cueEnter;
      const f = Math.min(1, this.enterT / 0.95);
      const wait = Number(this.el.dataset.cueDelay || 0);
      const g = Math.max(0, Math.min(1, (this.enterT - wait) / 0.8));
      if (how === 'drop') { this.air = (1 - g * g) * 7; if (g >= 1) { this.squash = 0.34; this.entered = true; } }
      else if (how === 'rise') { const o = 1 - Math.pow(1 - g, 3); this.air = (o - 1) * 5.2; if (g >= 1) { this.entered = true; } }
      else if (how === 'pop') { const o = 1 - Math.pow(1 - g, 3); this.grow = 0.2 + 0.8 * o; this.air = Math.sin(g * Math.PI) * 0.9; this.spinIn = (1 - o) * -2.6; if (g >= 1) { this.entered = true; this.squash = 0.26; this.grow = 1; this.spinIn = 0; } }
      else if (f >= 1) this.entered = true;
    }
    // Turned by hand, then settles back
    if (!this.held) {
      this.spinV += (-this.spin * 26 - this.spinV * 7.4) * dt;
      this.spin += this.spinV * dt;
    }
    s.ry += this.spin + this.turn + (this.spinIn || 0);
    this.reel += dt * 0.5 + Math.max(-0.5, Math.min(0.5, scrollV * 0.0045)) + Math.abs(this.spinV) * dt * 0.6;
    return s;
  }

  draw(s) {
    const { renderer, scene, camera, rig, canvas } = world;
    const dpr = Math.min(world.dpr, this.w > 620 ? 1.6 : 2);
    const W = Math.round(this.w * dpr);
    const H = Math.round(this.h * dpr);
    if (world.w < W || world.h < H) { world.w = Math.max(world.w, W); world.h = Math.max(world.h, H); renderer.setSize(world.w, world.h, false); }
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    rig.apply(s, { reel: this.reel, slate: this.slate, shadow: this.shadow, air: this.entered ? 0 : this.air });
    rig.scene.scale.setScalar(this.grow || 1);
    const f = this.frame;
    const aspect = W / H;
    const need = 0.9;
    const near = f.d < 16;
    const d = f.d * Math.max(1, need / aspect) * (near ? 1 : s.z);
    const x = f.x + (near ? 0 : s.cx);
    camera.aspect = aspect;
    camera.position.set(x, f.y + d * 0.055, d);
    camera.lookAt(x, f.y, 0);
    camera.updateProjectionMatrix();
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.clear();
    renderer.render(scene, camera);
    this.ctx.clearRect(0, 0, W, H);
    this.ctx.drawImage(canvas, 0, world.h - H, W, H, 0, 0, W, H);
    if (!this.live) { this.live = true; this.el.classList.add('is-live'); this.el.dispatchEvent(new CustomEvent('cue:live', { bubbles: true })); }
  }
}

let running = false;
let last = 0;
function kick() { if (!running && world && !calm.matches) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  const raw = now - last;
  last = now;
  scrollV = scrollV * 0.82 + (scrollY - lastY) * 0.18;
  lastY = scrollY;
  let any = false;
  if (!document.hidden) {
    for (const s of stages) if (s.visible && s.w > 1) { any = true;
      // A tiny Cue looks the same at half the frames, and a phone stays cool.
      s.owed = (s.owed || 0) + dt;
      s.wall = s.seenAt && !s.entered ? (now - s.seenAt) / 1000 : 0;
      if (!(s.w <= 190 && s.owed < 0.03)) s.seenAt = now;
      if (s.w <= 190 && s.owed < 0.03) continue;
      s.measure(); s.draw(s.step(Math.min(0.05, s.owed))); s.owed = 0;
    }
    // A phone that can't keep up gets fewer pixels, not fewer frames.
    if (any && raw < 200) {
      world.slow = raw > 27 ? world.slow + 1 : Math.max(0, world.slow - 0.5);
      if (world.slow > 40 && world.dpr > 1) { world.dpr = Math.max(1, world.dpr - 0.35); world.slow = 0; }
    }
  }
  if (any) requestAnimationFrame(loop); else running = false;
}

const seen = new IntersectionObserver((rows) => {
  for (const row of rows) { const s = row.target.cueStage; if (s) s.visible = row.isIntersecting; }
  kick();
}, { rootMargin: '80px' });

export function mount(el) {
  if (el.cueStage) return el.cueStage;
  try { makeWorld(); } catch (e) { return null; }
  const s = new Stage(el);
  el.cueStage = s;
  stages.add(s);
  seen.observe(el);
  if (calm.matches) { s.look = false; s.entered = true; s.nextBlink = 99; s.draw(s.step(0)); }
  return s;
}
export function unmount(el) { const s = el.cueStage; if (!s) return; seen.unobserve(el); stages.delete(s); s.canvas.remove(); delete el.cueStage; }

addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); }, { passive: true });
addEventListener('pointerdown', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

window.CFCue = { mount, unmount, stages, poses: Object.keys(POSES) };
window.dispatchEvent(new Event('cfcue'));
