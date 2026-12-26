/**
 * Flare, the Cochran Films character. Any element with data-cue becomes a stage, and the value is the cue Flare gets:
 *
 *   <div class="cx-cue" data-cue="wave" data-cue-frame="full" data-cue-slate="Lights.|1|1">
 *     <img src="/assets/flare/wave.webp" alt="...">
 *   </div>
 *
 * The still shows first and stays if 3D can't run or motion is turned off. One WebGL renderer draws every stage and
 * copies the picture into a plain canvas inside each one, so nothing slides out of place while the page scrolls.
 */
import { ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { Rig } from './rig.js';
import { eyeRoom, shared, studio as realStudio, tiles } from './real.js';
import { FEEL, HOP, KEYS, POSES, SNAP, finger, flat, hop, pose, snap, steer, unflat } from './poses.js';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const FRAMES = {
  full: { y: 2.5, d: 19.2, x: -0.04 },
  roomy: { y: 2.5, d: 21.3, x: 0 },
  guide: { y: 2.62, d: 18.9, x: 0.02 },
  bust: { y: 3.02, d: 13.2, x: 0.1 },
  face: { y: 3.05, d: 11.4, x: 0 },
};

/** What this visitor dressed Flare in. Set by cf.js from what they picked last time. */
const look = { jacket: 'cream', shades: false };
const lagRest = () => ({ mane: 0, maneV: 0, flare: 0, flareV: 0, tail: [0, 0, 0], tailV: [0, 0, 0], hang: [0, 0], hangV: [0, 0] });

/**
 * How much picture this device can draw without dropping frames. Everyone starts sharp; anything that falls behind steps
 * down until it is smooth, and the next page starts where this one ended. The last step is the still pictures: a crisp
 * still beats a slow puppet.
 */
const STEPS = [{ dpr: 2, shadow: 1 }, { dpr: 1.5, shadow: 1 }, { dpr: 1.15, shadow: 2 }, { dpr: 0.85, shadow: 3 }];
const LEVEL = 'cf-flare-level';
const level = {
  n: 0,
  read() { try { this.n = Math.min(STEPS.length, Number(sessionStorage.getItem(LEVEL)) || 0); } catch { /* private window */ } },
  due: 22,
  was: 0,
  save() { try { sessionStorage.setItem(LEVEL, String(this.n)); } catch { /* private window */ } },
  /** ms: how long frames have been taking. A phone saving its battery runs at a steady 30 a second however little it is
      asked to draw, so when a smaller picture changes nothing, that is its normal pace and it gets the good one back. */
  down(ms) {
    const held = (t) => t > 30 && t < 37;
    if (held(ms) && held(this.was)) { this.n = 0; this.due = 42; } else this.n += 1;
    this.was = ms;
    this.save();
  },
};
level.read();

/**
 * The realistic look, waiting for a yes. Off for everyone. ?flare=real shows it for the rest of a visit and ?flare=now
 * goes back, so the two can be compared on any page and any phone.
 */
const REAL = (() => {
  const asked = /[?&]flare=(real|now)\b/.exec(location.search);
  try { if (asked) sessionStorage.setItem('cf-flare-look', asked[1]); return (asked ? asked[1] : sessionStorage.getItem('cf-flare-look')) === 'real'; } catch { return !!asked && asked[1] === 'real'; }
})();

/** How long a blink takes, in seconds. */
const BLINK = REAL ? 0.21 : 0.17;

const V = new Vector3();
let world = null;
/** While the opening plays, only its own stage is drawn. */
let solo = null;
const stages = new Set();
const pointer = { x: innerWidth / 2, y: innerHeight * 0.4, at: 0 };
let scrollV = 0;
let lastY = scrollY;

/** The color he is standing on. It is what a real floor would throw back up at him: cream on a cream page, little on a black one. */
function ground(el) {
  const c = new Color('#8a8074');
  for (let p = el; p; p = p.parentElement) {
    const n = (getComputedStyle(p).backgroundColor.match(/[\d.]+/g) || []).map(Number);
    if (n.length === 3 || n[3] > 0.5) return c.lerp(new Color().setRGB(n[0] / 255, n[1] / 255, n[2] / 255, SRGBColorSpace).multiplyScalar(0.62), 0.7);
  }
  return c;
}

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
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: REAL, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !window.cxSoft });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = NeutralToneMapping || ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.environment = REAL ? realStudio(renderer) : studio(renderer);
  scene.environmentIntensity = 0.78;
  const key = new DirectionalLight('#fff4e2', 2.7);
  key.position.set(-4, 8.5, 8);
  key.target.position.set(0, 2.2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(768, 768);
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.8, bottom: -3.4, near: 2, far: 22 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 3;
  const rimGold = new DirectionalLight('#ffbf3d', 3.4);
  rimGold.position.set(7, 5, -6);
  const rimCool = new DirectionalLight('#e8edff', 2.6);
  rimCool.position.set(-8, 5, -4);
  const room = new HemisphereLight('#ffffff', '#4a4038', 0.8);
  scene.add(key, key.target, rimGold, rimCool, room);
  const camera = new PerspectiveCamera(19, 1, 1, 60);
  let made = null;
  if (REAL) {
    const skin = tiles();
    shared.uTiles.value = skin.texture;
    made = skin.made;
    renderer.toneMappingExposure = 1;
    key.intensity = 2.35;
    key.shadow.radius = 5;
    key.shadow.mapSize.set(1024, 1024);
    rimGold.intensity = 2.6;
    rimCool.intensity = 2.2;
    room.intensity = 0.5;
    room.groundColor.set('#8a8074');
    scene.environmentIntensity = 0.9;
  }
  const rig = new Rig(REAL);
  if (REAL) { const seen = eyeRoom(renderer); rig.face.eyes.forEach((e) => { e.ball.material.envMap = seen; }); rig.mats.lens.envMap = seen; rig.mats.lens.envMapIntensity = 1.6; }
  scene.add(rig.scene);
  world = { canvas, renderer, scene, camera, rig, room, w: 0, h: 0, slow: 0, frames: 0, ready: Promise.resolve(), go: false };
  // Built away from the page's own work where the browser can, so nothing freezes while the surfaces are made ready.
  world.ready = renderer.compileAsync ? Promise.race([renderer.compileAsync(scene, camera), new Promise((go) => setTimeout(go, 2500))]).catch(() => {}) : Promise.resolve();
  if (made) world.ready = Promise.all([world.ready, made]).then(() => {});
  world.ready.then(() => { world.go = true; kick(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); world.lost = true; rest(); });
  canvas.addEventListener('webglcontextrestored', () => { world.lost = false; kick(); });
  return world;
}

