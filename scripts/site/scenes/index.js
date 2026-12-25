/**
 * The 3D scenes. One file each, all drawn by one renderer that is separate from Flare's.
 * cf.js brings a scene to life when it is close to the screen: mount(el) with <… data-scene="lens">.
 * The page underneath is complete without them. Anything that goes wrong here hands the section back as it was.
 */
import { ACESFilmicToneMapping, BoxGeometry, Color, Mesh, MeshBasicMaterial, PCFShadowMap, PMREMGenerator, Scene, SRGBColorSpace, Texture, WebGLRenderer } from 'three';
import lens from './lens.js';
import ribbon from './ribbon.js';
import prints from './prints.js';
import room from './room.js';

/* To take a scene out: delete its line here, its import, and the data-scene on its page. */
const MAKERS = {
  lens,
  ribbon,
  prints,
  room,
};
/* Meet Flare. Only that page has these, so only that page downloads them. */
const DAY = {
  firstlight: () => import('./firstlight.js'),
  flightcase: () => import('./flightcase.js'),
  backlot: () => import('./backlot.js'),
  premiere: () => import('./premiere.js'),
};
const mounts = new Set();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let studio = null;
let running = false;
let last = 0;
/** The scene the visitor is looking at. It has the real 3D canvas; any other one on screen shows a picture of itself. */
let star = null;
/** The most a frame may cost, in ms, so there is always room left for the page itself. */
const BUDGET = 6.5;
const MOST = 2.4e6;
/** The softest a scene starts out. It can still go lower if the device really needs it. */
const LEAST = 0.74;

/* ——— One renderer, one set of studio lights ——— */
function open() {
  if (studio) return studio;
  const canvas = document.createElement('canvas');
  canvas.className = 'cx-scene';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.pointerEvents = 'none';
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !window.cxSoft });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.autoClear = true;
  renderer.debug.checkShaderErrors = !!window.cxSoft; // asking makes the page wait for the graphics chip
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); [...mounts].forEach((m) => m.fall()); });
  studio = { renderer, canvas, w: 0, h: 0, env: softboxes(renderer) };
  return studio;
}

/* ——— Getting ready. Building a scene takes work, so it is done in small pieces while nobody is scrolling. ——— */
let moved = 0;
addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });
const pause = (ms) => new Promise((go) => { setTimeout(go, ms); });
const idle = (ms) => new Promise((go) => { if (window.requestIdleCallback) requestIdleCallback(() => go(), { timeout: ms }); else setTimeout(go, 24); });
/** How far a scene is from the screen, in screens. One further down counts as closer than one already passed. */
const far = (el) => { const r = el.getBoundingClientRect(); return (r.top > innerHeight ? r.top - innerHeight : r.bottom < 0 ? -r.bottom * 2 : 0) / innerHeight; };
/** Waits for a quiet moment. Someone who is nearly there waits less, and nobody looks at a section that is still waiting. */
async function quiet(el) {
  let rush = false;
  for (let i = 0; i < 40; i += 1) {
    const gap = far(el);
    rush = gap === 0 || waiting.some((m) => far(m.el) < 0.4);
    if (performance.now() - moved > (gap < 0.5 ? 90 : 180) || (rush && i > 1) || (gap < 0.5 && i > 8)) break;
    await pause(50);
  }
  // Flare is nearly always moving somewhere, so a free moment may never come. Each piece of work is small enough to go ahead.
  await idle(rush ? 16 : 60);
}
/** The closest one next. While nobody is near any of them the theater goes first: it is quick to build and the first thing anyone would miss. */
const turn = (m) => { const d = far(m.el); return d < 2.5 ? d : m.el.dataset.scene === 'room' ? 2.5 : 3 + d; };
/** One at a time. */
const waiting = [];
let working = false;
async function work() {
  if (working) return;
  working = true;
  while (waiting.length) {
    waiting.sort((a, b) => turn(a) - turn(b));
    const m = waiting.shift();
    try { if (!m.gone) await m.start(); } catch (e) { if (window.cxSoft) console.error(e); m.fall(); }
  }
  working = false;
}

