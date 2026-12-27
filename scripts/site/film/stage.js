/**
 * What every shot of the branding film is made with: one 3D canvas the size of the picture, the studio lights, the type, and
 * the way things move. Time only moves when render.mjs says so, so a shot looks the same however slow this computer is.
 */
import { ACESFilmicToneMapping, BoxGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, WebGLRenderer } from 'three';
import { clamp, mix } from '../scenes/mark.js';

const q = new URLSearchParams(location.search);
export const W = Number(q.get('w') || 1920);
export const H = Number(q.get('h') || 1080);
export const tall = H > W;
/** One thing for the wide picture, another for the tall one. */
export const either = (wide, high) => (tall ? high : wide);

/* ——— How things move ——— */
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const out = (t, p = 4) => 1 - (1 - clamp(t)) ** p;
export const inn = (t, p = 3) => clamp(t) ** p;
export const both = (t) => { const x = clamp(t); return x < 0.5 ? 8 * x ** 4 : 1 - 8 * (1 - x) ** 4; };
/** Goes past and comes back. t: seconds since it started. */
export const spring = (t, speed = 3, soft = 0.46) => { if (t <= 0) return 0; const w = speed * Math.PI * 2; const d = w * Math.sqrt(1 - soft * soft); return 1 - Math.exp(-soft * w * t) * (Math.cos(d * t) + ((soft * w) / d) * Math.sin(d * t)); };
export { clamp, mix };