/** Whether this device draws Flare live, or gets the still pictures. */
const able = () => level.n < STEPS.length && !!world && !world.lost;

/** Hands every stage back to its still picture. */
function rest() { stages.forEach((s) => { s.live = false; s.el.classList.remove('is-live'); s.still(); }); }

/** The still that stands in for each pose. */
const STILL = { pointL: 'point-left', pointR: 'point-right', pointD: 'point-down', pointU: 'point-up', stroll: 'walk', aim: 'point-left' };

export class Stage {
  constructor(el) {
    this.el = el;
    this.nx = 0;
    this.wall = 0;
    this.name = POSES[el.dataset.cue] ? el.dataset.cue : 'stand';
    this.home = this.name;
    this.frame = FRAMES[el.dataset.cueFrame] || FRAMES.full;
    this.turn = Number(el.dataset.cueTurn || 0);
    this.shadow = Number(el.dataset.cueShadow || 1);
    this.look = el.dataset.cueLook !== 'off';
    this.setSlate(el.dataset.cueSlate);
    if (this.name.startsWith('point') && this.spots().length) this.aim(this.spots());
    this.target = pose(this.name);
    if (this.name === 'aim') this.point();
    this.goal = flat(this.target, new Float32Array(KEYS.length));
    this.now = this.goal.slice();
    this.vel = new Float32Array(KEYS.length);
    this.state = pose(this.name);
    this.t = Math.random() * 10;
    this.lag = lagRest();
    this.was = null;
    this.ripple = (i) => Math.sin(this.t * 1.25 + i * 0.7) * 0.035 + this.lag.maneV * 0.012 * Math.sin(i * 2.1);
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
    this.size();
    this.measure();
    if (el.dataset.cueTouch !== 'off') this.touch();
  }

  setSlate(v) {
    const [title, scene, take] = String(v || 'Cochran\\nFilms|1|1').split('|');
    this.slate = { title: title.replace(/\\n/g, '\n'), scene: scene || '1', take: take || '1' };
  }