/** A dark room with a few big soft lights: what every shiny thing in the scenes reflects. */
function softboxes(renderer) {
  const room = new Scene();
  room.background = new Color(0.012, 0.011, 0.01);
  const box = new BoxGeometry(1, 1, 1);
  const light = (power, tint, x, y, z, w, h, d) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power), toneMapped: false }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    room.add(m);
  };
  light(9, '#fff3df', 0, 6, 0, 7, 0.2, 3.4);
  light(7, '#ffe2b0', -6, 2.4, 2, 0.2, 5, 2.2);
  light(5, '#fff8ef', 6, 1.6, -1, 0.2, 4, 3);
  light(2.4, '#ffb545', 0, -1.5, -7, 9, 1.1, 0.2);
  light(3, '#ffffff', 1.5, 2.5, 7, 4, 1.4, 0.2);
  const maker = new PMREMGenerator(renderer);
  const map = maker.fromScene(room, 0.025).texture;
  maker.dispose();
  box.dispose();
  return map;
}

/** A picture, decoded away from the page's own work, in its true colors. */
async function picture(url, { flip = true, mips = true, width = 0 } = {}) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const image = await createImageBitmap(await answer.blob(), { imageOrientation: flip ? 'flipY' : 'none', colorSpaceConversion: 'none', ...(width ? { resizeWidth: width, resizeQuality: 'high' } : {}) });
  const t = new Texture(image);
  t.flipY = false;
  t.colorSpace = SRGBColorSpace;
  t.generateMipmaps = mips;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/* ——— One scene on the page ——— */
class Mount {
  constructor(el) {
    this.el = el;
    this.seen = false;
    this.live = false;
    this.w = 0;
    this.h = 0;
    this.W = 0;
    this.H = 0;
    this.fit = 1; // how much of the full sharpness this device can draw in time
    this.cost = 0; // ms a frame takes, measured before anyone saw it
    this.most = 1; // the sharpest that has not been too much
    this.tried = 0;
    this.slow = 0;
    this.easy = 0;
    this.eased = 0;
    this.pace = 16;
    this.due = 26;
    this.held = false; // whether its own canvas has a picture in it
    this.born = 0;
    /* The scene's own canvas. It takes the taps and the drags, and holds the picture while another scene has the 3D. */
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'cx-scene';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
  }

  async start() {
    const { el } = this;
    await quiet(el);
    if (this.gone) return;
    const s = open();
    const phone = Math.min(innerWidth, screen.width) < 760;
    const { scene } = el.dataset;
    const make = MAKERS[scene] || (await DAY[scene]()).default;
    this.act = await make({ el, canvas: this.canvas, picture, env: s.env, renderer: s.renderer, phone, wake: kick, rest: () => quiet(el), fall: () => this.fall() });
    if (this.gone) { this.act.off?.(); return; }
    this.cap = Math.min(devicePixelRatio || 1, this.act.cap || 2);
    for (const t of this.act.textures || []) { await quiet(el); if (this.gone) return; s.renderer.initTexture(t); }
    if (s.renderer.compileAsync) await Promise.race([Promise.all([[this.act.scene, this.act.camera], ...(this.act.also || [])].map(([a, b]) => s.renderer.compileAsync(a, b))), pause(3000)]);
    await quiet(el);
    if (this.gone) { this.act.off?.(); return; }
    this.size();
    this.act.tick(0, 0);
    if (!this.measure()) { this.fall(); return; }
    this.draw();
    this.live = true;
    this.born = performance.now();
    el.classList.add('is-live');
    el.dispatchEvent(new CustomEvent('scene:live'));
    this.sizer = new ResizeObserver(() => this.size());
    this.sizer.observe(this.canvas);
    this.eye = new IntersectionObserver((rows) => { this.seen = rows[rows.length - 1].isIntersecting; this.fresh = this.seen; if (!this.seen && this.done) this.fall(); kick(); }, { rootMargin: '4% 0px' });
    this.eye.observe(this.act.watch || this.canvas);
    kick();
  }