/* ——— The page ——— */
export const el = (tag, css = '', html = '', at = document.body) => { const e = document.createElement(tag); if (css.startsWith('.')) { const [c, ...rest] = css.split('|'); e.className = c.slice(1).replace(/\./g, ' '); e.style.cssText = rest.join('|'); } else e.style.cssText = css; e.innerHTML = html; at.append(e); return e; };
export const move = (e, { x = 0, y = 0, s = 1, sx = s, sy = s, r = 0, o = 1 } = {}) => { e.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${r.toFixed(3)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`; e.style.opacity = clamp(o).toFixed(3); e.style.visibility = o <= 0.001 || sx <= 0.0005 ? 'hidden' : 'visible'; };

/**
 * A line of type. Every word comes up from behind an edge, one after the other, and leaves the same way.
 * | starts a new line on both pictures, / only on the tall one.
 */
export class Line {
  constructor(text, css = '', cls = 'say') {
    this.box = el('div', `.${cls}|${css}`);
    const words = text.replace(/\s*\|\s*/g, ' \n ').replace(/\s*\/\s*/g, tall ? ' \n ' : ' ').split(' ').filter(Boolean);
    this.words = [];
    for (const w of words) { if (w === '\n') { el('br', '', '', this.box); continue; } const m = el('span', '.w', '', this.box); this.words.push(el('i', '', w, m)); this.box.append(' '); }
    this.box.style.visibility = 'hidden';
  }

  /** from, to: when it comes and goes, in seconds. gap: between words, or when each one comes. */
  at(t, from, to = 1e9, gap = 0.055) {
    const on = t >= from - 0.001 && t < to + 0.35;
    this.box.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    this.words.forEach((w, i) => {
      const a = spring(t - from - (Array.isArray(gap) ? gap[i] : i * gap), 1.9, 0.72); const b = inn(seg(t, to + i * 0.012, to + i * 0.012 + 0.2), 2.4);
      w.style.transform = `translate3d(0, ${((1 - a) * 112 - b * 112).toFixed(2)}%, 0) rotate(${((1 - a) * 5).toFixed(2)}deg)`;
    });
  }
}

/* ——— The 3D picture ——— */
export const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
gl.setPixelRatio(1);
gl.setSize(W, H, false);
gl.toneMapping = ACESFilmicToneMapping;
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFShadowMap;
gl.setClearColor(0, 0);
gl.domElement.className = 'gl';
/** Big soft lights in a dark room: what every shiny thing reflects. The same ones the site uses. */
function rooms() {
  const room = new Scene(); room.background = new Color(0.012, 0.011, 0.01); const box = new BoxGeometry(1, 1, 1);
  const light = (p, tint, x, y, z, w, h, d) => { const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(p), toneMapped: false })); m.position.set(x, y, z); m.scale.set(w, h, d); room.add(m); };
  light(9, '#fff3df', 0, 6, 0, 7, 0.2, 3.4); light(7, '#ffe2b0', -6, 2.4, 2, 0.2, 5, 2.2); light(5, '#fff8ef', 6, 1.6, -1, 0.2, 4, 3); light(2.4, '#ffb545', 0, -1.5, -7, 9, 1.1, 0.2); light(3, '#ffffff', 1.5, 2.5, 7, 4, 1.4, 0.2);
  return new PMREMGenerator(gl).fromScene(room, 0.025).texture;
}
let env = null;
export const reflections = () => { if (!env) env = rooms(); return env; };

/** A set with a floor that only shows shadows, so any color behind it is the exact color. */
export function set({ fov = 20, env: power = 0.62, shade = 0.2, reach = 6, key = 3, floor = true } = {}) {
  const scene = new Scene(); scene.environment = reflections(); scene.environmentIntensity = power;
  const camera = new PerspectiveCamera(fov, W / H, 1, 120);
  const sun = new DirectionalLight('#fff4e2', key); sun.position.set(-6, 11, 10); sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach * 0.7, near: 1, far: 40 });
  const rim = new DirectionalLight('#ffe0b0', 1.5); rim.position.set(7, 5, -6); const cool = new DirectionalLight('#eaf0ff', 1.1); cool.position.set(-8, 5, -4);
  const sky = new HemisphereLight('#ffffff', '#d8c7a5', 0.95);
  scene.add(sun, sun.target, rim, cool, sky);
  let ground = null;
  if (floor) { ground = new Mesh(new PlaneGeometry(90, 90), new ShadowMaterial({ opacity: shade })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground); }
  /** Looks at a height from a distance. */
  const look = (y, d, { x = 0, rise = 0.05, side = 0, tx = x } = {}) => { camera.position.set(x + Math.sin(side) * d, y + d * rise, Math.cos(side) * d); camera.lookAt(tx, y, 0); camera.updateMatrixWorld(); };
  /** Moves everything sideways in the picture, in pixels, so the words have a side to themselves. */
  const aside = (x) => camera.setViewOffset(W, H, -x, 0, W, H);
  return { scene, camera, sun, rim, cool, sky, ground, look, aside };
}
/** Shows a set, or only the part of it between two heights of the picture (0 is the top). */
export function show({ scene, camera }, exposure = 1, from = 0, to = 1) {
  gl.toneMappingExposure = exposure;
  const y0 = Math.round((1 - to) * H); const y1 = Math.round((1 - from) * H);
  if (y1 <= y0) return;
  gl.setScissorTest(true); gl.setScissor(0, y0, W, y1 - y0); gl.setViewport(0, 0, W, H);
  gl.render(scene, camera);
}
export const wipe = () => { gl.setScissorTest(false); gl.clear(); };
/** The color or the light behind everything. */
export const ground = (css) => { document.body.style.background = css; };

export const CSS = `@font-face{font-family:Poppins;font-weight:700 900;src:url(/assets/fonts/poppins-800.woff2)}@font-face{font-family:Inter;font-weight:100 900;src:url(/assets/fonts/inter.woff2)}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:${W}px;height:${H}px;overflow:hidden}body{position:relative;background:#000;color:#fff;font:600 34px/1.3 Inter}
.gl{position:absolute;inset:0;width:${W}px;height:${H}px}
.say{position:absolute;left:0;right:0;text-align:center;font:800 ${either(132, 118)}px/1.02 Poppins;letter-spacing:-.055em;word-spacing:.07em;color:#fff}
.say br{line-height:0}.w{display:inline-block;overflow:hidden;padding:.12em .07em .2em .02em;margin:-.12em -.07em -.2em -.02em;vertical-align:top}.w i{display:inline-block;font-style:normal;transform-origin:0 100%;will-change:transform}
.abs{position:absolute}`;