  /** On a device that only gets stills, a change of pose is a change of picture. */
  still() {
    if (able() || calm.matches) return;
    const img = this.el.querySelector('img');
    if (!img) return;
    if (this.name === 'aim') this.point();
    const name = this.name === 'aim' ? (this.side > 0 ? 'point-right' : 'point-left') : STILL[this.name] || this.name;
    const src = `/assets/flare/${name}.webp`;
    if (!img.src.endsWith(src)) img.src = src;
  }

  /** The size only when it changes, the place every frame. */
  size() {
    this.w = Math.max(1, Math.round(this.el.clientWidth));
    this.h = Math.max(1, Math.round(this.el.clientHeight));
    if (REAL) this.ground = ground(this.el);
  }

  measure() {
    const r = this.el.getBoundingClientRect();
    if (!this.w) this.size();
    this.cx = r.left + r.width / 2;
    this.cy = r.top + r.height * 0.42;
  }

  /** What data-aim names: the thing or things this Flare is there to point out. */
  spots() {
    const q = this.el.dataset.aim;
    if (!q) return [];
    const near = this.el.closest('[data-cue-scene], .cx-menu, .cx-guide__panel, section');
    const found = near ? [...near.querySelectorAll(q)] : [];
    return found.length ? found : [...document.querySelectorAll(q)];
  }

  /** Points at a real thing on the page and stays on it, wherever it is and however the page scrolls. */
  aim(at, hold) {
    const list = [].concat(at || []);
    if (!list.length) { this.pose(this.home); return; }
    this.aimed = list;
    this.aimT = 0;
    if (this.name !== 'aim') { this.name = 'aim'; this.target = pose('aim'); this.poseT = 0; this.side = 0; this.off = 0; }
    clearTimeout(this.back);
    if (hold) this.back = setTimeout(() => this.pose(this.home), hold);
    this.still();
    kick();
  }

  /** Works out the arm for where the thing is right now. More than one thing: takes them in turn. */
  point() {
    const shown = this.aimed.filter((e) => e.getClientRects().length);
    if (!shown.length) return;
    const el = shown[Math.floor(this.aimT / 2.4) % shown.length];
    const to = el.getBoundingClientRect();
    const me = this.canvas ? this.canvas.getBoundingClientRect() : this.el.getBoundingClientRect();
    const W = Math.max(1, me.width);
    const H = Math.max(1, me.height);
    const f = this.frame;
    const near = f.d < 16;
    const s = this.target;
    const unit = H / (2 * f.d * Math.max(1, 0.9 / (W / H)) * (near ? 1 : s.z) * Math.tan((9.5 * Math.PI) / 180));
    const mid = f.x + (near ? 0 : s.cx);
    // The spot, in Flare's own units. A big thing is aimed at where it comes closest to its middle.
    const x = (to.left + to.width / 2 - me.left - W / 2) / unit + mid;
    const y = (me.top + H / 2 - to.top - to.height / 2) / unit + f.y;
    if (!this.side || (this.side > 0 ? x < -0.5 : x > 0.5)) this.side = x < 0 ? -1 : 1;
    s.side = this.side;
    const turn = s.ry + s.by + this.turn;
    const h = steer(s, this.side, this.side * x - 0.5, y - 1.76);
    // From the hand to the spot, with the hand where the turned body puts it
    const hx = h.p[0] * Math.cos(turn) + h.p[2] * Math.sin(turn);
    const hy = h.p[1] + 1.02;
    // What the last picture showed the finger was off by, taken out of this one
    const way = Math.atan2(y - hy, x - hx) + (this.off || 0);
    finger(h, Math.cos(way), Math.sin(way), turn);
    this.mark = [x, y, mid, unit];
    if (this.goal) flat(s, this.goal);
  }

  /** Looks along the drawn finger and compares it with the straight line to the spot. */
  check(rig, camera) {
    const f = (this.side < 0 ? rig.handL : rig.handR).fingers[0];
    const px = this.h / this.mark[3];
    const see = (o, up) => { V.set(0, up, 0); o.localToWorld(V); V.project(camera); return [(V.x * this.w) / 2 / this.mark[3], (V.y * px) / 2]; };
    const a = see(f.base, 0);
    const b = see(f.tip, 0.12);
    const to = Math.atan2(this.mark[1] - this.frame.y - a[1], this.mark[0] - this.mark[2] - a[0]);
    let miss = to - Math.atan2(b[1] - a[1], b[0] - a[0]);
    miss = Math.atan2(Math.sin(miss), Math.cos(miss));
    this.off = Math.max(-0.7, Math.min(0.7, (this.off || 0) + miss * 0.08));
  }