  /**
   * Times the scene before anyone has seen it, to pick a size to start at. It is only a first guess: a graphics chip that has
   * been resting answers slowly, so it gets woken up first, and a slow answer never turns a scene off or makes it blurry.
   * keepUp() watches the real thing from there, both ways. Only a machine with no real graphics chip is turned away.
   */
  measure() {
    if (window.cxSoft && !window.cxProbe) return true;
    const gl = studio.renderer.getContext();
    const dot = new Uint8Array(4);
    this.act.peak?.();
    // Reading one dot back makes the graphics chip finish, so the clock is honest.
    const time = (k, n) => {
      const W = Math.max(1, Math.round(this.W * k));
      const H = Math.max(1, Math.round(this.H * k));
      let best = 1e9;
      for (let i = 0; i < n; i += 1) { const t = performance.now(); this.render(W, H); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); best = Math.min(best, performance.now() - t); }
      return best;
    };
    const began = performance.now();
    time(0.5, 1);
    while (performance.now() - began < 28) time(0.5, 1);
    const small = time(0.5, 3);
    const all = small > BUDGET * 2.4 ? small * 4 : time(1, 3);
    const each = Math.max(0, (all - small) / 0.75); // what the pixels cost at full size; the rest is the same at any size
    const base = Math.max(0, all - each);
    const room = Math.max(0.0001, BUDGET - base);
    this.fit = Math.max(LEAST, Math.min(1, Math.sqrt(room / Math.max(0.0001, each))));
    this.cost = base + each * this.fit * this.fit;
    if (star && star !== this) star.paint();
    if (this.fit < 1) this.size();
    this.act.tick(0, 0);
    return small < 90;
  }

  size() {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const dpr = Math.max(0.5, Math.min(this.cap, Math.sqrt(MOST / (w * h))) * this.fit);
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (W === this.W && H === this.H && w === this.w) return;
    Object.assign(this, { w, h, W, H, dpr });
    this.act.size(w, h, dpr);
    this.stale = true;
    // A canvas goes blank when its size changes, so the new picture is drawn before the browser can show the empty one.
    if (this.live) { this.act.tick(0, last / 1000); if (star === this) this.paint(); else this.draw(); }
    kick();
  }

  render(W, H) {
    const { renderer } = studio;
    // Anything the scene draws for itself first, off to the side
    this.act.before?.(renderer);
    renderer.setScissorTest(true);
    if (star === this || !star) { if (studio.w !== W || studio.h !== H) { studio.w = W; studio.h = H; renderer.setSize(W, H, false); } }
    // Borrowing the canvas for a moment. The scene on screen puts its own size back when it is drawn next.
    else if (W > studio.w || H > studio.h) { studio.w = Math.max(W, studio.w); studio.h = Math.max(H, studio.h); renderer.setSize(studio.w, studio.h, false); star.stale = true; }
    renderer.setViewport(0, 0, W, H);
    renderer.setScissor(0, 0, W, H);
    renderer.toneMappingExposure = this.act.exposure || 1;
    renderer.render(this.act.scene, this.act.camera);
  }

  /** Straight to the screen. */
  paint() {
    this.render(this.W, this.H);
    if (studio.canvas.style.opacity !== this.canvas.style.opacity) studio.canvas.style.opacity = this.canvas.style.opacity;
    // The picture underneath has done its job
    if (this.held) { this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); this.held = false; }
    this.stale = false;
  }

  /** A picture of the scene in its own canvas, for when it does not have the 3D one. */
  draw() {
    const { W, H } = this;
    // While another scene is on screen this one fits inside its canvas, which then never has to change size.
    const k = star && star !== this && star.seen ? Math.min(1, studio.w / W, studio.h / H) : 1;
    const w = Math.max(1, Math.floor(W * k));
    const h = Math.max(1, Math.floor(H * k));
    this.render(w, h);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.ctx.globalCompositeOperation = 'copy';
    this.ctx.drawImage(studio.canvas, 0, studio.h - h, w, h, 0, 0, W, H);
    this.held = true;
    if (star && star !== this) star.stale = true;
    this.stale = star === this;
  }

  /** Takes over the 3D canvas. The scene that had it leaves a picture behind, all before the next frame is shown. */
  lead() {
    const was = star;
    if (was === this) return;
    if (was && was.live && was.seen) was.draw();
    star = this;
    this.canvas.after(studio.canvas);
    this.paint();
    // Someone who got here before it was ready sees it come up, not pop in
    // (unless it has a stand-in on top, which fades to show it)
    if (performance.now() - this.born < 400 && !this.el.matches('.is-ride, .cx-wall, .cx-photo')) studio.canvas.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
  }

  /**
   * Keeps it smooth while someone is looking. A scene that falls behind gets a little softer. One that has had time to spare
   * for a few seconds gets sharper again, up to the last size that was too much. It is never taken away while in view.
   */
  keepUp(raw, now) {
    this.pace = this.pace * 0.92 + raw * 0.08;
    const late = raw > this.due;
    this.slow = late ? this.slow + Math.min(3, raw / this.due) : Math.max(0, this.slow - 0.8);
    this.easy = late ? Math.max(0, this.easy - 900) : this.easy + raw;
    const since = now - this.eased;
    if (this.fit < this.most && this.easy > 1800 && since > 1800 && performance.now() - moved > 240) {
      this.easy = 0;
      this.eased = now;
      this.tried = this.fit;
      this.fit = Math.min(this.most, this.fit * 1.22);
      this.size();
      return;
    }
    if (this.slow < 45 || since < 1200) return;
    this.slow = 0;
    this.easy = 0;
    // It was fine until it got sharper, so that is as sharp as it goes.
    if (this.tried && since < 6000) this.most = this.tried;
    this.eased = now;
    // A phone that is saving its battery runs at a steady 30 whatever it draws, and that is fine.
    const held = (t) => t > 30 && t < 37;
    if (held(this.pace) && held(this.was || 0)) { this.due = 45; this.most = 1; return; }
    this.was = this.pace;
    if (this.fit > 0.52) { this.fit = Math.max(0.5, this.fit * 0.8); this.size(); } else if (this.pace > 75) this.done = true;
  }

  /** The section exactly as it is without 3D. What the visitor is looking at stays where it is. */
  fall() {
    if (this.gone) return;
    this.gone = true;
    const { el } = this;
    mounts.delete(this);
    this.sizer?.disconnect();
    this.eye?.disconnect();
    this.act?.off?.();
    if (star === this) { star = null; studio.canvas.remove(); }
    const root = document.documentElement;
    const mark = el.nextElementSibling || el;
    const before = mark.getBoundingClientRect().top;
    const past = el.getBoundingClientRect().top < 0;
    root.style.overflowAnchor = 'none';
    el.classList.remove('is-live');
    el.classList.add('is-flat');
    this.canvas.remove();
    const lost = before - mark.getBoundingClientRect().top;
    if (past && Math.abs(lost) > 1) scrollBy({ top: -lost, behavior: 'instant' });
    requestAnimationFrame(() => { root.style.overflowAnchor = ''; });
    el.dispatchEvent(new CustomEvent('scene:flat'));
  }
}

