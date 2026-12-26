/** What every shot of The One Take shares: the dolly track, the hidden cuts, and the visitor's hands. */
import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import { clamp } from '../mark.js';

/* ——— The dolly. Marks along the shot, and a curve through them that never overshoots and never jerks. ——— */
function curve(P, Z) {
  const n = P.length;
  const d = P.slice(1).map((p, i) => (Z[i + 1] - Z[i]) / Math.max(1e-6, p - P[i]));
  const m = P.map((_, i) => (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    if (x <= P[0]) return Z[0];
    if (x >= P[n - 1]) return Z[n - 1];
    let i = 0;
    while (i < n - 2 && x > P[i + 1]) i += 1;
    const h = P[i + 1] - P[i];
    const t = (x - P[i]) / h;
    const a = t * t * t; const b = t * t;
    return (2 * a - 3 * b + 1) * Z[i] + (a - 2 * b + t) * h * m[i] + (3 * b - 2 * a) * Z[i + 1] + (a - b) * h * m[i + 1];
  };
}
/**
 * Marks for a camera: [when, [x, y, z] of the camera, [x, y, z] it looks at, lens in mm].
 * `when` is counted in beats: 0 to 1 coming out of the last cut, 1 to 2 the shot itself, 2 to 3 while the page's own
 * films and pictures go by, 3 to 4 into the next cut. beat() turns those into screens of scrolling, so speed is even.
 */
export function dolly(marks, beat = (b) => b) {
  const P = marks.map((m) => beat(m[0]));
  const get = [1, 2].map((k) => [0, 1, 2].map((a) => curve(P, marks.map((m) => m[k][a]))));
  const mm = curve(P, marks.map((m) => m[3] || 35));
  return { at(x, pos, look) { pos.set(get[0][0](x), get[0][1](x), get[0][2](x)); look.set(get[1][0](x), get[1][1](x), get[1][2](x)); return mm(x); } };
}
/** One number over time, the same way. pairs: [when, value] */
export function fader(pairs, beat = (b) => b) { return curve(pairs.map((p) => beat(p[0])), pairs.map((p) => p[1])); }
/** How tall a lens sees, in degrees. A 35mm frame is 24mm tall. */
export const fov = (mm) => (2 * Math.atan(12 / mm) * 180) / Math.PI;
export const lens = (deg) => 12 / Math.tan((deg * Math.PI) / 360);

const POS = new Vector3();
const LOOK = new Vector3();
/** Slides the picture on the film plane, the way a view camera does: the subject stands to one side and nothing leans. In screens. */
export function shift(camera, sx, sy) {
  camera.updateProjectionMatrix();
  camera.projectionMatrix.elements[8] = -2 * sx; camera.projectionMatrix.elements[9] = -2 * sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
/** Puts the camera on its mark. A tall screen steps back by `back` so the subject still fits. sx, sy: how far off center the subject stands. */
export function shoot(camera, track, x, { back = 1, dx = 0, dy = 0, sx = 0, sy = 0 } = {}) {
  const mm = track.at(x, POS, LOOK);
  camera.position.copy(POS).sub(LOOK).multiplyScalar(back).add(LOOK);
  camera.position.x += dx;
  camera.position.y += dy;
  camera.lookAt(LOOK);
  const f = fov(mm);
  const e = camera.projectionMatrix.elements;
  if (Math.abs(camera.fov - f) > 1e-4 || Math.abs(e[8] + 2 * sx) > 1e-5 || Math.abs(e[9] + 2 * sy) > 1e-5) { camera.fov = f; shift(camera, sx, sy); }
  camera.updateMatrixWorld();
}

/* ——— The hidden cuts. The thing that passes close is really there in the set. This is what it looks like when it fills
   the whole frame, the same on both sides of the cut, so nobody can see where one set ends and the next one starts. ——— */
const LOOKS = {
  black: [0, '#0b0a08'], // the iris, shut
  foam: [1, '#131210'], // the foam of the microphone
  blade: [2, '#fff1d2'], // the blade of light
  lid: [3, '#c9c4bb'], // the lid of the laptop, on its way to paper
  sweep: [4, '#ffcf6b'], // the searchlight
  gold: [5, '#8a6320'], // the curtain
};
export function veil() {
  const mat = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { on: { value: 0 }, kind: { value: 0 }, tint: { value: new Color() }, ratio: { value: 1 }, at: { value: new Vector2(0, 0) }, roll: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy * 2.; gl_Position = vec4(position.xy * 2., 0., 1.); }',
    fragmentShader: `varying vec2 vP; uniform float on; uniform int kind; uniform vec3 tint; uniform float ratio; uniform vec2 at; uniform float roll;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 q = vec2(vP.x * ratio, vP.y); vec2 c = q - vec2(at.x * ratio, at.y); float r = length(c); float full = ratio + 1.8;
        float a; vec3 col = tint;
        if (kind == 1) { // foam: a round dark thing that grows until it is all there is
          a = smoothstep(on * full, on * full - .5, r) * step(.001, on);
          vec2 g = q * 26.; col *= .75 + .55 * n(g) * n(g * 2.3 + 4.) + .12 * (1. - r / full);
        } else if (kind == 2) { // light: a hot line that opens into nothing but light
          float w = on * on * full * 1.15; float d = abs(c.x);
          a = clamp(smoothstep(w + .02 + on * .6, w * .55, d) + on * .3 / (d * 9. + .3), 0., 1.) * step(.001, on); a = mix(a, 1., smoothstep(.82, 1., on));
          col = mix(vec3(1.), tint, smoothstep(0., 1.6, r));
        } else if (kind == 4) { // the searchlight goes by, left to right
          float x = mix(-full * 1.1, 0., on) ; float d = length(c - vec2(x * (1. - on), 0.));
          a = smoothstep(on * full * 1.25, on * full * .55, d) * step(.001, on); a = mix(a, 1., smoothstep(.8, 1., on));
          col = mix(vec3(1., .97, .88), tint, smoothstep(0., 1.5, r));
        } else if (kind == 5) { // the curtain: folds of gold cloth
          float f = .5 + .5 * sin(q.x * 13. + sin(q.x * 5.) * 1.4 + n(vec2(q.x * 3., q.y * .6)) * 1.8); a = on;
          col = tint * (.42 + 1.05 * f * f) + vec3(.16, .11, .03) * pow(f, 9.);
        } else if (kind == 0) { // the iris: nine blades, the same as the one behind him in the hero
          float o = 1. - on; float open = o * o * full * 1.12; float part = 6.2831853 / 9.; float t = atan(c.y, c.x) + on * 1.7; float id = floor(t / part);
          float d = r * cos(t - (id + .5) * part); float soft = .004 + .02 * o;
          a = open < .012 ? 1. : smoothstep(open - soft, open + soft, d);
          float edge = r * sin(t - (id + .5) * part) + d * .55; float lit = .5 + .5 * cos((id + 1.4) * part - on * 1.7 + 2.2);
          col = tint + vec3(.052, .044, .03) * lit * step(.02, o) + vec3(1., .7, 0.) * .16 * smoothstep(.012, 0., abs(edge - open * .55)) * step(.02, o) * step(open, d);
        } else { a = on; if (kind == 3) col *= .97 + .03 * n(vec2(q.x * 3., q.y * 160.)); }
        gl_FragColor = vec4(col, a);
      }`,
  });
  const quad = new PlaneGeometry(1, 1);
  const meshes = new Map();
  return {
    mat,
    /** Every set carries its own copy, all of them the same picture. */
    into(scene) { const m = new Mesh(quad, mat); m.frustumCulled = false; m.renderOrder = 9999; m.visible = false; scene.add(m); meshes.set(scene, m); return m; },
    out(scene) { const m = meshes.get(scene); if (m) { scene.remove(m); meshes.delete(scene); } },
    /** @param {string} name @param {number} on 0 to 1 */
    set(name, on, x = 0, y = 0) {
      const [k, c] = LOOKS[name] || LOOKS.black;
      const u = mat.uniforms;
      const same = Math.abs(u.on.value - on) < 1e-4 && u.kind.value === k;
      u.kind.value = k; u.tint.value.set(c).convertLinearToSRGB(); u.on.value = on; u.at.value.set(x, y);
      meshes.forEach((m) => { m.visible = on > 0.001; });
      return !same;
    },
    size(w, h) { mat.uniforms.ratio.value = w / h; },
    off() { mat.dispose(); quad.dispose(); meshes.clear(); },
  };
}