  pose(name, hold) {
    if (!POSES[name]) return;
    if (name.startsWith('point')) { const at = this.spots(); if (at.length) { if (!hold) this.home = name; this.aim(at, hold); return; } }
    if (name === this.name && !hold) return;
    this.name = name;
    this.target = pose(name);
    flat(this.target, this.goal);
    this.poseT = 0;
    clearTimeout(this.back);
    if (hold) this.back = setTimeout(() => this.pose(this.home), hold);
    else this.home = name;
    this.still();
    kick();
  }

  clap() {
    if (this.name !== 'slate') this.pose('slate', 2600);
    this.clapT = 0.55;
    kick();
  }

  /** Picks up exactly where another stage left off, so one Flare can become another without a blink. */
  takeOver(from) {
    this.now.set(from.now);
    this.vel.set(from.vel);
    for (const k of ['t', 'poseT', 'lag', 'was', 'spin', 'spinV', 'blink', 'nextBlink', 'hopT', 'hopP', 'snapT', 'flashed', 'squash', 'ex', 'ey', 'nx', 'ny', 'bx']) this[k] = from[k];
    this.entered = true;
    this.air = 0;
    this.draw(this.step(0));
    kick();
  }

  /** Draws the parts that start out hidden once, so nothing stutters the first time they show. */
  warm() { this.draw(pose('slate')); this.draw(this.step(0)); }

  hop(power = 1) { this.hopT = 0; this.hopP = power; kick(); }

  /** Takes your picture. The page hears cue:clap at the moment of the flash. */
  snap() { if (this.snapT === undefined) { this.snapT = 0; this.flashed = false; kick(); } }