/** How much of a scene is on screen, in px. */
const shown = (m) => { const r = m.canvas.getBoundingClientRect(); return Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top)); };

function loop(now) {
  const raw = now - last;
  const dt = Math.min(0.05, raw / 1000);
  last = now;
  let any = false;
  if (!document.hidden) {
    const on = [...mounts].filter((m) => m.live && m.seen);
    any = on.length > 0;
    if (on.length) {
      const has = star && on.includes(star) ? star : null;
      let best = has || on[0];
      if (on.length > 1) { let most = has ? shown(has) * 1.2 : -1; for (const m of on) if (m !== has) { const n = shown(m); if (n > most) { most = n; best = m; } } }
      // Two at once only where there is time for both. Otherwise the smaller one holds still until it is its turn.
      const both = on.length > 1 && (window.cxSoft || on.reduce((n, m) => n + m.cost, 0) < BUDGET * 2.2);
      for (const m of on) {
        if (m === best) continue;
        if (!both && !m.fresh) continue;
        const change = m.act.tick(m.fresh ? 0 : dt, now / 1000) !== false;
        if (change || m.stale || m.fresh) m.draw();
        m.fresh = false;
      }
      const m = best;
      const change = m.act.tick(dt, now / 1000) !== false;
      m.fresh = false;
      if (star !== m) m.lead(); else if (change || m.stale) m.paint();
      if (change) {
        // Flare reads this: while a scene is working, slow frames are the scene's to fix.
        window.cxBusy = now;
        if (raw < 400) m.keepUp(raw, now);
      }
    }
  }
  if (any) requestAnimationFrame(loop); else running = false;
}
function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
calm.addEventListener('change', () => { if (calm.matches) [...mounts].forEach((m) => m.fall()); });

export function mount(el) {
  if (el.cxScene || !(MAKERS[el.dataset.scene] || DAY[el.dataset.scene])) return el.cxScene;
  const m = new Mount(el);
  el.cxScene = m;
  mounts.add(m);
  if (low(el)) { m.fall(); return m; }
  waiting.push(m);
  // A moment later, so that scenes asked for together are put in order first
  Promise.resolve().then(work);
  return m;
}
/* A phone on its side has no room for words and a scene that holds still, so Flare's page shows its pictures there. */
const low = (el) => innerWidth <= 960 && innerHeight < 480 && innerWidth > innerHeight && ['firstlight', 'backlot', 'premiere'].includes(el.dataset.scene);
addEventListener('resize', () => [...mounts].forEach((m) => { if (low(m.el)) m.fall(); }));
window.CFScenes = { mount, mounts, open };
