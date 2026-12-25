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

/* ——— One renderer, one set of studio lights ——— */
function open() {
  if (studio) return studio;
  const canvas = document.createElement('canvas');
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !window.cxSoft });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.autoClear = true;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); [...mounts].forEach((m) => m.fall()); });
  studio = { renderer, canvas, w: 0, h: 0, env: softboxes(renderer) };
  return studio;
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
async function picture(url, { flip = true, mips = true } = {}) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const image = await createImageBitmap(await answer.blob(), { imageOrientation: flip ? 'flipY' : 'none', colorSpaceConversion: 'none' });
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
    this.step = 0;
    this.slow = 0;
    this.pace = 16;
    this.due = 24;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'cx-scene';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
  }

  async start() {
    const s = open();
    const phone = Math.min(innerWidth, screen.width) < 760;
    const { scene } = this.el.dataset;
    const make = MAKERS[scene] || (await DAY[scene]()).default;
    this.act = await make({ el: this.el, canvas: this.canvas, picture, env: s.env, renderer: s.renderer, phone, wake: kick, fall: () => this.fall() });
    if (this.gone) { this.act.off?.(); return; }
    this.cap = Math.min(devicePixelRatio || 1, this.act.cap || 2);
    this.act.textures?.forEach((t) => s.renderer.initTexture(t));
    if (s.renderer.compileAsync) await Promise.race([s.renderer.compileAsync(this.act.scene, this.act.camera), new Promise((go) => setTimeout(go, 3000))]);
    if (this.gone) { this.act.off?.(); return; }
    this.sizer = new ResizeObserver(() => this.size());
    this.sizer.observe(this.canvas);
    this.size();
    this.eye = new IntersectionObserver((rows) => { this.seen = rows[rows.length - 1].isIntersecting; kick(); }, { rootMargin: '4% 0px' });
    this.eye.observe(this.act.watch || this.canvas);
    this.act.tick(0, 0);
    this.draw();
    this.live = true;
    this.el.classList.add('is-live');
    this.el.dispatchEvent(new CustomEvent('scene:live'));
    kick();
  }

  size() {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const dpr = Math.max(0.6, this.cap * [1, 0.8, 0.62, 0.48][this.step]);
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    if (W === this.W && H === this.H && w === this.w) return;
    Object.assign(this, { w, h, W, H, dpr });
    this.canvas.width = W;
    this.canvas.height = H;
    this.act.size(w, h, dpr);
    this.stale = true;
    kick();
  }

  draw() {
    const { renderer, canvas } = studio;
    // The drawing surface only ever grows, so two scenes on screen at once don't keep remaking it.
    if (this.W > studio.w || this.H > studio.h) {
      studio.w = Math.max(studio.w, this.W);
      studio.h = Math.max(studio.h, this.H);
      renderer.setSize(studio.w, studio.h, false);
    }
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, this.W, this.H);
    renderer.setScissor(0, 0, this.W, this.H);
    renderer.toneMappingExposure = this.act.exposure || 1;
    renderer.render(this.act.scene, this.act.camera);
    this.ctx.globalCompositeOperation = 'copy';
    this.ctx.drawImage(canvas, 0, studio.h - this.H, this.W, this.H, 0, 0, this.W, this.H);
    this.stale = false;
  }

  /**
   * Keeps it smooth: a scene that falls behind is drawn with fewer pixels, and one that is still behind at the bottom
   * gives the section back. A phone that is saving its battery runs at a steady 30 whatever it draws, and that is fine.
   */
  keepUp(raw) {
    this.pace = this.pace * 0.92 + raw * 0.08;
    this.slow = raw > this.due ? this.slow + Math.min(4, raw / this.due) : Math.max(0, this.slow - 0.7);
    if (this.slow < 30) return;
    this.slow = 0;
    const held = (t) => t > 30 && t < 37;
    if (held(this.pace) && held(this.was || 0)) { this.due = 45; this.step = 0; } else if (this.step < 3) this.step += 1; else if (this.pace > 48) { this.fall(); return; }
    this.was = this.pace;
    this.size();
  }

  /** Today's section, exactly as it was. */
  fall() {
    if (this.gone) return;
    this.gone = true;
    mounts.delete(this);
    this.sizer?.disconnect();
    this.eye?.disconnect();
    this.act?.off?.();
    this.el.classList.remove('is-live');
    this.el.classList.add('is-flat');
    this.canvas.remove();
    this.el.dispatchEvent(new CustomEvent('scene:flat'));
  }
}

function loop(now) {
  const raw = now - last;
  const dt = Math.min(0.05, raw / 1000);
  last = now;
  let any = false;
  if (!document.hidden) {
    for (const m of mounts) {
      if (!m.live || !m.seen) continue;
      any = true;
      const change = m.act.tick(dt, now / 1000) !== false;
      if (change || m.stale) {
        m.draw();
        // Flare reads this: while a scene is working, slow frames are the scene's to fix.
        window.cxBusy = now;
        if (raw < 400) m.keepUp(raw);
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
  m.start().catch((e) => { if (window.cxSoft) console.error(e); m.fall(); });
  return m;
}
/* A phone on its side has no room for words and a scene that holds still, so Flare's page shows its pictures there. */
const low = (el) => innerWidth <= 960 && innerHeight < 480 && innerWidth > innerHeight && ['firstlight', 'backlot', 'premiere'].includes(el.dataset.scene);
addEventListener('resize', () => [...mounts].forEach((m) => { if (low(m.el)) m.fall(); }));
window.CFScenes = { mount, mounts, open };