  touch() {
    const { el } = this;
    let down = null;
    const tricks = ['snap', 'cheer', 'spin', 'thumbs', 'wave'];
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
      if (trick === 'snap') this.snap();
      else if (this.home === 'slate' && trick !== 'spin' && trick !== 'cheer') this.clap();
      else if (trick === 'spin') { this.spin -= Math.PI * 2; this.hop(1); }
      else { this.pose(trick, 2200); this.hop(0.8); }
      el.dispatchEvent(new CustomEvent('cue:tap', { bubbles: true, detail: { trick } }));
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  step(dt) {
    this.t += dt;
    this.poseT = (this.poseT || 0) + dt;
    // Someone is waiting to see where it points, so aiming is quicker than everything else.
    const keen = this.name === 'aim' ? 2 : 1;
    if (keen > 1) { this.aimT += dt; this.point(); }
    // Springs
    const { goal, now, vel } = this;
    const sub = dt > 0.02 ? 2 : 1;
    const h = dt / sub;
    for (let n = 0; n < sub; n += 1) {
      for (let i = 0; i < now.length; i += 1) {
        const [k, d] = FEEL[i];
        vel[i] += ((goal[i] - now[i]) * k * keen - vel[i] * d * (keen > 1 ? 1.5 : 1)) * h;
        now[i] += vel[i] * h;
      }
    }
    const s = unflat(now, this.state);
    const { t } = this;
    // Breathing: chest up, shoulders after it, head last
    const br = Math.sin(t * 1.75);
    s.sq += br * 0.012;
    s.hx -= Math.sin(t * 1.75 - 0.6) * 0.012;
    s.flare += Math.sin(t * 1.75 - 0.9) * 0.014;
    s.L.p[1] += Math.sin(t * 1.75 - 0.4) * 0.02;
    s.R.p[1] += Math.sin(t * 1.75 - 0.7) * 0.02;
    const { anim } = POSES[this.name];
    s.side = this.side;
    if (anim) {
      const mix = Math.min(1, this.poseT * 5);
      const before = flat(s, new Float32Array(KEYS.length));
      anim(s, t, this.poseT);
      if (mix < 1) { const after = flat(s, new Float32Array(KEYS.length)); for (let i = 0; i < after.length; i += 1) after[i] = before[i] + (after[i] - before[i]) * mix; unflat(after, s); }
    }
    // Looks at you: the eyes get there first, then the head, then the shoulders
    if (this.look) {
      const idle = performance.now() - pointer.at > 3200;
      if (idle) {
        this.glance = (this.glance || 0) - dt;
        if (this.glance < 0) { this.glance = 1.1 + Math.random() * 2.2; this.at = Math.random() < 0.45 ? [0, 0] : [Math.random() * 1.3 - 0.65, Math.random() * 0.7 - 0.3]; }
      }
      const gx = idle ? (this.at || [0, 0])[0] : Math.max(-1, Math.min(1, (pointer.x - this.cx) / (innerWidth * 0.42)));
      const gy = idle ? (this.at || [0, 0])[1] : Math.max(-1, Math.min(1, (this.cy - pointer.y) / (innerHeight * 0.5)));
      const near = (key, to, rate) => { this[key] = (this[key] || 0) + (to - (this[key] || 0)) * (1 - Math.exp(-dt * rate)); return this[key]; };
      const own = 1 - Math.min(1, Math.abs(this.target.gx) + Math.abs(this.target.gy)) * 0.75;
      s.gx = Math.max(-1, Math.min(1, s.gx + near('ex', gx, 16) * own));
      s.gy = Math.max(-1, Math.min(1, s.gy + near('ey', gy, 16) * own));
      s.hy += near('nx', gx, 6) * 0.34 * own;
      s.hx -= near('ny', gy, 6) * 0.17 * own;
      s.hz -= this.nx * 0.05 * own;
      s.by += near('bx', gx, 3) * 0.13 * own;
      if (REAL) this.alive(s, dt, gx, gy, near);
    }
    // Blinks
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.blink = BLINK; this.nextBlink = Math.random() < 0.18 ? 0.26 : 2 + Math.random() * 3.4; }
    if (this.blink > 0) {
      this.blink -= dt;
      const f = Math.max(0, Math.min(1, 1 - this.blink / BLINK));
      // Real lids drop fast and lift slowly.
      const k = REAL ? (f < 0.3 ? Math.sin((f / 0.3) * Math.PI * 0.5) : Math.cos(((f - 0.3) / 0.7) * Math.PI * 0.5) ** 2) : Math.sin(f * Math.PI);
      s.lid = Math.max(s.lid, s.lid + (1 - s.lid) * k);
      s.bh -= k * 0.18;
    }
    // The board claps
    if (this.clapT > 0) {
      this.clapT -= dt;
      const k = this.clapT;
      s.so = k > 0.36 ? 1 : k > 0.3 ? (k - 0.3) / 0.06 : 0;
      if (k <= 0.3 && !this.clapped) { this.clapped = true; this.squash = 0.1; this.blink = 0.15; this.el.dispatchEvent(new CustomEvent('cue:clap', { bubbles: true })); }
    } else this.clapped = false;
    if (this.squash > 0) { this.squash -= dt; const k = Math.sin(Math.min(1, Math.max(0, this.squash / 0.34)) * Math.PI); s.sq -= k * 0.17; s.y -= k * 0.16; s.hx += k * 0.08; }
    if (this.hopT !== undefined) { this.hopT += dt; hop(s, this.hopT, this.hopP); if (this.hopT > HOP) this.hopT = undefined; }
    if (this.snapT !== undefined) {
      this.snapT += dt;
      snap(s, this.snapT);
      if (!this.flashed && this.snapT > SNAP.flash) { this.flashed = true; this.el.dispatchEvent(new CustomEvent('cue:clap', { bubbles: true, detail: { flash: true } })); }
      if (this.snapT > SNAP.ends) this.snapT = undefined;
    }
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
    // Something with real weight gives a little less than rubber does
    if (REAL) s.sq *= 0.82;
    // Turned by hand, then settles back
    if (!this.held) {
      this.spinV += (-this.spin * 26 - this.spinV * 7.4) * dt;
      this.spin += this.spinV * dt;
    }
    s.ry += this.spin + this.turn + (this.spinIn || 0);
    this.trail(s, dt);
    return s;
  }