/* ——— The visitor's hands: a sideways drag with a little weight, where the mouse leans, and a tap. ——— */
const PRESS = 'a, button, input, select, textarea, label, summary, video, iframe, [data-keep]';
/** grab(x, y) says what is under the hand: a name, and that thing gets the drag, or nothing, and the whole set does. */
/** @param {any} el @param {{ tap: Function, wake: Function, grab?: (x: number, y: number) => string }} how */
export function hands(el, { tap, wake, grab = (_x, _y) => '' }) {
  const me = { x: 0, y: 0, vx: 0, on: false, lx: 0, ly: 0, tx: 0, ty: 0, moved: 0, last: 0, nx: 9, ny: 9, grip: '', got: /** @type {Record<string, number>} */ ({}), vg: 0, turned: 0, seen: 0 };
  let from = null;
  let due = false; let later = /** @type {any} */ (0); let ease = 0; // left alone for a while, what they turned comes back around to its front
  const wait = () => { clearTimeout(later); due = false; later = setTimeout(() => { later = 0; due = true; wake(); }, 4000); };
  const spot = (e) => { me.nx = (e.clientX / innerWidth) * 2 - 1; me.ny = 1 - (e.clientY / innerHeight) * 2; };
  const down = (e) => {
    if (e.button || e.target.closest(PRESS)) return;
    from = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, t: performance.now(), far: 0 };
    spot(e);
    me.grip = grab(me.nx, me.ny) || ''; me.vx = 0; me.vg = 0; clearTimeout(later); later = 0; due = false;
    wake();
  };
  const move = (e) => {
    if (e.pointerType === 'mouse') { me.tx = (e.clientX / innerWidth - 0.5) * 2; me.ty = (e.clientY / innerHeight - 0.5) * 2; spot(e); if (later && !from) wait(); }
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.px; const dy = e.clientY - from.py;
    from.px = e.clientX; from.py = e.clientY;
    from.far = Math.max(from.far, Math.hypot(e.clientX - from.x, e.clientY - from.y));
    if (from.far < 7) return;
    if (!me.on) { me.on = true; el.classList.add('is-held'); }
    spot(e);
    // On a finger, only sideways: up and down is the page's
    const go = dx / innerWidth; const now = performance.now(); const pace = go / Math.max(0.008, Math.min(0.1, (now - (me.moved || now - 16)) / 1000));
    if (me.grip) { me.got[me.grip] = (me.got[me.grip] || 0) + go; me.vg = me.vg * 0.6 + pace * 0.4; if (e.pointerType === 'mouse') me.got[`${me.grip}-y`] = (me.got[`${me.grip}-y`] || 0) + dy / innerHeight; } else { me.x += go; me.vx = me.vx * 0.6 + pace * 0.4; if (e.pointerType === 'mouse') me.y += dy / innerHeight; }
    me.turned = (me.turned || 0) + 1;
    me.moved = performance.now();
  };
  const up = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const quick = from.far < 7 && performance.now() - from.t < 500 && e.type === 'pointerup';
    if (performance.now() - me.moved > 90) { me.vx = 0; me.vg = 0; }
    from = null; me.on = false; el.classList.remove('is-held'); wait();
    if (quick) { spot(e); tap(me.nx, me.ny, e); }
  };
  const gone = () => { me.tx = 0; me.ty = 0; };
  el.addEventListener('pointerdown', down);
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  document.documentElement.addEventListener('pointerleave', gone);
  return Object.assign(me, {
    /** Facing front again, all at once: nothing turned in one shot is ever carried into another. */
    home() { me.x = 0; me.y = 0; me.vx = 0; me.vg = 0; me.got.look = 0; ease = 0; due = false; clearTimeout(later); later = 0; },
    /**
     * One frame of weight. @returns {boolean} whether anything is still moving
     * @param {number} dt @param {boolean} [front] this set has a front, and comes back to it @param {boolean} [rolling] the page is being scrolled
     */
    step(dt, front = false, rolling = false) {
      const off = Math.abs(me.x) + Math.abs(me.y) + Math.abs(me.got.look || 0);
      if (front && !me.on && off > 0 && (rolling || due)) {
        ease = Math.min(1, ease + dt / 0.5); me.vx = 0; if (me.grip === 'look') me.vg = 0;
        const left = off < 0.0008 ? 0 : Math.exp(-dt * (rolling ? 3.4 : 2.2) * ease); me.x *= left; me.y *= left; me.got.look = (me.got.look || 0) * left; me.turned += 1; if (!left) due = false;
      } else ease = Math.max(0, ease - dt / 0.3);
      const k = 1 - Math.exp(-dt * 4.5);
      const a = me.lx; const b = me.ly;
      me.lx += (me.tx - me.lx) * k; me.ly += (me.ty - me.ly) * k;
      if (!me.on && Math.abs(me.vx) > 0.0005) { me.x += me.vx * dt; me.vx *= Math.exp(-dt * 3.2); } else if (!me.on) me.vx = 0;
      if (!me.on && Math.abs(me.vg) > 0.0005 && me.grip) { me.got[me.grip] += me.vg * dt; me.vg *= Math.exp(-dt * 11); me.turned += 1; } else if (!me.on) me.vg = 0;
      const change = Math.abs(a - me.lx) + Math.abs(b - me.ly) > 0.0004 || Math.abs(me.x - me.last) > 1e-5 || me.turned !== me.seen;
      me.last = me.x; me.seen = me.turned;
      return change;
    },
    off() {
      clearTimeout(later); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      document.documentElement.removeEventListener('pointerleave', gone); el.classList.remove('is-held');
    },
  });
}
/** A small name that floats next to something in the picture. */
export function tag(stage) {
  const p = document.createElement('p'); p.className = 'cx-tag'; p.setAttribute('aria-hidden', 'true'); stage.append(p);
  const v = new Vector3(); let said = null;
  return {
    /** @param {string} text nothing puts it away @param {any} [at] where, in the set @param {any} [camera] */
    say(text, at, camera, W = 1, H = 1, up = 0) {
      if (text && at) { v.copy(at).project(camera); p.style.transform = `translate(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((0.5 - v.y * 0.5) * H - up).toFixed(1)}px) translate(-50%, -50%)`; }
      if (text !== said) { if (text) p.textContent = text; p.classList.toggle('is-on', !!text); said = text; }
    },
    off() { p.remove(); },
  };
}
/** Throws away everything a set was made of. */
export function strike(scene, more = []) {
  const all = new Set(more);
  scene.traverse((o) => {
    if (o.geometry) all.add(o.geometry);
    [o.material, o.customDepthMaterial].flat().forEach((m) => { if (!m) return; all.add(m); Object.values(m).forEach((t) => { if (t && t.isTexture) all.add(t); }); });
    if (o.shadow && o.shadow.map) all.add(o.shadow.map);
  });
  all.forEach((x) => x.dispose && x.dispose());
}
export { clamp };