  /**
   * What makes a thing look alive rather than moved: eyes that jump and rest, lids that ride on them, a blink when he looks
   * somewhere new, a head that dips as it turns, and pupils that open for whoever comes close.
   */
  alive(s, dt, gx, gy, near) {
    this.dart = (this.dart || 0) - dt;
    if (this.dart < 0) { this.dart = 0.35 + Math.random() * 1.5; const wide = Math.random() < 0.25 ? 0.11 : 0.045; this.sx = (Math.random() - 0.5) * wide * 2; this.sy = (Math.random() - 0.5) * wide; }
    s.gx += near('dx', this.sx || 0, 42);
    s.gy += near('dy', this.sy || 0, 42);
    const jump = Math.abs(gx - (this.sawX === undefined ? gx : this.sawX));
    if (jump > 0.55) { this.sawX = gx; if (this.blink <= 0 && Math.random() < 0.6) this.nextBlink = Math.min(this.nextBlink, 0.03); } else this.sawX = gx * 0.02 + (this.sawX === undefined ? gx : this.sawX) * 0.98;
    s.lid += Math.max(0, -s.gy) * 0.2 - Math.max(0, s.gy) * 0.06;
    s.low += Math.max(0, s.gy) * 0.12;
    s.bh += s.gy * 0.1;
    const turning = Math.abs(gx - this.nx);
    s.hx += Math.min(0.07, turning * 0.075);
    const close = Math.max(0, 1 - Math.hypot(pointer.x - this.cx, pointer.y - this.cy) / 420) * (performance.now() - pointer.at < 3200 ? 1 : 0);
    s.pupil += near('wide', close, 2.4) * 0.05 + Math.sin(this.t * 0.9) * 0.015;
    // Hands are the last part of him to hear about a move
    const { hang } = this.lag;
    for (const h of [s.L, s.R]) { h.p[0] += hang[0] * 0.09; h.p[1] += hang[1] * 0.08; }
  }

  /** Mane, tail and tape have weight: they are pulled along by the body, late, and settle after it stops. */
  trail(s, dt) {
    const air = s.up + (this.entered ? 0 : this.air || 0);
    const at = [s.x + s.lz * -2 + Math.sin(s.ry) * 0.4, s.y + air + s.sq * 1.6, s.ry + s.by + s.hy, s.hx + s.lx, s.hz + s.lz];
    const { lag } = this;
    if (!this.was || dt <= 0) { this.was = at; return; }
    const h = Math.min(dt, 0.034);
    const v = at.map((x, i) => Math.max(-9, Math.min(9, (x - this.was[i]) / Math.max(dt, 0.008))));
    this.was = at;
    const wind = Math.max(-3, Math.min(3, scrollV * 0.05));
    const go = (key, push, k, d, max, i) => {
      const o = i === undefined ? lag : lag[key];
      const w = i === undefined ? lag : lag[`${key}V`];
      const a = i === undefined ? key : i;
      const b = i === undefined ? `${key}V` : i;
      w[b] += (push - o[a] * k - w[b] * d) * h;
      o[a] = Math.max(-max, Math.min(max, o[a] + w[b] * h));
    };
    for (let n = 0; n < 2; n += 1) {
      go('mane', -v[2] * 5 - v[4] * 7 + wind * 3, 95, 8, 0.4);
      go('flare', -v[1] * 3.4 - v[3] * 2, 120, 9, 0.24);
      go('tail', -v[0] * 7 - v[2] * 9, 46, 5.4, 0.7, 0);
      go('tail', -v[1] * 9 - wind * 4, 46, 5.4, 0.6, 1);
      go('tail', v[2] * 2, 46, 5.4, 0.4, 2);
      go('hang', -v[0] * 14 - v[2] * 6, 70, 3.2, 0.9, 0);
      go('hang', -v[1] * 8, 70, 3.2, 0.7, 1);
    }
  }

  draw(s) {
    const { renderer, scene, camera, rig, canvas } = world;
    const now = STEPS[Math.min(level.n, STEPS.length - 1)];
    const dpr = Math.min(devicePixelRatio || 1, now.dpr, this.w > 620 ? 1.6 : 2);
    world.frames += 1;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = now.shadow === 1 || world.drew !== this || world.frames % now.shadow === 0;
    world.drew = this;
    const W = Math.round(this.w * dpr);
    const H = Math.round(this.h * dpr);
    if (world.w < W || world.h < H) { world.w = Math.max(world.w, W); world.h = Math.max(world.h, H); renderer.setSize(world.w, world.h, false); }
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    rig.apply(s, { lag: this.lag, ripple: this.ripple, slate: this.slate, shadow: this.shadow, air: this.entered ? 0 : this.air, jacket: this.el.dataset.cueJacket || look.jacket, shades: look.shades });
    rig.scene.scale.setScalar(this.grow || 1);
    const f = this.frame;
    const aspect = W / H;
    const need = 0.9;
    const near = f.d < 16;
    const d = f.d * Math.max(1, need / aspect) * (near ? 1 : s.z);
    const x = f.x + (near ? 0 : s.cx);
    // The camera operator tilts up a little with a jump.
    const y = f.y + Math.max(0, s.up) * (near ? 0.75 : 0.45);
    camera.aspect = aspect;
    camera.position.set(x, y + d * 0.055, d);
    camera.lookAt(x, y, 0);
    camera.updateProjectionMatrix();
    if (REAL) { rig.settle(camera); world.room.groundColor.copy(this.ground); }
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.clear();
    renderer.render(scene, camera);
    if (this.name === 'aim' && this.mark && this.side) this.check(rig, camera);
    this.ctx.clearRect(0, 0, W, H);
    this.ctx.drawImage(canvas, 0, world.h - H, W, H, 0, 0, W, H);
    if (!this.live) { this.live = true; this.el.classList.add('is-live'); this.el.dispatchEvent(new CustomEvent('cue:live', { bubbles: true })); }
  }
}

let running = false;
let last = 0;
function kick() { if (!running && world && world.go && !world.lost && level.n < STEPS.length && !calm.matches) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  const raw = now - last;
  last = now;
  scrollV = scrollV * 0.82 + (scrollY - lastY) * 0.18;
  lastY = scrollY;
  let any = 0;
  if (!document.hidden) {
    for (const s of stages) {
      if (!s.visible || s.w <= 1 || (solo && solo !== s)) continue;
      any += 1;
      s.wall = s.seenAt && !s.entered ? (now - s.seenAt) / 1000 : 0;
      s.seenAt = now;
      s.measure();
      s.draw(s.step(dt));
    }
    // Falling behind for half a second or so means a step down. One long pause (a tab waking up) does not count.
    if (any && raw < 1500 && document.readyState === 'complete') {
      world.pace = (world.pace || raw) * 0.92 + raw * 0.08;
      // While a scene shares the screen, slow frames are the scene's to fix.
      const alone = now - (window.cxBusy || 0) > 400;
      world.slow = alone && raw > level.due ? world.slow + Math.min(6, raw / level.due) : Math.max(0, world.slow - 0.6);
      if (world.slow > 34) {
        world.slow = 0;
        level.down(world.pace);
        if (level.n >= STEPS.length) { running = false; rest(); return; }
      }
    }
  }
  if (any) requestAnimationFrame(loop); else running = false;
}

const seen = new IntersectionObserver((rows) => {
  for (const row of rows) { const s = row.target.cueStage; if (s) s.visible = row.isIntersecting; }
  kick();
}, { rootMargin: '80px' });

const sized = new ResizeObserver((rows) => { for (const row of rows) { const s = row.target.cueStage; if (s) { s.size(); kick(); } } });

export function mount(el) {
  if (el.cueStage) return el.cueStage;
  // No 3D here, or too slow for it: the same stage, played with still pictures.
  if (level.n < STEPS.length) { try { makeWorld(); } catch (e) { level.n = STEPS.length; } }
  const s = new Stage(el);
  el.cueStage = s;
  stages.add(s);
  seen.observe(el);
  sized.observe(el);
  if (!able()) s.still();
  if (calm.matches && able()) { s.look = false; s.entered = true; s.nextBlink = 99; s.draw(s.step(0)); }
  return s;
}
export function unmount(el) { const s = el.cueStage; if (!s) return; seen.unobserve(el); sized.unobserve(el); stages.delete(s); s.canvas.remove(); delete el.cueStage; }

addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); }, { passive: true });
addEventListener('pointerdown', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

/** Puts a jacket or the shades on every Flare on the page. */
export function wear(next) { Object.assign(look, next); if (calm.matches) stages.forEach((s) => s.draw(s.step(0))); kick(); }

/** Draws one stage and lets the others wait. Call it with nothing to wake them all. */
export function only(s) { solo = s || null; kick(); }

window.CFCue = { mount, only, unmount, stages, wear, poses: Object.keys(POSES), make: makeWorld, able, level, ready: () => { try { return level.n < STEPS.length ? makeWorld().ready : Promise.resolve(); } catch { level.n = STEPS.length; return Promise.resolve(); } } };
window.dispatchEvent(new Event('cfcue'));
